// Lottie: đọc .json, .lottie và xuất clip thành Lottie chạy được trên web, app
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { unzip } = require('./ext-tools');

const BIG = 24 * 1024 * 1024;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const check = (d) => { if (!d || typeof d !== 'object' || !Array.isArray(d.layers) || !(Number(d.fr) > 0) || !(Number(d.op) > Number(d.ip || 0)) || !(Number(d.w) > 0 && Number(d.h) > 0)) throw new Error('Tệp không phải Lottie'); return d; };
// Ảnh đi kèm được nhúng thẳng, không để lại địa chỉ ra ngoài
function embed(d, find) {
  for (const a of d.assets || []) {
    if (!a || a.layers || !a.p || /^data:image\//.test(a.p)) continue;
    const got = find(String(a.p));
    if (got) Object.assign(a, { u: '', p: got, e: 1 }); else Object.assign(a, { u: '', p: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', e: 1 });
  }
  return d;
}
const uri = (f) => { const m = MIME[path.extname(f).toLowerCase()]; return m && fs.existsSync(f) && fs.statSync(f).size < BIG ? `data:${m};base64,${fs.readFileSync(f).toString('base64')}` : ''; };
function read(file) {
  if (fs.statSync(file).size > BIG) throw new Error('Tệp Lottie quá lớn');
  const name = path.basename(file).replace(/\.\w+$/, '');
  if (!/\.lottie$/i.test(file)) {
    let d;
    try { d = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (_) { throw new Error('Tệp không phải Lottie'); }
    const near = path.dirname(path.resolve(file));
    return { ok: true, name, data: embed(check(d), (p) => { const base = path.basename(p); return uri(path.join(near, 'images', base)) || uri(path.join(near, base)); }) };
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lottie-'));
  try {
    unzip(file, tmp, /^(a(nimations)?|i(mages)?)\/[\w .()-]+\.(json|png|jpe?g|webp|svg)$/i);
    const box = ['a', 'animations'].map((x) => path.join(tmp, x)).find((x) => fs.existsSync(x));
    const first = box && fs.readdirSync(box).find((x) => /\.json$/i.test(x));
    if (!first) throw new Error('Tệp .lottie không có hoạt hình');
    const d = check(JSON.parse(fs.readFileSync(path.join(box, first), 'utf8')));
    return { ok: true, name, data: embed(d, (p) => uri(path.join(tmp, 'i', path.basename(p))) || uri(path.join(tmp, 'images', path.basename(p)))) };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
// Mỗi khung là một ảnh WebP trong suốt; giới hạn cỡ và số khung để tệp còn nhẹ
async function write(p, out, ffmpeg) {
  const fps = Math.max(6, Math.min(30, Number(p.fps) || 15));
  const secs = Math.min(Number(p.secs) || 1, 180 / fps);
  const side = Math.max(120, Math.min(1080, Number(p.side) || 540));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lottie-'));
  try {
    const still = /\.(png|jpe?g|webp)$/i.test(p.file);
    const args = ['-v', 'error', ...(still ? [] : ['-ss', String(Math.max(0, Number(p.from) || 0))]), ...(/\.webm$/i.test(p.file) ? ['-c:v', 'libvpx-vp9'] : []), '-i', p.file, ...(still ? ['-frames:v', '1'] : ['-t', String(secs * (Number(p.speed) || 1))]),
      '-vf', `${still ? '' : `setpts=PTS/${Number(p.speed) || 1},fps=${fps},`}scale='if(gt(iw,ih),min(${side},iw),-2)':'if(gt(iw,ih),-2,min(${side},ih))',format=rgba`, path.join(tmp, '%04d.png')];
    const run = (a) => new Promise((ok, no) => { const c = spawn(ffmpeg, a, { windowsHide: true }); let e = ''; c.stderr.on('data', (d) => { e = (e + d).slice(-800); }); c.on('error', no); c.on('close', (code) => (code ? no(new Error(e.trim().split('\n').pop() || 'Không đọc được khung hình')) : ok())); });
    await run(args);
    const list = fs.readdirSync(tmp).filter((f) => /\.png$/.test(f)).sort();
    if (!list.length) throw new Error('Clip không có hình');
    await run(['-v', 'error', '-i', path.join(tmp, '%04d.png'), '-c:v', 'libwebp', '-pix_fmt', 'yuva420p', '-quality', '82', '-f', 'image2', path.join(tmp, '%04d.webp')]);
    const png = fs.readFileSync(path.join(tmp, list[0]));
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    const total = still ? Math.max(1, Math.round(secs * fps)) : list.length;
    const ks = { o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [w / 2, h / 2, 0] }, a: { a: 0, k: [w / 2, h / 2, 0] }, s: { a: 0, k: [100, 100, 100] } };
    const data = { v: '5.7.0', fr: fps, ip: 0, op: total, w, h, nm: String(p.name || 'FrameLab').slice(0, 60), ddd: 0, assets: list.map((f, i) => ({ id: `k${i}`, w, h, u: '', p: `data:image/webp;base64,${fs.readFileSync(path.join(tmp, f.replace('.png', '.webp'))).toString('base64')}`, e: 1 })), layers: list.map((_, i) => ({ ddd: 0, ind: i + 1, ty: 2, nm: `k${i}`, refId: `k${i}`, sr: 1, ks, ao: 0, ip: still ? 0 : i, op: still ? total : i + 1, st: 0, bm: 0 })) };
    fs.writeFileSync(out, JSON.stringify(data));
    return { ok: true, filePath: out, frames: list.length, bytes: fs.statSync(out).size };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
module.exports = { read, write, check, embed };
