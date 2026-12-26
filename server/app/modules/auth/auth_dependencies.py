from time import time
from typing import Annotated

from fastapi import Depends, Header, Request
from sqlalchemy.orm import Session

from app.config.security_config import require_local_token
from app.db.session import get_db
from app.errors.custom_exceptions import AppException
from app.modules.auth.auth_repository import AuthRepository
from app.modules.users.user_repository import UserRepository
from app.modules.users.user_service import UserService
from app.utils.jwt_utils import decode_token

DbSession = Annotated[Session, Depends(get_db)]


def require_session(request: Request, db: DbSession, _local=Depends(require_local_token), authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise AppException(401, "SESSION_EXPIRED", "Sign in to continue.")
    claims = decode_token(authorization[7:], request.app.state.config)
    try:
        user_id = int(claims["sub"])
    except (TypeError, ValueError) as exc:
        raise AppException(401, "SESSION_EXPIRED", "Sign in to continue.") from exc
    session = AuthRepository(db).get(claims["jti"])
    if not session or session.user_id != user_id or session.expires_at <= int(time()):
        raise AppException(401, "SESSION_EXPIRED", "Sign in to continue.")
    return claims


def current_user(db: DbSession, claims=Depends(require_session)):
    return UserService(UserRepository(db)).get_user(int(claims["sub"]))
