"""Reusable dependencies shared by processing scripts.

* ``file_picker``            -- locates files/directories, validates paths and
                                presents numbered menus.
* ``file_selection_parser``  -- turns a numbered selection expression into a
                                validated, de-duplicated list of numbers.

These modules are intentionally free of domain-specific logic (audio, CSV,
Excel or otherwise) so that any script can request input files through a
common interface.
"""

from .file_picker import (
    list_eligible_files,
    select_directory,
    select_files,
)
from .file_selection_parser import SelectionError, parse_selection

__all__ = [
    "SelectionError",
    "list_eligible_files",
    "parse_selection",
    "select_directory",
    "select_files",
]
