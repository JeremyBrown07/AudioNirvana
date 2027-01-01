from __future__ import annotations

from pathlib import Path
import logging

from mutagen.mp4 import MP4

from .backup import create_backup

# Collision outputs are named <stem>.<flac|wav|alac>.m4a; these qualifiers
# are stripped so an LRC keyed on the plain stem still matches.
_SOURCE_QUALIFIERS = (".flac", ".wav", ".alac")


def _lyrics_key(m4a_path: Path) -> str:
    stem = m4a_path.stem.casefold()
    for qualifier in _SOURCE_QUALIFIERS:
        if stem.endswith(qualifier):
            return stem[: -len(qualifier)]
    return stem


def import_lyrics_for_matches(
    lrc_files: list[Path],
    m4a_files: list[Path],
    converted_root: Path,
    logger: logging.Logger,
) -> tuple[int, list[str]]:
    updated = 0
    failures: list[str] = []
    lrc_by_key = {path.stem.casefold(): path for path in lrc_files if path.exists()}

    for m4a_path in m4a_files:
        lrc_path = lrc_by_key.get(_lyrics_key(m4a_path))
        if not lrc_path:
            logger.info("Skipping lyrics for %s: no matching LRC", m4a_path)
            continue
        try:
            lyrics = lrc_path.read_text(encoding="utf-8")
            create_backup(m4a_path, converted_root)
            audio = MP4(m4a_path)
            audio["\xa9lyr"] = [lyrics]
            audio.save()
            updated += 1
            logger.info("Imported lyrics %s -> %s", lrc_path, m4a_path)
        except Exception as exc:
            logger.exception("Lyrics import failed for %s", m4a_path)
            failures.append(f"{m4a_path.name}: {exc}")
    return updated, failures

