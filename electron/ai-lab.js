// Phòng làm việc của AI: mỗi dự án một thư mục riêng để AI ghi tệp, chạy mã JavaScript và lệnh FFmpeg.
// Ranh giới: mã chạy trong cửa sổ cách ly (không Node, không mạng), chỉ đọc ghi được thư mục này và đọc tệp phương tiện của dự án;
// FFmpeg chỉ nhận tùy chọn có trong danh sách. Không có đường nào chạy lệnh hệ thống.
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Readable } = require('stream');
const guard = require('../renderer/js/filter-guard');

const APP = path.join(__dirname, '..');
const PART = 'phong-ai';
const HOST = 'ai';
const TEXT = 'txt md json csv tsv srt vtt js mjs html css glsl'.split(' ');
const IMAGE = 'png jpg jpeg webp gif'.split(' ');
const MEDIA = [...IMAGE, ...'mp4 mov webm mkv m4v avi mp3 wav m4a ogg flac aac opus'.split(' ')];
const OUT = 'mp4 mov webm mkv mp3 wav m4a ogg flac png jpg gif'.split(' ');
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', json: 'application/json' };
const LIMIT = { text: 2 * 1024 * 1024, file: 300 * 1024 * 1024, all: 4 * 1024 * 1024 * 1024, count: 8000, out: 2 * 1024 * 1024 * 1024, secs: [1, 600, 60], ffSecs: [5, 1800, 300], ram: 1500 * 1024, free: 350 * 1024 * 1024 };
const LIB = { 'nen.js': path.join(__dirname, 'ai-lab-page.js'), 'three.js': path.join(APP, 'renderer', 'vendor', 'three.js'), 'motion.js': path.join(APP, 'renderer', 'canh', 'motion.js') };
const CSP = ["default-src 'none'", `script-src phong://${HOST} 'unsafe-eval'`, "style-src 'unsafe-inline'", ...['img', 'media', 'font', 'connect'].map((k) => `${k}-src phong://${HOST} data: blob:`), "form-action 'none'", "base-uri 'none'", "frame-src 'none'", "object-src 'none'", "worker-src 'none'"].join('; ');
const scheme = { scheme: 'phong', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } };
const lim = (v, [a, b, d]) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.max(a, Math.min(b, Number(v))) : d);
const extOf = (f) => path.extname(String(f)).slice(1).toLowerCase();

let deps = { ffmpeg: () => '' };
const setup = (d) => { deps = { ...deps, ...d }; };

// ===== TỆP =====
// Tên thư mục theo dự án: tên dễ đọc kèm mã của đường dẫn để hai dự án trùng tên không lẫn nhau
function roomName(name, file) {
  const nice = String(name || 'Du-an').normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40).replace(/[. ]+$/, '') || 'Du-an';
  return `${nice}_${crypto.createHash('sha1').update(String(file || name || '')).digest('hex').slice(0, 8)}`;
}
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d|conin\$|conout\$)(\.|$)/i;
// Chỉ nhận đường dẫn tương đối, từng đoạn là tên thường; trả đường dẫn đã làm sạch
function relOf(rel) {
  const s = String(rel === undefined || rel === null ? '' : rel).normalize('NFC');
  if (!s || s.length > 180) throw new Error('Cần tên tệp ngắn trong phòng làm việc');
  if (/^[\\/]|^[a-z]:|\0|:/i.test(s)) throw new Error(`Chỉ dùng tên tệp trong phòng làm việc, không dùng đường dẫn "${s.slice(0, 60)}"`);
  const parts = s.split(/[\\/]/);
  if (parts.length > 5) throw new Error('Thư mục lồng quá sâu');
  for (const p of parts) if (!/^[\p{L}\p{N}_][\p{L}\p{N} ._()+-]*$/u.test(p) || /[. ]$/.test(p) || p.includes('..') || DEVICE.test(p)) throw new Error(`Tên tệp không dùng được: "${p.slice(0, 40)}"`);
  return parts.join('/');
}
const inside = (root, f) => { const r = path.relative(root, f); return Boolean(r) && !r.startsWith('..') && !path.isAbsolute(r); };
// Đường dẫn thật nằm trong phòng, kể cả khi có ai đặt lối tắt bên trong
function pathOf(dir, rel) {
  const full = path.join(dir, ...relOf(rel).split('/'));
  if (!inside(dir, full)) throw new Error('Tệp nằm ngoài phòng làm việc');
  fs.mkdirSync(dir, { recursive: true });
  const root = fs.realpathSync(dir);
  let up = full;
  while (!fs.existsSync(up) && up !== dir) { let l = null; try { l = fs.lstatSync(up); } catch (_) { /* chưa có */ } if (l && l.isSymbolicLink()) throw new Error('Không dùng lối tắt trong phòng làm việc'); up = path.dirname(up); }
  const real = fs.realpathSync(up);
  if (real !== root && !inside(root, real)) throw new Error('Tệp nằm ngoài phòng làm việc');
  return full;
}
function walk(dir, at = '', out = []) {
  let names = [];
  try { names = fs.readdirSync(path.join(dir, at), { withFileTypes: true }); } catch (_) { return out; }
  for (const n of names) {
    if (out.length > LIMIT.count) break;
    const rel = at ? `${at}/${n.name}` : n.name;
    if (n.isDirectory()) walk(dir, rel, out);
    else if (n.isFile()) { try { const s = fs.statSync(path.join(dir, rel)); out.push({ name: rel, size: s.size, at: Math.round(s.mtimeMs) }); } catch (_) { /* vừa bị xóa */ } }
  }
  return out;
}
const list = (dir) => walk(dir).sort((a, b) => b.at - a.at);
function room(dir, more) {
  const all = walk(dir);
  if (all.length >= LIMIT.count) throw new Error(`Phòng làm việc đã có ${LIMIT.count} tệp, hãy xóa bớt`);
  if (all.reduce((n, x) => n + x.size, 0) + more > LIMIT.all) throw new Error('Phòng làm việc đã đầy, hãy xóa bớt tệp');
}
function write(dir, rel, data, opt = {}) {
  const ext = extOf(rel);
  if (![...TEXT, ...MEDIA].includes(ext)) throw new Error(`Không ghi được loại tệp .${ext || '?'}. Dùng được: ${[...TEXT, ...MEDIA].join(', ')}`);
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data === undefined || data === null ? '' : data), 'utf8');
  if (buf.length > (Buffer.isBuffer(data) ? LIMIT.file : LIMIT.text)) throw new Error('Tệp quá lớn');
  const file = pathOf(dir, rel);
  if (!opt.trusted) room(dir, buf.length);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (opt.append) fs.appendFileSync(file, buf); else fs.writeFileSync(file, buf);
  return { ok: true, name: relOf(rel), size: fs.statSync(file).size };
}
function read(dir, rel, opt = {}) {
  const file = pathOf(dir, rel);
  const st = fs.existsSync(file) && fs.statSync(file);
  if (!st || !st.isFile()) throw new Error(`Không có tệp "${relOf(rel)}"`);
  if (!TEXT.includes(extOf(rel))) return { ok: true, name: relOf(rel), size: st.size, binary: true };
  const from = Math.max(0, Number(opt.from) || 0);
  const text = fs.readFileSync(file, 'utf8');
  const most = Math.max(200, Math.min(100000, Number(opt.max) || 30000));
  return { ok: true, name: relOf(rel), size: st.size, text: text.slice(from, from + most), more: from + most < text.length ? from + most : undefined };
}
function remove(dir, rel) {
  const file = pathOf(dir, rel);
  if (!fs.existsSync(file)) throw new Error(`Không có tệp "${relOf(rel)}"`);
  const root = path.resolve(dir);
  if (path.resolve(file) === root) throw new Error('Không xóa được cả phòng');
  fs.rmSync(file, { recursive: true, force: true });
  return { ok: true };
}

// ===== TỆP PHƯƠNG TIỆN CỦA DỰ ÁN: chỉ đọc, chỉ hình và tiếng =====
function mediaMap(items) {
  const map = new Map();
  for (const m of items || []) {
    if (!m || !m.id || !m.filePath || !MEDIA.includes(extOf(m.filePath))) continue;
    try { const real = fs.realpathSync(path.resolve(String(m.filePath))); if (MEDIA.includes(extOf(real)) && fs.statSync(real).isFile()) map.set(String(m.id), { file: real, name: String(m.name || ''), type: String(m.type || '') }); } catch (_) { /* tệp đã mất */ }
  }
  return map;
}

// ===== VIỆC ĐANG CHẠY =====
const live = new Map(); // mã -> hàm dừng
const cancel = (token) => { for (const [k, stop] of [...live]) if (!token || k === token) stop('Đã dừng'); };

// ===== CHẠY MÃ =====
const runs = new Map(); // mã lượt chạy -> { dir, media, code, libs, done, put }
const head = { 'Access-Control-Allow-Origin': `phong://${HOST}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const reply = (status, body = '', more = {}) => new Response(body, { status, headers: { ...head, ...more } });
async function bodyOf(req, most) {
  const parts = [];
  let n = 0;
  if (req.body) for await (const c of req.body) { n += c.length; if (n > most) throw new Error('Tệp quá lớn'); parts.push(Buffer.from(c)); }
  return Buffer.concat(parts);
}
function sendFile(req, file) {
  const st = fs.statSync(file);
  const type = { 'Content-Type': MIME[extOf(file)] || 'text/plain; charset=utf-8', 'Accept-Ranges': 'bytes' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  const from = m && m[1] ? Number(m[1]) : (m && m[2] ? Math.max(0, st.size - Number(m[2])) : 0);
  const to = m && m[1] && m[2] ? Math.min(st.size - 1, Number(m[2])) : st.size - 1;
  if (m && from >= st.size) return reply(416, '', { 'Content-Range': `bytes */${st.size}` });
  const body = st.size ? Readable.toWeb(fs.createReadStream(file, { start: from, end: to })) : '';
  return reply(m ? 206 : 200, body, { ...type, 'Content-Length': String(st.size ? to - from + 1 : 0), ...(m ? { 'Content-Range': `bytes ${from}-${to}/${st.size}` } : {}) });
}
async function serve(req) {
  const u = new URL(req.url);
  if (u.host !== HOST) return reply(404);
  const [id, what, ...rest] = u.pathname.split('/').slice(1);
  if (id === 'lib') return LIB[what] && !rest.length ? reply(200, await fs.promises.readFile(LIB[what]), { 'Content-Type': 'text/javascript; charset=utf-8' }) : reply(404);
  const run = runs.get(id);
  if (!run) return reply(404);
  try {
    if (what === 'trang') {
      return reply(200, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent}</style><script src="phong://${HOST}/lib/nen.js"></script>${run.libs.map((l) => `<script src="phong://${HOST}/lib/${l}.js"></script>`).join('')}</head><body><script src="phong://${HOST}/${id}/ma"></script></body></html>`, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP });
    }
    if (what === 'ma') return reply(200, `PHONG.chay(async (files, media, params, THREE) => {\n${run.code}\n}, ${JSON.stringify(run.params).replace(/</g, '\\u003c')}, ${JSON.stringify([...run.media].map(([k, m]) => ({ id: k, name: m.name, type: m.type })))});`, { 'Content-Type': 'text/javascript; charset=utf-8' });
    if (what === 'xong' && req.method === 'POST') { run.done(JSON.parse((await bodyOf(req, 600000)).toString('utf8') || '{}')); return reply(200); }
    if (what === 'tep') {
      if (!rest.length) return reply(200, JSON.stringify(list(run.dir)), { 'Content-Type': MIME.json });
      const rel = rest.map(decodeURIComponent).join('/');
      if (req.method === 'PUT') {
        const buf = await bodyOf(req, LIMIT.file);
        run.bytes += buf.length; run.files += 1;
        if (run.bytes > LIMIT.all / 2 || run.files > LIMIT.count) throw new Error('Ghi quá nhiều trong một lượt chạy');
        if (run.files % 200 === 1) room(run.dir, buf.length);
        const r = write(run.dir, rel, buf, { trusted: true });
        run.wrote.add(r.name);
        return reply(200, JSON.stringify(r), { 'Content-Type': MIME.json });
      }
      const file = pathOf(run.dir, rel);
      return fs.existsSync(file) && fs.statSync(file).isFile() ? sendFile(req, file) : reply(404, `Không có tệp ${rel}`);
    }
    if (what === 'pt') { const m = run.media.get(decodeURIComponent(rest[0] || '')); return m ? sendFile(req, m.file) : reply(404, 'Không có tệp phương tiện này'); }
  } catch (err) { return reply(400, String(err.message).replace(/[A-Za-z]:\\[^\s'"]+|\/[\w.-]+\/[^\s'"]+/g, '(tệp)')); }
  return reply(404);
}
// Chặn mọi lối ra mạng của một phiên: trang web, WebRTC, dò tên miền đều phải qua một proxy không tồn tại
async function seal(ses, allow) {
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !allow.test(d.url) }));
  ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', (e) => e.preventDefault());
  await ses.setProxy({ mode: 'fixed_servers', proxyRules: 'socks5://127.0.0.1:9', proxyBypassRules: '<-loopback>' });
}
function sealWindow(win) {
  const w = win.webContents;
  w.setWindowOpenHandler(() => ({ action: 'deny' }));
  ['will-navigate', 'will-redirect', 'will-frame-navigate', 'will-attach-webview'].forEach((n) => w.on(n, (e) => e.preventDefault()));
  w.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  w.setAudioMuted(true);
}
let ready = null;
function attach(electron) {
  const ses = electron.session.fromPartition(PART);
  ses.protocol.handle('phong', serve);
  ready = seal(ses, /^(phong|data|blob):/);
  return ready;
}
let line = Promise.resolve();
const queue = (fn) => { const p = line.then(fn, fn); line = p.catch(() => {}); return p; };
const runJs = (electron, p, onNote = () => {}) => {
  const token = String(p.token || crypto.randomUUID());
  let early = '';
  live.set(token, (why) => { early = why; });
  return queue(() => (early ? Promise.reject(new Error(early)) : runOne(electron, { ...p, token }, onNote))).finally(() => live.delete(token));
};
async function runOne(electron, p, onNote) {
  const code = String(p.code || '');
  if (!code.trim()) throw new Error('Chưa có mã để chạy');
  if (code.length > LIMIT.text) throw new Error('Mã quá dài');
  const libs = (Array.isArray(p.libs) ? p.libs : []).filter((l) => ['three', 'motion'].includes(l));
  if (/\bTHREE\b/.test(code) && !libs.includes('three')) libs.push('three');
  const secs = lim(p.secs, LIMIT.secs);
  fs.mkdirSync(p.dir, { recursive: true });
  await ready;
  const id = crypto.randomBytes(12).toString('hex');
  const logs = [];
  const log = (s) => { if (logs.length < 200) logs.push(String(s).slice(0, 500)); };
  let end;
  const over = new Promise((r) => { end = r; });
  const run = { dir: p.dir, media: mediaMap(p.media), code, libs, params: p.params && typeof p.params === 'object' ? p.params : {}, bytes: 0, files: 0, wrote: new Set(), done: (r) => end(r) };
  runs.set(id, run);
  const win = new electron.BrowserWindow({ show: false, width: 1280, height: 720, frame: false, transparent: true, webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, partition: PART, backgroundThrottling: false, disableDialogs: true, spellcheck: false, navigateOnDragDrop: false } });
  sealWindow(win);
  const w = win.webContents;
  const stop = (why) => end({ ok: false, error: why });
  live.set(p.token, stop);
  w.on('console-message', (_e, level, msg) => { if (/^TIEN-DO /.test(msg)) { const [v, ...n] = msg.slice(8).split(' '); onNote(n.join(' ').slice(0, 80), Number(v)); } else if (!/^%cElectron Security Warning/.test(msg)) log(level >= 3 ? `Lỗi: ${msg}` : msg); });
  w.on('render-process-gone', (_e, d) => stop(d.reason === 'oom' ? 'Mã dùng quá nhiều bộ nhớ' : 'Mã làm cửa sổ chạy bị tắt'));
  const timer = setTimeout(() => stop(`Mã chạy quá ${secs} giây nên đã dừng`), secs * 1000);
  const watch = setInterval(() => {
    if (win.isDestroyed() || !electron.app) return;
    const pid = w.getOSProcessId();
    const m = electron.app.getAppMetrics().find((x) => x.pid === pid);
    if ((m && m.memory && m.memory.workingSetSize > LIMIT.ram) || os.freemem() < LIMIT.free) stop('Mã dùng quá nhiều bộ nhớ nên đã dừng');
  }, 500);
  try {
    w.loadURL(`phong://${HOST}/${id}/trang`).then(() => { setTimeout(() => { w.executeJavaScript('window.PHONG ? PHONG.daChay : false').then((on) => { if (!on) stop(logs.find((x) => /^Lỗi/.test(x)) || 'Mã sai cú pháp'); }).catch(() => {}); }, 200); }).catch((err) => stop(`Không mở được phòng chạy mã: ${err.message}`));
    const r = await over;
    if (!r || !r.ok) throw Object.assign(new Error(String((r && r.error) || 'Mã lỗi').slice(0, 1200)), { logs });
    return { ok: true, value: r.value, logs, wrote: [...run.wrote].slice(0, 200), count: run.wrote.size };
  } finally {
    clearTimeout(timer); clearInterval(watch);
    runs.delete(id);
    // Mã lặp vô tận không tự nhả tiến trình: tắt tiến trình rồi mới bỏ cửa sổ
    try { w.forcefullyCrashRenderer(); } catch (_) { /* đã tắt */ }
    setTimeout(() => { if (!win.isDestroyed()) win.destroy(); }, 150);
  }
}

// ===== LỆNH FFMPEG =====
// Chỉ các định dạng tự chứa: danh sách phát (m3u8, ffconcat, sdp, mpd...) có thể trỏ sang tệp khác nên không nhận
const FORMATS = 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mp3,wav,ogg,flac,aac,gif,image2,png_pipe,jpeg_pipe,webp_pipe,gif_pipe';
const NUM = /^-?\d+(\.\d+)?$/;
const TIME = /^\d+(\.\d+)?$|^\d{1,2}(:\d{1,2}){1,2}(\.\d+)?$/;
const RATE = /^\d+(\.\d+)?(\/\d+)?$/;
const BITS = /^\d+(\.\d+)?[kKM]?$/;
const WORD = /^[\w-]{1,24}$/;
const VC = /^(copy|libx264|libvpx-vp9|libvpx|png|mjpeg|gif|prores_ks|ffv1|qtrle)$/;
const AC = /^(copy|aac|libmp3lame|libopus|libvorbis|flac|pcm_s16le|pcm_s24le)$/;
const BEFORE = { ss: TIME, t: TIME, to: TIME, r: RATE, framerate: RATE, loop: /^[01]$/, stream_loop: /^(-1|\d{1,3})$/, f: /^(lavfi|image2)$/, start_number: /^\d{1,7}$/ };
const AFTER = {
  ss: TIME, t: TIME, to: TIME, r: RATE, 'c:v': VC, vcodec: VC, 'c:a': AC, acodec: AC, c: /^copy$/, 'b:v': BITS, 'b:a': BITS, crf: NUM, 'q:v': NUM, 'q:a': NUM, qscale: NUM, preset: WORD, tune: WORD, 'profile:v': WORD, pix_fmt: /^[a-z0-9]{3,16}$/, s: /^\d{2,4}x\d{2,4}$/, aspect: /^\d{1,2}[:/]\d{1,2}$/,
  ar: /^\d{4,6}$/, ac: /^[1-8]$/, g: /^\d{1,4}$/, 'frames:v': /^\d{1,6}$/, vframes: /^\d{1,6}$/, movflags: /^\+?faststart$/, 'row-mt': /^[01]$/, deadline: WORD, 'cpu-used': NUM, fps_mode: WORD, vsync: WORD, start_number: /^\d{1,7}$/, 'auto-alt-ref': /^[01]$/, loop: /^-?\d{1,5}$/,
  map: /^-?(\d{1,2}(:[vas](:\d{1,2})?)?\??|\[[\w]{1,24}\])$/, colorspace: WORD, color_primaries: WORD, color_trc: WORD, color_range: WORD
};
const GRAPHS = { vf: 'graph', 'filter:v': 'graph', af: 'graph', 'filter:a': 'graph', filter_complex: 'graph', lavfi: 'graph' };
const FLAGS = new Set(['an', 'vn', 'sn', 'dn', 'shortest']);
const words = (args) => (Array.isArray(args) ? args.map(String) : [...String(args || '').matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g)].map((m) => (m[1] !== undefined ? m[1].replace(/\\"/g, '"') : m[2] !== undefined ? m[2] : m[3])));
// Đổi lệnh của AI thành lệnh thật; gặp thứ không có trong danh sách thì báo lỗi chứ không bỏ qua
function plan(dir, args, media) {
  let a = words(args);
  if (/^ffmpeg(\.exe)?$/i.test(a[0] || '')) a = a.slice(1);
  if (a.length > 400) throw new Error('Lệnh quá dài');
  a = a.filter((x) => !['-y', '-hide_banner', '-nostdin'].includes(x));
  const cmd = [];
  let pre = [];
  let inputs = 0;
  let out = '';
  const bad = (x) => { throw new Error(`Tùy chọn "${String(x).slice(0, 40)}" không dùng được trong phòng làm việc`); };
  const graph = (s) => guard.check(s, 'graph');
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    if (out) throw new Error('Tên tệp ra phải đứng cuối và chỉ có một tệp');
    if (x === '-i') {
      const v = a[++i];
      if (!v) throw new Error('Thiếu tệp sau -i');
      if (pre.includes('lavfi')) { cmd.push(...pre, '-i', graph(v)); inputs += 1; pre = []; continue; }
      const m = /^media:(.+)$/.exec(v);
      let file;
      if (m) { const hit = media.get(m[1]) || [...media.values()].find((y) => y.name === m[1]); if (!hit) throw new Error(`Không có tệp phương tiện "${m[1].slice(0, 60)}" trong dự án`); file = hit.file; }
      else {
        const seq = /%0?\d?d/.test(v);
        const plain = v.replace(/%0?(\d?)d/, (_q, n) => '0'.repeat(Number(n) || 1));
        if (/%/.test(plain)) throw new Error('Mẫu số thứ tự chỉ nhận một chỗ dạng %04d');
        if (!MEDIA.includes(extOf(plain))) throw new Error(`Không đọc được loại tệp "${v.slice(0, 60)}"`);
        const real = pathOf(dir, plain);
        if (!seq && !fs.existsSync(real)) throw new Error(`Không có tệp "${v.slice(0, 60)}". Tệp của dự án ghi media:<mã>`);
        file = seq ? path.join(path.dirname(real), path.basename(v)) : real;
      }
      cmd.push(...pre, '-protocol_whitelist', 'file', '-format_whitelist', FORMATS, '-i', file);
      inputs += 1; pre = [];
      if (inputs > 24) throw new Error('Tối đa 24 tệp vào');
      continue;
    }
    if (x.startsWith('-')) {
      const k = x.slice(1);
      const more = a.indexOf('-i', i) > 0;
      if (more) { const v = a[++i]; if (!BEFORE[k] || !BEFORE[k].test(String(v))) bad(`${x} ${v}`); pre.push(x, v); continue; }
      if (FLAGS.has(k)) { cmd.push(x); continue; }
      const v = a[++i];
      if (v === undefined) throw new Error(`Thiếu giá trị sau ${x}`);
      if (GRAPHS[k]) { cmd.push(x, graph(v)); continue; }
      const key = k.replace(/:[va]:\d$/, (q) => q.slice(0, 2));
      if (!AFTER[key] || !AFTER[key].test(v)) bad(`${x} ${v}`);
      cmd.push(x, v);
      continue;
    }
    out = x;
  }
  if (!inputs) throw new Error('Cần ít nhất một -i');
  if (!out) throw new Error('Thiếu tên tệp ra');
  const seqOut = /%0?\d?d/.test(out);
  const name = out.replace(/%0?(\d?)d/, (_q, n) => '0'.repeat(Number(n) || 1));
  if (/%/.test(name) || (seqOut && !['png', 'jpg'].includes(extOf(name)))) throw new Error('Chỉ ảnh png, jpg mới ghi được theo số thứ tự');
  if (!OUT.includes(extOf(name))) throw new Error(`Tệp ra phải là ${OUT.join(', ')}`);
  const file = pathOf(dir, name);
  return { args: ['-y', '-nostdin', '-hide_banner', '-v', 'error', '-progress', 'pipe:1', '-max_alloc', '1000000000', ...cmd, ...(seqOut && !cmd.includes('-frames:v') ? ['-frames:v', '3000'] : []), '-fs', String(LIMIT.out), '-threads', '2', seqOut ? path.join(path.dirname(file), path.basename(out)) : file], out: seqOut ? path.dirname(relOf(name)) : relOf(name), file, seq: seqOut };
}
async function ffmpeg(p, onNote = () => {}) {
  fs.mkdirSync(p.dir, { recursive: true });
  const job = plan(p.dir, p.args, mediaMap(p.media));
  room(p.dir, 0);
  fs.mkdirSync(path.dirname(job.file), { recursive: true });
  const token = String(p.token || crypto.randomUUID());
  const secs = lim(p.secs, LIMIT.ffSecs);
  const env = { ...process.env };
  ['FFREPORT', 'AV_LOG_FORCE_COLOR'].forEach((k) => delete env[k]);
  const proc = spawn(deps.ffmpeg(), job.args, { windowsHide: true, cwd: p.dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let why = '';
  const stop = (w) => { why = why || w; try { proc.kill('SIGKILL'); } catch (_) { /* đã thoát */ } };
  live.set(token, stop);
  const timer = setTimeout(() => stop(`Lệnh chạy quá ${secs} giây nên đã dừng`), secs * 1000);
  const watch = setInterval(() => { if (os.freemem() < LIMIT.free) stop('Máy sắp hết bộ nhớ nên đã dừng lệnh'); }, 500);
  let log = '';
  proc.stderr.on('data', (d) => { log = (log + d).slice(-4000); });
  proc.stdout.on('data', (d) => { const m = [...String(d).matchAll(/out_time_us=(\d+)/g)].pop(); if (m) onNote(`FFmpeg ${(Number(m[1]) / 1e6).toFixed(1)}s`); });
  const code = await new Promise((r) => { proc.on('close', r); proc.on('error', (e) => { log = e.message; r(-1); }); });
  clearTimeout(timer); clearInterval(watch); live.delete(token);
  if (code !== 0 || why) {
    if (!job.seq) fs.rmSync(job.file, { force: true });
    // Báo lỗi không kèm đường dẫn trên máy
    throw new Error(why || `FFmpeg lỗi: ${log.split(p.dir).join('').replace(/[A-Za-z]:\\[^\s'":]+|\/(?:[\w.-]+\/)+[\w.-]*/g, '(tệp)').trim().split('\n').slice(-4).join(' | ').slice(0, 700)}`);
  }
  return { ok: true, name: job.out, size: job.seq ? undefined : fs.statSync(job.file).size };
}
// Đưa kết quả ra Tệp phương tiện: chép sang thư mục của app để dọn phòng không làm mất tệp
function take(dir, rel, outDir) {
  const ext = extOf(rel);
  if (!MEDIA.includes(ext)) throw new Error('Chỉ đưa được ảnh, video, âm thanh vào dự án');
  const file = pathOf(dir, rel);
  if (!fs.existsSync(file)) throw new Error(`Không có tệp "${relOf(rel)}"`);
  fs.mkdirSync(outDir, { recursive: true });
  const to = path.join(outDir, `${path.basename(rel, path.extname(rel)).replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40).trim() || 'AI'}_${Date.now()}.${ext}`);
  fs.copyFileSync(file, to);
  return to;
}

module.exports = { scheme, setup, attach, seal, sealWindow, roomName, relOf, pathOf, list, read, write, remove, take, mediaMap, runJs, ffmpeg, plan, cancel, LIMIT, MEDIA, _test: { CSP, serve, runs } };
