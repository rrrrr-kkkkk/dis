"""Typed, transactional storage interface for M2 entities; no later-feature API."""
import json
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session

from app.db.fts import literal_query
from app.errors.custom_exceptions import AppException
from app.models.data_model import DataEntity, DataVersion
from app.schemas.data_schema import ENTITY_SCHEMAS


def now():
    return datetime.now(UTC).isoformat()


class DataRepository:
    def __init__(self, db: Session, kind: str):
        if kind not in ENTITY_SCHEMAS:
            raise ValueError("Unknown entity kind.")
        self.db, self.kind = db, kind

    @contextmanager
    def write(self):
        # This repository owns its write transaction; callers must not share pending writes.
        self.db.rollback()
        try:
            self.db.execute(text("BEGIN IMMEDIATE"))
            yield
            self.db.commit()
        except BaseException:
            self.db.rollback()
            raise

    def _validate(self, values):
        return ENTITY_SCHEMAS[self.kind].model_validate(values).model_dump_json()

    def _snapshot(self, entity):
        self.db.add(DataVersion(entity_id=entity.id, version=entity.version, payload=entity.payload, created_at=entity.updated_at))

    def _replace(self, entity, payload):
        entity.payload = payload
        entity.search_text = json.loads(payload).get("content", "") if self.kind == "messages" else ""

    def get(self, entity_id, *, include_deleted=False):
        item = self.db.get(DataEntity, entity_id)
        cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
        if not item or item.kind != self.kind or (item.deleted_at and (not include_deleted or item.deleted_at < cutoff)):
            raise AppException(404, "DATA_NOT_FOUND", "This item no longer exists.")
        if item.parent_id is not None:
            parent = self.db.get(DataEntity, item.parent_id)
            if not parent or (parent.deleted_at and (not include_deleted or parent.deleted_at < cutoff)):
                raise AppException(404, "DATA_NOT_FOUND", "This conversation is no longer available.")
        return item

    def create(self, values, *, source_key=None, parent_id=None):
        payload = self._validate(values)
        with self.write():
            if source_key is not None:
                existing = self.db.scalar(select(DataEntity).where(DataEntity.kind == self.kind, DataEntity.source_key == source_key))
                if existing:
                    return existing.id
            if self.kind == "messages":
                DataRepository(self.db, "conversations").get(parent_id)
            elif parent_id is not None:
                raise ValueError("Only messages have a conversation parent.")
            item = DataEntity(kind=self.kind, source_key=source_key, parent_id=parent_id, version=1, updated_at=now())
            self._replace(item, payload)
            self.db.add(item)
            self.db.flush()
            self._snapshot(item)
            return item.id

    def _check_version(self, item, version):
        if item.version != version:
            raise AppException(409, "RECORD_CONFLICT", "This item changed elsewhere.", details={"current_version": item.version})

    def update(self, entity_id, version, values):
        payload = self._validate(values)
        with self.write():
            item = self.get(entity_id)
            self._check_version(item, version)
            self._replace(item, payload)
            item.version += 1
            item.updated_at = now()
            self._snapshot(item)
            return item.version

    def history(self, entity_id):
        self.get(entity_id, include_deleted=True)
        rows = self.db.scalars(select(DataVersion).where(DataVersion.entity_id == entity_id).order_by(DataVersion.version.desc())).all()
        return [{"version": row.version, "data": json.loads(row.payload), "created_at": row.created_at} for row in rows]

    def restore_version(self, entity_id, version, restore_version):
        with self.write():
            item = self.get(entity_id)
            self._check_version(item, version)
            snapshot = self.db.scalar(select(DataVersion).where(DataVersion.entity_id == entity_id, DataVersion.version == restore_version))
            if not snapshot:
                raise AppException(404, "VERSION_NOT_FOUND", "This version no longer exists.")
            self._replace(item, self._validate(json.loads(snapshot.payload)))
            item.version += 1
            item.updated_at = now()
            self._snapshot(item)
            return item.version

    def set_deleted(self, entity_id, version, deleted):
        with self.write():
            item = self.get(entity_id, include_deleted=True)
            self._check_version(item, version)
            if item.parent_id is not None and not deleted:
                DataRepository(self.db, "conversations").get(item.parent_id)
            item.deleted_at = now() if deleted else None
            item.version += 1
            item.updated_at = now()
            self._snapshot(item)
            return item.version

    def purge_expired(self):
        cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
        with self.write():
            return self.db.execute(delete(DataEntity).where(DataEntity.kind == self.kind, DataEntity.deleted_at < cutoff)).rowcount

    def page(self, *, query="", limit=50, offset=0):
        if not 1 <= limit <= 250 or offset < 0 or len(query) > 200:
            raise ValueError("Invalid paging parameters.")
        filters = [DataEntity.kind == self.kind, DataEntity.deleted_at.is_(None)]
        if self.kind == "messages":
            filters.append(DataEntity.parent_id.in_(select(DataEntity.id).where(DataEntity.kind == "conversations", DataEntity.deleted_at.is_(None))))
            if len(query) >= 3:
                filters.append(text("data_entities.id IN (SELECT rowid FROM message_search WHERE message_search MATCH :phrase)").bindparams(phrase=literal_query(query)))
            elif query:
                filters.append(DataEntity.search_text.icontains(query, autoescape=True))
        elif query:
            filters.append(DataEntity.payload.icontains(query, autoescape=True))
        return list(self.db.scalars(select(DataEntity).where(*filters).order_by(DataEntity.id).offset(offset).limit(limit)))
