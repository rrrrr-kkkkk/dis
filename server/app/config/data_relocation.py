"""Stage a folder change; copy managed data only after the old server stops."""
import json
import shutil
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path
from uuid import uuid4

from app.utils.json_storage import write_json

MARKER = ".lumi-data-relocation.json"
MANAGED_DIRECTORIES = ("files", "logs", "observability")
COMPLETE = ".lumi-relocation-complete.json"
MANAGED_NAMES = {*MANAGED_DIRECTORIES, "settings.json", "lumi.db", "lumi.db-wal", "lumi.db-shm", "lumi.db-journal", COMPLETE}


def _previous_folders(source: Path) -> set[Path]:
    """Track our own relocation history, including older completion markers."""
    previous = set()
    current = source
    while (current / COMPLETE).is_file():
        document = json.loads((current / COMPLETE).read_text(encoding="utf-8"))
        if Path(document["target"]).resolve() != current:
            break
        previous.update(Path(path).resolve() for path in document.get("history", []))
        parent = Path(document["source"]).resolve()
        if parent == source or parent in previous:
            break
        previous.add(parent)
        current = parent
    return previous - {source}


def validate_destination(source: Path, target: Path):
    if source == target:
        return
    if source in target.parents or target in source.parents:
        raise ValueError("Choose a folder outside the current data directory.")
    if target.exists():
        if not target.is_dir():
            raise ValueError("Choose a directory, not a file.")
        if any(target.iterdir()) and target not in _previous_folders(source):
            raise ValueError("Choose a new, empty, or previously used Lumi data folder.")
    parent = target
    while not parent.exists():
        parent = parent.parent
    with tempfile.NamedTemporaryFile(dir=parent, prefix=".lumi-check-"):
        pass


def stage(marker: Path, source: Path, target: Path):
    validate_destination(source, target)
    if source == target:
        marker.unlink(missing_ok=True)
    else:
        write_json(marker, {"source": str(source), "target": str(target), "id": uuid4().hex})


def require_no_pending(marker: Path):
    if marker.exists():
        raise ValueError("Restart Lumi with python -m app.run to finish the data folder change first.")


def _reject_links(path):
    if path.is_symlink() or getattr(path, "is_junction", lambda: False)():
        raise ValueError("Managed data contains a symbolic link or junction. Resolve it before relocating.")
    if path.is_dir():
        for child in path.iterdir():
            _reject_links(child)


def apply(marker: Path, configured: Path):
    if not marker.exists():
        return
    document = json.loads(marker.read_text(encoding="utf-8"))
    source, target = (Path(document[key]).resolve() for key in ("source", "target"))
    if configured == source:
        marker.unlink()
        return
    if configured != target or not source.is_dir():
        raise ValueError("The pending relocation does not match the configured folder or its source is missing.")
    complete = target / COMPLETE
    if complete.is_file():
        existing = json.loads(complete.read_text(encoding="utf-8"))
        if all(existing.get(key) == value for key, value in document.items()):
            marker.unlink()
            return
    validate_destination(source, target)
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".lumi-relocation-") as temp:
        payload = Path(temp) / "data"
        payload.mkdir()
        # Keep unrelated destination files in place when returning to an old folder.
        if target.exists():
            for child in target.iterdir():
                if child.name in MANAGED_NAMES:
                    continue
                _reject_links(child)
                if child.is_dir():
                    shutil.copytree(child, payload / child.name)
                else:
                    shutil.copy2(child, payload / child.name)
        for name in MANAGED_DIRECTORIES:
            path = source / name
            if path.exists():
                _reject_links(path)
                shutil.copytree(path, payload / name)
        if (source / "settings.json").is_file():
            _reject_links(source / "settings.json")
            shutil.copy2(source / "settings.json", payload / "settings.json")
        original = source / "lumi.db"
        if original.is_file():
            _reject_links(original)
            try:
                with closing(sqlite3.connect(original.as_uri() + "?mode=ro", uri=True)) as before:
                    with closing(sqlite3.connect(payload / "lumi.db")) as after:
                        before.backup(after)
            except sqlite3.Error:
                raise ValueError("The original SQLite database could not be copied. Check that it is readable.") from None
        history = _previous_folders(source) | {source}
        write_json(payload / complete.name, {**document, "history": sorted(str(path) for path in history - {target})})
        validate_destination(source, target)
        backup = None
        if target.exists():
            if any(target.iterdir()):
                # Never overwrite an old snapshot. Keep it beside the restored folder.
                backup = target.with_name(f".lumi-relocation-backup-{uuid4().hex}")
                target.rename(backup)
            else:
                target.rmdir()
        try:
            payload.rename(target)
        except OSError:
            if backup is not None:
                backup.rename(target)
            raise
    marker.unlink()
