from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field
from pydantic import EmailStr


class PatientProfileRead(BaseModel):
    id: int
    user_id: int
    date_of_birth: Optional[date] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    chronic_conditions: list[str] = Field(default_factory=list)
    allergies: list[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class PatientProfileUpdate(BaseModel):
    date_of_birth: Optional[date] = None
    height_cm: Optional[float] = Field(None, ge=0, le=300)
    weight_kg: Optional[float] = Field(None, ge=0, le=500)
    chronic_conditions: list[str] = Field(default_factory=list, max_length=100)
    allergies: list[str] = Field(default_factory=list, max_length=100)


class AccountProfileRead(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    avatar_url: str | None = None

    class Config:
        from_attributes = True


class AccountProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=3, max_length=255)
    email: EmailStr | None = None
