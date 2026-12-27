from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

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
        command.upgrade(config, "0001_initial_auth")
        with engine.begin() as connection:
            connection.execute(text("INSERT INTO users (id, name, email, password_hash, created_at) VALUES (1, 'Legacy', 'legacy@example.com', 'test-only', '2026-01-01')"))
        command.upgrade(config, "0003_records")
        with engine.begin() as connection:
            connection.execute(text("INSERT INTO records (kind,title,content,project,due,priority,status,pinned,version,state,updated_at,deleted_at) VALUES ('notes','Legacy note','Text','',NULL,'medium','open',0,1,'active','2026-01-01T00:00:00+00:00',NULL)"))
        command.upgrade(config, "head")
        with engine.connect() as connection:
            assert connection.execute(text("SELECT tag FROM records WHERE title='Legacy note'")).scalar_one() == ""
        assert {"users", "auth_sessions", "local_sessions"}.issubset(inspect(engine).get_table_names())
        with engine.connect() as connection:
            assert connection.execute(text("SELECT COUNT(*) FROM users")).scalar_one() == 1
        command.check(config)
        command.downgrade(config, "0001_initial_auth")
        assert "local_sessions" not in inspect(engine).get_table_names()
        command.upgrade(config, "head")
        command.downgrade(config, "base")
        assert "users" not in inspect(engine).get_table_names()
    finally:
        engine.dispose()
        get_config.cache_clear()
