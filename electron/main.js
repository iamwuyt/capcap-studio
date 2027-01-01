const { app, BrowserWindow, ipcMain, dialog, shell, session, desktopCapturer, safeStorage, Notification, net, protocol, powerSaveBlocker } = require('electron');
require('./plain-error').guard(ipcMain);
const path = require('path');
const fs = require('fs');
const os = require('os');
const ffmpegEngine = require('./ffmpeg-engine');
const aiService = require('./ai-service');
const freeAudio = require('./free-audio');
const online = require('./online-assets');
const fontTools = require('./font-tools');
const motionLocal = require('./motion-local');
const privateKho = require('./private-kho');
const mediaTools = require('./media-tools');
const khoCatalog = require('../renderer/js/kho-catalog');
const { PAGES: genPages, LINKS: genLinks } = require('../renderer/js/gen-list');
const { setupRecording } = require('./rec-windows');
const xuong = require('./scene-studio');
const khoMau = require('./kho-net');
const dataHome = require('./data-home');
const kit = require('./project-kit');

const lab = require('./ai-lab');
protocol.registerSchemesAsPrivileged([xuong.scheme, lab.scheme]);

let mainWindow = null;

function getConfigPath() {
  return path.join(app.getPath('userData'), 'capcap-config.json');
}

// D:\FrameLab khi máy có ổ D ghi được, ngược lại Documents\FrameLab. Cặp [chỗ cũ tên CapCap, chỗ mới]
const homePairs = () => [
  process.platform === 'win32' && fs.existsSync('D:\\') ? ['D:\\CapCap', 'D:\\FrameLab'] : null,
  ['CapCap', 'FrameLab'].map((n) => path.join(app.getPath('documents'), n))
].filter(Boolean);
const homeKept = new Map(); // thư mục cũ chưa đổi tên được trong lần mở này
function getDefaultProjectDir() {
  const cfg = loadConfig();
  const candidates = [
    cfg && cfg.settings && cfg.settings.draftDir,
    ...homePairs().map(([, now]) => homeKept.get(now) || now)
  ].filter(Boolean);
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch (_) {}
  }
  return candidates[candidates.length - 1];
}

// Từng loại dữ liệu một thư mục, xem data-home.js
const homeDirs = () => dataHome.dirsOf(getDefaultProjectDir());
const fixPaths = (v) => dataHome.fixer(getDefaultProjectDir(), homePairs())(v);

function isInside(rootDir, target) {
  const rel = path.relative(path.resolve(rootDir), path.resolve(String(target || '')));
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

// Chỉ cho phép thao tác phá hủy trên đúng thư mục dự án có tệp dự án
function isProjectDir(dirPath) {
  return typeof dirPath === 'string' && isInside(getDefaultProjectDir(), dirPath)
    && dataHome.isProject(dirPath);
}

function getDirSizeBytes(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    try {
      if (entry.isDirectory()) total += getDirSizeBytes(full);
      else total += fs.statSync(full).size;
    } catch (_) {}
  }
  return total;
}

const SECRET_KEYS = ['geminiKey', 'groqKey', 'claudeKey', 'pixabayKey', 'freesoundKey', 'githubToken', 'genKeys', 'mcpServers'];

function canEncrypt() {
  try { return safeStorage.isEncryptionAvailable(); } catch (_) { return false; }
}

function readRawConfig() {
  try {
    const p = getConfigPath();
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    console.error('Lỗi đọc cấu hình:', err);
  }
  return {
    geminiKey: '',
    groqKey: '',
    claudeKey: '',
    customFfmpegPath: '',
    customFfprobePath: '',
    aiAssignments: {},
    discoveredModels: { gemini: [], groq: [] }
  };
}

// Cấu hình cũ lưu khóa dạng chữ vẫn đọc được; bản mã hóa nằm ở secureKeys
function loadConfig() {
  const { secureKeys = {}, ...cfg } = readRawConfig();
  for (const k of SECRET_KEYS) {
    if (!secureKeys[k]) continue;
    try { cfg[k] = safeStorage.decryptString(Buffer.from(secureKeys[k], 'base64')); } catch (_) { cfg[k] = cfg[k] || ''; }
  }
  return cfg;
}

function saveConfig(partial) {
  const raw = readRawConfig();
  const merged = { ...raw, ...partial };
  const secure = { ...(raw.secureKeys || {}) };
  if (canEncrypt()) {
    for (const k of SECRET_KEYS) {
      if (merged[k]) secure[k] = safeStorage.encryptString(String(merged[k])).toString('base64');
      else if (partial && partial[k] === '') delete secure[k];
      merged[k] = '';
    }
  } else if (partial) {
    for (const k of SECRET_KEYS) if (partial[k] !== undefined) delete secure[k];
  }
  merged.secureKeys = secure;
  const p = getConfigPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  writeJsonAtomic(p, merged);
  return loadConfig();
}

const ALLOWED_PERMISSIONS = new Set(['media', 'microphone', 'audioCapture', 'display-capture', 'fullscreen', 'clipboard-sanitized-write']);

let crashes = [];
function createWindow() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.ico');
  const pngIconPath = path.join(__dirname, '..', 'assets', 'framelab.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 1120,
    minHeight: 680,
    frame: false,
    backgroundColor: '#121214',
    title: 'FrameLab Studio',
    icon: fs.existsSync(iconPath) ? iconPath : pngIconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: false
    }
  });

  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.webContents.once('did-finish-load', () => global.CAPCAP_CONFIRM?.());

  // Cửa sổ bị hệ thống tắt giữa chừng (thường do hết RAM): mở lại thay vì để màn hình trắng. Quá 3 lần trong 2 phút thì thôi
  mainWindow.webContents.on('render-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit' || !mainWindow || mainWindow.isDestroyed()) return;
    const now = Date.now();
    crashes = crashes.filter((t) => now - t < 120000).concat(now);
    console.error('Cửa sổ dừng đột ngột:', d.reason);
    if (crashes.length > 3) return;
    homeNote.push('Cửa sổ vừa dừng đột ngột và đã mở lại. Mở dự án để làm tiếp');
    mainWindow.webContents.reload();
  });

  // Đóng bằng Alt+F4, thanh tác vụ hay cập nhật cũng kịp lưu nốt chỗ vừa sửa
  let leaving = false;
  const win = mainWindow;
  win.on('close', (e) => {
    if (leaving || win.webContents.isCrashed() || win.webContents.isLoading()) return;
    e.preventDefault();
    leaving = true;
    const go = () => { clearTimeout(slow); ipcMain.removeListener('app:flushed', go); if (!win.isDestroyed()) win.close(); };
    const slow = setTimeout(go, 3000);
    ipcMain.once('app:flushed', go);
    win.webContents.send('app:flush');
  });

  mainWindow.on('closed', () => {
    stopConnectBridgeWatcher();
    mainWindow = null;
  });
}

// Chỉ một cửa sổ FrameLab được đọc thư mục commands
// Trùng appId của bộ cài để thông báo Windows hiện đúng tên và biểu tượng
if (process.platform === 'win32') app.setAppUserModelId('com.capcap.studio');
const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) app.quit();
app.on('second-instance', () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

// Dọn cách xếp thư mục cũ trước khi mở cửa sổ, để mọi đường dẫn app đọc ra đã là chỗ mới
const homeNote = [];
// Đổi thư mục mặc định từ CapCap sang FrameLab; tệp đang bị mở thì dùng tiếp chỗ cũ, lần mở sau thử lại
function renameHome() {
  const own = String((readRawConfig().settings || {}).draftDir || '').replace(/[\\/]+$/, '').toLowerCase();
  for (const [was, now] of homePairs()) {
    // Người dùng đã chọn chỗ khác thì không đụng tới thư mục mặc định cũ
    if (own && ![was, now].some((d) => d.toLowerCase() === own)) continue;
    try {
      const r = dataHome.adopt(was, now);
      if (r.dir !== now) { homeKept.set(now, r.dir); continue; }
      const raw = readRawConfig();
      const { secureKeys, ...rest } = raw;
      const next = r.live ? dataHome.rebase(rest, was, now) : rest;
      if (JSON.stringify(next) !== JSON.stringify(rest)) writeJsonAtomic(getConfigPath(), { ...next, secureKeys });
      if (r.renamed) homeNote.push(`Thư mục dữ liệu đã đổi thành ${now}${r.linked ? '' : '. Hãy nối lại Gemini và Claude'}`);
    } catch (err) { homeKept.set(now, was); console.error('Không đổi được tên thư mục:', err.message); }
  }
}
function tidyHome() {
  try {
    const base = getDefaultProjectDir();
    const link = dataHome.moveBridge(base);
    if (link.moved) {
      homeNote.push(`Thư mục cầu nối đã đổi tên thành connect-bridge${link.linked ? '' : '. Bấm Nối lại trong Cài đặt'}`);
      // Lối tắt tên cũ chỉ để AI đã nối từ trước vẫn chạy, không cần hiện ra
      if (link.linked && process.platform === 'win32') require('child_process').execFile('attrib', ['+h', '/l', path.join(base, '_gemini_bridge')], { windowsHide: true }, () => {});
    }
    const log = dataHome.tidy(base);
    if (!log.moved && !log.projects) return;
    const raw = readRawConfig();
    const { secureKeys, ...rest } = raw;
    const next = dataHome.fixer(base, homePairs())(rest);
    if (JSON.stringify(next) !== JSON.stringify(rest)) writeJsonAtomic(getConfigPath(), { ...next, secureKeys });
    homeNote.push(`Đã xếp lại thư mục dữ liệu${log.projects ? `, ${log.projects} dự án nằm trong Du-an` : ''}`);
  } catch (err) { console.error('Không xếp lại được thư mục:', err.message); }
}
app.whenReady().then(async () => {
  if (!hasInstanceLock) return;
  // Bản mới đã tải từ lần trước: cài rồi mở lại, không hiện cửa sổ cũ
  if (await applyPendingUpdate()) return;
  finishPortableSwap();
  renameHome();
  tidyHome();
  // Chuyển khóa API đang lưu dạng chữ sang dạng mã hóa ngay lần mở đầu
  if (canEncrypt() && SECRET_KEYS.some((k) => readRawConfig()[k])) saveConfig({});
  const cfg = loadConfig();
  if (cfg.customFfmpegPath) ffmpegEngine.setCustomPaths(cfg.customFfmpegPath, cfg.customFfprobePath);
  if (session && session.defaultSession) {
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(ALLOWED_PERMISSIONS.has(permission));
    });
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => {
      return ALLOWED_PERMISSIONS.has(permission);
    });
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (hasInstanceLock) stopConnectBridgeWatcher();
  if (process.platform !== 'darwin') app.quit();
});

// Window controls
ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize-toggle', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window:close', () => mainWindow?.close());

// Config & System info
ipcMain.handle('config:get', () => {
  return {
    ...loadConfig(),
    defaultProjectDir: getDefaultProjectDir(),
    projectsDir: homeDirs().projects,
    homeNote: homeNote.splice(0)[0] || '',
    platform: process.platform,
    appVersion: app.getVersion()
  };
});

ipcMain.handle('config:save', (_e, partial) => {
  const updated = saveConfig(partial || {});
  if (partial && (partial.customFfmpegPath !== undefined || partial.customFfprobePath !== undefined)) {
    ffmpegEngine.setCustomPaths(updated.customFfmpegPath, updated.customFfprobePath);
  }
  return updated;
});

// Media & Project dialogs
ipcMain.handle('screen:list-sources', async () => {
  const sources = await desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 320, height: 180 },
    fetchWindowIcons: false
  });
  return sources.map((s) => ({
    id: s.id,
    name: s.name,
    isScreen: s.id.startsWith('screen:'),
    thumbnail: s.thumbnail ? s.thumbnail.toDataURL() : ''
  })).filter((s) => s.isScreen || !/^(FrameLab( Studio)?|Đang ghi|Chọn vùng)$/.test(s.name));
});

const mediaCacheDir = () => homeDirs().cache;

// Tệp webm ghi trực tiếp không có thời lượng và mục lục, tua sẽ khựng: đóng gói lại không nén lại
function remuxWebm(raw, target) {
  return new Promise((resolve) => {
    require('child_process').execFile(ffmpegEngine.resolveBinary('ffmpeg'), ['-y', '-v', 'error', '-i', raw, '-map', '0', '-c', 'copy', target], { windowsHide: true, timeout: 10 * 60 * 1000 }, (err) => {
      if (!err && fs.existsSync(target)) { fs.rmSync(raw, { force: true }); resolve(target); } else { fs.renameSync(raw, target); resolve(target); }
    });
  });
}

setupRecording({
  getMainWindow: () => mainWindow,
  getCacheDir: mediaCacheDir,
  finalize: async (raw, filename) => {
    const filePath = await remuxWebm(raw, path.join(mediaCacheDir(), filename));
    return { ok: true, filePath, probe: await ffmpegEngine.probeMedia(filePath).catch(() => null) };
  }
});

// Chép tệp thư viện ra khỏi gói ứng dụng để FFmpeg đọc được và dự án không hỏng khi cập nhật app
ipcMain.handle('library:import', async (_e, relPath) => {
  const root = path.join(__dirname, '..', 'assets', 'library');
  const src = path.resolve(root, String(relPath || ''));
  if (!isInside(root, src) || !fs.existsSync(src)) return { ok: false };
  const dir = homeDirs().library;
  const filePath = path.join(dir, path.basename(src));
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, fs.readFileSync(src));
  }
  return { ok: true, filePath, probe: await ffmpegEngine.probeMedia(filePath).catch(() => null) };
});

ipcMain.handle('audio:search-free', (_e, params) => freeAudio.search(params || {}));
ipcMain.handle('audio:download-free', async (_e, item) => {
  try {
    const filePath = await freeAudio.download(item || {}, homeDirs().online);
    return { ok: true, filePath, probe: await ffmpegEngine.probeMedia(filePath).catch(() => null) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

const onlineCacheDir = () => path.join(app.getPath('userData'), 'online-cache');
const libraryFile = async (load) => {
  try {
    const filePath = await load(homeDirs().library, homeDirs().online);
    return { ok: true, filePath, probe: await ffmpegEngine.probeMedia(filePath).catch(() => null) };
  } catch (err) {
    return { ok: false, status: err.status || 0, error: err.message };
  }
};
ipcMain.handle('online:search', (_e, params) => {
  const p = params || {};
  const cfg = loadConfig();
  return p.source === 'freesound'
    ? online.searchFreesound({ ...p, key: cfg.freesoundKey }, onlineCacheDir())
    : online.searchPixabay({ ...p, key: cfg.pixabayKey }, onlineCacheDir());
});
ipcMain.handle('online:download', (_e, item) => libraryFile((_dir, down) => online.download(item || {}, down)));
ipcMain.handle('online:covers', (_e, q) => online.covers({ key: loadConfig().pixabayKey, q: String(q || '') }, path.join(onlineCacheDir(), 'covers')).catch(() => []));
ipcMain.handle('online:open-page', (_e, url) => {
  if (genPages.has(String(url || '')) || /^https:\/\/(aistudio\.google\.com\/|platform\.claude\.com\/|console\.groq\.com\/|pixabay\.com\/|freesound\.org\/|x\.com\/\w+\/status\/\d+$|github\.com\/(settings\/personal-access-tokens\/new|[\w.-]+\/[\w.-]+$))/i.test(String(url || ''))) shell.openExternal(url);
});
ipcMain.handle('kho:get', (_e, relPath) => (/\.ttf$/.test(relPath || '')
  ? online.downloadKho(relPath, khoCatalog.BASE, fontsDir()).then((filePath) => ({ ok: true, filePath }), (err) => ({ ok: false, error: err.message }))
  : libraryFile((dir) => online.downloadKho(relPath, khoCatalog.BASE, dir))));
// Phông tải thêm và phông của người dùng nằm trong thư mục dữ liệu của app, không đưa đi đâu
function fontsDir() { const dir = path.join(app.getPath('userData'), 'phong'); fs.mkdirSync(dir, { recursive: true }); return dir; }
// Motion graphics của người dùng
function motionDir() { return path.join(app.getPath('userData'), 'motion-cua-ban'); }
// Phông và motion mới tải hoặc mới thêm nằm trong Kho chung; thứ có từ trước vẫn dùng tại chỗ cũ để dự án đang trỏ tới không mất tệp
const sharedDir = (cat) => path.join(getSharedAssetsDir(), cat);
const bothOf = (now, old, key) => [...now, ...old.filter((x) => !now.some((y) => y[key] === x[key]))];
const allFonts = () => bothOf(fontTools.list(sharedDir('font')), fontTools.list(fontsDir()), 'face');
const allMotions = () => bothOf(motionLocal.list(sharedDir('motion')), motionLocal.list(motionDir()), 'id');
ipcMain.handle('mau:list', () => allMotions());
ipcMain.handle('mau:remove', (_e, id) => { [sharedDir('motion'), motionDir()].forEach((d) => { if (motionLocal.list(d).some((x) => x.id === id)) motionLocal.remove(String(id), d); }); return allMotions(); });
ipcMain.handle('mau:cancel', () => motionLocal.cancel());
ipcMain.handle('mau:import', async (e) => {
  const res = await dialog.showOpenDialog(mainWindow, { title: 'Thêm motion graphics', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Video nền trong suốt', extensions: ['mov', 'webm', 'mp4', 'm4v'] }] });
  if (res.canceled || !res.filePaths.length) return { ok: false };
  const r = await motionLocal.importFiles(ffmpegEngine.resolveBinary('ffmpeg'), ffmpegEngine.probeMedia, res.filePaths, sharedDir('motion'), (p) => { if (!e.sender.isDestroyed()) e.sender.send('mau:progress', p); });
  return { ...r, items: allMotions() };
});
ipcMain.handle('fonts:list', () => allFonts());
ipcMain.handle('fonts:remove', (_e, face) => { [sharedDir('font'), fontsDir()].forEach((d) => fontTools.remove(String(face || ''), d)); return allFonts(); });
ipcMain.handle('fonts:import', async (_e, taken, file) => {
  // Tệp phông người dùng tự bỏ vào thư mục Kho chung thì nạp thẳng, không hỏi lại
  const res = file && isInside(sharedDir('font'), path.resolve(file)) ? { filePaths: [path.resolve(file)] } : await dialog.showOpenDialog(mainWindow, { title: 'Thêm phông', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Phông chữ', extensions: ['ttf', 'otf', 'zip'] }] });
  if (res.canceled || !res.filePaths.length) return { ok: false };
  const r = fontTools.importFiles(res.filePaths, sharedDir('font'), Array.isArray(taken) ? taken.map(String) : []);
  return { ...r, fonts: allFonts() };
});

// Kho riêng tư trên GitHub của người dùng
const khoDir = () => path.join(app.getPath('userData'), 'kho-rieng');
const khoAuth = () => { const c = loadConfig(); return { repo: privateKho.cleanRepo(c.khoRepo), token: c.githubToken || '' }; };
const khoTry = (fn) => async (e, ...a) => { try { return await fn(e, ...a); } catch (err) { return { ok: false, error: err.message }; } };
ipcMain.handle('rieng:cached', () => { const a = khoAuth(); return a.repo && a.token ? privateKho.cached(khoDir(), a.repo) : { fonts: [], motion: [], pics: [] }; });
ipcMain.handle('rieng:refresh', khoTry(async () => ({ ok: true, ...(await privateKho.refresh(khoAuth(), khoDir())) })));
ipcMain.handle('rieng:font', khoTry(async (_e, face) => {
  const a = khoAuth();
  const item = privateKho.cached(khoDir(), a.repo).fonts.find((f) => f.face === face);
  if (!item) throw new Error('Không còn trong kho');
  fontTools.add(await privateKho.getFont(a, item, sharedDir('font')), sharedDir('font'));
  return { ok: true, fonts: allFonts() };
}));
ipcMain.handle('rieng:motion', khoTry(async (e, id) => {
  const a = khoAuth();
  const item = privateKho.cached(khoDir(), a.repo).motion.find((m) => m.id === id);
  if (!item) throw new Error('Không còn trong kho');
  const got = await privateKho.getMotion(a, item, sharedDir('motion'), (percent) => { if (!e.sender.isDestroyed()) e.sender.send('rieng:progress', { id, percent }); });
  motionLocal.add(got, sharedDir('motion'));
  return { ok: true, items: allMotions() };
}));

ipcMain.handle('rieng:pic', khoTry(async (e, id) => {
  const a = khoAuth();
  const item = privateKho.cached(khoDir(), a.repo).pics.find((x) => x.id === id);
  if (!item) throw new Error('Không còn trong kho');
  const filePath = await privateKho.getPic(a, item, sharedDir, (percent) => { if (!e.sender.isDestroyed()) e.sender.send('rieng:progress', { id, percent }); });
  return { ok: true, filePath, type: item.type, probe: item.type === 'video' ? await ffmpegEngine.probeMedia(filePath) : null };
}));

// Nhạc trong kho riêng: xem danh sách, tải từng bài về mục Nhạc của Kho chung, đưa nhạc trên máy lên
const musicCloud = require('./music-cloud');
let musicSync = null;
ipcMain.handle('nhac:cached', () => { const a = khoAuth(); return a.repo && a.token ? musicCloud.cached(khoDir(), a.repo) : []; });
ipcMain.handle('nhac:list', khoTry(async () => { const a = khoAuth(); return { ok: true, songs: await musicCloud.list(a, khoDir(), privateKho.cached(khoDir(), a.repo).music) }; }));
ipcMain.handle('nhac:stop', () => { if (musicSync) musicSync.stop = true; });
// Lần đưa lên chưa xong: nhớ các tệp, thư mục đã chọn để bấm Tiếp tục là chạy nốt, kể cả sau khi mở lại app
const musicLeft = () => path.join(khoDir(), 'nhac-dang-do.json');
const readLeft = () => { try { const x = JSON.parse(fs.readFileSync(musicLeft(), 'utf8')); return Array.isArray(x.paths) && x.repo === khoAuth().repo ? x : null; } catch (_) { return null; } };
const keepLeft = (x) => { try { if (x) { fs.mkdirSync(khoDir(), { recursive: true }); fs.writeFileSync(musicLeft(), JSON.stringify(x)); } else fs.rmSync(musicLeft(), { force: true }); } catch (_) { /* không nhớ được cũng không sao */ } };
ipcMain.handle('nhac:left', () => { const x = readLeft(); return x ? { percent: Number(x.percent) || 0 } : null; });
ipcMain.handle('nhac:upload', async (e, what) => {
  if (musicSync) return { ok: false, error: 'Đang đưa nhạc lên' };
  const job = { stop: false };
  musicSync = job;
  try {
    const a = khoAuth();
    if (!a.repo || !a.token) return { ok: false, needSetup: true, error: 'Chưa gắn kho riêng' };
    let paths = what === 'tiep' && readLeft() ? readLeft().paths : null;
    if (!paths) {
      const folder = what === 'folder';
      const pick = await dialog.showOpenDialog(mainWindow, { title: 'Đưa nhạc lên kho riêng', properties: folder ? ['openDirectory'] : ['openFile', 'multiSelections'], ...(folder ? {} : { filters: [{ name: 'Nhạc', extensions: ['mp3', 'm4a', 'wav', 'ogg', 'flac', 'aac'] }] }) });
      if (pick.canceled || !pick.filePaths.length) return { ok: false, canceled: true };
      paths = pick.filePaths;
    }
    const items = musicCloud.gather(paths);
    if (!items.length) { keepLeft(null); throw new Error('Không có tệp nhạc nào'); }
    let percent = (readLeft() || {}).percent || 0;
    const tell = (p) => { percent = p.percent; if (!e.sender.isDestroyed()) e.sender.send('nhac:progress', p); };
    keepLeft({ repo: a.repo, paths, percent });
    let res = null;
    try {
      res = await musicCloud.sync(a, items, khoDir(), tell, () => job.stop, async (f) => Number((await ffmpegEngine.probeMedia(f).catch(() => ({}))).duration) || 0);
      percent = res.percent;
    } finally { keepLeft(res && !res.stopped ? null : { repo: a.repo, paths, percent }); }
    return { ok: true, ...res };
  } catch (err) { return { ok: false, error: err.message, needSetup: Boolean(err.needSetup) }; } finally { musicSync = null; }
});
ipcMain.handle('nhac:get', khoTry(async (_e, rel) => {
  const a = khoAuth();
  const song = musicCloud.cached(khoDir(), a.repo).find((s) => s.rel === rel);
  if (!song) throw new Error('Không còn trong kho');
  const filePath = await musicCloud.get(a, song, sharedDir('audio'));
  return { ok: true, filePath, probe: await ffmpegEngine.probeMedia(filePath).catch(() => null) };
}));

// ===== Tab Công cụ =====
const ffmpegBin = () => ffmpegEngine.resolveBinary('ffmpeg');
const colorOf = async (file) => (await ffmpegEngine.probeMedia(String(file || '')).catch(() => ({}))).color || '';
const toolTmpDir = () => path.join(app.getPath('userData'), 'tool-tmp');
const toolOutDir = () => homeDirs().tools;
const sendTool = (data) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('mt:progress', data); };
const safely = (fn) => async (_e, ...args) => { try { return await fn(...args); } catch (err) { return { ok: false, error: err.message }; } };
ipcMain.handle('mt:frames-open', safely(async (p) => mediaTools.framesOpen(ffmpegBin(), { ...p, color: await colorOf(p && p.file) })));
ipcMain.handle('mt:frames-next', (_e, id) => mediaTools.framesNext(id));
ipcMain.handle('mt:close', (_e, id) => mediaTools.close(id));
ipcMain.handle('mt:sink-open', safely((p) => mediaTools.sinkOpen(ffmpegBin(), toolTmpDir(), p || {})));
ipcMain.handle('mt:sink-frame', (_e, id, bytes) => mediaTools.sinkFrame(id, bytes));
ipcMain.handle('mt:drop', (_e, file) => { const f = path.resolve(String(file || '')); if (path.dirname(f) === path.resolve(toolTmpDir()) && path.basename(f).startsWith('ct_')) fs.rm(f, { force: true }, () => {}); });
ipcMain.handle('mt:sink-end', safely((id) => mediaTools.sinkEnd(id)));
ipcMain.handle('mt:pcm', safely((p) => mediaTools.pcm(ffmpegBin(), p || {})));
ipcMain.handle('mt:cancel', (_e, token) => mediaTools.cancel(token));
ipcMain.handle('mt:run', safely(async (p) => {
  const color = await colorOf(p && p.file);
  const res = await awake(() => mediaTools.run(ffmpegBin(), toolOutDir(), { ...p, color }, (v) => sendTool({ token: p.token, value: v })));
  return res.ok ? { ...res, probe: await ffmpegEngine.probeMedia(res.filePath).catch(() => null) } : res;
}));
ipcMain.handle('mt:model', safely(async (name) => ({ ok: true, filePath: await mediaTools.model(name, khoCatalog.BASE, path.join(app.getPath('userData'), 'models'), (v) => sendTool({ model: name, value: v })) })));
// Lưu kết quả ảnh, âm thanh, LUT của công cụ thành tệp trong kho của người dùng
ipcMain.handle('mt:save', safely(async ({ name, ext, bytes, from }) => {
  if (!/^(png|jpg|wav|cube)$/.test(ext || '')) throw new Error('Định dạng không hợp lệ');
  const dir = toolOutDir();
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${String(name || 'CongCu').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40).trim() || 'CongCu'}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}.${ext}`);
  if (from) { if (!isInside(toolTmpDir(), from)) throw new Error('Tệp không hợp lệ'); fs.copyFileSync(from, filePath); fs.rmSync(from, { force: true }); } else fs.writeFileSync(filePath, Buffer.from(bytes));
  return { ok: true, filePath, probe: ext === 'cube' ? null : await ffmpegEngine.probeMedia(filePath).catch(() => null) };
}));
// Bộ nhớ đệm cho việc nặng (người đã tách, khuôn mặt đã tìm): khóa gồm tệp nguồn, đổi tệp là tính lại.
// { has: [tệp] } hỏi tệp nào đã mất · { src, key, ext } tìm · thêm from, bytes hoặc data để cất
ipcMain.handle('mt:keep', safely(async (p) => mediaTools.keep(mediaCacheDir(), toolOutDir(), p || {})));
ipcMain.handle('mt:pick', safely(async (kind) => {
  const KINDS = { images: ['Ảnh', ['png', 'jpg', 'jpeg', 'webp', 'gif']], glb: ['Mô hình 3D', ['glb']], srt: ['Phụ đề', ['srt', 'vtt', 'txt']], table: ['Bảng', ['xlsx', 'csv', 'tsv', 'txt']], image: ['Ảnh', ['png', 'jpg', 'jpeg', 'webp']], media: ['Ảnh và video', ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v']] };
  const [name, extensions] = KINDS[kind] || KINDS.image;
  const res = await dialog.showOpenDialog(mainWindow, { properties: ['media', 'images'].includes(kind) ? ['openFile', 'multiSelections'] : ['openFile'], filters: [{ name, extensions }] });
  if (res.canceled || !res.filePaths.length) return { ok: false, canceled: true };
  const files = [];
  for (const filePath of res.filePaths) files.push({ filePath, name: path.basename(filePath), probe: ['srt', 'table', 'glb'].includes(kind) ? null : await ffmpegEngine.probeMedia(filePath).catch(() => null) });
  if (['srt', 'table', 'glb'].includes(kind) && fs.statSync(res.filePaths[0]).size > (kind === 'glb' ? 80 : 20) * 1024 * 1024) throw new Error('Tệp quá lớn');
  return { ok: true, files, bytes: ['srt', 'table', 'glb'].includes(kind) ? new Uint8Array(fs.readFileSync(res.filePaths[0])) : null };
}));
// Tạo ảnh Threads, Ảnh tính năng: thư mục avatar của người dùng và đồ họ đã nạp (icon, ảnh nền, lịch sử) chỉ nằm trên máy này
const kvFile = (name) => { if (!/^(avatar|threads|icon|nen|slide)$/.test(name || '')) throw new Error('Không hợp lệ'); return path.join(app.getPath('userData'), 'cong-cu-anh', `${name}.json`); };
ipcMain.handle('anh:get', (_e, name) => { try { return JSON.parse(fs.readFileSync(kvFile(name), 'utf8')); } catch (_) { return null; } });
ipcMain.handle('anh:set', safely(async (name, value) => { writeJsonAtomic(kvFile(name), value); return { ok: true }; }));
ipcMain.handle('anh:pick-dir', safely(async (was) => { const r = await dialog.showOpenDialog(mainWindow, { title: 'Chọn thư mục avatar', ...(was && fs.existsSync(was) ? { defaultPath: was } : {}), properties: ['openDirectory'] }); return r.canceled || !r.filePaths[0] ? { ok: false, canceled: true } : { ok: true, dir: r.filePaths[0] }; }));
ipcMain.handle('anh:list-dir', safely(async (dir) => mediaTools.listImages(String(dir || ''))));
// Ảnh, video ghi trong bảng tính: đường dẫn đầy đủ, hoặc tên tệp nằm cạnh bảng
ipcMain.handle('mt:resolve', safely(async ({ base, names }) => ({ ok: true, files: await Promise.all((names || []).slice(0, 500).map(async (nm) => {
  const p = path.isAbsolute(nm) ? nm : path.join(path.dirname(base), nm);
  if (!/\.(png|jpe?g|webp|mp4|mov|mkv|webm|avi|m4v)$/i.test(p) || !fs.existsSync(p)) return null;
  return { filePath: p, name: path.basename(p), probe: await ffmpegEngine.probeMedia(p).catch(() => null) };
})) })));

ipcMain.handle('dialog:open-media', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Nhập tệp phương tiện vào FrameLab',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Video, Ảnh và Âm thanh',
        extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'mp3', 'wav', 'aac', 'm4a', 'flac', 'ogg', 'png', 'jpg', 'jpeg', 'webp', 'gif']
      },
      { name: 'Tất cả tệp', extensions: ['*'] }
    ]
  });
  if (res.canceled) return [];
  const results = [];
  for (const filePath of res.filePaths) {
    const stat = fs.statSync(filePath);
    const probe = await ffmpegEngine.probeMedia(filePath).catch(() => null);
    results.push({
      filePath,
      name: path.basename(filePath),
      size: stat.size,
      probe
    });
  }
  return results;
});

ipcMain.handle('dialog:pick-ffmpeg', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Chọn tệp thực thi FFmpeg',
    properties: ['openFile'],
    filters: [
      { name: 'FFmpeg Executable', extensions: ['exe', '*'] }
    ]
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return res.filePaths[0];
});

// Thư mục xuất mặc định: theo Cài đặt, không ghi được thì về <thư mục dự án>/Video-xuat
function getExportDir() {
  const cfg = loadConfig();
  for (const dir of [cfg.settings && cfg.settings.exportDir, homeDirs().exports].filter(Boolean)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch (_) {}
  }
  return '';
}

ipcMain.handle('export:target', (_e, { name, ext } = {}) => {
  const dir = getExportDir();
  if (!dir) return { ok: false };
  const base = String(name || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 120) || 'FrameLab';
  const kind = { mov: 'mov', 'mov-trong': 'mov', 'webm-trong': 'webm', gif: 'gif', mp3: 'mp3', wav: 'wav' }[ext] || 'mp4';
  // Việc đang chờ trong hàng đợi đã giữ tên nào thì không cấp lại tên đó
  const held = new Set(queueItems().map((x) => path.resolve(x.job.outputPath).toLowerCase()));
  let file = path.join(dir, `${base}.${kind}`);
  for (let i = 1; fs.existsSync(file) || held.has(path.resolve(file).toLowerCase()); i++) file = path.join(dir, `${base} (${i}).${kind}`);
  return { ok: true, dir, path: file };
});

let lastExported = '';
ipcMain.handle('export:play-last', async () => {
  if (!lastExported || !fs.existsSync(lastExported)) return false;
  return !(await shell.openPath(lastExported));
});

// Báo của Windows khi người dùng đang ở cửa sổ khác
function notifyExportDone(file) {
  lastExported = file;
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isFocused()) return;
  mainWindow.flashFrame(true);
  mainWindow.once('focus', () => mainWindow?.flashFrame(false));
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: 'Đã xuất xong', body: path.basename(file) });
  n.on('click', () => { if (!mainWindow) return; if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); });
  n.show();
}

ipcMain.handle('project:save', async (_e, projectData, targetPath) => {
  let filePath = targetPath;
  let name = '';
  // Dữ liệu rỗng thì không ghi, kẻo đè mất dự án đang có
  if (!projectData || !Array.isArray(projectData.clips)) throw new Error('Dự án không có dữ liệu để lưu');
  const projName = (projectData.project && projectData.project.name) || projectData.name || 'FrameLab-Project';
  if (!filePath) {
    const safeName = projName.replace(/[\\/:*?"<>|]/g, '_').replace(/^[._]+|[. ]+$/g, '') || 'FrameLab-Project';
    // Trùng tên với dự án khác thì thêm số, không ghi đè
    let dir = path.join(homeDirs().projects, safeName);
    for (let i = 2; dataHome.isProject(dir); i++) { dir = path.join(homeDirs().projects, `${safeName}_${i}`); name = `${projName}_${i}`; }
    fs.mkdirSync(dir, { recursive: true });
    filePath = dataHome.projectFile(dir);
  } else {
    if (!/\.(framelab|capcap|json)$/i.test(filePath)) throw new Error('Đường dẫn dự án không hợp lệ');
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }
  const payload = kit.stamp({ ...projectData, ...(name ? { project: { ...projectData.project, name } } : {}), updatedAt: Date.now() });
  try { kit.keep(homeDirs().history, filePath, homeDirs().projects, { next: payload }); } catch (err) { console.error('Không cất được bản trước:', err.message); }
  writeJsonAtomic(filePath, payload);
  return { ok: true, filePath, ...(name ? { name } : {}) };
});

function scanProjectFolder(scanDir) {
  if (!fs.existsSync(scanDir)) return [];
  const items = [];
  for (const entry of fs.readdirSync(scanDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
    const dirPath = path.join(scanDir, entry.name);
    if (!dataHome.isProject(dirPath)) continue;
    const pFile = dataHome.projectFile(dirPath);
    try {
      const stat = fs.statSync(pFile);
      const raw = JSON.parse(fs.readFileSync(pFile, 'utf8'));
      const proj = raw.project || {};
      const clips = Array.isArray(raw.clips) ? raw.clips : [];
      let durationSec = 0;
      let previewText = '';
      for (const c of clips) {
        const end = (Number(c.start) || 0) + (Number(c.duration) || 0);
        if (end > durationSec) durationSec = end;
        if (!previewText && c.track === 'T1' && c.text && String(c.text).trim()) {
          previewText = String(c.text).trim().slice(0, 40);
        }
      }
      let sizeBytes = stat.size;
      try {
        for (const f of fs.readdirSync(dirPath)) {
          if (path.join(dirPath, f) === pFile) continue;
          const st = fs.statSync(path.join(dirPath, f));
          if (st.isFile()) sizeBytes += st.size;
        }
      } catch (_) {}
      items.push({
        filePath: pFile,
        dirPath,
        folderName: entry.name,
        name: proj.name || entry.name,
        ratio: proj.ratio || '9:16',
        fps: proj.fps || 30,
        clipCount: clips.length,
        durationSec,
        sizeBytes,
        previewText,
        coverDataUrl: raw.coverDataUrl || '',
        updatedAt: raw.updatedAt || stat.mtimeMs
      });
    } catch (_) {}
  }
  return items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

ipcMain.handle('project:list-recent', () => {
  return [homeDirs().projects, getDefaultProjectDir()].flatMap(scanProjectFolder).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
});

ipcMain.handle('project:list-trash', () => {
  return scanProjectFolder(homeDirs().trash);
});

ipcMain.handle('project:trash', (_e, dirPath) => {
  if (!isProjectDir(dirPath)) return { ok: false };
  const trashDir = homeDirs().trash;
  fs.mkdirSync(trashDir, { recursive: true });
  const base = path.basename(dirPath);
  const dest = path.join(trashDir, `${base}_${Date.now()}`);
  fs.renameSync(dirPath, dest);
  return { ok: true, trashPath: dest };
});

ipcMain.handle('project:restore', (_e, trashItemDir) => {
  if (!isProjectDir(trashItemDir)) return { ok: false };
  const baseDir = homeDirs().projects;
  fs.mkdirSync(baseDir, { recursive: true });
  const rawBase = path.basename(trashItemDir).replace(/_\d{10,}$/, '');
  let dest = path.join(baseDir, rawBase);
  if (fs.existsSync(dest)) dest = path.join(baseDir, `${rawBase}_${Date.now().toString().slice(-4)}`);
  fs.renameSync(trashItemDir, dest);
  return { ok: true, restoredPath: dest };
});

ipcMain.handle('project:empty-trash', () => {
  const trashDir = homeDirs().trash;
  if (fs.existsSync(trashDir)) {
    fs.rmSync(trashDir, { recursive: true, force: true });
    fs.mkdirSync(trashDir, { recursive: true });
  }
  return { ok: true };
});

// Tệp .framelabz là dự án đóng gói: bung thành dự án mới rồi mở
let kitJob = null;
const sendKit = (d) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('kit:progress', d); };
async function kitRun(kind, fn) {
  if (kitJob) return { ok: false, error: 'Đang làm một dự án khác' };
  const job = { stop: false };
  kitJob = job;
  let last = -1;
  try { sendKit({ kind, percent: 0 }); return await fn((percent) => { if (percent !== last) { last = percent; sendKit({ kind, percent }); } }, () => job.stop); } catch (err) { return { ok: false, stopped: Boolean(err.stopped), error: err.code === 'ENOSPC' ? 'Ổ đĩa không đủ chỗ' : err.message }; } finally { kitJob = null; sendKit({ kind, end: true }); }
}
async function openProjectFile(filePath) {
  if (/\.framelabz$/i.test(filePath)) {
    return kitRun('open', (tell, stopped) => kit.unpack({ file: filePath, projects: homeDirs().projects, addFont: (from, f) => { const dir = sharedDir('font'); if (allFonts().some((x) => x.face === f.face)) return; fs.copyFileSync(from, path.join(dir, f.file)); fontTools.add(f, dir); } }, tell, stopped).then((r) => ({ ...r, fonts: allFonts() })));
  }
  return { filePath, data: fixPaths(JSON.parse(fs.readFileSync(filePath, 'utf8'))) };
}
ipcMain.handle('kit:cancel', () => { if (kitJob) kitJob.stop = true; });
ipcMain.handle('kit:pack', async (_e, data) => {
  const name = String((data && data.project && data.project.name) || 'FrameLab').replace(/[\\/:*?"<>|]/g, '_');
  const res = await dialog.showSaveDialog(mainWindow, { title: 'Đóng gói dự án', defaultPath: path.join(getExportDir() || getDefaultProjectDir(), `${name}.framelabz`), filters: [{ name: 'Dự án FrameLab đóng gói', extensions: ['framelabz'] }] });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  const out = /\.framelabz$/i.test(res.filePath) ? res.filePath : `${res.filePath}.framelabz`;
  return kitRun('pack', (tell, stopped) => kit.pack({ data, out, fonts: allFonts(), version: app.getVersion() }, tell, stopped));
});
// Tìm tệp bị mất: trong các thư mục của app, hoặc trong thư mục người dùng chọn
ipcMain.handle('kit:relink', async (_e, data, filePath, ask) => {
  try {
    if (!ask) {
      const h = homeDirs();
      return { ok: true, ...(await kit.relink(data || {}, [filePath ? path.dirname(filePath) : '', h.library, h.online, h.tools, h.ext, h.cache, h.shared, h.exports, h.projects, path.join(h.bridge, 'inbox_media'), motionDir()], ffmpegEngine.probeMedia)) };
    }
    const res = await dialog.showOpenDialog(mainWindow, { title: 'Chọn thư mục chứa tệp bị thiếu', properties: ['openDirectory'] });
    if (res.canceled || !res.filePaths[0]) return { ok: false, canceled: true };
    return { ok: true, ...(await kit.relink(data || {}, [res.filePaths[0]], ffmpegEngine.probeMedia)) };
  } catch (err) { return { ok: false, error: err.message }; }
});
const kitFile = (f) => { const file = fixPaths(String(f || '')); if (!/\.(framelab|capcap)$/i.test(file) || !fs.existsSync(file)) throw new Error('Chưa lưu dự án'); return file; };
ipcMain.handle('kit:versions', (_e, f) => { try { return kit.versions(homeDirs().history, kitFile(f), homeDirs().projects); } catch (_) { return []; } });
ipcMain.handle('kit:restore', (_e, f, id) => { try { const filePath = kitFile(f); return { ok: true, filePath, data: fixPaths(kit.restore(homeDirs().history, filePath, homeDirs().projects, String(id))) }; } catch (err) { return { ok: false, error: err.message }; } });
ipcMain.handle('project:open-path', (_e, filePath) => {
  filePath = filePath ? fixPaths(String(filePath)) : '';
  return filePath && fs.existsSync(filePath) ? openProjectFile(filePath) : null;
});

ipcMain.handle('project:delete', (_e, dirPath) => {
  if (!isProjectDir(dirPath)) return { ok: false };
  fs.rmSync(dirPath, { recursive: true, force: true });
  return { ok: true };
});

ipcMain.handle('dialog:pick-folder', async (_e, defaultPath) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Chọn thư mục lưu trữ FrameLab',
    defaultPath: defaultPath || getDefaultProjectDir(),
    properties: ['openDirectory', 'createDirectory']
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return res.filePaths[0];
});

ipcMain.handle('app:get-cache-info', () => {
  const { cache: cacheDir, proxy: proxyDir } = homeDirs();
  return {
    cacheBytes: getDirSizeBytes(cacheDir),
    proxyBytes: getDirSizeBytes(proxyDir),
    cacheDir,
    proxyDir
  };
});

function collectProjectText() {
  let text = '';
  for (const root of [getDefaultProjectDir(), homeDirs().projects, homeDirs().trash]) {
    if (!fs.existsSync(root)) continue;
    for (const d of fs.readdirSync(root)) {
      const p = path.join(root, d);
      if (dataHome.isProject(p)) text += fs.readFileSync(dataHome.projectFile(p), 'utf8');
    }
  }
  return text;
}

ipcMain.handle('app:clear-cache', (_e, target = 'cache') => {
  const dir = target === 'proxy' ? homeDirs().proxy : mediaCacheDir();
  const before = getDirSizeBytes(dir);
  if (fs.existsSync(dir)) {
    // Thư mục này chứa giọng đọc, ghi âm, B-Roll đang dùng: giữ tệp còn được dự án nhắc tới hoặc mới tạo trong 24 giờ
    const refs = target === 'proxy' ? '' : collectProjectText();
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      try {
        if (target !== 'proxy' && (refs.includes(JSON.stringify(f).slice(1, -1)) || Date.now() - fs.statSync(full).mtimeMs < 86400000)) continue;
        fs.rmSync(full, { recursive: true, force: true });
      } catch (_) {}
    }
  }
  return { ok: true, freedBytes: Math.max(0, before - getDirSizeBytes(dir)) };
});

ipcMain.handle('project:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Mở dự án FrameLab',
    defaultPath: fs.existsSync(homeDirs().projects) ? homeDirs().projects : getDefaultProjectDir(),
    properties: ['openFile'],
    filters: [{ name: 'Dự án FrameLab', extensions: ['framelab', 'framelabz', 'capcap', 'json'] }]
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return openProjectFile(res.filePaths[0]);
});

ipcMain.handle('shell:open-path', async (_e, targetPath) => {
  if (!targetPath) return false;
  if (fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    if (stat.isDirectory()) await shell.openPath(targetPath);
    else shell.showItemInFolder(targetPath);
    return true;
  }
  return false;
});

ipcMain.handle('media:save-buffer', async (_e, { filename, base64 }) => {
  const dir = mediaCacheDir();
  fs.mkdirSync(dir, { recursive: true });
  const safeName = String(filename || 'media.bin').replace(/[\\/:*?"<>|]/g, '_');
  const filePath = path.join(dir, `${Date.now()}_${safeName}`);
  fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
  if (/\.webm$/i.test(filePath)) {
    const raw = `${filePath}.part.webm`;
    fs.renameSync(filePath, raw);
    await remuxWebm(raw, filePath);
  }
  const probe = await ffmpegEngine.probeMedia(filePath).catch(() => null);
  return { filePath, name: path.basename(filePath), probe };
});

// FFmpeg IPC
ipcMain.handle('ffmpeg:check', async () => {
  return ffmpegEngine.checkEnvironment();
});

ipcMain.handle('ffmpeg:probe', async (_e, filePath) => {
  return ffmpegEngine.probeMedia(filePath);
});

ipcMain.handle('ffmpeg:extract-audio', async (_e, { inputPath, startSec, durationSec, keep }) => {
  // keep: tiếng tách ra dùng trên timeline, giữ nguyên chất lượng và lưu cùng dự án thay vì thư mục tạm
  if (keep) fs.mkdirSync(mediaCacheDir(), { recursive: true });
  const outPath = keep ? path.join(mediaCacheDir(), `tieng_${Date.now()}.flac`) : path.join(os.tmpdir(), `framelab_audio_${Date.now()}.mp3`);
  await ffmpegEngine.extractAudio(inputPath, outPath, startSec, durationSec);
  return { ok: true, audioPath: outPath };
});

const stabilizer = require('./stabilizer');
const camSync = require('./cam-sync');
ipcMain.handle('cam:sync', async (_e, files) => { try { return await camSync.sync(ffmpegEngine.resolveBinary('ffmpeg'), files); } catch (err) { return { ok: false, error: err.message }; } });
const stabDir = () => path.join(app.getPath('userData'), 'chong-rung');
const audioFx = require('./audio-fx');
const audioFxDir = () => path.join(app.getPath('userData'), 'tieng-xu-ly');
app.whenReady().then(() => audioFx.prune(audioFxDir()));
ipcMain.handle('audio:fx', async (_e, req) => {
  try {
    const info = await ffmpegEngine.probeMedia(req.clip.filePath);
    if (!info.hasAudio) throw new Error('Tệp này không có tiếng');
    return { ok: true, filePath: await audioFx.bake(ffmpegBin(), { ...req, mono: info.mono }, audioFxDir()) };
  } catch (err) { return { ok: false, error: err.message }; }
});
const videoFx = require('./video-fx');
const videoFxDir = () => path.join(app.getPath('userData'), 'hinh-xu-ly');
app.whenReady().then(() => videoFx.prune(videoFxDir()));
ipcMain.handle('video:fx', async (e, { key, req }) => {
  try {
    const send = (percent) => { if (!e.sender.isDestroyed()) e.sender.send('video:fx-progress', { key, percent }); };
    return { ok: true, ...await videoFx.bake(ffmpegBin(), req, videoFxDir(), ffmpegEngine.probeMedia, send) };
  } catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('video:fx-cancel', (_e, filePath) => videoFx.cancel(String(filePath || '')));
ipcMain.handle('stab:analyze', async (e, req) => {
  try {
    const send = (percent) => { if (!e.sender.isDestroyed()) e.sender.send('stab:progress', { key: req.key, percent }); };
    return { ok: true, data: await stabilizer.analyze(ffmpegBin(), req || {}, stabDir(), ffmpegEngine.probeMedia, send) };
  } catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('stab:cancel', (_e, filePath) => stabilizer.cancel(String(filePath || '')));

// Đang xuất hay đang chạy việc nặng thì không cho máy ngủ giữa chừng; màn hình vẫn tắt được
let awakeId = null;
let awakeCount = 0;
async function awake(fn) {
  if (awakeCount++ === 0) awakeId = powerSaveBlocker.start('prevent-app-suspension');
  try { return await fn(); } finally { if (--awakeCount === 0) powerSaveBlocker.stop(awakeId); }
}
const freeName = (file) => { const { dir, name, ext } = path.parse(file); let out = file; for (let i = 1; fs.existsSync(out); i++) out = path.join(dir, `${name} (${i})${ext}`); return out; };
async function runExport(job, more = {}) {
  // Cảnh chuyển tiếp vẽ sẵn đã bị dọn thì dùng kiểu mờ dần
  const fxFiles = Object.fromEntries(Object.entries(job.fxFiles || {}).filter(([k, f]) => !k.startsWith('gl:') || fs.existsSync(f)));
  const res = await awake(() => ffmpegEngine.exportTimeline({ ...job, fxFiles, stabDir: stabDir(), audioFxDir: audioFxDir(), videoFxDir: videoFxDir() }, (progress) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setProgressBar(progress.percent / 100);
    mainWindow.webContents.send('ffmpeg:export-progress', { ...progress, ...more });
  }));
  Object.entries(job.fxFiles || {}).forEach(([k, f]) => { if (k.startsWith('gl:') && path.basename(f).startsWith('ct_')) fs.rm(f, { force: true }, () => {}); });
  return res;
}
ipcMain.handle('ffmpeg:export', async (_e, job) => {
  try {
    const res = await runExport(job);
    notifyExportDone(res.outputPath);
    return res;
  } catch (err) {
    let logPath = '';
    if (err.log) {
      logPath = path.join(app.getPath('userData'), 'loi-xuat.txt');
      try { fs.writeFileSync(logPath, `${new Date().toLocaleString('vi-VN')} · FrameLab ${app.getVersion()}\n${err.message}\n\n${err.log}`, 'utf8'); } catch (_) { logPath = ''; }
    }
    return { ok: false, error: err.message, logPath };
  } finally {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setProgressBar(-1);
  }
});

// ===== Mở rộng: công cụ mã nguồn mở tải về khi cần =====
const extTools = require('./ext-tools');
extTools.setup({ root: path.join(app.getPath('userData'), 'mo-rong'), ffmpeg: ffmpegBin, colorOf, fetch: (u, o) => net.fetch(u, o), node: process.execPath });
const extOutDir = () => homeDirs().ext;
const sendExt = (d) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('ext:progress', d); };
const extRun = (fn) => safely(async (p) => { const r = await awake(() => fn({ ...(p || {}), dir: extOutDir() }, sendExt)); return r.filePath ? { ...r, probe: await ffmpegEngine.probeMedia(r.filePath).catch(() => null) } : r; });
ipcMain.handle('ext:status', () => extTools.status());
ipcMain.handle('ext:install', safely((id) => extTools.install(String(id), sendExt)));
ipcMain.handle('ext:model', safely((name) => extTools.installModel(String(name), sendExt)));
ipcMain.handle('ext:remove', safely((id, model) => extTools.remove(String(id), model ? String(model) : '')));
ipcMain.handle('ext:cancel', (_e, id) => extTools.cancel(String(id)));
ipcMain.handle('mimvox:open', safely(() => extTools.mimvox.open()));
ipcMain.handle('mimvox:voices', safely(() => extTools.voiceList({}, sendExt)));
ipcMain.handle('mimvox:add', safely((p) => extTools.voiceAdd(p || {}, sendExt)));
ipcMain.handle('mimvox:speak', safely((p) => extTools.voiceSpeak(p || {}, sendExt)));
ipcMain.handle('ext:video', extRun(extTools.downloadVideo));
ipcMain.handle('ext:upscale', extRun(extTools.upscale));
ipcMain.handle('ext:manim', extRun(extTools.manimScene));
ipcMain.handle('ext:align', extRun(extTools.alignX));
app.on('before-quit', () => { Object.keys(extTools.TOOLS).forEach((id) => extTools.cancel(id)); extTools.mimvox.kill(); });
app.whenReady().then(() => setTimeout(() => extTools.mimvox.search(), 3000));

// ===== Xưởng cảnh: dựng cảnh HTML thành video trong cửa sổ cách ly =====
const electronKit = { app, BrowserWindow, session };
const remotionFile = () => (extTools.isReady('remotion') ? path.join(app.getPath('userData'), 'mo-rong', 'remotion', 'remotion.js') : null);
xuong.setup({
  ffmpeg: ffmpegBin,
  remotion: remotionFile,
  fonts: () => {
    const { FONTS } = require('../renderer/js/caption-ass');
    const { FONTS: MORE } = require('../renderer/js/font-catalog');
    const out = {};
    for (const [name, f] of Object.entries(FONTS)) if (f.file) out[name] = path.join(__dirname, '..', 'assets', 'fonts', f.file); else if (f.path) out[name] = f.path;
    for (const f of MORE) if (f.them) out[f.name] = path.join(__dirname, '..', 'assets', 'fonts-them', f.them);
    return out;
  }
});
app.whenReady().then(() => xuong.attach(electronKit));
const sceneReq = (p) => ({ ...(p || {}), images: ((p && p.images) || []).filter((f) => f && /\.(png|jpe?g|webp|gif|svg)$/i.test(String(f.filePath || ''))).map((f) => ({ name: String(f.name || ''), filePath: path.resolve(f.filePath) })) });
const lottie = require('./lottie');
ipcMain.handle('lottie:open', safely(async () => {
  const r = await dialog.showOpenDialog(mainWindow, { title: 'Chọn tệp Lottie', properties: ['openFile'], filters: [{ name: 'Lottie', extensions: ['json', 'lottie'] }] });
  return r.canceled || !r.filePaths[0] ? { ok: false } : lottie.read(r.filePaths[0]);
}));
ipcMain.handle('lottie:save', safely(async (p) => {
  const q = p || {};
  const name = String(q.name || 'FrameLab').replace(/\.\w+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60);
  const r = await dialog.showSaveDialog(mainWindow, { title: 'Xuất Lottie', defaultPath: path.join(homeDirs().exports || app.getPath('videos'), `${name}.json`), filters: [{ name: 'Lottie', extensions: ['json'] }] });
  return r.canceled || !r.filePath ? { ok: false } : lottie.write({ ...q, file: path.resolve(String(q.file || '')) }, r.filePath, ffmpegBin());
}));
const khoMauDir = () => khoMau.setup(path.join(onlineCacheDir(), 'kho-mau'));
ipcMain.handle('kho-mau:scene', safely(async (id) => { khoMauDir(); return { ok: true, scene: await khoMau.scene(id) }; }));
ipcMain.handle('kho-mau:style', safely(async (id) => { khoMauDir(); return { ok: true, text: await khoMau.style(id) }; }));
ipcMain.handle('kho-mau:prompts', safely(async () => { khoMauDir(); return { ok: true, items: await khoMau.prompts() }; }));
ipcMain.handle('kho-mau:poster', safely(async (id, url) => { khoMauDir(); return { ok: true, filePath: await khoMau.poster(id, url) }; }));
ipcMain.handle('canh:tsx', safely(async (p) => { if (!remotionFile()) throw new Error('Cần tải Remotion trong tab Mở rộng trước'); return { ok: true, html: require('./remotion-kit').scene(String((p && p.code) || '').slice(0, 400000), p || {}) }; }));
ipcMain.handle('canh:open', safely(async (p) => xuong.open(sceneReq(p))));
ipcMain.handle('canh:look', safely((p) => xuong.look(electronKit, sceneReq(p))));
ipcMain.handle('canh:bake', safely(async (p) => { const r = await xuong.bake(electronKit, { ...sceneReq(p), dir: extOutDir() }, (v) => sendExt({ id: 'canh', note: 'Đang quay cảnh', value: v })); return { ...r, probe: await ffmpegEngine.probeMedia(r.filePath).catch(() => null) }; }));
ipcMain.handle('canh:cancel', () => xuong.cancel());
// Quay trang web; đọc PowerPoint, PDF; xuất phân cảnh ra PowerPoint
const webShot = require('./web-shot');
const slideIo = require('./slide-io');
ipcMain.handle('web:shoot', safely(async (p) => { const r = await webShot.shoot(electronKit, { ...(p || {}), dir: extOutDir(), allowLocal: !app.isPackaged }, { ffmpeg: ffmpegBin(), onProgress: (note, value) => sendExt({ id: 'web', note, value }) }); return { ...r, probe: await ffmpegEngine.probeMedia(r.filePath).catch(() => null) }; }));
ipcMain.handle('web:cancel', () => webShot.cancel());
ipcMain.handle('slide:open', safely(async (file) => {
  let f = file ? String(file) : '';
  if (!f) {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'Chọn PowerPoint hoặc PDF', properties: ['openFile'], filters: [{ name: 'PowerPoint, PDF', extensions: ['pptx', 'ppt', 'ppsx', 'pdf', 'odp'] }] });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    f = r.filePaths[0];
  }
  sendExt({ id: 'slide', note: 'Đang mở tệp', value: null });
  return slideIo.open(f);
}));
ipcMain.handle('slide:cancel', () => slideIo.cancel());
ipcMain.handle('slide:save', safely(async (p) => {
  const name = `${String((p && p.title) || 'Phan canh').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60)}.pptx`;
  let to = '';
  if (p.quiet) { fs.mkdirSync(extOutDir(), { recursive: true }); to = path.join(extOutDir(), name.replace(/\.pptx$/, `_${Date.now()}.pptx`)); } else {
    const r = await dialog.showSaveDialog(mainWindow, { title: 'Xuất slide', defaultPath: path.join(homeDirs().exports || app.getPath('videos'), name), filters: [{ name: 'PowerPoint', extensions: ['pptx'] }] });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    to = r.filePath;
  }
  try { fs.writeFileSync(to, slideIo.build(p)); } catch (err) { if (/EBUSY|EPERM|EACCES/.test(err.code)) throw new Error('Tệp đang mở trong PowerPoint, đóng lại rồi xuất'); throw err; }
  return { ok: true, filePath: to };
}));
app.on('before-quit', () => xuong.close());

// ===== Nền tảng tạo ảnh, video, giọng và máy chủ MCP =====
const genHub = require('./gen-hub');
const mcp = require('./mcp-client');
genHub.setup({ fetch: (u, o) => net.fetch(u, o) });
mcp.setup({ fetch: (u, o) => net.fetch(u, o), uv: () => extTools.uvPath(), app: app.getVersion() });
const genKeys = () => { const c = loadConfig(); let k = {}; try { k = JSON.parse(c.genKeys || '{}'); } catch (_) { /* chưa có */ } return { ...k, geminiKey: c.geminiKey || '' }; };
const genCustom = (id) => (loadConfig().genCustom || []).find((x) => x && x.id === id);
const keyFor = (id) => { const p = genHub.PROVIDERS[id]; return genKeys()[p ? p.keyName : `khac:${id}`] || ''; };
const mcpList = () => { try { const l = JSON.parse(loadConfig().mcpServers || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; } };
const mcpSave = (list) => saveConfig({ mcpServers: list.length ? JSON.stringify(list) : '' });
const withProbe = async (files) => Promise.all((files || []).map(async (f) => ({ ...f, probe: await ffmpegEngine.probeMedia(f.filePath).catch(() => null) })));
const genNote = (note, value) => sendExt({ id: 'gen', note, value });
ipcMain.handle('gen:run', safely(async (p) => {
  const custom = genHub.PROVIDERS[p && p.provider] ? null : genCustom(p && p.provider);
  const r = await genHub.run(p || {}, { key: keyFor(p && p.provider), custom, dir: extOutDir(), onProgress: genNote });
  return { ok: true, files: await withProbe(r.files) };
}));
// Khớp môi: cắt đúng đoạn hình của clip, trộn các câu đọc trong đoạn đó thành một tệp tiếng rồi mới gửi đi
ipcMain.handle('gen:lips', safely(async (p) => {
  const tmp = fs.mkdtempSync(path.join(app.getPath('temp'), 'framelab-moi-'));
  const [video, audio] = [path.join(tmp, 'hinh.mp4'), path.join(tmp, 'tieng.wav')];
  const secs = Math.max(0.5, Math.min(300, Number(p.duration) || 0));
  const speed = Math.max(0.1, Number(p.speed) || 1);
  try {
    genNote('Đang chuẩn bị', null);
    const cut = await mediaTools.run(ffmpegBin(), tmp, { kind: 'tu-do', file: String(p.file), start: Number(p.trimStart) || 0, dur: secs * speed, fps: 30, vf: `${speed === 1 ? '' : `setpts=PTS/${speed},`}scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`, af: '', hasAudio: false, name: 'hinh', token: p.token, color: await colorOf(p.file) }, () => {});
    if (!cut.ok) throw new Error(cut.error);
    fs.renameSync(cut.filePath, video);
    await ffmpegEngine.exportTimeline({ kind: 'wav', noBase: true, videoClips: [], overlayClips: [], audioClips: p.voices, fps: 30, totalDuration: secs, inPoint: 0, outPoint: secs, outputPath: audio });
    const r = await awake(() => genHub.lipSync({ ...p, video, audio }, { key: keyFor(p.provider), dir: extOutDir(), onProgress: genNote }));
    return { ...r, probe: await ffmpegEngine.probeMedia(r.filePath).catch(() => null) };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}));
ipcMain.handle('gen:cancel', (_e, token) => { genHub.cancel(token ? String(token) : ''); mcp.stop(); });
ipcMain.handle('gen:test', safely((id, key) => genHub.test(String(id), key)));
ipcMain.handle('gen:voices', safely((id) => genHub.voices(String(id), keyFor(String(id)))));
ipcMain.handle('gen:params', safely((id, model) => genHub.params(String(id), String(model || ''), keyFor(String(id)))));
ipcMain.handle('gen:look', safely((url) => require('./page-look').look(electronKit, url, { allowLocal: !app.isPackaged })));
ipcMain.handle('gen:recipe', safely((text) => ({ ok: true, recipe: genHub.recipe(text) })));
// Lệnh chạy máy chủ chỉ lấy từ cấu hình người dùng đã lưu, lệnh của Agent không tự thêm được
ipcMain.handle('mcp:list', () => { const live = mcp.status(); return mcpList().map((x) => ({ id: x.id, name: x.name, where: x.url || [x.command, ...(x.args || [])].join(' '), hasKey: Boolean(x.key), web: Boolean(x.url), live: Boolean(live[x.id]), tools: live[x.id] ? live[x.id].tools : [] })); });
ipcMain.handle('mcp:add', safely((text, key) => {
  const list = mcpList();
  const added = mcp.parse(text).map((c, i) => ({ ...c, id: `m${Date.now().toString(36)}${i}`, key: String(key || '').trim() }));
  for (const c of added) { const k = list.findIndex((x) => x.name === c.name); if (k >= 0) { mcp.close(list[k].id); list.splice(k, 1); } list.push(c); }
  mcpSave(list.slice(-20));
  return { ok: true, ids: added.map((x) => x.id) };
}));
ipcMain.handle('mcp:remove', safely((id) => { mcp.close(String(id)); mcpSave(mcpList().filter((x) => x.id !== id)); return { ok: true }; }));
ipcMain.handle('mcp:connect', safely(async (id) => {
  const c = mcpList().find((x) => x.id === id);
  if (!c) throw new Error('Không có máy chủ này');
  try { return await mcp.connect(c.id, c, { onProgress: genNote }); } catch (err) { return { ok: false, error: err.message, need: err.need || '' }; }
}));
ipcMain.handle('mcp:close', (_e, id) => mcp.close(String(id)));
ipcMain.handle('mcp:call', safely(async (id, tool, args) => { const r = await mcp.call(String(id), String(tool), args || {}, { dir: extOutDir(), onProgress: genNote }); return { ...r, files: await withProbe(r.files) }; }));
// Lệnh cài lấy từ danh sách của app, giao diện chỉ gửi mã phần mềm
ipcMain.handle('mcp:prep', safely(async (id) => {
  const x = genLinks.find((l) => l.id === id && l.prep);
  if (!x) throw new Error('Phần mềm này không cần cài thêm');
  try { return await mcp.prep(x.prep, { onProgress: genNote }); } catch (err) { return { ok: false, error: x.miss && new RegExp(x.miss[0], 'i').test(err.log || '') ? x.miss[1] : err.message, need: err.need || '' }; }
}));
ipcMain.handle('mcp:uv', safely(() => extTools.installUv(sendExt)));
app.on('before-quit', () => { genHub.cancel(); mcp.closeAll(); });

// ===== Phòng làm việc của AI, xem nghe tư liệu, bản nháp, kho hiểu biết =====
const footage = require('./footage');
const know = require('./know');
const agentLink = require('./agent-link');
lab.setup({ ffmpeg: ffmpegBin });
app.whenReady().then(() => lab.attach(electronKit));
const labDir = (p) => path.join(homeDirs().lab, lab.roomName(p && p.name, p && p.project));
const sendLab = (d) => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('lab:progress', d); };
const labNote = (p) => (note, value) => sendLab({ token: p && p.token, note, value });
ipcMain.handle('lab:list', safely(async (p) => ({ ok: true, files: lab.list(labDir(p)).slice(0, 500) })));
ipcMain.handle('lab:read', safely(async (p) => {
  const r = lab.read(labDir(p), p.file, p);
  // Ảnh trả kèm để AI nhìn; video, âm thanh thì trả thông số
  if (!r.binary) return r;
  const full = lab.pathOf(labDir(p), p.file);
  return { ...r, probe: await ffmpegEngine.probeMedia(full).catch(() => null), filePath: full };
}));
ipcMain.handle('lab:write', safely(async (p) => lab.write(labDir(p), p.file, p.text, { append: Boolean(p.append) })));
ipcMain.handle('lab:remove', safely(async (p) => lab.remove(labDir(p), p.file)));
ipcMain.handle('lab:js', safely(async (p) => { try { return await lab.runJs(electronKit, { ...p, dir: labDir(p) }, labNote(p)); } catch (err) { return { ok: false, error: err.message, logs: err.logs }; } }));
ipcMain.handle('lab:ffmpeg', safely(async (p) => lab.ffmpeg({ ...p, dir: labDir(p) }, labNote(p))));
ipcMain.handle('lab:take', safely(async (p) => { const filePath = lab.take(labDir(p), p.file, extOutDir()); return { ok: true, filePath, probe: await ffmpegEngine.probeMedia(filePath).catch(() => null) }; }));
ipcMain.handle('lab:cancel', (_e, token) => lab.cancel(token ? String(token) : ''));
ipcMain.handle('lab:open', safely(async (p) => { const d = labDir(p); fs.mkdirSync(d, { recursive: true }); await shell.openPath(d); return { ok: true }; }));
app.on('before-quit', () => lab.cancel());

ipcMain.handle('look:shots', safely(async (p) => ({ ok: true, shots: await footage.shots(ffmpegBin(), { ...p, file: String(p.file) }) })));
ipcMain.handle('look:listen', safely(async (p) => footage.listen(ffmpegBin(), { ...p, file: String(p.file) })));
ipcMain.handle('look:last', safely(async (file) => { fs.mkdirSync(toolOutDir(), { recursive: true }); return { ok: true, filePath: await footage.lastFrame(ffmpegBin(), String(file), path.join(toolOutDir(), `Khung-cuoi_${Date.now()}.png`)) }; }));
// Bản nháp để AI tự xem: luôn ghi vào He-thong/Ban-nhap, không bao giờ vào exports hay Video-xuat, giữ 4 bản gần nhất
ipcMain.handle('draft:render', safely(async (job) => {
  const dir = homeDirs().draft;
  fs.mkdirSync(dir, { recursive: true });
  fs.readdirSync(dir).filter((n) => /^nhap_\d+\.mp4$/.test(n)).sort().slice(0, -3).forEach((n) => fs.rmSync(path.join(dir, n), { force: true }));
  const outputPath = path.join(dir, `nhap_${Date.now()}.mp4`);
  const res = await ffmpegEngine.exportTimeline({ ...job, outputPath, codec: 'libx264', crf: 30, stabDir: stabDir(), audioFxDir: audioFxDir(), videoFxDir: videoFxDir() }, (x) => sendLab({ token: job.token, note: 'Dựng bản nháp', value: x.percent / 100 }));
  Object.entries(job.fxFiles || {}).forEach(([k, f]) => { if (k.startsWith('gl:') && path.basename(f).startsWith('ct_')) fs.rm(f, { force: true }, () => {}); });
  return { ok: true, filePath: res.outputPath, probe: await ffmpegEngine.probeMedia(res.outputPath).catch(() => null) };
}));
ipcMain.handle('ai:watch-video', (_e, p) => aiService.toResult(() => { if (!isInside(homeDirs().draft, p && p.videoPath)) throw new Error('Chỉ gửi được bản nháp của app'); return aiService.watchVideo(p); }));

ipcMain.handle('know:load', (_e, name) => { try { return fixPaths(know.load(homeDirs().know, String(name))); } catch (_) { return []; } });
ipcMain.handle('know:save', safely(async (name, list) => know.save(homeDirs().know, String(name), list)));
ipcMain.handle('know:pic', safely(async (file) => ({ ok: true, filePath: know.keepPic(homeDirs().know, String(file)) })));
ipcMain.handle('know:drop', safely(async (files) => { know.dropPics(homeDirs().know, files); return { ok: true }; }));
ipcMain.handle('know:skill', safely(async (link) => know.skill((u, o) => net.fetch(u, o), String(link || ''))));

// Một nút nối cả Claude, Gemini, Antigravity
const linkEnv = () => ({ home: app.getPath('home'), appData: app.getPath('appData'), localAppData: process.env.LOCALAPPDATA || '', programFiles: process.env.ProgramFiles || '', platform: process.platform });
const agentOf = (x) => (/antigravity/i.test(x) ? 'antigravity' : /claude/i.test(x) ? 'claude' : /gemini/i.test(x) ? 'gemini' : '');
const linkStatus = () => {
  const env = linkEnv();
  const got = agentLink.find(env);
  const live = agentLink.online(getConnectBridgeDir());
  const on = (id) => live.some((a) => agentOf(a.agent) === id);
  const linked = { claude: Boolean(loadConfig().claudeLinked), gemini: bridgeActive, antigravity: agentLink.joined(agentLink.configOf(env.home)) };
  return { ok: true, live, agents: ['claude', 'gemini', 'antigravity'].map((id) => ({ id, found: got[id], linked: linked[id], live: on(id) })) };
};
// Skill FrameLab: giao diện gửi danh sách công cụ của đúng bản đang chạy, app ghi vào connect-bridge/skill và cập nhật nơi đã cài
const skillKit = require('./skill-kit');
let skillFiles = null;
ipcMain.handle('skill:publish', safely(async (data) => {
  if (!data || !Array.isArray(data.tools) || !Array.isArray(data.forms)) throw new Error('Thiếu dữ liệu');
  const { root } = ensureConnectBridgeDirs();
  skillFiles = skillKit.build(data, { version: app.getVersion(), bridge: root });
  const dir = skillKit.publish(root, skillFiles);
  return { ok: true, dir, updated: skillKit.refresh(app.getPath('home'), skillFiles) };
}));
ipcMain.handle('agents:status', safely(async () => linkStatus()));
ipcMain.handle('agents:connect', safely(async () => {
  const env = linkEnv();
  const got = agentLink.find(env);
  const dirs = ensureConnectBridgeDirs();
  const notes = [];
  if (!bridgeActive) startConnectBridgeWatcher();
  if (got.antigravity) {
    // Bản chạy ngay giải nén vào thư mục tạm mỗi lần mở nên không làm lệnh khởi động cố định được
    if (process.env.PORTABLE_EXECUTABLE_FILE) notes.push('Antigravity cần bản FrameLab cài đặt, bản chạy ngay chưa nối được');
    else {
      const script = agentLink.install(dirs.root);
      try { agentLink.join(agentLink.configOf(env.home), agentLink.serverOf({ exec: process.execPath, script, bridgeDir: dirs.root, agent: 'Antigravity' })); } catch (err) { notes.push(`Antigravity: ${err.message}`); }
    }
  }
  if (got.claude && !agentLink.online(dirs.root).some((a) => agentOf(a.agent) === 'claude')) {
    const file = require('./connect-bridge/pack').buildMcpb(path.join(dirs.root, 'FrameLab-Claude.mcpb'), dirs.root, app.getVersion());
    const failed = await shell.openPath(file);
    if (failed) shell.showItemInFolder(file);
    saveConfig({ claudeLinked: true });
    notes.unshift(failed ? 'Mở tệp FrameLab-Claude.mcpb bằng Claude' : 'Bấm Install trong Claude');
  }
  // Cài skill cho phần mềm có trên máy; ứng dụng Claude nhận qua công cụ framelab_guide hoặc tải tệp zip lên
  const skills = skillFiles ? skillKit.install(env.home, skillFiles, { ...got, claude: got.claude || fs.existsSync(path.join(env.home, '.claude')) }) : [];
  return { ...linkStatus(), notes, skills, none: !Object.values(got).some(Boolean) };
}));

ipcMain.handle('ffmpeg:join-scene', safely((job, i, n) => ffmpegEngine.joinScenes({ ...job, stabDir: stabDir(), videoFxDir: videoFxDir() }, Number(i), Math.max(2, Math.min(240, Math.round(Number(n)))), toolTmpDir())));
const motionCache = require('./motion-cache');
ipcMain.handle('motion:begin', (_e, { key, fps } = {}) => motionCache.begin(mediaCacheDir(), key, fps, ffmpegEngine.resolveBinary('ffmpeg')));
ipcMain.handle('motion:frame', (_e, id, bytes, repeat) => motionCache.frame(id, bytes, Math.max(1, Math.min(36000, Number(repeat) || 1))));
ipcMain.handle('motion:end', (_e, id, abort) => motionCache.end(id, Boolean(abort)));

ipcMain.handle('ffmpeg:cancel-export', () => {
  return ffmpegEngine.cancelCurrentExport();
});

// AI IPC (Gemini & Groq)
ipcMain.handle('ai:test-gemini', async (_e, apiKey) => {
  return aiService.testAndListGeminiModels(apiKey);
});

ipcMain.handle('ai:test-claude', async (_e, apiKey) => aiService.testAndListClaudeModels(apiKey));
ipcMain.handle('ai:test-groq', async (_e, apiKey) => {
  return aiService.testAndListGroqModels(apiKey);
});

ipcMain.handle('ai:generate-text', async (_e, payload) => {
  return aiService.toResult(() => aiService.generateText(payload));
});

ipcMain.handle('ai:transcribe-audio', async (_e, payload) => {
  if (payload && payload.provider === 'whisper') return aiService.toResult(() => extTools.transcribe(payload, sendExt));
  return aiService.toResult(() => aiService.transcribeAudio(payload));
});

ipcMain.handle('ai:analyze-frame', async (_e, payload) => {
  return aiService.toResult(() => aiService.analyzeFrame(payload));
});

ipcMain.handle('ai:generate-image', async (_e, payload) => {
  return aiService.toResult(() => aiService.generateImage(payload));
});

ipcMain.handle('ai:generate-music', async (_e, payload) => aiService.toResult(() => aiService.generateMusic(payload)));

ipcMain.handle('ai:text-to-speech', async (_e, payload) => {
  return aiService.toResult(() => aiService.textToSpeech(payload));
});

// =========================================================================
// GEMINI TASK FOLDER BRIDGE (Live Co-Editing via connect-bridge)
// =========================================================================
let bridgeWatcher = null;
let bridgePollTimer = null;
let bridgeActive = false;
let bridgePruneTimer = null;
const bridgeProcessedFiles = new Set();

function getConnectBridgeDir() {
  return homeDirs().bridge;
}

function ensureConnectBridgeDirs() {
  const root = getConnectBridgeDir();
  const subdirs = ['commands', 'done', 'results', 'snapshots', 'inbox_media', 'exports', 'agents'];
  fs.mkdirSync(root, { recursive: true });
  for (const sub of subdirs) {
    fs.mkdirSync(path.join(root, sub), { recursive: true });
  }
  return {
    root,
    commands: path.join(root, 'commands'),
    done: path.join(root, 'done'),
    results: path.join(root, 'results'),
    snapshots: path.join(root, 'snapshots'),
    inboxMedia: path.join(root, 'inbox_media'),
    exports: path.join(root, 'exports')
  };
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  const text = JSON.stringify(data, null, 2);
  try {
    fs.writeFileSync(tmpPath, text, 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (_) {
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (__) {}
    fs.writeFileSync(filePath, text, 'utf8');
  }
}

const BRIDGE_KEEP = 50;
const BRIDGE_WRITE_GRACE_MS = 5000;

// Trả về null khi tệp còn đang được ghi dở; chỉ báo lỗi khi tệp hỏng và đã đứng yên đủ lâu
function readCompleteCommand(fullPath) {
  const before = fs.statSync(fullPath);
  const raw = fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '').trim();
  try {
    if (!raw) throw new Error('Tệp lệnh trống');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') throw new Error('Lệnh phải là đối tượng JSON');
    return parsed;
  } catch (err) {
    if (Date.now() - before.mtimeMs < BRIDGE_WRITE_GRACE_MS) return null;
    throw err;
  }
}

function pruneBridgeFolders() {
  const dirs = ensureConnectBridgeDirs();
  for (const dir of [dirs.done, dirs.results, dirs.snapshots]) {
    try {
      fs.readdirSync(dir)
        .filter((f) => f !== 'vision_latest.png')
        .map((f) => ({ full: path.join(dir, f), st: fs.statSync(path.join(dir, f)) }))
        .filter((x) => x.st.isFile())
        .sort((a, b) => b.st.mtimeMs - a.st.mtimeMs)
        .slice(BRIDGE_KEEP)
        .forEach((x) => { try { fs.unlinkSync(x.full); } catch (_) {} });
    } catch (_) {}
  }
}

function scanAndDispatchBridgeCommands() {
  if (!bridgeActive || !mainWindow || mainWindow.isDestroyed()) return;
  const dirs = ensureConnectBridgeDirs();
  let entries = [];
  try {
    entries = fs.readdirSync(dirs.commands)
      .filter((f) => /\.json$/i.test(f) && !f.startsWith('.'))
      .sort();
  } catch (_) {
    return;
  }

  for (const filename of entries) {
    if (bridgeProcessedFiles.has(filename)) continue;
    const fullPath = path.join(dirs.commands, filename);
    if (!fs.existsSync(fullPath)) continue;
    let payload = null;
    try {
      payload = readCompleteCommand(fullPath);
      if (!payload) continue;
      bridgeProcessedFiles.add(filename);
    } catch (err) {
      if (err.code) continue; // tệp đang bị khóa hoặc vừa biến mất: thử lại ở nhịp sau
      const errId = path.basename(filename, '.json');
      try {
        const destErr = path.join(dirs.done, `${Date.now()}_ERR_${filename}`);
        fs.renameSync(fullPath, destErr);
      } catch (_) {}
      writeJsonAtomic(path.join(dirs.results, `res_${errId}.json`), {
        ok: false,
        cmdId: errId,
        filename,
        executedAt: Date.now(),
        error: `Lỗi đọc JSON lệnh: ${err.message}`
      });
      continue;
    }

    const cmdId = String((payload && payload.id) || path.basename(filename, '.json')).replace(/[\\/:*?"<>|]/g, '_');
    try {
      const destDone = path.join(dirs.done, `${Date.now()}_${filename}`);
      fs.renameSync(fullPath, destDone);
    } catch (_) {
      try { fs.unlinkSync(fullPath); } catch (__) {}
    }
    if (!fs.existsSync(fullPath)) bridgeProcessedFiles.delete(filename);
    clearTimeout(bridgePruneTimer);
    bridgePruneTimer = setTimeout(pruneBridgeFolders, 3000);

    mainWindow.webContents.send('bridge:command', {
      id: cmdId,
      filename,
      payload,
      bridgeDir: dirs.root
    });
  }
}

function startConnectBridgeWatcher() {
  const dirs = ensureConnectBridgeDirs();
  stopConnectBridgeWatcher();
  bridgeActive = true;
  bridgeProcessedFiles.clear();
  pruneBridgeFolders();

  writeJsonAtomic(path.join(dirs.root, 'bridge-info.json'), {
    app: 'FrameLab',
    appVersion: app.getVersion(),
    bridgeVersion: '1.0',
    bridgeDir: dirs.root,
    projectDir: getDefaultProjectDir(),
    pid: process.pid,
    startedAt: Date.now(),
    active: true
  });
  // Danh mục để Claude tra, luôn theo đúng phiên bản app đang chạy
  try {
    const Catalog = require('../renderer/js/catalog.js');
    const rows = (list) => list.map((x) => [x.id, x.name, x.group || 'Cơ bản']);
    writeJsonAtomic(path.join(dirs.root, 'catalog.json'), { transition: rows(Catalog.VIDEO_TRANSITIONS), effect: rows(Catalog.VIDEO_EFFECTS), filter: rows(Catalog.COLOR_FILTERS) });
  } catch (_) {}

  try {
    const { ACTIONS, ALLOWED, guide } = require('./connect-bridge/actions.js');
    writeJsonAtomic(path.join(dirs.root, 'lenh.json'), { version: app.getVersion(), text: ACTIONS, allowed: ALLOWED });
    fs.writeFileSync(path.join(dirs.root, 'HUONG-DAN.md'), guide(app.getVersion()));
    // Máy chủ MCP đã cài cho Antigravity luôn theo bản app đang chạy
    if (fs.existsSync(path.join(dirs.root, 'mcp', 'server.js'))) {
      const script = agentLink.install(dirs.root);
      const file = agentLink.configOf(app.getPath('home'));
      // Thư mục hay chỗ cài đổi thì sửa luôn cấu hình đã nối
      if (agentLink.joined(file) && !process.env.PORTABLE_EXECUTABLE_FILE) agentLink.join(file, agentLink.serverOf({ exec: process.execPath, script, bridgeDir: dirs.root, agent: 'Antigravity' }));
    }
  } catch (_) {}

  try {
    let debounceTimer = null;
    bridgeWatcher = fs.watch(dirs.commands, { persistent: false }, (_eventType, filename) => {
      if (!filename || !String(filename).toLowerCase().endsWith('.json')) return;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(scanAndDispatchBridgeCommands, 15);
    });
    bridgeWatcher.on('error', () => {});
  } catch (err) {
    console.error('Gemini Bridge fs.watch fallback to polling:', err);
  }

  bridgePollTimer = setInterval(scanAndDispatchBridgeCommands, 250);
  setTimeout(scanAndDispatchBridgeCommands, 250);
  return { ok: true, active: true, bridgeDir: dirs.root };
}

function stopConnectBridgeWatcher() {
  bridgeActive = false;
  if (bridgeWatcher) {
    try { bridgeWatcher.close(); } catch (_) {}
    bridgeWatcher = null;
  }
  if (bridgePollTimer) {
    clearInterval(bridgePollTimer);
    bridgePollTimer = null;
  }
  try {
    const infoPath = path.join(getConnectBridgeDir(), 'bridge-info.json');
    if (fs.existsSync(infoPath)) {
      const prev = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
      writeJsonAtomic(infoPath, { ...prev, active: false, stoppedAt: Date.now() });
    }
  } catch (_) {}
  return { ok: true, active: false, bridgeDir: getConnectBridgeDir() };
}

ipcMain.handle('bridge:start', () => startConnectBridgeWatcher());
ipcMain.handle('bridge:stop', () => stopConnectBridgeWatcher());
// Tạo tiện ích cho Claude Desktop rồi mở để Claude hỏi cài đặt
ipcMain.handle('bridge:connect-claude', async () => {
  try {
    const dirs = ensureConnectBridgeDirs();
    const file = require('./connect-bridge/pack').buildMcpb(path.join(dirs.root, 'FrameLab-Claude.mcpb'), dirs.root, app.getVersion());
    const failed = await shell.openPath(file);
    if (failed) shell.showItemInFolder(file);
    return { ok: true, opened: !failed, file };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('bridge:publish-state', (_e, stateObj) => {
  const dirs = ensureConnectBridgeDirs();
  const statePath = path.join(dirs.root, 'state.json');
  writeJsonAtomic(statePath, {
    ...(stateObj || {}),
    bridgeDir: dirs.root,
    projectDir: getDefaultProjectDir(),
    bridgeActive,
    publishedAt: Date.now()
  });
  return { ok: true, statePath };
});

ipcMain.handle('bridge:commands', () => require('./connect-bridge/actions.js').ACTIONS);
// Danh mục tài nguyên để Agent tra: mỗi loại một tệp chữ
ipcMain.handle('bridge:publish-assets', (_e, files) => {
  const dir = path.join(ensureConnectBridgeDirs().root, 'kho');
  fs.mkdirSync(dir, { recursive: true });
  if (files && files.guide) fs.writeFileSync(path.join(dir, '..', 'XUONG-CANH.md'), String(files.guide).slice(0, 2e5));
  for (const [k, v] of Object.entries(files || {})) if (k !== 'guide' && /^[a-z_]{2,20}$/.test(k)) fs.writeFileSync(path.join(dir, `${k}.txt`), String(v).slice(0, 8e6));
  return { ok: true };
});

ipcMain.handle('bridge:write-result', (_e, { cmdId, resultObj }) => {
  const dirs = ensureConnectBridgeDirs();
  const safeId = String(cmdId || Date.now()).replace(/[\\/:*?"<>|]/g, '_');
  const resPath = path.join(dirs.results, `res_${safeId}.json`);
  writeJsonAtomic(resPath, {
    cmdId: safeId,
    ...(resultObj || {}),
    writtenAt: Date.now()
  });
  return { ok: true, resPath };
});

ipcMain.handle('bridge:save-snapshot', (_e, { dataUrl, filename }) => {
  const dirs = ensureConnectBridgeDirs();
  const safeName = String(filename || `snap_${Date.now()}.jpg`).replace(/[\\/:*?"<>|]/g, '_');
  const finalName = /\.(jpg|jpeg|png)$/i.test(safeName) ? safeName : `${safeName}.jpg`;
  const outPath = path.join(dirs.snapshots, finalName);
  const base64 = String(dataUrl || '').replace(/^data:image\/[a-z0-9+]+;base64,/i, '');
  if (!base64) return { ok: false, error: 'Không có dữ liệu ảnh khung hình' };
  fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
  return { ok: true, filePath: outPath };
});

ipcMain.handle('bridge:probe-file', async (_e, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) {
    return { ok: false, error: `Không tìm thấy tệp: ${filePath}` };
  }
  const stat = fs.statSync(filePath);
  const probe = await ffmpegEngine.probeMedia(filePath).catch(() => null);
  return {
    ok: true,
    filePath,
    name: path.basename(filePath),
    size: stat.size,
    probe
  };
});

// ================= GPU BENCHMARK & SHARED ASSETS (D:\FrameLab\Kho-chung) =================
const SHARED_ASSET_CATS = ['audio', 'sfx', 'font', 'motion', 'effect', 'transition', 'filter', 'sticker', 'meme', 'overlay', 'bg'];
const SHARED_TYPES = [['audio', /\.(mp3|wav|aac|m4a|flac|ogg)$/i], ['image', /\.(png|jpe?g|webp|gif|bmp)$/i], ['video', /\.(mp4|mov|webm|m4v|mkv|avi)$/i], ['lut', /\.cube$/i], ['font', /\.(ttf|otf|zip)$/i]];

function getSharedAssetsDir() {
  const root = homeDirs().shared;
  try {
    fs.mkdirSync(root, { recursive: true });
    SHARED_ASSET_CATS.forEach((c) => fs.mkdirSync(path.join(root, c), { recursive: true }));
  } catch (_) {}
  return root;
}

ipcMain.handle('ffmpeg:benchmark-gpu', async () => {
  return ffmpegEngine.benchmarkHardwareEncoders();
});

ipcMain.handle('ffmpeg:generate-proxy', async (_e, { sourcePath, force, lite, audio }) => {
  const proxyDir = homeDirs().proxy;
  return ffmpegEngine.generateProxyVideo(sourcePath, proxyDir, { force: Boolean(force), lite: Boolean(lite), audio: Boolean(audio) }).catch((err) => ({ ok: false, error: err.message }));
});

ipcMain.handle('ffmpeg:detect-scenes', async (_e, { filePath, threshold, startSec, durationSec }) => {
  return ffmpegEngine.detectScenes(filePath, threshold, startSec, durationSec);
});

// Quét cả thư mục con: bỏ nguyên một thư mục nhạc vào là thấy, tên thư mục con thành nhãn
ipcMain.handle('shared-assets:list', async () => {
  const root = getSharedAssetsDir();
  const items = [];
  // Tệp do app tự quản lý trong mục phông và motion đã có danh sách riêng
  const own = (cat, rel) => (cat === 'font' && /^[0-9a-f]{8}\.(ttf|otf)$/.test(rel)) || (cat === 'motion' && (/^goc[\\/]/.test(rel) || /^[0-9a-f]{12}\./.test(rel)));
  for (const cat of SHARED_ASSET_CATS) {
    const base = path.join(root, cat);
    const queue = [base];
    while (queue.length && items.length < 20000) {
      const dir = queue.shift();
      const l = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => []);
      for (const e of l) {
        const full = path.join(dir, e.name);
        if (e.name.startsWith('.')) continue;
        if (e.isDirectory()) { queue.push(full); continue; }
        const rel = path.relative(base, full);
        const hit = e.isFile() && !own(cat, rel) && SHARED_TYPES.find(([, re]) => re.test(e.name));
        if (!hit) continue;
        const st = await fs.promises.stat(full).catch(() => null);
        if (st) items.push({ name: e.name, filePath: full, folder: path.dirname(rel) === '.' ? '' : path.dirname(rel).normalize('NFC').split(/[\\/]/).join(' · '), category: cat, type: hit[0], size: st.size, mtimeMs: st.mtimeMs });
      }
    }
  }
  const vi = new Intl.Collator('vi', { numeric: true });
  items.sort((a, b) => vi.compare(a.folder, b.folder) || vi.compare(a.name, b.name));
  return { ok: true, rootDir: root, items };
});

ipcMain.handle('shared-assets:save', async (_e, { sourcePath, category }) => {
  const root = getSharedAssetsDir();
  let files = sourcePath ? [sourcePath] : [];
  if (!files.length) {
    const pick = await dialog.showOpenDialog(mainWindow, { title: 'Thêm vào kho chung', properties: ['openFile', 'multiSelections'] });
    if (pick.canceled || !pick.filePaths || pick.filePaths.length === 0) return { ok: false, canceled: true };
    files = pick.filePaths;
  }
  const { classifyAsset } = require('../renderer/js/shared-assets');
  const saved = [];
  try {
    for (const src of files) {
      const cat = SHARED_ASSET_CATS.includes(category) ? category : classifyAsset(src);
      if (!SHARED_TYPES.some(([, re]) => re.test(src))) continue;
      const { name, ext } = path.parse(src);
      const size = (await fs.promises.stat(src)).size;
      // Trùng tên mà khác nội dung thì thêm số, không ghi đè tệp đang có
      let dest = path.join(root, cat, name + ext);
      for (let i = 2; fs.existsSync(dest) && fs.statSync(dest).size !== size; i++) dest = path.join(root, cat, `${name} (${i})${ext}`);
      if (!fs.existsSync(dest)) await fs.promises.copyFile(src, dest);
      saved.push(dest);
    }
  } catch (err) { return { ok: false, error: err.code === 'ENOENT' ? 'Không tìm thấy tệp nguồn' : err.message }; }
  return saved.length ? { ok: true, saved, rootDir: root } : { ok: false, error: 'Không có tệp dùng được' };
});

// Bỏ vào thùng rác chứ không xóa hẳn
ipcMain.handle('shared-assets:remove', async (_e, filePath) => {
  const target = path.resolve(String(filePath || ''));
  if (!isInside(getSharedAssetsDir(), target)) return { ok: false };
  return shell.trashItem(target).then(() => ({ ok: true }), (err) => ({ ok: false, error: err.message }));
});

ipcMain.handle('shared-assets:open-dir', async () => {
  const root = getSharedAssetsDir();
  await shell.openPath(root);
  return { ok: true, rootDir: root };
});

// ================= CHẶNG 4: LUT .CUBE, FREE TTS, COVER PNG =================
ipcMain.handle('dialog:open-lut', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Chọn tệp màu 3D LUT (.cube)',
    properties: ['openFile'],
    filters: [{ name: '3D LUT (.cube)', extensions: ['cube'] }]
  });
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { ok: false, canceled: true };
  }
  const filePath = res.filePaths[0];
  const content = fs.readFileSync(filePath, 'utf8');
  return { ok: true, filePath, name: path.basename(filePath), content };
});

// Nạp lại .cube khi mở dự án đã gắn LUT
ipcMain.handle('lut:read', async (_e, filePath) => {
  try {
    if (!/\.cube$/i.test(String(filePath || '')) || fs.statSync(filePath).size > 40 * 1024 * 1024) return { ok: false };
    return { ok: true, filePath, content: fs.readFileSync(filePath, 'utf8') };
  } catch (_) {
    return { ok: false };
  }
});

ipcMain.handle('tts:free-speak', async (_e, payload) => {
  return aiService.toResult(() => aiService.freeTextToSpeech(payload || {}, extTools.isReady('edge') ? { edge: extTools.edgeSpeak } : undefined));
});
ipcMain.handle('tts:finish', async (_e, p) => {
  const file = path.join(toolOutDir(), `GiongDoc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}.mp3`);
  try { const r = await require('./voice-style').finish(ffmpegBin(), p || {}, file); return { ...r, probe: await ffmpegEngine.probeMedia(r.filePath).catch(() => null) }; } catch (err) { return { ok: false, error: err.message }; }
});

ipcMain.handle('cover:save-png', async (_e, { dataUrl, defaultName }) => {
  const base64 = String(dataUrl || '').replace(/^data:image\/[a-z0-9+]+;base64,/i, '');
  if (!base64) return { ok: false, error: 'Không có dữ liệu ảnh bìa' };
  const safeName = String(defaultName || 'FrameLab_Thumbnail.png').replace(/[\\/:*?"<>|]/g, '_');
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Xuất ảnh bìa',
    defaultPath: path.join(getDefaultProjectDir(), safeName.endsWith('.png') ? safeName : `${safeName}.png`),
    filters: [{ name: 'PNG', extensions: ['png'] }, { name: 'JPG, nhẹ hơn', extensions: ['jpg'] }]
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  const png = Buffer.from(base64, 'base64');
  try { fs.writeFileSync(res.filePath, /\.jpe?g$/i.test(res.filePath) ? require('electron').nativeImage.createFromBuffer(png).toJPEG(92) : png); } catch (_) { return { ok: false, error: 'Không ghi được ảnh, chọn thư mục khác' }; }
  return { ok: true, filePath: res.filePath };
});

// ================= CHẶNG 5: JSON TEMPLATES, MACROS, BATCH QUEUE, VISION FEEDBACK =================
function getTemplatesDir() {
  const dir = path.join(getSharedAssetsDir(), 'templates');
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
  return dir;
}

function getMacrosDir() {
  const dir = path.join(getConnectBridgeDir(), 'macros');
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
  return dir;
}

// Hàng đợi nằm trong thư mục riêng của app, không để chỗ các AI khác ghi vào được
const queueDir = () => { const d = path.join(app.getPath('userData'), 'hang-doi'); fs.mkdirSync(d, { recursive: true }); return d; };

ipcMain.handle('templates:list', async () => {
  const dir = getTemplatesDir();
  const items = [];
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) {
      if (!f.toLowerCase().endsWith('.json')) continue;
      try {
        const obj = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        items.push({ ...obj, filePath: path.join(dir, f) });
      } catch (_) {}
    }
  }
  return { ok: true, dir, items };
});

ipcMain.handle('templates:save', async (_e, tplObj) => {
  const dir = getTemplatesDir();
  const safeId = String((tplObj && tplObj.id) || `tpl_${Date.now()}`).replace(/[\\/:*?"<>|]/g, '_');
  const outPath = path.join(dir, `${safeId}.json`);
  writeJsonAtomic(outPath, tplObj || {});
  return { ok: true, filePath: outPath };
});

ipcMain.handle('macros:save', async (_e, macroObj) => {
  const dir = getMacrosDir();
  const safeId = String((macroObj && macroObj.id) || `macro_${Date.now()}`).replace(/[\\/:*?"<>|]/g, '_');
  const outPath = path.join(dir, `${safeId}.json`);
  writeJsonAtomic(outPath, macroObj || {});
  return { ok: true, filePath: outPath };
});

const queueFile = (id) => { if (!/^job_[0-9a-z_]+$/.test(String(id))) throw new Error('Không hợp lệ'); return path.join(queueDir(), `${id}.json`); };
const queueItems = () => fs.readdirSync(queueDir()).filter((f) => /^job_[0-9a-z_]+\.json$/.test(f)).sort().map((f) => { try { return JSON.parse(fs.readFileSync(path.join(queueDir(), f), 'utf8')); } catch (_) { return null; } }).filter((x) => x && x.id && x.job && typeof x.job.outputPath === 'string');
const queueView = () => queueItems().map((x) => ({ id: x.id, name: path.basename(x.job.outputPath), path: x.job.outputPath, status: x.id === batchNow ? 'run' : x.status, error: x.error || '', secs: x.job.totalDuration }));
const queueTell = () => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('batch:change', { items: queueView(), running: batchRunning }); };
let batchRunning = false;
let batchNow = '';
let batchStop = false;
ipcMain.handle('batch:list', () => ({ items: queueView(), running: batchRunning }));
ipcMain.handle('batch:enqueue', safely(async (job) => {
  if (!job || typeof job.outputPath !== 'string' || !job.outputPath || !Array.isArray(job.videoClips)) throw new Error('Thiếu dữ liệu để xuất');
  const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  writeJsonAtomic(queueFile(id), { id, status: 'pending', createdAt: Date.now(), job });
  queueTell();
  return { ok: true, id };
}));
ipcMain.handle('batch:remove', safely((id) => { if (id === batchNow) throw new Error('Video này đang xuất'); fs.rmSync(queueFile(id), { force: true }); queueTell(); return { ok: true }; }));
ipcMain.handle('batch:stop', () => { batchStop = true; if (batchNow) ffmpegEngine.cancelCurrentExport(); });
ipcMain.handle('batch:run', async () => {
  if (batchRunning) return { ok: false, error: 'Hàng đợi đang chạy' };
  batchRunning = true;
  batchStop = false;
  const results = [];
  const tried = new Set();
  try {
    // Thêm việc trong lúc chạy thì chạy luôn; việc lỗi giữ lại trong danh sách để xem và thử lại
    for (let x = queueItems()[0]; x && !batchStop; x = queueItems().find((q) => !tried.has(q.id))) {
      tried.add(x.id);
      batchNow = x.id;
      queueTell();
      try {
        // Lúc thêm vào hàng chưa có tệp này nhưng nay đã có thì đổi tên, không ghi đè
        if (fs.existsSync(x.job.outputPath)) x.job.outputPath = freeName(x.job.outputPath);
        const res = await runExport(x.job, { batchFile: x.id });
        fs.rmSync(queueFile(x.id), { force: true });
        results.push({ id: x.id, ok: true, outputPath: res.outputPath });
      } catch (err) {
        if (batchStop) break;
        writeJsonAtomic(queueFile(x.id), { ...x, status: 'error', error: err.message });
        results.push({ id: x.id, ok: false, error: err.message });
      }
    }
  } finally { batchRunning = false; batchNow = ''; if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setProgressBar(-1); queueTell(); }
  const good = results.filter((r) => r.ok);
  if (good.length) notifyExportDone(good[good.length - 1].outputPath);
  return { ok: true, stopped: batchStop, processed: results.length, results };
});

ipcMain.handle('bridge:save-vision-feedback', async (_e, { dataUrl, report }) => {
  const dirs = ensureConnectBridgeDirs();
  const imgPath = path.join(dirs.snapshots, 'vision_latest.png');
  const base64 = String(dataUrl || '').replace(/^data:image\/[a-z0-9+]+;base64,/i, '');
  if (base64) {
    fs.writeFileSync(imgPath, Buffer.from(base64, 'base64'));
  }
  const reportPath = path.join(dirs.root, 'vision-feedback.json');
  writeJsonAtomic(reportPath, {
    ...(report || {}),
    imagePath: imgPath,
    capturedAt: Date.now()
  });
  return { ok: true, imagePath: imgPath, reportPath };
});

// ================= CHẶNG 6: CẬP NHẬT TỰ ĐỘNG CỤC BỘ & GITHUB RELEASES =================
const updaterService = require('./updater-service');
const lightUpdate = require('./light-update');

const lightStore = () => lightUpdate.storeDir(app.getPath('userData'));
const updateDir = () => path.join(app.getPath('userData'), 'updates');
// Tệp portable người dùng vẫn bấm mở, kể cả khi đang chạy từ bản vừa tải
const swapTarget = () => process.env.FRAMELAB_SWAP_TARGET || process.env.CAPCAP_SWAP_TARGET || ''; // bản cũ đặt tên biến CAPCAP
const portableExe = () => swapTarget() || process.env.PORTABLE_EXECUTABLE_FILE || '';
// Chỉ bản đã đóng gói trên Windows mới tự thay tệp được
const canSelfInstall = () => process.platform === 'win32' && app.isPackaged;
let latestUpdate = null;

ipcMain.handle('app:check-updates', async () => {
  // electron-builder xóa khóa "build" khỏi package.json khi đóng gói, nên đọc từ "updateRepo"
  const res = await updaterService.checkForUpdates({
    currentVersion: app.getVersion(),
    localUpdatesDir: homeDirs().updates,
    githubRepo: String(require('../package.json').updateRepo || ''),
    portable: Boolean(portableExe()),
    shell: global.CAPCAP_SHELL || ''
  });
  if (res.hasUpdate && res.source === 'github') {
    latestUpdate = res.asset ? { ...res.asset, version: res.latestVersion, portable: Boolean(portableExe()) } : null;
    const pending = updaterService.readPending(updateDir());
    res.canInstall = Boolean(canSelfInstall() && latestUpdate);
    const staged = lightUpdate.read(lightStore());
    const next = latestUpdate && latestUpdate.light ? staged : pending;
    res.ready = Boolean(res.canInstall && next && next.version === res.latestVersion && (next.tries || 0) < lightUpdate.MAX_TRIES);
  }
  return res;
});

ipcMain.handle('app:download-update', async () => {
  if (!canSelfInstall() || !latestUpdate) return { ok: false };
  let last = -1;
  try {
    const got = await updaterService.downloadUpdate(latestUpdate, updateDir(), (pct) => {
      if (pct === last) return;
      last = pct;
      mainWindow?.webContents.send('app:update-progress', pct);
    });
    if (latestUpdate.light) {
      lightUpdate.install(lightStore(), { ...got, shell: global.CAPCAP_SHELL });
      updaterService.clearPending(updateDir());
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Windows khóa tệp portable đang chạy, nên bản mới tự chép mình đè lên tệp cũ sau khi bản cũ thoát hẳn
async function finishPortableSwap() {
  const target = swapTarget();
  const self = process.env.PORTABLE_EXECUTABLE_FILE;
  if (!target || !self || path.resolve(target) === path.resolve(self) || !/\.exe$/i.test(target)) return;
  const tmp = `${target}.new`;
  for (let i = 0; i < 60; i++) {
    try {
      await fs.promises.copyFile(self, tmp);
      await fs.promises.rename(tmp, target);
      return;
    } catch (_) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  await fs.promises.rm(tmp, { force: true }).catch(() => {});
}

// Bản cài đặt: chạy bộ cài im lặng rồi tự mở lại. Bản portable: mở bản mới, bản mới tự thay tệp cũ
async function applyPendingUpdate() {
  if (!canSelfInstall()) return false;
  const dir = updateDir();
  const exe = portableExe();
  const pending = updaterService.readPending(dir);
  if (!pending) return false;
  if (updaterService.compareSemver(pending.version, app.getVersion()) <= 0
    || pending.portable !== Boolean(exe) || (pending.attempts || 0) >= 2
    || !(await updaterService.verifyPending(pending))) {
    updaterService.clearPending(dir);
    return false;
  }
  updaterService.markAttempt(dir, pending);
  try {
    // Lần đầu cài im lặng; nếu chưa thành công thì lần sau hiện bộ cài để người dùng thấy
    const args = exe ? [] : (pending.attempts ? ['--updated'] : ['--updated', '/S', '--force-run']);
    const env = { ...process.env };
    if (exe) env.FRAMELAB_SWAP_TARGET = exe;
    app.releaseSingleInstanceLock();
    const child = require('child_process').spawn(pending.file, args, { detached: true, stdio: 'ignore', env });
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
    child.unref();
    app.quit();
    return true;
  } catch (err) {
    console.error('Không cài được bản cập nhật:', err);
    app.requestSingleInstanceLock();
    return false;
  }
}

ipcMain.handle('app:install-update', async () => {
  const staged = lightUpdate.read(lightStore());
  if (canSelfInstall() && staged && updaterService.compareSemver(staged.version, app.getVersion()) > 0) {
    app.releaseSingleInstanceLock();
    app.relaunch(portableExe() ? { execPath: portableExe(), args: [] } : undefined);
    app.quit();
    return { ok: true };
  }
  return { ok: await applyPendingUpdate() };
});

ipcMain.handle('app:open-update', async (_e, target) => {
  if (!target) return { ok: false };
  if (/^https:\/\/github\.com\//i.test(target)) {
    await shell.openExternal(target);
    return { ok: true };
  }
  const updatesDir = homeDirs().updates;
  if (isInside(updatesDir, target) && /\.exe$/i.test(target) && fs.existsSync(target)
    && updaterService.verifyLocalInstaller(updatesDir, target)) {
    const ask = await dialog.showMessageBox(mainWindow, {
      type: 'question', buttons: ['Cài đặt', 'Hủy'], defaultId: 1, cancelId: 1,
      message: `Chạy ${path.basename(target)}?`
    });
    if (ask.response !== 0) return { ok: false, canceled: true };
    await shell.openPath(target);
    return { ok: true };
  }
  return { ok: false };
});
