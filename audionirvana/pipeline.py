"""Shared export pipeline driving both File Export and Directory Export.

``run_export()`` reproduces the behaviour of the former standalone scripts
(FileExport.py / DirectoryExport.py) from one code path; every mode-specific
difference is isolated in :class:`ModeSpec` plus two small hooks (output-path
computation and status labels). Observable behaviour — prompts, ordering,
skip logic, summaries and log lines — matches the originals exactly.
Supported sources are FLAC, WAV and ALAC-encoded M4A.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
import sys
import threading

from . import backup as backup_mod
from . import converter as conv_mod
from . import discovery
from . import flac_selection as flacsel
from . import metadata as meta_mod
from . import rules as rules_mod
from . import runlog
from . import settings_ui as sui


@dataclass(frozen=True)
class ModeSpec:
    """Everything that differs between the two export workflows."""

    key: str                 # "file" | "directory"
    directory_mode: bool     # settings flow flag (adds hierarchy question)
    log_name: str            # logging.getLogger name
    log_prefix: str          # history/<prefix>-<stamp>.log
    banner_title: str
    banner_subtitle: str
    complete_msg: str        # final logger.info line prefix
    dir_label: str           # ask_directory prompt label
    offers_selection: bool   # numbered subset chooser before settings
    mkdir_upfront: bool      # create the flat output root before pre-scan
    shows_folder_count: bool  # "... across N folder(s)." in the found line


MODES = {
    "file": ModeSpec(
        key="file",
        directory_mode=False,
        log_name="file_export",
        log_prefix="file-export",
        banner_title="Audio \u2192 M4A \u00b7 File Export",
        banner_subtitle="Convert chosen audio files into a flat output folder",
        complete_msg="File export complete.",
        dir_label="Source directory",
        offers_selection=True,
        mkdir_upfront=True,
        shows_folder_count=False,
    ),
    "directory": ModeSpec(
        key="directory",
        directory_mode=True,
        log_name="directory_export",
        log_prefix="dir-export",
        banner_title="Audio \u2192 M4A \u00b7 Directory Export",
        banner_subtitle=(
            "Convert every supported audio file under a folder tree, preserving "
            "the layout or grouping by album"
        ),
        complete_msg="Directory export complete.",
        dir_label="Root directory",
        offers_selection=False,
        mkdir_upfront=False,
        shows_folder_count=True,
    ),
}


def _sanitize(name: str) -> str:
    return re.sub(r'[<>:"/\\|?*]', "_", name).strip() or "Unknown Album"


def _get_album_info(audio_path: Path) -> tuple[str | None, str | None]:
    try:
        tags, _pictures = meta_mod.read_source_metadata(audio_path)
        album = None
        vals = tags.get("album")
        if vals:
            album = str(vals[0])
        year = None
        for tag in ("date", "year"):
            vals = tags.get(tag)
            if vals:
                m = re.search(r"\b(\d{4})\b", str(vals[0]))
                if m:
                    year = m.group(1)
                    break
        return album, year
    except Exception:
        pass
    return None, None


def _album_output_path(
    audio_path: Path,
    output_root: Path,
    tag_rules: dict,
    info_cache: dict[Path, tuple[str | None, str | None]],
    name: str | None = None,
) -> Path:
    """Album-hierarchy destination: <ALBUM> (<year>)/<stem>.m4a."""
    info = info_cache.get(audio_path)
    if info is None:
        info = _get_album_info(audio_path)
        info_cache[audio_path] = info
    album, year = info
    if tag_rules and rules_mod.is_removed("album", tag_rules):
        album = None
    raw = album if album else "Unknown Album"
    cleaned = rules_mod.apply("album", raw, tag_rules) if album else raw
    clean_name = _sanitize(cleaned)
    album_dir = f"{clean_name} ({year})" if year else clean_name
    file_name = name if name is not None else f"{audio_path.stem}.m4a"
    return output_root / album_dir / file_name


def _sort_audio(spec: ModeSpec, audio_files: list[Path]) -> None:
    if spec.offers_selection:
        # Newest first — recently added tracks surface at the top of the picker.
        audio_files.sort(key=lambda p: p.name.casefold())
        audio_files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    else:
        audio_files.sort(key=lambda p: str(p).casefold())


def _collision_groups(audio_files: list[Path]) -> list[list[Path]]:
    """Group files that share a song name (stem) across formats."""
    by_stem: dict[str, list[Path]] = {}
    for path in audio_files:
        by_stem.setdefault(path.stem.casefold(), []).append(path)
    return [group for group in by_stem.values() if len(group) > 1]


def _collision_output_name(path: Path) -> str:
    """Collision-safe output file name.

    ``Song.flac`` -> ``Song.flac.m4a``, ``Song.wav`` -> ``Song.wav.m4a`` and
    ``Song.m4a`` (ALAC) -> ``Song.alac.m4a`` so variants can coexist.
    """
    if path.suffix.casefold() == ".m4a":
        return f"{path.stem}.alac.m4a"
    return f"{path.name}.m4a"


def _resolve_outputs(
    audio_files: list[Path],
    spec: ModeSpec,
    source: Path,
    output_root: Path,
    hierarchy_mode: str,
    tag_rules: dict,
    collision_stems: set[str],
) -> list[tuple[Path, Path]]:
    """Return ``(source, output)`` pairs with collision-safe output names.

    In file mode the colliding stems are known up front (flat output), so the
    suffixed names are applied directly. Directory mode detects collisions by
    the resolved output path (mirror vs album layout matter) and prompts the
    user which variant to keep before finalizing names.
    """
    if spec.key == "file":
        pairs: list[tuple[Path, Path]] = []
        for path in audio_files:
            if path.stem.casefold() in collision_stems:
                out = output_root / _collision_output_name(path)
            else:
                out = output_root / f"{path.stem}.m4a"
            pairs.append((path, out))
        return pairs

    info_cache: dict[Path, tuple[str | None, str | None]] = {}
    tentative: list[tuple[Path, Path]] = []
    for path in audio_files:
        if hierarchy_mode == "2":
            out = _album_output_path(path, output_root, tag_rules, info_cache)
        else:
            rel = path.relative_to(source)
            out = output_root / rel.with_suffix(".m4a")
        tentative.append((path, out))

    by_key: dict[str, list[tuple[Path, Path]]] = {}
    for path, out in tentative:
        by_key.setdefault(str(out).casefold(), []).append((path, out))

    collision_groups = [group for group in by_key.values() if len(group) > 1]
    if not collision_groups:
        return tentative

    collision_keys = {str(group[0][1]).casefold() for group in collision_groups}
    chosen = flacsel.choose_collisions(
        [[path for path, _ in group] for group in collision_groups],
        root=source,
    )
    chosen_set = set(chosen)

    resolved: list[tuple[Path, Path]] = []
    for path, out in tentative:
        if str(out).casefold() in collision_keys:
            if path not in chosen_set:
                continue
            out = out.with_name(_collision_output_name(path))
        resolved.append((path, out))
    return resolved


def run_export(mode_key: str) -> None:
    spec = MODES[mode_key]
    logger = runlog.setup_run_logger(spec.log_name, spec.log_prefix)

    backup_mod.prune_history()
    sui.show_banner(spec.banner_title, spec.banner_subtitle)

    source = sui.ask_directory(spec.dir_label)

    audio_files, lrc_files = discovery.scan_source(source)
    _sort_audio(spec, audio_files)
    lrc_files.sort(key=lambda p: str(p).casefold())

    if not audio_files:
        conv_mod.status_print(
            "No supported audio files (.flac, .wav, ALAC .m4a) were found "
            "in this folder tree."
        )
        sys.exit(0)

    if spec.shows_folder_count:
        folders = {p.parent for p in audio_files}
        conv_mod.status_print(
            f"\nFound {len(audio_files)} audio and {len(lrc_files)} .lrc "
            f"file(s) across {len(folders)} folder(s).\n"
        )
    else:
        conv_mod.status_print(
            f"\nFound {len(audio_files)} audio and {len(lrc_files)} .lrc file(s).\n"
        )

    collision_stems: set[str] = set()
    if spec.offers_selection:
        groups = _collision_groups(audio_files)
        if groups:
            # Collisions replace the numbered subset chooser; songs without a
            # duplicate format are converted automatically.
            collision_stems = {group[0].stem.casefold() for group in groups}
            chosen = flacsel.choose_collisions(groups, root=source)
            audio_files = [
                path for path in audio_files if path.stem.casefold() not in collision_stems
            ] + chosen
        else:
            audio_files = flacsel.choose(audio_files, root=source)

    settings = sui.get_or_create_settings(str(source), directory_mode=spec.directory_mode)
    output_root = sui.resolve_output(settings, source)
    copy_meta = bool(settings["copy_meta"])
    copy_lyrics = bool(settings["copy_lyrics"])
    hierarchy_mode = settings.get("hierarchy_mode", "1")
    encoder = sui.resolve_encoder(settings)
    show_window = bool(settings.get("show_window", True))
    try:
        max_workers = max(1, min(int(settings.get("max_workers", 8)), 16))
    except (TypeError, ValueError):
        max_workers = 8

    # Directory mode always loads rules (album folder naming needs them even
    # when tags are not copied); file mode loads them only when copying tags.
    tag_rules = rules_mod.load() if (copy_meta or spec.directory_mode) else {}
    lrc_by_key = {p.stem.casefold(): p for p in lrc_files}

    if spec.mkdir_upfront:
        output_root.mkdir(parents=True, exist_ok=True)

    conv_mod.status_print(f"\nOutput folder: {output_root}")
    sui.hint("Press 'q' at any time to cancel the batch.\n")

    # Pre-scan: determine output paths (resolving collisions) and build the
    # pending list.
    resolved = _resolve_outputs(
        audio_files, spec, source, output_root, hierarchy_mode, tag_rules, collision_stems
    )
    pending: list[tuple[Path, Path]] = []
    durations: dict = {}
    already_done = 0

    for audio_path, m4a_path in resolved:
        if m4a_path.exists():
            already_done += 1
        else:
            pending.append((audio_path, m4a_path))
            durations[audio_path] = conv_mod.audio_duration(audio_path)

    if already_done:
        conv_mod.status_print(
            f"  {already_done} of {len(resolved)} already present \u2014 "
            f"{len(pending)} to process.\n"
        )

    cancel_event = threading.Event()
    ctx = conv_mod.BatchContext(
        cancel_event=cancel_event,
        encoder_mode=encoder,
        show_window=show_window,
        copy_meta=copy_meta,
        copy_lyrics=copy_lyrics,
        tag_rules=tag_rules,
        lrc_by_key=lrc_by_key,
        output_root=output_root,
        logger=logger,
        durations=durations,
        bitrate=str(settings.get("bitrate", "576k")),
        vbr_mode=str(settings.get("vbr_mode", "5")),
        artwork_max_dimension=settings.get("artwork_max_dimension", 1200),
    )
    total = len(pending)
    converted = meta_done = lyrics_done = failed = done = 0

    def label_for(path: Path) -> str:
        return path.name if spec.key == "file" else str(path.relative_to(source))

    for audio_path, m4a_path, res in conv_mod.run_batch(pending, ctx, max_workers):
        done += 1
        conv_mod.status_print(conv_mod.format_status(done, total, label_for(audio_path), res))
        converted += int(res.converted)
        meta_done += int(res.meta_ok)
        lyrics_done += int(res.lyrics_ok)
        failed += int(not res.converted)

    if cancel_event.is_set():
        conv_mod.status_print("Cancelled.")
    else:
        conv_mod.status_print(
            f"\nDone. Converted: {converted}  Metadata: {meta_done}  "
            f"Lyrics: {lyrics_done}  Failed: {failed}"
        )
    logger.info(
        "%s converted=%s meta=%s lyrics=%s failed=%s",
        spec.complete_msg, converted, meta_done, lyrics_done, failed,
    )

    # Safety net served its purpose — drop staged backups on clean completion.
    if not cancel_event.is_set():
        backup_mod.discard_run_backups()
