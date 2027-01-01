// Mở một trang web trong cửa sổ cách ly để chụp hình và đọc tên phông: học màu, chữ, cách bày. Không giữ cookie, không tải tệp, không mở cửa sổ khác.
const net = require('net');

const PRIVATE = [/^127\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];
// Chỉ nhận trang công khai: địa chỉ trong máy, trong mạng nội bộ bị từ chối
function publicUrl(text, allowLocal = false) {
  let u;
  try { u = new URL(String(text || '').trim()); } catch (_) { throw new Error('Địa chỉ trang web chưa đúng'); }
  const h = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const local = h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || (net.isIPv4(h) && PRIVATE.some((r) => r.test(h))) || net.isIPv6(h) || (!h.includes('.') && !net.isIP(h));
  if (local ? !allowLocal : u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Chỉ mở được trang web công khai');
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw new Error('Địa chỉ trang web chưa đúng');
  return u.href;
}
const READ = `(() => {
  const seen = {};
  const add = (el, k) => { const cs = getComputedStyle(el); const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(); if (f && !/^(inherit|system-ui|-apple-system|BlinkMacSystemFont|sans-serif|serif|monospace|ui-|icon)/i.test(f)) seen[f] = (seen[f] || 0) + k; };
  document.querySelectorAll('h1,h2,h3').forEach((e, i) => { if (i < 30) add(e, 6); });
  document.querySelectorAll('p,a,button,li,span').forEach((e, i) => { if (i < 200) add(e, 1); });
  return { title: document.title.slice(0, 120), fonts: Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0].replace(/[^\\p{L}\\p{N} _-]/gu, ' ').trim().slice(0, 40)).filter(Boolean) };
})()`;

// Phiên riêng cho một trang lạ: không quyền, không tải tệp, không dò sang máy trong mạng nội bộ
let count = 0;
function openSession(electron, allowLocal) {
  const part = `xem-trang-${Date.now()}-${++count}`;
  const ses = electron.session.fromPartition(part);
  ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', (e) => e.preventDefault());
  ses.webRequest.onBeforeRequest((d, cb) => { let bad = false; try { if (/^(https?|wss?):/.test(d.url)) publicUrl(d.url.replace(/^ws/, 'http'), allowLocal); else bad = !/^(data|blob|about|devtools):/.test(d.url); } catch (_) { bad = true; } cb({ cancel: bad }); });
  return { part, ses };
}

async function look(electron, text, { allowLocal = false, settle = 2600 } = {}) {
  const url = publicUrl(text, allowLocal);
  const { part, ses } = openSession(electron, allowLocal);
  const win = new electron.BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, partition: part, disableDialogs: true, spellcheck: false, backgroundThrottling: false } });
  const wc = win.webContents;
  wc.setAudioMuted(true);
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.setUserAgent(wc.getUserAgent().replace(/ (Electron|capcap-studio|(CapCap|FrameLab)[^ ]*)\/\S+/gi, ''));
  let timer;
  const limit = new Promise((_, no) => { timer = setTimeout(() => no(new Error('Trang mở quá lâu')), 40000); });
  limit.catch(() => {});
  try {
    const code = new Promise((ok) => wc.once('did-navigate', (_e, _u, c) => ok(c)));
    await Promise.race([win.loadURL(url).catch((e) => { if (!/ERR_ABORTED/.test(e.message)) throw new Error(/ERR_NAME_NOT_RESOLVED|ERR_INTERNET|ERR_CONNECTION|ERR_TIMED/.test(e.message) ? 'Không mở được trang, kiểm tra địa chỉ và mạng' : 'Trang này không mở được'); }), limit]);
    const status = await Promise.race([code, limit]);
    if (status >= 400) throw new Error(status === 403 || status === 429 ? 'Trang chặn app mở. Hãy chụp màn hình rồi chọn ảnh đó' : `Trang báo lỗi ${status}`);
    await new Promise((r) => setTimeout(r, settle));
    const info = await Promise.race([wc.executeJavaScriptInIsolatedWorld(7, [{ code: READ }]), limit]).catch(() => ({}));
    const img = await Promise.race([wc.capturePage(), limit]);
    if (img.isEmpty()) throw new Error('Chưa chụp được trang này');
    return { ok: true, png: img.toPNG().toString('base64'), title: String((info || {}).title || ''), fonts: (info || {}).fonts || [] };
  } finally {
    clearTimeout(timer);
    if (!win.isDestroyed()) win.destroy();
    ses.clearStorageData().catch(() => {});
  }
}
module.exports = { look, publicUrl, openSession };
