import ipaddress
import socket

import pytest
from fastapi.testclient import TestClient

from app.config.app_config import AppConfig
from app.db.base import Base
from app.db.fts import install_indexes
from app.main import create_app


@pytest.fixture(autouse=True)
def isolate_environment(monkeypatch):
    """Tests must not inherit the developer's runtime configuration."""
    for key in AppConfig.model_fields:
        monkeypatch.delenv(key.upper(), raising=False)
        monkeypatch.delenv(key.lower(), raising=False)
    monkeypatch.delenv("LUMI_CLI_FIELDS", raising=False)


@pytest.fixture(autouse=True)
def no_external_network(monkeypatch):
    """Every test fails if it tries to resolve or connect to a non-local host."""
    original_lookup = socket.getaddrinfo
    original_connect = socket.socket.connect
    original_connect_ex = socket.socket.connect_ex

    def check(host):
        if host in (None, "", "localhost"):
            return
        try:
            if ipaddress.ip_address(host).is_loopback:
                return
        except ValueError:
            pass
        raise AssertionError("External network requests are not permitted in tests.")

    def lookup(host, *args, **kwargs):
        check(host)
        return original_lookup(host, *args, **kwargs)

    def connect(sock, address):
        if sock.family in (socket.AF_INET, socket.AF_INET6):
            check(address[0])
        return original_connect(sock, address)

    def connect_ex(sock, address):
        if sock.family in (socket.AF_INET, socket.AF_INET6):
            check(address[0])
        return original_connect_ex(sock, address)

    monkeypatch.setattr(socket, "getaddrinfo", lookup)
    monkeypatch.setattr(socket.socket, "connect", connect)
    monkeypatch.setattr(socket.socket, "connect_ex", connect_ex)


@pytest.fixture
def client(tmp_path):
    config = AppConfig(_env_file=None, app_env="test", local_api_token="t" * 40, jwt_secret="j" * 40, database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}", data_folder=tmp_path / "data", llm_provider="", llm_base_url="", llm_api_key="", llm_model="", llm_api_key_required=True)
    app = create_app(config)
    Base.metadata.create_all(app.state.engine)
    with app.state.engine.begin() as connection:
        install_indexes(connection.exec_driver_sql)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def local_headers():
    return {"X-API-Token": "t" * 40}


@pytest.fixture
def auth_headers(client, local_headers):
    result = client.post("/api/auth/session", headers=local_headers)
    assert result.status_code == 200, result.text
    return {**local_headers, "Authorization": f"Bearer {result.json()['access_token']}"}
