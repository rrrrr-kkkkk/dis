import json
import logging
import os
import shutil
import tempfile
from pathlib import Path
from threading import RLock

from dotenv import dotenv_values, set_key

from app.config.app_config import ROOT_DIR, SERVER_DIR, AppConfig
from app.config.data_relocation import MARKER, stage, validate_destination
from app.errors.custom_exceptions import AppException
from app.modules.settings.settings_folder_picker import choose_directory
from app.schemas.settings_schema import SettingsUpdate, SettingValue
from app.utils.json_storage import write_json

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
        self.initial_values.update(api_port=config.api_port, data_folder=str(config.data_path))
        self._last_rows = list(self._rows())
        self._reload_failed = False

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
        defaults = {**DEFAULTS, "api_port": 8000, "data_folder": "data"}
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
                configured = getattr(self.config, key) if self.config.app_env == "test" else None
                source, value, editable = "default", configured if configured is not None else default, True
            if isinstance(value, Path):
                value = str(value)
            restart = key in RESTART_FIELDS
            previous = getattr(self, "initial_values", {}).get(key, value)
            comparable = str((SERVER_DIR / Path(str(value))).resolve()) if key == "data_folder" else value
            if key == "data_folder":
                previous = str((SERVER_DIR / Path(str(previous))).resolve())
            pending = restart and previous != comparable
            yield SettingValue(key=key, value=value, source=source, editable=editable, needs_restart=restart, pending_restart=pending, active_value=previous if pending else None)

    def list(self):
        with self.lock:
            try:
                rows = list(self._rows())
            except (ValueError, OSError, AppException):
                if not self._reload_failed:
                    logging.getLogger("lumi").warning("Settings reload rejected; retaining the last valid values.")
                self._reload_failed = True
                return self._last_rows
            self._reload_failed = False
            self._last_rows = rows
            for row in rows:
                if row.key == "log_level":
                    logging.getLogger("lumi").setLevel(str(row.value).upper())
            return rows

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
            try:
                rows = {row.key: row for row in self._rows()}
            except (ValueError, OSError, AppException) as exc:
                raise AppException(422, "SETTINGS_ERROR", "Correct the invalid configuration before saving.") from exc
            for key in changes:
                if not rows[key].editable:
                    raise AppException(409, "SETTING_LOCKED", f"{key} is controlled by a process-level override. Change it before restarting the server.")
            if "data_folder" in changes:
                folder = (SERVER_DIR / Path(changes["data_folder"])).resolve()
                try:
                    validate_destination(self.config.data_path, folder)
                except ValueError as exc:
                    raise AppException(422, "INVALID_DATA_FOLDER", str(exc)) from exc
                except OSError as exc:
                    raise AppException(422, "INVALID_DATA_FOLDER", "Choose a writable data folder.") from exc
            env_changes = {key: value for key, value in changes.items() if rows[key].source == "env" or key in ENV_ONLY_FIELDS}
            file_changes = {key: value for key, value in changes.items() if key not in env_changes}
            marker = self.env_path.parent / MARKER
            backups = {}
            try:
                for path in (self.path, marker):
                    backups[path] = json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
                if file_changes:
                    saved = self._read()
                    saved.update(file_changes)
                    write_json(self.path, saved)
                if "data_folder" in changes:
                    stage(marker, self.config.data_path, folder)
                self._write_env(env_changes)
            except (OSError, ValueError) as exc:
                for path, previous in backups.items():
                    try:
                        if previous is None:
                            path.unlink(missing_ok=True)
                        else:
                            write_json(path, previous)
                    except OSError:
                        logging.getLogger("lumi").error("Settings rollback failed; inspect the configuration.")
                raise AppException(503, "SETTINGS_ERROR", "Could not save settings. Check folder permissions.") from exc
            for key, value in env_changes.items():
                if key not in RESTART_FIELDS:
                    setattr(self.config, key, value)
            if "log_level" in changes:
                logging.getLogger("lumi").setLevel(changes["log_level"].upper())
            return self.list()

