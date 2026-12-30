// Dựng ảnh mẫu tĩnh cho mọi hiệu ứng, chuyển tiếp, hiệu ứng chữ, motion. Chạy lại khi thêm hoặc sửa mẫu:
//   npx electron scripts/make-posters.js [--them: chỉ mẫu mới]        (KHO_DIR=thư mục nhánh kho-tai-nguyen để lấy phông không cần mạng)
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets', 'mau');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'mau-')));
if (process.env.KHO_DIR) {
  const online = require('../electron/online-assets');
  online.downloadKho = async (rel, _b, dir) => { const t = path.join(dir, path.basename(rel)); fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(path.join(process.env.KHO_DIR, rel), t); return t; };
}
require('../electron/main.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Chạy trong trang: chọn khung đẹp nhất của từng mẫu rồi ghép vào tấm ảnh lớn
const page = async (COLS, ROWS, MORE) => {
  const ctx = window.FrameLabTools.context();
  const Fx = window.FrameLabFxPack;
  const Motion = window.FrameLabMotion;
  const Cat = window.FrameLabCatalog;
  const SIZE = window.FrameLabPosters.SIZE;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const data = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 16) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return (s * 16) / a.length / 3 / 255; };
  const detail = (a) => { let m = 0; let q = 0; let n = 0; for (let i = 0; i < a.length; i += 16) { m += a[i + 1]; q += a[i + 1] ** 2; n += 1; } return Math.sqrt(Math.max(0, q / n - (m / n) ** 2)) / 128; };
  const ink = (a) => { let s = 0; for (let i = 3; i < a.length; i += 16) s += a[i]; return (s * 16) / a.length / 255; };
  const lists = {
    effect: Cat.VIDEO_EFFECTS.filter((e) => e.fx).map((e) => e.id),
    trans: Cat.VIDEO_TRANSITIONS.filter((e) => e.tr).map((e) => e.id),
    textfx: window.FrameLabTextFx.LIST.map((e) => e.id),
    motion: Motion.TEMPLATES.map((t) => t.id)
  };
  // Chế độ --them: chỉ dựng mẫu chưa có ảnh, ghi thành tấm mới nối sau các tấm cũ
  const from = {};
  for (const k of Object.keys(lists)) { from[k] = 0; if (MORE) { from[k] = window.FrameLabPosters.LISTS[k].length; lists[k] = lists[k].filter((id) => !window.FrameLabPosters.at(k, id)); if (!lists[k].length) delete lists[k]; } }
  const out = { sheets: [], lists: {}, bad: [] };
  for (const [kind, ids] of Object.entries(lists)) {
    const [w, h] = SIZE[kind];
    const cv = mk(w, h);
    const g = cv.getContext('2d', { willReadFrequently: true });
    const draw = (id, t) => { g.reset(); ctx.paintDemo(kind, g, w, h, t, id, cv); return data(cv); };
    // Lần vẽ đầu chỉ để nạp ảnh nền
    draw(ids[0], 0.1); await new Promise((r) => setTimeout(r, 1200));
    let sceneA; let sceneB; let plain;
    if (kind === 'trans') { sceneA = draw(ids[0], 0).slice(); sceneB = draw(ids[0], 1.9).slice(); }
    if (kind === 'effect') { Fx.add({ effects: [['_goc', '_', {}]] }); plain = draw('_goc', 0).slice(); }
    out.lists[kind] = [];
    for (let at = 0; at < ids.length; at += COLS * ROWS) {
      const part = ids.slice(at, at + COLS * ROWS);
      const sheet = mk(w * COLS, h * ROWS);
      const sg = sheet.getContext('2d');
      for (const [i, id] of part.entries()) {
        cv._demo = null;
        let times; let score;
        if (kind === 'effect') {
          times = [0.35, 0.6, 0.85, 1.1, 1.3, 1.65, 2.1, 2.7];
          score = (d) => Math.min(diff(d, plain), 0.22) * Math.min(1, detail(d) * 3);
        } else if (kind === 'trans') {
          times = [0.3, 0.38, 0.45, 0.5, 0.55, 0.62, 0.7].map((p) => 0.4 + p * 0.9);
          score = (d) => Math.min(diff(d, sceneA), diff(d, sceneB)) * Math.min(1, detail(d) * 2.4);
        } else if (kind === 'textfx') {
          times = [0.12, 0.2, 0.3, 0.42, 0.6, 0.8, 1.05, 1.3, 2.2];
          const rest = draw('ch_random', 1.6).slice();
          const full = ink(rest);
          score = (d) => diff(d, rest) * Math.min(1, ink(d) / full / 0.62) ** 2 + 0.0001 * ink(d);
        } else {
          const tpl = Motion.get(id);
          await ctx.loadFonts(ctx.fontsOfMotion({ fontFamily: tpl.font, mg: Motion.create(id, tpl.demo) })).catch((e) => out.bad.push(`${id}: ${e.message}`));
          times = [0.45, 0.6, 0.7, 0.78].map((k) => k * tpl.demo.duration);
          score = (d) => ink(d) + 0.3 * detail(d);
        }
        let best = [-1, 0];
        for (const t of times) { const s = score(draw(id, t)); if (s > best[0]) best = [s, t]; }
        const d = draw(id, best[1]);
        if (!(ink(d) > 0.004)) out.bad.push(`${id}: trống`);
        sg.drawImage(cv, (i % COLS) * w, Math.floor(i / COLS) * h);
      }
      out.lists[kind].push(part);
      out.sheets.push([`${kind}-${from[kind] + at / (COLS * ROWS)}.webp`, sheet.toDataURL('image/webp', kind === 'motion' ? 0.72 : 0.66)]);
    }
  }
  return out;
};

const MORE = process.argv.includes('--them');
app.whenReady().then(async () => {
  try {
    await sleep(4000);
    const w = BrowserWindow.getAllWindows()[0];
    const [COLS, ROWS] = [10, 6];
    const r = await w.webContents.executeJavaScript(`(${page})(${COLS}, ${ROWS}, ${MORE})`, true);
    if (MORE) for (const [k, v] of Object.entries(require('../renderer/js/posters').LISTS)) r.lists[k] = [...v.map((x) => x.split(' ')), ...(r.lists[k] || [])];
    else fs.rmSync(OUT, { recursive: true, force: true });
    fs.mkdirSync(OUT, { recursive: true });
    let total = 0;
    for (const [name, url] of r.sheets) { const b = Buffer.from(url.split(',')[1], 'base64'); total += b.length; fs.writeFileSync(path.join(OUT, name), b); }
    const file = path.join(ROOT, 'renderer', 'js', 'posters.js');
    const js = fs.readFileSync(file, 'utf8').replace(/(const LISTS = )[\s\S]*?(;\n  \/\/ HẾT)/, (_m, a, b) => a + JSON.stringify(Object.fromEntries(Object.entries(r.lists).map(([k, v]) => [k, v.map((x) => x.join(' '))])), null, 2).replace(/\n/g, '\n  ').replace(/"(\w+)": \[/g, '$1: [').replace(/"/g, "'") + b);
    fs.writeFileSync(file, js);
    console.log(`MAU ${r.sheets.length} tấm, ${(total / 1e6).toFixed(2)} MB`, r.bad.length ? r.bad : '');
  } catch (e) { console.log('MAU LOI', e); }
  app.exit(0);
});
