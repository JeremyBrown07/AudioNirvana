"""Parse and validate numbered file-selection expressions.

This module interprets user input such as ``1``, ``1,3,5``, ``1-7`` or
``1,3-5,8,10-12`` and validates it against the number of files that were
actually displayed.  It contains no file-system, business or I/O logic so
that it can be unit-tested in isolation and reused by any calling script.

Supported syntax (whitespace-tolerant, de-duplicated, order-preserving):

* individual numbers:      ``3``        -> [3]
* comma-separated numbers: ``1,3,5``    -> [1, 3, 5]
* inclusive ranges:        ``1-7``      -> [1, 2, ..., 7]
* any combination:         ``1,3-5,8``  -> [1, 3, 4, 5, 8]
"""

from __future__ import annotations

import re
from typing import Iterable

_RE_INTEGER = re.compile(r"^\d+$")


class SelectionError(ValueError):
    """Raised when a file-selection expression cannot be used as-is.

    The message is user-facing and safe to print directly.
    """


def parse_selection(
    text: str,
    file_count: int,
    single_file_only: bool = False,
) -> list[int]:
    """Parse ``text`` into a validated, de-duplicated list of file numbers.

    Parameters
    ----------
    text:
        The raw selection expression typed by the user, e.g. ``"1,3-5,8"``.
        Whitespace around tokens is ignored.
    file_count:
        How many files were actually displayed (numbered 1..``file_count``).
    single_file_only:
        When True, only selections that resolve to exactly one file are
        accepted; anything else raises :class:`SelectionError`.

    Returns
    -------
    list[int]
        The resolved file numbers in the order they were first specified,
        with duplicates removed.

    Raises
    ------
    SelectionError
        If the expression is malformed, refers to a file outside the valid
        range, describes an invalid range, or resolves to more than one file
        while ``single_file_only`` is True.
    """
    if file_count <= 0:
        raise SelectionError("There are no files to choose from.")

    selected: list[int] = []
    for token in _split_tokens(text):
        if "-" in token:
            start, end = _split_range(token)
            _validate_range(start, end, file_count)
            selected.extend(range(start, end + 1))
        else:
            number = _to_int(token)
            _validate_number(number, file_count)
            selected.append(number)

    unique = _dedupe(selected)
    if single_file_only and len(unique) != 1:
        raise SelectionError(
            "This operation can process only one file at a time.\n"
            "Please select exactly one file."
        )
    return unique


def _split_tokens(text: str) -> list[str]:
    """Split a selection expression into comma-separated, stripped tokens.

    Empty tokens (e.g. ``"1,,3"``) are rejected rather than silently skipped
    because they indicate a malformed expression.
    """
    tokens = [token.strip() for token in str(text).split(",")]
    for token in tokens:
        if not token:
            raise SelectionError(
                "Invalid selection: the expression contains an empty part "
                "(for example a stray comma)."
            )
    return tokens


def _split_range(token: str) -> tuple[int, int]:
    """Split a range token into its integer endpoints.

    Anything that is not exactly ``start-end`` (two non-empty integer parts)
    is rejected so that inputs like ``1---`` or ``2-a`` never reach the
    validation step.
    """
    parts = token.split("-")
    if len(parts) != 2:
        raise SelectionError(f"Invalid selection: {token!r} is not a valid range.")
    start = _to_int(parts[0].strip())
    end = _to_int(parts[1].strip())
    return start, end


def _to_int(raw: str) -> int:
    """Convert a stripped token to an integer, rejecting non-numeric text."""
    if not _RE_INTEGER.fullmatch(raw):
        raise SelectionError(
            f"Invalid selection: {raw!r} is not a valid file number."
        )
    return int(raw)


def _validate_number(number: int, file_count: int) -> None:
    """Ensure a single file number lies within the displayed range."""
    if not 1 <= number <= file_count:
        raise SelectionError(
            f"Invalid selection: file number {number} does not exist.\n"
            f"Please select numbers between 1 and {file_count}."
        )


def _validate_range(start: int, end: int, file_count: int) -> None:
    """Ensure an inclusive range is well formed and within bounds."""
    if start < 1:
        raise SelectionError(
            f"Invalid range: {start}-{end}. File numbers start at 1."
        )
    if start > end:
        raise SelectionError(
            f"Invalid range: {start}-{end}. The start must not exceed the end."
        )
    if end > file_count:
        raise SelectionError(
            f"Invalid selection: file number {end} does not exist.\n"
            f"Please select numbers between 1 and {file_count}."
        )


def _dedupe(numbers: Iterable[int]) -> list[int]:
    """Remove duplicates while preserving first-occurrence order."""
    seen: set[int] = set()
    unique: list[int] = []
    for number in numbers:
        if number not in seen:
            seen.add(number)
            unique.append(number)
    return unique
