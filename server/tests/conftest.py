import pytest
from fastapi.testclient import TestClient

from app.config.app_config import AppConfig
from app.db.base import Base
from app.main import create_app


@pytest.fixture
def client(tmp_path):
    config = AppConfig(_env_file=None, app_env="test", local_api_token="t" * 40, jwt_secret="j" * 40, database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}", data_folder=tmp_path / "data", llm_provider="", llm_base_url="", llm_api_key="", llm_model="", llm_api_key_required=True)
    app = create_app(config)
    Base.metadata.create_all(app.state.engine)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def local_headers():
    return {"X-API-Token": "t" * 40}


@pytest.fixture
def account():
    return {"name": "Test User", "email": "user@example.com", "password": "Example password 123!", "confirm_password": "Example password 123!"}


@pytest.fixture
def auth_headers(client, local_headers, account):
    assert client.post("/api/auth/register", json=account, headers=local_headers).status_code == 201
    result = client.post("/api/auth/login", json={"email": account["email"], "password": account["password"]}, headers=local_headers)
    assert result.status_code == 200, result.text
    return {**local_headers, "Authorization": f"Bearer {result.json()['access_token']}"}
