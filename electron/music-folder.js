// Nhạc của tôi: quét thư mục nhạc trên máy, chỉ đọc, không chép và không gửi đi đâu.
// Đường dẫn giữ nguyên từng ký tự để Windows mở được; chỉ tên hiển thị mới chuẩn hóa dấu
const fs = require('fs');
const path = require('path');

const EXT = /\.(mp3|m4a|aac|wav|flac|ogg|opus|wma)$/i;
const MAX = 20000;

async function walk(root) {
  const out = [];
  const queue = [root];
  while (queue.length && out.length < MAX) {
    const dir = queue.shift();
    let list = [];
    try { list = await fs.promises.readdir(dir, { withFileTypes: true }); } catch (err) { if (dir === root) throw err; }
    for (const e of list) {
      if (e.name.startsWith('.')) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) queue.push(full);
      else if (e.isFile() && EXT.test(e.name)) out.push(full);
    }
  }
  return out;
}

// M4A ghi thời lượng ở khối mvhd, đọc vài chục byte là đủ, nhanh hơn gọi FFmpeg hàng trăm lần
async function mp4Duration(fh, size) {
  const read = async (pos, n) => { const b = Buffer.alloc(n); const { bytesRead } = await fh.read(b, 0, n, pos); return bytesRead === n ? b : null; };
  const scan = async (from, to, want) => {
    for (let pos = from, guard = 0; pos + 8 <= to && guard < 200; guard++) {
      const h = await read(pos, 8);
      if (!h) return null;
      let len = h.readUInt32BE(0);
      let head = 8;
      if (len === 1) { const x = await read(pos + 8, 8); if (!x) return null; len = Number(x.readBigUInt64BE(0)); head = 16; }
      if (len === 0) len = to - pos;
      if (len < head) return null;
      if (h.toString('latin1', 4, 8) === want) return [pos + head, pos + len];
      pos += len;
    }
    return null;
  };
  const moov = await scan(0, size, 'moov');
  const mvhd = moov && await scan(moov[0], moov[1], 'mvhd');
  const b = mvhd && await read(mvhd[0], 32);
  if (!b) return 0;
  const long = b[0] === 1;
  const scale = b.readUInt32BE(long ? 20 : 12);
  const total = long ? Number(b.readBigUInt64BE(24)) : b.readUInt32BE(16);
  return scale ? total / scale : 0;
}

async function durationOf(file, size, probe) {
  if (/\.(m4a|aac)$/i.test(file)) {
    const fh = await fs.promises.open(file, 'r').catch(() => null);
    if (fh) {
      const d = await mp4Duration(fh, size).catch(() => 0).finally(() => fh.close());
      if (d > 0) return d;
    }
  }
  const info = await probe(file).catch(() => null);
  return info ? Number(info.duration) || 0 : 0;
}

async function scan(root, cacheFile, probe) {
  let old = {};
  try { old = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { /* lần đầu */ }
  const files = await walk(root);
  const cache = {};
  const items = new Array(files.length);
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      const f = files[i];
      const st = await fs.promises.stat(f).catch(() => null);
      if (!st || st.size < 200) continue;
      const stamp = `${st.size}:${Math.round(st.mtimeMs)}`;
      const had = old[f];
      const duration = had && had[0] === stamp ? had[1] : Number((await durationOf(f, st.size, probe)).toFixed(2));
      cache[f] = [stamp, duration];
      if (duration > 0) items[i] = { filePath: f, rel: path.relative(root, f), duration };
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  fs.promises.writeFile(cacheFile, JSON.stringify(cache)).catch(() => {});
  return items.filter(Boolean);
}

module.exports = { scan };
