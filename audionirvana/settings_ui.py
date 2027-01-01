"""Shared interactive setup: banner, prompts, named-profile flow, encoder menu.

All questions use plain ``input()`` with no colour markup, so they behave
identically on any Windows console. Rich is used only for the opening panel
and the conversion progress display, with library-default styling.
"""

from __future__ import annotations

from pathlib import Path
import subprocess
import sys

from rich.panel import Panel

from .console import get_console
from .dependencies import select_directory
from .dependencies.path_input import normalize_path_input
from . import config as cfg


def _console():
    return get_console()


def show_banner(title: str, subtitle: str) -> None:
    _console().print(Panel(subtitle, title=title, padding=(0, 2)))
    print()


def hint(text: str) -> None:
    print(f"  {text}")


def ask(label: str) -> str:
    """Prompt with a fixed label; returns the stripped answer."""
    return input(f"{label} ").strip()


def ask_yes(label: str, default: bool | None = None) -> bool:
    """Yes/no question. Enter accepts default when one is given."""
    if default is True:
        suffix = " [Y/n]:"
    elif default is False:
        suffix = " [y/N]:"
    else:
        suffix = " [y/n]:"
    while True:
        raw = ask(f"{label}{suffix}")
        if not raw:
            if default is not None:
                return default
            hint("Please answer 'y' or 'n'.")
            continue
        low = raw.lower()
        if low in ("y", "yes"):
            return True
        if low in ("n", "no"):
            return False
        hint("Please answer 'y' or 'n'.")


def ask_int(label: str, low: int, high: int, default: int | None = None) -> int:
    suffix = f" ({low}-{high}, Enter = {default}):" if default is not None else f" ({low}-{high}):"
    while True:
        raw = ask(f"{label}{suffix}")
        if not raw and default is not None:
            return default
        if raw.isdigit() and low <= int(raw) <= high:
            return int(raw)
        hint(f"Enter a number between {low} and {high}.")


# ---------------------------------------------------------------- directories

def ask_directory(label: str) -> Path:
    hint("Type a full folder path (or drag a folder into this window).")
    return select_directory(prompt=f"{label}:")


# --------------------------------------------------------------- settings flow

def _ask_output_location(settings: dict) -> None:
    print("\nWhere should the M4A files go?")
    print("  1  Your Music folder   (...\\Music\\AudioNirvana)")
    print("  2  Next to the source  (...\\source\\AudioNirvana)")
    print("  3  A fixed custom folder  (saved with the config)")
    print("  4  Ask me every time")
    while True:
        choice = ask("Choice [1/2/3/4]:")
        if choice in ("1", "2", "3", "4"):
            break
        hint("Please type 1, 2, 3 or 4.")
    settings["output_mode"] = choice
    settings["output_path"] = ""
    if choice == "3":
        while True:
            path = normalize_path_input(ask("Custom output folder:"))
            if path:
                settings["output_path"] = path
                break
            hint("A folder path is required.")


def _ask_encoder(settings: dict) -> None:
    print("\nEncoder (the audio codec doing the conversion)")
    print("  1  System FFmpeg-AAC       (uses 'ffmpeg' from PATH)")
    print("  2  Standalone FFmpeg-AAC   (bundled audionirvana\\fdk-aac\\)")
    print("  3  FDK-AAC                 (bundled; best quality at lower sizes)")
    while True:
        encoder = ask("Choice [1/2/3], or press Enter for 1:")
        if encoder == "":
            encoder = "1"
        if encoder in ("1", "2", "3"):
            break
        hint("Please type 1, 2 or 3.")
    settings["encoder"] = encoder

    if encoder in ("1", "2"):
        print("\nBitrate - higher keeps more detail but produces larger files")
        print("  1  256 kbps   transparent, compact")
        print("  2  340 kbps   very high")
        print("  3  576 kbps   near-lossless  (default)")
        print("  4  Custom value")
        table = {"1": "256k", "2": "340k", "3": "576k"}
        while True:
            choice = ask("Choice [1/2/3/4], or press Enter for 576:")
            if choice == "":
                settings["bitrate"] = "576k"
                break
            if choice in table:
                settings["bitrate"] = table[choice]
                break
            if choice == "4":
                raw = ask("Bitrate in kbps (32-1000):")
                digits = raw.rstrip("kK").strip()
                if digits.isdigit() and 32 <= int(digits) <= 1000:
                    settings["bitrate"] = f"{int(digits)}k"
                    break
                hint("Enter a number between 32 and 1000.")
                continue
            hint("Please type 1, 2, 3 or 4.")
    else:
        print("\nFDK-AAC VBR quality - approximate stereo bitrates")
        ranges = [
            ("1", "~24-40 kbps", "smallest files"),
            ("2", "~56-80 kbps", ""),
            ("3", "~88-120 kbps", ""),
            ("4", "~120-160 kbps", ""),
            ("5", "~190-260 kbps", "highest quality"),
        ]
        for number, rng, note in ranges:
            line = f"  {number}  {rng}"
            if number == "5":
                line += "  (default)"
            if note:
                line += f"  - {note}"
            print(line)
        while True:
            choice = ask("Quality [1-5], or press Enter for 5:")
            if choice == "":
                choice = "5"
            if choice in {"1", "2", "3", "4", "5"}:
                settings["vbr_mode"] = choice
                break
            hint("Please type a number from 1 to 5.")


def run_full_settings(*, directory_mode: bool) -> dict:
    """Collect a complete new settings dict (everything except its name)."""
    settings: dict = {}
    _ask_output_location(settings)

    settings["copy_meta"] = ask_yes("Copy all metadata (tags, artwork)?")
    if settings["copy_meta"]:
        hint("Artwork is resized only when its longest side exceeds this limit; proportions stay intact.")
        while True:
            raw = ask("Maximum artwork dimension in px [Enter = 1200]:")
            if not raw:
                settings["artwork_max_dimension"] = 1200
                break
            if raw.isascii() and raw.isdigit() and int(raw) > 0:
                settings["artwork_max_dimension"] = int(raw)
                break
            hint("Enter a positive whole number of pixels.")
    settings["copy_lyrics"] = ask_yes("Embed synced .lrc lyrics?")

    if directory_mode:
        print("\nFolder layout of the output")
        print("  1  Mirror the source folders")
        print("  2  One folder per album (from ALBUM tag + year)")
        while True:
            choice = ask("Choice [1/2]:")
            if choice in ("1", "2"):
                break
            hint("Please type 1 or 2.")
        settings["hierarchy_mode"] = choice

    _ask_encoder(settings)

    settings["show_window"] = ask_yes("Show an FFmpeg window per file?", default=False)
    hint("How many songs to convert simultaneously (8 suits most PCs).")
    settings["max_workers"] = ask_int("Parallel conversions", 1, 16, default=8)
    return settings


def _save_safely(action, description: str) -> None:
    """Never let a config-write failure kill a run."""
    try:
        action()
    except Exception as exc:  # noqa: BLE001 - any storage error is non-fatal
        print(f"  WARNING: could not save {description}: {exc}")
        print("  Continuing with these settings for this run only.")


# ------------------------------------------------------------ preset handling

def _suggest_preset_name(settings: dict) -> str:
    """Derive a readable default name from encoder choices."""
    if str(settings.get("encoder")) == "3":
        return f"FDK VBR{settings.get('vbr_mode', '5')}"
    return f"AAC {settings.get('bitrate', '576k')}"


def _offer_save(source_key: str, settings: dict) -> None:
    """Ask whether to keep freshly collected settings as a named preset."""
    if not ask_yes("Save this configuration?", default=True):
        hint("Kept for this run only.")
        return
    suggestion = _suggest_preset_name(settings)
    while True:
        name = ask(f"Preset name [Enter = {suggestion}]:").strip() or suggestion
        clash = next(
            (n for n in cfg.get_presets(source_key) if n.casefold() == name.casefold()),
            None,
        )
        if clash and not ask_yes(f"'{clash}' already exists - overwrite it?", default=False):
            continue
        _save_safely(lambda n=name: cfg.save_preset(source_key, n, settings),
                     f"configuration '{name}'")
        hint(f"Saved configuration '{name}'.")
        return


def _delete_flow(source_key: str) -> None:
    """Interactive removal of one saved preset."""
    names = list(cfg.get_presets(source_key))
    if not names:
        hint("No saved configurations to delete.")
        return
    print()
    for i, name in enumerate(names, 1):
        print(f"  {i}  {name}")
    while True:
        raw = ask(f"Delete number [1-{len(names)}, Enter = cancel]:").strip()
        if not raw:
            return
        if raw.isdigit() and 1 <= int(raw) <= len(names):
            victim = names[int(raw) - 1]
            if ask_yes(f"Delete '{victim}'?", default=False):
                try:
                    cfg.delete_preset(source_key, victim)
                    hint(f"Deleted '{victim}'.")
                except Exception as exc:  # noqa: BLE001 - storage errors are non-fatal
                    print(f"  WARNING: could not delete: {exc}")
            return
        hint("Enter a listed number, or press Enter to cancel.")


def _choose_saved(source_key: str) -> str | None:
    """Preset chooser. Returns the chosen preset's name, or None to create new.

    Enter picks the last-used preset (first entry when none was marked).
    """
    last = cfg.get_last_used_name(source_key)
    while True:
        names = list(cfg.get_presets(source_key))
        if not names:
            return None
        print("\nSaved configurations for this folder:")
        default_no = 1
        for i, name in enumerate(names, 1):
            mark = "*" if name == last else ""
            tail = "  (last used)" if name == last else ""
            print(f"  {i}{mark} {name}{tail}")
            if name == last:
                default_no = i
        print("  n  create a new configuration")
        print("  d  delete a saved configuration")
        raw = ask(f"Choice [1-{len(names)}/n/d], Enter = {default_no}:").strip()
        low = raw.lower()
        if raw == "":
            return names[default_no - 1]
        if low == "n":
            return None
        if low == "d":
            _delete_flow(source_key)
            continue
        if raw.isdigit() and 1 <= int(raw) <= len(names):
            return names[int(raw) - 1]
        hint("Please type a listed number, 'n' or 'd'.")


def get_or_create_settings(source_key: str, *, directory_mode: bool) -> dict:
    """Route through this folder's saved configurations.

    With presets on file the user can continue with the last-used config,
    load any saved preset, create a new one, or delete presets. Fresh
    folders go straight into the full settings flow. Output mode 4 always
    asks for a folder for this run only (never saved).
    """
    pick = _choose_saved(source_key) if cfg.get_presets(source_key) else None

    if pick is None:
        settings = run_full_settings(directory_mode=directory_mode)
        _offer_save(source_key, settings)
    else:
        settings = dict(cfg.get_presets(source_key)[pick])
        _save_safely(lambda: cfg.mark_used(source_key, pick), "the last-used marker")
        hint(f"Using saved configuration '{pick}'.")

    if settings.get("output_mode") == "4":
        hint("Where should the M4A files go for THIS run?")
        while True:
            path = normalize_path_input(ask("Output folder:"))
            if path:
                settings["output_path"] = path
                break
            hint("A folder path is required.")
    return dict(settings)


# ------------------------------------------------------------------- resolvers

def resolve_output(settings: dict, source: Path) -> Path:
    mode = settings.get("output_mode", "2")
    if mode == "1":
        return Path.home() / "Music" / "AudioNirvana"
    if mode == "2":
        return source / "AudioNirvana"
    raw = normalize_path_input(str(settings.get("output_path", "")))
    if not raw:
        print("ERROR: a custom output path is required but none is configured.")
        sys.exit(1)
    return Path(raw).expanduser().resolve()


def resolve_encoder(settings: dict) -> str:
    """Fall back to the bundled FFmpeg when the system one is unavailable."""
    if settings.get("encoder") == "1":
        try:
            subprocess.run(["ffmpeg", "-version"], capture_output=True, check=True)
        except (FileNotFoundError, subprocess.CalledProcessError):
            print("System FFmpeg not found - using bundled audionirvana/fdk-aac instead.")
            return "2"
    return settings.get("encoder", "1")
