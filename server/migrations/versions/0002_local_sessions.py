"""Add token-authenticated local sessions without removing legacy account data."""

import sqlalchemy as sa
from alembic import op

revision = "0002_local_sessions"
down_revision = "0001_initial_auth"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "local_sessions",
        sa.Column("jti", sa.String(64), primary_key=True),
        sa.Column("expires_at", sa.Integer(), nullable=False),
    )
    op.create_index("ix_local_sessions_expires_at", "local_sessions", ["expires_at"])


def downgrade():
    op.drop_table("local_sessions")
