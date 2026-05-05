from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentUser, require_role
from app.db.session import get_db
from app.models.appointment import Appointment
from app.models.case import ClinicalCase
from app.models.user import User
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentProposeAlternate,
    AppointmentRead,
    AppointmentUpdate,
)

router = APIRouter(prefix="/appointments", tags=["appointments"])

_APPROVED_BLOCKED = ("approved",)


def _minute_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    dt = dt.astimezone(timezone.utc)
    return dt.replace(second=0, microsecond=0)


async def _doctor_has_blocking_slot(
    db: AsyncSession,
    doctor_id: int,
    slot: datetime,
    *,
    exclude_appointment_id: int | None,
) -> bool:
    key = _minute_utc(slot)
    result = await db.execute(
        select(Appointment).where(
            Appointment.doctor_id == doctor_id,
            Appointment.status.in_(_APPROVED_BLOCKED),
            Appointment.scheduled_at.is_not(None),
        )
    )
    for row in result.scalars().all():
        if exclude_appointment_id is not None and row.id == exclude_appointment_id:
            continue
        if row.scheduled_at and _minute_utc(row.scheduled_at) == key:
            return True
    return False


@router.post("", response_model=AppointmentRead, status_code=201)
async def create_appointment(
    payload: AppointmentCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("patient")),
):
    """Patient requests an appointment (optionally linked to a case)."""
    slot = payload.requested_date
    if slot is not None:
        clash = await _doctor_has_blocking_slot(db, payload.doctor_id, slot, exclude_appointment_id=None)
        if clash:
            raise HTTPException(
                status_code=409,
                detail="This doctor already has an approved appointment in that minute slot.",
            )

    apt = Appointment(
        patient_id=user.id,
        doctor_id=payload.doctor_id,
        case_id=payload.case_id,
        scheduled_at=slot,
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
    case_ids = [a.case_id for a in appointments if a.case_id is not None]
    chief_by_case: dict[int, str | None] = {}
    if case_ids:
        cr = await db.execute(
            select(ClinicalCase.id, ClinicalCase.chief_complaint).where(ClinicalCase.id.in_(case_ids))
        )
        for cid, cc in cr.all():
            chief_by_case[int(cid)] = (cc or "").strip() or None

    out: list[AppointmentRead] = []
    for a in appointments:
        data = AppointmentRead.model_validate(a).model_dump()
        if a.case_id is not None:
            data["case_chief_complaint"] = chief_by_case.get(a.case_id)
        out.append(AppointmentRead(**data))
    return out


@router.patch("/{appointment_id}", response_model=AppointmentRead)
async def update_appointment(
    appointment_id: int,
    payload: AppointmentUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("doctor")),
):
    """Doctor approves, reschedules, proposes alternate times, or adds visit notes."""
    result = await db.execute(select(Appointment).where(Appointment.id == appointment_id))
    apt = result.scalar_one_or_none()
    if not apt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if apt.doctor_id != user.id:
        raise HTTPException(status_code=403, detail="Not your appointment")

    new_status = payload.status
    if new_status is not None:
        apt.status = new_status

    if payload.scheduled_at is not None:
        apt.scheduled_at = payload.scheduled_at

    if payload.proposed_scheduled_at is not None:
        apt.proposed_scheduled_at = payload.proposed_scheduled_at

    if payload.alternate_message is not None:
        apt.alternate_message = payload.alternate_message.strip() or None

    if payload.visit_notes is not None:
        apt.visit_notes = payload.visit_notes

    # Enforce no double-booking when moving into an approved, time-bound state.
    if apt.status == "approved" and apt.scheduled_at is not None:
        clash = await _doctor_has_blocking_slot(
            db, apt.doctor_id, apt.scheduled_at, exclude_appointment_id=apt.id
        )
        if clash:
            raise HTTPException(
                status_code=409,
                detail="Another approved appointment already occupies that time slot.",
            )

    if apt.status == "alternate_proposed" and apt.proposed_scheduled_at is None:
        raise HTTPException(status_code=400, detail="Proposed appointment time required for alternate proposal.")

    if apt.status == "approved":
        apt.proposed_scheduled_at = None
        apt.alternate_message = None

    await db.commit()
    await db.refresh(apt)
    return AppointmentRead.model_validate(apt)


@router.post("/{appointment_id}/propose-alternate", response_model=AppointmentRead)
async def propose_alternate_slot(
    appointment_id: int,
    payload: AppointmentProposeAlternate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("doctor")),
):
    """Doctor proposes a nearby slot — patient must accept before it finalizes."""
    result = await db.execute(select(Appointment).where(Appointment.id == appointment_id))
    apt = result.scalar_one_or_none()
    if not apt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if apt.doctor_id != user.id:
        raise HTTPException(status_code=403, detail="Not your appointment")
    if apt.status not in ("requested", "alternate_proposed"):
        raise HTTPException(status_code=400, detail="Cannot propose an alternate time for this appointment state.")

    prop = payload.proposed_scheduled_at
    if prop.tzinfo is None:
        prop = prop.replace(tzinfo=timezone.utc)
    else:
        prop = prop.astimezone(timezone.utc)

    clash = await _doctor_has_blocking_slot(db, apt.doctor_id, prop, exclude_appointment_id=apt.id)
    if clash:
        raise HTTPException(
            status_code=409,
            detail="This doctor already has an approved appointment in that minute slot.",
        )

    apt.proposed_scheduled_at = prop
    apt.alternate_message = (payload.alternate_message or "").strip() or None
    apt.status = "alternate_proposed"
    try:
        await db.commit()
        await db.refresh(apt)
    except SQLAlchemyError as exc:
        await db.rollback()
        inner = getattr(exc, "orig", None) or exc
        raise HTTPException(
            status_code=503,
            detail=f"Could not save the proposed time: {inner}",
        ) from exc
    return AppointmentRead.model_validate(apt)


@router.post("/{appointment_id}/accept-alternate", response_model=AppointmentRead)
async def accept_alternate_slot(
    appointment_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_role("patient")),
):
    """Patient accepts doctor-proposed timing — finalizes schedule if still free."""
    result = await db.execute(select(Appointment).where(Appointment.id == appointment_id))
    apt = result.scalar_one_or_none()
    if not apt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if apt.patient_id != user.id:
        raise HTTPException(status_code=403, detail="Not your appointment")
    if apt.status != "alternate_proposed" or apt.proposed_scheduled_at is None:
        raise HTTPException(status_code=400, detail="No alternate time is waiting for acceptance.")

    prop = apt.proposed_scheduled_at
    clash = await _doctor_has_blocking_slot(db, apt.doctor_id, prop, exclude_appointment_id=apt.id)
    if clash:
        raise HTTPException(
            status_code=409,
            detail="That slot was taken by another approved appointment; ask your doctor for a new time.",
        )

    apt.scheduled_at = prop
    apt.proposed_scheduled_at = None
    apt.alternate_message = None
    apt.status = "approved"
    await db.commit()
    await db.refresh(apt)
    return AppointmentRead.model_validate(apt)
