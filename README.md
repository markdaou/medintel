# MedIntel – Respiratory / flu-like triage (local decision support)

**MedIntel** is a capstone-style demo scoped to **adult respiratory and flu-like primary-care intake** (cough, fever, sore throat, congestion, dyspnea, etc.). It is **educational decision support only** — **not a medical device**, **not a diagnosis**, and **not a treatment plan**. The **default path runs fully locally**: curated JSON rules, deterministic scoring, sentence-transformers embeddings, and PostgreSQL + **pgvector** similarity. **No OpenAI or other paid API is required.**

See also: [docs/DEMO_RUNBOOK.md](docs/DEMO_RUNBOOK.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Architecture (text diagram)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (Next.js, port 3000)                    │
│  Patient: respiratory intake → case detail (urgency, hypotheses,       │
│            explainability, similar cases)                                │
│  Doctor: queue (filters) → claim → notes → close (doctor-entered Rx)    │
│  Auth: JWT + GET /auth/me session bootstrap                              │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
┌────────────────────────────────▼────────────────────────────────────────┐
│                         BACKEND (FastAPI, port 8000)                     │
│  Canonicalize → embed (MiniLM or hash fallback) → pgvector similar cases │
│  Local respiratory engine: app/data/*.json + optional joblib classifier  │
│  Optional: OpenAI refines narrative text only (structured output local)  │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
┌────────────────────────────────▼────────────────────────────────────────┐
│                  PostgreSQL + pgvector (cases.embedding)                 │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Quick start

### 1) Database

PostgreSQL with **pgvector**. Apply schema (and seed if desired):

```bash
psql -U postgres -d medintel -f database/schema.sql
psql -U postgres -d medintel -f database/seed.sql
```

### 2) Backend

Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `SECRET_KEY`.

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### 3) Frontend

Copy `frontend/.env.example` to `frontend/.env.local`.

```bash
cd frontend
npm install
npm run dev
```

App: [http://localhost:3000](http://localhost:3000)

### Logo / branding asset (optional)

Place your logo at:

- `frontend/public/media/medintel-logo.png`

The UI will display it in the header and auth pages, with a safe fallback if the file is missing.

### 4) Demo data (recommended)

```bash
cd backend
python scripts/create_demo_users.py
python scripts/seed_demo_cases.py
```

Demo logins (see seed scripts / `database/seed.sql`): **patient@medintel.demo** / **doctor@medintel.demo** — password **Demo123!**

### Optional: local urgency classifier

```bash
cd backend
python scripts/train_urgency_model.py
```

Produces `app/ml/urgency_model.joblib`. The app works without it.

### Optional: OpenAI

Set `OPENAI_API_KEY` only if you want **extra narrative wording**. Rankings and triage labels remain **local**.

---

## Knowledge base & imports

Shipped JSON (no download required):

- `backend/app/data/respiratory_conditions.json`
- `backend/app/data/respiratory_red_flags.json`
- `backend/app/data/respiratory_triage_rules.json`

Place raw third-party files under `backend/data/sources/` (see `backend/data/README.md`). Stub importers live in `backend/scripts/import_*.py`.

---

## Case lifecycle

**open** → doctor **claim** or **note** sets **reviewed** → **closed** on closure.

---

## Tests

```bash
cd backend
pytest -q
```

Integration tests (require `TEST_DATABASE_URL`):

```bash
set TEST_DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/medintel
pytest -q
```

Frontend:

```bash
cd frontend
npm run build
```

---

## Ethics & disclaimer

- **Not a diagnosis; not a treatment plan.** Hypotheses are patterns for teaching and triage storytelling.
- **No AI-generated prescriptions.** Only doctors may enter medications at case closure in this demo.
- **Emergency:** call local emergency services for severe breathing difficulty, crushing chest pain, or altered consciousness.
