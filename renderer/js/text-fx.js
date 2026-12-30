/* FrameLab Studio - Hiệu ứng chữ theo đơn vị (chữ cái, từ, dòng). Trả về trạng thái thuần số để Canvas và ASS vẽ giống nhau */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabTextFx = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const rnd = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
  const TAU = Math.PI * 2;
  const out = (p) => 1 - Math.pow(1 - p, 3);
  const back = (p) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2);
  const elastic = (p) => (p <= 0 ? 0 : (p >= 1 ? 1 : 1 + Math.pow(2, -9 * p) * Math.sin((p * 8 - 0.75) * (TAU / 3))));
  const bounce = (p) => { const n = 7.5625; const d = 2.75; if (p < 1 / d) return n * p * p; if (p < 2 / d) { p -= 1.5 / d; return n * p * p + 0.75; } if (p < 2.5 / d) { p -= 2.25 / d; return n * p * p + 0.9375; } p -= 2.625 / d; return n * p * p + 0.984375; };
  const io = (p) => p * p * (3 - 2 * p);
  const fast = (p) => Math.min(1, p * 3);

  // u: đơn vị (c chữ cái, w từ, l dòng) · g: nhịp cách nhau · d: thời lượng vào · ord: thứ tự
  // in(p, i, n, x): lúc vào, x là vị trí ngang so với tâm (em) · timed: bám giờ từng từ · now(k): từ đang đọc · loop(t, i): lặp mãi
  // Trả về x, y (em), s, sx, sy, r (độ), k (xéo ngang theo chiều cao), a
  const FX = [
    ['ch_rain', 'Mưa chữ', { u: 'c', g: 0.05, d: 0.45, in: (p) => ({ y: -2.4 * (1 - out(p)), a: fast(p) }) }],
    ['ch_rise', 'Mọc mầm', { u: 'c', g: 0.045, d: 0.5, in: (p) => ({ y: 0.55 * (1 - back(p)), sy: Math.max(0.02, back(p)), a: fast(p) }) }],
    ['ch_popcorn', 'Nổ bắp', { u: 'c', g: 0.05, d: 0.42, ord: 'random', in: (p) => ({ s: Math.max(0.01, back(p)), y: -0.7 * Math.sin(Math.PI * p) }) }],
    ['ch_spin', 'Xoay tít vào', { u: 'c', g: 0.05, d: 0.55, in: (p) => ({ r: -270 * (1 - out(p)), s: 0.2 + 0.8 * out(p), a: fast(p) }) }],
    ['ch_flip', 'Lật từng chữ', { u: 'c', g: 0.06, d: 0.5, in: (p) => ({ sx: Math.max(0.02, Math.abs(Math.cos((1 - out(p)) * Math.PI * 1.5))), a: fast(p) }) }],
    ['ch_popup', 'Bật dậy', { u: 'c', g: 0.05, d: 0.6, in: (p) => ({ sy: Math.max(0.02, elastic(p)), y: 0.4 * (1 - elastic(p)) }) }],
    ['ch_gather', 'Gom chữ', { u: 'c', g: 0, d: 0.8, in: (p, i) => ({ x: (rnd(i, 1) - 0.5) * 9 * (1 - out(p)), y: (rnd(i, 2) - 0.5) * 7 * (1 - out(p)), r: (rnd(i, 3) - 0.5) * 300 * (1 - out(p)), a: fast(p) }) }],
    ['ch_giant', 'Thu từ khổng lồ', { u: 'c', g: 0.055, d: 0.4, in: (p) => ({ s: 1 + 3.2 * Math.pow(1 - p, 2), a: p }) }],
    ['ch_bloom', 'Nở từ giữa', { u: 'c', g: 0.06, d: 0.45, ord: 'center', in: (p, i, n, x) => ({ x: -x * 0.5 * (1 - out(p)), s: 0.3 + 0.7 * out(p), a: fast(p) }) }],
    ['ch_close', 'Khép hai đầu', { u: 'c', g: 0.06, d: 0.45, ord: 'edge', in: (p, i, n, x) => ({ x: Math.sign(x || 1) * 2.6 * (1 - out(p)), a: p }) }],
    ['ch_surge', 'Sóng dâng', { u: 'c', g: 0.04, d: 0.9, in: (p) => ({ y: -0.75 * Math.sin(p * Math.PI * 2) * (1 - p) + 0.6 * (1 - fast(p)), a: fast(p) }) }],
    ['ch_spring', 'Lò xo kéo', { u: 'c', g: 0.04, d: 0.8, in: (p) => ({ sx: 1 + 1.7 * (1 - elastic(p)), sy: 1 - 0.55 * (1 - elastic(p)), a: fast(p) }) }],
    ['ch_domino', 'Domino', { u: 'c', g: 0.09, d: 0.38, in: (p) => ({ r: -92 * (1 - bounce(p)), x: -0.35 * (1 - bounce(p)), y: 0.35 * (1 - bounce(p)), a: fast(p * 2) }) }],
    ['ch_tipsy', 'Ngật ngưỡng', { u: 'c', g: 0.03, d: 1.1, in: (p, i) => ({ r: (i % 2 ? 1 : -1) * 38 * Math.cos(p * 11) * Math.pow(1 - p, 1.6), a: fast(p * 1.5) }) }],
    ['ch_random', 'Hiện ngẫu nhiên', { u: 'c', g: 0.05, d: 0.25, ord: 'random', in: (p) => ({ a: p }) }],
    ['ch_train', 'Đoàn tàu', { u: 'c', g: 0.05, d: 0.5, in: (p) => ({ x: 8 * Math.pow(1 - p, 2.2), a: fast(p) }) }],
    ['ch_zip', 'Cài răng lược', { u: 'c', g: 0.02, d: 0.55, in: (p, i) => ({ y: (i % 2 ? 1 : -1) * 1.6 * (1 - out(p)), a: p }) }],
    ['ch_condense', 'Dồn chữ', { u: 'c', g: 0, d: 0.9, in: (p, i, n, x) => ({ x: x * 0.9 * (1 - out(p)), a: p }) }],
    ['ch_loop', 'Bay lượn vào', { u: 'c', g: 0.045, d: 0.75, in: (p) => ({ x: 1.8 * (1 - p) * Math.cos(p * TAU), y: 1.8 * (1 - p) * Math.sin(p * TAU), a: fast(p) }) }],
    ['ch_ball', 'Bóng nảy', { u: 'c', g: 0.06, d: 0.75, in: (p) => ({ y: -1.9 * (1 - bounce(p)), a: fast(p * 2) }) }],
    ['ch_stretch', 'Kéo sợi', { u: 'c', g: 0.04, d: 0.5, in: (p) => ({ sy: 1 + 3 * Math.pow(1 - p, 3), sx: 0.35 + 0.65 * out(p), a: fast(p) }) }],
    ['w_stamp', 'Đóng dấu từng từ', { u: 'w', timed: true, d: 0.18, in: (p) => ({ s: 1 + 1.7 * Math.pow(1 - p, 2), r: -7 * (1 - p), a: fast(p) }) }],
    ['w_rise', 'Từ nổi dần', { u: 'w', timed: true, d: 0.35, in: (p) => ({ y: 0.8 * (1 - out(p)), a: p }) }],
    ['w_hang', 'Treo từng từ', { u: 'w', timed: true, d: 0.9, in: (p) => ({ r: 48 * Math.cos(p * 10) * Math.pow(1 - p, 2), y: -0.3 * (1 - fast(p)), a: fast(p * 2) }) }],
    ['w_cross', 'Từ lao hai bên', { u: 'w', timed: true, d: 0.35, in: (p, i) => ({ x: (i % 2 ? 1 : -1) * 6 * Math.pow(1 - p, 3), a: fast(p) }) }],
    ['w_board', 'Bảng lật sân bay', { u: 'w', timed: true, d: 0.4, in: (p) => ({ sy: Math.max(0.02, Math.abs(Math.cos((1 - p) * Math.PI * 2.5))) }) }],
    ['w_light', 'Sáng từng từ', { u: 'w', timed: true, d: 0.2, in: (p) => ({ a: 0.22 + 0.78 * p }), pre: { a: 0.22 } }],
    ['w_grow', 'Phóng từ đang đọc', { u: 'w', now: (k) => ({ s: 1 + 0.28 * k }) }],
    ['w_hop', 'Từ đang đọc nhảy lên', { u: 'w', now: (k, q) => ({ y: -0.55 * Math.sin(Math.PI * Math.min(1, q * 1.6)) * k }) }],
    ['w_lean', 'Từ đang đọc nghiêng', { u: 'w', now: (k, q, i) => ({ r: (i % 2 ? 9 : -9) * k, s: 1 + 0.1 * k }) }],
    ['w_focus', 'Chỉ rõ từ đang đọc', { u: 'w', now: (k) => ({ a: 0.32 + 0.68 * k, s: 0.9 + 0.1 * k }) }],
    ['w_crumble', 'Đọc xong rơi mất', { u: 'w', now: (k, q, i, gone) => ({ y: 1.6 * gone * gone, r: (i % 2 ? 40 : -40) * gone, a: 1 - gone }) }],
    ['w_expand', 'Từ bung ngang', { u: 'w', timed: true, d: 0.35, in: (p) => ({ sx: Math.max(0.02, back(p)), a: fast(p) }) }],
    ['w_bounce', 'Từ rơi nảy', { u: 'w', timed: true, d: 0.6, in: (p) => ({ y: -1.5 * (1 - bounce(p)), a: fast(p * 2) }) }],
    ['l_thud', 'Cả câu rơi nảy', { u: 'l', g: 0.12, d: 0.8, in: (p) => ({ y: -3 * (1 - bounce(p)), a: fast(p * 2) }) }],
    ['l_twirl', 'Câu xoay vào', { u: 'l', g: 0.1, d: 0.6, in: (p) => ({ r: 180 * (1 - out(p)), s: 0.1 + 0.9 * out(p), a: fast(p) }) }],
    ['l_weave', 'Dòng đan xen', { u: 'l', g: 0, d: 0.6, in: (p, i) => ({ x: (i % 2 ? 9 : -9) * Math.pow(1 - p, 3), a: fast(p) }) }],
    ['l_unfold', 'Mở bung', { u: 'l', g: 0.08, d: 0.45, in: (p) => ({ sy: Math.max(0.02, back(p)) }) }],
    ['l_blink', 'Nháy rồi đứng', { u: 'l', g: 0, d: 0.7, in: (p) => ({ a: p >= 1 || Math.floor(p * 7) % 2 ? 1 : 0.05 }) }],
    ['l_dolly', 'Lùi máy chậm', { u: 'l', g: 0, d: 0.35, in: (p) => ({ a: p }), life: (q) => ({ s: 1.32 - 0.32 * out(q) }) }],
    ['l_tvon', 'Bật TV', { u: 'l', g: 0, d: 0.45, in: (p) => ({ sx: p < 0.5 ? Math.max(0.02, out(p * 2)) : 1, sy: p < 0.5 ? 0.06 : 0.06 + 0.94 * out(p * 2 - 1) }) }],
    ['p_float', 'Bồng bềnh', { u: 'w', loop: (t, i) => ({ y: 0.16 * Math.sin(t * 2.4 + i * 1.3), r: 2.6 * Math.sin(t * 1.8 + i) }) }],
    ['p_breathe', 'Nhịp thở', { u: 'l', loop: (t) => ({ s: 1 + 0.06 * Math.sin(t * 2.6) }) }],
    ['p_heart', 'Tim đập', { u: 'l', loop: (t) => { const m = t % 0.9; const b = (x) => (x < 0 ? 0 : Math.exp(-13 * x) * Math.min(1, x * 40)); return { s: 1 + 0.24 * b(m) + 0.17 * b(m - 0.22) }; } }],
    ['p_dance', 'Nhảy múa', { u: 'w', loop: (t, i) => ({ r: 9 * Math.sin(t * 7 + i * Math.PI), y: -0.2 * Math.abs(Math.sin(t * 7 + i * 0.8)) }) }],
    ['p_ripple', 'Gợn phồng', { u: 'w', loop: (t, i) => ({ s: 1 + 0.2 * Math.pow(Math.max(0, Math.sin(t * 4.5 - i * 0.9)), 3) }) }],
    ['p_shiver', 'Run lạnh', { u: 'w', loop: (t, i) => { const f = Math.floor(t * 15); return { x: (rnd(f, i) - 0.5) * 0.13, y: (rnd(f, i + 20) - 0.5) * 0.13, r: (rnd(f, i + 40) - 0.5) * 5 }; } }],
    ['p_pendulum', 'Quả lắc', { u: 'l', loop: (t) => ({ r: 7 * Math.sin(t * 3), x: 0.35 * Math.sin(t * 3) }) }],
    ['p_rubber', 'Cao su', { u: 'l', loop: (t) => ({ sx: 1 + 0.09 * Math.sin(t * 6), sy: 1 - 0.13 * Math.sin(t * 6) }) }],
    ['io_pass', 'Vào dưới, ra trên', { u: 'c', g: 0.025, d: 0.4, in: (p) => ({ y: 1.7 * (1 - out(p)), a: p }), out: (p) => ({ y: -1.7 * p * p, a: 1 - p }) }],
    ['ch_left', 'Trượt nối đuôi', { u: 'c', g: 0.05, d: 0.5, ord: 'back', in: (p) => ({ x: -7 * Math.pow(1 - p, 2.4), a: fast(p) }) }],
    ['ch_screw', 'Rơi xoay', { u: 'c', g: 0.05, d: 0.55, in: (p) => ({ y: -2.6 * (1 - out(p)), r: 200 * (1 - out(p)), a: fast(p) }) }],
    ['ch_flat', 'Ép phẳng rồi bung', { u: 'c', g: 0.05, d: 0.5, in: (p) => ({ sy: Math.max(0.05, out(p * 1.6 - 0.6 > 0 ? p * 1.6 - 0.6 : 0)), sx: 1.9 - 0.9 * out(p), a: fast(p * 2) }) }],
    ['ch_hop', 'Gõ nảy phím', { u: 'c', g: 0.07, d: 0.3, in: (p) => ({ y: 0.32 * Math.sin(Math.PI * p), s: 1 - 0.25 * Math.sin(Math.PI * p) }) }],
    ['ch_blast', 'Nổ tung rồi gom', { u: 'c', g: 0, d: 1, in: (p, i, n, x) => ({ x: x * 1.1 * Math.sin(Math.PI * Math.pow(p, 0.6)), y: (rnd(i, 4) - 0.5) * 6 * Math.sin(Math.PI * Math.pow(p, 0.6)), r: (rnd(i, 5) - 0.5) * 200 * Math.sin(Math.PI * Math.pow(p, 0.6)), a: fast(p * 2) }) }],
    ['ch_curtain', 'Mở hai cánh', { u: 'c', g: 0, d: 0.65, in: (p, i, n, x) => ({ x: -x * (1 - io(p)), sx: 0.15 + 0.85 * io(p), a: fast(p) }) }],
    ['ch_snake', 'Rắn trườn', { u: 'c', g: 0.05, d: 0.9, in: (p) => ({ x: 5 * (1 - p), y: 0.7 * Math.sin(p * 13) * (1 - p), a: fast(p * 1.5) }) }],
    ['ch_scramble', 'Rơi lộn xộn', { u: 'c', g: 0.045, d: 0.5, ord: 'random', in: (p, i) => ({ y: -(1.5 + rnd(i, 6) * 2) * (1 - bounce(p)), a: fast(p * 2) }) }],
    ['ch_tumble', 'Lăn vào', { u: 'c', g: 0.05, d: 0.7, in: (p) => ({ x: -5 * (1 - out(p)), r: -540 * (1 - out(p)), a: fast(p * 1.5) }) }],
    ['ch_sizes', 'To nhỏ xen kẽ', { u: 'c', g: 0.02, d: 0.6, in: (p, i) => ({ s: i % 2 ? 1 + 1.8 * (1 - out(p)) : Math.max(0.02, out(p)), a: fast(p) }) }],
    ['ch_whirl', 'Lốc xoáy', { u: 'c', g: 0.03, d: 0.95, in: (p, i, n, x) => { const k = 1 - out(p); const a = k * 5 + i * 0.5; return { x: -x * k + 2.6 * k * Math.cos(a), y: 2.6 * k * Math.sin(a), s: 0.3 + 0.7 * (1 - k), a: fast(p) }; } }],
    ['ch_tube', 'Đèn ống hỏng', { u: 'c', g: 0.06, d: 0.6, ord: 'random', in: (p, i) => ({ a: p >= 1 ? 1 : (rnd(Math.floor(p * 9), i + 3) > 0.55 ? 1 : 0.08) }) }],
    ['w_queue', 'Từ nối đuôi vào', { u: 'w', timed: true, d: 0.4, in: (p) => ({ x: 4.5 * Math.pow(1 - p, 3), sx: 1 + 0.6 * Math.pow(1 - p, 2), a: fast(p) }) }],
    ['w_spin', 'Từ xoay một vòng', { u: 'w', timed: true, d: 0.5, in: (p) => ({ r: 360 * (1 - out(p)), s: 0.3 + 0.7 * out(p), a: fast(p) }) }],
    ['w_swell', 'Từ lớn dần', { u: 'w', timed: true, d: 0.75, in: (p) => ({ s: 0.35 + 0.65 * io(p), a: fast(p) }) }],
    ['w_curtainfall', 'Từ kéo rèm', { u: 'w', timed: true, d: 0.4, in: (p) => ({ sy: Math.max(0.03, out(p)), y: -0.5 * (1 - out(p)) }) }],
    ['w_buzz', 'Từ đang đọc rung', { u: 'w', now: (k, q) => ({ x: 0.07 * Math.sin(q * 38) * k, r: 4 * Math.sin(q * 31) * k, s: 1 + 0.12 * k }) }],
    ['w_squish', 'Từ đang đọc bẹp', { u: 'w', now: (k, q) => ({ sx: 1 + 0.22 * k * Math.sin(Math.PI * Math.min(1, q * 1.5)), sy: 1 - 0.3 * k * Math.sin(Math.PI * Math.min(1, q * 1.5)) }) }],
    ['w_solo', 'Chỉ hiện từ đang đọc', { u: 'w', now: (k) => ({ a: k, s: 0.85 + 0.15 * k }) }],
    ['w_settle', 'Đọc xong thu nhỏ', { u: 'w', now: (k, q, i, gone) => ({ s: 1.15 - 0.35 * gone, a: 1 - 0.5 * gone }) }],
    ['l_glide', 'Trồi lên êm', { u: 'l', g: 0.18, d: 0.9, in: (p) => ({ y: 1.3 * (1 - out(p)), a: io(p) }) }],
    ['l_wide', 'Căng ngang', { u: 'l', g: 0, d: 0.6, in: (p) => ({ sx: 1 + 1.6 * Math.pow(1 - p, 3), a: p }) }],
    ['l_rumble', 'Rung rồi dừng', { u: 'l', g: 0, d: 0.9, in: (p) => ({ x: 0.45 * Math.sin(p * 60) * (1 - p), y: 0.2 * Math.cos(p * 47) * (1 - p), a: fast(p * 3) }) }],
    ['l_somersault', 'Lộn nhào', { u: 'l', g: 0.1, d: 0.75, in: (p) => ({ sy: Math.max(0.03, Math.abs(Math.cos((1 - out(p)) * Math.PI * 1.5))), y: -1.6 * (1 - out(p)), a: fast(p * 1.5) }) }],
    ['p_zigzag', 'Zíc zắc', { u: 'w', loop: (t, i) => ({ y: ((Math.floor(t * 3) + i) % 2 ? 0.17 : -0.17) }) }],
    ['p_metronome', 'Lắc theo phách', { u: 'l', loop: (t) => ({ r: (Math.floor(t * 2) % 2 ? 1 : -1) * 4.5 * (1 - 0.5 * Math.exp(-9 * ((t * 2) % 1))), s: 1 + 0.07 * Math.exp(-8 * ((t * 2) % 1)) }) }],
    ['p_relay', 'Nhún tiếp sức', { u: 'w', loop: (t, i) => { const q = (t * 3.2 - i * 0.55) % 3; return { y: q > 0 && q < 1 ? -0.38 * Math.sin(Math.PI * q) : 0 }; } }],
    ['p_wink', 'Nháy so le', { u: 'w', loop: (t, i) => ({ a: 0.4 + 0.6 * Math.pow(Math.sin(t * 3.2 + i * 1.6), 2) }) }],
    ['p_cruise', 'Đưa võng', { u: 'l', loop: (t) => ({ x: 0.55 * Math.sin(t * 1.7), y: 0.13 * Math.cos(t * 3.4) }) }],
    ['p_sway3d', 'Xoay thẻ 3D', { u: 'l', loop: (t) => ({ sx: 0.35 + 0.65 * Math.abs(Math.cos(t * 1.9)) }) }],
    ['io_zoom', 'Phóng vào, thu ra', { u: 'l', g: 0, d: 0.45, in: (p) => ({ s: Math.max(0.02, back(p)) }), out: (p) => ({ s: Math.max(0.02, 1 - p * p) }) }],
    ['io_through', 'Vào trái, ra phải', { u: 'w', g: 0.07, d: 0.45, in: (p) => ({ x: -6 * Math.pow(1 - p, 3), a: fast(p) }), out: (p) => ({ x: 6 * p * p * p, a: 1 - p * p }) }]
  ];
  const LIST = FX.map(([id, name, def]) => ({ id, name, def }));
  const byId = new Map(LIST.map((x) => [x.id, x.def]));
  const get = (id) => byId.get(id) || null;

  function rank(ord, i, n) {
    if (ord === 'center') return Math.abs(i - (n - 1) / 2);
    if (ord === 'edge') return Math.min(i, n - 1 - i);
    if (ord === 'back') return n - 1 - i;
    if (ord === 'random') { let r = 0; for (let j = 0; j < n; j++) if (rnd(j, 9) < rnd(i, 9)) r += 1; return r; }
    return i;
  }

  // Trạng thái đơn vị thứ i / n tại giây t tính từ đầu clip. word: {start, end} tính từ đầu clip, nw: số từ
  function stateOf(def, i, n, x, t, dur, word) {
    const s = { x: 0, y: 0, s: 1, sx: 1, sy: 1, r: 0, k: 0, a: 1 };
    const put = (v) => { for (const k of Object.keys(v)) { if (k === 'x' || k === 'y' || k === 'r' || k === 'k') s[k] += v[k]; else s[k] *= v[k]; } };
    if (def.in) {
      // Câu ngắn thì dồn nhịp lại để kịp hiện đủ trước nửa clip
      const span = (def.g || 0) * Math.max(0, n - 1) + def.d;
      const k = def.timed ? 1 : Math.min(1, (dur * 0.55) / Math.max(0.01, span));
      const at = def.timed ? word.start : rank(def.ord, i, n) * (def.g || 0) * k;
      const d = def.timed ? Math.max(0.05, Math.min(def.d, (dur - word.start) * 0.8)) : def.d * k;
      if (t < at) put(def.pre || { a: 0 }); else put(def.in(clamp01((t - at) / d), i, n, x));
    }
    if (def.now) {
      const f = Math.min(0.1, (word.end - word.start) * 0.4);
      const on = clamp01((t - word.start + f) / f) * clamp01((word.end + f - t) / f);
      put(def.now(on, clamp01((t - word.start) / Math.max(0.05, word.end - word.start)), i, clamp01((t - word.end) / 0.45)));
    }
    if (def.life) put(def.life(clamp01(t / dur)));
    if (def.loop) put(def.loop(t, i));
    if (def.out) { const d = Math.min(0.35, dur * 0.3); if (t > dur - d) put(def.out(clamp01((t - dur + d) / d), i, n, x)); }
    s.a = clamp01(s.a);
    return s;
  }

  // Gói mở rộng: [mã, tên, công thức], nhóm
  function add(group, rows) {
    rows.forEach(([id, name, def]) => { LIST.push({ id, name, def, group }); byId.set(id, def); });
  }

  return { LIST, get, stateOf, add, kit: { clamp01, rnd, TAU, out, back, elastic, bounce, io, fast } };
});
