from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, require_role
from app.db.session import get_db
from app.models.case import ClinicalCase, Prescription
from app.models.user import User
from app.schemas.case import CaseSubmit, CaseListItem, CaseRead, CaseClose, PrescriptionRead, DoctorNoteRead, SimilarCaseRead
from pydantic import BaseModel
from app.services.ai_pipeline import run_ai_pipeline, get_similar_cases_payload, reembed_confirmed_case
from app.services.audit import log_audit


router = APIRouter(prefix="/cases", tags=["cases"])


def _promote_to_reviewed(case: ClinicalCase, doctor_id: int) -> None:
    if case.status == "open":
        case.status = "reviewed"
        case.reviewed_by_id = doctor_id


@router.post("/submit", response_model=CaseRead, status_code=201)
async def submit_case(
    payload: CaseSubmit,
    user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Patient submits a new clinical case; AI pipeline runs and returns structured analysis."""
    if user.role != "patient":
        raise HTTPException(status_code=403, detail="Only patients can submit cases")

    case = ClinicalCase(
        patient_id=user.id,
        chief_complaint=payload.chief_complaint,
        symptom_keywords=payload.symptom_keywords,
        symptom_free_text=payload.symptom_free_text,
        severity=payload.severity,
        duration_days=payload.duration_days,
        progression=payload.progression,
        lifestyle_factors=payload.lifestyle_factors,
        existing_conditions_mentioned=payload.existing_conditions_mentioned,
        timeline_events=[te.model_dump() for te in payload.timeline_events],
        has_attachments=payload.has_attachments,
        age_range=payload.age_range,
        sex=payload.sex,
        status="open",
    )
    db.add(case)
    await db.commit()
    await db.refresh(case)

    await run_ai_pipeline(db, case, payload.model_dump())
    await log_audit(db, user.id, "case_submit", "case", case.id)

    # Patient-facing submit response should be fast and privacy-safe.
    # Similar-case retrieval is doctor-only and can be computed on clinician view.
    return _case_to_read(case, similar_cases=[])


@router.get("/patient", response_model=list[CaseListItem])
async def list_patient_cases(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("patient")),
):
    """List cases submitted by the authenticated patient."""
    stmt = (
        select(ClinicalCase)
        .where(ClinicalCase.patient_id == user.id)
        .order_by(ClinicalCase.created_at.desc())
    )
    result = await db.execute(stmt)
    cases = result.scalars().all()
    return [CaseListItem.model_validate(c) for c in cases]


@router.get("", response_model=list[CaseListItem])
async def list_cases_doctor(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("doctor")),
    urgency: Optional[str] = Query(None, pattern="^(LOW|MEDIUM|HIGH|EMERGENCY)$"),
    status_filter: Optional[str] = Query(None, alias="status", pattern="^(open|reviewed|closed)$"),
    assignment: str = Query("all", pattern="^(unassigned|mine|all)$"),
):
    """List all cases for doctor; optional filters by urgency and status."""
    stmt = select(ClinicalCase).order_by(ClinicalCase.created_at.desc())
    if urgency:
        stmt = stmt.where(ClinicalCase.urgency == urgency)
    if status_filter:
        stmt = stmt.where(ClinicalCase.status == status_filter)
    if assignment == "unassigned":
        stmt = stmt.where(ClinicalCase.assigned_doctor_id.is_(None))
    elif assignment == "mine":
        stmt = stmt.where(ClinicalCase.assigned_doctor_id == user.id)
    result = await db.execute(stmt)
    cases = result.scalars().all()
    return [CaseListItem.model_validate(c) for c in cases]


@router.get("/{case_id}", response_model=CaseRead)
async def get_case_detail(
    case_id: int,
    user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Full case details: patient sees own; doctor sees any. Includes prescriptions and doctor notes."""
    stmt = (
        select(ClinicalCase)
        .options(
            selectinload(ClinicalCase.prescriptions),
            selectinload(ClinicalCase.doctor_notes),
        )
        .where(ClinicalCase.id == case_id)
    )
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    if user.role == "patient" and case.patient_id != user.id:
        raise HTTPException(status_code=403, detail="Not allowed to access this case")

    similar_cases = []
    if user.role == "doctor":
        similar_cases = await get_similar_cases_payload(db, case, limit=5)
    return _case_to_read(case, similar_cases=similar_cases)


class DoctorNoteCreate(BaseModel):
    note_text: str


@router.post("/{case_id}/notes", response_model=CaseRead)
async def add_doctor_note(
    case_id: int,
    body: DoctorNoteCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("doctor")),
):
    """Doctor adds a follow-up note to a case."""
    from app.models.case import DoctorNote
    stmt = (
        select(ClinicalCase)
        .options(
            selectinload(ClinicalCase.prescriptions),
            selectinload(ClinicalCase.doctor_notes),
        )
        .where(ClinicalCase.id == case_id)
    )
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    if case.assigned_doctor_id and case.assigned_doctor_id != user.id:
        raise HTTPException(status_code=403, detail="Case assigned to another doctor")
    case.assigned_doctor_id = case.assigned_doctor_id or user.id
    _promote_to_reviewed(case, user.id)
    note_text = (body.note_text or "").strip()
    if not note_text:
        raise HTTPException(status_code=400, detail="note_text required")
    db.add(DoctorNote(case_id=case.id, doctor_id=user.id, note_text=note_text))
    await db.commit()
    await db.refresh(case)
    similar_cases = await get_similar_cases_payload(db, case, limit=5)
    return _case_to_read(case, similar_cases=similar_cases)


def _case_to_read(case: ClinicalCase, similar_cases: list[dict] | None = None) -> CaseRead:
    data = CaseRead.model_validate(case).model_dump()
    data["prescriptions"] = [PrescriptionRead.model_validate(p) for p in (case.prescriptions or [])]
    data["doctor_notes"] = [DoctorNoteRead.model_validate(n) for n in (case.doctor_notes or [])]
    data["similar_cases"] = [SimilarCaseRead.model_validate(sc) for sc in (similar_cases or [])]
    return CaseRead(**data)


@router.post("/{case_id}/close", response_model=CaseRead)
async def close_case(
  case_id: int,
  payload: CaseClose,
  db: AsyncSession = Depends(get_db),
  user: User = Depends(require_role("doctor")),
):
    """Doctor closes case with final assessment, follow-up plan, and prescriptions."""
    stmt = (
        select(ClinicalCase)
        .options(
            selectinload(ClinicalCase.prescriptions),
            selectinload(ClinicalCase.doctor_notes),
        )
        .where(ClinicalCase.id == case_id)
    )
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    if case.assigned_doctor_id and case.assigned_doctor_id != user.id:
        raise HTTPException(status_code=403, detail="Case assigned to another doctor")
    if case.status == "closed":
        raise HTTPException(status_code=400, detail="Case already closed")

    from datetime import datetime, timezone
    case.reviewed_by_id = user.id
    case.assigned_doctor_id = case.assigned_doctor_id or user.id
    case.status = "closed"
    case.final_assessment = payload.final_assessment
    case.confirmed_diagnosis = (payload.final_assessment or "").strip()[:255] or None
    case.diagnosis_confirmed = True
    case.follow_up_plan = payload.follow_up_plan
    case.closed_at = datetime.now(timezone.utc)
    for p in payload.prescriptions:
        db.add(Prescription(
            case_id=case.id,
            doctor_id=user.id,
            name=p.name,
            dosage=p.dosage,
            duration=p.duration,
            notes=p.notes,
        ))
    await log_audit(db, user.id, "case_close", "case", case.id)
    await db.commit()
    await db.refresh(case)
    # Feedback loop: confirmed diagnosis strengthens future retrieval.
    await reembed_confirmed_case(db, case)
    similar_cases = await get_similar_cases_payload(db, case, limit=5)
    return _case_to_read(case, similar_cases=similar_cases)


@router.patch("/{case_id}/claim", response_model=CaseRead)
async def claim_case(
    case_id: int,
    user: User = Depends(require_role("doctor")),
    db: AsyncSession = Depends(get_db),
):
    """Claim an unassigned case. If already assigned to another doctor, returns 409."""
    stmt = (
        select(ClinicalCase)
        .options(
            selectinload(ClinicalCase.prescriptions),
            selectinload(ClinicalCase.doctor_notes),
        )
        .where(ClinicalCase.id == case_id)
    )
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    if case.assigned_doctor_id and case.assigned_doctor_id != user.id:
        raise HTTPException(status_code=409, detail="Case already claimed by another doctor")
    if not case.assigned_doctor_id:
        case.assigned_doctor_id = user.id
        await log_audit(db, user.id, "case_claim", "case", case.id)
    _promote_to_reviewed(case, user.id)
    await db.commit()
    await db.refresh(case)
    similar_cases = await get_similar_cases_payload(db, case, limit=5)
    return _case_to_read(case, similar_cases=similar_cases)
