"""First-run environment bootstrap.

Runs before any third-party import so it can repair its own dependencies:

1. Interpreter gate — requires Python 3.10+.
2. Dependency check — ``mutagen``, ``rich`` and ``Pillow`` are spec-checked;
   anything missing is installed with visible output (``pip install``, with a
   ``--user`` retry for permission-restricted environments).
3. Encoder report — notes whether system FFmpeg and/or the bundled FDK-AAC
   build are usable (first run, or after any repair).

The first successful run drops ``history/bootstrap.json``; afterwards the
check stays on a silent fast path until something is missing again.
"""

from __future__ import annotations

from datetime import datetime
import importlib.util
import json
import shutil
import subprocess
import sys

from .paths import FFMPEG_BUNDLED, HISTORY_ROOT

MIN_PYTHON = (3, 10)

# import name -> pip requirement specifier
PACKAGES = {
    "mutagen": "mutagen>=1.47.0",
    "rich": "rich>=13.0.0",
    "PIL": "Pillow>=10.0.0",
}

_MARKER = HISTORY_ROOT / "bootstrap.json"


def ensure_ready() -> None:
    """Verify/repair the runtime environment before the app starts."""
    verbose = not _MARKER.exists()
    _check_python(verbose)

    repaired = _ensure_packages()

    if verbose or repaired:
        _report_encoders()
        print("[bootstrap] Ready.\n")

    try:
        HISTORY_ROOT.mkdir(parents=True, exist_ok=True)
        _MARKER.write_text(
            json.dumps(
                {
                    "last_check": datetime.now().isoformat(timespec="seconds"),
                    "python": sys.version.split()[0],
                }
            ),
            encoding="utf-8",
        )
    except OSError:
        pass  # marker is cosmetic; never block startup


def _check_python(verbose: bool) -> None:
    if sys.version_info < MIN_PYTHON:
        required = ".".join(str(part) for part in MIN_PYTHON)
        print(
            f"ERROR: Python {required} or newer is required "
            f"(found {sys.version.split()[0]})."
        )
        raise SystemExit(1)
    if verbose:
        print(f"[bootstrap] Python {sys.version.split()[0]}")


def _find(name: str) -> bool:
    try:
        return importlib.util.find_spec(name) is not None
    except (ImportError, ValueError):
        return False


def _ensure_packages() -> bool:
    """Install any missing package with visible output. True when repaired."""
    missing = [name for name in PACKAGES if not _find(name)]

    if not missing and _MARKER.exists():
        return False  # silent fast path

    for name, spec in PACKAGES.items():
        state = "MISSING" if name in missing else "present"
        print(f"[bootstrap] {spec} ... {state}")

    if not missing:
        return False

    for name in missing:
        spec = PACKAGES[name]
        print(f"[bootstrap] Installing {spec} ...")
        if not _pip_install([spec]) and not _pip_install([spec], user=True):
            print(
                "[bootstrap] ERROR: automatic installation failed.\n"
                "Install manually, then rerun:\n"
                f'  "{sys.executable}" -m pip install -r requirements.txt'
            )
            raise SystemExit(1)

    still_missing = [name for name in PACKAGES if not _find(name)]
    if still_missing:
        print(
            "[bootstrap] ERROR: installed but still unavailable: "
            + ", ".join(still_missing)
        )
        raise SystemExit(1)
    return True


def _pip_install(args: list[str], *, user: bool = False) -> bool:
    cmd = [sys.executable, "-m", "pip", "install", *(["--user"] if user else []), *args]
    try:
        completed = subprocess.run(cmd, check=False)
    except OSError as exc:
        print(f"[bootstrap] pip could not be started ({exc}).")
        return False
    return completed.returncode == 0


def _report_encoders() -> None:
    system = shutil.which("ffmpeg") is not None
    bundled = FFMPEG_BUNDLED.exists()
    print(
        "[bootstrap] Encoders: "
        f"system ffmpeg {'available' if system else 'not on PATH'} · "
        f"bundled FDK-AAC {'found' if bundled else 'missing'}"
    )
