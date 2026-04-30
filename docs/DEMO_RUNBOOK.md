# MedIntel demo runbook

## What to say in 60 seconds

MedIntel is a **local** educational triage demo for **adult respiratory / flu-like** complaints. Patients submit structured symptoms; a **deterministic knowledge base** plus embeddings suggest urgency and illustrative hypotheses. Doctors review, note, and close cases. **It is not a diagnosis and not a treatment plan.**

## Prerequisites

- Docker or local PostgreSQL **with pgvector** (schema in `database/schema.sql`).
- Python 3.11+ and Node 20+.

## Branding asset (logo)

Place your logo at:

- `frontend/public/media/medintel-logo.png`

The frontend uses a graceful fallback if the image is missing, so the app won’t break.

## Setup

1. Create database and apply `database/schema.sql` (and `database/seed.sql` if you use it).
2. Copy `backend/.env.example` → `backend/.env`; set `DATABASE_URL` and `SECRET_KEY`.
3. Copy `frontend/.env.example` → `frontend/.env.local`.

## Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Seed demo users and cases

```bash
cd backend
python scripts/create_demo_users.py
python scripts/seed_demo_cases.py
```

Demo logins (from `create_demo_users.py`): `patient@medintel.demo` / `doctor@medintel.demo`, password `Demo123!`.

Note: `create_demo_users.py` is idempotent and will reset the demo password to `Demo123!` if it was changed.

## Optional: train local urgency classifier

```bash
cd backend
python scripts/train_urgency_model.py
```

Produces `app/ml/urgency_model.joblib`. The app works without it.

## Demo script

**Patient path:** register or use demo patient → New case → pick respiratory symptoms → submit → review triage, hypotheses, explainability, similar cases.

**Doctor path:** login as doctor → filter queue → claim → read AI explainability → add note (status moves to reviewed) → close case; prescriptions section is **doctor-typed only**.

## If the API is offline

Set `NEXT_PUBLIC_DEMO_MODE=true` to show the landing-page demo banner (static; real flows need the API).

## Troubleshooting (common)

- **Login shows bcrypt/passlib error**: reinstall backend requirements (bcrypt is pinned for compatibility):
  - `cd backend`
  - `.venv\\Scripts\\activate`
  - `python -m pip install -r requirements.txt`

- **Seeding fails on similarity search**: ensure pgvector is installed/enabled and re-run seeding:
  - `python scripts/seed_demo_cases.py`
