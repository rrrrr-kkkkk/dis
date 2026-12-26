def test_registration_duplicate_and_no_hash(client, local_headers, account):
    result = client.post("/api/auth/register", json=account, headers=local_headers)
    assert result.status_code == 201
    assert set(result.json()) == {"id", "name", "email"}
    assert client.post("/api/auth/register", json={**account, "email": account["email"].upper()}, headers=local_headers).status_code == 409


def test_invalid_registration_no_secret_in_error(client, local_headers, account):
    result = client.post("/api/auth/register", json={**account, "confirm_password": "different password"}, headers=local_headers)
    assert result.status_code == 422
    assert account["password"] not in result.text
    assert client.post("/api/auth/register", json={**account, "email": "bad"}, headers=local_headers).status_code == 422


def test_wrong_login(client, local_headers, account):
    result = client.post("/api/auth/login", json={"email": account["email"], "password": "wrong"}, headers=local_headers)
    assert result.status_code == 401
    assert result.json()["code"] == "INVALID_CREDENTIALS"


def test_protected_route_and_logout(client, local_headers, auth_headers):
    assert client.get("/api/users/me", headers=local_headers).status_code == 401
    assert client.get("/api/users/me", headers=auth_headers).status_code == 200
    assert client.post("/api/auth/logout", headers=auth_headers).status_code == 204
    assert client.get("/api/users/me", headers=auth_headers).status_code == 401


def test_tampered_jwt(client, local_headers):
    result = client.get("/api/users/me", headers={**local_headers, "Authorization": "Bearer not-a-jwt"})
    assert result.status_code == 401


def test_email_availability_and_password_rules(client, local_headers, account):
    endpoint = "/api/auth/email/availability"
    assert client.post(endpoint, json={"email": account["email"]}).status_code == 401
    assert client.post(endpoint, json={"email": account["email"]}, headers=local_headers).json() == {"available": True}
    weak = {**account, "password": "weak password", "confirm_password": "weak password"}
    assert client.post("/api/auth/register", json=weak, headers=local_headers).status_code == 422
    assert client.post("/api/auth/register", json=account, headers=local_headers).status_code == 201
    assert client.post(endpoint, json={"email": account["email"].upper()}, headers=local_headers).json() == {"available": False}
