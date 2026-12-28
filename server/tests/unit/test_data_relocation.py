import sqlite3
from contextlib import closing

import pytest

from app.config.data_relocation import apply, stage


def test_move_keeps_records_settings_and_original(tmp_path):
    source = tmp_path / "original"
    source.mkdir()
    (source / "files").mkdir()
    (source / "files" / "demo.txt").write_text("demo", encoding="utf-8")
    (source / "settings.json").write_text('{"request_timeout_seconds":45}', encoding="utf-8")
    with closing(sqlite3.connect(source / "lumi.db")) as db:
        db.execute("CREATE TABLE records (title TEXT)")
        db.execute("INSERT INTO records VALUES ('Existing note')")
        db.commit()
    target = tmp_path / "new data"
    marker = tmp_path / "pending.json"
    stage(marker, source, target)
    assert not target.exists()
    apply(marker, target)
    assert not marker.exists()
    with closing(sqlite3.connect(target / "lumi.db")) as db:
        assert db.execute("SELECT title FROM records").fetchone() == ("Existing note",)
    assert (source / "lumi.db").is_file()
    assert (target / "files" / "demo.txt").read_text() == "demo"
    assert (target / "settings.json").read_text() == (source / "settings.json").read_text()


def test_relocation_refuses_nonempty_target(tmp_path):
    source, target = tmp_path / "old", tmp_path / "new"
    source.mkdir()
    target.mkdir()
    marker = tmp_path / "pending.json"
    stage(marker, source, target)
    (target / "keep.txt").write_text("keep")
    with pytest.raises(ValueError):
        apply(marker, target)
    assert marker.exists() and (target / "keep.txt").read_text() == "keep"


def test_repeated_relocation_and_return_preserves_latest_data(tmp_path):
    first, second, third = (tmp_path / name for name in ("first", "second", "third"))
    first.mkdir()
    (first / "unrelated.txt").write_text("keep", encoding="utf-8")
    marker = tmp_path / "pending.json"
    with closing(sqlite3.connect(first / "lumi.db")) as db:
        db.execute("CREATE TABLE records (title TEXT)")
        db.execute("INSERT INTO records VALUES ('original')")
        db.commit()
    source = first
    for index, target in enumerate((second, third, first, second, first), start=1):
        with closing(sqlite3.connect(source / "lumi.db")) as db:
            db.execute("INSERT INTO records VALUES (?)", (f"change {index}",))
            db.commit()
        stage(marker, source, target)
        apply(marker, target)
        assert not marker.exists()
        with closing(sqlite3.connect(target / "lumi.db")) as db:
            assert db.execute("SELECT count(*) FROM records").fetchone() == (index + 1,)
        source = target
    assert (first / "unrelated.txt").read_text(encoding="utf-8") == "keep"
    backups = list(tmp_path.glob(".lumi-relocation-backup-*"))
    assert len(backups) == 3
    assert all((backup / "lumi.db").is_file() for backup in backups)


def test_old_format_marker_allows_return(tmp_path):
    import json

    first, second = tmp_path / "first", tmp_path / "second"
    first.mkdir()
    second.mkdir()
    (first / "settings.json").write_text('{"request_timeout_seconds":30}', encoding="utf-8")
    (second / "settings.json").write_text('{"request_timeout_seconds":50}', encoding="utf-8")
    (second / ".lumi-relocation-complete.json").write_text(json.dumps({"source": str(first), "target": str(second)}), encoding="utf-8")
    marker = tmp_path / "pending.json"
    stage(marker, second, first)
    apply(marker, first)
    assert json.loads((first / "settings.json").read_text())["request_timeout_seconds"] == 50
