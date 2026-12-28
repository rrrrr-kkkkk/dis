import secrets

from fastapi import Depends, Request
from fastapi.security import APIKeyHeader

from app.errors.custom_exceptions import AppException
from app.errors.error_codes import TOKEN_REJECTED

local_token_header = APIKeyHeader(name="X-API-Token", scheme_name="LocalAccessToken", auto_error=False)


def require_local_token(request: Request, x_api_token: str | None = Depends(local_token_header)):
    expected = request.app.state.config.local_api_token.get_secret_value()
    if not x_api_token or not secrets.compare_digest(x_api_token.encode(), expected.encode()):
        raise AppException(401, TOKEN_REJECTED, "The local access token was rejected. Check your backend settings.")
