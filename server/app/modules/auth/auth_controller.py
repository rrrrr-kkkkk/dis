from fastapi import APIRouter, Depends, Request, Response

from app.config.security_config import require_local_token
from app.modules.auth.auth_dependencies import DbSession, require_session
from app.modules.auth.auth_service import AuthService
from app.modules.connection.connection_controller import connection_info
from app.schemas.auth_schema import SessionResponse
from app.schemas.connection_schema import ConnectionResponse

router = APIRouter(prefix="/api/auth", tags=["Authentication"], dependencies=[Depends(require_local_token)])


@router.post("/session", response_model=SessionResponse)
def create_session(db: DbSession, request: Request, response: Response):
    request.app.state.session_limiter.check()
    info = connection_info(request)
    session = AuthService(db, request.app.state.config).create_session()
    response.headers["Cache-Control"] = "no-store"
    return SessionResponse(**info.model_dump(), **session)


@router.get("/session", response_model=ConnectionResponse, dependencies=[Depends(require_session)])
def session_status(request: Request):
    return connection_info(request)


@router.delete("/session", status_code=204)
def revoke_session(db: DbSession, request: Request, claims=Depends(require_session)):
    AuthService(db, request.app.state.config).revoke_session(claims["jti"])
    return Response(status_code=204)
