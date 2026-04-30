from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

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
        "MedIntel – local clinical decision support for adult respiratory / flu-like triage (demo niche).\n\n"
        "Educational only; not a medical device; not a diagnosis. "
        "The API does not generate prescriptions or treatment plans."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
        await db.commit()

    # Warm sentence-transformers to avoid first-case latency spike.
    try:
        from app.services.ai_pipeline import EmbeddingService

        EmbeddingService._load_model()
    except Exception:
        # If the model can't load, the pipeline will fall back automatically.
        pass

