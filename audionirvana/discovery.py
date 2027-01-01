"""Source-tree scanning for supported audio files and LRC lyric sidecars.

Collapses the identical ``rglob`` discovery loops that used to live in
FileExport.py and DirectoryExport.py. Ordering is deliberately left to the
caller because the two export modes sort differently.
"""

from __future__ import annotations

from pathlib import Path

from mutagen.mp4 import MP4

AUDIO_SUFFIXES = (".flac", ".wav", ".m4a")


def is_alac(path: Path) -> bool:
    """Return True when ``path`` is an M4A file carrying the ALAC codec."""
    try:
        return MP4(path).info.codec == "alac"
    except Exception:
        return False


def scan_source(source: Path) -> tuple[list[Path], list[Path]]:
    """Recursively collect supported audio files and ``*.lrc`` sidecars.

    Matching is case-insensitive. ``.m4a`` files are accepted only when they
    are ALAC-encoded (AAC M4A is skipped). The returned lists are unsorted.
    """
    audio_files: list[Path] = []
    lrc_files: list[Path] = []
    for p in source.rglob("*"):
        if not p.is_file():
            continue
        sfx = p.suffix.casefold()
        if sfx in AUDIO_SUFFIXES:
            if sfx == ".m4a" and not is_alac(p):
                continue
            audio_files.append(p)
        elif sfx == ".lrc":
            lrc_files.append(p)
    return audio_files, lrc_files
