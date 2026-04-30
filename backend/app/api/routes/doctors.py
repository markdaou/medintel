from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser
from app.db.session import get_db
from app.models.user import User
from app.schemas.doctor import DoctorListItem


router = APIRouter(prefix="/doctors", tags=["doctors"])


@router.get("", response_model=list[DoctorListItem])
async def list_doctors(
    user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """List doctors available for appointment booking (safe public fields only)."""
    stmt = (
        select(User)
        .options(selectinload(User.doctor_profile))
        .where(User.role == "doctor", User.is_active.is_(True))
        .order_by(User.full_name.asc())
    )
    result = await db.execute(stmt)
    doctors = result.scalars().all()
    return [
        DoctorListItem(
            id=d.id,
            full_name=d.full_name,
            specialty=(d.doctor_profile.specialty if d.doctor_profile else None),
        )
        for d in doctors
    ]

