/* AudioNirvana UI prototype — Home + Convert wizard views */

const STEPS = [
  { key: 'source', label: 'Source' },
  { key: 'files', label: 'Files' },
  { key: 'preset', label: 'Preset' },
  { key: 'settings', label: 'Settings' },
  { key: 'review', label: 'Review' },
];

/* ---------- Shared cards ---------- */
function presetCard(p) {
  const f = folderById(p.folderId);
  const s = withBase(p.settings);
  return `
    <article class="pcard">
      <div class="pcard-cover">
        ${tile(f, 100)}
        <button class="fab" data-action="use-preset" data-id="${p.id}" title="Open in Convert with this preset" aria-label="Convert with preset ${esc(p.name)}">${icon('play')}</button>
      </div>
      <div class="pcard-body">
        <div class="pcard-title">${esc(p.name)}${p.lastUsed ? `<span class="star-pill">${icon('star')} Last used</span>` : ''}</div>
        <div class="pcard-sub">${esc(f.name)} · ${esc(encoderSummary(s))}</div>
        <div class="pcard-chips">
          <span class="mini-chip">${icon('folder')} ${esc(OUTPUT_LABELS[s.output_mode])}</span>
          ${s.copy_meta ? `<span class="mini-chip">${icon('image')} ${s.artwork_max_dimension}px</span>` : ''}
          ${s.copy_lyrics ? `<span class="mini-chip">${icon('lyrics')} Lyrics</span>` : ''}
          <span class="mini-chip">${icon('sliders')} ${s.max_workers} workers</span>
        </div>
      </div>
    </article>`;
}

function runStatus(r) {
  if (r.cancelled) return { cls: 'warn', txt: 'Cancelled' };
  if (r.failed) return { cls: 'warn', txt: 'Completed with errors' };
  return { cls: 'ok', txt: 'Completed' };
}

function runRow(r) {
  const st = runStatus(r);
  const f = folderById(r.folderId);
  return `
    <div class="run-row">
      ${f ? tile(f, 40) : ''}
      <div class="run-main">
        <div class="run-title">
          <span>${esc(r.folderName)}</span>
          <span class="badge ${r.mode === 'directory' ? 'b-dir' : 'b-file'}">${r.mode === 'directory' ? 'Directory' : 'File'}</span>
          <span class="badge ${st.cls}">${st.txt}</span>
        </div>
        <div class="run-sub">${esc(r.whenLabel)} · ${r.total} selected${r.skipped ? ` · ${r.skipped} already present` : ''}</div>
      </div>
      <div class="run-stats">
        <span class="stat ok">${icon('check')} ${r.converted} converted</span>
        <span class="stat">${r.meta} metadata</span>
        <span class="stat">${r.lyrics} lyrics</span>
        <span class="stat ${r.failed ? 'bad' : ''}">${r.failed} failed</span>
      </div>
      <button class="icon-btn sm" data-action="view-log" data-id="${r.id}" title="View run log" aria-label="View log for ${esc(r.folderName)}">${icon('file')}</button>
    </div>`;
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/* ---------- Home ---------- */
function viewHome() {
  const recentFolders = FOLDERS.slice().sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, 4);
  const presets = PRESETS.slice().sort((a, b) => {
    const fa = folderById(a.folderId).lastUsedAt, fb = folderById(b.folderId).lastUsedAt;
    return fb - fa || Number(b.lastUsed) - Number(a.lastUsed);
  }).slice(0, 4);

  return `
  <div class="page">
    <header class="hero">
      <div class="eyebrow">Static prototype · mock data</div>
      <h1>${greeting()}</h1>
      <p class="hero-sub">Lossless audio → M4A, with metadata, artwork and synced lyrics. Pick up where you left off.</p>
    </header>

    <section class="section">
      <div class="quick-grid">
        <button class="quick quick-cta" data-action="new-export" data-mode="file">
          <span class="quick-ic">${icon('convert')}</span>
          <span class="quick-tx"><span class="quick-name">File Export</span><span class="quick-sub">Chosen files → one flat folder</span></span>
        </button>
        <button class="quick quick-cta alt" data-action="new-export" data-mode="directory">
          <span class="quick-ic">${icon('folder')}</span>
          <span class="quick-tx"><span class="quick-name">Directory Export</span><span class="quick-sub">Whole tree → mirrored or by album</span></span>
        </button>
        ${recentFolders.map((f) => `
          <button class="quick" data-action="quick-folder" data-id="${f.id}" title="${esc(f.path)}">
            ${tile(f, 52)}
            <span class="quick-tx"><span class="quick-name">${esc(f.name)}</span><span class="quick-sub">${f.files.length} audio · ${presetsFor(f.id).length} preset${presetsFor(f.id).length === 1 ? '' : 's'}</span></span>
          </button>`).join('')}
      </div>
    </section>

    <section class="section">
      <div class="sec-head"><h2>Jump back in</h2><span class="sec-sub">Saved presets, grouped per folder — hover a cover to convert</span></div>
      <div class="card-grid">${presets.map(presetCard).join('')}</div>
    </section>

    <section class="section">
      <div class="sec-head"><h2>Recent runs</h2><button class="link-btn" data-action="go" data-view="history">Show all</button></div>
      <div class="run-list plain">${RUNS.slice(0, 3).map(runRow).join('')}</div>
    </section>
  </div>`;
}

/* ---------- Convert ---------- */
function stepIndex(key) { return STEPS.findIndex((s) => s.key === key); }
function stepReachable(key) {
  const i = stepIndex(key);
  if (i <= 0) return true;
  const c = state.convert;
  const folder = currentFolder();
  if (!folder || !c.scanned || c.scanning || c.scanError) return i === 1 ? false : false;
  if (i >= 2 && c.mode === 'file' && c.selected.size === 0) return false;
  return true;
}

function stepperHTML() {
  const c = state.convert;
  const idx = stepIndex(c.step);
  return `<ol class="stepper">${STEPS.map((s, i) => {
    const active = i === idx;
    const done = i < idx;
    const disabled = !stepReachable(s.key) && !active;
    return `<li class="step-item">
      <button class="step-btn ${active ? 'active' : ''} ${done ? 'done' : ''}" data-action="goto-step" data-step="${s.key}" ${disabled ? 'disabled' : ''} ${active ? 'aria-current="step"' : ''}>
        <span class="step-num">${done ? icon('check') : i + 1}</span><span>${s.label}</span>
      </button>
      <span class="step-sep"></span>
    </li>`;
  }).join('')}</ol>`;
}

function viewConvert() {
  const c = state.convert;
  const hint = c.mode === 'file'
    ? 'Chosen files are converted into one flat output folder.'
    : 'Every supported file under the source folder is converted — mirrored, or grouped by album.';
  return `
  <div class="page">
    <header class="page-head convert-head">
      <div><h1>Convert</h1><p class="sub">Pick a source, choose files, load or tune settings, then review before starting.</p></div>
      <div class="seg" role="group" aria-label="Export mode">
        <button class="${c.mode === 'file' ? 'active' : ''}" data-action="set-mode" data-mode="file">File Export</button>
        <button class="${c.mode === 'directory' ? 'active' : ''}" data-action="set-mode" data-mode="directory">Directory Export</button>
      </div>
    </header>
    <div class="mode-hint">${hint}</div>
    ${stepperHTML()}
    <div class="step-panel">${stepHTML()}</div>
  </div>`;
}

function stepHTML() {
  switch (state.convert.step) {
    case 'source': return stepSource();
    case 'files': return stepFiles();
    case 'preset': return stepPreset();
    case 'settings': return stepSettings();
    default: return stepReview();
  }
}

function stepFooter({ nextLabel = 'Continue', note = '', nextDisabled = false, hideNext = false } = {}) {
  return `
    <div class="step-foot">
      <button class="btn btn-ghost btn-sm" data-action="prev-step">Back</button>
      <span class="foot-note" style="flex:1">${note}</span>
      ${hideNext ? '' : `<button class="btn btn-accent" data-action="next-step" ${nextDisabled ? 'disabled' : ''}>${esc(nextLabel)}</button>`}
    </div>`;
}

/* ----- Step 1: Source ----- */
function stepSource() {
  const c = state.convert;
  const folder = currentFolder();
  let body;
  if (folder) {
    const groups = collisionGroups(folder);
    body = `
      <div class="scan-card">
        ${tile(folder, 64)}
        <div class="scan-main">
          <div class="scan-name">${esc(folder.name)} <span class="badge ${c.mode === 'directory' ? 'b-dir' : 'b-file'}">${c.mode === 'directory' ? 'Directory Export' : 'File Export'}</span></div>
          <div class="scan-path">${esc(folder.path)}</div>
          <div class="scan-chips">
            ${c.scanning ? `<span class="stat info"><span class="spinner"></span> Scanning folder…</span>` : `
              <span class="stat ok">${icon('check')} ${folder.files.length} audio files</span>
              <span class="stat">${lrcCount(folder)} .lrc files</span>
              ${c.mode === 'directory' ? `<span class="stat">${folderCount(folder)} folder${folderCount(folder) === 1 ? '' : 's'}</span>` : ''}
              ${c.mode === 'file' && groups.length ? `<span class="stat violet">${groups.length} duplicate-name group${groups.length === 1 ? '' : 's'}</span>` : ''}`}
          </div>
        </div>
        <button class="btn btn-soft btn-sm" data-action="change-folder">Change folder</button>
      </div>
      ${!c.scanning && !c.scanError && c.mode === 'file' && groups.length ? `<div class="scan-note">${icon('info')}<div>Duplicate names found (${groups.map((g) => `<code>${esc(g[0].name.replace(/\.[^.]+$/, ''))}</code>`).join(', ')}). In the next step you choose which variant(s) to convert — colliding files keep their source extension in the output name.</div></div>` : ''}
      ${!c.scanning && !c.scanError && c.mode === 'directory' ? `<div class="scan-note">${icon('info')}<div>Directory Export converts every supported file in the tree. Review the list in the next step and pick the folder layout under Settings.</div></div>` : ''}
      ${c.scanError ? `<div class="error-card">${icon('alert')}<div><strong>No supported audio files found</strong>No .flac, .wav, or ALAC .m4a files were found in that folder tree. Try another folder.</div></div>` : ''}`;
  } else {
    body = `
      <div class="source-list">
        ${FOLDERS.slice().sort((a, b) => b.lastUsedAt - a.lastUsedAt).map((f) => `
          <button class="source-item" data-action="pick-folder" data-id="${f.id}">
            ${tile(f, 44)}
            <span class="source-tx">
              <span class="source-name">${esc(f.name)}${presetsFor(f.id).some((p) => p.lastUsed) ? `<span class="star-pill">${icon('star')} Last used</span>` : ''}</span>
              <span class="source-path">${esc(f.path)}</span>
              <span class="source-meta">${f.files.length} audio · ${lrcCount(f)} .lrc · ${presetsFor(f.id).length} preset${presetsFor(f.id).length === 1 ? '' : 's'}</span>
            </span>
            <span class="radio-dot"></span>
          </button>`).join('')}
      </div>
      <div class="custom-path">
        <input class="field" id="customPathInput" type="text" placeholder="Or type another folder path, e.g. C:\\Music\\New Album" value="${esc(c.customPath)}" spellcheck="false" autocomplete="off">
        <button class="btn btn-soft" data-action="use-custom-path">Use this folder</button>
      </div>
      ${c.customPathError ? `<div class="error-card">${icon('alert')}<div><strong>No supported audio files found</strong>No supported files were found in <code>${esc(c.customPathError)}</code>. The prototype only ships sample files for the listed folders.</div></div>` : ''}`;
  }
  const canNext = !!folder && c.scanned && !c.scanning && !c.scanError;
  const note = folder
    ? (c.scanning ? 'Scanning…' : canNext ? 'Scan complete — continue to pick files.' : 'Choose a folder to continue.')
    : 'Select a folder above to scan it.';
  return `
    <div class="step-top"><div><h2>Choose a source folder</h2><p>${c.mode === 'directory' ? 'The whole folder tree becomes the source.' : 'Discover .flac, .wav and ALAC .m4a files, then choose which ones to convert.'}</p></div></div>
    ${body}
    ${stepFooter({ nextDisabled: !canNext, note })}`;
}

/* ----- Step 2: Files ----- */
function outputNameFor(f) {
  const stem = f.name.replace(/\.[^.]+$/, '');
  return f.format === 'ALAC' ? `${stem}.alac.m4a` : `${f.name}.m4a`;
}

function stepFiles() {
  const c = state.convert;
  const folder = currentFolder();
  if (!folder) {
    return `<div class="step-top"><div><h2>Files</h2></div></div><div class="empty-inline">No source folder selected yet. Go back to the Source step first.</div>${stepFooter({ nextDisabled: true, note: 'Choose a source folder first.' })}`;
  }
  if (c.scanning || !c.scanned) {
    return `<div class="step-top"><div><h2>Files</h2></div></div>
      <div class="scan-card">${tile(folder, 64)}<div class="scan-main"><div class="scan-name">${esc(folder.name)}</div><div class="scan-path">${esc(folder.path)}</div><div class="scan-chips"><span class="stat info"><span class="spinner"></span> Scanning folder…</span></div></div></div>`;
  }

  if (c.mode === 'directory') {
    const rows = folder.files.map((f, i) => {
      const exists = state.existing.has(f.id);
      return `<div class="track dir">
        <span class="ro" title="Included automatically">${icon('check')}</span>
        <span class="t-name"><span class="fmt fmt-${f.format}">${f.format}</span><span class="nm">${esc(f.name)}</span>${exists ? `<span class="exists-tag">already present</span>` : ''}</span>
        <span class="t-loc">${esc(f.rel || '—')}</span>
        <span class="dur">${f.dur}</span>
      </div>`;
    }).join('');
    const existsCount = folder.files.filter((f) => state.existing.has(f.id)).length;
    return `
      <div class="step-top">
        <div><h2>Files to convert</h2><p>Directory Export converts every supported file in the tree — there is nothing to pick here. Already-converted outputs are detected in pre-flight and skipped.</p></div>
        <span class="badge b-dir">Directory Export</span>
      </div>
      <div class="files-toolbar"><span class="count" style="margin-left:0">${folder.files.length} audio files across ${folderCount(folder)} folder${folderCount(folder) === 1 ? '' : 's'}${existsCount ? ` · ${existsCount} already present` : ''}</span></div>
      <div class="files-head dir"><span></span><span>Title</span><span>Folder</span><span class="dur">Time</span></div>
      ${rows}
      ${stepFooter({ note: `All ${folder.files.length} files will be processed. Continue to choose a preset.` })}`;
  }

  const sel = c.selected;
  const chosen = folder.files.filter((f) => sel.has(f.id));
  const existsCount = chosen.filter((f) => state.existing.has(f.id)).length;
  const stems = collisionStems(folder);
  const noted = new Set();
  let rows = '';
  folder.files.forEach((f, i) => {
    const k = stemOf(f.name);
    const inGroup = stems.has(k);
    const exists = state.existing.has(f.id);
    const on = sel.has(f.id);
    if (inGroup && !noted.has(k)) {
      noted.add(k);
      const grp = folder.files.filter((x) => stemOf(x.name) === k);
      rows += `<div class="group-note">${icon('copy')}<div><b>Duplicate name — ${grp.length} variants.</b> Pick one, or both — colliding files keep their source extension: ${grp.map((x) => `<code>${esc(x.name)}</code> → <code>${esc(outputNameFor(x))}</code>`).join(' &nbsp;·&nbsp; ')}</div></div>`;
    }
    rows += `<label class="track ${on ? '' : 'off'}">
      <input class="chk" type="checkbox" data-file-id="${f.id}" ${on ? 'checked' : ''} aria-label="Select ${esc(f.name)}">
      <span class="num">${i + 1}</span>
      <span class="t-name"><span class="fmt fmt-${f.format}">${f.format}</span><span class="nm">${esc(f.name)}</span>${exists ? `<span class="exists-tag">already present</span>` : ''}</span>
      <span class="t-loc">${esc(f.rel || '—')}</span>
      <span class="dur">${f.dur}</span>
    </label>`;
  });
  const nextDisabled = chosen.length === 0;
  return `
    <div class="step-top">
      <div><h2>Choose files</h2><p>Pick the songs to convert. Songs that already have an output file are marked and skipped in pre-flight. Empty selection converts nothing.</p></div>
      <span class="badge b-file">File Export</span>
    </div>
    <div class="files-toolbar">
      <button class="btn btn-soft btn-sm" data-action="select-all">Select all</button>
      <button class="btn btn-ghost btn-sm" data-action="clear-selection">Clear</button>
      <span class="count">${chosen.length} of ${folder.files.length} selected${existsCount ? ` · ${existsCount} already present` : ''}</span>
    </div>
    <div class="files-head"><span></span><span>#</span><span>Title</span><span>Location</span><span class="dur">Time</span></div>
    ${rows}
    ${stepFooter({ nextDisabled, note: nextDisabled ? 'Select at least one file to continue.' : `${chosen.length} file${chosen.length === 1 ? '' : 's'} selected. Continue to choose a preset.` })}`;
}

/* ----- Step 3: Preset ----- */
function stepPreset() {
  const c = state.convert;
  const folder = currentFolder();
  if (!folder) {
    return `<div class="step-top"><div><h2>Preset</h2></div></div><div class="empty-inline">No source folder selected yet.</div>${stepFooter({ nextDisabled: true, note: 'Choose a source folder first.' })}`;
  }
  const list = presetsFor(folder.id).slice().sort((a, b) => Number(b.lastUsed) - Number(a.lastUsed));
  const cards = list.map((p) => {
    const s = withBase(p.settings);
    const active = c.presetId === p.id;
    return `
      <div class="pchoice ${active ? 'active' : ''}" data-action="pick-preset" data-id="${p.id}" role="button" tabindex="0">
        <button class="icon-btn sm danger pchoice-del" data-action="delete-preset" data-id="${p.id}" title="Delete preset" aria-label="Delete preset ${esc(p.name)}">${icon('trash')}</button>
        <div class="pchoice-head"><span class="pchoice-name">${esc(p.name)}</span>${p.lastUsed ? `<span class="star-pill">${icon('star')} Last used</span>` : ''}</div>
        <div class="pchoice-desc">${esc(ENCODERS[s.encoder].name)} · ${esc(qualityLabel(s))}</div>
        <div class="pchoice-desc">Output: ${esc(OUTPUT_LABELS[s.output_mode])} · ${s.copy_meta ? `metadata, artwork ≤ ${s.artwork_max_dimension}px` : 'no metadata'} · ${s.copy_lyrics ? 'lyrics' : 'no lyrics'}</div>
        <div class="pcard-chips">
          <span class="mini-chip">${icon('sliders')} ${s.max_workers} workers</span>
          <span class="mini-chip">${icon('folder')} ${esc(OUTPUT_LABELS[s.output_mode])}</span>
        </div>
        <span class="radio-dot"></span>
      </div>`;
  }).join('');
  const banner = c.presetId
    ? `${icon('info')}<div><b>Pre-filled from preset “${esc((PRESETS.find((p) => p.id === c.presetId) || {}).name || '')}”.</b> You can tweak anything in Settings for this run. Choose <b>New preset</b> to start from defaults instead.</div>`
    : `${icon('info')}<div><b>New settings.</b> Starting from defaults (metadata + lyrics on, ${state.settings.workers} workers). You can save them under a name at the bottom of the Settings step.</div>`;
  return `
    <div class="step-top"><div><h2>Load a saved preset</h2><p>Presets are named bundles of conversion settings attached to <b>${esc(folder.name)}</b>. The starred preset is the last used and is loaded by default.</p></div><span class="badge b-muted">${list.length} saved for this folder</span></div>
    <div class="preset-choice-grid">
      ${cards}
      <button class="pchoice pchoice-new ${c.presetId === null ? 'active' : ''}" data-action="pick-preset" data-id="new">
        ${icon('plus','ic-lg')}<span>New preset</span>
        <span style="font-weight:500;font-size:12px;color:var(--muted)">Start from defaults, tune everything yourself</span>
      </button>
    </div>
    <div class="preset-banner" style="margin-top:16px">${banner}</div>
    ${stepFooter({ note: 'Presets can also be created, duplicated and deleted from the Presets page.' })}`;
}

/* ----- Step 4: Settings ----- */
function presetNameHintHTML(folder, c) {
  const name = (c.presetName || '').trim();
  if (!c.saveAsPreset) return '';
  if (!name) return `${icon('alert')} Enter a name, or turn saving off.`;
  const dup = presetsFor(folder.id).find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (dup && dup.id === c.presetId) return `${icon('check')} Updates the existing preset “${esc(dup.name)}” when the batch starts.`;
  if (dup) return `${icon('alert')} “${esc(dup.name)}” already exists for this folder — it will be overwritten.`;
  return `${icon('check')} New preset “${esc(name)}” will be created for ${esc(folder.name)}.`;
}

function stepSettings() {
  const c = state.convert;
  const folder = currentFolder();
  const s = c.settings;
  if (!folder) {
    return `<div class="step-top"><div><h2>Settings</h2></div></div><div class="empty-inline">No source folder selected yet.</div>${stepFooter({ nextDisabled: true, note: 'Choose a source folder first.' })}`;
  }
  const preset = c.presetId ? PRESETS.find((p) => p.id === c.presetId) : null;
  const isCustomBitrate = !STD_BITRATES.includes(s.bitrate);
  const customNum = isCustomBitrate ? s.bitrate.replace(/k$/i, '') : '';

  const banner = preset
    ? `${icon('info')}<div>Loaded from preset <b>“${esc(preset.name)}”</b>. Changes below apply to this run only unless you save them as a preset${c.saveAsPreset ? '' : ' (saving is currently off)'}.</div>`
    : `${icon('info')}<div>New settings starting from defaults — not linked to a preset yet.${c.saveAsPreset ? '' : ' Preset saving is currently off.'}</div>`;

  const outputCard = `
    <div class="set-card wide">
      <div class="set-title">${icon('folder')} Output location</div>
      <div class="option-grid">
        ${[['1', 'Music folder', '…\\Music\\AudioNirvana'], ['2', 'Next to source', '…\\source\\AudioNirvana'], ['3', 'Custom folder', 'Saved with the preset'], ['4', 'Ask each run', 'Prompted at convert time']].map(([v, t, d]) =>
          `<button class="opt ${s.output_mode === v ? 'active' : ''}" data-action="set-setting" data-key="output_mode" data-value="${v}"><b>${t}</b><span>${esc(d)}</span></button>`).join('')}
      </div>
      ${s.output_mode === '3' ? `<div class="set-sub"><div class="set-sub-label">Custom output folder</div><input class="field" type="text" data-bind="output_path" value="${esc(s.output_path)}" placeholder="D:\\Converted\\M4A" spellcheck="false" aria-label="Custom output folder"></div>` : ''}
    </div>`;

  const metaCard = `
    <div class="set-card">
      <div class="set-title">${icon('image')} Metadata &amp; artwork</div>
      <div class="set-row">
        <div><div class="set-label">Copy tags and artwork</div><div class="set-help">Copies FLAC tags and the embedded cover into the M4A.</div></div>
        <button class="switch ${s.copy_meta ? 'on' : ''}" data-action="toggle-setting" data-key="copy_meta" role="switch" aria-checked="${s.copy_meta}" aria-label="Copy tags and artwork"></button>
      </div>
      ${s.copy_meta ? `<div class="set-sub">
        <div class="set-sub-label">Maximum artwork dimension (px)</div>
        <div class="set-inline"><input class="field" type="number" min="100" max="6000" step="50" data-bind="artwork_max_dimension" value="${s.artwork_max_dimension}" style="width:120px" aria-label="Maximum artwork dimension in pixels"><span class="set-help">Default 1200. Images above the limit are resized proportionally; smaller ones are never upscaled or cropped.</span></div>
      </div>` : ''}
    </div>`;

  const lyricsCard = `
    <div class="set-card">
      <div class="set-title">${icon('lyrics')} Lyrics</div>
      <div class="set-row">
        <div><div class="set-label">Embed synced .lrc lyrics</div><div class="set-help">Matches <code>.lrc</code> files by song name and embeds them into the M4A.</div></div>
        <button class="switch ${s.copy_lyrics ? 'on' : ''}" data-action="toggle-setting" data-key="copy_lyrics" role="switch" aria-checked="${s.copy_lyrics}" aria-label="Embed synced lyrics"></button>
      </div>
      <div class="set-sub"><div class="set-help">Songs without a matching .lrc still convert normally — they just get no lyrics.</div></div>
    </div>`;

  const layoutCard = c.mode === 'directory' ? `
    <div class="set-card">
      <div class="set-title">${icon('folder')} Folder layout</div>
      <div class="option-grid">
        <button class="opt ${s.hierarchy_mode === '1' ? 'active' : ''}" data-action="set-setting" data-key="hierarchy_mode" data-value="1"><b>Mirror source</b><span>Artist\\Album\\Song.m4a</span></button>
        <button class="opt ${s.hierarchy_mode === '2' ? 'active' : ''}" data-action="set-setting" data-key="hierarchy_mode" data-value="2"><b>Album from tags</b><span>Album (Year)\\Song.m4a</span></button>
      </div>
      <div class="set-help" style="margin-top:8px">Missing album tags land in <code>Unknown Album</code>; names are sanitised for filesystem safety.</div>
    </div>` : '';

  const encoderCard = `
    <div class="set-card wide">
      <div class="set-title">${icon('cpu')} Encoder &amp; quality</div>
      <div class="enc-grid">
        ${['1', '2', '3'].map((k) => `<button class="opt ${s.encoder === k ? 'active' : ''}" data-action="set-setting" data-key="encoder" data-value="${k}"><b>${esc(ENCODERS[k].name)}</b><span>${esc(ENCODERS[k].desc)}</span></button>`).join('')}
      </div>
      <div class="set-sub">
        <div class="set-sub-label">${s.encoder === '3' ? 'VBR quality — approximate stereo bitrates' : 'Bitrate — higher keeps more detail, larger files'}</div>
        ${s.encoder === '3' ? `
          <div class="vbr-list">
            ${['1', '2', '3', '4', '5'].map((q) => `<button class="vbr-opt ${s.vbr_mode === q ? 'active' : ''}" data-action="set-setting" data-key="vbr_mode" data-value="${q}"><b>${q}</b><span class="rng">${VBR_RANGES[q].rng}</span><span class="note">${VBR_RANGES[q].note}</span><span class="chkmark">${icon('check', 'ic-sm')}</span></button>`).join('')}
          </div>` : `
          <div class="chips-row">
            ${[['256k', '256 kbps', 'transparent, compact'], ['340k', '340 kbps', 'very high'], ['576k', '576 kbps', 'near-lossless · default']].map(([v, t, d]) =>
              `<button class="chip-btn ${s.bitrate === v ? 'active' : ''}" data-action="set-setting" data-key="bitrate" data-value="${v}">${t} <small>${d}</small></button>`).join('')}
            <button class="chip-btn ${isCustomBitrate ? 'active' : ''}" data-action="set-bitrate-custom">Custom</button>
          </div>
          ${isCustomBitrate ? `<div class="set-inline" style="margin-top:10px"><input class="field" id="customBitrateInput" type="number" min="32" max="1000" step="4" value="${esc(customNum)}" style="width:120px" aria-label="Custom bitrate in kbps"><span class="set-help">kbps · 32–1000</span></div>` : ''}`}
      </div>
    </div>`;

  const perfCard = `
    <div class="set-card">
      <div class="set-title">${icon('sliders')} Performance</div>
      <div class="set-row">
        <div><div class="set-label">Show FFmpeg window per file</div><div class="set-help">Debugging only — Windows only.</div></div>
        <button class="switch ${s.show_window ? 'on' : ''}" data-action="toggle-setting" data-key="show_window" role="switch" aria-checked="${s.show_window}" aria-label="Show FFmpeg window per file"></button>
      </div>
      <div class="set-sub">
        <div class="set-sub-label">Parallel conversions</div>
        <div class="range-row"><input class="range" type="range" min="1" max="16" step="1" value="${s.max_workers}" data-bind="max_workers" aria-label="Parallel conversions"><span class="range-out" id="workersOut">${s.max_workers}</span></div>
        <div class="set-help" style="margin-top:6px">How many songs convert simultaneously. 8 suits most PCs.</div>
      </div>
    </div>`;

  const saveCard = `
    <div class="save-preset-card">
      <div class="set-row" style="border:0;padding:0;margin:0">
        <div><div class="set-label">Save these settings as a preset for ${esc(folder.name)}</div><div class="set-help">Presets live per source folder in <code>config.json</code>. A saved preset becomes the folder's last-used.</div></div>
        <button class="switch ${c.saveAsPreset ? 'on' : ''}" data-action="toggle-setting" data-key="saveAsPreset" role="switch" aria-checked="${c.saveAsPreset}" aria-label="Save as preset"></button>
      </div>
      ${c.saveAsPreset ? `
        <div class="save-preset-line">
          <input class="field" id="presetNameInput" type="text" value="${esc(c.presetName)}" placeholder="Preset name" spellcheck="false" autocomplete="off" aria-label="Preset name">
          <span class="hint-line ${(presetsFor(folder.id).some((p) => p.name.toLowerCase() === (c.presetName || '').trim().toLowerCase() && p.id !== c.presetId)) ? 'warn' : 'ok'}" id="presetNameHint">${presetNameHintHTML(folder, c)}</span>
        </div>` : '<div class="hint-line">Preset saving is off — settings apply to this run only.</div>'}
    </div>`;

  return `
    <div class="step-top"><div><h2>Conversion settings</h2><p>Everything the console version asks as numbered prompts, in one place. Nothing runs until you press Convert on the Review step.</p></div></div>
    <div class="preset-banner">${banner}</div>
    <div class="set-grid">
      ${outputCard}
      ${metaCard}
      ${lyricsCard}
      ${layoutCard}
      ${encoderCard}
      ${perfCard}
    </div>
    ${saveCard}
    ${stepFooter({ nextLabel: 'Review', note: 'Next: review the plan and pre-flight scan.' })}`;
}

/* ----- Step 5: Review ----- */
function stepReview() {
  const c = state.convert;
  const folder = currentFolder();
  const s = c.settings;
  if (!folder) {
    return `<div class="step-top"><div><h2>Review</h2></div></div><div class="empty-inline">No source folder selected yet.</div>${stepFooter({ hideNext: true, note: 'Choose a source folder first.' })}`;
  }
  const pf = preflight();
  const chosen = chosenFiles(folder, c.mode, c.selected);
  const preset = c.presetId ? PRESETS.find((p) => p.id === c.presetId) : null;
  const out = outputPreview(folder, s, c.mode);
  const running = !!(state.job && state.job.status === 'running');
  const trimmedName = (c.presetName || '').trim();
  const presetMain = preset ? preset.name : (c.saveAsPreset && trimmedName ? trimmedName : 'Unsaved settings');
  let presetSub;
  if (c.saveAsPreset && trimmedName) {
    presetSub = (preset && preset.name.toLowerCase() === trimmedName.toLowerCase())
      ? 'Existing preset — updated when the batch starts.'
      : `New preset “${trimmedName}” — created when the batch starts.`;
  } else {
    presetSub = preset ? 'Loaded preset — your edits apply to this run only.' : 'Run-only settings — not saved as a preset.';
  }
  const edit = (step) => `<button class="edit-link" data-action="goto-step" data-step="${step}">Edit</button>`;

  const cards = [
    { label: 'Source', icon: 'folder', main: `<span class="fmt" style="background:rgba(255,255,255,.1);color:#fff;padding:2px 6px">${c.mode === 'directory' ? 'Directory' : 'File'}</span> ${esc(folder.name)}`, sub: esc(folder.path), step: 'source' },
    { label: 'Files', icon: 'convert', main: c.mode === 'directory' ? `All ${folder.files.length} files in the tree` : `${chosen.length} of ${folder.files.length} selected`, sub: `${pf.existing.length} already present · ${pf.pending.length} to process`, step: 'files' },
    { label: 'Preset', icon: 'star', main: esc(presetMain), sub: esc(presetSub), step: 'preset' },
    { label: 'Output folder', icon: 'folder', main: esc(out.path), sub: `${esc(out.note)} · ${esc(out.layout)}`, step: 'settings' },
    { label: 'Encoder & quality', icon: 'cpu', main: esc(ENCODERS[s.encoder].name), sub: esc(qualityLabel(s)), step: 'settings' },
    { label: 'Metadata & artwork', icon: 'image', main: s.copy_meta ? `On · artwork ≤ ${s.artwork_max_dimension}px` : 'Off', sub: s.copy_meta ? 'Tags copied; artwork resized proportionally, never upscaled.' : 'Tags and artwork are not copied.', step: 'settings' },
    { label: 'Lyrics', icon: 'lyrics', main: s.copy_lyrics ? 'Embed synced .lrc lyrics' : 'Off', sub: s.copy_lyrics ? `${chosen.filter((f) => f.lrc).length} of ${chosen.length} selected file${chosen.length === 1 ? '' : 's'} have a matching .lrc` : 'No lyrics are embedded.', step: 'settings' },
    c.mode === 'directory'
      ? { label: 'Folder layout', icon: 'folder', main: s.hierarchy_mode === '2' ? 'One folder per album (from tags)' : 'Mirror source folders', sub: s.hierarchy_mode === '2' ? 'Album (Year)\\Song.m4a · missing tags → Unknown Album' : 'Artist\\Album\\Song.m4a', step: 'settings' }
      : { label: 'Performance', icon: 'sliders', main: `${s.max_workers} parallel conversion${s.max_workers === 1 ? '' : 's'}`, sub: `FFmpeg window per file: ${s.show_window ? 'shown' : 'hidden'}`, step: 'settings' },
  ];

  const cardsHTML = cards.map((x) => `
    <div class="sum-card">
      <div class="sum-label">${icon(x.icon)} ${x.label} ${edit(x.step)}</div>
      <div class="sum-main">${x.main}</div>
      <div class="sum-sub">${x.sub}</div>
    </div>`).join('');

  let pfClass = 'preflight-card', pfHTML = '';
  const canStart = !running && pf.total > 0 && pf.pending.length > 0;
  if (running) {
    const j = state.job;
    pfHTML = `
      <div class="preflight-title"><span class="spinner"></span> A batch is running…</div>
      <div class="preflight-sub">${esc(j.folderName)} · ${j.items.filter((i) => i.state === 'done' || i.state === 'failed').length} of ${j.total} finished. Watch it in the dock below — you can start another batch when it ends.</div>`;
  } else if (pf.total === 0) {
    pfClass += ' idle';
    pfHTML = `<div class="preflight-title">${icon('alert')} No files selected</div><div class="preflight-sub">Go back to the Files step and pick at least one song.</div>`;
  } else if (pf.pending.length === 0) {
    pfHTML = `
      <div class="preflight-title">${icon('info')} ${pf.existing.length} of ${pf.total} already present — nothing to process.</div>
      <div class="preflight-sub">Every selected file already has an output at the output folder, so there is nothing new to convert. Pick different files, choose another folder, or remove existing outputs outside the app.</div>
      <div class="preflight-files">${pf.existing.map((f) => `<span class="pf-file skip" title="Output already exists">${esc(f.name)}</span>`).join('')}</div>`;
  } else {
    pfClass += ' ready';
    pfHTML = `
      <div class="preflight-title">${icon('check')} ${pf.total - pf.pending.length} of ${pf.total} already present — ${pf.pending.length} to process.</div>
      <div class="preflight-sub">Pre-flight compares planned output names against the output folder before any work starts. Colliding names get their source extension (<code>Audio.wav.m4a</code>, ALAC <code>TestAudio1.alac.m4a</code>).</div>
      <div class="preflight-files">
        ${pf.existing.map((f) => `<span class="pf-file skip" title="Output already exists — skipped">${esc(f.name)}</span>`).join('')}
        ${pf.pending.map((f) => `<span class="pf-file ${f.fail ? 'fail' : ''}" title="${f.fail ? 'Mock: this file fails during conversion' : (f.lrc ? 'Has a matching .lrc' : 'No .lrc')}">${esc(f.name)}</span>`).join('')}
      </div>`;
  }

  const btnLabel = running ? 'Batch running…' : (pf.pending.length ? `Convert ${pf.pending.length} file${pf.pending.length === 1 ? '' : 's'}` : 'Nothing to convert');
  const ctaNote = running
    ? 'Wait for the current batch to finish, or cancel it in the dock.'
    : (pf.pending.length ? 'The batch starts right away in the dock below. Cancel any time from there.' : (pf.total === 0 ? 'Select files on the Files step first.' : 'All selected files already exist — adjust the selection to run again.'));

  return `
    <div class="step-top"><div><h2>Review &amp; convert</h2><p>One last look before anything runs. Sources are never modified — outputs are written to the folder shown below.</p></div></div>
    <div class="sum-grid">${cardsHTML}</div>
    <div class="${pfClass}">${pfHTML}</div>
    <div class="review-cta">
      <button class="btn btn-accent btn-xl" data-action="start-convert" ${canStart ? '' : 'disabled'}>${icon('play')} ${esc(btnLabel)}</button>
      <div class="cta-note">${esc(ctaNote)}</div>
    </div>
    <div class="demo-note">${icon('info')}<div><b>Mock job:</b> each file simulates conversion for about 2 seconds with live stage pips (Convert → Metadata → Lyrics). Files marked “already present” are skipped in pre-flight. <code>08 Broken File.flac</code> in Telegram fails on purpose; lyrics are embedded only when a matching .lrc exists.</div></div>
    ${stepFooter({ hideNext: true, note: 'Outputs are written to the output folder; source files stay untouched.' })}`;
}
