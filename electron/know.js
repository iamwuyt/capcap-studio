// Kho hiểu biết dùng chung mọi dự án: nhân vật, sản phẩm, gu của kênh, công thức dựng, kỹ năng lấy từ GitHub.
// Tất cả là dữ liệu chữ và ảnh trong Kho-chung/AI, không có mã nào được chạy từ đây
const fs = require('fs');
const path = require('path');

const KV = ['kenh', 'cong-thuc', 'nhan-vat', 'ky-nang', 'bai-hoc'];
const fileOf = (dir, name) => { if (!KV.includes(name)) throw new Error('Không có mục này'); return path.join(dir, `${name}.json`); };
const load = (dir, name) => { try { const v = JSON.parse(fs.readFileSync(fileOf(dir, name), 'utf8')); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
function save(dir, name, list) {
  if (!Array.isArray(list)) throw new Error('Dữ liệu không hợp lệ');
  const text = JSON.stringify(list.slice(0, name === 'bai-hoc' ? 1200 : 200), null, 1);
  if (text.length > 2e7) throw new Error('Kho quá lớn');
  fs.mkdirSync(dir, { recursive: true });
  const file = fileOf(dir, name);
  fs.writeFileSync(`${file}.tmp`, text);
  fs.renameSync(`${file}.tmp`, file);
  return { ok: true };
}
// Ảnh mẫu của nhân vật chép về kho nên dự án khác vẫn dùng được
function keepPic(dir, file) {
  const ext = path.extname(String(file)).toLowerCase();
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) throw new Error('Ảnh mẫu phải là png, jpg hoặc webp');
  const st = fs.statSync(file);
  if (st.size > 30 * 1024 * 1024) throw new Error('Ảnh mẫu quá lớn');
  const box = path.join(dir, 'anh');
  if (path.dirname(path.resolve(file)) === path.resolve(box)) return path.resolve(file);
  fs.mkdirSync(box, { recursive: true });
  const to = path.join(box, `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${ext}`);
  fs.copyFileSync(file, to);
  return to;
}
function dropPics(dir, files) {
  const box = path.resolve(dir, 'anh');
  for (const f of files || []) if (path.dirname(path.resolve(String(f))) === box) fs.rmSync(path.resolve(String(f)), { force: true });
}

// ===== KỸ NĂNG TỪ GITHUB: chỉ tải tệp .md, chỉ từ GitHub, không chạy gì =====
const RAW = 'raw.githubusercontent.com';
const API = 'api.github.com';
const PART = /^[\w.-]{1,100}$/;
function parseLink(link) {
  let u;
  try { u = new URL(String(link || '').trim()); } catch (_) { throw new Error('Dán địa chỉ GitHub, ví dụ https://github.com/nguoi/kho'); }
  if (u.protocol !== 'https:' || u.username || u.port || !['github.com', 'www.github.com', RAW].includes(u.hostname)) throw new Error('Chỉ nhận địa chỉ https://github.com');
  let p;
  try { p = u.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch (_) { throw new Error('Địa chỉ GitHub không hợp lệ'); }
  if (p.length < 2 || !PART.test(p[0]) || !PART.test(p[1].replace(/\.git$/, ''))) throw new Error('Địa chỉ cần có tên người và tên kho');
  const [owner, repo0, ...rest] = p;
  const repo = repo0.replace(/\.git$/, '');
  let [ref, at] = ['HEAD', []];
  if (u.hostname === RAW) [ref, ...at] = rest; else if (['tree', 'blob', 'raw'].includes(rest[0])) [, ref, ...at] = rest; else if (rest.length) throw new Error('Chỉ nhận trang kho, thư mục hoặc tệp .md');
  if (![ref || 'HEAD', ...at].every((x) => /^[\p{L}\p{N}_@+ .()-]{1,120}$/u.test(x) && x !== '..' && x !== '.')) throw new Error('Đường dẫn trong kho có ký tự lạ');
  return { owner, repo, ref: ref || 'HEAD', at };
}
async function fetchText(fetch, url, most) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || ![RAW, API].includes(u.hostname)) throw new Error('Địa chỉ không được phép');
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch(url, { redirect: 'error', signal: c.signal, credentials: 'omit', headers: { Accept: u.hostname === API ? 'application/vnd.github+json' : 'text/plain', 'User-Agent': 'FrameLab' } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub đang giới hạn lượt tải, thử lại sau ít phút' : `GitHub báo lỗi ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length > most) throw new Error('Tệp quá lớn');
    if (b.includes(0)) throw new Error('Tệp không phải chữ');
    return b.toString('utf8');
  } finally { clearTimeout(t); }
}
const tidy = (s) => String(s).replace(/^\uFEFF/, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069]|[\u{E0000}-\u{E007F}]/gu, '');
function titleOf(md, spare) {
  const head = /^---\s*\n([\s\S]*?)\n---/.exec(md);
  const nm = head && /^name:\s*["']?(.+?)["']?\s*$/m.exec(head[1]);
  const h1 = /^#\s+(.+)$/m.exec(md);
  return tidy((nm && nm[1]) || (h1 && h1[1]) || spare).replace(/[*_`<>[\]]/g, '').trim().slice(0, 60) || spare;
}
async function skill(fetch, link) {
  const { owner, repo, ref, at } = parseLink(link);
  const raw = (p) => `https://${RAW}/${owner}/${repo}/${encodeURIComponent(ref)}/${p.map(encodeURIComponent).join('/')}`;
  const leaf = at[at.length - 1] || '';
  if (/\.\w+$/.test(leaf) && !/\.(md|markdown)$/i.test(leaf)) throw new Error('Chỉ nhận tệp .md');
  const tries = /\.(md|markdown)$/i.test(leaf) ? [at] : [[...at, 'SKILL.md'], ...(at.length ? [] : [['skill', 'SKILL.md']])];
  let hit = null;
  for (const p of tries) { const text = await fetchText(fetch, raw(p), 300000); if (text !== null) { hit = [p, text]; break; } }
  if (!hit && !/\.(md|markdown)$/i.test(leaf)) {
    // Kho có nhiều kỹ năng: hỏi danh sách tệp, lấy SKILL.md đầu tiên trong thư mục được chỉ
    const tree = JSON.parse(await fetchText(fetch, `https://${API}/repos/${owner}/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`, 2e7) || '{}');
    const all = (tree.tree || []).filter((x) => x.type === 'blob' && x.size < 300000).map((x) => String(x.path));
    const under = all.filter((p) => !at.length || p.startsWith(`${at.join('/')}/`));
    const many = under.filter((p) => /(^|\/)SKILL\.md$/i.test(p));
    if (many.length > 1) return { ok: true, choose: many.slice(0, 60).map((p) => ({ name: p.split('/').slice(-2)[0] || repo, url: `https://github.com/${owner}/${repo}/blob/${ref}/${p.split('/').map(encodeURIComponent).join('/')}` })) };
    const one = many[0] || under.find((p) => /(^|\/)README\.md$/i.test(p));
    if (one) { const p = one.split('/'); const text = await fetchText(fetch, raw(p), 300000); if (text !== null) hit = [p, text]; }
  }
  if (!hit) throw new Error('Không thấy tệp SKILL.md trong kho này');
  const text = tidy(hit[1]);
  return { ok: true, skill: { name: titleOf(text, hit[0].slice(-2)[0] || repo), url: `https://github.com/${owner}/${repo}/blob/${ref}/${hit[0].join('/')}`, text } };
}
module.exports = { KV, load, save, keepPic, dropPics, parseLink, skill, titleOf };
