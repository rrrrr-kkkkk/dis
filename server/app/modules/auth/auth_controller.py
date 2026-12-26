from fastapi import APIRouter, Depends, Request, Response

from app.config.security_config import require_local_token
from app.modules.auth.auth_dependencies import DbSession, require_session
from app.modules.auth.auth_service import AuthService
from app.schemas.auth_schema import (
    EmailAvailabilityRequest,
    EmailAvailabilityResponse,
    LoginRequest,
    LoginResponse,
    RegisterRequest,
)
from app.schemas.user_schema import UserResponse

router = APIRouter(prefix="/api/auth", tags=["Authentication"], dependencies=[Depends(require_local_token)])


@router.post("/email/availability", response_model=EmailAvailabilityResponse)
def email_availability(data: EmailAvailabilityRequest, db: DbSession, request: Request):
    request.app.state.email_limiter.check()
    return EmailAvailabilityResponse(available=AuthService(db, request.app.state.config).email_available(data.email))


@router.post("/register", response_model=UserResponse, status_code=201)
def register(data: RegisterRequest, db: DbSession, request: Request):
    return AuthService(db, request.app.state.config).register(data)


@router.post("/login", response_model=LoginResponse)
def login(data: LoginRequest, db: DbSession, request: Request):
    request.app.state.login_limiter.check()
    return AuthService(db, request.app.state.config).login(data)


@router.post("/logout", status_code=204)
def logout(db: DbSession, request: Request, claims=Depends(require_session)):
    AuthService(db, request.app.state.config).logout(claims["jti"])
    return Response(status_code=204)
