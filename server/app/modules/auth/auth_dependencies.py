from time import time
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config.security_config import require_local_token
from app.db.session import get_db
from app.errors.custom_exceptions import AppException
from app.errors.error_codes import SESSION_EXPIRED
from app.modules.auth.auth_repository import AuthRepository
from app.utils.jwt_utils import decode_token

DbSession = Annotated[Session, Depends(get_db)]


session_bearer = HTTPBearer(scheme_name="SessionJWT", auto_error=False)


def require_session(request: Request, db: DbSession, _local=Depends(require_local_token), authorization: HTTPAuthorizationCredentials | None = Depends(session_bearer)):
    if not authorization:
        raise AppException(401, SESSION_EXPIRED, "Connect to Lumi to continue.")
    claims = decode_token(authorization.credentials, request.app.state.config)
    session = AuthRepository(db).get(claims["jti"])
    if not session or session.expires_at <= int(time()) or session.expires_at != claims["exp"]:
        raise AppException(401, SESSION_EXPIRED, "Your session has expired. Reconnect to Lumi.")
    return claims
