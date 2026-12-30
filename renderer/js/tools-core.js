/* FrameLab Studio - Phần tính toán của tab Công cụ: phụ đề, cắt dồn, hạ nhạc, bám vật, chia ô, màu, bảng tính */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabToolsCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const endOf = (c) => c.start + c.duration;

  // ===== PHỤ ĐỀ SRT, VTT =====
  function parseSrt(text) {
    const sec = (s) => { const m = /(?:(\d+):)?(\d{1,2}):(\d{1,2})[,.](\d{1,3})/.exec(s); return m ? (Number(m[1]) || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000 : NaN; };
    const out = [];
    for (const block of String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
      const lines = block.split('\n').filter((l) => l.trim());
      const at = lines.findIndex((l) => l.includes('-->'));
      if (at < 0) continue;
      const [a, b] = lines[at].split('-->').map(sec);
      const body = lines.slice(at + 1).join('\n').replace(/<[^>]+>|\{\\[^}]*\}/g, '').trim();
      if (Number.isFinite(a) && b > a && body) out.push({ start: a, duration: r3(b - a), text: body });
    }
    return out;
  }
  function toSrt(clips) {
    const t = (v) => { const ms = Math.max(0, Math.round(v * 1000)); const p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
    return clips.slice().sort((a, b) => a.start - b.start).map((c, i) => `${i + 1}\n${t(c.start)} --> ${t(endOf(c))}\n${String(c.text || '').trim()}\n`).join('\n');
  }

  // ===== CẮT DỒN: bỏ các khoảng thời gian trên mọi lớp rồi kéo phần sau lại =====
  function mergeRanges(ranges, min = 0) {
    const out = [];
    ranges.filter(([a, b]) => b - a > min).sort((x, y) => x[0] - y[0]).forEach(([a, b]) => {
      const last = out[out.length - 1];
      if (last && a <= last[1] + 0.001) last[1] = Math.max(last[1], b); else out.push([Math.max(0, a), b]);
    });
    return out;
  }
  function rippleCut(clips, ranges, newId, minLen = 0.04) {
    const cuts = mergeRanges(ranges);
    const shift = (t) => t - cuts.reduce((n, [a, b]) => n + Math.max(0, Math.min(t, b) - a), 0);
    const out = [];
    for (const c of clips) {
      // Chữ không bị chẻ đôi: rút ngắn theo phần còn lại và bỏ các từ đã cắt
      if (c.type === 'text') {
        const [a, b] = [shift(c.start), shift(endOf(c))];
        if (b - a <= minLen) continue;
        const p = { ...c, start: r3(a), duration: r3(b - a) };
        if (Array.isArray(c.words) && c.words.length) {
          p.words = c.words.filter((w) => !cuts.some(([x, y]) => (w.start + w.end) / 2 > x && (w.start + w.end) / 2 < y)).map((w) => ({ ...w, start: r3(shift(w.start)), end: r3(shift(w.end)) }));
          if (!p.words.length) continue;
          if (p.words.length !== c.words.length) { p.text = p.words.map((w) => w.word).join(' '); delete p.hot; }
        }
        out.push(p);
        continue;
      }
      let parts = [[c.start, endOf(c)]];
      for (const [a, b] of cuts) parts = parts.flatMap(([x, y]) => (b <= x || a >= y ? [[x, y]] : [[x, Math.min(a, y)], [Math.max(b, x), y]].filter(([p, q]) => q - p > minLen)));
      // Nhạc nền chạy suốt thì không băm nhỏ, chỉ rút ngắn cho vừa
      if (c.keepWhole) { const len = shift(endOf(c)) - shift(c.start); if (len > minLen) out.push({ ...c, start: r3(shift(c.start)), duration: r3(len) }); continue; }
      parts.forEach(([x, y], i) => {
        const p = { ...c, start: r3(shift(x)), duration: r3(y - x) };
        if (i > 0) p.id = newId();
        if (c.type !== 'image') p.trimStart = r3((Number(c.trimStart) || 0) + (x - c.start) * (Number(c.speed) || 1));
        if (i > 0) { p.fadeIn = 0; if (c.transition) p.transition = 'none'; }
        if (i < parts.length - 1) p.fadeOut = 0;
        if (Array.isArray(c.keyframes) && x > c.start) p.keyframes = c.keyframes.map((k) => ({ ...k, t: r3(k.t - (x - c.start)) })).filter((k, n, l) => k.t >= 0 || n === l.length - 1);
        out.push(p);
      });
    }
    return { clips: out, removed: r3(cuts.reduce((n, [a, b]) => n + b - a, 0)), shift };
  }

  // ===== TIẾNG ĐỆM =====
  const FILLERS = /^(u+m+|u+h*m*|o+m+|a+h*|o+h+|e+r*m*|e+h+|hm+|mm+|uhm+|ah+m*|um+|uh+)$/;
  const isFiller = (w) => { const s = plain(w).replace(/[^a-z]/g, ''); return /^(à|ừ|ừm|ờ|ờm|ơ|ậm|ưm|ừh|um|uh|uhm|er|erm|ah|hmm*|mm+|à+|ờ+|ừ+m*)$/i.test(String(w).toLowerCase().replace(/[^\p{L}]/gu, '')) || (s.length > 2 && FILLERS.test(s)); };
  function fillerRanges(words, pad = 0.03) {
    return words.filter((w) => isFiller(w.word) && w.end > w.start).map((w) => [Math.max(0, w.start - pad), w.end + pad]);
  }

  // ===== HẠ NHẠC KHI CÓ LỜI =====
  const RAMP = 0.25;
  function duckSpans(speech, gap = 0.6) {
    const out = [];
    speech.slice().sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { const l = out[out.length - 1]; if (l && a - l[1] < gap) l[1] = Math.max(l[1], b); else out.push([a, b]); });
    return out.map(([a, b]) => [r3(a), r3(b)]);
  }
  function duckGain(duck, t) {
    if (!duck || !duck.spans) return 1;
    let g = 1;
    for (const [a, b] of duck.spans) {
      const k = Math.min(1, Math.max(0, (t - (a - RAMP)) / RAMP), Math.max(0, (b + RAMP - t) / RAMP));
      if (k > 0) g = Math.min(g, 1 + (duck.to - 1) * k);
    }
    return g;
  }
  // Cùng công thức nhưng cho FFmpeg; t của bộ lọc tính từ đầu clip. Chia nhỏ để biểu thức không quá dài
  function duckFilters(duck, clipStart, clipDur) {
    if (!duck || !Array.isArray(duck.spans)) return [];
    const to = Math.max(0, Math.min(1, Number(duck.to) || 0));
    const live = duck.spans.map(([a, b]) => [Number(a) - clipStart, Number(b) - clipStart]).filter(([a, b]) => Number.isFinite(a + b) && b + RAMP > 0 && a - RAMP < clipDur);
    const out = [];
    for (let i = 0; i < live.length; i += 12) {
      const k = live.slice(i, i + 12).map(([a, b]) => `clip(min(1,min((t-${r3(a - RAMP)})/${RAMP},(${r3(b + RAMP)}-t)/${RAMP})),0,1)`).reduce((x, y) => `max(${x},${y})`);
      out.push(`volume='1-${r3(1 - to)}*${k}':eval=frame`);
    }
    return out;
  }
  // Tìm đoạn có tiếng nói theo năng lượng, dùng khi chưa có phụ đề
  function speechRanges(samples, rate, off = 0) {
    const win = Math.round(rate * 0.05);
    const e = [];
    for (let i = 0; i + win <= samples.length; i += win) { let s = 0; for (let j = 0; j < win; j++) s += samples[i + j] ** 2; e.push(Math.sqrt(s / win)); }
    const sorted = e.slice().sort((a, b) => a - b);
    const floor = sorted[Math.floor(sorted.length * 0.15)] || 0;
    const top = sorted[Math.floor(sorted.length * 0.95)] || 0;
    const th = Math.max(0.006, floor + (top - floor) * 0.18);
    const raw = [];
    e.forEach((v, i) => { if (v > th) raw.push([off + i * 0.05, off + (i + 1) * 0.05]); });
    return duckSpans(raw, 0.35).filter(([a, b]) => b - a >= 0.2);
  }

  // ===== NHẠC VỪA ĐỘ DÀI =====
  // Hạ dần ở phách gần cuối nhất; nhạc ngắn hơn video thì nối lặp ở phách
  function fitMusic(len, beats, target) {
    const near = (t) => beats.reduce((best, b) => (Math.abs(b - t) < Math.abs(best - t) ? b : best), t);
    if (len >= target - 0.05) return [{ from: 0, dur: r3(target) }];
    const first = beats.length ? beats[0] : 0;
    let loopEnd = beats.length > 4 ? near(len - 1) : len;
    if (loopEnd > len || loopEnd < len * 0.6) loopEnd = len;
    const out = [{ from: 0, dur: r3(Math.min(target, loopEnd)) }];
    let left = target - loopEnd;
    const span = Math.max(1, loopEnd - first);
    while (left > 0.05 && out.length < 60) { out.push({ from: r3(first), dur: r3(Math.min(left, span)) }); left -= span; }
    return out;
  }
  // Chia ảnh theo phách, mỗi ảnh giữ ít nhất minLen giây
  function beatCuts(beats, count, minLen, fallback = 0.6) {
    const pts = [0];
    for (const b of beats) { if (pts.length > count) break; if (b - pts[pts.length - 1] >= minLen - 0.02) pts.push(r3(b)); }
    while (pts.length <= count) pts.push(r3(pts[pts.length - 1] + Math.max(minLen, fallback)));
    return pts.slice(0, count + 1);
  }

  // ===== CHIA Ô =====
  const GRIDS = {
    doc2: { n: 2, name: '2 ô trên dưới', cells: [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] },
    ngang2: { n: 2, name: '2 ô trái phải', cells: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] },
    doc3: { n: 3, name: '3 ô xếp dọc', cells: [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]] },
    lon2: { n: 3, name: '1 lớn 2 nhỏ', cells: [[0, 0, 1, 0.6], [0, 0.6, 0.5, 0.4], [0.5, 0.6, 0.5, 0.4]] },
    o4: { n: 4, name: '4 ô', cells: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] },
    o6: { n: 6, name: '6 ô', cells: [0, 1, 2, 3, 4, 5].map((i) => [(i % 2) / 2, Math.floor(i / 2) / 3, 0.5, 1 / 3]) },
    goc: { n: 2, name: 'Hình góc', cells: [[0, 0, 1, 1], [0.62, 0.05, 0.33, 0.24]] }
  };
  // Ảnh phủ kín ô: cắt phần thừa theo tỉ lệ của chính tệp nguồn (0..1), rồi đặt tâm vào giữa ô
  function cellPlacement(cell, srcW, srcH, W, H, gap = 0) {
    const g = gap / 2;
    const cw = Math.max(2, cell[2] * W - g * (2 - (cell[0] <= 0.001) - (cell[0] + cell[2] >= 0.999)));
    const ch = Math.max(2, cell[3] * H - g * (2 - (cell[1] <= 0.001) - (cell[1] + cell[3] >= 0.999)));
    const x0 = cell[0] * W + (cell[0] <= 0.001 ? 0 : g);
    const y0 = cell[1] * H + (cell[1] <= 0.001 ? 0 : g);
    const cover = Math.max(cw / srcW, ch / srcH);
    const fit = Math.min(W / srcW, H / srcH);
    return { scale: (cover / fit) * 100, posX: x0 + cw / 2 - W / 2, posY: y0 + ch / 2 - H / 2, crop: { w: Math.min(1, cw / (srcW * cover)), h: Math.min(1, ch / (srcH * cover)) } };
  }

  // ===== CÂN MÀU: chuyển trung bình và độ lệch màu về clip mẫu, xuất thành LUT =====
  const lin = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const gam = (x) => { const v = x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055; return Math.max(0, Math.min(1, v)); };
  function toLab(r, g, b) {
    const [R, G, B] = [lin(r), lin(g), lin(b)];
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromLab(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
  }
  function colorStats(data) {
    const sum = [0, 0, 0];
    const sq = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const v = toLab(data[i], data[i + 1], data[i + 2]);
      for (let k = 0; k < 3; k++) { sum[k] += v[k]; sq[k] += v[k] * v[k]; }
      n++;
    }
    n = Math.max(1, n);
    const mean = sum.map((v) => v / n);
    return { mean, std: sq.map((v, k) => Math.sqrt(Math.max(1e-6, v / n - mean[k] ** 2))) };
  }
  function matchCube(from, to, amount = 0.85, size = 17) {
    const k = [0, 1, 2].map((i) => Math.max(i ? 0.6 : 0.7, Math.min(i ? 1.6 : 1.4, to.std[i] / from.std[i])));
    const lines = ['TITLE "FrameLab"', `LUT_3D_SIZE ${size}`];
    for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
      const rgb = [r, g, b].map((v) => (v / (size - 1)) * 255);
      const lab = toLab(...rgb);
      const out = fromLab(...lab.map((v, i) => v + ((v - from.mean[i]) * k[i] + to.mean[i] - v) * amount));
      lines.push(out.map((v) => v.toFixed(5)).join(' '));
    }
    return lines.join('\n');
  }

  // ===== BÁM VẬT: so khớp mẫu trên ảnh xám thu nhỏ, tìm thô rồi tinh =====
  function toGray(rgba, w, h) {
    const g = new Float32Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
    return g;
  }
  function createTracker(gray, w, h, box) {
    const bw = Math.max(8, Math.min(w, Math.round(box.w)));
    const bh = Math.max(8, Math.min(h, Math.round(box.h)));
    const N = 28;
    let cx = box.x + box.w / 2;
    let cy = box.y + box.h / 2;
    let vx = 0;
    let vy = 0;
    let size = 1;
    const at = (img, x, y) => {
      const x0 = Math.max(0, Math.min(w - 2, Math.floor(x)));
      const y0 = Math.max(0, Math.min(h - 2, Math.floor(y)));
      const fx = Math.max(0, Math.min(1, x - x0));
      const fy = Math.max(0, Math.min(1, y - y0));
      const i = y0 * w + x0;
      return (img[i] * (1 - fx) + img[i + 1] * fx) * (1 - fy) + (img[i + w] * (1 - fx) + img[i + w + 1] * fx) * fy;
    };
    const patch = (img, x, y, s) => {
      const p = new Float32Array(N * N);
      let m = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = at(img, x + ((i + 0.5) / N - 0.5) * bw * s, y + ((j + 0.5) / N - 0.5) * bh * s); p[j * N + i] = v; m += v; }
      m /= p.length;
      let n = 0;
      for (let i = 0; i < p.length; i++) { p[i] -= m; n += p[i] * p[i]; }
      n = Math.sqrt(n) || 1;
      for (let i = 0; i < p.length; i++) p[i] /= n;
      return p;
    };
    const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
    const first = patch(gray, cx, cy, 1);
    let tpl = first.slice();
    return (img) => {
      const score = (x, y, s) => { const p = patch(img, x, y, s); return 0.6 * dot(p, tpl) + 0.4 * dot(p, first); };
      let best = [cx + vx, cy + vy, size, -2];
      const seen = (x, y, s) => { if (x < 0 || y < 0 || x > w || y > h) return; const v = score(x, y, s); if (v > best[3]) best = [x, y, s, v]; };
      const reach = Math.max(10, Math.min(bw, bh) * 0.7);
      const step = Math.max(1.5, Math.min(bw, bh) / 9);
      const [ox, oy] = [cx + vx, cy + vy];
      for (let y = -reach; y <= reach; y += step) for (let x = -reach; x <= reach; x += step) seen(ox + x, oy + y, size);
      for (let s = step / 2; s > 0.2; s /= 2) { const [bx, by] = best; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) seen(bx + i * s, by + j * s, best[2]); }
      for (const k of [0.96, 0.98, 1.02, 1.04]) seen(best[0], best[1], Math.max(0.4, Math.min(2.5, size * k)));
      if (best[3] > 0.45) {
        vx = (best[0] - cx) * 0.6; vy = (best[1] - cy) * 0.6;
        [cx, cy, size] = best;
        if (best[3] > 0.75) { const p = patch(img, cx, cy, size); for (let i = 0; i < tpl.length; i++) tpl[i] = tpl[i] * 0.9 + p[i] * 0.1; }
      } else { vx *= 0.5; vy *= 0.5; }
      return { x: cx, y: cy, s: size, ok: best[3] > 0.45, score: best[3] };
    };
  }
  // Đường đi mượt, lưu dạng [giây, x, y, cỡ] với tọa độ 0..1 so với tệp nguồn
  function smoothPath(pts, radius = 2) {
    return pts.map((p, i) => {
      const a = pts.slice(Math.max(0, i - radius), i + radius + 1);
      return [r3(p[0]), ...[1, 2, 3].map((k) => Math.round((a.reduce((n, q) => n + q[k], 0) / a.length) * 1e5) / 1e5)];
    });
  }
  function pathAt(path, t) {
    if (!path || !path.length) return null;
    if (t <= path[0][0]) return path[0];
    const last = path[path.length - 1];
    if (t >= last[0]) return last;
    let lo = 0;
    let hi = path.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m][0] <= t) lo = m; else hi = m; }
    const k = (t - path[lo][0]) / Math.max(1e-6, path[hi][0] - path[lo][0]);
    return path[lo].map((v, i) => v + (path[hi][i] - v) * k);
  }

  // ===== KHỚP LỜI BÀI HÁT =====
  // Ghép dãy từ của lời với dãy từ máy nghe được; dòng không nghe rõ thì nội suy giữa hai dòng gần nhất
  function alignLyrics(lines, heard, total) {
    const want = [];
    lines.forEach((ln, i) => ln.split(/\s+/).filter(Boolean).forEach((w) => want.push({ w: plain(w).replace(/[^a-z0-9]/g, ''), i })));
    const got = heard.map((w) => ({ ...w, k: plain(w.word).replace(/[^a-z0-9]/g, '') })).filter((w) => w.k);
    const [n, m] = [want.length, got.length];
    const like = (a, b) => (a === b ? 2 : (a && b && a[0] === b[0] && Math.abs(a.length - b.length) <= 1 ? 0.5 : -1));
    const S = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
    for (let i = 1; i <= n; i++) S[i][0] = -0.3 * i;
    for (let j = 1; j <= m; j++) S[0][j] = -0.3 * j;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) S[i][j] = Math.max(S[i - 1][j - 1] + like(want[i - 1].w, got[j - 1].k), S[i - 1][j] - 0.3, S[i][j - 1] - 0.3);
    const span = lines.map(() => null);
    for (let i = n, j = m; i > 0 && j > 0;) {
      const l = like(want[i - 1].w, got[j - 1].k);
      if (Math.abs(S[i][j] - S[i - 1][j - 1] - l) < 1e-4) {
        if (l > 0) { const s = span[want[i - 1].i] || (span[want[i - 1].i] = [Infinity, 0]); s[0] = Math.min(s[0], got[j - 1].start); s[1] = Math.max(s[1], got[j - 1].end); }
        i--; j--;
      } else if (Math.abs(S[i][j] - S[i - 1][j] + 0.3) < 1e-4) i--; else j--;
    }
    for (let i = 0; i < span.length; i++) {
      if (span[i]) continue;
      let b = i;
      while (b < span.length && !span[b]) b++;
      const from = i ? span[i - 1][1] : 0;
      const to = b < span.length ? span[b][0] : Math.max(from + (b - i) * 2, total || 0);
      const step = Math.max(0.3, (to - from) / (b - i));
      for (let k = i; k < b; k++) span[k] = [from + (k - i) * step, from + (k - i + 1) * step];
    }
    return lines.map((text, i) => {
      const next = i + 1 < span.length ? span[i + 1][0] : Infinity;
      const start = i ? Math.max(span[i][0], span[i - 1][0] + 0.1) : span[i][0];
      return { text, start: r3(start), duration: r3(Math.max(0.3, Math.min(next, Math.max(span[i][1], start + 0.5)) - start)) };
    });
  }

  // ===== EMOJI THEO LỜI =====
  const EMO = [['tien|gia|dong|trieu|ty|luong|thu nhap', '1f4b0'], ['yeu|thuong|tim', '2764-fe0f|2764'], ['cuoi|vui|hai huoc|haha', '1f602'], ['khoc|buon', '1f62d'], ['lua|nong|hot|chay', '1f525'], ['bat ngo|ngac nhien|soc', '1f631'], ['chuc mung|tuyet voi|thanh cong', '1f389'], ['sinh nhat', '1f382'], ['ngoi sao|xuat sac', '2b50'], ['dien thoai|goi', '1f4f1'], ['thoi gian|gio|phut|nhanh', '23f0'], ['an|ngon|com', '1f60b'], ['cafe|ca phe', '2615'], ['xe may', '1f3cd-fe0f|1f3cd'], ['xe dien|xe|oto|o to', '1f697'], ['nha', '1f3e0'], ['hoc|sach|tieng anh', '1f4da'], ['y tuong|meo|bi quyet', '1f4a1'], ['nhac|hat', '1f3b5'], ['mua|cho|shop|don hang', '1f6d2'], ['qua|tang', '1f381'], ['dung|dong y|chinh xac', '2705'], ['sai|khong duoc|dung lai', '274c'], ['canh bao|chu y|nguy hiem', '26a0-fe0f|26a0'], ['the gioi|du lich', '1f30f'], ['may bay|bay', '2708-fe0f|2708'], ['troi|nang', '2600-fe0f|2600'], ['mua lon|troi mua', '1f327-fe0f|1f327'], ['manh|khoe', '1f4aa'], ['cam on', '1f64f'], ['suy nghi|tai sao|hoi', '1f914'], ['ngu', '1f634'], ['chet|kinh khung', '1f480'], ['hoa', '1f338'], ['cho con|con cho', '1f436'], ['meo con|con meo', '1f431'], ['vo dich|giai nhat', '1f3c6'], ['tang truong|tang', '1f4c8'], ['giam', '1f4c9'], ['viet nam', '1f1fb-1f1f3']];
  function emojiFor(text) {
    const t = ` ${plain(text).replace(/[^a-z0-9]+/g, ' ')} `;
    let best = null;
    for (const [keys, codes] of EMO) for (const k of keys.split('|')) if (t.includes(` ${k} `) && (!best || k.length > best.k.length)) best = { k, codes: codes.split('|') };
    return best;
  }
  // Từ khóa khi không có AI: số liệu, chữ in hoa, từ dài nhất không phải hư từ
  const STOP = new Set('va la cua cho voi trong mot nhung cac thi ma khi nay do duoc khong co se da dang rat nhu tu den cung hay hoac nhieu lam minh ban toi chung ta the nao gi vi nen neu len xuong ra vao day kia roi cai con nguoi cung'.split(' '));
  function guessKeywords(text) {
    const words = String(text).trim().split(/\s+/);
    const num = words.map((w, i) => i).filter((i) => /\d/.test(words[i]) || (words[i].length > 2 && words[i] === words[i].toUpperCase() && /\p{L}/u.test(words[i])));
    if (num.length) return num.slice(0, 3);
    const pick = words.map((w, i) => [w.replace(/[^\p{L}]/gu, ''), i]).filter(([w]) => w.length > 2 && !STOP.has(plain(w))).sort((a, b) => b[0].length - a[0].length)[0];
    return pick && words.length > 2 ? [pick[1]] : [];
  }

  // ===== CLIP NGẮN =====
  // Gom câu liền nhau thành đoạn dài gần mục tiêu, ưu tiên ngắt ở chỗ nghỉ dài
  function sliceLong(items, total, target) {
    const segs = items.length ? items.map((c) => [c.start, endOf(c)]).sort((a, b) => a[0] - b[0]) : [];
    if (!segs.length) { const n = Math.max(1, Math.round(total / target)); return Array.from({ length: n }, (_, i) => [r3((total / n) * i), r3((total / n) * (i + 1))]); }
    const out = [];
    let from = segs[0][0];
    segs.forEach(([, b], i) => {
      const next = segs[i + 1];
      const len = b - from;
      const gap = next ? next[0] - b : 9;
      if (!next || len >= target * 1.25 || (len >= target * 0.75 && gap > 0.35)) { if (len >= Math.min(5, target * 0.4)) out.push([r3(Math.max(0, from - 0.1)), r3(Math.min(total, b + 0.2))]); if (next) from = next[0]; }
    });
    return out;
  }

  // ===== BẢNG CSV, XLSX =====
  function parseCsv(text) {
    const s = String(text).replace(/^\uFEFF/, '');
    const head = s.split('\n', 1)[0];
    const sep = ['\t', ';', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0];
    const rows = [];
    let row = [];
    let cell = '';
    let q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim()));
  }
  async function unzip(bytes, want) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let e = bytes.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Tệp Excel không đọc được');
    const out = {};
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const [method, size, nl, xl, cl, off] = [v.getUint16(p + 10, true), v.getUint32(p + 20, true), v.getUint16(p + 28, true), v.getUint16(p + 30, true), v.getUint16(p + 32, true), v.getUint32(p + 42, true)];
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl));
      if (want(name)) {
        const at = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
        const raw = bytes.subarray(at, at + size);
        out[name] = method === 0 ? new TextDecoder().decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  const xmlText = (s) => s.replace(/<rPh[\s\S]*?<\/rPh>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&amp;/g, '&');
  async function parseXlsx(bytes) {
    const z = await unzip(bytes, (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
    const shared = [...(z['xl/sharedStrings.xml'] || '').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => xmlText(m[1]));
    const sheet = Object.keys(z).filter((k) => k.includes('worksheets')).sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
    const rows = [];
    for (const r of (z[sheet] || '').matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const row = [];
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /r="([A-Z]+)\d+"/.exec(c[1]);
        const col = ref ? [...ref[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
        const type = (/t="(\w+)"/.exec(c[1]) || [])[1];
        const val = (/<v>([\s\S]*?)<\/v>/.exec(c[2] || '') || [])[1];
        row[col] = type === 's' ? shared[Number(val)] || '' : (type === 'inlineStr' ? xmlText(c[2]) : xmlText(val || ''));
      }
      rows.push(Array.from(row, (x) => x || ''));
    }
    return rows.filter((r) => r.some((c) => c.trim()));
  }
  // {tên cột} trong chữ được thay bằng ô tương ứng; không có dấu ngoặc thì cột thứ n thay chữ thứ n
  function fillRow(texts, head, row) {
    const key = (s) => plain(s).replace(/\s+/g, ' ').trim();
    const cols = new Map(head.map((h, i) => [key(h), row[i] || '']));
    if (texts.some((t) => /\{[^}]+\}/.test(t))) return texts.map((t) => t.replace(/\{([^}]+)\}/g, (all, k) => (cols.has(key(k)) ? cols.get(key(k)) : all)));
    const vals = head.map((h, i) => [h, row[i] || '']).filter(([h]) => !/^(anh|hinh|video|tep|file)\b/.test(key(h))).map(([, v]) => v);
    return texts.map((t, i) => (vals[i] !== undefined && vals[i] !== '' ? vals[i] : t));
  }

  return { plain, parseSrt, toSrt, mergeRanges, rippleCut, isFiller, fillerRanges, duckSpans, duckGain, duckFilters, speechRanges, fitMusic, beatCuts, GRIDS, cellPlacement, colorStats, matchCube, toGray, createTracker, smoothPath, pathAt, alignLyrics, emojiFor, guessKeywords, sliceLong, parseCsv, parseXlsx, fillRow };
});
