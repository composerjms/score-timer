// Score Timer for Windows: one window around www/index.html, with pieces saved as real files.
//   Pieces:   Documents\Score Timer\Pieces\<id>.json   (deleted pieces move to Pieces\Deleted)
//   Settings: %APPDATA%\Score Timer\settings.json      (last piece open, window size)
// If a "Score Timer.html" sits next to the .exe, it is used instead of the built-in page,
// so an update can be a single file swap.
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

app.setName('Score Timer');
if (!app.requestSingleInstanceLock()) { app.quit(); }

const DOCS = () => path.join(app.getPath('documents'), 'Score Timer');
const PIECES = () => path.join(DOCS(), 'Pieces');
const SETTINGS = () => path.join(app.getPath('userData'), 'settings.json');

function ensure(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }
function writeAtomic(file, text) {
  ensure(path.dirname(file));
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}
function safeId(id) {
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/i.test(id)) throw new Error('Bad piece id');
  return id;
}
function readSettings() { try { return JSON.parse(fs.readFileSync(SETTINGS(), 'utf8')); } catch (e) { return {}; } }
function writeSettings(s) { try { writeAtomic(SETTINGS(), JSON.stringify(s, null, 1)); } catch (e) {} }

ipcMain.handle('list', () => {
  const dir = ensure(PIECES()), out = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    try { out.push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); } catch (e) { /* skip unreadable files */ }
  }
  return out;
});
ipcMain.handle('get', (e, id) => JSON.parse(fs.readFileSync(path.join(PIECES(), safeId(id) + '.json'), 'utf8')));
ipcMain.handle('put', (e, id, obj) => { writeAtomic(path.join(PIECES(), safeId(id) + '.json'), JSON.stringify(obj, null, 1)); return true; });
ipcMain.handle('del', (e, id) => {
  const src = path.join(PIECES(), safeId(id) + '.json');
  if (!fs.existsSync(src)) return true;
  const bin = ensure(path.join(PIECES(), 'Deleted'));
  fs.renameSync(src, path.join(bin, id + '.json'));
  return true;
});
ipcMain.handle('getSetting', (e, k) => readSettings()[k] ?? null);
ipcMain.handle('setSetting', (e, k, v) => { const s = readSettings(); s[k] = v; writeSettings(s); return true; });
ipcMain.handle('exportText', async (e, name, text) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, {
    title: 'Export piece',
    defaultPath: path.join(ensure(DOCS()), String(name).replace(/[\\/:*?"<>|]+/g, '-')),
    filters: [{ name: 'Score Timer piece', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return false;
  writeAtomic(r.filePath, text);
  return true;
});
ipcMain.handle('importText', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, {
    title: 'Import piece', defaultPath: ensure(DOCS()),
    filters: [{ name: 'Score Timer piece', extensions: ['json'] }], properties: ['openFile']
  });
  if (r.canceled || !r.filePaths[0]) return null;
  return fs.readFileSync(r.filePaths[0], 'utf8');
});
ipcMain.handle('reveal', () => shell.openPath(ensure(PIECES())));

let win = null, canClose = false;
function pagePath() {
  const beside = path.join(path.dirname(process.execPath), 'Score Timer.html');
  if (app.isPackaged && fs.existsSync(beside)) return beside;
  return path.join(__dirname, '..', 'www', 'index.html');
}
function createWindow() {
  const s = readSettings(), b = s.bounds || {};
  win = new BrowserWindow({
    width: b.width || 1280, height: b.height || 880, x: b.x, y: b.y,
    minWidth: 380, minHeight: 500, title: 'Score Timer', backgroundColor: '#ffffff', show: false,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  if (s.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.loadFile(pagePath());
  // Links open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  // Ctrl + / Ctrl - / Ctrl 0 zoom, F5 reload (handy after swapping in a new page).
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    const wc = win.webContents;
    if (i.control && (i.key === '=' || i.key === '+')) { wc.setZoomLevel(wc.getZoomLevel() + 0.5); e.preventDefault(); }
    else if (i.control && i.key === '-') { wc.setZoomLevel(wc.getZoomLevel() - 0.5); e.preventDefault(); }
    else if (i.control && i.key === '0') { wc.setZoomLevel(0); e.preventDefault(); }
    else if (i.key === 'F5') { wc.reload(); e.preventDefault(); }
  });
  // On close, let the page finish saving first (2 s at most).
  win.on('close', (e) => {
    const st = readSettings(); st.maximized = win.isMaximized(); if (!st.maximized) st.bounds = win.getBounds(); writeSettings(st);
    if (canClose) return;
    e.preventDefault();
    win.webContents.send('flush');
    setTimeout(() => { canClose = true; if (win && !win.isDestroyed()) win.close(); }, 2000);
  });
  win.on('closed', () => { win = null; });
}
ipcMain.on('flushed', () => { canClose = true; if (win && !win.isDestroyed()) win.close(); });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => { Menu.setApplicationMenu(null); createWindow(); });
app.on('window-all-closed', () => app.quit());
