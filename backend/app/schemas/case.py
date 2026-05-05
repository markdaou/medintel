from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

UrgencyLevel = Literal["LOW", "MEDIUM", "HIGH", "EMERGENCY"]
CaseStatus = Literal["open", "reviewed", "closed"]


class TimelineEvent(BaseModel):
    label: str
    day_offset: int


class CaseSubmit(BaseModel):
    """Payload for POST /cases/submit – patient case submission."""

    chief_complaint: str = Field(..., min_length=1, max_length=2000)
    symptom_keywords: list[str] = Field(default_factory=list)
    symptom_free_text: Optional[str] = None
    severity: int = Field(..., ge=1, le=10)
    duration_days: Optional[int] = Field(None, ge=0, le=3650)
    progression: Optional[str] = None
    lifestyle_factors: list[str] = Field(default_factory=list)
    existing_conditions_mentioned: list[str] = Field(default_factory=list)
    timeline_events: list[TimelineEvent] = Field(default_factory=list)
    has_attachments: bool = False
    age_range: Optional[str] = None
    sex: Optional[Literal["male", "female", "other"]] = None


class Hypothesis(BaseModel):
    name: str
    confidence: Literal["low", "medium", "high"]
    supporting_symptoms: list[str]
    contradicting_symptoms: list[str]
    similar_case_ids: list[int]


class Explainability(BaseModel):
    narrative_summary: str
    red_flags: list[str]
    symptoms_that_mattered_most: list[str]
    model_limitations: str


class PrescriptionRead(BaseModel):
    id: int
    name: str
    dosage: Optional[str]
    duration: Optional[str]
    notes: Optional[str]

    class Config:
        from_attributes = True


class DoctorNoteRead(BaseModel):
    id: int
    note_text: str
    created_at: datetime

    class Config:
        from_attributes = True


class SimilarCaseRead(BaseModel):
    id: int
    canonical_text: Optional[str]
    chief_complaint: Optional[str] = None
    summary_line: Optional[str] = None
    symptom_tags: list[str] = Field(default_factory=list)
    diagnosis: Optional[str] = None
    doctor_confirmed: bool = False
    similarity_note: Optional[str] = None
    distance: Optional[float] = None
    created_at: datetime
    urgency: Optional[UrgencyLevel]
    status: CaseStatus


class CaseRead(BaseModel):
    id: int
    patient_id: int
    assigned_doctor_id: Optional[int]
    chief_complaint: Optional[str]
    symptom_keywords: list[str]
    symptom_free_text: Optional[str]
    severity: int
    duration_days: Optional[int]
    progression: Optional[str]
    lifestyle_factors: list[str]
    existing_conditions_mentioned: list[str]
    timeline_events: Optional[list[dict]]
    has_attachments: bool
    age_range: Optional[str]
    sex: Optional[str]
    canonical_text: Optional[str]
    status: str
    urgency: Optional[UrgencyLevel]
    rule_based_flags: Optional[list[str]]
    ml_urgency_score: Optional[float]
    hypotheses: Optional[list[dict]]
    risk_factors: Optional[list[str]]
    next_steps: Optional[list[str]]
    ai_confidence: Optional[float]
    explainability: Optional[dict]
    final_assessment: Optional[str]
    follow_up_plan: Optional[str]
    closed_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    prescriptions: list[PrescriptionRead] = Field(default_factory=list)
    doctor_notes: list[DoctorNoteRead] = Field(default_factory=list)
    similar_cases: list[SimilarCaseRead] = Field(default_factory=list)

    class Config:
        from_attributes = True


class CaseListItem(BaseModel):
    id: int
    patient_id: int
    assigned_doctor_id: Optional[int]
    chief_complaint: Optional[str]
    status: CaseStatus
    urgency: Optional[UrgencyLevel]
    ml_urgency_score: Optional[float]
    severity: int
    created_at: datetime

    class Config:
        from_attributes = True


class CaseClose(BaseModel):
    """Payload for POST /cases/{id}/close – doctor closes case with assessment and prescriptions."""

    final_assessment: str = Field(..., min_length=1, max_length=10000)
    follow_up_plan: str = Field(..., min_length=1, max_length=5000)
    prescriptions: list["PrescriptionEntry"] = Field(default_factory=list)


class PrescriptionEntry(BaseModel):
    name: str = Field(..., max_length=255)
    dosage: Optional[str] = None
    duration: Optional[str] = None
    notes: Optional[str] = None


CaseClose.model_rebuild()
