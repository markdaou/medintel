from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api.deps import CurrentUser, require_role
from app.db.session import get_db
from app.models.appointment import Appointment
from app.models.user import User
from app.schemas.appointment import AppointmentCreate, AppointmentRead, AppointmentUpdate


router = APIRouter(prefix="/appointments", tags=["appointments"])


@router.post("", response_model=AppointmentRead, status_code=201)
async def create_appointment(
    payload: AppointmentCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("patient")),
):
    """Patient requests an appointment (optionally linked to a case)."""
    apt = Appointment(
        patient_id=user.id,
        doctor_id=payload.doctor_id,
        case_id=payload.case_id,
        scheduled_at=payload.requested_date,
        status="requested",
        reason=(payload.reason.strip() if payload.reason else None),
    )
    db.add(apt)
    await db.commit()
    await db.refresh(apt)
    return AppointmentRead.model_validate(apt)


@router.get("", response_model=list[AppointmentRead])
async def list_appointments(
    user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """List appointments: patient sees own; doctor sees assigned to them."""
    if user.role == "patient":
        stmt = select(Appointment).where(Appointment.patient_id == user.id).order_by(Appointment.created_at.desc())
    else:
        stmt = select(Appointment).where(Appointment.doctor_id == user.id).order_by(Appointment.created_at.desc())
    result = await db.execute(stmt)
    appointments = result.scalars().all()
    return [AppointmentRead.model_validate(a) for a in appointments]


@router.patch("/{appointment_id}", response_model=AppointmentRead)
async def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("doctor")),
):
    """Doctor approves, reschedules, or adds visit notes."""
    result = await db.execute(select(Appointment).where(Appointment.id == appointment_id))
    apt = result.scalar_one_or_none()
    if not apt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if apt.doctor_id != user.id:
        raise HTTPException(status_code=403, detail="Not your appointment")
    if payload.status is not None:
        apt.status = payload.status
    if payload.scheduled_at is not None:
        apt.scheduled_at = payload.scheduled_at
    if payload.visit_notes is not None:
        apt.visit_notes = payload.visit_notes
    await db.commit()
    await db.refresh(apt)
    return AppointmentRead.model_validate(apt)
