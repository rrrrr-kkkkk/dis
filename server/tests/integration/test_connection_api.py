def test_connection_requires_token(client, local_headers):
    assert client.get("/api/connection").json()["code"] == "TOKEN_REJECTED"
    result = client.get("/api/connection", headers=local_headers)
    assert result.status_code == 200
    assert result.json() == {"status": "connected", "llm_key_configured": False, "llm_configured": False, "request_timeout_seconds": 30, "today_cost_usd": "0.00"}
    assert "X-Request-ID" in result.headers


def test_docs_use_local_assets(client):
    result = client.get("/docs")
    assert result.status_code == 200
    assert "/docs-assets/swagger-ui-bundle.js" in result.text
    assert "cdn.jsdelivr" not in result.text


def test_cors_denies_unknown_origin(client, local_headers):
    response = client.options("/api/connection", headers={"Origin": "https://example.com", "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "X-API-Token"})
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers
