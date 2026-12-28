from sqlalchemy import ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Record(Base):
    __tablename__ = "records"
    __table_args__ = {"sqlite_autoincrement": True}
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(8), index=True)
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text)
    project: Mapped[str] = mapped_column(String(100))
    due: Mapped[str | None] = mapped_column(String(32), nullable=True)
    priority: Mapped[str] = mapped_column(String(8))
    status: Mapped[str] = mapped_column(String(8))
    pinned: Mapped[bool]
    tag: Mapped[str] = mapped_column(String(100), default="", server_default="")
    source_metadata: Mapped[str | None] = mapped_column(Text, nullable=True)
    version: Mapped[int]
    state: Mapped[str] = mapped_column(String(8), index=True)
    updated_at: Mapped[str] = mapped_column(String(32), index=True)
    deleted_at: Mapped[str | None] = mapped_column(String(32), nullable=True)


class NoteVersion(Base):
    __tablename__ = "note_versions"
    __table_args__ = (UniqueConstraint("record_id", "version"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    record_id: Mapped[int] = mapped_column(ForeignKey("records.id", ondelete="CASCADE"), index=True)
    version: Mapped[int]
    snapshot: Mapped[str] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(String(32))


class RecordRequest(Base):
    __tablename__ = "record_requests"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    fingerprint: Mapped[str] = mapped_column(String(64))
    record_id: Mapped[int] = mapped_column(index=True)
    response: Mapped[str] = mapped_column(Text)
