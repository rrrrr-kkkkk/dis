from datetime import UTC, datetime, timedelta

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.models.record_model import Record


class RecordRepository:
    def __init__(self, db: Session):
        self.db = db

    def page(self, kind, q, state, status, project, priority, pinned, sort, direction, page, limit):
        base = [Record.kind == kind, Record.state == state]
        if state == "trash":
            cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
            base.append(Record.deleted_at >= cutoff)
        filters = list(base)
        if q:
            matches = [Record.title.icontains(q, autoescape=True), Record.content.icontains(q, autoescape=True)]
            if kind == "notes":
                matches.extend([Record.tag.icontains(q, autoescape=True), Record.project.icontains(q, autoescape=True)])
            filters.append(or_(*matches))
        if status == "today":
            # The UI assignment uses IST.
            today = (datetime.now(UTC) + timedelta(hours=5, minutes=30)).date()
            filters.extend([Record.due.startswith(today.isoformat()), Record.status == "open"])
        elif status != "all":
            filters.append(Record.status == status)
        if project:
            filters.append(Record.project == project)
        if priority != "all":
            filters.append(Record.priority == priority)
        if pinned:
            filters.append(Record.pinned.is_(True))
        columns = {"due": Record.due, "title": func.lower(Record.title), "updated": Record.updated_at,
                   "priority": case((Record.priority == "high", 3), (Record.priority == "medium", 2), else_=1)}
        col = columns[sort]
        ordering = [col.asc() if direction == "asc" else col.desc(), Record.id.asc()]
        if sort == "due":
            ordering.insert(0, Record.due.is_(None).asc())
        def count(conditions):
            return self.db.scalar(select(func.count()).select_from(Record).where(*conditions)) or 0
        items = self.db.scalars(select(Record).where(*filters).order_by(*ordering).offset((page - 1)*limit).limit(limit)).all()
        projects = self.db.scalars(select(Record.project).where(Record.kind == kind, Record.project != "").distinct().order_by(Record.project)).all()
        active = [Record.kind == kind, Record.state == "active"]
        cutoff = (datetime.now(UTC) - timedelta(days=30)).isoformat()
        counts = {
            "active": count(active),
            "pinned": count([*active, Record.pinned.is_(True)]),
            "archived": count([Record.kind == kind, Record.state == "archived"]),
            "trash": count([Record.kind == kind, Record.state == "trash", Record.deleted_at >= cutoff]),
        }
        return items, count(filters), count([*active, Record.status == "open"]), count(base), projects, counts
