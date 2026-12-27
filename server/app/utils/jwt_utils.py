from datetime import datetime, timezone
from uuid import uuid4

import jwt

from app.config.app_config import AppConfig
from app.errors.custom_exceptions import AppException
from app.errors.error_codes import SESSION_EXPIRED
from app.modules.auth.auth_constants import LOCAL_SUBJECT


def create_token(config: AppConfig) -> tuple[str, str, int]:
    now = int(datetime.now(timezone.utc).timestamp())
    expiry = now + config.jwt_expire_minutes * 60
    jti = uuid4().hex
    payload = {"sub": LOCAL_SUBJECT, "iat": now, "exp": expiry, "jti": jti, "iss": "lumi", "aud": "lumi-client"}
    return jwt.encode(payload, config.jwt_secret.get_secret_value(), algorithm="HS256"), jti, expiry


def decode_token(token: str, config: AppConfig) -> dict:
    try:
        claims = jwt.decode(token, config.jwt_secret.get_secret_value(), algorithms=["HS256"], issuer="lumi", audience="lumi-client", options={"require": ["sub", "iat", "exp", "jti"]})
        if claims["sub"] != LOCAL_SUBJECT or not isinstance(claims["jti"], str) or not claims["jti"]:
            raise jwt.InvalidTokenError("Invalid local session")
        return claims
    except jwt.InvalidTokenError as exc:
        raise AppException(401, SESSION_EXPIRED, "Your session has expired. Reconnect to Lumi.") from exc
