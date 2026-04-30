from typing import Optional

from pydantic import BaseModel


class DoctorListItem(BaseModel):
    id: int
    full_name: str
    specialty: Optional[str] = None


class DoctorProfileRead(BaseModel):
    id: int
    user_id: int
    specialty: Optional[str] = None
    organization: Optional[str] = None

    class Config:
        from_attributes = True


class DoctorProfileUpdate(BaseModel):
    specialty: Optional[str] = None
    organization: Optional[str] = None

