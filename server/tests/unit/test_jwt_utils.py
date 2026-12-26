from datetime import datetime, timezone

import jwt
import pytest

from app.config.app_config import AppConfig
from app.errors.custom_exceptions import AppException
from app.utils.jwt_utils import create_token, decode_token


@pytest.fixture
def config():
    return AppConfig(_env_file=None, local_api_token="t" * 40, jwt_secret="j" * 40)


def test_token_roundtrip(config):
    token, identifier, expiry = create_token(42, config)
    claims = decode_token(token, config)
    assert claims["sub"] == "42"
    assert claims["jti"] == identifier
    assert claims["exp"] == expiry


def test_expired_token_rejected(config):
    now = int(datetime.now(timezone.utc).timestamp())
    payload = {"sub": "1", "iat": now - 120, "exp": now - 60, "jti": "expired", "iss": "lumi", "aud": "lumi-client"}
    token = jwt.encode(payload, config.jwt_secret.get_secret_value(), algorithm="HS256")
    with pytest.raises(AppException) as error:
        decode_token(token, config)
    assert error.value.code == "SESSION_EXPIRED"
