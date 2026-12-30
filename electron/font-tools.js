// Phông của người dùng: kiểm tra đủ dấu tiếng Việt, đổi tên họ phông trên bản sao để FFmpeg và khung xem trước nhận đúng một tệp
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const VIET = [...new Set(`ĂăÂâĐđÊêÔôƠơƯư${'aăâeêioôơuưyAĂÂEÊIOÔƠUƯY'.split('').flatMap((b) => ['\u0300', '\u0301', '\u0303', '\u0309', '\u0323'].map((m) => (b + m).normalize('NFC'))).join('')}`)];
const LATIN = 'ABCDEFGHIKLMNOPQRSTUVXYabcdeghiklmnopqrstuvxy'.split('');
const MAX_BYTES = 60 * 1024 * 1024;

function tablesOf(buf) {
  const tag = buf.length > 12 ? buf.readUInt32BE(0) : 0;
  if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return null;
  const t = {};
  for (let i = 0, n = buf.readUInt16BE(4); i < n; i++) {
    const o = 12 + i * 16;
    const offset = buf.readUInt32BE(o + 8);
    const length = buf.readUInt32BE(o + 12);
    if (offset + length > buf.length) return null;
    t[buf.toString('latin1', o, o + 4)] = buf.subarray(offset, offset + length);
  }
  return t.cmap && t.head && t.name && t.maxp ? t : null;
}

function cmapOf(c) {
  let best = null;
  for (let i = 0, n = c.readUInt16BE(2); i < n; i++) {
    const [pid, eid, off] = [c.readUInt16BE(4 + i * 8), c.readUInt16BE(6 + i * 8), c.readUInt32BE(8 + i * 8)];
    const fmt = c.readUInt16BE(off);
    const rank = (fmt === 12 ? 3 : (fmt === 4 ? 2 : 0)) * (pid === 3 && eid === 0 ? 0.1 : 1);
    if ((pid === 0 || pid === 3) && rank > 0 && (!best || rank > best.rank)) best = { fmt, off, rank };
  }
  if (!best) return () => 0;
  const { fmt, off } = best;
  if (fmt === 12) {
    const n = c.readUInt32BE(off + 12);
    return (cp) => { for (let i = 0; i < n; i++) { const o = off + 16 + i * 12; const s = c.readUInt32BE(o); if (cp >= s && cp <= c.readUInt32BE(o + 4)) return c.readUInt32BE(o + 8) + cp - s; } return 0; };
  }
  const seg = c.readUInt16BE(off + 6) / 2;
  const at = (k, i) => off + 14 + k * seg * 2 + (k ? 2 : 0) + i * 2;
  return (cp) => {
    for (let i = 0; i < seg; i++) {
      if (c.readUInt16BE(at(0, i)) < cp) continue;
      const start = c.readUInt16BE(at(1, i));
      if (start > cp) return 0;
      const delta = c.readUInt16BE(at(2, i));
      const ro = c.readUInt16BE(at(3, i));
      if (!ro) return (cp + delta) & 0xffff;
      const o = at(3, i) + ro + (cp - start) * 2;
      const g = o + 2 <= c.length ? c.readUInt16BE(o) : 0;
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
}

// Trả về hàm cho biết một nét chữ có rỗng hay không
function emptinessOf(t) {
  if (t.glyf && t.loca) {
    const long = t.head.readUInt16BE(50) === 1;
    const at = (g) => (long ? t.loca.readUInt32BE(g * 4) : t.loca.readUInt16BE(g * 2) * 2);
    return (g) => (g + 2) * (long ? 4 : 2) > t.loca.length || at(g) === at(g + 1);
  }
  const c = t['CFF '];
  if (!c) return () => false;
  const index = (o) => {
    const n = c.readUInt16BE(o);
    if (!n) return { n, end: o + 2 };
    const sz = c[o + 2];
    const pos = (i) => c.readUIntBE(o + 3 + i * sz, sz) + o + 2 + (n + 1) * sz;
    return { n, pos, end: pos(n) };
  };
  const top = index(index(c[2]).end);
  let chars = 0;
  const st = [];
  for (let p = top.pos(0); p < top.pos(1);) {
    const b = c[p++];
    if (b === 28) { st.push(c.readInt16BE(p)); p += 2; } else if (b === 29) { st.push(c.readInt32BE(p)); p += 4; } else if (b === 30) { while ((c[p] & 15) !== 15 && c[p] >> 4 !== 15) p++; p++; st.push(0); } else if (b >= 32 && b <= 246) st.push(b - 139); else if (b >= 247 && b <= 250) st.push((b - 247) * 256 + c[p++] + 108); else if (b >= 251 && b <= 254) st.push(-(b - 251) * 256 - c[p++] - 108); else { if (b === 12) p++; else if (b === 17) chars = st[st.length - 1]; st.length = 0; }
  }
  if (!chars) return () => false;
  const list = index(chars);
  // Nét chữ rỗng chỉ có số bề rộng và lệnh kết thúc; gọi hàm con vẫn là có nét
  return (g) => {
    if (g >= list.n) return true;
    let p = list.pos(g);
    const end = list.pos(g + 1);
    if (end - p > 12) return false;
    while (p < end) { const b = c[p++]; if (b === 28) p += 2; else if (b === 255) p += 4; else if (b >= 247) p += 1; else if (b < 32 && b !== 14) return false; }
    return true;
  };
}

function missingOf(t) {
  const gid = cmapOf(t.cmap);
  const empty = emptinessOf(t);
  const bad = (ch) => { const g = gid(ch.codePointAt(0)); return !g || empty(g); };
  return [...LATIN, ...VIET].filter((ch) => {
    if (bad(ch)) return true;
    const base = ch.normalize('NFD')[0];
    return base !== ch && gid(ch.codePointAt(0)) === gid(base.codePointAt(0));
  });
}

function nameOf(t, id) {
  const b = t.name;
  const base = b.readUInt16BE(4);
  let hit = '';
  for (let i = 0, n = b.readUInt16BE(2); i < n; i++) {
    const o = 6 + i * 12;
    if (b.readUInt16BE(o + 6) !== id) continue;
    const pid = b.readUInt16BE(o);
    const at = base + b.readUInt16BE(o + 10);
    const raw = b.subarray(at, at + b.readUInt16BE(o + 8));
    if (pid === 1) { if (!hit) hit = raw.toString('latin1'); } else { hit = Buffer.from(raw.subarray(0, raw.length & ~1)).swap16().toString('utf16le'); if (b.readUInt16BE(o + 4) === 0x409) break; }
  }
  return hit.replace(/[\u0000-\u001f<>"'`\\]/g, '').trim().slice(0, 60);
}

function ratioOf(t) {
  const upm = t.head.readUInt16BE(18) || 1000;
  const o = t['OS/2'];
  const v = o && o.length >= 78 ? (o.readUInt16BE(74) + o.readUInt16BE(76)) / upm : (t.hhea ? (t.hhea.readInt16BE(4) - t.hhea.readInt16BE(6)) / upm : 1.2);
  return Number((v > 0.5 && v < 5 ? v : 1.2).toFixed(4));
}

// Dựng lại tệp với bảng tên mới; bỏ các bảng biến thể để hai bên cùng dùng một độ đậm
function rebuild(buf, t, face) {
  const ps = face.replace(/ /g, '');
  const rec = [[1, face], [2, 'Regular'], [3, ps], [4, face], [6, ps]].map(([id, s]) => [id, Buffer.from(s, 'utf16le').swap16()]);
  const name = Buffer.alloc(6 + rec.length * 12);
  name.writeUInt16BE(rec.length, 2);
  name.writeUInt16BE(name.length, 4);
  let off = 0;
  rec.forEach(([id, d], i) => { [3, 1, 0x409, id, d.length, off].forEach((v, k) => name.writeUInt16BE(v, 6 + i * 12 + k * 2)); off += d.length; });
  const all = { ...t, name: Buffer.concat([name, ...rec.map((r) => r[1])]) };
  ['fvar', 'gvar', 'avar', 'HVAR', 'VVAR', 'MVAR', 'STAT', 'cvar', 'DSIG'].forEach((k) => delete all[k]);
  if (all['OS/2']) { all['OS/2'] = Buffer.from(all['OS/2']); all['OS/2'].writeUInt16BE(400, 4); all['OS/2'].writeUInt16BE((all['OS/2'].readUInt16BE(62) & ~0x21) | 0x40, 62); }
  all.head = Buffer.from(all.head);
  all.head.writeUInt16BE(0, 44);
  all.head.writeUInt32BE(0, 8);
  const tags = Object.keys(all).sort();
  const n = tags.length;
  const pow = 2 ** Math.floor(Math.log2(n));
  const head = Buffer.alloc(12 + n * 16);
  buf.copy(head, 0, 0, 4);
  [n, pow * 16, Math.log2(pow), n * 16 - pow * 16].forEach((v, i) => head.writeUInt16BE(v, 4 + i * 2));
  const sum = (b) => { let s = 0; for (let i = 0; i + 4 <= b.length; i += 4) s = (s + b.readUInt32BE(i)) >>> 0; return s; };
  const parts = [head];
  let pos = head.length;
  tags.forEach((k, i) => {
    const d = Buffer.concat([all[k], Buffer.alloc((4 - (all[k].length % 4)) % 4)]);
    head.write(k, 12 + i * 16, 'latin1');
    [sum(d), pos, all[k].length].forEach((v, j) => head.writeUInt32BE(v, 16 + i * 16 + j * 4));
    parts.push(d);
    pos += d.length;
  });
  const out = Buffer.concat(parts);
  const hi = tags.indexOf('head');
  out.writeUInt32BE((0xb1b0afba - sum(out)) >>> 0, head.readUInt32BE(20 + hi * 16) + 8);
  return out;
}

// Lấy các tệp phông nằm trong một gói zip
function unzipFonts(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Tệp zip bị hỏng');
  const out = [];
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0, n = buf.readUInt16LE(e + 10); i < n && p + 46 <= buf.length; i++) {
    const [method, size, full, nl, xl, cl, at] = [buf.readUInt16LE(p + 10), buf.readUInt32LE(p + 20), buf.readUInt32LE(p + 24), buf.readUInt16LE(p + 28), buf.readUInt16LE(p + 30), buf.readUInt16LE(p + 32), buf.readUInt32LE(p + 42)];
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    p += 46 + nl + xl + cl;
    if (!/\.(ttf|otf)$/i.test(name) || /(^|\/)(\._|__MACOSX)/.test(name) || full > MAX_BYTES) continue;
    const s = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    const raw = buf.subarray(s, s + size);
    try { out.push({ name: path.posix.basename(name), data: method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: MAX_BYTES }) : Buffer.from(raw) }); } catch (_) { /* mục hỏng thì bỏ qua */ }
  }
  return out;
}

const indexFile = (dir) => path.join(dir, 'danh-sach.json');
function list(dir) {
  try { return JSON.parse(fs.readFileSync(indexFile(dir), 'utf8')).filter((f) => /^CapSub U[0-9a-f]{8}$/.test(f.face) && fs.existsSync(path.join(dir, path.basename(f.file)))).map((f) => ({ ...f, path: path.join(dir, path.basename(f.file)) })); } catch (_) { return []; }
}
const store = (dir, l) => fs.writeFileSync(indexFile(dir), JSON.stringify(l.map(({ path: _p, ...f }) => f)));

function importFiles(files, dir, taken = []) {
  fs.mkdirSync(dir, { recursive: true });
  const have = list(dir);
  const added = [];
  const failed = [];
  const one = (name, buf) => {
    let t = null;
    try { t = tablesOf(buf); } catch (_) { /* báo ở dưới */ }
    if (!t) return failed.push({ name, why: 'không đọc được' });
    try {
      const miss = missingOf(t);
      if (miss.length) return failed.push({ name, why: `thiếu ${miss.length} chữ có dấu` });
      const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
      const face = `CapSub U${hash}`;
      const old = have.find((f) => f.face === face);
      if (old) return added.push(old);
      let id = nameOf(t, 4) || path.parse(name).name;
      const used = new Set([...taken, ...have.map((f) => f.name)]);
      for (let i = 2, b = id; used.has(id); i++) id = `${b} ${i}`;
      const file = `${hash}.${t['CFF '] ? 'otf' : 'ttf'}`;
      fs.writeFileSync(path.join(dir, file), rebuild(buf, t, face));
      const f = { name: id, face, file, ratio: ratioOf(t), path: path.join(dir, file) };
      have.push(f);
      return added.push(f);
    } catch (_) { return failed.push({ name, why: 'không đọc được' }); }
  };
  for (const f of files) {
    try {
      if (fs.statSync(f).size > 600 * 1024 * 1024) { failed.push({ name: path.basename(f), why: 'quá lớn' }); continue; }
      const buf = fs.readFileSync(f);
      if (/\.zip$/i.test(f)) unzipFonts(buf).forEach((x) => one(x.name, x.data)); else one(path.basename(f), buf);
    } catch (_) { failed.push({ name: path.basename(f), why: 'không đọc được' }); }
  }
  store(dir, have);
  return { ok: true, added, failed, fonts: have };
}

// Ghi nhận phông vừa tải từ kho riêng; tệp hỏng hoặc sai tên thì bỏ
function add(f, dir) {
  const file = path.join(dir, f.file);
  const t = tablesOf(fs.readFileSync(file));
  if (!t || nameOf(t, 1) !== f.face) { fs.rmSync(file, { force: true }); throw new Error('Tệp phông tải về bị hỏng'); }
  store(dir, [...list(dir).filter((x) => x.face !== f.face), f]);
  return list(dir);
}

function remove(face, dir) {
  const l = list(dir);
  const f = l.find((x) => x.face === face);
  if (!f) return l;
  fs.rmSync(f.path, { force: true });
  const rest = l.filter((x) => x !== f);
  store(dir, rest);
  return rest;
}

// Gom phông đóng gói sẵn và phông tải thêm mà video dùng vào một thư mục cho FFmpeg
function exportDir(bundled, extra, tmp) {
  const files = (extra || []).filter((f) => f && /\.(ttf|otf)$/i.test(f.path || '') && fs.existsSync(f.path));
  if (!files.length) return bundled;
  const key = crypto.createHash('sha1').update(JSON.stringify(files.map((f) => [f.path, fs.statSync(f.path).size]).sort())).digest('hex').slice(0, 12);
  const dir = path.join(tmp, `framelab-phong-${key}`);
  fs.mkdirSync(dir, { recursive: true });
  const put = (src) => { const to = path.join(dir, path.basename(src)); const data = fs.readFileSync(src); if (!fs.existsSync(to) || fs.statSync(to).size !== data.length) fs.writeFileSync(to, data); };
  fs.readdirSync(bundled).filter((f) => /\.(ttf|otf)$/i.test(f)).forEach((f) => put(path.join(bundled, f)));
  files.forEach((f) => put(f.path));
  return dir;
}

module.exports = { VIET, tablesOf, missingOf, nameOf, ratioOf, rebuild, unzipFonts, list, importFiles, add, remove, exportDir };
