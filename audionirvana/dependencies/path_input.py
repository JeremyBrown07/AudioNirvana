"""Normalize file and folder paths pasted into prompts."""


def normalize_path_input(raw: str) -> str:
    """Trim surrounding whitespace and one matching pair of double quotes.

    Windows' Copy as path wraps paths in double quotes. Preserve the contents
    inside those quotes, including spaces and apostrophes in file names.
    """
    raw = raw.strip()
    if len(raw) >= 2 and raw.startswith('"') and raw.endswith('"'):
        return raw[1:-1]
    return raw
