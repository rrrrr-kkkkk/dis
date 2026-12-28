"""Unified local full-text search for active tasks, notes and messages."""
from sqlalchemy import select, text, union_all
from sqlalchemy.orm import Session

from app.db.fts import literal_query
from app.models.data_model import DataEntity
from app.models.record_model import Record


def search_all(db: Session, query: str, *, limit: int = 50, offset: int = 0):
    query = query.strip()
    if not query or len(query) > 200 or not 1 <= limit <= 250 or not 0 <= offset <= 250000:
        raise ValueError("Enter a valid search phrase and page.")
    records = select(Record.kind, Record.id, Record.title.label("content"), Record.updated_at).where(Record.state == "active")
    messages = select(DataEntity.kind, DataEntity.id, DataEntity.search_text.label("content"), DataEntity.updated_at).where(
        DataEntity.kind == "messages", DataEntity.deleted_at.is_(None),
        DataEntity.parent_id.in_(select(DataEntity.id).where(DataEntity.kind == "conversations", DataEntity.deleted_at.is_(None))))
    if len(query) >= 3:
        records = records.where(text("records.id IN (SELECT rowid FROM record_search WHERE record_search MATCH :record_phrase)").bindparams(record_phrase=literal_query(query)))
        messages = messages.where(text("data_entities.id IN (SELECT rowid FROM message_search WHERE message_search MATCH :message_phrase)").bindparams(message_phrase=literal_query(query)))
    else:
        records = records.where(Record.title.icontains(query, autoescape=True) | Record.content.icontains(query, autoescape=True) | Record.project.icontains(query, autoescape=True) | Record.tag.icontains(query, autoescape=True))
        messages = messages.where(DataEntity.search_text.icontains(query, autoescape=True))
    combined = union_all(records, messages).subquery()
    statement = select(combined).order_by(combined.c.updated_at.desc(), combined.c.kind, combined.c.id).offset(offset).limit(limit)
    return [dict(row) for row in db.execute(statement).mappings()]
