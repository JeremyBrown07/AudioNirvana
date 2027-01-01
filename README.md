# AudioNirvana

Portable lossless audio → M4A conversion toolkit (FLAC, WAV, ALAC): parallel
batch conversion, metadata and artwork copy, embedded synced (LRC) lyrics,
per-folder saved settings. No web server, no database — one Python entry point.

## Quick start

```
python audionirvana.py                  # interactive menu
python audionirvana.py --mode file      # chosen files -> one flat folder
python audionirvana.py --mode directory # whole tree -> mirrored/album layout
```

Double-click `AudioNirvana.vbs` on Windows to open the same interactive menu
and choose a route per run. Press **q** during a batch to cancel it.

### First run on any machine

`audionirvana.py` self-bootstraps before anything else:

1. Verifies **Python 3.10+**.
2. Checks `mutagen`, `rich`, and `Pillow`; installs whatever is missing via pip with
   visible output (`--user` fallback for restricted environments). Offline?
   Install manually with `pip install -r requirements.txt`.
3. Reports whether system FFmpeg and/or the bundled FDK-AAC encoder are usable.

Later runs stay on a silent fast path until something is missing again.

## Layout

| Path | Purpose |
|---|---|
| `audionirvana.py` | Orchestrator: menu + CLI modes, first-run bootstrap |
| `requirements.txt` | Third-party dependencies (`mutagen`, `rich`, `Pillow`) |
| `audionirvana/pipeline.py` | Shared export flow driving both modes |
| `audionirvana/bootstrap.py` | First-run dependency/environment check |
| `audionirvana/converter.py` | Parallel FFmpeg runner + live progress bars |
| `audionirvana/metadata.py` | Copies FLAC tags and artwork into M4A |
| `audionirvana/artwork.py` | Resizes artwork and handles colour profiles, orientation, and image formats |
| `audionirvana/lyrics.py` | Embeds LRC lyrics into M4A |
| `audionirvana/rules.py` | Parses and applies tag rename/replace rules |
| `audionirvana/flac_selection.py` | Numbered-menu subset + collision chooser |
| `audionirvana/settings_ui.py` | Banner, prompts, settings flow, encoder menus |
| `audionirvana/config.py` | Per-directory config storage with rotating backups |
| `audionirvana/backup.py` | Run-scoped backup staging under `history/` |
| `audionirvana/paths.py` | Central path anchors (move the folder freely) |
| `audionirvana/dependencies/` | Generic file picker + selection parser |
| `audionirvana/fdk-aac/` | Bundled FFmpeg for standalone/FDK encoder modes |
| `audionirvana/config.json` | Saved presets + last-used marker per source directory |
| `audionirvana/TagRules.txt` | User-editable tag cleanup rules |

## Supported sources

`.flac`, `.wav`, and `.m4a` — but only when the M4A actually carries ALAC
(AAC M4A is skipped). All three decode via FFmpeg and convert to M4A.

## Workflows

### File Export (`--mode file`)
`Song.flac` → `<output>/Song.m4a` (flat). Discovered files are listed newest-
first; ≤ 50 shows a numbered menu immediately, larger sets offer
`[Enter] convert all [l] list`. Selections accept `3`, `1,3-5`, `1,3-5,8`;
empty input = everything.

When the same song exists in more than one format (`TestAudio1.flac` +
`TestAudio1.m4a`), a collision menu replaces the numbered chooser. Each
colliding song is grouped (blank line between groups) and you pick which
variant(s) to convert; songs without duplicates convert automatically.
Colliding files are named with their source extension so variants can coexist
in the flat output folder:

```
1. TestAudio1.flac
2. TestAudio1.m4a

3. Audio.flac
4. Audio.wav
Select file(s) [Enter = all 4]: 1,4
```

`TestAudio1.flac` → `TestAudio1.flac.m4a`, `Audio.wav` → `Audio.wav.m4a`, and
an ALAC source `TestAudio1.m4a` → `TestAudio1.alac.m4a`.

### Directory Export (`--mode directory`)
Converts every supported audio file under a root, with two layouts:

- **Source hierarchy** — mirrors folders:
  `C:\Music\Artist\Album\Song.flac → C:\Output\Artist\Album\Song.m4a`
- **Album hierarchy** — folders from the ALBUM tag (+ DATE/YEAR in brackets,
  e.g. `Abhimaan (1973)`); missing tags land in `Unknown Album`; names are
  sanitised for filesystem safety.

## Settings flow (both modes)

1. Source/root directory (invalid paths re-prompt)
2. Saved configurations menu — continue with the last-used config, load any
   saved preset, create a new one, or delete presets (`d`)
3. Output location: `1` Music folder · `2` next to source · `3` custom (saved) · `4` ask every run
4. Copy metadata? Maximum artwork dimension in pixels (default 1200, if copying metadata)? Copy synced lyrics?
5. Folder layout (Directory Export only)
6. Encoder: `1` system FFmpeg-AAC (auto-falls back to bundled) · `2` bundled FFmpeg-AAC · `3` FDK-AAC VBR
7. FFmpeg window per file? Parallel conversions `[1-16]`, Enter = 8

### Saved configurations (presets)

Every source directory can hold **multiple named presets** plus a last-used
marker, stored in `config.json`. When a folder already has saved configs you
get:

```
Saved configurations for this folder:
  1* AAC 576k          (last used)
  2  FDK VBR5
  n  create a new configuration
  d  delete a saved configuration
Choice [1-2/n/d], Enter = 1:
```

- **Enter / preset number** — run with that configuration (the starred one is
  the last used and is the default).
- **n** — full settings flow; afterwards you're asked to save it under a name
  (suggested from encoder/bitrate, e.g. `AAC 576k`; duplicates ask before
  overwriting). Declining keeps the settings for this run only.
- **d** — delete a preset; the last-used marker retargets automatically.

Configs saved by older versions migrate transparently: an existing flat
config appears as a single preset named `Default`.

Every write rotates a backup into `history/config-backups/`.

### Embedded artwork

Each preset stores `artwork_max_dimension` (default **1200 px**, including
older presets). When creating a preset with metadata copying enabled, enter
the maximum length of the artwork's longest side. Images above that limit
are resized proportionally; smaller images are never upscaled or cropped.
Create a new preset to choose a different limit for an existing source folder.

- Apply EXIF orientation before measuring or resizing.
- Preserve JPEG bytes when no resizing, orientation correction, or colour
  conversion is needed. Necessary JPEG re-encoding uses **90% quality** with
  optimised Huffman tables and progressive encoding.
- PNGs with an alpha channel or transparency declaration remain lossless
  PNGs, even if all pixels are opaque, recompressed with maximum zlib
  optimisation. PNGs without alpha become JPEG at 90%.
- Honour embedded ICC profiles when converting to RGB/sRGB. Untagged images
  are assumed to use sRGB; newly encoded artwork embeds an sRGB profile.
- Process only the cover embedded into the output M4A; never modify source
  audio or source images. If processing fails, warn and retain the original
  artwork rather than failing the metadata copy.

Existing output files are still skipped: the artwork setting applies to newly
converted outputs, not previously exported M4As.

## Pre-flight skip & progress

Output paths are scanned before any work; already-converted files are skipped
with `N of M already present — K to process.` During conversion an aggregate
progress bar driven by real FFmpeg positions fills alongside per-song bars;
finished lines print above them:

```
[#########################-]  93%  5/6
[1/6] 03 Teri Bindiya Re.flac ... Converted ... Metadata OK ... Lyrics OK
```

## TagRules.txt

Clean tag values during copy (applies inside M4A and to album folder names):

```
Album: [" (Original Motion Picture Soundtrack)"]   # remove substring
Artist: ["feat.", "ft."]                            # replace substring
Comment: []                                         # drop the tag entirely
```

One rule per line, `Field: ["search"]` or `Field: ["search", "replace"]`;
`Field: []` drops the whole tag from converted files (e.g. `Comment: []`);
`#` starts a comment.

## Portability notes

- Everything anchors to `paths.py` — copy the project folder anywhere with
  Python installed and run `python audionirvana.py`.
- Windows-specific affordances degrade gracefully elsewhere: the `q`
  cancel hotkey and per-file FFmpeg windows are Windows-only (Ctrl+C still
  cancels cleanly on other systems).
