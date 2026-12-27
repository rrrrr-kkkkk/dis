import hashlib
import json
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select, text, update
from sqlalchemy.orm import Session

from app.errors.custom_exceptions import AppException
from app.models.record_model import NoteVersion, Record, RecordRequest
from app.modules.records.record_repository import RecordRepository
from app.schemas.record_schema import RecordInput, RecordOutput, TaskInput


def now() -> str:
    return datetime.now(UTC).isoformat()


def output(record: Record) -> dict:
    return RecordOutput.model_validate(record, from_attributes=True).model_dump(mode="json")


class RecordService:
    def __init__(self, db: Session, kind: str):
        self.db = db
        self.kind = kind

    def get(self, record_id: int) -> Record:
        record = self.db.get(Record, record_id)
        cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
        if not record or record.kind != self.kind or (record.deleted_at and record.deleted_at < cutoff):
            raise AppException(404, "RECORD_NOT_FOUND", "This item no longer exists.")
        return record

    def page(self, **kwargs):
        items, total, opened, count, projects, counts = RecordRepository(self.db).page(self.kind, **kwargs)
        return {"items": [output(i) for i in items], "total": total, "open_count": opened,
                "view_count": count, "projects": projects, "counts": counts, "page": kwargs["page"], "limit": kwargs["limit"]}

    def history(self, record_id):
        self.get(record_id)
        if self.kind != "notes":
            raise AppException(404, "HISTORY_UNAVAILABLE", "History is available for notes.")
        versions = self.db.scalars(select(NoteVersion).where(NoteVersion.record_id == record_id).order_by(NoteVersion.version.desc())).all()
        return [{"version": v.version, "created_at": v.created_at, "data": json.loads(v.snapshot)} for v in versions]

    def snapshot(self, record):
        if self.kind == "notes":
            data = RecordInput.model_validate(record, from_attributes=True).model_dump_json()
            self.db.add(NoteVersion(record_id=record.id, version=record.version, snapshot=data, created_at=record.updated_at))

    def mutate(self, operation, record_id, payload):
        # SQLite serializes writers before checking the idempotency key/version.
        # The authentication dependency has completed its read at this point.
        self.db.rollback()
        self.db.execute(text("BEGIN IMMEDIATE"))
        # Preserve request fingerprints created before the optional tag was added.
        serialized = payload.model_dump_json()
        if operation in {"create", "update"} and not payload.data.tag:
            serialized = payload.model_dump_json(exclude={"data": {"tag"}})
        fingerprint = hashlib.sha256(f"{self.kind}/{operation}/{record_id}/{serialized}".encode()).hexdigest()
        previous = self.db.get(RecordRequest, payload.request_key)
        if previous:
            if previous.fingerprint != fingerprint:
                raise AppException(409, "REQUEST_KEY_REUSED", "This request key belongs to a different save.")
            self.get(previous.record_id)
            response = json.loads(previous.response)
            self.db.rollback()
            return response
        cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
        expired = select(Record.id).where(Record.state == "trash", Record.deleted_at < cutoff)
        self.db.execute(update(RecordRequest).where(RecordRequest.record_id.in_(expired)).values(response=""))
        self.db.execute(delete(Record).where(Record.state == "trash", Record.deleted_at < cutoff))
        if operation == "create":
            if payload.version is not None:
                raise AppException(422, "VALIDATION_ERROR", "New items cannot have a version.")
            record = Record(kind=self.kind, version=1, state="active", updated_at=now(), deleted_at=None)
            self.apply(record, payload.data)
            self.db.add(record)
            self.db.flush()
        else:
            if payload.version is None:
                raise AppException(422, "VALIDATION_ERROR", "An existing item requires its current version.")
            record = self.get(record_id)
            if payload.version != record.version:
                raise AppException(409, "RECORD_CONFLICT", "This item changed elsewhere. Choose what to keep.", details={"current": output(record)})
            if operation == "update":
                if record.state != "active":
                    raise AppException(409, "RECORD_INACTIVE", "Restore this item before editing.")
                self.apply(record, payload.data)
            elif operation == "action":
                if (payload.state is None) == (payload.restore_version is None):
                    raise AppException(422, "VALIDATION_ERROR", "Choose exactly one action.")
                if payload.restore_version is not None:
                    if self.kind != "notes" or record.state != "active":
                        raise AppException(422, "VALIDATION_ERROR", "Restore an active note version.")
                    saved = self.db.scalar(select(NoteVersion).where(NoteVersion.record_id == record.id, NoteVersion.version == payload.restore_version))
                    if not saved:
                        raise AppException(404, "VERSION_NOT_FOUND", "This version does not exist.")
                    self.apply(record, RecordInput.model_validate_json(saved.snapshot))
                else:
                    record.state = payload.state
                    record.deleted_at = now() if payload.state == "trash" else None
            record.version += 1
            record.updated_at = now()
        self.snapshot(record)
        response = output(record)
        self.db.add(RecordRequest(key=payload.request_key, fingerprint=fingerprint, record_id=record.id, response=json.dumps(response)))
        self.db.commit()
        return response

    def apply(self, record, data):
        if self.kind == "tasks" and len(data.content) > 2000:
            raise AppException(422, "VALIDATION_ERROR", "Task notes are limited to 2000 characters.")
        values = (TaskInput if self.kind == "tasks" else RecordInput).model_validate(data.model_dump()).model_dump(mode="json")
        for key, value in values.items():
            setattr(record, key, value)
