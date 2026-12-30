/* FrameLab Studio - Cầu nối tới luồng AI: tải mô hình khi cần, xử lý ảnh, mặt nạ người, khuôn mặt, xóa vật, tách giọng */
(function (root) {
  let worker = null;
  let seq = 0;
  let wasmUrl = '';
  const waiting = new Map();
  const opened = new Set();
  // Card đồ họa treo ở lần chạy đầu thì chuyển hẳn sang CPU cho máy này
  const CPU_KEY = 'capcap.ai.cpu';
  let cpuOnly = false;
  try { cpuOnly = localStorage.getItem(CPU_KEY) === '1'; } catch (_) { /* không lưu được thì thôi */ }
  let onGpu = false;
  let proven = false;
  let api = null;
  let toUrl = (p) => p;

  function send(op, args, extra = {}, transfer = []) {
    if (!worker) {
      worker = new Worker('js/ml-worker.js');
      worker.onmessage = ({ data }) => {
        const w = waiting.get(data.id);
        if (!w) return;
        if (data.progress !== undefined) { w.onProgress(data.progress); return; }
        waiting.delete(data.id);
        if (data.error) w.reject(new Error(data.error)); else w.resolve(data.out);
      };
      worker.onerror = (e) => { const err = new Error(e.message || 'Bộ máy AI bị lỗi'); waiting.forEach((w) => w.reject(err)); waiting.clear(); stop(); };
    }
    const id = ++seq;
    const watch = onGpu && !proven ? setTimeout(() => {
      cpuOnly = true;
      try { localStorage.setItem(CPU_KEY, '1'); } catch (_) { /* không lưu được thì thôi */ }
      const w = waiting.get(id);
      waiting.delete(id);
      stop();
      if (w) w.reject(new Error('Card đồ họa không chạy được AI, đã chuyển sang CPU. Bấm chạy lại'));
    }, 90000) : 0;
    return new Promise((ok, fail) => {
      const resolve = (v) => { clearTimeout(watch); if (onGpu && op !== 'open') proven = true; ok(v); };
      const reject = (e) => { clearTimeout(watch); fail(e); };
      waiting.set(id, { resolve, reject, onProgress: extra.onProgress || (() => {}) });
      worker.postMessage({ id, op, args, ...extra.msg }, transfer);
    });
  }
  // Dừng hẳn để trả bộ nhớ, lần sau mở lại
  function stop() {
    if (worker) worker.terminate();
    worker = null;
    onGpu = false;
    proven = false;
    opened.clear();
    waiting.forEach((w) => w.reject(new Error('Đã dừng')));
    waiting.clear();
  }

  // Tải (lần đầu) rồi mở mô hình. onState nhận { load: 0..1 }
  async function need(names, onState = () => {}) {
    const files = ['ort.wasm', ...names.map((n) => `${n}.onnx`)];
    const got = [];
    for (const [i, f] of files.entries()) {
      need.onModel = (name, v) => { if (name === f) onState((i + v) / files.length); };
      const res = await api.tools.model(f);
      if (!res || !res.ok) throw new Error((res && res.error) || 'Không tải được mô hình AI');
      got.push(toUrl(res.filePath));
    }
    need.onModel = null;
    wasmUrl = got[0];
    const todo = names.map((n, i) => [n, got[i + 1]]).filter(([n]) => !opened.has(n));
    if (!todo.length) return;
    const res = await send('open', null, { msg: { wasm: wasmUrl, models: todo, cpuOnly } });
    onGpu = Boolean(res && res.gpu);
    todo.forEach(([n]) => opened.add(n));
  }

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ctxOf = (c) => c.getContext('2d', { willReadFrequently: true });
  function pixels(src, w, h, sx = 0, sy = 0, sw = src.width, sh = src.height) {
    const x = ctxOf(canvas(w, h));
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
    return x.getImageData(0, 0, w, h).data;
  }
  function maskCanvas(gray, w, h) {
    const c = canvas(w, h);
    const x = ctxOf(c);
    const d = x.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = gray[i]; }
    x.putImageData(d, 0, 0);
    return c;
  }
  async function imageCanvas(url, maxSide = 6000) {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvas(img.naturalWidth * k, img.naturalHeight * k);
    ctxOf(c).drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  const png = async (c) => new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer());

  // Xóa nền ảnh; line > 0 thì thêm viền kiểu nhãn dán (px theo ảnh gốc)
  async function cutImage(src, { line = 0, color = '#ffffff' } = {}) {
    const m = await send('isnet', { rgba: pixels(src, 1024, 1024) });
    const mask = maskCanvas(m, 1024, 1024);
    const pad = Math.ceil(line * 1.2);
    const cut = canvas(src.width, src.height);
    const x = ctxOf(cut);
    x.imageSmoothingQuality = 'high';
    x.drawImage(mask, 0, 0, src.width, src.height);
    x.globalCompositeOperation = 'source-in';
    x.drawImage(src, 0, 0);
    if (!line) return cut;
    const out = canvas(src.width + pad * 2, src.height + pad * 2);
    const o = ctxOf(out);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; o.drawImage(cut, pad + Math.cos(a) * line, pad + Math.sin(a) * line); }
    o.globalCompositeOperation = 'source-in';
    o.fillStyle = color;
    o.fillRect(0, 0, out.width, out.height);
    o.globalCompositeOperation = 'source-over';
    o.drawImage(cut, pad, pad);
    return trim(out);
  }
  function trim(c) {
    const d = ctxOf(c).getImageData(0, 0, c.width, c.height).data;
    let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return c;
    const out = canvas(x1 - x0 + 1, y1 - y0 + 1);
    ctxOf(out).drawImage(c, -x0, -y0);
    return out;
  }

  // Phóng to 2 hoặc 4 lần theo từng ô, mép ô chồng nhau để không lộ vệt nối
  async function upscale(src, times, onProgress, stopped = () => false) {
    const T = 192;
    const P = 12;
    const out = canvas(src.width * times, src.height * times);
    const o = ctxOf(out);
    o.imageSmoothingQuality = 'high';
    const nx = Math.ceil(src.width / T);
    const ny = Math.ceil(src.height / T);
    const base = canvas(src.width + P * 2, src.height + P * 2);
    const b = ctxOf(base);
    for (const [dx, dy] of [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]]) b.drawImage(src, P + dx * P, P + dy * P);
    for (let j = 0, n = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (stopped()) throw new Error('Đã dừng');
      const [x, y] = [i * T, j * T];
      const [w, h] = [Math.min(T, src.width - x), Math.min(T, src.height - y)];
      const [W, H] = [w + P * 2, h + P * 2];
      const y4 = await send('upscale', { rgba: ctxOf(base).getImageData(x, y, W, H).data, w: W, h: H });
      const t = canvas(W * 4, H * 4);
      ctxOf(t).putImageData(new ImageData(y4, W * 4, H * 4), 0, 0);
      o.drawImage(t, P * 4, P * 4, w * 4, h * 4, x * times, y * times, w * times, h * times);
      onProgress(++n / (nx * ny));
    }
    // Giữ nguyên phần trong suốt của ảnh gốc
    const a = pixels(src, Math.min(64, src.width), Math.min(64, src.height));
    let clear = false;
    for (let i = 3; i < a.length; i += 4) if (a[i] < 250) { clear = true; break; }
    if (clear) { o.globalCompositeOperation = 'destination-in'; o.drawImage(src, 0, 0, out.width, out.height); }
    return out;
  }

  // Ô vuông quanh vùng cần xóa, nới rộng để mô hình thấy đủ cảnh xung quanh
  function holeCrop(box, w, h) {
    const side = Math.min(Math.max(w, h), Math.max(box.w, box.h) * 2.2, Math.max(w, h));
    const cw = Math.min(w, Math.max(side, 64));
    const ch = Math.min(h, Math.max(side, 64));
    const x = Math.max(0, Math.min(w - cw, box.x + box.w / 2 - cw / 2));
    const y = Math.max(0, Math.min(h - ch, box.y + box.h / 2 - ch / 2));
    return { x: Math.floor(x), y: Math.floor(y), w: Math.floor(cw), h: Math.floor(ch) };
  }
  // Vẽ lại phần bị che: rgba 512x512 cùng mặt nạ, trả ảnh 512x512 đã vá, mép mềm
  async function fill512(rgba, mask) {
    const fixed = await send('migan', { rgba, mask });
    return fixed;
  }
  // mask là canvas cùng cỡ ảnh, vùng cần xóa có alpha
  async function eraseImage(src, mask, box) {
    const c = holeCrop(box, src.width, src.height);
    const rgba = pixels(src, 512, 512, c.x, c.y, c.w, c.h);
    const m = pixels(mask, 512, 512, c.x, c.y, c.w, c.h);
    const hole = new Uint8Array(512 * 512);
    for (let i = 0; i < hole.length; i++) hole[i] = m[i * 4 + 3] > 20 ? 255 : 0;
    const fixed = await fill512(rgba, hole);
    const patch = canvas(512, 512);
    ctxOf(patch).putImageData(new ImageData(fixed, 512, 512), 0, 0);
    // Chỉ dán đúng vùng xóa, viền nhòe nhẹ cho khớp
    const soft = canvas(c.w, c.h);
    const s = ctxOf(soft);
    s.filter = `blur(${Math.max(1, Math.round(Math.max(c.w, c.h) / 220))}px)`;
    s.drawImage(mask, -c.x, -c.y);
    s.drawImage(mask, -c.x, -c.y);
    s.filter = 'none';
    s.globalCompositeOperation = 'source-in';
    s.imageSmoothingQuality = 'high';
    s.drawImage(patch, 0, 0, c.w, c.h);
    const out = canvas(src.width, src.height);
    const o = ctxOf(out);
    o.drawImage(src, 0, 0);
    o.drawImage(soft, c.x, c.y);
    return out;
  }

  // Khuôn mặt trong ảnh hoặc khung hình, tọa độ 0..1
  async function faces(src) {
    const k = 640 / Math.max(src.width, src.height);
    const c = canvas(640, 640);
    const x = ctxOf(c);
    x.fillRect(0, 0, 640, 640);
    x.drawImage(src, 0, 0, src.width * k, src.height * k);
    const list = await send('yunet', { rgba: x.getImageData(0, 0, 640, 640).data });
    return list.map(([a, b, w, h, p]) => ({ x: a / (src.width * k), y: b / (src.height * k), w: w / (src.width * k), h: h / (src.height * k), p }));
  }
  const personMask = (rgba, w, h) => send('modnet', { rgba, w, h });
  // Cỡ đưa vào MODNet: cạnh ngắn 512 hoặc nhỏ hơn, chia hết cho 32
  function personSize(w, h, side) {
    const k = side / Math.min(w, h);
    const r = (v) => Math.max(32, Math.round((v * k) / 32) * 32);
    return [r(w), r(h)];
  }
  const separate = (pcm, onProgress) => send('separate', { pcm }, { onProgress });

  root.FrameLabML = {
    init: (a, fileUrl) => { api = a; toUrl = fileUrl; a.tools.onProgress((d) => { if (d.model && need.onModel) need.onModel(d.model, d.value); }); },
    need, stop, canvas, ctxOf, pixels, imageCanvas, maskCanvas, png, cutImage, upscale, holeCrop, fill512, eraseImage, faces, personMask, personSize, separate
  };
})(window);
