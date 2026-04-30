# MedIntel architecture (capstone demo)

## Scope

Single niche: **adult respiratory / flu-like / cough–fever–sore-throat** style primary-care triage. The product is **decision-support only** (not diagnosis, not treatment).

## Components

| Layer | Stack | Role |
|-------|--------|------|
| Frontend | Next.js (App Router), Tailwind, axios | Patient intake, case history, doctor queue |
| API | FastAPI, JWT auth, Pydantic | Cases, appointments, profiles |
| Data | PostgreSQL + `pgvector` | Cases, embeddings, audit |
| Local AI | Sentence-transformers (optional), curated JSON KB, deterministic scoring | Triage label, ranked hypotheses, explainability |

## Request flow (case submit)

1. Patient `POST /api/v1/cases/submit` with structured payload.
2. Backend canonicalizes text (deterministic), computes embedding, stores vector when pgvector is available.
3. Similar cases: pgvector distance search, with graceful fallback to “recent cases” if the DB operator fails.
4. **Local respiratory engine** scores a small in-repo knowledge base, applies red-flag rules, merges optional `app/ml/urgency_model.joblib` if present.
5. Optional: OpenAI refines **narrative text only** when `OPENAI_API_KEY` is set; structured rankings remain local.

## Case lifecycle

`open` → doctor **claim** or **note** sets `reviewed` (and `reviewed_by_id`) → `closed` when the doctor submits closure (with doctor-entered prescriptions allowed only at closure).

## Safety boundaries

- No AI-generated prescriptions; closure form is explicitly doctor-entered in the UI.
- Disclaimers are included in API explainability payload and repeated in the frontend.
