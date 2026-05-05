from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, model_validator


UserRole = Literal["doctor", "patient"]


class Token(BaseModel):
    """JWT access token returned after successful authentication."""

    access_token: str
    token_type: str = "bearer"
    role: UserRole


class TokenPayload(BaseModel):
    """Payload stored inside JWT (kept minimal for security)."""

    sub: str  # user id
    role: UserRole
    exp: int


class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=3, max_length=255)
    role: UserRole
    avatar_url: str | None = None


class UserCreate(BaseModel):
    """
    Registration payload.

    Backwards compatible with earlier versions that sent `full_name`.
    For presentation-ready UX we also allow `first_name`/`last_name` and
    optional role-specific profile fields.
    """

    email: EmailStr
    role: UserRole
    password: str = Field(..., min_length=8, max_length=128)

    # Name (either `full_name` OR `first_name` + `last_name`)
    full_name: str | None = Field(default=None, min_length=3, max_length=255)
    first_name: str | None = Field(default=None, min_length=1, max_length=128)
    last_name: str | None = Field(default=None, min_length=1, max_length=128)

    # Patient profile (optional)
    age: int | None = Field(default=None, ge=0, le=120)
    height_cm: float | None = Field(default=None, ge=0, le=300)
    weight_kg: float | None = Field(default=None, ge=0, le=500)

    # Doctor profile (optional)
    organization: str | None = Field(default=None, min_length=2, max_length=255)

    @model_validator(mode="after")
    def _normalize_name(self) -> "UserCreate":
        if self.full_name and self.full_name.strip():
            self.full_name = self.full_name.strip()
            return self
        fn = (self.first_name or "").strip()
        ln = (self.last_name or "").strip()
        combined = " ".join([p for p in [fn, ln] if p])
        if len(combined) < 3:
            raise ValueError("Please provide a full name (or first name + last name).")
        self.full_name = combined
        return self


class UserLogin(BaseModel):
    role: UserRole
    email: EmailStr
    password: str


class UserRead(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

