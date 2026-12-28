from datetime import datetime
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class EntityInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class EventInput(EntityInput):
    title: str = Field(min_length=1, max_length=200)
    start: datetime
    end: datetime
    timezone: str = Field(min_length=1, max_length=80)
    location: str = Field(default="", max_length=500)
    attendees: list[str] = Field(default_factory=list, max_length=100)
    recurrence: dict | None = None
    notes: str = Field(default="", max_length=20000)

    @model_validator(mode="after")
    def validate_interval(self):
        try:
            zone = ZoneInfo(self.timezone)
        except ZoneInfoNotFoundError:
            raise ValueError("Enter a valid time zone.") from None
        start = self.start.replace(tzinfo=zone) if self.start.tzinfo is None else self.start
        end = self.end.replace(tzinfo=zone) if self.end.tzinfo is None else self.end
        if end.timestamp() <= start.timestamp():
            raise ValueError("The end must be after the start.")
        return self


class ConversationInput(EntityInput):
    started_at: datetime
    title: str = Field(default="", max_length=200)
    scope: dict | None = None
    incognito: bool = False
    learning_paused: bool = False


class MessageInput(EntityInput):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)
    role: Literal["user", "assistant", "system", "tool"]
    content: str = Field(min_length=1, max_length=100000)
    ts: datetime

    @field_validator("content")
    @classmethod
    def not_blank(cls, value):
        if not value.strip():
            raise ValueError("Message cannot be empty.")
        return value


class WorkflowInput(EntityInput):
    name: str = Field(min_length=1, max_length=200)
    definition: dict = Field(default_factory=dict)


class MemoryInput(EntityInput):
    fact: str = Field(min_length=1, max_length=20000)
    source: str = Field(default="", max_length=500)
    confidence: float | None = Field(None, ge=0, le=1)


ENTITY_SCHEMAS = {"events": EventInput, "conversations": ConversationInput, "messages": MessageInput,
                  "workflows": WorkflowInput, "memory": MemoryInput}
