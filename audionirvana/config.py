"""Per-source-directory configuration storage with named presets.

Storage layout in ``config.json``::

    {
      "C:\\Music\\Some Album": {
        "_last_used": "AAC 576k",
        "presets": {
          "AAC 576k": { ..settings.. },
          "FDK VBR5": { ..settings.. }
        }
      }
    }

Legacy layouts migrate transparently on first access: a bare settings dict
becomes one preset named ``Default``, and remnants of the ancient
multi-profile era collapse likewise. Every write rotates a backup copy of
the previous file into ``history/config-backups/``, and unreadable or
malformed files are archived with a warning instead of being silently
discarded.
"""

from __future__ import annotations

import json
import shutil
import threading
from datetime import datetime

from .paths import BACKUP_DIR, CONFIG_PATH

BACKUPS_TO_KEEP = 10

# Reentrant: public helpers hold the lock while calling internal readers/writers.
_LOCK = threading.RLock()
_CACHE: dict | None = None

DEFAULT_PRESET_NAME = "Default"

# Runtime defaults for keys older configs may lack.
FILL_DEFAULTS = {
    "bitrate": "576k",
    "vbr_mode": "5",
    "max_workers": 8,
    "artwork_max_dimension": 1200,
}


def normalize(settings: dict) -> dict:
    """Return a copy of ``settings`` with known-missing keys defaulted."""
    merged = dict(settings)
    for key, value in FILL_DEFAULTS.items():
        merged.setdefault(key, value)
    return merged


def _archive_current() -> None:
    """Copy the current config file into a rotating backup folder."""
    if not CONFIG_PATH.exists():
        return
    try:
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        shutil.copy2(CONFIG_PATH, BACKUP_DIR / f"config-{stamp}.json")
        backups = sorted(BACKUP_DIR.glob("config-*.json"))
        for old in backups[: max(0, len(backups) - BACKUPS_TO_KEEP)]:
            old.unlink(missing_ok=True)
    except OSError:
        pass  # backups are best-effort; never block saving


def _flush() -> None:
    """Persist the current cache, keeping a rotating backup of the previous file."""
    _archive_current()
    CONFIG_PATH.write_text(json.dumps(_CACHE, indent=2) + "\n", encoding="utf-8")


def _read() -> dict:
    global _CACHE
    with _LOCK:
        if _CACHE is None:
            try:
                parsed = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            except FileNotFoundError:
                _CACHE = {}
            except (json.JSONDecodeError, OSError) as exc:
                # Never silently discard an unreadable file - archive it first.
                _archive_current()
                try:
                    bad = CONFIG_PATH.with_suffix(".bad.json")
                    shutil.copy2(CONFIG_PATH, bad)
                except OSError:
                    pass
                print(f"WARNING: config.json was unreadable ({exc}); starting fresh.")
                _CACHE = {}
            else:
                # A healthy root maps source-dir -> record; anything else resets.
                _CACHE = parsed if isinstance(parsed, dict) else {}
        return _CACHE


def _migrate(raw) -> dict | None:
    """Canonicalise any historical value shape into a preset record."""
    if isinstance(raw, dict) and isinstance(raw.get("presets"), dict):
        source = raw["presets"]
        last = raw.get("_last_used")
    elif isinstance(raw, dict) and "profiles" in raw:
        # Ancient multi-profile era: keep its best profile as the sole preset.
        profiles = raw.get("profiles") or {}
        pick = profiles.get(raw.get("_last_used")) or next(iter(profiles.values()), {})
        source = {DEFAULT_PRESET_NAME: pick}
        last = None
    elif isinstance(raw, dict):
        # Pre-preset flat settings dict.
        source = {DEFAULT_PRESET_NAME: raw}
        last = None
    else:
        return None

    presets: dict[str, dict] = {}
    for name, value in source.items():
        if isinstance(value, dict):
            presets[str(name)] = normalize(value)
    if not presets:
        return None
    if last not in presets:
        last = None
    return {"_last_used": last, "presets": presets}


def _record(data: dict, key: str) -> dict | None:
    """Return ``key``'s canonical record, migrating legacy shapes in place."""
    rec = _migrate(data.get(key))
    if rec is None:
        return None
    if data.get(key) != rec:
        data[key] = rec
        _flush()
    return rec


def get_presets(key: str) -> dict[str, dict]:
    """All saved presets for ``key`` (normalized copies, display order kept)."""
    with _LOCK:
        rec = _record(_read(), key)
        return {name: dict(s) for name, s in rec["presets"].items()} if rec else {}


def get_last_used_name(key: str) -> str | None:
    """Name of the preset last used for ``key``, or None."""
    with _LOCK:
        rec = _record(_read(), key)
        return rec["_last_used"] if rec else None


def mark_used(key: str, name: str) -> None:
    """Record which preset ran last for ``key`` (no-op when unknown)."""
    with _LOCK:
        rec = _record(_read(), key)
        if rec is None or name not in rec["presets"] or rec["_last_used"] == name:
            return
        rec["_last_used"] = name
        _read()[key] = rec
        _flush()


def save_preset(key: str, name: str, settings: dict) -> str:
    """Create/replace preset ``name`` for ``key`` and mark it last-used."""
    clean_name = str(name).strip() or DEFAULT_PRESET_NAME
    with _LOCK:
        data = _read()
        rec = _record(data, key) or {"_last_used": None, "presets": {}}
        rec["presets"][clean_name] = normalize(dict(settings))
        rec["_last_used"] = clean_name
        data[key] = rec
        _flush()
    return clean_name


def delete_preset(key: str, name: str) -> bool:
    """Remove preset ``name``; retargets the last-used marker. True if deleted."""
    with _LOCK:
        rec = _record(_read(), key)
        if rec is None or name not in rec["presets"]:
            return False
        del rec["presets"][name]
        if rec["_last_used"] == name:
            rec["_last_used"] = next(iter(rec["presets"]), None)
        if rec["presets"]:
            _read()[key] = rec
        else:
            _read().pop(key, None)
        _flush()
        return True
