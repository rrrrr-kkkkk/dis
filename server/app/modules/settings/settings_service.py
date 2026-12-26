import json
import logging
import os
import shutil
import tempfile
from pathlib import Path
from threading import RLock

from dotenv import dotenv_values, set_key

from app.config.app_config import ROOT_DIR, SERVER_DIR, AppConfig
from app.errors.custom_exceptions import AppException
from app.modules.settings.settings_folder_picker import choose_directory
from app.schemas.settings_schema import SettingsUpdate, SettingValue

DEFAULTS = {"request_timeout_seconds": 30, "log_level": "info", "daily_briefing_time": "07:30", "max_parallel_jobs": 2}
RESTART_FIELDS = {"max_parallel_jobs", "api_port", "data_folder"}
ENV_ONLY_FIELDS = {"api_port", "data_folder"}


class SettingsService:
    """Expose only validated, non-secret settings; preserve unrelated environment entries."""

    def __init__(self, config: AppConfig):
        self.config = config
        self.path = config.data_path / "settings.json"
        self.env_path = config.data_path / ".env" if config.app_env == "test" else ROOT_DIR / ".env"
        self.lock = RLock()
        self.initial_values = {row.key: row.value for row in self._rows()}

    def _read(self) -> dict:
        if not self.path.exists():
            return {}
        try:
            values = json.loads(self.path.read_text(encoding="utf-8"))
            return SettingsUpdate.model_validate(values).model_dump(exclude_none=True)
        except (ValueError, OSError) as exc:
            raise AppException(500, "SETTINGS_ERROR", "The settings file could not be read. Check the server data folder.") from exc

    def _read_env(self) -> dict:
        values = dotenv_values(self.env_path) if self.env_path.is_file() else {}
        allowed = {key: values[key.upper()] for key in (*DEFAULTS, *ENV_ONLY_FIELDS) if key.upper() in values and values[key.upper()] is not None}
        if "log_level" in allowed:
            allowed["log_level"] = allowed["log_level"].lower()
        return SettingsUpdate.model_validate(allowed).model_dump(exclude_none=True)

    def _rows(self):
        saved, env = self._read(), self._read_env()
        cli_fields = set(os.environ.get("LUMI_CLI_FIELDS", "").split(","))
        defaults = {**DEFAULTS, "api_port": self.config.api_port, "data_folder": str(self.config.data_folder)}
        for key, default in defaults.items():
            process_value = os.environ.get(key.upper())
            if process_value is not None:
                source = "command" if key in cli_fields else "env"
                value = getattr(self.config, key)
                editable = False
            elif key in env:
                source, value, editable = "env", env[key], True
            elif key in saved:
                source, value, editable = "file", saved[key], True
            else:
                configured = getattr(self.config, key)
                source, value, editable = "default", configured if configured is not None else default, True
            if isinstance(value, Path):
                value = str(value)
            restart = key in RESTART_FIELDS
            previous = getattr(self, "initial_values", {}).get(key, value)
            yield SettingValue(key=key, value=value, source=source, editable=editable, needs_restart=restart, pending_restart=restart and previous != value)

    def list(self):
        with self.lock:
            return list(self._rows())

    def choose_data_folder(self) -> str | None:
        row = next(item for item in self.list() if item.key == "data_folder")
        if not row.editable:
            raise AppException(409, "SETTING_LOCKED", "The data folder is controlled by a process-level override.")
        current = (SERVER_DIR / Path(str(row.value))).resolve()
        return choose_directory(current)

    def _write_env(self, changes: dict):
        if not changes:
            return
        self.env_path.parent.mkdir(parents=True, exist_ok=True)
        descriptor, filename = tempfile.mkstemp(prefix=".lumi-env-", dir=self.env_path.parent)
        os.close(descriptor)
        temporary = Path(filename)
        try:
            if self.env_path.exists():
                shutil.copyfile(self.env_path, temporary)
            for key, value in changes.items():
                set_key(str(temporary), key.upper(), str(value), quote_mode="always")
            temporary.replace(self.env_path)
        finally:
            temporary.unlink(missing_ok=True)

    def update(self, data: SettingsUpdate):
        with self.lock:
            changes = data.model_dump(exclude_none=True)
            rows = {row.key: row for row in self._rows()}
            for key in changes:
                if not rows[key].editable:
                    raise AppException(409, "SETTING_LOCKED", f"{key} is controlled by a process-level override. Change it before restarting the server.")
            env_changes = {key: value for key, value in changes.items() if rows[key].source == "env" or key in ENV_ONLY_FIELDS}
            file_changes = {key: value for key, value in changes.items() if key not in env_changes}
            if file_changes:
                saved = self._read()
                saved.update(file_changes)
                self.path.parent.mkdir(parents=True, exist_ok=True)
                temporary = self.path.with_suffix(".tmp")
                temporary.write_text(json.dumps(saved, indent=2), encoding="utf-8")
                temporary.replace(self.path)
            self._write_env(env_changes)
            for key, value in env_changes.items():
                if key not in RESTART_FIELDS:
                    setattr(self.config, key, value)
            if "log_level" in changes:
                logging.getLogger("lumi").setLevel(changes["log_level"].upper())
            return self.list()

