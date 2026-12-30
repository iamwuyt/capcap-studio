/* FrameLab Studio - Chống rung điện tử: từ chuyển động máy đo được, tính phép dịch, xoay, phóng cho từng khung. Xem trước và bản xuất dùng chung */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabStabilize = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // sec: bề rộng cửa sổ làm mượt đường máy; khóa máy thì giữ một điểm nhìn cố định
  const MODES = [
    { id: 'light', name: 'Nhẹ', sec: 0.22 },
    { id: 'mid', name: 'Vừa', sec: 0.55 },
    { id: 'strong', name: 'Mạnh', sec: 1.2 },
    { id: 'lock', name: 'Khóa máy', sec: 0 }
  ];
  const DEFAULT = { mode: 'mid', crop: 15 };
  const isOn = (c) => Boolean(c && c.type === 'video' && c.stabilize && c.filePath);
  const optionsOf = (c) => ({ ...DEFAULT, ...(c.stab || {}) });

  function gauss(a, s) {
    const n = a.length;
    if (s < 0.3) return Float64Array.from(a);
    const R = Math.ceil(s * 3);
    const k = Array.from({ length: R + 1 }, (_, i) => Math.exp(-(i * i) / (2 * s * s)));
    const o = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let v = 0; let w = 0;
      // Hai đầu clip: lấy đối xứng qua điểm đầu để đường máy đang lia không bị ghì lại
      for (let j = -R; j <= R; j++) {
        const p = i + j;
        const x = p < 0 ? 2 * a[0] - a[Math.min(n - 1, -p)] : p >= n ? 2 * a[n - 1] - a[Math.max(0, 2 * (n - 1) - p)] : a[p];
        const q = k[Math.abs(j)]; v += x * q; w += q;
      }
      o[i] = v / w;
    }
    return o;
  }

  // Mức phóng tối thiểu để ảnh đã dịch (tính theo bề ngang, bề cao khung) và xoay vẫn che kín khung
  function needZoom(x, y, a, r) {
    const c = Math.cos(a); const s = Math.sin(a);
    let z = 1;
    for (const [px, py] of [[r, 1], [r, -1], [-r, 1], [-r, -1]]) {
      const qx = (px * c + py * s) / r; const qy = -px * s + py * c;
      z = Math.max(z, qx > 0 ? qx / Math.max(0.05, 1 + 2 * x) : -qx / Math.max(0.05, 1 - 2 * x), qy > 0 ? qy / Math.max(0.05, 1 + 2 * y) : -qy / Math.max(0.05, 1 - 2 * y));
    }
    return z;
  }

  const plans = new WeakMap();
  // data: { t: [giây của từng khung nguồn], m: [[dx, dy, góc]...] theo tỉ lệ khung, r: ngang / cao }
  function plan(data, opt) {
    const o = { ...DEFAULT, ...opt };
    const key = `${o.mode}|${o.crop}`;
    const kept = plans.get(data) || {};
    if (kept[key]) return kept[key];
    const n = data.t.length;
    const fps = n > 1 ? (n - 1) / Math.max(0.001, data.t[n - 1] - data.t[0]) : 30;
    const path = [0, 1, 2].map(() => new Float64Array(n));
    for (let i = 0; i < n; i++) {
      const m = data.m[i] || [0, 0, 0];
      // Nhảy cảnh trong tệp nguồn cho số đo vô nghĩa: coi như máy đứng yên
      const bad = Math.abs(m[0]) > 0.16 || Math.abs(m[1]) > 0.16 || Math.abs(m[2]) > 0.2;
      for (let k = 0; k < 3; k++) path[k][i] = (i ? path[k][i - 1] : 0) + (bad || !i ? 0 : m[k]);
    }
    const mode = MODES.find((x) => x.id === o.mode) || MODES[1];
    const fix = path.map((p, k) => {
      const still = p.reduce((s, v) => s + v, 0) / Math.max(1, n);
      const smooth = mode.sec ? gauss(p, mode.sec * fps) : p.map(() => still);
      return p.map((v, i) => (k === 2 ? -1 : 1) * (v - smooth[i])); // số đo của vidstab là lượng cần dịch để bù, không phải hướng máy đi
    });
    const maxZ = 1 + Math.max(2, Math.min(40, Number(o.crop) || 15)) / 100;
    const need = (i, k) => needZoom(fix[0][i] * k, fix[1][i] * k, fix[2][i] * k, data.r);
    // Chỗ rung quá mức cho phép: giảm dần lượng bù quanh đó thay vì để lộ viền đen
    const cap = new Float64Array(n).fill(1);
    let tight = false;
    for (let i = 0; i < n; i++) if (need(i, 1) > maxZ) { let lo = 0; let hi = 1; for (let q = 0; q < 14; q++) { const mid = (lo + hi) / 2; if (need(i, mid) > maxZ) hi = mid; else lo = mid; } cap[i] = lo; tight = true; }
    let gain = cap;
    if (tight) {
      const R = Math.max(1, Math.round(fps * 0.6));
      const low = cap.map((_, i) => { let v = 1; for (let j = Math.max(0, i - R); j <= Math.min(n - 1, i + R); j++) v = Math.min(v, cap[j]); return v; });
      gain = gauss(low, R / 3).map((v, i) => Math.max(0, Math.min(v, cap[i])));
    }
    let zoom = 1;
    const f = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) f[i * 3 + k] = fix[k][i] * gain[i]; zoom = Math.max(zoom, needZoom(f[i * 3], f[i * 3 + 1], f[i * 3 + 2], data.r)); }
    // Nhích thêm một chút để làm tròn điểm ảnh không lộ mép
    const out = { t: data.t, f, zoom: zoom > 1.0005 ? zoom + 0.004 : 1, n };
    plans.set(data, { ...kept, [key]: out });
    return out;
  }

  // Khung nguồn đang hiện ở giây s: khung cuối cùng có mốc không vượt quá s
  function indexAt(t, s) {
    let lo = 0; let hi = t.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (t[mid] <= s + 0.002) lo = mid; else hi = mid - 1; }
    return lo;
  }
  function at(p, s) {
    const i = indexAt(p.t, s) * 3;
    return { x: p.f[i], y: p.f[i + 1], a: p.f[i + 2], z: p.zoom };
  }
  // Áp lên canvas đang có gốc ở tâm ảnh, ảnh vẽ cỡ w x h
  function applyTo(ctx, k, w, h) { ctx.rotate(k.a); ctx.scale(k.z, k.z); ctx.translate(k.x * w, k.y * h); }

  // Bốn góc khung đích lấy từ điểm nào của ảnh gốc: nghịch đảo của applyTo
  function corners(p, i, w, h) {
    const x = p.f[i * 3] * w; const y = p.f[i * 3 + 1] * h; const a = p.f[i * 3 + 2];
    const c = Math.cos(a); const s = Math.sin(a);
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]].flatMap(([px, py]) => [(px * c + py * s) / p.zoom - x + w / 2, (-px * s + py * c) / p.zoom - y + h / 2]);
  }
  function between(p, s) {
    const i = indexAt(p.t, s); const j = Math.min(p.t.length - 1, i + 1);
    return [i, j, j > i ? Math.max(0, Math.min(1, (s - p.t[i]) / (p.t[j] - p.t[i]))) : 0];
  }
  function cornersAt(p, s, w, h) { const [i, j, k] = between(p, s); const a = corners(p, i, w, h); const b = corners(p, j, w, h); return a.map((v, n) => v + (b[n] - v) * k); }
  function atSmooth(p, s) { const [i, j, k] = between(p, s); const v = (n) => p.f[i * 3 + n] + (p.f[j * 3 + n] - p.f[i * 3 + n]) * k; return { x: v(0), y: v(1), a: v(2), z: p.zoom }; }
  // Bộ lọc FFmpeg đặt lại góc nhìn cho từng khung, bắt đầu từ khung nguồn đầu tiên không sớm hơn from, tới hết to
  // rate: tệp đã chèn khung thì góc nhìn cũng nội suy giữa hai khung gốc
  function toFf(p, from, to, w, h, rate) {
    let a = 0;
    while (a < p.n - 1 && p.t[a] < from - 0.0005) a++;
    let b = a;
    while (b < p.n - 1 && p.t[b + 1] < to + 0.1) b++;
    const rows = [];
    if (rate) for (let s = from; s < to + 0.1; s += 1 / rate) rows.push(cornersAt(p, s, w, h));
    else for (let i = a; i <= b; i++) rows.push(corners(p, i, w, h));
    // FFmpeg đọc lại công thức ở mỗi khung: chia thành nhiều đoạn ngắn, mỗi đoạn chỉ bật đúng lúc của nó thì clip dài vẫn nhanh
    const STEP = 200;
    const tree = (k, lo, hi) => { if (lo === hi) return String(Number(rows[lo][k].toFixed(3))); const m = (lo + hi + 1) >> 1; return `if(lt(on,${m + 1}),${tree(k, lo, m - 1)},${tree(k, m, hi)})`; }; // on đếm từ 1
    const out = [];
    for (let s = 0; s < rows.length; s += STEP) {
      const last = Math.min(rows.length, s + STEP) - 1;
      const opt = ['x0', 'y0', 'x1', 'y1', 'x2', 'y2', 'x3', 'y3'].map((n, k) => `${n}='${tree(k, s, last)}'`);
      const when = rows.length <= STEP ? '' : `:enable='${last === rows.length - 1 ? `gte(n,${s})` : `between(n,${s},${last})`}'`;
      out.push(`perspective=${opt.join(':')}:interpolation=cubic:sense=source:eval=frame${when}`);
    }
    return out.join(',');
  }
  return { MODES, DEFAULT, isOn, optionsOf, plan, at, atSmooth, applyTo, corners, toFf, needZoom };
});
