/* FrameLab Studio - Luồng riêng chạy mô hình AI: ưu tiên card đồ họa (WebGPU), không có thì chạy bằng CPU */
/* global ort, importScripts */
importScripts('../vendor/ort.webgpu.min.js');
let ready = null;
let gpu = false;
const sessions = new Map();

async function setup(wasmUrl, cpuOnly) {
  ort.env.logLevel = 'error';
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: new URL('../vendor/ort-wasm-simd-threaded.asyncify.mjs', self.location.href).href };
  ort.env.wasm.wasmBinary = await (await fetch(wasmUrl)).arrayBuffer();
  try {
    const a = !cpuOnly && self.navigator.gpu && await self.navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    // Bộ vẽ giả lập bằng phần mềm còn chậm hơn CPU
    gpu = Boolean(a && !a.isFallbackAdapter && !(a.info && (a.info.isFallbackAdapter || /swiftshader|basic render/i.test(`${a.info.architecture} ${a.info.description}`))));
  } catch (_) { gpu = false; }
}

async function open(name, url, cpuOnly) {
  if (sessions.has(name)) return;
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let s = null;
  if (gpu && !cpuOnly) s = await ort.InferenceSession.create(bytes, { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' }).catch(() => null);
  if (!s) s = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  sessions.set(name, { s, bytes: null, url });
}

async function infer(name, data, dims, outs) {
  const e = sessions.get(name);
  const run = async () => {
    const input = new ort.Tensor('float32', data, dims);
    const res = await e.s.run({ [e.s.inputNames[0]]: input }, outs || e.s.outputNames);
    const out = {};
    for (const k of Object.keys(res)) out[k] = { data: await res[k].getData(), dims: res[k].dims };
    // Trình điều khiển cũ có thể trả về số rác: lần đầu chạy bằng card đồ họa thì soát lại
    if (gpu && !e.sane) {
      const d = Object.values(out)[0].data;
      const step = Math.max(1, Math.floor(d.length / 4000));
      let same = true;
      for (let i = 0; i < d.length; i += step) { if (!Number.isFinite(d[i])) throw new Error('Kết quả hỏng'); if (d[i] !== d[0]) same = false; }
      if (same) throw new Error('Kết quả hỏng');
      e.sane = true;
    }
    return out;
  };
  try { return await run(); } catch (err) {
    // Card đồ họa lỗi giữa chừng (thiếu bộ nhớ, trình điều khiển cũ): chuyển hẳn sang CPU
    if (!gpu) throw err;
    gpu = false;
    sessions.delete(name);
    await open(name, e.url, true);
    e.s = sessions.get(name).s;
    return run();
  }
}

// ===== Tiền xử lý từng mô hình =====
function chw(rgba, n, mean, std, bgr = false) {
  const out = new Float32Array(n * 3);
  for (let i = 0, j = 0; i < n; i++, j += 4) for (let k = 0; k < 3; k++) out[k * n + i] = (rgba[j + (bgr ? 2 - k : k)] - mean) / std;
  return out;
}
const TASKS = {
  // Ảnh 1024x1024 → mặt nạ 0..255
  async isnet({ rgba }) {
    const n = 1024 * 1024;
    const { output_image: o } = await infer('isnet', chw(rgba, n, 127.5, 255), [1, 3, 1024, 1024], ['output_image']);
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of o.data) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const k = 255 / Math.max(1e-6, hi - lo);
    return Uint8ClampedArray.from(o.data, (v) => (v - lo) * k);
  },
  async modnet({ rgba, w, h }) {
    const { output: o } = await infer('modnet', chw(rgba, w * h, 127.5, 127.5), [1, 3, h, w]);
    return Uint8ClampedArray.from(o.data, (v) => v * 255);
  },
  async upscale({ rgba, w, h }) {
    const r = await infer('upscale', chw(rgba, w * h, 0, 255), [1, 3, h, w]);
    const y = Object.values(r)[0].data;
    const n = w * h * 16;
    const out = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) { out[i * 4] = y[i] * 255; out[i * 4 + 1] = y[n + i] * 255; out[i * 4 + 2] = y[2 * n + i] * 255; out[i * 4 + 3] = 255; }
    return out;
  },
  // mask: 512x512, khác 0 là phần cần xóa
  async migan({ rgba, mask }) {
    const n = 512 * 512;
    const x = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const hole = mask[i] > 0 ? 1 : 0;
      x[i] = 0.5 - hole;
      for (let k = 0; k < 3; k++) x[(k + 1) * n + i] = hole ? 0 : rgba[i * 4 + k] / 127.5 - 1;
    }
    const y = Object.values(await infer('migan', x, [1, 4, 512, 512]))[0].data;
    const out = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = y[k * n + i] * 127.5 + 127.5; out[i * 4 + 3] = 255; }
    return out;
  },
  // Khuôn mặt trên khung 640x640: trả về [x, y, w, h, điểm]
  async yunet({ rgba }) {
    const r = await infer('yunet', chw(rgba, 640 * 640, 0, 1, true), [1, 3, 640, 640]);
    const boxes = [];
    for (const st of [8, 16, 32]) {
      const c = 640 / st;
      const [cls, obj, bb] = [r[`cls_${st}`].data, r[`obj_${st}`].data, r[`bbox_${st}`].data];
      for (let i = 0; i < c * c; i++) {
        const p = Math.sqrt(Math.max(0, Math.min(1, cls[i])) * Math.max(0, Math.min(1, obj[i])));
        if (p < 0.6) continue;
        const [cx, cy, w, h] = [((i % c) + bb[i * 4]) * st, (Math.floor(i / c) + bb[i * 4 + 1]) * st, Math.exp(bb[i * 4 + 2]) * st, Math.exp(bb[i * 4 + 3]) * st];
        boxes.push([cx - w / 2, cy - h / 2, w, h, p]);
      }
    }
    boxes.sort((a, b) => b[4] - a[4]);
    const keep = [];
    for (const b of boxes) if (!keep.some((k) => { const iw = Math.min(b[0] + b[2], k[0] + k[2]) - Math.max(b[0], k[0]); const ih = Math.min(b[1] + b[3], k[1] + k[3]) - Math.max(b[1], k[1]); const s = Math.max(0, iw) * Math.max(0, ih); return s / (b[2] * b[3] + k[2] * k[3] - s) > 0.3; })) keep.push(b);
    return keep.slice(0, 60);
  }
};

// ===== Tách giọng và nhạc (Spleeter): cửa sổ 4096, bước 1024, 1024 dải tần đầu =====
const NFFT = 4096;
const HOP = 1024;
const BINS = NFFT / 2 + 1;
const win = Float32Array.from({ length: NFFT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NFFT));
const COS = Float32Array.from({ length: NFFT / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / NFFT));
const SIN = Float32Array.from({ length: NFFT / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / NFFT));
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const step = NFFT / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const c = COS[k * step];
      const s = inv ? SIN[k * step] : -SIN[k * step];
      const a = i + k;
      const b = a + len / 2;
      const xr = re[b] * c - im[b] * s;
      const xi = re[b] * s + im[b] * c;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
}
// pcm: âm thanh nổi xen kẽ 44100 Hz. Xử lý từng khối 512 khung để không tốn bộ nhớ với bài dài
async function separate({ pcm }, progress) {
  const len = pcm.length / 2;
  const frames = Math.ceil(len / HOP) + 3;
  const blocks = Math.ceil(frames / 512);
  const total = (blocks * 512 + 4) * HOP + NFFT;
  const voice = [new Float32Array(total), new Float32Array(total)];
  const rest = [new Float32Array(total), new Float32Array(total)];
  const norm = new Float32Array(total);
  const pad = NFFT - HOP;
  const re = new Float32Array(NFFT);
  const im = new Float32Array(NFFT);
  for (let b = 0; b < blocks; b++) {
    const mag = new Float32Array(2 * 512 * 1024);
    const R = [new Float32Array(512 * BINS), new Float32Array(512 * BINS)];
    const I = [new Float32Array(512 * BINS), new Float32Array(512 * BINS)];
    for (let c = 0; c < 2; c++) for (let f = 0; f < 512; f++) {
      const at = (b * 512 + f) * HOP - pad;
      for (let i = 0; i < NFFT; i++) { const p = at + i; re[i] = p >= 0 && p < len ? pcm[p * 2 + c] * win[i] : 0; im[i] = 0; }
      fft(re, im, false);
      R[c].set(re.subarray(0, BINS), f * BINS);
      I[c].set(im.subarray(0, BINS), f * BINS);
      const o = (c * 512 + f) * 1024;
      for (let k = 0; k < 1024; k++) mag[o + k] = Math.hypot(re[k], im[k]);
    }
    const dims = [2, 1, 512, 1024];
    const v = Object.values(await infer('vocals', mag.slice(), dims))[0].data;
    const a = Object.values(await infer('accompaniment', mag, dims))[0].data;
    for (let c = 0; c < 2; c++) for (let f = 0; f < 512; f++) {
      const at = (b * 512 + f) * HOP;
      for (const [stem, isVoice] of [[voice, true], [rest, false]]) {
        const o = (c * 512 + f) * 1024;
        for (let k = 0; k < BINS; k++) {
          let m = isVoice ? 0 : 1;
          if (k < 1024) { const vv = v[o + k] ** 2; const aa = a[o + k] ** 2; m = ((isVoice ? vv : aa) + 5e-11) / (vv + aa + 1e-10); }
          re[k] = R[c][f * BINS + k] * m;
          im[k] = I[c][f * BINS + k] * m;
        }
        for (let k = 1; k < NFFT / 2; k++) { re[NFFT - k] = re[k]; im[NFFT - k] = -im[k]; }
        fft(re, im, true);
        for (let i = 0; i < NFFT; i++) stem[c][at + i] += (re[i] / NFFT) * win[i];
      }
      if (c === 0) for (let i = 0; i < NFFT; i++) norm[at + i] += win[i] * win[i];
    }
    progress((b + 1) / blocks);
  }
  const mix = (s) => { const out = new Float32Array(len * 2); for (let i = 0; i < len; i++) { const k = 1 / Math.max(1e-4, norm[i + pad]); out[i * 2] = s[0][i + pad] * k; out[i * 2 + 1] = s[1][i + pad] * k; } return out; };
  return { voice: mix(voice), rest: mix(rest) };
}

let chain = Promise.resolve();
self.onmessage = ({ data }) => {
  // Mỗi lúc một việc, tránh hai mô hình tranh nhau bộ nhớ card đồ họa
  chain = chain.then(async () => {
    try {
      let out;
      if (data.op === 'open') {
        if (!ready) ready = setup(data.wasm, data.cpuOnly);
        await ready;
        for (const [name, url] of data.models) await open(name, url, data.cpuOnly);
        out = { gpu };
      } else if (data.op === 'separate') out = await separate(data.args, (p) => self.postMessage({ id: data.id, progress: p }));
      else out = await TASKS[data.op](data.args);
      self.postMessage({ id: data.id, out });
    } catch (err) { self.postMessage({ id: data.id, error: err.message || String(err) }); }
  });
};
