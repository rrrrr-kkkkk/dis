import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import select

from app.errors.custom_exceptions import AppException
from app.models.data_model import DataEntity, DataVersion
from app.models.record_model import Record
from app.modules.data.data_repository import DataRepository
from app.modules.data.retention import expired_counts
from app.modules.data.search_repository import search_all
from app.modules.data.seed_data import import_sources, read_sources


def test_demo_import_search_and_repeat(client, auth_headers):
    sources = read_sources(Path(__file__).resolve().parents[2] / "fixtures" / "demo")
    with client.app.state.session_factory() as db:
        assert import_sources(db, sources) == 3
        assert import_sources(db, sources) == 0
        messages = DataRepository(db, "messages")
        assert len(messages.page(query="Orion migration")) == 1
        assert len(messages.page(query="%")) == 0
        assert len(DataRepository(db, "events").page()) == 1
        assert {row["kind"] for row in search_all(db, "Orion")} == {"notes", "messages"}
    assert client.get("/api/notes?q=Orion", headers=auth_headers).json()["total"] == 1
    assert client.get("/api/tasks?q=Beacon", headers=auth_headers).json()["total"] == 1


def test_entity_history_conflict_and_cascade(client):
    with client.app.state.session_factory() as db:
        conversations = DataRepository(db, "conversations")
        messages = DataRepository(db, "messages")
        parent = conversations.create({"started_at": "2026-12-28T10:00:00+05:30"})
        data = {"role": "user", "content": "First note café", "ts": "2026-12-28T10:00:00+05:30"}
        item = messages.create(data, parent_id=parent)
        assert messages.update(item, 1, {**data, "content": "Second version"}) == 2
        with pytest.raises(AppException):
            messages.update(item, 1, data)
        assert messages.restore_version(item, 2, 1) == 3
        assert [row["version"] for row in messages.history(item)] == [3, 2, 1]
        assert messages.page(query="café")[0].id == item
        assert messages.page(query="Second version") == []
        conversations.set_deleted(parent, 1, True)
        assert messages.page() == []
        conversations.set_deleted(parent, 2, False)
        assert messages.page()[0].id == item
        conversations.set_deleted(parent, 3, True)
        db.get(DataEntity, parent).deleted_at = (datetime.now(UTC) - timedelta(days=31)).isoformat()
        db.commit()
        assert conversations.purge_expired() == 1
        assert db.get(DataEntity, item) is None
        assert db.scalars(select(DataVersion).where(DataVersion.entity_id == item)).all() == []


def test_workflow_memory_and_validation(client):
    with client.app.state.session_factory() as db:
        workflow = DataRepository(db, "workflows")
        workflow_id = workflow.create({"name": "Demo routine", "definition": {"steps": []}})
        assert workflow.update(workflow_id, 1, {"name": "Changed", "definition": {"steps": []}}) == 2
        assert workflow.restore_version(workflow_id, 2, 1) == 3
        assert json.loads(workflow.get(workflow_id).payload)["name"] == "Demo routine"
        memory = DataRepository(db, "memory")
        memory_id = memory.create({"fact": "Fictional preference", "confidence": 0.8})
        assert memory.get(memory_id).version == 1
        with pytest.raises(ValueError):
            memory.create({"fact": "Invalid", "confidence": 2})


def test_swagger_security_and_observability(client, auth_headers):
    schema = client.get("/openapi.json").json()
    assert schema["paths"]["/api/notes"]["get"]["security"] == [{"LocalAccessToken": [], "SessionJWT": []}]
    result = client.get("/api/notes?q=private-phrase", headers=auth_headers)
    run_id = result.headers["X-Run-ID"]
    root = client.app.state.config.data_path / "observability" / "runs"
    entry = json.loads(next(root.rglob(run_id + ".json")).read_text(encoding="utf-8"))
    assert entry["request_id"] == result.headers["X-Request-ID"]
    assert entry["status_code"] == 200 and entry["cost_usd"] is None
    assert "private-phrase" not in json.dumps(entry)
    assert auth_headers["X-API-Token"] not in json.dumps(entry)


def test_large_database_search_and_server_paging(client, auth_headers):
    with client.app.state.session_factory() as db:
        db.add_all([Record(kind="tasks", title=f"Volume demo {i:04}", content="Performance fixture", project="Demo", priority="medium", status="open", pinned=False, tag="", version=1, state="active", updated_at="2026-12-28T00:00:00+00:00") for i in range(3000)])
        db.commit()
    result = client.get("/api/tasks?q=Volume%20demo&sort=title&direction=asc&page=30&limit=50", headers=auth_headers)
    assert result.status_code == 200
    assert result.json()["total"] == 3000
    assert len(result.json()["items"]) == 50
    assert result.json()["items"][0]["title"] == "Volume demo 1450"


def test_retention_preview_and_apply(client):
    with client.app.state.session_factory() as db:
        memory = DataRepository(db, "memory")
        expired = memory.create({"fact": "Old fictional fact"})
        retained = memory.create({"fact": "Current fictional fact"})
        memory.set_deleted(expired, 1, True)
        db.get(DataEntity, expired).deleted_at = (datetime.now(UTC) - timedelta(days=31)).isoformat()
        db.commit()
        assert expired_counts(db) == {"records": 0, "entities": 1}
        assert db.get(DataEntity, expired) is not None
        db.expire_all()
        assert expired_counts(db, apply=True) == {"records": 0, "entities": 1}
        assert db.get(DataEntity, expired) is None
        assert db.get(DataEntity, retained) is not None
