"""Opt-in synthetic records for local development and performance testing."""

import argparse
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.config.app_config import get_config
from app.db.database import build_engine
from app.models.record_model import RecordRequest
from app.modules.records.record_service import RecordService
from app.schemas.record_schema import RecordInput, RecordWrite


def seed_records(db: Session, count: int) -> int:
    created = 0
    for kind in ("tasks", "notes"):
        service = RecordService(db, kind)
        for index in range(count):
            key = f"demo-m2-v1-{kind}-{index:06}"
            # Do not recreate a sample that the user subsequently edited or deleted.
            if db.get(RecordRequest, key) is not None:
                continue
            project = ("Planning", "Personal", "Learning")[index % 3]
            label = "Task" if kind == "tasks" else "Note"
            due = datetime(2026, 12, 27, 9) + timedelta(days=index % 30) if kind == "tasks" else None
            data = RecordInput(
                title=f"Demo {label} {index + 1}: {project}",
                content=f"Local demonstration record {index + 1}. Review the {project.lower()} plan.",
                project=project,
                due=due,
                priority=("low", "medium", "high")[index % 3],
                status="done" if kind == "tasks" and index % 5 == 0 else "open",
                pinned=kind == "notes" and index % 7 == 0,
            )
            service.mutate("create", None, RecordWrite(request_key=key, data=data))
            created += 1
    return created


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--count", type=int, default=25, help="Number of sample tasks and sample notes")
    args = parser.parse_args()
    if not 1 <= args.count <= 3000:
        parser.error("--count must be between 1 and 3000")
    engine = build_engine(get_config().effective_database_url)
    try:
        with Session(engine) as db:
            print(f"Created {seed_records(db, args.count)} demonstration records.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
