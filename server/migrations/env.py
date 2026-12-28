from alembic import context

import app.models  # noqa: F401 — registers every model
from app.config.app_config import ROOT_DIR, get_config
from app.config.data_relocation import MARKER, require_no_pending
from app.db.base import Base
from app.db.database import build_engine, database_url
from app.db.fts import is_fts_table

config = context.config
target_metadata = Base.metadata


def include_name(name, type_, parent_names):
    return type_ != "table" or not is_fts_table(name)


def run_migrations_offline():
    context.configure(url=database_url(get_config().effective_database_url), target_metadata=target_metadata, literal_binds=True, compare_type=True, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def migrate(connection):
    context.configure(connection=connection, target_metadata=target_metadata, compare_type=True, render_as_batch=True, include_name=include_name)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    # Programmatic callers may supply a connection to an isolated database.
    # CLI migrations still validate the live settings and pending relocation.
    connection = config.attributes.get("connection")
    if connection is not None:
        migrate(connection)
        return

    require_no_pending(ROOT_DIR / MARKER)
    engine = build_engine(get_config().effective_database_url)
    try:
        with engine.connect() as connection:
            migrate(connection)
    finally:
        engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
