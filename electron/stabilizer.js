// Chống rung điện tử: đo chuyển động máy của đoạn video một lần, lưu lại để xem trước và xuất dùng chung
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Stab = require('../renderer/js/stabilize');

const VERSION = 1;
const running = new Map();

// FFmpeg chạy ngay trong thư mục tạm và chỉ nhận tên tệp ngắn, nên đường dẫn có dấu hay khoảng trắng không gây lỗi
function run(bin, args, cwd, job, onLine) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ['-hide_banner', '-nostdin', ...args], { cwd, windowsHide: true });
    job.proc = p;
    let out = ''; let log = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { log = (log + d).slice(-3000); if (onLine) onLine(String(d)); });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(job.stopped ? 'Đã hủy' : log.trim().split('\n').pop() || 'FFmpeg không đo được chuyển động'))));
  });
}

const keyOf = (file, from, to) => { const s = fs.statSync(file); return crypto.createHash('sha1').update([VERSION, file, s.size, Math.round(s.mtimeMs), from.toFixed(3), to.toFixed(3)].join('|')).digest('hex').slice(0, 24); };

async function measure(bin, { filePath, from, to, width, height }, job, onProgress) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab_rung_'));
  try {
    // Đo ở cạnh dài 960: đủ chính xác tới phần lẻ điểm ảnh mà nhanh với cả 4K
    const k = Math.min(1, 960 / Math.max(width, height));
    const w = Math.max(64, Math.round((width * k) / 2) * 2);
    const h = Math.max(64, Math.round((height * k) / 2) * 2);
    const out = await run(bin, ['-y', '-ss', String(from), '-t', String(to - from), '-i', filePath, '-an', '-sn',
      '-vf', `scale=${w}:${h},format=yuv420p,vidstabdetect=result=a.trf:shakiness=8:accuracy=15:stepsize=4:mincontrast=0.2,scale=16:16`,
      '-fps_mode', 'passthrough', '-f', 'framecrc', '-'], dir, job, (s) => {
      const m = s.match(/time=(\d+):(\d+):([\d.]+)/);
      if (m && onProgress) onProgress(Math.min(99, Math.round(((m[1] * 3600 + m[2] * 60 + Number(m[3])) / Math.max(0.1, to - from)) * 100)));
    });
    const tb = (out.match(/^#tb 0: (\d+)\/(\d+)/m) || [0, 1, 1]).slice(1).map(Number);
    const t = out.split('\n').filter((l) => /^0,/.test(l)).map((l) => from + (Number(l.split(',')[2]) * tb[0]) / tb[1]);
    if (t.length < 3) throw new Error('Đoạn video quá ngắn để ổn định');
    await run(bin, ['-v', 'error', '-f', 'lavfi', '-i', `color=s=${w}x${h}:d=0.1`, '-vf', 'vidstabtransform=input=a.trf:debug=1:smoothing=0', '-f', 'null', '-'], dir, job);
    const rows = fs.readFileSync(path.join(dir, 'global_motions.trf'), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.trim().split(/\s+/).map(Number));
    const m = t.map((_, i) => { const r = rows[i] || [0, 0, 0, 0]; return [r[1] / w, r[2] / h, r[3]].map((v) => (Number.isFinite(v) ? Number(v.toFixed(7)) : 0)); });
    return { from, to, r: width / height, t: t.map((v) => Number(v.toFixed(6))), m };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// req: { filePath, from, to }. Đo rồi thì trả ngay từ bộ nhớ đệm
async function analyze(bin, req, cacheDir, probe, onProgress) {
  const filePath = String(req.filePath || '');
  if (!fs.existsSync(filePath)) throw new Error('Không tìm thấy tệp video');
  const from = Math.max(0, Number(req.from) || 0);
  const to = Math.max(from + 0.2, Number(req.to) || 0);
  const key = keyOf(filePath, from, to);
  const file = path.join(cacheDir, `${key}.json`);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) {}
  if (running.has(key)) return running.get(key).done;
  const job = { filePath };
  job.done = (async () => {
    const info = await probe(filePath);
    if (!info.width || !info.height) throw new Error('Tệp này không có hình');
    const data = await measure(bin, { filePath, from, to, width: info.width, height: info.height }, job, onProgress);
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
    return data;
  })().finally(() => running.delete(key));
  running.set(key, job);
  return job.done;
}
function cancel(filePath) {
  for (const job of running.values()) if (job.filePath === filePath && job.proc) { job.stopped = true; job.proc.kill(); }
}

// Trước khi xuất: bộ lọc đặt lại góc nhìn cho từng clip chống rung, { mã clip: chuỗi lọc }
const plans = new Map();
// Clip đã chèn khung có nhịp khung và cỡ khác tệp gốc: dựng lại bộ lọc theo tệp mới
function refit(job, sourceDuration) {
  for (const c of [...(job.videoClips || []), ...(job.overlayClips || [])]) {
    const k = plans.get(c.id);
    if (!job.stabFilters[c.id] || !k || !c.fxVideo || !c.fxVideo.rate) continue;
    const s = Math.min(1, 1920 / Math.max(k.info.width, k.info.height));
    const start = Math.max(0, Number(c.trimStart) || 0);
    const step = 1 / c.fxVideo.rate;
    const first = c.fxVideo.from + Math.ceil((c.fxVideo.trimStart - 0.0005) / step) * step;
    job.stabFilters[c.id] = Stab.toFf(k.plan, first, start + sourceDuration(c), Math.round((k.info.width * s) / 2) * 2, Math.round((k.info.height * s) / 2) * 2, c.fxVideo.rate);
  }
}
async function prepareExport(bin, job, cacheDir, probe, sourceDuration, stopped) {
  const out = {};
  for (const c of [...(job.videoClips || []), ...(job.overlayClips || [])]) {
    if (!Stab.isOn(c) || c.disabled) continue;
    if (stopped()) throw new Error('Đã hủy xuất');
    const start = Math.max(0, Number(c.trimStart) || 0);
    const end = start + sourceDuration(c);
    const o = Stab.optionsOf(c);
    const fits = o.from <= start + 0.01 && o.to >= end - 0.1;
    const data = await analyze(bin, { filePath: c.filePath, from: fits ? o.from : start, to: fits ? o.to : end }, cacheDir, probe);
    const info = await probe(c.filePath);
    const plan = Stab.plan(data, o);
    out[c.id] = Stab.toFf(plan, start, end, info.width, info.height);
    plans.set(c.id, { plan, info });
  }
  return out;
}

module.exports = { analyze, cancel, prepareExport, refit };
