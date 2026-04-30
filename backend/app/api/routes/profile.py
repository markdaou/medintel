from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api.deps import require_role
from app.db.session import get_db
from app.models.profile import Patient, Doctor
from app.models.user import User
from app.schemas.profile import PatientProfileRead, PatientProfileUpdate
from app.schemas.doctor import DoctorProfileRead, DoctorProfileUpdate


router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/patient", response_model=PatientProfileRead)
async def get_patient_profile(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("patient")),
):
    """Get current patient's profile (readable by assigned doctor in future)."""
    result = await db.execute(select(Patient).where(Patient.user_id == user.id))
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Patient profile not found")
    return PatientProfileRead.model_validate(profile)


@router.put("/patient", response_model=PatientProfileRead)
async def update_patient_profile(
    payload: PatientProfileUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("patient")),
):
    """Update own profile. Editable only by the patient."""
    result = await db.execute(select(Patient).where(Patient.user_id == user.id))
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Patient profile not found")
    if payload.date_of_birth is not None:
        profile.date_of_birth = payload.date_of_birth
    if payload.height_cm is not None:
        profile.height_cm = payload.height_cm
    if payload.weight_kg is not None:
        profile.weight_kg = payload.weight_kg
    if payload.chronic_conditions is not None:
        profile.chronic_conditions = payload.chronic_conditions
    if payload.allergies is not None:
        profile.allergies = payload.allergies
    await db.commit()
    await db.refresh(profile)
    return PatientProfileRead.model_validate(profile)


@router.get("/doctor", response_model=DoctorProfileRead)
async def get_doctor_profile(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("doctor")),
):
    result = await db.execute(select(Doctor).where(Doctor.user_id == user.id))
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Doctor profile not found")
    return DoctorProfileRead.model_validate(profile)


@router.put("/doctor", response_model=DoctorProfileRead)
async def update_doctor_profile(
    payload: DoctorProfileUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("doctor")),
):
    result = await db.execute(select(Doctor).where(Doctor.user_id == user.id))
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Doctor profile not found")
    if payload.specialty is not None:
        profile.specialty = payload.specialty
    if payload.organization is not None:
        profile.organization = payload.organization
    await db.commit()
    await db.refresh(profile)
    return DoctorProfileRead.model_validate(profile)
