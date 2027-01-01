// Kho tài nguyên FrameLab trên GitHub, tìm ảnh và video Pixabay, tìm âm thanh Freesound (hai nơi sau cần khóa của người dùng)
const https = require('https');
const fs = require('fs');
const path = require('path');

const isInside = (root, target) => {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
};

const UA = 'FrameLab-Studio (https://github.com/iamwuyt/framelab)';
const HOSTS = /^(pixabay\.com|cdn\.pixabay\.com|freesound\.org|cdn\.freesound\.org|raw\.githubusercontent\.com)$/i;
const DAY = 24 * 3600 * 1000;
const MAX_MEDIA = 600 * 1024 * 1024;

const allowed = (url) => {
  try { const u = new URL(url); return u.protocol === 'https:' && HOSTS.test(u.hostname); } catch (_) { return false; }
};

function request(url, hops = 0) {
  return new Promise((resolve, reject) => {
    if (!allowed(url) || hops > 5) return reject(new Error('Địa chỉ không hợp lệ'));
    const req = https.get(url, { timeout: 30000, headers: { 'User-Agent': UA, Accept: '*/*' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        return resolve(request(new URL(res.headers.location, url).href, hops + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(Object.assign(new Error(`HTTP ${res.statusCode}`), { status: res.statusCode, reset: Number(res.headers['x-ratelimit-reset'] || res.headers['retry-after']) || 0 }));
      }
      resolve(res);
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Hết thời gian chờ')));
  });
}

async function readJson(url, get) {
  const parts = [];
  let size = 0;
  for await (const c of await get(url)) {
    size += c.length;
    if (size > 6 * 1024 * 1024) throw new Error('Phản hồi quá lớn');
    parts.push(c);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

// Tải thẳng ra đĩa, ghi vào tệp tạm trước để không bao giờ để lại tệp dở dang
async function saveTo(url, target, get = request, onProgress = null) {
  if (fs.existsSync(target)) return target;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  const res = await get(url);
  const total = Number(res.headers && res.headers['content-length']) || 0;
  const out = fs.createWriteStream(tmp);
  let size = 0;
  try {
    for await (const c of res) {
      size += c.length;
      if (size > MAX_MEDIA) throw new Error('Tệp quá lớn');
      if (!out.write(c)) await new Promise((r) => out.once('drain', r));
      if (onProgress) onProgress(size, total);
    }
    await new Promise((resolve, reject) => { out.on('error', reject); out.end(resolve); });
    if (total && size !== total) throw new Error('Tải chưa đủ');
    fs.renameSync(tmp, target);
  } catch (err) {
    out.destroy();
    fs.rmSync(tmp, { force: true });
    throw err;
  }
  return target;
}

// Pixabay yêu cầu nhớ kết quả 24 giờ; làm vậy cho cả Freesound để đỡ tốn lượt
function cached(dir, name, load, days = 1) {
  const file = path.join(dir, `${name}.json`);
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  try { if (Date.now() - fs.statSync(file).mtimeMs < DAY * days) return Promise.resolve(read()); } catch (_) { /* chưa có */ }
  return Promise.resolve().then(load).then((data) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
    return data;
  }, (err) => {
    // Hết lượt mà từng tìm từ khóa này rồi thì dùng lại kết quả cũ
    if (err.status === 429) { try { return read(); } catch (_) { /* chưa từng tìm */ } }
    throw err;
  });
}
const keyOf = (...parts) => require('crypto').createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 20);
const clean = (s, n) => String(s || '').slice(0, n);

// Tỉ lệ khung: Pixabay chỉ lọc được hướng ảnh, không lọc video, nên app tự so theo kích thước thật
const RATIOS = { '9:16': 9 / 16, '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5, '4:3': 4 / 3 };
const fits = (x, ratio) => {
  const r = x.width / x.height;
  if (!ratio) return true;
  if (!(r > 0) || !Number.isFinite(r)) return false;
  return ratio === 'doc' ? r < 0.95 : ratio === 'ngang' ? r > 1.05 : Math.abs(Math.log(r / RATIOS[ratio])) < 0.08;
};
const validRatio = (r) => (r === 'doc' || r === 'ngang' || Object.prototype.hasOwnProperty.call(RATIOS, r) ? r : '');
const sideOf = (ratio) => (ratio === 'doc' || RATIOS[ratio] < 0.95 ? 'vertical' : ratio === 'ngang' || RATIOS[ratio] > 1.05 ? 'horizontal' : '');

function pixabayUrl({ key, q, kind, page = 1, lang = 'vi', ratio = '' }) {
  const p = new URLSearchParams({ key, q: clean(q, 100), lang, per_page: ratio ? '200' : '40', page: String(Math.max(1, Math.min(12, Number(page) || 1))), safesearch: 'true' });
  if (kind !== 'video') p.set('image_type', kind === 'illustration' ? 'illustration' : 'photo');
  if (kind !== 'video' && sideOf(ratio)) p.set('orientation', sideOf(ratio));
  return `https://pixabay.com/api/${kind === 'video' ? 'videos/' : ''}?${p}`;
}

function normalizePixabay(h, kind) {
  const title = clean(h.tags, 60) || 'Pixabay';
  const base = { id: `px_${kind === 'video' ? 'v' : 'i'}${Number(h.id) || 0}`, title, creator: clean(h.user, 60), page: allowed(h.pageURL) ? h.pageURL : 'https://pixabay.com/' };
  if (kind !== 'video') {
    if (!allowed(h.largeImageURL || h.webformatURL)) return null;
    return { ...base, type: 'image', thumb: h.webformatURL || h.previewURL, url: h.largeImageURL || h.webformatURL, ext: /\.png/i.test(h.largeImageURL || '') ? 'png' : 'jpg', width: h.imageWidth, height: h.imageHeight };
  }
  const v = h.videos || {};
  const best = [v.medium, v.large, v.small, v.tiny].find((x) => x && x.url && Math.max(x.width, x.height) >= 1080) || [v.large, v.medium, v.small, v.tiny].find((x) => x && x.url);
  const small = [v.tiny, v.small, v.medium].find((x) => x && x.url);
  if (!best || !allowed(best.url)) return null;
  return { ...base, type: 'video', thumb: (small && small.thumbnail) || best.thumbnail || '', preview: small ? small.url : '', url: best.url, ext: 'mp4', width: best.width, height: best.height, duration: Number(h.duration) || 0 };
}

// Pixabay cho 100 lượt mỗi phút, tính chung mọi nơi dùng key. Người dùng tìm thì được ưu tiên, ảnh bìa chạy ngầm phải nhường
const px = { until: 0, asked: 0, line: Promise.resolve(), gap: 3000 };
async function searchPixabay({ key, q, kind = 'photo', page = 1, lang, ratio }, cacheDir, get = request, back = false) {
  if (!key) return { ok: false, needKey: true };
  if (!String(q || '').trim()) return { ok: true, items: [], more: false };
  if (!back) px.asked = Date.now();
  try {
    const want = validRatio(ratio);
    const side = want && (kind === 'video' ? 'mọi' : sideOf(want) || 'mọi');
    const ask = (n) => cached(cacheDir, `px_${keyOf(q, kind, n, lang || '', ...(side ? [side] : []))}`, () => {
      const left = Math.ceil((px.until - Date.now()) / 1000);
      if (left > 0) throw Object.assign(new Error('HTTP 429'), { status: 429, reset: left });
      return readJson(pixabayUrl({ key, q, kind, page: n, lang, ratio: want }), get);
    }, back ? 60 : 1);
    const items = [];
    let at = Math.max(1, Number(page) || 1);
    // Lọc xong còn ít quá thì xem tiếp trang sau (Pixabay cho tối đa 500 kết quả, tức 3 trang)
    for (;; at++) {
      let json;
      try { json = await ask(at); } catch (err) { if (!items.length) throw err; return { ok: true, items, more: true, page: at - 1 }; }
      items.push(...(json.hits || []).map((h) => normalizePixabay(h, kind)).filter((x) => x && fits(x, want)));
      const more = at * (want ? 200 : 40) < (json.totalHits || 0);
      if (!want || items.length >= 12 || !more || at >= 3) return { ok: true, items, more: more && !(want && at >= 3), page: at };
    }
  } catch (err) {
    if (err.status !== 429) return { ok: false, status: err.status || 0, error: err.message };
    const wait = Math.max(5, Math.min(90, err.reset || 60));
    px.until = Math.max(px.until, Date.now() + wait * 1000);
    return { ok: false, status: 429, error: err.message, wait };
  }
}

function freesoundUrl({ key, q, page = 1 }) {
  return `https://freesound.org/apiv2/search/?${new URLSearchParams({
    query: clean(q, 120), page: String(Math.max(1, Math.min(20, Number(page) || 1))), page_size: '30',
    filter: 'license:("Creative Commons 0" OR "Attribution")', fields: 'id,name,username,license,duration,previews,images,url', token: key
  })}`;
}

// Chỉ nhận giấy phép cho dùng thương mại; loại NonCommercial và Sampling+
function normalizeFreesound(r) {
  const lic = String(r.license || '');
  const free = /publicdomain\/zero|creative commons 0/i.test(lic);
  const by = !free && (/licenses\/by\//i.test(lic) || /^attribution$/i.test(lic));
  const url = r.previews && (r.previews['preview-hq-mp3'] || r.previews['preview-lq-mp3']);
  if (!(free || by) || !url) return null;
  const safeUrl = String(url).replace(/^http:/, 'https:');
  if (!allowed(safeUrl)) return null;
  const title = clean(r.name, 120) || 'Không tên';
  const creator = clean(r.username, 80);
  return { id: `fs_${Number(r.id) || 0}`, title, creator, url: safeUrl, ext: 'mp3', duration: Math.max(0.05, Number(r.duration) || 0), needCredit: by, credit: `"${title}" - ${creator} (Freesound, ${lic})` };
}

async function searchFreesound({ key, q, page = 1 }, cacheDir, get = request) {
  if (!key) return { ok: false, needKey: true };
  if (!String(q || '').trim()) return { ok: true, items: [], more: false };
  try {
    const json = await cached(cacheDir, `fs_${keyOf(q, page)}`, () => readJson(freesoundUrl({ key, q, page }), get));
    return { ok: true, items: (json.results || []).map(normalizeFreesound).filter(Boolean), more: Boolean(json.next) };
  } catch (err) {
    return { ok: false, status: err.status || 0, error: err.message };
  }
}

function download(item, dir, get = request) {
  const id = String((item && item.id) || '').replace(/[^\w-]/g, '');
  const ext = /^(jpg|png|mp4|mp3)$/.test(item.ext) ? item.ext : 'jpg';
  if (!id) return Promise.reject(new Error('Tệp không hợp lệ'));
  return saveTo(item.url, path.join(dir, `${id}.${ext}`), get);
}

// Kho GitHub: địa chỉ ghim theo commit nên nội dung không đổi sau lưng ứng dụng
function downloadKho(relPath, base, dir, get = request) {
  const target = path.resolve(dir, String(relPath || '').replace(/\//g, '_'));
  if (!/^[\w-]+\/[\w.-]+\.(ogg|webp|webm|ttf)$/.test(relPath || '') || !isInside(dir, target)) return Promise.reject(new Error('Tệp không hợp lệ'));
  return saveTo(base + relPath, target, get);
}

// Ảnh bìa thật cho từng nhóm nhạc: tải về máy thay vì trỏ thẳng, đúng điều khoản Pixabay
async function covers({ key, q }, dir, get = request) {
  if (!key || !q) return [];
  // Lần lượt từng nhóm, cách nhau vài giây; vừa có người tìm hoặc đang hết lượt thì thôi, dùng ảnh có sẵn
  const turn = px.line.then(async () => {
    const known = fs.existsSync(path.join(dir, `px_${keyOf(q, 'photo', 1, 'en')}.json`));
    if (!known && (Date.now() < px.until || Date.now() - px.asked < 60000)) return { ok: false };
    const r = await searchPixabay({ key, q, kind: 'photo', page: 1, lang: 'en' }, dir, get, true);
    if (!known) await new Promise((ok) => setTimeout(ok, px.gap));
    return r;
  });
  px.line = turn.catch(() => {});
  const res = await turn;
  if (!res.ok) return [];
  const files = [];
  for (let i = 0; i < Math.min(24, res.items.length); i += 4) {
    files.push(...await Promise.all(res.items.slice(i, i + 4).map((x) => saveTo(x.thumb.replace(/_640(\.\w+)$/, '_180$1'), path.join(dir, `${x.id}.jpg`), get).catch(() => saveTo(x.thumb, path.join(dir, `${x.id}.jpg`), get)).catch(() => ''))));
  }
  return files.filter(Boolean);
}

module.exports = { px, covers, allowed, request, saveTo, searchPixabay, searchFreesound, pixabayUrl, freesoundUrl, normalizePixabay, normalizeFreesound, download, downloadKho };
