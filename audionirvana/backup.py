"""Run-scoped backup staging and history-folder maintenance.

All persistent artifacts live under ``audionirvana/history/``:

- One staging directory per run (``YYYYMMDD-HHMMSS``) holding copies of output
  files taken *before* each modification. It is deleted automatically when a
  batch completes cleanly, and kept as a recovery point if the run is
  cancelled or crashes.
- Per-run ``.log`` files, rotated down to the newest ``LOG_KEEP`` entries.

Orphaned staging directories left behind by crashed runs are removed once they
are older than ``ORPHAN_MAX_AGE_DAYS``.
"""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
import re
import shutil
import threading

from .paths import HISTORY_ROOT

ORPHAN_MAX_AGE_DAYS = 7
LOG_KEEP = 10

_RUN_DIR_NAME_RE = re.compile(r"^\d{8}-\d{6}$")

_run_dir: Path | None = None
_staged: set[str] = set()
_staged_lock = threading.Lock()


def _new_run_dir() -> Path:
    """Create (once per run) and return this run's staging directory.

    Callers must hold ``_staged_lock``.
    """
    global _run_dir
    if _run_dir is None:
        HISTORY_ROOT.mkdir(parents=True, exist_ok=True)
        _run_dir = HISTORY_ROOT / datetime.now().strftime("%Y%m%d-%H%M%S")
        _run_dir.mkdir(parents=True, exist_ok=True)
    return _run_dir


def create_backup(file_path: Path, converted_root: Path) -> Path | None:
    """Copy ``file_path`` into this run's staging directory.

    Preserves the path structure below ``converted_root``. Each path is backed
    up at most once per run. Returns the backup path, or ``None`` when the
    path was already staged earlier in this run.
    """
    file_path = file_path.resolve()
    converted_root = converted_root.resolve()

    try:
        relative_path = file_path.relative_to(converted_root)
    except ValueError:
        relative_path = Path(file_path.name)

    key = relative_path.as_posix().casefold()

    with _staged_lock:
        if key in _staged:
            return None
        _staged.add(key)
        run_dir = _new_run_dir()

    backup_path = run_dir / relative_path
    backup_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(file_path, backup_path)
    return backup_path


def discard_run_backups() -> None:
    """Delete this run's staging directory (clean-completion housekeeping)."""
    global _run_dir
    with _staged_lock:
        if _run_dir is not None and _run_dir.exists():
            shutil.rmtree(_run_dir, ignore_errors=True)
        _run_dir = None
        _staged.clear()


def prune_history() -> tuple[int, int]:
    """Remove stale orphaned staging dirs and excess log files.

    Staging dirs matching the run-name pattern are removed when older than
    ``ORPHAN_MAX_AGE_DAYS``; only the newest ``LOG_KEEP`` logs survive.
    Returns ``(dirs_removed, logs_removed)``.
    """
    removed_dirs = 0
    removed_logs = 0
    if not HISTORY_ROOT.exists():
        return 0, 0

    cutoff = datetime.now().timestamp() - ORPHAN_MAX_AGE_DAYS * 86400
    for entry in HISTORY_ROOT.iterdir():
        if entry.is_dir() and _RUN_DIR_NAME_RE.match(entry.name):
            try:
                if entry.stat().st_mtime < cutoff:
                    shutil.rmtree(entry, ignore_errors=True)
                    removed_dirs += 1
            except OSError:
                continue

    logs = sorted(
        (p for p in HISTORY_ROOT.glob("*.log") if p.is_file()),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    for old_log in logs[LOG_KEEP:]:
        try:
            old_log.unlink()
            removed_logs += 1
        except OSError:
            pass

    return removed_dirs, removed_logs
