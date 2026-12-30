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
fs.writeFileSync(path.join(vendor, 'gl-shaders.js'), `/* GL Transitions, giấy phép MIT và BSD, xem THIRD_PARTY_NOTICES.md. Do scripts/ext/build.js ghi */\n(function(r,f){if(typeof module==='object'&&module.exports)module.exports=f();else r.CapCapGlShaders=f()})(typeof self!=='undefined'?self:this,function(){return ${JSON.stringify(shaders)}});\n`);
fs.writeFileSync(path.join(ROOT, 'renderer', 'js', 'gl-list.js'), `/* CapCap Studio - Danh sách chuyển tiếp GL. Do scripts/ext/build.js ghi, không sửa tay */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CapCapGlList = factory();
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
fs.writeFileSync(path.join(ROOT, 'renderer', 'js', 'px-list.js'), `/* CapCap Studio - Danh sách hiệu ứng pixel. Do scripts/ext/build.js ghi, không sửa tay */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CapCapPxList = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return [
${px.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}
  ].map(([id, name, group, w, h, secs, loop]) => ({ id, name, group, w, h, secs, loop: Boolean(loop) }));
});
`);
