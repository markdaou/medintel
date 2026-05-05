from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text

from app.db.session import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Appointment(Base):
    """Patient-requested appointment; doctor can approve/reschedule and add visit notes."""

    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    case_id = Column(Integer, ForeignKey("cases.id", ondelete="SET NULL"), nullable=True)
    requested_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)
    scheduled_at = Column(DateTime(timezone=True), nullable=True)
    proposed_scheduled_at = Column(DateTime(timezone=True), nullable=True)
    alternate_message = Column(Text, nullable=True)
    status = Column(String(32), nullable=False, default="requested")
    reason = Column(Text, nullable=True)
    visit_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now)
