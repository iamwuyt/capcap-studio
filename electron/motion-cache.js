// Dựng motion graphics thành tệp video nền trong suốt: nhận từng khung PNG từ giao diện, ghép không nén lại
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const jobs = new Map();
let seq = 0;

function begin(dir, key, fps, ffmpegBin) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `motion_${crypto.createHash('sha1').update(String(key)).digest('hex').slice(0, 20)}.mov`);
  if (fs.existsSync(file)) return { ok: true, cached: true, filePath: file };
  const id = ++seq;
  const tmp = `${file}.${process.pid}.${id}.tmp.mov`;
  const proc = spawn(ffmpegBin, ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(Math.max(1, Number(fps) || 30)), '-c:v', 'png', '-i', '-', '-c:v', 'copy', '-an', tmp], { windowsHide: true });
  const job = { proc, tmp, file, log: '' };
  proc.stderr.on('data', (d) => { job.log = (job.log + d).slice(-2000); });
  proc.stdin.on('error', () => {});
  job.done = new Promise((resolve) => { proc.on('close', resolve); proc.on('error', (e) => { job.log = e.message; resolve(-1); }); });
  jobs.set(id, job);
  return { ok: true, id };
}

async function frame(id, bytes, repeat = 1) {
  const job = jobs.get(id);
  if (!job) return false;
  const buf = Buffer.from(bytes);
  for (let i = 0; i < repeat; i++) {
    if (job.proc.exitCode !== null) return false;
    if (!job.proc.stdin.write(buf)) await Promise.race([new Promise((r) => job.proc.stdin.once('drain', r)), job.done]);
  }
  return true;
}

async function end(id, abort = false) {
  const job = jobs.get(id);
  if (!job) return { ok: false, error: 'Không có lượt dựng này' };
  jobs.delete(id);
  if (abort) job.proc.kill(); else job.proc.stdin.end();
  const code = await job.done;
  if (abort || code !== 0) {
    fs.rmSync(job.tmp, { force: true });
    return { ok: false, error: job.log.trim().split('\n').pop() || 'Không dựng được motion graphics' };
  }
  fs.renameSync(job.tmp, job.file);
  return { ok: true, filePath: job.file };
}

module.exports = { begin, frame, end };
