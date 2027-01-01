// Đọc và ghi tệp nén .zip gọn nhẹ (dùng cho .pptx)
const zlib = require('zlib');

function read(b, keep) {
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Tệp bị hỏng hoặc có mật khẩu');
  let p = b.readUInt32LE(e + 16);
  const out = new Map();
  let total = 0;
  for (let i = b.readUInt16LE(e + 10); i > 0; i--) {
    const method = b.readUInt16LE(p + 10);
    const size = b.readUInt32LE(p + 20);
    const name = b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28)).replace(/\\/g, '/');
    const at = b.readUInt32LE(p + 42);
    p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    if (name.endsWith('/') || (keep && !keep.test(name))) continue;
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    const raw = b.subarray(from, from + size);
    const data = method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: 64 * 1024 * 1024 }) : Buffer.from(raw);
    total += data.length;
    if (total > 256 * 1024 * 1024) throw new Error('Tệp quá lớn');
    out.set(name, data);
  }
  return out;
}

// files: [[tên, Buffer hoặc chuỗi]]. Ảnh đã nén sẵn thì chép nguyên
function write(files) {
  const body = [];
  const dir = [];
  let at = 0;
  for (const [name, v] of files) {
    const data = Buffer.isBuffer(v) ? v : Buffer.from(v, 'utf8');
    const raw = /\.(png|jpe?g)$/i.test(name);
    const z = raw ? data : zlib.deflateRawSync(data);
    const id = Buffer.from(name, 'utf8');
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(raw ? 0 : 8, 8);
    h.writeUInt16LE(0, 10); h.writeUInt16LE(0x5c21, 12);
    h.writeUInt32LE(zlib.crc32 ? zlib.crc32(data) : crc(data), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(id.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 28); c.writeUInt32LE(at, 42);
    body.push(h, id, z);
    dir.push(c, id);
    at += h.length + id.length + z.length;
  }
  const size = dir.reduce((a, x) => a + x.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, ...dir, end]);
}
let table = null;
function crc(b) {
  if (!table) table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
module.exports = { read, write, crc };
