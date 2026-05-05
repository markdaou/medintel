from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from pathlib import Path

from app.core.config import get_settings
from app.api.routes import auth as auth_routes
from app.api.routes import cases as case_routes
from app.api.routes import me as me_routes
from app.api.routes import profile as profile_routes
from app.api.routes import appointments as appointment_routes
from app.api.routes import doctors as doctor_routes
from app.db.session import AsyncSessionLocal


settings = get_settings()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description=(
        "MedIntel — structured adult respiratory intake and decision-support scaffolding.\n\n"
        "Not a medical device; not a standalone diagnosis service. "
        "The API does not generate prescriptions, dosages, or autonomous treatment plans."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

STATIC_DIR = Path(__file__).resolve().parent / "static"
AVATAR_DIR = STATIC_DIR / "avatars"
AVATAR_DIR.mkdir(parents=True, exist_ok=True)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/health", tags=["system"])
async def health_check() -> dict[str, str]:
    """Simple health endpoint for uptime checks."""
    return {"status": "ok"}


app.include_router(auth_routes.router, prefix=settings.API_V1_PREFIX)
app.include_router(me_routes.router, prefix=settings.API_V1_PREFIX)
app.include_router(profile_routes.router, prefix=settings.API_V1_PREFIX)
app.include_router(case_routes.router, prefix=settings.API_V1_PREFIX)
app.include_router(appointment_routes.router, prefix=settings.API_V1_PREFIX)
app.include_router(doctor_routes.router, prefix=settings.API_V1_PREFIX)


@app.on_event("startup")
async def _startup_tasks() -> None:
    """
    Presentation-focused startup tasks:
    - Apply tiny schema tweaks (non-destructive, idempotent).
    - Warm up the local embedding model to avoid a big first-request delay.
    """
    async with AsyncSessionLocal() as db:
        # Ensure `doctors.organization` exists (older DBs may not have it).
        await db.execute(text("ALTER TABLE doctors ADD COLUMN IF NOT EXISTS organization VARCHAR(255)"))
        # Ensure `users.avatar_url` exists (older DBs may not have it).
        await db.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(512)"))
        # Ensure diagnosis confirmation fields exist for retrieval feedback loop.
        await db.execute(text("ALTER TABLE cases ADD COLUMN IF NOT EXISTS confirmed_diagnosis VARCHAR(255)"))
        await db.execute(text("ALTER TABLE cases ADD COLUMN IF NOT EXISTS diagnosis_confirmed BOOLEAN NOT NULL DEFAULT FALSE"))
        await db.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS proposed_scheduled_at TIMESTAMPTZ"))
        await db.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS alternate_message TEXT"))
        # Legacy DBs may lack updated_at while the ORM updates it on every change — without this column, commits fail.
        await db.execute(
            text(
                "ALTER TABLE appointments "
                "ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()"
            )
        )
        # Status values like `alternate_proposed` need ≥18 chars; older schemas used shorter VARCHAR.
        await db.execute(text("ALTER TABLE appointments ALTER COLUMN status TYPE VARCHAR(32)"))
        # Legacy CHECK constraints often list only a subset of statuses and block `alternate_proposed`.
        await db.execute(text("ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check"))
        await db.execute(
            text(
                "ALTER TABLE appointments ADD CONSTRAINT appointments_status_check CHECK ("
                "status IN ("
                "'requested', 'alternate_proposed', 'approved', 'rescheduled', 'completed', 'cancelled'"
                "))"
            )
        )
        await db.commit()

    # Warm sentence-transformers to avoid first-case latency spike.
    try:
        from app.services.ai_pipeline import EmbeddingService

        EmbeddingService._load_model()
    except Exception:
        # If the model can't load, the pipeline will fall back automatically.
        pass

