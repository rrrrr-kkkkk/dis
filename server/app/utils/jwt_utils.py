from datetime import datetime, timezone
from uuid import uuid4

import jwt

from app.config.app_config import AppConfig
from app.errors.custom_exceptions import AppException
from app.errors.error_codes import SESSION_EXPIRED


def create_token(user_id: int, config: AppConfig) -> tuple[str, str, int]:
    now = int(datetime.now(timezone.utc).timestamp())
    expiry = now + config.jwt_expire_minutes * 60
    jti = uuid4().hex
    payload = {"sub": str(user_id), "iat": now, "exp": expiry, "jti": jti, "iss": "lumi", "aud": "lumi-client"}
    return jwt.encode(payload, config.jwt_secret.get_secret_value(), algorithm="HS256"), jti, expiry


def decode_token(token: str, config: AppConfig) -> dict:
    try:
        return jwt.decode(token, config.jwt_secret.get_secret_value(), algorithms=["HS256"], issuer="lumi", audience="lumi-client", options={"require": ["sub", "iat", "exp", "jti"]})
    except jwt.InvalidTokenError as exc:
        raise AppException(401, SESSION_EXPIRED, "Your sign-in has expired. Sign in again.") from exc
