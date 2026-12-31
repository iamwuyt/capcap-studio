// Kho mẫu trên mạng: cảnh mẫu, phong cách phim, prompt mẫu. Chỉ tải khi người dùng bấm, giữ lại trên máy để lần sau mở ngay.
// Mọi địa chỉ ghim theo commit nên nội dung không đổi sau lưng ứng dụng
const fs = require('fs');
const path = require('path');
const https = require('https');
const online = require('./online-assets');

const CANH = 'https://raw.githubusercontent.com/iamwuyt/framelab/ccd624cf8e0fc39916736fef7b8d3712721f63d3/canh/';
const PHIM = 'https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/439b98af08b04400f8fd8a8dd19cd773c0c96532/styles/';
const PROMPT = 'https://raw.githubusercontent.com/yihui-dev/awesome-opus5-5-videos/100c705e2c724a3133ab9ed73326f15c6a2a769b/data/videos.json';
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const POSTER = /^https:\/\/media\.skillry\.dev\/[\w./-]{1,200}\.(webp|jpe?g|png)$/;

let dir = '';
const setup = (d) => { dir = d; };
const need = (id) => { if (!ID.test(String(id || ''))) throw new Error('Mã mẫu không hợp lệ'); return String(id); };
const nice = (err) => (err.status === 404 ? 'Mẫu này không còn trong kho' : /ENOTFOUND|ECONN|EAI_AGAIN|Hết thời gian/.test(err.message) ? 'Không có mạng, thử lại sau' : err.message);
async function file(url, name, get) { try { return await online.saveTo(url, path.join(dir, name), get); } catch (err) { throw new Error(nice(err)); } }

async function scene(id, get) {
  const f = await file(`${CANH}${need(id)}.json`, `canh_${id}.json`, get);
  let p;
  try { p = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { fs.rmSync(f, { force: true }); throw new Error('Mẫu tải về bị hỏng, thử lại'); }
  if (!p || typeof p.html !== 'string' || !Array.isArray(p.f)) throw new Error('Mẫu không đúng dạng');
  return p;
}
// Bản mô tả phong cách của Lemo-Opuscar (CC BY-NC 4.0): đọc tại chỗ, không đóng gói theo app
async function style(id, get) {
  const f = await file(`${PHIM}${need(id)}/STYLE.md`, `phim_${id}.md`, get);
  return fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '').slice(0, 24000);
}
// Danh sách prompt kèm tên tác giả và bài gốc
async function prompts(get) {
  const f = await file(PROMPT, 'prompt_100c705.json', get);
  const list = JSON.parse(fs.readFileSync(f, 'utf8'));
  return (Array.isArray(list) ? list : []).filter((x) => x && ID.test(x.slug) && x.prompt).map((x) => ({
    id: x.slug, by: String(x.author || '').slice(0, 40), page: /^https:\/\/x\.com\/[\w/]+$/.test(x.post_url || '') ? x.post_url : '', cat: String(x.category || ''),
    prompt: String(x.prompt).slice(0, 20000), part: Boolean(x.prompt_partial), pic: POSTER.test(x.poster_url || '') ? x.poster_url : '', at: x.added || ''
  }));
}
const fetchPic = (url) => new Promise((resolve, reject) => {
  const req = https.get(url, { timeout: 20000, headers: { 'User-Agent': 'FrameLab', Accept: 'image/*' } }, (res) => { if (res.statusCode !== 200) { res.resume(); reject(new Error(`HTTP ${res.statusCode}`)); } else resolve(res); });
  req.on('error', reject); req.on('timeout', () => req.destroy(new Error('Hết thời gian chờ')));
});
async function poster(id, url, get = fetchPic) {
  if (!POSTER.test(String(url || ''))) throw new Error('Ảnh không hợp lệ');
  return online.saveTo(url, path.join(dir, 'anh', `${need(id)}${path.extname(new URL(url).pathname)}`), get);
}
module.exports = { setup, scene, style, prompts, poster, CANH };
