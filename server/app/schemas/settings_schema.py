from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class SettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_timeout_seconds: int | None = Field(None, ge=1, le=120)
    log_level: Literal["debug", "info", "warning", "error"] | None = None
    daily_briefing_time: str | None = Field(None, pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    max_parallel_jobs: int | None = Field(None, ge=1, le=16)
    api_port: int | None = Field(None, ge=1, le=65535)
    data_folder: str | None = Field(None, min_length=1, max_length=260)

    @field_validator("request_timeout_seconds", "max_parallel_jobs", "api_port", mode="before")
    @classmethod
    def reject_boolean_numbers(cls, value):
        if isinstance(value, bool):
            raise ValueError("Enter a whole number.")
        return value

    @field_validator("data_folder")
    @classmethod
    def validate_folder(cls, value: str | None) -> str | None:
        if value is not None and (not value.strip() or any(char in value for char in ("\r", "\n", "\x00"))):
            raise ValueError("Enter a valid data folder path")
        return value.strip() if value is not None else None


class SettingValue(BaseModel):
    key: str
    value: str | int
    source: Literal["env", "file", "default", "command"]
    editable: bool
    needs_restart: bool
    pending_restart: bool = False
    active_value: str | int | None = None


class FolderSelectionResponse(BaseModel):
    path: str | None = None
