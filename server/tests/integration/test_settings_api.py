def test_settings_update_and_validation(client, auth_headers):
    result = client.get("/api/settings", headers=auth_headers)
    assert result.status_code == 200
    assert len(result.json()) == 6
    updated = client.patch("/api/settings", json={"request_timeout_seconds": 45}, headers=auth_headers)
    assert updated.status_code == 200
    timeout = next(row for row in updated.json() if row["key"] == "request_timeout_seconds")
    assert timeout["value"] == 45 and timeout["source"] == "file"
    assert client.patch("/api/settings", json={"max_parallel_jobs": 17}, headers=auth_headers).status_code == 422
    assert client.patch("/api/settings", json={"daily_briefing_time": "25:99"}, headers=auth_headers).status_code == 422


def test_save_environment_settings_and_pending_restart(client, auth_headers):
    service = client.app.state.settings_service
    service.env_path.parent.mkdir(parents=True, exist_ok=True)
    service.env_path.write_text("API_PORT=8000\nLOG_LEVEL=info\nJWT_SECRET=do-not-change\n", encoding="utf-8")
    updated = client.patch("/api/settings", json={"api_port": 8001, "log_level": "warning"}, headers=auth_headers)
    assert updated.status_code == 200
    rows = {row["key"]: row for row in updated.json()}
    assert rows["api_port"]["value"] == 8001 and rows["api_port"]["pending_restart"]
    assert rows["log_level"]["source"] == "env" and rows["log_level"]["editable"]
    assert client.app.state.config.api_port == 8000
    assert client.app.state.config.log_level == "warning"
    assert "JWT_SECRET=do-not-change" in service.env_path.read_text()
    assert "JWT_SECRET" not in updated.text
    assert client.patch("/api/settings", json={"jwt_secret": "bad"}, headers=auth_headers).status_code == 422
    assert client.patch("/api/settings", json={"data_folder": "folder\nBAD_KEY=value"}, headers=auth_headers).status_code == 422


def test_folder_picker_requires_auth_and_returns_draft(client, auth_headers, local_headers, tmp_path, monkeypatch):
    folder = tmp_path / 'selected-data'
    folder.mkdir()
    monkeypatch.setattr('app.modules.settings.settings_service.choose_directory', lambda _initial: str(folder))
    assert client.post('/api/settings/folder', headers=local_headers).status_code == 401
    result = client.post('/api/settings/folder', headers=auth_headers)
    assert result.status_code == 200
    assert result.json() == {'path': str(folder)}
    current = next(row for row in client.get('/api/settings', headers=auth_headers).json() if row['key'] == 'data_folder')
    assert current['value'] != str(folder)
    monkeypatch.setattr('app.modules.settings.settings_service.choose_directory', lambda _initial: None)
    assert client.post('/api/settings/folder', headers=auth_headers).json() == {'path': None}
