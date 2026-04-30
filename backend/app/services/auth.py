from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.user import User
from app.models.profile import Patient, Doctor
from app.schemas.auth import UserCreate, UserLogin, UserRead, Token, UserRole
from datetime import date


class AuthService:
    """Authentication and user-management related operations."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def register_user(self, data: UserCreate) -> UserRead:
        email = str(data.email).strip().lower()
        existing = await self.db.execute(select(User).where(User.email == email))
        if existing.scalar_one_or_none():
            raise ValueError("Email already registered")

        user = User(
            email=email,
            full_name=(data.full_name or "").strip(),
            role=data.role,
            hashed_password=get_password_hash(data.password),
        )
        self.db.add(user)
        await self.db.flush()
        if data.role == "patient":
            patient = Patient(user_id=user.id)
            if data.height_cm is not None:
                patient.height_cm = data.height_cm
            if data.weight_kg is not None:
                patient.weight_kg = data.weight_kg
            if data.age is not None:
                # Approximate DOB from age (keeps client UX simple).
                today = date.today()
                year = max(today.year - int(data.age), 1900)
                patient.date_of_birth = date(year, 1, 1)
            self.db.add(patient)
        else:
            doctor = Doctor(user_id=user.id)
            if data.organization:
                doctor.organization = data.organization.strip()
            self.db.add(doctor)
        await self.db.commit()
        await self.db.refresh(user)
        return UserRead.model_validate(user)

    async def authenticate(self, data: UserLogin, required_role: UserRole | None = None) -> Token:
        email = str(data.email).strip().lower()
        result = await self.db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()
        password_ok = False
        if user:
            try:
                password_ok = verify_password(data.password, user.hashed_password)
            except Exception:
                # Never leak crypto/backend details to callers.
                password_ok = False
        if not user or not password_ok:
            raise ValueError("Invalid email or password")
        if required_role is not None and user.role != required_role:
            raise ValueError(f"Please sign in from the {required_role.capitalize()} portal.")
        token = create_access_token(sub=str(user.id), role=user.role)
        return Token(access_token=token, role=user.role)

