from fastapi import APIRouter, Depends

from app.modules.auth.auth_dependencies import current_user
from app.schemas.user_schema import UserResponse

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("/me", response_model=UserResponse)
def me(user=Depends(current_user)):
    return user
