"""AudioNirvana — portable FLAC → M4A conversion toolkit.

Kept intentionally light: importing this package must stay cheap because the
orchestrator bootstraps third-party dependencies *before* touching rich or
mutagen. Import submodules directly where needed.
"""
