// Xưởng cảnh: mở cảnh HTML do AI hoặc người dùng viết trong một cửa sổ cách ly, chụp từng khung rồi đóng thành video.
// Cảnh chỉ thấy địa chỉ canh://: không tệp trên máy, không mạng, không gọi được tới app
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const color709 = require('./color709');
const lab = require('./ai-lab');

const APP = path.join(__dirname, '..');
const PART = 'xuong-canh';
const HOST = 'xuong';
const LIB = { 'motion.js': path.join(APP, 'renderer', 'canh', 'motion.js'), 'three.js': path.join(APP, 'renderer', 'vendor', 'three.js'), 'lottie.js': path.join(APP, 'renderer', 'vendor', 'lottie.js') };
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
const CSP = ["default-src 'none'", `script-src 'unsafe-inline' 'unsafe-eval' canh://${HOST}/lib/`, "style-src 'unsafe-inline'", `img-src canh://${HOST}/anh/ data: blob:`, `font-src canh://${HOST}/phong/ data:`, `connect-src canh://${HOST}/anh/ data: blob:`, "form-action 'none'", "base-uri 'none'", "frame-src 'none'", "object-src 'none'", "worker-src 'none'", "media-src 'none'"].join('; ');

// Phông hay gặp trong cảnh nước ngoài nhưng thiếu dấu tiếng Việt: thay bằng phông gần giống có đủ dấu
const LIKE = { 'Inter Tight': 'Inter', Geist: 'Inter', 'Helvetica Neue': 'Inter', Poppins: 'Montserrat', Outfit: 'Lexend', Sora: 'Lexend', Gabarito: 'Lexend', 'DM Sans': 'Be Vietnam Pro', Lato: 'Be Vietnam Pro', 'IBM Plex Sans': 'Be Vietnam Pro', 'Bebas Neue': 'Oswald', Caveat: 'Patrick Hand', 'Permanent Marker': 'Patrick Hand', 'Instrument Serif': 'Playfair Display', Newsreader: 'Lora', 'Space Mono': 'JetBrains Mono', 'Courier Prime': 'JetBrains Mono', 'Geist Mono': 'JetBrains Mono', 'Pixelify Sans': 'VT323', 'Press Start 2P': 'VT323' };
const scenes = new Map(); // mã -> { doc, images, fonts }
const files = new Map(); // mã tệp -> đường dẫn trên máy, chỉ tệp được giao cho cảnh
let deps = { remotion: () => null, ffmpeg: () => '', fonts: () => ({}) };
let seq = 0;
const setup = (d) => { deps = { ...deps, ...d }; };

// Gọi trước khi app sẵn sàng
const scheme = { scheme: 'canh', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } };

const clampN = (v, a, b, d) => (Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Number(v))) : d);
const even = (v) => Math.round(v / 2) * 2;
const fileToken = (file) => {
  for (const [k, f] of files) if (f === file) return k;
  const k = `f${(++seq).toString(36)}${path.extname(file).toLowerCase()}`;
  files.set(k, file);
  return k;
};

// Gọn tài liệu AI trả về: bỏ khung html, bỏ mọi thứ kéo từ mạng (thư viện đã có sẵn trong app)
function tidy(html) {
  let s = String(html || '').replace(/^\uFEFF/, '');
  const fence = /```(?:html)?\s*([\s\S]*?)```/i.exec(s);
  if (fence && /<\w/.test(fence[1])) s = fence[1];
  const notes = [];
  const attrs = (tag) => { const m = new RegExp(`<${tag}\\b([^>]*)>`, 'i').exec(s); return m ? m[1].trim() : ''; };
  const bodyAttr = attrs('body');
  s = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<!doctype[^>]*>/gi, '').replace(/<\/?(html|head|body)\b[^>]*>/gi, '').replace(/<(meta|base)\b[^>]*>/gi, '').replace(/<title\b[\s\S]*?<\/title>/gi, '');
  s = s.replace(/<link\b[^>]*>/gi, (m) => { if (!/fonts\.g/i.test(m)) notes.push('Bỏ một tệp kiểu lấy từ mạng'); return ''; });
  s = s.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, a, code) => {
    const src = /\bsrc\s*=\s*["']?([^"'\s>]+)/i.exec(a);
    if (src) { if (!/gsap|three|hyperframes|motion|splittext|customease|drawsvg|textplugin|motionpath/i.test(src[1])) notes.push(`Bỏ thư viện ngoài ${src[1].split('/').pop().slice(0, 40)}`); return ''; }
    if (/\btype\s*=\s*["']?importmap/i.test(a)) return '';
    const c = code.replace(/(?<=^|[\n;])\s*import\s+(?:\*\s+as\s+(\w+)|\{([^}]*)\}|(\w+))\s+from\s+["'][^"']*["'];?/g, (_, ns, named) => (named ? named.split(',').map((x) => x.trim()).filter((x) => x && !/^(gsap|SplitText)$/.test(x)).map((x) => { const [n, as] = x.split(/\s+as\s+/); return `const ${as || n} = THREE.${n};`; }).join('') : (ns && ns !== 'THREE' ? `const ${ns} = THREE;` : '')));
    return `<script>${/\btype\s*=\s*["']?module/i.test(a) ? `(async () => {${c}\n})();` : c}</script>`;
  });
  s = s.replace(/@import\s+[^;]+;/gi, '');
  return { html: s.trim(), bodyAttr, notes: [...new Set(notes)] };
}

function compose(scene) {
  // Cảnh trong kho mẫu đã được dọn sẵn và rất dài: giữ nguyên, không quét lại từng chữ
  const t = scene.raw ? { html: scene.html, bodyAttr: '', notes: [] } : tidy(scene.html);
  const { w, h } = scene;
  const text = t.html;
  const own = deps.fonts();
  const all = { ...Object.fromEntries(Object.entries(LIKE).filter(([, b]) => own[b]).map(([a, b]) => [a, own[b]])), ...own };
  const lower = scene.raw ? text.toLowerCase() : '';
  const used = Object.entries(all).filter(([name]) => (!scene.raw || lower.includes(name.toLowerCase())) && new RegExp(`['",:\\s]${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['",;\\s]`, 'i').test(text));
  const faces = used.map(([name, file]) => `@font-face{font-family:'${name}';src:url('canh://${HOST}/phong/${fileToken(file)}');font-weight:100 900;font-display:block}`).join('');
  const images = {};
  const list = (scene.images || []).filter((f) => f && fs.existsSync(f.filePath || f)).slice(0, 40);
  list.forEach((f, i) => { const url = `canh://${HOST}/anh/${fileToken(f.filePath || f)}`; images[f.name || `anh${i + 1}`] = url; images[`anh${i + 1}`] = url; });
  // Cảnh viết src="anh1" hoặc "assets/ten.png" đều trỏ được tới ảnh đã giao
  const byName = (raw) => { const k = decodeURIComponent(String(raw).trim()).split(/[\\/]/).pop(); return images[k] || images[k.replace(/\.\w+$/, '')] || (/^anh\d+/i.test(k) && images[k.toLowerCase().replace(/\.\w+$/, '')]) || null; };
  const body = scene.raw ? text : text.replace(/(\bsrc\s*=\s*)(["'])([^"']*)\2/gi, (m, a, q, v) => { if (/^(data:|canh:|blob:)/i.test(v)) return m; const u = byName(v); return u ? `${a}${q}${u}${q}` : m; })
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (m, q, v) => { if (/^(data:|canh:|blob:|#)/i.test(v)) return m; const u = byName(v); return u ? `url("${u}")` : m; });
  const cfg = { w, h, secs: scene.secs, fps: scene.fps, seed: scene.seed || 7, images, ...(scene.raw ? { raw: true } : {}) };
  const bodyStyle = (/style\s*=\s*"([^"]*)"/i.exec(t.bodyAttr) || /style\s*=\s*'([^']*)'/i.exec(t.bodyAttr) || [])[1] || '';
  const bodyClass = (/class\s*=\s*["']([^"']*)["']/i.exec(t.bodyAttr) || [])[1] || '';
  return {
    notes: t.notes,
    doc: `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${faces}*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}body{position:relative;font-family:'Be Vietnam Pro','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}</style><script>window.__CANH=${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script><script src="canh://${HOST}/lib/motion.js"></script>${/\bTHREE\b/.test(text) ? `<script src="canh://${HOST}/lib/three.js"></script>` : ''}${/\/\*REMOTION\*\//.test(text) ? `<script src="canh://${HOST}/lib/remotion.js"></script>` : ''}${/\/\*LOTTIE\*\//.test(text) ? `<script src="canh://${HOST}/lib/lottie.js"></script>` : ''}</head><body class="${bodyClass.replace(/"/g, '')}" style="${bodyStyle.replace(/"/g, "'")}">${body}</body></html>`
  };
}

function clean(p) {
  const w = even(clampN(p.w, 64, 4096, 1080));
  const h = even(clampN(p.h, 64, 4096, 1920));
  const html = String(p.html || '');
  if (!html.trim()) throw new Error('Cảnh chưa có nội dung');
  if (html.length > (p.raw ? 8e6 : 900000)) throw new Error('Cảnh quá lớn');
  return { html, raw: Boolean(p.raw), w, h, secs: clampN(p.secs, 0.2, 120, 5), fps: clampN(p.fps, 10, 60, 30), images: p.images || [], seed: clampN(p.seed, 1, 1e6, 7) };
}
// Đăng ký cảnh để khung xem trước mở được bằng địa chỉ canh://
function open(p) {
  const scene = clean(p);
  const id = `c${(++seq).toString(36)}`;
  scenes.set(id, compose(scene));
  while (scenes.size > 60) scenes.delete(scenes.keys().next().value);
  return { ok: true, id, url: `canh://${HOST}/canh/${id}`, w: scene.w, h: scene.h, secs: scene.secs, notes: scenes.get(id).notes };
}

async function serve(req) {
  const u = new URL(req.url);
  const parts = u.pathname.split('/').filter(Boolean);
  const head = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  const no = () => new Response('', { status: 404, headers: head });
  if (u.host !== HOST) return no();
  if (parts[0] === 'canh') {
    const s = scenes.get(parts[1]);
    return s ? new Response(s.doc, { headers: { ...head, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP } }) : no();
  }
  const file = parts[0] === 'lib' ? (parts[1] === 'remotion.js' ? deps.remotion() : LIB[parts[1]]) : (['anh', 'phong'].includes(parts[0]) ? files.get(parts[1]) : null);
  if (!file) return no();
  try {
    const buf = await fs.promises.readFile(file);
    return new Response(buf, { headers: { ...head, 'Content-Type': parts[0] === 'lib' ? 'text/javascript; charset=utf-8' : (MIME[path.extname(file).toLowerCase()] || 'application/octet-stream') } });
  } catch (_) { return no(); }
}
// electron: { session }. Phiên mặc định chỉ để khung xem trước trong app; phiên riêng để chụp thì chặn mọi thứ khác
function attach(electron) {
  const { session } = electron;
  session.defaultSession.protocol.handle('canh', serve);
  const own = session.fromPartition(PART);
  own.protocol.handle('canh', serve);
  lab.seal(own, /^(canh|data|blob|devtools):/);
}

// Vài cửa sổ chụp dùng lại cho nhiều cảnh, tự đóng khi rảnh. Nhiều Agent cùng dựng thì mỗi cảnh một cửa sổ
const ROOMS = Math.max(1, Math.min(4, Number(process.env.FRAMELAB_CANH) || Math.floor(require('os').cpus().length / 3)));
const rooms = Array.from({ length: ROOMS }, () => ({ win: null, idle: null, busy: false, stop: null }));
const waits = [];
async function getStage(electron, room) {
  clearTimeout(room.idle);
  if (room.win && !room.win.isDestroyed() && !room.win.webContents.isCrashed()) return room.win;
  const win = new electron.BrowserWindow({ show: false, width: 1080, height: 1080, frame: false, transparent: true, webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, partition: PART, backgroundThrottling: false, disableDialogs: true, spellcheck: false } });
  lab.sealWindow(win);
  win.webContents.setFrameRate(120);
  win.webContents.debugger.attach('1.3');
  room.win = win;
  return win;
}
function rest(room) { clearTimeout(room.idle); room.idle = setTimeout(() => shut(room), 45000); if (room.idle.unref) room.idle.unref(); }
function shut(room) {
  clearTimeout(room.idle);
  const { win } = room;
  room.win = null;
  if (!win || win.isDestroyed()) return;
  // Mã lặp vô tận làm tiến trình vẽ đứng hẳn: tắt tiến trình đó trước rồi mới bỏ cửa sổ
  try { win.webContents.debugger.detach(); } catch (_) { /* đã rời */ }
  try { win.webContents.forcefullyCrashRenderer(); } catch (_) { /* đã tắt */ }
  setTimeout(() => { if (!win.isDestroyed()) win.destroy(); }, 400);
}
const close = () => rooms.forEach(shut);

// Hết cửa sổ rảnh thì xếp hàng; việc bị treo quá lâu thì đóng cửa sổ và báo lỗi chứ không giữ hàng đợi
async function queue(fn) {
  let room = rooms.find((x) => !x.busy);
  if (room) room.busy = true; else room = await new Promise((r) => waits.push(r));
  try { return await fn(room); } finally { const next = waits.shift(); if (next) next(room); else room.busy = false; }
}
// Máy vẽ 3D bằng CPU chậm hơn nhiều: FRAMELAB_CHAM nới thời gian chờ khi kiểm thử
const SLOW = Math.max(1, Number(process.env.FRAMELAB_CHAM) || 1);
const within = (room, p, ms, msg) => new Promise((resolve, reject) => { const t = setTimeout(() => { shut(room); reject(new Error(msg)); }, ms * SLOW); p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); }); });

async function mount(electron, p, room) {
  const scene = clean(p);
  const id = `v${(++seq).toString(36)}`;
  const made = compose(scene);
  scenes.set(id, made);
  const win = await getStage(electron, room);
  const d = win.webContents.debugger;
  const cdp = (m, a) => d.sendCommand(m, a);
  const state = { stopped: false };
  room.stop = () => { state.stopped = true; };
  await within(room, win.loadURL(`canh://${HOST}/canh/${id}`), 20000, 'Cảnh mở quá lâu, có thể mã bị lặp vô tận').catch((err) => { if (/ERR_ABORTED|ERR_BLOCKED/.test(err.message)) { shut(room); throw new Error('Cảnh cố mở trang khác nên đã bị chặn'); } throw err; });
  await cdp('Emulation.setDeviceMetricsOverride', { width: scene.w, height: scene.h, deviceScaleFactor: 1, mobile: false });
  await cdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const call = async (code, ms = 15000) => {
    const r = await within(room, cdp('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }), ms, 'Cảnh chạy quá lâu, có thể mã bị lặp vô tận');
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text || 'Cảnh lỗi').split('\n')[0].slice(0, 200));
    return r.result.value;
  };
  const info = await call('window.CANH ? CANH.ready.then((r) => ({ errors: r.errors, moves: r.moves })) : null', 25000);
  if (!info) throw new Error('Cảnh không mở được');
  const shot = async (t, scale = 1, format = 'png') => {
    await call(`CANH.seek(${Number(t) || 0})`);
    const r = await within(room, cdp('Page.captureScreenshot', { format, ...(format === 'png' ? { optimizeForSpeed: true } : { quality: 95 }), fromSurface: true, clip: { x: 0, y: 0, width: scene.w, height: scene.h, scale } }), 20000, 'Máy không chụp được cảnh này');
    return Buffer.from(r.data, 'base64');
  };
  return { scene, info, call, shot, state, notes: made.notes, done() { scenes.delete(id); room.stop = null; rest(room); } };
}

// Chụp vài mốc kèm kết quả soi lỗi, dùng cho AI tự xem lại
const look = (electron, p) => queue(async (room) => {
  const m = await mount(electron, p, room);
  try {
    const { secs } = m.scene;
    const times = (Array.isArray(p.times) && p.times.length ? p.times : [0.04, 0.2, 0.4, 0.6, 0.8, 0.98].map((k) => k * secs)).map((t) => clampN(t, 0, secs, 0)).slice(0, 12);
    const shots = [];
    const issues = [];
    for (const t of times) {
      const png = await m.shot(t, Math.min(1, (p.side || 420) / Math.max(m.scene.w, m.scene.h)), 'png');
      const r = await m.call('CANH.inspect()');
      shots.push({ t: Math.round(t * 100) / 100, png: png.toString('base64') });
      for (const x of r.issues) { const old = issues.find((y) => y.code === x.code && y.at === x.at); if (old) old.times.push(Math.round(t * 10) / 10); else issues.push({ ...x, times: [Math.round(t * 10) / 10] }); }
    }
    const after = await m.call('CANH.errors');
    return { ok: true, w: m.scene.w, h: m.scene.h, secs, shots, issues, errors: [...new Set([...(m.info.errors || []), ...(after || [])])], moves: m.info.moves, notes: m.notes };
  } finally { m.done(); }
});

// Chụp trọn cảnh thành video: nền trong suốt ra webm, nền kín ra mp4
const bake = (electron, p, onProgress = () => {}) => queue(async (room) => {
  const m = await mount(electron, p, room);
  let ff = null;
  let out = '';
  try {
    const { w, h, secs, fps } = m.scene;
    const total = Math.max(1, Math.round(secs * fps));
    const clear = p.transparent !== false;
    fs.mkdirSync(p.dir, { recursive: true });
    out = path.join(p.dir, `${String(p.name || 'Canh').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40).trim() || 'Canh'}_${Date.now()}${++seq}.${clear ? 'webm' : 'mp4'}`);
    ff = spawn(deps.ffmpeg(), ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', clear ? 'png' : 'mjpeg', '-i', '-', '-an', ...(clear
      ? ['-vf', `${color709.FROM_RGB},format=yuva420p,${color709.MARK}`, ...color709.TAGS, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '18', '-deadline', 'realtime', '-cpu-used', '5', '-row-mt', '1', '-auto-alt-ref', '0']
      : ['-vf', `scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p,${color709.MARK}`, ...color709.TAGS, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-movflags', '+faststart']), out], { windowsHide: true });
    let log = '';
    ff.stderr.on('data', (d) => { log = (log + d).slice(-3000); });
    ff.stdin.on('error', () => {});
    const ended = new Promise((r) => { ff.on('close', r); ff.on('error', (e) => { log = e.message; r(-1); }); });
    for (let i = 0; i < total; i++) {
      if (m.state.stopped) throw new Error('Đã dừng');
      if (ff.exitCode !== null) throw new Error(/No space left/i.test(log) ? 'Ổ đĩa đã đầy' : 'Không ghi được video cảnh');
      const png = await m.shot(i / fps, 1, clear ? 'png' : 'jpeg');
      if (!ff.stdin.write(png)) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), ended]);
      onProgress((i + 1) / total);
    }
    ff.stdin.end();
    if (await ended !== 0) throw new Error(/No space left/i.test(log) ? 'Ổ đĩa đã đầy' : (log.trim().split('\n').pop() || 'Không đóng gói được cảnh'));
    ff = null;
    return { ok: true, filePath: out, frames: total, errors: await m.call('CANH.errors').catch(() => []) };
  } catch (err) {
    if (ff) { ff.kill('SIGKILL'); await new Promise((r) => setTimeout(r, 80)); }
    if (out) fs.rmSync(out, { force: true });
    throw err;
  } finally { m.done(); }
});
const cancel = () => rooms.forEach((x) => { if (x.stop) x.stop(); });

module.exports = { scheme, setup, attach, open, look, bake, cancel, close, LIKE, _test: { tidy, compose, clean, serve, scenes, files, CSP } };
