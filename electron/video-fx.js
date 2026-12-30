// Xử lý hình của clip ra tệp riêng: giảm nhiễu và chèn khung theo chuyển động.
// Xem trước và bản xuất cùng dùng tệp này nên hai bên giống hệt nhau
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const color709 = require('./color709');
const Fx = require('../renderer/js/video-fx');
const motionFx = require('../renderer/js/motion-fx-engine');

const VERSION = 3;
const running = new Map();
const DENOISE = { video: 'fftdnoiz=sigma=12:block=32,hqdn3d=1:1:7:7', image: 'fftdnoiz=sigma=12:block=32' };
const num = (v) => String(Number(Number(v).toFixed(5)));

function run(bin, args, job, onLog) {
  return new Promise((resolve, reject) => {
    if (job.stopped) { reject(new Error('Đã hủy')); return; }
    const p = spawn(bin, ['-hide_banner', '-nostdin', '-y', ...args], { windowsHide: true });
    job.proc = p;
    let log = '';
    p.stderr.on('data', (d) => { const s = String(d); log = (log + s).slice(-8000); if (onLog) onLog(s); });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(log) : reject(new Error(job.stopped ? 'Đã hủy' : log.trim().split('\n').pop() || 'FFmpeg không xử lý được hình'))));
  });
}

// Tần số khung cần dựng; 0 là nguồn đã đủ khung, chèn thêm không khác gì
function flowRate(req, info) {
  const src = Number(info.fps) || 30;
  const want = Math.min(240, src * 8, Number(req.rate) || 0);
  return want > src * 1.1 ? want : 0;
}

async function make(bin, req, info, rate, out, job, onProgress) {
  const alpha = Boolean(info.hasAlpha);
  const clean = req.denoise ? DENOISE[req.type] : '';
  const split = (f) => `split[c][k];[k]alphaextract[a];[c]format=yuv420p,${f}[d];[d][a]alphamerge`;
  const part = path.join(path.dirname(out), `${process.pid}_${path.basename(out)}`);
  const dec = info.alphaDecoder ? ['-c:v', info.alphaDecoder] : [];
  try {
    if (req.type === 'image') {
      await run(bin, ['-i', req.filePath, '-vf', alpha ? `format=yuva444p,${split(clean).replace('yuv420p', 'yuv444p')},format=rgba` : `format=yuv444p,${clean},format=rgb24`, '-frames:v', '1', part], job);
      fs.renameSync(part, out);
      return { from: 0 };
    }
    const at = [...dec, '-ss', num(req.from), '-t', num(Math.max(0.2, req.to - req.from)), '-i', req.filePath];
    // Mốc thật của khung đầu, để tệp mới khớp tệp gốc tới từng khung
    const first = req.from > 0 ? (await run(bin, [...at, '-frames:v', '1', '-vf', 'showinfo', '-f', 'null', '-'], job)).match(/pts_time:\s*(-?[\d.]+)/) : null;
    const vf = [color709.fix(info.color), 'setpts=PTS-STARTPTS'].filter(Boolean);
    if (rate) { const k = Math.min(1, 1920 / Math.max(info.width, info.height)); if (k < 1) vf.push(`scale=${Math.round((info.width * k) / 2) * 2}:${Math.round((info.height * k) / 2) * 2}`); }
    if (clean) vf.push(alpha ? split(clean) : clean);
    if (rate) vf.push('tpad=stop_mode=clone:stop=4', `minterpolate=fps=${num(rate)}:mi_mode=mci:mc_mode=obmc:me_mode=bilat`);
    vf.push(alpha ? 'format=yuva420p' : 'format=yuv420p', color709.MARK);
    const code = alpha ? ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '7', '-row-mt', '1', '-crf', '20', '-b:v', '0', '-auto-alt-ref', '0', '-g', '15'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-g', '15', '-bf', '0', '-video_track_timescale', '360000', '-movflags', '+faststart'];
    await run(bin, [...at, '-an', '-sn', '-filter_complex', color709.graph(`[0:v]${vf.join(',')}[v]`), '-map', '[v]', '-fps_mode', 'passthrough', ...color709.TAGS, ...code, part], job, (s) => {
      const m = s.match(/time=(\d+):(\d+):([\d.]+)/);
      if (m && onProgress) onProgress(Math.min(99, Math.round(((m[1] * 3600 + m[2] * 60 + Number(m[3])) / Math.max(0.1, Math.min(req.to, Number(info.duration) || req.to) - req.from)) * 100)));
    });
    fs.renameSync(part, out);
    return { from: req.from + (first ? Math.max(0, Number(first[1])) : 0) };
  } finally { try { fs.unlinkSync(part); } catch (_) {} }
}

// Trả về { filePath, from, rate, alpha } hoặc { skip: true } khi không có gì để làm
async function bake(bin, req, dir, probe, onProgress) {
  const s = fs.statSync(req.filePath);
  const info = await probe(req.filePath);
  if (!info.width) throw new Error('Tệp này không có hình');
  const rate = req.type === 'video' ? flowRate(req, info) : 0;
  if (!rate && !req.denoise) return { skip: true };
  const key = crypto.createHash('sha1').update(JSON.stringify([VERSION, req.filePath, s.size, Math.round(s.mtimeMs), req.type, Boolean(req.denoise), req.from, req.to, rate])).digest('hex').slice(0, 24);
  const out = path.join(dir, `hinh_${key}.${req.type === 'image' ? 'png' : info.hasAlpha ? 'webm' : 'mp4'}`);
  const note = `${out}.json`;
  try {
    const kept = JSON.parse(fs.readFileSync(note, 'utf8'));
    if (fs.statSync(out).size > 100) { const now = new Date(); fs.utimesSync(out, now, now); fs.utimesSync(note, now, now); return { ...kept, filePath: out }; }
  } catch (_) {}
  if (running.has(key)) return running.get(key).done;
  const job = { filePath: req.filePath };
  job.done = (async () => {
    fs.mkdirSync(dir, { recursive: true });
    const { from } = await make(bin, req, info, rate, out, job, onProgress);
    const res = { from, rate, alpha: Boolean(info.hasAlpha) };
    fs.writeFileSync(note, JSON.stringify(res));
    return { ...res, filePath: out };
  })().finally(() => running.delete(key));
  running.set(key, job);
  return job.done;
}
function cancel(filePath) {
  for (const job of running.values()) if (job.filePath === filePath) { job.stopped = true; if (job.proc) job.proc.kill(); }
}

// Trước khi xuất: gắn tệp hình đã xử lý cho từng clip cần
async function prepareExport(bin, job, dir, probe, sourceDuration, stopped) {
  const fill = async (list) => {
    const out = [];
    for (const c of list || []) {
      if (stopped()) throw new Error('Đã hủy xuất');
      if (!Fx.needs(c) || c.disabled) { out.push(c); continue; }
      const from = Math.max(0, Number(c.trimStart) || 0);
      const r = await bake(bin, Fx.request(c, { from, dur: sourceDuration(c) }, Number(job.fps) || 30, motionFx), dir, probe);
      out.push(r.skip ? c : { ...c, fxVideo: { ...r, trimStart: Math.max(0, from - r.from) } });
    }
    return out;
  };
  return { ...job, videoClips: await fill(job.videoClips), overlayClips: await fill(job.overlayClips) };
}

function prune(dir, days = 14) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return; }
  for (const name of names.filter((n) => /hinh_/.test(n))) {
    const f = path.join(dir, name);
    try { if (Date.now() - fs.statSync(f).mtimeMs > days * 864e5) fs.unlinkSync(f); } catch { /* đang mở thì để lần sau */ }
  }
}

module.exports = { bake, cancel, prepareExport, prune, flowRate };
