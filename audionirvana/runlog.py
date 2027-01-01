"""Per-run file logger factory shared by both export modes.

Collapses the identical ``_setup_logger()`` helpers that used to live in
FileExport.py and DirectoryExport.py. Log files land in ``history/`` with a
mode-specific prefix and are rotated by :mod:`audionirvana.backup`.
"""

from __future__ import annotations

from datetime import datetime
import logging

from .paths import HISTORY_ROOT


def setup_run_logger(name: str, prefix: str) -> logging.Logger:
    """Return logger ``name``, writing INFO+ lines to history/<prefix>-<stamp>.log."""
    logger = logging.getLogger(name)
    logger.setLevel(logging.INFO)
    if logger.handlers:
        return logger
    HISTORY_ROOT.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    handler = logging.FileHandler(
        HISTORY_ROOT / f"{prefix}-{stamp}.log", encoding="utf-8"
    )
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    logger.addHandler(handler)
    return logger
