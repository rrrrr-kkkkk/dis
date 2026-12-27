from sqlalchemy import select

from app.models.local_session_model import LocalSession
from app.utils.jwt_utils import decode_token


def test_session_creation_requires_local_token(client, local_headers):
    endpoint = "/api/auth/session"
    assert client.post(endpoint).status_code == 401
    assert client.post(endpoint, headers={"X-API-Token": "wrong"}).json()["code"] == "TOKEN_REJECTED"
    response = client.post(endpoint, headers=local_headers)
    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "connected"
    assert result["token_type"] == "bearer"
    assert result["expires_in"] > 0
    assert "user" not in result
    assert response.headers["Cache-Control"] == "no-store"
    claims = decode_token(result["access_token"], client.app.state.config)
    with client.app.state.session_factory() as db:
        assert db.get(LocalSession, claims["jti"]) is not None
        assert len(db.scalars(select(LocalSession)).all()) == 1


def test_protected_routes_require_both_credentials(client, local_headers, auth_headers):
    for endpoint in ("/api/settings", "/api/auth/session"):
        assert client.get(endpoint, headers=local_headers).json()["code"] == "SESSION_EXPIRED"
        assert client.get(endpoint, headers={"Authorization": auth_headers["Authorization"]}).json()["code"] == "TOKEN_REJECTED"
        assert client.get(endpoint, headers=auth_headers).status_code == 200


def test_revocation_and_independent_sessions(client, local_headers, auth_headers):
    other = client.post("/api/auth/session", headers=local_headers).json()["access_token"]
    assert client.delete("/api/auth/session", headers=auth_headers).status_code == 204
    assert client.get("/api/settings", headers=auth_headers).json()["code"] == "SESSION_EXPIRED"
    assert client.get("/api/settings", headers={**local_headers, "Authorization": f"Bearer {other}"}).status_code == 200


def test_tampered_jwt(client, local_headers, auth_headers):
    token = auth_headers["Authorization"].split(" ")[1]
    head, payload, signature = token.split(".")
    altered = ("A" if signature[0] != "A" else "B") + signature[1:]
    result = client.get("/api/settings", headers={**local_headers, "Authorization": f"Bearer {head}.{payload}.{altered}"})
    assert result.status_code == 401


def test_account_endpoints_removed(client, local_headers):
    for route in ("register", "login", "email/availability"):
        assert client.post(f"/api/auth/{route}", headers=local_headers).status_code == 404


def test_session_creation_is_rate_limited(client, local_headers, monkeypatch):
    monkeypatch.setattr(client.app.state.session_limiter, "limit", 1)
    assert client.post("/api/auth/session", headers=local_headers).status_code == 200
    assert client.post("/api/auth/session", headers=local_headers).status_code == 429
