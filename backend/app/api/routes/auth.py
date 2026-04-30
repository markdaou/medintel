from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.auth import Token, UserCreate, UserLogin, UserRead
from app.services.auth import AuthService


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=201)
async def register_user(data: UserCreate, db: AsyncSession = Depends(get_db)) -> UserRead:
    """Register a new user with Doctor/Patient role.

    Note: This endpoint is intended for academic/demo use. In a real hospital
    environment, user provisioning would be integrated with the institution's
    identity provider instead of open self-registration.
    """
    service = AuthService(db)
    try:
        return await service.register_user(data)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.post("/login", response_model=Token)
async def login(data: UserLogin, db: AsyncSession = Depends(get_db)) -> Token:
    """Issue a JWT bearer token given valid credentials. Role must match selected role."""
    service = AuthService(db)
    try:
        return await service.authenticate(data, required_role=data.role)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc

