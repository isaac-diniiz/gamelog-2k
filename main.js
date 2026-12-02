'use strict';
/* GameLog 2K — processo principal (Electron).
 * Tudo roda localmente: qualquer requisição http(s) é bloqueada. */
const { app, BrowserWindow, ipcMain, dialog, session, Menu, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');

let win = null;

const userDir = () => app.getPath('userData');
const dataFile = () => path.join(userDir(), 'games.json');
const winFile = () => path.join(userDir(), 'window.json');

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function loadData() {
  return readJson(dataFile()) ?? readJson(dataFile() + '.bak');
}

// Escrita atômica: grava num .tmp e renomeia; mantém a versão anterior em .bak
function saveData(obj) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.games)) throw new Error('Dados inválidos');
  const file = dataFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  if (fs.existsSync(file)) {
    try { fs.copyFileSync(file, file + '.bak'); } catch { /* ignore */ }
  }
  fs.renameSync(tmp, file);
}

function visibleOnSomeDisplay(b) {
  return screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 &&
    b.y < a.y + a.height - 40 && b.y > a.y - 20);
}

function createWindow() {
  const st = readJson(winFile()) || {};
  const opts = {
    width: Number.isFinite(st.width) ? st.width : 1320,
    height: Number.isFinite(st.height) ? st.height : 840,
    minWidth: 960,
    minHeight: 600,
    frame: false,
    show: false,
    title: 'GameLog 2K',
    backgroundColor: '#9fdcff',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  };
  if (Number.isFinite(st.x) && Number.isFinite(st.y) && visibleOnSomeDisplay({ ...opts, x: st.x, y: st.y })) {
    opts.x = st.x;
    opts.y = st.y;
  }

  win = new BrowserWindow(opts);
  win.once('ready-to-show', () => (st.maximized ? win.maximize() : win.show()));
  win.loadFile(path.join(__dirname, 'src', 'index.html'));

  const sendState = () => win && !win.isDestroyed() && win.webContents.send('win:state', { maximized: win.isMaximized() });
  win.on('maximize', sendState);
  win.on('unmaximize', sendState);
  win.webContents.on('did-finish-load', sendState);

  win.on('close', () => {
    try {
      fs.writeFileSync(winFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }));
    } catch { /* ignore */ }
  });
  win.on('closed', () => { win = null; });

  // Nada de navegar para fora ou abrir janelas novas
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

// ---------- IPC ----------
ipcMain.handle('data:load', () => loadData());
ipcMain.handle('data:save', (_e, obj) => { saveData(obj); return true; });
ipcMain.on('data:saveSync', (e, obj) => {
  try { saveData(obj); e.returnValue = true; } catch { e.returnValue = false; }
});

ipcMain.handle('file:save', async (_e, opts) => {
  const { name, content, kind } = opts || {};
  const filters = kind === 'csv'
    ? [{ name: 'Planilha CSV', extensions: ['csv'] }]
    : [{ name: 'Backup JSON', extensions: ['json'] }];
  const safeName = String(name || 'exportacao').replace(/[\\/:*?"<>|]/g, '_');
  const r = await dialog.showSaveDialog(win, {
    title: 'Salvar arquivo',
    defaultPath: path.join(app.getPath('documents'), safeName),
    filters,
  });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, String(content ?? ''), 'utf8');
  return r.filePath;
});

ipcMain.handle('file:openJson', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Importar backup',
    properties: ['openFile'],
    filters: [{ name: 'Backup JSON', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  if (fs.statSync(p).size > 50 * 1024 * 1024) throw new Error('Arquivo muito grande');
  return { name: path.basename(p), content: fs.readFileSync(p, 'utf8') };
});

ipcMain.handle('app:dataPath', () => dataFile());
ipcMain.handle('app:openDataFolder', () => shell.openPath(userDir()));
ipcMain.handle('app:version', () => app.getVersion());

ipcMain.on('win:minimize', () => win?.minimize());
ipcMain.on('win:toggleMaximize', () => {
  if (!win) return;
  if (win.isMaximized()) win.unmaximize(); else win.maximize();
});
ipcMain.on('win:close', () => win?.close());

// ---------- ciclo de vida ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    // 100% offline: só recursos locais são permitidos
    session.defaultSession.webRequest.onBeforeRequest((d, cb) => {
      cb({ cancel: !/^(file|devtools|data|blob):/i.test(d.url) });
    });
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}
