#!/usr/bin/env python3
"""AudioNirvana — unified orchestrator.

Single entry point for every audio → M4A workflow (the former FileExport.py /
DirectoryExport.py pair):

    python audionirvana.py                     interactive menu
    python audionirvana.py --mode file         chosen files -> flat folder
    python audionirvana.py --mode directory    whole tree -> mirrored/album layout

On first run it verifies the interpreter, installs any missing third-party
dependency with visible output, and reports which encoders are usable.
Third-party imports happen only after that bootstrap has run.
"""

from __future__ import annotations

import argparse
import sys


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="audionirvana",
        description="Convert lossless audio (FLAC, WAV, ALAC) to M4A with metadata, artwork and synced lyrics.",
    )
    parser.add_argument(
        "--mode",
        choices=("file", "directory"),
        default=None,
        help="export mode to run (omit for the interactive menu)",
    )
    return parser.parse_args(argv)


def _menu() -> str | None:
    from audionirvana.settings_ui import show_banner

    show_banner("AudioNirvana", "Pick a workflow to run")
    print("  1  File Export       chosen files into one flat folder")
    print("  2  Directory Export  whole tree, mirrored or grouped by album")
    print("  q  Quit")
    while True:
        raw = input("Choice [1/2/q]: ").strip().lower()
        if raw in ("1", "file"):
            return "file"
        if raw in ("2", "directory", "dir"):
            return "directory"
        if raw in ("q", "quit", "exit"):
            return None
        if raw:
            print("Please type 1, 2 or q.")


def main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv)

    from audionirvana.bootstrap import ensure_ready

    ensure_ready()

    mode = args.mode or _menu()
    if mode is None:
        return 0

    from audionirvana.pipeline import run_export

    run_export(mode)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("\nInterrupted.")
        sys.exit(130)
