// Cho AI xem và nghe tư liệu: ảnh các mốc, chỗ đổi cảnh, độ to theo thời gian, khoảng lặng, đỉnh vỡ tiếng
const { spawn } = require('child_process');
const fs = require('fs');

const r2 = (v) => Math.round(v * 100) / 100;
function run(bin, args, { ms = 180000, bytes = false } = {}) {
  return new Promise((resolve) => {
    const p = spawn(bin, ['-hide_banner', '-nostdin', ...args], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    let err = '';
    const t = setTimeout(() => p.kill('SIGKILL'), ms);
    p.stdout.on('data', (d) => { if (bytes) out.push(d); });
    p.stderr.on('data', (d) => { err += d; if (err.length > 3e7) p.kill('SIGKILL'); });
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, err: e.message, out: Buffer.alloc(0) }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, err, out: Buffer.concat(out) }); });
  });
}
// Ảnh jpg ở từng mốc; mốc hỏng thì bỏ qua
async function shots(bin, { file, times, side = 480 }) {
  const list = (times || []).map(Number).filter((t) => Number.isFinite(t) && t >= 0).slice(0, 40);
  const out = new Array(list.length).fill(null);
  let n = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (n < list.length) {
      const i = n++;
      const r = await run(bin, ['-v', 'error', '-ss', String(list[i]), '-i', file, '-frames:v', '1', '-vf', `scale=${side}:${side}:force_original_aspect_ratio=decrease:force_divisible_by=2`, '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '4', '-'], { bytes: true, ms: 30000 });
      if (r.out.length > 200) out[i] = { t: r2(list[i]), jpg: r.out.toString('base64') };
    }
  }));
  return out.filter(Boolean);
}
// Đọc nhật ký ebur128: mỗi nửa giây một mức to, kèm độ to chung và đỉnh
function parseLoud(log, from = 0) {
  const rows = [];
  const clips = [];
  for (const m of log.matchAll(/t:\s*([\d.]+)\s+TARGET.*?M:\s*(-?[\d.]+|-?inf|nan)[\s\S]*?(?=\n|$)/g)) {
    const t = Number(m[1]);
    const v = Number(m[2]);
    const pk = /FTPK:\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/.exec(m[0]);
    const peak = pk ? Math.max(Number(pk[1]), pk[2] === undefined ? -99 : Number(pk[2])) : -99;
    rows.push([t, Number.isFinite(v) ? Math.max(-70, v) : -70]);
    if (peak >= -0.1 && (!clips.length || from + t - clips[clips.length - 1] > 0.5)) clips.push(r2(from + t));
  }
  const line = [];
  for (const [t, v] of rows) { const k = Math.floor(t * 2); (line[k] = line[k] || []).push(v); }
  const end = log.slice(log.lastIndexOf('Summary:'));
  const get = (re) => { const x = re.exec(end); const v = x && Number(x[1]); return Number.isFinite(v) ? v : null; };
  return { line: line.map((l, i) => (l ? [r2(from + i / 2), Math.round(l.reduce((a, b) => a + b, 0) / l.length)] : null)).filter(Boolean), lufs: get(/I:\s*(-?[\d.]+)\s*LUFS/), range: get(/LRA:\s*(-?[\d.]+)\s*LU/), peak: get(/Peak:\s*(-?[\d.]+)\s*dBFS/), clips: clips.slice(0, 40) };
}
async function listen(bin, { file, from = 0, secs = 0, quiet = -40, gap = 0.5 }) {
  const cut = [...(from > 0 ? ['-ss', String(from)] : []), ...(secs > 0 ? ['-t', String(secs)] : [])];
  const r = await run(bin, ['-v', 'info', '-nostats', ...cut, '-i', file, '-map', '0:a:0', '-af', `silencedetect=n=${Number(quiet) || -40}dB:d=${Math.max(0.1, Number(gap) || 0.5)},ebur128=peak=true`, '-f', 'null', '-'], { ms: 300000 });
  if (r.code !== 0) return { ok: true, silent: true, line: [], silences: [], clips: [], lufs: null, peak: null };
  const starts = [...r.err.matchAll(/silence_start:\s*(-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1])));
  const ends = [...r.err.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const loud = parseLoud(r.err, from);
  const last = loud.line.length ? loud.line[loud.line.length - 1][0] + 0.5 : from;
  return { ok: true, ...loud, silences: starts.map((s, i) => [r2(from + s), r2(ends[i] === undefined ? last : from + ends[i])]).slice(0, 200) };
}
// Khung cuối để nối cảnh sau vào cảnh trước
async function lastFrame(bin, file, out) {
  for (const back of ['-0.2', '-1', '-3']) {
    const r = await run(bin, ['-v', 'error', '-y', '-sseof', back, '-i', file, '-update', '1', '-frames:v', '400', '-f', 'image2', '-c:v', 'png', out], { ms: 60000 });
    if (r.code === 0 && fs.existsSync(out) && fs.statSync(out).size > 100) return out;
  }
  throw new Error('Không lấy được khung cuối của cảnh');
}
module.exports = { shots, listen, lastFrame, parseLoud };
