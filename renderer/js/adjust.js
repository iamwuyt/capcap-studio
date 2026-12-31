/* FrameLab Studio - Bảng Điều chỉnh: đường cong màu, độ nét, hạt, viền tối. Xem trước và bản xuất tính từ cùng một công thức */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fx-pack'), require('./dung-core'));
  else root.FrameLabAdjust = factory(root.FrameLabFxPack, root.FrameLabDungCore);
})(typeof self !== 'undefined' ? self : this, function (FxPack, Dung) {
  const { clamp01, num, colorSvg, colorFf } = FxPack.kit;
  const N = 25;
  const HALF = ['temp', 'tint', 'brightness', 'exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'vignette'];
  const FULL = ['sharpen', 'clarity', 'grain', 'fade'];
  const LIMIT = { ...Object.fromEntries(HALF.map((k) => [k, [-50, 50]])), ...Object.fromEntries(FULL.map((k) => [k, [0, 100]])), saturation: [-100, 100] };
  // Đưa mọi thanh về -1..1 (hoặc 0..1)
  function read(adj = {}) {
    const o = {};
    for (const [k, [lo, hi]] of Object.entries(LIMIT)) o[k] = Math.max(lo, Math.min(hi, Number((adj || {})[k]) || 0)) / hi;
    return o;
  }
  const step = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  // Gò mềm: đỉnh ở giữa, về 0 ở hai đầu, để vùng khác không bị kéo theo
  const hill = (a, mid, b, x) => (x <= a || x >= b ? 0 : Math.sin((Math.PI / 2) * (x < mid ? (x - a) / (mid - a) : (b - x) / (b - mid))) ** 2);
  const toLin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  const toSrgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);

  function tone(v, x) {
    let y = x;
    if (v.exposure) { const e = toLin(y) * 2 ** (v.exposure * 1.6); y = toSrgb(e > 0.8 ? 0.8 + 0.2 * (1 - Math.exp(-(e - 0.8) / 0.2)) : e); }
    if (v.brightness) y = clamp01(y) ** (2 ** (-v.brightness * 1.1));
    if (v.brilliance) y += v.brilliance * (0.11 * hill(0, 0.3, 0.85, y) - 0.05 * hill(0.6, 0.85, 1, y));
    if (v.shadows) y += v.shadows * 0.14 * hill(0, 0.24, 0.62, y);
    if (v.highlights) y += v.highlights * 0.14 * hill(0.38, 0.74, 1, y);
    if (v.blacks) y += v.blacks * 0.16 * (1 - step(0, 0.42, y));
    if (v.whites) y += v.whites * 0.2 * step(0.55, 1, y);
    const con = (v.contrast + (v.enhance ? 0.12 : 0)) * 0.9 + (v.clarity || 0) * 0.12;
    if (con) y = 0.5 + (y - 0.5) * (con > 0 ? 1 + con : 1 + con * 0.8);
    if (v.fade) y = 0.17 * v.fade + y * (1 - 0.3 * v.fade);
    return y;
  }

  // Ma trận độ đậm màu rồi đường cong từng kênh, cùng dạng với các bộ lọc phim nên dùng chung cách xem và xuất
  function gradeOf(clip) {
    const v = read(clip.adjust);
    v.enhance = Boolean(clip.enhance);
    const own = Dung.curvesOf(clip.adjust);
    const active = ['temp', 'tint', 'saturation', 'brightness', 'exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'clarity', 'fade'].some((k) => Math.abs(v[k]) > 0.004) || v.enhance || own;
    if (!active) return null;
    const sat = Math.max(0, 1 + v.saturation + v.brilliance * 0.2 - v.fade * 0.12 + (v.enhance ? 0.05 : 0));
    const L = [0.2126, 0.7152, 0.0722];
    const m = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => Number(((r === c ? sat : 0) + L[c] * (1 - sat)).toFixed(4))));
    // Ấm lạnh và lục hồng: tăng giảm kênh rồi bù để độ sáng chung giữ nguyên
    const raw = [1 + 0.24 * v.temp + 0.09 * v.tint, 1 + 0.02 * v.temp - 0.17 * v.tint, 1 - 0.3 * v.temp + 0.09 * v.tint];
    const keep = L.reduce((s, w, i) => s + w * raw[i], 0);
    const gain = raw.map((g) => g / keep);
    if (own) return { m, curves: gain.map((g, k) => Array.from({ length: 33 }, (_, i) => Number(clamp01(own[k](clamp01(tone(v, clamp01((i / 32) * g))))).toFixed(4)))) };
    const curves = gain.map((g) => {
      let last = 0;
      return Array.from({ length: N }, (_, i) => { last = Math.max(last, clamp01(tone(v, clamp01((i / (N - 1)) * g)))); return Number(last.toFixed(4)); });
    });
    return { m, curves };
  }

  // Nét nhỏ (sắc nét) và khối lớn (rõ nét): cộng phần chênh với bản làm nhòe. r tính theo cạnh ngắn của hình
  function detailOf(clip) {
    const v = read(clip.adjust);
    const out = [];
    if (clip.enhance) out.push({ a: 0.22, r: 0.022 }, { a: 1.1, r: 0.0014 });
    if (v.clarity > 0.004) out.push({ a: 0.75 * v.clarity, r: 0.022 });
    if (v.sharpen > 0.004) out.push({ a: 2 * v.sharpen, r: 0.0014 });
    out.push(...(FxPack.effectFx(clip.effect).dt || []));
    return out;
  }
  const grainOf = (clip) => { const g = read(clip.adjust).grain; return g > 0.004 ? { a: Math.round(g * 26 * 10) / 10, size: 1.2, soft: 0.8, fps: 24 } : null; };

  // ----- Viền tối (dương) hoặc viền sáng (âm): cùng công thức cos mũ 4 của FFmpeg -----
  const vigAngle = (clip) => { const v = read(clip.adjust).vignette; return Math.abs(v) < 0.004 ? 0 : v > 0 ? v * 1.05 : v * 0.6; };
  function drawVignette(clip, c, x, y, w, h) {
    const a = vigAngle(clip);
    if (!a) return;
    const R = Math.hypot(w / 2, h / 2);
    const g = c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, R);
    for (let i = 0; i <= 24; i++) { const k = 1 - Math.cos((Math.abs(a) * i) / 24) ** 4; g.addColorStop(i / 24, a > 0 ? `rgba(0,0,0,${k.toFixed(4)})` : `rgb(${[k, k, k].map((q) => Math.round(q * 255)).join()})`); }
    c.save();
    c.filter = 'none';
    if (a < 0) c.globalCompositeOperation = 'color-dodge';
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    c.restore();
  }
  const vignetteFf = (clip) => { const a = vigAngle(clip); return a ? `format=rgb24,vignette=angle=${num(Math.abs(a), 4)}${a < 0 ? ':mode=backward' : ''}` : ''; };

  // ----- Xuất -----
  let seq = 0;
  function colorFfOf(clip) { const g = gradeOf(clip); return g ? colorFf(g).replace(/^format=gbrp,/, '').replace(/,format=yuv420p$/, '') : ''; }
  function detailFf(clip, w, h) {
    return detailOf(clip).map((d) => { const k = `dt${(seq = (seq + 1) % 1e6)}`; return `format=gbrp,split=2[${k}a][${k}b];[${k}b]gblur=sigma=${num(Math.max(0.3, d.r * Math.min(w, h)), 3)}:steps=2[${k}c];[${k}a][${k}c]mix=inputs=2:weights='${num(1 + d.a, 4)} ${num(-d.a, 4)}':scale=1`; });
  }

  // ----- Xem trước -----
  const made = new Map();
  let holder = null;
  function css(clip) {
    const g = gradeOf(clip);
    return !g || typeof document === 'undefined' ? '' : svgFilter(JSON.stringify(g), (id) => colorSvg(id, g));
  }
  function svgFilter(key, build) {
    let id = made.get(key);
    if (id) { made.delete(key); made.set(key, id); return `url(#${id})`; }
    if (!holder) {
      holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      holder.setAttribute('width', '0'); holder.setAttribute('height', '0');
      holder.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
      document.body.append(holder);
    }
    id = `adj-${(seq += 1)}`;
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    box.innerHTML = build(id);
    holder.append(box);
    made.set(key, id);
    // Kéo thanh trượt tạo nhiều bộ lọc, chỉ giữ những cái mới dùng
    if (made.size > 40) { const [old, oldId] = made.entries().next().value; made.delete(old); const el = document.getElementById(oldId); if (el) el.parentNode.remove(); }
    return `url(#${id})`;
  }
  let pad = null;
  // Lúc đang phát: gộp vào một bộ lọc để card đồ họa tính, nhanh hơn duyệt từng điểm ảnh
  function detailFast(clip, canvas, drawnW, drawnH) {
    const { width: w, height: h } = canvas;
    const list = detailOf(clip).map((d) => ({ a: d.a, s: Number(Math.max(0.25, d.r * Math.min(drawnW, drawnH) * (w / drawnW)).toFixed(2)) }));
    if (!list.length) return;
    const m = Math.ceil(Math.max(...list.map((d) => d.s)) * 3);
    if (!pad) pad = document.createElement('canvas');
    pad.width = w + 2 * m; pad.height = h + 2 * m;
    const p = pad.getContext('2d');
    // Viền ngoài lấy từ chính hình kéo giãn để phép làm nhòe không ăn vào mép
    p.drawImage(canvas, 0, 0, pad.width, pad.height);
    p.clearRect(m, m, w, h);
    p.drawImage(canvas, m, m);
    const c = canvas.getContext('2d');
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.filter = svgFilter(`d${JSON.stringify(list)}`, (id) => `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${list.map((d, i) => `<feGaussianBlur in="${i ? `r${i - 1}` : 'SourceGraphic'}" stdDeviation="${d.s}" result="b${i}"/><feComposite in="${i ? `r${i - 1}` : 'SourceGraphic'}" in2="b${i}" operator="arithmetic" k1="0" k2="${1 + d.a}" k3="${-d.a}" k4="0" result="r${i}"/>`).join('')}</filter>`);
    c.drawImage(pad, -m, -m);
    c.restore();
  }
  function applyDetail(clip, canvas, drawnW, drawnH, fast) {
    if (fast) { detailFast(clip, canvas, drawnW, drawnH); return; }
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const { width: w, height: h } = canvas;
    if (!pad) pad = document.createElement('canvas');
    for (const d of detailOf(clip)) {
      pad.width = w; pad.height = h;
      const p = pad.getContext('2d', { willReadFrequently: true });
      // canvas có thể nhỏ hơn hình thật khi xem ở chất lượng thấp nên bán kính tính theo đúng tỉ lệ
      p.filter = `blur(${Math.max(0.25, d.r * Math.min(drawnW, drawnH) * (w / drawnW)).toFixed(2)}px)`;
      p.drawImage(canvas, 0, 0);
      p.filter = 'none';
      const src = c.getImageData(0, 0, w, h);
      const blur = p.getImageData(0, 0, w, h).data;
      const s = src.data;
      for (let i = 0; i < s.length; i += 4) for (let k = 0; k < 3; k++) s[i + k] += d.a * (s[i + k] - blur[i + k]);
      c.putImageData(src, 0, 0);
    }
  }
  return { LIMIT, read, gradeOf, detailOf, grainOf, colorFfOf, detailFf, vignetteFf, drawVignette, css, applyDetail };
});
