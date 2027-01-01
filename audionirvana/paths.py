"""Central path anchors for the audionirvana package.

Every module resolves its persistent artifacts through this file so the
package can be relocated (or carried to another machine) without editing
scattered ``Path(__file__)`` expressions. Runtime data (config.json,
TagRules.txt, history/, fdk-aac/) stays co-located with the package.
"""

from __future__ import annotations

from pathlib import Path

PACKAGE_ROOT = Path(__file__).resolve().parent
PROJECT_ROOT = PACKAGE_ROOT.parent

CONFIG_PATH = PACKAGE_ROOT / "config.json"
HISTORY_ROOT = PACKAGE_ROOT / "history"
BACKUP_DIR = HISTORY_ROOT / "config-backups"

TAG_RULES_PATH = PACKAGE_ROOT / "TagRules.txt"

FDK_DIR = PACKAGE_ROOT / "fdk-aac"
FFMPEG_BUNDLED = FDK_DIR / "ffmpeg.exe"

REQUIREMENTS_PATH = PROJECT_ROOT / "requirements.txt"
