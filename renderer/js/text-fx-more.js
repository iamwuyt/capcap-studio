/* FrameLab Studio - 200 hiệu ứng chữ bổ sung, cùng cách khai báo với text-fx.js. Màu luôn theo chữ người dùng chọn */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./text-fx'));
  else factory(root.FrameLabTextFx);
})(typeof self !== 'undefined' ? self : this, function (Fx) {
  const { rnd, TAU, out, back, elastic, bounce, io, fast } = Fx.kit;
  const { sin, cos, abs, max, min, floor, sign, pow, exp, PI } = Math;
  const alt = (i) => (i % 2 ? 1 : -1);
  const q = (p) => 1 - out(p);
  // Dao động tắt dần: bắt đầu ở 1, về 0
  const damp = (p, n, k = 2) => cos(p * TAU * n) * pow(1 - p, k);
  const steps = (p, n) => min(1, floor(p * n + 1e-6) / (n - 1));
  const hump = (p) => sin(PI * p);

  Fx.add('Vào theo chữ cái', [
    ['ca_wind', 'Gió thổi nghiêng', { u: 'c', g: 0.04, d: 0.6, in: (p) => ({ k: 1.1 * damp(p, 1.4), x: 1.5 * q(p), a: fast(p) }) }],
    ['ca_grassin', 'Cỏ vươn dậy', { u: 'c', g: 0.05, d: 0.8, in: (p) => ({ k: -0.9 * damp(p, 1.8), sy: 0.15 + 0.85 * out(p), y: 0.4 * q(p), a: fast(p * 2) }) }],
    ['ca_slideskew', 'Lao vào phanh gấp', { u: 'c', g: 0.03, d: 0.55, in: (p) => ({ x: -6 * pow(1 - p, 3), k: -0.8 * sin(PI * min(1, p * 1.3)) * (1 - p), a: fast(p) }) }],
    ['ca_drop3', 'Rơi ba nấc', { u: 'c', g: 0.05, d: 0.6, in: (p) => ({ y: -2.1 * (1 - steps(p, 4)), a: fast(p * 2) }) }],
    ['ca_zoomspin', 'Phóng xoay ngược', { u: 'c', g: 0.05, d: 0.5, in: (p) => ({ s: 1 + 2.4 * q(p), r: 120 * q(p), a: p }) }],
    ['ca_corner', 'Bay từ góc trên', { u: 'c', g: 0.04, d: 0.6, in: (p) => ({ x: -3.5 * q(p), y: -3.5 * q(p), a: fast(p) }) }],
    ['ca_cornerbr', 'Bay từ góc dưới', { u: 'c', g: 0.04, d: 0.6, ord: 'back', in: (p) => ({ x: 3.2 * q(p), y: 2.6 * q(p), r: 40 * q(p), a: fast(p) }) }],
    ['ca_fourways', 'Bốn phía đổ về', { u: 'c', g: 0.025, d: 0.6, in: (p, i) => ({ x: [3, 0, -3, 0][i % 4] * q(p), y: [0, 3, 0, -3][i % 4] * q(p), a: fast(p) }) }],
    ['ca_fanout', 'Xòe quạt giấy', { u: 'c', g: 0, d: 0.75, in: (p, i, n, x) => ({ x: -x * q(p), r: (n > 1 ? (i / (n - 1) - 0.5) : 0) * 160 * hump(p), y: -0.8 * hump(p), a: fast(p) }) }],
    ['ca_arc', 'Vòng cung mọc lên', { u: 'c', g: 0.02, d: 0.8, in: (p, i, n, x) => ({ y: (1.4 + 0.12 * x * x) * q(p), r: x * 9 * q(p), a: fast(p) }) }],
    ['ca_smile', 'Cười rồi thẳng', { u: 'c', g: 0, d: 0.9, in: (p, i, n) => { const v = n > 1 ? i / (n - 1) * 2 - 1 : 0; return { y: -1.1 * v * v * (1 - elastic(p)) + 0.4 * (1 - elastic(p)), r: -26 * v * (1 - elastic(p)), a: fast(p * 2) }; } }],
    ['ca_stairs', 'Leo bậc thang', { u: 'c', g: 0, d: 0.8, in: (p, i, n) => ({ y: (i - (n - 1) / 2) * 0.42 * (1 - io(p)), a: fast(p) }) }],
    ['ca_stairsdown', 'Xuống bậc thang từng chữ', { u: 'c', g: 0.05, d: 0.5, in: (p, i) => ({ x: -1.1 * (1 - steps(p, 3)), y: -1.1 * (1 - steps(p, 3)), a: fast(p * 2) }) }],
    ['ca_foldopen', 'Gập dọc, mở ngang', { u: 'c', g: 0.05, d: 0.6, in: (p) => (p < 0.5 ? { sy: max(0.04, 1 - p * 2), a: 0.3 + p } : { sx: max(0.04, back(p * 2 - 1)) }) }],
    ['ca_upside', 'Lộn đầu trở lại', { u: 'c', g: 0.05, d: 0.6, in: (p) => ({ r: 180 * (1 - back(p)), a: fast(p) }) }],
    ['ca_bubble', 'Bong bóng nổi lên', { u: 'c', g: 0.06, d: 0.9, ord: 'random', in: (p, i) => ({ y: 2.4 * q(p), x: 0.35 * sin(p * 9 + i) * (1 - p), s: 0.3 + 0.7 * out(p), a: fast(p) }) }],
    ['ca_feather', 'Lông vũ đáp xuống', { u: 'c', g: 0.07, d: 1.1, in: (p) => ({ y: -1.9 * (1 - p), x: 0.9 * sin(p * PI * 3) * (1 - p), r: 32 * cos(p * PI * 3) * (1 - p), a: fast(p) }) }],
    ['ca_pinball', 'Bi nảy ngang', { u: 'c', g: 0.05, d: 0.8, in: (p) => ({ x: 3 * (1 - bounce(p)), a: fast(p * 2) }) }],
    ['ca_hammer', 'Búa đóng từng chữ', { u: 'c', g: 0.08, d: 0.34, in: (p) => ({ y: p < 0.45 ? -1.6 * (1 - pow(p / 0.45, 2)) : 0, sy: p < 0.45 ? 1 : 1 - 0.45 * hump((p - 0.45) / 0.55), sx: p < 0.45 ? 1 : 1 + 0.35 * hump((p - 0.45) / 0.55), a: fast(p * 2) }) }],
    ['ca_squash', 'Bẹp rồi phồng', { u: 'c', g: 0.05, d: 0.7, in: (p) => ({ sx: 1 + 0.9 * damp(p, 2), sy: max(0.05, 1 - 0.9 * damp(p, 2)), a: fast(p * 2) }) }],
    ['ca_needle', 'Mũi kim bung chữ', { u: 'c', g: 0.05, d: 0.5, in: (p) => ({ sx: 0.04 + 0.96 * pow(p, 3), sy: 1 + 1.4 * pow(1 - p, 2), a: fast(p) }) }],
    ['ca_wideline', 'Vạch ngang bung chữ', { u: 'c', g: 0.05, d: 0.5, in: (p) => ({ sy: 0.05 + 0.95 * pow(p, 3), a: fast(p * 2) }) }],
    ['ca_glint', 'Loé rồi hiện', { u: 'c', g: 0.05, d: 0.45, in: (p) => ({ s: 1 + 0.55 * hump(p), a: p }) }],
    ['ca_dive', 'Lặn xuống trồi lên', { u: 'c', g: 0.05, d: 0.75, in: (p) => ({ y: 1.1 * sin(p * PI * 1.5 + PI) * (1 - p) * 1.4 + 0.5 * (1 - fast(p)), a: fast(p) }) }],
    ['ca_whip', 'Quất roi', { u: 'c', g: 0.035, d: 0.7, in: (p) => ({ y: 1.5 * damp(p, 1.2, 1.6), r: -45 * damp(p, 1.2, 1.6), a: fast(p * 1.5) }) }],
    ['ca_ferris', 'Đu quay', { u: 'c', g: 0.05, d: 0.9, in: (p) => ({ x: 1.6 * sin(PI * 1.5 * (1 - io(p))), y: 1.6 * (1 - cos(PI * 1.5 * (1 - io(p)))), a: fast(p) }) }],
    ['ca_shootup', 'Pháo thăng thiên', { u: 'c', g: 0.05, d: 0.6, in: (p) => ({ y: 3.2 * pow(1 - p, 2) - 0.6 * hump(p), sy: 1 + 0.7 * (1 - p), a: fast(p) }) }],
    ['ca_sneak', 'Rón rén thò ra', { u: 'c', g: 0.05, d: 0.9, in: (p) => ({ y: 0.75 * (p < 0.4 ? 1 - 0.5 * io(p / 0.4) : (p < 0.65 ? 0.5 : 0.5 * (1 - io((p - 0.65) / 0.35)))), sy: p < 0.4 ? max(0.03, 0.45 * io(p / 0.4)) : (p < 0.65 ? 0.45 : 0.45 + 0.55 * io((p - 0.65) / 0.35)), a: fast(p * 3) }) }],
    ['ca_popcenter', 'Nổ từ tâm ra', { u: 'c', g: 0.05, d: 0.5, ord: 'center', in: (p) => ({ s: max(0.01, elastic(p)) }) }],
    ['ca_popedge', 'Nảy từ hai đầu', { u: 'c', g: 0.06, d: 0.6, ord: 'edge', in: (p) => ({ y: -1.3 * (1 - bounce(p)), a: fast(p * 2) }) }],
    ['ca_shutter', 'Màn trập từng chữ', { u: 'c', g: 0.05, d: 0.36, in: (p) => ({ sy: p < 0.34 ? 1 : (p < 0.67 ? 0.06 : 1), a: p < 0.34 ? 0.35 : 1 }) }],
    ['ca_flicker', 'Đèn chập từng chữ', { u: 'c', g: 0.05, d: 0.5, in: (p, i) => ({ a: p >= 1 || [0, 3, 4, 7, 8, 9].includes(floor(p * 10)) ? 1 : 0.1 }) }],
    ['ca_ghost', 'Bóng ma trôi vào', { u: 'c', g: 0.05, d: 1, in: (p) => ({ x: -0.8 * (1 - p), k: -0.7 * (1 - p), a: pow(p, 1.6) }) }],
    ['ca_melt', 'Đông lại từ chảy', { u: 'c', g: 0.04, d: 0.8, in: (p, i) => ({ sy: 1 + (1.4 + rnd(i, 2)) * q(p), y: (0.7 + 0.5 * rnd(i, 2)) * q(p), a: fast(p) }) }],
    ['ca_magnet', 'Nam châm hút', { u: 'c', g: 0, d: 0.75, in: (p, i, n, x) => ({ x: x * 1.6 * (1 - pow(p, 4)), r: alt(i) * 30 * (1 - pow(p, 4)), a: fast(p) }) }],
    ['ca_shuffle', 'Đổi chỗ rồi về hàng', { u: 'c', g: 0, d: 1, in: (p, i, n, x) => { const k = 1 - io(p); return { x: -2 * x * k, y: alt(i) * 1.1 * hump(p), a: fast(p) }; } }],
    ['ca_orbit', 'Quay quanh tâm', { u: 'c', g: 0, d: 1, in: (p, i, n, x) => { const w = PI * q(p); return { x: x * cos(w) - x, y: x * sin(w) * 0.6, a: fast(p) }; } }],
    ['ca_screwin', 'Vặn đinh ốc', { u: 'c', g: 0.05, d: 0.8, in: (p) => ({ sx: max(0.04, abs(cos(p * PI * 3))), y: -1.4 * (1 - p), a: fast(p) }) }],
    ['ca_type2', 'Gõ máy chữ cổ', { u: 'c', g: 0.09, d: 0.16, in: (p, i) => ({ y: 0.12 * (1 - p) * alt(i), r: (rnd(i, 3) - 0.5) * 14 * (1 - p), a: p > 0.02 ? 1 : 0 }) }],
    ['ca_ink', 'Mực thấm dần', { u: 'c', g: 0.06, d: 0.9, ord: 'random', in: (p) => ({ s: 0.82 + 0.18 * io(p), a: io(p) }) }],
    ['ca_popsmall', 'Hạt nảy mầm', { u: 'c', g: 0.05, d: 0.6, ord: 'random', in: (p) => ({ s: max(0.02, back(p)), y: 0.4 * (1 - back(p)), r: 30 * (1 - back(p)) }) }],
    ['ca_slalom', 'Trượt tuyết', { u: 'c', g: 0.045, d: 0.95, in: (p) => ({ x: 4.5 * (1 - p), y: -0.55 * sin(p * TAU * 1.5) * (1 - p), r: -28 * cos(p * TAU * 1.5) * (1 - p), a: fast(p * 1.5) }) }],
    ['ca_quake', 'Rung chấn từng chữ', { u: 'c', g: 0.04, d: 0.7, in: (p, i) => ({ x: 0.4 * sin(p * 55 + i) * (1 - p), y: 0.25 * cos(p * 47 + i * 2) * (1 - p), a: fast(p * 2) }) }],
    ['ca_ladder', 'Thả thang dây', { u: 'c', g: 0.06, d: 0.7, ord: 'back', in: (p) => ({ y: -2.2 * (1 - elastic(p)), a: fast(p * 2) }) }],
    ['ca_breeze', 'Cuốn theo gió', { u: 'c', g: 0.05, d: 0.95, ord: 'back', in: (p, i) => ({ x: -5.5 * pow(1 - p, 2), y: -1.2 * sin(p * PI * 2 + i) * (1 - p), r: 220 * pow(1 - p, 2), a: fast(p) }) }],
    ['ca_growrow', 'Lớn dần theo hàng', { u: 'c', g: 0, d: 0.9, in: (p, i, n) => { const k = max(0.02, min(1, p * 1.8 - (n > 1 ? i / (n - 1) : 0) * 0.8)); return { s: k, a: fast(k) }; } }],
    ['ca_wavepop', 'Sóng phồng chạy qua', { u: 'c', g: 0.04, d: 0.7, in: (p) => ({ s: 1 + 0.7 * hump(p) * (1 - p * 0.5), y: -0.5 * hump(p), a: fast(p * 2) }) }],
    ['ca_split', 'Tách trên dưới', { u: 'c', g: 0, d: 0.7, in: (p, i, n, x) => ({ y: sign(x || 1) * 2.4 * pow(1 - p, 3), a: fast(p) }) }],
    ['ca_skewzip', 'Khóa kéo xéo', { u: 'c', g: 0.025, d: 0.55, in: (p, i) => ({ y: alt(i) * 1.2 * q(p), k: alt(i) * 1.1 * q(p), a: fast(p) }) }],
    ['ca_accordion', 'Phong cầm mở', { u: 'c', g: 0, d: 0.9, in: (p, i, n, x) => ({ x: -x * 0.85 * (1 - elastic(p)), sx: 0.3 + 0.7 * elastic(p), a: fast(p * 2) }) }]
  ]);

  const T = (d, f, o = {}) => ({ u: 'w', timed: true, d, in: f, ...o });
  Fx.add('Vào theo từ', [
    ['wa_skew', 'Từ phanh gấp', T(0.45, (p) => ({ x: -4 * pow(1 - p, 3), k: 0.7 * damp(p, 1.2), a: fast(p) }))],
    ['wa_zoomout', 'Từ thu về chỗ', T(0.35, (p) => ({ s: 1 + 1.3 * q(p), a: p }))],
    ['wa_pop', 'Từ bật nẩy', T(0.55, (p) => ({ s: max(0.02, elastic(p)) }))],
    ['wa_dropspin', 'Từ rơi xoay nửa vòng', T(0.5, (p) => ({ y: -2.2 * q(p), r: -180 * q(p), a: fast(p) }))],
    ['wa_climb', 'Từ leo bậc', T(0.5, (p) => ({ y: 1.8 * (1 - steps(p, 4)), a: fast(p * 2) }))],
    ['wa_card', 'Từ lật ngang', T(0.4, (p) => ({ sx: max(0.03, abs(cos((1 - out(p)) * PI * 1.5))), a: fast(p) }))],
    ['wa_diag', 'Từ bay chéo', T(0.45, (p, i) => ({ x: alt(i) * 3.5 * q(p), y: -2 * q(p), a: fast(p) }))],
    ['wa_pendulum', 'Từ đu dây', T(1, (p) => ({ x: 1.3 * damp(p, 1.8), r: -24 * damp(p, 1.8), a: fast(p * 2) }))],
    ['wa_heavy', 'Từ nặng rơi bẹp', T(0.6, (p) => ({ y: p < 0.4 ? -2.6 * (1 - pow(p / 0.4, 2)) : 0.2 * hump((p - 0.4) / 0.6), sy: p < 0.4 ? 1.15 : 1 - 0.5 * hump((p - 0.4) / 0.6), sx: p < 0.4 ? 0.9 : 1 + 0.35 * hump((p - 0.4) / 0.6), a: fast(p * 2) }))],
    ['wa_stretch', 'Từ kéo dây thun', T(0.6, (p) => ({ sx: 1 + 1.5 * damp(p, 1.6), a: fast(p * 2) }))],
    ['wa_tall', 'Từ kéo cao', T(0.5, (p) => ({ sy: 1 + 1.8 * damp(p, 1.4), sx: 1 - 0.3 * (1 - p), a: fast(p * 2) }))],
    ['wa_fadeup', 'Từ mờ trôi lên nhẹ', T(0.7, (p) => ({ y: 0.35 * q(p), a: io(p) }))],
    ['wa_blink', 'Từ chớp hai lần', T(0.4, (p) => ({ a: p >= 1 || floor(p * 5) % 2 === 0 ? 1 : 0.08 }))],
    ['wa_tiltsettle', 'Từ nghiêng rồi ngay', T(0.5, (p, i) => ({ r: alt(i) * 28 * (1 - back(p)), s: 0.7 + 0.3 * back(p), a: fast(p) }))],
    ['wa_updown', 'Từ trên dưới xen kẽ', T(0.4, (p, i) => ({ y: alt(i) * 1.9 * q(p), a: fast(p) }))],
    ['wa_hinge', 'Từ mở như cánh cửa', T(0.5, (p) => ({ sx: max(0.03, out(p)), k: -0.6 * q(p), a: fast(p) }))],
    ['wa_spring', 'Từ lò xo dưới lên', T(0.8, (p) => ({ y: 1.7 * (1 - elastic(p)), a: fast(p * 2) }))],
    ['wa_punch', 'Từ đấm lệch', T(0.3, (p, i) => ({ s: 1 + 0.9 * pow(1 - p, 2), x: alt(i) * 0.5 * (1 - p), r: alt(i) * 12 * (1 - p), a: fast(p * 2) }))],
    ['wa_whisper', 'Từ thì thầm', T(0.9, (p) => ({ s: 0.75 + 0.25 * io(p), a: io(p) * io(p) }))],
    ['wa_roll', 'Từ lăn bánh', T(0.65, (p) => ({ x: 3.4 * q(p), r: 360 * q(p), a: fast(p) }))],
    ['wa_snap', 'Từ giật hai nấc', T(0.36, (p) => ({ x: p < 0.5 ? -1.4 : (p < 1 ? 0.25 : 0), a: 1 }))]
  ]);

  const N = (f) => ({ u: 'w', now: f });
  Fx.add('Theo từ đang đọc', [
    ['na_tall', 'Từ đang đọc cao lên', N((k) => ({ sy: 1 + 0.45 * k, y: -0.14 * k }))],
    ['na_wide', 'Từ đang đọc rộng ra', N((k) => ({ sx: 1 + 0.22 * k, a: 0.6 + 0.4 * k }))],
    ['na_italic', 'Từ đang đọc đổ nghiêng', N((k) => ({ k: -0.35 * k, s: 1 + 0.08 * k }))],
    ['na_swing', 'Từ đang đọc lắc lư', N((k, p) => ({ r: 13 * sin(p * TAU) * k }))],
    ['na_wobblek', 'Từ đang đọc uốn éo', N((k, p) => ({ k: 0.45 * sin(p * TAU * 1.5) * k, s: 1 + 0.12 * k }))],
    ['na_heart', 'Từ đang đọc đập hai nhịp', N((k, p) => ({ s: 1 + 0.32 * k * max(0, sin(p * PI * 4)) * (1 - 0.4 * p) }))],
    ['na_down', 'Từ đang đọc nhấn xuống', N((k) => ({ y: 0.22 * k, s: 1 - 0.1 * k, a: 0.55 + 0.45 * k }))],
    ['na_jump2', 'Từ đang đọc nhảy hai bước', N((k, p) => ({ y: -0.45 * abs(sin(p * TAU)) * k }))],
    ['na_spin', 'Từ đang đọc xoay tròn', N((k, p) => ({ r: 360 * io(p) * (k > 0 ? 1 : 0), s: 1 + 0.15 * k }))],
    ['na_flip', 'Từ đang đọc lật thẻ', N((k, p) => ({ sx: k > 0 ? (abs(cos(p * PI)) < 0.05 ? 0.05 : abs(cos(p * PI))) : 1, s: 1 + 0.15 * k }))],
    ['na_ahead', 'Chữ chưa đọc mờ nhỏ', N((k, p, i, gone) => { const on = p > 0 ? 1 : k; return { a: 0.25 + 0.75 * on, s: 0.82 + 0.18 * on }; })],
    ['na_flyoff', 'Đọc xong bay lên', N((k, p, i, gone) => ({ y: -1.7 * gone * gone, a: 1 - gone }))],
    ['na_shrinkoff', 'Đọc xong co lại biến mất', N((k, p, i, gone) => ({ s: max(0.02, 1 - gone), a: 1 - gone * gone }))],
    ['na_slideoff', 'Đọc xong trượt trái', N((k, p, i, gone) => ({ x: -2.4 * gone * gone, k: 0.6 * gone, a: 1 - gone }))],
    ['na_flatten', 'Đọc xong dẹt xuống', N((k, p, i, gone) => ({ sy: max(0.05, 1 - 0.95 * gone), y: 0.42 * gone, a: 1 - 0.75 * gone }))],
    ['na_spotlight', 'Đèn rọi từ đang đọc', N((k) => ({ a: 0.12 + 0.88 * k, s: 1 + 0.18 * k }))],
    ['na_stepup', 'Từ đang đọc đứng bục', N((k) => ({ y: -0.32 * k, sx: 1 + 0.08 * k, sy: 1 + 0.08 * k }))],
    ['na_shudder', 'Từ đang đọc giật mình', N((k, p) => ({ x: 0.16 * damp(min(1, p * 1.6), 4, 1.4) * k, s: 1 + 0.25 * k * exp(-5 * p) }))],
    ['na_grow', 'Từ đang đọc lớn dần', N((k, p) => ({ s: 1 + 0.4 * p * k }))],
    ['na_wavefollow', 'Sóng chạy theo lời', N((k, p, i, gone) => ({ y: -0.3 * k + 0.18 * hump(gone), r: alt(i) * 5 * k }))]
  ]);

  Fx.add('Vào cả câu', [
    ['la_skewin', 'Câu lao vào phanh gấp', { u: 'l', g: 0.1, d: 0.7, in: (p) => ({ x: 9 * pow(1 - p, 3), k: -0.75 * damp(p, 1.3), a: fast(p) }) }],
    ['la_leanup', 'Câu ngả rồi dựng thẳng', { u: 'l', g: 0.1, d: 0.9, in: (p) => ({ k: 1.3 * (1 - elastic(p)), a: fast(p * 2) }) }],
    ['la_zoomin', 'Câu phóng từ xa', { u: 'l', g: 0.1, d: 0.5, in: (p) => ({ s: max(0.02, out(p)), a: fast(p) }) }],
    ['la_zoomout', 'Câu lùi từ sát mặt', { u: 'l', g: 0.1, d: 0.5, in: (p) => ({ s: 1 + 2.5 * q(p), a: p }) }],
    ['la_elastic', 'Câu nảy thun', { u: 'l', g: 0.1, d: 0.9, in: (p) => ({ s: max(0.02, elastic(p)) }) }],
    ['la_swingin', 'Bảng hiệu đung đưa', { u: 'l', g: 0, d: 1.4, in: (p) => ({ r: 24 * damp(p, 2.2, 1.6), y: -0.8 * q(min(1, p * 2)), a: fast(p * 3) }) }],
    ['la_curtain', 'Câu kéo xuống như rèm', { u: 'l', g: 0.15, d: 0.6, in: (p) => ({ sy: max(0.03, out(p)), y: -0.5 * q(p), a: fast(p) }) }],
    ['la_rise2', 'Câu dựng lên từ sàn', { u: 'l', g: 0.15, d: 0.6, in: (p) => ({ sy: max(0.03, back(p)), y: 0.5 * (1 - back(p)), k: 0.8 * q(p) }) }],
    ['la_drift', 'Câu trôi ngang chậm', { u: 'l', g: 0.12, d: 0.8, in: (p) => ({ a: io(p) }), life: (t) => ({ x: 0.9 - 1.8 * t }) }],
    ['la_kenburns', 'Câu phóng chậm mãi', { u: 'l', g: 0, d: 0.5, in: (p) => ({ a: p }), life: (t) => ({ s: 0.9 + 0.28 * t }) }],
    ['la_riseslow', 'Câu trôi lên chậm', { u: 'l', g: 0, d: 0.6, in: (p) => ({ a: io(p) }), life: (t) => ({ y: 0.7 - 1.4 * t }) }],
    ['la_rotslow', 'Câu nghiêng dần', { u: 'l', g: 0, d: 0.5, in: (p) => ({ a: p }), life: (t) => ({ r: -5 + 10 * t, s: 0.95 + 0.1 * t }) }],
    ['la_tripleflash', 'Câu chớp ba lần', { u: 'l', g: 0, d: 0.6, in: (p) => ({ a: p >= 1 || floor(p * 6 + 0.01) % 2 === 0 ? 1 : 0, s: 1 + 0.12 * (1 - p) }) }],
    ['la_stampbig', 'Dấu mộc lớn', { u: 'l', g: 0.14, d: 0.4, in: (p) => ({ s: 1 + 2 * pow(1 - min(1, p * 1.8), 2), r: -9 * (1 - min(1, p * 1.8)), x: p > 0.55 ? 0.1 * sin(p * 70) * (1 - p) : 0, a: fast(p) }) }],
    ['la_corner', 'Câu bay từ góc', { u: 'l', g: 0.12, d: 0.7, in: (p) => ({ x: -7 * pow(1 - p, 3), y: 5 * pow(1 - p, 3), r: 24 * q(p), a: fast(p) }) }],
    ['la_flipin', 'Câu lật thẻ hiện ra', { u: 'l', g: 0.12, d: 0.7, in: (p) => ({ sx: max(0.03, abs(cos((1 - out(p)) * PI * 1.5))), a: fast(p) }) }],
    ['la_squeezein', 'Câu ép từ hai bên', { u: 'l', g: 0.1, d: 0.6, in: (p) => ({ sx: 1 + 1.4 * damp(p, 1.4), sy: 1 - 0.45 * damp(p, 1.4), a: fast(p * 2) }) }],
    ['la_updown', 'Dòng trên dưới khép lại', { u: 'l', g: 0, d: 0.6, in: (p, i, n) => ({ y: (n > 1 ? sign(i - (n - 1) / 2 || 1) : -1) * 2.6 * pow(1 - p, 3), a: fast(p) }) }],
    ['la_spiral', 'Câu xoắn vào giữa', { u: 'l', g: 0.1, d: 0.9, in: (p) => ({ x: 3 * q(p) * cos(q(p) * 7), y: 3 * q(p) * sin(q(p) * 7), s: 0.3 + 0.7 * out(p), a: fast(p) }) }],
    ['la_boing', 'Câu rung cao su', { u: 'l', g: 0.1, d: 1.1, in: (p) => ({ sx: 1 + 0.35 * damp(p, 3), sy: 1 - 0.35 * damp(p, 3), k: 0.3 * damp(p, 3), a: fast(p * 3) }) }],
    ['la_typebeat', 'Câu hiện theo nấc', { u: 'l', g: 0, d: 0.8, in: (p) => ({ s: 0.55 + 0.45 * steps(p, 4), a: 0.25 + 0.75 * steps(p, 4) }) }],
    ['la_heavydrop', 'Câu rơi rung sàn', { u: 'l', g: 0.15, d: 0.8, in: (p) => ({ y: p < 0.35 ? -4 * (1 - pow(p / 0.35, 2)) : 0.28 * sin((p - 0.35) * 60) * (1 - p), sy: p < 0.35 ? 1.2 : 1 - 0.3 * exp(-9 * (p - 0.35)), a: fast(p * 3) }) }],
    ['la_breathin', 'Câu thở vào', { u: 'l', g: 0.1, d: 1, in: (p) => ({ s: 0.9 + 0.1 * io(p) + 0.12 * hump(p), a: io(p) }) }],
    ['la_glitchin', 'Câu nhiễu sóng rồi rõ', { u: 'l', g: 0, d: 0.7, in: (p, i) => { const f = floor(p * 12); return p >= 1 ? {} : { x: (rnd(f, i + 1) - 0.5) * 1.6 * (1 - p), k: (rnd(f, i + 7) - 0.5) * 1.6 * (1 - p), a: rnd(f, i + 3) > 0.25 ? 1 : 0.2 }; } }]
  ]);

  const L = (u, f) => ({ u, loop: f });
  const beat = (t, d, k) => exp(-k * (((t % d) + d) % d));
  Fx.add('Chuyển động liên tục', [
    ['pa_sway', 'Lúa đung đưa', L('c', (t, i) => ({ k: 0.32 * sin(t * 2.2 + i * 0.35) }))],
    ['pa_swayall', 'Cả câu nghiêng qua lại', L('l', (t) => ({ k: 0.3 * sin(t * 2.4) }))],
    ['pa_italicbeat', 'Đổi hướng nghiêng theo nhịp', L('l', (t) => ({ k: (floor(t * 2) % 2 ? 0.26 : -0.26) * (1 - 0.8 * beat(t, 0.5, 14)) }))],
    ['pa_wavec', 'Sóng chữ cái', L('c', (t, i) => ({ y: 0.2 * sin(t * 4 - i * 0.55) }))],
    ['pa_wavefast', 'Sóng xoay chữ cái', L('c', (t, i) => ({ r: 14 * sin(t * 3.6 - i * 0.6), y: 0.09 * cos(t * 3.6 - i * 0.6) }))],
    ['pa_snake', 'Rắn bò ngang', L('c', (t, i) => ({ x: 0.14 * sin(t * 3 - i * 0.7), y: 0.14 * cos(t * 3 - i * 0.7) }))],
    ['pa_eq', 'Cột nhạc', L('c', (t, i) => ({ sy: 1 + 0.45 * abs(sin(t * (3.5 + rnd(i, 1) * 3) + i)) }))],
    ['pa_popwave', 'Phồng chạy qua', L('c', (t, i) => { const v = (t * 7 - i) % 22; return { s: 1 + 0.35 * exp(-pow(v - 3, 2) / 3) }; })],
    ['pa_jumpwave', 'Làn sóng cổ động', L('c', (t, i) => { const v = ((t * 8 - i) % 24 + 24) % 24; return { y: v < 4 ? -0.6 * hump(v / 4) : 0 }; })],
    ['pa_spinwave', 'Từng chữ lật lần lượt', L('c', (t, i) => { const v = ((t * 6 - i) % 26 + 26) % 26; return { sx: v < 5 ? max(0.05, abs(cos((v / 5) * PI))) : 1 }; })],
    ['pa_twinkle', 'Lấp lánh từng chữ', L('c', (t, i) => ({ a: 0.45 + 0.55 * pow(0.5 + 0.5 * sin(t * (2 + rnd(i, 1) * 3) + rnd(i, 2) * TAU), 2) }))],
    ['pa_jitter', 'Chữ vẽ tay rung', L('c', (t, i) => { const f = floor(t * 7); return { r: (rnd(f, i) - 0.5) * 9, y: (rnd(f, i + 30) - 0.5) * 0.1 }; })],
    ['pa_bouncec', 'Chữ thay nhau nảy', L('c', (t, i) => ({ y: -0.36 * abs(sin(t * 3.2 + i * 1.57)) }))],
    ['pa_drunk', 'Chữ lảo đảo', L('c', (t, i) => ({ r: 16 * sin(t * 1.9 + rnd(i, 4) * TAU), x: 0.06 * sin(t * 2.7 + rnd(i, 5) * TAU) }))],
    ['pa_breathe2', 'Thở lệch nhịp', L('w', (t, i) => ({ s: 1 + 0.09 * sin(t * 2.4 + i * 1.2) }))],
    ['pa_beat4', 'Nhún theo phách', L('l', (t) => ({ y: 0.14 * beat(t, 0.5, 9), sy: 1 - 0.16 * beat(t, 0.5, 9), sx: 1 + 0.08 * beat(t, 0.5, 9) }))],
    ['pa_bassdrop', 'Dội bass', L('l', (t) => ({ s: 1 + 0.3 * beat(t, 1, 5), x: 0.12 * sin(t * 80) * beat(t, 1, 7) }))],
    ['pa_twist', 'Vặn thẻ theo từ', L('w', (t, i) => ({ sx: 0.25 + 0.75 * abs(cos(t * 1.7 + i * 0.7)) }))],
    ['pa_rock', 'Bập bênh từng từ', L('w', (t, i) => ({ r: 8 * sin(t * 3.4 + i * PI), y: 0.08 * cos(t * 3.4 + i * PI) }))],
    ['pa_flag', 'Cờ bay', L('c', (t, i) => ({ y: 0.17 * sin(t * 5 - i * 0.45), k: 0.24 * cos(t * 5 - i * 0.45) }))],
    ['pa_boat', 'Thuyền dập dềnh', L('l', (t) => ({ r: 3.2 * sin(t * 1.6), y: 0.2 * sin(t * 1.6 + 1.2) }))],
    ['pa_tick', 'Kim giây nhích', L('l', (t) => { const f = floor(t * 4) % 4; return { r: [-4, 0, 4, 0][f] }; })],
    ['pa_stretch', 'Kéo dãn luân phiên', L('w', (t, i) => ({ sy: 1 + 0.28 * sin(t * 4 + i * PI), sx: 1 - 0.1 * sin(t * 4 + i * PI) }))],
    ['pa_ghost', 'Hiện mờ luân phiên', L('l', (t) => ({ a: 0.55 + 0.45 * sin(t * 3) }))],
    ['pa_blinkhard', 'Đèn báo nhấp nháy', L('l', (t) => ({ a: t % 0.7 < 0.45 ? 1 : 0.05 }))],
    ['pa_neonbad', 'Biển neon chập chờn', L('w', (t, i) => { const f = floor(t * 12); return { a: rnd(f, i + 2) > 0.16 || f % 9 < 4 ? 1 : 0.25 }; })],
    ['pa_orbitl', 'Lượn vòng tròn', L('l', (t) => ({ x: 0.3 * cos(t * 2.6), y: 0.3 * sin(t * 2.6) }))],
    ['pa_eight', 'Lượn số tám', L('l', (t) => ({ x: 0.5 * sin(t * 1.8), y: 0.22 * sin(t * 3.6) }))],
    ['pa_dvd', 'Va góc màn hình', L('l', (t) => ({ x: 1.6 * (abs(((t * 0.55) % 2) - 1) * 2 - 1), y: 1.1 * (abs(((t * 0.83) % 2) - 1) * 2 - 1) }))],
    ['pa_earth', 'Động đất ngắt quãng', L('c', (t, i) => { const m = t % 1.6; const k = m < 0.5 ? 1 - m * 2 : 0; return { x: 0.22 * sin(t * 70 + i * 2) * k, y: 0.22 * cos(t * 63 + i * 3) * k }; })],
    ['pa_march', 'Diễu hành', L('w', (t, i) => ({ y: -0.24 * max(0, sin(t * 5 + i * PI)), r: 3 * sin(t * 5 + i * PI) }))],
    ['pa_jump3', 'Cứ ba nhịp nhảy một lần', L('l', (t) => { const m = (t % 1.5) / 0.5; return { y: m < 1 ? -0.55 * hump(m) : 0, sy: m >= 1 && m < 1.3 ? 1 - 0.2 * hump((m - 1) / 0.3) : 1 }; })],
    ['pa_rolling', 'Từng từ lộn vòng', L('w', (t, i) => { const m = ((t - i * 0.35) % 2.4 + 2.4) % 2.4; return { r: m < 0.6 ? 360 * io(m / 0.6) : 0, y: m < 0.6 ? -0.4 * hump(m / 0.6) : 0 }; })],
    ['pa_scan', 'Vệt sáng quét chữ', L('c', (t, i) => { const v = ((t * 12 - i) % 34 + 34) % 34; return { a: 0.5 + 0.5 * exp(-pow(v - 4, 2) / 6) }; })],
    ['pa_gravity', 'Lơ lửng không trọng lực', L('c', (t, i) => ({ x: 0.1 * sin(t * 0.9 + rnd(i, 1) * TAU), y: 0.2 * sin(t * 1.1 + rnd(i, 2) * TAU), r: 10 * sin(t * 0.7 + rnd(i, 3) * TAU) }))],
    ['pa_spring', 'Lò xo co dãn hàng chữ', L('c', (t, i) => ({ sx: 1 + 0.22 * sin(t * 4 - i * 0.5), k: 0.1 * sin(t * 4 - i * 0.5) }))]
  ]);

  const IO = (u, g, d, a, b) => ({ u, g, d, in: a, out: b });
  Fx.add('Vào và ra', [
    ['oa_skew', 'Lướt xéo vào ra', IO('l', 0.08, 0.5, (p) => ({ x: -8 * pow(1 - p, 3), k: -0.6 * (1 - p), a: fast(p) }), (p) => ({ x: 8 * pow(p, 3), k: -0.6 * p, a: 1 - p * p }))],
    ['oa_spin', 'Xoay vào, xoay ra', IO('l', 0.08, 0.5, (p) => ({ r: -200 * q(p), s: max(0.02, out(p)), a: fast(p) }), (p) => ({ r: 200 * p * p, s: max(0.02, 1 - p * p), a: 1 - p }))],
    ['oa_flat', 'Bung ra, dẹt lại', IO('l', 0.08, 0.4, (p) => ({ sy: max(0.02, back(p)) }), (p) => ({ sy: max(0.02, 1 - p * p) }))],
    ['oa_shut', 'Mở ngang, khép ngang', IO('w', 0.06, 0.4, (p) => ({ sx: max(0.02, back(p)) }), (p) => ({ sx: max(0.02, 1 - p * p) }))],
    ['oa_fallout', 'Hiện dần, rơi rụng', IO('c', 0.03, 0.4, (p) => ({ a: p }), (p, i) => ({ y: 2.6 * p * p, a: 1 - p }))],
    ['oa_blowup', 'Hiện nhỏ, nổ to', IO('l', 0, 0.4, (p) => ({ s: 0.7 + 0.3 * out(p), a: p }), (p) => ({ s: 1 + 2 * p * p, a: 1 - p }))],
    ['oa_suck', 'Phóng vào, hút mất', IO('c', 0.03, 0.45, (p) => ({ s: max(0.02, back(p)) }), (p) => ({ s: max(0.02, 1 - p), r: 180 * p, a: 1 - p * p }))],
    ['oa_dropdrop', 'Rơi vào, rơi ra', IO('w', 0.07, 0.5, (p) => ({ y: -2.4 * (1 - bounce(p)), a: fast(p * 2) }), (p) => ({ y: 2.6 * p * p, r: 14 * p, a: 1 - p * p }))],
    ['oa_upup', 'Trồi lên, bay vọt', IO('l', 0.1, 0.5, (p) => ({ y: 1.8 * q(p), a: p }), (p) => ({ y: -4 * pow(p, 3), sy: 1 + 0.8 * p, a: 1 - p * p }))],
    ['oa_blinkout', 'Bật sáng, chớp tắt', IO('l', 0, 0.3, (p) => ({ a: floor(p * 5) % 2 || p >= 1 ? 1 : 0.1 }), (p) => ({ a: floor(p * 6) % 2 ? 0.05 : 1 - p * 0.5 }))],
    ['oa_leanout', 'Dựng thẳng, đổ gục', IO('w', 0.06, 0.5, (p) => ({ k: 1 * (1 - back(p)), a: fast(p) }), (p) => ({ r: 80 * p * p, y: 0.6 * p * p, a: 1 - p * p }))],
    ['oa_gather', 'Tản mác tụ rồi tan', IO('c', 0, 0.7, (p, i) => ({ x: (rnd(i, 1) - 0.5) * 5 * q(p), y: (rnd(i, 2) - 0.5) * 4 * q(p), a: fast(p) }), (p) => ({ s: 1 + 0.4 * p, k: 0.8 * p, a: 1 - p }))],
    ['oa_tv', 'Bật tivi, tắt tivi', IO('l', 0, 0.4, (p) => ({ sy: max(0.03, pow(p, 2)), sx: 1.3 - 0.3 * p }), (p) => ({ sy: max(0.03, 1 - p * 1.6), sx: p > 0.6 ? max(0.02, 1 - (p - 0.6) * 2.4) : 1 }))],
    ['oa_slideback', 'Vào rồi rút lại', IO('w', 0.06, 0.45, (p) => ({ x: -5 * pow(1 - p, 3), a: fast(p) }), (p) => ({ x: -5 * pow(p, 3), a: 1 - p * p }))],
    ['oa_popdeflate', 'Bơm căng, xì hơi', IO('l', 0.1, 0.7, (p) => ({ s: max(0.02, elastic(p)) }), (p) => ({ s: 1 - 0.6 * p, r: 25 * sin(p * 16) * p, y: -1.2 * p, a: 1 - p * p }))],
    ['oa_mirror', 'Lật mở, lật đóng', IO('l', 0.1, 0.45, (p) => ({ sx: max(0.03, sin((p * PI) / 2)), k: 0.5 * (1 - p) }), (p) => ({ sx: max(0.03, cos((p * PI) / 2)), k: -0.5 * p }))]
  ]);

  const part = (p, k, n) => max(0, min(1, p * n - k));
  Fx.add('Vào theo chữ cái', [
    ['ca_rainbow', 'Nhảy cầu vồng', { u: 'c', g: 0.05, d: 0.75, in: (p) => ({ x: -4.5 * (1 - p), y: -2.2 * hump(p), a: fast(p) }) }],
    ['ca_backflip', 'Nhào lộn tại chỗ', { u: 'c', g: 0.06, d: 0.7, in: (p) => ({ y: -1.4 * hump(p), r: -360 * io(p), a: fast(p * 2) }) }],
    ['ca_twister', 'Vòi rồng kéo lên', { u: 'c', g: 0.045, d: 1, in: (p) => ({ x: 1.1 * sin(p * 15) * (1 - p), y: 2.4 * (1 - p), sx: 0.25 + 0.75 * abs(cos(p * 15 * (1 - p))), a: fast(p) }) }],
    ['ca_zigin', 'Zíc zắc lao vào', { u: 'c', g: 0.05, d: 0.75, in: (p) => ({ x: -4.5 * (1 - p), y: (abs(((p * 3) % 1) * 2 - 1) - 0.5) * 1.8 * (1 - p), a: fast(p) }) }],
    ['ca_fountain', 'Phun lên từ một điểm', { u: 'c', g: 0.03, d: 0.8, ord: 'random', in: (p, i, n, x) => ({ x: -x * q(p), y: 1.8 * (1 - p) - 2.6 * hump(p) * (1 - p), s: 0.2 + 0.8 * out(p), a: fast(p) }) }],
    ['ca_leftright', 'Chẵn trái, lẻ phải', { u: 'c', g: 0.015, d: 0.6, in: (p, i) => ({ x: alt(i) * 6 * pow(1 - p, 3), a: fast(p) }) }],
    ['ca_shore', 'Sóng đánh vào bờ', { u: 'c', g: 0, d: 1.1, in: (p, i) => ({ y: 0.9 * sin(p * 10 - i * 0.8) * (1 - p), a: fast(p) }) }],
    ['ca_thirds', 'Ba lượt chữ hiện', { u: 'c', g: 0, d: 1, in: (p, i) => { const k = part(p, i % 3, 3); return { y: 0.6 * (1 - out(k)), a: k }; } }],
    ['ca_evenodd', 'Chẵn trước, lẻ sau', { u: 'c', g: 0, d: 0.9, in: (p, i) => { const k = part(p, i % 2, 2); return { s: k ? max(0.02, back(k)) : 0.01, a: k ? 1 : 0 }; } }],
    ['ca_peel', 'Dán nhãn', { u: 'c', g: 0.05, d: 0.55, in: (p) => ({ k: 1.5 * q(p), sx: 0.25 + 0.75 * out(p), r: -24 * q(p), a: fast(p) }) }],
    ['ca_catapult', 'Máy bắn đá', { u: 'c', g: 0.07, d: 0.8, in: (p) => (p < 0.7 ? { x: -6 * (1 - p / 0.7), y: -3 * hump(p / 0.7), r: -420 * (1 - p / 0.7), a: fast(p * 2) } : { sy: 1 - 0.4 * hump((p - 0.7) / 0.3), sx: 1 + 0.25 * hump((p - 0.7) / 0.3) }) }]
  ]);
  Fx.add('Vào theo từ', [
    ['wa_quad', 'Từ đến từ bốn phía', T(0.45, (p, i) => ({ x: [4, 0, -4, 0][i % 4] * q(p), y: [0, 2.6, 0, -2.6][i % 4] * q(p), a: fast(p) }))],
    ['wa_jelly', 'Từ rung như thạch', T(0.9, (p) => ({ sx: 1 + 0.4 * damp(p, 3), sy: 1 - 0.4 * damp(p, 3), a: fast(p * 3) }))],
    ['wa_flicker', 'Từ chập chờn rồi sáng', T(0.55, (p, i) => ({ a: p >= 1 || rnd(floor(p * 9), i + 11) > 0.5 ? 1 : 0.1 }))],
    ['wa_eye', 'Từ mở mắt', T(0.6, (p) => ({ sy: p < 0.35 ? 0.06 : 0.06 + 0.94 * out((p - 0.35) / 0.65), sx: min(1, 0.1 + p * 3) }))],
    ['wa_bigsmall', 'Từ to nhỏ thay phiên', T(0.45, (p, i) => ({ s: i % 2 ? 1 + 1.5 * q(p) : max(0.02, out(p)), r: alt(i) * 10 * q(p), a: fast(p) }))]
  ]);
  Fx.add('Theo từ đang đọc', [
    ['na_contrast', 'Từ đọc nổi, từ khác chìm', N((k) => ({ s: 0.8 + 0.42 * k, y: 0.12 * (1 - k) - 0.1 * k, a: 0.45 + 0.55 * k }))],
    ['na_staircase', 'Đọc tới đâu nhấc tới đó', N((k, p) => { const on = p > 0 ? 1 : k; return { y: 0.34 * (1 - on), a: 0.5 + 0.5 * on }; })],
    ['na_topple', 'Đọc xong ngả nghiêng', N((k, p, i, gone) => ({ r: alt(i) * 16 * back(gone), y: 0.14 * gone, a: 1 - 0.45 * gone }))],
    ['na_swirloff', 'Đọc xong cuốn xoáy mất', N((k, p, i, gone) => ({ r: 320 * gone, s: max(0.02, 1 - gone), x: 1.2 * gone, y: -1.2 * gone, a: 1 - gone * gone }))]
  ]);
  Fx.add('Vào cả câu', [
    ['la_cardspin', 'Câu xoay thẻ nhiều vòng', { u: 'l', g: 0.1, d: 1.1, in: (p) => ({ sx: max(0.03, abs(cos(q(p) * PI * 4))), a: fast(p * 2) }) }],
    ['la_pingpong', 'Câu dội hai mép', { u: 'l', g: 0.1, d: 1.1, in: (p) => ({ x: 4.5 * damp(p, 1.6, 1.8), a: fast(p * 2) }) }],
    ['la_floors', 'Câu thang máy dừng tầng', { u: 'l', g: 0.1, d: 0.9, in: (p) => { const f = min(2, floor(p * 3)); return { y: 3 * (1 - (f + io(min(1, (p * 3 - f) * 1.8))) / 3), a: fast(p * 2) }; } }],
    ['la_tiltzoom', 'Câu xoay nhẹ lại gần', { u: 'l', g: 0.1, d: 0.8, in: (p) => ({ r: -16 * q(p), s: 0.55 + 0.45 * out(p), a: io(p) }) }]
  ]);
  Fx.add('Chuyển động liên tục', [
    ['pa_duck', 'Lần lượt thụp xuống', L('c', (t, i) => { const v = ((t * 7 - i) % 25 + 25) % 25; const h = v < 5 ? hump(v / 5) : 0; return { sy: 1 - 0.55 * h, y: 0.24 * h }; })],
    ['pa_relayzoom', 'Từng từ phóng tiếp sức', L('w', (t, i) => { const v = ((t * 2.2 - i) % 5 + 5) % 5; return { s: 1 + (v < 1 ? 0.34 * hump(v) : 0) }; })],
    ['pa_heartw', 'Từng từ đập lệch nhịp', L('w', (t, i) => ({ s: 1 + 0.22 * beat(t + i * 0.3, 0.9, 9) + 0.14 * beat(t + i * 0.3 - 0.22, 0.9, 9) }))],
    ['pa_drip', 'Chữ rơi rồi mọc lại', L('c', (t, i) => { const m = (t + rnd(i, 6) * 4) % 4; return m < 0.5 ? { y: 1.6 * m * m * 4, a: 1 - m * 2 } : (m < 0.9 ? { s: max(0.02, back((m - 0.5) / 0.4)) } : {}); })],
    ['pa_sign', 'Bảng treo gió lay', L('l', (t) => ({ r: 4 * sin(t * 2.1) + 2 * sin(t * 3.3), k: 0.14 * sin(t * 2.1 + 0.6) }))]
  ]);
  Fx.add('Vào và ra', [
    ['oa_zip', 'Cài răng vào, tách ra', IO('c', 0.015, 0.45, (p, i) => ({ y: alt(i) * 1.4 * q(p), a: p }), (p, i) => ({ y: alt(i) * 1.4 * p * p, a: 1 - p }))],
    ['oa_explode', 'Hiện nhanh, nổ tung', IO('c', 0.02, 0.3, (p) => ({ s: max(0.02, back(p)) }), (p, i) => ({ x: (rnd(i, 1) - 0.5) * 9 * p, y: (rnd(i, 2) - 0.5) * 7 * p, r: (rnd(i, 3) - 0.5) * 300 * p, a: 1 - p * p }))],
    ['oa_widen', 'Dồn vào, giãn ra', IO('c', 0, 0.6, (p, i, n, x) => ({ x: -x * 0.7 * q(p), a: p }), (p, i, n, x) => ({ x: x * 0.9 * p, a: 1 - p }))],
    ['oa_oneone', 'Đến từng chữ, đi từng chữ', IO('c', 0.05, 0.3, (p) => ({ x: -0.6 * q(p), a: p }), (p, i, n) => { const k = max(0, min(1, p * 2 - (n > 1 ? i / (n - 1) : 0))); return { x: 0.6 * k, a: 1 - k }; })]
  ]);
  return Fx;
});
