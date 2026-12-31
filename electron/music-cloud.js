// Nhạc trong kho GitHub riêng tư của người dùng. Bài đưa lên từ app nằm ở phần Releases nên không làm nặng repo và không vướng mức 100 MB;
// bài người dùng tự bỏ vào thư mục nhac/ của repo cũng hiện chung một danh sách.
// GitHub giới hạn số tệp tạo mỗi giờ nên nhiều bài gộp vào một gói; danh mục ghi vị trí từng bài, cần bài nào tải đúng khúc đó
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { cleanRepo, REPO, safeRel } = require('./private-kho');

const TAG = 'nhac-cua-toi';
const FOLDER = 'nhac';
const PACK = 32 * 1024 * 1024;
const MAX_SONG = 500 * 1024 * 1024;
const AUDIO = /\.(mp3|m4a|aac|wav|flac|ogg|opus|wma)$/i;
const PICK = /\.(mp3|m4a|aac|wav|flac|ogg)$/i;
const relKey = (r) => String(r).replace(/\\/g, '/').normalize('NFC');

function send(token, { method = 'GET', url, body = null, headers = {}, accept = 'application/vnd.github+json', onSent = null, stopped = null }, hops = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const own = /^(api|uploads)\.github\.com$/.test(u.hostname);
    if (u.protocol !== 'https:' || hops > 4 || !(own || /(^|\.)githubusercontent\.com$/.test(u.hostname))) return reject(new Error('Địa chỉ không hợp lệ'));
    const h = { 'User-Agent': 'FrameLab-Studio', Accept: accept, ...headers };
    // Mã truy cập chỉ gửi cho GitHub, không kèm khi được chuyển sang máy chủ tệp
    if (own) { h.Authorization = `Bearer ${token}`; h['X-GitHub-Api-Version'] = '2022-11-28'; }
    if (body) h['Content-Length'] = body.length;
    const req = https.request(url, { method, headers: h, timeout: 120000 }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && method === 'GET') { res.resume(); return resolve(send(token, { url: new URL(res.headers.location, url).href, headers, accept }, hops + 1)); }
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('error', reject);
      res.on('aborted', () => reject(new Error('Mất kết nối GitHub')));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
    });
    // Người dùng bấm dừng khi đang gửi dở thì ngắt ngay; đã gửi hết rồi thì chờ GitHub nhận cho trọn
    let at = 0;
    const halted = () => Object.assign(new Error('Đã dừng'), { halted: true });
    const eye = stopped && body ? setInterval(() => { if (at < body.length && stopped()) { reject(halted()); req.destroy(); } }, 200) : null;
    req.on('close', () => clearInterval(eye));
    req.on('error', () => reject(new Error('Không kết nối được GitHub')));
    req.on('timeout', () => req.destroy());
    if (!body) return req.end();
    const pump = () => {
      while (at < body.length) {
        const c = body.subarray(at, at + 262144);
        at += c.length;
        const more = req.write(c);
        if (onSent) onSent(at);
        if (!more) return req.once('drain', pump);
      }
      req.end();
    };
    pump();
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function client({ repo, token }, net = module.exports.send, stopped = () => false) {
  repo = cleanRepo(repo);
  if (!REPO.test(repo) || !token) throw Object.assign(new Error('Chưa gắn kho riêng'), { needSetup: true });
  const base = `https://api.github.com/repos/${repo}`;
  // Chờ mà vẫn nghe nút dừng
  const rest = async (ms) => { for (const end = Date.now() + ms; Date.now() < end;) { if (stopped()) throw Object.assign(new Error('Đã dừng'), { halted: true }); await wait(Math.min(300, end - Date.now())); } };
  const call = async (what, ok = [200, 201, 204]) => {
    for (let n = 0; ; n++) {
      let r;
      // Đưa tệp lên thì mỗi lần thử một tên mới: GitHub giữ chỗ tên của lần đứt giữa chừng
      const opt = typeof what === 'function' ? what() : what;
      try { r = await net(token, opt); } catch (err) { if (err.halted || n >= 5) throw err; await rest(module.exports.pause * 2 ** n); continue; }
      if (ok.includes(r.status)) return r;
      const slow = r.status === 429 || (r.status === 403 && (r.headers['retry-after'] || r.headers['x-ratelimit-remaining'] === '0' || /rate limit/i.test(r.body.toString('utf8'))));
      if ((slow || r.status >= 500) && n < 5) { await rest(Math.min(900, Number(r.headers['retry-after']) || (slow ? 60 : 3) * (n + 1)) * module.exports.pause); continue; }
      const why = { 401: 'Mã truy cập sai hoặc đã hết hạn', 403: opt.method ? 'Mã truy cập chỉ được đọc, cần quyền Contents: Read and write' : 'Mã truy cập không có quyền đọc repo này', 404: opt.method ? 'Mã truy cập chỉ được đọc, cần quyền Contents: Read and write' : 'Không thấy repo, hoặc mã chưa được cấp quyền cho repo này' };
      throw Object.assign(new Error(slow ? 'GitHub đang giới hạn, thử lại sau một giờ' : why[r.status] || `GitHub báo lỗi ${r.status}`), { status: r.status });
    }
  };
  const json = async (opt, ok) => { const r = await call(opt, ok); return r.body.length ? JSON.parse(r.body.toString('utf8')) : null; };
  return { repo, base, call, json };
}

async function checkPrivate(c) {
  const info = await c.json({ url: c.base });
  if (info.private !== true) throw new Error('Repo này đang công khai, hãy chuyển sang riêng tư');
}
async function assetsOf(c, id) {
  const all = [];
  for (let page = 1; page < 12; page++) {
    const l = await c.json({ url: `${c.base}/releases/${id}/assets?per_page=100&page=${page}` });
    all.push(...l);
    if (l.length < 100) break;
  }
  return all;
}
async function findRelease(c) {
  const r = await c.call({ url: `${c.base}/releases/tags/${TAG}` }, [200, 404]);
  return r.status === 200 ? JSON.parse(r.body.toString('utf8')) : null;
}

function normalize(raw) {
  const songs = (Array.isArray(raw && raw.songs) ? raw.songs : []).slice(0, 40000).filter((s) => s && typeof s.rel === 'string' && safeRel(s.rel) === s.rel
    && AUDIO.test(s.rel) && [s.asset, s.off, s.size].every((n) => Number.isSafeInteger(n) && n >= 0) && s.size > 0 && s.size <= MAX_SONG && /^[0-9a-f]{40}$/.test(s.sha))
    .map((s) => ({ rel: s.rel, duration: Math.max(0.1, Number(s.duration) || 1), size: s.size, sha: s.sha, asset: s.asset, off: s.off }));
  return { songs };
}
async function readIndex(c, assets) {
  const list = assets.filter((a) => a.state === 'uploaded' && /^danh-muc-\d+\.json$/.test(a.name)).sort((a, b) => Number(b.name.match(/\d+/)[0]) - Number(a.name.match(/\d+/)[0]));
  if (!list.length) return { songs: [], old: [] };
  const r = await c.call({ url: `${c.base}/releases/assets/${list[0].id}`, accept: 'application/octet-stream' });
  return { ...normalize(JSON.parse(r.body.toString('utf8'))), old: list };
}

const cacheFile = (dir) => path.join(dir, 'nhac-rieng.json');
function cached(dir, repo) {
  try { const x = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')); return x.repo === cleanRepo(repo) ? [...normalize(x).songs, ...folderSongs(x.files, x.known)] : []; } catch (_) { return []; }
}
// files không đưa vào thì giữ danh sách thư mục nhac/ đã đọc lần trước
function remember(dir, repo, songs, files, known) {
  let was = {};
  try { was = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')); } catch (_) { /* lần đầu */ }
  if (was.repo !== repo) was = {};
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(cacheFile(dir), JSON.stringify({ repo, songs, files: files || was.files || [], known: known || was.known || [] }));
}

// Tệp trong thư mục nhac/ của repo; tên, nhóm, thời lượng lấy thêm từ danh-muc.json nếu có ghi
function folderSongs(files, known) {
  const more = new Map((Array.isArray(known) ? known : []).map((k) => [relKey(k.file), k]));
  return (Array.isArray(files) ? files : []).slice(0, 20000).filter((f) => f && typeof f.path === 'string' && safeRel(f.path.normalize('NFC')) === f.path.normalize('NFC') && AUDIO.test(f.path) && /^[0-9a-f]{40}$/.test(f.sha) && f.size > 0 && f.size <= 100 * 1024 * 1024)
    .map((f) => { const k = more.get(relKey(f.path)) || {}; return { rel: relKey(f.path), path: f.path, root: String(f.root).toLowerCase() === FOLDER ? f.root : FOLDER, duration: Number(k.duration) || 0, size: f.size, blob: f.sha, ...(k.name ? { name: k.name } : {}), ...(k.cat ? { cat: k.cat } : {}) }; });
}
async function readFolder(c) {
  const root = await c.call({ url: `${c.base}/contents/` }, [200, 404]);
  if (root.status !== 200) return [];
  const at = JSON.parse(root.body.toString('utf8')).find((x) => x.type === 'dir' && x.name.toLowerCase() === FOLDER);
  if (!at) return [];
  const t = await c.json({ url: `${c.base}/git/trees/${at.sha}?recursive=1` });
  return (t.tree || []).filter((x) => x.type === 'blob').map((x) => ({ path: x.path, size: x.size, sha: x.sha, root: at.name }));
}

async function list(auth, dir, known = []) {
  const c = client(auth);
  await checkPrivate(c);
  const rel = await findRelease(c);
  const songs = rel ? (await readIndex(c, await assetsOf(c, rel.id))).songs : [];
  remember(dir, c.repo, songs, await readFolder(c), known);
  return cached(dir, c.repo);
}

// items: [{ filePath, rel, duration }]. Trùng nội dung thì bỏ qua, trùng tên mà khác nội dung thì thêm số. Xong gói nào ghi danh mục gói đó nên dừng giữa chừng không mất phần đã đưa lên
async function sync(auth, items, dir, onProgress = () => {}, stopped = () => false, probe = null) {
  const c = client(auth, undefined, stopped);
  await checkPrivate(c);
  let rel = await findRelease(c);
  if (!rel) rel = await c.json({ method: 'POST', url: `${c.base}/releases`, body: Buffer.from(JSON.stringify({ tag_name: TAG, name: 'Nhạc của tôi', body: 'Bản sao lưu nhạc trong FrameLab Studio', prerelease: true, make_latest: 'false' })) });
  const assets = await assetsOf(c, rel.id);
  // Gói tải dở từ lần mất mạng trước thì bỏ
  for (const a of assets.filter((x) => x.state !== 'uploaded' && /^(goi|danh-muc)-/.test(x.name))) await c.call({ method: 'DELETE', url: `${c.base}/releases/assets/${a.id}` }, [204, 404]);
  const index = await readIndex(c, assets);
  // Gói đã lên mà mất mạng trước khi kịp ghi danh mục thì không ai dùng tới; gói mới dưới một giờ có thể của máy khác đang chạy
  const used = new Set(index.songs.map((s) => s.asset));
  for (const a of assets.filter((x) => x.state === 'uploaded' && /^goi-/.test(x.name) && !used.has(x.id) && !(Date.now() - Date.parse(x.created_at) < 36e5))) await c.call({ method: 'DELETE', url: `${c.base}/releases/assets/${a.id}` }, [204, 404]);
  const live = new Set(assets.filter((a) => a.state === 'uploaded').map((a) => a.id));
  let songs = index.songs.filter((s) => live.has(s.asset));
  let old = index.old;
  const files = folderSongs(await readFolder(c));
  const names = new Set([...songs, ...files].map((s) => relKey(s.rel).toLowerCase()));
  const bySha = new Map(songs.map((s) => [s.sha, s]));
  const byBlob = new Set(files.map((s) => s.blob));
  const todo = [];
  let skipped = 0;
  let big = 0;
  let added = 0;
  for (const it of items) {
    const st = await fs.promises.stat(it.filePath).catch(() => null);
    if (!st || !st.size || st.size > MAX_SONG) { if (st && st.size) big += 1; continue; }
    todo.push({ ...it, size: st.size });
  }
  const total = todo.reduce((s, x) => s + x.size, 0);
  let done = 0;
  // Bài đã lên kho từ lần trước (cùng chỗ, cùng cỡ) bỏ qua ngay, không đọc lại, nên chạy tiếp là đứng đúng phần trăm cũ
  const have = new Map(songs.map((s) => [relKey(s.rel), s.size]));
  const fresh = todo.filter((it) => { if (have.get(relKey(it.rel)) !== it.size) return true; skipped += 1; done += it.size; return false; });
  const tell = (extra) => onProgress({ percent: total ? Math.min(99, Math.floor(((done + extra) / total) * 100)) : 100 });
  const upload = (name, body, type, onSent) => c.json(() => ({ method: 'POST', url: `https://uploads.github.com/repos/${c.repo}/releases/${rel.id}/assets?name=${name()}`, body, headers: { 'Content-Type': type }, onSent, stopped: onSent ? stopped : null }));
  const save = async (add) => {
    songs = songs.concat(add);
    const a = await upload(() => `danh-muc-${Date.now()}.json`, Buffer.from(JSON.stringify({ version: 1, songs })), 'application/json');
    for (const o of old) await c.call({ method: 'DELETE', url: `${c.base}/releases/assets/${o.id}` }, [204, 404]);
    old = [a];
    remember(dir, c.repo, songs);
  };
  let batch = [];
  let parts = [];
  let size = 0;
  const flush = async () => {
    if (!batch.length) return;
    if (size) {
      const a = await upload(() => `goi-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.bin`, Buffer.concat(parts, size), 'application/octet-stream', tell);
      batch.forEach((s) => { if (s.asset === null) s.asset = a.id; });
    }
    await save(batch);
    added += batch.length;
    done += size;
    batch = []; parts = []; size = 0;
  };
  const result = (halt) => ({ songs: cached(dir, c.repo), added, skipped, big, stopped: halt, percent: total ? Math.min(99, Math.floor((done / total) * 100)) : 100 });
  remember(dir, c.repo, songs);
  tell(0);
  try {
    for (const it of fresh) {
      if (stopped()) return result(true);
      const buf = await fs.promises.readFile(it.filePath).catch(() => null);
      if (!buf || !buf.length) continue;
      const sha = crypto.createHash('sha1').update(buf).digest('hex');
      if (bySha.has(sha) || byBlob.has(blobSha(buf))) { skipped += 1; done += buf.length; tell(0); continue; }
      const ext = path.extname(it.rel);
      let rel = safeRel(relKey(it.rel));
      for (let i = 2; names.has(rel.toLowerCase()); i++) rel = `${safeRel(relKey(it.rel)).slice(0, -ext.length)} (${i})${ext}`;
      names.add(rel.toLowerCase());
      const row = { rel, duration: Number(it.duration) || (probe ? await probe(it.filePath) : 0), size: buf.length, sha };
      if (size && size + buf.length > module.exports.packSize) await flush();
      Object.assign(row, { asset: null, off: size });
      batch.push(row); parts.push(buf); size += buf.length;
      bySha.set(sha, row);
    }
    await flush();
  } catch (err) {
    if (!err.halted) throw err;
    return result(true);
  }
  return result(false);
}

const blobSha = (buf) => crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
// Tải đúng một bài vào thư mục nhạc của Kho chung, kiểm mã băm trước khi dùng
async function get(auth, song, dir) {
  const target = path.join(dir, ...song.rel.split('/'));
  try { if (fs.statSync(target).size === song.size) return target; } catch (_) { /* chưa có */ }
  const c = client(auth);
  if (song.blob) {
    const r = await c.call({ url: `${c.base}/contents/${[song.root || FOLDER, ...song.path.split('/')].map(encodeURIComponent).join('/')}`, accept: 'application/vnd.github.raw+json' });
    if (blobSha(r.body) !== song.blob) throw new Error('Tệp tải về bị lỗi, thử lại');
    return write(target, r.body);
  }
  const r = await c.call({ url: `${c.base}/releases/assets/${song.asset}`, accept: 'application/octet-stream', headers: { Range: `bytes=${song.off}-${song.off + song.size - 1}` } }, [200, 206]);
  const buf = r.status === 206 ? r.body : r.body.subarray(song.off, song.off + song.size);
  if (crypto.createHash('sha1').update(buf).digest('hex') !== song.sha) throw new Error('Tệp tải về bị lỗi, thử lại');
  return write(target, buf);
}
function write(target, buf) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  // Đang có tệp khác cùng tên thì không đè lên
  const { dir, name, ext } = path.parse(target);
  let to = target;
  for (let i = 2; fs.existsSync(to) && fs.statSync(to).size !== buf.length; i++) to = path.join(dir, `${name} (${i})${ext}`);
  const tmp = `${to}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, to);
  return to;
}

// Gom tệp nhạc từ các tệp hoặc thư mục người dùng chọn; thư mục thì giữ cây thư mục con
function gather(paths) {
  const out = [];
  const walk = (p, rel) => {
    let st;
    try { st = fs.lstatSync(p); } catch (_) { return; }
    if (st.isDirectory()) { let l = []; try { l = fs.readdirSync(p); } catch (_) { /* không đọc được */ } l.sort().forEach((n) => !n.startsWith('.') && walk(path.join(p, n), `${rel}/${n}`)); } else if (st.isFile() && PICK.test(p) && out.length < 20000) out.push({ filePath: p, rel });
  };
  paths.forEach((p) => walk(p, path.basename(p)));
  return out;
}

module.exports = { AUDIO, gather, folderSongs, send, list, sync, get, cached, relKey, normalize, pause: 1000, packSize: PACK };
