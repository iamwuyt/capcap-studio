/* FrameLab Studio - 200 chuyển tiếp bổ sung, dùng chung bộ máy mask, over, a, b, cut, blur, top của fx-pack.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fx-pack'), require('./fx-shapes'));
  else factory(root.FrameLabFxPack, root.FrameLabFxShapes);
})(typeof self !== 'undefined' ? self : this, function (X, Shapes) {
  const { clamp01, rnd, fract, TAU, smooth, heart, glow, star, solid, cells, T, IO, OUT, IN, H1, H2 } = X.kit;
  const L = [];
  const add = (group, rows) => rows.forEach(([id, name, tr]) => L.push(T(`x_${id}`, name, tr, group)));
  const white = (c) => { c.fillStyle = '#fff'; };
  const D = (W, H) => Math.hypot(W, H);

  // ===== MỞ BẰNG HÌNH: phóng hình tới khi vòng tròn lọt lòng của nó phủ kín khung =====
  const place = (c, name, W, H, p, spin) => {
    const [, cx, cy, ro] = Shapes.S[name];
    const k = p * p * (3 - 2 * p) * p;
    c.translate(W / 2, H / 2);
    if (spin) c.rotate(spin * (1 - p));
    const s = ((D(W, H) / 2 / ro) * 1.06) * k;
    c.scale(s, s);
    c.translate(-(50 + (cx - 50) * p), -(50 + (cy - 50) * p));
  };
  const open = (name, spin) => ({ mask: (c, W, H, p) => { white(c); if (p > 0.985) { c.fillRect(0, 0, W, H); return; } place(c, name, W, H, p, spin); c.fill(Shapes.pathOf(name)); } });
  const poly = (n, r1, r2, rot = 0, spin = 0) => ({ mask: (c, W, H, p) => { white(c); if (p > 0.985) { c.fillRect(0, 0, W, H); return; } c.translate(W / 2, H / 2); c.rotate(rot + spin * (1 - p)); const r = D(W, H) * p * p * (3 - 2 * p); star(c, n, r * r1, r * r2); c.fill(); } });
  const ICON = { drop: 'Mở giọt nước', moon: 'Mở trăng khuyết', cloud: 'Mở đám mây', house: 'Mở ngôi nhà', crown: 'Mở vương miện', shield: 'Mở tấm khiên', speech: 'Mở bong bóng thoại', apple: 'Mở quả táo', cat: 'Mở mặt mèo', fish: 'Mở con cá', keyhole: 'Mở lỗ khóa', bulb: 'Mở bóng đèn', pine: 'Mở cây thông', bell: 'Mở quả chuông', note: 'Mở nốt nhạc', puzzle: 'Mở mảnh ghép', bolt: 'Mở tia sét', plane: 'Mở máy bay', rocket: 'Mở tên lửa', butterfly: 'Mở cánh bướm', arrow: 'Mở mũi tên', egg: 'Mở quả trứng', car: 'Mở ô tô', cup: 'Mở tách cà phê', paw: 'Mở dấu chân', ghost: 'Mở hồn ma', bottle: 'Mở cái chai', gem: 'Mở viên ngọc', thumb: 'Mở ngón tay cái' };
  add('Mở hình', Object.entries(ICON).map(([k, n], i) => [`o_${k}`, n, open(k, i % 5 === 4 ? 0.9 : 0)]));
  add('Mở hình', [
    ['o_tri', 'Mở tam giác xoay', poly(3, 1.35, 0.675, 0, 1.6)],
    ['o_sun', 'Mở mặt trời', poly(14, 1, 0.68, 0, 0.8)],
    ['o_ninja', 'Mở phi tiêu', poly(4, 1.7, 0.62, 0, 3)]
  ]);

  // ===== KHÉP CẢNH CŨ VÀO HÌNH =====
  const close = (draw) => ({ mask: (c, W, H, p) => { white(c); c.fillRect(0, 0, W, H); if (p > 0.985) return; c.globalCompositeOperation = 'destination-out'; draw(c, W, H, p <= 0.015 ? 0 : p); } });
  const closeIcon = (name, spin) => close((c, W, H, p) => { if (!p) { c.fillRect(0, 0, W, H); return; } place(c, name, W, H, 1 - p, spin); c.fill(Shapes.pathOf(name)); });
  const closePoly = (n, r1, r2, spin = 0) => close((c, W, H, p) => { c.translate(W / 2, H / 2); const q = 1 - p; c.rotate(spin * p); const r = D(W, H) * q * q * (3 - 2 * q); star(c, n, r * r1, r * r2); c.fill(); });
  add('Khép hình', [
    ['c_heart', 'Khép vào trái tim', close((c, W, H, p) => { c.translate(W / 2, H / 2); const q = 1 - p; heart(c, D(W, H) * 1.15 * q * q * (3 - 2 * q)); c.fill(); })],
    ['c_star', 'Khép vào ngôi sao', closePoly(5, 1.35, 0.6, 1.2)],
    ['c_diamond', 'Khép vào hình thoi', closePoly(2, 1.1, 0.78)],
    ['c_hex', 'Khép vào lục giác', closePoly(3, 0.68, 0.68, 1)],
    ['c_moon', 'Khép vào vầng trăng', closeIcon('moon')],
    ['c_cat', 'Khép vào mặt mèo', closeIcon('cat')],
    ['c_keyhole', 'Khép vào lỗ khóa', closeIcon('keyhole')],
    ['c_drop', 'Khép vào giọt nước', closeIcon('drop')],
    ['c_ghost', 'Khép vào hồn ma', closeIcon('ghost')],
    ['c_gem', 'Khép vào viên ngọc', closeIcon('gem', 1.5)]
  ]);

  // ===== LƯỚI Ô: thứ tự hiện (0 đến 1) kết hợp hình của ô =====
  const Q = {
    left: (x, y, n, m) => x / n, right: (x, y, n) => 1 - (x + 1) / n, up: (x, y, n, m) => 1 - (y + 1) / m, down: (x, y, n, m) => y / m,
    diag: (x, y, n, m) => (x / n + y / m) / 2, center: (x, y, n, m) => Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / m - 0.5) * 1.35, edge: (x, y, n, m) => 0.95 - Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / m - 0.5) * 1.35,
    rand: (x, y) => rnd(x + y * 31, 4), corner: (x, y, n, m) => Math.hypot(x / n, y / m) * 0.7, vee: (x, y, n, m) => (y / m + Math.abs((x + 0.5) / n - 0.5)) / 1.5, wave: (x, y, n, m) => 0.45 * (x / n) + 0.35 + 0.2 * Math.sin((y / m) * 9), rows: (x, y, n, m) => (y % 2 ? 1 - x / n : x / n), cols: (x, y, n, m) => (x % 2 ? 1 - y / m : y / m), alt: (x, y) => ((x + y) % 2 ? 0.95 : 0), ring4: (x, y) => ((x % 4) + (y % 4) * 4) / 16
  };
  const C = {
    square: (c, s, k) => { const z = s * k * 1.01; c.fillRect(-z / 2, -z / 2, z, z); },
    dot: (c, s, k) => { c.beginPath(); c.arc(0, 0, s * 0.73 * k, 0, TAU); c.fill(); },
    turn: (c, s, k) => { c.rotate((1 - k) * Math.PI / 2); const z = s * k * 1.01; c.fillRect(-z / 2, -z / 2, z, z); },
    grow: (c, s, k) => c.fillRect(-s / 2, s / 2 - s * k * 1.01, s * 1.01, s * k * 1.01),
    flat: (c, s, k) => c.fillRect(-s / 2, (-s * k * 1.01) / 2, s * 1.01, s * k * 1.01),
    tri: (c, s, k) => { c.beginPath(); const z = s * k * 2.02; c.moveTo(-s / 2, -s / 2); c.lineTo(-s / 2 + z, -s / 2); c.lineTo(-s / 2, -s / 2 + z); c.fill(); },
    gem: (c, s, k) => { c.rotate(Math.PI / 4); const z = s * 1.44 * k; c.fillRect(-z / 2, -z / 2, z, z); },
    pie: (c, s, k) => { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, s * 0.73, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.fill(); }
  };
  // Ô được cắt trong lòng nó để hình to không tràn sang ô chưa tới lượt
  const grid = (cols, order, shape, len = 0.4) => ({ mask: cells(cols, (c, x, y, s, p, n, m) => { const k = smooth(0, len, p - clamp01(Q[order](x, y, n, m)) * (1 - len)); if (k <= 0) return; if (p >= 0.985 || k >= 0.999) { c.fillRect(x * s - 0.4, y * s - 0.4, s + 0.8, s + 0.8); return; } c.save(); c.beginPath(); c.rect(x * s, y * s, s + 0.5, s + 0.5); c.clip(); c.translate((x + 0.5) * s, (y + 0.5) * s); C[shape](c, s, k); c.restore(); }) });
  const icons = (cols, order, name) => ({ mask: cells(cols, (c, x, y, s, p, n, m) => { const k = smooth(0, 0.6, p - Q[order](x, y, n, m) * 0.4); if (k <= 0) return; if (p > 0.97) { c.fillRect(x * s, y * s, s + 1, s + 1); return; } const [, cx, cy, ro] = Shapes.S[name]; c.save(); c.translate((x + 0.5) * s, (y + 0.5) * s); const z = (s * 0.72 * k * (0.6 + 0.5 * k * k)) / ro; c.scale(z, z); c.translate(-(50 + (cx - 50) * k), -(50 + (cy - 50) * k)); c.fill(Shapes.pathOf(name)); c.restore(); }) });
  add('Lưới ô', [
    ['g_left', 'Ô lật từ trái', grid(7, 'left', 'flat')],
    ['g_right', 'Ô xoay từ phải', grid(6, 'right', 'turn', 0.5)],
    ['g_up', 'Ô mọc từ dưới lên', grid(8, 'up', 'grow')],
    ['g_down', 'Ô tam giác đổ xuống', grid(6, 'down', 'tri', 0.45)],
    ['g_diag', 'Ô vuông lan chéo', grid(8, 'diag', 'square', 0.35)],
    ['g_center', 'Chấm nở từ tâm', grid(10, 'center', 'dot')],
    ['g_edge', 'Chấm nở từ viền vào', grid(10, 'edge', 'dot')],
    ['g_rand', 'Ô xoay ngẫu nhiên', grid(6, 'rand', 'turn', 0.45)],
    ['g_corner', 'Sóng chấm từ góc', grid(9, 'corner', 'dot', 0.35)],
    ['g_vee', 'Ô rơi hình chữ V', grid(9, 'vee', 'flat', 0.3)],
    ['g_wave', 'Ô lượn sóng', grid(9, 'wave', 'square', 0.35)],
    ['g_rows', 'Hàng chạy ngược chiều', grid(9, 'rows', 'square', 0.2)],
    ['g_cols', 'Cột chạy ngược chiều', grid(8, 'cols', 'flat', 0.2)],
    ['g_pie', 'Đồng hồ nhỏ', grid(5, 'diag', 'pie', 0.6)],
    ['g_altpie', 'Quạt nhỏ so le', grid(4, 'alt', 'pie', 0.5)],
    ['g_tri', 'Khảm tam giác ngẫu nhiên', grid(7, 'rand', 'tri', 0.4)],
    ['g_gem', 'Hạt kim cương từ tâm', grid(8, 'center', 'gem', 0.45)],
    ['g_dither', 'Rây hạt theo lưới', grid(28, 'ring4', 'square', 0.12)],
    ['g_bigpix', 'Ô lớn bật ngẫu nhiên', grid(4, 'rand', 'square', 0.3)],
    ['g_hearts', 'Lưới trái tim', { mask: cells(5, (c, x, y, s, p, n, m) => { const k = smooth(0, 0.6, p - Q.diag(x, y, n, m) * 0.4); if (!k) return; if (p > 0.97) { c.fillRect(x * s, y * s, s + 1, s + 1); return; } c.save(); c.translate((x + 0.5) * s, (y + 0.5) * s); heart(c, s * 1.3 * k); c.fill(); c.restore(); }) }],
    ['g_stars', 'Lưới ngôi sao', { mask: cells(5, (c, x, y, s, p, n, m) => { const k = smooth(0, 0.6, p - Q.center(x, y, n, m) * 0.4); if (!k) return; if (p > 0.97) { c.fillRect(x * s, y * s, s + 1, s + 1); return; } c.save(); c.translate((x + 0.5) * s, (y + 0.5) * s); c.rotate(1 - k); star(c, 5, s * 1.75 * k, s * 0.78 * k); c.fill(); c.restore(); }) }],
    ['g_drops', 'Lưới giọt nước', icons(5, 'down', 'drop')],
    ['g_leaves', 'Lưới lá cây', icons(5, 'wave', 'leaf')],
    ['g_cats', 'Lưới mặt mèo', icons(4, 'rand', 'cat')],
    ['g_ghosts', 'Lưới hồn ma', icons(4, 'up', 'ghost')],
    ['g_brick', 'Xây tường gạch', { mask: (c, W, H, p) => { white(c); const m = 16; const h = H / m; const w = W / 4; const total = m * 5; for (let y = 0; y < m; y++) for (let x = 0; x < 5; x++) { const i = (m - 1 - y) * 5 + (y % 2 ? 4 - x : x); const k = clamp01(p * 1.06 * (total + 3) - i) ; if (!k) continue; const drop = (1 - k) * h * 0.8; c.fillRect((x - (y % 2 ? 0.5 : 0)) * w - 0.4, y * h - drop - 0.4, w + 0.8, h * Math.min(1, k * 1.4) + 0.8); } if (p >= 0.985) c.fillRect(0, 0, W, H); } }],
    ['g_tetris', 'Khối rơi xếp đầy', { mask: (c, W, H, p) => { white(c); const n = 7; const s = W / n; const m = Math.ceil(H / s); for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { const at = ((m - 1 - y) / m) * 0.62 + rnd(x + Math.floor(y / 2) * 9, 3) * 0.13; const k = clamp01((p - at) / 0.24); if (!k) continue; const y1 = y * s - (1 - k * k) * (y + 1) * s; c.fillRect(x * s, y1, s + 0.6, s + 0.6); } if (p >= 0.985) c.fillRect(0, 0, W, H); } }]
  ]);

  // ===== QUÉT CÓ MÉP: đi theo góc a (độ, 0 là từ dưới lên), mép theo hàm e(vị trí 0 đến 1, tiến độ) =====
  const wipe = (a, e, over, amp = 0.12) => {
    const setup = (c, W, H) => { c.translate(W / 2, H / 2); c.rotate((a * Math.PI) / 180); const r = (a * Math.PI) / 180; const w = Math.abs(W * Math.cos(r)) + Math.abs(H * Math.sin(r)); const h = Math.abs(W * Math.sin(r)) + Math.abs(H * Math.cos(r)); c.translate(-w / 2, -h / 2); return [w, h]; };
    const line = (c, w, h, p, dy = 0) => { const y0 = h * (1 + amp - (1 + 2 * amp) * p) + dy; const n = 120; for (let i = 0; i <= n; i++) c[i ? 'lineTo' : 'moveTo']((i / n) * w, y0 + e(i / n, p) * h); };
    const tr = { mask: (c, W, H, p) => { const [w, h] = setup(c, W, H); white(c); c.beginPath(); line(c, w, h, p); c.lineTo(w + 2, h * 1.6); c.lineTo(-2, h * 1.6); c.fill(); } };
    if (over) tr.over = (c, W, H, p) => { if (p <= 0 || p >= 1) return; const [w, h] = setup(c, W, H); over(c, w, h, p, (dy) => line(c, w, h, p, dy)); };
    return tr;
  };
  const edge = (cols, width) => (c, w, h, p, line) => { c.lineJoin = 'round'; cols.forEach((x, i) => { c.strokeStyle = x; c.lineWidth = h * width; c.beginPath(); line(-i * h * width * 0.92); c.stroke(); }); };
  const lightEdge = (col, k = 0.05) => (c, w, h, p, line) => { for (const [z, a] of [[k, 0.18], [k * 0.5, 0.4], [k * 0.14, 1]]) { c.strokeStyle = a === 1 ? '#fff' : `rgba(${col},${a})`; c.lineWidth = h * z; c.beginPath(); line(0); c.stroke(); } };
  const tri = (v) => Math.abs(fract(v) * 2 - 1);
  add('Quét', [
    ['w_a30', 'Quét nghiêng 30 độ', wipe(30, () => 0, null, 0.01)],
    ['w_a60', 'Quét nghiêng ngược', wipe(-60, () => 0, null, 0.01)],
    ['w_scallop', 'Mép vảy cá', wipe(0, (k) => -0.05 * Math.sqrt(Math.max(0, 1 - Math.pow(fract(k * 6) * 2 - 1, 2))))],
    ['w_battle', 'Mép tường thành', wipe(0, (k) => (fract(k * 6) < 0.5 ? -0.06 : 0.0))],
    ['w_steps', 'Mép bậc thang', wipe(90, (k) => 0.1 * (Math.floor(k * 6) / 5 - 0.5))],
    ['w_saw', 'Mép lưỡi cưa', wipe(-90, (k) => 0.07 * fract(k * 9))],
    ['w_mount', 'Dãy núi dâng', wipe(0, (k) => 0.1 * tri(k * 2.5) * tri(k * 1.1 + 0.3) - 0.05 + 0.02 * tri(k * 9))],
    ['w_grass', 'Cỏ mọc', wipe(0, (k) => 0.06 * tri(k * 24) + 0.03 * rnd(Math.floor(k * 24), 2) - 0.03)],
    ['w_flame', 'Lửa dâng', wipe(0, (k, p) => -0.05 * Math.pow(Math.abs(Math.sin(k * 14 + p * 7)), 0.6) - 0.03 * Math.sin(k * 31 - p * 15), edge(['#fff1a8', '#ff9a1f', '#e2320f'], 0.028))],
    ['w_heartbeat', 'Mép nhịp tim', wipe(90, (k, p) => { const x = fract(k * 2 + 0.1); return -0.09 * Math.exp(-Math.pow((x - 0.4) * 22, 2)) + 0.05 * Math.exp(-Math.pow((x - 0.47) * 24, 2)) - 0.02 * Math.exp(-Math.pow((x - 0.65) * 12, 2)); }, lightEdge('255,40,80', 0.035))],
    ['w_neon', 'Vạch neon quét', wipe(90, () => 0, lightEdge('0,230,255', 0.09), 0.05)],
    ['w_laser', 'Tia laser cắt chéo', wipe(48, () => 0, lightEdge('255,30,60', 0.05), 0.03)],
    ['w_rainbow', 'Cầu vồng quét', wipe(24, () => 0, edge(['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#af52de'], 0.03), 0.2)],
    ['w_gold', 'Dải vàng quét', wipe(-28, () => 0, (c, w, h, p, line) => { for (const [z, x] of [[0.05, '#7a4b0a'], [0.038, '#d9a033'], [0.02, '#ffe59a'], [0.006, '#ffffff']]) { c.strokeStyle = x; c.lineWidth = h * z; c.beginPath(); line(0); c.stroke(); } }, 0.05)],
    ['w_paper', 'Giấy trắng kéo ngang', wipe(90, (k) => 0.008 * Math.sin(k * 60) + 0.012 * rnd(Math.floor(k * 50), 6), (c, w, h, p, line) => { c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = h * 0.03; c.strokeStyle = '#faf7f0'; c.lineWidth = h * 0.035; c.beginPath(); line(-h * 0.012); c.stroke(); }, 0.06)],
    ['w_water', 'Nước dâng', wipe(0, (k, p) => 0.018 * Math.sin(k * 11 + p * 20) + 0.01 * Math.sin(k * 23 - p * 26), (c, w, h, p, line) => { c.strokeStyle = 'rgba(120,205,255,0.55)'; c.lineWidth = h * 0.06; c.beginPath(); line(h * 0.03); c.stroke(); c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = h * 0.008; c.beginPath(); line(0); c.stroke(); })],
    ['w_beach', 'Sóng tràn bờ', wipe(180, (k, p) => 0.05 * Math.sin(k * 5 + p * 5) + 0.012 * Math.sin(k * 40), (c, w, h, p, line) => { for (const [d, x, z] of [[0, 'rgba(255,255,255,0.95)', 0.03], [-0.035, 'rgba(255,255,255,0.45)', 0.02], [0.04, 'rgba(80,190,215,0.4)', 0.05]]) { c.strokeStyle = x; c.lineWidth = h * z; c.beginPath(); line(h * d); c.stroke(); } })],
    ['w_slime', 'Chất nhờn chảy', wipe(180, (k, p) => -0.12 * Math.pow(0.5 + 0.5 * Math.sin(k * 21 + rnd(Math.floor(k * 3.3), 1) * 2), 3) * Math.sin(Math.PI * Math.min(1, p * 1.2)), edge(['#b6ff3b', '#5fc20f'], 0.02), 0.16)],
    ['w_blood', 'Màn đỏ chảy xuống', wipe(180, (k, p) => -0.14 * rnd(Math.floor(k * 22), 3) * Math.sin(Math.PI * p) * Math.pow(Math.sin(Math.PI * fract(k * 22)), 0.4), edge(['#d10f1e', '#7d0610'], 0.03), 0.2)],
    ['w_electric', 'Mép điện giật', wipe(90, (k, p) => 0.05 * (rnd(Math.floor(k * 26), Math.floor(p * 16)) - 0.5) + 0.02 * (rnd(Math.floor(k * 60), Math.floor(p * 16) + 3) - 0.5), lightEdge('90,150,255', 0.05), 0.06)],
    ['w_lace', 'Mép ren', wipe(0, (k) => -0.03 * Math.abs(Math.sin(k * 28)), (c, w, h, p, line) => { c.fillStyle = 'rgba(255,255,255,0.95)'; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = h * 0.012; c.beginPath(); line(0); c.stroke(); const y0 = h * (1.12 - 1.24 * p); for (let i = 0; i < 9; i++) { const x = ((i + 0.5) / 9) * w; c.beginPath(); c.arc(x, y0 + h * 0.012, h * 0.011, 0, TAU); c.stroke(); } })],
    ['w_zip', 'Kéo khóa', { mask: (c, W, H, p) => { white(c); const y = H * (1.4 * p); c.beginPath(); c.moveTo(W / 2, y); c.lineTo(W / 2 - (W * 0.62 * y) / H * 1.0, -2); c.lineTo(W / 2 + (W * 0.62 * y) / H * 1.0, -2); c.fill(); if (p > 0.72) { const k = smooth(0.72, 1, p); c.fillRect(W / 2 - (W / 2) * k, 0, W * k, H); } }, over: (c, W, H, p) => { const y = H * 1.4 * p; const k = p > 0.72 ? smooth(0.72, 1, p) : 0; if (k > 0.98) return; c.fillStyle = '#d7dbe2'; const n = 34; for (let i = 0; i < n; i++) { const yy = (i / n) * H; const dx = Math.max(0, ((y - yy) / H) * W * 0.62, (W / 2) * k); for (const s of [-1, 1]) c.fillRect(W / 2 + s * dx + (s < 0 ? -W * 0.03 : 0) + (dx ? 0 : s * W * 0.0), yy + (s > 0 ? H / n / 2 : 0), W * 0.03, H / n * 0.5); } if (y < H * 1.05) { c.fillStyle = '#8f96a3'; c.beginPath(); c.roundRect(W / 2 - W * 0.04, y - H * 0.02, W * 0.08, H * 0.06, W * 0.02); c.fill(); } } }],
    ['w_page', 'Lật trang giấy', { mask: (c, W, H, p) => { white(c); const x = W * (1.25 - 1.6 * p); c.beginPath(); c.moveTo(x + W * 0.35, 0); c.lineTo(W * 2, 0); c.lineTo(W * 2, H); c.lineTo(x, H); c.fill(); }, over: (c, W, H, p) => { if (p <= 0 || p >= 1) return; const x = W * (1.25 - 1.6 * p); const w = W * 0.34 * Math.sin(Math.PI * Math.min(1, p * 1.05 + 0.02)); const g = c.createLinearGradient(x - w * 0.6, 0, x + W * 0.2, 0); g.addColorStop(0, '#cfc8b8'); g.addColorStop(0.45, '#fffdf6'); g.addColorStop(1, '#bdb5a3'); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = W * 0.05; c.fillStyle = g; c.beginPath(); c.moveTo(x + W * 0.35, -2); c.lineTo(x + W * 0.35 - w, -2); c.quadraticCurveTo(x + W * 0.1 - w, H * 0.6, x - w * 0.7, H + 2); c.lineTo(x, H + 2); c.fill(); } }],
    ['w_roller', 'Cọ lăn sơn', { mask: (c, W, H, p) => { white(c); const n = 4; for (let i = 0; i < n; i++) { const k = clamp01(p * n * 1.04 - i); c.fillRect((i * W) / n - 0.5, i % 2 ? H * (1 - k) : 0, W / n + 1, H * k); } }, over: (c, W, H, p) => { const n = 4; const i = Math.min(n - 1, Math.floor(p * n * 1.04)); const k = clamp01(p * n * 1.04 - i); if (p >= 0.96) return; const y = i % 2 ? H * (1 - k) : H * k; const x = (i * W) / n; c.fillStyle = '#2f6fed'; c.beginPath(); c.roundRect(x - W * 0.01, y - H * 0.022, W / n + W * 0.02, H * 0.044, H * 0.02); c.fill(); c.strokeStyle = '#30343c'; c.lineWidth = W * 0.014; c.beginPath(); c.moveTo(x + W / n / 2, y + H * 0.022); c.lineTo(x + W / n / 2, y + H * 0.12); c.stroke(); } }],
    ['w_squeegee', 'Gạt kính', { mask: (c, W, H, p) => { white(c); const n = 3; for (let i = 0; i < n; i++) { const k = clamp01(p * n * 1.03 - i); const x = i % 2 ? W * (1 - k) : 0; c.fillRect(x, (i * H) / n - 0.5, W * k, H / n + 1); } }, over: (c, W, H, p) => { const n = 3; const i = Math.min(n - 1, Math.floor(p * n * 1.03)); const k = clamp01(p * n * 1.03 - i); if (p >= 0.97) return; const x = i % 2 ? W * (1 - k) : W * k; const g = c.createLinearGradient(x - W * 0.03, 0, x + W * 0.03, 0); g.addColorStop(0, '#14161a'); g.addColorStop(1, '#5b6270'); c.fillStyle = g; c.fillRect(x - W * 0.018, (i * H) / n, W * 0.036, H / n); } }],
    ['w_twoway', 'Hai nửa quét ngược', { mask: (c, W, H, p) => { white(c); const k = smooth(0, 1, p); c.fillRect(0, 0, W * k, H / 2 + 0.5); c.fillRect(W * (1 - k), H / 2 - 0.5, W, H / 2 + 1); } }],
    ['w_three', 'Ba dải đuổi nhau', { mask: (c, W, H, p) => { white(c); for (let i = 0; i < 3; i++) { const k = smooth(i * 0.18, 0.62 + i * 0.18, p); c.fillRect((i * W) / 3 - 0.4, i === 1 ? H * (1 - k) : 0, W / 3 + 0.8, H * k); } } }],
    ['w_clock2', 'Hai kim đồng hồ', { mask: (c, W, H, p) => { white(c); c.translate(W / 2, H / 2); const R = D(W, H); for (const s of [0, Math.PI]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, s - Math.PI / 2, s - Math.PI / 2 + Math.PI * smooth(0, 1, p) * 1.002); c.fill(); } } }],
    ['w_radar', 'Quét radar', { mask: (c, W, H, p) => { white(c); c.translate(W / 2, H); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, D(W, H) * 1.1, Math.PI, Math.PI + Math.PI * p * 1.002); c.fill(); if (p >= 1) c.fillRect(-W, -H * 2, W * 2, H * 3); }, over: (c, W, H, p) => { if (p <= 0 || p >= 1) return; c.translate(W / 2, H); for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(70,255,140,${(0.45 * (1 - i / 18)).toFixed(3)})`; c.beginPath(); c.moveTo(0, 0); const a = Math.PI + Math.PI * p - i * 0.03; c.arc(0, 0, D(W, H) * 1.1, a - 0.03, a); c.fill(); } } }],
    ['w_corner', 'Vòng cung từ góc', { mask: (c, W, H, p) => { white(c); c.beginPath(); c.arc(0, H, D(W, H) * 1.01 * smooth(0, 1, p), 0, TAU); c.fill(); } }],
    ['w_cornersq', 'Khung lớn dần từ góc', { mask: (c, W, H, p) => { white(c); const k = smooth(0, 1, p); c.fillRect(W * (1 - k), 0, W * k, H * k); } }]
  ]);

  // ===== DẢI VÀ HẠT =====
  add('Dải và hạt', [
    ['s_fromcenter', 'Dải ngang bung từ giữa', { mask: (c, W, H, p) => { white(c); const n = 12; for (let i = 0; i < n; i++) { const k = smooth(0, 0.5, p - Math.abs((i + 0.5) / n - 0.5)); c.fillRect((W / 2) * (1 - k), (i * H) / n - 0.4, W * k, H / n + 0.8); } } }],
    ['s_vdiverge', 'Cột tách từ giữa', { mask: (c, W, H, p) => { white(c); const n = 10; for (let i = 0; i < n; i++) { const k = smooth(0, 0.55, p - Math.abs((i + 0.5) / n - 0.5) * 0.9); c.fillRect((i * W) / n - 0.4, (H / 2) * (1 - k), W / n + 0.8, H * k); } } }],
    ['s_comb', 'Lược cài', { mask: (c, W, H, p) => { white(c); const n = 12; const k = smooth(0, 1, p); for (let i = 0; i < n; i++) c.fillRect(i % 2 ? W * (1 - k) : 0, (i * H) / n - 0.4, W * k, H / n + 0.8); } }],
    ['s_wood', 'Rèm gỗ thả', { mask: (c, W, H, p) => { white(c); c.fillRect(0, 0, W, H * smooth(0, 1, p)); }, over: (c, W, H, p) => { const y = H * smooth(0, 1, p); const n = 16; const h = H / n; const a = 1 - smooth(0.75, 1, p); if (a <= 0) return; c.globalAlpha = a; for (let i = 0; i < n && i * h < y; i++) { const g = c.createLinearGradient(0, i * h, 0, (i + 1) * h); g.addColorStop(0, '#c98d4e'); g.addColorStop(0.85, '#8a5626'); g.addColorStop(1, '#3a210c'); c.fillStyle = g; c.fillRect(0, i * h, W, Math.min(h, y - i * h)); } } }],
    ['s_dna', 'Dải uốn lượn', { mask: (c, W, H, p) => { white(c); const n = 40; for (let i = 0; i < n; i++) { const k = clamp01(p * 1.5 - 0.25 + 0.25 * Math.sin((i / n) * 7)); c.fillRect(0, (i * H) / n - 0.4, W * k, H / n + 0.8); } if (p >= 0.985) c.fillRect(0, 0, W, H); } }],
    ['s_lens', 'Dải dày dần', { mask: (c, W, H, p) => { white(c); let y = 0; for (let i = 0; i < 9; i++) { const h = H * (0.03 + i * 0.0205); c.fillRect(0, y, W, h * smooth(i * 0.05, 0.55 + i * 0.05, p) + (p >= 1 ? 1 : 0)); y += h; } } }],
    ['s_diagcross', 'Kẻ ca rô chéo', { mask: (c, W, H, p) => { white(c); const R = D(W, H); c.translate(W / 2, H / 2); for (const a of [Math.PI / 4, -Math.PI / 4]) { c.save(); c.rotate(a); const n = 10; for (let i = 0; i < n; i++) c.fillRect(-R, -R / 2 + (i * R) / n, R * 2, (R / n) * smooth(0, 1, p) * 1.01); c.restore(); } } }],
    ['s_spray', 'Phun sơn', { mask: (c, W, H, p) => { white(c); for (let i = 0; i < 420; i++) { const at = rnd(i, 1) * 0.72; const k = smooth(0, 0.28, p - at); if (!k) continue; const a = rnd(i, 2) * TAU; const r = Math.sqrt(rnd(i, 3)) * D(W, H) * 0.55 * (0.3 + 0.9 * at); c.beginPath(); c.arc(W / 2 + r * Math.cos(a), H / 2 + r * Math.sin(a), W * (0.01 + 0.1 * at) * k * 1.3, 0, TAU); c.fill(); } if (p > 0.9) solid(c, W, H, smooth(0.9, 0.99, p)); } }],
    ['s_sand', 'Cát bay lộ cảnh', { mask: cells(34, (c, x, y, s, p, n, m) => { const k = p * 1.35 - (x / n) * 0.75 - rnd(x + y * 53, 2) * 0.55; if (k > 0 || p >= 0.985) c.fillRect(x * s - 0.2, y * s - 0.2, s + 0.4, s + 0.4); }) }],
    ['s_rainwin', 'Mưa rửa kính', { mask: (c, W, H, p) => { white(c); c.lineCap = 'round'; c.strokeStyle = '#fff'; for (let i = 0; i < 70; i++) { const k = clamp01(p * 1.9 - rnd(i, 1) * 0.9); if (!k) continue; const x = ((i * 0.618) % 1) * W; c.lineWidth = W * (0.02 + 0.05 * rnd(i, 3)); c.beginPath(); c.moveTo(x, -H * 0.05); c.lineTo(x + W * 0.02 * Math.sin(i), H * 1.1 * k); c.stroke(); } if (p > 0.88) solid(c, W, H, smooth(0.88, 0.99, p)); } }],
    ['s_moss', 'Rêu loang từ mép', { mask: (c, W, H, p) => { white(c); for (let i = 0; i < 90; i++) { const s = i % 4; const u = rnd(i, 1); const [x, y] = [[u * W, 0], [W, u * H], [u * W, H], [0, u * H]][s]; const r = W * 1.0 * Math.pow(p, 1.3) * (0.45 + 0.75 * rnd(i, 2)); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } if (p > 0.85) solid(c, W, H, smooth(0.85, 0.98, p)); } }],
    ['s_wavefront', 'Vòng sóng lan', { mask: (c, W, H, p) => { white(c); const R = D(W, H) * 0.56; c.translate(W / 2, H / 2); for (let i = 0; i < 9; i++) { const k = smooth(0, 0.45, p - (i / 9) * 0.55); if (!k) continue; c.beginPath(); c.arc(0, 0, ((i + k) / 9) * R + (k >= 1 ? 1 : 0), 0, TAU); c.arc(0, 0, (i / 9) * R, 0, TAU, true); c.fill(); } if (p >= 0.985) c.fillRect(-W, -H, W * 2, H * 2); } }],
    ['s_petals', 'Cánh hoa phủ kín', { cut: 0.5, over: (c, W, H, p) => { const n = 90; const col = ['#ffc2d6', '#ff9dbf', '#ffe0ea', '#f77fa9']; for (let i = 0; i < n; i++) { const a = smooth(0, 0.22, p - rnd(i, 1) * 0.24); const b = smooth(0, 0.26, p - 0.52 - rnd(i, 2) * 0.22); const k = a * (1 - b); if (!k) continue; c.save(); c.translate(((i * 0.618) % 1) * W, ((i + 0.5) / n) * H - (1 - a) * H * 0.3 + b * H * 0.3); c.rotate(rnd(i, 4) * TAU + p * 2); c.fillStyle = col[i % 4]; const s = W * 0.23 * k; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.2, s * 0.2, -s * 0.8, -s, 0, -s * 0.8); c.bezierCurveTo(s * 0.8, -s, s * 1.2, s * 0.2, 0, s); c.fill(); c.restore(); } } }],
    ['s_leafstorm', 'Bão lá bay qua', { mask: (c, W, H, p) => { white(c); c.fillRect(0, 0, W * Math.max(0, -0.35 + (p * 2.2 - 0.6) * 1.35), H); }, over: (c, W, H, p) => { const n = 120; const col = ['#d9541e', '#e8a01f', '#8f2d12', '#c9b037']; for (let i = 0; i < n; i++) { const q = p * 2.2 - 0.6 + (rnd(i, 1) - 0.5) * 0.35; const x = (-0.35 + q * 1.35) * W + (rnd(i, 5) - 0.5) * W * 0.3; const y = ((i * 0.618) % 1) * H + Math.sin(q * 6 + i) * H * 0.04; c.save(); c.translate(x, y); c.rotate(rnd(i, 3) * TAU + p * 7); c.fillStyle = col[i % 4]; Shapes.fill(c, 'leaf', W * (0.12 + 0.1 * rnd(i, 4))); c.restore(); } } }],
    ['s_confetti', 'Nổ giấy màu', { mask: (c, W, H, p) => solid(c, W, H, smooth(0.3, 0.55, p)), over: (c, W, H, p) => { const col = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#b57bff', '#ffffff']; for (let i = 0; i < 170; i++) { const a = rnd(i, 1) * TAU; const v = 0.25 + rnd(i, 2) * 0.95; const k = 1 - Math.pow(1 - p, 2.4); c.save(); c.globalAlpha = clamp01((1 - p) * 3) * clamp01(p * 8); c.translate(W / 2 + Math.cos(a) * v * W * 0.75 * k, H / 2 + Math.sin(a) * v * H * 0.55 * k + p * p * H * 0.3); c.rotate(rnd(i, 3) * TAU + p * 12); c.scale(1, Math.cos(p * 20 + i)); c.fillStyle = col[i % 6]; const s = W * (0.02 + 0.025 * rnd(i, 4)); c.fillRect(-s, -s * 0.6, s * 2, s * 1.2); c.restore(); } } }],
    ['s_snowball', 'Tuyết phủ trắng', { cut: 0.5, over: (c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 1.6); c.fillStyle = '#fff'; for (let i = 0; i < 160; i++) { const s = clamp01(k * 1.9 - rnd(i, 1) * 0.9); if (!s) continue; c.beginPath(); c.arc(((i * 0.618) % 1) * W, ((i + 0.5) / 160) * H, W * (0.04 + 0.13 * rnd(i, 2)) * s, 0, TAU); c.fill(); } solid(c, W, H, Math.pow(k, 6)); } }]
  ]);

  // ===== CHUYỂN ĐỘNG HAI CẢNH =====
  const back2 = '(1-pow(1-p,3)*cos(p*9))';
  const m = (a, b, o = {}) => ({ ...(a ? { a } : {}), ...(b ? { b } : {}), ...o });
  const fadeMid = (x, y) => (c, W, H, p) => solid(c, W, H, smooth(x, y, p));
  add('Chuyển động', [
    ['m_pushup', 'Đẩy lên nảy', m({ y: `-1*${back2}` }, { y: `1-${back2}` })],
    ['m_pushleft', 'Đẩy trái nảy', m({ x: `-1*${back2}` }, { x: `1-${back2}` })],
    ['m_pushdown', 'Đẩy xuống êm', m({ y: IO }, { y: `${IO}-1` })],
    ['m_whipup', 'Lia lên mờ', m({ y: `-1*${IO}` }, { y: `1-${IO}` }, { blur: 0.03 })],
    ['m_whipdown', 'Lia xuống mờ', m({ y: IN }, { y: `0-pow(1-p,3)` }, { blur: 0.035 })],
    ['m_whipdiag', 'Lia chéo mờ', m({ x: `-1*${IO}`, y: `${IO}` }, { x: `1-${IO}`, y: `${IO}-1` }, { blur: 0.03 })],
    ['m_parallax', 'Trượt chậm lớp dưới', m({ x: `-0.35*${IO}` }, { x: `1-${IO}` })],
    ['m_parallaxup', 'Phủ lên lớp dưới', m({ y: `-0.3*${IO}`, s: `1-0.08*${IO}` }, { y: `1-${OUT}` })],
    ['m_reveal', 'Kéo cảnh cũ xuống', m({ y: `1.02*${IO}` }, { s: `1.12-0.12*${IO}` }, { top: true })],
    ['m_revealup', 'Kéo rèm lên', m({ y: `-1.02*${IN}` }, { y: `0.12*(1-${IO})`, s: '1.24-0.24*p' }, { top: true })],
    ['m_split', 'Thu nhỏ rồi bay đi', m({ s: `1-0.55*${H1}`, x: `1.3*pow(${H2},2)`, r: `12*${H2}` }, { s: `1.15-0.15*${IO}` }, { top: true })],
    ['m_crumple', 'Vò rồi ném', m({ s: `max(0.02,1-0.9*${OUT})`, r: `260*${IN}`, y: `0-0.9*${IN}` }, null, { top: true })],
    ['m_shrinkcorner', 'Thu về góc', m({ s: `max(0.01,1-${IO})`, x: `0.5*${IO}`, y: `-0.5*${IO}` }, null, { top: true })],
    ['m_growcorner', 'Lớn từ góc', m(null, { s: `max(0.01,${IO})`, x: `-0.5*(1-${IO})`, y: `0.5*(1-${IO})` })],
    ['m_growspin', 'Xoay lớn dần', m({ s: `1-0.2*${IO}` }, { s: `max(0.01,${OUT})`, r: `-220*pow(1-p,3)` })],
    ['m_stampin', 'Đóng dấu cảnh mới', m({ s: `1-0.06*max(0,sin((p-0.5)*PI))` }, { s: `1+2.2*pow(1-min(1,p/0.55),2)`, r: `-10*(1-min(1,p/0.55))` }, { mask: fadeMid(0.2, 0.5) })],
    ['m_zoomout', 'Lùi xuyên cảnh', m({ s: `max(0.05,1-0.8*${IN})` }, { s: `1.9-0.9*${OUT}` }, { mask: fadeMid(0.3, 0.7), blur: 0.01 })],
    ['m_zoomspin', 'Xuyên xoáy', m({ s: `1+1.6*${IN}`, r: `50*${IN}` }, { s: `0.5+0.5*${OUT}`, r: `-50*pow(1-p,3)` }, { mask: fadeMid(0.35, 0.65), blur: 0.012 })],
    ['m_doublezoom', 'Zoom hai nấc', m({ s: 'if(lt(p,0.22),1,if(lt(p,0.42),1.35,1.8))' }, { s: 'if(lt(p,0.72),1.35,1)' }, { cut: 0.55 })],
    ['m_flipx', 'Lật trang ngang nhanh', m({ sx: `max(0.004,1-${H1})`, x: `-0.5*${H1}` }, { sx: `max(0.004,${H2})`, x: `0.5*(1-${H2})` }, { cut: 0.5 })],
    ['m_flipy', 'Lật thẻ dọc', m({ sy: 'max(0.004,cos(p*PI))', s: '1-0.15*sin(p*PI)' }, { sy: 'max(0.004,0-cos(p*PI))', s: '1-0.15*sin(p*PI)' }, { cut: 0.5 })],
    ['m_cube', 'Khối hộp xoay', m({ sx: `max(0.004,1-${IO})`, x: `-0.5*${IO}` }, { sx: `max(0.004,${IO})`, x: `0.5*(1-${IO})` })],
    ['m_cubey', 'Khối hộp lăn dọc', m({ sy: `max(0.004,1-${IO})`, y: `-0.5*${IO}` }, { sy: `max(0.004,${IO})`, y: `0.5*(1-${IO})` })],
    ['m_squashx', 'Ép dẹt đổi cảnh', m({ sx: `max(0.004,1-pow(${H1},2))` }, { sx: `max(0.004,1-pow(1-${H2},2)*cos(${H2}*8))` }, { cut: 0.5 })],
    ['m_jellyin', 'Thạch rung vào', m(null, { x: '1.05*pow(max(0,1-p*2.2),2)', sx: '1+0.18*exp(-5*max(0,p-0.4))*sin(max(0,p-0.4)*34)', sy: '1-0.18*exp(-5*max(0,p-0.4))*sin(max(0,p-0.4)*34)' })],
    ['m_swing', 'Đung đưa rơi vào', m({ s: `1-0.1*${IO}` }, { y: `0-1.05*pow(1-min(1,p/0.5),2)`, r: '14*exp(-4*p)*cos(p*18)' })],
    ['m_seesaw', 'Bập bênh', m({ r: `-90*${IN}`, x: `-0.9*${IN}`, y: `0.5*${IN}` }, { r: `40*pow(1-p,3)`, x: `0.9*pow(1-p,3)` })],
    ['m_orbit', 'Lượn vòng đổi chỗ', m({ x: `0.75*sin(p*PI)`, s: `max(0.02,1-0.95*p)` }, { x: `-0.75*sin(p*PI)`, s: 'max(0.02,p)' }, { cut: 0.5 })],
    ['m_swap', 'Tráo bài', m({ x: `-0.55*sin(p*PI)`, s: `1-0.25*sin(p*PI)` }, { x: `0.55*sin(p*PI)`, s: `1-0.25*sin(p*PI)` }, { cut: 0.5 })],
    ['m_elevator', 'Thang máy ba tầng', m({ y: 'if(lt(p,0.5),0-0.04*sin(p*60)*(1-p),0-1*pow((p-0.5)*2,2))' }, { y: '1-pow(max(0,p-0.5)*2,2)' })],
    ['m_jerk', 'Giật ba nhịp ngang', m({ x: 'if(lt(p,0.33),0-0.12,if(lt(p,0.66),0-0.45,0-1))' }, { x: 'if(lt(p,0.33),0.88,if(lt(p,0.66),0.55,0))' })],
    ['m_shakefade', 'Rung mạnh tan', m({ x: '0.05*sin(p*90)', y: '0.03*cos(p*77)', s: '1.12' }, { x: '0.05*sin(p*90)*(1-p)', y: '0.03*cos(p*77)*(1-p)', s: '1+0.12*(1-p)' }, { mask: fadeMid(0.35, 0.65) })],
    ['m_stretchup', 'Kéo sợi dọc', m({ sy: `1+2.4*pow(${H1},3)` }, { sy: `1+2.4*pow(1-${H2},3)` }, { cut: 0.5, blur: 0.012 })],
    ['m_tiltblur', 'Nghiêng nhòe', m({ r: `25*${IN}`, s: `1+0.5*${IN}` }, { r: `-25*pow(1-p,3)`, s: '1+0.5*pow(1-p,3)' }, { mask: fadeMid(0.35, 0.65), blur: 0.025 })],
    ['m_bounceplus', 'Nảy ba lần', m({ s: `1-0.12*${IO}` }, { y: 'if(lt(p,0.36),pow(p/0.36,2)-1,if(lt(p,0.68),0-0.24*sin((p-0.36)*PI/0.32),0-0.08*sin((p-0.68)*PI/0.32)))' })],
    ['m_flyaway', 'Bay lên như diều', m({ y: `-1.2*${IN}`, x: '0.12*sin(p*9)', r: '10*sin(p*9)', s: `1-0.5*${IN}` }, { s: `1.1-0.1*${IO}` }, { top: true })],
    ['m_sink', 'Chìm xuống', m({ y: `1.15*${IN}`, r: '4*sin(p*12)*(1-p)', s: `1-0.2*${IN}` }, null, { top: true })],
    ['m_pull', 'Lấy đà rồi vụt', m({ x: 'if(lt(p,0.35),0.1*sin(p/0.35*PI/2),0.1-1.15*pow((p-0.35)/0.65,2))' }, { x: `max(0,1.05*(1-pow(max(0,p-0.35)/0.65,2)))` }, { blur: 0.008 })],
    ['m_tunnel', 'Hầm tối', m({ s: `max(0.02,1-pow(${H1},2))`, r: `35*${H1}` }, { s: `1+1.4*pow(1-${H2},2)`, r: `-35*(1-${H2})` }, { cut: 0.5 })],
    ['m_beat', 'Ba nhịp phóng', m({ s: '1+0.25*exp(-9*mod(p,0.25)*4)+0.4*p' }, { s: '1+0.3*exp(-9*max(0,p-0.5))' }, { cut: 0.5 })]
  ]);

  // ===== LỚP CHE: phủ kín giữa chừng rồi mở ra cảnh mới =====
  const cover = (draw, o = {}) => ({ cut: 0.5, over: draw, ...o });
  const flash = (r, g, b, pow = 2) => cover((c, W, H, p) => { c.fillStyle = `rgba(${r},${g},${b},${Math.pow(1 - Math.abs(p * 2 - 1), 1 / pow).toFixed(4)})`; c.fillRect(0, 0, W, H); });
  // Dải màu trượt qua theo góc, các dải so le nhau
  const ribbons = (cols, a, gap = 0.05) => cover((c, W, H, p) => { const R = D(W, H) * 1.1; c.translate(W / 2, H / 2); c.rotate(a); cols.forEach((x, i) => { const u = smooth(i * gap, 0.42 + i * gap * 0.4, p) * R; const q = smooth(0.54 + i * gap * 0.5, 0.86 + i * gap * 0.7, p) * R; if (u <= q) return; c.fillStyle = x; c.fillRect(-R / 2 + q, -R / 2, u - q, R); }); });
  const doors = (draw) => cover((c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 1.8); draw(c, W, H, k, p); });
  add('Lớp che', [
    ['v_red', 'Chớp đỏ', flash(230, 20, 40)],
    ['v_blue', 'Chớp xanh điện', flash(30, 110, 255)],
    ['v_gold', 'Chớp vàng nắng', flash(255, 196, 70, 1.4)],
    ['v_pinkfade', 'Mờ qua hồng phấn', flash(255, 176, 205, 1)],
    ['v_bluefade', 'Mờ qua xanh đêm', flash(10, 24, 60, 1)],
    ['v_warmstrips', 'Dải ấm trượt ngang', ribbons(['#7f1d1d', '#dc2626', '#fb923c', '#fde68a'], 0)],
    ['v_coolstrips', 'Dải lạnh trượt chéo', ribbons(['#0f172a', '#1d4ed8', '#22d3ee', '#ecfeff'], -0.7)],
    ['v_candystrips', 'Dải kẹo trượt dọc', ribbons(['#ff5d8f', '#ffd6e0', '#c8b6ff', '#fff'], Math.PI / 2)],
    ['v_flag', 'Cờ đỏ sao vàng', cover((c, W, H, p) => { const x = W * (1.15 - 2.6 * p); c.save(); const n = 40; for (let i = 0; i < n; i++) { const u = i / n; const y = H * 0.012 * Math.sin(u * 9 - p * 14); c.fillStyle = `hsl(357 82% ${(46 + 6 * Math.sin(u * 9 - p * 14)).toFixed(1)}%)`; c.fillRect(x + u * W * 1.45 - 0.5, -H * 0.05 + y, (W * 1.45) / n + 1.2, H * 1.1); } c.translate(x + W * 0.725, H / 2 + H * 0.012 * Math.sin(4.5 - p * 14)); c.fillStyle = '#ffde00'; star(c, 5, W * 0.25, W * 0.097); c.fill(); c.restore(); })],
    ['v_train', 'Tàu chạy ngang', cover((c, W, H, p) => { const x = W * (1.1 - 4.4 * p); for (let i = 0; i < 3; i++) { const x0 = x + i * W * 1.08; c.fillStyle = i ? '#c81e2b' : '#a81522'; c.beginPath(); c.roundRect(x0, -H * 0.02, W * 1.07, H * 1.04, W * 0.03); c.fill(); c.fillStyle = '#f4e3b2'; c.fillRect(x0, H * 0.62, W * 1.07, H * 0.03); c.fillStyle = '#17202c'; for (let j = 0; j < 4; j++) { c.beginPath(); c.roundRect(x0 + W * (0.07 + j * 0.25), H * 0.24, W * 0.18, H * 0.2, W * 0.02); c.fill(); } } })],
    ['v_elevator', 'Cửa thang máy', doors((c, W, H, k) => { for (const d of [0, 1]) { const x = d ? W - (W / 2) * k : (W / 2) * k - W / 2; const g = c.createLinearGradient(x, 0, x + W / 2, 0); g.addColorStop(0, '#8d949e'); g.addColorStop(0.5, '#d8dde3'); g.addColorStop(1, '#7b828c'); c.fillStyle = g; c.fillRect(x - 0.5, 0, W / 2 + 1, H); c.fillStyle = 'rgba(30,34,40,0.8)'; c.fillRect(d ? x : x + W / 2 - W * 0.006, 0, W * 0.006, H); } })],
    ['v_castle', 'Cổng gỗ', doors((c, W, H, k) => { for (const d of [0, 1]) { c.save(); if (d) { c.translate(W, 0); c.scale(-1, 1); } const w = (W / 2) * k; if (w < 1) { c.restore(); continue; } c.beginPath(); c.rect(0, 0, w + 0.6, H); c.clip(); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#6b4020' : '#7d4c27'; c.fillRect((i * w) / 5, 0, w / 5 + 1, H); } c.fillStyle = '#23252a'; for (const y of [0.18, 0.5, 0.82]) { c.fillRect(0, H * y, w, H * 0.035); c.fillStyle = '#8b9099'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(((i + 0.5) * w) / 4, H * (y + 0.0175), W * 0.011, 0, TAU); c.fill(); } c.fillStyle = '#23252a'; } c.restore(); } })],
    ['v_jaws', 'Hàm răng khép', doors((c, W, H, k) => { const n = 7; for (const d of [0, 1]) { c.save(); if (d) { c.translate(W, H); c.scale(-1, -1); } const y = (H / 2) * k; c.fillStyle = '#7d0d1c'; c.fillRect(0, -2, W, Math.max(0, y - H * 0.05 * k)); c.fillStyle = '#fdfbf3'; for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo((i * W) / n, y - H * 0.06 * k); c.lineTo(((i + 0.5) * W) / n, y + H * 0.045 * k); c.lineTo(((i + 1) * W) / n, y - H * 0.06 * k); c.fill(); } if (k > 0.9) { c.fillStyle = '#7d0d1c'; } c.restore(); } if (k > 0.94) { c.fillStyle = `rgba(125,13,28,${smooth(0.94, 1, k).toFixed(3)})`; c.fillRect(0, 0, W, H); } })],
    ['v_blackshut', 'Rèm lá đen', cover((c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 1.4); c.fillStyle = '#0a0b0e'; const n = 12; for (let i = 0; i < n; i++) c.fillRect(0, (i * H) / n + (H / n) * (0.5 - k / 2) - 0.4 * k, W, (H / n) * k + 0.8 * k); })],
    ['v_colorshut', 'Cột màu khép mở', cover((c, W, H, p) => { const col = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#073b4c', '#f78c6b']; for (let i = 0; i < 6; i++) { const a = smooth(i * 0.04, 0.3 + i * 0.035, p); const b = smooth(0.52 + i * 0.04, 0.79 + i * 0.04, p); const y0 = H * b; const y1 = H * a; if (y1 <= y0) continue; c.fillStyle = col[i]; c.fillRect((i * W) / 6 - 0.4, i % 2 ? H - y1 : y0, W / 6 + 0.8, y1 - y0); } })],
    ['v_smokebomb', 'Bom khói', cover((c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 2); for (let i = 0; i < 44; i++) { const a = rnd(i, 1) * TAU; const r = rnd(i, 2) * D(W, H) * 0.5 * (0.35 + p * 0.8); const v = 205 + Math.floor(rnd(i, 3) * 45); c.globalAlpha = k; glow(c, W / 2 + r * Math.cos(a), H / 2 + r * Math.sin(a), D(W, H) * (0.16 + 0.12 * rnd(i, 4)) * (0.5 + 0.7 * k), [`rgba(${v},${v},${v},1)`, `rgba(${v},${v},${v},0.75)`, `rgba(${v},${v},${v},0)`]); } c.globalAlpha = 1; solid(c, W, H, Math.pow(k, 9)); })],
    ['v_fireball', 'Cầu lửa', cover((c, W, H, p) => { const R = D(W, H) * 0.62; const a = Math.pow(clamp01(p * 2), 1.4); const o = 1 - smooth(0.5, 0.95, p); if (o <= 0) return; c.globalAlpha = o; c.translate(W / 2, H / 2); for (const [k, x] of [[1.12, '#5a0d02'], [1.02, '#d43a06'], [0.86, '#ff9417'], [0.62, '#ffe27a'], [0.34, '#fffdf0']]) { c.fillStyle = x; c.beginPath(); for (let i = 0; i <= 80; i++) { const t = (i / 80) * TAU; const r = R * a * k * (1.02 + 0.07 * Math.sin(t * 7 + p * 9 + k * 5) + 0.04 * Math.sin(t * 17 - p * 14)); c.lineTo(r * Math.cos(t), r * Math.sin(t)); } c.fill(); } })],
    ['v_vhs', 'Nhiễu băng từ', { mask: (c, W, H, p) => { const y = H * (1.1 - 1.3 * p); white(c); c.fillRect(0, y, W, H * 2); }, over: (c, W, H, p) => { if (p <= 0 || p >= 1) return; const y = H * (1.1 - 1.3 * p); const f = Math.floor(p * 18); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${i % 4 ? '255,255,255' : '20,20,30'},${(0.3 + 0.6 * rnd(i, f)).toFixed(2)})`; c.fillRect(rnd(i, f + 1) * W * 1.2 - W * 0.2, y + (rnd(i, f + 2) - 0.5) * H * 0.16, (0.08 + 0.5 * rnd(i, f + 3)) * W, H * 0.004 * (1 + rnd(i, 5) * 2)); } } }],
    ['v_static', 'Mất sóng', cover((c, W, H, p) => { const k = clamp01((0.5 - Math.abs(p - 0.5)) * 4.5); const f = Math.floor(p * 20); const s = W / 60; const n = Math.ceil(H / s); let r = (f * 7919 + 17) % 2147483647; for (let y = 0; y < n; y++) for (let x = 0; x < 60; x++) { r = (r * 16807) % 2147483647; if ((r % 1000) / 1000 > k) continue; const v = r % 256; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x * s, y * s, s + 0.4, s + 0.4); } })],
    ['v_bars', 'Bảng màu chỉnh sóng', cover((c, W, H, p) => { if (p < 0.24 || p > 0.76) return; ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'].forEach((x, i) => { c.fillStyle = x; c.fillRect((i * W) / 7, 0, W / 7 + 1, H * 0.76); }); c.fillStyle = '#0b0b10'; c.fillRect(0, H * 0.75, W, H * 0.25); c.fillStyle = '#fff'; c.fillRect(W * 0.15, H * 0.8, W * 0.2, H * 0.15); })],
    ['v_leader', 'Đếm ngược phim nhựa', cover((c, W, H, p) => { if (p < 0.12 || p > 0.88) return; const q = (p - 0.12) / 0.76; const i = Math.min(2, Math.floor(q * 3)); const k = q * 3 - i; const R = Math.min(W, H) * 0.36; c.fillStyle = '#d9d2c0'; c.fillRect(0, 0, W, H); c.translate(W / 2, H / 2); c.fillStyle = 'rgba(60,54,44,0.4)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, D(W, H), -Math.PI / 2, -Math.PI / 2 + TAU * k); c.fill(); c.strokeStyle = '#26221b'; c.lineWidth = W * 0.008; c.beginPath(); c.moveTo(-W, 0); c.lineTo(W, 0); c.moveTo(0, -H); c.lineTo(0, H); c.stroke(); for (const z of [1, 0.86]) { c.beginPath(); c.arc(0, 0, R * z, 0, TAU); c.stroke(); } c.fillStyle = '#1b1812'; c.font = `900 ${R * 1.25}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(3 - i), 0, R * 0.05); })],
    ['v_clapper', 'Bảng clap', cover((c, W, H, p) => { const e = p < 0.5 ? smooth(0, 0.34, p) : 1 - smooth(0.62, 0.98, p); const y = H * 1.35 * (1 - e); const a = -0.42 * (1 - smooth(0.34, 0.46, p)) - 0.42 * smooth(0.52, 0.62, p) * 0.4; c.translate(0, y); c.fillStyle = '#15171b'; c.fillRect(-W * 0.05, H * 0.0, W * 1.1, H * 1.1); c.save(); c.translate(0, H * 0.1); c.rotate(a); for (let i = -1; i < 7; i++) { c.fillStyle = i % 2 ? '#fff' : '#15171b'; c.beginPath(); c.moveTo(i * W * 0.2, 0); c.lineTo((i + 1) * W * 0.2, 0); c.lineTo((i + 0.7) * W * 0.2, -H * 0.1); c.lineTo((i - 0.3) * W * 0.2, -H * 0.1); c.fill(); } c.restore(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = W * 0.006; for (const k of [0.3, 0.48, 0.66]) { c.beginPath(); c.moveTo(W * 0.08, H * k); c.lineTo(W * 0.92, H * k); c.stroke(); } })],
    ['v_hands', 'Cánh bướm vỗ qua', cover((c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 1.5); c.translate(W / 2, H * (1.4 - 1.8 * p)); c.scale(0.55 + 0.45 * Math.abs(Math.cos(p * 9)), 1); c.fillStyle = '#5b2a86'; Shapes.fill(c, 'butterfly', D(W, H) * 1.5 * k); c.fillStyle = '#ff8fab'; Shapes.fill(c, 'butterfly', D(W, H) * 1.18 * k); if (k > 0.9) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(91,42,134,${smooth(0.9, 0.985, k).toFixed(3)})`; c.fillRect(0, 0, W, H); } })],
    ['v_heartpop', 'Tim phồng nổ', cover((c, W, H, p) => { c.translate(W / 2, H / 2); const a = smooth(0, 0.46, p); const b = smooth(0.52, 1, p); const R = D(W, H) * 1.2; c.fillStyle = '#e11d48'; c.save(); heart(c, R * a); c.fill(); c.restore(); if (a > 0.5) { c.fillStyle = '#fb7185'; heart(c, R * 0.72 * (a - 0.5) * 2); c.fill(); } if (b > 0) { c.globalCompositeOperation = 'destination-out'; heart(c, R * b * 1.1); c.fill(); } })],
    ['v_suncover', 'Mặt trời xoay che', cover((c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 1.6); c.translate(W / 2, H / 2); c.rotate(p * 2.4); c.fillStyle = '#f59e0b'; star(c, 16, D(W, H) * 0.8 * k, D(W, H) * 0.62 * k); c.fill(); c.fillStyle = '#fde047'; star(c, 16, D(W, H) * 0.56 * k, D(W, H) * 0.44 * k); c.fill(); })],
    ['v_gears', 'Bánh răng nghiến', cover((c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 1.5); const gear = (x, y, r, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); for (let i = 0; i < 56; i++) { const t = (i / 56) * TAU; const q = i % 4 < 2 ? r : r * 0.87; c.lineTo(q * Math.cos(t), q * Math.sin(t)); } c.fill(); c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.arc(0, 0, r * 0.3, 0, TAU); c.fill(); c.restore(); }; const R = D(W, H) * 0.72 * k; gear(W * 0.1, H * 0.12, R, p * 3, '#475569'); gear(W * 0.95, H * 0.92, R, -p * 3, '#64748b'); gear(W * 0.9, H * 0.25, R * 0.62, p * 4, '#94a3b8'); gear(W * 0.05, H * 0.85, R * 0.62, -p * 4, '#334155'); })],
    ['v_paintballs', 'Bi sơn bắn', cover((c, W, H, p) => { const col = ['#ff006e', '#fb5607', '#ffbe0b', '#8338ec', '#3a86ff', '#06d6a0']; const o = 1 - smooth(0.55, 0.95, p); if (o <= 0) return; c.globalAlpha = o; for (let i = 0; i < 46; i++) { const k = smooth(0, 0.09, p - (i / 46) * 0.4); if (!k) continue; const x = ((i * 0.618) % 1) * W; const y = ((i * 0.414 + 0.13) % 1) * H; const r = W * (0.2 + 0.13 * rnd(i, 3)) * k; c.fillStyle = col[i % 6]; c.beginPath(); for (let j = 0; j <= 36; j++) { const a = (j / 36) * TAU; const q = r * (0.8 + 0.34 * Math.pow(rnd(j % 36, i), 3)); c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } c.fill(); } if (p > 0.42) { c.globalAlpha = o * smooth(0.42, 0.5, p); c.fillStyle = '#06d6a0'; c.globalCompositeOperation = 'destination-over'; c.fillRect(0, 0, W, H); } })],
    ['v_newsspin', 'Tờ báo xoay', cover((c, W, H, p) => { const k = p < 0.5 ? Math.pow(p * 2, 2) : 1 + Math.pow(p * 2 - 1, 2) * 0.2; const o = 1 - smooth(0.62, 0.95, p); if (o <= 0) return; c.globalAlpha = o; c.translate(W / 2, H / 2); c.rotate((1 - Math.min(1, p * 2)) * 11); c.scale(k * 1.08, k * 1.08); c.fillStyle = '#efe9d9'; c.fillRect(-W / 2, -H / 2, W, H); c.fillStyle = '#1c1a16'; c.fillRect(-W * 0.44, -H * 0.45, W * 0.88, H * 0.07); c.fillRect(-W * 0.44, -H * 0.36, W * 0.88, H * 0.006); c.fillStyle = '#8f897b'; c.fillRect(-W * 0.44, -H * 0.33, W * 0.88, H * 0.27); c.fillStyle = 'rgba(28,26,22,0.6)'; for (let x = 0; x < 3; x++) for (let y = 0; y < 18; y++) c.fillRect((-0.44 + x * 0.3) * W, (-0.02 + y * 0.025) * H, W * (y % 6 === 5 ? 0.16 : 0.27), H * 0.009); })],
    ['v_kite', 'Tấm lụa đỏ vung', cover((c, W, H, p) => { const x0 = W * (-1.37 + 2.4 * p); c.save(); const n = 50; for (let i = 0; i < n; i++) { const u = i / n; const y = H * 0.05 * Math.sin(u * 8 + p * 11); c.fillStyle = `hsl(350 78% ${(34 + 16 * Math.pow(0.5 + 0.5 * Math.sin(u * 22 + p * 9), 2)).toFixed(1)}%)`; c.fillRect(x0 + u * W * 1.35 - 0.6, -H * 0.12 + y, (W * 1.35) / n + 1.4, H * 1.24); } c.restore(); })],
    ['v_bookclose', 'Gấp sách', cover((c, W, H, p) => { const k = p < 0.5 ? smooth(0, 0.5, p) : 1 - smooth(0.5, 1, p); const w = W * k; const left = p < 0.5; const g = c.createLinearGradient(left ? W - w : 0, 0, left ? W : w, 0); g.addColorStop(left ? 0 : 1, '#7c2d12'); g.addColorStop(left ? 0.12 : 0.88, '#c2571f'); g.addColorStop(left ? 1 : 0, '#9a3412'); c.fillStyle = g; c.fillRect(left ? W - w - 0.5 : -0.5, 0, w + 1, H); c.strokeStyle = 'rgba(255,214,140,0.9)'; c.lineWidth = W * 0.008; if (w > W * 0.2) c.strokeRect((left ? W - w : 0) + W * 0.05, H * 0.04, w - W * 0.1, H * 0.92); })],
    ['v_sakura', 'Cành hoa quét qua', cover((c, W, H, p) => { const x = W * (1.95 - 2.9 * p); for (let i = 0; i < 130; i++) { const a = (i * 0.618) % 1; const y = ((i + 0.5) / 130) * H; c.save(); c.translate(x + (a - 0.5) * W * 1.35, y); c.rotate(rnd(i, 2) * TAU + p); const r = W * (0.12 + 0.07 * rnd(i, 3)); c.fillStyle = i % 3 ? '#ffb7cf' : '#ffd9e5'; for (let j = 0; j < 5; j++) { c.save(); c.rotate((j * TAU) / 5); c.beginPath(); c.ellipse(0, -r * 0.6, r * 0.45, r * 0.58, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#d6336c'; c.beginPath(); c.arc(0, 0, r * 0.16, 0, TAU); c.fill(); c.restore(); } })]
  ]);

  add('Khép hình', [
    ['c_house', 'Khép vào ngôi nhà', closeIcon('house')],
    ['c_bell', 'Khép vào quả chuông', closeIcon('bell', 0.8)],
    ['c_apple', 'Khép vào quả táo', closeIcon('apple')]
  ]);
  add('Quét', [
    ['w_diag2', 'Hai góc gặp nhau', { mask: (c, W, H, p) => { white(c); const k = smooth(0, 1, p) * 1.01; for (const [x, y, d] of [[0, 0, 1], [W, H, -1]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * W * k * 1.0, y); c.lineTo(x + d * W * (k * 2 - 1) * (k > 0.5 ? 1 : 0), y + d * H * Math.min(1, k)); c.lineTo(x, y + d * H * k); c.fill(); } if (p > 0.985) c.fillRect(0, 0, W, H); } }],
    ['w_hourglass', 'Mở đồng hồ cát', { mask: (c, W, H, p) => { white(c); const k = smooth(0, 1, p); c.translate(W / 2, H / 2); for (const d of [1, -1]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, D(W, H), d * Math.PI / 2 - k * Math.PI / 2 * 1.002, d * Math.PI / 2 + k * Math.PI / 2 * 1.002); c.fill(); } } }],
    ['w_eight', 'Tám cánh đối xứng', { mask: (c, W, H, p) => { white(c); c.translate(W / 2, H / 2); for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + TAU / 16; const k = (TAU / 16) * smooth(0, 1, p) * 1.004; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, D(W, H), a - k, a + k); c.fill(); } if (p > 0.985) c.fillRect(-W, -H, W * 2, H * 2); } }],
    ['w_crossspin', 'Chữ thập xoay', { mask: (c, W, H, p) => { white(c); const R = D(W, H); const k = R * Math.pow(p, 1.6) * 1.02; c.translate(W / 2, H / 2); c.rotate(p * Math.PI * 0.75); c.fillRect(-k / 2, -R, k, R * 2); c.fillRect(-R, -k / 2, R * 2, k); } }]
  ]);
  add('Dải và hạt', [
    ['s_bubblesup', 'Bọt khí dâng lên', { mask: (c, W, H, p) => { white(c); const y = H * (1.25 - 1.5 * p); c.fillRect(0, y, W, H * 2); for (let i = 0; i < 40; i++) { const r = W * (0.05 + 0.08 * rnd(i, 1)); c.beginPath(); c.arc(((i * 0.618) % 1) * W, y - rnd(i, 2) * H * 0.14, r, 0, TAU); c.fill(); } }, over: (c, W, H, p) => { if (p <= 0 || p >= 1) return; const y = H * (1.25 - 1.5 * p); c.lineWidth = W * 0.007; for (let i = 0; i < 40; i++) { const r = W * (0.05 + 0.08 * rnd(i, 1)); const x = ((i * 0.618) % 1) * W; const y0 = y - rnd(i, 2) * H * 0.14; c.strokeStyle = 'rgba(190,235,255,0.8)'; c.beginPath(); c.arc(x, y0, r, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(x - r * 0.35, y0 - r * 0.4, r * 0.16, 0, TAU); c.fill(); } } }]
  ]);
  const haze = (rgb, k) => (c, W, H, p) => { c.fillStyle = `rgba(${rgb},${(k * Math.sin(Math.PI * p)).toFixed(4)})`; c.fillRect(0, 0, W, H); };
  add('Chuyển động', [
    ['m_fadezoom', 'Tan và phóng nhẹ', m({ s: '1+0.12*p' }, { s: '1.12-0.12*p' }, { mask: fadeMid(0.1, 0.9) })],
    ['m_fadeup', 'Tan và trôi lên', m({ y: '0-0.07*p', s: '1.14' }, { y: '0.07*(1-p)', s: '1+0.14*(1-p)' }, { mask: fadeMid(0.15, 0.85) })],
    ['m_glowfade', 'Tan trong nắng ấm', m({ s: '1+0.06*p' }, { s: '1.06-0.06*p' }, { mask: fadeMid(0.3, 0.7), blur: 0.02, over: haze('255,214,150', 0.75) })],
    ['m_mistfade', 'Tan trong sương', m(null, null, { mask: fadeMid(0.3, 0.7), blur: 0.045, over: haze('226,234,244', 0.8) })],
    ['m_dreamspin', 'Xoay nhẹ vào mộng', m({ r: `12*${IN}`, s: `1.0+0.3*${H1}` }, { r: '-12*pow(1-p,3)', s: '1.3-0.3*p' }, { mask: fadeMid(0.25, 0.75), blur: 0.03, over: haze('214,190,255', 0.55) })]
  ]);

  X.add({ transitions: L });
  return X;
});
