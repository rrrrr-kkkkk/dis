"""Validate or explicitly import the supplied seed JSON layout into a test database."""
import argparse
import hashlib
import json
from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.database import build_engine
from app.models.record_model import Record, RecordRequest
from app.modules.data.data_repository import DataRepository
from app.modules.records.record_service import RecordService, output
from app.schemas.data_schema import ConversationInput, EventInput, MessageInput
from app.schemas.record_schema import RecordInput, TaskInput

IST = timezone(timedelta(hours=5, minutes=30))


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def date(value):
    result = datetime.fromisoformat(value)
    if result.tzinfo is None:
        raise ValueError("Seed timestamps must include their offset.")
    return result


def read_sources(root):
    records, events, conversations = [], [], []
    for kind in ("tasks", "notes"):
        for row in load(root / kind / (kind + ".json"))[kind]:
            tags = row.get("tags", [])
            if not isinstance(tags, list) or not all(isinstance(tag, str) for tag in tags):
                raise ValueError("Tags must be an array of strings.")
            due = date(row["due"]).astimezone(IST).replace(tzinfo=None) if row.get("due") else None
            schema = TaskInput if kind == "tasks" else RecordInput
            data = schema.model_validate({"title": row["title"], "content": row["description" if kind == "tasks" else "body"],
                "project": row.get("project", ""), "tag": ", ".join(tags)[:100], "due": due,
                "priority": row.get("priority", "medium"), "status": row.get("status", "open")})
            metadata = {key: val for key, val in row.items() if key not in {"title", "description", "body"}}
            records.append((kind, str(row["id"]), data, date(row["updated_at"]).astimezone(UTC).isoformat(), metadata))
    for row in load(root / "calendar" / "events.json")["events"]:
        values = dict(row)
        key = str(values.pop("id"))
        events.append((key, EventInput.model_validate(values).model_dump(mode="json")))
    for path in sorted((root / "conversations").glob("*.json")):
        values = load(path)
        key = str(values.pop("id"))
        messages = [MessageInput.model_validate(row).model_dump(mode="json") for row in values.pop("messages")]
        thread = ConversationInput.model_validate(values)
        conversations.append((key, thread.model_dump(mode="json"), messages))
    if not conversations:
        raise ValueError("No conversation JSON files were found.")
    for keys in ([f"{kind}:{key}" for kind, key, *_ in records], [key for key, _ in events], [key for key, *_ in conversations]):
        if len(set(keys)) != len(keys) or any(not key or len(key) > 140 for key in keys):
            raise ValueError("Invalid or duplicate seed identifiers.")
    return records, events, conversations


def import_sources(db, sources):
    records, events, conversations = sources
    created = 0
    for kind, key, data, updated, metadata in records:
        receipt = "seed-" + hashlib.sha256(f"{kind}:{key}".encode()).hexdigest()[:59]
        db.rollback()
        db.execute(text("BEGIN IMMEDIATE"))
        if db.get(RecordRequest, receipt):
            db.rollback()
            continue
        service = RecordService(db, kind)
        item = Record(kind=kind, version=1, state="active", updated_at=updated, source_metadata=json.dumps(metadata, ensure_ascii=False))
        service.apply(item, data)
        db.add(item)
        db.flush()
        service.snapshot(item)
        db.add(RecordRequest(key=receipt, fingerprint=hashlib.sha256(data.model_dump_json().encode()).hexdigest(), record_id=item.id, response=json.dumps(output(item))))
        db.commit()
        created += 1
    for key, values in events:
        DataRepository(db, "events").create(values, source_key=key)
    messages = DataRepository(db, "messages")
    for key, values, rows in conversations:
        if values.get("incognito"):
            continue
        parent = DataRepository(db, "conversations").create(values, source_key=key)
        for index, row in enumerate(rows):
            messages.create(row, source_key=f"{key}:{index}", parent_id=parent)
    return created


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--database", type=Path, help="Explicit migrated development database. Omit to validate only.")
    args = parser.parse_args()
    try:
        sources = read_sources(args.source)
        print(f"Validated {len(sources[0])} records, {len(sources[1])} events and {len(sources[2])} conversations.")
        if args.database:
            if not args.database.is_file():
                raise ValueError("Database must already exist.")
            engine = build_engine(f"sqlite:///{args.database.resolve().as_posix()}")
            try:
                with Session(engine) as db:
                    if db.execute(text("SELECT version_num FROM alembic_version")).scalar_one() != "0005_m2_data_layer":
                        raise ValueError("Migrate the development database first.")
                    print(f"Created {import_sources(db, sources)} task/note records; event and conversation imports complete.")
            finally:
                engine.dispose()
        return 0
    except Exception:
        print("Seed validation/import failed. Check required fields, source files and target migration. Existing records are not overwritten.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
