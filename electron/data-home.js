// Thư mục dữ liệu của FrameLab: tên dễ hiểu, mỗi loại một chỗ. Tự dọn cách xếp cũ và sửa đường dẫn cũ trong dự án.
//   Du-an/  Video-xuat/  Kho-chung/  Tai-nguyen/  He-thong/  connect-bridge/ (chỗ Gemini, Claude, Antigravity nối vào)
const fs = require('fs');
const path = require('path');

const DIRS = {
  projects: 'Du-an', exports: 'Video-xuat', shared: 'Kho-chung', bridge: 'connect-bridge',
  library: 'Tai-nguyen/Thu-vien', online: 'Tai-nguyen/Tai-ve', tools: 'Tai-nguyen/Cong-cu', ext: 'Tai-nguyen/Mo-rong', cache: 'Tai-nguyen/Giong-ghi-am',
  proxy: 'He-thong/Xem-nhe', trash: 'He-thong/Thung-rac', history: 'He-thong/Lich-su', lab: 'He-thong/Phong-AI', draft: 'He-thong/Ban-nhap', know: 'Kho-chung/AI', updates: 'He-thong/Cap-nhat'
};
// Chỗ cũ -> chỗ mới; thư mục con phải đứng trước thư mục mẹ
const MOVES = [
  ['_shared_assets', DIRS.shared], ['_library/online', DIRS.online], ['_library/cong-cu', DIRS.tools], ['_library/mo-rong', DIRS.ext], ['_library', DIRS.library],
  ['_gemini_bridge', DIRS.bridge], ['_media_cache', DIRS.cache], ['_proxy', DIRS.proxy], ['_trash', DIRS.trash], ['_updates', DIRS.updates]
];
const OWN = new Set([...Object.values(DIRS), ...MOVES.map((x) => x[0])].map((x) => x.split('/')[0].toLowerCase()));
const at = (base, rel) => path.join(base, ...rel.split('/'));
const dirsOf = (base) => Object.fromEntries(Object.entries(DIRS).map(([k, rel]) => [k, at(base, rel)]));
const stat = (f) => { try { return fs.lstatSync(f); } catch (_) { return null; } };
// Dự án mới lưu project.framelab, dự án cũ giữ nguyên project.capcap
const PROJECT_FILES = ['project.framelab', 'project.capcap'];
const projectName = (dir) => PROJECT_FILES.find((n) => stat(path.join(dir, n)));
const projectFile = (dir) => path.join(dir, projectName(dir) || PROJECT_FILES[0]);
const isProject = (dir) => Boolean(projectName(dir));
const isDir = (f) => { const s = stat(f); return Boolean(s && s.isDirectory()); };

// Dời cả thư mục; chỗ mới đã có thì gộp từng mục. Tệp đang bị mở hoặc trùng tên thì để nguyên, lần sau thử tiếp
function shift(from, to, log) {
  if (!isDir(from)) return;
  if (!stat(to)) {
    try { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(from, to); log.moved += 1; return; } catch (_) { /* thử từng mục */ }
  }
  let names = [];
  try { fs.mkdirSync(to, { recursive: true }); names = fs.readdirSync(from); } catch (_) { log.left.push(from); return; }
  for (const n of names) {
    const [a, b] = [path.join(from, n), path.join(to, n)];
    if (isDir(a) && isDir(b)) { shift(a, b, log); continue; }
    const [x, y] = [stat(a), stat(b)];
    try {
      if (!y) { fs.renameSync(a, b); log.moved += 1; } else if (x && x.isFile() && y.isFile() && x.size === y.size) fs.rmSync(a, { force: true }); // cùng một tệp đã có ở chỗ mới
      else log.left.push(a);
    } catch (_) { log.left.push(a); }
  }
  try { fs.rmdirSync(from); } catch (_) { /* còn mục chưa dời được */ }
}

const mapText = (v, fn) => (typeof v === 'string' ? fn(v) : Array.isArray(v) ? v.map((x) => mapText(x, fn))
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapText(x, fn)])) : v);
// Thay phần đầu đường dẫn, giữ kiểu gạch chéo của phần còn lại
function swapRoot(s, was, now) {
  const [a, b] = [s, was].map((x) => x.replace(/\\/g, '/').toLowerCase());
  return a === b || a.startsWith(`${b}/`) ? now + s.slice(was.length) : s;
}
const rebase = (v, was, now) => mapText(v, (s) => swapRoot(s, was, now));

// Đổi tên thư mục dữ liệu một lần rồi để lại lối tắt ở chỗ cũ, nhờ vậy Gemini, Claude và đường dẫn cũ vẫn chạy.
// Trả { dir: chỗ dùng trong lần mở này, live: chỗ cũ không còn là thư mục thật, renamed, linked }. Không gộp, không ghi đè
function adopt(was, now, io = fs) {
  if (!isDir(was)) return { dir: now, live: isDir(now), renamed: false, linked: Boolean(stat(was)) };
  const kept = { dir: was, live: false, renamed: false, linked: false };
  if (stat(now)) {
    try { if (!fs.readdirSync(was).length) return { ...kept, dir: now }; fs.rmdirSync(now); } catch (_) { return kept; } // chỗ mới đã có đồ thì để yên cả hai
  }
  try { io.renameSync(was, now); } catch (_) { return kept; }
  let linked = true;
  try { io.symlinkSync(now, was, 'junction'); } catch (_) { linked = false; }
  return { dir: now, live: true, renamed: true, linked };
}

// Cầu nối tên cũ _gemini_bridge: đổi tên giữ nguyên dữ liệu, để lại lối tắt cho AI đã nối từ trước.
// Tệp đang mở nên chưa đổi được thì dời từng mục, phần còn lại lần mở sau dời tiếp
function moveBridge(base, io = fs) {
  const [was, now] = ['_gemini_bridge', DIRS.bridge].map((n) => path.join(base, n));
  const log = { moved: 0, left: [] };
  if (!isDir(was)) return { moved: false, linked: Boolean(stat(was)), left: [] };
  const r = adopt(was, now, io);
  if (r.renamed) return { moved: true, linked: r.linked, left: [] };
  shift(was, now, log);
  let linked = false;
  if (!stat(was)) try { io.symlinkSync(now, was, 'junction'); linked = true; } catch (_) { /* không tạo được lối tắt thì bấm Nối lại */ }
  return { moved: log.moved > 0, linked, left: log.left };
}

// Đổi một đường dẫn cũ sang chỗ mới, chỉ khi tệp cũ không còn và tệp mới có thật
function fixer(base, pairs = []) {
  const root = path.resolve(base).replace(/[\\/]+$/, '');
  const low = root.toLowerCase().replace(/\\/g, '/');
  const least = Math.min(low.length, ...pairs.map(([was]) => was.length));
  const seen = new Map();
  // Thư mục mẹ đã đổi tên từ CapCap: chỗ cũ chỉ còn là lối tắt thì luôn đổi, còn là thư mục thật thì chỉ đổi khi tệp nằm ở chỗ mới
  const olds = pairs.map(([was, now]) => [was, now, !isDir(was)]);
  const one = (s) => {
    if (seen.has(s)) return seen.get(s);
    const key = s;
    for (const [was, now, gone] of olds) { const t = swapRoot(s, was, now); if (t !== s && (gone ? isDir(now) : !fs.existsSync(s) && fs.existsSync(t))) { s = t; break; } }
    let out = s;
    const flat = s.replace(/\\/g, '/');
    if (flat.toLowerCase().startsWith(`${low}/`)) {
      const rel = flat.slice(low.length + 1);
      const relLow = rel.toLowerCase();
      let to = '';
      for (const [a, b] of MOVES) if (relLow === a || relLow.startsWith(`${a}/`)) { to = b + rel.slice(a.length); break; }
      if (!to && !OWN.has(relLow.split('/')[0])) to = `${DIRS.projects}/${rel}`;
      if (to && !fs.existsSync(s) && fs.existsSync(at(root, to))) out = s.slice(0, low.length + 1) + (s.includes('\\') ? to.replace(/\//g, '\\') : to);
    }
    seen.set(key, out);
    return out;
  };
  const text = (s) => {
    if (s.length > 1200 || s.length < least) return s;
    if (/^file:\/\/\//i.test(s)) { try { const p = decodeURIComponent(s.replace(/^file:\/\/\//i, /^file:\/\/\/[a-z]:/i.test(s) ? '' : '/')); const q = one(p); return q === p ? s : encodeURI(`file:///${q.replace(/\\/g, '/').replace(/^\//, '')}`).replace(/#/g, '%23').replace(/\?/g, '%3F'); } catch (_) { return s; } }
    return one(s);
  };
  return (v) => mapText(v, text);
}

// Trả { moved, left, projects }. Không đụng thư mục lạ mà người dùng hay phần mềm khác để trong đây
function tidy(base) {
  const log = { moved: 0, left: [], projects: 0 };
  if (!isDir(base)) return log;
  const old = fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  const homes = old.filter((n) => !OWN.has(n.toLowerCase()) && isProject(path.join(base, n)));
  if (!homes.length && !MOVES.some(([a]) => isDir(at(base, a)))) return log;
  for (const [a, b] of MOVES) shift(at(base, a), at(base, b), log);
  for (const n of homes) {
    const to = at(base, `${DIRS.projects}/${n}`);
    if (stat(to)) { log.left.push(path.join(base, n)); continue; }
    try { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.renameSync(path.join(base, n), to); log.projects += 1; } catch (_) { log.left.push(path.join(base, n)); }
  }
  // Sửa đường dẫn trong mọi dự án, giữ một bản trước khi sửa
  for (const dir of [DIRS.projects, DIRS.trash]) {
    if (!isDir(at(base, dir))) continue;
    for (const n of fs.readdirSync(at(base, dir))) {
      const file = projectFile(path.join(at(base, dir), n));
      if (!stat(file)) continue;
      try {
        const raw = fs.readFileSync(file, 'utf8');
        const data = JSON.parse(raw);
        const next = JSON.stringify(fixer(base)(data), null, 2);
        if (next === JSON.stringify(data, null, 2)) continue;
        const keep = at(base, 'He-thong/Sao-luu');
        fs.mkdirSync(keep, { recursive: true });
        fs.writeFileSync(path.join(keep, `${n}${path.extname(file)}`), raw);
        const s = fs.statSync(file);
        fs.writeFileSync(`${file}.tmp`, next);
        fs.renameSync(`${file}.tmp`, file);
        fs.utimesSync(file, s.atime, s.mtime);
      } catch (_) { /* dự án hỏng thì để nguyên, lúc mở vẫn được sửa đường dẫn */ }
    }
  }
  return log;
}

module.exports = { mapText, DIRS, MOVES, PROJECT_FILES, projectFile, isProject, dirsOf, adopt, moveBridge, rebase, fixer, tidy };
