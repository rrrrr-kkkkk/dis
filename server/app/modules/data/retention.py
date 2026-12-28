"""M2 maintenance: preview or purge expired trash from local SQLite."""
import argparse
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select, text, update
from sqlalchemy.orm import Session

from app.config.app_config import ROOT_DIR, get_config
from app.config.data_relocation import MARKER, require_no_pending
from app.db.database import build_engine
from app.models.data_model import DataEntity
from app.models.record_model import Record, RecordRequest


def expired_counts(db: Session, *, apply=False):
    cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
    records = (Record.state == "trash", Record.deleted_at < cutoff)
    entities = DataEntity.deleted_at < cutoff
    try:
        if apply:
            db.rollback()
            db.execute(text("BEGIN IMMEDIATE"))
        counts = {
            "records": db.scalar(select(func.count()).select_from(Record).where(*records)),
            "entities": db.scalar(select(func.count()).select_from(DataEntity).where(entities)),
        }
        if apply:
            db.execute(update(RecordRequest).where(RecordRequest.record_id.in_(select(Record.id).where(*records))).values(response=""))
            db.execute(delete(Record).where(*records))
            db.execute(delete(DataEntity).where(entities))
            db.commit()
        return counts
    except BaseException:
        db.rollback()
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Permanently purge expired trash and linked history.")
    args = parser.parse_args()
    require_no_pending(ROOT_DIR / MARKER)
    engine = build_engine(get_config().effective_database_url)
    try:
        with Session(engine) as db:
            counts = expired_counts(db, apply=args.apply)
            print(f"{'Purged' if args.apply else 'Eligible'}: {counts['records']} tasks/notes, {counts['entities']} other entities (plus linked children/history).")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
