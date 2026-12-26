from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

SERVER_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = SERVER_DIR.parent


class AppConfig(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_DIR / ".env", extra="ignore")

    app_name: str = "Lumi"
    app_env: Literal["development", "test", "production"] = "development"
    api_host: Literal["127.0.0.1", "localhost", "::1"] = "127.0.0.1"
    api_port: int = Field(8000, ge=1, le=65535)
    local_api_token: SecretStr
    jwt_secret: SecretStr
    jwt_expire_minutes: int = Field(60, ge=5, le=1440)
    database_url: str = "sqlite:///./data/lumi.db"
    data_folder: Path = Path("data")
    cors_origins: list[str] = ["http://127.0.0.1:5173", "http://localhost:5173"]
    request_timeout_seconds: int | None = Field(None, ge=1, le=120)
    log_level: Literal["debug", "info", "warning", "error"] | None = None
    daily_briefing_time: str | None = Field(None, pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    max_parallel_jobs: int | None = Field(None, ge=1, le=16)
    default_timezone: str = "Asia/Kolkata"
    llm_provider: str = ""
    llm_base_url: str = ""
    llm_api_key: SecretStr = SecretStr("")
    llm_model: str = ""
    llm_fallback_models: list[str] = Field(default_factory=list)
    llm_api_key_required: bool = True

    @field_validator("local_api_token", "jwt_secret")
    @classmethod
    def validate_secret(cls, value: SecretStr) -> SecretStr:
        raw = value.get_secret_value()
        if len(raw) < 32 or raw != raw.strip():
            raise ValueError("Generate a secret of at least 32 characters with no spaces at the ends")
        return value

    @field_validator("cors_origins")
    @classmethod
    def validate_origins(cls, values: list[str]) -> list[str]:
        for value in values:
            url = urlsplit(value)
            if url.scheme not in {"http", "https"} or url.hostname not in {"127.0.0.1", "localhost", "::1"} or url.path or url.query or url.fragment or url.username or url.password:
                raise ValueError("CORS origins must be exact local HTTP origins")
        return values

    @field_validator("llm_base_url")
    @classmethod
    def validate_llm_url(cls, value: str) -> str:
        value = value.strip()
        if not value:
            return value
        url = urlsplit(value)
        if url.scheme not in {"http", "https"} or not url.hostname or url.username or url.password or url.query or url.fragment:
            raise ValueError("LLM_BASE_URL must be an HTTP(S) API base URL without credentials, query or fragment")
        return value.rstrip("/")

    @field_validator("log_level", mode="before")
    @classmethod
    def normalize_log_level(cls, value):
        return value.lower() if isinstance(value, str) else value

    @property
    def data_path(self) -> Path:
        return (SERVER_DIR / self.data_folder).resolve()

    @property
    def llm_key_configured(self) -> bool:
        return not self.llm_api_key_required or bool(self.llm_api_key.get_secret_value().strip())

    @property
    def llm_configured(self) -> bool:
        return bool(self.llm_provider.strip() and self.llm_base_url.strip() and self.llm_model.strip() and self.llm_key_configured)


@lru_cache
def get_config() -> AppConfig:
    return AppConfig()
