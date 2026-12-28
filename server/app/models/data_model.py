from sqlalchemy import CheckConstraint, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class DataEntity(Base):
    """Versioned storage for future features, separate from the existing task/note API."""

    __tablename__ = "data_entities"
    __table_args__ = (
        UniqueConstraint("kind", "source_key"),
        CheckConstraint("kind IN ('events','conversations','messages','workflows','memory')", name="ck_data_entity_kind"),
        CheckConstraint("(kind = 'messages' AND parent_id IS NOT NULL) OR (kind != 'messages' AND parent_id IS NULL)", name="ck_data_entity_parent"),
        {"sqlite_autoincrement": True},
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(16), index=True)
    source_key: Mapped[str | None] = mapped_column(String(160))
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("data_entities.id", ondelete="CASCADE"), index=True)
    payload: Mapped[str] = mapped_column(Text)
    search_text: Mapped[str] = mapped_column(Text, default="")
    version: Mapped[int]
    updated_at: Mapped[str] = mapped_column(String(40))
    deleted_at: Mapped[str | None] = mapped_column(String(40), index=True)


class DataVersion(Base):
    __tablename__ = "data_versions"
    __table_args__ = (UniqueConstraint("entity_id", "version"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    entity_id: Mapped[int] = mapped_column(ForeignKey("data_entities.id", ondelete="CASCADE"), index=True)
    version: Mapped[int]
    payload: Mapped[str] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(String(40))
