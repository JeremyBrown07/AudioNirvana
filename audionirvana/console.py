"""Shared Rich console and plain status printing for the whole package.

Single owner of the console instance so no module has to reach into another
module's privates (previously ``settings_ui`` imported ``converter._console``).
"""

from __future__ import annotations

import sys

from rich.console import Console

# Make Unicode status glyphs survivable on legacy cp1252 Windows consoles.
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

_console = Console()


def get_console() -> Console:
    """Return the package-wide Rich console instance."""
    return _console


def status_print(text: str) -> None:
    """Print through the shared console (no colour/markup interpretation)."""
    _console.print(text, markup=False, highlight=False, emoji=False)
