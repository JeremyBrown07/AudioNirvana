/* AudioNirvana UI prototype — Presets, History, Tag Rules, Settings pages */

/* ---------- Presets page ---------- */
function presetPageCard(p) {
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
        <div class="pcard-sub">${esc(ENCODERS[s.encoder].name)} · ${esc(qualityLabel(s))}</div>
        <div class="pcard-chips">
          <span class="mini-chip">${icon('folder')} ${esc(OUTPUT_LABELS[s.output_mode])}</span>
          ${s.copy_meta ? `<span class="mini-chip">${icon('image')} ${s.artwork_max_dimension}px</span>` : '<span class="mini-chip">No metadata</span>'}
          ${s.copy_lyrics ? `<span class="mini-chip">${icon('lyrics')} Lyrics</span>` : '<span class="mini-chip">No lyrics</span>'}
          <span class="mini-chip">${icon('sliders')} ${s.max_workers} workers</span>
        </div>
      </div>
      <div class="pcard-actions">
        <button class="btn btn-tiny btn-soft" data-action="use-preset" data-id="${p.id}" title="Open in Convert with this preset">${icon('play')} Use preset</button>
        <button class="icon-btn sm" data-action="dup-preset" data-id="${p.id}" title="Duplicate preset" aria-label="Duplicate preset ${esc(p.name)}">${icon('copy')}</button>
        <button class="icon-btn sm danger" data-action="delete-preset" data-id="${p.id}" title="Delete preset" aria-label="Delete preset ${esc(p.name)}">${icon('trash')}</button>
      </div>
    </article>`;
}

function viewPresets() {
  const order = FOLDERS.slice().sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  const blocks = order.map((f) => {
    const list = presetsFor(f.id).slice().sort((a, b) => Number(b.lastUsed) - Number(a.lastUsed));
    return `
      <section class="folder-block">
        <div class="folder-block-head">
          ${tile(f, 44)}
          <div style="min-width:0">
            <div class="fb-name">${esc(f.name)} <span class="badge ${f.kind === 'directory' ? 'b-dir' : 'b-file'}">${f.kind === 'directory' ? 'Directory' : 'File'}</span></div>
            <div class="fb-path">${esc(f.path)}</div>
          </div>
          <span class="fb-count">${list.length} preset${list.length === 1 ? '' : 's'} · ${f.files.length} audio files</span>
        </div>
        <div class="card-grid">
          ${list.map(presetPageCard).join('')}
          <button class="new-card" data-action="new-preset-for" data-folder="${f.id}">
            ${icon('plus')}<span>New preset for ${esc(f.name)}</span><small>Opens Convert with default settings</small>
          </button>
        </div>
      </section>`;
  }).join('');
  return `
    <div class="page">
      <header class="page-head">
        <div><h1>Presets</h1><p class="sub">Named conversion settings bound to a source folder — like playlists for a library. Stored per folder in <code>audionirvana/config.json</code>; the starred one is the last used.</p></div>
      </header>
      <div class="page-pad">${blocks}</div>
    </div>`;
}

/* ---------- History page ---------- */
function runLogText(r) {
  const folder = folderById(r.folderId);
  const lines = [];
  const path = folder ? folder.path : r.folderName;
  lines.push(`[run ${r.id}] ${r.mode} export — ${path}`);
  lines.push(`found ${r.total} audio and ${r.lyrics} .lrc file(s)${r.mode === 'directory' ? ' across ' + Math.max(1, r.skipped) + ' folder(s)' : ''}`);
  if (r.skipped) lines.push(`  ${r.skipped} of ${r.total} already present — ${r.total - r.skipped} to process.`);
  const pending = Math.max(0, r.total - r.skipped);
  for (let i = 1; i <= r.converted; i++) {
    lines.push(`[${i}/${pending}] ... Converted ... Metadata OK${i <= r.lyrics ? ' ... Lyrics OK' : ''}`);
  }
  if (r.failed) {
    (r.failedNames.length ? r.failedNames : ['unknown file']).forEach((n) => lines.push(`[${r.failedNames.indexOf(n) + 1 + r.converted}/${pending}] ${n} ... FAILED (FFmpeg exited with code 1)`));
  }
  if (r.cancelled) lines.push('Cancelled by user.');
  lines.push(r.cancelled
    ? `Cancelled. Converted: ${r.converted}  Metadata: ${r.meta}  Lyrics: ${r.lyrics}  Failed: ${r.failed}`
    : `Done. Converted: ${r.converted}  Metadata: ${r.meta}  Lyrics: ${r.lyrics}  Failed: ${r.failed}`);
  return lines.join('\n');
}

function viewHistory() {
  const tab = state.histTab;
  let body;
  if (tab === 'runs') {
    body = RUNS.length
      ? `<div class="run-list">${RUNS.map(runRow).join('')}</div>`
      : '<div class="empty-inline">No runs yet — finish a batch from Convert and it shows up here.</div>';
  } else {
    body = `
      <div class="hist-note" style="margin:0 0 14px">${icon('info')}<div>Every write to <code>config.json</code> rotates a backup into <code>audionirvana\\history\\config-backups\\</code>. Restoring replaces the current config (the current one is backed up first).</div><button class="btn btn-ghost btn-sm" style="margin-left:auto" data-action="prune-backups">Prune old backups</button></div>
      <div class="run-list">
        ${BACKUPS.map((b) => `
          <div class="backup-row">
            ${icon('file')}
            <div class="backup-main"><div class="backup-name">${esc(b.name)}</div><div class="backup-sub">${esc(b.when)} · ${esc(b.size)}</div></div>
            <button class="btn btn-soft btn-sm" data-action="restore-backup" data-id="${b.id}">${icon('refresh', 'ic-sm')} Restore</button>
          </div>`).join('')}
      </div>`;
  }
  return `
    <div class="page">
      <header class="page-head"><div><h1>History</h1><p class="sub">Run logs under <code>audionirvana\\history\\</code> plus rotated config backups. New batches from this prototype appear here too — click the page icon on a run to see its log.</p></div></header>
      <div class="tabs" role="tablist">
        <button class="tab-btn ${tab === 'runs' ? 'active' : ''}" data-action="set-hist-tab" data-tab="runs">Runs (${RUNS.length})</button>
        <button class="tab-btn ${tab === 'backups' ? 'active' : ''}" data-action="set-hist-tab" data-tab="backups">Config backups (${BACKUPS.length})</button>
      </div>
      <div class="page-pad">${body}</div>
    </div>`;
}

/* ---------- Tag Rules page ---------- */
function viewRules() {
  const rows = state.rules.map((r, i) => `
    <div class="rule-row">
      <select class="field" data-rule="field" data-idx="${i}" aria-label="Tag field for rule ${i + 1}">
        ${RULE_FIELDS.map((f) => `<option ${r.field === f ? 'selected' : ''}>${f}</option>`).join('')}
      </select>
      <input class="field" type="text" data-rule="search" data-idx="${i}" value="${esc(r.search)}" placeholder="Search text, e.g. (Original Motion Picture Soundtrack)" spellcheck="false" aria-label="Search text">
      <input class="field" type="text" data-rule="replace" data-idx="${i}" value="${esc(r.replace)}" placeholder="Empty = remove match" spellcheck="false" aria-label="Replacement text">
      <button class="icon-btn sm danger" data-action="del-rule" data-idx="${i}" title="Remove rule" aria-label="Remove rule ${i + 1}">${icon('trash')}</button>
    </div>`).join('');

  return `
    <div class="page">
      <header class="page-head"><div><h1>Tag Rules</h1><p class="sub">Clean tag values while copying — applies inside the M4A tags and to album folder names. Backed by <code>audionirvana\\TagRules.txt</code>.</p></div></header>
      <div class="page-pad">
        <div class="step-panel" style="margin:0">
          <div class="rule-head"><span>Field</span><span>Search</span><span>Replace</span><span></span></div>
          <div class="rules-table" id="rulesTable">${rows || '<div class="empty-inline">No rules yet — add one below.</div>'}</div>
          <div class="rules-actions">
            <button class="btn btn-soft btn-sm" data-action="add-rule">${icon('plus', 'ic-sm')} Add rule</button>
            <span style="flex:1"></span>
            <button class="btn btn-ghost btn-sm" data-action="reset-rules" id="rulesResetBtn" ${state.rulesSaved ? 'disabled' : ''}>Reset</button>
            <button class="btn btn-accent btn-sm" data-action="save-rules" id="rulesSaveBtn" ${state.rulesSaved ? 'disabled' : ''}>${state.rulesSaved ? 'Saved' : `Save ${state.rules.length} rule${state.rules.length === 1 ? '' : 's'}`}</button>
          </div>
          <div class="set-sub">
            <div class="set-sub-label">TagRules.txt format</div>
            <div class="code-hint">Album: [" (Original Motion Picture Soundtrack)"]
Artist: ["feat.", "ft."]
Title: [" [Remastered]"]
# Field: ["search"] or ["search", "replace"] — empty replace removes the match</div>
            <div class="set-help" style="margin-top:10px">One rule per line, applied top to bottom. <code>#</code> starts a comment in the file. In this prototype, Save only confirms with a toast — nothing is written to disk.</div>
          </div>
        </div>
      </div>
    </div>`;
}

/* ---------- Settings page ---------- */
function viewSettings() {
  const st = state.settings;
  const env = st.env;
  const envRows = [
    ['Python', env.python], ['mutagen', env.mutagen], ['rich', env.rich], ['Pillow', env.pillow],
    ['System FFmpeg', env.sysffmpeg], ['Bundled FFmpeg-AAC', env.bundled], ['FDK-AAC encoder', env.fdk],
  ];
  return `
    <div class="page">
      <header class="page-head"><div><h1>Settings</h1><p class="sub">Environment health, appearance and defaults — the things that are not tied to a single preset.</p></div></header>
      <div class="page-pad">
        <div class="set-grid">
          <div class="set-card">
            <div class="set-title">${icon('cpu')} Environment</div>
            <div class="info-list">
              ${envRows.map(([k, v]) => `<div class="info-row">${icon('check')}<span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}
            </div>
            <div class="set-sub" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <button class="btn btn-soft btn-sm" data-action="recheck-env" ${st.checkingEnv ? 'disabled' : ''}>${st.checkingEnv ? '<span class="spinner"></span> Checking…' : `${icon('refresh', 'ic-sm')} Re-check environment`}</button>
              <span class="set-help">Runs the same checks as <code>bootstrap.py</code> on first launch.</span>
            </div>
          </div>

          <div class="set-card">
            <div class="set-title">${icon('image')} Appearance</div>
            <div class="set-help" style="margin-bottom:10px">Accent colour for buttons, progress and highlights. The dark Spotify-style shell stays the same.</div>
            <div class="accent-swatches">
              ${Object.entries(ACCENTS).map(([k, a]) => `<button class="swatch ${state.accent === k ? 'active' : ''}" data-action="set-accent" data-accent="${k}" style="--sw:${a.c}"><i></i>${esc(a.name)}</button>`).join('')}
            </div>
          </div>

          <div class="set-card">
            <div class="set-title">${icon('sliders')} Defaults for new presets</div>
            <div class="set-sub-label" style="margin-top:0">Parallel conversions</div>
            <div class="range-row"><input class="range" type="range" min="1" max="16" step="1" value="${st.workers}" data-bind="default_workers" aria-label="Default parallel conversions"><span class="range-out" id="defaultWorkersOut">${st.workers}</span></div>
            <div class="set-help" style="margin-top:6px">Used as the starting value when creating new settings.</div>
            <div class="set-row" style="margin-top:12px">
              <div><div class="set-label">New presets start with lyrics on</div><div class="set-help">Embed synced .lrc lyrics by default.</div></div>
              <button class="switch ${st.defaultLyrics ? 'on' : ''}" data-action="toggle-setting" data-key="default_lyrics" role="switch" aria-checked="${st.defaultLyrics}" aria-label="New presets start with lyrics on"></button>
            </div>
          </div>

          <div class="set-card">
            <div class="set-title">${icon('history')} History &amp; backups</div>
            <div class="info-list">
              <div class="info-row">${icon('folder')}<span class="k">History folder</span><span class="v">audionirvana\\history\\</span></div>
              <div class="info-row">${icon('file')}<span class="k">Run logs kept</span><span class="v">${RUNS.length} run(s)</span></div>
              <div class="info-row">${icon('copy')}<span class="k">Config backups</span><span class="v">${BACKUPS.length} files · 14.0 KB</span></div>
            </div>
            <div class="set-sub" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <button class="btn btn-ghost btn-sm" data-action="prune-backups">Prune old backups</button>
              <span class="set-help">Keeps the newest 10 rotations.</span>
            </div>
          </div>

          <div class="set-card wide">
            <div class="set-title">${icon('info')} About this prototype</div>
            <div class="about-text">
              <b>AudioNirvana — M4A conversion studio</b> · static UI prototype (mock data, no Python backend).<br>
              It mirrors the real flow: <code>Source → Files → Preset → Settings → Review → live batch</code>, with <code>config.json</code> presets, <code>history/</code> logs and backups, and <code>TagRules.txt</code> cleanup rules.
              Playwright-free vanilla HTML/CSS/JS — refresh the page to reset all mock state.
            </div>
          </div>
        </div>
      </div>
    </div>`;
}
