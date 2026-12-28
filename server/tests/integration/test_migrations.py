import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text

from app.config.app_config import SERVER_DIR
from app.config.data_relocation import MARKER
from app.db.database import build_engine


def test_migration_roundtrip(tmp_path, monkeypatch):
    url = f"sqlite:///{(tmp_path / 'migration.db').as_posix()}"
    # A migration test must still work with missing secrets, an invalid real
    # configuration, or a data-folder change awaiting restart.
    monkeypatch.setattr("app.config.app_config.ROOT_DIR", tmp_path)
    (tmp_path / MARKER).write_text("{}", encoding="utf-8")

    def reject_live_config():
        raise AssertionError("Migration tests must not read live configuration.")

    monkeypatch.setattr("app.config.app_config.get_config", reject_live_config)
    config = Config(str(SERVER_DIR / "alembic.ini"))
    engine = build_engine(url)

    def run(action, *args):
        with engine.connect() as connection:
            config.attributes["connection"] = connection
            try:
                action(config, *args)
            finally:
                config.attributes.pop("connection", None)

    try:
        run(command.upgrade, "b5911aa664c6")
        with engine.begin() as connection:
            connection.execute(text("INSERT INTO users (id, name, email, password_hash, created_at) VALUES (1, 'Legacy', 'legacy@example.com', 'test-only', '2026-01-01')"))
            connection.execute(text("INSERT INTO local_sessions (jti, expires_at) VALUES ('legacy-session', 2000000000)"))
        run(command.upgrade, "b8f20a7504a2")
        with engine.begin() as connection:
            connection.execute(text("INSERT INTO records (kind,title,content,project,due,priority,status,pinned,version,state,updated_at,deleted_at) VALUES ('notes','Legacy note','Text','',NULL,'medium','open',0,1,'active','2026-01-01T00:00:00+00:00',NULL)"))
            connection.execute(text("INSERT INTO records (kind,title,content,project,due,priority,status,pinned,tag,version,state,updated_at,deleted_at) VALUES ('tasks','Legacy task','A task','',NULL,'medium','open',0,'legacy-tag',1,'active','2026-01-01T00:00:00+00:00',NULL)"))
        run(command.upgrade, "head")
        with engine.connect() as connection:
            assert connection.execute(text("SELECT tag FROM records WHERE title='Legacy note'")).scalar_one() == ""
            assert connection.execute(text("SELECT tag FROM records WHERE title='Legacy task'")).scalar_one() == "legacy-tag"
            assert connection.execute(text("SELECT count(*) FROM note_versions")).scalar_one() == 2
            assert connection.execute(text("SELECT count(*) FROM record_search WHERE record_search MATCH 'Legacy'")).scalar_one() == 2
            assert connection.execute(text("PRAGMA foreign_key_check")).fetchall() == []
        assert {"users", "auth_sessions", "local_sessions"}.issubset(inspect(engine).get_table_names())
        with engine.connect() as connection:
            assert connection.execute(text("SELECT COUNT(*) FROM users")).scalar_one() == 1
            assert connection.execute(text("SELECT COUNT(*) FROM local_sessions")).scalar_one() == 1
        run(command.check)
        run(command.downgrade, "b8f20a7504a2")
        assert "data_entities" not in inspect(engine).get_table_names()
        with engine.connect() as connection:
            assert connection.execute(text("SELECT count(*) FROM records")).scalar_one() == 2
        run(command.upgrade, "head")
        run(command.downgrade, "b5911aa664c6")
        assert "local_sessions" in inspect(engine).get_table_names()
        assert "records" not in inspect(engine).get_table_names()
        run(command.upgrade, "head")
        run(command.downgrade, "base")
        assert "users" not in inspect(engine).get_table_names()
    finally:
        engine.dispose()


def test_cli_migrations_reject_pending_relocation(tmp_path, monkeypatch):
    monkeypatch.setattr("app.config.app_config.ROOT_DIR", tmp_path)
    (tmp_path / MARKER).write_text("{}", encoding="utf-8")
    config = Config(str(SERVER_DIR / "alembic.ini"))
    with pytest.raises(ValueError, match="Restart Lumi"):
        command.upgrade(config, "head")
