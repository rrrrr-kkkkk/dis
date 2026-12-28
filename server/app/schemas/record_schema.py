import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Kind = Literal["tasks", "notes"]
State = Literal["active", "archived", "trash"]


class RecordInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(default="", max_length=20000)
    project: str = Field(default="", max_length=100)
    due: datetime | None = None
    priority: Literal["low", "medium", "high"] = "medium"
    status: Literal["open", "done"] = "open"
    pinned: bool = Field(default=False, strict=True)
    tag: str = Field(default="", max_length=100)

    @field_validator("due", mode="before")
    @classmethod
    def due_format(cls, value):
        if value is not None and not isinstance(value, datetime):
            if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?", value):
                raise ValueError("Enter a local date and time (YYYY-MM-DDTHH:MM).")
        return value

    @field_validator("due")
    @classmethod
    def local_due(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is not None:
            raise ValueError("Use a local IST date and time.")
        return value

    @field_validator("title", "project", "tag")
    @classmethod
    def trim(cls, value: str) -> str:
        return value.strip()

    @field_validator("title")
    @classmethod
    def nonempty(cls, value: str) -> str:
        if not value:
            raise ValueError("Enter a title.")
        return value


class TaskInput(RecordInput):
    content: str = Field(default="", max_length=2000)


class RecordWrite(BaseModel):
    model_config = ConfigDict(extra="forbid", json_schema_extra={"examples": [{
        "request_key": "swagger-create-demo-001", "data": {"title": "Demo project review", "content": "Check the local test results.", "project": "Demo", "priority": "medium"}
    }]})
    request_key: str = Field(min_length=16, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    version: int | None = Field(default=None, ge=1, strict=True)
    data: RecordInput


class RecordAction(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_key: str = Field(min_length=16, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    version: int = Field(ge=1, strict=True)
    state: State | None = None
    restore_version: int | None = Field(default=None, ge=1, strict=True)

    @model_validator(mode="after")
    def exactly_one_action(self):
        if (self.state is None) == (self.restore_version is None):
            raise ValueError("Choose exactly one action.")
        return self


class RecordOutput(RecordInput):
    id: int
    kind: Kind
    version: int
    state: State
    updated_at: str
    deleted_at: str | None


class RecordPage(BaseModel):
    items: list[RecordOutput]
    total: int
    page: int
    limit: int
    open_count: int
    view_count: int
    projects: list[str]
    counts: dict[str, int]


class VersionOutput(BaseModel):
    version: int
    created_at: str
    data: RecordInput
