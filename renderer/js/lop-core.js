/* FrameLab Studio - Lớp hình quanh người nói: phần tính toán. Mặt nạ vẽ tay, vạch trước sau, lớp sau người, ảnh quay quanh, chọn câu, tránh mặt */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabLopCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const r4 = (v) => Math.round(v * 10000) / 10000;
  const lim = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - ((-2 * p + 2) ** 3) / 2);
  const endOf = (c) => c.start + c.duration;
  const isPic = (c) => Boolean(c && ['video', 'image'].includes(c.type) && !c.disabled);

  // ===== MẶT NẠ TRÊN CLIP =====
  // cutMask: { kind: 'path' | 'ellipse' | 'rect' | 'wipe', pts, box, round, feather, invert, kf, line }
  // Tọa độ theo phần của hình nguồn (0..1). kf: [{ t, x, y, s, r }] là độ dời, cỡ, góc so với lúc vẽ. Video tính t theo giây của tệp nguồn nên cắt, tách, đổi tốc độ không làm lệch
  const hasMask = (c) => { const m = c && c.cutMask; return Boolean(m && !m.off && (m.kind === 'path' ? Array.isArray(m.pts) && m.pts.length > 2 : ['ellipse', 'rect', 'wipe'].includes(m.kind))); };
  const isCut = (c) => Boolean(c && (c.person || hasMask(c)));
  function maskTime(c, localT, map) {
    if (c.type !== 'video') return localT;
    const ramp = c.speedRamp && c.speedRamp !== 'none' ? c.speedRamp : '';
    return (Number(c.trimStart) || 0) + (ramp && map ? map(ramp, localT, c.duration) : localT * (Number(c.speed) || 1));
  }
  function maskAt(m, t) {
    const l = m.kf;
    if (!Array.isArray(l) || !l.length) return { x: 0, y: 0, s: 1, r: 0 };
    const full = (k) => ({ x: Number(k.x) || 0, y: Number(k.y) || 0, s: Number(k.s) || 1, r: Number(k.r) || 0 });
    if (t <= l[0].t) return full(l[0]);
    if (t >= l[l.length - 1].t) return full(l[l.length - 1]);
    let i = 0;
    while (l[i + 1].t < t) i++;
    const [a, b] = [full(l[i]), full(l[i + 1])];
    const k = (t - l[i].t) / Math.max(1e-6, l[i + 1].t - l[i].t);
    return Object.fromEntries(Object.keys(a).map((q) => [q, a[q] + (b[q] - a[q]) * k]));
  }
  // Khung bao của mặt nạ lúc vẽ; tâm là điểm neo khi phóng, xoay
  function maskBox(m) {
    if (m.kind !== 'path') return m.box || { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    const xs = m.pts.map((p) => p.x);
    const ys = m.pts.map((p) => p.y);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { x, y, w: Math.max(0.001, Math.max(...xs) - x), h: Math.max(0.001, Math.max(...ys) - y) };
  }
  // Đặt mốc tại t, có mốc gần thì sửa
  function putKey(m, t, part) {
    const now = { ...maskAt(m, t), ...part };
    const l = (m.kf || []).filter((k) => Math.abs(k.t - t) > 0.04);
    l.push({ t: r3(t), x: r4(now.x), y: r4(now.y), s: r4(now.s), r: r3(now.r) });
    m.kf = l.sort((a, b) => a.t - b.t);
    return m;
  }
  // Rút đường bám của máy (một điểm mỗi khung) còn vài mốc sửa được, lệch không quá 0,15% khung
  function thinKeys(list, tol = 0.0015) {
    if (list.length < 3) return list;
    const keep = new Set([0, list.length - 1]);
    const walk = (a, b) => {
      let [far, at] = [0, -1];
      for (let i = a + 1; i < b; i++) {
        const k = (list[i].t - list[a].t) / Math.max(1e-6, list[b].t - list[a].t);
        const d = Math.max(...['x', 'y'].map((q) => Math.abs(list[i][q] - list[a][q] - (list[b][q] - list[a][q]) * k)), Math.abs(list[i].s - list[a].s - (list[b].s - list[a].s) * k) * 0.25);
        if (d > far) [far, at] = [d, i];
      }
      if (far > tol) { keep.add(at); walk(a, at); walk(at, b); }
    };
    walk(0, list.length - 1);
    return list.filter((_, i) => keep.has(i));
  }
  // path: [[giây, x, y, cỡ]] tâm vật theo hình nguồn; from: giây nguồn của khung đầu; at: giây nguồn lúc vẽ
  function keysFromTrack(path, from, at) {
    const near = path.reduce((a, b) => (Math.abs(b[0] + from - at) < Math.abs(a[0] + from - at) ? b : a), path[0]);
    return thinKeys(path.map((p) => ({ t: r3(p[0] + from), x: r4(p[1] - near[1]), y: r4(p[2] - near[2]), s: r4(p[3] / near[3]), r: 0 })));
  }
  // Vẽ tay cho ra hàng trăm điểm: rút còn những điểm giữ được dáng
  function thinPoints(pts, tol = 0.004) {
    if (pts.length < 4) return pts;
    const keep = new Set([0, pts.length - 1]);
    const walk = (a, b) => {
      const [p, q] = [pts[a], pts[b]];
      const [dx, dy] = [q.x - p.x, q.y - p.y];
      const len = Math.hypot(dx, dy);
      let [far, at] = [0, -1];
      for (let i = a + 1; i < b; i++) { const d = len < 1e-6 ? Math.hypot(pts[i].x - p.x, pts[i].y - p.y) : Math.abs(dy * (pts[i].x - p.x) - dx * (pts[i].y - p.y)) / len; if (d > far) [far, at] = [d, i]; }
      if (far > tol) { keep.add(at); walk(a, at); walk(at, b); }
    };
    // Nét khép kín: điểm đầu gần điểm cuối nên phải chia ở điểm xa nhất
    const mid = pts.reduce((m, p, i) => (Math.hypot(p.x - pts[0].x, p.y - pts[0].y) > Math.hypot(pts[m].x - pts[0].x, pts[m].y - pts[0].y) ? i : m), 0);
    keep.add(mid);
    walk(0, mid); walk(mid, pts.length - 1);
    const out = pts.filter((_, i) => keep.has(i)).map((p) => ({ x: r4(p.x), y: r4(p.y) }));
    if (out.length > 3 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) < tol * 3) out.pop();
    return out;
  }
  // Tay cầm tự tính cho nét cong mượt; điểm có tay cầm riêng (ax, ay, bx, by) thì giữ
  function handles(pts, smooth) {
    const n = pts.length;
    return pts.map((p, i) => {
      if (p.ax !== undefined) return p;
      if (!smooth) return { ...p, ax: 0, ay: 0, bx: 0, by: 0 };
      const [a, b] = [pts[(i + n - 1) % n], pts[(i + 1) % n]];
      const k = 1 / 6;
      return { ...p, ax: (a.x - b.x) * k, ay: (a.y - b.y) * k, bx: (b.x - a.x) * k, by: (b.y - a.y) * k };
    });
  }
  // Nét của mặt nạ trên khung w x h
  function traceMask(x, m, t, w, h) {
    const k = maskAt(m, t);
    const b = maskBox(m);
    const [cx, cy] = [(b.x + b.w / 2) * w, (b.y + b.h / 2) * h];
    const a = (k.r * Math.PI) / 180;
    const [c, s] = [Math.cos(a) * k.s, Math.sin(a) * k.s];
    const to = (px, py) => { const [dx, dy] = [px * w - cx, py * h - cy]; return [cx + k.x * w + dx * c - dy * s, cy + k.y * h + dx * s + dy * c]; };
    x.beginPath();
    if (m.kind === 'ellipse') { x.ellipse(cx + k.x * w, cy + k.y * h, (b.w * w * k.s) / 2, (b.h * h * k.s) / 2, a, 0, Math.PI * 2); return; }
    if (m.kind === 'rect') {
      const [rw, rh] = [b.w * w * k.s, b.h * h * k.s];
      x.save();
      x.translate(cx + k.x * w, cy + k.y * h);
      x.rotate(a);
      x.roundRect(-rw / 2, -rh / 2, rw, rh, Math.min(rw, rh) * lim(m.round, 0, 50, 12) / 100);
      x.restore();
      return;
    }
    const l = handles(m.pts, m.smooth !== false);
    x.moveTo(...to(l[0].x, l[0].y));
    for (let i = 0; i < l.length; i++) {
      const [p, q] = [l[i], l[(i + 1) % l.length]];
      x.bezierCurveTo(...to(p.x + p.bx, p.y + p.by), ...to(q.x + q.ax, q.y + q.ay), ...to(q.x, q.y));
    }
    x.closePath();
  }
  const featherPx = (m, w, h) => (lim(m.feather, 0, 100, 0) / 100) * 0.08 * Math.min(w, h);
  const isStillMask = (m) => (m.kind === 'wipe' ? new Set((m.p || []).map((k) => k.v)).size < 2 : !m.kf || m.kf.length < 2);
  // Vị trí vạch chia theo phần của khung hình, tính theo giây từ đầu clip
  function wipeAt(m, t) {
    const l = m.p && m.p.length ? m.p : [{ t: 0, v: 0.5 }];
    if (t <= l[0].t) return l[0].v;
    if (t >= l[l.length - 1].t) return l[l.length - 1].v;
    let i = 0;
    while (l[i + 1].t < t) i++;
    return l[i].v + (l[i + 1].v - l[i].v) * ease((t - l[i].t) / Math.max(1e-6, l[i + 1].t - l[i].t));
  }
  // Ba cách chạy của vạch chia
  function wipePlan(kind, dur) {
    const at = (list) => list.map(([k, v]) => ({ t: r3(dur * k), v }));
    if (kind === 'giua') return [{ t: 0, v: 0.5 }];
    if (kind === 'lac') return at([[0, 0.5], [0.22, 0.14], [0.5, 0.86], [0.78, 0.3], [1, 0.5]]);
    return at([[0, 1], [0.12, 1], [0.82, 0], [1, 0]]);
  }
  // Vẽ mặt nạ (trắng là giữ) lên canvas rỗng cỡ w x h. rect: chỗ đứng của hình trong khung W x H, chỉ vạch chia cần
  function paintMask(x, m, t, localT, w, h, rect) {
    x.save();
    x.fillStyle = '#fff';
    if (m.kind === 'wipe') {
      const v = wipeAt(m, localT);
      const doc = m.dir === 'doc';
      const cut = doc ? ((v * rect.H - (rect.cy - rect.h / 2)) / rect.h) * h : ((v * rect.W - (rect.cx - rect.w / 2)) / rect.w) * w;
      if (doc) x.fillRect(0, cut, w, h * 3); else x.fillRect(cut, 0, w * 3, h);
    } else {
      const f = featherPx(m, w, h);
      if (m.invert) { x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-out'; }
      if (f > 0.3) x.filter = `blur(${f.toFixed(2)}px)`;
      traceMask(x, m, t, w, h);
      x.fill();
    }
    x.restore();
  }

  // ===== NGƯỜI NẰM TRƯỚC CÁC LỚP KHÁC =====
  const isBack = (c) => Boolean(c && c.behindPerson && !c.disabled && c.track !== 'V1');
  const wantsPerson = (c) => isBack(c) || Boolean(c && c.type === 'text' && c.art && c.art.kind === 'orbit' && !c.disabled);
  // Nhìn theo thời gian (hiệu ứng tự chạy, tốc độ biến thiên, tua ngược) thì phải tách trọn clip mới khớp
  const wholeOnly = (c) => Boolean(c.reverse || (c.speedRamp && c.speedRamp !== 'none') || (c.effect && c.effect !== 'none'));
  const srcSpan = (c, map) => { const a = Number(c.trimStart) || 0; const ramp = c.speedRamp && c.speedRamp !== 'none'; return [a, a + (ramp && map ? map(c.speedRamp, c.duration, c.duration) : c.duration * (Number(c.speed) || 1))]; };
  // Những khoảng của clip V1 cần tách người: [[từ, đến]] theo timeline
  function spansOf(clips, c) {
    const out = [];
    clips.filter(wantsPerson).map((b) => [Math.max(b.start, c.start), Math.min(endOf(b), endOf(c))]).filter(([a, b]) => b - a > 0.02).sort((p, q) => p[0] - q[0])
      .forEach(([a, b]) => { const l = out[out.length - 1]; if (l && a <= l[1] + 0.02) l[1] = Math.max(l[1], b); else out.push([a, b]); });
    return out;
  }
  const holds = (m, c, a, b) => m.src === c.filePath && (c.type === 'image' || (m.from <= a + 0.02 && m.from + m.dur >= b - 0.05));
  // Khoảng [x, y] giây nguồn: chỗ nào lấy được từ những lần tách trước, chỗ nào còn thiếu
  function pieces(list, c, x, y) {
    const mine = list.filter((m) => m.src === c.filePath);
    const [have, lack] = [[], []];
    let at = x;
    while (at < y - 0.05) {
      const m = mine.filter((q) => q.from <= at + 0.02 && q.from + q.dur > at + 0.05).sort((p, q) => q.from + q.dur - p.from - p.dur)[0];
      if (m) { const to = m.from + m.dur >= y - 0.05 ? y : m.from + m.dur; have.push({ m, x: at, y: to }); at = to; continue; }
      const next = Math.min(y, ...mine.map((q) => q.from).filter((f) => f > at));
      lack.push([at, next]);
      at = next;
    }
    return { have, lack };
  }
  // Phần còn thiếu: [{ clip, from, dur }] theo giây của tệp nguồn
  function missing(clips, map, live = () => true) {
    const out = [];
    clips.filter((c) => c.track === 'V1' && isPic(c)).forEach((c) => {
      const need = spansOf(clips, c);
      if (!need.length) return;
      const list = c.stabilize && c.type === 'video' ? [] : (c.matte || []).filter((m) => live(m.file));
      if (c.type === 'image') { if (!list.some((m) => holds(m, c))) out.push({ clip: c, from: 0, dur: 0 }); return; }
      const [s0, s1] = srcSpan(c, map);
      const rate = Number(c.speed) || 1;
      if (wholeOnly(c)) { if (!list.some((m) => holds(m, c, s0, s1))) out.push({ clip: c, from: s0, dur: s1 - s0 }); return; }
      need.forEach(([a, b]) => pieces(list, c, s0 + (a - c.start) * rate, s0 + (b - c.start) * rate).lack.forEach(([x, y]) => out.push({ clip: c, from: x, dur: y - x })));
    });
    return out;
  }
  // Lớp người dựng lại từ chính clip V1: cùng vị trí, màu, keyframe nên trùng khít hình dưới
  function persons(clips, map, live = () => true) {
    const out = [];
    clips.filter((c) => c.track === 'V1' && isPic(c)).forEach((c) => {
      const need = spansOf(clips, c);
      if (!need.length || !(c.matte || []).length || (c.stabilize && c.type === 'video')) return;
      const [s0, s1] = srcSpan(c, map);
      const rate = Number(c.speed) || 1;
      const whole = wholeOnly(c) || c.type === 'image';
      const list = c.matte.filter((q) => live(q.file));
      const one = whole && list.find((q) => holds(q, c, s0, s1));
      const parts = whole ? (one ? [{ m: one, x: s0, a: c.start, b: endOf(c) }] : []) : need.flatMap(([a, b]) => pieces(list, c, s0 + (a - c.start) * rate, s0 + (b - c.start) * rate).have).map(({ m, x, y }) => ({ m, x, a: c.start + (x - s0) / rate, b: c.start + (y - s0) / rate }));
      parts.forEach(({ m, x, a, b }, i) => {
        out.push({
          ...c, id: `${c.id}~nguoi${i}`, person: c.id, track: 'V90', filePath: m.file, matte: null, start: r3(a), duration: r3(b - a), t0: r3(a - c.start), trimStart: c.type === 'image' ? 0 : Math.max(0, r3(x - m.from)),
          hasAudio: false, volume: 0, volumeDb: -60, audioBasicEnabled: false, transition: 'none', denoiseVideo: false, opticalFlow: false, stabilize: false, behindPerson: false, color: undefined
        });
      });
    });
    return out;
  }
  // Danh sách để vẽ và để xuất: thêm lớp người, viền khung nhỏ, vạch chia, hai nửa của vòng ảnh. Cùng một thứ tự cho cả hai
  function expand(clips, map, live) {
    if (!clips.some((c) => c.behindPerson || c.art || c.cutMask)) return clips;
    const total = Math.max(0, ...clips.filter((c) => !c.disabled && c.type !== 'adjustment' && !(c.art && c.art.full)).map(endOf));
    const out = [];
    for (const c of clips) {
      if (c.type === 'text' && c.art && c.art.kind === 'orbit') { out.push({ ...c, id: `${c.id}~sau`, own: c.id, behind: true, half: -1 }, { ...c, half: 1 }); continue; }
      if (c.type === 'text' && c.art && c.art.kind === 'frame') {
        const d = c.art.full && total > 0.1 ? { ...c, start: 0, duration: total } : c;
        out.push({ ...d, part: 'khung' });
        if (c.art.bar) out.push({ ...d, id: `${c.id}~chay`, own: c.id, part: 'chay' });
        continue;
      }
      out.push(isBack(c) && c.type === 'text' ? { ...c, behind: true } : c);
      if (isPic(c) && hasMask(c) && c.cutMask.line && (c.cutMask.line.w > 0 || c.cutMask.line.names)) out.push({ id: `${c.id}~vien`, own: c.id, type: 'text', text: '', name: '', track: c.track.replace('V', 'T'), start: c.start, duration: c.duration, fontFamily: 'Be Vietnam Pro', fontSize: 20, posX: 0, posY: 0, scale: 100, opacity: 100, art: { kind: c.cutMask.kind === 'wipe' ? 'divider' : 'ring' }, of: c });
    }
    out.push(...persons(clips, map, live));
    return out;
  }
  // Thứ tự lớp hình: V1, các lớp sau người, người, rồi V2 trở lên
  const level = (c, index) => (c.person ? 1.95 : (isBack(c) ? 1 + index / 1000 : index));

  // ===== ẢNH QUAY QUANH NGƯỜI =====
  // Vị trí ảnh thứ i ở giây t: x, y tính từ tâm theo phần của bề rộng khung, z từ -1 (sau lưng) tới 1 (trước mặt)
  function orbitAt(a, i, n, t) {
    const turn = (a.dir === 'trai' ? -1 : 1) * (t / Math.max(0.5, Number(a.secs) || 6)) + i / n;
    const q = turn * Math.PI * 2;
    const R = lim(a.radius, 10, 90, 38) / 100;
    const z = Math.cos(q);
    return { x: Math.sin(q) * R, y: z * R * (lim(a.tilt, 0, 80, 22) / 100), z, k: 1 + z * 0.24 };
  }

  // ===== CHỌN CÂU QUAN TRỌNG =====
  const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const HOT = ['quan trong', 'nhat', 'dung', 'khong bao gio', 'bi quyet', 'bi mat', 'mien phi', 'giam', 'tang', 'ket qua', 'thuc te', 'su that', 'sai lam', 'nguyen nhan', 'ly do', 'chi can', 'ngay hom nay', 'luon', 'phai', 'nho', 'dac biet', 'bat ngo', 'top', 'gap doi', 'important', 'never', 'always', 'secret', 'best', 'free', 'must', 'mistake', 'because', 'result'];
  function scoreLine(text) {
    const p = ` ${plain(text).replace(/[^a-z0-9%]+/g, ' ')} `;
    const n = p.trim().split(' ').length;
    return HOT.reduce((s, w) => s + (p.includes(` ${w} `) ? 1.6 : 0), 0) + (/\d/.test(text) ? 1.8 : 0) + (/[!?]/.test(text) ? 0.7 : 0) + (n >= 4 && n <= 14 ? 0.8 : 0) - (n < 3 ? 1.5 : 0);
  }
  // Chọn count câu điểm cao, cách nhau ít nhất gap giây để không dồn một chỗ
  function keyLines(lines, count, gap = 4) {
    const all = lines.map((l, i) => ({ ...l, i, p: scoreLine(l.text) })).sort((a, b) => b.p - a.p || a.start - b.start);
    const out = [];
    for (const l of all) { if (out.length >= count) break; if (!out.some((o) => Math.abs(o.start - l.start) < gap)) out.push(l); }
    return out.sort((a, b) => a.start - b.start);
  }

  // ===== PHÓNG VÀO MẶT =====
  // base: {posX, posY, scale} tại lúc phóng; size: bề rộng, cao của hình ở scale đó; face: tâm mặt theo khung, gốc ở giữa khung
  function punchTo(base, size, face, W, H, times) {
    const k = Math.max(1, times);
    const to = { scale: base.scale * k };
    [['posX', 'w', W, 0, 'x'], ['posY', 'h', H, -0.06 * H, 'y']].forEach(([p, s, full, aim, f]) => {
      const d = (face ? face[f] : 0) - base[p]; // khoảng từ tâm hình tới mặt
      const want = face ? aim - d * k : base[p] * k;
      const room = Math.max(0, (size[s] * k - full) / 2); // không để lộ mép đen
      to[p] = size[s] * k <= full ? base[p] : Math.max(-room, Math.min(room, want));
    });
    return to;
  }
  // Mốc vào nhanh, giữ, ra: chồng lên keyframe đang có. from, to tính từ đầu clip
  function punchKeys(evalAt, from, to, dur, make, base = null, inSec = 0.22, outSec = 0.26) {
    const a = Math.max(0, from);
    const b = Math.min(dur, to);
    const pick = (t) => { const k = base || evalAt(t); return { posX: r3(k.posX), posY: r3(k.posY), scale: r3(k.scale), opacity: k.opacity }; };
    const up = () => { const k = pick(a); return { ...k, ...Object.fromEntries(Object.entries(make(k)).map(([q, v]) => [q, r3(v)])) }; };
    const x = Math.min(inSec, (b - a) / 3);
    const y = Math.min(outSec, (b - a) / 3);
    const out = [{ t: r3(a), ...(a <= 0.001 ? up(a) : pick(a)) }];
    if (a > 0.001) out.push({ t: r3(a + x), ...up(a + x) });
    if (b < dur - 0.03) out.push({ t: r3(b - y), ...up(b - y) }, { t: r3(b), ...pick(b) }); else out.push({ t: r3(b), ...up(b) });
    return out;
  }
  const mergeKeys = (old, add) => { const [a, b] = [add[0].t, add[add.length - 1].t]; return [...(old || []).filter((k) => k.t < a - 0.001 || k.t > b + 0.001), ...add].sort((p, q) => p.t - q.t); };

  // ===== CHỮ TRÁNH MẶT =====
  // boxes: chỗ có mặt, theo phần của khung {x, y, w, h}; h: bề cao chữ; now: yPos hiện tại (0..100); keep: khoảng cấm của khung kênh [[y0, y1]]
  function yHit(boxes, w, h, y, x = 0.5, keep = []) {
    const [a, b, l, r] = [y - h / 2, y + h / 2, x - w / 2, x + w / 2];
    return boxes.reduce((s, q) => s + Math.max(0, Math.min(b, q.y + q.h) - Math.max(a, q.y)) * Math.max(0, Math.min(r, q.x + q.w) - Math.max(l, q.x)), 0) + keep.reduce((s, [p, q]) => s + Math.max(0, Math.min(b, q) - Math.max(a, p)) * 0.6, 0);
  }
  function freeY(boxes, w, h, now, x = 0.5, keep = []) {
    const hit = (y) => yHit(boxes, w, h, y, x, keep);
    const lo = 0.07 + h / 2;
    const hi = 0.9 - h / 2;
    const c = Math.max(lo, Math.min(hi, now / 100));
    if (hit(c) < 1e-5) return r3(c * 100);
    let best = null;
    for (let y = lo; y <= hi + 1e-6; y += 0.01) {
      const s = hit(y);
      // Ưu tiên phía dưới mặt: chữ gần miệng dễ đọc hơn chữ trên trán
      const p = s * 60 + Math.abs(y - c) + (y < c ? 0.12 : 0);
      if (!best || p < best.p - 1e-9) best = { y, p };
    }
    return r3((best ? best.y : c) * 100);
  }
  // Cả chuỗi chữ theo thứ tự thời gian: đứng yên một chỗ lâu nhất có thể, chỉ dời khi chỗ đang đứng vướng mặt.
  // items: [{ boxes, w, h, x, y (0..100) }] → [y]
  function settle(items, keep = []) {
    const out = [];
    let i = 0;
    while (i < items.length) {
      let boxes = [];
      let [w, h, best, j] = [0, 0, null, i];
      for (; j < items.length; j++) {
        const q = items[j];
        const all = [...boxes, ...q.boxes];
        const [w2, h2] = [Math.max(w, q.w), Math.max(h, q.h)];
        const y = freeY(all, w2, h2, items[0].y, q.x, keep);
        if (best !== null && yHit(all, w2, h2, y / 100, q.x, keep) > 1e-5) break;
        [boxes, w, h, best] = [all, w2, h2, y];
      }
      while (i < j) { out.push(best); i++; }
    }
    return out;
  }
  // Gộp mặt của nhiều khung: bỏ khung lẻ nhận nhầm, nới viền
  function faceZone(frames, grow = 0.18) {
    const all = frames.flatMap((f) => f.faces || f);
    if (!all.length) return [];
    const need = Math.max(1, Math.ceil(frames.length * 0.08));
    const groups = [];
    all.forEach((f) => {
      const c = [f.x + f.w / 2, f.y + f.h / 2];
      const g = groups.find((q) => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) < Math.max(q.w, f.w) * 1.4);
      if (g) { g.list.push(f); g.c = c; g.w = f.w; } else groups.push({ list: [f], c, w: f.w });
    });
    return groups.filter((g) => g.list.length >= need).map(({ list }) => {
      const x = Math.min(...list.map((f) => f.x - f.w * grow));
      const y = Math.min(...list.map((f) => f.y - f.h * (grow + 0.08)));
      return { x, y, w: Math.max(...list.map((f) => f.x + f.w * (1 + grow))) - x, h: Math.max(...list.map((f) => f.y + f.h * (1 + grow))) - y };
    });
  }

  // ===== NGƯỜI THU NHỎ =====
  const CORNERS = [['duoi-trai', '↙'], ['duoi-phai', '↘'], ['tren-trai', '↖'], ['tren-phai', '↗'], ['duoi-giua', '↓']];
  // Khung giữ mặt ở giữa, tính theo phần của hình nguồn; side: cạnh khung trên màn hình theo px
  function pipPlace(face, m, W, H, side, at, shape) {
    const f = face || { x: 0.35, y: 0.12, w: 0.3, h: 0.3 * (m.w / m.h) };
    const want = Math.max(f.w * m.w, f.h * m.h) * 2.5; // cạnh ô trên hình nguồn, px
    const s = Math.min(want, m.w, m.h);
    const cx = Math.max(s / 2, Math.min(m.w - s / 2, (f.x + f.w / 2) * m.w));
    const cy = Math.max(s / 2, Math.min(m.h - s / 2, (f.y + f.h * 0.62) * m.h));
    const pad = Math.min(W, H) * 0.05;
    const [dv, dh] = at.split('-');
    const px = dh === 'giua' ? 0 : (dh === 'trai' ? -1 : 1) * (W / 2 - pad - side / 2);
    const py = (dv === 'tren' ? -1 : 1) * (H / 2 - side / 2 - (dv === 'duoi' ? H * 0.1 : H * 0.08));
    const k = side / s; // px màn hình trên mỗi px nguồn
    const fit = Math.min(W / m.w, H / m.h);
    return { scale: r3((k / fit) * 100), posX: r3(px - (cx - m.w / 2) * k), posY: r3(py - (cy - m.h / 2) * k), box: { x: r4((cx - s / 2) / m.w), y: r4((cy - s / 2) / m.h), w: r4(s / m.w), h: r4(s / m.h) }, kind: shape === 'tron' ? 'ellipse' : 'rect' };
  }
  // Người cắt nền: đứng sát đáy, lệch về một bên
  function cutPlace(m, W, H, size, at) {
    const fit = Math.min(W / m.w, H / m.h);
    const h = H * size;
    const k = h / (m.h * fit);
    const w = m.w * fit * k;
    const [dv, dh] = at.split('-');
    const x = dh === 'giua' ? 0 : (dh === 'trai' ? -1 : 1) * Math.max(0, W / 2 - Math.min(w, W * 0.62) / 2);
    return { scale: r3(k * 100), posX: r3(x), posY: r3((dv === 'tren' ? -1 : 1) * (H / 2 - h / 2)) };
  }

  return { r3, r4, lim, ease, endOf, isPic, hasMask, isCut, maskTime, maskAt, maskBox, putKey, thinKeys, keysFromTrack, thinPoints, handles, traceMask, paintMask, isStillMask, featherPx, wipeAt, wipePlan, isBack, wantsPerson, wholeOnly, srcSpan, spansOf, missing, persons, expand, level, orbitAt, scoreLine, keyLines, punchTo, punchKeys, mergeKeys, yHit, freeY, settle, faceZone, CORNERS, pipPlace, cutPlace };
});
