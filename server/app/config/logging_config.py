import logging
import time
from logging.handlers import RotatingFileHandler
from pathlib import Path

from app.config.app_config import SERVER_DIR


def configure_logging(level: str = "info", *, file_enabled: bool = True, directory: Path | None = None) -> logging.Logger:
    logger = logging.getLogger("lumi")
    logger.setLevel(level.upper())
    logger.propagate = False
    for handler in logger.handlers[:]:
        logger.removeHandler(handler)
        handler.close()
    if not logger.handlers:
        formatter = logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s")
        formatter.converter = time.gmtime
        console = logging.StreamHandler()
        console.setFormatter(formatter)
        logger.addHandler(console)
        if file_enabled:
            directory = directory or SERVER_DIR / "logs"
            directory.mkdir(parents=True, exist_ok=True)
            handler = RotatingFileHandler(directory / "app.log", maxBytes=2_000_000, backupCount=3, encoding="utf-8")
            handler.setFormatter(formatter)
            logger.addHandler(handler)
    return logger
