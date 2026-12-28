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

def test_reset_one_field_preserves_other_values_and_locked_overrides(client, auth_headers, monkeypatch):
    service = client.app.state.settings_service
    service.env_path.parent.mkdir(parents=True, exist_ok=True)
    service.env_path.write_text("API_PORT=9001\nLOG_LEVEL=error\nJWT_SECRET=keep-this\n", encoding="utf-8")
    assert client.patch("/api/settings", json={"request_timeout_seconds": 90, "daily_briefing_time": "20:00"}, headers=auth_headers).status_code == 200
    monkeypatch.setenv("API_PORT", "9001")
    service.config.api_port = 9001
    result = client.patch("/api/settings", json={"request_timeout_seconds": 30}, headers=auth_headers)
    assert result.status_code == 200
    rows = {row["key"]: row for row in result.json()}
    assert rows["request_timeout_seconds"]["value"] == 30
    assert rows["daily_briefing_time"]["value"] == "20:00"
    assert rows["log_level"]["value"] == "error"
    assert rows["api_port"]["value"] == 9001 and not rows["api_port"]["editable"]
    assert "JWT_SECRET=keep-this" in service.env_path.read_text()
    assert client.patch("/api/settings", json={"api_port": 8000}, headers=auth_headers).status_code == 409

def test_settings_reject_invalid_field_values_without_mutating(client, auth_headers):
    before = client.get("/api/settings", headers=auth_headers).json()
    for data in [
        {"request_timeout_seconds": 0}, {"request_timeout_seconds": 121},
        {"request_timeout_seconds": True}, {"max_parallel_jobs": 0},
        {"max_parallel_jobs": 1.5}, {"api_port": 65536}, {"api_port": False},
        {"log_level": "trace"}, {"daily_briefing_time": "24:00"},
        {"data_folder": " "}, {"data_folder": "x" * 261}, {"jwt_secret": "not allowed"},
    ]:
        assert client.patch("/api/settings", json=data, headers=auth_headers).status_code == 422, data
    assert client.get("/api/settings", headers=auth_headers).json() == before


def test_restart_only_path_and_port_are_staged(client, auth_headers, tmp_path):
    from app.config.data_relocation import MARKER

    service = client.app.state.settings_service
    source = service.config.data_path
    target = tmp_path / "new workspace"
    result = client.patch("/api/settings", headers=auth_headers, json={"api_port": 8081, "data_folder": str(target)})
    assert result.status_code == 200, result.text
    rows = {row["key"]: row for row in result.json()}
    assert rows["api_port"]["active_value"] == 8000 and rows["api_port"]["pending_restart"]
    assert rows["data_folder"]["active_value"] == str(source) and rows["data_folder"]["pending_restart"]
    assert (service.env_path.parent / MARKER).is_file()
    assert not target.exists()
    assert client.patch("/api/settings", headers=auth_headers, json={"data_folder": str(source), "api_port": 8000}).status_code == 200
    assert not (service.env_path.parent / MARKER).exists()


def test_invalid_runtime_config_keeps_last_valid_value(client, auth_headers):
    service = client.app.state.settings_service
    service.env_path.write_text("REQUEST_TIMEOUT_SECONDS=45\n", encoding="utf-8")
    assert next(row for row in service.list() if row.key == "request_timeout_seconds").value == 45
    service.env_path.write_text("REQUEST_TIMEOUT_SECONDS=bad\n", encoding="utf-8")
    assert next(row for row in service.list() if row.key == "request_timeout_seconds").value == 45
    assert client.patch("/api/settings", headers=auth_headers, json={"log_level": "warning"}).status_code == 422


def test_port_can_be_changed_repeatedly_after_restart(tmp_path, monkeypatch):
    from app.config.app_config import AppConfig
    from app.modules.settings.settings_service import SettingsService
    from app.schemas.settings_schema import SettingsUpdate

    monkeypatch.delenv("API_PORT", raising=False)
    monkeypatch.delenv("LUMI_CLI_FIELDS", raising=False)
    monkeypatch.setattr("app.modules.settings.settings_service.ROOT_DIR", tmp_path)
    env = tmp_path / ".env"
    env.write_text("API_PORT=8000\n", encoding="utf-8")

    def restart():
        return SettingsService(AppConfig(_env_file=env, local_api_token="t" * 40, jwt_secret="j" * 40, data_folder=tmp_path / "data", app_env="development"))

    service = restart()
    for old, new in ((8000, 8081), (8081, 8082), (8082, 8000)):
        row = next(row for row in service.update(SettingsUpdate(api_port=new)) if row.key == "api_port")
        assert row.editable and row.pending_restart and row.active_value == old and row.value == new
        service = restart()
        row = next(row for row in service.list() if row.key == "api_port")
        assert row.editable and not row.pending_restart and row.value == new
