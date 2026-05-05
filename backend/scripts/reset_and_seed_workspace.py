"""
Wipe core tables and recreate a production-style workspace dataset (~20 accounts, ≥230
unique respiratory cases, plus mixed appointment states).

Run from backend folder using the project's virtualenv:

  backend\\.venv\\Scripts\\python.exe scripts\\reset_and_seed_workspace.py

Requires Postgres (same DATABASE_URL / defaults as app).

Avoid running this while the FastAPI app (or other writers) are actively using the same database—rare deadlocks can occur
if migrations or long transactions overlap the TRUNCATE/pipeline commits.
"""
from __future__ import annotations

import asyncio
import random
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import select, text

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.db.session import AsyncSessionLocal  # noqa: E402
from app.models.appointment import Appointment  # noqa: E402
from app.models.case import ClinicalCase, DoctorNote  # noqa: E402
from app.models.profile import Doctor, Patient  # noqa: E402
from app.models.user import User  # noqa: E402
from app.schemas.auth import UserCreate  # noqa: E402
from app.seed.synthetic_scenarios import ScenarioLibrary  # noqa: E402
from app.services.ai_pipeline import run_ai_pipeline  # noqa: E402
from app.services.auth import AuthService  # noqa: E402

SEED = 20260505

FIRST_NAMES_F = (
    "Emma Olivia Ava Mia Sophia Isabella Amelia Evelyn Harper Ella Scarlett Nora Hannah Lucy Stella "
    "Zoe Layla Audrey Vivian Violet Clara Sadie Eleanor Ruby Alice Josephine Cora"
).split()

FIRST_NAMES_M = (
    "Liam Noah Oliver James Elijah William Benjamin Henry Luca Theodore Jack Owen Daniel Wyatt Leo Julian "
    "Isaac Hudson Carter Luke Hunter Connor Miles Dominic Austin Christopher Nathan"
).split()

LAST_NAMES = """Smith Johnson Martinez Garcia Thompson Chen Patel Robinson Ward Hughes Murphy Stewart Collins Edwards Murray Foster Wallace Palmer Duncan Reid Hawkins Walsh Bryant Quinn Owen Webb Page"""
LAST_NAMES = LAST_NAMES.split()

HOSPITALS = [
    "Riverside Respiratory Clinic",
    "Northwell Pulmonary Associates",
    "Southside Chest & Sleep Center",
    "Central Coast Lung Institute",
    "Harborview Respiratory Referral Clinic",
    "Summit Valley Hospital — Pulmonary",
    "Metro Academic Medical Center PM&R",
]

SPECIALTIES = [
    "Pulmonary & Critical Care",
    "Internal Medicine · Pulmonary",
    "Emergency Medicine · Respiratory",
    "Hospital Medicine",
    "Allergy / Immunology (Adult airway)",
]

CHRONIC_OPTS = [[], ["asthma"], ["hypertension"], ["COPD"], ["OSA on CPAP"], ["asthma", "seasonal allergic rhinitis"], ["hyperlipidemia"], ["anxiety disorder — stable"], ["Type 2 diabetes — diet controlled"]]

ALLERGY_OPTS = [[], ["Penicillin"], ["Sulfa drugs"], ["Shellfish"], ["Latex"], ["ACE inhibitor cough"], ["Iodinated contrast — premedicated ok"]]

APPOINTMENT_REASONS = [
    "Discuss persistent cough trajectory and escalation plan if symptoms worsen overnight.",
    "Review inhaler technique and spacer use after recent flare.",
    "Follow-up chest tightness tied to presumed viral bronchitis syndrome.",
    "Coordinate pulmonary clinic visit notes from recent observation stay.",
    "Sleep apnea device pressure review with daytime sleepiness creeping back.",
    "Post-travel airway irritation — request in-person auscultation if available.",
]


def _age_to_dob(age_years: int) -> date:
    y = datetime.now(timezone.utc).year - int(age_years)
    r1 = random.Random(SEED ^ age_years)
    r2 = random.Random(SEED ^ (age_years * 97))
    return date(y, r1.randint(1, 12), r2.randint(1, 28))


async def _truncate_core(db) -> None:
    await db.execute(
        text(
            "TRUNCATE TABLE audit_logs, doctor_notes, prescriptions, appointments, cases, "
            "patients, doctors, users RESTART IDENTITY CASCADE;"
        )
    )
    await db.commit()


async def main() -> None:
    rng = random.Random(SEED)
    scenario_lib = ScenarioLibrary()
    creds: list[dict] = []
    doctor_ids: list[int] = []
    patient_rows: list[tuple[User, int]] = []

    async with AsyncSessionLocal() as db:
        await _truncate_core(db)

        for i in range(1, 5):
            fn = rng.choice(FIRST_NAMES_M + FIRST_NAMES_F)
            ln = rng.choice(LAST_NAMES)
            email = f"dr.resp{i:02d}@example.com"
            password = f"DemoDoc2026-{i:02d}Aa"
            org = rng.choice(HOSPITALS)
            uc = UserCreate(
                email=email,
                role="doctor",
                password=password,
                first_name=fn,
                last_name=ln,
                organization=org,
            )
            svc = AuthService(db)
            u = await svc.register_user(uc)
            res_doc = await db.execute(select(Doctor).where(Doctor.user_id == u.id))
            doc = res_doc.scalar_one()
            doc.specialty = rng.choice(SPECIALTIES)
            await db.commit()
            doctor_ids.append(u.id)
            creds.append({"role": "doctor", "email": email, "password": password, "full_name": f"{fn} {ln}", "cases_created": 0})

        case_budget = [15] * 8 + [14] * 8
        rng.shuffle(case_budget)

        for i in range(1, 17):
            fn = rng.choice(FIRST_NAMES_F + FIRST_NAMES_M)
            ln = rng.choice(LAST_NAMES)
            email = f"patient.resp{i:02d}@example.com"
            password = f"DemoPat2026-{i:02d}Aa"
            age = rng.randint(22, 78)
            h = round(rng.uniform(154, 191), 1)
            w = round(rng.uniform(52, 112), 1)
            uc = UserCreate(
                email=email,
                role="patient",
                password=password,
                first_name=fn,
                last_name=ln,
                age=age,
                height_cm=float(h),
                weight_kg=float(w),
            )
            svc = AuthService(db)
            u = await svc.register_user(uc)
            res_pat = await db.execute(select(Patient).where(Patient.user_id == u.id))
            pat = res_pat.scalar_one()
            pat.chronic_conditions = rng.choice(CHRONIC_OPTS)
            pat.allergies = rng.choice(ALLERGY_OPTS)
            pat.date_of_birth = _age_to_dob(age)
            await db.commit()

            user_row = await db.get(User, u.id)
            if not user_row:
                raise RuntimeError(f"Missing user row after register: id={u.id}")
            patient_rows.append((user_row, i))
            creds.append(
                {
                    "role": "patient",
                    "email": email,
                    "password": password,
                    "full_name": f"{fn} {ln}",
                    "age": age,
                    "height_cm": h,
                    "weight_kg": w,
                    "cases_created": 0,
                    "planned_cases": case_budget[i - 1],
                }
            )

        case_serial = 0

        for user_entity, ordinal in patient_rows:
            pid = user_entity.id
            n_cases = case_budget[ordinal - 1]
            for _k in range(n_cases):
                payload = scenario_lib.build_payload(case_serial, rng)
                case_serial += 1
                days_ago = rng.randint(0, 74)
                created = datetime.now(timezone.utc) - timedelta(days=days_ago, hours=rng.randint(0, 23))
                assigned = rng.choice(doctor_ids) if rng.random() > 0.12 else None
                status_roll = rng.random()
                if status_roll < 0.52:
                    status = "open"
                elif status_roll < 0.82:
                    status = "reviewed"
                else:
                    status = "closed"

                case = ClinicalCase(
                    patient_id=pid,
                    assigned_doctor_id=assigned if status != "open" else None,
                    chief_complaint=payload["chief_complaint"],
                    symptom_keywords=payload["symptom_keywords"],
                    symptom_free_text=payload["symptom_free_text"],
                    severity=int(payload["severity"]),
                    duration_days=int(payload["duration_days"] or 0),
                    progression=str(payload.get("progression")),
                    lifestyle_factors=payload["lifestyle_factors"],
                    existing_conditions_mentioned=payload["existing_conditions_mentioned"],
                    timeline_events=payload["timeline_events"],
                    has_attachments=False,
                    age_range=payload.get("age_range"),
                    sex=payload.get("sex"),
                    status="open",
                    created_at=created,
                    updated_at=created,
                )
                db.add(case)
                await db.commit()
                await db.refresh(case)

                for row in creds:
                    if row.get("email") == user_entity.email:
                        row["cases_created"] = row.get("cases_created", 0) + 1
                        break

                await run_ai_pipeline(db, case, dict(payload))

                reviewer = rng.choice(doctor_ids) if doctor_ids else None
                if status == "reviewed":
                    case.status = "reviewed"
                    case.reviewed_by_id = reviewer
                    db.add(case)
                    await db.commit()
                    if rng.random() > 0.55:
                        db.add(
                            DoctorNote(
                                case_id=case.id,
                                doctor_id=reviewer,
                                note_text=rng.choice(
                                    [
                                        "Airway-focused review documented; escalation thresholds discussed.",
                                        "Intermittent wheeze — reinforcing spacer use and follow-up triggers.",
                                        "Return precautions emphasized for escalating dyspnea or confusion.",
                                    ]
                                ),
                            )
                        )
                        await db.commit()
                elif status == "closed":
                    diag = rng.choice(
                        [
                            "Acute viral upper respiratory infection",
                            "Asthma exacerbation — mild–moderate",
                            "Community-acquired pneumonia — uncomplicated (suspected)",
                            "Acute bronchitis",
                            "COPD exacerbation — moderate",
                            "Acute sinusitis",
                            "Pleuritic chest pain — musculoskeletal overlap",
                            "Allergic airway inflammation overlap",
                        ]
                    )
                    case.status = "closed"
                    case.reviewed_by_id = reviewer
                    now = datetime.now(timezone.utc)
                    if days_ago >= 2:
                        closure = created + timedelta(days=rng.randint(1, days_ago - 1))
                    else:
                        closure = created + timedelta(hours=rng.randint(3, 36))
                    if closure > now:
                        closure = now - timedelta(hours=rng.randint(1, 12))
                    case.closed_at = closure
                    case.diagnosis_confirmed = True
                    case.confirmed_diagnosis = diag
                    case.final_assessment = (
                        "Structured outpatient review completed; trajectory favored conservative management."
                        if rng.random() > 0.4
                        else "Assessment filed; stabilization with symptom-guided precautions documented."
                    )
                    case.follow_up_plan = rng.choice(
                        [
                            "Primary-care follow-up within 72 hours if airway symptoms escalate.",
                            "Routine pulmonary revisit in roughly one week.",
                            "Urgent escalation if resting hypoxia or acute confusion emerges.",
                            "Written return precautions; supportive measures as tolerated.",
                        ]
                    )
                    db.add(case)
                    await db.commit()

        res_all = await db.execute(select(ClinicalCase).order_by(ClinicalCase.id.asc()))
        all_cases = list(res_all.scalars().all())
        sample_n = min(42, len(all_cases))
        appt_targets = rng.sample(all_cases, k=sample_n) if all_cases else []
        appointments_made = 0
        for case in appt_targets:
            doc_uid = case.assigned_doctor_id if case.assigned_doctor_id else rng.choice(doctor_ids)
            base_tm = case.created_at or datetime.now(timezone.utc)
            apt_requested = base_tm + timedelta(days=rng.randint(-2, 5), hours=rng.randint(0, 23))
            if apt_requested > datetime.now(timezone.utc):
                apt_requested = base_tm

            roll = rng.random()
            notes: str | None = None
            apt_status = "requested"
            scheduled_at: datetime | None = None
            if roll < 0.42:
                apt_status = "requested"
                scheduled_at = None
                notes = None
            elif roll < 0.72:
                apt_status = "approved"
                scheduled_at = apt_requested + timedelta(days=rng.randint(2, 18), hours=rng.randint(8, 17))
                notes = rng.choice(["Confirmed in-person pulmonary slot.", "Appointment approved; digital intake issued."])
            elif roll < 0.88:
                apt_status = "rescheduled"
                scheduled_at = apt_requested + timedelta(days=rng.randint(9, 24))
                notes = "Rescheduled per clinic capacity; outreach logged."
            elif roll < 0.96:
                apt_status = "cancelled"
                scheduled_at = None
                notes = "Cancelled after patient pivoted to telemedicine outreach."
            else:
                apt_status = "completed"
                scheduled_at = apt_requested + timedelta(days=rng.randint(1, 14))
                notes = "Visit completed; documentation filed."

            apt = Appointment(
                patient_id=case.patient_id,
                doctor_id=doc_uid,
                case_id=case.id,
                requested_at=apt_requested,
                scheduled_at=scheduled_at,
                status=apt_status,
                reason=rng.choice(APPOINTMENT_REASONS),
                visit_notes=notes,
                created_at=apt_requested,
            )
            db.add(apt)
            await db.commit()
            appointments_made += 1

        print("\n=== MedIntel workspace reset complete ===\n")
        print(f"Patients: {len(patient_rows)} · Doctors: {len(doctor_ids)} · Cases: {case_serial} · Appointments: {appointments_made}\n")
        for row in sorted(creds, key=lambda x: (x["role"] != "doctor", x["email"])):
            if row["role"] == "doctor":
                print(f"Doctor  | {row['email']:38} | {row['password']:18} | {row['full_name']}")
            else:
                print(
                    f"Patient | {row['email']:38} | {row['password']:18} | cases={row['cases_created']:2}"
                    f" | {row['full_name']} (age ~{row['age']})"
                )
        print(f"\nCases: {case_serial} · Appointments seeded: {appointments_made}\n")


if __name__ == "__main__":
    asyncio.run(main())
