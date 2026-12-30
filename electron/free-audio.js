// Tìm nhạc và hiệu ứng âm thanh miễn phí qua Openverse (Jamendo, Freesound, Wikimedia), không cần khóa API
const https = require('https');
const fs = require('fs');
const path = require('path');

const API = 'https://api.openverse.org/v1/audio/';
const UA = 'FrameLab-Studio (https://github.com/iamwuyt/capcap-studio)';
// Chỉ giấy phép cho dùng thương mại và cho ghép vào video
const LICENSES = 'cc0,pdm,by';
const MAX_BYTES = 80 * 1024 * 1024;
const HOSTS = /(^|\.)(openverse\.org|jamendo\.com|freesound\.org|wikimedia\.org)$/i;

function isAllowedUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && HOSTS.test(u.hostname);
  } catch (_) {
    return false;
  }
}

function request(url, hops = 0) {
  return new Promise((resolve, reject) => {
    if (!isAllowedUrl(url) || hops > 5) return reject(new Error('Địa chỉ không hợp lệ'));
    const req = https.get(url, { timeout: 25000, headers: { 'User-Agent': UA, Accept: '*/*' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        return resolve(request(new URL(res.headers.location, url).href, hops + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(Object.assign(new Error(`HTTP ${res.statusCode}`), { status: res.statusCode }));
      }
      resolve(res);
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Hết thời gian chờ')));
  });
}

async function readAll(res, limit) {
  const parts = [];
  let size = 0;
  for await (const c of res) {
    size += c.length;
    if (size > limit) { res.destroy(); throw new Error('Tệp quá lớn'); }
    parts.push(c);
  }
  return Buffer.concat(parts);
}

function buildSearchUrl({ q, kind, page = 1 }) {
  const p = new URLSearchParams({ q: String(q || '').slice(0, 120), license: LICENSES, page_size: '20', page: String(Math.max(1, Math.min(12, Number(page) || 1))) });
  if (kind === 'sfx') { p.set('source', 'freesound'); p.set('length', 'shortest'); } else { p.set('category', 'music'); }
  return `${API}?${p}`;
}

function normalizeItem(r) {
  if (!r || !isAllowedUrl(r.url)) return null;
  return {
    id: `ov_${String(r.id).replace(/[^\w-]/g, '')}`,
    title: String(r.title || 'Không tên').slice(0, 120),
    creator: String(r.creator || '').slice(0, 80),
    url: r.url,
    duration: Math.max(0.1, (Number(r.duration) || 0) / 1000),
    ext: /^(mp3|ogg|oga|wav|flac|m4a)$/i.test(r.filetype || '') ? String(r.filetype).toLowerCase() : 'mp3',
    needCredit: r.license === 'by',
    credit: String(r.attribution || `"${r.title}" - ${r.creator} (${r.license_url})`).slice(0, 500)
  };
}

async function search(params, get = request) {
  if (!String((params && params.q) || '').trim()) return { ok: true, items: [], more: false };
  try {
    const json = JSON.parse((await readAll(await get(buildSearchUrl(params)), 4 * 1024 * 1024)).toString('utf8'));
    return { ok: true, items: (json.results || []).map(normalizeItem).filter(Boolean), more: (json.page || 1) < Math.min(12, json.page_count || 1) };
  } catch (err) {
    return { ok: false, status: err.status || 0, error: err.message };
  }
}

async function download(item, dir, get = request) {
  const safeId = String(item.id).replace(/[^\w-]/g, '');
  const ext = /^(mp3|ogg|oga|wav|flac|m4a)$/.test(item.ext) ? item.ext : 'mp3';
  const target = path.join(dir, `${safeId}.${ext === 'oga' ? 'ogg' : ext}`);
  if (fs.existsSync(target)) return target;
  const buf = await readAll(await get(item.url), MAX_BYTES);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${target}.tmp`, buf);
  fs.renameSync(`${target}.tmp`, target);
  return target;
}

module.exports = { search, download, buildSearchUrl, normalizeItem, isAllowedUrl };
