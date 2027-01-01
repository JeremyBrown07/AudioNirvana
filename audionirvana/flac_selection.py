"""Interactive audio subset and collision choosers used by the export scripts.

Presents discovered files as a numbered menu (paths relative to the chosen
root) when the count is small enough to scan at a glance; larger lists stay
quiet until the user asks for them.  Selection expressions such as ``1,3-5``
are validated by :mod:`dependencies.file_selection_parser`.
"""

from __future__ import annotations

from pathlib import Path

from .dependencies.file_selection_parser import SelectionError, parse_selection


MENU_THRESHOLD = 50


def choose(
    audio_files: list[Path],
    root: Path,
    threshold: int = MENU_THRESHOLD,
) -> list[Path]:
    """Return the subset of ``audio_files`` to process, in display order.

    Empty input always selects every file, so pressing Enter keeps the exact
    same behaviour as running without any selection step at all.
    """
    if not audio_files:
        return []
    if len(audio_files) <= threshold:
        _print_menu(audio_files, root)
        return _ask_subset(audio_files)

    while True:
        print(f"[Enter] convert all {len(audio_files)}   [l] list files to choose specific ones")
        raw = input("Choice: ").strip().lower()
        if raw == "":
            return list(audio_files)
        if raw in ("l", "list"):
            _print_menu(audio_files, root)
            return _ask_subset(audio_files)
        print("Please press Enter to convert everything, or type 'l' to list files.\n")


def _print_menu(files: list[Path], root: Path) -> None:
    print("\nEligible files found in:")
    print(f"  {root}\n")
    for index, path in enumerate(files, start=1):
        try:
            label: Path = path.relative_to(root)
        except ValueError:
            label = path
        print(f"{index}. {label}")
    print()


def _ask_subset(files: list[Path]) -> list[Path]:
    total = len(files)
    while True:
        raw = input(f"Select file(s) [Enter = all {total}]: ").strip()
        if not raw:
            return list(files)
        try:
            numbers = parse_selection(raw, total)
        except SelectionError as exc:
            print(str(exc))
            print()
            continue
        return [files[number - 1] for number in numbers]


def choose_collisions(groups: list[list[Path]], root: Path) -> list[Path]:
    """Let the user pick which variant of each colliding song to convert.

    ``groups`` are lists of paths sharing the same song name (same stem in
    different formats). Each group is separated by a blank line; selection
    expressions like ``1,4`` or ``2-3`` pick individual variants. Empty input
    selects every variant.
    """
    files: list[Path] = []
    for group in groups:
        files.extend(group)

    print("\nCollision detected \u2014 the same song exists in multiple formats:")
    print(f"  {root}\n")
    index = 0
    for group_index, group in enumerate(groups):
        for path in group:
            index += 1
            try:
                label: Path = path.relative_to(root)
            except ValueError:
                label = path
            print(f"{index}. {label}")
        if group_index != len(groups) - 1:
            print()
    print()

    return _ask_subset(files)
