// Ba việc với cả dự án: nối lại tệp bị mất, đóng gói thành một tệp mang sang máy khác, giữ các bản trước để khôi phục
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { mapText, projectFile, isProject } = require('./data-home');

const baseOf = (p) => String(p || '').split(/[\\/]/).pop();
const plain = (n) => baseOf(n).normalize('NFC').toLowerCase();
const isAbs = (s) => /^([a-z]:[\\/]|\\\\|\/)/i.test(s) && s.length < 1200 && !/^\/\//.test(s);
const sizeOf = (p) => { try { const s = fs.statSync(p); return s.isFile() ? s.size : -1; } catch (_) { return -1; } };
// Đường dẫn chỉ nằm trong các khóa filePath, proxyPath, lutPath...; chữ người dùng gõ không bị nhầm thành đường dẫn
function eachPath(v, fn) {
  if (Array.isArray(v)) v.forEach((x) => eachPath(x, fn));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (typeof x === 'string') { if (/path$/i.test(k) && isAbs(x)) fn(x, k, v); } else eachPath(x, fn); }
}

// ===== NỐI LẠI TỆP =====
const sizes = new Map(); // tệp vừa mất trong lần mở này vẫn nhớ được cỡ
// Ghi cỡ tệp vào dự án lúc lưu, sau này tệp bị dời thì nhận lại đúng tệp
function stamp(data) {
  for (const m of data.mediaLibrary || []) {
    if (!m || !m.filePath) continue;
    const n = sizeOf(m.filePath);
    if (n >= 0) sizes.set(m.filePath, n);
    if (sizes.has(m.filePath)) m.size = sizes.get(m.filePath);
  }
  return data;
}
// Trả [{ path, name, size, duration, width, height, type }] cho mọi tệp dự án cần mà không còn
function lost(data) {
  const need = new Map();
  const info = new Map((data.mediaLibrary || []).map((m) => [m.filePath, m]));
  eachPath([data.mediaLibrary || [], data.clips || []], (p, k, at) => {
    if (/^proxy/i.test(k) || need.has(p) || sizeOf(p) >= 0) return;
    const m = info.get(p) || (k === 'filePath' ? { type: at.type, duration: at.sourceDuration } : {});
    need.set(p, { path: p, name: plain(p), type: m.type || '', size: Number(m.size) || 0, duration: Number(m.duration) || 0, width: Number(m.width) || 0, height: Number(m.height) || 0 });
  });
  return [...need.values()];
}
async function scan(roots, names, stopped = () => false) {
  const found = new Map();
  const queue = roots.filter(Boolean).map((r) => [r, 0]);
  const seen = new Set();
  let count = 0;
  while (queue.length && count < 400000 && !stopped()) {
    const [dir, deep] = queue.shift();
    if (seen.has(dir)) continue;
    seen.add(dir);
    for (const e of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      count += 1;
      if (e.isDirectory()) { if (deep < 14 && !/^(node_modules|\$recycle\.bin|system volume information|\.git|commands|done|results)$/i.test(e.name)) queue.push([path.join(dir, e.name), deep + 1]); continue; }
      const n = plain(e.name);
      if (!e.isFile() || !names.has(n)) continue;
      const f = path.join(dir, e.name);
      if (!found.has(n)) found.set(n, []);
      found.get(n).push({ path: f, size: sizeOf(f) });
    }
  }
  return found;
}
// Trùng tên và trùng cỡ là đúng tệp; chưa biết cỡ hoặc tệp đã nén lại thì so thời lượng, khung hình
async function same(want, file, only, probe) {
  if (file.size < 0) return false;
  if (want.size && want.size === file.size) return true;
  if (!['video', 'audio', 'image'].includes(want.type)) return only && !want.size;
  const p = await probe(file.path).catch(() => null);
  if (!p) return false;
  if (want.type === 'image') return !want.size && (p.width === want.width && p.height === want.height || (only && want.width === 1080 && want.height === 1920));
  return want.duration > 0 && Math.abs(Number(p.duration) - want.duration) < (want.size ? 0.06 : 0.2);
}
async function relink(data, roots, probe) {
  const need = lost(data);
  const map = {};
  if (need.length) {
    const found = await scan(roots, new Set(need.map((x) => x.name)));
    for (const w of need) {
      const list = (found.get(w.name) || []).sort((a, b) => (b.size === w.size) - (a.size === w.size));
      for (const f of list) if (await same(w, f, list.length === 1, probe)) { map[w.path] = f.path; break; }
    }
  }
  return { map, left: need.filter((x) => !map[x.path]).map((x) => x.path) };
}

// ===== ĐÓNG GÓI =====
// [FRAMELABZ1\n][dữ liệu từng tệp nối nhau][mục lục JSON][cỡ mục lục 8 byte][FRAMELABZ1\n]. Đọc và ghi theo luồng nên tệp lớn không chiếm bộ nhớ
const MAGIC = Buffer.from('FRAMELABZ1\n');
const NAME = /^(tep|phong)\/[^/\\:*?"<>|\u0000-\u001f]{1,160}$/;
const cleanName = (n) => baseOf(n).normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/[. ]+$/, '') || 'tep';
const shortName = (n) => { const { name, ext } = path.parse(cleanName(n)); return name.slice(0, 80) + ext.slice(0, 12); };
const halt = (stopped) => { if (stopped()) throw Object.assign(new Error('Đã dừng'), { stopped: true }); };

// Clip của các bản dựng khác nằm trong project.variants
const sides = (d) => (((d && d.project) || {}).variants || []).map((v) => (v && v.clips) || []);
function usedOnly(data) {
  const ids = new Set();
  const files = new Set();
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v.mediaId) ids.add(v.mediaId); Object.values(v).forEach(walk); } };
  const all = [data.clips || [], sides(data)];
  walk(all);
  eachPath(all, (p) => files.add(p));
  return { ...data, mediaLibrary: (data.mediaLibrary || []).filter((m) => ids.has(m.id) || files.has(m.filePath)) };
}
async function copy(from, to, opt, onBytes, stopped) {
  const hash = crypto.createHash('sha1');
  let n = 0;
  for await (const c of fs.createReadStream(from, { highWaterMark: 1 << 20, ...opt })) {
    halt(stopped);
    hash.update(c); n += c.length;
    if (!to.write(c)) await new Promise((ok, no) => { const done = (e) => { to.off('drain', done); to.off('error', done); if (e) no(e); else ok(); }; to.once('drain', done); to.once('error', done); });
    onBytes(c.length);
  }
  return { sha: hash.digest('hex'), size: n };
}
const ended = (w) => new Promise((ok, no) => { w.once('error', no); w.end(ok); });
const opened = (w) => new Promise((ok, no) => { w.once('open', ok); w.once('error', no); });

async function pack({ data, out, fonts = [], version = '' }, onProgress = () => {}, stopped = () => false) {
  const src = usedOnly(JSON.parse(JSON.stringify(data)));
  const names = new Map();
  let gone = 0;
  const seen = new Set();
  eachPath([src.mediaLibrary, src.clips, sides(src)], (p, k) => {
    if (seen.has(p)) return;
    seen.add(p);
    if (sizeOf(p) >= 0) names.set(p, `tep/${String(names.size + 1).padStart(4, '0')} ${shortName(p)}`); else if (!/^proxy/i.test(k)) gone += 1;
  });
  const text = JSON.stringify([src.clips, src.mediaLibrary, sides(src)]);
  const mine = fonts.filter((f) => f.path && sizeOf(f.path) > 0 && [f.name, f.face].some((n) => n && text.includes(JSON.stringify(n))));
  const list = [...[...names].map(([from, name]) => ({ from, name })), ...mine.map((f) => ({ from: f.path, name: `phong/${path.basename(f.file)}` }))].map((x) => ({ ...x, size: sizeOf(x.from) }));
  const total = list.reduce((s, x) => s + x.size, 0) || 1;
  const swap = (s) => (names.has(s) ? `@${names.get(s)}` : /^file:/i.test(s) || /^blob:/i.test(s) ? '' : s);
  const project = { ...src, project: { ...(src.project || {}), ...((src.project || {}).variants ? { variants: mapText(src.project.variants, swap) } : {}), path: '' }, clips: mapText(src.clips, swap), mediaLibrary: mapText(src.mediaLibrary, swap) };
  const tmp = `${out}.part`;
  const w = fs.createWriteStream(tmp);
  try {
    await opened(w);
    w.write(MAGIC);
    const files = [];
    let done = 0;
    for (const x of list) {
      const got = await copy(x.from, w, {}, (n) => { done += n; onProgress(Math.min(99, Math.floor((done / total) * 100))); }, stopped);
      if (got.size !== x.size) throw new Error(`Tệp "${baseOf(x.from)}" đang thay đổi, thử lại`);
      files.push({ name: x.name, size: got.size, sha: got.sha });
    }
    const index = Buffer.from(JSON.stringify({ v: 1, app: version, files, fonts: mine.map(({ name, face, file, ratio, cat }) => ({ name, face, file: path.basename(file), ratio, cat })), project }));
    const tail = Buffer.alloc(8);
    tail.writeBigUInt64LE(BigInt(index.length));
    w.write(index); w.write(tail); w.write(MAGIC);
    await ended(w);
    await fs.promises.rename(tmp, out);
    return { ok: true, filePath: out, files: files.length, gone, size: sizeOf(out) };
  } catch (err) {
    w.destroy();
    await new Promise((r) => { if (w.closed) r(); else w.once('close', r); });
    await fs.promises.rm(tmp, { force: true }).catch(() => {});
    throw err;
  }
}

async function readIndex(file) {
  const bad = () => new Error('Tệp này không phải dự án đóng gói của FrameLab hoặc đã hỏng');
  const h = await fs.promises.open(file, 'r');
  try {
    const { size } = await h.stat();
    const edge = MAGIC.length;
    if (size < edge * 2 + 10) throw bad();
    const head = Buffer.alloc(edge);
    const foot = Buffer.alloc(edge + 8);
    await h.read(head, 0, edge, 0);
    await h.read(foot, 0, edge + 8, size - edge - 8);
    const len = Number(foot.readBigUInt64LE(0));
    if (!head.equals(MAGIC) || !foot.subarray(8).equals(MAGIC) || len < 2 || len > 256 * 1024 * 1024 || len > size - edge * 2 - 8) throw bad();
    const buf = Buffer.alloc(len);
    await h.read(buf, 0, len, size - edge - 8 - len);
    let ix;
    try { ix = JSON.parse(buf.toString('utf8')); } catch (_) { throw bad(); }
    const files = Array.isArray(ix.files) ? ix.files : [];
    // Tên lạ có thể ghi đè tệp ngoài thư mục dự án nên từ chối cả gói
    let at = edge;
    const names = new Set();
    for (const f of files) {
      if (!f || typeof f.name !== 'string' || !NAME.test(f.name) || /[. ]$/.test(f.name) || /^[^/]*\/\.+$/.test(f.name) || names.has(f.name.toLowerCase()) || !Number.isSafeInteger(f.size) || f.size < 0) throw bad();
      names.add(f.name.toLowerCase());
      f.at = at; at += f.size;
    }
    if (at !== size - edge - 8 - len || !ix.project || typeof ix.project !== 'object') throw bad();
    return { files, fonts: Array.isArray(ix.fonts) ? ix.fonts : [], project: ix.project };
  } finally { await h.close(); }
}

// Mở gói: chép ra thư mục tạm, đủ và đúng mã băm mới đổi tên thành dự án thật
async function unpack({ file, projects, addFont = () => {} }, onProgress = () => {}, stopped = () => false) {
  const ix = await readIndex(file);
  const base = shortName(String((ix.project.project && ix.project.project.name) || path.parse(file).name).replace(/[\\/]/g, '_')).replace(/^[._]+/, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '$1_') || 'Du-an';
  await fs.promises.mkdir(projects, { recursive: true });
  const tmp = await fs.promises.mkdtemp(path.join(projects, '_mo-goi-'));
  try {
    const total = ix.files.reduce((s, f) => s + f.size, 0) || 1;
    let done = 0;
    for (const f of ix.files) {
      const [kind, name] = f.name.split('/');
      const to = path.join(tmp, kind === 'tep' ? 'Tep' : '_phong', name);
      await fs.promises.mkdir(path.dirname(to), { recursive: true });
      const w = fs.createWriteStream(to, { flags: 'wx' });
      await opened(w);
      const got = f.size ? await copy(file, w, { start: f.at, end: f.at + f.size - 1 }, (n) => { done += n; onProgress(Math.min(99, Math.floor((done / total) * 100))); }, stopped).catch((e) => { w.destroy(); throw e; }) : { sha: f.sha, size: 0 };
      await ended(w);
      if (got.sha !== f.sha || got.size !== f.size) throw new Error('Gói bị hỏng, hãy chép lại tệp');
    }
    halt(stopped);
    let name = base;
    for (let i = 2; fs.existsSync(path.join(projects, name)); i++) name = `${base} (${i})`;
    const dir = path.join(projects, name);
    const has = new Set(ix.files.map((f) => f.name));
    const swap = (s) => (s.startsWith('@tep/') && has.has(s.slice(1)) ? path.join(dir, 'Tep', s.slice(5)) : s);
    const data = { ...ix.project, project: { ...(ix.project.project || {}), ...((ix.project.project || {}).variants ? { variants: mapText(ix.project.project.variants, swap) } : {}), name, path: dir }, clips: mapText(ix.project.clips || [], swap), mediaLibrary: mapText(ix.project.mediaLibrary || [], swap), updatedAt: Date.now() };
    for (const f of ix.fonts) {
      if (!f || !/^CapSub U[0-9a-f]{8}$/.test(f.face) || !/^[0-9a-f]{8}\.(ttf|otf)$/.test(f.file) || !has.has(`phong/${f.file}`)) continue;
      try { addFont(path.join(tmp, '_phong', f.file), { name: String(f.name || '').slice(0, 60), face: f.face, file: f.file, ratio: Number(f.ratio) || 1.2, ...(f.cat ? { cat: String(f.cat).slice(0, 40) } : {}) }); } catch (_) { /* thiếu một phông vẫn mở được dự án */ }
    }
    await fs.promises.rm(path.join(tmp, '_phong'), { recursive: true, force: true });
    await fs.promises.writeFile(path.join(tmp, 'project.framelab'), JSON.stringify(data, null, 2));
    // Trình diệt virus của Windows có thể đang quét tệp vừa chép
    for (let i = 0; ; i++) { try { await fs.promises.rename(tmp, dir); break; } catch (err) { if (i >= 20 || !/^(EPERM|EBUSY|EACCES)$/.test(err.code)) throw err; await new Promise((r) => setTimeout(r, 250)); } }
    return { ok: true, filePath: path.join(dir, 'project.framelab'), data };
  } catch (err) {
    await fs.promises.rm(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
    throw err;
  }
}

// ===== CÁC BẢN TRƯỚC =====
const KEEP = 20;      // số bản gần nhất
const KEEP_DAYS = 10; // cộng thêm mỗi ngày một bản cũ hơn
const GAP = 5 * 60 * 1000;
const PROJECTS = 100;
const digest = (d) => { const { path: _p, ...project } = d.project || {}; return crypto.createHash('sha1').update(JSON.stringify([project, d.clips || [], (d.mediaLibrary || []).map((m) => [m.id, m.filePath, m.name])])).digest('hex').slice(0, 12); };
const historyDir = (root, file, home) => {
  const rel = path.relative(home, path.dirname(file)).replace(/\\/g, '/').toLowerCase();
  return path.join(root, `${shortName(path.basename(path.dirname(file)))}_${crypto.createHash('sha1').update(rel).digest('hex').slice(0, 8)}`);
};
const SNAP = /^(\d{13})_([0-9a-f]{12})\.framelab$/;
const snaps = (dir) => { try { return fs.readdirSync(dir).map((n) => SNAP.exec(n)).filter(Boolean).map((m) => ({ id: m[0], at: Number(m[1]), sum: m[2] })).sort((a, b) => b.at - a.at); } catch (_) { return []; } };
function prune(dir) {
  const days = new Set();
  snaps(dir).forEach((s, i) => {
    if (i < KEEP) return;
    const day = new Date(s.at).toDateString();
    if (!days.has(day) && days.size < KEEP_DAYS) { days.add(day); return; }
    fs.rmSync(path.join(dir, s.id), { force: true });
  });
}
const started = new Set(); // dự án đã lưu ít nhất một lần từ lúc mở app
// Gọi ngay trước khi ghi đè tệp dự án: cất bản đang nằm trên đĩa. force: cất ngay, không đợi đủ 5 phút
function keep(root, file, home, { force = false, next = null, now = Date.now() } = {}) {
  let raw;
  let data;
  try { raw = fs.readFileSync(file, 'utf8'); data = JSON.parse(raw); } catch (_) { return false; }
  const dir = historyDir(root, file, home);
  const last = snaps(dir)[0];
  const sum = digest(data);
  const first = !started.has(file);
  if (!force && next && digest(next) === sum) return false; // lần lưu này không đổi gì
  started.add(file);
  if (!force && !first && last && now - last.at < GAP) return false;
  if ((last && last.sum === sum) || !(data.clips || []).length) return false;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${now}_${sum}.framelab`), raw);
  prune(dir);
  try {
    const all = fs.readdirSync(root).map((n) => [n, fs.statSync(path.join(root, n)).mtimeMs]).sort((a, b) => b[1] - a[1]);
    all.slice(PROJECTS).forEach(([n]) => fs.rmSync(path.join(root, n), { recursive: true, force: true }));
  } catch (_) { /* dọn sau */ }
  return true;
}
function versions(root, file, home) {
  const dir = historyDir(root, file, home);
  return snaps(dir).map((s) => {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(dir, s.id), 'utf8'));
      const clips = Array.isArray(d.clips) ? d.clips : [];
      return { id: s.id, at: Number(d.updatedAt) || s.at, clips: clips.length, duration: clips.reduce((e, c) => Math.max(e, (Number(c.start) || 0) + (Number(c.duration) || 0)), 0), cover: d.coverDataUrl || '' };
    } catch (_) { return null; }
  }).filter(Boolean);
}
// Đọc một bản trước; bản đang dùng được cất lại trước nên khôi phục nhầm vẫn quay về được
function restore(root, file, home, id) {
  if (!SNAP.test(id)) throw new Error('Không có bản này');
  const raw = fs.readFileSync(path.join(historyDir(root, file, home), id), 'utf8');
  keep(root, file, home, { force: true });
  return JSON.parse(raw);
}

module.exports = { stamp, lost, relink, pack, unpack, readIndex, keep, versions, restore, historyDir, digest, MAGIC, KEEP, KEEP_DAYS, projectFile, isProject };
