/* FrameLab Studio - Chữ nằm sau người, chữ bám vật và sóng nhạc: vẽ bằng canvas cho cả xem trước lẫn bản xuất */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tools-core'));
  else root.FrameLabPainted = factory(root.FrameLabToolsCore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  const isWave = (c) => Boolean(c && c.wave && c.wave.data);
  // Kéo giãn riêng bề rộng, bề cao khi tắt Thu phóng đồng nhất
  const stretchOf = (c) => (c.uniformScale === false ? [c.stretchX, c.stretchY].map((v) => Math.max(0.1, Math.min(3, (Number(v) || 100) / 100))) : [1, 1]);
  const isStretched = (c) => stretchOf(c).some((v) => Math.abs(v - 1) > 0.001);
  const isPainted = (c) => Boolean(c && c.type === 'text' && (isStretched(c) || c.behind || c.art || isWave(c) || (c.follow && c.follow.path && c.follow.path.length)));

  // Vị trí tại thời điểm t: cộng độ dời của vật so với lúc bắt đầu bám. Tọa độ đường đi tính theo phần của khung hình
  function at(c, localT, W, H) {
    if (!c.follow || !c.follow.path || !c.follow.path.length) return c;
    const p = Core.pathAt(c.follow.path, localT);
    const p0 = c.follow.path[0];
    return { ...c, posX: (Number(c.posX) || 0) + (p[1] - p0[1]) * W, posY: (Number(c.posY) || 0) + (p[2] - p0[2]) * H, scale: (Number(c.scale) || 100) * (c.follow.zoom ? p[3] / p0[3] : 1) };
  }
  const still = (c) => !c.mg && !isWave(c) && !c.follow && (!c.captionAnim || c.captionAnim === 'none') && !c.karaoke;

  const cache = new Map();
  function bytesOf(c) {
    let b = cache.get(c.wave.data);
    if (!b) {
      const s = atob(c.wave.data);
      b = Uint8Array.from(s, (ch) => ch.charCodeAt(0));
      if (cache.size > 12) cache.clear();
      cache.set(c.wave.data, b);
    }
    return b;
  }
  // Giá trị từng cột ở thời điểm t, nội suy giữa hai khung để chạy mượt
  function levels(c, t) {
    const { bars, fps } = c.wave;
    const b = bytesOf(c);
    const frames = Math.floor(b.length / bars);
    const x = Math.max(0, Math.min(frames - 1.001, (t + (Number(c.wave.from) || 0)) * fps));
    const i = Math.floor(x);
    const k = x - i;
    return Array.from({ length: bars }, (_, n) => ((b[i * bars + n] || 0) * (1 - k) + (b[Math.min(frames - 1, i + 1) * bars + n] || 0) * k) / 255);
  }
  function drawWave(ctx, c, t, W, H) {
    const v = levels(c, t);
    const n = v.length;
    const k = (Number(c.scale) || 100) / 100;
    const w = W * Math.max(0.1, Math.min(1, (Number(c.wrapWidth) || 80) / 100)) * k;
    const h = (Number(c.fontSize) || 36) * 4 * k;
    const cx = W / 2 + (Number(c.posX) || 0);
    const cy = (H * (Number(c.yPos) || 82)) / 100 + (Number(c.posY) || 0);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((Number(c.rotation) || 0) * Math.PI) / 180);
    ctx.globalAlpha = Math.max(0, Math.min(1, Number(c.opacity ?? 100) / 100));
    ctx.fillStyle = ctx.strokeStyle = c.color || '#ffffff';
    let size = [w, h];
    if (c.wave.style === 'tron') {
      const r = Math.min(w, H) * 0.24;
      const bw = Math.max(1.5, ((Math.PI * 2 * r) / (n * 2)) * 0.62);
      for (let i = 0; i < n * 2; i++) {
        const len = Math.max(bw, v[i < n ? i : n * 2 - 1 - i] * r * 0.8);
        ctx.save();
        ctx.rotate((i / (n * 2)) * Math.PI * 2);
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -r - len, bw, len, bw / 2);
        ctx.fill();
        ctx.restore();
      }
      size = [r * 3.6, r * 3.6];
    } else if (c.wave.style === 'song') {
      ctx.lineWidth = Math.max(2, h * 0.03);
      ctx.lineJoin = 'round';
      for (const [dir, a] of [[-1, 1], [1, 0.45]]) {
        ctx.globalAlpha *= a;
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0);
        for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) / n) * w; const y = dir * v[i] * h * 0.5; const nx = -w / 2 + ((i + 1.5) / n) * w; const ny = dir * (v[i + 1] || 0) * h * 0.5; ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); }
        ctx.lineTo(w / 2, 0);
        ctx.stroke();
      }
    } else {
      const bw = (w / n) * 0.62;
      v.forEach((x, i) => { const len = Math.max(bw, x * h); ctx.beginPath(); ctx.roundRect(-w / 2 + (i + 0.19) * (w / n), c.wave.style === 'chan' ? h / 2 - len : -len / 2, bw, len, bw / 2); ctx.fill(); });
    }
    ctx.restore();
    return { clipId: c.id, cx, cy, w: size[0] + 12, h: size[1] + 12, rotDeg: Number(c.rotation) || 0 };
  }

  // Phân tích âm thanh thành các cột: dải tần chia theo thang log, bật nhanh tắt chậm
  function analyse(samples, rate, fps = 30, bars = 40, fft) {
    const N = 2048;
    const frames = Math.max(1, Math.floor((samples.length / rate) * fps));
    const out = new Float32Array(frames * bars);
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    const edge = Array.from({ length: bars + 1 }, (_, i) => Math.min(N / 2 - 1, Math.max(1, Math.round((60 * (9000 / 60) ** (i / bars) * N) / rate))));
    let top = 1e-6;
    for (let f = 0; f < frames; f++) {
      const at = Math.round((f / fps) * rate) - N / 2;
      for (let i = 0; i < N; i++) { re[i] = (samples[at + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
      fft(re, im, false);
      for (let b = 0; b < bars; b++) {
        let s = 0;
        const hi = Math.max(edge[b] + 1, edge[b + 1]);
        for (let k = edge[b]; k < hi; k++) s = Math.max(s, Math.hypot(re[k], im[k]));
        const v = Math.log1p(s * (0.5 + b / bars) * 0.6);
        out[f * bars + b] = f ? Math.max(v, out[(f - 1) * bars + b] * 0.86) : v;
        top = Math.max(top, v);
      }
    }
    const bytes = Uint8Array.from(out, (v) => Math.round(Math.min(1, (v / top) ** 1.35) * 255));
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return { data: btoa(s), fps, bars };
  }

  return { stretchOf, isStretched, isPainted, isWave, at, still, drawWave, analyse, levels };
});
