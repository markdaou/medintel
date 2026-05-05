from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class AppointmentCreate(BaseModel):
    """Patient requests an appointment; optionally linked to a case."""

    doctor_id: int
    case_id: Optional[int] = None
    requested_date: Optional[datetime] = None
    reason: Optional[str] = None


class AppointmentProposeAlternate(BaseModel):
    """Doctor suggests a nearby slot; optional short note."""

    proposed_scheduled_at: datetime
    alternate_message: Optional[str] = None


class AppointmentRead(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    case_id: Optional[int]
    requested_at: datetime
    scheduled_at: Optional[datetime]
    proposed_scheduled_at: Optional[datetime] = None
    alternate_message: Optional[str] = None
    status: str
    reason: Optional[str]
    visit_notes: Optional[str]
    created_at: datetime
    case_chief_complaint: Optional[str] = None

    class Config:
        from_attributes = True


class AppointmentUpdate(BaseModel):
    """Doctor approves/reschedules or adds visit notes."""

    status: Optional[str] = Field(
        None,
        pattern="^(approved|rescheduled|completed|cancelled|alternate_proposed)$",
    )
    scheduled_at: Optional[datetime] = None
    proposed_scheduled_at: Optional[datetime] = None
    alternate_message: Optional[str] = None
    visit_notes: Optional[str] = None
