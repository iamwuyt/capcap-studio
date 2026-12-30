// Cửa sổ phụ khi ghi màn hình: thanh điều khiển nổi, khung chọn vùng, và ghi tệp dần xuống đĩa
const { BrowserWindow, ipcMain, screen, desktopCapturer } = require('electron');
const fs = require('fs');
const path = require('path');

const PAGE = (f) => path.join(__dirname, '..', 'renderer', f);
const BAR = { width: 316, height: 44, openHeight: 330 };
const prefs = () => ({ preload: path.join(__dirname, 'preload-rec.js'), contextIsolation: true, nodeIntegration: false, sandbox: true });

function normalizeRect(r, bounds) {
  const x = Math.max(0, Math.min(1, r.x / bounds.width));
  const y = Math.max(0, Math.min(1, r.y / bounds.height));
  return { x, y, w: Math.min(1 - x, r.w / bounds.width), h: Math.min(1 - y, r.h / bounds.height) };
}

function setupRecording({ getMainWindow, getCacheDir, finalize }) {
  let bar = null;
  let regionWins = [];
  let regionResolve = null;
  const sessions = new Map();

  function lock(win) {
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  }

  function barBounds(open) {
    const { workArea } = screen.getPrimaryDisplay();
    const h = open ? BAR.openHeight : BAR.height;
    return { x: Math.round(workArea.x + (workArea.width - BAR.width) / 2), y: workArea.y + workArea.height - h - 14, width: BAR.width, height: h };
  }

  ipcMain.handle('rec:show-bar', async () => {
    if (bar && !bar.isDestroyed()) return;
    bar = new BrowserWindow({ ...barBounds(false), frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, show: false, webPreferences: prefs() });
    // Thanh điều khiển không lọt vào video
    bar.setContentProtection(true);
    bar.setAlwaysOnTop(true, 'screen-saver');
    lock(bar);
    bar.on('closed', () => { bar = null; });
    await bar.loadFile(PAGE('rec-bar.html'));
    if (bar) bar.showInactive();
  });

  ipcMain.on('rec:bar-size', (_e, open) => { if (bar) bar.setBounds(barBounds(open)); });
  ipcMain.on('rec:state-push', (_e, s) => { if (bar) bar.webContents.send('rec:state', s); });
  ipcMain.on('rec:control', (e, msg) => {
    if (!bar || e.sender !== bar.webContents) return;
    const main = getMainWindow();
    if (main) main.webContents.send('rec:control', msg);
  });
  ipcMain.handle('rec:hide-bar', (_e, restore) => {
    if (bar) bar.destroy();
    bar = null;
    const main = getMainWindow();
    if (main) {
      main.webContents.setBackgroundThrottling(true);
      if (restore) { if (main.isMinimized()) main.restore(); main.show(); main.focus(); }
    }
  });
  // Khi cửa sổ chính thu nhỏ, nhịp ghi hình vẫn phải chạy đủ tốc độ
  ipcMain.handle('rec:keep-awake', () => { getMainWindow()?.webContents.setBackgroundThrottling(false); });

  function endRegion(result) {
    regionWins.forEach((w) => { if (!w.isDestroyed()) w.destroy(); });
    regionWins = [];
    const done = regionResolve;
    regionResolve = null;
    if (done) done(result);
  }

  ipcMain.handle('rec:pick-region', () => {
    endRegion(null);
    return new Promise((resolve) => {
      regionResolve = resolve;
      regionWins = screen.getAllDisplays().map((d) => {
        const w = new BrowserWindow({ ...d.bounds, frame: false, transparent: true, resizable: false, movable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, enableLargerThanScreen: true, webPreferences: prefs() });
        w.setAlwaysOnTop(true, 'screen-saver');
        w.setBounds(d.bounds);
        w.framelabDisplay = d;
        lock(w);
        w.loadFile(PAGE('rec-region.html'));
        return w;
      });
    });
  });

  ipcMain.on('rec:region-done', async (e, rect) => {
    const win = regionWins.find((w) => !w.isDestroyed() && w.webContents === e.sender);
    if (!win) return;
    if (!rect || !(rect.w > 20) || !(rect.h > 20)) return endRegion(null);
    const display = win.framelabDisplay;
    const crop = normalizeRect(rect, display.bounds);
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => []);
    const src = sources.find((s) => String(s.display_id) === String(display.id)) || sources[screen.getAllDisplays().findIndex((d) => d.id === display.id)] || sources[0];
    endRegion(src ? { sourceId: src.id, crop } : null);
  });

  ipcMain.handle('rec:file-open', () => {
    const id = `r${Date.now()}`;
    const dir = getCacheDir();
    fs.mkdirSync(dir, { recursive: true });
    const raw = path.join(dir, `${id}.part.webm`);
    sessions.set(id, { raw, fd: fs.openSync(raw, 'w') });
    return id;
  });
  ipcMain.handle('rec:file-append', (_e, id, bytes) => {
    const s = sessions.get(id);
    if (!s) return false;
    fs.writeSync(s.fd, Buffer.from(bytes));
    return true;
  });
  ipcMain.handle('rec:file-close', async (_e, id, filename) => {
    const s = sessions.get(id);
    if (!s) return { ok: false };
    sessions.delete(id);
    fs.closeSync(s.fd);
    if (!filename) { fs.rmSync(s.raw, { force: true }); return { ok: true }; }
    return finalize(s.raw, String(filename).replace(/[\\/:*?"<>|]/g, '_'));
  });
}

module.exports = { setupRecording, normalizeRect };
