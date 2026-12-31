// Nhiều máy quay: đọc tiếng từng tệp, tìm độ lệch với máy đầu và mức to nhỏ theo thời gian
const { spawn } = require('child_process');
const fs = require('fs');
const Dung = require('../renderer/js/dung-core');

const RATE = 8000;
const MAX_SEC = 3 * 3600;
let live = null;

function readSound(bin, file) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ['-v', 'error', '-nostdin', '-i', file, '-map', '0:a:0', '-t', String(MAX_SEC), '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], { windowsHide: true });
    if (live) live.add(p);
    const list = [];
    p.stdout.on('data', (d) => list.push(d));
    p.stderr.resume();
    p.on('error', reject);
    p.on('close', () => {
      const b = Buffer.concat(list);
      const n = Math.floor(b.length / 2);
      if (n < RATE) return reject(new Error('NO_SOUND'));
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = b.readInt16LE(i * 2) / 32768;
      resolve(out);
    });
  });
}
// files: đường dẫn, máy đầu làm chuẩn. at[i]: giây trong tệp i ứng với giây 0 của máy đầu
async function sync(bin, files) {
  if (!Array.isArray(files) || files.length < 2 || files.length > 9) throw new Error('Chọn từ 2 đến 9 video');
  for (const f of files) if (typeof f !== 'string' || !fs.existsSync(f)) throw new Error('Không tìm thấy tệp video');
  live = new Set();
  try {
    const out = [];
    let ref = null;
    for (const [i, f] of files.entries()) {
      let x;
      try { x = await readSound(bin, f); } catch (err) { throw new Error(err.message === 'NO_SOUND' ? `Video thứ ${i + 1} không có tiếng để khớp` : err.message); }
      if (!i) ref = x;
      const o = i ? Dung.offsetOf(ref, x, RATE) : { sec: 0, ok: true };
      const env = Dung.envelope(x, RATE, 10);
      out.push({ at: -o.sec, ok: o.ok, levels: Array.from(env, (v) => Math.round(v * 100) / 10), seconds: x.length / RATE });
    }
    return { ok: true, step: 0.1, cams: out };
  } finally { live = null; }
}
module.exports = { sync };
