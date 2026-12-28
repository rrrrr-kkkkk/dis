"""Add persistent M2 entities, history and full-text indexes."""
import sqlalchemy as sa
from alembic import op

from app.db.fts import drop_indexes, install_indexes

revision = "0005_m2_data_layer"
down_revision = "b8f20a7504a2"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("records", sa.Column("source_metadata", sa.Text(), nullable=True))
    # Preserve the current state of older records. Earlier task versions that
    # were never captured cannot be reconstructed.
    op.execute("""INSERT INTO note_versions (record_id, version, snapshot, created_at)
        SELECT id, version, json_object('title', title, 'content', content, 'project', project,
        'due', due, 'priority', priority, 'status', status, 'pinned', json(CASE WHEN pinned THEN 'true' ELSE 'false' END), 'tag', tag), updated_at
        FROM records WHERE NOT EXISTS (SELECT 1 FROM note_versions v WHERE v.record_id = records.id AND v.version = records.version)""")
    op.create_table("data_entities",
        sa.Column("id", sa.Integer(), primary_key=True), sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("source_key", sa.String(160)), sa.Column("parent_id", sa.Integer(), sa.ForeignKey("data_entities.id", ondelete="CASCADE")),
        sa.Column("payload", sa.Text(), nullable=False), sa.Column("search_text", sa.Text(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False), sa.Column("updated_at", sa.String(40), nullable=False),
        sa.Column("deleted_at", sa.String(40)), sa.UniqueConstraint("kind", "source_key"),
        sa.CheckConstraint("kind IN ('events','conversations','messages','workflows','memory')", name="ck_data_entity_kind"),
        sa.CheckConstraint("(kind = 'messages' AND parent_id IS NOT NULL) OR (kind != 'messages' AND parent_id IS NULL)", name="ck_data_entity_parent"), sqlite_autoincrement=True)
    for column in ("kind", "parent_id", "deleted_at"):
        op.create_index("ix_data_entities_" + column, "data_entities", [column])
    op.create_table("data_versions", sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("entity_id", sa.Integer(), sa.ForeignKey("data_entities.id", ondelete="CASCADE"), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False), sa.Column("payload", sa.Text(), nullable=False),
        sa.Column("created_at", sa.String(40), nullable=False), sa.UniqueConstraint("entity_id", "version"))
    op.create_index("ix_data_versions_entity_id", "data_versions", ["entity_id"])
    install_indexes(op.execute)


def downgrade():
    drop_indexes(op.execute)
    op.drop_table("data_versions")
    op.drop_table("data_entities")
    op.drop_column("records", "source_metadata")
