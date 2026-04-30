import asyncio
import random
import sys
from datetime import datetime, timezone

from sqlalchemy import select

sys.path.append(".")

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.models.case import ClinicalCase  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services.ai_pipeline import run_ai_pipeline  # noqa: E402


TARGET_CASES = 32
SEED = 42

# Realistic adult respiratory / flu-like primary-care vignettes for retrieval demos.
CASE_BLUEPRINTS = [
    {
        "tag": "routine_uri",
        "chief_complaint": "Stuffy nose and sore throat for two days",
        "symptom_keywords": ["Congestion", "Sore throat", "Fatigue"],
        "symptom_free_text": "Low energy; no shortness of breath; no fever today.",
        "severity": 3,
        "duration_days": 2,
        "progression": "stable",
        "lifestyle_factors": ["Stress"],
        "existing_conditions_mentioned": [],
    },
    {
        "tag": "ili_fever",
        "chief_complaint": "Sudden fever with cough and body aches",
        "symptom_keywords": ["Fever", "Cough", "Fatigue", "Headache"],
        "symptom_free_text": "Chills last night; cough dry; feels like flu.",
        "severity": 6,
        "duration_days": 1,
        "progression": "worsening",
        "lifestyle_factors": ["Sleep issues"],
        "existing_conditions_mentioned": ["asthma"],
    },
    {
        "tag": "covid_like",
        "chief_complaint": "Loss of smell with cough and congestion",
        "symptom_keywords": ["Cough", "Congestion", "Fatigue", "Headache"],
        "symptom_free_text": "Noticed anosmia yesterday; mild sore throat.",
        "severity": 5,
        "duration_days": 3,
        "progression": "persistent",
        "lifestyle_factors": ["None"],
        "existing_conditions_mentioned": [],
    },
    {
        "tag": "bronchitis",
        "chief_complaint": "Persistent chesty cough after a cold",
        "symptom_keywords": ["Cough", "Fatigue", "Chest discomfort"],
        "symptom_free_text": "Productive cough with yellow sputum; no high fever.",
        "severity": 4,
        "duration_days": 10,
        "progression": "persistent",
        "lifestyle_factors": ["Smoking"],
        "existing_conditions_mentioned": [],
    },
    {
        "tag": "pharyngitis",
        "chief_complaint": "Severe sore throat and pain with swallowing",
        "symptom_keywords": ["Sore throat", "Fever", "Headache"],
        "symptom_free_text": "No cough; glands feel swollen.",
        "severity": 5,
        "duration_days": 2,
        "progression": "worsening",
        "lifestyle_factors": [],
        "existing_conditions_mentioned": [],
    },
    {
        "tag": "sinusitis",
        "chief_complaint": "Facial pressure and thick nasal discharge",
        "symptom_keywords": ["Congestion", "Headache", "Fatigue"],
        "symptom_free_text": "Teeth ache on upper jaw; post-nasal drip.",
        "severity": 4,
        "duration_days": 7,
        "progression": "persistent",
        "lifestyle_factors": [],
        "existing_conditions_mentioned": [],
    },
    {
        "tag": "pneumo_suspicion",
        "chief_complaint": "Fever and cough with sharp chest pain when breathing",
        "symptom_keywords": ["Fever", "Cough", "Fatigue", "Chest discomfort"],
        "symptom_free_text": "Pleuritic pain; feels winded climbing stairs.",
        "severity": 8,
        "duration_days": 4,
        "progression": "worsening",
        "lifestyle_factors": [],
        "existing_conditions_mentioned": ["COPD"],
    },
    {
        "tag": "asthma_flare",
        "chief_complaint": "Wheeze and chest tightness after a cold",
        "symptom_keywords": ["Shortness of breath", "Cough", "Fatigue"],
        "symptom_free_text": "History of asthma; rescue inhaler helping only a little.",
        "severity": 7,
        "duration_days": 3,
        "progression": "worsening",
        "lifestyle_factors": [],
        "existing_conditions_mentioned": ["asthma"],
    },
    {
        "tag": "allergy",
        "chief_complaint": "Sneezing and itchy eyes in pollen season",
        "symptom_keywords": ["Congestion", "Fatigue", "Headache"],
        "symptom_free_text": "Clear runny nose; mild cough from post-nasal drip.",
        "severity": 3,
        "duration_days": 5,
        "progression": "stable",
        "lifestyle_factors": [],
        "existing_conditions_mentioned": [],
    },
    {
        "tag": "emergency_sob",
        "chief_complaint": "Severe shortness of breath at rest",
        "symptom_keywords": ["Shortness of breath", "Chest discomfort", "Dizziness"],
        "symptom_free_text": "Patient reports cannot breathe comfortably at rest since this morning.",
        "severity": 9,
        "duration_days": 0,
        "progression": "worsening",
        "lifestyle_factors": ["Smoking"],
        "existing_conditions_mentioned": ["hypertension"],
    },
]


def _make_payload(rng: random.Random, bp: dict) -> dict:
    sex = rng.choice(["male", "female", "other"])
    age = rng.choice(["18-29", "30-39", "40-49", "50-59", "60-69"])
    return {
        "chief_complaint": bp["chief_complaint"],
        "symptom_keywords": list(bp["symptom_keywords"]),
        "symptom_free_text": bp.get("symptom_free_text"),
        "severity": int(bp["severity"]),
        "duration_days": bp.get("duration_days"),
        "progression": bp.get("progression"),
        "lifestyle_factors": list(bp.get("lifestyle_factors") or []),
        "existing_conditions_mentioned": list(bp.get("existing_conditions_mentioned") or []),
        "timeline_events": [{"label": "Onset", "day_offset": -int(bp.get("duration_days") or 0)}],
        "has_attachments": False,
        "age_range": age,
        "sex": sex,
    }


async def main() -> None:
    rng = random.Random(SEED)

    async with AsyncSessionLocal() as db:
        res = await db.execute(select(User).where(User.email == "patient@medintel.demo"))
        patient = res.scalar_one_or_none()
        if not patient:
            raise SystemExit("Missing demo patient. Run scripts/create_demo_users.py first.")

        existing_res = await db.execute(select(ClinicalCase).where(ClinicalCase.patient_id == patient.id))
        existing = list(existing_res.scalars().all())
        if len(existing) >= TARGET_CASES:
            print(f"Already have {len(existing)} cases for demo patient; nothing to do.")
            return

        to_create = TARGET_CASES - len(existing)
        pool = CASE_BLUEPRINTS * 4
        rng.shuffle(pool)
        pool = pool[:to_create]

        created_ids: list[int] = []
        for bp in pool:
            payload = _make_payload(rng, bp)
            case = ClinicalCase(
                patient_id=patient.id,
                chief_complaint=payload["chief_complaint"],
                symptom_keywords=payload["symptom_keywords"],
                symptom_free_text=payload.get("symptom_free_text"),
                severity=payload["severity"],
                duration_days=payload.get("duration_days"),
                progression=payload.get("progression"),
                lifestyle_factors=payload.get("lifestyle_factors") or [],
                existing_conditions_mentioned=payload.get("existing_conditions_mentioned") or [],
                timeline_events=payload.get("timeline_events") or [],
                has_attachments=False,
                age_range=payload.get("age_range"),
                sex=payload.get("sex"),
                status="open",
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
            db.add(case)
            await db.commit()
            await db.refresh(case)

            await run_ai_pipeline(db, case, payload)
            created_ids.append(case.id)

        print(f"Seeded {len(created_ids)} respiratory demo cases for {patient.email}.")
        if created_ids:
            print(f"First/last IDs: {created_ids[0]} … {created_ids[-1]}")


if __name__ == "__main__":
    asyncio.run(main())
