"""Validate project configuration without displaying raw values or secrets."""
from difflib import get_close_matches
from pathlib import Path

from dotenv import dotenv_values


def validate_env_keys(path: Path, fields):
    if not path.is_file():
        return
    allowed = {name.upper() for name in fields}
    for key in dotenv_values(path):
        if key.upper() not in allowed:
            suggestion = get_close_matches(key.upper(), sorted(allowed), n=1)
            suffix = f" Did you mean {suggestion[0]}?" if suggestion else ""
            raise ValueError(f"Unknown setting in .env: {key}.{suffix}")
