// Quay trang web thành cảnh: mở trang trong cửa sổ cách ly, cuộn mượt theo kịch bản, chụp từng khung rồi đóng thành video
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const color709 = require('./color709');
const { publicUrl, openSession } = require('./page-look');

const num = (v, a, b, d) => (Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Number(v))) : d);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2);
// Vị trí cuộn theo thời gian. stops: các mốc cần dừng; không có thì cuộn đều từ đầu tới cuối đoạn
function scrollPlan({ from = 0, to = 0, stops = [], secs = 6 }) {
  const points = stops.length ? [from, ...stops] : [from, to];
  const moves = points.slice(1).map((y, i) => Math.sqrt(Math.abs(y - points[i])) + (Math.abs(y - points[i]) < 2 ? 0 : 6));
  const way = moves.reduce((a, b) => a + b, 0);
  const first = Math.min(0.6, secs * 0.1);
  // Ít nhất một phần ba thời gian dành cho việc dừng lại đọc
  const stay = stops.length ? Math.max(Math.min(1.8, ((secs - first) * 0.6) / stops.length), ((secs - first) * 0.34) / stops.length) : Math.min(0.8, secs * 0.12);
  const run = Math.max(0.2, secs - first - stay * moves.length);
  const legs = [];
  let t = first;
  moves.forEach((m, i) => {
    const d = way ? (run * m) / way : 0;
    legs.push({ a: points[i], b: points[i + 1], t0: t, t1: t + d, end: t + d + stay, stop: stops.length ? i : -1 });
    t += d + stay;
  });
  return (time) => {
    const leg = legs.find((l) => time < l.end) || legs[legs.length - 1];
    if (!leg || time <= leg.t0) return { y: leg ? leg.a : from, stop: -1, glow: 0 };
    if (time < leg.t1) return { y: leg.a + (leg.b - leg.a) * ease((time - leg.t0) / (leg.t1 - leg.t0)), stop: -1, glow: 0 };
    return { y: leg.b, stop: leg.stop, glow: leg.stop < 0 ? 0 : Math.min(1, (time - leg.t1) / 0.25, Math.max(0, (leg.end - time) / 0.2)) };
  };
}

// Chạy trong trang: tìm khung cuộn thật, dọn bảng che, tìm chỗ dừng theo chữ
const PAGE = `(() => {
  const css = document.createElement('style');
  css.textContent = 'html,body,*{scroll-behavior:auto!important}::-webkit-scrollbar{display:none!important}';
  document.documentElement.append(css);
  const W = innerWidth, H = innerHeight;
  const room = (e) => e.scrollHeight - e.clientHeight;
  let box = document.scrollingElement || document.documentElement;
  const free = () => room(box) > 40 && !/hidden|clip/.test(getComputedStyle(document.body).overflowY + getComputedStyle(document.documentElement).overflowY);
  const shown = (r) => r.width > 2 && r.height > 2;
  const api = {
    clean() {
      let n = 0;
      document.querySelectorAll('body *').forEach((e) => {
        const c = getComputedStyle(e);
        if (c.position !== 'fixed' && c.position !== 'sticky') return;
        const r = e.getBoundingClientRect();
        if (!shown(r)) return;
        const name = (e.id + ' ' + (e.className && e.className.baseVal === undefined ? e.className : '') + ' ' + (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('role') || '')).toLowerCase();
        const words = (e.textContent || '').slice(0, 400).toLowerCase();
        const big = (r.width * r.height) / (W * H);
        if (c.position === 'fixed' && (/cookie|consent|gdpr|popup|modal|dialog|newsletter|subscribe|overlay|backdrop|chat|messenger|intercom|zalo/.test(name) || /cookie|chấp nhận tất cả|accept all/.test(words) || big > 0.45)) { e.style.setProperty('display', 'none', 'important'); n++; }
      });
      if (n) [document.documentElement, document.body].forEach((e) => { if (/hidden|clip/.test(getComputedStyle(e).overflowY)) e.style.setProperty('overflow', 'visible', 'important'); });
      return n;
    },
    pickBox() {
      box = document.scrollingElement || document.documentElement;
      if (free()) return room(box);
      let best = null;
      document.querySelectorAll('body *').forEach((e) => { if (room(e) > 80 && /auto|scroll|overlay/.test(getComputedStyle(e).overflowY)) { const r = e.getBoundingClientRect(); const a = r.width * r.height; if (a > W * H * 0.3 && (!best || a > best[1])) best = [e, a]; } });
      if (best) box = best[0];
      return Math.max(0, room(box));
    },
    max: () => Math.max(0, room(box)),
    to(y) { box.scrollTop = y; },
    at: () => box.scrollTop,
    find(text) {
      const want = text.normalize('NFC').replace(/\\s+/g, ' ').trim().toLowerCase();
      let hit = null;
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
      for (let e = walk.nextNode(); e; e = walk.nextNode()) {
        if (/^(script|style|noscript|template|head)$/i.test(e.tagName)) continue;
        const t = (e.textContent || '').normalize('NFC').replace(/\\s+/g, ' ').toLowerCase();
        if (!t.includes(want)) continue;
        const r = e.getBoundingClientRect();
        if (shown(r) && getComputedStyle(e).visibility !== 'hidden' && (!hit || t.length <= hit.n)) hit = { e, n: t.length };
      }
      if (!hit) return null;
      const r = hit.e.getBoundingClientRect();
      const top = box === (document.scrollingElement || document.documentElement) ? 0 : box.getBoundingClientRect().top;
      const mid = r.top - top + box.scrollTop + Math.min(r.height, H * 0.7) / 2;
      (api.hits = api.hits || []).push(hit.e);
      return Math.max(0, Math.min(api.max(), Math.round(mid - H * 0.46)));
    },
    ring: null,
    glow(i, k) {
      if (!api.ring) { if (i < 0) return; api.ring = document.createElement('div'); api.ring.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:4px solid #ffcf24;border-radius:14px;box-shadow:0 0 0 9999px rgba(0,0,0,.34),0 6px 30px rgba(0,0,0,.3)'; document.documentElement.append(api.ring); }
      if (i < 0 || !(k > 0)) { api.ring.style.display = 'none'; return; }
      const r = api.hits[i].getBoundingClientRect();
      const p = 12;
      const L = Math.max(4, r.left - p), T = Math.max(4, r.top - p);
      Object.assign(api.ring.style, { display: 'block', opacity: String(k), left: L + 'px', top: T + 'px', width: Math.min(W - 8 - L, r.width + p * 2) + 'px', height: Math.min(H - 8 - T, r.height + p * 2) + 'px' });
    },
    slow(k) { document.getAnimations().forEach((a) => { try { a.playbackRate = k; } catch (_) {} }); },
    info: () => ({ title: document.title.slice(0, 120), words: (document.body && document.body.innerText || '').trim().length, pics: document.images.length + document.querySelectorAll('svg,canvas,video').length })
  };
  window.__frameLabWeb = api;
  return api.info();
})()`;

const jobs = new Map();
const cancel = (token) => { for (const [k, j] of jobs) if (!token || k === token) j.stop(); };

// p: { url, w, h, fps, secs, device: 'dien-thoai'|'may-tinh', stops: [chữ], from, to (phần trăm), glow, clean, still, dir, name, token, allowLocal }
async function shoot(electron, p, { ffmpeg, onProgress = () => {} }) {
  const url = publicUrl(/^[a-z]+:\/\//i.test(String(p.url || '').trim()) ? p.url : `https://${String(p.url || '').trim()}`, p.allowLocal);
  const w = Math.round(num(p.w, 240, 3840, 1080) / 2) * 2;
  const h = Math.round(num(p.h, 240, 3840, 1920) / 2) * 2;
  const phone = p.device === 'dien-thoai';
  const css = phone ? 412 : Math.max(1100, Math.min(1440, w));
  const k = w / css;
  const tall = Math.round(h / k);
  const fps = num(p.fps, 12, 60, 30);
  const secs = num(p.secs, 2, 60, 8);
  const { part, ses } = openSession(electron, p.allowLocal);
  const win = new electron.BrowserWindow({ show: false, width: css, height: Math.min(tall, 2000), webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, partition: part, disableDialogs: true, spellcheck: false, backgroundThrottling: false } });
  const wc = win.webContents;
  wc.setAudioMuted(true);
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  const ua = wc.getUserAgent().replace(/ (Electron|capcap-studio|(CapCap|FrameLab)[^ ]*)\/\S+/gi, '');
  wc.setUserAgent(phone ? ua.replace(/\([^)]*\)/, '(Linux; Android 14; Pixel 8)').replace(/Chrome\/(\S+) Safari/, 'Chrome/$1 Mobile Safari') : ua);
  const job = { stopped: false, stop() { job.stopped = true; if (job.halt) job.halt(new Error('Đã dừng')); } };
  const halt = new Promise((_, no) => { job.halt = no; });
  halt.catch(() => {});
  const token = p.token || `w${Date.now()}`;
  jobs.set(token, job);
  const within = (q, ms, msg) => { let t; return Promise.race([q, halt, new Promise((_, no) => { t = setTimeout(() => no(new Error(msg)), ms); })]).finally(() => clearTimeout(t)); };
  const nap = (ms) => Promise.race([new Promise((r) => setTimeout(r, ms)), halt]);
  let ff = null;
  let out = '';
  try {
    await within(win.loadURL('about:blank'), 10000, 'Không mở được cửa sổ quay'); // gắn công cụ khi chưa có trang nào thì Electron tự tắt
    wc.debugger.attach('1.3');
    const cdp = (m, a) => wc.debugger.sendCommand(m, a);
    onProgress('Đang mở trang', null);
    await cdp('Emulation.setDeviceMetricsOverride', { width: css, height: tall, deviceScaleFactor: k, mobile: phone });
    if (phone) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
    const code = new Promise((ok) => wc.once('did-navigate', (_e, _u, c) => ok(c)));
    await within(win.loadURL(url).catch((e) => { if (!/ERR_ABORTED/.test(e.message)) throw new Error(/NAME_NOT_RESOLVED|INTERNET|CONNECTION|TIMED|BLOCKED/.test(e.message) ? 'Không mở được trang, kiểm tra địa chỉ và mạng' : 'Trang không mở được'); }), 40000, 'Trang mở quá lâu').catch((e) => { if (e.message !== 'Trang mở quá lâu' || !wc.getURL()) throw e; wc.stop(); });
    const status = await within(code, 3000, 'Trang mở quá lâu').catch((e) => { if (e.message === 'Đã dừng') throw e; return 200; });
    if (status >= 400) throw new Error(status === 403 || status === 429 ? 'Trang chặn app mở. Hãy tự quay màn hình trang này' : `Trang báo lỗi ${status}`);
    // Trang lạ không được tự chuyển sang nơi khác giữa lúc quay
    ['will-navigate', 'will-frame-navigate'].forEach((n) => wc.on(n, (e) => e.preventDefault()));
    await nap(1500);
    const call = async (c, ms = 15000) => {
      const r = await within(cdp('Runtime.evaluate', { expression: c, awaitPromise: true, returnByValue: true }), ms, 'Trang bị treo');
      if (r.exceptionDetails) throw new Error('Trang này không quay được');
      return r.result.value;
    };
    const info = await call(PAGE);
    const W = '__frameLabWeb';
    if (p.clean !== false) await call(`${W}.clean()`);
    // Cuộn thử một lượt để ảnh tải chậm hiện ra
    onProgress('Đang tải hết trang', null);
    let max = await call(`${W}.pickBox()`);
    for (let y = 0, i = 0; i < 40 && y <= max; i++, y += tall * 0.9) { await call(`${W}.to(${Math.round(y)})`); await nap(140); max = await call(`${W}.max()`); }
    await call(`${W}.to(0)`);
    await nap(500);
    if (p.clean !== false) await call(`${W}.clean()`);
    max = await call(`${W}.pickBox()`);
    if (info.words < 20 && !info.pics) { const again = await call(`${W}.info()`); if (again.words < 20 && !again.pics) throw new Error('Trang trống hoặc chặn quay'); }
    fs.mkdirSync(p.dir, { recursive: true });
    const base = path.join(p.dir, `${String(p.name || info.title || 'Trang web').replace(/[^\p{L}\p{N} _-]/gu, ' ').replace(/\s+/g, ' ').slice(0, 40).trim() || 'Trang web'}_${Date.now()}`);
    if (p.still) {
      const full = Math.min(max + tall, Math.floor(16000 / k));
      await cdp('Emulation.setDeviceMetricsOverride', { width: css, height: Math.max(tall, full), deviceScaleFactor: k, mobile: phone });
      await nap(700);
      const r = await within(cdp('Page.captureScreenshot', { format: 'png', fromSurface: true }), 60000, 'Chụp quá lâu');
      out = `${base}.png`;
      fs.writeFileSync(out, Buffer.from(r.data, 'base64'));
      return { ok: true, filePath: out, title: info.title };
    }
    const miss = [];
    const stops = [];
    for (const s of (p.stops || []).map((x) => String(x).trim()).filter(Boolean).slice(0, 12)) { const y = await call(`${W}.find(${JSON.stringify(s)})`); if (y === null) miss.push(s); else stops.push(y); }
    if (miss.length && !stops.length) throw new Error(`Không thấy chữ "${miss[0]}" trên trang`);
    const from = (num(p.from, 0, 100, 0) / 100) * max;
    const plan = scrollPlan({ from: stops.length ? 0 : from, to: (num(p.to, 0, 100, 100) / 100) * max, stops, secs });
    out = `${base}.mp4`;
    ff = spawn(ffmpeg, ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-an', '-vf', `scale=${w}:${h}:in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,setsar=1,format=yuv420p,${color709.MARK}`, ...color709.TAGS, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-movflags', '+faststart', out], { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true });
    let log = '';
    ff.stderr.on('data', (d) => { log = (log + d).slice(-2000); });
    ff.stdin.on('error', () => {});
    const ended = new Promise((r) => { ff.on('close', r); ff.on('error', (e) => { log = e.message; r(-1); }); });
    const total = Math.round(secs * fps);
    let last = -1;
    let data = null;
    const began = Date.now();
    for (let i = 0; i < total; i++) {
      const at = plan(i / fps);
      // Chụp chậm hơn thời gian thật, nên hãm chuyển động của trang lại cho đúng nhịp
      if (i && i % 10 === 0) await call(`${W}.slow(${Math.min(1, Math.max(0.05, (i / fps) / ((Date.now() - began) / 1000))).toFixed(3)})`).catch(() => {});
      await call(`${W}.to(${at.y.toFixed(1)});${W}.glow(${p.glow === false ? -1 : at.stop},${at.glow.toFixed(3)})`);
      const r = await within(cdp('Page.captureScreenshot', { format: 'jpeg', quality: 94, fromSurface: true }), 20000, 'Trang bị treo giữa lúc quay');
      data = Buffer.from(r.data, 'base64');
      if (ff.exitCode !== null) throw new Error(/No space left/i.test(log) ? 'Ổ đĩa đã đầy' : 'Không ghi được video');
      if (!ff.stdin.write(data)) await Promise.race([new Promise((r2) => ff.stdin.once('drain', r2)), ended]);
      const pc = Math.floor((i / total) * 100);
      if (pc !== last) { last = pc; onProgress('Đang quay', i / total); }
    }
    ff.stdin.end();
    if (await ended !== 0) throw new Error(/No space left/i.test(log) ? 'Ổ đĩa đã đầy' : 'Không ghi được video');
    ff = null;
    return { ok: true, filePath: out, title: info.title, stops: stops.length, miss };
  } catch (err) {
    if (ff) { ff.kill('SIGKILL'); await new Promise((r) => setTimeout(r, 80)); }
    if (out) fs.rmSync(out, { force: true });
    throw err;
  } finally {
    jobs.delete(token);
    try { wc.debugger.detach(); } catch (_) { /* đã rời */ }
    if (!win.isDestroyed()) win.destroy();
    ses.clearStorageData().catch(() => {});
  }
}
module.exports = { shoot, cancel, scrollPlan };
