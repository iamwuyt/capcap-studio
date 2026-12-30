/* FrameLab Studio - 50 mẫu Motion Graphics: mỗi mẫu ghép một cách vào chữ, một kiểu tô và một hình trang trí riêng */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./motion-graphics'), require('./caption-ass'));
  else root.FrameLabMotionPack = factory(root.FrameLabMotion, root.FrameLabCaptionAss);
})(typeof self !== 'undefined' ? self : this, function (Motion, CaptionAss) {
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const out = (p) => 1 - Math.pow(1 - clamp01(p), 3);
  const back = (p) => { const q = clamp01(p) - 1; return 1 + 2.7 * q * q * q + 1.7 * q * q; };
  const io = (p) => { const q = clamp01(p); return q * q * (3 - 2 * q); };
  const rnd = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 5.7) * 43758.5453; return s - Math.floor(s); };
  const TAU = Math.PI * 2;
  const rgb = (v) => { const c = CaptionAss.parseColor(v); return [c.r, c.g, c.b]; };
  const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const luma = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  const INK = [18, 20, 28];
  const on = (c) => (luma(c) > 0.52 ? INK : [255, 255, 255]);

  // ===== CÁCH CHỮ VÀO: p tiến độ, g chữ cái, k số thứ tự =====
  const IN = {
    fall: (p, g) => ({ y: -1.6 * (1 - out(p)) * g.size, a: p * 3 }),
    rise: (p, g) => ({ y: 1.25 * (1 - out(p)) * g.size, a: 1 }),
    pop: (p) => ({ s: Math.max(0.01, back(p)), a: p * 4 }),
    flip: (p) => ({ sx: Math.max(0.02, out(p)), a: p * 4 }),
    stand: (p, g) => ({ sy: Math.max(0.02, back(p)), a: p * 4, y: 0 * g.size }),
    left: (p, g) => ({ x: -2.4 * (1 - out(p)) * g.size, a: p * 2 }),
    cross: (p, g) => ({ x: (g.li % 2 ? 1 : -1) * 5 * Math.pow(1 - clamp01(p), 3) * g.size, a: p * 2 }),
    huge: (p) => ({ s: 1 + 2.6 * Math.pow(1 - clamp01(p), 3), a: p }),
    type: (p) => ({ a: p > 0 ? 1 : 0 }),
    spin: (p) => ({ r: -200 * (1 - out(p)), s: out(p), a: p * 3 }),
    gather: (p, g) => ({ x: (rnd(g.i, 1) - 0.5) * 6 * (1 - out(p)) * g.size, y: (rnd(g.i, 2) - 0.5) * 5 * (1 - out(p)) * g.size, r: (rnd(g.i, 3) - 0.5) * 240 * (1 - out(p)), a: p * 2 }),
    lean: (p, g) => ({ r: 24 * (1 - out(p)), x: -0.6 * (1 - out(p)) * g.size, a: p * 2 }),
    fade: (p) => ({ a: p }),
    wave: (p, g) => ({ y: Math.sin(clamp01(p) * Math.PI * 2) * 0.35 * (1 - clamp01(p)) * g.size, a: p * 3 }),
    squash: (p) => ({ sy: 1 + 1.8 * Math.pow(1 - clamp01(p), 3), sx: 0.4 + 0.6 * out(p), a: p * 3 })
  };

  // ===== KIỂU TÔ CHỮ =====
  const FILL = {
    solid(c, g, k) { k.soft(); c.fillStyle = css(k.col); c.fillText(g.ch, 0, 0); },
    dark(c, g, k) { c.fillStyle = css(on(k.acc)); c.fillText(g.ch, 0, 0); },
    ink(c, g) { c.fillStyle = css(INK); c.fillText(g.ch, 0, 0); },
    accent(c, g, k) { k.soft(); c.fillStyle = css(k.acc); c.fillText(g.ch, 0, 0); },
    alt(c, g, k) { k.soft(); c.fillStyle = css(g.li % 2 ? k.acc : k.col); c.fillText(g.ch, 0, 0); },
    grad(c, g, k) { k.soft(); const h = g.size * 0.75; const v = c.createLinearGradient(0, -h, 0, h * 0.1); v.addColorStop(0, css(k.col)); v.addColorStop(1, css(k.acc)); c.fillStyle = v; c.fillText(g.ch, 0, 0); },
    outline(c, g, k) { c.lineWidth = g.size * 0.05; c.strokeStyle = css(k.col); c.strokeText(g.ch, 0, 0); },
    mixed(c, g, k) { if (g.li % 2) return FILL.outline(c, g, k); return FILL.solid(c, g, k); },
    extrude(c, g, k) { const d = mix(k.acc, [0, 0, 0], 0.35); for (let i = 9; i > 0; i--) { c.fillStyle = css(i > 7 ? mix(d, [0, 0, 0], 0.4) : d); c.fillText(g.ch, i * g.size * 0.013, i * g.size * 0.016); } c.fillStyle = css(k.col); c.fillText(g.ch, 0, 0); },
    neon(c, g, k) { c.lineWidth = g.size * 0.05; c.shadowColor = css(k.acc); c.strokeStyle = css(k.acc); for (const b of [5, 2.4]) { c.shadowBlur = k.blur * b; c.strokeText(g.ch, 0, 0); } c.shadowBlur = k.blur * 0.6; c.lineWidth = g.size * 0.022; c.strokeStyle = '#ffffff'; c.strokeText(g.ch, 0, 0); },
    hard(c, g, k) { c.fillStyle = css(k.acc); c.fillText(g.ch, g.size * 0.065, g.size * 0.065); c.fillStyle = css(k.col); c.fillText(g.ch, 0, 0); },
    sticker(c, g, k) { c.lineWidth = g.size * 0.26; c.strokeStyle = css(k.col); c.strokeText(g.ch, 0, 0); },
    split(c, g, k) { k.soft(); c.fillStyle = css(k.col); c.fillText(g.ch, 0, 0); c.shadowColor = 'transparent'; c.save(); c.beginPath(); c.rect(-g.size, -g.size * 0.33, g.size * 2, g.size); c.clip(); c.fillStyle = css(k.acc); c.fillText(g.ch, 0, 0); c.restore(); },
    long(c, g, k) { c.fillStyle = css(mix(k.acc, [0, 0, 0], 0.55), 0.09); for (let i = 26; i > 0; i--) c.fillText(g.ch, i * g.size * 0.022, i * g.size * 0.022); c.fillStyle = css(k.col); c.fillText(g.ch, 0, 0); },
    chroma(c, g, k) { const d = g.size * 0.045; c.globalAlpha *= 0.85; c.fillStyle = '#00f0ff'; c.fillText(g.ch, -d, 0); c.fillStyle = '#ff0a5c'; c.fillText(g.ch, d, 0); c.globalAlpha /= 0.85; c.fillStyle = css(k.col); c.fillText(g.ch, 0, 0); },
    chrome(c, g) { const h = g.size * 0.74; const v = c.createLinearGradient(0, -h, 0, 0); [['#ffffff', 0], ['#b9c4d2', 0.42], ['#4d5a6b', 0.5], ['#dfe7f0', 0.62], ['#8b98a9', 1]].forEach(([x, o]) => v.addColorStop(o, x)); c.lineWidth = g.size * 0.11; c.strokeStyle = '#1a1033'; c.strokeText(g.ch, 0, 0); c.fillStyle = v; c.fillText(g.ch, 0, 0); },
    gold(c, g) { const h = g.size * 0.74; const v = c.createLinearGradient(0, -h, 0, 0); [['#fff6cf', 0], ['#f0c75a', 0.4], ['#a8741a', 0.55], ['#f6d87c', 0.75], ['#c08a2a', 1]].forEach(([x, o]) => v.addColorStop(o, x)); c.fillStyle = v; c.fillText(g.ch, 0, 0); }
  };

  // ===== HÌNH TRANG TRÍ =====
  // B: khung chữ lớn {x, y, w, h}; k.p(bắt đầu, thời lượng) trả tiến độ 0..1; s cỡ chữ
  const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
  const spikes = (c, n, r1, r2, sy = 1, rot = 0) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1; const a = rot + (i * Math.PI) / n; c.lineTo(r * Math.cos(a), r * Math.sin(a) * sy); } c.closePath(); };
  const trace = (c, len, p) => { c.setLineDash([len, len]); c.lineDashOffset = len * (1 - clamp01(p)); };
  const panel = (c, B, s, px, py) => [B.x - s * px, B.y - s * py, B.w + s * px * 2, B.h + s * py * 2];
  const BACK = {
    box(c, B, k, s) { const p = io(k.p(0, 0.4)); const [x, y, w, h] = panel(c, B, s, 0.32, 0.2); c.fillStyle = css(k.acc); c.fillRect(x, y, w * p, h); },
    rows(c, B, k, s, pl) { pl.rows.forEach((r, i) => { const p = out(k.p(i * 0.12, 0.35)); c.fillStyle = css(i % 2 ? mix(k.acc, [0, 0, 0], 0.22) : k.acc); const x = r.x - s * 0.24; const w = (r.w + s * 0.48) * p; const h = r.size * 1.14; const y = r.y - r.size * 0.92; const d = s * 0.1; poly(c, [[x + d, y], [x + w + d, y], [x + w - d, y + h], [x - d, y + h]]); c.fill(); }); },
    circle(c, B, k, s) { const p = back(k.p(0, 0.5)); c.fillStyle = css(k.acc); c.beginPath(); c.arc(B.cx, B.cy, Math.max(0, Math.max(B.w * 0.6, B.h * 0.76) * p), 0, TAU); c.fill(); },
    ring(c, B, k, s) { const R = Math.max(B.w * 0.58, B.h * 0.8); const p = io(k.p(0, 0.8)); c.strokeStyle = css(k.acc); c.lineWidth = s * 0.07; c.beginPath(); c.arc(B.cx, B.cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * p); c.stroke(); c.lineWidth = s * 0.025; c.beginPath(); c.arc(B.cx, B.cy, R * 1.09, Math.PI / 2, Math.PI / 2 - TAU * p, true); c.stroke(); },
    brush(c, B, k, s) { c.strokeStyle = css(k.acc); c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const p = out(k.p(i * 0.03, 0.4)); if (!p) continue; const y = B.y - s * 0.05 + ((i + 0.5) / 9) * (B.h + s * 0.1); const x = B.x - s * (0.15 + rnd(i, 1) * 0.35); const w = B.w + s * (0.4 + rnd(i, 2) * 0.6); c.lineWidth = (B.h / 9) * 1.5; c.beginPath(); c.moveTo(x, y + s * 0.05); c.quadraticCurveTo(x + w * 0.5 * p, y - s * 0.04, x + w * p, y - s * 0.03); c.stroke(); } },
    tape(c, B, k, s) { const h = s * 0.42; [[-1, B.y - s * 0.52, -4], [1, B.y + B.h + s * 0.5, 3]].forEach(([d, y, a], j) => { const p = out(k.p(j * 0.12, 0.5)); c.save(); c.translate(B.cx + d * (1 - p) * B.w * 2, y); c.rotate((a * Math.PI) / 180); const w = B.w * 1.35; c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); c.fillStyle = css(k.acc); c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = css(INK); for (let x = -w; x < w; x += h * 1.1) { poly(c, [[x, h / 2], [x + h * 0.5, h / 2], [x + h * 1.1, -h / 2], [x + h * 0.6, -h / 2]]); c.fill(); } c.restore(); }); },
    burst(c, B, k, s) { const p = out(k.p(0.1, 0.45)); const f = 1 - 0.35 * io(k.p(0.5, 0.4)); c.strokeStyle = css(k.acc); c.lineCap = 'round'; c.lineWidth = s * 0.06; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + 0.1; const rx = B.w * 0.6 + s * 0.25; const ry = B.h * 0.62 + s * 0.35; const l = (i % 2 ? 0.55 : 0.32) * s * p * f; c.beginPath(); c.moveTo(B.cx + Math.cos(a) * rx, B.cy + Math.sin(a) * ry); c.lineTo(B.cx + Math.cos(a) * (rx + l), B.cy + Math.sin(a) * (ry + l)); if (p > 0) c.stroke(); } },
    badge(c, B, k, s) { const p = back(k.p(0, 0.5)); c.save(); c.translate(B.cx, B.cy); c.rotate(-0.12 + (1 - p) * -1.2); const R = Math.max(B.w * 0.62, B.h * 0.8) + s * 0.1; const e = Math.min(1, Math.max(0.72, (B.h * 1.5) / B.w)); c.fillStyle = css(k.acc); spikes(c, 20, R * p, R * 0.87 * p, e); c.fill(); c.strokeStyle = css(on(k.acc), 0.55); c.lineWidth = s * 0.025; c.beginPath(); c.ellipse(0, 0, Math.max(0, R * 0.8 * p), Math.max(0, R * 0.8 * e * p), 0, 0, TAU); c.stroke(); c.restore(); },
    bubble(c, B, k, s) { const p = back(k.p(0, 0.45)); const [x, y, w, h] = panel(c, B, s, 0.42, 0.28); c.save(); c.translate(x + w * 0.2, y + h + s * 0.35); c.scale(Math.max(0.01, p), Math.max(0.01, p)); c.translate(-(x + w * 0.2), -(y + h + s * 0.35)); c.fillStyle = css(k.acc); c.beginPath(); c.roundRect(x, y, w, h, s * 0.32); c.fill(); poly(c, [[x + w * 0.16, y + h - 1], [x + w * 0.34, y + h - 1], [x + w * 0.14, y + h + s * 0.38]]); c.fill(); c.restore(); },
    quotes(c, B, k, s) { c.fillStyle = css(k.acc); c.font = `400 ${s * 2.6}px '${CaptionAss.fontInfo('Playfair Display').face}', serif`; const p = out(k.p(0, 0.5)); c.globalAlpha *= p; c.textAlign = 'center'; c.fillText('“', B.x - s * 0.45, B.y + s * 1.1 - (1 - p) * s * 0.5); c.fillText('”', B.x + B.w + s * 0.45, B.y + B.h + s * 1.55 + (1 - p) * s * 0.5); },
    ticket(c, B, k, s) { const p = out(k.p(0, 0.45)); const [x, y, w, h] = panel(c, B, s, 0.6, 0.3); c.save(); c.translate(0, (1 - p) * s * 3); c.globalAlpha *= p; c.fillStyle = css(k.acc); const r = s * 0.2; c.beginPath(); c.rect(x, y, w, h); for (const cx of [x, x + w]) { c.moveTo(cx + r, y + h / 2); c.arc(cx, y + h / 2, r, 0, TAU); } c.fill('evenodd'); c.strokeStyle = css(on(k.acc), 0.5); c.lineWidth = s * 0.025; c.setLineDash([s * 0.09, s * 0.08]); c.strokeRect(x + s * 0.3, y + s * 0.09, w - s * 0.6, h - s * 0.18); c.restore(); },
    ribbon(c, B, k, s) { const p = io(k.p(0, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.35, 0.14); const cw = w * p; const x0 = B.cx - cw / 2; const t = s * 0.62; const d = mix(k.acc, [0, 0, 0], 0.4); c.fillStyle = css(d); for (const e of [-1, 1]) { const ex = B.cx + (e * cw) / 2; poly(c, [[ex - e * s * 0.25, y + h * 0.2], [ex + e * t, y + h * 0.2], [ex + e * t * 0.6, y + h * 0.7], [ex + e * t, y + h * 1.2], [ex - e * s * 0.25, y + h * 1.2]]); c.fill(); } c.fillStyle = css(k.acc); c.fillRect(x0, y, cw, h); return x; },
    spotlight(c, B, k, s) { const p = io(k.p(0, 0.5)); const y0 = B.y - s * 3.2; const yb = B.y + B.h + s * 0.28; const g = c.createLinearGradient(0, y0, 0, yb); g.addColorStop(0, css(k.acc, 0.75 * p)); g.addColorStop(1, css(k.acc, 0.12 * p)); c.fillStyle = g; poly(c, [[B.cx - s * 0.2, y0], [B.cx + s * 0.2, y0], [B.cx + B.w * 0.68, yb], [B.cx - B.w * 0.68, yb]]); c.fill(); c.fillStyle = css(k.acc, 0.4 * p); c.beginPath(); c.ellipse(B.cx, yb, B.w * 0.68, s * 0.2, 0, 0, TAU); c.fill(); },
    dots(c, B, k, s) { c.fillStyle = css(k.acc); const n = 15; const st = (B.w * 1.25) / n; const rows = Math.ceil((B.h * 1.7) / st); for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) { const fx = x / (n - 1) - 0.5; const fy = y / Math.max(1, rows - 1) - 0.5; const e = 1 - Math.hypot(fx * 1.5, fy * 1.6); const p = out(k.p((x / n) * 0.35, 0.35)); if (e <= 0 || !p) continue; c.beginPath(); c.arc(B.cx + fx * B.w * 1.25, B.cy + fy * B.h * 1.7, st * 0.58 * Math.sqrt(e) * p, 0, TAU); c.fill(); } },
    grid(c, B, k, s) { const p = io(k.p(0, 0.6)); const y0 = B.y + B.h * 0.55; const y1 = y0 + s * 2.4; const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, css(k.acc, 0)); g.addColorStop(0.35, css(k.acc, 0.95)); g.addColorStop(1, css(k.acc, 0.15)); c.strokeStyle = g; c.lineWidth = s * 0.022; const w = B.w * 1.4 * p; for (let i = -7; i <= 7; i++) { c.beginPath(); c.moveTo(B.cx + (i / 7) * w * 0.2, y0); c.lineTo(B.cx + (i / 7) * w * 0.75, y1); c.stroke(); } for (let i = 0; i < 8; i++) { const q = Math.pow((i + 0.2) / 8, 1.8); const y = y0 + (y1 - y0) * q; const hw = w * (0.2 + 0.55 * q); c.beginPath(); c.moveTo(B.cx - hw, y); c.lineTo(B.cx + hw, y); c.stroke(); } const R = B.h * 0.75 + s * 0.35; const sun = c.createLinearGradient(0, B.cy - R, 0, B.cy + R); sun.addColorStop(0, '#ffd45e'); sun.addColorStop(1, css(k.acc)); c.save(); c.beginPath(); c.rect(B.cx - R, B.cy - R * 1.2, R * 2, R * 1.2 + (y0 - B.cy)); c.clip(); c.fillStyle = sun; c.beginPath(); c.arc(B.cx, B.cy, R * p, 0, TAU); c.fill(); c.restore(); },
    sunrays(c, B, k, s) { const p = io(k.p(0, 0.45)); const R = Math.max(B.w, B.h) * 0.85 * p; c.save(); c.translate(B.cx, B.cy); c.rotate(k.t * 0.35); for (let i = 0; i < 14; i++) { const g = c.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, R)); g.addColorStop(0, css(k.acc, 0.95)); g.addColorStop(0.65, css(k.acc, 0.6)); g.addColorStop(1, css(k.acc, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, (i / 14) * TAU, (i / 14) * TAU + TAU / 28); c.fill(); } c.restore(); },
    marker(c, B, k, s, pl) { const r = pl.rows[pl.rows.length - 1]; const p = io(k.p(0.35, 0.45)); c.fillStyle = css(k.acc, 0.92); const y = r.y - r.size * 0.42; const h = r.size * 0.52; const w = (r.w + s * 0.4) * p; c.beginPath(); c.moveTo(r.x - s * 0.2, y + s * 0.05); c.lineTo(r.x - s * 0.2 + w, y - s * 0.03); c.lineTo(r.x - s * 0.14 + w, y + h); c.lineTo(r.x - s * 0.24, y + h + s * 0.04); if (p) c.fill(); },
    hexagon(c, B, k, s) { const p = out(k.p(0, 0.55)); const R = Math.max(B.w * 0.62, B.h * 0.9); c.save(); c.translate(B.cx, B.cy); c.rotate((1 - p) * 1.5); [[1, 1], [1.12, 0.35]].forEach(([m, a], i) => { c.strokeStyle = css(k.acc, a); c.lineWidth = s * 0.07; c.beginPath(); for (let j = 0; j < 6; j++) c.lineTo(R * m * p * Math.cos((j * TAU) / 6), R * m * p * 0.86 * Math.sin((j * TAU) / 6)); c.closePath(); if (!i) { c.fillStyle = css(INK, 0.62); c.fill(); } c.stroke(); }); c.restore(); },
    window(c, B, k, s) { const p = back(k.p(0, 0.4)); const [x, y, w, h] = panel(c, B, s, 0.45, 0.32); const b = s * 0.36; c.save(); c.translate(B.cx, B.cy); c.scale(Math.max(0.01, p), Math.max(0.01, p)); c.translate(-B.cx, -B.cy); k.soft(3); c.fillStyle = '#f6f7f9'; c.beginPath(); c.roundRect(x, y - b, w, h + b, s * 0.14); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = css(k.acc); c.beginPath(); c.roundRect(x, y - b, w, b, [s * 0.14, s * 0.14, 0, 0]); c.fill(); ['#ff5f57', '#febc2e', '#28c840'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.arc(x + s * (0.22 + i * 0.21), y - b / 2, s * 0.07, 0, TAU); c.fill(); }); c.restore(); },
    terminal(c, B, k, s) { const p = io(k.p(0, 0.3)); const [x, y, w, h] = panel(c, B, s, 0.4, 0.3); c.fillStyle = 'rgba(8,14,12,0.9)'; c.beginPath(); c.roundRect(x, B.cy - (h / 2) * p, w, h * p, s * 0.09); c.fill(); c.strokeStyle = css(k.acc, 0.8); c.lineWidth = s * 0.02; c.stroke(); },
    search(c, B, k, s) { const p = out(k.p(0, 0.45)); const h = B.h + s * 0.5; const w = (B.w + s * 1.7) * p; const x = B.cx - w / 2 - s * 0.3; k.soft(3); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x, B.cy - h / 2, w, h, Math.min(h / 2, s * 0.8)); c.fill(); c.shadowColor = 'transparent'; if (p < 0.9) return; c.strokeStyle = css(k.acc); c.lineCap = 'round'; c.lineWidth = s * 0.09; const mx = x + s * 0.55; c.beginPath(); c.arc(mx, B.cy - s * 0.04, s * 0.2, 0, TAU); c.moveTo(mx + s * 0.15, B.cy + s * 0.12); c.lineTo(mx + s * 0.3, B.cy + s * 0.28); c.stroke(); },
    pricetag(c, B, k, s) { const p = back(k.p(0, 0.55)); const [x, y, w, h] = panel(c, B, s, 0.3, 0.24); const t = h * 0.42; c.save(); c.translate(x - t, B.cy); c.rotate((1 - p) * -0.9 + 0.09 * Math.exp(-3 * k.t) * Math.sin(k.t * 14)); c.translate(-(x - t), -B.cy); c.globalAlpha *= clamp01(p); c.fillStyle = css(k.acc); c.beginPath(); c.moveTo(x - t, B.cy); c.lineTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); c.moveTo(x - t * 0.35 + s * 0.1, B.cy); c.arc(x - t * 0.35, B.cy, s * 0.1, 0, TAU); c.fill('evenodd'); c.restore(); },
    torn(c, B, k, s) { const p = out(k.p(0, 0.45)); const [x, y, w, h] = panel(c, B, s, 0.5, 0.36); c.save(); c.translate(0, (1 - p) * -s * 1.5); c.globalAlpha *= p; k.soft(2.5); c.fillStyle = '#f4efe2'; c.beginPath(); for (let i = 0; i <= 24; i++) c.lineTo(x + (i / 24) * w, y + (rnd(i, 1) - 0.5) * s * 0.17); for (let i = 24; i >= 0; i--) c.lineTo(x + (i / 24) * w, y + h + (rnd(i, 2) - 0.5) * s * 0.17); c.closePath(); c.fill(); c.restore(); },
    notebook(c, B, k, s) { const p = back(k.p(0, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.6, 0.42); c.save(); c.translate(B.cx, B.cy); c.rotate(-0.045 * clamp01(p)); c.scale(Math.max(0.01, p), Math.max(0.01, p)); c.translate(-B.cx, -B.cy); k.soft(2.5); c.fillStyle = '#fffdf3'; c.fillRect(x, y, w, h); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(70,130,200,0.35)'; c.lineWidth = s * 0.016; for (let i = y + s * 0.3; i < y + h; i += s * 0.27) { c.beginPath(); c.moveTo(x, i); c.lineTo(x + w, i); c.stroke(); } c.strokeStyle = 'rgba(230,70,80,0.6)'; c.beginPath(); c.moveTo(x + s * 0.35, y); c.lineTo(x + s * 0.35, y + h); c.stroke(); c.fillStyle = css(k.acc, 0.75); c.save(); c.translate(B.cx, y); c.rotate(0.05); c.fillRect(-s * 0.6, -s * 0.15, s * 1.2, s * 0.3); c.restore(); c.restore(); },
    stripes(c, B, k, s) { const [x, y, w, h] = panel(c, B, s, 0.5, 0.32); const n = 7; for (let i = 0; i < n; i++) { const p = out(k.p(i * 0.05, 0.35)); if (!p) continue; c.fillStyle = css(i % 2 ? k.acc : mix(k.acc, [255, 255, 255], 0.2)); const x0 = x + (i * w) / n; const d = h * 0.28; const y1 = i % 2 ? y + h * (1 - p) : y; poly(c, [[x0 + d, y1], [x0 + w / n + d + 1, y1], [x0 + w / n - d + 1, y1 + h * p], [x0 - d, y1 + h * p]]); c.fill(); } },
    blob(c, B, k, s) { const p = back(k.p(0, 0.6)); const R = Math.max(B.w * 0.6, B.h * 0.85); const g = c.createLinearGradient(B.cx - R, B.cy - R, B.cx + R, B.cy + R); g.addColorStop(0, css(k.acc)); g.addColorStop(1, css(mix(k.acc, [120, 40, 255], 0.6))); c.fillStyle = g; c.beginPath(); for (let i = 0; i <= 80; i++) { const a = (i / 80) * TAU; const r = R * p * (1 + 0.09 * Math.sin(a * 3 + k.t * 1.4) + 0.05 * Math.sin(a * 5 - k.t)); c.lineTo(B.cx + r * Math.cos(a), B.cy + r * 0.74 * Math.sin(a)); } c.fill(); },
    diagonal(c, B, k, s) { const p = io(k.p(0, 0.5)); const w = B.w * 1.5; c.save(); c.translate(B.cx, B.cy); c.rotate(-0.1); c.fillStyle = css(k.acc); c.fillRect(-w / 2, -B.h * 0.62, w * p, B.h * 1.24); c.fillStyle = css(k.col, 0.9); c.fillRect(w / 2 - w * p, B.h * 0.68, w * p, s * 0.07); c.fillRect(-w / 2, -B.h * 0.68 - s * 0.07, w * p, s * 0.07); c.restore(); }
  };
  Object.assign(BACK, {
    arch(c, B, k, s) { const p = io(k.p(0, 0.55)); const [x, y, w, h] = panel(c, B, s, 0.5, 0.35); const r = Math.min(w / 2, s * 1.4); const H = h + r * 0.7; c.save(); c.beginPath(); c.rect(x - s, y + h - (H + s * 0.1) * p, w + s * 2, H + s); c.clip(); c.fillStyle = css(k.acc); c.beginPath(); c.roundRect(x, y - r * 0.7, w, H, [r, r, 0, 0]); c.fill(); c.strokeStyle = css(on(k.acc), 0.5); c.lineWidth = s * 0.03; c.beginPath(); c.roundRect(x + s * 0.13, y - r * 0.7 + s * 0.13, w - s * 0.26, H - s * 0.13, [r * 0.88, r * 0.88, 0, 0]); c.stroke(); c.restore(); },
    shield(c, B, k, s) { const p = back(k.p(0, 0.5)); const w = B.w * 0.68 + s * 0.2; const h = Math.max(B.h * 0.85 + s * 0.35, w * 0.75); c.save(); c.translate(B.cx, B.cy + h * 0.1); c.scale(Math.max(0.01, p), Math.max(0.01, p)); [[1, k.acc], [0.9, mix(k.acc, [0, 0, 0], 0.35)]].forEach(([m, q]) => { c.fillStyle = css(q); c.beginPath(); c.moveTo(0, -h * m); c.quadraticCurveTo(w * 0.5 * m, -h * 0.78 * m, w * m, -h * 0.8 * m); c.bezierCurveTo(w * m, h * 0.3 * m, w * 0.6 * m, h * 0.75 * m, 0, h * 1.08 * m); c.bezierCurveTo(-w * 0.6 * m, h * 0.75 * m, -w * m, h * 0.3 * m, -w * m, -h * 0.8 * m); c.quadraticCurveTo(-w * 0.5 * m, -h * 0.78 * m, 0, -h * m); c.fill(); }); c.restore(); },
    cloudbox(c, B, k, s) { const p = back(k.p(0, 0.55)); const w = B.w * 0.6 + s * 0.35; const h = B.h * 0.62 + s * 0.25; c.save(); c.translate(B.cx + Math.sin(k.t * 1.3) * s * 0.06, B.cy); c.scale(Math.max(0.01, p), Math.max(0.01, p)); k.soft(2); c.fillStyle = css(k.acc); c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; const x = Math.cos(a) * w * 0.88; const y = Math.sin(a) * h * 0.85; const q = s * (0.42 + 0.16 * rnd(i, 1)); c.moveTo(x + q, y); c.arc(x, y, q, 0, TAU); } c.moveTo(w * 0.95, 0); c.ellipse(0, 0, w * 0.95, h, 0, 0, TAU); c.fill(); c.restore(); },
    folder(c, B, k, s) { const p = out(k.p(0, 0.45)); const [x, y, w, h] = panel(c, B, s, 0.4, 0.28); c.save(); c.globalAlpha *= p; c.translate(0, (1 - p) * s); c.fillStyle = css(mix(k.acc, [0, 0, 0], 0.25)); c.beginPath(); c.roundRect(x, y - s * 0.36, w * 0.42, s * 0.6, s * 0.12); c.fill(); c.fillStyle = '#ffffff'; c.fillRect(x + w * 0.08, y - s * 0.16 * out(k.p(0.3, 0.4)), w * 0.84, s * 0.4); k.soft(2); c.fillStyle = css(k.acc); c.beginPath(); c.roundRect(x, y, w, h, s * 0.14); c.fill(); c.restore(); },
    phone(c, B, k, s) { const p = back(k.p(0, 0.5)); const w = B.w + s * 0.9; const h = Math.max(B.h + s * 1.7, w * 1.15); c.save(); c.translate(B.cx, B.cy); c.scale(Math.max(0.01, p), Math.max(0.01, p)); k.soft(3); c.fillStyle = '#0c0d11'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, s * 0.42); c.fill(); c.shadowColor = 'transparent'; const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, css(k.acc)); g.addColorStop(1, css(mix(k.acc, [20, 10, 60], 0.65))); c.fillStyle = g; c.beginPath(); c.roundRect(-w / 2 + s * 0.12, -h / 2 + s * 0.12, w - s * 0.24, h - s * 0.24, s * 0.32); c.fill(); c.fillStyle = '#0c0d11'; c.beginPath(); c.roundRect(-s * 0.42, -h / 2 + s * 0.22, s * 0.84, s * 0.2, s * 0.1); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.roundRect(-s * 0.5, h / 2 - s * 0.32, s, s * 0.06, s * 0.03); c.fill(); c.restore(); },
    hangsign(c, B, k, s) { const p = bounceOut(k.p(0, 0.8)); const [x, y, w, h] = panel(c, B, s, 0.4, 0.26); const top = y - s * 1.5; c.save(); c.translate(0, (p - 1) * s * 4); c.strokeStyle = '#d9c7a4'; c.lineWidth = s * 0.05; for (const d of [0.16, 0.84]) { c.beginPath(); c.moveTo(B.cx, top); c.lineTo(x + w * d, y + s * 0.1); c.stroke(); } c.fillStyle = '#d9c7a4'; c.beginPath(); c.arc(B.cx, top, s * 0.1, 0, TAU); c.fill(); k.soft(2); c.fillStyle = css(k.acc); c.beginPath(); c.roundRect(x, y, w, h, s * 0.12); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = css(mix(k.acc, [255, 255, 255], 0.35)); c.lineWidth = s * 0.03; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + s * 0.1, y + (h * i) / 4); c.bezierCurveTo(x + w * 0.3, y + (h * i) / 4 + s * 0.08, x + w * 0.6, y + (h * i) / 4 - s * 0.08, x + w - s * 0.1, y + (h * i) / 4); c.globalAlpha = k.a * 0.35; c.stroke(); } c.restore(); },
    clapper(c, B, k, s) { const p = out(k.p(0, 0.35)); const [x, y, w, h] = panel(c, B, s, 0.35, 0.25); const b = s * 0.42; const bars = () => { c.fillStyle = '#15171c'; c.fillRect(0, -b, w, b); c.save(); c.beginPath(); c.rect(0, -b, w, b); c.clip(); c.fillStyle = '#fff'; for (let i = -1; i < 9; i++) { poly(c, [[i * b * 1.5, 0], [i * b * 1.5 + b * 0.75, 0], [i * b * 1.5 + b * 1.35, -b], [i * b * 1.5 + b * 0.6, -b]]); c.fill(); } c.restore(); }; c.save(); c.globalAlpha *= p; c.fillStyle = css(k.acc); c.fillRect(x, y, w, h); c.translate(x, y); bars(); c.translate(0, -b); c.rotate(-0.42 * (1 - Math.min(1, Math.pow(k.p(0.3, 0.22), 2)))); bars(); c.restore(); },
    vinyl(c, B, k, s) { const p = out(k.p(0, 0.6)); const R = Math.max(B.w * 0.64, B.h * 0.9) + s * 0.2; c.save(); c.translate(B.cx + (1 - p) * s * 5, B.cy); c.rotate(k.t * 2.2 + (1 - p) * 4); c.globalAlpha *= clamp01(p * 2); c.fillStyle = '#101114'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = s * 0.018; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(0, 0, R * (0.97 - i * 0.045), 0, TAU); c.stroke(); } c.fillStyle = 'rgba(255,255,255,0.13)'; for (const a of [0.3, 0.3 + Math.PI]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a, a + 0.32); c.fill(); } c.fillStyle = css(k.acc); c.beginPath(); c.arc(0, 0, R * 0.64, 0, TAU); c.fill(); c.restore(); },
    calendar(c, B, k, s) { const p = back(k.p(0, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.45, 0.25); const b = s * 0.48; c.save(); c.translate(B.cx, B.cy); c.scale(Math.max(0.01, p), Math.max(0.01, p)); c.translate(-B.cx, -B.cy); k.soft(2.5); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x, y - b, w, h + b, s * 0.16); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = css(k.acc); c.beginPath(); c.roundRect(x, y - b, w, b, [s * 0.16, s * 0.16, 0, 0]); c.fill(); for (let i = 0; i < 5; i++) { const cx = x + (w * (i + 0.5)) / 5; c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(cx, y - b * 0.55, s * 0.08, 0, TAU); c.fill(); c.fillStyle = '#e8ebf0'; c.beginPath(); c.roundRect(cx - s * 0.035, y - b * 1.35, s * 0.07, s * 0.36, s * 0.035); c.fill(); } c.restore(); },
    capsule(c, B, k, s) { const p = io(k.p(0, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.65, 0.22); const cw = Math.max(h, w * p); const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, css(k.acc)); g.addColorStop(0.55, css(mix(k.acc, [255, 60, 160], 0.6))); g.addColorStop(1, css(mix(k.acc, [255, 180, 40], 0.75))); c.globalAlpha *= clamp01(p * 5); k.soft(2); c.fillStyle = g; c.beginPath(); c.roundRect(B.cx - cw / 2, y, cw, h, Math.min(h / 2, s * 0.9)); c.fill(); },
    glass(c, B, k, s) { const p = out(k.p(0, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.5, 0.36); c.save(); c.globalAlpha *= p; c.translate(0, (1 - p) * s * 0.8); [[x + w * 0.08, y + h * 0.1, 0.5], [x + w * 0.93, y + h * 0.95, 0.68]].forEach(([a, b, q], i) => { const g = c.createLinearGradient(a, b - s * q, a, b + s * q); g.addColorStop(0, css(k.acc)); g.addColorStop(1, css(mix(k.acc, [255, 90, 200], 0.7))); c.fillStyle = g; c.beginPath(); c.arc(a, b + Math.sin(k.t * 1.5 + i * 2) * s * 0.08, s * q, 0, TAU); c.fill(); }); const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(255,255,255,0.42)'); g.addColorStop(1, 'rgba(255,255,255,0.14)'); c.fillStyle = 'rgba(30,36,60,0.34)'; c.beginPath(); c.roundRect(x, y, w, h, s * 0.26); c.fill(); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = s * 0.022; c.stroke(); c.restore(); },
    snapshot(c, B, k, s) { const p = back(k.p(0, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.45, 0.3); c.save(); c.translate(B.cx, B.cy); c.rotate(0.06 * clamp01(p) + (1 - p) * 0.6); c.scale(Math.max(0.01, p), Math.max(0.01, p)); c.translate(-B.cx, -B.cy); k.soft(3); c.fillStyle = '#ffffff'; c.fillRect(x - s * 0.16, y - s * 0.16, w + s * 0.32, h + s * 0.75); c.shadowColor = 'transparent'; const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, css(mix(k.acc, [255, 255, 255], 0.25))); g.addColorStop(1, css(mix(k.acc, [0, 0, 0], 0.35))); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore(); },
    blueprint(c, B, k, s) { const p = io(k.p(0, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.6, 0.45); c.save(); c.beginPath(); c.rect(x, y, w * p, h); c.clip(); c.fillStyle = css(k.acc, 0.94); c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = s * 0.012; const st = s * 0.24; for (let i = x; i < x + w; i += st) { c.beginPath(); c.moveTo(i, y); c.lineTo(i, y + h); c.stroke(); } for (let i = y; i < y + h; i += st) { c.beginPath(); c.moveTo(x, i); c.lineTo(x + w, i); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = s * 0.025; c.strokeRect(x + s * 0.12, y + s * 0.12, w - s * 0.24, h - s * 0.24); c.restore(); },
    racing(c, B, k, s) { const p = io(k.p(0, 0.45)); const [x, y, w, h] = panel(c, B, s, 0.45, 0.2); const q = s * 0.17; c.save(); c.beginPath(); c.rect(x - s, y - q * 2 - 2, (w + s * 2) * p, h + q * 4 + 4); c.clip(); c.fillStyle = css(k.acc); c.fillRect(x, y, w, h); for (const y0 of [y - q * 2, y + h]) for (let i = 0; i * q < w; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#ffffff' : '#0d0e12'; c.fillRect(x + i * q, y0 + j * q, Math.min(q, w - i * q) + 0.5, q + 0.5); } c.restore(); },
    thought(c, B, k, s) { const p = back(k.p(0.12, 0.45)); const w = B.w * 0.62 + s * 0.3; const h = B.h * 0.66 + s * 0.25; c.fillStyle = css(k.acc); [[0.62, 1.42, 0.1], [0.46, 1.24, 0.17]].forEach(([a, b, q], i) => { const g = back(k.p(i * 0.07, 0.25)); c.beginPath(); c.arc(B.cx - w * a, B.cy + h * b, Math.max(0, s * q * g), 0, TAU); c.fill(); }); c.save(); c.translate(B.cx, B.cy); c.scale(Math.max(0.01, p), Math.max(0.01, p)); c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, TAU); c.fill(); c.strokeStyle = css(on(k.acc), 0.4); c.lineWidth = s * 0.025; c.setLineDash([s * 0.1, s * 0.08]); c.beginPath(); c.ellipse(0, 0, w * 0.93, h * 0.9, 0, 0, TAU); c.stroke(); c.restore(); },
    podium(c, B, k, s) { const y = B.y + B.h + s * 0.16; const w = B.w * 1.16 + s * 0.2; [[0, 0.36, 0.42], [-1, 0.3, 0.26], [1, 0.3, 0.16]].forEach(([d, q, h], i) => { const p = out(k.p(i * 0.12, 0.45)); const bw = w * (d ? 0.32 : 0.36); const x = B.cx + d * w * 0.34 - bw / 2; const hh = s * h * 1.7; c.fillStyle = css(d ? mix(k.acc, [0, 0, 0], 0.2 + i * 0.1) : k.acc); c.fillRect(x, y + s * 0.72 - hh * p, bw, hh * p); c.fillStyle = css(on(k.acc), 0.85); c.font = `700 ${s * 0.26}px sans-serif`; c.textAlign = 'center'; if (p > 0.95) c.fillText(['1', '2', '3'][i], B.cx + d * w * 0.34, y + s * 0.66); }); },
    stickies(c, B, k, s) { const [x, y, w, h] = panel(c, B, s, 0.35, 0.28); [[0.1, mix(k.acc, [255, 90, 120], 0.55)], [-0.06, mix(k.acc, [80, 200, 255], 0.55)], [0.015, k.acc]].forEach(([a, q], i) => { const p = back(k.p(i * 0.1, 0.35)); if (p <= 0) return; c.save(); c.translate(B.cx, B.cy); c.rotate(a * p); c.scale(p, p); k.soft(1.6); c.fillStyle = css(q); c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = 'transparent'; if (i === 2) { c.fillStyle = 'rgba(0,0,0,0.12)'; poly(c, [[w / 2, h / 2 - s * 0.3], [w / 2, h / 2], [w / 2 - s * 0.3, h / 2]]); c.fill(); } c.restore(); }); return x + y; },
    waveband(c, B, k, s) { const p = io(k.p(0, 0.55)); const w = B.w * 1.45; const h = B.h * 0.62 + s * 0.28; [[0.35, 0.16, 1.4], [0.6, 0.08, 0.7], [1, 0, 0]].forEach(([a, d, f]) => { c.fillStyle = css(k.acc, a); c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(B.cx - w / 2 + (i / 40) * w * p, B.cy - h - s * d + Math.sin(i * 0.24 + k.t * 2 + f) * s * 0.13); for (let i = 40; i >= 0; i--) c.lineTo(B.cx - w / 2 + (i / 40) * w * p, B.cy + h + s * d + Math.sin(i * 0.24 + k.t * 2 + f + 1.5) * s * 0.13); c.fill(); }); }
  });
  // Biểu tượng nằm phía trên chữ: tâm và cỡ chung
  const icon = (c, B, k, s, fn) => { const p = back(k.p(0, 0.45)); c.translate(B.cx, B.y - s * 0.72); c.scale(Math.max(0.01, p), Math.max(0.01, p)); fn(s * 0.5); };
  const bounceOut = (p) => { const n = 7.5625; const d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) { p -= 1.5 / d; return n * p * p + 0.75; } if (p < 2.5 / d) { p -= 2.25 / d; return n * p * p + 0.9375; } p -= 2.625 / d; return n * p * p + 0.984375; };
  const heartPath = (c, r) => { c.beginPath(); c.moveTo(0, r * 0.9); c.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.2, 0, -r * 0.4); c.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); };
  const FRONT = {
    underline(c, B, k, s) { const p = io(k.p(0.35, 0.4)); c.fillStyle = css(k.acc); c.fillRect(B.x, B.y + B.h + s * 0.12, B.w * p, s * 0.13); },
    sidebar(c, B, k, s) { const p = out(k.p(0, 0.4)); c.fillStyle = css(k.acc); const h = (B.h + s * 0.3) * p; c.fillRect(B.x - s * 0.42, B.cy - h / 2, s * 0.15, h); },
    corners(c, B, k, s) { const p = out(k.p(0.05, 0.5)); const [x, y, w, h] = panel(c, B, s, 0.4 + (1 - p) * 1.2, 0.35 + (1 - p) * 1.2); c.globalAlpha *= p; c.strokeStyle = css(k.acc); c.lineWidth = s * 0.08; const l = s * 0.48; for (const [a, b, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { c.beginPath(); c.moveTo(a + dx * l, b); c.lineTo(a, b); c.lineTo(a, b + dy * l); c.stroke(); } },
    frame(c, B, k, s) { const p = io(k.p(0, 0.8)); const [x, y, w, h] = panel(c, B, s, 0.42, 0.32); c.strokeStyle = css(k.acc); c.lineWidth = s * 0.07; trace(c, (w + h) * 2, p); c.strokeRect(x, y, w, h); c.setLineDash([]); },
    stamp(c, B, k, s) { const [x, y, w, h] = panel(c, B, s, 0.4, 0.26); c.strokeStyle = css(k.acc); c.lineWidth = s * 0.1; c.beginPath(); c.roundRect(x, y, w, h, s * 0.14); c.stroke(); c.lineWidth = s * 0.03; c.beginPath(); c.roundRect(x + s * 0.13, y + s * 0.13, w - s * 0.26, h - s * 0.26, s * 0.07); c.stroke(); },
    confetti(c, B, k, s) { const col = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#b57bff']; const q = k.t - 0.3; if (q < 0 || q > 2) return; for (let i = 0; i < 44; i++) { const a = rnd(i, 1) * TAU; const v = (1.5 + rnd(i, 2) * 3) * s * out(q * 1.3); c.save(); c.globalAlpha *= clamp01((2 - q) * 1.5); c.translate(B.cx + Math.cos(a) * v * (1 + B.w / (6 * s)), B.cy + Math.sin(a) * v * 0.8 + s * 0.9 * q * q); c.rotate(q * 6 * (rnd(i, 3) - 0.5) + i); c.fillStyle = i % 6 === 5 ? css(k.acc) : col[i % 5]; c.fillRect(-s * 0.07, -s * 0.035, s * 0.14, s * 0.07); c.restore(); } },
    arrows(c, B, k, s) { c.strokeStyle = css(k.acc); c.lineWidth = s * 0.1; c.lineJoin = c.lineCap = 'round'; for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const p = k.p(0.25 + i * 0.09, 0.3); if (!p) continue; const x = B.cx + d * (B.w / 2 + s * (0.95 - i * 0.26) + (1 - out(p)) * s); c.globalAlpha = k.a * p * (0.4 + i * 0.3); c.beginPath(); c.moveTo(x + d * s * 0.15, B.cy - s * 0.24); c.lineTo(x - d * s * 0.05, B.cy); c.lineTo(x + d * s * 0.15, B.cy + s * 0.24); c.stroke(); } c.globalAlpha = k.a; },
    scan(c, B, k, s) { const p = k.p(0, 0.9); if (p <= 0 || p >= 1) return; const x = B.x - s * 0.3 + (B.w + s * 0.6) * io(p); const g = c.createLinearGradient(x - s * 1.3, 0, x, 0); g.addColorStop(0, css(k.acc, 0)); g.addColorStop(1, css(k.acc, 0.5)); c.fillStyle = g; c.fillRect(x - s * 1.3, B.y - s * 0.3, s * 1.3, B.h + s * 0.6); c.fillStyle = '#fff'; c.fillRect(x - s * 0.025, B.y - s * 0.4, s * 0.05, B.h + s * 0.8); },
    cinema(c, B, k, s) { const p = io(k.p(0, 0.7)); c.fillStyle = css(k.acc); const w = (B.w + s * 1.2) * p; for (const y of [B.y - s * 0.38, B.y + B.h + s * 0.34]) c.fillRect(B.cx - w / 2, y, w, s * 0.035); },
    crosslines(c, B, k, s) { const p = out(k.p(0, 0.55)); c.strokeStyle = css(k.acc); c.lineWidth = s * 0.05; const x = B.w * 0.62 + s * 0.3; const y = B.h * 0.62 + s * 0.3; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(B.cx - x, B.cy + d * y * 0.8); c.lineTo(B.cx - x + x * 2 * p, B.cy + d * y * 0.8); c.moveTo(B.cx + d * x * 0.9, B.cy + y); c.lineTo(B.cx + d * x * 0.9, B.cy + y - y * 2 * p); c.stroke(); } },
    squiggle(c, B, k, s) { const p = io(k.p(0.3, 0.6)); c.strokeStyle = css(k.acc); c.lineWidth = s * 0.085; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 60 * p; i++) c.lineTo(B.x + (i / 60) * B.w, B.y + B.h + s * 0.24 + Math.sin(i * 0.75) * s * 0.09); if (p) c.stroke(); },
    ecg(c, B, k, s) { const p = io(k.p(0.2, 0.9)); const y = B.y + B.h + s * 0.62; const pts = [[0, 0], [0.3, 0], [0.35, -0.16], [0.39, 0.1], [0.44, -0.62], [0.49, 0.42], [0.53, 0], [0.62, 0], [0.67, -0.2], [0.72, 0], [1, 0]]; c.strokeStyle = css(k.acc); c.lineWidth = s * 0.06; c.lineJoin = 'round'; trace(c, B.w * 1.9, p); c.beginPath(); pts.forEach(([a, b]) => c.lineTo(B.x - s * 0.2 + a * (B.w + s * 0.4), y + b * s * 0.6)); c.stroke(); c.setLineDash([]); },
    timebar(c, B, k, s) { const y = B.y + B.h + s * 0.2; const p = clamp01(k.t / k.dur); c.fillStyle = css(k.col, 0.3); c.beginPath(); c.roundRect(B.x, y, B.w, s * 0.13, s * 0.065); c.fill(); c.fillStyle = css(k.acc); c.beginPath(); c.roundRect(B.x, y, Math.max(s * 0.13, B.w * p), s * 0.13, s * 0.065); c.fill(); c.beginPath(); c.arc(B.x + Math.max(s * 0.07, B.w * p), y + s * 0.065, s * 0.14, 0, TAU); c.fill(); },
    twinkle(c, B, k, s) { c.fillStyle = css(k.acc); [[-0.56, -0.62, 0.42], [0.55, -0.5, 0.6], [0.6, 0.45, 0.32], [-0.6, 0.5, 0.5], [0.1, -0.82, 0.28]].forEach(([x, y, r], i) => { const p = out(k.p(0.2 + i * 0.1, 0.35)); if (!p) return; const q = 0.75 + 0.25 * Math.sin(k.t * 5 + i * 1.7); c.save(); c.translate(B.cx + x * (B.w + s * 0.3), B.cy + y * (B.h + s * 0.5)); c.rotate(0.2 * Math.sin(k.t * 2 + i)); spikes(c, 4, r * s * p * q, r * s * 0.2 * p * q, 1, 0); c.fill(); c.restore(); }); },
    drip(c, B, k, s, pl) { const r = pl.rows[pl.rows.length - 1]; c.strokeStyle = css(k.acc); c.lineCap = 'round'; for (let i = 0; i < 8; i++) { const p = out(k.p(0.4 + rnd(i, 1) * 0.3, 1)); if (!p) continue; const x = r.x + ((i + 0.5) / 8) * r.w; c.lineWidth = s * (0.05 + rnd(i, 2) * 0.05); c.beginPath(); c.moveTo(x, r.y + s * 0.02); c.lineTo(x, r.y + s * 0.02 + s * (0.2 + rnd(i, 3) * 0.55) * p); c.stroke(); } c.fillStyle = css(k.acc); c.fillRect(r.x - s * 0.05, r.y - s * 0.01, (r.w + s * 0.1) * out(k.p(0.25, 0.35)), s * 0.09); },
    laurel(c, B, k, s) { c.fillStyle = css(k.acc); for (const d of [-1, 1]) for (let i = 0; i < 7; i++) { const p = back(k.p(0.15 + i * 0.05, 0.3)); if (p <= 0) continue; const a = 0.95 - i * 0.32; const R = B.h * 0.62 + s * 0.42; const x = B.cx + d * (B.w * 0.5 + s * 0.05 + Math.cos(a) * R * 0.5); const y = B.cy + Math.sin(a) * R; for (const e of [0.7, -0.5]) { c.save(); c.translate(x, y); c.rotate(d * (a - 1.35 + e) * 1); c.scale(p, p); c.beginPath(); c.ellipse(0, -s * 0.14, s * 0.065, s * 0.17, 0, 0, TAU); c.fill(); c.restore(); } } },
    equalizer(c, B, k, s) { const n = 21; const w = B.w / n; const p = out(k.p(0.15, 0.4)); const y = B.y + B.h + s * 0.7; c.fillStyle = css(k.acc); for (let i = 0; i < n; i++) { const v = 0.18 + 0.82 * Math.abs(Math.sin(k.t * (5 + rnd(i, 1) * 5) + i * 1.3)); const h = s * 0.55 * v * p; c.beginPath(); c.roundRect(B.x + i * w + w * 0.18, y - h, w * 0.64, h, w * 0.2); c.fill(); } },
    slices(c, B, k, s) { const q = k.t % 1.1; if (q > 0.22 && k.t > 0.5) return; const f = Math.floor(k.t * 18); for (let i = 0; i < 6; i++) { c.fillStyle = ['#00f0ff', '#ff0a5c', css(k.acc)][i % 3]; c.globalAlpha = k.a * 0.8; c.fillRect(B.x - s * 0.3 + rnd(i, f) * B.w, B.y + rnd(i, f + 3) * B.h, (0.4 + rnd(i, f + 5) * 1.6) * s, s * (0.03 + rnd(i, f + 7) * 0.09)); } c.globalAlpha = k.a; },
    neonbox(c, B, k, s) { const on1 = k.t > 0.55 || Math.floor(k.t * 22) % 3 === 0; if (!on1) return; const [x, y, w, h] = panel(c, B, s, 0.45, 0.32); c.lineWidth = s * 0.06; c.strokeStyle = css(k.acc); c.shadowColor = css(k.acc); for (const b of [5, 2]) { c.shadowBlur = k.blur * b; c.beginPath(); c.roundRect(x, y, w, h, s * 0.25); c.stroke(); } c.shadowColor = 'transparent'; c.lineWidth = s * 0.022; c.strokeStyle = '#fff'; c.stroke(); },
    pin(c, B, k, s) { const p = k.p(0.05, 0.5); const y = B.y - s * 0.28 - (1 - out(p)) * s * 2; c.globalAlpha *= clamp01(p * 3); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(B.cx, B.y - s * 0.22, s * 0.24 * out(p), s * 0.07 * out(p), 0, 0, TAU); c.fill(); c.fillStyle = css(k.acc); c.beginPath(); c.moveTo(B.cx, y); c.bezierCurveTo(B.cx - s * 0.12, y - s * 0.32, B.cx - s * 0.42, y - s * 0.42, B.cx - s * 0.42, y - s * 0.76); c.arc(B.cx, y - s * 0.76, s * 0.42, Math.PI, 0); c.bezierCurveTo(B.cx + s * 0.42, y - s * 0.42, B.cx + s * 0.12, y - s * 0.32, B.cx, y); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(B.cx, y - s * 0.76, s * 0.17, 0, TAU); c.fill(); },
    play(c, B, k, s) { const p = back(k.p(0, 0.45)); const y = B.y - s * 0.85; const r = s * 0.5 * Math.max(0, p); const q = (k.t % 1.4) / 1.4; c.strokeStyle = css(k.acc, 1 - q); c.lineWidth = s * 0.04; c.beginPath(); c.arc(B.cx, y, r * (1 + q * 0.7), 0, TAU); c.stroke(); c.fillStyle = css(k.acc); c.beginPath(); c.arc(B.cx, y, r, 0, TAU); c.fill(); c.fillStyle = css(on(k.acc)); poly(c, [[B.cx - r * 0.3, y - r * 0.42], [B.cx + r * 0.48, y], [B.cx - r * 0.3, y + r * 0.42]]); c.fill(); },
    cursor(c, B, k, s, pl) { const d = k.p(0.7, 0.5); const click = Math.max(0, 1 - Math.abs(k.t - 1.35) * 7); const S = pl.subBox; const tx = S ? S.x + S.w * 0.8 : B.x + B.w * 0.85; const ty = S ? S.y + S.h * 0.55 : B.y + B.h * 0.8; const x = tx + (1 - io(d)) * s * 3; const y = ty + (1 - io(d)) * s * 3; if (!d) return; c.save(); c.translate(x, y); c.scale(1 - click * 0.2, 1 - click * 0.2); if (click) { c.strokeStyle = css(k.acc, click); c.lineWidth = s * 0.05; c.beginPath(); c.arc(0, 0, s * (0.25 + (1 - click) * 0.35), 0, TAU); c.stroke(); } poly(c, [[0, 0], [0, 0.62], [0.15, 0.49], [0.26, 0.74], [0.36, 0.7], [0.25, 0.45], [0.45, 0.45]].map(([a, b]) => [a * s, b * s])); c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = s * 0.045; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore(); },
    caret(c, B, k, s, pl) { const shown = pl.glyphs.filter((g) => k.t >= g.at); const g = shown[shown.length - 1] || pl.glyphs[0]; if (k.t > pl.lettersDone && Math.floor(k.t * 2.2) % 2) return; c.fillStyle = css(k.acc); c.fillRect(shown.length ? g.x + g.w / 2 + s * 0.05 : g.x - g.w / 2, g.y - s * 0.78, s * 0.07, s * 0.92); },
    strike(c, B, k, s, pl) { const p = io(k.p(0.55, 0.3)); const r = pl.rows[0]; c.strokeStyle = css(k.acc); c.lineWidth = s * 0.12; c.lineCap = 'round'; if (!p) return; c.beginPath(); c.moveTo(r.x - s * 0.15, r.y - r.size * 0.27); c.lineTo(r.x - s * 0.15 + (r.w + s * 0.3) * p, r.y - r.size * 0.37); c.stroke(); },
    lasso(c, B, k, s, pl) { const r = pl.rows[pl.rows.length - 1]; const p = io(k.p(0.45, 0.7)); c.strokeStyle = css(k.acc); c.lineWidth = s * 0.075; c.lineCap = 'round'; if (!p) return; c.beginPath(); const n = Math.floor(70 * p); for (let i = 0; i <= n; i++) { const a = -2.4 + (i / 70) * TAU * 1.12; const e = 1 + (i / 70) * 0.09; c.lineTo(r.x + r.w / 2 + (r.w / 2 + s * 0.32) * e * Math.cos(a), r.y - r.size * 0.33 + r.size * 0.68 * e * Math.sin(a)); } c.stroke(); }
  };

  Object.assign(FRONT, {
    crown(c, B, k, s) { icon(c, B, k, s, (r) => { c.rotate(0.08 * Math.sin(k.t * 3)); k.soft(); c.fillStyle = css(k.acc); poly(c, [[-r * 1.1, r * 0.5], [-r * 1.25, -r * 0.6], [-r * 0.55, 0], [0, -r * 0.95], [r * 0.55, 0], [r * 1.25, -r * 0.6], [r * 1.1, r * 0.5]]); c.fill(); c.shadowColor = 'transparent'; for (const [x, y] of [[-1.25, -0.62], [0, -0.97], [1.25, -0.62]]) { c.beginPath(); c.arc(x * r, y * r, r * 0.15, 0, TAU); c.fill(); } c.fillStyle = css(mix(k.acc, [0, 0, 0], 0.3)); c.fillRect(-r * 1.1, r * 0.5, r * 2.2, r * 0.22); }); },
    check(c, B, k, s) { icon(c, B, k, s, (r) => { c.fillStyle = css(k.acc); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = css(on(k.acc)); c.lineWidth = r * 0.24; c.lineCap = c.lineJoin = 'round'; trace(c, r * 2, io(k.p(0.3, 0.35))); if (k.p(0.3, 0.35)) { c.beginPath(); c.moveTo(-r * 0.45, r * 0.02); c.lineTo(-r * 0.1, r * 0.38); c.lineTo(r * 0.5, -r * 0.34); c.stroke(); } }); },
    alert(c, B, k, s) { const q = Math.floor(k.t * 3) % 2; icon(c, B, k, s, (r) => { c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = css(k.acc, q && k.t > 0.6 ? 0.65 : 1); c.lineWidth = r * 0.3; poly(c, [[0, -r * 0.95], [r * 1.05, r * 0.8], [-r * 1.05, r * 0.8]]); c.fill(); c.stroke(); c.fillStyle = css(on(k.acc)); c.beginPath(); c.roundRect(-r * 0.12, -r * 0.42, r * 0.24, r * 0.72, r * 0.1); c.fill(); c.beginPath(); c.arc(0, r * 0.56, r * 0.14, 0, TAU); c.fill(); }); },
    rating(c, B, k, s) { for (let i = 0; i < 5; i++) { const p = back(k.p(0.15 + i * 0.09, 0.3)); if (p <= 0) continue; c.save(); c.translate(B.cx + (i - 2) * s * 0.6, B.y - s * 0.42); c.rotate((1 - p) * 2); k.soft(0.6); c.fillStyle = css(k.acc); spikes(c, 5, s * 0.28 * p, s * 0.125 * p, 1, -Math.PI / 2); c.fill(); c.restore(); } },
    brackets(c, B, k, s) { const p = out(k.p(0, 0.5)); c.strokeStyle = css(k.acc); c.lineWidth = s * 0.09; c.lineCap = c.lineJoin = 'round'; const h = B.h * 0.55 + s * 0.12; for (const d of [-1, 1]) { const x = B.cx + d * (B.w / 2 * p + s * 0.35); c.beginPath(); c.moveTo(x, B.cy - h); c.quadraticCurveTo(x + d * s * 0.22, B.cy - h, x + d * s * 0.22, B.cy - h * 0.6); c.lineTo(x + d * s * 0.22, B.cy - s * 0.16); c.lineTo(x + d * s * 0.38, B.cy); c.lineTo(x + d * s * 0.22, B.cy + s * 0.16); c.lineTo(x + d * s * 0.22, B.cy + h * 0.6); c.quadraticCurveTo(x + d * s * 0.22, B.cy + h, x, B.cy + h); c.stroke(); } },
    lovely(c, B, k, s) { for (let i = 0; i < 9; i++) { const q = ((k.t * 0.45 + rnd(i, 1)) % 1); const a = clamp01(k.t * 3) * Math.sin(Math.PI * q); const x = B.cx + (i % 2 ? 1 : -1) * (B.w * 0.42 + rnd(i, 2) * s * 1.1) + Math.sin(q * 7 + i) * s * 0.12; const y = B.cy + B.h * 0.6 - q * (B.h + s * 1.7); c.save(); c.globalAlpha = k.a * a; c.translate(x, y); c.rotate(0.3 * Math.sin(q * 6 + i)); c.fillStyle = css(i % 3 ? k.acc : mix(k.acc, [255, 255, 255], 0.45)); heartPath(c, s * (0.13 + rnd(i, 3) * 0.17)); c.fill(); c.restore(); } },
    bell(c, B, k, s) { icon(c, B, k, s, (r) => { c.translate(0, -r); c.rotate(0.38 * Math.sin(k.t * 16) * Math.exp(-1.6 * (k.t % 1.7))); c.translate(0, r); k.soft(); c.fillStyle = css(k.acc); c.beginPath(); c.moveTo(-r * 0.95, r * 0.6); c.bezierCurveTo(-r * 0.6, r * 0.2, -r * 0.75, -r * 0.85, 0, -r * 0.9); c.bezierCurveTo(r * 0.75, -r * 0.85, r * 0.6, r * 0.2, r * 0.95, r * 0.6); c.closePath(); c.fill(); c.beginPath(); c.arc(0, r * 0.72, r * 0.24, 0, Math.PI); c.fill(); c.beginPath(); c.arc(0, -r * 0.92, r * 0.15, 0, TAU); c.fill(); }); },
    spinner(c, B, k, s) { icon(c, B, k, s, (r) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const q = (((i / 12 - k.t * 0.9) % 1) + 1) % 1; c.strokeStyle = css(k.acc, 0.15 + 0.85 * q); c.lineWidth = r * 0.17; c.lineCap = 'round'; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); } }); },
    radar(c, B, k, s) { icon(c, B, k, s, (r) => { r *= 1.15; c.fillStyle = 'rgba(4,20,14,0.75)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = css(k.acc, 0.8); c.lineWidth = r * 0.06; for (const q of [1, 0.66, 0.33]) { c.beginPath(); c.arc(0, 0, r * q, 0, TAU); c.stroke(); } const a = k.t * 3.2; for (let i = 0; i < 14; i++) { c.fillStyle = css(k.acc, 0.05 + 0.03 * i); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, a + i * 0.06, a + (i + 1) * 0.06 + 0.01); c.fill(); } c.fillStyle = css(k.acc); for (const [x, y] of [[0.4, -0.35], [-0.5, 0.2], [0.15, 0.6]]) { c.globalAlpha = k.a * (0.35 + 0.65 * Math.abs(Math.sin(k.t * 3 + x * 5))); c.beginPath(); c.arc(x * r, y * r, r * 0.09, 0, TAU); c.fill(); } }); },
    ruler(c, B, k, s) { const y = B.y + B.h + s * 0.18; const n = 26; c.fillStyle = css(k.acc); for (let i = 0; i <= n; i++) { const p = out(k.p(0.1 + i * 0.014, 0.25)); const h = s * (i % 5 ? 0.13 : 0.26) * p; c.fillRect(B.x + (i / n) * B.w - s * 0.012, y, s * 0.025, h); } const q = io(k.p(0.2, 0.9)); poly(c, [[B.x + B.w * q, y + s * 0.24], [B.x + B.w * q - s * 0.11, y + s * 0.42], [B.x + B.w * q + s * 0.11, y + s * 0.42]]); c.fill(); },
    lens(c, B, k, s) { const q = k.p(0.1, 1.1); if (!q) return; const e = q < 1 ? Math.sin(Math.PI * q) : 0; const x = B.x + B.w * (1.12 * io(q) - 0.02); const y = B.cy + B.h * 0.32 - e * B.h * 0.3; const r = s * 0.46; c.strokeStyle = css(k.acc); c.lineWidth = s * 0.1; c.lineCap = 'round'; c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.lineWidth = s * 0.15; c.beginPath(); c.moveTo(x + r * 0.78, y + r * 0.78); c.lineTo(x + r * 1.55, y + r * 1.55); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = s * 0.045; c.beginPath(); c.arc(x, y, r * 0.66, Math.PI * 1.05, Math.PI * 1.45); c.stroke(); },
    growth(c, B, k, s) { const y = B.y - s * 0.22; const w = Math.min(B.w * 0.7, s * 3); const hs = [0.22, 0.34, 0.3, 0.52, 0.74]; hs.forEach((h, i) => { const p = out(k.p(0.05 + i * 0.07, 0.35)); c.fillStyle = css(k.acc, 0.35 + i * 0.13); c.fillRect(B.cx - w / 2 + (i * w) / 5 + w * 0.03, y - s * h * p, w * 0.14, s * h * p); }); const p = io(k.p(0.35, 0.5)); const pts = hs.map((h, i) => [B.cx - w / 2 + ((i + 0.5) * w) / 5, y - s * h - s * 0.2]); c.strokeStyle = css(k.col); c.lineWidth = s * 0.06; c.lineJoin = c.lineCap = 'round'; if (!p) return; trace(c, w * 1.6, p); c.beginPath(); pts.forEach((q) => c.lineTo(...q)); c.stroke(); c.setLineDash([]); if (p > 0.7) { const [a, b] = pts[4]; c.fillStyle = css(k.col); poly(c, [[a + s * 0.14, b - s * 0.15], [a - s * 0.12, b - s * 0.06], [a + s * 0.09, b + s * 0.13]]); c.fill(); } },
    bolt(c, B, k, s) { const f = k.t < 0.5 ? Math.floor(k.t * 20) % 2 : 0; icon(c, B, k, s, (r) => { c.shadowColor = css(k.acc); c.shadowBlur = k.blur * (f ? 6 : 2.5); c.fillStyle = f ? '#ffffff' : css(k.acc); poly(c, [[r * 0.25, -r * 1.2], [-r * 0.75, r * 0.18], [-r * 0.08, r * 0.18], [-r * 0.28, r * 1.15], [r * 0.75, -r * 0.28], [r * 0.08, -r * 0.28]]); c.fill(); }); },
    wifi(c, B, k, s) { icon(c, B, k, s, (r) => { c.strokeStyle = c.fillStyle = css(k.acc); c.lineWidth = r * 0.22; c.lineCap = 'round'; c.beginPath(); c.arc(0, r * 0.6, r * 0.17, 0, TAU); c.fill(); for (let i = 1; i < 4; i++) { c.globalAlpha = k.a * (((k.t * 2.4) % 4) >= i ? 1 : 0.28); c.beginPath(); c.arc(0, r * 0.6, r * 0.5 * i, -Math.PI * 0.76, -Math.PI * 0.24); c.stroke(); } }); },
    target(c, B, k, s) { icon(c, B, k, s, (r) => { [[1.1, k.acc], [0.8, [255, 255, 255]], [0.52, k.acc], [0.22, [255, 255, 255]]].forEach(([q, x]) => { c.fillStyle = css(x); c.beginPath(); c.arc(0, 0, r * q, 0, TAU); c.fill(); }); const p = Math.pow(k.p(0.35, 0.22), 2); if (!p) return; const d = (1 - p) * r * 5; c.translate(d, -d); c.strokeStyle = '#1c2230'; c.lineWidth = r * 0.12; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(r * 1.25, -r * 1.25); c.stroke(); c.fillStyle = '#ffcf40'; poly(c, [[r * 0.95, -r * 0.95], [r * 1.05, -r * 1.55], [r * 1.35, -r * 1.35], [r * 1.55, -r * 1.05]]); c.fill(); }); },
    pencil(c, B, k, s) { const p = io(k.p(0.2, 0.9)); const y = B.y + B.h + s * 0.2; const X = (q) => B.x + B.w * q; const Y = (q) => y + Math.sin(q * 9) * s * 0.05 + q * s * 0.03; c.strokeStyle = css(k.acc); c.lineWidth = s * 0.08; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 50 * p; i++) c.lineTo(X(i / 50), Y(i / 50)); if (p) c.stroke(); if (p >= 1 && k.t > k.dur * 0.75) return; c.save(); c.translate(X(p), Y(p)); c.rotate(0.6 + (p < 1 ? 0.12 * Math.sin(k.t * 40) : 0)); c.fillStyle = '#2b2b2b'; poly(c, [[0, 0], [-s * 0.05, -s * 0.12], [s * 0.05, -s * 0.12]]); c.fill(); c.fillStyle = '#f3d3a2'; poly(c, [[-s * 0.05, -s * 0.12], [s * 0.05, -s * 0.12], [s * 0.1, -s * 0.24], [-s * 0.1, -s * 0.24]]); c.fill(); c.fillStyle = css(k.acc); c.fillRect(-s * 0.1, -s * 0.95, s * 0.2, s * 0.71); c.fillStyle = '#ff9bb0'; c.fillRect(-s * 0.1, -s * 1.08, s * 0.2, s * 0.13); c.restore(); },
    comet(c, B, k, s) { const a0 = k.t * 2.6; const rx = B.w * 0.58 + s * 0.35; const ry = B.h * 0.62 + s * 0.3; const al = clamp01(k.t * 3); for (let i = 40; i >= 0; i--) { const a = a0 - i * 0.035; c.fillStyle = css(i < 3 ? [255, 255, 255] : k.acc, al * Math.pow(1 - i / 41, 1.6)); c.beginPath(); c.arc(B.cx + Math.cos(a) * rx, B.cy + Math.sin(a) * ry, s * 0.11 * (1 - i / 48), 0, TAU); c.fill(); } },
    pillars(c, B, k, s) { for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const p = out(k.p(0.05 + i * 0.07, 0.4)); const h = (B.h + s * 0.35) * (1 - i * 0.2) * p; c.fillStyle = css(k.acc, 1 - i * 0.22); c.fillRect(B.cx + d * (B.w / 2 + s * (0.28 + i * 0.2)) - s * 0.055, B.cy - h / 2, s * 0.11, h); } }
  });

  // ===== DANH SÁCH: in cách vào · fill kiểu tô · back/front trang trí · sub kiểu dòng phụ · bye cách ra =====
  const T = (id, name, font, accent, spec, text = 'Khởi đầu mới', sub = 'Bắt đầu từ hôm nay') => ({ id: `mg_${id}`, name, font, accent, spec, demo: { text, sub, duration: 3.6 } });
  const TEMPLATES = [
    T('headline', 'Khối tiêu đề', 'Oswald', '#e11d48', { in: 'rise', fill: 'dark', back: 'box', sub: 'plain', bye: 'left' }, 'Tin nóng hôm nay', 'Cập nhật lúc 8 giờ'),
    T('slab', 'Dải nghiêng xếp tầng', 'Barlow Condensed', '#2563eb', { in: 'left', fill: 'dark', back: 'rows', sub: 'line', bye: 'left', align: 'l' }, 'Tốc độ bứt phá'),
    T('spotdot', 'Chấm tròn bật', 'Paytone One', '#facc15', { in: 'pop', fill: 'dark', back: 'circle', sub: 'box', bye: 'shrink', w: 0.72 }, 'Mẹo hay'),
    T('orbit', 'Vòng quỹ đạo', 'Lexend', '#22d3ee', { in: 'fade', fill: 'solid', back: 'ring', sub: 'plain', bye: 'fade', w: 0.72 }, 'Chương một'),
    T('brush', 'Nét cọ sơn', 'Rowdies', '#7c3aed', { in: 'lean', fill: 'dark', back: 'brush', sub: 'plain', bye: 'fade' }, 'Sáng tạo'),
    T('caution', 'Băng cảnh báo', 'Anton', '#facc15', { in: 'huge', fill: 'solid', back: 'tape', sub: 'none', bye: 'shrink', gap: 0.02 }, 'Chú ý ngay'),
    T('boom', 'Nổ tia', 'Bangers', '#f97316', { in: 'huge', fill: 'extrude', back: 'burst', sub: 'pill', bye: 'shrink', gap: 0.03 }, 'Bùm! Siêu chất'),
    T('sale', 'Huy hiệu răng cưa', 'Sigmar One', '#dc2626', { in: 'pop', fill: 'dark', back: 'badge', sub: 'none', bye: 'shrink', w: 0.74 }, 'Giảm 50%'),
    T('speech', 'Bong bóng thoại', 'Nunito', '#0ea5e9', { in: 'pop', fill: 'dark', back: 'bubble', sub: 'none', bye: 'shrink', up: false, gap: 0.025 }, 'Bạn có biết?'),
    T('quote', 'Trích dẫn', 'Playfair Display', '#d4a24c', { in: 'fade', fill: 'solid', back: 'quotes', sub: 'dash', bye: 'fade', up: false, size: 0.14, w: 0.8 }, 'Cứ đi rồi tới', 'Khuyết danh'),
    T('ticket', 'Vé mời', 'Space Grotesk', '#f59e0b', { in: 'rise', fill: 'dark', back: 'ticket', sub: 'plain', bye: 'drop', size: 0.14 }, 'Vé vào cửa', 'Một ngày duy nhất'),
    T('ribbon', 'Dải ruy băng', 'Lobster', '#be123c', { in: 'fade', fill: 'dark', back: 'ribbon', sub: 'plain', bye: 'shrink', up: false, w: 0.78 }, 'Chúc mừng', 'Kỷ niệm một năm'),
    T('stage', 'Đèn sân khấu', 'Montserrat', '#fde68a', { in: 'rise', fill: 'solid', back: 'spotlight', sub: 'plain', bye: 'fade' }, 'Ra mắt'),
    T('halftone', 'Chấm truyện tranh', 'Bungee', '#ec4899', { in: 'pop', fill: 'hard', back: 'dots', sub: 'box', bye: 'shrink' }, 'Wow!', 'Không thể tin nổi'),
    T('retro', 'Hoàng hôn 80s', 'Montserrat', '#ff2e88', { in: 'left', fill: 'chrome', back: 'grid', sub: 'script', bye: 'fade' }, 'Đêm nhạc', 'Mùa hè năm ấy'),
    T('sunburst', 'Tia mặt trời', 'Paytone One', '#fbbf24', { in: 'pop', fill: 'sticker', core: 'ink', back: 'sunrays', sub: 'pill', bye: 'shrink', live: true, up: false }, 'Mùa hè đến'),
    T('marker', 'Bút dạ quang', 'Be Vietnam Pro', '#84cc16', { in: 'rise', fill: 'solid', back: 'marker', sub: 'plain', bye: 'fade', align: 'l', up: false }, 'Ghi nhớ điều này'),
    T('hexa', 'Lục giác công nghệ', 'Chakra Petch', '#34d399', { in: 'type', fill: 'solid', back: 'hexagon', sub: 'outline', bye: 'fade', w: 0.58 }, 'Hệ thống'),
    T('window', 'Cửa sổ ứng dụng', 'Inter', '#6366f1', { in: 'type', fill: 'ink', back: 'window', front: 'caret', sub: 'none', bye: 'shrink', up: false, live: true, size: 0.13 }, 'Xin chào bạn'),
    T('terminal', 'Dòng lệnh', 'JetBrains Mono', '#4ade80', { in: 'type', fill: 'accent', back: 'terminal', front: 'caret', sub: 'plain', bye: 'fade', up: false, live: true, align: 'l', size: 0.11 }, 'Đang tải...', 'Hoàn tất 100%'),
    T('search', 'Thanh tìm kiếm', 'Roboto', '#2563eb', { in: 'type', fill: 'ink', back: 'search', front: 'caret', sub: 'none', bye: 'shrink', up: false, live: true, one: true, w: 0.66, size: 0.1 }, 'Cách dựng video'),
    T('tag', 'Nhãn giá', 'Lexend', '#16a34a', { in: 'fade', fill: 'dark', back: 'pricetag', sub: 'pill', bye: 'drop', w: 0.74 }, 'Chỉ 99K', 'Miễn phí vận chuyển'),
    T('torn', 'Giấy xé', 'Merriweather', '#b91c1c', { in: 'fade', fill: 'ink', back: 'torn', sub: 'tag', bye: 'drop', up: false, size: 0.14 }, 'Chuyện chưa kể'),
    T('note', 'Trang vở', 'Dancing Script', '#38bdf8', { in: 'type', fill: 'ink', back: 'notebook', sub: 'inkplain', bye: 'drop', up: false }, 'Nhật ký', 'Ngày đầu tiên'),
    T('stripes', 'Sọc chéo', 'Saira Condensed', '#ea580c', { in: 'squash', fill: 'dark', back: 'stripes', sub: 'plain', bye: 'left' }, 'Thử thách'),
    T('lava', 'Khối dẻo', 'Comfortaa', '#fb7185', { in: 'wave', fill: 'solid', back: 'blob', sub: 'plain', bye: 'shrink', up: false, live: true, w: 0.72 }, 'Thư giãn'),
    T('slash', 'Lát cắt nghiêng', 'Oswald', '#0891b2', { in: 'cross', fill: 'solid', back: 'diagonal', sub: 'none', bye: 'left', tilt: -5.7, w: 0.86 }, 'Hiệp đấu cuối'),
    T('swipe', 'Gạch chân quét', 'Plus Jakarta Sans', '#f43f5e', { in: 'rise', fill: 'solid', front: 'underline', sub: 'plain', bye: 'fade', align: 'l', up: false }, 'Ý tưởng lớn'),
    T('bar', 'Thanh dọc', 'Mulish', '#38bdf8', { in: 'left', fill: 'solid', front: 'sidebar', sub: 'plain', bye: 'left', align: 'l', up: false }, 'Nguyễn Văn An', 'Chuyên gia nội dung'),
    T('focus', 'Khung lấy nét', 'Chakra Petch', '#f8fafc', { in: 'fade', fill: 'split', front: 'corners', sub: 'plain', bye: 'fade' }, 'Lấy nét'),
    T('draw', 'Khung vẽ dần', 'Quicksand', '#a78bfa', { in: 'rise', fill: 'outline', front: 'frame', sub: 'solidbox', bye: 'fade' }, 'Tối giản'),
    T('stamp', 'Con dấu', 'Oswald', '#ef4444', { in: 'huge', fill: 'accent', front: 'stamp', sub: 'none', bye: 'fade', tilt: -8, whole: true, w: 0.76 }, 'Đã duyệt'),
    T('party', 'Pháo giấy', 'Pacifico', '#fb923c', { in: 'pop', fill: 'hard', front: 'confetti', sub: 'pill', bye: 'shrink', up: false, live: true }, 'Sinh nhật vui'),
    T('point', 'Mũi tên chỉ vào', 'Barlow Condensed', '#facc15', { in: 'squash', fill: 'solid', front: 'arrows', sub: 'box', bye: 'shrink', w: 0.68 }, 'Xem ngay'),
    T('scanner', 'Quét laser', 'Space Grotesk', '#00e5ff', { in: 'scan', fill: 'grad', front: 'scan', sub: 'outline', bye: 'fade' }, 'Phân tích'),
    T('film', 'Tên phim', 'Montserrat', '#e5e7eb', { in: 'fade', fill: 'solid', front: 'cinema', sub: 'wide', bye: 'fade', size: 0.12, gap: 0.09 }, 'Mùa hè cuối cùng', 'Một bộ phim ngắn'),
    T('cross', 'Đường giao nhau', 'Lora', '#eab308', { in: 'rise', fill: 'gold', front: 'crosslines', sub: 'plain', bye: 'fade' }, 'Sang trọng'),
    T('squiggle', 'Gạch lượn sóng', 'Quicksand', '#f472b6', { in: 'wave', fill: 'solid', front: 'squiggle', sub: 'plain', bye: 'fade', up: false }, 'Dễ thương quá'),
    T('pulse', 'Nhịp tim', 'Roboto Condensed', '#ef4444', { in: 'stand', fill: 'solid', front: 'ecg', sub: 'low', bye: 'fade' }, 'Hồi hộp'),
    T('countdown', 'Thanh thời gian', 'Saira Condensed', '#22c55e', { in: 'rise', fill: 'mixed', front: 'timebar', sub: 'low2', bye: 'fade', live: true }, 'Sắp bắt đầu'),
    T('magic', 'Sao lấp lánh', 'Paytone One', '#fde047', { in: 'gather', fill: 'grad', front: 'twinkle', sub: 'plain', bye: 'fade', live: true, up: false }, 'Điều kỳ diệu'),
    T('drip', 'Sơn chảy', 'Anton', '#22c55e', { in: 'fall', fill: 'hard', front: 'drip', sub: 'none', bye: 'drop' }, 'Đường phố'),
    T('award', 'Vòng nguyệt quế', 'Playfair Display', '#eab308', { in: 'fade', fill: 'gold', front: 'laurel', sub: 'wide', bye: 'fade', w: 0.6, up: false }, 'Xuất sắc nhất', 'Giải thưởng 2026'),
    T('beat', 'Cột âm thanh', 'Bungee', '#a855f7', { in: 'stand', fill: 'alt', front: 'equalizer', sub: 'none', bye: 'fade', live: true }, 'Bật nhạc lên'),
    T('glitch', 'Nhiễu số', 'JetBrains Mono', '#facc15', { in: 'flip', fill: 'chroma', front: 'slices', sub: 'solidbox', bye: 'fade', live: true }, 'Lỗi hệ thống'),
    T('neon', 'Biển hiệu neon', 'Comfortaa', '#ff2fd0', { in: 'fade', fill: 'neon', front: 'neonbox', sub: 'glow', bye: 'fade', up: false, live: true }, 'Mở cửa', 'Phục vụ cả đêm'),
    T('place', 'Ghim địa điểm', 'Be Vietnam Pro', '#ef4444', { in: 'rise', fill: 'long', front: 'pin', sub: 'pill', bye: 'drop', up: false }, 'Hà Nội', 'Việt Nam'),
    T('watch', 'Nút phát', 'Lexend', '#ef4444', { in: 'fade', fill: 'solid', front: 'play', sub: 'plain', bye: 'shrink', live: true }, 'Tập 1', 'Xem đến cuối nhé'),
    T('follow', 'Bấm theo dõi', 'Nunito', '#ef4444', { in: 'pop', fill: 'solid', front: 'cursor', sub: 'button', bye: 'shrink', up: false, live: true }, 'Đừng quên', 'Theo dõi kênh'),
    T('circleit', 'Khoanh tròn', 'Dancing Script', '#f43f5e', { in: 'spin', fill: 'solid', front: 'lasso', sub: 'plain', bye: 'fade', up: false }, 'Quan trọng nhất'),
    T('arch', 'Cổng vòm', 'Playfair Display', '#9f1239', { in: 'rise', fill: 'dark', back: 'arch', sub: 'plain', bye: 'fade', up: false }, 'Lễ cưới', 'Trân trọng kính mời'),
    T('shield', 'Khiên bảo vệ', 'Oswald', '#0ea5e9', { in: 'stand', fill: 'solid', back: 'shield', sub: 'none', bye: 'shrink', w: 0.6 }, 'An toàn'),
    T('cloud', 'Đám mây', 'Nunito', '#ffffff', { in: 'pop', fill: 'dark', back: 'cloudbox', sub: 'pill', bye: 'shrink', up: false, live: true, w: 0.7 }, 'Mộng mơ'),
    T('folder', 'Thư mục', 'Inter', '#f59e0b', { in: 'left', fill: 'dark', back: 'folder', sub: 'plain', bye: 'drop', up: false }, 'Tài liệu mật'),
    T('phone', 'Màn hình điện thoại', 'Plus Jakarta Sans', '#8b5cf6', { in: 'rise', fill: 'solid', back: 'phone', sub: 'none', bye: 'drop', up: false, w: 0.55, size: 0.13 }, 'Ứng dụng mới'),
    T('signboard', 'Bảng treo', 'Lobster', '#7c4a1e', { in: 'fade', fill: 'solid', back: 'hangsign', sub: 'plain', bye: 'fade', up: false }, 'Quán nhỏ', 'Mời bạn ghé chơi'),
    T('clapper', 'Bảng dập phim', 'Roboto Condensed', '#23262e', { in: 'type', fill: 'solid', back: 'clapper', sub: 'box', bye: 'fade' }, 'Cảnh 1 - Đúp 3'),
    T('vinyl', 'Đĩa than', 'Bungee', '#ea580c', { in: 'fade', fill: 'dark', back: 'vinyl', sub: 'plain', bye: 'shrink', live: true, w: 0.56 }, 'Side A', 'Giai điệu xưa'),
    T('calendar', 'Tờ lịch', 'Montserrat', '#dc2626', { in: 'fall', fill: 'ink', back: 'calendar', sub: 'plain', bye: 'drop' }, '28-12', 'Đừng quên lịch hẹn'),
    T('capsule', 'Nhãn đa sắc', 'Lexend', '#7c3aed', { in: 'rise', fill: 'solid', back: 'capsule', sub: 'plain', bye: 'shrink', up: false, w: 0.84 }, 'Mới ra lò'),
    T('glass', 'Thẻ kính mờ', 'Plus Jakarta Sans', '#6366f1', { in: 'fade', fill: 'solid', back: 'glass', sub: 'outline', bye: 'fade', up: false, live: true }, 'Tinh tế'),
    T('snapshot', 'Ảnh kỷ niệm', 'Dancing Script', '#0d9488', { in: 'type', fill: 'solid', back: 'snapshot', sub: 'none', bye: 'drop', up: false }, 'Ngày hôm ấy'),
    T('blueprint', 'Bản vẽ kỹ thuật', 'JetBrains Mono', '#1d4ed8', { in: 'type', fill: 'outline', back: 'blueprint', sub: 'plain', bye: 'fade', size: 0.14 }, 'Bước 1'),
    T('racing', 'Cờ đua', 'Saira Condensed', '#dc2626', { in: 'cross', fill: 'dark', back: 'racing', sub: 'box', bye: 'left' }, 'Về đích'),
    T('thought', 'Bong bóng suy nghĩ', 'Comfortaa', '#fde68a', { in: 'wave', fill: 'dark', back: 'thought', sub: 'none', bye: 'shrink', up: false, w: 0.66 }, 'Hay là thử?'),
    T('podium', 'Bục vinh quang', 'Montserrat', '#f59e0b', { in: 'fall', fill: 'gold', back: 'podium', sub: 'plain', bye: 'fade' }, 'Quán quân'),
    T('stickies', 'Giấy nhớ', 'Nunito', '#fde047', { in: 'pop', fill: 'ink', back: 'stickies', sub: 'plain', bye: 'drop', up: false }, 'Việc cần làm'),
    T('river', 'Dải sóng nước', 'Quicksand', '#0891b2', { in: 'wave', fill: 'solid', back: 'waveband', sub: 'plain', bye: 'left', up: false, live: true, w: 0.86 }, 'Biển gọi'),
    T('crown', 'Vương miện', 'Playfair Display', '#fbbf24', { in: 'rise', fill: 'gold', front: 'crown', sub: 'wide', bye: 'fade', live: true }, 'Nữ hoàng', 'Phiên bản giới hạn'),
    T('done', 'Dấu tích', 'Be Vietnam Pro', '#22c55e', { in: 'rise', fill: 'solid', front: 'check', sub: 'plain', bye: 'shrink', up: false }, 'Hoàn thành'),
    T('alert', 'Tam giác cảnh báo', 'Barlow Condensed', '#f59e0b', { in: 'squash', fill: 'solid', front: 'alert', sub: 'solidbox', bye: 'fade', live: true }, 'Lưu ý'),
    T('rating', 'Năm sao', 'Mulish', '#facc15', { in: 'fade', fill: 'solid', front: 'rating', sub: 'plain', bye: 'fade', up: false }, 'Rất hài lòng', 'Khách hàng đánh giá'),
    T('braces', 'Ngoặc nhọn', 'Lora', '#38bdf8', { in: 'huge', fill: 'solid', front: 'brackets', sub: 'plain', bye: 'shrink', up: false, w: 0.7, gap: 0.03 }, 'Định nghĩa'),
    T('love', 'Tim bay quanh chữ', 'Pacifico', '#fb7185', { in: 'pop', fill: 'sticker', core: 'accent', front: 'lovely', sub: 'pill', bye: 'shrink', up: false, live: true, w: 0.8 }, 'Yêu lắm luôn'),
    T('bell', 'Chuông báo', 'Lexend', '#facc15', { in: 'left', fill: 'solid', front: 'bell', sub: 'button', bye: 'shrink', up: false, live: true }, 'Có tin mới', 'Bật thông báo'),
    T('loading', 'Đang tải', 'Space Grotesk', '#38bdf8', { in: 'type', fill: 'solid', front: 'spinner', sub: 'plain', bye: 'fade', up: false, live: true }, 'Chờ một chút'),
    T('radar', 'Ra đa', 'Chakra Petch', '#4ade80', { in: 'flip', fill: 'accent', front: 'radar', sub: 'outline', bye: 'fade', live: true }, 'Đang dò tìm'),
    T('ruler', 'Thước đo', 'Roboto', '#f97316', { in: 'left', fill: 'solid', front: 'ruler', sub: 'plain', bye: 'left', up: false }, 'So kích thước'),
    T('lens', 'Kính lúp soi chữ', 'Merriweather', '#fbbf24', { in: 'fade', fill: 'solid', front: 'lens', sub: 'plain', bye: 'fade', up: false, w: 0.8 }, 'Nhìn kỹ nhé'),
    T('growth', 'Biểu đồ tăng', 'Inter', '#22c55e', { in: 'rise', fill: 'solid', front: 'growth', sub: 'plain', bye: 'fade', up: false }, 'Tăng 200%', 'So với tháng trước'),
    T('bolt', 'Tia chớp', 'Anton', '#fde047', { in: 'huge', fill: 'split', front: 'bolt', sub: 'none', bye: 'fade', gap: 0.02 }, 'Siêu tốc'),
    T('signal', 'Sóng phát', 'Mulish', '#22d3ee', { in: 'wave', fill: 'solid', front: 'wifi', sub: 'pill', bye: 'fade', up: false, live: true }, 'Trực tiếp', 'Đang phát sóng'),
    T('target', 'Trúng đích', 'Paytone One', '#ef4444', { in: 'pop', fill: 'hard', front: 'target', sub: 'plain', bye: 'shrink' }, '100 điểm'),
    T('pencil', 'Bút chì gạch chân', 'Dancing Script', '#fb923c', { in: 'type', fill: 'solid', front: 'pencil', sub: 'plain', bye: 'fade', up: false }, 'Bài học số một'),
    T('comet', 'Sao chổi bay quanh', 'Chakra Petch', '#818cf8', { in: 'gather', fill: 'grad', front: 'comet', sub: 'none', bye: 'fade', live: true, w: 0.66 }, 'Vũ trụ'),
    T('pillars', 'Hàng cột hai bên', 'Oswald', '#e879f9', { in: 'squash', fill: 'solid', front: 'pillars', sub: 'plain', bye: 'shrink', w: 0.66 }, 'Tâm điểm'),
    T('vip', 'Thẻ VIP', 'Playfair Display', '#1f2937', { in: 'rise', fill: 'gold', back: 'box', front: 'frame', sub: 'wide', bye: 'fade' }, 'Thành viên', 'Hạng vàng'),
    T('comic', 'Truyện tranh nổ tung', 'Bangers', '#fde047', { in: 'huge', fill: 'sticker', core: 'ink', back: 'dots', front: 'slices', sub: 'box', bye: 'shrink', gap: 0.02 }, 'Rầm! Rầm!'),
    T('gala', 'Đêm trao giải', 'Merriweather', '#fcd34d', { in: 'fade', fill: 'solid', back: 'spotlight', front: 'twinkle', sub: 'plain', bye: 'fade', live: true, up: false, w: 0.8 }, 'Đêm chung kết'),
    T('hotdeal', 'Ưu đãi nóng', 'Sigmar One', '#ea580c', { in: 'pop', fill: 'dark', back: 'badge', front: 'timebar', fc: true, sub: 'plain', bye: 'shrink', live: true, w: 0.66 }, 'Chỉ còn 24h'),
    T('livechat', 'Trò chuyện trực tiếp', 'Roboto', '#22c55e', { in: 'type', fill: 'dark', back: 'bubble', front: 'caret', sub: 'none', bye: 'fade', up: false, live: true, size: 0.12 }, 'Tư vấn miễn phí'),
    T('launch', 'Đếm ngược ra mắt', 'Space Grotesk', '#7c3aed', { in: 'spin', fill: 'neon', back: 'ring', front: 'comet', sub: 'none', bye: 'shrink', live: true, w: 0.6 }, 'T - 10'),
    T('lecture', 'Bảng bài giảng', 'Be Vietnam Pro', '#166534', { in: 'type', fill: 'solid', back: 'box', front: 'squiggle', fc: true, sub: 'plain', bye: 'fade', up: false }, 'Bài 1: Từ vựng'),
    T('vlog', 'Nhật ký hành trình', 'Pacifico', '#0ea5e9', { in: 'wave', fill: 'solid', back: 'brush', front: 'pin', sub: 'plain', bye: 'fade', up: false }, 'Đà Lạt', 'Ngày thứ hai'),
    T('versus', 'Đối đầu', 'Anton', '#dc2626', { in: 'cross', fill: 'mixed', back: 'diagonal', front: 'bolt', sub: 'none', bye: 'left', w: 0.8 }, 'Đỏ đấu Xanh'),
    T('menu', 'Thực đơn', 'Lobster', '#b45309', { in: 'rise', fill: 'ink', back: 'torn', front: 'squiggle', sub: 'tag', bye: 'drop', up: false }, 'Món hôm nay', 'Từ 25K'),
    T('radio', 'Sóng radio', 'Rowdies', '#db2777', { in: 'stand', fill: 'solid', back: 'blob', front: 'equalizer', fc: true, sub: 'none', bye: 'fade', live: true, up: false, w: 0.7 }, 'Podcast'),
    T('scoreboard', 'Bảng tỉ số', 'Saira Condensed', '#111827', { in: 'flip', fill: 'chroma', back: 'terminal', front: 'corners', fc: true, sub: 'solidbox', bye: 'fade' }, '3 - 1', 'Hết hiệp hai'),
    T('reveal', 'Hé lộ bí mật', 'Montserrat', '#a855f7', { in: 'scan', fill: 'solid', back: 'sunrays', front: 'scan', sub: 'pill', bye: 'shrink', live: true, w: 0.8 }, 'Bật mí')
  ];

  const TOP = new Set(['play', 'crown', 'check', 'alert', 'bell', 'spinner', 'radar', 'wifi', 'target', 'bolt', 'growth']);
  const ROUND = new Set(['circle', 'ring', 'badge', 'hexagon', 'blob', 'shield', 'vinyl', 'phone', 'cloudbox', 'arch', 'hangsign', 'clapper']);
  const SUB_BOX = new Set(['pill', 'box', 'solidbox', 'outline', 'tag', 'button']);

  function plan(ctx, clip, W, H, face, spec) {
    const M = Math.min(W, H);
    let { lines, sub } = Motion.layoutOf(clip);
    if (spec.one && lines.length > 1 && lines.join(' ').length <= 18) lines = [lines.join(' ')];
    if (spec.up !== false) lines = lines.map((l) => l.toLocaleUpperCase('vi'));
    lines = lines.map((l) => l.normalize('NFC'));
    const font = (px, f = face) => { ctx.font = `400 ${px}px '${f}', sans-serif`; };
    const K = (Number(clip.fontSize) || 36) / 36;
    const maxW = CaptionAss.wrapWidthOf(clip, W) * 0.88 * (spec.w || 1);
    font(100);
    const widths = lines.map((l) => ctx.measureText(l).width);
    const size = Math.min((maxW / Math.max(1, ...widths)) * 100, M * (spec.size || 0.17)) * K;
    font(size);
    const capH = ctx.measureText('H').actualBoundingBoxAscent;
    const step = size * 1.32;
    const w = Math.max(...widths) * (size / 100);
    // Dòng phụ xuống hàng khi quá dài
    const subKind = spec.sub === 'none' && sub ? 'plain' : spec.sub;
    const subFace = subKind === 'script' ? CaptionAss.fontInfo('Pacifico').face : face;
    let subSize = sub ? Math.max(size * 0.26, M * 0.036) : 0;
    const subLines = [];
    let subW = 0;
    const wide = subKind === 'wide' ? 0.22 : 0;
    if (sub) {
      const shown = subKind === 'wide' ? sub.toLocaleUpperCase('vi') : (subKind === 'dash' ? `— ${sub}` : sub);
      font(subSize, subFace);
      const len = (x) => ctx.measureText(x).width + Array.from(x).length * wide * subSize;
      const limit = CaptionAss.wrapWidthOf(clip, W) * 0.86;
      const words = shown.split(' ');
      const rows = Math.min(3, words.length, Math.ceil(len(shown) / limit));
      const goal = len(shown) / rows;
      words.forEach((x) => { const last = subLines[subLines.length - 1]; const j = last ? `${last} ${x}` : x; if (last && (subLines.length === rows || len(j) - len(x) / 2 <= goal)) subLines[subLines.length - 1] = j; else subLines.push(x); });
      subW = Math.max(...subLines.map(len));
      if (subW > limit) { subSize *= limit / subW; subW = limit; }
    }
    const boxed = SUB_BOX.has(subKind);
    const deep = { bubble: 0.75, ticket: 0.4, box: 0.3, badge: Math.max(0, w * 0.46 - step * lines.length * 0.4) / size + 0.45, circle: Math.max(0, w * 0.6 - step * lines.length * 0.5) / size + 0.25, ring: Math.max(0, w * 0.62 - step * lines.length * 0.45) / size + 0.25, hexagon: Math.max(0, w * 0.6 - step * lines.length * 0.45) / size + 0.1, window: 0.4, terminal: 0.4, notebook: spec.sub === 'inkplain' ? 0 : 0.5, torn: 0.42, search: 0.35, ribbon: 0.45, stripes: 0.4, tape: 0.9, blob: Math.max(0, w * 0.46 - step * lines.length * 0.4) / size + 0.4, brush: 0.15, pricetag: 0.35, diagonal: 0.6, sunrays: 0.1, spotlight: 0.5, grid: 0.35, arch: 0.42, shield: Math.max(0, w * 0.5 - step * lines.length * 0.2) / size + 0.4, cloudbox: 0.75, folder: 0.35, phone: Math.max(0, (w * 1.15 + size) / 2 - step * lines.length * 0.5) / size + 0.6, hangsign: 0.35, clapper: 0.32, vinyl: Math.max(0, w * 0.64 - step * lines.length * 0.45) / size + 0.4, calendar: 0.32, capsule: 0.32, glass: 0.62, snapshot: 0.95, blueprint: 0.55, racing: 0.62, thought: 1.35, podium: 0.95, stickies: 0.5, waveband: 0.65 }[spec.back] || 0;
    const low = { underline: 0.3, squiggle: 0.35, ecg: 0.95, drip: 0.75, timebar: 0.42, equalizer: 0.75, frame: 0.35, corners: 0.4, cinema: 0.42, crosslines: 0.35, neonbox: 0.4, stamp: 0.3, lasso: 0.3, ruler: 0.55, pencil: 0.35, lens: 0.35, comet: 0.4, brackets: 0.15 }[spec.front] || 0;
    const gap = size * (0.16 + (spec.back && low ? Math.max(deep, low + 0.12) : Math.max(deep, low))) + (boxed ? size * 0.12 : 0);
    const subH = sub ? subSize * (boxed ? 1.7 : 1.2) + (subLines.length - 1) * subSize * 1.25 : 0;
    const head = size * (spec.front === 'pin' ? 1.5 : (TOP.has(spec.front) ? 1.55 : 0.2 + (ROUND.has(spec.back) ? deep : 0)));
    const total = head + capH + (lines.length - 1) * step + (sub ? gap + subH : 0);
    const y0 = -total / 2 + head + capH;
    font(size);
    const glyphs = [];
    const rowsOut = lines.map((l, li) => {
      const lw = ctx.measureText(l).width;
      const x = spec.align === 'l' ? -w / 2 : -lw / 2;
      const chars = Array.from(l);
      chars.forEach((ch, i) => { if (ch === ' ') return; const cw = ctx.measureText(ch).width; glyphs.push({ ch, w: cw, x: x + ctx.measureText(chars.slice(0, i + 1).join('')).width - cw / 2, y: y0 + li * step, li, i: glyphs.length, size }); });
      return { x, y: y0 + li * step, w: lw, size };
    });
    const dur = Math.max(0.3, Number(clip.duration) || 1);
    const lead = Math.min(spec.back ? 0.16 : 0.04, dur * 0.06);
    const g0 = spec.whole ? 0 : Math.min(spec.gap ?? (spec.in === 'type' ? 0.07 : 0.045), (dur * 0.34) / Math.max(1, glyphs.length));
    glyphs.forEach((g, i) => { g.at = lead + i * g0; });
    const inLen = Math.min(0.5, dur * 0.25);
    const lettersDone = lead + glyphs.length * g0 + (spec.in === 'type' ? 0.05 : inLen);
    let subAt = Math.min(lettersDone + 0.05, dur * 0.5);
    if (clip.caption && sub) {
      const spoken = CaptionAss.getTimedWords(clip)[lines.join(' ').split(' ').length];
      if (spoken) subAt = Math.max(lead, Math.min(dur * 0.7, spoken.start - clip.start));
    }
    const outLen = Math.min(0.28, dur * 0.12);
    const top = y0 - capH - size * 0.14;
    const box = { x: -w / 2, y: top, w, h: y0 + (lines.length - 1) * step + size * 0.12 - top };
    Object.assign(box, { cx: box.x + box.w / 2, cy: box.y + box.h / 2 });
    const subY = y0 + (lines.length - 1) * step + gap;
    const left = spec.align === 'l' && !boxed;
    const subBox = sub ? { x: (spec.align === 'l' ? -w / 2 : -subW / 2) - (boxed ? subSize * 0.7 : 0) + (boxed && spec.align === 'l' ? subSize * 0.7 : 0), y: subY, w: subW + (boxed ? subSize * 1.4 : 0), h: subH } : null;
    const settle = Math.max(lettersDone + 0.1, sub ? subAt + 0.6 : 0, 1.35);
    return { size, capH, glyphs, rows: rowsOut, box, sub, subKind, subFace, subLines, subSize, subBox, subLeft: left, wide, subAt, dur, inLen, lettersDone, outAt: dur - outLen, outLen, inEnd: spec.live ? dur : settle, shineAt: -1, shineLen: 0, face, total, width: Math.max(w, subW + (boxed ? subSize * 1.4 : 0)) };
  }

  function drawSub(c, pl, k, t) {
    const S = pl.subBox;
    const p = (t - pl.subAt) / 0.38;
    if (!S || p <= 0) return;
    const kind = pl.subKind;
    const cx = S.x + S.w / 2;
    const cy = S.y + S.h / 2;
    c.save();
    if (kind === 'pill' || kind === 'button') { const b = back(p); c.translate(cx, cy); c.scale(Math.max(0.02, b), Math.max(0.02, b)); c.translate(-cx, -cy); } else if (kind === 'box' || kind === 'solidbox' || kind === 'tag') { c.beginPath(); c.rect(S.x - 2, S.y - 2, (S.w + 4) * io(p), S.h + 4); c.clip(); } else { c.globalAlpha *= clamp01(p * 1.3); c.translate(0, (1 - out(p)) * pl.subSize * 0.7); }
    let ink = k.col;
    const r = kind === 'pill' || kind === 'button' ? Math.min(S.h / 2, pl.subSize * 0.85) : (kind === 'outline' ? pl.subSize * 0.2 : 0);
    if (kind === 'pill' || kind === 'button' || kind === 'box' || kind === 'tag') { const bg = kind === 'box' ? k.col : k.acc; c.fillStyle = css(bg); c.beginPath(); c.roundRect(S.x, S.y, S.w, S.h, r); c.fill(); ink = on(bg); } else if (kind === 'solidbox') { c.fillStyle = css(INK, 0.86); c.fillRect(S.x, S.y, S.w, S.h); } else if (kind === 'outline') { c.strokeStyle = css(k.acc); c.lineWidth = pl.subSize * 0.09; c.beginPath(); c.roundRect(S.x, S.y, S.w, S.h, r); c.stroke(); } else if (kind === 'line') { c.fillStyle = css(k.acc); c.fillRect(S.x, S.y - pl.subSize * 0.25, S.w * out(p), pl.subSize * 0.1); } else if (kind === 'inkplain') ink = INK;
    c.font = `400 ${pl.subSize}px '${pl.subFace}', sans-serif`;
    c.textBaseline = 'alphabetic';
    c.textAlign = pl.subLeft ? 'left' : 'center';
    if (pl.wide && 'letterSpacing' in c) c.letterSpacing = `${pl.wide * pl.subSize}px`;
    if (kind === 'glow') { c.shadowColor = css(k.acc); c.shadowBlur = k.blur * 1.5; } else if (ink === k.col && kind !== 'solidbox') k.soft(0.7);
    c.fillStyle = css(ink);
    const cap = c.measureText('H').actualBoundingBoxAscent;
    pl.subLines.forEach((x, i) => c.fillText(x, (pl.subLeft ? S.x : cx) + (pl.wide * pl.subSize) / 2, cy + cap / 2 + (i - (pl.subLines.length - 1) / 2) * pl.subSize * 1.25));
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.restore();
  }

  function draw(c, clip, t, pl, spec, accent) {
    const s = pl.size;
    const B = pl.box;
    const o = clamp01((t - pl.outAt) / pl.outLen);
    c.save();
    if (o > 0) {
      const q = o * o;
      if (spec.bye === 'shrink') c.scale(Math.max(0.01, 1 - q), Math.max(0.01, 1 - q));
      else if (spec.bye === 'drop') c.translate(0, q * s * 2.4);
      else if (spec.bye === 'left') c.translate(-q * s * 3, 0);
      c.globalAlpha *= 1 - q;
    }
    if (spec.tilt) c.rotate((spec.tilt * Math.PI) / 180);
    const k = { acc: rgb((clip.mg && clip.mg.accent) || accent), col: rgb(clip.color || '#ffffff'), blur: pl.blur, t, dur: pl.dur, a: c.globalAlpha, p: (from, len) => clamp01((t - from) / (len * Math.min(1, pl.dur / 1.6))) };
    k.soft = (m = 1) => { c.shadowColor = 'rgba(10,14,24,0.5)'; c.shadowBlur = pl.blur * 1.1 * m; };
    const layer = (fn) => { if (!fn) return; c.save(); c.textBaseline = 'alphabetic'; fn(c, B, k, s, pl); c.restore(); };
    layer(BACK[spec.back]);
    // Chữ
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.font = `400 ${s}px '${pl.face}', sans-serif`;
    if (spec.in === 'scan') { c.beginPath(); c.rect(B.x - s, B.y - s, s * 0.7 + (B.w + s * 0.6) * io(k.p(0, 0.9)) + (t > 0.9 ? s * 2 : 0), B.h + s * 2); c.clip(); }
    const enter = IN[spec.in] || (() => ({ a: 1 }));
    const pass = (fill) => pl.glyphs.forEach((g) => {
      if (t < g.at && spec.in !== 'scan') return;
      const v = { x: 0, y: 0, s: 1, sx: 1, sy: 1, r: 0, a: 1, ...enter(spec.in === 'type' ? 1 : clamp01((t - g.at) / pl.inLen), g) };
      if (v.a <= 0) return;
      c.save();
      if (spec.in === 'rise') { c.beginPath(); c.rect(B.x - s, g.y - s * 1.12, B.w + s * 2, s * 1.42); c.clip(); }
      c.globalAlpha *= clamp01(v.a);
      if (spec.whole) { c.translate(B.cx, B.cy); c.scale(v.s, v.s); c.translate(-B.cx, -B.cy); v.s = 1; }
      c.translate(g.x + v.x, g.y + v.y);
      if (v.r) { c.translate(0, -s * 0.35); c.rotate((v.r * Math.PI) / 180); c.translate(0, s * 0.35); }
      if (v.s !== 1) { c.translate(0, -s * 0.35); c.scale(v.s, v.s); c.translate(0, s * 0.35); }
      c.scale(v.sx, v.sy);
      FILL[fill](c, g, k);
      c.restore();
    });
    pass(spec.fill);
    if (spec.core) pass(spec.core);
    c.restore();
    if (spec.fc) k.acc = k.col;
    layer(FRONT[spec.front]);
    k.acc = rgb((clip.mg && clip.mg.accent) || accent);
    drawSub(c, pl, k, t);
    c.restore();
  }

  Motion.TEMPLATES.push(...TEMPLATES.map((x) => ({
    ...x,
    plan: (ctx, clip, W, H, face) => plan(ctx, clip, W, H, face, x.spec),
    draw: (ctx, clip, t, pl) => draw(ctx, clip, t, pl, x.spec, x.accent)
  })));
  return { TEMPLATES };
});
