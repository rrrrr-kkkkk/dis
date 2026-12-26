from pathlib import Path
from threading import Lock

from app.errors.custom_exceptions import AppException

_picker_lock = Lock()


def choose_directory(initial_directory: Path) -> str | None:
    """Open the operating system's directory picker on the local backend host."""
    if not _picker_lock.acquire(blocking=False):
        raise AppException(409, "FOLDER_PICKER_BUSY", "A folder chooser is already open. Close it first.")

    root = None
    try:
        import tkinter as tk
        from tkinter import filedialog

        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        start = initial_directory if initial_directory.is_dir() else initial_directory.parent
        selected = filedialog.askdirectory(
            parent=root,
            title="Choose Lumi data folder",
            initialdir=str(start if start.is_dir() else Path.home()),
            mustexist=True,
        )
        if not selected:
            return None
        directory = Path(selected).resolve(strict=True)
        if not directory.is_dir():
            raise AppException(422, "INVALID_FOLDER", "Choose an existing directory.")
        return str(directory)
    except AppException:
        raise
    except Exception as exc:
        raise AppException(503, "FOLDER_PICKER_UNAVAILABLE", "The native folder chooser is unavailable. Enter the folder path manually.") from exc
    finally:
        try:
            if root is not None:
                root.destroy()
        except Exception:
            pass
        finally:
            _picker_lock.release()
