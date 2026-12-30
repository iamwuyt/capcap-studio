// Sao lưu Nhạc của tôi lên kho GitHub riêng tư của chính người dùng, phần Releases nên không làm nặng repo.
// GitHub giới hạn số tệp tạo mỗi giờ nên nhiều bài gộp vào một gói; danh mục ghi vị trí từng bài, cần bài nào tải đúng khúc đó
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { cleanRepo, REPO } = require('./private-kho');

const TAG = 'nhac-cua-toi';
const PACK = 64 * 1024 * 1024;
const MAX_SONG = 500 * 1024 * 1024;
const relKey = (r) => String(r).replace(/\\/g, '/').normalize('NFC');

function send(token, { method = 'GET', url, body = null, headers = {}, accept = 'application/vnd.github+json', onSent = null }, hops = 0) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const own = /^(api|uploads)\.github\.com$/.test(u.hostname);
    if (u.protocol !== 'https:' || hops > 4 || !(own || /(^|\.)githubusercontent\.com$/.test(u.hostname))) return reject(new Error('Địa chỉ không hợp lệ'));
    const h = { 'User-Agent': 'CapCap-Studio', Accept: accept, ...headers };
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
    req.on('error', () => reject(new Error('Không kết nối được GitHub')));
    req.on('timeout', () => req.destroy());
    if (!body) return req.end();
    let at = 0;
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

function client({ repo, token }, net = module.exports.send) {
  repo = cleanRepo(repo);
  if (!REPO.test(repo) || !token) throw Object.assign(new Error('Chưa gắn kho riêng'), { needSetup: true });
  const base = `https://api.github.com/repos/${repo}`;
  const call = async (opt, ok = [200, 201, 204]) => {
    for (let n = 0; ; n++) {
      let r;
      try { r = await net(token, opt); } catch (err) { if (n >= 3) throw err; await wait(module.exports.pause * (n + 1)); continue; }
      if (ok.includes(r.status)) return r;
      const slow = r.status === 429 || (r.status === 403 && (r.headers['retry-after'] || r.headers['x-ratelimit-remaining'] === '0' || /rate limit/i.test(r.body.toString('utf8'))));
      if ((slow || r.status >= 500) && n < 5) { await wait(Math.min(900, Number(r.headers['retry-after']) || (slow ? 60 : 3) * (n + 1)) * module.exports.pause); continue; }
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
  const songs = (Array.isArray(raw && raw.songs) ? raw.songs : []).slice(0, 40000).filter((s) => s && typeof s.rel === 'string' && s.rel.length < 600 && !s.rel.split('/').some((x) => !x || x === '..' || x === '.')
    && /\.(mp3|m4a|aac|wav|flac|ogg|opus|wma)$/i.test(s.rel) && [s.asset, s.off, s.size].every((n) => Number.isSafeInteger(n) && n >= 0) && s.size > 0 && s.size <= MAX_SONG && /^[0-9a-f]{40}$/.test(s.sha))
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
  try { const x = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')); return x.repo === cleanRepo(repo) ? normalize(x).songs : []; } catch (_) { return []; }
}
function remember(dir, repo, songs) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(cacheFile(dir), JSON.stringify({ repo, songs }));
}

async function list(auth, dir) {
  const c = client(auth);
  await checkPrivate(c);
  const rel = await findRelease(c);
  const songs = rel ? (await readIndex(c, await assetsOf(c, rel.id))).songs : [];
  remember(dir, c.repo, songs);
  return songs;
}

// items: [{ filePath, rel, duration }]. Xong gói nào ghi danh mục gói đó nên dừng giữa chừng không mất phần đã đưa lên
async function sync(auth, items, dir, onProgress = () => {}, stopped = () => false) {
  const c = client(auth);
  await checkPrivate(c);
  let rel = await findRelease(c);
  if (!rel) rel = await c.json({ method: 'POST', url: `${c.base}/releases`, body: Buffer.from(JSON.stringify({ tag_name: TAG, name: 'Nhạc của tôi', body: 'Bản sao lưu nhạc trong CapCap Studio', prerelease: true, make_latest: 'false' })) });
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
  const has = new Map(songs.map((s) => [relKey(s.rel), s]));
  const bySha = new Map(songs.map((s) => [s.sha, s]));
  const todo = [];
  for (const it of items) {
    const st = await fs.promises.stat(it.filePath).catch(() => null);
    if (!st || !st.size || st.size > MAX_SONG) continue;
    const got = has.get(relKey(it.rel));
    if (!got || got.size !== st.size) todo.push({ ...it, size: st.size });
  }
  const total = todo.reduce((s, x) => s + x.size, 0);
  let done = 0;
  const tell = (extra) => onProgress({ percent: total ? Math.min(99, Math.floor(((done + extra) / total) * 100)) : 100 });
  const upload = (name, body, type, onSent) => c.json({ method: 'POST', url: `https://uploads.github.com/repos/${c.repo}/releases/${rel.id}/assets?name=${name}`, body, headers: { 'Content-Type': type }, onSent });
  const save = async (add) => {
    const drop = new Set(add.map((s) => relKey(s.rel)));
    songs = songs.filter((s) => !drop.has(relKey(s.rel))).concat(add);
    const a = await upload(`danh-muc-${Date.now()}.json`, Buffer.from(JSON.stringify({ version: 1, songs })), 'application/json');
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
      const a = await upload(`goi-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.bin`, Buffer.concat(parts, size), 'application/octet-stream', tell);
      batch.forEach((s) => { if (s.asset === null) s.asset = a.id; });
    }
    await save(batch);
    done += size;
    batch = []; parts = []; size = 0;
  };
  tell(0);
  for (const it of todo) {
    if (stopped()) return { songs, stopped: true, added: 0 };
    const buf = await fs.promises.readFile(it.filePath).catch(() => null);
    if (!buf || !buf.length) continue;
    const sha = crypto.createHash('sha1').update(buf).digest('hex');
    const row = { rel: relKey(it.rel), duration: it.duration, size: buf.length, sha };
    const same = bySha.get(sha);
    // Cùng một bài nằm ở nhiều thư mục thì chỉ đưa lên một lần
    if (same) {
      batch.push(same.asset === null ? Object.assign(row, { asset: null, off: same.off }) : Object.assign(row, { asset: same.asset, off: same.off }));
      done += buf.length;
      continue;
    }
    if (size && size + buf.length > module.exports.packSize) { await flush(); if (stopped()) return { songs, stopped: true }; }
    Object.assign(row, { asset: null, off: size });
    batch.push(row); parts.push(buf); size += buf.length;
    bySha.set(sha, row);
  }
  await flush();
  return { songs };
}

// Tải đúng một bài về máy, kiểm mã băm trước khi dùng
async function get(auth, song, dir) {
  const target = path.join(dir, 'nhac', song.sha + path.extname(song.rel).toLowerCase());
  if (fs.existsSync(target)) return target;
  const c = client(auth);
  const r = await c.call({ url: `${c.base}/releases/assets/${song.asset}`, accept: 'application/octet-stream', headers: { Range: `bytes=${song.off}-${song.off + song.size - 1}` } }, [200, 206]);
  const buf = r.status === 206 ? r.body : r.body.subarray(song.off, song.off + song.size);
  if (crypto.createHash('sha1').update(buf).digest('hex') !== song.sha) throw new Error('Tệp tải về bị lỗi, thử lại');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, target);
  return target;
}

module.exports = { send, list, sync, get, cached, relKey, normalize, pause: 1000, packSize: PACK };
