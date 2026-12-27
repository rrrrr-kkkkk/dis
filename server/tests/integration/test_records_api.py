from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from sqlalchemy import text


def create(client, headers, kind="notes", title="Train note", key="create-request-00001", **data):
    return client.post(f"/api/{kind}", headers=headers, json={"request_key": key, "data": {"title": title, **data}})


def save(client, headers, item, key, **changes):
    data = {name: item[name] for name in ("title", "content", "project", "due", "priority", "status", "pinned", "tag")}
    data.update(changes)
    return client.patch(f"/api/{item['kind']}/{item['id']}", headers=headers, json={"request_key": key, "version": item["version"], "data": data})


def action(client, headers, item, key, **changes):
    return client.post(f"/api/{item['kind']}/{item['id']}/action", headers=headers, json={"request_key": key, "version": item["version"], **changes})


def test_records_protected_and_validated(client, local_headers, auth_headers):
    assert client.get("/api/tasks", headers=local_headers).status_code == 401
    assert create(client, auth_headers, title=" ").status_code == 422
    assert create(client, auth_headers, kind="tasks", content="a"*2001).status_code == 422
    assert create(client, auth_headers, kind="tasks", due="not-a-date").status_code == 422
    assert client.get("/api/notes?sort=bad", headers=auth_headers).status_code == 422


def test_idempotent_create_and_conflict(client, auth_headers):
    first = create(client, auth_headers, content="Base").json()
    assert create(client, auth_headers, content="Base").json() == first
    assert create(client, auth_headers, content="Different").status_code == 409
    other = save(client, auth_headers, first, "other-request-00001", content="Elsewhere").json()
    assert other["version"] == 2
    stale = save(client, auth_headers, first, "stale-request-00001", content="Mine")
    assert stale.status_code == 409
    assert stale.json()["code"] == "RECORD_CONFLICT"
    assert stale.json()["details"]["current"] == other
    mine = save(client, auth_headers, other, "merge-request-00001", content="Combined").json()
    assert mine["version"] == 3
    assert save(client, auth_headers, other, "merge-request-00001", content="Combined").json() == mine
    assert client.get("/api/notes", headers=auth_headers).json()["total"] == 1


def test_history_restore_and_trash(client, auth_headers):
    first = create(client, auth_headers, content="Original").json()
    second = save(client, auth_headers, first, "edit-request-00001", content="Updated").json()
    restored = action(client, auth_headers, second, "restore-version-0001", restore_version=1).json()
    assert (restored["version"], restored["content"]) == (3, "Original")
    history = client.get(f"/api/notes/{first['id']}/history", headers=auth_headers).json()
    assert [v["version"] for v in history] == [3, 2, 1]
    trashed = action(client, auth_headers, restored, "trash-request-00001", state="trash").json()
    assert client.get("/api/notes", headers=auth_headers).json()["total"] == 0
    assert client.get("/api/notes?state=trash", headers=auth_headers).json()["total"] == 1
    assert save(client, auth_headers, trashed, "inactive-edit-00001", title="Can't edit").status_code == 409
    recovered = action(client, auth_headers, trashed, "recover-request-001", state="active").json()
    assert recovered["state"] == "active"
    archived = action(client, auth_headers, recovered, "archive-request-001", state="archived").json()
    assert client.get("/api/notes?state=archived", headers=auth_headers).json()["items"][0] == archived
    assert action(client, auth_headers, archived, "unarchive-request-1", state="active").json()["state"] == "active"


def test_backend_search_sort_paging_and_literal_wildcards(client, auth_headers):
    for index, (title, project, priority) in enumerate([("Zeta", "Alpha", "high"), ("Alpha 100%", "Alpha", "low"), ("Beta", "Beacon", "medium")]):
        response = create(client, auth_headers, kind="tasks", title=title, key=f"task-search-key-{index:05}", project=project, priority=priority, due="2026-12-27T10:00")
        assert response.status_code == 200, response.text
    page = client.get("/api/tasks?sort=title&direction=asc&limit=1&page=2", headers=auth_headers).json()
    assert page["total"] == 3 and page["items"][0]["title"] == "Beta"
    assert client.get("/api/tasks", params={"q": "%"}, headers=auth_headers).json()["total"] == 1
    assert client.get("/api/tasks?project=Alpha&priority=high", headers=auth_headers).json()["total"] == 1
    assert client.get("/api/notes", headers=auth_headers).json()["total"] == 0


def test_concurrent_retries_and_writes(client, auth_headers):
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: create(client, auth_headers, content="Same"), range(2)))
    assert [r.status_code for r in responses] == [200, 200]
    assert responses[0].json() == responses[1].json()
    item = responses[0].json()
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda i: save(client, auth_headers, item, f"parallel-write-{i:05}", content=str(i)), range(2)))
    assert sorted(r.status_code for r in responses) == [200, 409]
    assert client.get("/api/notes", headers=auth_headers).json()["total"] == 1


def test_expired_trash_is_not_restorable_and_id_not_reused(client, auth_headers):
    item = create(client, auth_headers, content="Private note").json()
    trashed = action(client, auth_headers, item, "trash-request-00001", state="trash").json()
    with client.app.state.engine.begin() as db:
        db.execute(text("UPDATE records SET deleted_at=:old"), {"old": (datetime.now(UTC)-timedelta(days=31)).isoformat()})
    assert client.get("/api/notes?state=trash", headers=auth_headers).json()["total"] == 0
    assert action(client, auth_headers, trashed, "restore-request-0001", state="active").status_code == 404
    new = create(client, auth_headers, title="New", key="another-create-0001").json()
    assert new["id"] != item["id"]
    with client.app.state.engine.connect() as db:
        assert db.execute(text("SELECT COUNT(*) FROM note_versions WHERE record_id=:id"), {"id": item["id"]}).scalar_one() == 0
        assert db.execute(text("SELECT response FROM record_requests WHERE key=:key"), {"key": "create-request-00001"}).scalar_one() == ""
    assert create(client, auth_headers, content="Private note").status_code == 404


def test_seed_is_opt_in_repeatable_and_searchable(client, auth_headers):
    from sqlalchemy.orm import Session

    from app.modules.records.record_seed import seed_records

    with Session(client.app.state.engine) as db:
        assert seed_records(db, 3) == 6
        assert seed_records(db, 3) == 0
    assert client.get("/api/tasks?q=Demo", headers=auth_headers).json()["total"] == 3
    assert client.get("/api/notes?q=Demo", headers=auth_headers).json()["total"] == 3


def test_note_tab_counts_ignore_search_and_update_after_actions(client, auth_headers):
    pinned = create(client, auth_headers, title="Pinned note", pinned=True).json()
    other = create(client, auth_headers, title="Other note", key="create-other-00001").json()
    response = client.get("/api/notes?q=missing", headers=auth_headers).json()
    assert response["total"] == 0
    assert response["counts"] == {"active": 2, "pinned": 1, "archived": 0, "trash": 0}
    assert action(client, auth_headers, pinned, "count-trash-00001", state="trash").status_code == 200
    assert action(client, auth_headers, other, "count-archive-0001", state="archived").status_code == 200
    assert client.get("/api/notes", headers=auth_headers).json()["counts"] == {
        "active": 0, "pinned": 0, "archived": 1, "trash": 1,
    }

def test_record_validation_rejects_invalid_payloads_and_query_bounds(client, auth_headers):
    invalid = [
        {"title": "x" * 201}, {"project": "x" * 101}, {"content": "x" * 20001},
        {"priority": "urgent"}, {"status": "invalid"}, {"pinned": "true"},
        {"due": "2026-02-30T12:00"}, {"due": "2026-12-27"},
        {"due": "2026-12-27T12:00:00Z"}, {"due": 0},
        {"unknown": "field"},
    ]
    for data in invalid:
        response = client.post("/api/notes", headers=auth_headers, json={
            "request_key": "validation-key-001", "data": {"title": "Valid", **data},
        })
        assert response.status_code == 422, (data, response.text)
    assert create(client, auth_headers, key="short").status_code == 422
    item = create(client, auth_headers).json()
    assert client.patch(f"/api/notes/{item['id']}", headers=auth_headers, json={
        "request_key": "version-required-01", "data": {"title": "Edit"},
    }).status_code == 422
    assert action(client, auth_headers, item, "invalid-action-001").status_code == 422
    assert action(client, auth_headers, item, "invalid-action-002", state="trash", restore_version=1).status_code == 422
    for query in ["limit=251", "page=0", "direction=bad", "priority=bad", "state=bad", "status=bad", "q=" + "x" * 201]:
        assert client.get("/api/notes?" + query, headers=auth_headers).status_code == 422
    assert client.get("/api/notes/0", headers=auth_headers).status_code == 422
    assert client.get("/api/notes", headers=auth_headers).json()["total"] == 1

def test_note_tag_search_restore_and_legacy_retry(client, auth_headers):
    first = create(client, auth_headers, title="Plan", tag="migration").json()
    assert first["tag"] == "migration"
    assert client.get("/api/notes?q=migration", headers=auth_headers).json()["total"] == 1
    assert create(client, auth_headers, title="Plan", tag="migration").json() == first
    assert create(client, auth_headers, title="Plan", tag="other").status_code == 409
    second = save(client, auth_headers, first, "edit-tag-request-01", tag="release").json()
    assert second["tag"] == "release"
    assert client.get("/api/notes?q=migration", headers=auth_headers).json()["total"] == 0
    restored = action(client, auth_headers, second, "tag-restore-00001", restore_version=1).json()
    assert restored["tag"] == "migration"
    assert restored["version"] == 3
    assert create(client, auth_headers, key="invalid-tag-00001", tag="x" * 101).status_code == 422


def test_empty_tag_preserves_old_request_fingerprint(client, auth_headers):
    import hashlib

    from app.schemas.record_schema import RecordWrite

    payload = RecordWrite(request_key="legacy-note-key-001", data={"title": "Legacy"})
    result = create(client, auth_headers, key=payload.request_key, title="Legacy").json()
    legacy = hashlib.sha256(f"notes/create/None/{payload.model_dump_json(exclude={'data': {'tag'}})}".encode()).hexdigest()
    with client.app.state.engine.connect() as db:
        actual = db.execute(text("SELECT fingerprint FROM record_requests WHERE key=:key"), {"key": payload.request_key}).scalar_one()
    assert actual == legacy
    assert create(client, auth_headers, key=payload.request_key, title="Legacy", tag="").json() == result
