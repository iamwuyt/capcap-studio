// Dịch vụ cho tab Công cụ: đọc khung hình thô, ghi mặt nạ, ghép kết quả bằng FFmpeg và tải mô hình AI
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const models = require('./models');
const guard = require('../renderer/js/filter-guard');
const online = require('./online-assets');
const color709 = require('./color709');

const n = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const even = (v) => Math.max(2, Math.round(v / 2) * 2);
const jobs = new Map();
let seq = 0;

function start(bin, args, opts = {}) {
  const proc = spawn(bin, args, { windowsHide: true });
  const job = { proc, log: '', ...opts };
  proc.stderr.on('data', (d) => { job.log = (job.log + d).slice(-3000); });
  if (proc.stdin) proc.stdin.on('error', () => {});
  job.done = new Promise((resolve) => { proc.on('close', resolve); proc.on('error', (e) => { job.log = e.message; resolve(-1); }); });
  return job;
}
const lastLine = (job, fallback) => job.log.trim().split('\n').pop() || fallback;

// ===== Đọc khung hình =====
function framesOpen(bin, p) {
  const w = even(n(p.w, 2, 8192, 512));
  const h = even(n(p.h, 2, 8192, 512));
  const c = p.crop;
  const vf = [`fps=${n(p.fps, 1, 120, 30)}`];
  if (c) vf.push(`crop=${Math.round(n(c.w, 2, 16384, 2))}:${Math.round(n(c.h, 2, 16384, 2))}:${Math.round(n(c.x, 0, 16384, 0))}:${Math.round(n(c.y, 0, 16384, 0))}`);
  vf.push(`scale=${w}:${h}:flags=bilinear`);
  const args = ['-v', 'error', ...(p.image ? [] : ['-ss', String(n(p.start, 0, 1e6, 0)), '-t', String(n(p.dur, 0.01, 1e6, 1))]), '-i', String(p.file), '-an', '-vf', color709.line(p.color, vf.join(',')), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'];
  const job = start(bin, args, { size: w * h * 4, it: null });
  job.it = job.proc.stdout[Symbol.asyncIterator]();
  job.rest = [];
  job.have = 0;
  const id = ++seq;
  jobs.set(id, job);
  return { ok: true, id, w, h };
}
async function framesNext(id) {
  const job = jobs.get(id);
  if (!job) return null;
  while (job.have < job.size) {
    const { value, done } = await job.it.next();
    if (done) return null;
    job.rest.push(value);
    job.have += value.length;
  }
  const all = job.rest.length === 1 ? job.rest[0] : Buffer.concat(job.rest);
  job.rest = all.length > job.size ? [all.subarray(job.size)] : [];
  job.have = all.length - job.size;
  return new Uint8Array(all.buffer, all.byteOffset, job.size).slice();
}
function close(id) {
  const job = jobs.get(id);
  if (!job) return;
  jobs.delete(id);
  try { job.proc.kill(); } catch (_) { /* đã thoát */ }
  if (job.tmp) job.done.then(() => fs.rmSync(job.tmp, { force: true }));
}

// ===== Ghi khung hình hoặc âm thanh thô ra tệp tạm không mất chất lượng =====
function sinkOpen(bin, dir, p) {
  fs.mkdirSync(dir, { recursive: true });
  const audio = p.pix === 'f32';
  const file = path.join(dir, `ct_${Date.now()}_${++seq}.${audio ? 'wav' : 'mkv'}`);
  const input = audio
    ? ['-f', 'f32le', '-ar', String(n(p.rate, 8000, 96000, 44100)), '-ac', String(n(p.ch, 1, 2, 2)), '-i', '-', '-c:a', 'pcm_s16le']
    : ['-f', 'rawvideo', '-pix_fmt', p.pix === 'rgba' ? 'rgba' : 'gray', '-s', `${even(n(p.w, 2, 8192, 2))}x${even(n(p.h, 2, 8192, 2))}`, '-r', String(n(p.fps, 1, 120, 30)), '-i', '-', '-c:v', 'ffv1', '-level', '3', '-threads', '4'];
  const job = start(bin, ['-y', '-v', 'error', ...input, file], { tmp: file });
  const id = ++seq;
  jobs.set(id, job);
  return { ok: true, id };
}
async function sinkFrame(id, bytes) {
  const job = jobs.get(id);
  if (!job || job.proc.exitCode !== null) return false;
  if (!job.proc.stdin.write(Buffer.from(bytes.buffer || bytes, bytes.byteOffset || 0, bytes.byteLength))) await Promise.race([new Promise((r) => job.proc.stdin.once('drain', r)), job.done]);
  return true;
}
async function sinkEnd(id) {
  const job = jobs.get(id);
  if (!job) return { ok: false, error: 'Không có lượt ghi này' };
  jobs.delete(id);
  job.proc.stdin.end();
  if (await job.done !== 0) { fs.rmSync(job.tmp, { force: true }); return { ok: false, error: lastLine(job, 'Không ghi được tệp tạm') }; }
  return { ok: true, filePath: job.tmp };
}

// ===== Ghép kết quả =====
function buildArgs(p, out) {
  const fps = n(p.fps, 1, 120, 30);
  const w = even(n(p.w, 2, 8192, 1080));
  const h = even(n(p.h, 2, 8192, 1920));
  const src = ['-ss', String(n(p.start, 0, 1e6, 0)), '-t', String(n(p.dur, 0.01, 1e6, 1)), '-i', String(p.file)];
  const base = `[0:v]${color709.fix(p.color) ? `${color709.fix(p.color)},` : ''}fps=${fps},scale=${w}:${h},setsar=1`;
  const audio = p.hasAudio ? ['-map', '0:a:0?'] : ['-an'];
  const h264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', ...color709.TAGS, '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k'];
  if (p.kind === 'cutout') {
    // Cắt người: video trong suốt; có viền thì nở mặt nạ rồi đặt nền trắng phía dưới
    const line = Math.round(n(p.outline, 0, 60, 0));
    const color = /^#[0-9a-f]{6}$/i.test(p.color || '') ? `0x${p.color.slice(1)}` : 'white';
    const g = line
      ? `${base},format=gbrp[v];[1:v]scale=${w}:${h},format=gray,split=2[m1][m2];[m2]gblur=sigma=${(line / 1.6).toFixed(2)}:steps=3,lut=c0='clip((val-14)*9,0,255)'[mo];color=c=${color}:s=${w}x${h}:r=${fps},format=gbrp[bg];[bg][v][m1]maskedmerge,format=yuva420p[c];[c][mo]alphamerge,${color709.MARK}[o]`
        .replace('[bg][v][m1]maskedmerge', '[m1]format=gbrp[mg];[bg][v][mg]maskedmerge')
      : `${base},format=yuva420p[v];[1:v]scale=${w}:${h},format=gray[m];[v][m]alphamerge,${color709.MARK}[o]`;
    return ['-y', '-v', 'error', '-progress', 'pipe:1', ...src, '-i', String(p.mask), '-filter_complex', color709.graph(g), '-map', '[o]', ...audio, ...color709.TAGS, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24', '-deadline', 'realtime', '-cpu-used', '7', '-row-mt', '1', '-auto-alt-ref', '0', '-g', '30', '-c:a', 'libopus', '-b:a', '160k', '-shortest', out];
  }
  if (p.kind === 'alpha') {
    // Khung vẽ sẵn nền trong suốt thành webm mà khung xem trước mở được
    return ['-y', '-v', 'error', '-progress', 'pipe:1', '-i', String(p.file), ...(p.sound ? ['-i', String(p.sound), '-map', '0:v', '-map', '1:a', '-c:a', 'libopus', '-b:a', '160k', '-shortest'] : ['-an']), '-vf', `${color709.FROM_RGB},format=yuva420p,${color709.MARK}`, ...color709.TAGS, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', String(n(p.crf, 4, 40, 18)), '-deadline', 'realtime', '-cpu-used', '5', '-row-mt', '1', '-auto-alt-ref', '0', out];
  }
  if (p.kind === 'tu-do') {
    // Bộ lọc người dùng hoặc AI viết, đã qua kiểm ở filter-guard
    const { video, audio } = guard.clean(p);
    const pic = p.image;
    return ['-y', '-v', 'error', '-progress', 'pipe:1', ...(pic ? ['-loop', '1', '-framerate', String(fps), '-t', String(n(p.dur, 0.1, 600, 3))] : src.slice(0, 4)), '-i', String(p.file), '-vf', color709.line(p.color || (pic ? '601' : ''), `${video ? `${video},` : ''}scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p,${color709.MARK}`), ...(p.hasAudio && !pic ? ['-map', '0:v:0', '-map', '0:a:0?', ...(audio ? ['-af', audio] : [])] : ['-an']), ...h264, out];
  }
  if (p.kind === 'blur') {
    const s = Math.max(6, Math.round(Math.min(w, h) / 26));
    const fx = p.style === 'pixel' ? `scale=${even(w / s)}:${even(h / s)}:flags=area,scale=${w}:${h}:flags=neighbor` : `gblur=sigma=${s}:steps=2`;
    const g = `${base},format=gbrp,split=2[a][b];[b]${fx}[bb];[1:v]scale=${w}:${h},format=gray,format=gbrp[m];[a][bb][m]maskedmerge,format=yuv420p,${color709.MARK}[o]`;
    return ['-y', '-v', 'error', '-progress', 'pipe:1', ...src, '-i', String(p.mask), '-filter_complex', color709.graph(g), '-map', '[o]', ...audio, ...h264, '-shortest', out];
  }
  if (p.kind === 'patch') {
    const c = p.crop || {};
    const g = `${base}[v];[1:v]format=rgba,scale=${Math.round(n(c.w, 2, 8192, 2))}:${Math.round(n(c.h, 2, 8192, 2))},format=rgba[p];[v][p]overlay=${Math.round(n(c.x, 0, 8192, 0))}:${Math.round(n(c.y, 0, 8192, 0))}:eof_action=repeat,format=yuv420p,${color709.MARK}[o]`;
    return ['-y', '-v', 'error', '-progress', 'pipe:1', ...src, '-i', String(p.patch), '-filter_complex', color709.graph(g), '-map', '[o]', ...audio, ...h264, '-shortest', out];
  }
  throw new Error('Không có công cụ này');
}

async function run(bin, dir, p, onProgress = () => {}) {
  fs.mkdirSync(dir, { recursive: true });
  const ext = p.kind === 'cutout' || p.kind === 'alpha' ? 'webm' : 'mp4';
  const out = path.join(dir, `${String(p.name || 'CongCu').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40).trim() || 'CongCu'}_${Date.now()}.${ext}`);
  const job = start(bin, buildArgs(p, out), { tmp: out });
  const id = ++seq;
  jobs.set(id, job);
  if (p.token) jobs.set(`t${p.token}`, job);
  job.proc.stdout.on('data', (d) => {
    const m = /out_time_us=(\d+)/.exec(String(d));
    if (m) onProgress(Math.min(1, Number(m[1]) / 1e6 / Math.max(0.1, Number(p.dur) || 1)));
  });
  const code = await job.done;
  jobs.delete(id);
  jobs.delete(`t${p.token}`);
  for (const f of [p.mask, p.patch, p.kind === 'alpha' ? p.file : '']) if (f && path.basename(f).startsWith('ct_')) fs.rmSync(f, { force: true });
  if (code !== 0) { fs.rmSync(out, { force: true }); return { ok: false, error: lastLine(job, 'FFmpeg lỗi') }; }
  return { ok: true, filePath: out };
}

// ===== Bộ nhớ đệm: người đã tách, khuôn mặt đã tìm =====
function keep(dir, outDir, p) {
  if (Array.isArray(p.has)) return { ok: true, lost: p.has.filter((f) => !fs.existsSync(String(f))) };
  const ext = /^(webm|png|json)$/.test(p.ext || '') ? p.ext : 'webm';
  const st = fs.statSync(String(p.src));
  const file = path.join(dir, `nguoi_${crypto.createHash('sha1').update(JSON.stringify([path.resolve(String(p.src)), st.size, Math.round(st.mtimeMs), p.key])).digest('hex').slice(0, 20)}.${ext}`);
  if (p.from || p.bytes || p.data) {
    fs.mkdirSync(dir, { recursive: true });
    if (p.from) {
      if (path.dirname(path.resolve(String(p.from))) !== path.resolve(outDir)) throw new Error('Tệp không hợp lệ');
      try { fs.renameSync(p.from, file); } catch (_) { fs.copyFileSync(p.from, file); fs.rm(p.from, { force: true }, () => {}); }
    } else fs.writeFileSync(file, p.data ? JSON.stringify(p.data) : Buffer.from(p.bytes));
  }
  if (!fs.existsSync(file)) return { ok: true, filePath: '' };
  try { return { ok: true, filePath: file, data: ext === 'json' ? JSON.parse(fs.readFileSync(file, 'utf8')) : null }; } catch (_) { return { ok: true, filePath: '' }; }
}

// Âm thanh thô để tách giọng, tìm nhịp
async function pcm(bin, p) {
  const rate = n(p.rate, 8000, 48000, 44100);
  const ch = n(p.ch, 1, 2, 1);
  const args = ['-v', 'error', '-ss', String(n(p.start, 0, 1e6, 0)), ...(p.dur ? ['-t', String(n(p.dur, 0.01, 3600, 60))] : ['-t', '3600']), '-i', String(p.file), '-vn', '-f', 'f32le', '-ar', String(rate), '-ac', String(ch), '-'];
  const job = start(bin, args);
  const parts = [];
  for await (const c of job.proc.stdout) parts.push(c);
  if (await job.done !== 0) return { ok: false, error: lastLine(job, 'Không đọc được âm thanh') };
  const all = Buffer.concat(parts);
  return { ok: true, rate, ch, data: new Uint8Array(all.buffer, all.byteOffset, all.length).slice() };
}

// ===== Mô hình AI =====
const sha256 = (file) => new Promise((resolve, reject) => {
  const h = crypto.createHash('sha256');
  fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
});
const loading = new Map();
function model(name, base, dir, onProgress = () => {}, get) {
  const info = models[name];
  if (!info) return Promise.reject(new Error('Không có mô hình này'));
  const file = path.join(dir, name);
  try { if (fs.statSync(file).size === info.size) return Promise.resolve(file); } catch (_) { /* chưa tải */ }
  if (!loading.has(name)) {
    loading.set(name, (async () => {
      const part = `${file}.tai`;
      fs.rmSync(file, { force: true });
      fs.rmSync(part, { force: true });
      await online.saveTo(`${base}mo-hinh/${name}`, part, get, (got) => onProgress(got / info.size));
      if (await sha256(part) !== info.sha256) { fs.rmSync(part, { force: true }); throw new Error('Tệp mô hình tải về bị hỏng, thử lại'); }
      fs.renameSync(part, file);
      return file;
    })().finally(() => loading.delete(name)));
  }
  return loading.get(name);
}

// Mọi ảnh trong một thư mục và thư mục con; k đổi khi tệp đổi nên biết ảnh nào phải đọc lại
async function listImages(dir) {
  const root = path.resolve(dir);
  if (!dir || !(await fs.promises.stat(root).catch(() => null))?.isDirectory()) return { ok: false, gone: true };
  const files = [];
  const queue = [[root, path.basename(root)]];
  while (queue.length && files.length < 5000) {
    const [at, rel] = queue.shift();
    for (const e of (await fs.promises.readdir(at, { withFileTypes: true }).catch(() => [])).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.name.startsWith('.')) continue;
      const full = path.join(at, e.name);
      if (e.isDirectory()) { if (queue.length < 2000) queue.push([full, `${rel}/${e.name}`]); continue; }
      if (!e.isFile() || !/\.(jpe?g|png|webp|gif)$/i.test(e.name)) continue;
      const st = await fs.promises.stat(full).catch(() => null);
      if (st) files.push({ path: full, rel: `${rel}/${e.name}`, k: `${rel}/${e.name}|${st.size}|${Math.round(st.mtimeMs)}` });
    }
  }
  return { ok: true, files };
}

module.exports = { listImages, keep, framesOpen, framesNext, sinkOpen, sinkFrame, sinkEnd, close, run, buildArgs, pcm, model, cancel: (token) => close(`t${token}`) };
