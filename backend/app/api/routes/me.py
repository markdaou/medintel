from fastapi import APIRouter

from app.api.deps import CurrentUser
from app.schemas.auth import UserRead


router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=UserRead)
async def read_current_user(user: CurrentUser) -> UserRead:
    """Return the currently authenticated user."""
    return UserRead.model_validate(user)

