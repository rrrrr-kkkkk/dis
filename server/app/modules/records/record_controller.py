from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query

from app.modules.auth.auth_dependencies import DbSession, require_session
from app.modules.records.record_service import RecordService, output
from app.schemas.record_schema import (
    RecordAction,
    RecordOutput,
    RecordPage,
    RecordWrite,
    VersionOutput,
)

RecordId = Annotated[int, Path(ge=1)]


def record_router(kind: Literal["tasks", "notes"]) -> APIRouter:
    router = APIRouter(prefix=f"/api/{kind}", tags=[kind], dependencies=[Depends(require_session)])

    @router.get("", response_model=RecordPage)
    def list_records(db: DbSession, q: str = Query("", max_length=200), state: Literal["active", "archived", "trash"] = "active",
                     status: Literal["all", "open", "done", "today"] = "all", project: str = Query("", max_length=100),
                     priority: Literal["all", "low", "medium", "high"] = "all", pinned: bool = False,
                     sort: Literal["due", "title", "updated", "priority"] = "updated", direction: Literal["asc", "desc"] = "desc",
                     page: int = Query(1, ge=1, le=100000), limit: int = Query(50, ge=1, le=250)):
        return RecordService(db, kind).page(q=q, state=state, status=status, project=project, priority=priority, pinned=pinned, sort=sort, direction=direction, page=page, limit=limit)

    @router.post("", response_model=RecordOutput)
    def create(payload: RecordWrite, db: DbSession):
        return RecordService(db, kind).mutate("create", None, payload)

    @router.get("/{record_id}", response_model=RecordOutput)
    def get(record_id: RecordId, db: DbSession):
        return output(RecordService(db, kind).get(record_id))

    @router.patch("/{record_id}", response_model=RecordOutput)
    def update(record_id: RecordId, payload: RecordWrite, db: DbSession):
        return RecordService(db, kind).mutate("update", record_id, payload)

    @router.post("/{record_id}/action", response_model=RecordOutput)
    def action(record_id: RecordId, payload: RecordAction, db: DbSession):
        return RecordService(db, kind).mutate("action", record_id, payload)

    if kind == "notes":
        @router.get("/{record_id}/history", response_model=list[VersionOutput])
        def history(record_id: RecordId, db: DbSession):
            return RecordService(db, kind).history(record_id)

    return router
