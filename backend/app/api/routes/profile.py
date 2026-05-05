from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pathlib import Path

from app.api.deps import require_role, CurrentUser
from app.db.session import get_db
from app.models.profile import Patient, Doctor
from app.models.user import User
from app.schemas.profile import (
    PatientProfileRead,
    PatientProfileUpdate,
    AccountProfileRead,
    AccountProfileUpdate,
 )
from app.schemas.doctor import DoctorProfileRead, DoctorProfileUpdate


router = APIRouter(prefix="/profile", tags=["profile"])
STATIC_DIR = Path(__file__).resolve().parents[2] / "static"
AVATAR_DIR = STATIC_DIR / "avatars"
AVATAR_DIR.mkdir(parents=True, exist_ok=True)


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


@router.get("/account", response_model=AccountProfileRead)
async def get_account_profile(
    user: CurrentUser,
):
    return AccountProfileRead.model_validate(user)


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


@router.put("/account", response_model=AccountProfileRead)
async def update_account_profile(
    user: CurrentUser,                # No default first
    payload: AccountProfileUpdate,     # No default second
    db: AsyncSession = Depends(get_db),
    
):
    # NOTE: Narrow profile surface reduces sensitive fields reachable through this endpoint.
    # We accept any role by not enforcing role equality here; we just need authentication.
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.email is not None:
        # Basic normalization. Unique constraint errors will surface as 400.
        user.email = str(payload.email).strip().lower()
    try:
        await db.commit()
    except Exception as exc:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Unable to update account details.") from exc
    await db.refresh(user)
    return AccountProfileRead.model_validate(user)


@router.post("/avatar", response_model=AccountProfileRead)
async def upload_avatar(
    user: CurrentUser,                  # No default first
    file: UploadFile = File(...),       # Default (File) middle
    db: AsyncSession = Depends(get_db),
):
    # Validate content type & size (defense-in-depth; also prevents storing arbitrary files).
    ct = (file.content_type or "").lower()
    allowed = {
        "image/png": ".png",
        "image/jpeg": ".jpg",
        "image/webp": ".webp",
    }
    if ct not in allowed:
        raise HTTPException(status_code=400, detail="Unsupported image type. Use PNG, JPG, or WEBP.")

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty upload.")
    if len(data) > 2_000_000:
        raise HTTPException(status_code=400, detail="Image too large (max 2MB).")

    ext = allowed[ct]
    safe_name = f"user_{user.id}{ext}"
    out_path = AVATAR_DIR / safe_name
    out_path.write_bytes(data)

    user.avatar_url = f"/static/avatars/{safe_name}"
    await db.commit()
    await db.refresh(user)
    return AccountProfileRead.model_validate(user)
