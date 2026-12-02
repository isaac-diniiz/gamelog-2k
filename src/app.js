'use strict';
/* GameLog 2K — interface (renderer) */

// Ponte com o Electron; fora dele (pré-visualização no navegador) usa localStorage.
const api = window.gamelog || createBrowserFallback();

function createBrowserFallback() {
  const KEY = 'gamelog2k';
  const put = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* ignore */ } };
  return {
    load: async () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
    save: async (d) => { put(d); return true; },
    saveSync: (d) => { put(d); return true; },
    saveFile: async ({ name, content }) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([content]));
      a.download = name;
      a.click();
      return name;
    },
    openJson: async () => null,
    dataPath: async () => '(armazenamento do navegador)',
    openDataFolder: () => {},
    version: async () => 'preview',
    minimize() {}, toggleMaximize() {}, close() {},
    onWindowState() {},
  };
}

// ---------- constantes ----------
const COLS = [
  { key: 'title', label: 'Jogo', type: 'text', width: 220 },
  { key: 'platform', label: 'Plataforma', type: 'text', list: 'dl-platforms', width: 120 },
  { key: 'genre', label: 'Gênero', type: 'text', list: 'dl-genres', width: 110 },
  { key: 'status', label: 'Status', type: 'status', width: 122 },
  { key: 'progress', label: 'Progresso', type: 'progress', width: 128 },
  { key: 'rating', label: 'Nota', type: 'rating', width: 100 },
  { key: 'hours', label: 'Horas', type: 'number', width: 78 },
  { key: 'start', label: 'Início', type: 'date', width: 94 },
  { key: 'end', label: 'Fim', type: 'date', width: 94 },
  { key: 'notes', label: 'Anotações', type: 'text' },
];
const STATUSES = [
  { id: 'playing', label: 'Jogando', icon: '▶' },
  { id: 'finished', label: 'Finalizado', icon: '★' },
  { id: 'paused', label: 'Pausado', icon: '❚❚' },
  { id: 'wishlist', label: 'Quero jogar', icon: '♥' },
  { id: 'dropped', label: 'Abandonado', icon: '✖' },
];
const STATUS_MAP = Object.fromEntries(STATUSES.map((s) => [s.id, s]));
const TABS = [
  { id: 'all', label: 'Todos', icon: '✦' },
  { id: 'playing', label: 'Jogando', icon: '▶' },
  { id: 'finished', label: 'Finalizados', icon: '★' },
  { id: 'paused', label: 'Pausados', icon: '❚❚' },
  { id: 'wishlist', label: 'Quero jogar', icon: '♥' },
  { id: 'dropped', label: 'Abandonados', icon: '✖' },
];
const THEMES = ['aqua', 'bubblegum', 'cyber'];
const DEFAULT_PLATFORMS = ['PC', 'Steam Deck', 'PlayStation 5', 'PlayStation 4', 'PlayStation 2', 'Xbox Series X|S', 'Xbox One',
  'Xbox 360', 'Nintendo Switch', 'Nintendo Switch 2', 'Nintendo 3DS', 'Nintendo DS', 'Game Boy Advance', 'GameCube', 'Wii', 'Mobile', 'Emulador'];
const DEFAULT_GENRES = ['Ação', 'Aventura', 'RPG', 'JRPG', 'Plataforma', 'Metroidvania', 'Roguelike', 'Soulslike', 'FPS', 'Corrida',
  'Luta', 'Esporte', 'Estratégia', 'Puzzle', 'Terror', 'Simulação', 'Mundo aberto', 'Ritmo', 'Visual novel', 'Indie'];

// ---------- utilidades ----------
const $ = (s, root = document) => root.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pad2 = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const fmtDate = (s) => (s ? s.split('-').reverse().join('/') : '');
const fmtHours = (n) => (n ? `${String(Math.round(n * 10) / 10).replace('.', ',')}h` : '');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const str = (v) => (v == null ? '' : String(v).slice(0, 2000));
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const toNum = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const colLetter = (i) => String.fromCharCode(65 + i);
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

function normalizeGame(g) {
  g = g && typeof g === 'object' ? g : {};
  return {
    id: typeof g.id === 'string' && g.id ? g.id : uid(),
    title: str(g.title).trim(),
    platform: str(g.platform).trim(),
    genre: str(g.genre).trim(),
    status: STATUS_MAP[g.status] ? g.status : 'playing',
    progress: Math.round(clamp(toNum(g.progress), 0, 100)),
    rating: Math.round(clamp(toNum(g.rating), 0, 5)),
    hours: Math.round(clamp(toNum(g.hours), 0, 99999) * 10) / 10,
    start: isDate(g.start) ? g.start : '',
    end: isDate(g.end) ? g.end : '',
    notes: str(g.notes),
    createdAt: Number(g.createdAt) || Date.now(),
  };
}

function sanitizePrefs(p) {
  const out = {};
  if (THEMES.includes(p.theme)) out.theme = p.theme;
  if (typeof p.sound === 'boolean') out.sound = p.sound;
  if (typeof p.sparkles === 'boolean') out.sparkles = p.sparkles;
  if (p.sortKey === null || COLS.some((c) => c.key === p.sortKey)) out.sortKey = p.sortKey;
  if (p.sortDir === 1 || p.sortDir === -1) out.sortDir = p.sortDir;
  if (TABS.some((t) => t.id === p.tab)) out.tab = p.tab;
  return out;
}

// ---------- estado ----------
const db = {
  version: 1,
  games: [],
  prefs: { theme: 'aqua', sound: true, sparkles: true, sortKey: null, sortDir: 1, tab: 'all' },
};
let view = [];
let selId = null;
let selCol = 0;
let selRowHint = 0;
let editing = null;
let search = '';
let modalOpen = false;
const undoStack = [];

const el = {
  thead: $('#thead'), tbody: $('#tbody'), colgroup: $('#colgroup'), tabs: $('#tabs'),
  scroll: $('#grid-scroll'), empty: $('#empty'), search: $('#search'),
  fxRef: $('#fx-ref'), fxVal: $('#fx-val'), sbCount: $('#sb-count'), sbSave: $('#sb-save'),
  toast: $('#toast'), sparks: $('#sparks'), undo: $('#btn-undo'),
};

// ---------- salvamento ----------
let saveTimer = null;
let dirty = false;

function scheduleSave() {
  dirty = true;
  setSaveStatus('saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 400);
}
async function flushSave() {
  clearTimeout(saveTimer);
  if (!dirty) return;
  dirty = false;
  try {
    await api.save(db);
    setSaveStatus('saved');
  } catch (err) {
    dirty = true;
    setSaveStatus('error');
    console.error(err);
  }
}
function setSaveStatus(s) {
  el.sbSave.classList.toggle('err', s === 'error');
  if (s === 'saving') el.sbSave.textContent = '💾 Salvando…';
  else if (s === 'error') el.sbSave.textContent = '✖ Erro ao salvar!';
  else { const d = new Date(); el.sbSave.textContent = `✔ Salvo às ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
}
window.addEventListener('beforeunload', () => {
  if (editing) commitEdit(null);
  if (dirty) api.saveSync(db);
});

// ---------- alterações + desfazer ----------
function mutate(fn) {
  undoStack.push(JSON.stringify(db.games));
  if (undoStack.length > 100) undoStack.shift();
  fn();
  scheduleSave();
  render();
}
function undo() {
  if (editing) cancelEdit();
  if (!undoStack.length) { toast('Nada para desfazer.'); SFX.err(); return; }
  db.games = JSON.parse(undoStack.pop());
  scheduleSave();
  render();
  SFX.click();
  toast('↶ Desfeito!');
}

function setField(g, key, val) {
  const prev = g[key];
  g[key] = val;
  if (key === 'status' && val !== prev) {
    if (val === 'finished') {
      if (!g.end) g.end = today();
      if (g.progress < 100) g.progress = 100;
      setTimeout(() => celebrate(g), 30);
    }
    if (val === 'playing' && !g.start) g.start = today();
    const tab = db.prefs.tab;
    if (tab !== 'all' && tab !== val) {
      const t = TABS.find((x) => x.id === val);
      toast(`"${g.title || 'Sem título'}" foi para a aba ${t.icon} ${t.label}`);
    }
  }
}

// ---------- visão (filtro + ordenação) ----------
function compare(a, b, k, d) {
  let va = a[k], vb = b[k];
  if (k === 'status') return (STATUSES.findIndex((s) => s.id === va) - STATUSES.findIndex((s) => s.id === vb)) * d;
  if (typeof va === 'number') return (va - vb) * d;
  if (!va && !vb) return 0;
  if (!va) return 1; // vazios sempre no fim
  if (!vb) return -1;
  return collator.compare(va, vb) * d;
}
function computeView() {
  const q = search.trim().toLocaleLowerCase('pt-BR');
  const tab = db.prefs.tab;
  let list = db.games.filter((g) =>
    (tab === 'all' || g.status === tab) &&
    (!q || [g.title, g.platform, g.genre, g.notes].some((v) => v.toLocaleLowerCase('pt-BR').includes(q))));
  const { sortKey, sortDir } = db.prefs;
  if (sortKey) list = list.slice().sort((a, b) => compare(a, b, sortKey, sortDir));
  return list;
}

// ---------- renderização ----------
function render() {
  view = computeView();
  if (view.length) {
    if (!view.some((g) => g.id === selId)) selId = view[clamp(selRowHint, 0, view.length - 1)].id;
  } else {
    selId = null;
  }
  renderTabs();
  renderStats();
  renderHead();
  renderBody();
  renderDatalists();
  el.undo.disabled = !undoStack.length;
  el.sbCount.textContent = `${view.length} de ${db.games.length} jogo${db.games.length === 1 ? '' : 's'}`;
  updateSelection(false);
}

function renderTabs() {
  el.tabs.innerHTML = TABS.map((t) => {
    const n = t.id === 'all' ? db.games.length : db.games.filter((g) => g.status === t.id).length;
    return `<button class="tab${db.prefs.tab === t.id ? ' active' : ''}" data-tab="${t.id}">` +
      `<span>${t.icon}</span> ${t.label} <span class="badge">${n}</span></button>`;
  }).join('');
}

function setLcd(id, n, digits) {
  const node = document.getElementById(id);
  node.textContent = String(Math.round(n)).padStart(digits, '0');
  node.dataset.ghost = '8'.repeat(Math.max(digits, node.textContent.length));
}
function renderStats() {
  const count = (s) => db.games.filter((g) => g.status === s).length;
  setLcd('lcd-total', db.games.length, 4);
  setLcd('lcd-playing', count('playing'), 4);
  setLcd('lcd-finished', count('finished'), 4);
  setLcd('lcd-hours', db.games.reduce((s, g) => s + g.hours, 0), 5);
}

function renderColgroup() {
  el.colgroup.innerHTML = '<col style="width:46px">' +
    COLS.map((c) => (c.width ? `<col style="width:${c.width}px">` : '<col>')).join('');
}

function renderHead() {
  const { sortKey, sortDir } = db.prefs;
  el.thead.innerHTML = '<tr><th class="corner" title="GameLog 2K">✦</th>' + COLS.map((c, i) => {
    const ind = sortKey === c.key ? `<span class="sort-ind">${sortDir === 1 ? '▲' : '▼'}</span>` : '';
    return `<th data-key="${c.key}" title="Ordenar por ${c.label}"><span class="col-letter">${colLetter(i)}</span>${c.label}${ind}</th>`;
  }).join('') + '</tr>';
}

function cellHTML(g, c) {
  switch (c.type) {
    case 'status': {
      const s = STATUS_MAP[g.status];
      return `<span class="chip st-${s.id}">${s.icon} ${s.label}</span>`;
    }
    case 'progress':
      return `<div class="xp"><div class="xp-fill${g.progress >= 100 ? ' full' : ''}" style="width:${g.progress}%"></div></div>` +
        `<span class="xp-pct">${g.progress}%</span>`;
    case 'rating':
      return `<span class="stars" title="Clique para dar nota">${[5, 4, 3, 2, 1].map((i) =>
        `<span class="star${i <= g.rating ? ' on' : ''}" data-star="${i}">★</span>`).join('')}</span>`;
    case 'number': return esc(fmtHours(g[c.key]));
    case 'date': return esc(fmtDate(g[c.key]));
    default: return esc(g[c.key]);
  }
}

function renderBody() {
  const rows = view.map((g, r) =>
    `<tr data-id="${esc(g.id)}"><th class="rownum">${r + 1}</th>` +
    COLS.map((c, ci) => `<td data-c="${ci}" class="t-${c.type}${c.key === 'title' ? ' t-text-title' : ''}">${cellHTML(g, c)}</td>`).join('') +
    '</tr>');
  const ghosts = Math.max(3, 24 - view.length);
  const ghostCells = COLS.map(() => '<td></td>').join('');
  for (let i = 0; i < ghosts; i++) {
    rows.push(`<tr class="ghost" title="Duplo clique para adicionar um jogo"><th class="rownum">${view.length + i + 1}</th>${ghostCells}</tr>`);
  }
  el.tbody.innerHTML = rows.join('');
  el.empty.hidden = view.length > 0;
  if (!view.length) {
    $('.empty-title', el.empty).textContent = search ? '✧ Nada encontrado ✧' : '✧ Nenhum jogo por aqui ✧';
  }
}

let lastDatalistKey = '';
function renderDatalists() {
  const uniq = (base, key) => [...new Set([...base, ...db.games.map((g) => g[key]).filter(Boolean)])]
    .sort((a, b) => collator.compare(a, b));
  const plats = uniq(DEFAULT_PLATFORMS, 'platform');
  const genres = uniq(DEFAULT_GENRES, 'genre');
  const keyStr = plats.join('|') + '#' + genres.join('|');
  if (keyStr === lastDatalistKey) return;
  lastDatalistKey = keyStr;
  $('#dl-platforms').innerHTML = plats.map((p) => `<option value="${esc(p)}">`).join('');
  $('#dl-genres').innerHTML = genres.map((p) => `<option value="${esc(p)}">`).join('');
}

// ---------- seleção ----------
const selRow = () => view.findIndex((g) => g.id === selId);

function plainValue(g, c) {
  switch (c.type) {
    case 'status': return `${STATUS_MAP[g.status].icon} ${STATUS_MAP[g.status].label}`;
    case 'progress': return `${g.progress}%`;
    case 'rating': return `${'★'.repeat(g.rating)}${'☆'.repeat(5 - g.rating)}  (${g.rating}/5)`;
    case 'number': return fmtHours(g.hours) || '0h';
    case 'date': return fmtDate(g[c.key]);
    default: return g[c.key];
  }
}

function updateSelection(scroll) {
  el.tbody.querySelectorAll('td.sel').forEach((n) => n.classList.remove('sel'));
  el.tbody.querySelectorAll('tr.row-sel').forEach((n) => n.classList.remove('row-sel'));
  el.thead.querySelectorAll('th.col-sel').forEach((n) => n.classList.remove('col-sel'));
  const r = selRow();
  if (r < 0) {
    el.fxRef.textContent = '—';
    el.fxVal.textContent = '';
    return;
  }
  selRowHint = r;
  const tr = el.tbody.rows[r];
  const td = tr.cells[selCol + 1];
  tr.classList.add('row-sel');
  td.classList.add('sel');
  el.thead.rows[0].cells[selCol + 1].classList.add('col-sel');
  el.fxRef.textContent = `${colLetter(selCol)}${r + 1}`;
  el.fxVal.textContent = plainValue(view[r], COLS[selCol]);
  if (scroll) td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function select(r, c, scroll = true) {
  if (!view.length) { selId = null; updateSelection(false); return; }
  r = clamp(r, 0, view.length - 1);
  selCol = clamp(c, 0, COLS.length - 1);
  selId = view[r].id;
  updateSelection(scroll);
}

function moveSel(dir) {
  const r = selRow();
  if (r < 0) { select(0, 0); return; }
  if (dir === 'up') select(r - 1, selCol);
  else if (dir === 'down') select(r + 1, selCol);
  else if (dir === 'left') select(r, selCol - 1);
  else if (dir === 'right') select(r, selCol + 1);
}

// ---------- edição de células ----------
function startEdit(initial) {
  if (editing) return;
  const r = selRow();
  if (r < 0) return;
  const c = COLS[selCol];
  if (c.type === 'rating') return;
  const g = view[r];
  const td = el.tbody.rows[r].cells[selCol + 1];
  td.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  let input;
  if (c.type === 'status') {
    input = document.createElement('select');
    input.innerHTML = STATUSES.map((s) => `<option value="${s.id}">${s.icon} ${s.label}</option>`).join('');
    input.value = g.status;
  } else {
    input = document.createElement('input');
    input.type = c.type === 'date' ? 'date' : (c.type === 'number' || c.type === 'progress') ? 'number' : 'text';
    if (c.type === 'progress') { input.min = '0'; input.max = '100'; input.step = '5'; }
    if (c.type === 'number') { input.min = '0'; input.step = '0.5'; }
    if (c.type === 'date') input.max = '9999-12-31';
    if (c.type === 'text') { input.maxLength = 2000; input.spellcheck = false; input.autocomplete = 'off'; }
    if (c.list) input.setAttribute('list', c.list);
    if (initial != null) input.value = initial;
    else if (c.type === 'number') input.value = g[c.key] || '';
    else input.value = g[c.key];
  }
  input.className = 'editor';
  td.classList.add('editing');
  td.appendChild(input);
  editing = { id: g.id, key: c.key, type: c.type, el: input };

  input.focus();
  if (input.tagName === 'INPUT' && input.type === 'text') {
    if (initial != null) input.setSelectionRange(input.value.length, input.value.length);
    else input.select();
  }
  input.addEventListener('keydown', onEditorKey);
  input.addEventListener('blur', () => commitEdit(null));
  if (c.type === 'status') {
    input.addEventListener('change', () => commitEdit(null));
    try { input.showPicker(); } catch { /* sem gesto do usuário */ }
  }
}

function onEditorKey(e) {
  e.stopPropagation();
  if (e.key === 'Enter') { e.preventDefault(); commitEdit('down'); }
  else if (e.key === 'Tab') { e.preventDefault(); commitEdit(e.shiftKey ? 'left' : 'right'); }
  else if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
  else if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); commitEdit(null); flushSave(); }
}

function parseVal(type, v) {
  switch (type) {
    case 'progress': return v === '' ? 0 : Math.round(clamp(toNum(v), 0, 100));
    case 'number': return v === '' ? 0 : Math.round(clamp(toNum(v), 0, 99999) * 10) / 10;
    case 'date': return isDate(v) ? v : '';
    case 'status': return STATUS_MAP[v] ? v : 'playing';
    default: return String(v).trim().slice(0, 2000);
  }
}

function commitEdit(move) {
  if (!editing) return;
  const ed = editing;
  editing = null;
  const g = db.games.find((x) => x.id === ed.id);
  if (g) {
    const v = parseVal(ed.type, ed.el.value);
    if (v !== g[ed.key]) {
      if (ed.key === 'status' && v === 'finished') SFX.win();
      mutate(() => setField(g, ed.key, v));
    } else {
      render();
    }
  } else {
    render();
  }
  if (move) moveSel(move);
}

function cancelEdit() {
  if (!editing) return;
  editing = null;
  render();
}

function clearCell() {
  const r = selRow();
  if (r < 0) return;
  const c = COLS[selCol];
  const g = view[r];
  if (c.type === 'status') return;
  const empty = ['text', 'date'].includes(c.type) ? '' : 0;
  if (g[c.key] === empty) return;
  mutate(() => setField(g, c.key, empty));
}

function setRating(g, n) {
  mutate(() => setField(g, 'rating', g.rating === n ? 0 : n));
  SFX.star(n);
}

// ---------- ações ----------
function newGame() {
  if (editing) commitEdit(null);
  const tab = db.prefs.tab;
  const status = tab !== 'all' ? tab : 'playing';
  const g = normalizeGame({
    status,
    progress: status === 'finished' ? 100 : 0,
    start: status === 'playing' || status === 'finished' ? today() : '',
    end: status === 'finished' ? today() : '',
  });
  if (search) { search = ''; el.search.value = ''; }
  mutate(() => db.games.unshift(g));
  SFX.add();
  const r = view.findIndex((x) => x.id === g.id);
  select(r, 0);
  startEdit();
}

async function deleteSelected() {
  if (editing) commitEdit(null);
  const r = selRow();
  if (r < 0) { toast('Selecione um jogo primeiro.'); SFX.err(); return; }
  const g = view[r];
  const ok = await dialog({
    title: 'Excluir jogo',
    icon: '⚠️',
    message: `Tem certeza que deseja excluir <b>${esc(g.title || '(sem título)')}</b>?<br><small>Dá para desfazer com <span class="kbd">Ctrl+Z</span>.</small>`,
    buttons: [{ label: 'Cancelar', value: false }, { label: 'Excluir', value: true, primary: true, danger: true }],
  });
  if (!ok) return;
  mutate(() => { db.games = db.games.filter((x) => x.id !== g.id); });
  SFX.del();
  toast(`🗑 "${g.title || 'Sem título'}" excluído.`);
}

function setSort(key) {
  const p = db.prefs;
  if (p.sortKey !== key) { p.sortKey = key; p.sortDir = 1; }
  else if (p.sortDir === 1) p.sortDir = -1;
  else { p.sortKey = null; p.sortDir = 1; }
  scheduleSave();
  render();
  updateSelection(true);
  SFX.click();
}

function setTab(id) {
  if (editing) commitEdit(null);
  db.prefs.tab = id;
  selRowHint = 0;
  scheduleSave();
  render();
  el.scroll.scrollTop = 0;
  SFX.click();
}

function toCSV() {
  const q = (v) => { const s = String(v ?? ''); return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const header = ['Jogo', 'Plataforma', 'Gênero', 'Status', 'Progresso (%)', 'Nota (0-5)', 'Horas', 'Início', 'Fim', 'Anotações'];
  const rows = db.games.map((g) => [g.title, g.platform, g.genre, STATUS_MAP[g.status].label, g.progress, g.rating,
    String(g.hours).replace('.', ','), fmtDate(g.start), fmtDate(g.end), g.notes]);
  return '﻿' + [header, ...rows].map((r) => r.map(q).join(';')).join('\r\n');
}

async function exportFile(kind) {
  if (editing) commitEdit(null);
  const stamp = today();
  try {
    const saved = kind === 'csv'
      ? await api.saveFile({ kind: 'csv', name: `gamelog-2k-${stamp}.csv`, content: toCSV() })
      : await api.saveFile({ kind: 'json', name: `gamelog-2k-backup-${stamp}.json`, content: JSON.stringify({ ...db, exportedAt: new Date().toISOString() }, null, 2) });
    if (saved) { toast(`✔ Arquivo salvo:\n${saved}`); SFX.add(); }
  } catch (err) {
    console.error(err);
    dialog({ title: 'Erro', icon: '❌', message: 'Não foi possível salvar o arquivo.', buttons: [{ label: 'OK', value: null, primary: true }] });
  }
}

async function importBackup() {
  if (editing) commitEdit(null);
  let res;
  try { res = await api.openJson(); } catch (err) { console.error(err); res = { error: true }; }
  if (!res) return;
  let arr = null;
  if (!res.error) {
    try {
      const data = JSON.parse(res.content);
      arr = Array.isArray(data) ? data : Array.isArray(data?.games) ? data.games : null;
    } catch { arr = null; }
  }
  if (!arr) {
    SFX.err();
    await dialog({ title: 'Importar backup', icon: '❌', message: 'Esse arquivo não parece ser um backup do GameLog 2K.', buttons: [{ label: 'OK', value: null, primary: true }] });
    return;
  }
  const games = arr.map(normalizeGame);
  const choice = await dialog({
    title: 'Importar backup',
    icon: '📀',
    message: `Encontrei <b>${games.length}</b> jogo(s) em <i>${esc(res.name)}</i>.<br>Como você quer importar?<br>` +
      '<small><b>Mesclar</b> mantém sua lista e adiciona/atualiza os jogos do arquivo.<br><b>Substituir</b> troca a lista inteira pela do arquivo.</small>',
    cancel: null,
    buttons: [{ label: 'Cancelar', value: null }, { label: 'Substituir tudo', value: 'replace' }, { label: 'Mesclar', value: 'merge', primary: true }],
  });
  if (!choice) return;
  mutate(() => {
    if (choice === 'replace') db.games = games;
    else {
      const byId = new Map(db.games.map((g) => [g.id, g]));
      for (const g of games) byId.set(g.id, g);
      db.games = [...byId.values()];
    }
  });
  SFX.add();
  toast(`✔ ${games.length} jogo(s) importado(s)!`);
}

async function about() {
  const [p, v] = await Promise.all([api.dataPath(), api.version()]);
  const r = await dialog({
    title: 'Sobre o GameLog 2K',
    icon: '💿',
    message: `<div class="about-logo">GameLog<span>2K</span></div>
      Versão ${esc(v)} · 100% offline, nada sai do seu PC.<br>
      Seus dados ficam salvos em:<br><code>${esc(p)}</code><br><br>
      <b>Atalhos</b><br>
      <span class="kbd">Duplo clique</span> <span class="kbd">Enter</span> <span class="kbd">F2</span> editar célula<br>
      <span class="kbd">Setas</span> <span class="kbd">Tab</span> navegar · <span class="kbd">Esc</span> cancelar · <span class="kbd">Del</span> limpar célula<br>
      <span class="kbd">Ctrl+N</span> novo jogo · <span class="kbd">Ctrl+Z</span> desfazer · <span class="kbd">Ctrl+F</span> buscar<br>
      <span class="kbd">Ctrl+Del</span> excluir jogo · <span class="kbd">0–5</span> na coluna Nota · <span class="kbd">1–5</span> na coluna Status`,
    cancel: null,
    buttons: [{ label: 'Abrir pasta de dados', value: 'open' }, { label: 'OK', value: null, primary: true }],
  });
  if (r === 'open') api.openDataFolder();
}

// ---------- diálogo estilo XP ----------
function dialog(opts) {
  const { title, message, icon = '💬', buttons } = opts;
  const cancelValue = 'cancel' in opts ? opts.cancel : buttons[0].value;
  return new Promise((resolve) => {
    modalOpen = true;
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
      <div class="modal-title"><span>${esc(title)}</span><button class="tb-btn close" data-x="1" title="Fechar">✕</button></div>
      <div class="modal-body"><div class="modal-icon">${icon}</div><div class="modal-msg">${message}</div></div>
      <div class="modal-btns">${buttons.map((b, i) =>
        `<button class="gel${b.primary ? '' : ' silver'}${b.danger ? ' danger' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>
    </div>`;
    document.body.appendChild(wrap);
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(cancelValue); }
      else if (e.key === 'Tab') {
        const btns = [...wrap.querySelectorAll('.modal-btns button')];
        const i = btns.indexOf(document.activeElement);
        e.preventDefault();
        btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
      }
    };
    const close = (v) => {
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      modalOpen = false;
      resolve(v);
    };
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.x) close(cancelValue);
      else close(buttons[+b.dataset.i].value);
    });
    document.addEventListener('keydown', onKey, true);
    const primary = wrap.querySelector('.modal-btns .gel:not(.silver)') || wrap.querySelector('.modal-btns button');
    primary.focus();
  });
}

// ---------- toast ----------
let toastTimer = null;
function toast(msg) {
  el.toast.textContent = msg;
  el.toast.style.whiteSpace = 'pre-line';
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2600);
}

// ---------- sons (sintetizados, sem arquivos) ----------
let actx = null;
function beep(notes, type = 'square', vol = 0.035) {
  if (!db.prefs.sound) return;
  try {
    actx = actx || new AudioContext();
    let t = actx.currentTime + 0.01;
    for (const [f, d] of notes) {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(actx.destination);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d * 0.75;
    }
  } catch { /* sem áudio */ }
}
const SFX = {
  click: () => beep([[1320, 0.04]], 'sine', 0.05),
  add: () => beep([[523, 0.07], [659, 0.07], [784, 0.11]]),
  del: () => beep([[440, 0.07], [330, 0.07], [220, 0.14]]),
  err: () => beep([[180, 0.12], [150, 0.16]], 'sawtooth', 0.03),
  star: (n) => beep([[600 + n * 120, 0.06], [900 + n * 140, 0.08]], 'triangle', 0.06),
  win: () => beep([[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.12], [784, 0.08], [1047, 0.35]]),
};

// ---------- efeitos ----------
function celebrate(g) {
  const wrap = document.createElement('div');
  wrap.className = 'celebrate';
  wrap.innerHTML = `<div class="wordart">VOCÊ ZEROU!</div><div class="celebrate-sub">★ ${esc(g.title || 'Jogo')} finalizado ★</div>`;
  const chars = ['★', '✦', '✧', '♥', '✪'];
  const colors = ['#ff2d95', '#ffb800', '#3dff6a', '#22c7ff', '#a24bff', '#fff'];
  for (let i = 0; i < 34; i++) {
    const s = document.createElement('span');
    s.className = 'burst';
    s.textContent = chars[i % chars.length];
    const a = Math.random() * Math.PI * 2;
    const dist = 160 + Math.random() * 280;
    s.style.setProperty('--dx', `${Math.cos(a) * dist}px`);
    s.style.setProperty('--dy', `${Math.sin(a) * dist}px`);
    s.style.setProperty('--rot', `${(Math.random() * 720 - 360) | 0}deg`);
    s.style.color = colors[i % colors.length];
    wrap.appendChild(s);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 2500);
}

let lastSpark = 0;
document.addEventListener('mousemove', (e) => {
  if (!db.prefs.sparkles) return;
  const now = performance.now();
  if (now - lastSpark < 40) return;
  lastSpark = now;
  const s = document.createElement('span');
  s.className = 'spark';
  s.textContent = '✦✧★⋆'[(Math.random() * 4) | 0];
  s.style.left = `${e.clientX + 8}px`;
  s.style.top = `${e.clientY + 10}px`;
  s.style.setProperty('--h', String((Math.random() * 360) | 0));
  s.addEventListener('animationend', () => s.remove());
  el.sparks.appendChild(s);
});

// ---------- preferências ----------
function applyPrefs() {
  document.documentElement.dataset.theme = db.prefs.theme;
  document.querySelectorAll('.skin').forEach((b) => b.classList.toggle('active', b.dataset.skin === db.prefs.theme));
  $('#tg-sound').setAttribute('aria-pressed', String(db.prefs.sound));
  $('#tg-sparkles').setAttribute('aria-pressed', String(db.prefs.sparkles));
}

// ---------- eventos ----------
el.tbody.addEventListener('mousedown', (e) => {
  if (editing && editing.el.contains(e.target)) return;
  const tr = e.target.closest('tr');
  if (!tr || tr.classList.contains('ghost')) { if (editing) commitEdit(null); return; }
  const id = tr.dataset.id;
  const td = e.target.closest('td');
  const c = td ? +td.dataset.c : 0;
  if (editing) commitEdit(null);
  const r = view.findIndex((g) => g.id === id);
  if (r < 0) return;
  select(r, c, false);
  const star = e.target.closest('.star');
  if (star && e.button === 0) setRating(view[r], +star.dataset.star);
});
el.tbody.addEventListener('dblclick', (e) => {
  if (editing && editing.el.contains(e.target)) return;
  const tr = e.target.closest('tr');
  if (!tr) return;
  if (tr.classList.contains('ghost')) { newGame(); return; }
  if (e.target.closest('td') && !e.target.closest('.star')) startEdit();
});
el.thead.addEventListener('click', (e) => {
  const th = e.target.closest('th[data-key]');
  if (th) { if (editing) commitEdit(null); setSort(th.dataset.key); }
});
el.tabs.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) setTab(b.dataset.tab);
});
el.search.addEventListener('input', () => {
  search = el.search.value;
  selRowHint = 0;
  render();
});
el.search.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); el.search.blur(); select(0, selCol); }
  else if (e.key === 'Escape' && !el.search.value) el.search.blur();
});

$('#btn-new').addEventListener('click', newGame);
$('#btn-del').addEventListener('click', deleteSelected);
$('#btn-undo').addEventListener('click', undo);
$('#btn-csv').addEventListener('click', () => exportFile('csv'));
$('#btn-backup').addEventListener('click', () => exportFile('json'));
$('#btn-import').addEventListener('click', importBackup);
$('#btn-about').addEventListener('click', about);
$('#tg-sound').addEventListener('click', () => {
  db.prefs.sound = !db.prefs.sound; applyPrefs(); scheduleSave(); SFX.click();
});
$('#tg-sparkles').addEventListener('click', () => {
  db.prefs.sparkles = !db.prefs.sparkles; applyPrefs(); scheduleSave(); SFX.click();
});
document.querySelectorAll('.skin').forEach((b) => b.addEventListener('click', () => {
  db.prefs.theme = b.dataset.skin; applyPrefs(); scheduleSave(); SFX.add();
}));

$('#btn-min').addEventListener('click', () => api.minimize());
$('#btn-max').addEventListener('click', () => api.toggleMaximize());
$('#btn-close').addEventListener('click', async () => {
  if (editing) commitEdit(null);
  await flushSave();
  api.close();
});
api.onWindowState((s) => {
  document.body.classList.toggle('maximized', !!s.maximized);
  $('#btn-max').textContent = s.maximized ? '❐' : '□';
  $('#btn-max').title = s.maximized ? 'Restaurar' : 'Maximizar';
});

// botões não devem roubar o foco do teclado da planilha
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && !b.closest('.modal')) b.blur();
});

document.addEventListener('keydown', (e) => {
  if (modalOpen) return;
  const active = document.activeElement;
  const inField = !!editing || (active && ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName));
  const k = e.key.toLowerCase();

  if (e.ctrlKey && !e.altKey) {
    if (k === 'n') { e.preventDefault(); newGame(); return; }
    if (k === 'f') { e.preventDefault(); if (editing) commitEdit(null); el.search.focus(); el.search.select(); return; }
    if (k === 's') { e.preventDefault(); flushSave(); toast('💾 Tudo salvo!'); return; }
    if (k === 'z' && !inField) { e.preventDefault(); undo(); return; }
    if (e.key === 'Delete' && !inField) { e.preventDefault(); deleteSelected(); return; }
  }
  if (inField || e.altKey || e.metaKey) return;
  if (!view.length) return;

  const r = selRow();
  switch (e.key) {
    case 'ArrowUp': moveSel('up'); break;
    case 'ArrowDown': moveSel('down'); break;
    case 'ArrowLeft': moveSel('left'); break;
    case 'ArrowRight': moveSel('right'); break;
    case 'Tab': moveSel(e.shiftKey ? 'left' : 'right'); break;
    case 'Home': select(e.ctrlKey ? 0 : r, 0); break;
    case 'End': select(e.ctrlKey ? view.length - 1 : r, COLS.length - 1); break;
    case 'PageUp': select(r - 15, selCol); break;
    case 'PageDown': select(r + 15, selCol); break;
    case 'Enter': case 'F2': startEdit(); break;
    case 'Delete': case 'Backspace': clearCell(); break;
    default: {
      if (e.key.length !== 1 || e.ctrlKey) return;
      const c = COLS[selCol];
      const g = view[r];
      if (!g) return;
      if (c.type === 'rating') {
        if (!/[0-5]/.test(e.key)) return;
        const n = +e.key;
        if (n === 0) { if (g.rating) mutate(() => setField(g, 'rating', 0)); } else setRating(g, n);
      } else if (c.type === 'status') {
        if (!/[1-5]/.test(e.key)) return;
        const s = STATUSES[+e.key - 1].id;
        if (s !== g.status) { if (s === 'finished') SFX.win(); mutate(() => setField(g, 'status', s)); }
      } else if (c.type === 'text' || ((c.type === 'number' || c.type === 'progress') && /[0-9.,]/.test(e.key))) {
        startEdit(e.key);
      } else if (c.type === 'date' && e.key === ' ') {
        startEdit();
      } else return;
    }
  }
  e.preventDefault();
});

// ---------- inicialização ----------
function sampleGames() {
  const t = today();
  return [
    { title: 'Hollow Knight', platform: 'PC', genre: 'Metroidvania', status: 'playing', progress: 45, rating: 5, hours: 18.5, start: t, notes: 'Exemplo — pode apagar! (selecione e Ctrl+Del)' },
    { title: 'Celeste', platform: 'Nintendo Switch', genre: 'Plataforma', status: 'finished', progress: 100, rating: 5, hours: 12, start: '2026-01-10', end: '2026-02-02', notes: 'Exemplo — zerado com todos os morangos?' },
    { title: 'Chrono Trigger', platform: 'Emulador', genre: 'JRPG', status: 'wishlist', progress: 0, rating: 0, hours: 0, notes: 'Exemplo — clássico da lista de desejos' },
  ].map(normalizeGame);
}

async function init() {
  renderColgroup();
  let data = null;
  try { data = await api.load(); } catch (err) { console.error(err); }
  if (data && typeof data === 'object') {
    if (Array.isArray(data.games)) db.games = data.games.map(normalizeGame);
    if (data.prefs && typeof data.prefs === 'object') Object.assign(db.prefs, sanitizePrefs(data.prefs));
  } else {
    db.games = sampleGames();
    scheduleSave();
  }
  applyPrefs();
  render();
  if (view.length) select(0, 0, false);
}

init();
