"""Local technical run summaries. Never record headers, bodies or user content."""
import logging
from datetime import UTC, datetime
from pathlib import Path
from time import perf_counter
from uuid import uuid4

from app.utils.json_storage import write_json


class Observer:
    def __init__(self, directory: Path):
        self.directory = directory

    def start(self, kind: str):
        return {"run_id": uuid4().hex, "kind": kind, "started_at": datetime.now(UTC).isoformat(), "start": perf_counter()}

    def finish(self, run: dict, status: str, *, request_id: str | None = None, status_code: int | None = None):
        entry = {key: value for key, value in run.items() if key != "start"}
        entry.update(schema_version=1, finished_at=datetime.now(UTC).isoformat(),
                     duration_ms=round((perf_counter() - run["start"]) * 1000, 2), status=status,
                     cost_usd=None, request_id=request_id, status_code=status_code)
        try:
            write_json(self.directory / "runs" / run["started_at"][:10] / (run["run_id"] + ".json"), entry)
        except OSError:
            logging.getLogger("lumi").warning("Run summary could not be written run_id=%s", run["run_id"])
