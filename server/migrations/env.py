from alembic import context

import app.models  # noqa: F401 — registers every model
from app.config.app_config import get_config
from app.db.base import Base
from app.db.database import build_engine, database_url

config = context.config
target_metadata = Base.metadata


def run_migrations_offline():
    context.configure(url=database_url(get_config().database_url), target_metadata=target_metadata, literal_binds=True, compare_type=True, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    engine = build_engine(get_config().database_url)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True, render_as_batch=True)
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
