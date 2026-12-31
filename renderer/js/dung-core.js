/* FrameLab Studio - Lõi dựng chuyên sâu: đường cong keyframe, keyframe cho cắt khung, âm lượng, độ mạnh; tốc độ tự vẽ; đường cong màu, chỉnh từng màu; trộn âm thanh; nhiều máy quay.
   Xem trước và bản xuất cùng tính ở đây */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabDungCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const lim = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const n4 = (v) => String(Number((Number(v) || 0).toFixed(4)));
  const r3 = (v) => Math.round(Number(v) * 1000) / 1000;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // ===== ĐƯỜNG CONG GIỮA HAI KEYFRAME =====
  // Mã hoặc 4 số của đường Bezier [x1, y1, x2, y2]. Không ghi gì là mềm hai đầu như trước nay
  const EASES = [['mem', 'Mềm'], ['deu', 'Đều', [0, 0, 1, 1]], ['vao', 'Chậm dần đầu', [0.55, 0, 1, 0.55]], ['ra', 'Chậm dần cuối', [0, 0.45, 0.45, 1]], ['nay', 'Quá đà', [0.34, 1.56, 0.64, 1]], ['lay', 'Lấy đà', [0.36, 0, 0.66, -0.56]], ['giu', 'Giữ rồi nhảy']];
  const EASE = new Map(EASES.map((e) => [e[0], e]));
  const cubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  function cleanEase(e) {
    if (Array.isArray(e) && e.length === 4 && e.every((v) => Number.isFinite(Number(v)))) return [lim(Number(e[0]), 0, 1), lim(Number(e[1]), -1, 2), lim(Number(e[2]), 0, 1), lim(Number(e[3]), -1, 2)].map(r3);
    return EASE.has(e) && e !== 'mem' ? e : undefined;
  }
  const handles = (e) => { const c = cleanEase(e); return Array.isArray(c) ? c : (c && EASE.get(c)[2]) || [0.65, 0, 0.35, 1]; };
  function ease(e, u) {
    const x = lim(u, 0, 1);
    const c = cleanEase(e);
    if (!c) return cubic(x);
    if (c === 'giu') return x >= 1 ? 1 : 0;
    if (x === 0 || x === 1) return x;
    const [x1, y1, x2, y2] = handles(c);
    const at = (a, b, s) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3;
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(x1, x2, m) < x) lo = m; else hi = m; }
    return at(y1, y2, (lo + hi) / 2);
  }
  // Phần [u0, u1] của một đường cong, đưa về khung 0..1: cắt clip giữa chừng mà chuyển động không đổi
  function partEase(e, u0, u1) {
    const c = cleanEase(e);
    if (c === 'deu' || c === 'giu' || (u0 <= 1e-4 && u1 >= 1 - 1e-4)) return c;
    const [x1, y1, x2, y2] = handles(c);
    let P = [[0, 0], [x1, y1], [x2, y2], [1, 1]];
    const mid = (a, b, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
    const where = (Q, x) => { let [lo, hi] = [0, 1]; for (let i = 0; i < 30; i++) { const s = (lo + hi) / 2; const v = (1 - s) ** 3 * Q[0][0] + 3 * (1 - s) ** 2 * s * Q[1][0] + 3 * (1 - s) * s * s * Q[2][0] + s ** 3 * Q[3][0]; if (v < x) lo = s; else hi = s; } return (lo + hi) / 2; };
    const cut = (Q, x, right) => { const s = where(Q, x); const a = mid(Q[0], Q[1], s); const b = mid(Q[1], Q[2], s); const d = mid(Q[2], Q[3], s); const ab = mid(a, b, s); const bd = mid(b, d, s); const o = mid(ab, bd, s); return right ? [o, bd, d, Q[3]] : [Q[0], a, ab, o]; };
    if (u1 < 1 - 1e-4) P = cut(P, u1, false);
    if (u0 > 1e-4) P = cut(P, u0, true);
    const [dx, dy] = [P[3][0] - P[0][0], P[3][1] - P[0][1]];
    if (Math.abs(dx) < 1e-6 || Math.abs(dy) < 1e-6) return 'deu';
    return cleanEase([1, 2].flatMap((i) => [(P[i][0] - P[0][0]) / dx, (P[i][1] - P[0][1]) / dy]));
  }
  // Biểu thức FFmpeg của một đoạn: đường mặc định viết thẳng, đường khác chia thành các đoạn thẳng ngắn
  function segExpr(T, a, b, va, vb, e, map) {
    const c = cleanEase(e);
    const span = Math.max(1e-4, b - a);
    const on = (x, y) => `gte(${T},${n4(x)})*lt(${T},${n4(y)})`;
    if (Math.abs(va - vb) < 1e-9 || c === 'giu') return [`${on(a, b)}*(${n4(map(va))})`];
    if (!c) {
      const u = `((${T}-${n4(a)})/${n4(span)})`;
      return [`${on(a, b)}*(${n4(map(va))}+(${n4(map(vb) - map(va))})*if(lt(${u},0.5),4*pow(${u},3),1-pow(2-2*${u},3)/2))`];
    }
    const N = c === 'deu' ? 1 : 16;
    const p = Array.from({ length: N + 1 }, (_, i) => [a + (span * i) / N, map(va + (vb - va) * ease(c, i / N))]);
    return p.slice(0, N).map(([x, y], i) => `${on(x, p[i + 1][0])}*(${n4(y)}+(${T}-${n4(x)})*(${((p[i + 1][1] - y) / (p[i + 1][0] - x)).toFixed(6)}))`);
  }
  // pts: [{ t, v, e }] theo thứ tự thời gian
  function expr(pts, T, map = (v) => v) {
    if (!pts.length) return '0';
    const vals = pts.map((p) => map(p.v));
    if (vals.every((v) => Math.abs(v - vals[0]) < 1e-6)) return n4(vals[0]);
    const z = pts.length - 1;
    const out = [`lt(${T},${n4(pts[0].t)})*(${n4(vals[0])})`, `gte(${T},${n4(pts[z].t)})*(${n4(vals[z])})`];
    for (let i = 0; i < z; i++) if (pts[i + 1].t - pts[i].t > 1e-4) out.push(...segExpr(T, pts[i].t, pts[i + 1].t, pts[i].v, pts[i + 1].v, pts[i].e, map));
    return `(${out.join('+')})`;
  }

  // ===== KEYFRAME THEO TỪNG MỤC =====
  // clip.keys: { vol: dB cộng thêm, strength: 0-100, cut: [trái, trên, phải, dưới] phần trăm bị cắt }
  const KEYS = { vol: [-60, 20], strength: [0, 100], cut: [0, 95] };
  const listOf = (c, k) => (c && c.keys && Array.isArray(c.keys[k]) ? c.keys[k] : []);
  const mixV = (a, b, u) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * u) : a + (b - a) * u);
  function at(list, t) {
    if (!list.length) return undefined;
    if (t <= list[0].t) return list[0].v;
    const z = list[list.length - 1];
    if (t >= z.t) return z.v;
    const i = list.findIndex((p) => p.t > t) - 1;
    const [a, b] = [list[i], list[i + 1]];
    return mixV(a.v, b.v, ease(a.e, (t - a.t) / Math.max(1e-4, b.t - a.t)));
  }
  const cleanV = (k, v) => { const [lo, hi] = KEYS[k]; const f = (x) => Math.round(lim(Number(x) || 0, lo, hi) * 100) / 100; return k === 'cut' ? [0, 1, 2, 3].map((i) => f((v || [])[i])) : f(v); };
  const NEAR = 0.06;
  const keyAt = (c, k, t) => listOf(c, k).find((p) => Math.abs(p.t - t) <= NEAR);
  function setKey(c, k, t, v, e) {
    const l = listOf(c, k).slice();
    const p = { t: r3(lim(t, 0, c.duration)), v: cleanV(k, v) };
    const i = l.findIndex((x) => Math.abs(x.t - p.t) <= NEAR);
    const how = cleanEase(e === undefined ? (i >= 0 ? l[i].e : k === 'vol' ? 'deu' : undefined) : e);
    if (how) p.e = how;
    if (i >= 0) l[i] = p; else l.push(p);
    c.keys = { ...(c.keys || {}), [k]: l.sort((a, b) => a.t - b.t).slice(0, 200) };
    return p;
  }
  function dropKey(c, k, t) {
    const l = listOf(c, k).filter((p) => Math.abs(p.t - t) > NEAR);
    const { [k]: _, ...rest } = c.keys || {};
    if (l.length) c.keys = { ...rest, [k]: l }; else if (Object.keys(rest).length) c.keys = rest; else delete c.keys;
  }
  // Lấy đoạn [from, to] của clip: keyframe dời theo, chỗ cắt có mốc mới nên hình không đổi. Trả về phần thuộc tính mới
  function sliceKeys(c, from, to) {
    const cutList = (list, val, make) => {
      if (!list.length) return list;
      // Đường cong nối từ mốc i, chỉ giữ phần còn nằm trong đoạn
      const bend = (i) => { const [a, b] = [list[i], list[i + 1]]; if (!b) return undefined; const d = Math.max(1e-4, b.t - a.t); return partEase(a.e, lim((from - a.t) / d, 0, 1), lim((to - a.t) / d, 0, 1)); };
      const inside = list.flatMap((p, i) => { if (p.t <= from + 1e-3 || p.t >= to - 1e-3) return []; const { e: _, ...q } = p; const e = bend(i); return [{ ...q, t: r3(p.t - from), ...(e ? { e } : {}) }]; });
      const first = list.filter((p) => p.t <= from + 1e-3).length - 1;
      const after = list.some((p) => p.t >= to - 1e-3);
      return [...(first >= 0 || !inside.length ? [make(0, val(from), first >= 0 ? bend(first) : undefined)] : []), ...inside, ...(after && (inside.length || first >= 0) ? [make(r3(to - from), val(to))] : [])];
    };
    const out = {};
    if (c.keys) out.keys = Object.fromEntries(Object.entries(c.keys).map(([k, l]) => [k, cutList(l, (t) => cleanV(k, at(l, t)), (t, v, e) => ({ t, v, ...(cleanEase(e) ? { e } : {}) }))]));
    if (Array.isArray(c.keyframes) && c.keyframes.length) {
      const P = ['posX', 'posY', 'scale', 'opacity'];
      const val = (t) => Object.fromEntries(P.map((p) => [p, Math.round(at(c.keyframes.map((f) => ({ t: f.t, e: f.e, v: Number(f[p]) || 0 })), t) * 100) / 100]));
      out.keyframes = cutList(c.keyframes, val, (t, v, e) => ({ t, ...v, ...(cleanEase(e) ? { e } : {}) }));
    }
    return out;
  }
  // Tách clip làm hai ở giây left của clip: sửa thẳng vào hai phần
  function splitKeys(left, right, at0, whole) {
    const src = clone({ keys: left.keys || null, keyframes: left.keyframes || null });
    if (!src.keys) delete src.keys; if (!src.keyframes) delete src.keyframes;
    Object.assign(left, sliceKeys(src, 0, at0));
    Object.assign(right, sliceKeys(src, at0, whole));
  }

  // ===== CẮT KHUNG =====
  function cutAt(c, t) {
    const v = at(listOf(c, 'cut'), t) || (c.cut ? cleanV('cut', c.cut) : null);
    if (!v || v.every((x) => x < 0.05)) return null;
    const [l, tp, r, b] = v.map((x) => x / 100);
    return { x: l, y: tp, w: Math.max(0.005, 1 - l - r), h: Math.max(0.005, 1 - tp - b) };
  }
  const hasCut = (c) => listOf(c, 'cut').length > 0 || Boolean(c.cut && c.cut.some((x) => Number(x) >= 0.05));
  const cutKeys = (c) => (listOf(c, 'cut').length ? listOf(c, 'cut') : [{ t: 0, v: cleanV('cut', c.cut) }]);
  // Mặt nạ trắng đen cho FFmpeg: ô trắng đổi cỡ theo thời gian trên nền đen
  function cutFf(c, parts, key, w, h, fps, dur, out) {
    const T = Number(c.t0) ? `(t+${n4(c.t0)})` : 't';
    const l = cutKeys(c);
    const f = (i, size) => expr(l.map((p) => ({ t: p.t, e: p.e, v: p.v[i] })), T, (v) => (v / 100) * size);
    const [x, y, rx, by] = [f(0, w), f(1, h), f(2, w), f(3, h)];
    const d = dur.toFixed(3);
    parts.push(`color=c=black:s=${w}x${h}:r=${fps}:d=${d},format=rgb24[${key}n]`);
    parts.push(`color=c=white:s=${w}x${h}:r=${fps}:d=${d},format=rgb24,scale=w='max(2,round(${w}-(${x})-(${rx})))':h='max(2,round(${h}-(${y})-(${by})))':eval=frame:flags=neighbor[${key}w]`);
    parts.push(`[${key}n][${key}w]overlay=x='round(${x})':y='round(${y})':format=rgb:eof_action=pass,format=gray,lut=c0='if(gt(val,127),255,0)'[${out}]`);
  }

  // ===== TỐC ĐỘ TỰ VẼ =====
  // speedRamp dạng "c:0,1;0.5,0.3;1,2": phần của clip, tốc độ
  const cleanRamp = (pts) => {
    const l = (Array.isArray(pts) ? pts : []).map((p) => (Array.isArray(p) ? p : [p && p.t, p && p.v])).map(([x, y]) => [r3(lim(Number(x), 0, 1)), Math.round(lim(Number(y), 0.1, 10) * 100) / 100]).filter((p) => p.every(Number.isFinite)).sort((a, b) => a[0] - b[0]).filter((p, i, a) => !i || p[0] - a[i - 1][0] > 0.005).slice(0, 16);
    if (!l.length) return [[0, 1], [1, 1]];
    if (l[0][0] > 0) l.unshift([0, l[0][1]]);
    if (l[l.length - 1][0] < 1) l.push([1, l[l.length - 1][1]]);
    return l;
  };
  const rampId = (pts) => `c:${cleanRamp(pts).map((p) => p.join(',')).join(';')}`;
  const isDrawn = (id) => typeof id === 'string' && id.startsWith('c:');
  const drawn = new Map();
  function rampPoints(id) {
    if (!isDrawn(id)) return null;
    if (!drawn.has(id)) { if (drawn.size > 60) drawn.clear(); drawn.set(id, cleanRamp(id.slice(2).split(';').map((p) => p.split(',').map(Number)))); }
    return drawn.get(id);
  }

  // ===== ĐƯỜNG CONG MÀU =====
  // adjust.curves: { m, r, g, b }, mỗi đường là [[vào, ra], ...] từ 0 đến 1
  const CH = ['m', 'r', 'g', 'b'];
  const cleanCurve = (pts) => (Array.isArray(pts) ? pts : []).map((p) => [r3(lim(Number(p[0]), 0, 1)), r3(lim(Number(p[1]), 0, 1))]).filter((p) => p.every(Number.isFinite)).sort((a, b) => a[0] - b[0]).filter((p, i, a) => !i || p[0] - a[i - 1][0] > 0.004).slice(0, 16);
  const flat = (pts) => !pts || pts.length < 2 || pts.every((p) => Math.abs(p[0] - p[1]) < 0.002);
  function curveFn(raw) {
    const p = cleanCurve(raw);
    if (flat(p)) return null;
    const n = p.length;
    // Nội suy bậc ba không vượt quá điểm hai bên (Fritsch-Carlson)
    const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
    const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
    d.forEach((s, i) => { if (Math.abs(s) < 1e-9) { m[i] = 0; m[i + 1] = 0; return; } const [a, b] = [m[i] / s, m[i + 1] / s]; const q = a * a + b * b; if (q > 9) { const k = 3 / Math.sqrt(q); m[i] = k * a * s; m[i + 1] = k * b * s; } });
    return (x) => {
      if (x <= p[0][0]) return p[0][1];
      if (x >= p[n - 1][0]) return p[n - 1][1];
      let i = 0; while (x > p[i + 1][0]) i += 1;
      const h = p[i + 1][0] - p[i][0]; const u = (x - p[i][0]) / h;
      return lim((1 + 2 * u) * (1 - u) ** 2 * p[i][1] + u * (1 - u) ** 2 * h * m[i] + u * u * (3 - 2 * u) * p[i + 1][1] + u * u * (u - 1) * h * m[i + 1], 0, 1);
    };
  }
  function curvesOf(adj) {
    const c = adj && adj.curves;
    if (!c) return null;
    const f = CH.map((k) => curveFn(c[k]));
    if (f.every((x) => !x)) return null;
    return [1, 2, 3].map((i) => (y) => { const a = f[0] ? f[0](lim(y, 0, 1)) : y; return f[i] ? f[i](lim(a, 0, 1)) : a; });
  }

  // ===== CHỈNH TỪNG MÀU =====
  // adjust.hsl: { do: [sắc, đậm, sáng], ... } mỗi số -100..100
  const BANDS = [['do', 'Đỏ', 0], ['cam', 'Cam', 30], ['vang', 'Vàng', 58], ['luc', 'Lục', 120], ['ngoc', 'Ngọc', 180], ['lam', 'Lam', 225], ['tim', 'Tím', 275], ['hong', 'Hồng', 320]];
  function hslOf(adj) {
    const h = adj && adj.hsl;
    if (!h) return null;
    const v = BANDS.map(([k]) => [0, 1, 2].map((i) => lim(Number((h[k] || [])[i]) || 0, -100, 100) / 100));
    return v.some((x) => x.some((y) => Math.abs(y) > 0.004)) ? v : null;
  }
  const S = 33;
  const luts = new Map();
  function hueLut(adj) {
    const v = hslOf(adj);
    if (!v) return null;
    const key = JSON.stringify(v);
    if (luts.has(key)) return luts.get(key);
    const data = new Float32Array(S * S * S * 3);
    const hueToRgb = (h, s, l) => { const a = s * Math.min(l, 1 - l); const f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
    let i = 0;
    for (let b = 0; b < S; b++) for (let g = 0; g < S; g++) for (let r = 0; r < S; r++, i += 3) {
      const [R, G, B] = [r / (S - 1), g / (S - 1), b / (S - 1)];
      const [hi, lo] = [Math.max(R, G, B), Math.min(R, G, B)];
      const c = hi - lo; const l = (hi + lo) / 2;
      const s = c < 1e-6 ? 0 : c / (1 - Math.abs(2 * l - 1));
      let h = c < 1e-6 ? 0 : hi === R ? 60 * (((G - B) / c + 6) % 6) : hi === G ? 60 * ((B - R) / c + 2) : 60 * ((R - G) / c + 4);
      // Trọng số theo hai màu gần nhất, xám thì giữ nguyên
      let k = BANDS.length - 1;
      for (let j = 0; j < BANDS.length - 1; j++) if (h >= BANDS[j][2] && h < BANDS[j + 1][2]) k = j;
      const next = (k + 1) % BANDS.length;
      const span = (BANDS[next][2] - BANDS[k][2] + 360) % 360;
      const u = ((h - BANDS[k][2] + 360) % 360) / span; const w = u * u * (3 - 2 * u);
      const pure = lim(c * 5, 0, 1);
      const [dh, ds, dl] = [0, 1, 2].map((q) => (v[k][q] * (1 - w) + v[next][q] * w) * pure);
      h = (h + dh * 30 + 360) % 360;
      const s2 = lim(ds > 0 ? s + (1 - s) * ds * 0.6 * s + s * ds * 0.5 : s * (1 + ds), 0, 1);
      const l2 = lim(l + dl * 0.3 * (dl > 0 ? 1 - l : l) * 2 * Math.min(1, s + 0.2), 0, 1);
      const out = hueToRgb(h, s2, l2);
      data[i] = out[0]; data[i + 1] = out[1]; data[i + 2] = out[2];
    }
    const lut = { title: 'FrameLab', size: S, data, key };
    if (luts.size > 24) luts.delete(luts.keys().next().value);
    luts.set(key, lut);
    return lut;
  }
  function cubeText(lut) {
    const out = [`LUT_3D_SIZE ${lut.size}`];
    for (let i = 0; i < lut.data.length; i += 3) out.push(`${lut.data[i].toFixed(5)} ${lut.data[i + 1].toFixed(5)} ${lut.data[i + 2].toFixed(5)}`);
    return `${out.join('\n')}\n`;
  }

  // ===== ÂM LƯỢNG, BÀN TRỘN =====
  const gainOf = (db) => (db <= -59.5 ? 0 : 10 ** (db / 20));
  const volGain = (c, t) => { const l = listOf(c, 'vol'); return l.length ? gainOf(at(l, t)) : 1; };
  // project.mix: { tracks: { A1: { db, pan } }, db }
  const mixOf = (project, tr) => { const m = (project && project.mix) || {}; const t = (m.tracks || {})[tr] || {}; return { db: lim((Number(t.db) || 0) + (Number(m.db) || 0), -120, 40), off: Number(t.db) <= -59.5 || Number(m.db) <= -59.5, pan: lim(Number(t.pan) || 0, -100, 100) }; };
  function setMix(project, tr, part) {
    const m = { tracks: {}, ...(project.mix || {}) };
    if (tr === 'master') { m.db = Math.round(lim(Number(part.db) || 0, -60, 12) * 10) / 10; } else {
      const t = { ...(m.tracks[tr] || {}) };
      if (part.db !== undefined) t.db = Math.round(lim(Number(part.db) || 0, -60, 12) * 10) / 10;
      if (part.pan !== undefined) t.pan = Math.round(lim(Number(part.pan) || 0, -100, 100));
      m.tracks = { ...m.tracks, [tr]: t };
      if (!t.db && !t.pan) delete m.tracks[tr];
    }
    if (!m.db && !Object.keys(m.tracks).length) delete project.mix; else project.mix = m;
  }
  // Cùng công thức với StereoPannerNode của trình duyệt
  function panFf(pan) {
    const p = lim(Number(pan) || 0, -100, 100) / 100;
    if (Math.abs(p) < 0.005) return '';
    const x = p <= 0 ? p + 1 : p;
    const [L, R] = [Math.cos((x * Math.PI) / 2), Math.sin((x * Math.PI) / 2)];
    return p <= 0 ? `pan=stereo|c0=c0+${n4(L)}*c1|c1=${n4(R)}*c1` : `pan=stereo|c0=${n4(L)}*c0|c1=c1+${n4(R)}*c0`;
  }
  function audioFf(c) {
    const out = [];
    const l = listOf(c, 'vol');
    if (l.length) { const e = expr(l, 't'); out.push('asetpts=N/SR/TB', 'asetnsamples=n=512:p=0', `volume='if(lte(${e},-59.5),0,pow(10,(${e})/20))':eval=frame`); }
    if (c.mixOff) out.push('volume=0'); else if (Math.abs(Number(c.mixDb) || 0) > 0.04) out.push(`volume=${n4(c.mixDb)}dB`);
    const p = panFf(c.pan);
    if (p) out.push(p);
    return out;
  }

  // ===== CẮT J, CẮT L =====
  // Tiếng của clip hình thành một clip riêng, dài thêm lead giây trước và tail giây sau
  function jl(c, lead, tail, sourceEnd, floor = 0) {
    const sp = Number(c.speed) || 1;
    const a = Math.max(0, Math.min(Number(lead) || 0, (Number(c.trimStart) || 0) / sp, c.start - floor));
    const b = Math.max(0, Math.min(Number(tail) || 0, Math.max(0, ((Number(sourceEnd) || 0) - (Number(c.trimStart) || 0)) / sp - c.duration)));
    return { lead: r3(a), tail: r3(b), start: r3(c.start - a), trimStart: r3((Number(c.trimStart) || 0) - a * sp), duration: r3(c.duration + a + b) };
  }

  // ===== NHIỀU MÁY QUAY =====
  // Tìm độ lệch giữa hai đường tiếng (Float32Array cùng nhịp). Trả về số giây mà b bắt đầu sau a
  function envelope(x, rate, hz) {
    const hop = rate / hz; const n = Math.floor(x.length / hop); const out = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; const a = Math.floor(i * hop); const b = Math.floor((i + 1) * hop); for (let j = a; j < b; j++) s += x[j] * x[j]; out[i] = Math.log10(s / Math.max(1, b - a) + 1e-7); }
    return out;
  }
  // Chỗ to lên đột ngột giống nhau giữa các máy, dù máy gần máy xa thu to nhỏ khác nhau
  function rises(env) { const out = new Float32Array(env.length); for (let i = 1; i < env.length; i++) out[i] = Math.max(0, env[i] - env[i - 1]); let m = 0; out.forEach((v) => { m += v; }); m /= Math.max(1, out.length); for (let i = 0; i < out.length; i++) out[i] -= m; return out; }
  function match(a, b, from, to, least) {
    let best = { lag: 0, score: -1 };
    for (let lag = from; lag <= to; lag++) {
      const s = Math.max(0, lag); const e = Math.min(a.length, b.length + lag);
      if (e - s < least) continue;
      let d = 0; let x = 0; let y = 0;
      for (let i = s; i < e; i++) { const p = a[i]; const q = b[i - lag]; d += p * q; x += p * p; y += q * q; }
      const score = (d / Math.sqrt(x * y + 1e-12)) * Math.min(1, Math.sqrt((e - s) / Math.min(a.length, b.length)) + 0.25);
      if (score > best.score) best = { lag, score };
    }
    return best;
  }
  // Bản ghi càng dài thì trùng tình cờ càng khó, nên mức đạt giảm theo độ dài
  function offsetOf(a, b, rate) {
    const [HZ1, HZ2] = [20, 200];
    const e1 = [a, b].map((x) => rises(envelope(x, rate, HZ1)));
    const c = match(e1[0], e1[1], -e1[1].length, e1[0].length, HZ1 * 2);
    const e2 = [a, b].map((x) => rises(envelope(x, rate, HZ2)));
    const mid = Math.round((c.lag * HZ2) / HZ1);
    const f = match(e2[0], e2[1], mid - 14, mid + 14, HZ2);
    return { sec: r3(f.lag / HZ2), score: Math.round(c.score * 100) / 100, ok: c.score >= 0.22 + 1.25 / Math.sqrt(Math.min(a.length, b.length) / rate) };
  }
  // Chọn máy theo người đang nói: levels[i][k] là dB của máy i ở mốc k*step giây
  function autoCuts(levels, step, least = 2) {
    const n = Math.min(...levels.map((l) => l.length));
    const base = levels.map((l) => { const s = Array.from(l.slice(0, n)).sort((x, y) => x - y); return [s[Math.floor(n * 0.2)] || -60, Math.max(3, (s[Math.floor(n * 0.95)] || 0) - (s[Math.floor(n * 0.2)] || -60))]; });
    const win = Math.max(1, Math.round(0.6 / step));
    const loud = (i, k) => { let s = 0; let c = 0; for (let j = Math.max(0, k - win); j <= Math.min(n - 1, k + win); j++) { s += (levels[i][j] - base[i][0]) / base[i][1]; c += 1; } return s / c; };
    const out = [];
    let cur = -1; let since = -1e9;
    for (let k = 0; k < n; k++) {
      const v = levels.map((_, i) => loud(i, k));
      const top = v.indexOf(Math.max(...v));
      if (cur < 0) { cur = top; since = 0; out.push({ t: 0, cam: top }); continue; }
      if (top !== cur && v[top] > 0.25 && v[top] - v[cur] > 0.12 && k * step - since >= least) { cur = top; since = k * step; out.push({ t: r3(k * step), cam: top }); }
    }
    return out;
  }
  return { lim, EASES, cleanEase, handles, ease, expr, KEYS, listOf, at, cleanV, keyAt, setKey, dropKey, sliceKeys, splitKeys, cutAt, hasCut, cutFf, cleanRamp, rampId, isDrawn, rampPoints, CH, cleanCurve, flat, curveFn, curvesOf, BANDS, hslOf, hueLut, cubeText, gainOf, volGain, mixOf, setMix, panFf, audioFf, jl, envelope, offsetOf, autoCuts };
});
