/* FrameLab Studio - 172 mẫu chữ phối nhiều phông: ghép bố cục, kiểu tô, cách vào chữ và trang trí riêng cho từng mẫu */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./motion-graphics'), require('./motion-scenes'));
  else root.FrameLabMotionDuo = factory(root.FrameLabMotion, root.FrameLabMotionScenes);
})(typeof self !== 'undefined' ? self : this, function (Motion, Scenes) {
  const { kit, cl, out, io, back, drop, rnd, css, mix, on, luma, INK, WHITE, POP } = Scenes;
  const TAU = Math.PI * 2;
  const hue = (h, l = 0.62) => { const f = (n) => { const k = (n + h * 12) % 12; const a = Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };

  // ===== CHIA CHỮ: mỗi dòng người dùng gõ là một dòng trên hình, thiếu dòng thì tự tách =====
  function split(clip, slots) {
    const rows = String(clip.text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (rows.length > 1) return rows;
    const w = (rows[0] || '').split(/\s+/).filter(Boolean);
    if (w.length <= 3 || slots === 1) return [w.join(' ')];
    const a = Math.max(1, Math.round(w.length * 0.35));
    const b = slots > 2 && w.length > 6 ? Math.round(w.length * 0.7) : w.length;
    return [w.slice(0, a).join(' '), w.slice(a, b).join(' '), w.slice(b).join(' ')].filter(Boolean);
  }

  // ===== BỐ CỤC: trả về các dòng {s chữ, f phông 0 chính / 1 phụ, z cỡ, x, y, al, r, role} =====
  // role: m chữ chính, t dòng dẫn, f dòng chân
  const LAY = {
    stack(S, R) {
      const [t, m, f] = R.length > 1 ? R : ['', R[0]]; const L = S.rows(m, 2, 11); const z = Math.min(19, ...L.map((l) => S.fit(l, 19, 86, S.f1))); const h = z * 1.12;
      const o = L.map((s, i) => ({ s, f: 0, z, x: 0, y: (i - (L.length - 1) / 2) * h, role: 'm' })); const top = o[0].y - z * 0.62;
      if (t) o.unshift({ s: t, f: 1, z: S.fit(t, 10, 74, S.f2), x: 0, y: top - 6.5, role: 't' }); if (f) o.push({ s: f, f: 0, z: S.fit(f, 4.6, 74, S.f1), x: 0, y: o[o.length - 1].y + z * 0.62 + 5, role: 'f' }); return o;
    },
    over(S, R) {
      const [t, m, f] = R.length > 1 ? R : ['', R[0]]; const z = S.fit(m, 25, 88, S.f1); const o = [{ s: m, f: 0, z, x: 0, y: 0, role: 'm' }]; if (t) { const q = S.fit(t, 15, 70, S.f2); o.push({ s: t, f: 1, z: q, x: -4, y: -z * 0.42 - q * 0.42, r: -0.1, role: 't', over: 1 }); } if (f) o.push({ s: f, f: 0, z: S.fit(f, 4.4, 70, S.f1), x: 0, y: z * 0.62 + 5, role: 'f' }); return o;
    },
    under(S, R) {
      const [m, t, f] = R; const z = S.fit(m, 23, 86, S.f1); const o = [{ s: m, f: 0, z, x: 0, y: -4, role: 'm' }]; if (t) o.push({ s: t, f: 1, z: S.fit(t, 17, 76, S.f2), x: 6, y: z * 0.5 + 1, r: -0.07, role: 't', over: 1 }); if (f) o.push({ s: f, f: 0, z: S.fit(f, 4.4, 70, S.f1), x: 0, y: z * 0.5 + 15, role: 'f' }); return o;
    },
    num(S, R) {
      const w = R[0].split(' '); const n = R.length > 1 ? R[0] : w[0]; const [a, b] = R.length > 1 ? R.slice(1) : [w.slice(1).join(' ')]; const z = S.fit(n, 40, 38, S.f1); const nw = S.w(n, z, S.f1); const za = S.fit(a || '', 13, 82 - nw, S.f1); const zb = S.fit(b || '', 8.5, 82 - nw, S.f2); const rw = Math.max(S.w(a || '', za, S.f1), S.w(b || '', zb, S.f2)); const x0 = -(nw + 4 + rw) / 2; const o = [{ s: n, f: 0, z, x: x0 + nw / 2, y: 0, role: 'm' }]; if (a) o.push({ s: a, f: 0, z: za, x: x0 + nw + 4 + S.w(a, za, S.f1) / 2, y: b ? -6 : 0, role: 't', solid: 1 }); if (b) o.push({ s: b, f: 1, z: zb, x: x0 + nw + 4 + S.w(b, zb, S.f2) / 2, y: 8.5, role: 'f' }); return o;
    },
    four(S, R) {
      const L = R.length > 2 ? R.slice(0, 4) : S.rows(R.join(' '), 4, 7); const Z = L.map((s, i) => S.fit(s, i % 2 ? 17 : 11, i % 2 ? 84 : 66, i % 2 ? S.f1 : S.f2)); const H = Z.map((z, i) => z * (i % 2 ? 1.2 : 1.12)); let y = -H.reduce((a, b) => a + b, 0) / 2; return L.map((s, i) => { y += H[i]; return { s, f: i % 2 ? 0 : 1, z: Z[i], x: (i % 2 ? 0 : (i ? 9 : -9)), y: y - H[i] / 2, role: i % 2 ? 'm' : 't' }; });
    },
    justify(S, R) {
      const L = R.length > 1 ? R.slice(0, 4) : S.rows(R[0], 3, 8); const Z = L.map((s) => S.fit(s, 30, 74, S.f1)); const H = Z.map((z) => z * 1.06); const k = Math.min(1, 82 / H.reduce((a, b) => a + b, 0)); let y = (-H.reduce((a, b) => a + b, 0) * k) / 2; return L.map((s, i) => { y += H[i] * k; return { s, f: 0, z: Z[i] * k, x: 0, y: y - (H[i] * k) / 2, role: i === L.length - 1 && L.length > 1 ? 't' : 'm', solid: 1 }; });
    },
    side(S, R) {
      const [m, a, b] = R; const z = S.fit(m, 21, a ? 50 : 86, S.f1); const mw = S.w(m, z, S.f1); const za = S.fit(a || '', 8, 30, S.f2); const zb = S.fit(b || '', 4.6, 30, S.f1); const rw = Math.max(S.w(a || '', za, S.f2), S.raw(b || '', zb, S.f1)); const x0 = -(mw + (a ? 7 + rw : 0)) / 2; const o = [{ s: m, f: 0, z, x: x0 + mw / 2, y: 0, role: 'm' }]; if (a) o.push({ s: a, f: 1, z: za, x: x0 + mw + 7 + S.w(a, za, S.f2) / 2, y: b ? -3.5 : 0, role: 't' }); if (b) o.push({ s: b, f: 0, z: zb, x: x0 + mw + 7 + S.raw(b, zb, S.f1) / 2, y: 5, role: 'f' }); o.bar = a ? x0 + mw + 3.5 : null; return o;
    },
    script(S, R) {
      const [m, f, g] = R; const L = S.rows(m, 2, 14); const z = Math.min(27, ...L.map((l) => S.fit(l, 27, 86, S.f2))); const o = L.map((s, i) => ({ s, f: 1, z, x: L.length > 1 ? (i ? 6 : -6) : 0, y: (i - (L.length - 1) / 2) * z * 0.9, r: -0.05, role: 'm' })); if (f) o.push({ s: S.up(f), f: 0, z: S.fit(S.up(f), 5.6, 62, S.f1), x: 0, y: o[o.length - 1].y + z * 0.5 + 6, role: 'f', sp: 0.18 }); if (g) o.push({ s: g, f: 0, z: S.fit(g, 4, 62, S.f1), x: 0, y: o[L.length].y + 7, role: 'f' }); return o;
    },
    mixed(S, R) {
      const [m, f] = R; const w = m.split(' '); const a = w.slice(0, Math.max(1, Math.floor(w.length / 2))).join(' '); const b = w.slice(Math.max(1, Math.floor(w.length / 2))).join(' ') || ''; const za = S.fit(a, b ? 13 : 24, 80, S.f1); const zb = S.fit(b, 27, 88, S.f1); const o = [{ s: a, f: 0, z: za, x: b ? -S.w(b, zb, S.f1) / 2 + S.w(a, za, S.f1) / 2 : 0, y: b ? -zb * 0.5 - 2 : 0, role: 't', solid: 1 }]; if (b) o.push({ s: b, f: 0, z: zb, x: 0, y: za * 0.42, role: 'm' }); else o[0].role = 'm'; if (f) o.push({ s: f, f: 1, z: S.fit(f, 9, 66, S.f2), x: b ? S.w(b, zb, S.f1) / 2 - S.w(f, S.fit(f, 9, 66, S.f2), S.f2) / 2 : 0, y: za * 0.42 + zb * 0.55 + 5, role: 'f' }); return o;
    },
    corner(S, R) {
      const [t, m, f] = R.length > 1 ? R : ['', R[0]]; const z = S.fit(m, 22, 84, S.f1); const w = S.w(m, z, S.f1); const o = [{ s: m, f: 0, z, x: 0, y: 0, role: 'm' }]; if (t) { const q = S.fit(t, 8, 60, S.f2); o.unshift({ s: t, f: 1, z: q, x: -w / 2 + S.w(t, q, S.f2) / 2, y: -z * 0.55 - 5, role: 't' }); } if (f) { const q = S.fit(f, 5, 60, S.f1); o.push({ s: f, f: 0, z: q, x: w / 2 - S.raw(f, q, S.f1) / 2, y: z * 0.55 + 4, role: 'f' }); } return o;
    },
    wide(S, R) {
      const [m, f] = R; const L = S.rows(S.up(m), 2, 10); const z = Math.min(13, ...L.map((l) => S.fit(l, 13, 66, S.f1))); const o = L.map((s, i) => ({ s, f: 0, z, x: 0, y: (i - (L.length - 1) / 2) * z * 1.35, role: 'm', sp: 0.22 })); if (f) o.push({ s: f, f: 1, z: S.fit(f, 9.5, 70, S.f2), x: 0, y: o[o.length - 1].y + z * 0.6 + 7, role: 't' }); return o;
    },
    slant(S, R) {
      const L = R.length > 1 ? R.slice(0, 3) : S.rows(R[0], 3, 8); return L.map((s, i) => { const f = i === 1 ? 0 : 1; const z = S.fit(s, i === 1 ? 24 : 12, i === 1 ? 82 : 52, f ? S.f2 : S.f1); return { s, f, z, x: (i - 1) * 14 * (i === 1 ? 0 : 1), y: (i - (L.length > 2 ? 1 : 0.5)) * 16, r: -0.12, role: i === 1 ? 'm' : 't' }; });
    },
    // Chữ lớn, một từ nhỏ treo bên phải, dòng hai nghiêng nằm dưới
    tag(S, R) {
      const [m, t, f] = R; const z = S.fit(m, 20, t ? 58 : 84, S.f1); const mw = S.w(m, z, S.f1); const zt = S.fit(t || '', 8, 84 - mw, S.f1); const zf = S.fit(f || '', 17, 82, S.f2); const w = mw + (t ? 2 + S.w(t, zt, S.f1) : 0); const o = [{ s: m, f: 0, z, x: -w / 2 + mw / 2, y: 0, role: 'm' }]; if (t) o.push({ s: t, f: 0, z: zt, x: w / 2 - S.w(t, zt, S.f1) / 2, y: -z * 0.24, role: 't', solid: 1 }); if (f) o.push({ s: f, f: 1, z: zf, x: 0, y: z * 0.5 + zf * 0.55, role: 't' }); return o;
    },
    // Dòng dẫn kèm chữ viết tay ở cuối, chữ lớn nằm dưới
    pair(S, R) {
      const [t, m, k] = R.length > 1 ? R : ['', R[0]]; const z = S.fit(m, 23, 84, S.f1); const zt = S.fit(t, 9.5, 50, S.f1); const tw = S.w(t, zt, S.f1); const zk = S.fit(k || '', 13, 34, S.f2); const kw = S.w(k || '', zk, S.f2); const all = tw + (k ? kw + 1 : 0); const o = []; if (t) o.push({ s: t, f: 0, z: zt, x: -all / 2 + tw / 2, y: -z * 0.52 - 5, role: 't', solid: 1 }); o.push({ s: m, f: 0, z, x: 0, y: 0, role: 'm' }); if (k) o.push({ s: k, f: 1, z: zk, x: all / 2 - kw / 2, y: -z * 0.52 - 3, r: -0.1, role: 't', over: 1 }); return o;
    },
    // Ba dòng căn trái, mỗi dòng một màu
    left(S, R) {
      const L = R.length > 1 ? R.slice(0, 4) : S.rows(R[0], 3, 10); const z = Math.min(14, ...L.map((l) => S.fit(l, 14, 84, S.f1))); const w = Math.max(...L.map((l) => S.w(l, z, S.f1))); return L.map((s, i) => ({ s, f: 0, z, x: -w / 2 + S.w(s, z, S.f1) / 2, y: (i - (L.length - 1) / 2) * z * 1.22, role: 'm', tone: i }));
    },
    // Dòng dẫn và chữ viết tay cùng căn trái theo chữ lớn
    flag(S, R) {
      const [t, m, f] = R.length > 1 ? R : ['', R[0]]; const z = S.fit(m, 19, 84, S.f1); const w = S.w(m, z, S.f1); const o = [{ s: m, f: 0, z, x: 0, y: 0, role: 'm' }]; if (t) { const q = S.fit(t, 5, 60, S.f1); o.unshift({ s: t, f: 0, z: q, x: -w / 2 + S.raw(t, q, S.f1) / 2, y: -z * 0.62 - 3.5, role: 'f' }); } if (f) { const q = S.fit(f, 11, 74, S.f2); o.push({ s: f, f: 1, z: q, x: -w / 2 + S.w(f, q, S.f2) / 2 + 2, y: z * 0.5 + 7.5, role: 't' }); } return o;
    },
    arc(S, R) {
      const [m, f, g] = R; const z = S.fit(m, 17, 82, S.f1); const o = [{ s: m, f: 0, z, x: 0, y: 0, role: 'm', arc: 62 }]; if (f) o.push({ s: f, f: 1, z: S.fit(f, 11, 60, S.f2), x: 0, y: 12, role: 't' }); if (g) o.push({ s: g, f: 0, z: S.fit(g, 4.4, 56, S.f1), x: 0, y: 21, role: 'f' }); return o;
    }
  };

  // ===== KIỂU TÔ: danh sách lượt vẽ, mỗi lượt đi hết cả dòng để viền không đè lên chữ bên cạnh =====
  const vert = (c, z, st) => { const g = c.createLinearGradient(0, -z * 0.82, 0, z * 0.06); st.forEach(([k, v]) => g.addColorStop(k, css(v))); return g; };
  const across = (c, g, L, st) => { const v = c.createLinearGradient(-L.w / 2 - g.x, 0, L.w / 2 - g.x, 0); st.forEach(([k, x]) => v.addColorStop(cl(k), Array.isArray(x) ? css(x) : x)); return v; };
  const fillT = (c, g, f) => { c.fillStyle = Array.isArray(f) ? css(f) : f; c.fillText(g.ch, 0, 0); };
  const lineT = (c, g, w, f) => { c.lineWidth = w; c.strokeStyle = Array.isArray(f) ? css(f) : f; c.strokeText(g.ch, 0, 0); };
  const soft = (S, c, m = 1, k = 'rgba(8,10,20,.5)') => { c.shadowColor = k; c.shadowBlur = S.sh * m; };
  const none = (c) => { c.shadowColor = 'transparent'; };
  const sweep = (S) => (c, g, z, L) => { const q = S.shine; if (q <= 0 || q >= 1) return; const k = -0.25 + 1.5 * q; fillT(c, g, across(c, g, L, [[k - 0.13, 'rgba(255,255,255,0)'], [k, 'rgba(255,255,255,.95)'], [k + 0.13, 'rgba(255,255,255,0)']])); };
  const metal = (hi, mid, low, edge) => (S) => [(c, g, z) => { soft(S, c, 0.8); lineT(c, g, z * 0.035, edge); none(c); }, (c, g, z) => fillT(c, g, vert(c, z, [[0, hi], [0.38, mid], [0.52, low], [0.62, mid], [0.82, hi], [1, mid]])), sweep(S)];
  const FILL = {
    solid: (S) => [(c, g) => { soft(S, c, 0.7); fillT(c, g, S.col); none(c); }],
    accent: (S) => [(c, g) => { soft(S, c, 0.7); fillT(c, g, S.acc); none(c); }],
    neon: (S) => [(c, g, z) => { c.shadowColor = css(S.acc); for (const b of [4, 1.8]) { c.shadowBlur = S.sh * b; lineT(c, g, z * 0.05, S.acc); } none(c); }, (c, g, z) => lineT(c, g, z * 0.022, mix(S.acc, WHITE, 0.86))],
    glow: (S) => [(c, g) => { c.shadowColor = css(S.acc); for (const b of [4.5, 2, 0.9]) { c.shadowBlur = S.sh * b; fillT(c, g, mix(S.acc, WHITE, 0.55)); } none(c); }, (c, g, z) => fillT(c, g, vert(c, z, [[0, WHITE], [0.55, mix(S.acc, WHITE, 0.78)], [1, mix(S.acc, WHITE, 0.4)]]))],
    halo: (S) => [(c, g) => { c.shadowColor = css(S.acc, 0.85); c.shadowBlur = S.sh * 3.5; fillT(c, g, S.col); none(c); }],
    gold: metal([255, 244, 200], [235, 190, 84], [150, 98, 22], [92, 56, 10]),
    copper: metal([255, 222, 196], [222, 142, 96], [128, 62, 34], [74, 34, 18]),
    silver: metal([255, 255, 255], [190, 200, 214], [104, 114, 132], [50, 56, 70]),
    rose: metal([255, 236, 236], [240, 172, 176], [172, 88, 104], [96, 42, 56]),
    jade: metal([226, 255, 238], [92, 206, 158], [18, 110, 84], [6, 56, 44]),
    steel: metal([226, 242, 255], [108, 168, 232], [28, 72, 140], [10, 30, 66]),
    tint: (S) => metal(mix(S.acc, WHITE, 0.82), mix(S.acc, WHITE, 0.2), mix(S.acc, [0, 0, 0], 0.4), mix(S.acc, [0, 0, 0], 0.72))(S),
    fade: (S) => [(c, g, z, L) => { soft(S, c, 0.7); fillT(c, g, across(c, g, L, [[0, S.acc], [1, S.ac2]])); none(c); }],
    fadev: (S) => [(c, g, z) => { soft(S, c, 0.7); fillT(c, g, vert(c, z, [[0, WHITE], [0.25, mix(S.acc, WHITE, 0.45)], [1, S.acc]])); none(c); }],
    tri: (S) => [(c, g, z, L) => { soft(S, c, 0.8); fillT(c, g, across(c, g, L, [[0, S.acc], [0.5, S.ac2], [1, S.ac3]])); none(c); }],
    outline: (S) => [(c, g, z) => lineT(c, g, z * 0.035, S.col)],
    hollow: (S) => [(c, g, z) => { c.shadowColor = css(S.acc); c.shadowBlur = S.sh * 1.6; lineT(c, g, z * 0.045, S.acc); none(c); }],
    fillup: (S) => [(c, g, z) => lineT(c, g, z * 0.032, S.col), (c, g, z) => { const q = io(S.p(0.8, 1.1)); c.save(); c.beginPath(); c.rect(-z, z * 0.35 - z * 1.55 * q, z * 2, z * 1.6); c.clip(); fillT(c, g, S.acc); c.restore(); }],
    extrude: (S) => [(c, g, z) => { const k = mix(S.acc, [0, 0, 0], 0.3); for (let i = 14; i > 0; i--) { c.fillStyle = css(i > 11 ? mix(k, [0, 0, 0], 0.45) : k); c.fillText(g.ch, i * z * 0.009, i * z * 0.012); } }, (c, g) => fillT(c, g, S.col)],
    block: (S) => [(c, g, z) => { for (let i = 10; i > 0; i--) { c.fillStyle = css(mix(S.acc, INK, 0.3 + i * 0.03)); c.fillText(g.ch, -i * z * 0.012, i * z * 0.012); } }, (c, g, z) => fillT(c, g, vert(c, z, [[0, mix(S.acc, WHITE, 0.65)], [1, S.acc]]))],
    hard: (S) => [(c, g, z) => { c.fillStyle = css(S.acc); c.fillText(g.ch, z * 0.06, z * 0.06); }, (c, g) => fillT(c, g, S.col)],
    sticker: (S) => [(c, g, z) => { soft(S, c, 1); lineT(c, g, z * 0.24, WHITE); none(c); }, (c, g) => fillT(c, g, S.acc)],
    retro: (S) => [(c, g, z) => lineT(c, g, z * 0.34, mix(S.acc, INK, 0.62)), (c, g, z) => lineT(c, g, z * 0.22, S.ac2), (c, g, z) => lineT(c, g, z * 0.1, WHITE), (c, g) => fillT(c, g, S.acc)],
    rainbow: (S) => [(c, g) => { soft(S, c, 0.7); fillT(c, g, hue((((g.i * 0.085 - S.t * 0.35) % 1) + 1) % 1)); none(c); }],
    confect: (S) => [(c, g, z) => { soft(S, c, 0.8); lineT(c, g, z * 0.16, INK); none(c); }, (c, g) => fillT(c, g, g.i % 5 ? POP[g.i % 6] : S.acc)],
    chrome: () => [(c, g, z) => lineT(c, g, z * 0.1, [22, 14, 48]), (c, g, z) => fillT(c, g, vert(c, z, [[0, [120, 190, 255]], [0.4, [240, 250, 255]], [0.5, [60, 36, 92]], [0.56, [160, 80, 170]], [0.8, [255, 190, 150]], [1, [255, 240, 220]]]))],
    offset: (S) => [(c, g) => { soft(S, c, 0.5); fillT(c, g, S.acc); none(c); }, (c, g, z) => { c.translate(-z * 0.045, -z * 0.045); lineT(c, g, z * 0.026, S.col); }],
    fire: (S) => [(c, g) => { c.shadowColor = 'rgba(255,90,0,.95)'; c.shadowBlur = S.sh * (3 + Math.sin(S.t * 13 + g.i * 2)); fillT(c, g, [255, 120, 0]); none(c); }, (c, g, z) => { const w = 0.08 * Math.sin(S.t * 9 + g.i * 1.7); fillT(c, g, vert(c, z, [[0, [255, 60, 0]], [0.4 + w, [255, 150, 10]], [0.72 + w, [255, 224, 90]], [1, [255, 255, 226]]])); }],
    ice: (S) => [(c, g) => { c.shadowColor = 'rgba(120,210,255,.9)'; c.shadowBlur = S.sh * 2.2; fillT(c, g, [170, 226, 255]); none(c); }, (c, g, z) => fillT(c, g, vert(c, z, [[0, WHITE], [0.45, [178, 230, 255]], [0.5, [92, 170, 232]], [1, [228, 248, 255]]])), (c, g, z) => lineT(c, g, z * 0.012, WHITE), sweep(S)],
    stripe: (S) => [(c, g) => fillT(c, g, S.acc), (c, g, z) => { c.beginPath(); for (let y = -1; y < 0.4; y += 0.13) c.rect(-z, y * z + ((S.t * 0.05) % 0.13) * z, z * 2, z * 0.055); c.clip(); fillT(c, g, S.col); }],
    halftone: (S) => [(c, g) => { soft(S, c, 0.6); fillT(c, g, S.col); none(c); }, (c, g, z) => { c.beginPath(); for (let y = 0; y < 9; y++) for (let x = -7; x < 8; x++) { const q = z * 0.016 * (y + 1) * 0.42; const X = (x + (y % 2) / 2) * z * 0.085; const Y = -z * 0.66 + y * z * 0.085; c.moveTo(X + q, Y); c.arc(X, Y, q, 0, TAU); } c.clip(); fillT(c, g, S.acc); }],
    inline: (S) => [(c, g, z) => lineT(c, g, z * 0.13, S.acc), (c, g, z) => lineT(c, g, z * 0.05, INK), (c, g) => fillT(c, g, S.col)],
    long: (S) => [(c, g, z) => { c.fillStyle = css(mix(S.acc, INK, 0.25), 0.13); for (let i = 24; i > 0; i--) c.fillText(g.ch, i * z * 0.026, i * z * 0.026); }, (c, g) => fillT(c, g, S.col)],
    rgb: (S) => [(c, g, z) => { const j = Math.floor(S.t * 14); const d = z * (0.028 + (rnd(j, 1) > 0.78 ? 0.05 : 0)); c.globalAlpha *= 0.85; c.fillStyle = '#00e5ff'; c.fillText(g.ch, -d, rnd(j, 2) * z * 0.02); c.fillStyle = '#ff1f5a'; c.fillText(g.ch, d, 0); }, (c, g) => fillT(c, g, S.col)],
    duo: (S) => [(c, g) => { soft(S, c, 0.7); fillT(c, g, S.col); none(c); }, (c, g, z) => { c.beginPath(); c.rect(-z, -z * 0.35, z * 2, z); c.clip(); fillT(c, g, S.acc); }],
    stitch: (S) => [(c, g, z) => { soft(S, c, 0.8); lineT(c, g, z * 0.2, S.acc); none(c); }, (c, g, z) => { c.setLineDash([z * 0.05, z * 0.04]); lineT(c, g, z * 0.12, mix(S.acc, WHITE, 0.6)); c.setLineDash([]); }, (c, g, z) => lineT(c, g, z * 0.1, S.acc), (c, g) => fillT(c, g, S.col)],
    cycle: (S) => { const k = hue((S.t * 0.22 + 0.12) % 1, 0.62); return [(c, g, z) => { c.shadowColor = css(k); for (const b of [4, 1.8]) { c.shadowBlur = S.sh * b; fillT(c, g, k); } none(c); }, (c, g) => fillT(c, g, mix(k, WHITE, 0.62))]; },
    tones: (S, l) => [(c, g) => { soft(S, c, 0.7); fillT(c, g, [S.col, S.acc, S.ac2, S.ac3][(l.tone || 0) % 4]); none(c); }],
    satin: (S) => [(c, g, z, L) => { soft(S, c, 0.7); const k = 0.5 + 0.5 * Math.sin(S.t * 1.6 - 0.6); fillT(c, g, across(c, g, L, [[0, S.acc], [k * 0.9, mix(S.acc, WHITE, 0.15)], [k * 0.9 + 0.1, mix(S.acc, WHITE, 0.85)], [1, S.acc]])); none(c); }],
    echo: (S) => [(c, g, z) => { for (let i = 4; i > 0; i--) { c.save(); c.translate(0, i * z * 0.12 * (1 + 0.15 * Math.sin(S.t * 2.5))); c.globalAlpha *= 0.5 - i * 0.09; lineT(c, g, z * 0.022, S.acc); c.restore(); } }, (c, g) => fillT(c, g, S.col)]
  };

  // ===== CÁCH VÀO TỪNG CHỮ =====
  const LET = {
    blur: (p, g) => ({ a: p, b: (1 - out(p)) * 0.32, x: (1 - out(p)) * 0.12 * (g.i % 2 ? 1 : -1) }),
    fall: (p) => ({ a: p * 3, y: -1.5 * (1 - drop(p)) }),
    rise: (p) => ({ a: p * 2, y: 0.9 * (1 - out(p)), r: 0.18 * (1 - out(p)) }),
    pop: (p) => ({ a: p * 4, s: back(p) }),
    wave: (p, g, t) => ({ a: p * 2, y: 0.7 * (1 - back(p)) + Math.sin(t * 5 - g.i * 0.6) * 0.05 }),
    spin: (p) => ({ a: p * 2, r: -3.6 * (1 - out(p)), s: 0.3 + 0.7 * out(p) }),
    swing: (p) => ({ a: p * 4, r: 1.1 * Math.exp(-4.5 * p) * Math.cos(p * 13), ph: 1 }),
    flip: (p) => ({ a: p * 4, sx: Math.cos((1 - out(p)) * 1.55) }),
    fold: (p) => ({ a: p * 4, sy: Math.max(0.02, back(p)) }),
    zoom: (p) => ({ a: p * 1.5, s: 1 + 3.2 * (1 - out(p)), b: (1 - out(p)) * 0.12 }),
    shrink: (p) => ({ a: p * 2, s: out(p), b: (1 - out(p)) * 0.1 }),
    shake: (p, g, t) => ({ a: p * 5, x: (1 - out(p)) * 0.3 * Math.sin(t * 60 + g.i), y: (1 - out(p)) * 0.22 * Math.cos(t * 53 + g.i * 2) }),
    gather: (p, g) => ({ a: p * 1.5, x: (rnd(g.i, 1) - 0.5) * 7 * (1 - out(p)), y: (rnd(g.i, 2) - 0.5) * 6 * (1 - out(p)), r: (rnd(g.i, 3) - 0.5) * 5 * (1 - out(p)) }),
    type: (p) => ({ a: p > 0 ? 1 : 0 }),
    code: (p, g, t) => ({ a: p > 0 ? 1 : 0, ch: p < 1 && p > 0 ? 'AXKNRSTVHMZ0123456789'[Math.floor(t * 22 + g.i * 5) % 21] : null }),
    sides: (p, g) => ({ a: p * 2, x: (g.i % 2 ? 1 : -1) * 4 * (1 - out(p)) }),
    skew: (p) => ({ a: p * 2, x: -2.2 * (1 - out(p)), k: -0.9 * (1 - back(p)) }),
    flick: (p, g, t) => ({ a: p >= 1 ? 1 : (p > 0 && rnd(Math.floor(t * 24), g.i) < p * 0.85 ? 1 : 0.06 * (p > 0)) }),
    petal: (p, g) => ({ a: p * 1.5, x: Math.sin((1 - out(p)) * 6 + g.i) * 0.6 * (1 - out(p)), y: -1.9 * (1 - out(p)), r: Math.sin((1 - out(p)) * 7) * 0.9 }),
    domino: (p) => ({ a: p * 4, r: -1.5 * (1 - drop(p)), ph: 2 }),
    tall: (p) => ({ a: p * 3, sy: 1 + 2 * (1 - back(p)), sx: 0.55 + 0.45 * out(p) }),
    orbit: (p) => { const q = 1 - out(p); return { a: p * 2, x: Math.cos(q * 5) * q * 3, y: Math.sin(q * 5) * q * 3, s: 1 - q * 0.6 }; },
    diag: (p) => ({ a: p * 2, x: 1.3 * (1 - out(p)), y: 1.3 * (1 - out(p)) }),
    jelly: (p) => ({ a: p * 5, sx: 1 + 0.55 * Math.exp(-5 * p) * Math.cos(p * 18), sy: 1 - 0.55 * Math.exp(-5 * p) * Math.cos(p * 18) }),
    fade: (p) => ({ a: p })
  };

  // ===== CÁCH VÀO CẢ DÒNG: nhận hàm paint vẽ trọn dòng =====
  const box = (L, m = 0.3) => [-L.w / 2 - L.z * m, -L.z * 0.98, L.w + L.z * m * 2, L.z * 1.45];
  const ROW = {
    write(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); const X = x + w * io(p); S.in(() => { c.beginPath(); c.moveTo(x, y); c.lineTo(X + L.z * 0.18, y); c.lineTo(X - L.z * 0.18, y + h); c.lineTo(x, y + h); c.clip(); paint(); }); if (p < 1) { c.shadowColor = css(S.acc); c.shadowBlur = S.sh * 3; S.dot(X, -L.z * 0.3 + Math.sin(p * 26) * L.z * 0.3, L.z * 0.045, WHITE); c.shadowColor = 'transparent'; } },
    mask(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); S.in(() => { c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(0, h * (1 - out(p))); paint(); }); },
    slide(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); S.in(() => { c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(-w * (1 - out(p)), 0); paint(); }); },
    shutter(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); const n = 7; for (let i = 0; i < n; i++) S.in(() => { c.beginPath(); c.rect(x - w, y + (i * h) / n, w * 3, h / n + 0.05); c.clip(); const q = out(cl(p * 1.4 - i * 0.05)); c.translate((i % 2 ? 1 : -1) * (1 - q) * w * 0.7, 0); S.alpha(q); paint(); }); },
    blinds(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); S.in(() => { c.beginPath(); const n = 14; for (let i = 0; i < n; i++) c.rect(x + (i * w) / n, y, (w / n + 0.05) * out(cl(p * 1.8 - (i / n) * 0.8)), h); c.clip(); paint(); }); },
    curtain(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); const q = io(p); S.in(() => { c.beginPath(); c.rect(x + (w / 2) * (1 - q), y, w * q, h); c.clip(); paint(); }); if (q < 1) for (const d of [-1, 1]) S.rr(x + w / 2 + (d * w * q) / 2 - 0.3, y, 0.6, h, 0.3, S.acc); },
    reveal(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); if (p > 0.5) S.in(() => { c.beginPath(); c.rect(x, y, w * io((p - 0.5) * 2), h); c.clip(); paint(); }); const a = io(cl(p * 2)); const b = io(cl(p * 2 - 1)); S.rr(x + w * b, y, w * (a - b), h, 0, S.acc); },
    halves(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); const q = 1 - out(p); for (const d of [0, 1]) S.in(() => { c.beginPath(); c.rect(x - w, d ? -L.z * 0.35 : y, w * 3, d ? h : -L.z * 0.35 - y); c.clip(); c.translate((d ? 1 : -1) * q * w * 0.6, 0); S.alpha(p * 3); paint(); }); },
    iris(S, L, p, paint) { const { c } = S; S.in(() => { c.beginPath(); c.arc(0, -L.z * 0.35, (L.w * 0.62 + L.z) * io(p), 0, TAU); c.clip(); paint(); }); },
    pixel(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); if (p >= 1) return paint(); const s = L.z * 0.16; S.in(() => { c.beginPath(); for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) if (rnd(i * 13 + j, 7) < p * 1.05) c.rect(x + i * s, y + j * s, s + 0.03, s + 0.03); c.clip(); paint(); }); for (let i = 0; i < 26; i++) if (rnd(i, Math.floor(S.t * 12)) > p) S.rr(x + Math.floor(rnd(i, Math.floor(S.t * 12) + 3) * (w / s)) * s, y + Math.floor(rnd(i, 4 + Math.floor(S.t * 12)) * (h / s)) * s, s, s, 0, S.acc); },
    spark(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); const X = x + w * p; S.in(() => { c.beginPath(); c.rect(x, y, w * p, h); c.clip(); paint(); }); if (p < 1) for (let i = 0; i < 40; i++) { const l = (S.t * 2.2 + rnd(i, 1)) % 1; S.dot(X - l * L.z * 0.9 * rnd(i, 2), -L.z * 0.35 + (rnd(i, 3) - 0.5) * L.z * (0.5 + l * 1.8) + l * l * L.z * 0.4, 0.35 * (1 - l) + 0.08, css(mix(S.acc, WHITE, rnd(i, 4)), 1 - l)); } },
    stamp(S, L, p, paint) { const { c } = S; const q = out(cl(p * 2)); const j = p > 0.45 ? Math.exp(-12 * (p - 0.45)) * Math.sin(p * 70) * 0.8 : 0; S.in(() => { c.translate(j, j * 0.6); const s = 3.4 - 2.4 * q; c.translate(0, -L.z * 0.35); c.scale(s, s); c.translate(0, L.z * 0.35); S.alpha(q * 1.3); paint(); }); },
    draw(S, L, p, paint) { const { c } = S; const q = cl(p * 1.6); S.in(() => { S.alpha(1 - cl(p * 2.5 - 1.5)); c.setLineDash([L.z * 3.4 * q, L.z * 4]); L.each((g) => lineT(c, g, L.z * 0.028, S.acc === null ? WHITE : mix(S.acc, WHITE, 0.4))); c.setLineDash([]); }); S.in(() => { S.alpha(cl(p * 2.5 - 1.5)); paint(); }); },
    brush(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); S.in(() => { c.beginPath(); const n = 9; for (let i = 0; i < n; i++) { const q = io(cl(p * 1.7 - i * 0.07)); const l = i % 2; c.rect(l ? x + w * (1 - q) : x, y + (i * h) / n - 0.1, w * q, h / n + 0.3); } c.clip(); paint(); }); },
    glitch(S, L, p, paint) { const { c } = S; const [x, y, w, h] = box(L); if (p >= 1) return paint(); const f = Math.floor(S.t * 20); for (let i = 0; i < 6; i++) S.in(() => { c.beginPath(); c.rect(x - w, y + (i * h) / 6, w * 3, h / 6); c.clip(); if (rnd(i, f) > p * 1.2) c.translate((rnd(i, f + 5) - 0.5) * L.z * 2.2 * (1 - p), 0); S.alpha(rnd(f, i + 2) < 0.25 + p ? 1 : 0.15); paint(); }); },
    track(S, L, p, paint) { S.in(() => { S.alpha(p); L.gap = (1 - out(p)) * 0.5; paint(); L.gap = 0; }); },
    unroll(S, L, p, paint) { const { c } = S; S.in(() => { const q = out(p); c.transform(1, 0, -0.9 * (1 - q), 0.05 + 0.95 * q, 0, 0); S.alpha(p * 2); paint(); }); },
    drift(S, L, p, paint) { const { c } = S; for (let i = 3; i >= 0; i--) S.in(() => { const q = out(cl(p - i * 0.1)); c.translate((1 - q) * -26, 0); S.alpha(i ? (1 - q) * 0.35 : p * 2); paint(); }); }
  };

  // ===== TRANG TRÍ quanh khối chữ B {x, y, w, h} =====
  const DECO = {
    rules(S, B) { const p = io(S.p(0.7, 0.6)); for (const y of [B.y - 4, B.y + B.h + 4]) S.line([[B.cx - (B.w / 2) * p, y], [B.cx + (B.w / 2) * p, y]], 0.35, S.acc); },
    under(S, B) { S.line([[B.x + 4, B.y + B.h + 4], [B.x + B.w - 4, B.y + B.h + 4]], 1, S.acc, io(S.p(0.7, 0.5))); },
    corners(S, B) { const p = out(S.p(0.2, 0.6)); const m = 6 + (1 - p) * 14; S.in(() => { S.alpha(p); for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = B.cx + a * (B.w / 2 + m); const y = B.cy + b * (B.h / 2 + m * 0.7); S.line([[x - a * 8, y], [x, y], [x, y - b * 8]], 0.7, S.acc); } }); },
    frame(S, B) { const x = B.x - 6; const y = B.y - 5; const w = B.w + 12; const h = B.h + 10; const p = io(S.p(0.1, 0.9)); S.line([[x + w * 0.3, y], [x, y], [x, y + h], [x + w * 0.55, y + h]], 0.6, S.acc, p); S.line([[x + w * 0.7, y + h], [x + w, y + h], [x + w, y], [x + w * 0.45, y]], 0.6, S.acc, p); },
    twinkle(S, B) { for (let i = 0; i < 9; i++) { const a = Math.max(0, Math.sin(S.t * 2.6 + i * 2.1)) * S.p(0.5, 0.4); const x = B.x - 3 + rnd(i, 1) * (B.w + 6); const y = B.y - 5 + (i % 2 ? rnd(i, 2) * 7 : B.h + 8 - rnd(i, 2) * 7); const r = 2.6 * a * (0.5 + rnd(i, 3) * 0.7); const { c } = S; c.fillStyle = css(mix(S.acc, WHITE, 0.55)); c.beginPath(); for (let k = 0; k < 8; k++) { const q = k % 2 ? r * 0.16 : r; c.lineTo(x + Math.cos((k / 8) * TAU) * q, y + Math.sin((k / 8) * TAU) * q); } c.fill(); } },
    embers(S, B) { for (let i = 0; i < 34; i++) { const l = (S.t * (0.25 + rnd(i, 1) * 0.35) + rnd(i, 2)) % 1; S.dot(B.x - 4 + rnd(i, 3) * (B.w + 8) + Math.sin(S.t * 2 + i) * 2, B.y + B.h + 6 - l * (B.h + 26), 0.15 + rnd(i, 4) * 0.4, css(mix(S.acc, WHITE, rnd(i, 5) * 0.5), Math.sin(l * Math.PI) * S.p(0, 0.5))); } },
    bokeh(S, B) { S.under(() => { for (let i = 0; i < 12; i++) S.dot(B.x - 6 + rnd(i, 1) * (B.w + 12), B.cy + (rnd(i, 2) - 0.5) * (B.h + 24) + Math.sin(S.t * 0.8 + i) * 3, 2 + rnd(i, 3) * 6, css(i % 2 ? S.acc : S.ac2, 0.16 * S.p(rnd(i, 4) * 0.5, 0.6))); }); },
    rays(S, B) { S.under(() => { const { c } = S; const p = out(S.p(0.1, 0.8)); c.translate(B.cx, B.cy); c.rotate(S.t * 0.15); for (let i = 0; i < 16; i++) { c.rotate(TAU / 16); const g = c.createLinearGradient(0, 0, 58 * p, 0); g.addColorStop(0, css(S.acc, 0.34)); g.addColorStop(1, css(S.acc, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(58 * p, -4); c.lineTo(58 * p, 4); c.fill(); } }); },
    ring(S, B) { S.under(() => { const { c } = S; const r = Math.min(46, Math.max(B.w * 0.5, B.h * 0.7)); c.strokeStyle = css(S.acc, 0.9); c.lineWidth = 0.7; c.beginPath(); const a = -0.6; const q = io(S.p(0, 1)); c.arc(B.cx, B.cy, r, a, a + TAU * 0.86 * q); c.stroke(); S.dot(B.cx + Math.cos(a + TAU * 0.86 * q) * r, B.cy + Math.sin(a + TAU * 0.86 * q) * r, 1.3, S.acc); }); },
    disc(S, B) { S.under(() => { const { c } = S; const p = back(S.p(0, 0.5)); const g = c.createLinearGradient(-20, -34, 20, 34); g.addColorStop(0, css(S.acc)); g.addColorStop(1, css(S.ac2)); S.dot(B.cx, B.cy, Math.min(42, B.w * 0.44) * p, g); }); },
    slab(S, B) { S.under(() => { const { c } = S; const p = io(S.p(0, 0.45)); c.fillStyle = css(S.acc); c.beginPath(); const x = B.x - 6; const w = (B.w + 12) * p; [[x + 4, B.y - 4], [x + w, B.y - 4], [x + w - 4, B.y + B.h + 4], [x, B.y + B.h + 4]].forEach(([a, b]) => c.lineTo(a, b)); c.fill(); }); },
    plate(S, B) { S.under(() => { const p = back(S.p(0, 0.45)); S.at(B.cx, B.cy, p); S.card(-B.w / 2 - 6, -B.h / 2 - 5, B.w + 12, B.h + 10, 4, mix(S.acc, INK, 0.82), 3); }); },
    bars(S, B) { for (let i = 0; i < 3; i++) { const p = out(S.p(0.3 + i * 0.1, 0.4)); S.rr(B.x - 7, B.y + (i * B.h) / 3, 1.2, (B.h / 3 - 1.5) * p, 0.6, [S.acc, S.ac2, S.ac3][i]); } },
    dots(S, B) { for (let i = 0; i < 5; i++) { const p = back(S.p(0.7 + i * 0.07, 0.3)); S.dot(B.cx + (i - 2) * 4, B.y + B.h + 5, 0.8 * p * (1 + 0.35 * Math.sin(S.t * 5 - i)), i === 2 ? S.acc : S.col); } },
    pulse(S, B) { S.under(() => { const { c } = S; for (let i = 0; i < 3; i++) { const q = (S.t * 0.7 + i / 3) % 1; c.strokeStyle = css(S.acc, (1 - q) * 0.7); c.lineWidth = 0.8 * (1 - q) + 0.1; c.beginPath(); c.ellipse(B.cx, B.cy, B.w * 0.35 + q * 26, B.h * 0.4 + q * 20, 0, 0, TAU); c.stroke(); } }); },
    grid(S, B) { S.under(() => { const { c } = S; const p = S.p(0, 0.6); const y0 = B.y + B.h * 0.55; for (let i = -8; i <= 8; i++) { const g = c.createLinearGradient(0, y0, 0, y0 + 26); g.addColorStop(0, css(S.acc, 0)); g.addColorStop(0.5, css(S.acc, 0.7 * p)); g.addColorStop(1, css(S.acc, 0)); S.line([[B.cx + i * 4, y0], [B.cx + i * 13, y0 + 26]], 0.35, g); } for (let i = 0; i < 6; i++) { const q = ((i + S.t * 1.2) % 6) / 6; S.line([[B.cx - 46, y0 + q * q * 26], [B.cx + 46, y0 + q * q * 26]], 0.35, css(S.acc, Math.sin(q * Math.PI) * 0.7 * p)); } }); },
    leaves(S, B) { const { c } = S; for (const d of [-1, 1]) for (let i = 0; i < 7; i++) { const p = back(S.p(0.4 + i * 0.06, 0.35)); if (p <= 0) continue; const a = 0.95 - i * 0.32; S.in(() => { S.at(B.cx + d * (B.w / 2 + 3 + Math.cos(a) * 5), B.cy + Math.sin(a) * (B.h / 2 + 3), p, d > 0 ? -a - 0.6 : Math.PI + a + 0.6); c.fillStyle = css(S.acc); c.beginPath(); c.ellipse(1.6, 0, 2.5, 0.9, 0, 0, TAU); c.fill(); }); } },
    speed(S, B) { S.under(() => { for (let i = 0; i < 16; i++) { const q = (S.t * (1 + rnd(i, 1)) + rnd(i, 2)) % 1; const y = B.y - 4 + rnd(i, 3) * (B.h + 8); const x = B.x + B.w + 16 - q * (B.w + 50); S.line([[x, y], [x + 6 + rnd(i, 4) * 12, y]], 0.25 + rnd(i, 5) * 0.35, css(S.acc, 0.75 * Math.sin(q * Math.PI))); } }); },
    caret(S, B, L) { const m = L.find((l) => l.role === 'm') || L[0]; const last = L.slice().reverse().find((l) => S.t >= l.at) || m; const n = last.gl.filter((g) => S.t >= last.at + g.d).length; const g = last.gl[Math.max(0, n - 1)]; if (n === last.gl.length && Math.floor(S.t * 2.5) % 2) return; S.rr(last.x + (n ? g.x + g.w / 2 : -last.w / 2) + 0.5, last.y - last.z * 0.45, 0.8, last.z * 0.9, 0.2, S.acc); },
    ecg(S, B) { const y = B.y + B.h + 7; const pts = Array.from({ length: 120 }, (_, i) => { const u = i / 119; const v = (u * 3) % 1; return [B.x + u * B.w, y + (v > 0.45 && v < 0.62 ? Math.sin((v - 0.45) * 74) * 4 * (1 - Math.abs(v - 0.535) * 9) : 0)]; }); S.line(pts, 0.6, S.acc, io(S.p(0.4, 1.3))); },
    rain(S, B) { S.under(() => { for (let i = 0; i < 14; i++) for (let j = 0; j < 7; j++) { const y = ((rnd(i, 1) * 60 + S.t * (22 + rnd(i, 2) * 20) - j * 3.6) % 62 + 62) % 62; S.tx('01VNAIX'[(i * 3 + j + Math.floor(S.t * 7)) % 7], B.x + ((i + 0.5) / 14) * B.w, B.cy - 31 + y, 3, { col: S.acc, a: (1 - j / 7) * 0.5 * S.p(0, 0.4), f: 'JetBrains Mono' }); } }); },
    snow(S, B) { for (let i = 0; i < 26; i++) { const y = ((rnd(i, 1) * (B.h + 34) + S.t * (5 + rnd(i, 2) * 7)) % (B.h + 34)); S.dot(B.x - 6 + rnd(i, 3) * (B.w + 12) + Math.sin(S.t + i) * 2, B.y - 17 + y, 0.3 + rnd(i, 4) * 0.6, css(WHITE, 0.85 * Math.sin((y / (B.h + 34)) * Math.PI) * S.p(0, 0.5))); } },
    hearts(S, B) { for (let i = 0; i < 10; i++) { const l = (S.t * 0.4 + rnd(i, 1)) % 1; S.in(() => { S.alpha(Math.sin(l * Math.PI) * S.p(0.4, 0.4)); S.heart(B.x + rnd(i, 2) * B.w + Math.sin(l * 7 + i) * 2, B.y + 4 - l * 16, 0.7 + rnd(i, 3) * 1.4, S.acc); }); } }
  };
  const ALIVE = new Set(['twinkle', 'embers', 'bokeh', 'rays', 'dots', 'pulse', 'grid', 'speed', 'caret', 'rain', 'snow', 'hearts']);
  const LIVEFILL = new Set(['cycle', 'satin', 'rainbow', 'fire', 'stripe', 'rgb', 'echo']);
  // Chuyển động giữ nhịp sau khi chữ đã vào
  const LIVE = {
    beat: (S) => ({ s: 1 + 0.06 * Math.exp(-6 * ((S.t * 1.9) % 1)) * S.p(0.8, 0.1) }),
    float: (S) => ({ y: Math.sin(S.t * 2) * 1.2 }),
    sway: (S) => ({ r: Math.sin(S.t * 2.2) * 0.035 }),
    breath: (S) => ({ s: 1 + 0.02 * Math.sin(S.t * 2.6) }),
    buzz: (S) => ({ a: S.t > 1 && rnd(Math.floor(S.t * 15), 3) > 0.9 ? 0.45 : 1 }),
    push: (S) => ({ s: 0.95 + 0.08 * (S.t / S.dur) }),
    jump: (S) => { const q = (S.t % 1.3) / 1.3; return { y: q < 0.4 ? -Math.sin((q / 0.4) * Math.PI) * 2.6 : 0 }; }
  };
  const EXIT = ['fade', 'blur', 'sink', 'grow', 'wipe', 'lift'];

  function plan(ctx, clip, W, H, face, T) {
    const pl = Scenes.plan(ctx, clip, W, H, face, [0, 0, 0, 0, 0, 80, 60, 0]);
    pl.U = (Math.min(W, H) / 100) * ((Number(clip.fontSize) || 36) / 36);
    ctx.save();
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const S = kit(ctx, clip, 0, { ...pl, blur: 1 });
    S.f1 = clip.fontFamily;
    S.f2 = (clip.mg && clip.mg.font2) || T.font2;
    // Mẫu in hoa phải đo bằng chữ hoa ngay từ đầu; raw dành cho dòng chân giữ nguyên chữ thường
    S.raw = S.w;
    if (T.caps) {
      S.w = (str, s, f) => S.raw(f === S.f1 ? S.up(str) : str, s, f);
      S.fit = (str, s, max, f) => Math.min(s, (max / Math.max(1, S.w(str, 1000, f))) * 1000);
    }
    const L = LAY[T.lay](S, split(clip, T.slots));
    if (T.caps) L.forEach((l) => { if (!l.f && l.role !== 'f') { const w0 = S.w(l.s, l.z, S.f1); l.s = S.up(l.s); const w1 = S.w(l.s, l.z, S.f1); if (w1 > 88) l.z *= 88 / w1; else if (w1 > w0 && T.lay === 'justify') l.z *= w0 / w1; } });
    let at = 0.05;
    const order = L.map((l, i) => i).sort((a, b) => (T.lead ? (L[b].role === 'm') - (L[a].role === 'm') : 0) || a - b);
    order.forEach((i) => {
      const l = L[i];
      const chars = Array.from(l.s.normalize('NFC'));
      S.font(100, l.f ? S.f2 : S.f1);
      const ws = chars.map((ch, k) => ctx.measureText(chars.slice(0, k + 1).join('')).width * (l.z / 100));
      const sp = (l.sp || 0) * l.z;
      l.w = ws[ws.length - 1] + sp * (chars.length - 1);
      if (l.w > 90) { const q = 90 / l.w; l.z *= q; l.w = 90; ws.forEach((_, k) => { ws[k] *= q; }); }
      const s2 = (l.sp || 0) * l.z;
      l.in = l.role === 'm' ? T.in : (l.role === 't' ? T.in2 : 'fade');
      l.len = ROW[l.in] ? (l.in === 'write' || l.in === 'spark' ? 0.9 : 0.6) : 0.45;
      const gap = ROW[l.in] ? 0 : Math.min(0.055, 0.7 / Math.max(1, chars.length)) * (l.in === 'type' ? 1.4 : 1);
      l.gl = chars.map((ch, k) => ({ ch, w: ws[k] - (k ? ws[k - 1] : 0), x: -l.w / 2 + (ws[k] + (k ? ws[k - 1] : 0)) / 2 + s2 * k, i: k, d: (T.rev ? chars.length - 1 - k : k) * gap }));
      l.at = at;
      const all = l.len + gap * chars.length;
      at += all * (T.lap ?? 0.55);
      l.end = l.at + all;
    });
    ctx.restore();
    const x0 = Math.min(...L.map((l) => l.x - l.w / 2));
    const x1 = Math.max(...L.map((l) => l.x + l.w / 2));
    const y0 = Math.min(...L.map((l) => l.y - l.z * 0.55 - (l.arc ? 4 : 0)));
    const y1 = Math.max(...L.map((l) => l.y + l.z * 0.5));
    if (/leaves|frame|corners|bars|plate/.test(T.deco) && x1 - x0 > 74) pl.U *= 74 / (x1 - x0);
    // Khối chữ luôn nằm giữa vị trí người dùng đặt
    const my = (y0 + y1) / 2;
    L.forEach((l) => { l.y -= my; });
    const B = { x: x0, y: y0 - my, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: 0 };
    const end = Math.max(...L.map((l) => l.end)) * pl.k;
    const moving = T.live || ALIVE.has(T.deco) || LIVEFILL.has(T.fill) || LIVEFILL.has(T.fill2) || T.in === 'wave' || T.in2 === 'wave';
    const shiny = /gold|copper|silver|rose|jade|steel|tint|ice/.test(`${T.fill} ${T.fill2}`);
    return Object.assign(pl, { L, B, my, bar: L.bar, inEnd: moving ? pl.dur : Math.min(pl.dur, Math.max(end, 1.9 * pl.k) + 0.1), shineAt: shiny ? Math.max(end + 0.1, Math.min(pl.outAt - 1, end + 0.4)) : -1, shineLen: 0.9, width: (B.w + (T.deco ? 14 : 4)) * pl.U, total: (B.h + (T.deco ? 12 : 4)) * pl.U });
  }

  function draw(c, clip, t, pl, T, n) {
    c.save();
    c.scale(pl.U, pl.U);
    const S = kit(c, clip, t, { ...pl, blur: (pl.blur / 14) * 3 });
    const sh = (pl.blur / 14) * 9;
    Object.assign(S, { k: pl.k, outAt: pl.outAt, sh, px: (pl.blur / (pl.size * 0.1)) * pl.U, f1: clip.fontFamily, f2: (clip.mg && clip.mg.font2) || T.font2, shine: pl.shineAt >= 0 ? (t - pl.shineAt) / pl.shineLen : -1 });
    // Màu phụ xoay từ màu nhấn nên đổi một màu là cả mẫu đổi theo
    const turn = (d) => { const [r, g, b] = S.acc.map((v) => v / 255); const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const e = mx - mn; const h = e < 0.02 ? 0.6 : (mx === r ? ((g - b) / e + 6) % 6 : (mx === g ? (b - r) / e + 2 : (r - g) / e + 4)) / 6; return hue((h + d + 1) % 1, Math.min(0.68, Math.max(0.5, (mx + mn) / 2))); };
    S.ac2 = turn(T.turn ?? 0.13);
    S.ac3 = turn((T.turn ?? 0.13) * 2);
    c.lineJoin = 'round';
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    const e = io(S.bye);
    const ex = T.bye || EXIT[n % EXIT.length];
    if (e > 0) {
      if (ex !== 'wipe') c.globalAlpha *= 1 - e;
      if (ex === 'blur' && e < 1) c.filter = `blur(${(e * 4 * S.px).toFixed(1)}px)`;
      if (ex === 'sink') c.translate(0, e * 9);
      if (ex === 'lift') c.translate(0, -e * 9);
      if (ex === 'grow') c.scale(1 + e * 0.35, 1 + e * 0.35);
      if (ex === 'fade') c.scale(1 - e * 0.08, 1 - e * 0.08);
      if (ex === 'wipe') { c.beginPath(); c.rect(-90 + 180 * e, -90, 180, 180); c.clip(); }
    }
    if (T.live) { const v = LIVE[T.live](S); c.translate(0, v.y || 0); c.rotate(v.r || 0); c.scale(v.s || 1, v.s || 1); c.globalAlpha *= v.a ?? 1; }
    S.under = (fn) => S.in(fn);
    const under = ['bokeh', 'rays', 'ring', 'disc', 'slab', 'plate', 'pulse', 'grid', 'speed', 'rain'].includes(T.deco);
    if (T.deco && under) S.in(() => DECO[T.deco](S, pl.B, pl.L));
    if (pl.bar != null) S.line([[pl.bar, -9], [pl.bar, 9]], 0.6, S.acc, io(S.p(0.4, 0.4)));
    const dark = T.deco === 'slab' ? on(S.acc) : null;
    pl.L.forEach((l) => {
      if (t < l.at * pl.k) return;
      const name = dark ? 'solid' : (l.role === 'm' ? T.fill : (l.role === 't' && !l.solid ? T.fill2 : 'solid'));
      const keep = S.col;
      if (dark) S.col = dark;
      if (l.role === 'f' && !dark) S.col = mix(S.col, S.acc, 0.18);
      const passes = FILL[name](S, l);
      if (l.over) passes.unshift((g2, g, z) => { g2.shadowColor = 'rgba(10,12,22,.85)'; g2.shadowBlur = S.sh * 1.4; lineT(g2, g, z * 0.05, 'rgba(10,12,22,.55)'); g2.shadowColor = 'transparent'; });
      S.in(() => {
        c.translate(l.x, l.y);
        if (l.r) c.rotate(l.r);
        c.translate(0, l.z * 0.36);
        const at = (g) => { if (!l.arc) { c.translate(g.x * (1 + (l.gap || 0)), 0); return; } const a = g.x / l.arc; c.translate(Math.sin(a) * l.arc, l.arc * (1 - Math.cos(a)) - 5); c.rotate(a); };
        const base = () => { S.font(l.z, l.f ? S.f2 : S.f1); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; };
        const loop = (fn, st) => l.gl.forEach((g) => { if (!g.ch.trim()) return; c.save(); at(g); const s = st ? st(g) : null; if (!st || s) fn(g, s); c.restore(); });
        l.each = (fn) => { base(); loop(fn); };
        if (ROW[l.in]) {
          const p = cl((t - l.at * pl.k) / (l.len * pl.k));
          const paint = () => { base(); passes.forEach((f) => loop((g) => f(c, g, l.z, l))); };
          if (p >= 1) paint(); else ROW[l.in](S, l, p, paint);
          return;
        }
        base();
        passes.forEach((f) => loop((g, s) => {
          c.translate((s.x || 0) * l.z, (s.y || 0) * l.z);
          const ph = s.ph === 1 ? -l.z * 0.8 : (s.ph === 2 ? 0 : -l.z * 0.35);
          const px = s.ph === 2 ? -g.w / 2 : 0;
          if (s.r || s.s !== undefined || s.sx !== undefined || s.sy !== undefined || s.k) { c.translate(px, ph); c.rotate(s.r || 0); if (s.k) c.transform(1, 0, s.k, 1, 0, 0); const q = Math.max(0.01, s.s ?? 1); c.scale(q * Math.max(0.02, s.sx ?? 1), q * Math.max(0.02, s.sy ?? 1)); c.translate(-px, -ph); }
          c.globalAlpha *= cl(s.a ?? 1);
          if (s.b > 0.01) c.filter = `blur(${(s.b * l.z * S.px * 0.5).toFixed(1)}px)`;
          f(c, s.ch ? { ...g, ch: s.ch } : g, l.z, l);
        }, (g) => { const p = cl((t - (l.at + g.d) * pl.k) / (l.len * pl.k)); return p > 0 ? LET[l.in](p, g, t) : null; }));
      });
      S.col = keep;
    });
    if (T.deco && !under) S.in(() => DECO[T.deco](S, pl.B, pl.L.map((l) => ({ ...l, at: l.at * pl.k, gl: l.gl.map((g) => ({ ...g, d: g.d * pl.k })) }))));
    c.restore();
  }

  // tên | bố cục | phông chính | phông phụ | màu nhấn | tô chính, tô dòng dẫn | vào chính, vào dòng dẫn | trang trí | nhịp | chữ mẫu | cờ (H in hoa, L chữ chính vào trước, R chạy ngược)
  const ROWS = `
Neon viết tay|script|Montserrat|Neonderthaw|#2bb8ff|neon,solid|write,fade||buzz|Đêm thành phố/Mở cửa tới khuya|
Vàng kim lướt sáng|stack|Playfair Display|Great Vibes|#e9b949|gold,solid|blur,write|twinkle||Thân tặng/Quý khách/Một món quà nhỏ|H
Đồng cổ kính|under|Yeseva One|Alex Brush|#d98a5b|copper,solid|mask,write|rules||Di sản/Giữ hồn xưa/Từ bàn tay thợ|H
Bạc ánh trăng|over|Cormorant|Allura|#c4d2e6|silver,glow|curtain,write|||Trung thu/Đoàn viên/Rằm tháng tám|H
Hồng kim nhẹ|script|Quicksand|Style Script|#f2a9b4|rose,solid|write,fade|twinkle|float|Cô dâu mới/Ngày chung đôi|
Ngọc bích|wide|Philosopher|Ephesis|#3ecf9a|jade,solid|track,write|corners||Bình yên/Giữa vườn trà|
Thép xanh|justify|Big Shoulders|Merienda|#4f9dff|steel,solid|shutter,rise|bars||Bền bỉ/Mỗi ngày/Một bước|H
Rực lửa|stack|Alfa Slab One|Sedgwick Ave Display|#ff6a00|fire,solid|rise,write|embers|breath|Cháy hết mình/Đêm nay|H
Băng giá|mixed|Unbounded|Corinthia|#8fd8ff|ice,solid|gather,fade|snow||Mùa đông tới|H
Hoàng hôn loang|stack|Montserrat|Playball|#ff5f6d|tri,solid|fade,write|bokeh|float|Chiều muộn/Bên bờ biển/Gió và em|H
Ánh hồng sân khấu|over|Anton|Neonderthaw|#ff3fa4|solid,neon|halves,write||buzz|Live/Đêm nhạc/Hai mươi giờ|H
Vệt cọ mạnh|slant|Protest Strike|Sedgwick Ave Display|#ffd400|hard,accent|skew,write|speed||Không/Bỏ cuộc/Nhé bạn|H
Con số nổi bật|num|Alfa Slab One|Ephesis|#ff5a3c|block,solid|fall,fade|under||50%/Giảm sốc/Chỉ cuối tuần|H
Con số vàng|num|Playfair Display|Great Vibes|#e6b84d|gold,solid|spin,fade|twinkle||10/Năm bên nhau/Cảm ơn bạn|
Con số tương lai|num|Tektur|Merienda|#38e8c6|hollow,solid|code,fade|grid||3/Bước nhanh/Dễ làm theo|H
Bốn tầng cảm xúc|four|Yeseva One|Mea Culpa|#ffb3c6|solid,accent|blur,write|hearts||Có một/Ngày nắng/Ta gặp/Nhau|
Bốn tầng mạnh mẽ|four|Anton|Playball|#ff3b3b|solid,accent|stamp,write|||Đừng/Chần chừ/Hãy/Bắt đầu|H
Khung mảnh thanh lịch|wide|Cormorant|Carattere|#e2c799|solid,accent|fade,write|frame||Bộ sưu tập/Thu đông|
Khung sáng neon|stack|Tilt Neon|Neonderthaw|#a26bff|glow,neon|flick,write|frame|buzz|Chào mừng/Quán nhỏ/Ghé chơi nhé|
Gõ mã xanh|stack|JetBrains Mono|VT323|#37ff8b|accent,solid|code,type|rain||Đang tải/Hoàn tất|
Con trỏ nhấp nháy|stack|Space Grotesk|VT323|#ffcf4a|solid,accent|type,type|caret||Gửi bạn/Đôi lời/Từ trái tim|
Trò chơi điểm ảnh|stack|Tiny5|VT323|#ffe14d|hard,accent|pixel,type|dots|jump|Màn một/Bắt đầu/Nhấn để chơi|H
Bảng điện tử|wide|Handjet|VT323|#ff7a1a|glow,accent|blinds,type|||Chuyến kế/Còn hai phút|
Nhiễu sóng|stack|Black Ops One|VT323|#00f0b5|rgb,solid|glitch,type|||Cảnh báo/Mất tín hiệu|H
Nghiêng tốc độ|slant|Tektur|Sedgwick Ave Display|#19d3ff|fade,solid|skew,sides|speed||Vượt/Giới hạn/Cùng nhau|H
Chrome thập niên 80|over|Black Ops One|Neonderthaw|#ff4fd8|chrome,neon|zoom,write|grid||Mùa hè/Rực rỡ/Tháng sáu|H
Hoài cổ ba viền|stack|Coiny|Playball|#ff8c42|retro,solid|pop,write|rays||Tiệm bánh/Góc phố/Nướng mỗi sáng|
Nhãn dán tinh nghịch|slant|Coiny|Pacifico|#ff5fa2|sticker,solid|jelly,pop||sway|Ôi/Xinh ghê/Trời ơi|
Kẹo bảy màu|stack|Sigmar One|Pacifico|#ff6b6b|confect,solid|pop,pop|dots|jump|Hôm nay/Vui quá|
Cầu vồng chạy|wide|Unbounded|Pacifico|#ffffff|rainbow,solid|wave,fade|||Sắc màu/Trong em|
Kinh dị rỉ sét|stack|Road Rage|Road Rage|#d3122a|accent,solid|shake,shake||buzz|Đừng/Quay lại|H
Bóng dài xiên|corner|Paytone One|Playball|#3a7bff|long,accent|diag,fade|||Bắt đầu/Hành trình/Từ hôm nay|
Đúc khối đậm|justify|Alfa Slab One|Lobster|#f6b01e|extrude,extrude|fall,fall|||Chợ quê/Sáng sớm|H
Hai nửa ghép lại|stack|Montserrat|Dancing Script|#ff6f91|duo,accent|halves,write|||Hai người/Một nhà/Từ đây|H
Tia sáng quét|wide|Philosopher|Allura|#ffd98a|tint,solid|spark,write|||Thịnh vượng/An khang|H
Bụi sao viết chữ|script|Lexend|Alex Brush|#ffe6a3|glow,solid|spark,fade|twinkle||Ước một điều/Dưới trời sao|
Màn kéo hai bên|corner|Playfair Display|Carattere|#f0d9a8|solid,accent|curtain,write|||Khai màn/Vở diễn mới/Mời bạn vào|
Khối màu lướt qua|corner|League Spartan|Merienda|#ff4d4d|solid,accent|reveal,reveal|||Tin nhanh/Trong ngày/Cập nhật liên tục|
Rèm lá sách|justify|League Spartan|Merienda|#00c2a8|solid,solid|blinds,blinds|bars||Không gian/Sống mới|H
Vòng tròn mở|stack|Quicksand|Style Script|#ffb703|solid,accent|iris,write|ring||Một góc/Bình yên/Cho riêng mình|
Đĩa màu nổi|over|League Spartan|Playball|#ff7096|solid,solid|pop,write|disc||Mùa hè/Tươi mát|
Băng chéo tin nóng|corner|Protest Strike|Sedgwick Ave Display|#ffde2e|solid,solid|skew,sides|slab||Chú ý/Sắp mở bán/Số lượng có hạn|H
Tấm nền tối|stack|Lexend|Ephesis|#7cf5c4|solid,accent|mask,write|plate||Lời khuyên/Uống đủ nước/Mỗi ngày hai lít|
Sóng nhạc lan|stack|Unbounded|Neonderthaw|#c65bff|halo,neon|shrink,write|pulse|beat|Bật loa/Lên nào|H
Nhịp tim yêu|stack|Quicksand|Great Vibes|#ff4f79|solid,accent|pop,write|ecg|beat|Nhớ/Về em/Từng nhịp|
Trái tim bay|script|Quicksand|Meow Script|#ff8fab|accent,solid|write,fade|hearts|breath|Yêu thương/Gửi tới mẹ|
Lá nguyệt quế|corner|Cormorant|Carattere|#d8b45c|gold,solid|fold,write|leaves||Vinh danh/Xuất sắc|H
Chữ đổ domino|stack|Alfa Slab One|Lobster|#4cc9f0|solid,accent|domino,fall|||Từng bước/Một thôi|H
Đu đưa theo gió|under|Lobster|Merienda|#ffb84d|accent,solid|swing,fade||sway|Đèn lồng/Phố cổ/Đêm hội|
Cánh thư rơi|script|Lora|Mea Culpa|#e6c9ff|solid,accent|petal,fade|bokeh||Thư gửi/Người ở xa|
Xoáy vào tâm|mixed|Phudu|Playball|#ff9f1c|fadev,accent|orbit,write|||Cuốn hút lạ kỳ/Từ giây đầu|H
Kéo giãn đàn hồi|justify|Vina Sans|Lobster|#ff3864|solid,accent|tall,tall|||Cao hơn/Xa hơn|H
Tách màu lệch viền|mixed|League Spartan|Playball|#00b4d8|offset,accent|sides,write|||Sáng tạo mỗi ngày/Không ngừng|H
Viền rồi đổ màu|stack|Montserrat|Dancing Script|#ff5d8f|fillup,solid|draw,write|||Rót đầy/Năng lượng|H
Nét vẽ hiện chữ|wide|Poiret One|Alex Brush|#ffd6a5|solid,accent|draw,write|corners||Kiến trúc/Đường nét tối giản|
Sọc ngang chạy|justify|Anton|Playball|#ff5400|stripe,accent|slide,slide|||Sọc màu/Cá tính|H
Chấm bi truyện tranh|stack|Bangers|Bangers|#ff2e63|halftone,accent|jelly,pop|rays||Thật/Không ngờ|H
Viền kép thể thao|under|Saira Stencil One|Playball|#ffb400|inline,solid|zoom,write|||Vô địch/Mùa giải mới|H
Khâu chỉ thủ công|corner|Coiny|Merienda|#c8553d|stitch,solid|fold,fade|||Làm bằng tay/Túi vải/Từng mũi kim|
Bóng vọng xuống|wide|Montserrat|Alex Brush|#72efdd|echo,accent|mask,write|||Tiếng vọng/Giữa núi rừng|H
Chữ cong vòm|arc|Rowdies|Lobster|#ffd166|solid,accent|pop,write|||Tiệm cà phê/Góc nhỏ/Từ năm 2018|H
Vòm vàng cổ điển|arc|Yeseva One|Great Vibes|#e5b950|gold,solid|fall,write|leaves||Khách sạn/Hoàng Hôn|H
Vòm neon quán đêm|arc|Tilt Neon|Neonderthaw|#ff5c8a|neon,glow|flick,write||buzz|Quán nướng/Vỉa hè/Từ 18 giờ|H
Kề bên gạch dọc|side|Montserrat|Dancing Script|#4895ef|solid,accent|slide,write|||Mới/Phiên bản hai/Có mặt hôm nay|H
Kề bên sang trọng|side|Playfair Display|Alex Brush|#d9ad5b|gold,solid|curtain,write|||Tết/Sum vầy/Bên gia đình|H
Kề bên nổi khối|side|Alfa Slab One|Lobster|#ff6f3c|extrude,accent|pop,fade|||Hot/Món mới/Thử ngay nhé|H
Mực thư pháp|script|Lora|Water Brush|#e63946|solid,accent|brush,fade|under||Nhẫn/Một chữ giữ lòng|
Thư pháp son|over|Grenze Gotisch|Water Brush|#ff4d3d|solid,accent|brush,brush|||Phúc/Lộc về nhà|
Chữ gô tích|mixed|Grenze Gotisch|Meow Script|#b08cff|tint,solid|drift,write|embers||Truyền thuyết cổ xưa|
Lễ hội đường phố|slant|Fruktur|Lobster|#ffbd00|retro,accent|swing,swing|||Hội/Xuân này/Vui ghê|
Phấn trên bảng|stack|Patrick Hand|Sedgwick Ave Display|#fff3b0|solid,accent|write,write|under||Bài học/Số một/Ghi nhớ nhé|
Ghi chú viết tay|corner|Patrick Hand|Grape Nuts|#7bdff2|solid,accent|write,fade|dots||Mẹo nhỏ/Làm thử đi/Dễ lắm|
Trà chiều|script|Quicksand|Carattere|#ffd7ba|solid,accent|blur,fade|rules||Trà chiều/Ba giờ mười lăm|
Lướt ngang nhiều bóng|justify|Protest Strike|Lobster|#80ed99|solid,accent|drift,drift|speed||Nhanh tay/Kẻo hết|H
Cuộn mở nghiêng|corner|Phudu|Pacifico|#ff9770|fadev,solid|unroll,write|||Mở ra/Điều mới/Phía trước|H
Lật từng chữ|wide|Lexend|Style Script|#64dfdf|fade,solid|flip,write|rules||Đổi góc nhìn/Đổi cuộc đời|H
Thu nhỏ vào chỗ|mixed|Anton|Dancing Script|#ff0a54|hard,accent|zoom,write|||Nghe này bạn ơi/Quan trọng đó|H
Rung chuông báo|corner|Rowdies|Lobster|#ffca3a|accent,solid|shake,swing||sway|Reng reng/Đến giờ/Vào học thôi|
Hội tụ từ bốn phía|stack|Tektur|Merienda|#5ce1e6|halo,accent|gather,gather|corners||Kết nối/Cộng đồng|H
Đồng xu xoay|num|Coiny|Lobster|#ffb703|extrude,solid|flip,fade|rays||99K/Đồng giá/Mọi món|H
Giấc mơ tím|script|Comfortaa|Lavishly Yours|#cdb4ff|glow,solid|blur,fade|bokeh|float|Giấc mơ/Dịu dàng trôi|
Pha lê hồng|over|Unbounded|Allura|#ff9ecb|ice,accent|shrink,write|twinkle||Lấp lánh/Như em|
Đỏ nhung|under|Cormorant|Mea Culpa|#e0314f|tint,solid|blur,write|||Dạ tiệc/Đêm nhung đỏ|H
Kỷ niệm phai màu|stack|Playfair|Mea Culpa|#d8c3a5|solid,accent|fade,write|rules|push|Ngày ấy/Chúng mình/Hai mươi tuổi|
Điện ảnh giãn chữ|wide|Cormorant|Ephesis|#ffffff|solid,solid|track,fade||push|Chương một/Khởi đầu|H
Điện ảnh đen vàng|stack|Oswald|Alex Brush|#ffc300|accent,solid|track,write|rules||Dựa trên/Câu chuyện thật|H
Tin thể thao|side|Saira Stencil One|Playball|#2ee6a6|solid,accent|sides,sides|speed||Hiệp 2/Tăng tốc/Nào|H
Đường băng|justify|Tourney|Playball|#ff9100|hollow,solid|slide,slide|||Cất cánh/Cùng nhau|H
Mê cung nét kép|stack|Big Shoulders Inline|Playball|#f8f32b|accent,solid|shutter,write|||Lối đi/Bí ẩn|H
Kim loại nóng|stack|Black Ops One|Sedgwick Ave Display|#ff5a1f|tint,solid|spark,write|embers||Rèn luyện/Bản lĩnh|H
Cực quang|wide|Unbounded|Ephesis|#36f1cd|tri,solid|blur,write|bokeh|float|Cực quang/Bầu trời phương bắc|
Đại dương|under|Phudu|Corinthia|#1fa2ff|fadev,solid|wave,write||float|Biển gọi/Mình đi thôi|H
Rừng sâu|over|Rokkitt|Ephesis|#8ac926|solid,accent|rise,write|leaves||Về rừng/Nghe lá hát|H
Nắng sớm|stack|Paytone One|Style Script|#ffba08|fadev,solid|rise,write|rays||Chào buổi/Sáng nhé|
Đêm trăng|script|Philosopher|Ballet|#bcd4ff|silver,solid|write,fade|snow||Trăng/Soi bóng nước|
Tiệc sinh nhật|under|Coiny|Pacifico|#ff70a6|confect,solid|fall,write|dots|jump|Sinh nhật/Vui vẻ nhé|
Giáng sinh ấm|over|Alfa Slab One|Great Vibes|#e5383b|hard,solid|fall,write|snow||Giáng sinh/An lành|H
Năm mới rộn ràng|stack|Paytone One|Playball|#ffc300|retro,accent|jelly,write|twinkle||Chào/Năm mới/Vạn điều vui|
Tết đoàn viên|under|Alfa Slab One|Water Brush|#ff3c2e|gold,accent|fold,brush|||Tết về/Sum họp|H
Thư mời cưới|script|Cormorant|Great Vibes|#e8c39e|copper,solid|write,fade|frame||Minh và An/Trân trọng kính mời|
Tri ân thầy cô|corner|Lora|Alex Brush|#ffd6a5|fadev,accent|slide,write|leaves||Biết ơn/Thầy cô/Tháng mười một|
Khai trương|justify|Yeseva One|Great Vibes|#f1c453|gold,gold|curtain,curtain|twinkle||Khai trương/Cửa hàng|H
Giao hàng nhanh|slant|Paytone One|Pacifico|#2ec4b6|sticker,solid|sides,write|speed||Giao/Siêu tốc/Hai giờ|H
Chốt đơn|over|Sigmar One|Pacifico|#ff4800|sticker,solid|stamp,swing||beat|Chốt đơn/Nhanh nào|H
Hết hàng|corner|Vina Sans|Sedgwick Ave Display|#ff1f3d|outline,accent|stamp,write|slab||Tiếc quá/Đã hết hàng/Hẹn đợt sau|H
Uy tín|side|Rokkitt|Ephesis|#52b788|jade,solid|mask,write|corners||Tin/Mười năm/Một lời hứa|H
Bảo hành|num|Rowdies|Ephesis|#4ea8de|steel,solid|pop,fade|frame||12/Tháng bảo hành/Tận nơi|
Trải nghiệm mới|mixed|Quicksand|Style Script|#ff9e00|fade,accent|diag,write|ring||Một trải nghiệm khác/Thử là mê|
Công thức nhà làm|script|Patrick Hand|Lobster|#f4a261|accent,solid|brush,fade|under||Bếp nhà/Món ngon mỗi ngày|
Cà phê sáng|stack|Rokkitt|Meow Script|#d4a373|hard,accent|mask,write|plate||Một ly/Cà phê/Rồi mình nói|
Du lịch|over|Vina Sans|Playball|#00b4d8|solid,accent|slide,write|bokeh||Đà Lạt/Đi trốn/Ba ngày hai đêm|H
Thể hình|justify|Protest Strike|Playball|#f72585|solid,accent|stamp,stamp|bars||Thêm một lần/Nữa thôi|H
Bí quyết|corner|Lexend|Style Script|#f9c74f|inline,accent|iris,write|dots||Mẹo hay/Ngủ ngon hơn/Trong bảy ngày|
Câu nói hay|wide|Lora|Mea Culpa|#e9edc9|solid,accent|blur,write|rules||Đi chậm thôi/Nhưng đừng dừng|
Học từ mới|side|Quicksand|Patrick Hand|#90e0ef|accent,solid|type,type|caret||Hello/Xin chào/Câu cơ bản|
Khoa học|stack|Space Grotesk|Merienda|#9bf6ff|hollow,solid|draw,fade|ring||Vì sao/Trời xanh/Giải thích ngắn|
Bóng đá đêm|under|Black Ops One|Road Rage|#b5e48c|solid,accent|zoom,shake|grid||Vào sân/Bùng cháy|H
Hip hop|slant|Road Rage|Sedgwick Ave Display|#c77dff|offset,accent|jelly,write|||Beat/Đường phố/Của tôi|H
Nhịp trống|mixed|Unbounded|Lobster|#ff3d00|block,solid|stamp,pop|pulse|beat|Tùng tùng tùng/Lên nhạc|H
Mưa rơi|script|Lora|Qwigley|#a9def9|halo,accent|fall,fade|snow||Mưa/Rơi ngoài hiên|
Khói sương|mixed|Poiret One|Corinthia|#dfe7fd|halo,accent|blur,write|embers||Sương mờ giăng lối/Sớm nay|
Thần tốc|side|Tektur|Playball|#f15bb5|rgb,accent|skew,write|||Wow/Xem đây/Quá nhanh|H
Hộp quà nhỏ|arc|Coiny|Pacifico|#ff99c8|confect,solid|jelly,write|hearts||Tặng bạn/Hộp quà|
Vũ trụ|wide|Tourney|Corinthia|#9d8cff|glow,solid|orbit,write|twinkle|float|Vũ trụ/Rộng lớn vô cùng|H
Mùa thu|stack|Yeseva One|Playball|#e76f51|fade,solid|petal,write|leaves||Mùa thu/Hà Nội/Heo may về|
Tươi mát|slant|Phudu|Pacifico|#70e000|hard,solid|wave,write||float|Mát lạnh/Sảng khoái/Ngay lập tức|H
Thử thách|num|Bangers|Bangers|#ff4365|hard,solid|zoom,pop|rays|beat|7/Ngày thử thách/Bạn dám không|H
Phố đêm mưa|over|Tourney|Neonderthaw|#29e7cd|hollow,neon|glitch,flick|rain|buzz|Phố đêm/Ướt mưa|H
Lụa đỏ|corner|Playfair Display|Mea Culpa|#c9184a|rose,solid|drift,write|bokeh||Áo dài/Lụa tơ tằm/Dệt tay từng sợi|
Kết phim|four|Oswald|Alex Brush|#ffffff|solid,solid|mask,write||push|Kịch bản/Tên của bạn/Dựng phim/Tên của bạn|H
Lấp lánh chào hàng|stack|League Spartan|Alex Brush|#ffc46b|satin,solid|fall,write|||Dự án mới/Ánh Dương|H
Tím mộng mơ|under|Yeseva One|Sedgwick Ave Display|#c77dff|glow,accent|blur,draw|twinkle||Bộ ảnh/Mùa yêu|H
Cam rực gọi điện|stack|Paytone One|Pacifico|#ff8a1f|glow,accent|swing,fade||breath|Nhanh tay/Đặt lịch/Còn vài chỗ trống|
Sắp ra mắt|pair|Big Shoulders|Sedgwick Ave Display|#ff7a18|satin,glow|zoom,fade|||Sản phẩm/Ra mắt/sắp|H
Cam kết vàng|stack|Unbounded|Sedgwick Ave Display|#f4c430|tint,solid|track,write|rules||Chúng tôi/Giữ lời/Đúng như đã hẹn|H
Đảm bảo trọn gói|flag|Unbounded|Merienda|#2ee6c5|satin,accent|slide,write|||Chúng tôi lo/Trọn gói/Bạn chỉ việc dùng|H
Giá mềm|under|Big Shoulders|Great Vibes|#e8d5a3|halo,accent|slide,write|||Giá mềm/Dễ mua|H
Trọn vẹn sum vầy|flag|Oswald|Style Script|#d08cff|glow,accent|slide,fade||breath|Hôm nay/Đoàn tụ/Bên nhau|H
Nhiễu kênh hai dòng|justify|Unbounded|Merienda|#ff5a4d|rgb,solid|glitch,glitch|||Khởi động/Lại từ đầu|H
Vàng ngọt viết tay|script|Quicksand|Playball|#ffd166|glow,solid|write,write|twinkle||Khởi hành/Tận hưởng chuyến đi/Đặt chỗ hôm nay|
Không thể bỏ qua|flag|League Spartan|Allura|#3ad6a0|solid,accent|type,write|||Bạn/Không nên/Bỏ lỡ điều này|H
Sống chuẩn gu|script|Rokkitt|Great Vibes|#fff1cc|halo,solid|spark,fade|twinkle||Dựng xây/Lối sống riêng|
Lễ hội xanh neon|stack|Big Shoulders|Sedgwick Ave Display|#2dffa7|neon,glow|flick,write|dots||Đêm hội/Tri ân/Hẹn bạn cuối tuần|H
Mái nhà nhỏ|under|Rokkitt|Sedgwick Ave Display|#8fb8ff|glow,solid|slide,write||float|Mái nhà/Ấm áp|
Mua hôm nay|tag|League Spartan|Merienda|#ff9a3c|solid,accent|slide,write|||Mua/ngay/Hôm nay|H
Đổi màu liên tục|stack|Big Shoulders|Merienda|#ffe14d|cycle,cycle|fade,fade||beat|Cơ hội/Siêu khuyến mãi/Chỉ một ngày|H
Phồn thịnh|over|Yeseva One|Great Vibes|#e9bd55|tint,accent|slide,write|||Tương lai/Phồn thịnh|H
Thương hiệu Việt|under|Oswald|Playball|#ff6a2b|halo,accent|blur,write|rules||Hàng Việt/Chất lượng/Có mặt toàn quốc|H
Ba dòng ba màu|left|League Spartan|Merienda|#3d8bff|tones,solid|type,type|||Thật sự/Khó mà/Tin nổi|H
Vươn lên từng chữ|left|Unbounded|Merienda|#8affc1|tones,solid|rise,rise|bars||Mạnh mẽ/Vươn xa/Mỗi ngày|H
Xanh lá viết tay|script|Quicksand|Sedgwick Ave Display|#7dff3a|neon,solid|blur,fade||buzz|Tươi xanh/Chuẩn vườn nhà|
Ưu đãi ánh kim|stack|Cormorant|Corinthia|#f3c969|satin,solid|blur,fade|leaves||Gửi tặng/500.000đ|
Giảm sâu vui nhộn|over|Coiny|Coiny|#ff3d6e|extrude,sticker|pop,pop|rays|jump|Xả hàng/-80%|
Dấu ấn riêng|script|League Spartan|Water Brush|#39b6ff|hollow,solid|brush,fade|embers||Dấu ấn/Làm nên khác biệt|
Gửi người thương|flag|Rokkitt|VT323|#5aa9ff|accent,solid|type,type|caret||Gửi/Người thương/Nhớ nhiều lắm|
Nhạc lên rồi|mixed|Phudu|Tektur|#3a86ff|hard,accent|shrink,flick|pulse|beat|Nhạc lên rồi nha/Quẩy thôi|H
Ít nhưng chất|side|League Spartan|Alex Brush|#ffffff|outline,accent|track,write|||Ít/Mà chất/Vừa đủ dùng|H
Rơi giá sốc|num|Rokkitt|Playball|#ffd23f|duo,solid|fall,fall|||79K/Hạ giá/Chỉ hôm nay|H
Cần một chút lặng|wide|Poiret One|Poiret One|#e2e8f0|halo,solid|blur,blur||push|Lặng một chút/Những ngày vội|
Chill cuối tuần|slant|Phudu|Pacifico|#ffd166|solid,accent|wave,wave||sway|Sống/Chậm thôi/Thở sâu nhé|H
Hàng thật|corner|Black Ops One|Merienda|#ff4b4b|accent,solid|stamp,fade|frame||Cam đoan/Hàng thật/Sai hoàn tiền|H
Cảm ơn bạn đã tới|over|Lora|Allura|#ffd6e0|solid,accent|petal,write|hearts||Cảm ơn/Đã ghé chơi|
Cắt băng ngày vui|stack|Vina Sans|Merienda|#4cc9f0|accent,solid|mask,mask|under||Tưng bừng/Mừng lễ/Ưu đãi cả tuần|H
Miễn phí giao|slant|Rowdies|Style Script|#ffc83d|accent,solid|pop,write|dots||Bất ngờ/Free ship/Toàn quốc|H
Bút dạ tô giá|flag|Patrick Hand|Merienda|#ffe45c|hard,accent|brush,brush|under||Chỉ hôm nay/Giảm nửa giá/Đến hết đêm|
Xu hướng mới|under|Coiny|Pacifico|#ff5fa2|sticker,solid|pop,write|||Bắt trend/Mới về|H
Thời gian trôi|wide|Yeseva One|Corinthia|#e0c068|accent,solid|spin,fade|||Đừng chờ/Thời gian trôi|H
Điều quan trọng|flag|Yeseva One|Great Vibes|#4d8dff|solid,accent|fade,write|under||Điều quan trọng/Bắt đầu/Rồi sẽ quen|
Mỗi ngày một niềm vui|left|Coiny|Pacifico|#ff7eb6|rainbow,solid|jelly,jelly|||Mỗi ngày/Thêm một/Niềm vui|H
Xuân sang|corner|Rokkitt|Water Brush|#ffd34d|glow,accent|gather,brush|twinkle||Chúc xuân/An vui/Muôn nhà|H
Chạy đua|left|Vina Sans|Playball|#3a7bff|tones,solid|sides,sides|speed||Sống là/Phải chạy/Hết mình|H
Tặng một ly|tag|Rowdies|Pacifico|#ff8fab|extrude,solid|flip,write|||Mua 1/tặng 1/Uống là mê|H`.trim().split('\n');

  const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const TEMPLATES = ROWS.map((row, n) => {
    const [name, lay, font, font2, accent, fills, ins, deco, live, text, flag = ''] = row.split('|');
    const [fill, fill2] = fills.split(',');
    const [in1, in2] = ins.split(',');
    const T = { lay, font2, fill, fill2, in: in1, in2, deco, live, caps: flag.includes('H'), lead: flag.includes('L'), rev: flag.includes('R'), slots: 3 };
    const id = `duo_${slug(name)}`;
    return { id, name, font, font2, fonts: deco === 'rain' ? ['JetBrains Mono'] : [], accent, group: 'Chữ phối', spec: { duo: 1, ...T }, demo: { text: text.replace(/\//g, '\n'), sub: '', duration: 4 }, plan: (ctx, clip, W, H, face) => plan(ctx, clip, W, H, face, T), draw: (ctx, clip, t, pl) => draw(ctx, clip, t, pl, T, n) };
  });
  Motion.TEMPLATES.push(...TEMPLATES);
  void luma;
  return { TEMPLATES, LAY, FILL, LET, ROW, DECO, LIVE };
});
