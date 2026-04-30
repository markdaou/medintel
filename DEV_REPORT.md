## MedIntel — Developer Report (Senior Project)

MedIntel is a **niche-scoped** educational app: **adult respiratory / flu-like** triage (presentation-ready capstone). **It is not a medical device** and does **not** auto-generate prescriptions or treatment.

### What changed (2026 capstone focus)

- **Local-first AI path**: curated `app/data/*.json` + deterministic scoring + explainability; optional `joblib` classifier; optional OpenAI **narrative polish only**.
- **HAS_VECTOR** wired from `app.models.case` so pgvector queries fail soft to “recent cases.”
- **Similar cases** payloads include `chief_complaint`, `summary_line`, `symptom_tags`, and `similarity_note`.
- **Case workflow**: `open` → `reviewed` on doctor claim or note → `closed` on closure.
- **Frontend**: `/auth/me` bootstrap, 401 redirect, respiratory intake form, safety copy, demo banner via `NEXT_PUBLIC_DEMO_MODE`.

### Architecture

- **Frontend**: Next.js App Router — `frontend/`
- **Backend**: FastAPI — `backend/`
- **DB**: Postgres + pgvector — `database/schema.sql`
- **Local assets**: `backend/app/data/`, optional `backend/app/ml/urgency_model.joblib`
- **Raw data workspace** (manual drops): `backend/data/sources/` — see `backend/data/README.md`

### AI pipeline (summary)

1. **Canonicalize** structured fields + lightweight respiratory cue line.
2. **Embed** (sentence-transformers MiniLM or deterministic hash fallback).
3. **Similar cases** via `<->` when extension works; else chronological fallback.
4. **Respiratory engine**: red-flag floors, symptom overlap ranking, urgency reasons, next steps from KB.
5. **Optional** OpenAI: single narrative paragraph; structured JSON remains local.

### Key endpoints

- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `POST /api/v1/cases/submit`, `GET /api/v1/cases/patient`, `GET /api/v1/cases`, `GET /api/v1/cases/{id}`
- `PATCH /api/v1/cases/{id}/claim`, `POST /api/v1/cases/{id}/notes`, `POST /api/v1/cases/{id}/close`

### Runbook & docs

- Setup and 3–5 minute demo script: [docs/DEMO_RUNBOOK.md](docs/DEMO_RUNBOOK.md)
- System picture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Env templates: `backend/.env.example`, `frontend/.env.example`

### Tests

- **No DB**: `pytest tests/test_respiratory_pipeline.py`
- **Integration**: `TEST_DATABASE_URL=postgresql+asyncpg://... pytest`

### Limitations (demo)

- Heuristics are **not** clinically validated.
- Retrieval quality depends on embeddings and seed diversity.
- Appointments are simplified for the storyline.
