from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from app.config.app_config import SERVER_DIR, get_config


def test_migration_roundtrip(tmp_path, monkeypatch):
    url = f"sqlite:///{(tmp_path / 'migration.db').as_posix()}"
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("LOCAL_API_TOKEN", "t" * 40)
    monkeypatch.setenv("JWT_SECRET", "j" * 40)
    get_config.cache_clear()
    config = Config(str(SERVER_DIR / "alembic.ini"))
    engine = create_engine(url)
    try:
        command.upgrade(config, "head")
        assert {"users", "auth_sessions"}.issubset(inspect(engine).get_table_names())
        command.downgrade(config, "base")
        assert "users" not in inspect(engine).get_table_names()
    finally:
        engine.dispose()
        get_config.cache_clear()
