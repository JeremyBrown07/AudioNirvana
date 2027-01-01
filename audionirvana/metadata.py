from __future__ import annotations

from pathlib import Path
import logging
import re

from mutagen.flac import FLAC, Picture
from mutagen.mp4 import MP4, MP4Cover, MP4FreeForm

from .backup import create_backup
from .artwork import process_artwork
from .console import status_print
from . import rules as _rules_mod


TAG_MAP = {
    "title": "\xa9nam",
    "artist": "\xa9ART",
    "album": "\xa9alb",
    "albumartist": "aART",
    "album artist": "aART",
    "genre": "\xa9gen",
    "date": "\xa9day",
    "year": "\xa9day",
    "composer": "\xa9wrt",
    "copyright": "cprt",
    "comment": "\xa9cmt",
    "description": "\xa9cmt",
    "lyrics": "\xa9lyr",
    "unsyncedlyrics": "\xa9lyr",
    "isrc": "----:com.apple.iTunes:ISRC",
    "label": "----:com.apple.iTunes:LABEL",
    "organization": "----:com.apple.iTunes:LABEL",
    "url": "----:com.apple.iTunes:URL",
    "website": "----:com.apple.iTunes:URL",
}

# Reverse lookup: MP4 atom -> canonical field name used by _write_tag().
_ATOM_TO_FIELD = {
    "\xa9nam": "title",
    "\xa9ART": "artist",
    "\xa9alb": "album",
    "aART": "albumartist",
    "\xa9gen": "genre",
    "\xa9day": "date",
    "\xa9wrt": "composer",
    "cprt": "copyright",
    "\xa9cmt": "comment",
    "\xa9lyr": "lyrics",
    "----:com.apple.iTunes:ISRC": "isrc",
    "----:com.apple.iTunes:LABEL": "label",
    "----:com.apple.iTunes:URL": "url",
}


def read_source_metadata(path: Path) -> tuple[dict[str, list[str]], list[Picture]]:
    """Read tags and artwork from any supported source file.

    Returns a normalized ``{field: [values]}`` dict (keys matching the FLAC
    field names used by ``_write_tag``) plus a list of :class:`Picture`.
    WAV carries no native tags, so it yields an empty pair.
    """
    sfx = path.suffix.casefold()
    if sfx == ".flac":
        return _read_flac_metadata(path)
    if sfx == ".m4a":
        return _read_mp4_tags(path)
    return {}, []


def _read_flac_metadata(path: Path) -> tuple[dict[str, list[str]], list[Picture]]:
    flac = FLAC(path)
    tags: dict[str, list[str]] = {}
    for field, values in flac.tags.items():
        tags[field] = [str(value) for value in values if value is not None]
    return tags, list(flac.pictures)


def _read_mp4_tags(path: Path) -> tuple[dict[str, list[str]], list[Picture]]:
    from mutagen.mp4 import MP4Cover

    m4a = MP4(path)
    tags: dict[str, list[str]] = {}
    for atom, values in m4a.items():
        if atom == "covr":
            continue
        if atom == "trkn":
            _add_pair_tag(tags, values, "tracknumber", "tracktotal")
            continue
        if atom == "disk":
            _add_pair_tag(tags, values, "discnumber", "disctotal")
            continue
        field = _ATOM_TO_FIELD.get(atom)
        if field is None:
            if not atom.startswith("----:"):
                continue
            field = atom.rsplit(":", 1)[-1].casefold()
        cleaned = []
        for value in values:
            if isinstance(value, bytes):
                cleaned.append(value.decode("utf-8", errors="replace"))
            else:
                cleaned.append(str(value))
        if cleaned:
            tags[field] = cleaned

    pictures: list[Picture] = []
    for cover in m4a.get("covr", []):
        if not isinstance(cover, (MP4Cover, bytes)):
            continue
        pic = Picture()
        pic.type = 3
        if isinstance(cover, MP4Cover):
            pic.mime = "image/png" if cover.imageformat == MP4Cover.FORMAT_PNG else "image/jpeg"
        else:
            pic.mime = "image/jpeg"
        pic.data = bytes(cover)
        pictures.append(pic)
    return tags, pictures


def _add_pair_tag(tags: dict[str, list[str]], values, number_field: str, total_field: str) -> None:
    for value in values:
        if not isinstance(value, tuple) or len(value) != 2:
            continue
        number, total = value
        if number:
            tags[number_field] = [str(number)]
        if total:
            tags[total_field] = [str(total)]
        return


def copy_metadata(source: Path, dest_m4a: Path, converted_root: Path, logger: logging.Logger, rules: dict | None = None, artwork_max_dimension: int = 1200) -> tuple[bool, bool, str | None]:
    try:
        create_backup(dest_m4a, converted_root)
        tags, pictures = read_source_metadata(source)
        m4a = MP4(dest_m4a)

        _clear_known_atoms(m4a)
        for field, values in tags.items():
            _write_tag(m4a, field, values, rules)

        artwork_written = _write_artwork(m4a, pictures, artwork_max_dimension, logger, source)
        m4a.save()
        logger.info("Copied metadata %s -> %s artwork=%s", source, dest_m4a, artwork_written)
        return True, artwork_written, None
    except Exception as exc:
        logger.exception("Metadata copy failed for %s", dest_m4a)
        return False, False, str(exc)


def _clear_known_atoms(m4a: MP4) -> None:
    for atom in set(TAG_MAP.values()) | {"trkn", "disk", "covr"}:
        if atom in m4a:
            del m4a[atom]


def _write_tag(m4a: MP4, field: str, values: list[str], rules: dict | None = None) -> None:
    normalized = field.strip().casefold()
    clean_values = [str(value) for value in values if value is not None]
    if not clean_values:
        return

    if rules:
        if _rules_mod.is_removed(field, rules):
            return
        clean_values = [_rules_mod.apply(field, v, rules) for v in clean_values]

    if normalized in {"tracknumber", "track"}:
        _write_track_or_disc(m4a, clean_values, "trkn", is_total=False)
        return
    if normalized in {"tracktotal", "totaltracks"}:
        _write_track_or_disc(m4a, clean_values, "trkn", is_total=True)
        return
    if normalized in {"discnumber", "disc"}:
        _write_track_or_disc(m4a, clean_values, "disk", is_total=False)
        return
    if normalized in {"disctotal", "totaldiscs"}:
        _write_track_or_disc(m4a, clean_values, "disk", is_total=True)
        return

    atom = TAG_MAP.get(normalized)
    if not atom:
        atom = f"----:com.apple.iTunes:{field.upper()}"

    if atom.startswith("----:"):
        m4a[atom] = [MP4FreeForm(value.encode("utf-8")) for value in clean_values]
    else:
        m4a[atom] = clean_values


def _write_track_or_disc(m4a: MP4, values: list[str], atom: str, is_total: bool) -> None:
    current = m4a.get(atom, [(0, 0)])[0]
    number, total = current if isinstance(current, tuple) else (0, 0)
    parsed_number, parsed_total = _parse_number_pair(values[0])

    if is_total:
        total = parsed_total or parsed_number or total
    else:
        number = parsed_number or number
        total = parsed_total or total
    m4a[atom] = [(number, total)]


def _parse_number_pair(value: str) -> tuple[int, int]:
    matches = [int(part) for part in re.findall(r"\d+", value)]
    if not matches:
        return 0, 0
    if len(matches) == 1:
        return matches[0], 0
    return matches[0], matches[1]


def _write_artwork(m4a: MP4, pictures: list[Picture], max_dimension: int = 1200,
                   logger: logging.Logger | None = None, source: Path | None = None) -> bool:
    if not pictures:
        return False
    front = next((picture for picture in pictures if picture.type == 3), pictures[0])
    data, mime = front.data, front.mime
    try:
        data, mime = process_artwork(data, max_dimension)
    except Exception as exc:
        warning = f"WARNING: artwork processing failed for {source or 'cover'}; retaining original artwork: {exc}"
        if logger is not None:
            logger.warning(warning)
        status_print(warning)
    fmt = MP4Cover.FORMAT_PNG if mime == "image/png" else MP4Cover.FORMAT_JPEG
    m4a["covr"] = [MP4Cover(data, imageformat=fmt)]
    return True
