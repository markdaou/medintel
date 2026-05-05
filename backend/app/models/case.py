from datetime import datetime
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from app.db.session import Base

try:
    from pgvector.sqlalchemy import Vector
    HAS_VECTOR = True
except ImportError:
    HAS_VECTOR = False


def _vector_column():
    if HAS_VECTOR:
        return Column(Vector(384), nullable=True)
    return Column(JSONB, nullable=True)


class ClinicalCase(Base):
    """Clinical case: structured symptoms, canonical text, embedding, status, AI outputs."""

    __tablename__ = "cases"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assigned_doctor_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    chief_complaint = Column(Text, nullable=True)
    symptom_keywords = Column(JSONB, nullable=False, default=list)
    symptom_free_text = Column(Text, nullable=True)
    severity = Column(Integer, nullable=False)
    duration_days = Column(Integer, nullable=True)
    progression = Column(Text, nullable=True)
    lifestyle_factors = Column(JSONB, default=list, nullable=False)
    existing_conditions_mentioned = Column(JSONB, default=list, nullable=False)
    timeline_events = Column(JSONB, nullable=True)
    has_attachments = Column(Boolean, default=False, nullable=False)

    age_range = Column(String(32), nullable=True)
    sex = Column(String(16), nullable=True)

    canonical_text = Column(Text, nullable=True)
    embedding = _vector_column()

    status = Column(String(32), nullable=False, default="open")
    urgency = Column(String(32), nullable=True)
    rule_based_flags = Column(JSONB, nullable=True)
    ml_urgency_score = Column(Float, nullable=True)
    hypotheses = Column(JSONB, nullable=True)
    risk_factors = Column(JSONB, nullable=True)
    next_steps = Column(JSONB, nullable=True)
    ai_confidence = Column(Float, nullable=True)
    explainability = Column(JSONB, nullable=True)

    final_assessment = Column(Text, nullable=True)
    confirmed_diagnosis = Column(String(255), nullable=True)
    diagnosis_confirmed = Column(Boolean, default=False, nullable=False)
    follow_up_plan = Column(Text, nullable=True)
    closed_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    patient = relationship("User", foreign_keys=[patient_id], lazy="selectin")
    assigned_doctor = relationship("User", foreign_keys=[assigned_doctor_id], lazy="selectin")
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_id], lazy="selectin")
    prescriptions = relationship(
        "Prescription",
        back_populates="case",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    doctor_notes = relationship(
        "DoctorNote",
        back_populates="case",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class Prescription(Base):
    """Prescription entry when a doctor closes a case."""

    __tablename__ = "prescriptions"

    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(Integer, ForeignKey("cases.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    dosage = Column(String(128), nullable=True)
    duration = Column(String(128), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)

    case = relationship("ClinicalCase", back_populates="prescriptions")


class DoctorNote(Base):
    """Progress note by a doctor on a case."""

    __tablename__ = "doctor_notes"

    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(Integer, ForeignKey("cases.id", ondelete="CASCADE"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    note_text = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)

    case = relationship("ClinicalCase", back_populates="doctor_notes")


class AuditLog(Base):
    """Audit log for security and traceability."""

    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(128), nullable=False)
    entity = Column(String(64), nullable=False)
    entity_id = Column(Integer, nullable=True)
    meta = Column("metadata", JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow)
