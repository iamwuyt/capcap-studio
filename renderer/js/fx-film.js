/* FrameLab Studio - Giả lập phim và ảnh xưa: hạt phim thật (trộn overlay), quầng sáng đỏ, giấy ố, bụi xước. Xem trước và bản xuất dùng chung hàm vẽ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fx-pack'));
  else factory(root.FrameLabFxPack);
})(typeof self !== 'undefined' ? self : this, function (X) {
  const { rnd, num, grade, toneMap, TAU, clamp01 } = X.kit;
  const FPS = 24;
  const frameOf = (t, fps = FPS) => Math.floor(t * fps + 1e-6);
  const box = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // Số ngẫu nhiên phân phối chuẩn, có hạt giống để mọi lần dựng đều giống nhau
  function gauss(n, seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    const o = new Float32Array(n);
    for (let i = 0; i < n; i += 2) { const r = Math.sqrt(-2 * Math.log(u() + 1e-9)); const q = TAU * u(); o[i] = r * Math.cos(q); if (i + 1 < n) o[i + 1] = r * Math.sin(q); }
    return o;
  }
  // Làm mềm vòng quanh mép để tấm hạt ghép liền không lộ đường nối, rồi đưa về độ lệch chuẩn 1
  function soften(a, n, r, m = n) {
    const k = [];
    const R = Math.ceil(r * 2.5);
    for (let i = -R; i <= R; i++) k.push(Math.exp(-(i * i) / (2 * r * r)));
    let cur = a;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const o = new Float32Array(n * m);
      for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { let s = 0; for (let i = -R; i <= R; i++) s += cur[((y + i * dy + m) % m) * n + ((x + i * dx + n) % n)] * k[i + R]; o[y * n + x] = s; }
      cur = o;
    }
    let v = 0;
    for (const x of cur) v += x * x;
    v = Math.sqrt(v / cur.length) || 1;
    return cur.map((x) => x / v);
  }
  // Tấm hạt phim: hạt mịn trộn với cụm hạt lớn; phim màu mỗi lớp thuốc có hạt lệch nhau
  const TILE = 384;
  const tiles = {};
  function tile(k) {
    const key = [k.soft, k.color].join();
    if (tiles[key]) return tiles[key];
    const layer = (s) => { const a = soften(gauss(TILE * TILE, s), TILE, k.soft); const b = soften(gauss(TILE * TILE, s + 9), TILE, k.soft * 2.6); return a.map((v, i) => v * 0.86 + b[i] * 0.5); };
    const base = layer(11);
    const own = k.color ? [layer(23), layer(37), layer(53)] : null;
    const c = box(TILE, TILE);
    const g = c.getContext('2d');
    const d = g.createImageData(TILE, TILE);
    for (let i = 0; i < TILE * TILE; i++) {
      for (let ch = 0; ch < 3; ch++) d.data[i * 4 + ch] = 128 + (own ? base[i] * 0.9 + own[ch][i] * 0.42 : base[i]) * 40;
      d.data[i * 4 + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return (tiles[key] = c);
  }
  // Một khung hạt phim đục, xám giữa là không đổi. a: độ lệch chuẩn theo thang 255 ở vùng xám
  function grainFrame(k, c, W, H, t) {
    const f = frameOf(t, k.fps) + 1;
    const img = tile(k);
    const s = (Math.min(W, H) / 1080) * k.size * TILE;
    c.save();
    c.fillStyle = 'rgb(128,128,128)';
    c.fillRect(0, 0, W, H);
    c.globalAlpha = Math.min(1, k.a / 40);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'medium';
    const x0 = -Math.floor(rnd(f, 1) * s);
    const y0 = -Math.floor(rnd(f, 2) * s);
    for (let y = y0; y < H; y += s) for (let x = x0; x < W; x += s) c.drawImage(img, x, y, s + 0.5, s + 0.5);
    c.restore();
  }
  let sheet = null;
  function drawGrain(k, c, W, H, t) {
    sheet = sheet || box(1, 1);
    if (sheet.width !== W || sheet.height !== H) { sheet.width = W; sheet.height = H; }
    grainFrame(k, sheet.getContext('2d'), W, H, t);
    c.save();
    c.globalAlpha = 1;
    c.filter = 'none';
    // Vùng chưa có hình được coi là đen như lúc xuất, và hạt không hiện trên màu đen
    c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'overlay'; c.drawImage(sheet, 0, 0);
    c.restore();
  }

  // Quầng đỏ cam quanh chỗ sáng gắt (ánh sáng dội từ đế phim) và độ mềm của ống kính cũ
  const TH = [0.586, 5.8];
  const pads = [];
  const pad = (i, w, h) => { const c = pads[i] || (pads[i] = box(1, 1)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else c.getContext('2d').reset(); return c.getContext('2d'); };
  const film = {
    draw(k, c, src, w, h) {
      c.drawImage(src, 0, 0, w, h);
      if (k.soft) { c.save(); c.filter = `blur(${w * k.soft}px)`; c.drawImage(src, 0, 0, w, h); c.restore(); }
      if (!k.hal) return;
      const g = pad(0, w, h);
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.filter = `grayscale(1) brightness(${TH[0]}) contrast(${TH[1]})`;
      g.drawImage(src, 0, 0, w, h);
      g.filter = 'none';
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgb(${k.hal.map((v) => Math.round(v * 255)).join()})`;
      g.fillRect(0, 0, w, h);
      c.save(); c.globalCompositeOperation = 'screen'; c.filter = `blur(${w * k.r}px)`; c.drawImage(g.canvas, 0, 0); c.restore();
    },
    ff(k, parts, inp, end, q, w) {
      const soft = k.soft ? `,gblur=sigma=${num(w * k.soft, 2)}` : '';
      if (!k.hal) return void parts.push(`[${inp}]format=gbrp${soft}${end}`);
      const L = 'rr=0.2126:rg=0.7152:rb=0.0722:gr=0.2126:gg=0.7152:gb=0.0722:br=0.2126:bg=0.7152:bb=0.0722';
      const lut = k.hal.map((v, i) => `${'rgb'[i]}='clip(clip(val*${TH[0]},0,255)*${TH[1]}+${num(127.5 * (1 - TH[1]), 2)},0,255)*${v}'`).join(':');
      parts.push(`[${inp}]format=gbrp,split=2[${q}1][${q}2]`, `[${q}1]null${soft}[${q}3]`, `[${q}2]colorchannelmixer=${L},lutrgb=${lut},gblur=sigma=${num(w * k.r, 2)}[${q}4]`, `[${q}3][${q}4]blend=all_mode=screen${end}`);
    }
  };

  // Vết loang tự nhiên: nhiễu nhiều tầng ở độ phân giải thấp, phóng lên. at(nhiễu, x, y) trả độ đậm 0..1
  const stains = {};
  function stain(c, W, H, key, rgb, seed, at) {
    const n = W < H ? 150 : Math.round((150 * W) / H);
    const m = Math.round((n * H) / W);
    const id = `${key}:${n}x${m}`;
    if (!stains[id]) {
      const L = [20, 9, 4, 1.6].map((q, i) => soften(gauss(n * m, seed + i * 7), n, q, m));
      const g = (stains[id] = box(n, m)).getContext('2d');
      const d = g.createImageData(n, m);
      const short = Math.min(n, m);
      for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x;
        const v = L[0][i] * 0.5 + L[1][i] * 0.42 + L[2][i] * 0.32 + L[3][i] * 0.2;
        d.data.set([...rgb, 255 * clamp01(at(v, Math.min(x, n - 1 - x, y, m - 1 - y) / short))], i * 4);
      }
      g.putImageData(d, 0, 0);
    }
    c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(stains[id], 0, 0, W, H); c.restore();
  }
  // Lớp không đổi theo thời gian: vẽ một lần cho mỗi cỡ khung, lúc xuất cũng chỉ dựng vài khung
  function still(fn) {
    let keep = null;
    const f = (c, W, H, t, u) => { if (!keep || keep.width !== W || keep.height !== H) { keep = box(W, H); fn(keep.getContext('2d'), W, H, t, u); } c.drawImage(keep, 0, 0); };
    f.secs = 0.2;
    return f;
  }
  // Nếp gấp, vết nứt: đường gãy khúc sáng kèm mép tối
  function crease(c, W, H, u, s, x0, y0, ang, len, a = 0.5) {
    const p = [[x0 * W, y0 * H]];
    const n = 26;
    for (let i = 1; i <= n; i++) { const g = ang + (rnd(s, i) - 0.5) * 0.5; const l = (len * H) / n; p.push([p[i - 1][0] + Math.cos(g) * l, p[i - 1][1] + Math.sin(g) * l]); }
    for (const [off, col] of [[1.3, `rgba(40,24,10,${a * 0.55})`], [0, `rgba(250,240,218,${a})`]]) for (let i = 1; i < p.length; i++) {
      c.strokeStyle = col; c.lineWidth = (0.5 + rnd(s, i + 50) * 1.3) * u; c.beginPath(); c.moveTo(p[i - 1][0] + off * u, p[i - 1][1] + off * u); c.lineTo(p[i][0] + off * u, p[i][1] + off * u); c.stroke();
    }
  }
  const hair = (c, x, y, l, r, col, w) => { c.save(); c.translate(x, y); c.rotate(r); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 0.3, -l * 0.25, l * 0.6, l * 0.3, l, 0); c.stroke(); c.restore(); };
  // Bụi thay đổi theo từng khung phim; phần lớn khung sạch
  function dust(c, W, H, u, f, n, chance, col) {
    for (let i = 0; i < n; i++) {
      if (rnd(f, i * 5 + 1) > chance) continue;
      const x = rnd(f, i * 5 + 2) * W; const y = rnd(f, i * 5 + 3) * H; const r = rnd(f, i * 5 + 4); c.fillStyle = col(i);
      if (i % 5 === 0) hair(c, x, y, (8 + r * 26) * u, r * TAU, col(i), 0.7 * u);
      else { c.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; const q = (0.5 + r * 1.7) * (0.6 + rnd(f + i, k) * 0.8) * u; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
    }
  }
  const vignette = (c, W, H, a, col = '0,0,0') => { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); };

  const overlays = {
    film_dust(c, W, H, t, u) { vignette(c, W, H, 0.3); dust(c, W, H, u, frameOf(t), 12, 0.07, () => 'rgba(255,252,244,0.75)'); },
    film_bw(c, W, H, t, u) { vignette(c, W, H, 0.42); dust(c, W, H, u, frameOf(t), 14, 0.1, (i) => (i % 3 ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)')); },
    film_albumen: still((c, W, H, t, u) => {
      vignette(c, W, H, 0.34, '58,32,12');
      stain(c, W, H, 'ho', [112, 70, 30], 101, (v) => (v - 0.5) * 0.2);
      stain(c, W, H, 'bac', [222, 184, 126], 163, (v, d) => (v - 0.4) * 0.14 + (0.16 - d) * 0.5);
      stain(c, W, H, 'mep', [236, 219, 184], 211, (v, d) => (0.02 - d) / 0.022 + v * 0.62 + (0.05 - d) * 5);
      stain(c, W, H, 'dom', [84, 50, 18], 307, (v, d) => (v - 1.5 + (0.12 - d) * 2) * 0.7);
      // Đốm mốc nhỏ dày hơn về phía mép
      for (let i = 0; i < 90; i++) { const x = rnd(i, 1); const y = rnd(i, 2); const r = rnd(i, 3) ** 4; if (Math.min(x, 1 - x, y, 1 - y) > 0.25 && i % 3) continue; c.fillStyle = i % 4 ? 'rgba(74,44,16,0.42)' : 'rgba(250,238,212,0.6)'; c.beginPath(); c.ellipse(x * W, y * H, (0.4 + r * 3) * u, (0.4 + r * 2.4) * u, rnd(i, 5) * 3, 0, TAU); c.fill(); }
      crease(c, W, H, u, 5, 1.01, 0.09, 2.35, 0.14, 0.5);
      crease(c, W, H, u, 8, -0.01, 0.83, 0.75, 0.13, 0.5);
      crease(c, W, H, u, 21, 0.2, 1.01, -1.2, 0.09, 0.38);
      for (let i = 0; i < 8; i++) hair(c, rnd(i, 21) * W, rnd(i, 22) * H, (14 + rnd(i, 23) * 40) * u, rnd(i, 24) * TAU, 'rgba(250,238,212,0.2)', 0.5 * u);
    }),
    film_print70: still((c, W, H, t, u) => {
      vignette(c, W, H, 0.2, '70,30,10');
      stain(c, W, H, 'am', [255, 206, 140], 401, (v, d) => (v - 0.3) * 0.08 + (0.16 - d) * 0.5);
      crease(c, W, H, u, 12, 1.01, 0.84, 2.5, 0.13, 0.5);
      crease(c, W, H, u, 15, -0.01, 0.1, -0.7, 0.09, 0.45);
      for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(255,250,236,0.55)'; c.beginPath(); c.arc(rnd(i, 31) * W, rnd(i, 32) * H, (0.35 + rnd(i, 33) ** 4 * 1.5) * u, 0, TAU); c.fill(); }
      const b = Math.min(W, H) * 0.045;
      const frame = () => { c.beginPath(); c.rect(0, 0, W, H); c.roundRect(b, b, W - b * 2, H - b * 2, b * 0.16); };
      c.fillStyle = '#f1e8d6'; frame(); c.fill('evenodd');
      c.save(); frame(); c.clip('evenodd'); stain(c, W, H, 'vien', [168, 130, 78], 503, (v, d) => 0.06 + (v - 0.3) * 0.16 + (0.008 - d) * 14); c.restore();
      c.strokeStyle = 'rgba(60,34,14,0.35)'; c.lineWidth = 0.7 * u; c.beginPath(); c.roundRect(b, b, W - b * 2, H - b * 2, b * 0.16); c.stroke();
    }),
    film_super8(c, W, H, t, u) {
      const f = frameOf(t, 18);
      // Đèn máy chiếu nhấp nháy, ánh sáng lọt mép phim, vết xước dọc đứng vài khung rồi đổi chỗ
      c.fillStyle = `rgba(0,0,0,${(rnd(f, 1) * 0.1).toFixed(3)})`; c.fillRect(0, 0, W, H);
      const a = TAU * (t / 2);
      const D = Math.max(W, H);
      X.kit.glow(c, W * (1.02 + 0.05 * Math.sin(a)), H * (0.3 + 0.2 * Math.cos(a)), D * 0.36, [`rgba(255,120,30,${(0.36 + 0.14 * Math.sin(a * 2)).toFixed(3)})`, 'rgba(255,70,20,0.14)', 'rgba(255,40,10,0)']);
      for (let i = 0; i < 3; i++) { const g = Math.floor(f / 6); if (rnd(g, i + 70) < 0.45) continue; const x = rnd(g, i + 80) * W; c.strokeStyle = i % 2 ? 'rgba(20,12,6,0.35)' : 'rgba(255,248,226,0.4)'; c.lineWidth = (0.4 + rnd(g, i + 90) * 0.7) * u; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (rnd(f, i) - 0.5) * 3 * u, H); c.stroke(); }
      dust(c, W, H, u, f + 900, 16, 0.16, (i) => (i % 3 ? 'rgba(18,10,4,0.75)' : 'rgba(255,250,232,0.8)'));
      vignette(c, W, H, 0.55);
      const b = Math.min(W, H) * 0.03;
      c.filter = `blur(${1.6 * u}px)`; c.fillStyle = '#080605'; c.beginPath(); c.rect(-b, -b, W + b * 2, H + b * 2); c.roundRect(b, b, W - b * 2, H - b * 2, b * 2.6); c.fill('evenodd'); c.filter = 'none';
    }
  };

  for (const k of ['film_dust', 'film_bw', 'film_super8']) overlays[k].secs = 2;

  const weave = (a) => ({ x: `${a}*sin(t*5.1)*sin(t*2.3)`, y: `${a}*cos(t*4.3)*sin(t*3.1)`, s: String(1 + a * 3) });
  const HAL = [0.62, 0.2, 0.07];
  const G = 'Phim và ảnh xưa';
  const E = [
    ['gr_fine', 'Hạt phim mịn', { gr: { a: 8, size: 1, soft: 0.7, color: 1 } }],
    ['gr_coarse', 'Hạt phim thô', { gr: { a: 15, size: 1.5, soft: 0.8, color: 1 } }],
    ['gr_color400', 'Phim màu 400 ngoài trời', { g: grade({ sat: 0.92, con: 1.1, gam: 1.05, lift: 0.045, drop: 0.03, sh: [-0.012, 0.012, 0.016], mid: [0.018, 0.006, -0.012], hi: [0.02, 0.004, -0.075] }), px: { t: 'film', hal: [0.42, 0.15, 0.05], r: 0.011, soft: 0.0005 }, mv: weave(0.0007), gr: { a: 8.5, size: 1.15, soft: 0.75, color: 1 }, ov: 'film_dust' }],
    ['gr_night800', 'Phim đêm quầng đỏ', { g: grade({ sat: 0.95, con: 1.16, lift: 0.03, sh: [-0.02, 0.018, 0.05], mid: [-0.02, 0.006, 0.03], hi: [0.045, 0.01, -0.06] }), px: { t: 'film', hal: [0.95, 0.24, 0.07], r: 0.016, soft: 0.0005 }, mv: weave(0.0007), gr: { a: 11, size: 1.3, soft: 0.75, color: 1 }, ov: 'film_dust' }],
    ['gr_bw400', 'Phim đen trắng 400', { g: grade({ sat: 0, con: 1.32, gam: 1.02, lift: 0.028, drop: 0.015 }), px: { t: 'film', hal: [0.16, 0.16, 0.16], r: 0.012, soft: 0.0005 }, mv: weave(0.0007), gr: { a: 13.5, size: 1.35, soft: 0.8, color: 0 }, ov: 'film_bw' }],
    ['gr_super8', 'Phim gia đình 8mm', { g: grade({ sat: 0.86, con: 1.14, lift: 0.05, drop: 0.04, sh: [0.03, 0.006, -0.01], mid: [0.05, 0.016, -0.045], hi: [0.02, 0, -0.12] }), px: { t: 'film', hal: HAL, r: 0.02, soft: 0.0022 }, mv: weave(0.0032), gr: { a: 16, size: 2.2, soft: 0.85, color: 1, fps: 18 }, ov: 'film_super8' }],
    ['gr_print70', 'Ảnh in thập niên 70', { g: grade({ sat: 0.74, con: 0.84, lift: 0.115, drop: 0.045, sh: [0.055, 0, 0.012], mid: [0.05, 0.012, -0.04], hi: [0.015, -0.012, -0.12] }), px: { t: 'film', hal: [0.2, 0.1, 0.05], r: 0.012, soft: 0.0011 }, gr: { a: 7.5, size: 1.6, soft: 0.9, color: 1, fps: 12 }, ov: 'film_print70' }],
    ['gr_albumen', 'Ảnh cổ trăm năm', { g: { ...toneMap(['#2a1a0f', '#5b3f28', '#94714c', '#c9aa80', '#ead8b6']), m: [0.12, 0.6, 0.28, 0.12, 0.6, 0.28, 0.12, 0.6, 0.28] }, px: { t: 'film', hal: [0.24, 0.2, 0.14], r: 0.014, soft: 0.0016 }, gr: { a: 9, size: 1.8, soft: 0.9, color: 0, fps: 12 }, ov: 'film_albumen' }]
  ].map((x) => [...x, G]);
  X.add({ effects: E, overlays, px: { film } });
  Object.assign(X, { drawGrain, grainFrame });
  return X;
});
