// Kho riêng của người dùng: một repo GitHub riêng tư chứa phông và motion họ tự có; app đọc danh mục, bấm vào mới tải
const fs = require('fs');
const path = require('path');
const https = require('https');
const online = require('./online-assets');

const REPO = /^[\w.-]{1,39}\/[\w.-]{1,100}$/;
const cleanRepo = (v) => String(v || '').trim().replace(/^https:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
const text = (v, n = 60) => String(v || '').replace(/[\u0000-\u001f<>"'`\\]/g, '').trim().slice(0, n);
const safeName = (v) => text(v).normalize('NFC').replace(/[\\/:*?|]/g, '').replace(/[. ]+$/, '');
const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };

const WHY = { 401: 'Mã truy cập sai hoặc đã hết hạn', 403: 'Mã truy cập không có quyền đọc repo này', 404: 'Không thấy repo, hoặc mã chưa được cấp quyền cho repo này' };

// Mã truy cập chỉ gửi tới api.github.com; khi được chuyển sang máy chủ tệp thì không kèm mã
function getter(token, accept = 'application/vnd.github.raw+json') {
  const go = (url, hops = 0) => new Promise((resolve, reject) => {
    const u = new URL(url);
    const main = u.hostname === 'api.github.com';
    if (u.protocol !== 'https:' || hops > 4 || !(main || /(^|\.)githubusercontent\.com$/.test(u.hostname))) return reject(new Error('Địa chỉ không hợp lệ'));
    const headers = { 'User-Agent': 'FrameLab-Studio', Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' };
    if (main) headers.Authorization = `Bearer ${token}`;
    const req = https.get(url, { timeout: 60000, headers }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) { res.resume(); return resolve(go(new URL(res.headers.location, url).href, hops + 1)); }
      if (res.statusCode !== 200) { res.resume(); return reject(Object.assign(new Error(WHY[res.statusCode] || `GitHub báo lỗi ${res.statusCode}`), { status: res.statusCode })); }
      resolve(res);
    });
    req.on('error', () => reject(new Error('Không kết nối được GitHub')));
    req.on('timeout', () => req.destroy());
  });
  return go;
}
async function readAll(res, max) {
  const parts = [];
  let size = 0;
  for await (const c of res) { size += c.length; if (size > max) throw new Error('Danh mục quá lớn'); parts.push(c); }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
const fileUrl = (repo, rel) => `https://api.github.com/repos/${repo}/contents/${rel}`;

// Đường dẫn con an toàn cho mọi máy: không thoát ra ngoài, không ký tự Windows cấm
const safeRel = (v) => String(v || '').replace(/\\/g, '/').split('/').map((x) => x.replace(/[\u0000-\u001f<>:"|?*]/g, '_').replace(/[. ]+$/, '').trim()).filter((x) => x && x !== '..' && x !== '.').join('/').slice(0, 500);

// Danh mục đến từ mạng nên kiểm từng trường trước khi dùng
function normalize(raw) {
  const fonts = (Array.isArray(raw && raw.fonts) ? raw.fonts : []).slice(0, 3000)
    .filter((f) => f && /^CapSub U[0-9a-f]{8}$/.test(f.face) && /^[0-9a-f]{8}\.(ttf|otf)$/.test(f.file) && text(f.name))
    .map((f) => ({ name: text(f.name), face: f.face, file: f.file, ratio: num(f.ratio, 0.5, 5, 1.2), size: num(f.size, 0, 1e9, 0) }));
  const motion = (Array.isArray(raw && raw.motion) ? raw.motion : []).slice(0, 3000)
    .filter((m) => m && /^[0-9a-f]{12}$/.test(m.id) && /^(mov|webm|mp4|m4v)$/.test(m.ext))
    .map((m) => ({ id: m.id, ext: m.ext, name: text(m.name) || 'Motion', duration: num(m.duration, 0.1, 3600, 4), width: num(m.width, 2, 8192, 1080), height: num(m.height, 2, 8192, 1920), hasAlpha: Boolean(m.hasAlpha), hasAudio: Boolean(m.hasAudio), size: num(m.size, 0, 1e9, 0), thumb: /^data:image\/webp;base64,[A-Za-z0-9+/=]{20,200000}$/.test(m.thumb) ? m.thumb : '' }));
  const pics = (Array.isArray(raw && raw.pics) ? raw.pics : []).slice(0, 5000)
    .filter((x) => x && /^[0-9a-f]{12}$/.test(x.id) && ['sticker', 'meme'].includes(x.kind) && /^(png|webp|jpg|mp4|webm)$/.test(x.ext) && text(x.name) && (!x.drive || /^[\w-]{20,80}$/.test(x.drive)))
    .map((x) => ({ id: x.id, kind: x.kind, ext: x.ext, type: /^(mp4|webm)$/.test(x.ext) ? 'video' : 'image', name: safeName(x.name), cat: safeName(x.cat) || 'Khác', duration: num(x.duration, 0.1, 3600, 3), size: num(x.size, 0, 1e9, 0), ...(x.drive ? { drive: x.drive } : {}), ...(/^data:image\/webp;base64,[A-Za-z0-9+/=]{20,40000}$/.test(x.thumb) ? { thumb: x.thumb } : {}) }));
  // Nhạc nằm trong thư mục nhac/ của repo, mục này chỉ thêm tên, nhóm, thời lượng cho tệp
  const music = (Array.isArray(raw && raw.music) ? raw.music : []).slice(0, 20000)
    .filter((m) => m && typeof m.file === 'string' && safeRel(m.file) === m.file && /\.(mp3|m4a|wav|ogg|flac)$/i.test(m.file))
    .map((m) => ({ file: m.file, name: text(m.name), cat: text(m.cat), duration: num(m.duration, 0, 36000, 0) }));
  return { fonts, motion, pics, music };
}

const cacheFile = (dir) => path.join(dir, 'kho-rieng.json');
function cached(dir, repo) {
  try { const c = JSON.parse(fs.readFileSync(cacheFile(dir), 'utf8')); return c.repo === repo ? normalize(c.data) : { fonts: [], motion: [], pics: [], music: [] }; } catch (_) { return { fonts: [], motion: [], pics: [], music: [] }; }
}

async function refresh({ repo, token }, dir, make = module.exports.getter) {
  repo = cleanRepo(repo);
  if (!REPO.test(repo)) throw new Error('Tên repo phải có dạng ten-github/ten-repo');
  if (!token) throw new Error('Thiếu mã truy cập');
  const info = await readAll(await make(token, 'application/vnd.github+json')(`https://api.github.com/repos/${repo}`), 2e6);
  if (info.private !== true) throw new Error('Repo này đang công khai, hãy chuyển sang riêng tư');
  const res = await make(token)(fileUrl(repo, 'danh-muc.json')).catch((e) => { throw e.status === 404 ? new Error('Repo chưa có tệp danh-muc.json') : e; });
  const data = normalize(await readAll(res, 60e6));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(cacheFile(dir), JSON.stringify({ repo, data }));
  return data;
}

async function getFont({ repo, token }, item, fontsDir, make = module.exports.getter) {
  await online.saveTo(fileUrl(cleanRepo(repo), `phong/${item.file}`), path.join(fontsDir, item.file), make(token));
  return { name: item.name, face: item.face, file: item.file, ratio: item.ratio };
}

// Tải bản xem trước và tệp gốc; tệp gốc nằm hẳn trong thư mục dữ liệu của app nên không sợ bị dời
async function getMotion({ repo, token }, item, motionDir, onProgress = () => {}, make = module.exports.getter) {
  const get = make(token);
  const src = path.join(motionDir, 'goc', `${item.id}.${item.ext}`);
  for (const [rel, to] of [[`xem-truoc/${item.id}.webm`, `${item.id}.webm`], [`xem-truoc/${item.id}.webp`, `${item.id}.webp`]]) await online.saveTo(fileUrl(cleanRepo(repo), rel), path.join(motionDir, to), get);
  await online.saveTo(fileUrl(cleanRepo(repo), `motion/${item.id}.${item.ext}`), src, get, (done, total) => onProgress(Math.round((done / (total || item.size || done)) * 100)));
  const { thumb: _t, ext: _e, size: _s, ...rest } = item;
  return { ...rest, src };
}

// Sticker nằm trên Google Drive mở công khai: lấy ảnh gốc qua máy chủ ảnh của Google, không gửi kèm mã truy cập
function driveGet(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.hostname !== 'lh3.googleusercontent.com') { reject(new Error('Địa chỉ không hợp lệ')); return; }
    const req = https.get(url, { timeout: 60000, headers: { 'User-Agent': 'FrameLab-Studio' } }, (res) => {
      if (res.statusCode === 200 && /^image\//.test(res.headers['content-type'] || '')) { resolve(res); return; }
      res.resume();
      reject(new Error(res.statusCode === 429 ? 'Google Drive đang giới hạn, thử lại sau ít phút' : 'Không lấy được ảnh từ Google Drive, kiểm tra thư mục còn chia sẻ công khai'));
    });
    req.on('error', () => reject(new Error('Không kết nối được Google Drive')));
    req.on('timeout', () => req.destroy());
  });
}
const picPath = (item, dirOf) => path.join(dirOf(item.kind), item.cat, `${item.name}.${item.ext}`);
async function getPic({ repo, token }, item, dirOf, onProgress = () => {}, make = module.exports.getter) {
  const target = picPath(item, dirOf);
  const step = (done, total) => onProgress(Math.round((done / (total || item.size || done)) * 100));
  if (item.drive) await online.saveTo(`https://lh3.googleusercontent.com/d/${item.drive}=s0`, target, module.exports.driveGet, step);
  else await online.saveTo(fileUrl(cleanRepo(repo), `meme/${item.id}.${item.ext}`), target, make(token), step);
  return target;
}

module.exports = { getPic, picPath, driveGet, REPO, cleanRepo, safeRel, normalize, cached, refresh, getFont, getMotion, getter };
