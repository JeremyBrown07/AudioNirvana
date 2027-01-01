/* AudioNirvana UI prototype — state, icons, helpers, chrome, dock, queue, toasts, modal, search */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (o) => JSON.parse(JSON.stringify(o));
const pad2 = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  convert: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 21h16"/>',
  presets: '<path d="M4 6h9"/><circle cx="15.5" cy="6" r="2.5"/><path d="M18 6h2"/><path d="M4 12h3"/><circle cx="9.5" cy="12" r="2.5"/><path d="M12 12h8"/><path d="M4 18h9"/><circle cx="15.5" cy="18" r="2.5"/><path d="M18 18h2"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  rules: '<path d="M20.6 13.4 12.4 21.6a2 2 0 0 1-2.8 0L3 15V3h12l5.6 5.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.3" fill="currentColor" stroke="none"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 0 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 0 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51.91Z"/>',
  wave: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".7" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".9" fill="currentColor" stroke="none"/>',
  queue: '<path d="M4 6h12M4 12h12M4 18h8"/><path d="m16 13 5 3.5-5 3.5z" fill="currentColor" stroke="none"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5M14 11v5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="currentColor" stroke="none"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.2L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.2L20 16"/><path d="M20 20v-4h-4"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-9 9"/>',
  lyrics: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.5h5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  minus: '<path d="M5 12h14"/>',
  xCircle: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  download: '<path d="M12 3v11m0 0-4-4m4 4 4-4M5 20h14"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
};

function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/* ---------- State ---------- */
const state = {
  view: 'home',
  navStack: ['home'],
  navIndex: 0,
  accent: 'green',
  histTab: 'runs',
  convert: {
    mode: 'file', step: 'source',
    folderId: null, scanning: false, scanned: false, scanError: null, customPath: '',
    selected: new Set(), presetId: null,
    settings: null, saveAsPreset: true, presetName: '', presetNameTouched: false,
  },
  rules: clone(SAVED_RULES),
  savedRules: clone(SAVED_RULES),
  rulesSaved: true,
  settings: {
    workers: 8,
    defaultLyrics: true,
    checkingEnv: false,
    env: {
      python: 'Python 3.12.4', mutagen: 'mutagen 1.47.0', rich: 'rich 14.2.0', pillow: 'Pillow 11.3.0',
      sysffmpeg: 'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe',
      bundled: 'audionirvana\\fdk-aac\\ffmpeg.exe', fdk: 'FDK-AAC encoder available',
    },
  },
  job: null,
  queueOpen: false,
  search: { q: '', open: false },
  modal: null,
  toasts: [],
  existing: new Set(),
  seq: { preset: 0, run: 0, toast: 0, folder: 0, job: 0 },
};

/* ---------- Data helpers ---------- */
const folderById = (id) => FOLDERS.find((f) => f.id === id) || null;
const presetsFor = (folderId) => PRESETS.filter((p) => p.folderId === folderId);
const currentFolder = () => folderById(state.convert.folderId);
const stemOf = (name) => name.replace(/\.[^.]+$/, '').toLowerCase();
const withBase = (s) => Object.assign({}, BASE_SETTINGS, s || {});
const folderCount = (folder) => new Set(folder.files.map((f) => f.rel || '.')).size;
const lrcCount = (folder) => folder.files.filter((f) => f.lrc).length;
const modeLabel = (mode) => (mode === 'directory' ? 'Directory Export' : 'File Export');

function defaultSettings() {
  const d = clone(BASE_SETTINGS);
  d.copy_lyrics = state.settings.defaultLyrics;
  d.max_workers = state.settings.workers;
  return d;
}
function suggestPresetName(s) {
  return s.encoder === '3' ? `FDK VBR${s.vbr_mode}` : `AAC ${s.bitrate}`;
}
function qualityLabel(s) {
  return s.encoder === '3' ? `VBR ${s.vbr_mode} (${VBR_RANGES[s.vbr_mode].rng})` : `${s.bitrate.replace('k', ' kbps')}`;
}
function encoderSummary(s) {
  return `${ENCODERS[s.encoder].short} · ${s.encoder === '3' ? 'VBR ' + s.vbr_mode : s.bitrate}`;
}
function collisionGroups(folder) {
  const map = new Map();
  folder.files.forEach((f) => {
    const k = stemOf(f.name);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(f);
  });
  return Array.from(map.values()).filter((g) => g.length > 1);
}
function collisionStems(folder) {
  return new Set(collisionGroups(folder).map((g) => stemOf(g[0].name)));
}
function defaultSelection(folder) {
  const sel = new Set();
  const seen = new Set();
  folder.files.forEach((f) => {
    const k = stemOf(f.name);
    const group = folder.files.filter((x) => stemOf(x.name) === k);
    if (group.length === 1) { sel.add(f.id); return; }
    if (seen.has(k)) return;
    seen.add(k);
    const preferred = group.find((x) => x.format === 'FLAC') || group[0];
    sel.add(preferred.id);
  });
  return sel;
}
function chosenFiles(folder, mode, selected) {
  if (!folder) return [];
  return mode === 'file' ? folder.files.filter((f) => selected.has(f.id)) : folder.files.slice();
}
function preflight() {
  const c = state.convert;
  const folder = currentFolder();
  if (!folder) return { total: 0, existing: [], pending: [] };
  const chosen = chosenFiles(folder, c.mode, c.selected);
  return {
    total: chosen.length,
    existing: chosen.filter((f) => state.existing.has(f.id)),
    pending: chosen.filter((f) => !state.existing.has(f.id)),
  };
}
function outputPreview(folder, settings, mode) {
  const layout = mode === 'directory'
    ? (settings.hierarchy_mode === '2' ? 'one folder per album (from tags)' : 'mirrored source folders')
    : 'flat folder';
  switch (settings.output_mode) {
    case '1': return { path: 'C:\\Users\\Public\\Music\\AudioNirvana', note: 'Your Music folder', layout };
    case '2': return { path: folder.path + '\\AudioNirvana', note: 'Next to the source', layout };
    case '3': return { path: settings.output_path || '(no custom folder set)', note: 'Custom folder', layout };
    default: return { path: 'C:\\Users\\Public\\Music\\AudioNirvana', note: 'Asked every run — prototype uses Music folder', layout };
  }
}
function fileLocation(f) {
  return f.rel ? f.rel + '\\' + f.name : f.name;
}
function tile(folder, size = 48, extra = '') {
  const letter = (folder && folder.name ? folder.name.trim().charAt(0) : '?').toUpperCase();
  const grad = (folder && folder.grad) || 'g0';
  return `<span class="tile ${grad} ${extra}" style="--s:${size}px" aria-hidden="true"><span class="tile-letter">${esc(letter)}</span></span>`;
}

/* ---------- Accent ---------- */
function applyAccent() {
  const a = ACCENTS[state.accent] || ACCENTS.green;
  const root = document.documentElement.style;
  root.setProperty('--accent', a.c);
  root.setProperty('--accent-soft', a.soft);
  root.setProperty('--accent-ink', a.ink);
}

/* ---------- Toasts ---------- */
function toast(msg, kind = 'info', opts = {}) {
  const id = ++state.seq.toast;
  state.toasts.push({ id, msg, kind, action: opts.action || null, actionLabel: opts.label || null, view: opts.view || null });
  renderToasts();
  setTimeout(() => dismissToast(id), opts.duration || 4600);
}
function dismissToast(id) {
  state.toasts = state.toasts.filter((t) => t.id !== id);
  renderToasts();
}
function renderToasts() {
  const el = $('#toasts');
  if (!el) return;
  el.innerHTML = state.toasts.map((t) => {
    const ic = t.kind === 'ok' ? 'check' : t.kind === 'warn' ? 'alert' : t.kind === 'err' ? 'xCircle' : 'info';
    return `<div class="toast ${esc(t.kind)}">${icon(ic)}<span style="flex:1">${esc(t.msg)}</span>${t.action ? `<button class="toast-action" data-action="${esc(t.action)}" ${t.view ? `data-view="${esc(t.view)}"` : ''}>${esc(t.actionLabel || 'Open')}</button>` : ''}</div>`;
  }).join('');
}

/* ---------- Modal ---------- */
function openModal(m) { state.modal = m; renderModal(); }
function closeModal() { state.modal = null; renderModal(); }
function renderModal() {
  const root = $('#modalRoot');
  const m = state.modal;
  if (!m) { root.className = 'modal-root'; root.innerHTML = ''; return; }
  root.className = 'modal-root open';
  root.innerHTML = `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal ${m.wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${esc(m.title)}</h3><button class="icon-btn sm" data-action="close-modal" aria-label="Close">${icon('x')}</button></div>
      <div class="modal-body">${m.body || ''}</div>
      <div class="modal-actions">${(m.actions || []).map((a) => `<button class="btn ${a.cls || 'btn-soft'}" data-action="${a.action}" ${a.attrs || ''}>${esc(a.label)}</button>`).join('')}</div>
    </div>`;
}
function askConfirm({ title, body, confirmLabel, confirmCls = 'btn-danger', confirmAction, attrs = '' }) {
  openModal({
    title,
    body: `<p>${body}</p>`,
    actions: [
      { label: 'Cancel', action: 'close-modal', cls: 'btn-ghost' },
      { label: confirmLabel, action: confirmAction, cls: confirmCls, attrs },
    ],
  });
}

/* ---------- Navigation ---------- */
function setView(view, { push = true } = {}) {
  if (push && state.navStack[state.navIndex] !== view) {
    state.navStack = state.navStack.slice(0, state.navIndex + 1);
    state.navStack.push(view);
    state.navIndex = state.navStack.length - 1;
  }
  state.view = view;
  if (!(state.job && state.job.status === 'running')) state.queueOpen = false;
  closeSearch();
  render();
  const main = $('#main');
  if (main) main.scrollTop = 0;
}
function navBack() {
  if (state.navIndex <= 0) return;
  state.navIndex--;
  state.view = state.navStack[state.navIndex];
  closeSearch();
  render();
  $('#main').scrollTop = 0;
}
function navForward() {
  if (state.navIndex >= state.navStack.length - 1) return;
  state.navIndex++;
  state.view = state.navStack[state.navIndex];
  closeSearch();
  render();
  $('#main').scrollTop = 0;
}
function closeSearch() {
  state.search.open = false;
  state.search.q = '';
  const inp = $('#searchInput');
  if (inp) inp.value = '';
}

/* ---------- Render: shell ---------- */
function render() {
  if (!state.convert.settings) {
    state.convert.settings = defaultSettings();
    state.convert.presetName = suggestPresetName(state.convert.settings);
  }
  renderSidebar();
  renderMainView();
  updateChrome();
  renderDock();
  renderQueue();
  renderModal();
  renderSearchResults();
}

function renderSidebar() {
  const c = state.convert;
  const items = [
    { view: 'home', label: 'Home', icon: 'home' },
    { view: 'convert', label: 'Convert', icon: 'convert' },
    { view: 'presets', label: 'Presets', icon: 'presets' },
    { view: 'history', label: 'History', icon: 'history' },
    { view: 'rules', label: 'Tag Rules', icon: 'rules' },
    { view: 'settings', label: 'Settings', icon: 'settings' },
  ];
  const running = state.job && state.job.status === 'running';
  const pinned = FOLDERS.slice().sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  $('#sidebar').innerHTML = `
    <div class="brand">
      <div class="brand-mark">${icon('wave')}</div>
      <div><div class="brand-name">AudioNirvana</div><div class="brand-sub">M4A conversion studio</div></div>
    </div>
    <nav class="nav">
      ${items.map((it) => `
        <button class="nav-item ${state.view === it.view ? 'active' : ''}" data-action="go" data-view="${it.view}" title="${it.label}" ${state.view === it.view ? 'aria-current="page"' : ''}>
          ${icon(it.icon)}<span>${it.label}</span>${it.view === 'convert' && running ? '<span class="nav-dot" title="Batch running"></span>' : ''}
        </button>`).join('')}
    </nav>
    <div class="side-sec">
      <div class="side-title">Pinned folders</div>
      <div class="pinned">
        ${pinned.map((f) => `
          <button class="pin ${state.view === 'convert' && c.folderId === f.id ? 'active' : ''}" data-action="quick-folder" data-id="${f.id}" title="${esc(f.path)}">
            ${tile(f, 32)}
            <span class="pin-txt"><span class="pin-name">${esc(f.name)}</span><span class="pin-sub">${f.files.length} files · ${presetsFor(f.id).length} preset${presetsFor(f.id).length === 1 ? '' : 's'}</span></span>
          </button>`).join('')}
      </div>
    </div>
    <div class="side-foot">
      <button class="pin" data-action="new-export" data-mode="file" title="Start a new conversion">
        ${icon('plus')}
        <span class="pin-txt"><span class="pin-name">New conversion</span><span class="pin-sub">Pick a folder to start</span></span>
      </button>
    </div>`;
}

function renderMainView() {
  const main = $('#main');
  const views = { home: viewHome, convert: viewConvert, presets: viewPresets, history: viewHistory, rules: viewRules, settings: viewSettings };
  main.innerHTML = (views[state.view] || viewHome)();
}

function updateChrome() {
  const back = $('#btnBack'), fwd = $('#btnFwd');
  if (back) back.disabled = state.navIndex <= 0;
  if (fwd) fwd.disabled = state.navIndex >= state.navStack.length - 1;
  const j = state.job;
  const topJob = $('#topJob');
  if (topJob) {
    if (j && j.status === 'running') {
      topJob.innerHTML = `<span class="spinner"></span><span>Converting ${j.items.filter((i) => i.state === 'done' || i.state === 'failed').length}/${j.total}</span>`;
    } else topJob.innerHTML = '';
  }
}

/* ---------- Dock (now converting) ---------- */
function stagePips(item, s) {
  if (!item) return '';
  const out = [];
  if (item.state === 'failed') out.push(`<span class="stage fail">${icon('x')} Convert failed</span>`);
  else if (item.state === 'done' || item.converted) out.push(`<span class="stage ok">${icon('check')} Converted</span>`);
  else out.push(`<span class="stage active"><span class="spinner"></span>Convert</span>`);

  if (item.state === 'done' || item.state === 'failed' || item.state === 'active') {
    const t = item.state;
    if (!s.copy_meta) out.push(`<span class="stage na">Metadata off</span>`);
    else if (item.meta) out.push(`<span class="stage ok">${icon('check')} Metadata</span>`);
    else if (t === 'active' && item.converted) out.push(`<span class="stage active"><span class="spinner"></span>Metadata</span>`);
    else out.push(`<span class="stage">Metadata</span>`);

    if (!s.copy_lyrics) out.push(`<span class="stage na">Lyrics off</span>`);
    else if (!item.hasLrc) out.push(`<span class="stage na">No .lrc</span>`);
    else if (item.lyrics) out.push(`<span class="stage ok">${icon('check')} Lyrics</span>`);
    else if (t === 'active' && item.meta) out.push(`<span class="stage active"><span class="spinner"></span>Lyrics</span>`);
    else out.push(`<span class="stage">Lyrics</span>`);
  }
  return `<span class="stages">${out.join('')}</span>`;
}

function updateDockRunning(j) {
  const item = j.items[j.current];
  const finished = j.items.filter((i) => i.state === 'done' || i.state === 'failed').length;
  const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  set('dockIdx', `${Math.min(j.current + 1, j.total)}/${j.total}`);
  set('dockFile', item ? item.name : '');
  const st = document.getElementById('dockStages');
  if (st) st.innerHTML = stagePips(item, j.settings);
  const fill = document.getElementById('dockFill');
  if (fill) fill.style.width = j.aggregate.toFixed(1) + '%';
  set('dockMetaL', `${Math.round(j.aggregate)}% · ${finished}/${j.total} finished`);
  set('dockMetaR', `about ${Math.max(1, Math.ceil((j.total - j.current) * 2))}s left`);
  set('dockSub', `${modeLabel(j.mode)} · ${finished} of ${j.total} done`);
}

function renderDock() {
  const dock = $('#dock');
  const j = state.job;
  const key = j ? `${j.id}:${j.status}` : 'idle';
  if (j && j.status === 'running' && dock.dataset.key === key) { updateDockRunning(j); return; }
  dock.dataset.key = key;
  if (!j) {
    dock.innerHTML = `
      <div class="dock-card">
        <div class="dock-left">
          <span class="tile g0" style="--s:46px"><span class="tile-letter">${icon('wave', 'ic-lg')}</span></span>
          <div class="dock-tx"><div class="dock-title">Nothing converting</div><div class="dock-sub">Pick a folder and press Convert.</div></div>
        </div>
        <div class="dock-center">
          <div class="dock-line muted">No active batch</div>
          <div class="bar"><div class="bar-fill" style="width:0%"></div></div>
          <div class="dock-meta"><span>0%</span><span>Ready</span></div>
        </div>
        <div class="dock-right">
          <button class="icon-btn" data-action="toggle-queue" title="Queue">${icon('queue')}</button>
          <button class="icon-btn" data-action="open-output" title="Open output folder">${icon('folder')}</button>
        </div>
      </div>`;
    return;
  }
  const folder = folderById(j.folderId);
  const cover = tile(folder, 46);
  const doneN = j.items.filter((i) => i.state === 'done').length;
  const failN = j.items.filter((i) => i.state === 'failed').length;
  const finished = doneN + failN;
  const qBtn = `<button class="icon-btn" data-action="toggle-queue" title="Queue">${icon('queue')}<span class="cnt">${j.total}</span></button>`;

  if (j.status === 'running') {
    const item = j.items[j.current];
    const rem = Math.max(1, Math.ceil((j.total - j.current) * 2));
    dock.innerHTML = `
      <div class="dock-card">
        <div class="dock-left">${cover}<div class="dock-tx"><div class="dock-title">${esc(j.folderName)}</div><div class="dock-sub" id="dockSub">${modeLabel(j.mode)} · ${finished} of ${j.total} done</div></div></div>
        <div class="dock-center">
          <div class="dock-line"><span class="idx" id="dockIdx">${j.current + 1}/${j.total}</span><span class="file" id="dockFile">${esc(item ? item.name : '')}</span><span id="dockStages">${stagePips(item, j.settings)}</span></div>
          <div class="bar"><div class="bar-fill running" id="dockFill" style="width:${j.aggregate.toFixed(1)}%"></div></div>
          <div class="dock-meta"><span id="dockMetaL">${Math.round(j.aggregate)}% · ${finished}/${j.total} finished</span><span id="dockMetaR">about ${rem}s left</span></div>
        </div>
        <div class="dock-right">
          <button class="btn btn-ghost btn-sm" data-action="cancel-job">${icon('stop', 'ic-sm')} Cancel</button>
          ${qBtn}
          <button class="icon-btn" data-action="open-output" title="Open output folder">${icon('folder')}</button>
        </div>
      </div>`;
    return;
  }

  const cancelled = j.status === 'cancelled';
  const c = j.counts;
  const statusWord = cancelled ? 'Cancelled' : (c.failed ? 'Completed with errors' : 'Completed');
  const pct = cancelled ? Math.round(((finished) / j.total) * 100) : 100;
  const summary = `
    <span class="stat ok">${icon('check')} ${c.converted} converted</span>
    <span class="stat">${c.meta} metadata</span>
    <span class="stat">${c.lyrics} lyrics</span>
    <span class="stat ${c.failed ? 'bad' : ''}">${c.failed} failed</span>
    ${j.skipped.length ? `<span class="stat">${j.skipped.length} already present</span>` : ''}`;
  dock.innerHTML = `
    <div class="dock-card">
      <div class="dock-left">${cover}<div class="dock-tx"><div class="dock-title">${esc(j.folderName)}</div><div class="dock-sub">${statusWord} · ${modeLabel(j.mode)}</div></div></div>
      <div class="dock-center">
        <div class="dock-line"><span class="summary-chips">${summary}</span></div>
        <div class="bar"><div class="bar-fill ${cancelled ? 'warn' : ''}" style="width:${pct}%"></div></div>
        <div class="dock-meta"><span>Output: ${esc(j.output)}</span><span>${cancelled ? `${finished} of ${j.total} processed before cancel` : (c.failed ? 'Check failed files in the queue' : 'All requested files processed')}</span></div>
      </div>
      <div class="dock-right">
        <button class="btn btn-soft btn-sm" data-action="open-output">${icon('folder', 'ic-sm')} Open folder</button>
        ${qBtn}
        <button class="icon-btn" data-action="dismiss-job" title="Dismiss" aria-label="Dismiss">${icon('x')}</button>
      </div>
    </div>`;
}

/* ---------- Queue ---------- */
function qItem(it) {
  let ic = '', sub = '', right = '';
  if (it.state === 'active') {
    ic = `<span class="q-ic active"><span class="spinner"></span></span>`;
    sub = it.converted ? (it.meta ? 'Metadata OK · lyrics…' : 'Converted · metadata…') : 'Converting…';
    right = Math.round(it.progress) + '%';
  } else if (it.state === 'waiting') {
    ic = `<span class="q-ic">${icon('clock')}</span>`; sub = 'Waiting'; right = 'queued';
  } else if (it.state === 'done') {
    const bits = ['Converted']; if (it.meta) bits.push('Metadata OK'); if (it.lyrics) bits.push('Lyrics OK');
    ic = `<span class="q-ic ok">${icon('check')}</span>`; sub = bits.join(' · ');
  } else if (it.state === 'failed') {
    ic = `<span class="q-ic bad">${icon('xCircle')}</span>`; sub = it.error || 'Failed';
  } else if (it.state === 'cancelled' || it.state === 'skipped-cancel') {
    ic = `<span class="q-ic warn">${icon('minus')}</span>`;
    sub = it.state === 'cancelled' ? 'Stopped when batch was cancelled' : 'Not processed (cancelled)';
    right = '';
  }
  const bar = it.state === 'active' ? `<div class="bar thin"><div class="bar-fill" style="width:${it.progress.toFixed(1)}%"></div></div>` : '';
  return `<div class="q-item">${ic}<div class="q-main"><div class="q-name">${esc(it.name)}</div><div class="q-sub ${it.state === 'failed' ? 'bad' : ''}">${esc(sub)}</div>${bar}</div>${right ? `<span class="q-right">${right}</span>` : ''}</div>`;
}

function queueBodyHTML() {
  const j = state.job;
  if (!j) {
    return `<div class="q-empty">${icon('queue')}<div><b>No active batch</b><br>Start a conversion and live progress shows up here.</div></div>`;
  }
  const parts = [];
  const active = j.items.filter((i) => i.state === 'active');
  const waiting = j.items.filter((i) => i.state === 'waiting');
  const failed = j.items.filter((i) => i.state === 'failed');
  const done = j.items.filter((i) => i.state === 'done');
  const stopped = j.items.filter((i) => i.state === 'cancelled' || i.state === 'skipped-cancel');
  if (j.status === 'running') {
    if (active.length) parts.push(`<div class="q-section">Active</div>${active.map(qItem).join('')}`);
    if (waiting.length) parts.push(`<div class="q-section">Waiting · ${waiting.length}</div>${waiting.map(qItem).join('')}`);
  }
  if (failed.length) parts.push(`<div class="q-section">Failed · ${failed.length}</div>${failed.map(qItem).join('')}`);
  if (done.length) parts.push(`<div class="q-section">Finished · ${done.length}</div>${done.slice().reverse().map(qItem).join('')}`);
  if (stopped.length) parts.push(`<div class="q-section">Not processed · ${stopped.length}</div>${stopped.map(qItem).join('')}`);
  if (j.skipped.length) {
    parts.push(`<div class="q-section">Skipped — already present · ${j.skipped.length}</div>` + j.skipped.map((f) =>
      `<div class="q-item"><span class="q-ic warn">${icon('minus')}</span><div class="q-main"><div class="q-name">${esc(f.name)}</div><div class="q-sub">Output already exists — skipped in pre-flight</div></div></div>`).join(''));
  }
  return parts.join('') || `<div class="q-empty">Nothing queued.</div>`;
}

function renderQueue() {
  const q = $('#queue');
  q.classList.toggle('open', !!state.queueOpen);
  document.body.classList.toggle('queue-open', !!state.queueOpen);
  const j = state.job;
  const key = j ? `${j.id}:${j.status}` : 'idle';
  const bodyEl = document.getElementById('queueBody');
  // While a batch is running the panel is patched in place (body only) so the
  // close button is never replaced mid-click by a progress tick.
  if (q.dataset.key === key && bodyEl) { bodyEl.innerHTML = queueBodyHTML(); return; }
  q.dataset.key = key;
  q.innerHTML = `
    <div class="queue-card">
      <div class="queue-head">
        <div style="flex:1"><h3>Queue</h3><div class="sub">${j ? `${j.total} to process${j.skipped.length ? ` · ${j.skipped.length} skipped` : ''}` : 'Batch details'}</div></div>
        <button class="icon-btn sm" data-action="close-queue" title="Close" aria-label="Close queue">${icon('x')}</button>
      </div>
      <div class="queue-body" id="queueBody">${queueBodyHTML()}</div>
    </div>`;
}

/* ---------- Search ---------- */
function renderSearchResults() {
  const box = $('#searchResults');
  if (!box) return;
  const q = state.search.q.trim().toLowerCase();
  if (!state.search.open || !q) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  const match = (s) => String(s || '').toLowerCase().includes(q);
  const folders = FOLDERS.filter((f) => match(f.name) || match(f.path)).slice(0, 4);
  const presets = PRESETS.filter((p) => match(p.name) || match(folderById(p.folderId).name) || match(ENCODERS[p.settings.encoder].name)).slice(0, 5);
  const files = [];
  FOLDERS.forEach((f) => f.files.forEach((file) => { if (match(file.name) && files.length < 6) files.push({ folder: f, file }); }));
  const runs = RUNS.filter((r) => match(r.folderName) || match(r.whenLabel) || match(r.mode)).slice(0, 4);

  const group = (title, html) => (html ? `<div class="sr-group">${title}</div>${html}` : '');
  let html = '';
  html += group('Folders', folders.map((f) =>
    `<button class="sr-item" data-action="search-pick" data-type="folder" data-id="${f.id}">${tile(f, 30)}<span class="sr-main"><span class="sr-name">${esc(f.name)}</span><span class="sr-sub">${esc(f.path)}</span></span></button>`).join(''));
  html += group('Presets', presets.map((p) => {
    const f = folderById(p.folderId);
    return `<button class="sr-item" data-action="search-pick" data-type="preset" data-id="${p.id}">${tile(f, 30)}<span class="sr-main"><span class="sr-name">${esc(p.name)}</span><span class="sr-sub">${esc(f.name)} · ${esc(encoderSummary(withBase(p.settings)))}</span></span></button>`;
  }).join(''));
  html += group('Files', files.map((x) =>
    `<button class="sr-item" data-action="search-pick" data-type="file" data-id="${x.file.id}" data-folder="${x.folder.id}"><span class="fmt fmt-${x.file.format}" style="align-self:center">${x.file.format}</span><span class="sr-main"><span class="sr-name">${esc(x.file.name)}</span><span class="sr-sub">${esc(x.folder.name)}${x.file.rel ? '\\' + esc(x.file.rel) : ''}</span></span></button>`).join(''));
  html += group('Runs', runs.map((r) =>
    `<button class="sr-item" data-action="search-pick" data-type="run" data-id="${r.id}"><span class="q-ic">${icon('history')}</span><span class="sr-main"><span class="sr-name">${esc(r.folderName)}</span><span class="sr-sub">${esc(r.whenLabel)} · ${r.converted} converted${r.failed ? ` · ${r.failed} failed` : ''}</span></span></button>`).join(''));
  box.innerHTML = html || `<div class="sr-empty">No matches for “${esc(state.search.q)}”.</div>`;
}
