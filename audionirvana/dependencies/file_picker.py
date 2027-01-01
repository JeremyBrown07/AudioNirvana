"""Reusable file picker / resolver for processing scripts.

The picker lets the user provide input files in three ways:

1. a bare file name          -- resolved next to the calling script;
2. a complete file path      -- used exactly as given;
3. a directory path          -- scanned for files matching the requested
                                extension(s), presented as a numbered menu.

It is deliberately generic: the caller supplies the required extension(s)
and whether only one file may be selected.  No assumptions are made about
CSV, Excel, PDF, audio or any other particular file type.

Typical usage::

    from dependencies.file_picker import select_files

    selected = select_files(
        extensions=[".xlsx", ".xls"],
        base_directory=SCRIPT_DIR,
        single_file_only=False,
    )
    for path in selected:
        process_file(path)
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Iterable, Sequence

from .file_selection_parser import SelectionError, parse_selection
from .path_input import normalize_path_input


def select_files(
    extensions: Sequence[str],
    base_directory: Path | str | None = None,
    single_file_only: bool = False,
    prompt: str = "Select file(s): ",
) -> list[Path]:
    """Ask the user for one or more input files and return resolved paths.

    Parameters
    ----------
    extensions:
        The file extension(s) the caller accepts, e.g. ``[".csv"]`` or
        ``[".xlsx", ".xls"]``.  Each entry may or may not include a leading
        dot; matching is case-insensitive.
    base_directory:
        Directory used to resolve bare file names.  Defaults to the directory
        containing the main script that invoked this module, not the process
        current working directory.
    single_file_only:
        When True the caller can process only one file at a time.  Directory
        browsing is still offered, but the final numbered selection must
        resolve to exactly one file.
    prompt:
        Text shown when asking for input.

    Returns
    -------
    list[Path]
        The selected files as absolute ``Path`` objects.  Always a list, even
        when only one file is selected.

    Raises
    ------
    ValueError
        If ``extensions`` is empty after normalisation (a programming error,
        not a user-input error).
    """
    allowed = normalize_extensions(extensions)
    if not allowed:
        raise ValueError("At least one file extension must be specified.")
    if base_directory is None:
        base_directory = _infer_base_directory()
    base = Path(base_directory)

    while True:
        raw = normalize_path_input(_ask(prompt))
        if not raw:
            print("Please enter a file name, a file path, or a directory.")
            continue

        path = _resolve(raw, base)
        if path is None:
            print(f"File or directory not found: {raw}")
            print("Please try again.")
            continue

        if path.is_file():
            if path.suffix.lower() not in allowed:
                print(f"Unsupported file type: {path.name}")
                print(f"Expected one of: {_format_extensions(allowed)}.")
                continue
            return [path.resolve()]

        if path.is_dir():
            files = list_eligible_files(path, allowed)
            if not files:
                print(f"No {_format_extensions(allowed)} files were found in:")
                print(f"  {path}")
                print("Please provide another file or directory.")
                continue
            return _choose_from_menu(path, files, single_file_only)

        print(f"Not a regular file or directory: {raw}")


def select_directory(
    base_directory: Path | str | None = None,
    prompt: str = "Enter the directory path: ",
) -> Path:
    """Ask the user for an existing directory and return its resolved path.

    Parameters
    ----------
    base_directory:
        Directory used to resolve bare folder names.  Defaults to the
        directory of the invoking main script.
    prompt:
        Text shown when asking for input.

    Returns
    -------
    Path
        The chosen directory as an absolute, resolved ``Path``.
    """
    if base_directory is None:
        base_directory = _infer_base_directory()
    base = Path(base_directory)

    while True:
        raw = normalize_path_input(_ask(prompt))
        if not raw:
            print("Please enter a directory path.")
            continue
        path = _resolve(raw, base)
        if path is None:
            print(f"File or directory not found: {raw}")
            print("Please try again.")
            continue
        if path.is_dir():
            return path.resolve()
        print(f"Not a directory: {path}")


def normalize_extensions(extensions: Iterable[str]) -> set[str]:
    """Return a lower-cased set of extensions, each with a leading dot.

    ``"csv"``, ``".CSV"`` and ``".csv"`` all become ``".csv"``.
    """
    normalized: set[str] = set()
    for ext in extensions:
        ext = ext.strip().lower()
        if not ext:
            continue
        if not ext.startswith("."):
            ext = "." + ext
        normalized.add(ext)
    return normalized


def list_eligible_files(
    directory: Path, extensions: Iterable[str]
) -> list[Path]:
    """List regular files in ``directory`` whose suffix matches ``extensions``.

    Matching is case-insensitive and the result is sorted by file name so the
    numbered menu is deterministic between runs.
    """
    allowed = normalize_extensions(extensions)
    return sorted(
        (
            candidate
            for candidate in directory.iterdir()
            if candidate.is_file() and candidate.suffix.lower() in allowed
        ),
        key=lambda candidate: (candidate.name.lower(), candidate.name),
    )


def _resolve(raw: str, base_directory: Path) -> Path | None:
    """Turn user input into an existing path, or None when it does not exist.

    Absolute paths are used as-is.  Bare file names are resolved against
    ``base_directory`` (the calling script's folder).  Relative paths that
    contain a directory part fall back to the current working directory so
    that ``data\\file.csv`` typed from a shell still works.  A leading ``~``
    is expanded to the user's home directory.
    """
    candidate = Path(raw).expanduser()
    if candidate.is_absolute():
        return candidate if candidate.exists() else None

    candidates = [base_directory / candidate]
    if candidate.parent != Path("."):
        candidates.append(candidate)
    for possible in candidates:
        if possible.exists():
            return possible
    return None


def _choose_from_menu(
    directory: Path, files: list[Path], single_file_only: bool
) -> list[Path]:
    """Show a numbered menu and keep asking until a valid selection is made."""
    print("Eligible files found in:")
    print(f"  {directory}")
    print()
    for index, path in enumerate(files, start=1):
        print(f"{index}. {path.name}")
    print()

    while True:
        raw = _ask("Select file(s): ")
        try:
            numbers = parse_selection(
                raw, len(files), single_file_only=single_file_only
            )
        except SelectionError as exc:
            print(str(exc))
            print()
            continue
        return [files[number - 1].resolve() for number in numbers]


def _infer_base_directory() -> Path:
    """Return the directory containing the script that invoked this module.

    Falls back to the current working directory when the main script path
    cannot be determined (for example under an interactive interpreter).
    """
    main_script = Path(sys.argv[0]) if sys.argv else Path(".")
    if main_script.exists():
        return main_script.resolve().parent
    return Path.cwd()


def _format_extensions(allowed: set[str]) -> str:
    """Format an extension set for display, e.g. ``".csv, .xlsx"``."""
    return ", ".join(sorted(allowed))


def _ask(prompt: str) -> str:
    """Read one line of user input."""
    return input(prompt)
