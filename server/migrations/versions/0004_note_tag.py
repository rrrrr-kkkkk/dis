"""Add an optional note tag without changing existing records."""

import sqlalchemy as sa
from alembic import op

revision = "0004_note_tag"
down_revision = "0003_records"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("records", sa.Column("tag", sa.String(100), nullable=False, server_default=""))


def downgrade():
    op.drop_column("records", "tag")
