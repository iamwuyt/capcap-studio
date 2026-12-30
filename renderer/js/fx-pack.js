/* FrameLab Studio - Gói bộ lọc màu, hiệu ứng, chuyển tiếp: mỗi mẫu một công thức, dùng chung cho xem trước và FFmpeg */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabFxPack = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Đổi cách vẽ lớp phủ thì tăng số này để không dùng lại tệp đã dựng
  const RENDER_VERSION = 1;
  const LOOP = 4;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const num = (v, d = 5) => String(Number(Number(v).toFixed(d)));
  const rnd = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };
  const fract = (v) => v - Math.floor(v);
  const TAU = Math.PI * 2;
  const smooth = (a, b, v) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };

  // ===== BIỂU THỨC: viết theo cú pháp FFmpeg, chạy được trong JS mà không cần eval =====
  const FN = { sin: Math.sin, cos: Math.cos, abs: Math.abs, min: Math.min, max: Math.max, floor: Math.floor, exp: Math.exp, pow: Math.pow, sqrt: Math.sqrt, mod: (a, b) => a - b * Math.trunc(a / b), if: (c, a, b) => (c ? a : b), lt: (a, b) => Number(a < b), gte: (a, b) => Number(a >= b) };
  const cache = new Map();
  function compile(src) {
    if (cache.has(src)) return cache.get(src);
    const tk = src.match(/[A-Za-z]+|\d*\.?\d+|[-+*/(),]/g) || [];
    let i = 0;
    const eat = (x) => { if (tk[i] !== x) throw new Error(`Biểu thức sai: ${src}`); i += 1; };
    const sum = () => {
      let a = term();
      while (tk[i] === '+' || tk[i] === '-') { const op = tk[i++]; const l = a; const r = term(); a = op === '+' ? (v) => l(v) + r(v) : (v) => l(v) - r(v); }
      return a;
    };
    const term = () => {
      let a = atom();
      while (tk[i] === '*' || tk[i] === '/') { const op = tk[i++]; const l = a; const r = atom(); a = op === '*' ? (v) => l(v) * r(v) : (v) => l(v) / r(v); }
      return a;
    };
    const atom = () => {
      const x = tk[i++];
      if (x === '-') { const r = atom(); return (v) => -r(v); }
      if (x === '(') { const r = sum(); eat(')'); return r; }
      if (/^[\d.]/.test(x)) { const n = Number(x); return () => n; }
      if (x === 't' || x === 'p') return (v) => v;
      if (x === 'PI') return () => Math.PI;
      if (!FN[x]) throw new Error(`Hàm lạ: ${x}`);
      eat('(');
      const args = [sum()];
      while (tk[i] === ',') { i += 1; args.push(sum()); }
      eat(')');
      return (v) => FN[x](...args.map((f) => f(v)));
    };
    const fn = sum();
    if (i !== tk.length) throw new Error(`Biểu thức sai: ${src}`);
    cache.set(src, fn);
    return fn;
  }
  const ev = (src, v) => (src === undefined ? undefined : compile(String(src))(v));
  const toFf = (src, name, by) => String(src).replace(new RegExp(`\\b${name}\\b`, 'g'), `(${by})`);

  // ===== MÀU: ma trận 3x3 rồi đường cong từng kênh. SVG và FFmpeg tính giống hệt nhau =====
  const N = 9;
  function grade(s) {
    const sat = s.sat ?? 1;
    const L = [0.2126, 0.7152, 0.0722];
    let m = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r === c ? sat : 0) + L[c] * (1 - sat)));
    if (s.m) m = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => m[r * 3] * s.m[c] + m[r * 3 + 1] * s.m[3 + c] + m[r * 3 + 2] * s.m[6 + c]));
    const con = s.con ?? 1;
    const z = [0, 0, 0];
    const curves = [0, 1, 2].map((ch) => Array.from({ length: N }, (_, i) => {
      const x = i / (N - 1);
      let y = clamp01((x - 0.5) * con + 0.5 + (s.bri || 0));
      y = Math.pow(y, 1 / (s.gam || 1));
      y = (s.lift || 0) + y * (1 - (s.lift || 0) - (s.drop || 0));
      y += (s.sh || z)[ch] * (1 - x) * (1 - x) + (s.mid || z)[ch] * 4 * x * (1 - x) + (s.hi || z)[ch] * x * x;
      return Number(clamp01(y).toFixed(4));
    }));
    return { m: m.map((v) => Number(v.toFixed(4))), curves };
  }
  // Tô theo độ sáng: các mốc màu trải đều từ tối tới sáng
  function toneMap(colors, steps) {
    const L = [0.2126, 0.7152, 0.0722];
    const rgb = colors.map((h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255));
    return { m: [...L, ...L, ...L], curves: [0, 1, 2].map((ch) => rgb.map((c) => Number(c[ch].toFixed(4)))), steps: Boolean(steps) };
  }
  function colorSvg(id, g) {
    const m = g.m;
    const row = (r) => `${m[r * 3]} ${m[r * 3 + 1]} ${m[r * 3 + 2]} 0 0`;
    const fn = (ch, k) => `<feFunc${ch} type="${g.steps ? 'discrete' : 'table'}" tableValues="${g.curves[k].join(' ')}"/>`;
    return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${row(0)} ${row(1)} ${row(2)} 0 0 0 1 0"/><feComponentTransfer>${fn('R', 0)}${fn('G', 1)}${fn('B', 2)}</feComponentTransfer></filter>`;
  }
  function colorFf(g) {
    const m = g.m;
    const curve = (pts) => {
      const n = pts.length;
      if (g.steps) return pts.slice(0, -1).reduceRight((rest, y, i) => `if(lt(val,${num(((i + 1) * 255) / n, 3)}),${num(y * 255, 2)},${rest})`, num(pts[n - 1] * 255, 2));
      const seg = (i) => `${num(pts[i] * 255, 3)}+(val-${num((i * 255) / (n - 1), 3)})*${num((pts[i + 1] - pts[i]) * (n - 1), 5)}`;
      let out = seg(n - 2);
      for (let i = n - 3; i >= 0; i--) out = `if(lt(val,${num(((i + 1) * 255) / (n - 1), 3)}),${seg(i)},${out})`;
      return out;
    };
    return `format=gbrp,colorchannelmixer=rr=${m[0]}:rg=${m[1]}:rb=${m[2]}:gr=${m[3]}:gg=${m[4]}:gb=${m[5]}:br=${m[6]}:bg=${m[7]}:bb=${m[8]},lutrgb=r='${curve(g.curves[0])}':g='${curve(g.curves[1])}':b='${curve(g.curves[2])}',format=yuv420p`;
  }
  // Tính thẳng một điểm màu, dùng cho kiểm thử
  function colorAt(g, rgb) {
    return [0, 1, 2].map((r) => {
      const v = clamp01(g.m[r * 3] * rgb[0] + g.m[r * 3 + 1] * rgb[1] + g.m[r * 3 + 2] * rgb[2]);
      const c = g.curves[r];
      if (g.steps) return c[Math.min(c.length - 1, Math.floor(v * c.length))];
      const k = Math.min(c.length - 2, Math.floor(v * (c.length - 1)));
      return c[k] + (c[k + 1] - c[k]) * (v * (c.length - 1) - k);
    });
  }

  // Bộ lọc viết bằng CSS (mẫu gốc của app) đổi sang chuỗi FFmpeg cho ra đúng màu như khung xem trước.
  // k: tỷ lệ khung xuất so với khung xem trước, chỉ độ nhòe cần tới
  function cssFf(css, k = 1) {
    const out = [];
    const mix = (m) => out.push(`colorchannelmixer=${['rr', 'rg', 'rb', 'gr', 'gg', 'gb', 'br', 'bg', 'bb'].map((n, i) => `${n}=${num(Math.max(-2, Math.min(2, m[i])))}`).join(':')}`);
    const L = [0.213, 0.715, 0.072];
    const toGray = (a, n = 0) => [-0.213, -0.715, 0.928, 0.143, 0.14, -0.283, -0.787, 0.715, 0.072].map((q, i) => L[i % 3] + a * ((i % 4 === 0 ? 1 : 0) - L[i % 3]) + n * q);
    const each = (f) => out.push(`lutrgb=r='${f}':g='${f}':b='${f}'`);
    for (const [, name, raw] of String(css || '').matchAll(/([a-z-]+)\((-?[\d.]+)(?:px|deg)?\)/g)) {
      const v = Number(raw);
      if (name === 'sepia') { const d = 1 - v; mix([0.393 + 0.607 * d, 0.769 * v, 0.189 * v, 0.349 * v, 0.686 + 0.314 * d, 0.168 * v, 0.272 * v, 0.534 * v, 0.131 + 0.869 * d]); }
      else if (name === 'saturate') mix(toGray(v));
      else if (name === 'grayscale') mix(toGray(1 - v));
      else if (name === 'hue-rotate') mix(toGray(Math.cos((v * Math.PI) / 180), Math.sin((v * Math.PI) / 180)));
      else if (name === 'brightness') each(`clip(val*${num(v)}+0.5,0,255)`);
      else if (name === 'contrast') each(`clip((val-127.5)*${num(v)}+128,0,255)`);
      else if (name === 'invert') each(`val+(255-2*val)*${num(v)}`);
      else if (name === 'blur') out.push(`gblur=sigma=${num(v * k, 2)}:steps=2`);
    }
    return out.length ? `format=gbrp,${out.join(',')},format=yuv420p` : '';
  }
  const filterOf = (f) => ({ ...f, css: `url(#cf-${f.id})`, ffmpeg: colorFf(f.g) });
  const F = (id, name, s) => ({ id, name, g: s.tones ? toneMap(s.tones) : grade(s) });
  const COLOR_FILTERS = [
    F('p_porcelain', 'Da sứ', { sat: 0.82, bri: 0.07, gam: 1.14, hi: [0.02, 0, 0.05] }),
    F('p_peach', 'Đào mọng', { sat: 1.1, gam: 1.12, mid: [0.09, 0.01, -0.02], hi: [0.05, 0, -0.03] }),
    F('p_honey', 'Mật ong', { sat: 1.12, con: 1.04, mid: [0.09, 0.05, -0.1], hi: [0.02, 0, -0.12] }),
    F('p_milk', 'Sữa kem', { sat: 0.78, con: 0.82, lift: 0.1, hi: [0.04, 0.02, -0.06], bri: 0.05 }),
    F('p_rose', 'Hoa hồng khô', { sat: 0.72, sh: [0.09, 0, 0.05], hi: [0.06, -0.02, 0.01] }),
    F('p_tan', 'Rám nắng', { sat: 1.18, con: 1.14, mid: [0.07, 0, -0.13], bri: -0.03 }),
    F('n_mint', 'Bạc hà', { sat: 0.9, bri: 0.04, sh: [-0.02, 0.1, 0.07], hi: [-0.08, 0.02, -0.02] }),
    F('n_moss', 'Rêu đá', { sat: 0.68, con: 1.1, sh: [0.02, 0.07, 0], hi: [0, 0.03, -0.14], bri: -0.05 }),
    F('n_tropic', 'Nhiệt đới', { sat: 1.6, con: 1.06, mid: [-0.03, 0.05, 0.06] }),
    F('n_desert', 'Sa mạc', { sat: 0.74, con: 1.12, sh: [0.12, 0.04, -0.03], hi: [0.05, 0, -0.2] }),
    F('n_dawn', 'Bình minh', { sat: 1.08, sh: [0.12, 0, 0.16], hi: [0.05, -0.05, -0.16] }),
    F('n_storm', 'Trời giông', { sat: 0.45, con: 1.2, bri: -0.08, sh: [-0.02, 0.02, 0.09] }),
    F('n_lagoon', 'Đầm phá', { sat: 1.3, m: [0.8, 0.1, 0.1, 0, 1, 0, 0, 0.25, 0.8], sh: [-0.03, 0.04, 0.05] }),
    F('n_lavender', 'Oải hương', { sat: 0.95, bri: 0.03, mid: [0.05, -0.06, 0.12] }),
    F('n_wheat', 'Đồng lúa', { sat: 1.24, m: [1, 0.1, 0, 0.05, 1, 0, 0, 0.2, 0.6] }),
    F('n_snowlight', 'Nắng tuyết', { sat: 0.66, bri: 0.12, con: 1.08, sh: [-0.04, 0, 0.12] }),
    F('c_bleach', 'Tẩy bạc', { sat: 0.38, con: 1.48 }),
    F('c_steel', 'Thép xanh', { sat: 0.55, con: 1.24, sh: [-0.05, 0.02, 0.13], hi: [-0.07, 0, 0.05] }),
    F('c_amber', 'Hổ phách', { sat: 0.6, con: 1.2, mid: [0.15, 0.05, -0.18] }),
    F('c_emerald', 'Ma trận', { sat: 0.5, con: 1.28, bri: -0.04, mid: [-0.12, 0.1, -0.08] }),
    F('c_wine', 'Rượu vang', { sat: 0.86, con: 1.2, bri: -0.05, sh: [0.14, -0.02, 0.05] }),
    F('c_dune', 'Hành tinh cát', { sat: 0.42, con: 1.16, mid: [0.13, 0.03, -0.14], sh: [0.03, 0, 0], lift: 0.05 }),
    F('c_arctic', 'Cực địa', { sat: 0.34, bri: 0.05, con: 1.24, hi: [-0.12, 0, 0.04], sh: [0, 0.05, 0.14] }),
    F('c_crimson', 'Phòng tối đỏ', { sat: 0.3, con: 1.3, mid: [0.28, -0.16, -0.16] }),
    F('c_tealrose', 'Lục lam và hồng', { sat: 1.05, con: 1.12, sh: [-0.1, 0.07, 0.1], hi: [0.1, -0.08, 0.02] }),
    F('c_midnight', 'Đêm Mỹ', { sat: 0.5, bri: -0.17, con: 1.1, mid: [-0.09, -0.01, 0.13] }),
    F('f_polaroid', 'Polaroid', { sat: 0.88, con: 0.9, lift: 0.08, sh: [0.02, 0.05, 0.09], hi: [0.03, 0.01, -0.13] }),
    F('f_superia', 'Superia xanh lục', { sat: 1.05, con: 1.04, sh: [-0.02, 0.12, 0.01], mid: [-0.03, 0.05, -0.03], hi: [0.02, 0.01, 0.03] }),
    F('f_portra', 'Portra dịu', { sat: 0.9, con: 0.95, gam: 1.1, hi: [0.05, 0.02, -0.07], sh: [0.03, 0.02, 0.01] }),
    F('f_ektar', 'Ektar đỏ rực', { sat: 1.25, con: 1.26, m: [1.12, 0.05, 0, 0, 0.92, 0, 0, 0, 0.85], hi: [0.06, 0, -0.06] }),
    F('f_expired', 'Phim hết hạn', { sat: 0.7, lift: 0.12, con: 0.92, sh: [0.1, -0.02, 0.14], hi: [0, 0.05, -0.15] }),
    F('f_cross', 'Tráng chéo', { sat: 1.3, con: 1.32, sh: [-0.08, -0.02, 0.18], hi: [0.02, 0.08, -0.24] }),
    F('f_redscale', 'Phim ngược', { sat: 0.85, m: [1, 0.2, 0, 0.35, 0.5, 0, 0.12, 0.1, 0.15], con: 1.1 }),
    F('f_lomo', 'Lomo đậm', { sat: 1.7, con: 1.42, bri: -0.04 }),
    F('f_kraft', 'Giấy kraft', { sat: 0.2, con: 0.86, lift: 0.1, mid: [0.12, 0.03, -0.12] }),
    F('f_dvcam', 'Máy quay 2000', { sat: 1.22, con: 0.88, lift: 0.06, mid: [-0.04, 0.02, 0.1] }),
    F('b_silver', 'Đen trắng ánh bạc', { sat: 0, con: 0.9, gam: 1.45, hi: [-0.03, 0, 0.03] }),
    F('b_charcoal', 'Than chì', { sat: 0, con: 0.78, bri: -0.12, lift: 0.04 }),
    F('b_ink', 'Mực tàu', { sat: 0, con: 2.4 }),
    F('b_redfilter', 'Đen trắng kính đỏ', { m: [1.5, -0.3, -0.2, 1.5, -0.3, -0.2, 1.5, -0.3, -0.2], con: 1.1 }),
    F('b_platinum', 'Bạch kim ấm', { sat: 0, con: 0.95, sh: [0.05, 0.02, 0], hi: [0.01, -0.02, -0.09] }),
    F('b_selenium', 'Đen trắng ám tím', { sat: 0, con: 1.16, sh: [0.07, 0, 0.12] }),
    F('b_cyano', 'Bản in lam', { tones: ['#04142e', '#0f3f7a', '#4c8fc4', '#c3dcec', '#ffffff'] }),
    F('t_sunrise', 'Hai tông hoàng hôn', { tones: ['#1d1147', '#7b2a7d', '#e0506b', '#ffae5c', '#fff1c4'] }),
    F('t_ocean', 'Hai tông biển sâu', { tones: ['#031a1f', '#04545c', '#1fa38f', '#a6e8b0', '#fbffe3'] }),
    F('x_acid', 'Axit', { sat: 1.5, con: 1.16, m: [0.7, 0.4, 0, 0, 1.1, 0, 0.1, 0, 0.7], hi: [0, 0.06, -0.14] }),
    F('x_bubblegum', 'Kẹo bông', { sat: 1.12, bri: 0.05, con: 0.94, sh: [0.12, 0.02, 0.2], hi: [0.05, -0.05, 0.05] }),
    F('x_vapor', 'Vaporwave', { sat: 1.35, con: 1.05, sh: [0.1, -0.04, 0.26], mid: [0.05, -0.05, 0.05], hi: [-0.03, 0.03, 0.03] }),
    F('x_infra', 'Hồng ngoại màu', { m: [0.2, 1.1, -0.3, 0.5, 0.2, 0.3, 0.1, 0.3, 0.6], sat: 1.25, con: 1.08 }),
    F('x_swap', 'Hoán màu', { m: [0, 0, 1, 0, 1, 0, 1, 0, 0], sat: 1.05 }),
    F('p_milktea', 'Trà sữa', { sat: 0.66, con: 0.9, bri: 0.03, mid: [0.07, 0.02, -0.06], sh: [0.06, 0.02, 0] }),
    F('p_strawberry', 'Dâu kem', { sat: 1.02, bri: 0.06, con: 0.9, mid: [0.1, -0.05, 0.01], hi: [0.03, -0.02, 0] }),
    F('p_ivory', 'Ngà voi', { sat: 0.5, con: 0.94, bri: 0.09, hi: [0.02, 0, -0.1] }),
    F('n_lime', 'Chanh tươi', { sat: 1.35, bri: 0.04, m: [0.92, 0.08, 0, 0.1, 1, -0.02, 0, 0.05, 0.75], hi: [-0.02, 0.03, -0.12] }),
    F('n_jade', 'Ngọc bích', { sat: 0.88, con: 1.12, mid: [-0.13, 0.05, 0.03] }),
    F('n_fogdawn', 'Sương sớm', { sat: 0.42, con: 0.66, lift: 0.16, sh: [0, 0.02, 0.06] }),
    F('n_nordic', 'Mùa đông Bắc Âu', { sat: 0.58, con: 1.05, mid: [-0.06, 0, 0.09], bri: 0.02 }),
    F('n_dalat', 'Đà Lạt mờ sương', { sat: 0.8, con: 0.8, lift: 0.08, sh: [0.03, 0.08, 0.13], hi: [0.02, -0.03, 0.03] }),
    F('n_saigon', 'Sài Gòn nắng', { sat: 1.32, con: 1.16, bri: 0.05, hi: [0.06, 0.03, -0.16], sh: [0.05, 0, -0.03] }),
    F('n_burnt', 'Cam cháy', { sat: 1.1, con: 1.22, mid: [0.17, -0.03, -0.17], sh: [0.04, -0.02, 0.02] }),
    F('c_tet', 'Tết đỏ', { sat: 1.38, con: 1.08, m: [1.15, 0.1, 0, 0.02, 0.85, 0.02, 0, 0.05, 0.62], bri: 0.03 }),
    F('c_oldtown', 'Phố cổ', { sat: 0.76, con: 1.08, mid: [0.1, 0.07, -0.08], sh: [0, 0.05, 0.05] }),
    F('c_hongkong', 'Phim Hồng Kông', { sat: 1.12, con: 1.24, bri: -0.05, sh: [0.02, 0.12, 0.06], hi: [0.1, -0.04, -0.12] }),
    F('c_army', 'Xanh quân đội', { sat: 0.36, con: 1.06, mid: [-0.03, 0.05, -0.13], bri: -0.04 }),
    F('c_noirblue', 'Đêm lạnh', { sat: 0.14, con: 1.35, bri: -0.07, sh: [-0.02, 0.02, 0.12], mid: [-0.09, -0.02, 0.07] }),
    F('b_silent', 'Phim câm', { sat: 0, con: 1.32, gam: 0.86, lift: 0.07, hi: [-0.03, -0.05, -0.13] }),
    F('b_sepia', 'Nâu xưa', { tones: ['#1c0f06', '#5a3a1e', '#a67c4e', '#dcc196', '#fbf0d8'] }),
    F('t_pine', 'Hai tông rừng thông', { tones: ['#0a1410', '#1f4a35', '#6f8f4e', '#d8c98a', '#fff7dc'] }),
    F('t_berry', 'Hai tông dâu rừng', { tones: ['#12071f', '#5a1249', '#c22a6b', '#f79ab0', '#fff0ee'] }),
    F('x_ultraviolet', 'Tia cực tím', { sat: 0.9, con: 1.18, mid: [0.06, -0.18, 0.2], sh: [0.05, 0, 0.16] }),
    F('x_mintchoc', 'Bạc hà socola', { sat: 0.6, con: 1.1, sh: [0.13, 0.04, 0], hi: [-0.16, 0.02, -0.03] })
  ].map(filterOf);

  // ===== HIỆU ỨNG =====
  // mv: chuyển động (x, y theo tỷ lệ khung; s, sx, sy tỷ lệ; r độ; o độ hiện). g: màu. px: biến đổi hình. ov: lớp phủ lặp 4 giây
  const EFFECT_DEFS = [
    ['m_sway', 'Đung đưa', { mv: { r: '4*sin(t*2.4)', s: '1.14' } }],
    ['m_heartbeat', 'Nhịp tim', { mv: { s: '1+0.13*exp(-11*mod(t,0.9))+0.09*exp(-11*mod(t+0.64,0.9))' } }],
    ['m_beatzoom', 'Zoom theo nhịp', { mv: { s: '1+0.2*exp(-6*mod(t,0.5))' } }],
    ['m_stepzoom', 'Zoom từng nấc', { mv: { s: '1+0.11*mod(floor(t/0.6),5)' } }],
    ['m_drift_x', 'Trôi ngang', { mv: { x: '0.07*sin(t*0.7)', s: '1.16' } }],
    ['m_drift_y', 'Trôi dọc', { mv: { y: '0.07*sin(t*0.7)', s: '1.16' } }],
    ['m_orbit', 'Lượn vòng', { mv: { x: '0.045*cos(t*2)', y: '0.03*sin(t*2)', s: '1.12' } }],
    ['m_handheld', 'Cầm tay', { mv: { x: '0.012*sin(t*1.9)+0.008*sin(t*4.3)', y: '0.009*cos(t*2.3)+0.006*sin(t*5.1)', r: '0.7*sin(t*1.3)+0.4*sin(t*3.7)', s: '1.07' } }],
    ['m_quake', 'Dư chấn', { mv: { x: '0.06*exp(-2.6*mod(t,1.8))*sin(t*46)', y: '0.035*exp(-2.6*mod(t,1.8))*cos(t*39)', s: '1.1' } }],
    ['m_jelly', 'Thạch rung', { mv: { sx: '1+0.13*exp(-2.2*mod(t,1.6))*sin(mod(t,1.6)*15)', sy: '1-0.13*exp(-2.2*mod(t,1.6))*sin(mod(t,1.6)*15)' } }],
    ['m_card', 'Xoay thẻ 3D', { mv: { sx: 'max(0.03,abs(cos(t*1.7)))' } }],
    ['m_whip', 'Giật ngang', { mv: { x: '0.5*exp(-10*mod(t,1.2))', s: '1+0.12*exp(-5*mod(t,1.2))' } }],
    ['m_strobe', 'Chớp tắt', { mv: { o: 'if(lt(mod(t,0.24),0.12),1,0.12)' } }],
    ['m_punch', 'Đấm zoom mở đầu', { mv: { s: '1+0.9*exp(-6*t)', r: '9*exp(-6*t)' } }],
    ['c_poster', 'Áp phích', { g: { ...grade({ sat: 1.5, con: 1.15 }), steps: true, curves: [0, 1, 2].map(() => [0.05, 0.36, 0.68, 1]) } }],
    ['c_duo_sunset', 'Hai màu tím cam', { g: toneMap(['#2b0a5e', '#ff8a3c']) }],
    ['c_duo_candy', 'Hai màu xanh hồng', { g: toneMap(['#0b3bd6', '#ff7bd0']) }],
    ['c_nightvision', 'Nhìn đêm', { g: toneMap(['#001a05', '#0d7a28', '#6dff7f', '#e6ffe0']), ov: 'crt' }],
    ['c_xray', 'X-quang', { g: toneMap(['#f4fbff', '#9fc4dc', '#3a6a8c', '#0a2236', '#01060c']) }],
    ['c_solar', 'Đảo sáng', { g: { ...grade({ sat: 1.15 }), curves: [0, 1, 2].map(() => [0, 0.3, 0.6, 0.88, 1, 0.8, 0.52, 0.26, 0.08]) } }],
    ['x_mirror_x', 'Gương đôi ngang', { px: 'mirror_x' }],
    ['x_mirror_y', 'Gương đôi dọc', { px: 'mirror_y' }],
    ['x_kaleido', 'Vạn hoa', { px: 'kaleido' }],
    ['x_tile2', 'Lưới 2×2', { px: 'tile2' }],
    ['x_tile3', 'Lưới 3×3', { px: 'tile3' }],
    ['x_bands', 'Ba dải ngang', { px: 'bands' }],
    ['x_mosaic', 'Khảm ô vuông', { px: 'mosaic' }],
    ['x_focus', 'Nền mờ, giữa nét', { px: 'focus' }],
    ['x_rgbbeat', 'Tách màu theo nhịp', { px: 'rgb' }],
    ['x_ghost', 'Bóng đôi', { px: 'ghost' }],
    ['o_confetti', 'Giấy màu bay', { ov: 'confetti' }],
    ['o_sakura', 'Hoa anh đào', { ov: 'sakura' }],
    ['o_leaves', 'Lá thu rơi', { ov: 'leaves' }],
    ['o_firefly', 'Đom đóm', { ov: 'firefly' }],
    ['o_bubbles', 'Bong bóng', { ov: 'bubbles' }],
    ['o_hearts', 'Tim bay', { ov: 'hearts' }],
    ['o_embers', 'Tàn lửa', { ov: 'embers' }],
    ['o_leak', 'Rò sáng', { ov: 'leak' }],
    ['o_meteor', 'Sao băng', { ov: 'meteor' }],
    ['o_scratch', 'Xước phim cũ', { ov: 'scratch' }],
    ['o_viewfinder', 'Khung ngắm máy quay', { ov: 'viewfinder' }],
    ['o_film35', 'Viền phim 35mm', { ov: 'film35' }],
    ['o_polaroid', 'Khung ảnh lấy liền', { ov: 'polaroid' }],
    ['o_neonframe', 'Viền neon chạy', { ov: 'neonframe' }],
    ['o_rays', 'Tia nắng xiên', { ov: 'rays' }],
    ['o_firework', 'Pháo hoa', { ov: 'firework' }],
    ['o_lightning', 'Sấm chớp', { ov: 'lightning' }],
    ['o_disco', 'Đèn sân khấu', { ov: 'disco' }],
    ['o_crt', 'Sọc màn hình cuộn', { ov: 'crt' }],
    ['o_notes', 'Nốt nhạc bay', { ov: 'notes' }],
    ['m_snap', 'Nghiêng giật', { mv: { r: 'if(lt(mod(t,1),0.5),7,0-7)', s: '1.2+0.1*exp(-9*mod(t,0.5))' } }],
    ['m_bounce', 'Nhảy tưng', { mv: { y: '0-0.11*abs(sin(t*5))', sy: '1-0.09*exp(-9*abs(sin(t*5)))' } }],
    ['m_squeeze', 'Ép ngang theo nhịp', { mv: { sx: '1-0.38*exp(-7*mod(t,0.75))' } }],
    ['m_roll', 'Lộn vòng', { mv: { r: '360*pow(min(1,mod(t,2)/0.55),2)', s: '1+0.5*sin(PI*min(1,mod(t,2)/0.55))' } }],
    ['m_slip', 'Trượt khung phim', { mv: { y: '0.42*exp(-9*mod(t,1.4))', o: 'min(1,0.45+mod(t,1.4)*3)' } }],
    ['c_ice', 'Đóng băng', { g: toneMap(['#020b1c', '#0f4a7e', '#4fb4dc', '#c9f3ff', '#ffffff']), ov: 'snow' }],
    ['c_gilded', 'Mạ vàng', { g: toneMap(['#140a02', '#6b4208', '#d59a1e', '#ffe68a', '#fffbe8']) }],
    ['c_popart', 'Nghệ thuật đại chúng', { g: toneMap(['#1b0a5c', '#ff2e63', '#ffd400', '#ffffff'], true) }],
    ['c_lino', 'Khắc gỗ', { g: toneMap(['#101010', '#f4efe4'], true) }],
    ['x_columns', 'Ba cột dọc', { px: 'columns' }],
    ['x_loupe', 'Ô phóng giữa', { px: 'loupe' }],
    ['x_slats', 'Dải so le', { px: 'slats' }],
    ['x_tile4', 'Lưới 4×4', { px: 'tile4' }],
    ['x_inset', 'Ảnh lồng góc', { px: 'inset' }],
    ['o_fog', 'Sương trôi', { ov: 'fog' }],
    ['o_laser', 'Tia laser', { ov: 'laser' }],
    ['o_feather', 'Lông vũ bay', { ov: 'feather' }],
    ['o_butterfly', 'Bướm bay', { ov: 'butterfly' }],
    ['o_lantern', 'Đèn trời', { ov: 'lantern' }],
    ['o_droplets', 'Giọt nước trên kính', { ov: 'droplets' }],
    ['o_paparazzi', 'Đèn chớp máy ảnh', { ov: 'paparazzi' }]
  ];
  const effectOf = ([id, name, fx, group]) => ({ id, group, name, css: fx.g ? `url(#cf-${id})` : '', ffmpeg: fx.g ? colorFf(fx.g) : '', anim: '', fx });
  const VIDEO_EFFECTS = EFFECT_DEFS.map(effectOf);
  const fxOf = new Map(VIDEO_EFFECTS.map((e) => [e.id, e.fx]));
  // Phần hình của các hiệu ứng gốc: xem trước và bản xuất dùng chung. dt: tăng nét
  for (const [id, fx] of Object.entries({
    rain_drop: { ov: 'rain' }, snow_fall: { ov: 'snow' }, bokeh_gold: { ov: 'gold' }, sparkle_star: { ov: 'sparkle' }, sun_flare: { ov: 'sun' },
    flash_white: { ov: 'flash' }, vignette_dark: { ov: 'corners' }, cinema_bars: { ov: 'bars' },
    film_grain: { gr: { a: 12, size: 1.2, soft: 0.8 } }, old_tv: { ov: 'lines', gr: { a: 10, size: 1.2, soft: 0.8 } },
    vhs_retro: { px: { t: 'shift', d: 0.0075 }, gr: { a: 8, size: 1.2, soft: 0.8, color: 1 } }, glitch_rgb: { px: { t: 'shift', d: 0.011 } },
    sharpen: { dt: [{ a: 1, r: 0.0014 }] }, hd_clarity: { dt: [{ a: 0.35, r: 0.022 }, { a: 1.4, r: 0.0014 }] }
  })) fxOf.set(id, fx);
  const effectFx = (id) => fxOf.get(id) || {};

  // Gói mở rộng đăng ký thêm mẫu, kiểu biến đổi hình và bộ lọc SVG phụ qua add()
  const PX = {
    // Lệch kênh đỏ và lam sang hai bên, d theo chiều ngang khung
    shift: {
      draw(kind, c, src, w, h) {
        const d = w * kind.d;
        c.save(); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
        [-d, 0, d].forEach((x, i) => { c.filter = `url(#ch-${i})`; c.drawImage(src, x, 0, w, h); if (x) c.drawImage(src, x - Math.sign(x) * w, 0, w, h); });
        c.restore();
      },
      ff(kind, parts, inp, end, k, w) { const d = Math.max(1, Math.round(w * kind.d)); parts.push(`[${inp}]format=gbrp,rgbashift=rh=${-d}:bh=${d}:edge=wrap${end}`); }
    }
  };
  const EXTRA_DEFS = [];
  function add({ filters = [], effects = [], transitions = [], overlays = {}, px = {}, defs = [] }) {
    COLOR_FILTERS.push(...filters.map(filterOf));
    effects.map(effectOf).forEach((e) => { VIDEO_EFFECTS.push(e); fxOf.set(e.id, e.fx); });
    transitions.forEach((x) => { VIDEO_TRANSITIONS.push(x); trOf.set(x.id, x.tr); });
    Object.assign(OVERLAYS, overlays);
    Object.assign(PX, px);
    EXTRA_DEFS.push(...defs);
  }

  // Các lớp dựng sẵn mà một hiệu ứng cần khi xuất: hạt phim lặp mỗi giây, lớp phủ lặp mỗi LOOP giây
  function loopsOf(id) {
    const fx = effectFx(id);
    const out = [];
    if (fx.gr) out.push({ key: `gr:${id}`, secs: 1, mode: 'overlay', draw: (c, W, H, t) => api.grainFrame(fx.gr, c, W, H, t) });
    if (fx.ov) out.push({ key: `ov:${fx.ov}`, secs: (OVERLAYS[fx.ov] || {}).secs || LOOP, mode: '', draw: (c, W, H, t) => drawOverlay(fx.ov, c, W, H, t) });
    return out;
  }
  // Hạt nhỏ trong bảng Điều chỉnh đi cùng đường với hạt phim của hiệu ứng
  const grainLoop = (gr) => ({ key: `gr:adj:${gr.a}`, secs: 1, mode: 'overlay', draw: (c, W, H, t) => api.grainFrame(gr, c, W, H, t) });
  const drawLoops = (id, c, W, H, t) => { const fx = effectFx(id); if (fx.gr) api.drawGrain(fx.gr, c, W, H, t); if (fx.ov) drawOverlay(fx.ov, c, W, H, t); };

  function svgDefs() {
    return [...EXTRA_DEFS, ...COLOR_FILTERS.map((f) => colorSvg(`cf-${f.id}`, f.g)), ...VIDEO_EFFECTS.filter((e) => e.fx.g).map((e) => colorSvg(`cf-${e.id}`, e.fx.g)),
      ...['1 0 0 0 0 0 0 0 0 0 0 0 0 0 0', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0'].map((v, i) => `<filter id="ch-${i}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${v} 0 0 0 1 0"/></filter>`)].join('');
  }

  // --- Biến đổi hình: cặp hàm canvas và FFmpeg ---
  const RGB_ON = 'lt(mod(t,0.8),0.2)';
  function drawPx(kind, c, src, w, h, t) {
    if (kind.t) return PX[kind.t].draw(kind, c, src, w, h, t);
    const im = (...a) => c.drawImage(src, ...a);
    const flip = (sx, sy, fn) => { c.save(); c.translate(sx < 0 ? w : 0, sy < 0 ? h : 0); c.scale(sx, sy); fn(); c.restore(); };
    if (kind === 'mirror_x') { im(0, 0, w / 2, h, 0, 0, w / 2, h); flip(-1, 1, () => im(0, 0, w / 2, h, 0, 0, w / 2, h)); } else if (kind === 'mirror_y') { im(0, 0, w, h / 2, 0, 0, w, h / 2); flip(1, -1, () => im(0, 0, w, h / 2, 0, 0, w, h / 2)); } else if (kind === 'kaleido') {
      for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) flip(a, b, () => im(w / 4, h / 4, w / 2, h / 2, 0, 0, w / 2, h / 2));
    } else if (/^tile\d$/.test(kind)) {
      const n = Number(kind.slice(4));
      for (let i = 0; i < n * n; i++) im((i % n) * w / n, Math.floor(i / n) * h / n, w / n, h / n);
    } else if (kind === 'bands') for (let i = 0; i < 3; i++) im(0, h / 3, w, h / 3, 0, (i * h) / 3, w, h / 3);
    else if (kind === 'mosaic') {
      const gw = 24;
      const gh = Math.max(2, Math.round((gw * h) / w));
      const s = document.createElement('canvas');
      s.width = gw; s.height = gh;
      const sc = s.getContext('2d');
      sc.imageSmoothingQuality = 'high';
      sc.drawImage(src, 0, 0, gw, gh);
      c.save(); c.imageSmoothingEnabled = false; c.drawImage(s, 0, 0, w, h); c.restore();
    } else if (kind === 'focus') {
      const m = w * 0.05;
      c.save(); c.filter = `blur(${w * 0.025}px)`; im(-m, -m, w + m * 2, h + m * 2); c.restore();
      im(w * 0.14, h * 0.14, w * 0.72, h * 0.72);
    } else if (kind === 'columns') for (let i = 0; i < 3; i++) im(w / 3, 0, w / 3, h, (i * w) / 3, 0, w / 3, h);
    else if (kind === 'loupe') {
      im(0, 0, w, h);
      const b = w * 0.012;
      c.save(); c.fillStyle = '#fff'; c.fillRect(w * 0.2 - b, h * 0.2 - b, w * 0.6 + b * 2, h * 0.6 + b * 2); c.restore();
      im(w * 0.35, h * 0.35, w * 0.3, h * 0.3, w * 0.2, h * 0.2, w * 0.6, h * 0.6);
    } else if (kind === 'inset') {
      im(w * 0.2, h * 0.2, w * 0.6, h * 0.6, 0, 0, w, h);
      const b = w * 0.012;
      c.save(); c.fillStyle = '#fff'; c.fillRect(w * 0.58 - b, h * 0.58 - b, w * 0.36 + b * 2, h * 0.36 + b * 2); c.restore();
      im(w * 0.58, h * 0.58, w * 0.36, h * 0.36);
    } else if (kind === 'slats') {
      const d = w * 0.12;
      for (let i = 0; i < 8; i++) { const y0 = (i * h) / 8; if (i % 2) { im(d, y0, w - d, h / 8, 0, y0, w - d, h / 8); im(0, y0, d, h / 8, w - d, y0, d, h / 8); } else im(0, y0, w, h / 8, 0, y0, w, h / 8); }
    } else if (kind === 'ghost') {
      im(0, 0, w, h);
      c.save(); c.globalAlpha *= 0.45; im(w * 0.09 * Math.sin(t * 2.2), 0, w, h); c.restore();
    } else if (kind === 'rgb') {
      if (!ev(RGB_ON, t)) return im(0, 0, w, h);
      const d = w * 0.028;
      c.save(); c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
      [-d, 0, d].forEach((x, i) => { c.filter = `url(#ch-${i})`; im(x, 0, w, h); if (x) im(x - Math.sign(x) * w, 0, w, h); });
      c.restore();
    }
    return undefined;
  }
  function pxFf(kind, parts, inp, out, k, w, h) {
    const E = 'format=gbrp';
    const end = `,scale=${w}:${h},setsar=1,format=yuv420p[${out}]`;
    if (kind.t) return void PX[kind.t].ff(kind, parts, inp, end, k, w, h);
    if (kind === 'mirror_x') parts.push(`[${inp}]${E},crop=${w / 2}:${h}:0:0,split=2[${k}1][${k}2]`, `[${k}2]hflip[${k}3]`, `[${k}1][${k}3]hstack${end}`);
    else if (kind === 'mirror_y') parts.push(`[${inp}]${E},crop=${w}:${h / 2}:0:0,split=2[${k}1][${k}2]`, `[${k}2]vflip[${k}3]`, `[${k}1][${k}3]vstack${end}`);
    else if (kind === 'kaleido') parts.push(`[${inp}]${E},crop=${w / 2}:${h / 2}:${Math.round(w / 4)}:${Math.round(h / 4)},split=2[${k}1][${k}2]`, `[${k}2]hflip[${k}3]`, `[${k}1][${k}3]hstack,split=2[${k}4][${k}5]`, `[${k}5]vflip[${k}6]`, `[${k}4][${k}6]vstack${end}`);
    else if (/^tile\d$/.test(kind)) {
      const n = Number(kind.slice(4));
      const L = (a) => Array.from({ length: n }, (_, i) => `[${k}${a}${i}]`).join('');
      parts.push(`[${inp}]${E},scale=${Math.round(w / n)}:${Math.round(h / n)}:flags=area,split=${n}${L('a')}`, `${L('a')}hstack=inputs=${n},split=${n}${L('b')}`, `${L('b')}vstack=inputs=${n}${end}`);
    } else if (kind === 'bands') parts.push(`[${inp}]${E},crop=${w}:${Math.round(h / 3)}:0:${Math.round(h / 3)},split=3[${k}1][${k}2][${k}3]`, `[${k}1][${k}2][${k}3]vstack=inputs=3${end}`);
    else if (kind === 'mosaic') parts.push(`[${inp}]${E},scale=24:${Math.max(2, Math.round((24 * h) / w))}:flags=area,scale=${w}:${h}:flags=neighbor${end}`);
    else if (kind === 'focus') {
      const m = Math.round(w * 0.05);
      parts.push(`[${inp}]${E},split=2[${k}1][${k}2]`, `[${k}1]scale=${w + m * 2}:${h + m * 2},gblur=sigma=${num(w * 0.025, 2)},crop=${w}:${h}[${k}3]`, `[${k}2]scale=${Math.round(w * 0.72)}:${Math.round(h * 0.72)}[${k}4]`, `[${k}3][${k}4]overlay=(W-w)/2:(H-h)/2:format=gbrp${end}`);
    } else if (kind === 'columns') parts.push(`[${inp}]${E},crop=${Math.round(w / 3)}:${h}:${Math.round(w / 3)}:0,split=3[${k}1][${k}2][${k}3]`, `[${k}1][${k}2][${k}3]hstack=inputs=3${end}`);
    else if (kind === 'loupe' || kind === 'inset') {
      const b = Math.max(1, Math.round(w * 0.012));
      const [bw, bh] = kind === 'loupe' ? [w * 0.6, h * 0.6].map(Math.round) : [w * 0.36, h * 0.36].map(Math.round);
      const at = kind === 'loupe' ? [w * 0.2, h * 0.2] : [w * 0.58, h * 0.58];
      const crop = (f, z) => `crop=${Math.round(w * z)}:${Math.round(h * z)}:${Math.round(w * f)}:${Math.round(h * f)},`;
      parts.push(`[${inp}]${E},split=2[${k}1][${k}2]`, `[${k}1]${kind === 'inset' ? `${crop(0.2, 0.6)}scale=${w}:${h}` : 'null'}[${k}3]`, `[${k}2]${kind === 'loupe' ? crop(0.35, 0.3) : ''}scale=${bw}:${bh},pad=${bw + b * 2}:${bh + b * 2}:${b}:${b}:color=white[${k}4]`, `[${k}3][${k}4]overlay=${Math.round(at[0]) - b}:${Math.round(at[1]) - b}:format=gbrp${end}`);
    } else if (kind === 'slats') {
      const d = Math.round(w * 0.12);
      const L = (a) => [0, 1, 2, 3].map((i) => `[${k}${a}${i}]`).join('');
      const y = (i) => Math.round((i * h) / 8);
      parts.push(`[${inp}]${E},split=3[${k}1][${k}2][${k}3]`, `[${k}2]crop=${w - d}:${h}:${d}:0[${k}4]`, `[${k}3]crop=${d}:${h}:0:0[${k}5]`, `[${k}4][${k}5]hstack,split=4${L('b')}`, `[${k}1]split=4${L('a')}`);
      for (let i = 0; i < 8; i++) parts.push(`[${k}${i % 2 ? 'b' : 'a'}${i >> 1}]crop=${w}:${y(i + 1) - y(i)}:0:${y(i)}[${k}s${i}]`);
      parts.push(`${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `[${k}s${i}]`).join('')}vstack=inputs=8${end}`);
    } else if (kind === 'ghost') parts.push(`[${inp}]format=gbrap,split=2[${k}1][${k}2]`, `[${k}2]colorchannelmixer=aa=0.45[${k}3]`, `[${k}1][${k}3]overlay=x='W*0.09*sin(t*2.2)':y=0:format=gbrp${end}`);
    else if (kind === 'rgb') { const d = Math.round(w * 0.028); parts.push(`[${inp}]${E},rgbashift=rh=${-d}:bh=${d}:edge=wrap:enable='${RGB_ON}'${end}`); }
  }

  // --- Lớp phủ: vẽ lên khung trong suốt, lặp khít sau LOOP giây ---
  const loop = (t, n, off = 0) => fract((t * n) / LOOP + off);
  function particles(c, W, H, t, n, fn, up) {
    for (let i = 0; i < n; i++) {
      const cyc = 1 + Math.floor(rnd(i, 3) * 2);
      const q = loop(t, cyc, rnd(i, 1));
      const x = (rnd(i, 2) + 0.05 * Math.sin(TAU * (loop(t, 1 + (i % 2)) + rnd(i, 4)))) * W;
      const y = (up ? 1.1 - q * 1.2 : -0.1 + q * 1.2) * H;
      c.save(); c.translate(x, y); fn(i, q); c.restore();
    }
  }
  const heart = (c, r) => { c.beginPath(); c.moveTo(0, r * 0.9); c.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.2, 0, -r * 0.4); c.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); };
  const glow = (c, x, y, r, stops) => { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const star = (c, n, r1, r2, rot = -Math.PI / 2) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1; const a = rot + (i * Math.PI) / n; c.lineTo(r * Math.cos(a), r * Math.sin(a)); } c.closePath(); };
  const OVERLAYS = {
    flash(c, W, H, t) { c.fillStyle = `rgba(255,255,255,${(0.9 * Math.exp(-7 * (t % 1))).toFixed(3)})`; c.fillRect(0, 0, W, H); },
    corners(c, W, H) { const g = c.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.72)'); c.fillStyle = g; c.fillRect(0, 0, W, H); },
    bars(c, W, H) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H * 0.1); c.fillRect(0, H * 0.9, W, H * 0.1); },
    lines(c, W, H, t, u) { c.fillStyle = 'rgba(0,0,0,0.24)'; for (let y = 0; y < H; y += 4 * u) c.fillRect(0, y, W, 1.6 * u); },
    confetti(c, W, H, t, u) {
      const col = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#b57bff', '#ff9f1c'];
      particles(c, W, H, t, 60, (i) => { c.rotate(TAU * loop(t, 1 + (i % 3), rnd(i, 5))); c.scale(1, Math.cos(TAU * loop(t, 2 + (i % 3), rnd(i, 6)))); c.fillStyle = col[i % 6]; const s = (5 + rnd(i, 7) * 5) * u; if (i % 4) c.fillRect(-s / 2, -s, s, s * 1.7); else { c.beginPath(); c.arc(0, 0, s * 0.6, 0, TAU); c.fill(); } });
    },
    sakura(c, W, H, t, u) {
      particles(c, W, H, t, 34, (i) => { c.rotate(TAU * loop(t, 1, rnd(i, 5))); c.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(TAU * loop(t, 1, rnd(i, 6))))); const s = (7 + rnd(i, 7) * 7) * u; const g = c.createLinearGradient(0, -s, 0, s); g.addColorStop(0, '#ffe3ee'); g.addColorStop(1, '#ff9fc0'); c.fillStyle = g; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.1, s * 0.2, -s * 0.7, -s, -s * 0.12, -s * 0.85); c.lineTo(0, -s * 0.6); c.lineTo(s * 0.12, -s * 0.85); c.bezierCurveTo(s * 0.7, -s, s * 1.1, s * 0.2, 0, s); c.fill(); });
    },
    leaves(c, W, H, t, u) {
      const col = ['#c8501e', '#e08a1e', '#a93a1a', '#d9b23a'];
      particles(c, W, H, t, 26, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); const s = (11 + rnd(i, 7) * 9) * u; c.fillStyle = col[i % 4]; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.8, -s * 0.2, 0, s); c.quadraticCurveTo(-s * 0.8, -s * 0.2, 0, -s); c.fill(); c.strokeStyle = 'rgba(70,25,5,0.6)'; c.lineWidth = u; c.beginPath(); c.moveTo(0, -s * 0.8); c.lineTo(0, s * 1.3); c.stroke(); });
    },
    firefly(c, W, H, t, u) {
      for (let i = 0; i < 26; i++) { const x = (rnd(i, 1) + 0.06 * Math.sin(TAU * loop(t, 1, rnd(i, 2)))) * W; const y = (rnd(i, 3) + 0.05 * Math.cos(TAU * loop(t, 1 + (i % 2), rnd(i, 4)))) * H; const a = Math.pow(0.5 + 0.5 * Math.sin(TAU * loop(t, 1 + (i % 3), rnd(i, 5))), 2); c.globalAlpha = a; glow(c, x, y, (16 + rnd(i, 6) * 14) * u, ['#fbffc8', 'rgba(214,255,90,0.55)', 'rgba(150,230,40,0)']); }
      c.globalAlpha = 1;
    },
    bubbles(c, W, H, t, u) {
      particles(c, W, H, t, 24, (i) => { const r = (9 + rnd(i, 7) * 22) * u; const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.75, 'rgba(170,220,255,0.12)'); g.addColorStop(0.92, 'rgba(255,170,240,0.4)'); g.addColorStop(1, 'rgba(180,255,250,0.75)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(-r * 0.4, -r * 0.45, r * 0.2, r * 0.11, -0.7, 0, TAU); c.fill(); }, true);
    },
    hearts(c, W, H, t, u) {
      const col = ['#ff3b6b', '#ff7aa2', '#ff1f4f', '#ffb3c8'];
      particles(c, W, H, t, 24, (i, q) => { c.globalAlpha = Math.min(1, (1 - q) * 3); c.rotate(0.35 * Math.sin(TAU * loop(t, 2, rnd(i, 5)))); c.fillStyle = col[i % 4]; heart(c, (8 + rnd(i, 7) * 13) * u); c.fill(); }, true);
    },
    embers(c, W, H, t, u) {
      const g = c.createLinearGradient(0, H, 0, H * 0.6); g.addColorStop(0, 'rgba(255,90,20,0.4)'); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(0, H * 0.6, W, H * 0.4);
      particles(c, W, H, t, 70, (i, q) => { c.globalAlpha = Math.max(0, 1 - q * 1.15); glow(c, 0, 0, (3 + rnd(i, 7) * 6) * u, ['#fff3c4', '#ff9a2e', 'rgba(255,60,0,0)']); }, true);
    },
    leak(c, W, H, t) {
      const a = TAU * loop(t, 1);
      const D = Math.max(W, H);
      glow(c, W * (0.05 + 0.12 * Math.sin(a)), H * (0.3 + 0.25 * Math.cos(a)), D * 0.55, ['rgba(255,150,50,0.8)', 'rgba(255,80,40,0.38)', 'rgba(255,40,60,0)']);
      glow(c, W * (1.02 - 0.1 * Math.cos(a)), H * (0.75 + 0.15 * Math.sin(a)), D * 0.42, ['rgba(255,215,110,0.65)', 'rgba(255,90,120,0.28)', 'rgba(255,60,140,0)']);
    },
    meteor(c, W, H, t, u) {
      for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${(0.25 + 0.6 * Math.abs(Math.sin(TAU * loop(t, 1, rnd(i, 3))))).toFixed(2)})`; c.beginPath(); c.arc(rnd(i, 1) * W, rnd(i, 2) * H * 0.7, (0.6 + rnd(i, 4)) * u, 0, TAU); c.fill(); }
      for (let i = 0; i < 6; i++) { const q = loop(t, 1, i / 6) * 3; if (q > 1) continue; const x = W * (1.15 - q * 1.3) + (rnd(i, 5) - 0.3) * W * 0.6; const y = H * (0.02 + rnd(i, 6) * 0.35) + q * H * 0.32; const len = 130 * u; const g = c.createLinearGradient(x, y, x + len, y - len * 0.62); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(140,190,255,0)'); c.strokeStyle = g; c.lineWidth = 2.6 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y - len * 0.62); c.stroke(); glow(c, x, y, 9 * u, ['#ffffff', 'rgba(170,210,255,0)']); }
    },
    scratch(c, W, H, t, u) {
      const f = Math.floor(t * 12);
      c.fillStyle = `rgba(20,12,4,${(0.05 + rnd(f, 9) * 0.12).toFixed(3)})`; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 5; i++) { if (rnd(f, i) < 0.45) continue; const x = rnd(Math.floor(f / 3), i + 20) * W; c.strokeStyle = i % 2 ? 'rgba(255,250,230,0.55)' : 'rgba(15,10,5,0.5)'; c.lineWidth = (0.6 + rnd(i, 4)) * u; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (rnd(f, i + 40) - 0.5) * 8 * u, H); c.stroke(); }
      for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 ? 'rgba(12,8,4,0.7)' : 'rgba(255,250,235,0.75)'; c.beginPath(); c.ellipse(rnd(f, i + 60) * W, rnd(f, i + 90) * H, (0.6 + rnd(f, i + 120) * 2.4) * u, (0.5 + rnd(f, i + 150) * 1.3) * u, rnd(f, i) * 3, 0, TAU); c.fill(); }
      const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.55); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,10,0,0.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    },
    viewfinder(c, W, H, t, u) {
      c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 2 * u; const m = 22 * u; const l = 34 * u;
      for (const [x, y, a, b] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { c.beginPath(); c.moveTo(x + a * l, y); c.lineTo(x, y); c.lineTo(x, y + b * l); c.stroke(); }
      c.beginPath(); c.moveTo(W / 2 - 13 * u, H / 2); c.lineTo(W / 2 + 13 * u, H / 2); c.moveTo(W / 2, H / 2 - 13 * u); c.lineTo(W / 2, H / 2 + 13 * u); c.stroke();
      c.font = `700 ${15 * u}px sans-serif`; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText('REC', m + 27 * u, m + 21 * u);
      if (t % 1 < 0.6) { c.fillStyle = '#ff2d2d'; c.beginPath(); c.arc(m + 16 * u, m + 20.5 * u, 6 * u, 0, TAU); c.fill(); }
      const bx = W - m - 48 * u; c.lineWidth = 1.6 * u; c.strokeRect(bx, m + 13 * u, 30 * u, 15 * u); c.fillStyle = '#fff'; c.fillRect(bx + 30 * u, m + 17.5 * u, 3 * u, 6 * u); for (let i = 0; i < 3; i++) c.fillRect(bx + (3 + i * 9) * u, m + 16 * u, 6.5 * u, 9 * u);
    },
    film35(c, W, H, t, u) {
      const b = 34 * u; c.fillStyle = '#0b0a09'; c.fillRect(0, 0, b, H); c.fillRect(W - b, 0, b, H);
      const n = Math.max(4, Math.round(H / (38 * u))); const s = H / n; c.fillStyle = '#efe6d2';
      for (let i = -1; i <= n; i++) { const y = (i + loop(t, 4)) * s + s * 0.24; for (const x of [b * 0.25, W - b * 0.75]) { c.beginPath(); c.roundRect(x, y, b * 0.5, s * 0.52, 3 * u); c.fill(); } }
      c.fillStyle = 'rgba(255,190,90,0.9)'; c.fillRect(b, 0, 1.5 * u, H); c.fillRect(W - b - 1.5 * u, 0, 1.5 * u, H);
    },
    polaroid(c, W, H, t, u) {
      const m = 20 * u; const b = Math.max(74 * u, H * 0.13); c.fillStyle = '#f7f4ec'; c.beginPath(); c.rect(0, 0, W, H); c.roundRect(m, m, W - m * 2, H - m - b, 3 * u); c.fill('evenodd');
      c.strokeStyle = 'rgba(60,50,40,0.3)'; c.lineWidth = 1.5 * u; c.beginPath(); c.roundRect(m, m, W - m * 2, H - m - b, 3 * u); c.stroke();
    },
    neonframe(c, W, H, t, u) {
      const m = 15 * u; const per = 2 * (W + H - 4 * m); c.lineJoin = 'round';
      for (const [w, a] of [[15, 0.14], [9, 0.25], [4.5, 0.9], [1.6, 1]]) { const g = c.createConicGradient(TAU * loop(t, 1), W / 2, H / 2); ['#ff2fd0', '#5b5bff', '#13e6ff', '#7dff6a', '#ffe14d', '#ff2fd0'].forEach((x, i) => g.addColorStop(i / 5, x)); c.globalAlpha = a; c.strokeStyle = w < 2 ? '#fff' : g; c.lineWidth = w * u; c.strokeRect(m, m, W - 2 * m, H - 2 * m); }
      c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 5 * u; c.lineCap = 'round'; c.setLineDash([per * 0.07, per * 0.43]); c.lineDashOffset = -per * 0.5 * loop(t, 2); c.strokeRect(m, m, W - 2 * m, H - 2 * m); c.setLineDash([]);
    },
    rays(c, W, H, t) {
      const R = Math.hypot(W, H) * 1.2; c.save(); c.translate(-W * 0.1, -H * 0.08);
      for (let i = 0; i < 9; i++) { const a = 0.35 + i * 0.13 + 0.03 * Math.sin(TAU * loop(t, 1, i / 9)); const w = 0.025 + rnd(i, 2) * 0.04; const g = c.createRadialGradient(0, 0, 0, 0, 0, R); const o = 0.3 + 0.22 * Math.sin(TAU * loop(t, 1 + (i % 2), rnd(i, 1))); g.addColorStop(0, `rgba(255,240,190,${o.toFixed(3)})`); g.addColorStop(1, 'rgba(255,225,150,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a - w, a + w); c.fill(); }
      glow(c, 0, 0, R * 0.35, ['rgba(255,246,210,0.7)', 'rgba(255,220,140,0)']); c.restore();
    },
    firework(c, W, H, t, u) {
      const col = ['#ffd166', '#ff5d8f', '#6be7ff', '#b8ff6b', '#c79bff'];
      for (let i = 0; i < 5; i++) { const q = loop(t, 1, i / 5) * 2.2; if (q > 1) continue; const x = (0.18 + rnd(i, 1) * 0.64) * W; const y = (0.12 + rnd(i, 2) * 0.33) * H; const k = 1 - Math.pow(1 - q, 3); c.globalAlpha = Math.pow(1 - q, 0.8); for (let j = 0; j < 34; j++) { const a = (j / 34) * TAU; const r = (60 + 55 * rnd(j, i)) * u * k; const px = x + Math.cos(a) * r; const py = y + Math.sin(a) * r + 38 * u * q * q; c.strokeStyle = col[(i + (j % 2)) % 5]; c.lineWidth = 3 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, py); c.lineTo(px - Math.cos(a) * 15 * u * (1 - q), py - Math.sin(a) * 15 * u * (1 - q)); c.stroke(); } glow(c, x, y, 34 * u * Math.max(0, 1 - q * 2.5), ['#fff', 'rgba(255,255,255,0)']); }
      c.globalAlpha = 1;
    },
    lightning(c, W, H, t, u) {
      c.fillStyle = 'rgba(8,14,40,0.34)'; c.fillRect(0, 0, W, H);
      [0.4, 1.7, 2.9].forEach((at, i) => { const d = t - at; if (d < 0 || d > 0.5) return; const a = d < 0.07 ? 1 : (d < 0.12 ? 0.25 : Math.max(0, 1 - (d - 0.12) / 0.38)); c.fillStyle = `rgba(200,215,255,${(a * 0.55).toFixed(3)})`; c.fillRect(0, 0, W, H); let x = (0.25 + rnd(i, 1) * 0.5) * W; c.beginPath(); c.moveTo(x, 0); for (let k = 1; k <= 11; k++) { x += (rnd(k, i + 5) - 0.5) * 62 * u; c.lineTo(x, (k / 11) * H * 0.62); } c.lineJoin = 'round'; for (const [w, o] of [[14, 0.2], [6, 0.5], [2.4, 1]]) { c.globalAlpha = a * o; c.strokeStyle = w < 3 ? '#fff' : '#9db8ff'; c.lineWidth = w * u; c.stroke(); } c.globalAlpha = 1; });
    },
    disco(c, W, H, t) {
      const col = ['255,40,120', '50,120,255', '40,255,170', '255,190,40', '190,70,255'];
      for (let i = 0; i < 5; i++) { const x = (i + 0.5) * W / 5; const a = Math.PI / 2 + 0.55 * Math.sin(TAU * loop(t, 1 + (i % 2), i / 5)); const R = H * 1.1; const g = c.createRadialGradient(x, -H * 0.03, 0, x, -H * 0.03, R); g.addColorStop(0, `rgba(${col[i]},0.75)`); g.addColorStop(1, `rgba(${col[i]},0.03)`); c.fillStyle = g; c.beginPath(); c.moveTo(x, -H * 0.03); c.arc(x, -H * 0.03, R, a - 0.13, a + 0.13); c.fill(); }
    },
    crt(c, W, H, t, u) {
      c.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = 0; y < H; y += 4 * u) c.fillRect(0, y, W, 1.7 * u);
      const y = loop(t, 1) * H * 1.3 - H * 0.15; const g = c.createLinearGradient(0, y - H * 0.13, 0, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.28)'); c.fillStyle = g; c.fillRect(0, y - H * 0.13, W, H * 0.13);
    },
    notes(c, W, H, t, u) {
      const col = ['#ffffff', '#ffd23f', '#7ce7ff', '#ff8fc2'];
      particles(c, W, H, t, 18, (i, q) => { c.globalAlpha = Math.min(1, (1 - q) * 3); c.rotate(0.3 * Math.sin(TAU * loop(t, 2, rnd(i, 5)))); const s = (7 + rnd(i, 7) * 6) * u; c.fillStyle = c.strokeStyle = col[i % 4]; c.lineWidth = s * 0.28; const head = (x) => { c.beginPath(); c.ellipse(x, 0, s * 0.72, s * 0.52, -0.35, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x + s * 0.6, -s * 0.1); c.lineTo(x + s * 0.6, -s * 2.7); c.stroke(); }; head(0); if (i % 2) { head(s * 2); c.lineWidth = s * 0.55; c.beginPath(); c.moveTo(s * 0.46, -s * 2.6); c.lineTo(s * 2.74, -s * 2.6); c.stroke(); } else { c.beginPath(); c.moveTo(s * 0.6, -s * 2.7); c.quadraticCurveTo(s * 1.7, -s * 1.9, s * 1.1, -s * 1.1); c.stroke(); } }, true);
    },
    fog(c, W, H, t) {
      const D = Math.max(W, H);
      for (let i = 0; i < 16; i++) { const x = (loop(t, i % 2 ? 1 : -1, rnd(i, 1)) * 1.8 - 0.4) * W; const y = (0.15 + rnd(i, 2) * 0.85) * H; const a = 0.16 + 0.22 * (y / H); const edge = Math.min(1, 3 * Math.min((x / W + 0.4) / 1.8, 1 - (x / W + 0.4) / 1.8)); c.globalAlpha = Math.max(0, edge); glow(c, x, y, D * (0.2 + rnd(i, 3) * 0.16), [`rgba(236,242,250,${a.toFixed(3)})`, `rgba(226,234,246,${(a * 0.6).toFixed(3)})`, 'rgba(220,230,245,0)']); }
      c.globalAlpha = 1;
    },
    laser(c, W, H, t, u) {
      const col = ['0,255,120', '255,30,90', '60,140,255'];
      for (let i = 0; i < 12; i++) { const side = i % 2; const a = (side ? Math.PI : 0) + (side ? 1 : -1) * (0.15 + 0.5 * (0.5 + 0.5 * Math.sin(TAU * loop(t, 1 + (i % 3), i / 12)))) + (i % 4) * 0.09 * (side ? 1 : -1); const x = side ? W : 0; const L = Math.hypot(W, H) * 1.2; for (const [w, o] of [[7, 0.18], [2, 0.9]]) { c.strokeStyle = `rgba(${col[i % 3]},${o})`; c.lineWidth = w * u; c.beginPath(); c.moveTo(x, H); c.lineTo(x + Math.cos(a) * L, H + Math.sin(a) * L); c.stroke(); } }
    },
    feather(c, W, H, t, u) {
      particles(c, W, H, t, 16, (i) => { c.rotate(0.9 * Math.sin(TAU * loop(t, 1, rnd(i, 5))) + rnd(i, 6) * TAU); const s = (16 + rnd(i, 7) * 14) * u; const g = c.createLinearGradient(0, -s, 0, s); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(214,224,240,0.7)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(s * 0.55, -s * 0.5, s * 0.42, s * 0.5, 0, s * 0.8); c.bezierCurveTo(-s * 0.42, s * 0.5, -s * 0.55, -s * 0.5, 0, -s); c.fill(); c.strokeStyle = 'rgba(130,145,170,0.75)'; c.lineWidth = 0.9 * u; c.beginPath(); c.moveTo(0, -s * 0.9); c.lineTo(0, s * 1.2); for (let j = -3; j < 4; j++) { c.moveTo(0, j * s * 0.2); c.lineTo((j % 2 ? 1 : -1) * s * 0.3, j * s * 0.2 - s * 0.16); } c.stroke(); });
    },
    butterfly(c, W, H, t, u) {
      const col = [['#ff9a3c', '#7a2c05'], ['#5ab8ff', '#0b2f6b'], ['#ffd84d', '#6b4b00'], ['#ff7ac0', '#6b0f3f']];
      for (let i = 0; i < 9; i++) { const q = TAU * loop(t, 1, rnd(i, 1)); const x = (0.12 + rnd(i, 2) * 0.76) * W + Math.sin(q) * W * 0.12; const y = (0.1 + rnd(i, 3) * 0.8) * H + Math.sin(q * 2) * H * 0.05; const s = (11 + rnd(i, 4) * 10) * u; const f = 0.25 + 0.75 * Math.abs(Math.cos(TAU * loop(t, 8 + (i % 3), rnd(i, 5)))); c.save(); c.translate(x, y); c.rotate(0.5 * Math.cos(q)); for (const d of [-1, 1]) { c.save(); c.scale(d * f, 1); c.fillStyle = col[i % 4][0]; c.strokeStyle = col[i % 4][1]; c.lineWidth = s * 0.12; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 0.3, -s * 1.3, s * 1.5, -s * 1.1, s * 1.1, -s * 0.15); c.bezierCurveTo(s * 1.2, s * 0.9, s * 0.3, s * 0.9, 0, 0); c.fill(); c.stroke(); c.restore(); } c.fillStyle = '#20140c'; c.beginPath(); c.ellipse(0, 0, s * 0.11, s * 0.55, 0, 0, TAU); c.fill(); c.restore(); }
    },
    lantern(c, W, H, t, u) {
      for (let i = 0; i < 18; i++) { const z = 0.35 + rnd(i, 1) * 0.65; const q = loop(t, 1, rnd(i, 2)); const x = (rnd(i, 3) + 0.03 * Math.sin(TAU * (q + rnd(i, 4)))) * W; const y = (1.12 - q * 1.25) * H; const s = 24 * z * u; glow(c, x, y, s * 2.4, [`rgba(255,170,60,${(0.5 * z).toFixed(3)})`, 'rgba(255,130,30,0)']); const g = c.createLinearGradient(0, y - s, 0, y + s); g.addColorStop(0, '#d9541a'); g.addColorStop(0.6, '#ff9d2e'); g.addColorStop(1, '#fff0b0'); c.globalAlpha = 0.5 + z * 0.5; c.fillStyle = g; c.beginPath(); c.moveTo(x - s * 0.5, y + s * 0.75); c.bezierCurveTo(x - s * 0.95, y - s * 0.3, x - s * 0.7, y - s, x, y - s); c.bezierCurveTo(x + s * 0.7, y - s, x + s * 0.95, y - s * 0.3, x + s * 0.5, y + s * 0.75); c.closePath(); c.fill(); c.globalAlpha = 1; }
    },
    droplets(c, W, H, t, u) {
      for (let i = 0; i < 80; i++) { const run = i % 9 === 0; const r = (run ? 8 : 2.4 + rnd(i, 3) * 6) * u; const x = rnd(i, 1) * W; const q = run ? loop(t, 1, rnd(i, 4)) : 0; const y = run ? (q * 1.3 - 0.15) * H : rnd(i, 2) * H; if (run) { const g = c.createLinearGradient(0, y - H * 0.2, 0, y); g.addColorStop(0, 'rgba(230,242,255,0)'); g.addColorStop(1, 'rgba(230,242,255,0.38)'); c.fillStyle = g; c.fillRect(x - r * 0.55, y - H * 0.2, r * 1.1, H * 0.2); } const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(210,228,245,0.3)'); g.addColorStop(1, 'rgba(20,40,70,0.5)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 0.88, r * (run ? 1.3 : 1.05), 0, 0, TAU); c.fill(); }
    },
    paparazzi(c, W, H, t, u) {
      for (let i = 0; i < 36; i++) { const at = rnd(i, 1) * 3.6; const d = t - at; if (d < 0 || d > 0.3) continue; const a = d < 0.05 ? 1 : 1 - (d - 0.05) / 0.25; const x = rnd(i, 2) * W; const y = (0.05 + rnd(i, 3) * 0.9) * H; const s = (50 + rnd(i, 4) * 60) * u; c.globalAlpha = a; glow(c, x, y, s, ['#ffffff', 'rgba(225,236,255,0.55)', 'rgba(200,220,255,0)']); c.save(); c.translate(x, y); c.fillStyle = '#fff'; star(c, 4, s * 1.25 * a, s * 0.05); c.fill(); c.restore(); if (i % 7 === 0) { c.globalAlpha = a * 0.28; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); } }
      c.globalAlpha = 1;
    },
    rain(c, W, H, t, u) {
      c.lineCap = 'round'; for (let i = 0; i < 90; i++) { const q = loop(t, 5 + (i % 3), rnd(i, 1)); const x = rnd(i, 2) * W * 1.1; const y = (-0.1 + q * 1.2) * H; const l = (16 + rnd(i, 3) * 16) * u; c.strokeStyle = `rgba(205,228,255,${(0.25 + rnd(i, 4) * 0.4).toFixed(2)})`; c.lineWidth = (0.8 + rnd(i, 5)) * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.22, y + l); c.stroke(); }
    },
    snow(c, W, H, t, u) { particles(c, W, H, t, 70, (i) => { c.globalAlpha = 0.5 + rnd(i, 8) * 0.5; glow(c, 0, 0, (2.5 + rnd(i, 7) * 5) * u, ['#fff', 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)']); }); },
    gold(c, W, H, t, u) { for (let i = 0; i < 40; i++) { c.globalAlpha = 0.15 + 0.6 * Math.pow(Math.sin(Math.PI * loop(t, 1, rnd(i, 5))), 2); glow(c, rnd(i, 1) * W, (1.05 - loop(t, 1, rnd(i, 2)) * 1.1) * H, (4 + rnd(i, 3) * 16) * u, ['#fff0b8', 'rgba(255,196,70,0.6)', 'rgba(255,170,40,0)']); } c.globalAlpha = 1; },
    sparkle(c, W, H, t, u) { for (let i = 0; i < 30; i++) { const k = Math.pow(Math.max(0, Math.sin(TAU * loop(t, 1 + (i % 3), rnd(i, 3)))), 2); if (k < 0.02) continue; c.save(); c.translate(rnd(i, 1) * W, rnd(i, 2) * H); c.globalAlpha = k; c.fillStyle = '#fffbe6'; star(c, 4, (6 + rnd(i, 4) * 12) * u * k, 1.4 * u); c.fill(); c.restore(); } },
    sun(c, W, H, t) { const k = 0.9 + 0.1 * Math.sin(TAU * loop(t, 1)); glow(c, W * 0.85, H * 0.1, Math.max(W, H) * 0.5 * k, ['rgba(255,250,220,0.85)', 'rgba(255,205,110,0.32)', 'rgba(255,170,60,0)']); [[0.6, 0.3, 0.05], [0.45, 0.45, 0.03], [0.25, 0.65, 0.08]].forEach(([x, y, r]) => glow(c, W * x, H * y, Math.max(W, H) * r, ['rgba(255,220,150,0.28)', 'rgba(255,200,120,0.2)', 'rgba(255,200,120,0)'])); }
  };
  let ownCanvas = null;
  function drawOverlay(name, c, W, H, t) {
    if (!OVERLAYS[name]) return;
    // Mẫu có khoét lỗ phải vẽ trên khung riêng để không khoét luôn vào hình bên dưới
    if (OVERLAYS[name].own && !c._own) {
      ownCanvas = ownCanvas || document.createElement('canvas');
      ownCanvas.width = W; ownCanvas.height = H;
      const o = ownCanvas.getContext('2d');
      o._own = true;
      drawOverlay(name, o, W, H, t);
      c.drawImage(ownCanvas, 0, 0);
      return;
    }
    c.save();
    // Cộng một chút để mốc khung không rơi về phía dưới do sai số số thực
    OVERLAYS[name](c, W, H, fract((t + 1e-5) / LOOP) * LOOP, Math.min(W, H) / 360);
    c.restore();
  }

  // ===== CHUYỂN TIẾP =====
  // mask: phần trắng là nơi cảnh mới lộ ra. over: lớp vẽ trên cùng. cut: mốc đổi cảnh. a/b: chuyển động cảnh cũ/mới. top: cảnh cũ nằm trên
  const IO = '(p*p*(3-2*p))';
  const OUT = '(1-pow(1-p,3))';
  const IN = 'pow(p,3)';
  const H1 = 'min(1,p*2)';
  const H2 = 'max(0,p*2-1)';
  const solid = (c, W, H, a) => { c.fillStyle = `rgba(255,255,255,${clamp01(a).toFixed(4)})`; c.fillRect(0, 0, W, H); };
  const iris = (shape) => (c, W, H, p) => { c.fillStyle = '#fff'; if (p > 0.985) { c.fillRect(0, 0, W, H); return; } c.translate(W / 2, H / 2); shape(c, Math.hypot(W, H) * p * p * (3 - 2 * p)); c.fill(); };
  const cells = (cols, fn) => (c, W, H, p) => { const s = W / cols; const rows = Math.ceil(H / s); c.fillStyle = '#fff'; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) fn(c, x, y, s, p, cols, rows); };
  const edgeWipe = (edge) => (c, W, H, p) => { const y0 = H * (1.15 - 1.3 * p); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 60; i++) c.lineTo((i / 60) * W, y0 + edge(i / 60, p) * H); c.lineTo(W, H); c.fill(); };
  const torn = (k) => 0.018 * Math.sin(k * 41) + 0.012 * Math.sin(k * 97 + 1) + 0.008 * (rnd(Math.floor(k * 60), 1) - 0.5) * 2;
  const T = (id, name, tr, group) => ({ id: `t2_${id}`, group, name, kind: 'pack', xfade: '', tr });
  const VIDEO_TRANSITIONS = [
    T('star', 'Mở ngôi sao', { mask: iris((c, r) => star(c, 5, r * 1.35, r * 0.58)) }),
    T('heart', 'Mở trái tim', { mask: iris((c, r) => heart(c, r * 1.15)) }),
    T('diamond', 'Mở hình thoi', { mask: iris((c, r) => star(c, 2, r * 1.05, r * 0.742)) }),
    T('hex', 'Mở lục giác', { mask: iris((c, r) => { c.rotate(0.26); star(c, 3, r * 0.66, r * 0.66, 0); }) }),
    T('cross', 'Mở chữ thập', { mask: (c, W, H, p) => { const k = smooth(0, 1, p); c.fillStyle = '#fff'; c.fillRect(W / 2 - (W * k) / 2, 0, W * k, H); c.fillRect(0, H / 2 - (H * k) / 2, W, H * k); } }),
    T('blind_h', 'Rèm ngang', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; for (let i = 0; i < 10; i++) c.fillRect(0, (i * H) / 10, W, (H / 10) * p + (p >= 1 ? 1 : 0)); } }),
    T('blind_v', 'Rèm dọc so le', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const k = smooth(i * 0.07, 0.5 + i * 0.07, p); c.fillRect((i * W) / 8, i % 2 ? H * (1 - k) : 0, W / 8 + 0.6, H * k); } } }),
    T('blind_d', 'Rèm chéo', { mask: (c, W, H, p) => { const D = W + H; c.fillStyle = '#fff'; c.translate(W / 2, H / 2); c.rotate(-0.7); for (let i = 0; i < 14; i++) c.fillRect(-D, -D / 2 + (i * D) / 14, D * 2, (D / 14) * p + (p >= 1 ? 1 : 0)); } }),
    T('checker', 'Bàn cờ', { mask: cells(6, (c, x, y, s, p) => { const k = (x + y) % 2 ? smooth(0.4, 1, p) : smooth(0, 0.6, p); c.fillRect(x * s, y * s, s * k + 0.5 * k, s + 0.5); }) }),
    T('tiles', 'Ô vuông ngẫu nhiên', { mask: cells(9, (c, x, y, s, p) => { if (rnd(x + y * 31, 2) < p * 1.02) c.fillRect(x * s, y * s, s + 0.6, s + 0.6); }) }),
    T('dots', 'Chấm bi nở', { mask: cells(9, (c, x, y, s, p) => { c.beginPath(); c.arc((x + 0.5) * s, (y + 0.5) * s, s * 0.74 * p, 0, TAU); c.fill(); }) }),
    T('honey', 'Tổ ong', { mask: cells(7, (c, x, y, s, p, cols, rows) => { const k = smooth(0, 0.42, p - 0.58 * Math.hypot(x / cols - 0.5, y / rows - 0.5) * 1.4); if (!k) return; c.save(); c.translate((x + (y % 2 ? 0.5 : 0) + 0.2) * s, (y + 0.5) * s); c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(s * 0.82 * k * Math.cos(Math.PI / 6 + (i * TAU) / 6), s * 0.82 * k * Math.sin(Math.PI / 6 + (i * TAU) / 6)); c.fill(); c.restore(); if (p >= 1) c.fillRect(x * s, y * s, s + 1, s + 1); }) }),
    T('shards', 'Mảnh vỡ', { mask: cells(5, (c, x, y, s, p) => { for (let j = 0; j < 2; j++) { const k = smooth(0, 0.35, p - rnd(x + y * 17, j + 3) * 0.65); if (!k) continue; const pts = j ? [[1, 1], [0, 1], [1, 0]] : [[0, 0], [1, 0], [0, 1]]; const g = [(pts[0][0] + pts[1][0] + pts[2][0]) / 3, (pts[0][1] + pts[1][1] + pts[2][1]) / 3]; c.beginPath(); pts.forEach(([a, b]) => c.lineTo((x + g[0] + (a - g[0]) * k * 1.03) * s, (y + g[1] + (b - g[1]) * k * 1.03) * s)); c.fill(); } }) }),
    T('brush', 'Nét cọ', { mask: (c, W, H, p) => { const n = 6; c.lineCap = 'round'; c.strokeStyle = '#fff'; for (let i = 0; i < n; i++) { const k = clamp01(p * 1.7 - i * 0.14); if (!k) continue; const y = ((i + 0.5) * H) / n; const d = i % 2 ? -1 : 1; for (let j = 0; j < 7; j++) { c.lineWidth = (H / n) * 0.34; const o = (j / 6 - 0.5) * (H / n) * 0.95; const e = W * 1.5 * k - rnd(i * 7 + j, 2) * W * 0.22; if (e <= 0) continue; c.beginPath(); c.moveTo(d > 0 ? -W * 0.2 : W * 1.2, y + o + H * 0.02); c.lineTo(d > 0 ? -W * 0.2 + e : W * 1.2 - e, y + o - H * 0.02); c.stroke(); } } } }),
    T('ink', 'Mực loang', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; const D = Math.hypot(W, H); for (let i = 0; i < 9; i++) { const k = smooth(0, 0.75, p - rnd(i, 1) * 0.25); if (!k) continue; const cx = (0.12 + rnd(i, 2) * 0.76) * W; const cy = (0.08 + rnd(i, 3) * 0.84) * H; c.beginPath(); for (let j = 0; j <= 60; j++) { const a = (j / 60) * TAU; const r = D * 0.44 * k * (1 + 0.13 * Math.sin(a * 5 + i) + 0.07 * Math.sin(a * 11 + i * 2)); c.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } c.fill(); } if (p > 0.97) c.fillRect(0, 0, W, H); } }),
    T('torn', 'Xé giấy', { mask: edgeWipe((k) => torn(k)), over: (c, W, H, p) => { const y0 = H * (1.15 - 1.3 * p); c.fillStyle = '#f6f2e9'; c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = W * 0.03; c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo((i / 60) * W, y0 + torn(i / 60) * H); for (let i = 60; i >= 0; i--) c.lineTo((i / 60) * W, y0 + torn(i / 60) * H - H * (0.022 + 0.012 * Math.sin(i * 1.7) + 0.008 * rnd(i, 5))); c.fill(); } }),
    T('wave', 'Sóng cuộn', { mask: edgeWipe((k, p) => 0.05 * Math.sin(k * 7 + p * 9)), over: (c, W, H, p) => { for (let j = 0; j < 2; j++) { const y0 = H * (1.15 - 1.3 * p) - H * 0.03 * j; c.strokeStyle = j ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.95)'; c.lineWidth = H * (j ? 0.009 : 0.014); c.beginPath(); for (let i = 0; i <= 60; i++) c.lineTo((i / 60) * W, y0 + 0.05 * Math.sin((i / 60) * 7 + p * 9) * H); c.stroke(); } } }),
    T('zigzag', 'Răng cưa', { mask: edgeWipe((k) => 0.1 * Math.abs(fract(k * 5) * 2 - 1)) }),
    T('spiral', 'Xoắn ốc', { mask: (c, W, H, p) => { const D = Math.hypot(W, H) / 2; c.translate(W / 2, H / 2); c.strokeStyle = '#fff'; c.lineWidth = (D / 5) * (0.5 + 0.62 * p * p); c.beginPath(); const n = Math.floor(320 * Math.min(1, p * 1.35)); for (let i = 0; i <= n; i++) { const a = (i / 320) * TAU * 5.6; const r = (a / TAU) * (D / 5); c.lineTo(r * Math.cos(a), r * Math.sin(a)); } if (n) c.stroke(); if (p > 0.985) { c.fillStyle = '#fff'; c.fillRect(-W, -H, W * 2, H * 2); } } }),
    T('fan', 'Quạt xòe', { mask: (c, W, H, p) => { const R = Math.hypot(W, H); c.fillStyle = '#fff'; c.translate(W / 2, H / 2); for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a, a + (TAU / 8) * p + (p >= 1 ? 0.01 : 0)); c.fill(); } } }),
    T('wiper', 'Cần gạt nước', { mask: (c, W, H, p) => { const R = Math.hypot(W, H) * 1.1; c.fillStyle = '#fff'; c.translate(W / 2, H * 1.02); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, Math.PI, Math.PI * (1 + smooth(0, 1, p) * 1.001)); c.fill(); if (p >= 1) c.fillRect(-W, -H * 2, W * 2, H * 3); }, over: (c, W, H, p) => { c.translate(W / 2, H * 1.02); c.rotate(Math.PI * smooth(0, 1, p) - Math.PI / 2); c.fillStyle = 'rgba(15,15,18,0.92)'; c.fillRect(-W * 0.012, -Math.hypot(W, H), W * 0.024, Math.hypot(W, H)); } }),
    T('barn', 'Cửa mở có viền sáng', { mask: (c, W, H, p) => { const k = smooth(0, 1, p) * W; c.fillStyle = '#fff'; c.fillRect(W / 2 - k / 2, 0, k, H); }, over: (c, W, H, p) => { const k = smooth(0, 1, p) * W; const w = W * 0.05; for (const d of [-1, 1]) { const x = W / 2 + (d * k) / 2; const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(255,240,190,0)'); g.addColorStop(0.5, 'rgba(255,250,225,0.95)'); g.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = g; c.fillRect(x - w, 0, w * 2, H); } } }),
    T('equalizer', 'Cột nhạc dâng', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { const k = clamp01(p * 1.5 - rnd(i, 4) * 0.5 + 0.12 * Math.sin(p * 22 + i * 2) * Math.sin(p * Math.PI)); c.fillRect((i * W) / 12, H * (1 - k), W / 12 + 0.6, H * k + 1); } } }),
    T('streaks', 'Vệt rơi', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { const k = smooth(0, 0.55, p - rnd(i, 6) * 0.45); c.beginPath(); c.roundRect((i * W) / 46, -H * 0.1, W / 46 + 0.7, H * 1.2 * k, W / 92); c.fill(); } } }),
    T('bubbles', 'Bong bóng lấp đầy', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { const k = smooth(0, 0.4, p - (1 - rnd(i, 2)) * 0.6); if (k) { c.beginPath(); c.arc(rnd(i, 1) * W, rnd(i, 2) * H, W * (0.1 + rnd(i, 3) * 0.18) * k * 1.3, 0, TAU); c.fill(); } } if (p > 0.96) c.fillRect(0, 0, W, H); } }),
    T('cloud', 'Mây kéo qua', { mask: (c, W, H, p) => { const x = W * (1.35 - 1.7 * p); c.fillStyle = '#fff'; c.fillRect(x, 0, W * 3, H); for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x, ((i + 0.5) / 9) * H, H * (0.07 + 0.04 * rnd(i, 1)), 0, TAU); c.fill(); } }, over: (c, W, H, p) => { const x = W * (1.35 - 1.7 * p); for (let i = 0; i < 20; i++) { const cx = x + (rnd(i, 5) - 0.6) * W * 0.32; const cy = ((i + 0.5) / 20) * H; const r = H * (0.09 + 0.05 * rnd(i, 2)); glow(c, cx, cy, r, ['rgba(255,255,255,0.98)', 'rgba(244,248,255,0.85)', 'rgba(255,255,255,0)']); } } }),
    T('scribble', 'Tô nguệch ngoạc', { mask: (c, W, H, p) => { const n = 13; c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = (H / n) * 1.75; const total = n * p * 1.04; c.beginPath(); c.moveTo(-W * 0.1, -H * 0.02); for (let i = 0; i < n; i++) { const k = clamp01(total - i); if (!k) break; const x0 = i % 2 ? W * 1.1 : -W * 0.1; const x1 = i % 2 ? -W * 0.1 : W * 1.1; c.lineTo(x0 + (x1 - x0) * k, ((i + k) / n) * H * 1.04); } if (p > 0) c.stroke(); } }),
    T('stairs', 'Bậc thang', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; const n = 9; for (let i = 0; i < n; i++) { const k = smooth(0, 0.45, p - (i / n) * 0.55); c.fillRect(0, (i * H) / n, W * k, H / n + 0.6); } } }),
    T('strips', 'Dải màu quét', { cut: 0.5, over: (c, W, H, p) => { const col = ['#ff4d6d', '#ffd23f', '#3a86ff', '#111827']; const D = W * 1.5; for (let i = 0; i < 4; i++) { const a = smooth(i * 0.06, 0.38 + i * 0.04, p); const b = smooth(0.52 + i * 0.05, 0.86 + i * 0.045, p); const x0 = -W * 0.3 + D * b; const x1 = -W * 0.3 + D * a; if (x1 <= x0) continue; const j = 3 - i; c.fillStyle = col[j]; c.beginPath(); c.moveTo(x0 + W * 0.25, 0); c.lineTo(x1 + W * 0.25, 0); c.lineTo(x1, H); c.lineTo(x0, H); c.fill(); } } }),
    T('burst', 'Nổ sáng', { cut: 0.5, a: { s: `1+0.35*pow(${H1},2)` }, b: { s: `1+0.35*pow(1-${H2},2)` }, over: (c, W, H, p) => { const k = 1 - Math.abs(p * 2 - 1); const R = Math.hypot(W, H) * (0.25 + 0.9 * k); glow(c, W / 2, H / 2, R, [`rgba(255,255,255,${k.toFixed(3)})`, `rgba(255,246,214,${(k * 0.9).toFixed(3)})`, 'rgba(255,220,140,0)']); solid(c, W, H, Math.pow(k, 4)); } }),
    T('leak', 'Rò sáng', { mask: (c, W, H, p) => solid(c, W, H, smooth(0.35, 0.65, p)), over: (c, W, H, p) => { const k = Math.sin(Math.PI * p); const D = Math.max(W, H); c.globalAlpha = k; glow(c, W * (-0.2 + 1.3 * p), H * 0.35, D * 0.62, ['rgba(255,214,120,1)', 'rgba(255,110,40,0.85)', 'rgba(255,40,70,0)']); glow(c, W * (1.1 - 1.1 * p), H * 0.78, D * 0.5, ['rgba(255,160,190,0.95)', 'rgba(255,60,110,0.6)', 'rgba(200,30,140,0)']); } }),
    T('burn', 'Cháy phim', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; c.beginPath(); blob(c, W, H, p, 0); c.fill(); }, over: (c, W, H, p) => { if (p <= 0 || p >= 1) return; for (const [w, col] of [[0.09, 'rgba(60,18,4,0.55)'], [0.05, 'rgba(255,96,16,0.85)'], [0.02, 'rgba(255,232,150,1)']]) { c.strokeStyle = col; c.lineWidth = W * w; c.beginPath(); blob(c, W, H, p, 0); c.stroke(); } } }),
    T('digital', 'Khối nhiễu số', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; const f = Math.floor(p * 9); for (let i = 0; i < 26; i++) { if (rnd(i, f) < p * 1.05) c.fillRect(0, (i * H) / 26, W, H / 26 + 0.6); } if (p >= 0.97) c.fillRect(0, 0, W, H); }, over: (c, W, H, p) => { const f = Math.floor(p * 14); const k = Math.sin(Math.PI * p); const col = ['#00f0ff', '#ff0055', '#ffffff', '#0a0a12', '#7a5cff']; for (let i = 0; i < 26 * k; i++) { c.globalAlpha = 0.55 + 0.45 * rnd(i, f + 9); c.fillStyle = col[i % 5]; c.fillRect(rnd(i, f) * W * 1.1 - W * 0.1, rnd(i, f + 3) * H, (0.06 + rnd(i, f + 5) * 0.34) * W, (0.004 + rnd(i, f + 7) * 0.028) * H); } } }),
    T('tv', 'Tắt mở TV', { cut: 0.5, a: { sy: `max(0.006,1-pow(${H1},0.6))`, sx: `if(lt(p,0.36),1,max(0.01,1-(p-0.36)*7))` }, b: { sy: `max(0.006,pow(${H2},2))` }, over: (c, W, H, p) => { const k = Math.max(0, 1 - Math.abs(p - 0.42) * 5); if (!k) return; c.globalAlpha = k; const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, H / 2 - H * 0.004, W, H * 0.008); glow(c, W / 2, H / 2, W * 0.3, ['rgba(255,255,255,0.8)', 'rgba(180,215,255,0)']); } }),
    T('shutter', 'Màn trập máy ảnh', { cut: 0.5, over: (c, W, H, p) => { const R = Math.hypot(W, H) / 2; const o = Math.abs(p * 2 - 1); const r = R * 1.12 * o; c.translate(W / 2, H / 2); c.rotate(p * 1.4); const g = c.createRadialGradient(0, 0, 0, 0, 0, R * 1.3); g.addColorStop(0, '#2a2d33'); g.addColorStop(1, '#08090b'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.4, 0, TAU); if (r > 1) for (let i = 7; i >= 0; i--) c[i === 7 ? 'moveTo' : 'lineTo'](r * Math.cos((i * TAU) / 7), r * Math.sin((i * TAU) / 7)); c.fill('evenodd'); c.strokeStyle = 'rgba(150,158,170,0.7)'; c.lineWidth = W * 0.005; for (let i = 0; i < 7; i++) { const a = (i * TAU) / 7; c.beginPath(); c.moveTo(r * Math.cos(a), r * Math.sin(a)); c.lineTo(r * Math.cos(a) + R * 1.6 * Math.cos(a + 1.9), r * Math.sin(a) + R * 1.6 * Math.sin(a + 1.9)); c.stroke(); } } }),
    T('curtain', 'Màn nhung sân khấu', { cut: 0.5, over: (c, W, H, p) => { const k = 1 - Math.pow(Math.abs(p * 2 - 1), 2); const w = (W / 2) * k * 1.01; for (const d of [0, 1]) { c.save(); if (d) { c.translate(W, 0); c.scale(-1, 1); } const n = 7; for (let i = 0; i < n; i++) { const x = (i * w) / n; const g = c.createLinearGradient(x, 0, x + w / n, 0); g.addColorStop(0, '#5a0612'); g.addColorStop(0.45, '#c3152f'); g.addColorStop(1, '#6d0817'); c.fillStyle = g; c.fillRect(x, 0, w / n + 0.8, H); } c.fillStyle = '#e2b04a'; c.fillRect(0, H * 0.955, w, H * 0.018); c.restore(); } } }),
    T('speed', 'Vệt tốc độ', { cut: 0.5, a: { s: `1+0.6*pow(${H1},3)` }, b: { s: `1+0.5*pow(1-${H2},3)` }, over: (c, W, H, p) => { const k = Math.sin(Math.PI * p); const R = Math.hypot(W, H) * 0.6; c.translate(W / 2, H / 2); c.fillStyle = '#ffffff'; for (let i = 0; i < 70; i++) { const a = rnd(i, 1) * TAU; const w = (0.004 + rnd(i, 2) * 0.016) * k; const r = R * (1.02 - k * (0.45 + 0.35 * rnd(i, 3))); c.globalAlpha = 0.45 + 0.55 * rnd(i, 4); c.beginPath(); c.moveTo(r * Math.cos(a), r * Math.sin(a)); c.lineTo(R * Math.cos(a - w), R * Math.sin(a - w)); c.lineTo(R * Math.cos(a + w), R * Math.sin(a + w)); c.fill(); } } }),
    T('stackpush', 'Lùi rồi đẩy', { a: { s: `1-0.22*${H1}`, x: `-1.05*pow(${H2},2)*(3-2*${H2})` }, b: { s: `0.78+0.22*${H2}`, x: `1.05*(1-${IO})` }, blackB: false }),
    T('whip', 'Lia máy mờ', { blur: 0.03, a: { x: `-1*${IO}` }, b: { x: `1-${IO}` } }),
    T('through', 'Xuyên cảnh', { a: { s: `1+0.95*${IN}` }, b: { s: `0.7+0.3*${OUT}` }, mask: (c, W, H, p) => solid(c, W, H, smooth(0.3, 0.75, p)), blur: 0.008 }),
    T('vortex', 'Xoáy tròn', { cut: 0.5, a: { r: `150*pow(${H1},2)`, s: `1-0.75*pow(${H1},2)` }, b: { r: `-150*pow(1-${H2},2)`, s: `1-0.75*pow(1-${H2},2)` } }),
    T('drop', 'Rơi và nảy', { b: { y: 'if(lt(p,0.45),pow(p/0.45,2)-1,0-0.16*abs(sin((p-0.45)*PI/0.275))*(1-p))' } }),
    T('fall', 'Nghiêng đổ', { top: true, a: { r: `70*${IN}`, y: `1.6*${IN}`, x: `0.35*${IN}` } }),
    T('card', 'Lật thẻ', { cut: 0.5, a: { sx: `max(0.004,cos(p*PI))`, s: `1-0.15*sin(p*PI)` }, b: { sx: `max(0.004,0-cos(p*PI))`, s: `1-0.15*sin(p*PI)` } }),
    T('deck', 'Xếp bài', { a: { s: `1-0.14*${IO}`, y: `-0.06*${IO}` }, b: { y: `1.02*pow(1-p,3)` } }),
    T('pop', 'Thu rồi bật', { cut: 0.45, a: { s: 'max(0.01,1-pow(min(1,p/0.45),2))' }, b: { s: 'max(0.01,1-pow(1-max(0,(p-0.45)/0.55),3)*cos(max(0,(p-0.45)/0.55)*6))' } }),
    T('slam', 'Đập cận cảnh', { b: { s: `1+0.95*pow(1-p,3)` }, mask: (c, W, H, p) => solid(c, W, H, smooth(0, 0.3, p)) }),
    T('jolt', 'Rung cắt', { cut: 0.42, a: { x: '0.07*p*sin(p*60)', y: '0.04*p*cos(p*47)', s: '1.16' }, b: { x: '0.07*(1-p)*sin(p*60)', y: '0.04*(1-p)*cos(p*47)', s: '1+0.16*(1-p)' } }),
    T('defocus', 'Mờ nét', { blur: 0.035, mask: (c, W, H, p) => solid(c, W, H, smooth(0.35, 0.65, p)) }),
    T('drawer', 'Kéo ngăn', { top: true, a: { x: `1.02*${IO}` }, b: { s: `1.18-0.18*${IO}` } }),
    T('flower', 'Mở bông hoa', { mask: iris((c, r) => { c.rotate(0.2); c.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU; const q = r * 0.78 * (0.72 + 0.28 * Math.cos(a * 6)) * 1.6; c.lineTo(q * Math.cos(a), q * Math.sin(a)); } }) }),
    T('gear', 'Mở bánh răng', { mask: (c, W, H, p) => { const r = Math.hypot(W, H) * 0.72 * p * p * (3 - 2 * p); c.fillStyle = '#fff'; c.translate(W / 2, H / 2); c.rotate(p * 2.4); c.beginPath(); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; const q = i % 4 < 2 ? r : r * 0.8; c.lineTo(q * Math.cos(a), q * Math.sin(a)); } c.fill(); } }),
    T('gems', 'Lưới kim cương', { mask: cells(6, (c, x, y, s, p, cols, rows) => { const k = smooth(0, 0.5, p - ((x / cols + y / rows) / 2) * 0.5) * s * 1.02; if (!k) return; c.beginPath(); c.moveTo((x + 0.5) * s, (y + 0.5) * s - k); c.lineTo((x + 0.5) * s + k, (y + 0.5) * s); c.lineTo((x + 0.5) * s, (y + 0.5) * s + k); c.lineTo((x + 0.5) * s - k, (y + 0.5) * s); c.fill(); }) }),
    T('rings', 'Vòng đồng tâm', { mask: (c, W, H, p) => { const D = Math.hypot(W, H) / 2; const n = 7; c.translate(W / 2, H / 2); c.strokeStyle = '#fff'; for (let i = 0; i < n; i++) { const w = (D / n) * smooth(0, 1, p) * 1.04; if (!w) continue; c.lineWidth = w; c.beginPath(); c.arc(0, 0, ((i + 0.5) * D) / n, 0, TAU); c.stroke(); } if (p > 0.985) { c.fillStyle = '#fff'; c.fillRect(-W, -H, W * 2, H * 2); } } }),
    T('corners', 'Bốn góc khép', { mask: (c, W, H, p) => { const k = smooth(0, 1, p) * 1.01; c.fillStyle = '#fff'; for (const [x, y, a, b] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + a * W * k, y); c.lineTo(x, y + b * H * k); c.fill(); } } }),
    T('snake', 'Rắn bò', { mask: cells(6, (c, x, y, s, p, cols, rows) => { const i = y * cols + (y % 2 ? cols - 1 - x : x); if (i <= p * 1.02 * cols * rows - 1 || p >= 1) c.fillRect(x * s, y * s, s + 0.6, s + 0.6); }) }),
    T('whirl', 'Ô cuốn vào tâm', { mask: cells(7, (c, x, y, s, p, cols, rows) => { const ring = Math.min(x, y, cols - 1 - x, rows - 1 - y); const a = Math.atan2(y - (rows - 1) / 2, x - (cols - 1) / 2) / TAU + 0.5; const max = Math.ceil(Math.min(cols, rows) / 2); if ((ring + a) / max <= p * 1.02) c.fillRect(x * s, y * s, s + 0.6, s + 0.6); }) }),
    T('barcode', 'Mã vạch', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const k = smooth(0, 0.3, p - rnd(i, 8) * 0.7); c.fillRect((i * W) / 40 - 0.3, 0, (W / 40) * k + 0.6 * k, H); } } }),
    T('plus', 'Lưới dấu cộng', { mask: cells(5, (c, x, y, s, p) => { const k = smooth((x + y) % 2 ? 0.25 : 0, (x + y) % 2 ? 1 : 0.75, p); if (!k) return; const [a, b] = [(x + 0.5) * s, (y + 0.5) * s]; const l = s * 0.51 * Math.min(1, k * 1.8); const w = s * 0.51 * k; c.fillRect(a - l, b - w, l * 2, w * 2); c.fillRect(a - w, b - l, w * 2, l * 2); }) }),
    T('xopen', 'Mở chữ X', { mask: (c, W, H, p) => { const D = Math.hypot(W, H); c.fillStyle = '#fff'; c.translate(W / 2, H / 2); const w = D * smooth(0, 1, p) * 0.72; for (const a of [1, -1]) { c.save(); c.rotate(a * Math.atan2(H, W)); c.fillRect(-D, -w / 2, D * 2, w); c.restore(); } if (p > 0.985) c.fillRect(-W, -H, W * 2, H * 2); } }),
    T('tide', 'Sóng đôi khép', { mask: (c, W, H, p) => { c.fillStyle = '#fff'; for (const d of [0, 1]) { const y0 = H * 0.62 * smooth(0, 1, p) - H * 0.05; c.save(); if (d) { c.translate(W, H); c.scale(-1, -1); } c.beginPath(); c.moveTo(0, -H * 0.1); for (let i = 0; i <= 50; i++) c.lineTo((i / 50) * W, y0 + H * 0.045 * Math.sin((i / 50) * 9 + p * 8)); c.lineTo(W, -H * 0.1); c.fill(); c.restore(); } } }),
    T('bolt', 'Sét xẻ đôi', { mask: (c, W, H, p) => { const k = Math.pow(p, 1.8) * W * 0.75; c.fillStyle = '#fff'; const x = (i) => W / 2 + (i % 2 ? 1 : -1) * W * 0.09 * (0.5 + rnd(i, 7)); c.beginPath(); for (let i = 0; i <= 9; i++) c.lineTo(x(i) - k, (i / 9) * H); for (let i = 9; i >= 0; i--) c.lineTo(x(i) + k, (i / 9) * H); c.fill(); }, over: (c, W, H, p) => { const a = Math.max(0, 1 - p * 1.6); if (!a) return; const k = Math.pow(p, 1.8) * W * 0.75; const x = (i) => W / 2 + (i % 2 ? 1 : -1) * W * 0.09 * (0.5 + rnd(i, 7)); c.lineJoin = 'round'; for (const d of [-1, 1]) for (const [w, o] of [[0.05, 0.25], [0.022, 0.6], [0.008, 1]]) { c.globalAlpha = a * o; c.strokeStyle = w < 0.01 ? '#fff' : '#8fb4ff'; c.lineWidth = W * w; c.beginPath(); for (let i = 0; i <= 9; i++) c.lineTo(x(i) + d * k, (i / 9) * H); c.stroke(); } } }),
    T('eyelid', 'Chớp mắt', { cut: 0.5, over: (c, W, H, p) => { const o = Math.pow(Math.abs(p * 2 - 1), 1.4); const r = H * 0.85 * o; c.fillStyle = '#050506'; c.beginPath(); c.rect(0, 0, W, H); c.moveTo(-W * 0.35, H / 2); c.quadraticCurveTo(W / 2, H / 2 - r * 1.7, W * 1.35, H / 2); c.quadraticCurveTo(W / 2, H / 2 + r * 1.7, -W * 0.35, H / 2); c.fill('evenodd'); } }),
    T('ripplecolor', 'Vòng màu lan', { cut: 0.5, over: (c, W, H, p) => { const D = Math.hypot(W, H) * 0.56; ['#7c3aed', '#ec4899', '#f59e0b', '#06b6d4'].forEach((x, i) => { const a = smooth(i * 0.05, 0.4 + i * 0.03, p); const b = smooth(0.52 + (3 - i) * 0.05, 0.85 + (3 - i) * 0.05, p); if (a <= b) return; c.fillStyle = x; c.beginPath(); c.arc(W / 2, H / 2, D * a, 0, TAU); if (b > 0) c.arc(W / 2, H / 2, D * b, 0, TAU, true); c.fill('evenodd'); }); } }),
    T('paintpour', 'Sơn đổ', { cut: 0.52, over: (c, W, H, p) => { const n = 9; const lay = (k, j) => { c.beginPath(); c.moveTo(0, -2); for (let i = 0; i < n; i++) { const y = H * (k * 1.5 - rnd(i, j) * 0.42); const x0 = (i * W) / n; const w = W / n; c.lineTo(x0, y - w * 0.5); c.arc(x0 + w / 2, y - w * 0.5, w / 2, Math.PI, 0, true); } c.lineTo(W, -2); c.closePath(); }; const a = smooth(0, 0.5, p); const b = smooth(0.54, 1, p); c.fillStyle = '#ff2d6f'; lay(a, 1); c.fill(); c.fillStyle = '#ffb703'; lay(Math.max(0, a * 1.02 - 0.06), 4); if (a < 1) c.fill(); if (b > 0) { c.globalCompositeOperation = 'destination-out'; lay(b, 6); c.fill(); } } }),
    T('triplebeat', 'Ba nhịp đèn', { mask: (c, W, H, p) => { if ((p > 0.16 && p < 0.3) || (p > 0.42 && p < 0.6) || p > 0.72) solid(c, W, H, 1); }, over: (c, W, H, p) => { const k = Math.max(...[0.16, 0.42, 0.72].map((x) => (p >= x ? Math.exp(-(p - x) * 16) : 0))); c.fillStyle = `rgba(255,255,255,${(k * 0.85).toFixed(3)})`; c.fillRect(0, 0, W, H); } }),
    T('diagpush', 'Đẩy chéo', { a: { x: `-1*${IO}`, y: `-1*${IO}` }, b: { x: `1-${IO}`, y: `1-${IO}` } }),
    T('wheel', 'Lăn bánh', { a: { x: `-1.5*${IN}`, r: `-200*${IN}` }, b: { x: `1.4*pow(1-p,3)`, r: `160*pow(1-p,3)` } }),
    T('taffy', 'Kéo dãn', { cut: 0.5, blur: 0.012, a: { sx: `1+2*pow(${H1},3)` }, b: { sx: `1+2*pow(1-${H2},3)` } }),
    T('lift', 'Thang máy', { blur: 0.01, a: { y: `-1*(1-pow(1-p,4))` }, b: { y: `pow(1-p,4)` } }),
    T('hinge', 'Bản lề', { top: true, a: { r: `if(lt(p,0.5),14*sin(p*PI*2)*(1-p),0)-26*${H2}*${H2}`, y: `1.7*${H2}*${H2}` } })
  ];
  function blob(c, W, H, p) {
    const k = smooth(0, 1, p) * 1.25; const D = Math.hypot(W, H);
    for (let j = 0; j <= 90; j++) { const a = (j / 90) * TAU; const r = D * 0.62 * k * (1 + 0.16 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 8 + 4) + 0.04 * Math.sin(a * 19)); c[j ? 'lineTo' : 'moveTo'](W * 0.55 + r * Math.cos(a), H * 0.42 + r * Math.sin(a)); }
    c.closePath();
  }
  const trOf = new Map(VIDEO_TRANSITIONS.map((x) => [x.id, x.tr]));
  const transitionFx = (id) => trOf.get(id) || null;
  // Thời lượng chuyển tiếp chẵn khung hình; prevLen là phần video đã có trước mốc ghép
  function transitionFrames(prevLen, dur, fps) {
    return Math.max(2, Math.round(Math.min(0.6, prevLen * 0.4, dur * 0.4) * fps));
  }

  // Mốc ghép của từng clip V1 (đã sắp theo thời gian), tính y hệt lúc xuất: có khe trống thì không chuyển tiếp
  function planTransitions(clips, fps) {
    const lenOf = (c) => Math.max(0.1, Number(c.duration) || 3);
    let cur = 0;
    return clips.map((c, i) => {
      const next = clips[i + 1];
      const room = next ? Number(next.start) - Number(c.start) : NaN;
      const dur = room >= 0.1 ? Math.min(lenOf(c), room) : lenOf(c);
      const gap = Number.isFinite(Number(c.start)) ? Number(c.start) - cur : 0;
      if (gap > 0.02) cur += gap;
      const n = i > 0 && gap <= 0.02 && transitionFx(c.transition) ? transitionFrames(cur, dur, fps) : 0;
      cur += dur;
      return n;
    });
  }

  function drawMoved(c, img, W, H, mv, p) {
    const g = (k, d) => (mv && mv[k] !== undefined ? ev(mv[k], p) : d);
    c.save();
    c.translate(W / 2 + g('x', 0) * W, H / 2 + g('y', 0) * H);
    c.scale(g('s', 1) * g('sx', 1), g('s', 1) * g('sy', 1));
    c.rotate((g('r', 0) * Math.PI) / 180);
    c.drawImage(img, -W / 2, -H / 2, W, H);
    c.restore();
  }
  function blurInto(c, img, W, H, sigma, a) {
    if (a <= 0) return;
    const m = sigma * W * 2;
    c.save(); c.globalAlpha = Math.min(1, a); c.filter = `blur(${sigma * W}px)`; c.drawImage(img, -m, -m, W + m * 2, H + m * 2); c.restore();
  }
  // Ghép cảnh cũ A và cảnh mới B tại tiến độ p. mk(slot) cấp canvas nháp cỡ WxH
  // Chuyển tiếp GL do gl-transitions.js vẽ; máy không có WebGL thì hòa tan hai cảnh
  let glDraw = null;
  function drawTransition(tr, c, A, B, W, H, p, mk) {
    if (tr.gl) {
      const out = glDraw && glDraw(tr.gl, A, B, W, H, p);
      c.save();
      c.drawImage(out || A, 0, 0, W, H);
      if (!out) { c.globalAlpha = p; c.drawImage(B, 0, 0, W, H); }
      c.restore();
      return;
    }
    const side = (slot, img, mv, amount, black) => {
      let src = img;
      if (tr.blur) { const b = mk(slot).getContext('2d'); b.drawImage(img, 0, 0, W, H); blurInto(b, img, W, H, tr.blur, amount); src = b.canvas; }
      if (!mv) return src;
      const o = mk(slot + 1).getContext('2d');
      if (black) { o.fillStyle = '#000'; o.fillRect(0, 0, W, H); }
      drawMoved(o, src, W, H, mv, p);
      return o.canvas;
    };
    const showB = tr.cut === undefined || p >= tr.cut;
    c.save();
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    if (tr.top) {
      c.drawImage(side(2, B, tr.b, 2 - 2 * p, true), 0, 0);
      c.drawImage(side(0, A, tr.a, 2 * p, false), 0, 0);
    } else {
      if (!showB || tr.cut === undefined) c.drawImage(side(0, A, tr.a, 2 * p, true), 0, 0);
      if (showB) {
        const b = side(2, B, tr.b, 2 - 2 * p, tr.cut !== undefined);
        if (tr.mask) {
          const m = mk(4).getContext('2d');
          m.save(); tr.mask(m, W, H, p); m.restore();
          m.save(); m.globalCompositeOperation = 'source-in'; m.drawImage(b, 0, 0); m.restore();
          c.drawImage(m.canvas, 0, 0);
        } else c.drawImage(b, 0, 0);
      }
    }
    c.restore();
    // Vẽ ra khung riêng như lúc xuất, vì có mẫu tự khoét lỗ trên lớp của nó
    if (tr.over) { const o = mk(5).getContext('2d'); o.save(); tr.over(o, W, H, p); o.restore(); c.drawImage(o.canvas, 0, 0); }
  }
  // Chuỗi FFmpeg tương ứng: A và B đã cắt đúng n khung, cỡ WxH. files = {mask, over} là số thứ tự đầu vào
  function transitionFf(tr, parts, A, B, out, k, W, H, fps, n, files) {
    const td = n / fps;
    const P = `min(1,t*${num(fps / n, 6)})`;
    const e = (s) => toFf(s, 'p', P);
    const half = num(td / 2, 5);
    const side = (inp, q, mv, isA, black) => {
      let cur = inp;
      if (tr.blur) {
        const m = Math.round(tr.blur * W * 2 / 2) * 2;
        parts.push(`[${cur}]format=gbrap,split=2[${q}1][${q}2]`, `[${q}2]scale=${W + m * 2}:${H + m * 2},gblur=sigma=${num(tr.blur * W, 2)},crop=${W}:${H},format=gbrap,fade=t=${isA ? `in:st=0:d=${half}` : `out:st=${half}:d=${half}`}:alpha=1[${q}3]`, `[${q}1][${q}3]overlay=0:0:format=gbrp[${q}4]`);
        cur = `${q}4`;
      }
      if (!mv) return cur;
      const f = ['format=rgba'];
      if (mv.r) f.push(`rotate=a='(${e(mv.r)})*PI/180':ow='hypot(iw,ih)':oh='hypot(iw,ih)':c=black@0`);
      const s = mv.s ? `(${e(mv.s)})` : '1';
      if (mv.s || mv.sx || mv.sy) f.push(`scale=w='max(2,trunc(iw*${s}*(${mv.sx ? e(mv.sx) : 1})/2)*2)':h='max(2,trunc(ih*${s}*(${mv.sy ? e(mv.sy) : 1})/2)*2)':eval=frame`);
      parts.push(`color=c=black${black ? '' : '@0'}:s=${W}x${H}:r=${fps}:d=${num(td, 5)},format=rgba[${q}5]`, `[${cur}]${f.join(',')}[${q}6]`);
      parts.push(`[${q}5][${q}6]overlay=x='(W-w)/2+W*(${mv.x ? e(mv.x) : 0})':y='(H-h)/2+H*(${mv.y ? e(mv.y) : 0})':eof_action=repeat:format=rgb[${q}7]`);
      return `${q}7`;
    };
    const end = 'format=yuv420p,setsar=1';
    let cur;
    if (tr.top) {
      const b = side(B, `${k}b`, tr.b, false, true);
      const a = side(A, `${k}a`, tr.a, true, false);
      parts.push(`[${b}][${a}]overlay=0:0:format=rgb[${k}m]`);
    } else {
      const a = side(A, `${k}a`, tr.a, true, true);
      let b = side(B, `${k}b`, tr.b, false, tr.cut !== undefined);
      if (tr.mask) {
        parts.push(`[${b}]format=rgba,split=2[${k}c][${k}d]`, `[${k}d]alphaextract,format=gray[${k}e]`, `[${files.mask}:v]fps=${fps},setpts=N/${fps}/TB,format=rgba,alphaextract,format=gray[${k}f]`, `[${k}e][${k}f]blend=all_mode=multiply[${k}g]`, `[${k}c][${k}g]alphamerge[${k}h]`);
        b = `${k}h`;
      }
      const on = tr.cut !== undefined ? `:enable='gte(t,${num(tr.cut * td - 0.001, 5)})'` : '';
      parts.push(`[${a}][${b}]overlay=0:0:format=rgb${on}[${k}m]`);
    }
    cur = `${k}m`;
    if (tr.over) { parts.push(`[${files.over}:v]fps=${fps},setpts=N/${fps}/TB,format=rgba[${k}n]`, `[${cur}][${k}n]overlay=0:0:format=rgb[${k}o]`); cur = `${k}o`; }
    parts.push(`[${cur}]${end}[${out}]`);
  }

  const kit = { clamp01, num, rnd, fract, TAU, smooth, grade, toneMap, colorSvg, colorFf, loop, particles, heart, glow, star, solid, iris, cells, T, IO, OUT, IN, H1, H2 };
  const api = { kit, add, cssFf, useGl: (fn) => { glDraw = fn; }, RENDER_VERSION, LOOP, compile, ev, toFf, colorAt, COLOR_FILTERS, VIDEO_EFFECTS, VIDEO_TRANSITIONS, OVERLAYS, effectFx, loopsOf, grainLoop, drawLoops, transitionFx, transitionFrames, planTransitions, svgDefs, drawPx, pxFf, drawOverlay, drawTransition, transitionFf };
  return api;
});
