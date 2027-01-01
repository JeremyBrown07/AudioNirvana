from __future__ import annotations

import ast

from .paths import TAG_RULES_PATH


# A rule is either a ``(search, replacement)`` pair (``replacement`` of None
# means "remove the substring") or None, meaning "drop this tag field
# entirely" — written as ``Field: []`` in TagRules.txt.
Rule = tuple[str, str | None] | None

_RULES: dict[str, list[Rule]] | None = None


def _parse_rules() -> dict[str, list[Rule]]:
    path = TAG_RULES_PATH
    rules: dict[str, list[Rule]] = {}
    if not path.exists():
        return rules
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        field_part, _, rest = line.partition(":")
        field = field_part.strip()
        try:
            items = ast.literal_eval(rest.strip())
        except (SyntaxError, ValueError):
            continue
        if not isinstance(items, list) or len(items) > 2:
            continue
        key = field.strip().casefold()
        if not items:
            rules.setdefault(key, []).append(None)
            continue
        search = items[0]
        if not isinstance(search, str):
            continue
        replacement: str | None = items[1] if len(items) == 2 else None
        rules.setdefault(key, []).append((search, replacement))
    return rules


def load() -> dict[str, list[Rule]]:
    global _RULES
    if _RULES is None:
        _RULES = _parse_rules()
    return _RULES


def is_removed(field: str, rules: dict) -> bool:
    """True when the rules declare this field should be dropped entirely."""
    field_rules = rules.get(field.strip().casefold())
    if not field_rules:
        return False
    return any(rule is None for rule in field_rules)


def apply(field: str, value: str, rules: dict) -> str:
    field_rules = rules.get(field.strip().casefold())
    if not field_rules:
        return value
    result = value
    for rule in field_rules:
        if rule is None:
            continue
        search, replacement = rule
        if replacement is None:
            result = result.replace(search, "")
        else:
            result = result.replace(search, replacement)
    return result
