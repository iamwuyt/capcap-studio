// Gói mã nguồn mở vào app: GL Transitions, PixelFX, three.js. Chạy lại khi muốn lấy bản mới:
//   EXT=thư mục chứa gl-transitions và pixelfx, BLD=thư mục có node_modules/esbuild và three
//   node scripts/ext/build.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const { EXT, BLD } = process.env;
const vendor = path.join(ROOT, 'renderer', 'vendor');
fs.mkdirSync(vendor, { recursive: true });

// ===== GL Transitions: tên tiếng Việt trong gl-ten.txt, mã GLSL bỏ chú thích và khoảng trắng thừa =====
const GROUPS = { giay: 'Giấy và vải', hinh: 'Mở hình', lua: 'Lửa', luoi: 'Lưới ô', may: 'Máy quay 3D', meo: 'Méo hình', mo: 'Mờ và tan', nuoc: 'Nước và khói', quet: 'Quét', retro: 'Nhiễu và retro', sang: 'Ánh sáng', vat: 'Vật thể', ve: 'Vẽ và in' };
const rows = fs.readFileSync(path.join(__dirname, 'gl-ten.txt'), 'utf8').trim().split('\n').map((l) => l.split('|'));
const shaders = {};
const authors = {};
for (const [id] of rows) {
  const src = fs.readFileSync(path.join(EXT, 'gl-transitions', 'transitions', `${id}.glsl`), 'utf8');
  const license = /License:\s*(.+)/.exec(src)[1].trim();
  if (!/^(MIT|BSD)/.test(license)) throw new Error(`${id}: ${license}`);
  authors[id] = [/Authors?:\s*(.+)/i.exec(src)[1].trim(), license];
  // Tham số có giá trị mặc định thành hằng số để chỉ cần hai ảnh và tiến độ
  let s = src.replace(/^(\s*uniform\s+\w+\s+\w+)\s*\/\*\s*=\s*(.+?)\s*\*\/\s*;/gm, '$1; // = $2').replace(/^[ \t]*uniform\s+(\w+)\s+(\w+)\s*;\s*\/\/\s*(?:@[^=]*)?=\s*([^\n]+)$/gm, (_, type, name, def) => {
    let v = def.replace(/\s*\/\/.*$/, '').trim().replace(/;$/, '');
    if (type === 'float' && /^-?\d+$/.test(v)) v += '.0';
    return `const ${type} ${name} = ${v};`;
  });
  s = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').split('\n').map((l) => (l.trim().startsWith('#') ? `\n${l.trim()}\n` : ` ${l.trim()}`)).join('').replace(/[ \t]+/g, ' ').replace(/ ?([;,{}()=+*/<>?:-]) ?/g, '$1').replace(/\n+/g, '\n').trim();
  if (/\buniform\b/.test(s)) throw new Error(`${id}: còn tham số chưa có giá trị`);
  shaders[id] = s;
}
fs.writeFileSync(path.join(vendor, 'gl-shaders.js'), `/* GL Transitions, giấy phép MIT và BSD, xem THIRD_PARTY_NOTICES.md. Do scripts/ext/build.js ghi */\n(function(r,f){if(typeof module==='object'&&module.exports)module.exports=f();else r.FrameLabGlShaders=f()})(typeof self!=='undefined'?self:this,function(){return ${JSON.stringify(shaders)}});\n`);
fs.writeFileSync(path.join(ROOT, 'renderer', 'js', 'gl-list.js'), `/* FrameLab Studio - Danh sách chuyển tiếp GL. Do scripts/ext/build.js ghi, không sửa tay */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabGlList = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const GROUPS = ${JSON.stringify(GROUPS)};
  const ROWS = \`
${rows.map((r) => r.join('|')).join('\n')}
\`.trim().split('\\n').map((l) => l.split('|'));
  return ROWS.map(([gl, name, g]) => ({ id: \`gl_\${gl}\`, name, group: GROUPS[g], tr: { gl } }));
});
`);

// ===== PixelFX và three.js =====
if (BLD) {
  const esbuild = require(path.join(BLD, 'node_modules', 'esbuild'));
  const pack = (code, name, file, banner) => esbuild.buildSync({ stdin: { contents: code, resolveDir: BLD, loader: 'js' }, bundle: true, minify: true, format: 'iife', globalName: name, outfile: path.join(vendor, file), legalComments: 'none', banner: { js: banner }, footer: { js: `if(typeof module==='object'&&module.exports)module.exports=${name};` } });
  const px = path.join(EXT, 'pixelfx', 'src');
  pack(`export { createFrame, clearFrame, createFx, composite } from ${JSON.stringify(`${px}/core/index.js`)};export { categories } from ${JSON.stringify(`${px}/fx/categories.js`)};export { effects } from ${JSON.stringify(`${px}/fx/index.js`)};`, 'PixelFx', 'pixelfx.js', '/* PixelFX, giấy phép MIT, Copyright (c) 2026 Patch và Hugo Duprez */');
  // TTFLoader của three tải opentype.js từ mạng, app chạy không mạng nên gói luôn vào
  fs.writeFileSync(path.join(BLD, 'ttf-loader.js'), fs.readFileSync(path.join(BLD, 'node_modules/three/examples/jsm/loaders/TTFLoader.js'), 'utf8').replace(/https:\/\/[^'"]*opentype\.js[^'"]*/, 'opentype.js'));
  pack("export * from 'three';export { TTFLoader } from './ttf-loader.js';export { Font } from 'three/addons/loaders/FontLoader.js';export { TextGeometry } from 'three/addons/geometries/TextGeometry.js';export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';", 'THREE', 'three.js', '/* three.js, giấy phép MIT, Copyright (c) 2010-2026 three.js authors */');
}
const list = Object.entries(authors).map(([id, [a, l]]) => `${id} (${a}${l === 'MIT' ? '' : `, ${l}`})`).join(', ');
fs.writeFileSync(path.join(__dirname, 'gl-tacgia.txt'), `${list}\n`);
for (const f of fs.readdirSync(vendor)) console.log(f, fs.statSync(path.join(vendor, f)).size);

// Danh sách hiệu ứng pixel: tên tiếng Việt trong px-ten.txt, cỡ và độ dài lấy từ gói PixelFX
const { effects } = require(path.join(vendor, 'pixelfx.js'));
const px = fs.readFileSync(path.join(__dirname, 'px-ten.txt'), 'utf8').trim().split('\n').flatMap((l) => {
  const [head, body] = l.split('|');
  const [cat, group] = head.split(':');
  return body.split(',').map((x) => { const [n, name] = x.split('='); const m = effects[`${cat}/${n}`].meta; return [`${cat}/${n}`, name, group, m.size[0], m.size[1], m.duration, m.loop ? 1 : 0]; });
});
const miss = Object.keys(effects).filter((id) => !px.some((x) => x[0] === id));
if (miss.length) throw new Error(`Chưa có tên: ${miss}`);
fs.writeFileSync(path.join(ROOT, 'renderer', 'js', 'px-list.js'), `/* FrameLab Studio - Danh sách hiệu ứng pixel. Do scripts/ext/build.js ghi, không sửa tay */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabPxList = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return [
${px.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}
  ].map(([id, name, group, w, h, secs, loop]) => ({ id, name, group, w, h, secs, loop: Boolean(loop) }));
});
`);

// ===== Phong cách cho Xưởng cảnh =====
const names = Object.fromEntries(fs.readFileSync(path.join(__dirname, 'style-ten.txt'), 'utf8').trim().split('\n').map((l) => l.split('|')));
const GROUP = { '01-product-launch': 'Ra mắt sản phẩm', '02-viral-shorts': 'Mạng xã hội', '03-ai-tech': 'Công nghệ', '04-documentary': 'Phim tài liệu', '05-finance-maps': 'Kinh tế và bản đồ', '06-science-3d': 'Khoa học và 3D', '07-courses-books': 'Kiến thức', '08-creative-brand': 'Sáng tạo thương hiệu' };
const styles = require('./style-goc').map(([id, name, group, pal, fonts, look, move]) => ({ id, name, group, pal: pal.split(' '), fonts, look, move, from: 'framelab' }));
const EV = path.join(EXT, 'sk', 'explainer-video', 'styles');
const short = (s, n) => { const t = String(s || '').replace(/\*\*|`|\[([^\]]*)\]\([^)]*\)/g, (m, a) => a || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n).replace(/[^.;,]*$/, '').replace(/[.;,]$/, '')}.` : t; };
for (const d of fs.readdirSync(EV)) {
  const f = path.join(EV, d, 'style.json');
  if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!names[j.order]) throw new Error(`Thiếu tên phong cách ${j.order} ${d}`);
  styles.push({ id: `ev-${j.id}`, name: names[j.order], group: GROUP[j.station], pal: j.palette.slice(0, 6), fonts: '', look: `${j.titleEn}. ${short(j.taglineEn, 220)} Elements: ${j.tech.join(', ')}`, move: `Best for: ${j.bestForEn.slice(0, 2).join('; ')}`, from: 'explainer', n: j.order });
}
styles.sort((a, b) => (a.n || 0) - (b.n || 0));
const CV = path.join(EXT, 'sk', 'claude-video-skills');
// Bảng màu xếp lại theo thứ tự nền, chữ, nhấn
const CV_PAL = {
  chibi: '#1d120c #fff4e6 #f0883e #ffd9a0 #8f8379', clay: '#f4f2ee #1b1715 #cf6a52 #9b948d #e2ddd8', cutout: '#ececec #363636 #3446f0 #ffffff #cfcfcf', cutscene: '#0f1020 #ffffff #ffc63a #4ff0e0 #e01f26',
  'dev-claude-reel': '#111111 #ffffff #d97757 #5b8def #2a2a2a', glow: '#000000 #ffffff #3f52ff #8f9cff #2b4bff', halftone: '#f3eadb #151515 #c62a20 #5b5e66 #3446f0', ink: '#0c0c0c #f4f4f1 #e9c46a #dbe5f0 #2b1306',
  lantern: '#10181c #d7fbf4 #f2b13b #a9e6dd #ffd27a', lyric: '#2a2f8f #ffffff #ff7ac6 #aab2ff #dcdfff', mannequin: '#14161a #e8ecf5 #c23b34 #2c7af3 #d6d4cc', paper: '#f3e6cf #1d1d1f #e8784a #2f9e57 #d23a2a',
  pixel: '#f9fbf6 #0c0d09 #eb511a #d4725a #e5e7e1', prism: '#140a2e #ffffff #ff4fb8 #3fe0ff #9b7bff', sandbox: '#fdfcfa #1d1b19 #d9775a #e6fd5e #ffffff', stamp: '#141518 #f3f3f1 #e24fd6 #c42fb8 #f070e4',
  toybox: '#bfe3f7 #1f2a44 #e8763a #3a6fc4 #2f9e8f', voxel: '#141414 #fff3e0 #e8784a #2fae5a #2b2420'
};
const CV_LOOK = { 'dev-claude-reel': 'Cinematic vertical 3D reel: two characters talk at a night desk, moody key light, large subtitles between them, the camera cuts to whoever speaks' };
const { execFileSync } = require('child_process');
for (const f of execFileSync('git', ['-C', CV, 'ls-tree', '-r', '--name-only', 'HEAD'], { encoding: 'utf8' }).split('\n').filter((x) => /skills\/[^/]+\/SKILL\.md$/.test(x))) {
  const id = f.split('/')[1];
  const text = execFileSync('git', ['-C', CV, 'show', `HEAD:${f}`], { encoding: 'utf8', maxBuffer: 1e8 });
  const desc = /^description:\s*(.+)$/m.exec(text)[1].replace(/^['"]/, '');
  const look = short((/format\s*(?:-|,|:)\s*(.+)/i.exec(desc) || /look\s*-\s*(.+)/i.exec(desc) || [0, desc])[1].replace(/\bElevenLabs\b|headless Chrome|ffmpeg/gi, ''), 620).replace(/pixel-Claude|orange Claude block|Claude itself|"?Claude"? character|small Clawd-style critter/gi, 'mascot');
  const pal = CV_PAL[id].split(' ');
  if (!names[id]) throw new Error(`Thiếu tên phong cách ${id}`);
  styles.push({ id: `cv-${id}`, name: names[id], group: 'Bộ kỹ năng video', pal, fonts: '', look: CV_LOOK[id] || look, move: 'One strong picture per spoken beat, hard cuts on key words', from: 'skills' });
}
require('./style-mythuat').forEach(([id, name, pal, fonts, look, move]) => styles.push({ id: `mt-${id}`, name, group: 'Mỹ thuật', pal: pal.split(' '), fonts, look, move, from: 'huashu' }));
const dup = styles.map((s) => s.name).filter((n, i, l) => l.indexOf(n) !== i);
if (dup.length) throw new Error(`Trùng tên phong cách: ${dup}`);
fs.writeFileSync(path.join(ROOT, 'renderer', 'js', 'style-list.js'), `/* FrameLab Studio - Phong cách cho Xưởng cảnh. Do scripts/ext/build.js ghi, không sửa tay.
   Nguồn: FrameLab; Explainer Video (MIT, © 2026 Crazy Mei); Claude Video Skills (MIT, © 2026 NiklasMVP); Huashu Art Motion (MIT, © 2026 花叔) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabStyles = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return [
${styles.map(({ n, ...s }) => `    ${JSON.stringify(s)}`).join(',\n')}
  ];
});
`);
console.log('phong cách', styles.length);

// ===== Cú máy: chọn và viết gọn từ các thẻ của Video ShotCraft =====
const shots = fs.readFileSync(path.join(__dirname, 'shot-ten.txt'), 'utf8').trim().split('\n').map((l) => { const [id, name, how] = l.split('|'); if (!how) throw new Error(`Cú máy thiếu mô tả: ${l}`); return { id, name, how }; });
fs.writeFileSync(path.join(ROOT, 'renderer', 'js', 'shot-list.js'), `/* FrameLab Studio - Cú máy và cách vào cảnh. Do scripts/ext/build.js ghi, không sửa tay.
   Viết gọn lại theo các thẻ của Video ShotCraft (Apache-2.0, © 2026 Wei Yihao) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabShots = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return [
${shots.map((s) => `    ${JSON.stringify(s)}`).join(',\n')}
  ];
});
`);
console.log('cú máy', shots.length);
