from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.pool import StaticPool

from app.config.app_config import SERVER_DIR


def database_url(raw: str) -> str:
    url = make_url(raw)
    if url.get_backend_name() != "sqlite" or url.host or url.username or url.password or url.query:
        raise ValueError("Only local SQLite database URLs are supported.")
    if url.get_backend_name() == "sqlite" and url.database not in (None, "", ":memory:"):
        path = Path(url.database)
        if not path.is_absolute():
            path = SERVER_DIR / path
        path.parent.mkdir(parents=True, exist_ok=True)
        return str(url.set(database=path.as_posix()))
    return raw


def build_engine(raw: str) -> Engine:
    url = database_url(raw)
    kwargs = {}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
        if ":memory:" in url:
            kwargs["poolclass"] = StaticPool
    engine = create_engine(url, **kwargs)
    if url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def enable_foreign_keys(connection, _record):
            cursor = connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return engine
