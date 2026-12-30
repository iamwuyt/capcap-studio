// Motion graphics người dùng tự tải về (.mov, .webm nền trong suốt): giữ tệp gốc để xuất, dựng bản nhẹ để xem trước vì Chromium không đọc được MOV
const fs = require('fs');
const path = require('path');
const color709 = require('./color709');
const crypto = require('crypto');
const { spawn } = require('child_process');

const indexFile = (dir) => path.join(dir, 'danh-sach.json');
const read = (dir) => { try { return JSON.parse(fs.readFileSync(indexFile(dir), 'utf8')); } catch (_) { return []; } };
const store = (dir, l) => fs.writeFileSync(indexFile(dir), JSON.stringify(l));
const full = (dir, x) => ({ ...x, preview: path.join(dir, `${x.id}.webm`), thumb: path.join(dir, `${x.id}.webp`), missing: !fs.existsSync(x.src) });
const list = (dir) => read(dir).filter((x) => /^[0-9a-f]{12}$/.test(x.id) && fs.existsSync(path.join(dir, `${x.id}.webm`))).map((x) => full(dir, x));

const jobs = new Set();
let stop = false;
const run = (bin, args) => new Promise((resolve, reject) => {
  const p = spawn(bin, ['-v', 'error', '-y', ...args], { windowsHide: true });
  let log = '';
  jobs.add(p);
  p.stderr.on('data', (d) => { log = (log + d).slice(-800); });
  p.on('error', reject);
  p.on('close', (c) => { jobs.delete(p); if (c === 0) resolve(); else reject(new Error(log.trim().split('\n').pop() || 'FFmpeg lỗi')); });
});

const titleOf = (f) => { const s = path.parse(f).name.replace(/^piklab-/i, '').replace(/-?(9x16|16x9|1x1)$/i, '').replace(/[-_]+/g, ' ').replace(/[<>"'`]/g, '').trim(); return (s.charAt(0).toUpperCase() + s.slice(1)).slice(0, 60) || 'Motion'; };

async function importFiles(bin, probe, files, dir, onProgress) {
  fs.mkdirSync(dir, { recursive: true });
  stop = false;
  const failed = [];
  let added = 0;
  for (const [i, src] of files.entries()) {
    if (stop) break;
    onProgress({ done: i, total: files.length });
    try {
      const st = fs.statSync(src);
      const id = crypto.createHash('sha1').update(`${path.basename(src)}|${st.size}`).digest('hex').slice(0, 12);
      const out = path.join(dir, `${id}.webm`);
      const info = await probe(src);
      if (!info || !info.hasVideo) throw new Error('không phải video');
      if (!fs.existsSync(out)) {
        const part = path.join(dir, `${id}.part.webm`);
        const dec = info.alphaDecoder ? ['-c:v', info.alphaDecoder] : [];
        await run(bin, [...dec, '-i', src, '-an', '-t', '60', '-vf', `${color709.line(info.color, "scale='min(720,iw)':-2")},${color709.MARK}`, ...color709.TAGS, '-c:v', 'libvpx-vp9', '-pix_fmt', info.hasAlpha ? 'yuva420p' : 'yuv420p', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-b:v', '0', '-crf', '24', '-auto-alt-ref', '0', part]);
        await run(bin, [...dec, '-ss', String(Math.max(0, (info.duration || 1) * 0.55)), '-i', src, '-frames:v', '1', '-vf', 'scale=240:-2', '-c:v', 'libwebp', '-quality', '80', path.join(dir, `${id}.webp`)]);
        fs.renameSync(part, out);
      }
      const rest = read(dir).filter((x) => x.id !== id);
      store(dir, [...rest, { id, name: titleOf(src), src, duration: info.duration, width: info.width, height: info.height, hasAlpha: Boolean(info.hasAlpha), hasAudio: Boolean(info.hasAudio) }]);
      added++;
    } catch (err) { if (!stop) failed.push({ name: path.basename(src), why: err.message }); }
  }
  onProgress({ done: files.length, total: files.length, end: true });
  return { ok: true, added, failed, items: list(dir) };
}
function cancel() { stop = true; jobs.forEach((p) => { try { p.kill(); } catch (_) { /* đã thoát */ } }); }

// Ghi nhận mẫu vừa tải từ kho riêng
function add(item, dir) {
  store(dir, [...read(dir).filter((x) => x.id !== item.id), item]);
  return list(dir);
}

// Xóa bản xem trước và bản gốc do app tự tải; tệp gốc nằm ngoài app của người dùng giữ nguyên
function remove(id, dir) {
  if (!/^[0-9a-f]{12}$/.test(id)) return list(dir);
  store(dir, read(dir).filter((x) => x.id !== id));
  ['mov', 'webm', 'mp4', 'm4v'].forEach((e) => fs.rmSync(path.join(dir, 'goc', `${id}.${e}`), { force: true }));
  ['webm', 'webp'].forEach((e) => fs.rmSync(path.join(dir, `${id}.${e}`), { force: true }));
  return list(dir);
}

module.exports = { list, add, importFiles, cancel, remove };
