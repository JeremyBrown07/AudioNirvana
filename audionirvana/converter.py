"""Parallel FLAC -> M4A batch runner shared by FileExport and DirectoryExport.

convert_file() is the single-file conversion (codec/bitrate settings
unchanged; ``-progress pipe:1 -nostats`` added so the worker can stream real
encode progress). run_batch() executes the whole per-file pipeline (convert
-> metadata -> lyrics) concurrently with a ThreadPoolExecutor and renders a
live Rich display: an overall bar plus one bar per in-flight song, all driven
by real FFmpeg positions.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, wait
from dataclasses import dataclass, field
from pathlib import Path
import logging
import os
import subprocess
import threading

from mutagen import File
from rich.progress import (
    BarColumn,
    Progress,
    SpinnerColumn,
    TaskProgressColumn,
    TextColumn,
    TimeElapsedColumn,
    TimeRemainingColumn,
)

from .console import get_console, status_print
from .paths import FFMPEG_BUNDLED
from . import lyrics as lyrics_mod
from . import metadata as meta_mod

try:
    import msvcrt
except ImportError:
    msvcrt = None


TICK_SECONDS = 0.2


def format_status(index: int, total: int, label: str, result: "FileResult") -> str:
    """Build the per-file status line for one finished item."""
    mark = "\u2714" if result.converted else "\u2718"
    return f"{mark} [{index}/{total}] {label} ... " + " ... ".join(result.parts)


@dataclass
class BatchContext:
    """Shared, read-after-build settings handed to every worker task."""

    cancel_event: threading.Event
    encoder_mode: str
    show_window: bool
    copy_meta: bool
    copy_lyrics: bool
    tag_rules: dict
    lrc_by_key: dict
    output_root: Path
    logger: logging.Logger
    durations: dict
    progress: Progress | None = None
    bitrate: str = "576k"
    vbr_mode: str = "5"
    artwork_max_dimension: int = 1200


@dataclass
class FileResult:
    """Outcome of one file's pipeline; flags drive the run summary."""

    parts: list[str] = field(default_factory=list)
    converted: bool = False
    meta_ok: bool = False
    lyrics_ok: bool = False


class ProgressTracker:
    """Thread-safe aggregate progress across parallel conversions.

    Each in-flight song reports its own 0..1 fraction; the overall value is
    ``(finished + sum(active fractions)) / total`` so several partially-done
    songs advance the bar simultaneously.
    """

    def __init__(self, total: int) -> None:
        self._lock = threading.Lock()
        self._total = max(1, total)
        self._finished = 0
        self._active: dict[int, float] = {}

    def start(self, key: int) -> None:
        with self._lock:
            self._active.setdefault(key, 0.0)

    def update(self, key: int, fraction: float) -> None:
        fraction = min(max(fraction, 0.0), 1.0)
        with self._lock:
            if key in self._active:
                self._active[key] = max(self._active[key], fraction)

    def finish(self, key: int) -> None:
        with self._lock:
            self._active.pop(key, None)
            self._finished += 1

    def fraction(self) -> float:
        with self._lock:
            return min((self._finished + sum(self._active.values())) / self._total, 1.0)


def audio_duration(path: Path) -> float | None:
    """Return the audio file's length in seconds, or None when unreadable."""
    try:
        return float(File(path).info.length)
    except Exception:
        return None


def _cancel_poller(cancel_event: threading.Event) -> None:
    while not cancel_event.is_set():
        if msvcrt and msvcrt.kbhit():
            key = msvcrt.getch().decode("utf-8", errors="ignore").lower()
            if key == "q":
                cancel_event.set()
                return


def _parse_out_time(text: str) -> float | None:
    """Parse an FFmpeg ``HH:MM:SS.microseconds`` timestamp into seconds."""
    parts = text.split(":")
    if len(parts) != 3:
        return None
    try:
        seconds = int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
    except ValueError:
        return None
    return max(seconds, 0.0)


def convert_file(
    source: Path,
    output: Path,
    cancel_event: threading.Event,
    encoder_mode: str,
    show_window: bool = True,
    logger: logging.Logger | None = None,
    total_seconds: float | None = None,
    progress_cb=None,
    bitrate: str = "576k",
    vbr_mode: str = "5",
) -> tuple[bool, str]:
    if cancel_event.is_set():
        return False, "Cancelled"
    output.parent.mkdir(parents=True, exist_ok=True)

    ffmpeg = str(FFMPEG_BUNDLED) if encoder_mode in ("2", "3") else "ffmpeg"
    if encoder_mode == "3":
        codec = ["-c:a", "libfdk_aac", "-vbr", str(vbr_mode)]
    else:
        codec = ["-c:a", "aac", "-b:a", bitrate]
    cmd = [ffmpeg, "-y", "-i", str(source), "-vn", *codec, "-nostats", "-progress", "pipe:1", str(output)]
    if logger:
        logger.info("Converting %s -> %s", source, output)

    # A separate console window is a Windows affordance; elsewhere FFmpeg
    # runs detached-but-silent while progress still streams via stdout.
    flags = subprocess.CREATE_NEW_CONSOLE if (show_window and os.name == "nt") else 0
    stderr_dest = None if show_window else subprocess.DEVNULL

    try:
        proc = subprocess.Popen(
            cmd,
            creationflags=flags,
            stdout=subprocess.PIPE,
            stderr=stderr_dest,
            text=True,
            errors="replace",
        )
    except FileNotFoundError:
        return False, "FFmpeg not found"
    except Exception as exc:
        return False, str(exc)

    reported = 0.0
    cancelled = False
    while True:
        if cancel_event.is_set():
            cancelled = True
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
            break

        line = proc.stdout.readline() if proc.stdout else ""
        if not line:
            break

        if progress_cb and total_seconds and line.startswith("out_time="):
            seconds = _parse_out_time(line[len("out_time="):].strip())
            if seconds is not None:
                fraction = min(max(seconds / total_seconds, 0.0), 1.0)
                if fraction > reported:
                    reported = fraction
                    progress_cb(fraction)

    if cancelled:
        return False, "Cancelled"

    proc.wait()
    if proc.returncode != 0:
        return False, f"FFmpeg exited with code {proc.returncode}"
    return True, "OK"


def _make_progress(total: int) -> Progress:
    return Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.fields[name]}"),
        BarColumn(bar_width=None),
        TaskProgressColumn(),
        TimeElapsedColumn(),
        TimeRemainingColumn(),
        console=get_console(),
        refresh_per_second=10,
    )


def _process_one(
    flac_path: Path,
    m4a_path: Path,
    ctx: BatchContext,
    key: int,
    tracker: ProgressTracker,
) -> FileResult | None:
    """Run the full pipeline for one file. Returns None for silently-skipped
    files (cancelled before start / terminated mid-conversion), matching the
    previous behaviour of printing nothing for interrupted entries."""
    if ctx.cancel_event.is_set():
        return None

    result = FileResult()
    prog = ctx.progress
    task_id = None
    if prog is not None:
        task_id = prog.add_task("", total=100, name=flac_path.name[:45])

    total_seconds = ctx.durations.get(flac_path)
    progress_cb = None
    if total_seconds:
        tracker.start(key)
        if prog is not None and task_id is not None:
            progress_cb = lambda fraction: (
                tracker.update(key, fraction),
                prog.update(task_id, completed=int(fraction * 100)),
            )
        else:
            progress_cb = lambda fraction: tracker.update(key, fraction)

    ok, msg = convert_file(
        flac_path,
        m4a_path,
        ctx.cancel_event,
        ctx.encoder_mode,
        ctx.show_window,
        ctx.logger,
        total_seconds=total_seconds,
        progress_cb=progress_cb,
        bitrate=ctx.bitrate,
        vbr_mode=ctx.vbr_mode,
    )
    if not ok:
        tracker.finish(key)
        if prog is not None and task_id is not None:
            prog.remove_task(task_id)
        if msg == "Cancelled":
            return None
        ctx.logger.error("%s: conversion %s", flac_path.name, msg)
        result.parts.append(f"FAILED: {msg}")
        return result

    if total_seconds:
        tracker.update(key, 1.0)
    if prog is not None and task_id is not None:
        prog.update(task_id, completed=100)
    result.converted = True
    result.parts.append("Converted")

    if ctx.copy_meta:
        ok_meta, art, meta_msg = meta_mod.copy_metadata(
            flac_path, m4a_path, ctx.output_root, ctx.logger, ctx.tag_rules,
            artwork_max_dimension=ctx.artwork_max_dimension,
        )
        if ok_meta:
            result.meta_ok = True
            result.parts.append("Metadata OK")
        else:
            result.parts.append(f"Metadata FAILED: {meta_msg}")
            ctx.logger.error("%s: metadata %s", flac_path.name, meta_msg)

    if ctx.copy_lyrics:
        lrc_path = ctx.lrc_by_key.get(flac_path.stem.casefold())
        if lrc_path:
            upd, failures = lyrics_mod.import_lyrics_for_matches([lrc_path], [m4a_path], ctx.output_root, ctx.logger)
            if upd:
                result.lyrics_ok = True
                result.parts.append("Lyrics OK")
            else:
                result.parts.append("Lyrics FAILED")
        else:
            result.parts.append("(no LRC)")

    if prog is not None and task_id is not None:
        prog.remove_task(task_id)
    return result


def run_batch(jobs, ctx: BatchContext, max_workers: int = 8):
    """Convert (flac_path, m4a_path) jobs concurrently with a live Rich display.

    Submits every job up front so the executor starts the next file the moment
    a worker frees up. Yields (flac_path, m4a_path, FileResult) as each file
    finishes (completion order); callers should print via status_print() so
    lines appear above the live bars. On 'q', running FFmpeg processes
    terminate via convert_file's logic, queued jobs are cancelled, and
    already-finished results are still yielded.
    """
    jobs = list(jobs)
    if not jobs:
        return

    workers = max(1, min(int(max_workers), len(jobs)))
    tracker = ProgressTracker(len(jobs))
    poller = threading.Thread(target=_cancel_poller, args=(ctx.cancel_event,), daemon=True)
    poller.start()

    progress = _make_progress(len(jobs))
    ctx.progress = progress
    overall = progress.add_task("", total=len(jobs), name="Overall")

    executor = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="convert")
    try:
        futures = {}
        for index, (flac, m4a) in enumerate(jobs):
            fut = executor.submit(_process_one, flac, m4a, ctx, index, tracker)
            futures[fut] = (index, flac, m4a)

        progress.start()
        pending = set(futures)
        while pending:
            if ctx.cancel_event.is_set():
                break

            done_futures, pending = wait(pending, timeout=TICK_SECONDS)
            for fut in done_futures:
                index, flac_path, m4a_path = futures[fut]
                try:
                    result = fut.result()
                except Exception:
                    ctx.logger.exception("Unhandled error while processing %s", flac_path)
                    result = None
                tracker.finish(index)
                progress.advance(overall)
                if result is not None:
                    yield flac_path, m4a_path, result
    finally:
        executor.shutdown(wait=True, cancel_futures=True)
        progress.stop()
