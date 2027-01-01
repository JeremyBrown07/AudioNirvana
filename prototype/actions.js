/* AudioNirvana UI prototype — actions, conversion simulation, init */

/* ---------- Convert state helpers ---------- */
function resetConvert(mode) {
  const c = state.convert;
  c.mode = mode; c.step = 'source';
  c.folderId = null; c.scanning = false; c.scanned = false; c.scanError = null; c.customPathError = null; c.customPath = '';
  c.selected = new Set(); c.presetId = null;
  c.saveAsPreset = true; c.presetNameTouched = false;
  c.settings = defaultSettings(); c.presetName = suggestPresetName(c.settings);
}

function applyFolderDefaults(c, folder) {
  const list = presetsFor(folder.id).slice().sort((a, b) => Number(b.lastUsed) - Number(a.lastUsed));
  if (list.length) {
    const p = list.find((x) => x.lastUsed) || list[0];
    c.presetId = p.id; c.settings = withBase(p.settings); c.saveAsPreset = false; c.presetName = p.name;
  } else {
    c.presetId = null; c.settings = defaultSettings(); c.saveAsPreset = true; c.presetName = suggestPresetName(c.settings);
  }
  c.presetNameTouched = false;
}

function selectFolder(id, opts = {}) {
  const c = state.convert;
  const folder = folderById(id);
  if (!folder) return;
  c.folderId = id; c.scanning = true; c.scanned = false; c.scanError = null; c.customPathError = null;
  c.selected = new Set(); c.presetId = null; c.saveAsPreset = false; c.presetNameTouched = false;
  c.settings = defaultSettings(); c.presetName = suggestPresetName(c.settings);
  if (opts.step) c.step = opts.step;
  render();

  setTimeout(() => {
    const cc = state.convert;
    if (cc.folderId !== id) return;
    cc.scanning = false; cc.scanned = true;
    cc.selected = defaultSelection(folder);
    applyFolderDefaults(cc, folder);
    if (state.view === 'convert') render();
    else { renderSidebar(); updateChrome(); }
  }, 650);
}

function openFolder(id, opts = {}) {
  const folder = folderById(id);
  if (!folder) return;
  const c = state.convert;
  if (c.mode !== folder.kind) resetConvert(folder.kind);
  if (state.view !== 'convert') {
    state.navStack = state.navStack.slice(0, state.navIndex + 1);
    state.navStack.push('convert');
    state.navIndex = state.navStack.length - 1;
    state.view = 'convert';
    closeSearch();
  }
  selectFolder(id, { step: opts.step || 'files' });
  const main = $('#main'); if (main) main.scrollTop = 0;
}

function usePreset(id) {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) return;
  const folder = folderById(p.folderId);
  if (!folder) return;
  const c = state.convert;
  c.mode = folder.kind; c.folderId = folder.id; c.scanning = false; c.scanned = true;
  c.scanError = null; c.customPathError = null;
  c.selected = defaultSelection(folder);
  c.presetId = p.id; c.settings = withBase(p.settings); c.saveAsPreset = false; c.presetName = p.name; c.presetNameTouched = false;
  c.step = 'review';
  if (state.view !== 'convert') {
    state.navStack = state.navStack.slice(0, state.navIndex + 1);
    state.navStack.push('convert');
    state.navIndex = state.navStack.length - 1;
    state.view = 'convert';
  }
  closeSearch(); render();
  const main = $('#main'); if (main) main.scrollTop = 0;
}

function newPresetFor(folderId) {
  const folder = folderById(folderId);
  if (!folder) return;
  const c = state.convert;
  c.mode = folder.kind; c.folderId = folder.id; c.scanning = false; c.scanned = true;
  c.scanError = null; c.customPathError = null;
  c.selected = defaultSelection(folder);
  c.presetId = null; c.settings = defaultSettings(); c.saveAsPreset = true; c.presetNameTouched = false;
  c.presetName = suggestPresetName(c.settings); c.step = 'settings';
  if (state.view !== 'convert') {
    state.navStack = state.navStack.slice(0, state.navIndex + 1);
    state.navStack.push('convert');
    state.navIndex = state.navStack.length - 1;
    state.view = 'convert';
  }
  closeSearch(); render();
  const main = $('#main'); if (main) main.scrollTop = 0;
}

function newExport(mode) { resetConvert(mode); setView('convert'); }

function setMode(mode) {
  if (state.convert.mode === mode) return;
  resetConvert(mode);
  render();
}

function gotoStep(step) {
  const c = state.convert;
  const target = stepIndex(step);
  if (target < 0) return;
  if (target > 0) {
    if (!(c.folderId && c.scanned && !c.scanning && !c.scanError)) { c.step = 'source'; render(); return; }
    if (target >= 2 && c.mode === 'file' && c.selected.size === 0) { c.step = 'files'; render(); return; }
  }
  c.step = step; render();
  const main = $('#main'); if (main) main.scrollTop = 0;
}
function nextStep() {
  const i = stepIndex(state.convert.step);
  if (i < STEPS.length - 1) gotoStep(STEPS[i + 1].key);
}
function prevStep() {
  const i = stepIndex(state.convert.step);
  if (i > 0) gotoStep(STEPS[i - 1].key);
}

function pickPreset(id) {
  const c = state.convert;
  const folder = currentFolder();
  if (!folder) return;
  if (id === 'new') {
    c.presetId = null; c.settings = defaultSettings(); c.saveAsPreset = true;
    c.presetName = suggestPresetName(c.settings); c.presetNameTouched = false;
  } else {
    const p = PRESETS.find((x) => x.id === id && x.folderId === folder.id);
    if (!p) return;
    c.presetId = p.id; c.settings = withBase(p.settings); c.saveAsPreset = false;
    c.presetName = p.name; c.presetNameTouched = false;
  }
  render();
}

function pickFolder(id) { selectFolder(id, { step: 'source' }); }

function changeFolder() {
  const c = state.convert;
  c.folderId = null; c.scanning = false; c.scanned = false; c.scanError = null; c.customPathError = null;
  c.selected = new Set(); c.presetId = null; c.saveAsPreset = true; c.presetNameTouched = false;
  c.settings = defaultSettings(); c.presetName = suggestPresetName(c.settings); c.step = 'source';
  render();
}

function useCustomPath() {
  const c = state.convert;
  const inp = $('#customPathInput');
  const raw = (inp ? inp.value : c.customPath || '').trim();
  c.customPath = raw;
  if (!raw) { render(); return; }
  const norm = (p) => p.replace(/[\\/]+$/, '').toLowerCase();
  const known = FOLDERS.find((f) => norm(f.path) === norm(raw) || f.name.toLowerCase() === raw.toLowerCase());
  if (known) { selectFolder(known.id, { step: 'source' }); return; }
  c.customPathError = raw; c.folderId = null; c.scanned = false; c.scanError = null;
  render();
}

function hasDupPresetName(folder, c) {
  const name = (c.presetName || '').trim().toLowerCase();
  return presetsFor(folder.id).some((p) => p.name.toLowerCase() === name && p.id !== c.presetId);
}

function setSetting(key, value) {
  const c = state.convert;
  const s = c.settings;
  if (!s) return;
  if (key === 'encoder' || key === 'bitrate' || key === 'vbr_mode' || key === 'output_mode' || key === 'hierarchy_mode') s[key] = value;
  else s[key] = value;
  if (c.saveAsPreset && !c.presetNameTouched) c.presetName = suggestPresetName(s);
  render();
}

function toggleSetting(key) {
  const c = state.convert;
  if (key === 'saveAsPreset') {
    c.saveAsPreset = !c.saveAsPreset;
    if (c.saveAsPreset) { c.presetNameTouched = false; c.presetName = suggestPresetName(c.settings); }
    render(); return;
  }
  if (key === 'default_lyrics') { state.settings.defaultLyrics = !state.settings.defaultLyrics; render(); return; }
  if (!c.settings) return;
  c.settings[key] = !c.settings[key];
  render();
}

function setBitrateCustom() {
  const c = state.convert;
  const s = c.settings;
  if (STD_BITRATES.includes(s.bitrate)) s.bitrate = '512k';
  if (c.saveAsPreset && !c.presetNameTouched) c.presetName = suggestPresetName(s);
  render();
  const inp = $('#customBitrateInput');
  if (inp) { inp.focus(); inp.select(); }
}

/* ---------- Preset management ---------- */
function askDeletePreset(id) {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) return;
  const f = folderById(p.folderId);
  askConfirm({
    title: `Delete preset “${p.name}”?`,
    body: `It will be removed from <b>${esc(f ? f.name : 'this folder')}</b>. A config backup stays in <code>history/config-backups</code>.`,
    confirmLabel: 'Delete preset', confirmAction: 'confirm-delete-preset', attrs: `data-id="${p.id}"`,
  });
}

function doDeletePreset(id) {
  const idx = PRESETS.findIndex((x) => x.id === id);
  if (idx < 0) { closeModal(); return; }
  const [p] = PRESETS.splice(idx, 1);
  const rest = presetsFor(p.folderId);
  if (rest.length && !rest.some((x) => x.lastUsed)) rest[0].lastUsed = true;
  const c = state.convert;
  if (c.folderId === p.folderId && c.presetId === p.id) {
    const next = rest.find((x) => x.lastUsed) || rest[0];
    if (next) { c.presetId = next.id; c.settings = withBase(next.settings); c.presetName = next.name; c.saveAsPreset = false; }
    else { c.presetId = null; c.settings = defaultSettings(); c.saveAsPreset = true; c.presetName = suggestPresetName(c.settings); }
    c.presetNameTouched = false;
  }
  closeModal();
  toast(`Preset “${p.name}” deleted`, 'ok');
  render();
}

function duplicatePreset(id) {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) return;
  let name = `${p.name} copy`, n = 2;
  while (presetsFor(p.folderId).some((x) => x.name.toLowerCase() === name.toLowerCase())) name = `${p.name} copy ${n++}`;
  PRESETS.push({ id: 'p_new_' + (++state.seq.preset), folderId: p.folderId, name, lastUsed: false, settings: clone(withBase(p.settings)) });
  toast(`Duplicated as “${name}”`, 'ok');
  render();
}

function savePresetIfRequested(folder, c) {
  if (!c.saveAsPreset) return;
  const name = (c.presetName || '').trim() || suggestPresetName(c.settings);
  if (!name) return;
  const existing = PRESETS.find((p) => p.folderId === folder.id && p.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    existing.settings = clone(c.settings);
    c.presetId = existing.id; c.presetName = existing.name;
    toast(`Preset “${existing.name}” updated`, 'ok');
  } else {
    const np = { id: 'p_new_' + (++state.seq.preset), folderId: folder.id, name, lastUsed: true, settings: clone(c.settings) };
    PRESETS.push(np);
    c.presetId = np.id; c.presetName = name;
    toast(`Preset “${name}” saved for ${folder.name}`, 'ok');
  }
  c.saveAsPreset = false;
  c.presetNameTouched = false;
}

/* ---------- Conversion simulation ---------- */
function startConversion() {
  const c = state.convert;
  const folder = currentFolder();
  if (!folder) return;
  if (state.job && state.job.status === 'running') return;
  const pf = preflight();
  if (pf.pending.length === 0) return;

  savePresetIfRequested(folder, c);
  presetsFor(folder.id).forEach((p) => { p.lastUsed = p.id === c.presetId; });
  folder.lastUsedAt = ++state.seq.folder + 100;

  const settings = clone(c.settings);
  const out = outputPreview(folder, settings, c.mode);
  const items = pf.pending.map((f) => ({
    fileId: f.id, name: f.name, rel: f.rel, hasLrc: !!f.lrc, fail: !!f.fail,
    progress: 0, state: 'waiting', converted: false, meta: false, lyrics: false, failed: false, error: null,
  }));
  state.job = {
    id: 'job_' + (++state.seq.job),
    status: 'running', folderId: folder.id, folderName: folder.name, mode: c.mode, settings,
    items, skipped: pf.existing.map((f) => ({ name: f.name })),
    total: items.length, current: 0, aggregate: 0,
    counts: { converted: 0, meta: 0, lyrics: 0, failed: 0 },
    output: out.path, startedAt: Date.now(), timer: null,
  };
  state.queueOpen = true;
  state.job.timer = setInterval(tickJob, 110);
  toast(`Batch started — ${items.length} file${items.length === 1 ? '' : 's'} queued`, 'info');
  render();
}

function updateAggregate(j) {
  const completed = j.items.filter((i) => i.state === 'done' || i.state === 'failed').length;
  const cur = j.items[j.current];
  const partial = cur && cur.state === 'active' ? cur.progress / 100 : 0;
  j.aggregate = Math.min(100, ((completed + partial) / j.total) * 100);
}

function advanceJob(j) {
  j.current++;
  if (j.current >= j.items.length) finishJob(j);
}

function tickJob() {
  const j = state.job;
  if (!j || j.status !== 'running') return;
  const item = j.items[j.current];
  if (!item) { finishJob(j); return; }
  if (item.state === 'waiting') item.state = 'active';
  const s = j.settings;
  item.progress = Math.min(100, item.progress + (item.fail ? 4.2 : 5.4 + (j.current % 3) * 0.45));

  let advanced = false;
  if (item.fail && item.progress >= 52) {
    item.state = 'failed'; item.failed = true; item.converted = false; item.meta = false; item.lyrics = false;
    item.error = 'FFmpeg exited with code 1 — corrupt or unsupported stream';
    j.counts.failed++;
    advanced = true;
  } else if (!item.fail) {
    if (!item.converted && item.progress >= 70) item.converted = true;
    if (!item.meta && s.copy_meta && item.progress >= 84) item.meta = true;
    if (!item.lyrics && s.copy_lyrics && item.hasLrc && item.progress >= 94) item.lyrics = true;
    if (item.progress >= 100) {
      item.state = 'done';
      j.counts.converted++;
      if (s.copy_meta) j.counts.meta++;
      if (s.copy_lyrics && item.hasLrc) j.counts.lyrics++;
      state.existing.add(item.fileId);
      advanced = true;
    }
  }
  if (advanced) advanceJob(j);
  if (j.status === 'running') updateAggregate(j);
  renderDock();
  renderQueue();
  updateChrome();
}

function finishJob() {
  const j = state.job;
  if (!j) return;
  if (j.timer) { clearInterval(j.timer); j.timer = null; }
  j.status = 'done'; j.aggregate = 100;
  const run = {
    id: 'r_new_' + (++state.seq.run), whenLabel: 'Today ' + hhmm(new Date()),
    mode: j.mode, folderId: j.folderId, folderName: j.folderName,
    skipped: j.skipped.length, total: j.total + j.skipped.length,
    converted: j.counts.converted, meta: j.counts.meta, lyrics: j.counts.lyrics, failed: j.counts.failed,
    cancelled: false, failedNames: j.items.filter((i) => i.failed).map((i) => i.name),
  };
  RUNS.unshift(run);
  toast(
    `Batch finished — ${run.converted} converted${run.failed ? ` · ${run.failed} failed` : ''}${j.skipped.length ? ` · ${j.skipped.length} skipped` : ''}`,
    run.failed ? 'warn' : 'ok',
    { label: 'View history', action: 'go', view: 'history', duration: 6500 }
  );
  render();
}

function cancelJob() {
  const j = state.job;
  if (!j || j.status !== 'running') return;
  if (j.timer) { clearInterval(j.timer); j.timer = null; }
  const cur = j.items[j.current];
  if (cur && cur.state === 'active') cur.state = 'cancelled';
  j.items.forEach((i) => { if (i.state === 'waiting') i.state = 'skipped-cancel'; });
  const finished = j.items.filter((i) => i.state === 'done' || i.state === 'failed').length;
  j.aggregate = (finished / j.total) * 100;
  j.status = 'cancelled';
  RUNS.unshift({
    id: 'r_new_' + (++state.seq.run), whenLabel: 'Today ' + hhmm(new Date()),
    mode: j.mode, folderId: j.folderId, folderName: j.folderName,
    skipped: j.skipped.length, total: j.total + j.skipped.length,
    converted: j.counts.converted, meta: j.counts.meta, lyrics: j.counts.lyrics, failed: j.counts.failed,
    cancelled: true, failedNames: [],
  });
  toast(`Batch cancelled — converted ${j.counts.converted} of ${j.total}`, 'warn');
  render();
}

/* ---------- History / backups ---------- */
function openLogModal(r) {
  const st = runStatus(r);
  openModal({
    title: `Run log — ${r.folderName} · ${st.txt}`,
    wide: true,
    body: `<div class="log-box">${esc(runLogText(r))}</div>`,
    actions: [{ label: 'Close', action: 'close-modal', cls: 'btn-soft' }],
  });
}

function askRestoreBackup(id) {
  const b = BACKUPS.find((x) => x.id === id);
  if (!b) return;
  askConfirm({
    title: `Restore ${b.name}?`,
    body: `Your current <code>config.json</code> is backed up first, then replaced by this snapshot from ${esc(b.when)}.`,
    confirmLabel: 'Restore backup', confirmCls: 'btn-accent', confirmAction: 'confirm-restore-backup', attrs: `data-id="${b.id}"`,
  });
}
function doRestoreBackup(id) {
  const b = BACKUPS.find((x) => x.id === id);
  closeModal();
  if (b) toast(`Restored ${b.name} (prototype — nothing written to disk)`, 'ok');
}

function askPrune() {
  askConfirm({
    title: 'Prune old config backups?',
    body: `Keeps the newest rotations and deletes older ones from <code>history/config-backups</code>. ${BACKUPS.length} backup(s) are stored now.`,
    confirmLabel: 'Prune backups', confirmAction: 'confirm-prune',
  });
}
function doPrune() {
  closeModal();
  if (BACKUPS.length > 2) {
    const removed = BACKUPS.splice(2);
    toast(`Pruned ${removed.length} old backup${removed.length === 1 ? '' : 's'} (prototype)`, 'ok');
  } else toast('Nothing to prune — only the newest backups remain.', 'info');
  render();
}

/* ---------- Tag rules ---------- */
function syncRulesDirty() {
  state.rulesSaved = JSON.stringify(state.rules) === JSON.stringify(state.savedRules);
}
function updateRulesButtons() {
  const save = $('#rulesSaveBtn'), reset = $('#rulesResetBtn');
  if (save) {
    save.disabled = state.rulesSaved;
    save.textContent = state.rulesSaved ? 'Saved' : `Save ${state.rules.length} rule${state.rules.length === 1 ? '' : 's'}`;
  }
  if (reset) reset.disabled = state.rulesSaved;
}
function saveRules() {
  const cleaned = state.rules.filter((r) => r.search.trim() !== '');
  const dropped = state.rules.length - cleaned.length;
  state.rules = cleaned.map((r) => ({ field: r.field, search: r.search, replace: r.replace }));
  state.savedRules = clone(state.rules);
  state.rulesSaved = true;
  toast(
    dropped ? `Tag rules saved — ${dropped} blank rule${dropped === 1 ? '' : 's'} skipped` : `Tag rules saved (${cleaned.length} rule${cleaned.length === 1 ? '' : 's'})`,
    dropped ? 'warn' : 'ok'
  );
  render();
}

function recheckEnv() {
  state.settings.checkingEnv = true;
  render();
  setTimeout(() => {
    state.settings.checkingEnv = false;
    toast('Environment OK — Python, mutagen, rich, Pillow, FFmpeg and FDK-AAC are usable.', 'ok');
    render();
  }, 900);
}

/* ---------- Search ---------- */
function onSearchPick(el) {
  const type = el.dataset.type, id = el.dataset.id;
  closeSearch();
  if (type === 'folder') { openFolder(id, { step: 'files' }); return; }
  if (type === 'preset') { usePreset(id); return; }
  if (type === 'run') { state.histTab = 'runs'; setView('history'); return; }
  if (type === 'file') {
    const folder = folderById(el.dataset.folder);
    if (!folder) return;
    const c = state.convert;
    resetConvert('file');
    c.folderId = folder.id; c.scanned = true; c.selected = defaultSelection(folder); c.selected.add(id);
    applyFolderDefaults(c, folder);
    c.step = 'files';
    setView('convert');
  }
}

/* ---------- Events ---------- */
function onClick(e) {
  if (state.search.open && !e.target.closest('#searchWrap')) {
    state.search.open = false;
    renderSearchResults();
  }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  switch (a) {
    case 'go': setView(el.dataset.view); break;
    case 'nav-back': navBack(); break;
    case 'nav-forward': navForward(); break;
    case 'toggle-queue': state.queueOpen = !state.queueOpen; renderQueue(); break;
    case 'close-queue': state.queueOpen = false; renderQueue(); break;
    case 'open-output': {
      const j = state.job;
      if (j) toast(`Opening ${j.output} (prototype — no Explorer window)`, 'info');
      else toast('No output folder yet — start a batch first.', 'info');
      break;
    }
    case 'dismiss-job': state.job = null; render(); break;
    case 'cancel-job': cancelJob(); break;
    case 'view-log': { const r = RUNS.find((x) => x.id === el.dataset.id); if (r) openLogModal(r); break; }
    case 'close-modal': closeModal(); break;
    case 'confirm-delete-preset': doDeletePreset(el.dataset.id); break;
    case 'confirm-restore-backup': doRestoreBackup(el.dataset.id); break;
    case 'confirm-prune': doPrune(); break;
    case 'search-pick': onSearchPick(el); break;
    case 'new-export': newExport(el.dataset.mode); break;
    case 'quick-folder': openFolder(el.dataset.id, { step: 'files' }); break;
    case 'use-preset': usePreset(el.dataset.id); break;
    case 'set-mode': setMode(el.dataset.mode); break;
    case 'goto-step': gotoStep(el.dataset.step); break;
    case 'next-step': nextStep(); break;
    case 'prev-step': prevStep(); break;
    case 'pick-folder': pickFolder(el.dataset.id); break;
    case 'use-custom-path': useCustomPath(); break;
    case 'change-folder': changeFolder(); break;
    case 'select-all': { const f = currentFolder(); state.convert.selected = new Set(f ? f.files.map((x) => x.id) : []); render(); break; }
    case 'clear-selection': state.convert.selected = new Set(); render(); break;
    case 'pick-preset': pickPreset(el.dataset.id); break;
    case 'delete-preset': askDeletePreset(el.dataset.id); break;
    case 'set-setting': setSetting(el.dataset.key, el.dataset.value); break;
    case 'toggle-setting': toggleSetting(el.dataset.key); break;
    case 'set-bitrate-custom': setBitrateCustom(); break;
    case 'start-convert': startConversion(); break;
    case 'dup-preset': duplicatePreset(el.dataset.id); break;
    case 'new-preset-for': newPresetFor(el.dataset.folder); break;
    case 'set-hist-tab': state.histTab = el.dataset.tab; render(); break;
    case 'restore-backup': askRestoreBackup(el.dataset.id); break;
    case 'prune-backups': askPrune(); break;
    case 'add-rule': state.rules.push({ field: 'Album', search: '', replace: '' }); syncRulesDirty(); render(); break;
    case 'del-rule': state.rules.splice(Number(el.dataset.idx), 1); syncRulesDirty(); render(); break;
    case 'save-rules': saveRules(); break;
    case 'reset-rules': state.rules = clone(state.savedRules); syncRulesDirty(); render(); break;
    case 'set-accent': state.accent = el.dataset.accent; applyAccent(); render(); break;
    case 'recheck-env': recheckEnv(); break;
  }
}

function onInput(e) {
  const t = e.target;
  if (t.id === 'searchInput') {
    state.search.q = t.value;
    state.search.open = t.value.trim().length > 0;
    renderSearchResults();
    return;
  }
  const bind = t.dataset ? t.dataset.bind : null;
  if (bind) {
    const c = state.convert;
    if (bind === 'output_path') c.settings.output_path = t.value;
    else if (bind === 'artwork_max_dimension') {
      const n = parseInt(t.value, 10);
      if (!isNaN(n) && n > 0) c.settings.artwork_max_dimension = Math.min(20000, n);
    } else if (bind === 'max_workers') {
      c.settings.max_workers = Number(t.value);
      const o = $('#workersOut'); if (o) o.textContent = t.value;
    } else if (bind === 'default_workers') {
      state.settings.workers = Number(t.value);
      const o = $('#defaultWorkersOut'); if (o) o.textContent = t.value;
    }
    return;
  }
  if (t.id === 'presetNameInput') {
    const c = state.convert;
    c.presetName = t.value; c.presetNameTouched = true;
    const hint = $('#presetNameHint'); const folder = currentFolder();
    if (hint && folder) {
      hint.className = 'hint-line ' + (hasDupPresetName(folder, c) ? 'warn' : 'ok');
      hint.innerHTML = presetNameHintHTML(folder, c);
    }
    return;
  }
  if (t.id === 'customBitrateInput') {
    const n = parseInt(t.value, 10);
    if (!isNaN(n) && n >= 32 && n <= 1000) state.convert.settings.bitrate = n + 'k';
    return;
  }
  if (t.id === 'customPathInput') { state.convert.customPath = t.value; return; }
  if (t.dataset && t.dataset.rule) {
    const idx = Number(t.dataset.idx), key = t.dataset.rule;
    if (state.rules[idx]) { state.rules[idx][key] = t.value; syncRulesDirty(); updateRulesButtons(); }
  }
}

function onChange(e) {
  const t = e.target;
  if (t.dataset && t.dataset.fileId !== undefined) {
    const c = state.convert;
    if (t.checked) c.selected.add(t.dataset.fileId); else c.selected.delete(t.dataset.fileId);
    render();
    return;
  }
  if (t.id === 'customBitrateInput') {
    let n = parseInt(t.value, 10);
    if (isNaN(n)) n = 512;
    n = Math.min(1000, Math.max(32, n));
    state.convert.settings.bitrate = n + 'k';
    render();
    return;
  }
  if (t.dataset && t.dataset.bind === 'artwork_max_dimension') {
    let n = parseInt(t.value, 10);
    if (isNaN(n) || n < 1) n = BASE_SETTINGS.artwork_max_dimension;
    n = Math.min(20000, n);
    state.convert.settings.artwork_max_dimension = n;
    t.value = n;
    return;
  }
  if (t.dataset && t.dataset.rule) {
    const idx = Number(t.dataset.idx), key = t.dataset.rule;
    if (state.rules[idx]) { state.rules[idx][key] = t.value; syncRulesDirty(); updateRulesButtons(); }
  }
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    if (state.modal) { closeModal(); return; }
    if (state.search.open) { closeSearch(); renderSearchResults(); const inp = $('#searchInput'); if (inp) inp.blur(); return; }
    if (state.queueOpen) { state.queueOpen = false; renderQueue(); return; }
  }
  const tag = (e.target && e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const inp = $('#searchInput'); if (inp) { inp.focus(); inp.select(); }
    return;
  }
  if (e.key === '/' && !typing) {
    e.preventDefault();
    const inp = $('#searchInput'); if (inp) { inp.focus(); inp.select(); }
    return;
  }
  if (e.key === 'Enter' && e.target) {
    if (e.target.id === 'customPathInput') { e.preventDefault(); useCustomPath(); }
    else if (e.target.id === 'presetNameInput') { e.preventDefault(); e.target.blur(); }
  }
}

/* ---------- Init ---------- */
function init() {
  FOLDERS.forEach((f) => f.files.forEach((file) => { if (file.existing) state.existing.add(file.id); }));
  state.convert.settings = defaultSettings();
  state.convert.presetName = suggestPresetName(state.convert.settings);
  applyAccent();

  const app = $('#app');
  app.addEventListener('click', onClick);
  app.addEventListener('input', onInput);
  app.addEventListener('change', onChange);
  $('#modalRoot').addEventListener('click', onClick);
  $('#toasts').addEventListener('click', onClick);
  document.addEventListener('keydown', onKeydown);

  const searchInput = $('#searchInput');
  searchInput.addEventListener('focus', () => {
    if (state.search.q.trim()) { state.search.open = true; renderSearchResults(); }
  });

  render();
}

document.addEventListener('DOMContentLoaded', init);
