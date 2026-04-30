from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class AppointmentCreate(BaseModel):
    """Patient requests an appointment; optionally linked to a case."""

    doctor_id: int
    case_id: Optional[int] = None
    requested_date: Optional[datetime] = None
    reason: Optional[str] = None


class AppointmentRead(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    case_id: Optional[int]
    requested_at: datetime
    scheduled_at: Optional[datetime]
    status: str
    reason: Optional[str]
    visit_notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class AppointmentUpdate(BaseModel):
    """Doctor approves/reschedules or adds visit notes."""

    status: Optional[str] = Field(None, pattern="^(approved|rescheduled|completed|cancelled)$")
    scheduled_at: Optional[datetime] = None
    visit_notes: Optional[str] = None
