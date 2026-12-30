/* FrameLab Studio - Motion Graphics số nhảy: dòng đầu "Từ → Đến" kèm đơn vị, dòng sau là chữ phụ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./motion-scenes'), require('./motion-graphics'));
  else root.FrameLabMotionCount = factory(root.FrameLabMotionScenes, root.FrameLabMotion);
})(typeof self !== 'undefined' ? self : this, function (Scenes, Motion) {
  const { out, io, back, rnd, css, mix, on, INK, WHITE } = Scenes;
  const NUM = '-?\\d[\\d.,]*';
  // "1.250.000" và "1,250,000" đều hiểu là hàng nghìn; dấu còn lại là phần lẻ
  function read(s) {
    const neg = /^-/.test(s);
    let x = String(s).replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
    let sep = '.';
    let dec = '';
    const groups = (c) => new RegExp(`^\\d{1,3}(\\${c}\\d{3})+$`).test(x.split(c === '.' ? ',' : '.')[0]);
    if (groups('.')) { [x, dec = ''] = x.split(','); x = x.replace(/\./g, ''); } else if (groups(',') && !/^0,/.test(x)) { sep = ','; [x, dec = ''] = x.split('.'); x = x.replace(/,/g, ''); } else { const m = x.match(/^(\d+)[.,](\d+)$/); if (m) { [, x, dec] = m; if (s.includes('.')) sep = ','; } else x = x.replace(/[.,]/g, ''); }
    dec = dec.slice(0, 3);
    return { v: (neg ? -1 : 1) * Number(`${x.slice(0, 13) || 0}.${dec || 0}`), d: dec.length, sep };
  }
  function format(v, d, sep) {
    const [a, b] = Math.abs(v).toFixed(d).split('.');
    return `${v < 0 && Number(Math.abs(v).toFixed(d)) ? '-' : ''}${a.replace(/\B(?=(\d{3})+$)/g, sep)}${b ? (sep === '.' ? ',' : '.') + b : ''}`;
  }
  // Dòng đầu của clip: có mũi tên thì lấy cả hai đầu; chỉ một số thì đếm từ 0 (hoặc về 0)
  function parse(text, down) {
    const rows = String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const two = (rows[0] || '').match(new RegExp(`^(\\D*?)(${NUM})\\s*(?:→|->|=>)\\s*(${NUM})(.*)$`));
    const one = !two && (rows[0] || '').match(new RegExp(`^(\\D*?)(${NUM})(.*)$`));
    if (!two && !one) return { from: down ? 1258370 : 0, to: down ? 0 : 1258370, d: 0, sep: '.', pre: '', unit: '', sub: rows.join(' ') };
    const m = two || one;
    const a = read(m[2]);
    const b = two ? read(m[3]) : null;
    const big = [a, b].filter(Boolean).sort((p, q) => Math.abs(q.v) - Math.abs(p.v))[0];
    return { from: b ? a.v : (down ? a.v : 0), to: b ? b.v : (down ? 0 : a.v), d: Math.max(a.d, b ? b.d : 0), sep: big.sep, pre: m[1], unit: m[m.length - 1].replace(/\s+$/, ''), sub: rows.slice(1).join(' ') };
  }
  const compose = (p) => `${p.pre || ''}${format(p.from, p.d, p.sep)} → ${format(p.to, p.d, p.sep)}${p.unit || ''}${p.sub ? `\n${p.sub}` : ''}`;

  const TICKS = 30;
  // Giá trị ở nhịp k/n: bám đường giảm tốc, lấy ngẫu nhiên trong khoảng của nhịp nên không lùi bước và không bao giờ là số tròn chục
  const easeAt = (q) => 0.08 * q + 0.92 * (1 - (1 - q) ** 3);
  function valueAt(p, k, n) {
    if (k < 0) return p.from;
    if (k >= n) return p.to;
    const m = 10 ** p.d;
    const [a, b] = [Math.round(p.from * m), Math.round(p.to * m)];
    if (a === b) return p.to;
    const e = (i) => easeAt(Math.min(1, i / n));
    const dir = b > a ? 1 : -1;
    const all = Math.abs(b - a);
    let step = Math.floor(all * (e(k) + (0.05 + 0.9 * rnd(k, 7)) * (e(k + 1) - e(k))));
    step = Math.max(1, Math.min(all - 1, step));
    if ((a + dir * step) % 10 === 0) step += step < all - 1 ? 1 : -1;
    const v = step <= 0 ? a : a + dir * step;
    return v / m;
  }
  // Số chạy từ 0,15 giây tới gần cuối clip rồi đứng lại cho người xem kịp đọc
  function clock(S) {
    const start = Math.min(0.15, S.dur * 0.05);
    const len = Math.max(0.2, S.outAt - start - Math.min(0.7, S.dur * 0.18));
    const n = Math.max(6, Math.round(len * TICKS));
    const q = Math.max(0, Math.min(1, (S.t - start) / len));
    return { n, k: S.t < start ? -1 : Math.floor(q * n + 1e-6), q, end: start + len, run: Math.floor(((S.t - start) / len) * n + 1e-6) };
  }
  // Bề rộng từng ký tự: mọi chữ số rộng bằng nhau nên số không giật khi chạy
  function cells(S, str, z) {
    const dw = Math.max(...'0123456789'.split('').map((c) => S.w(c, z)));
    let x = 0;
    const list = Array.from(str).map((ch) => { const w = /\d/.test(ch) ? dw : S.w(ch, z) * (ch === ' ' ? 0.7 : 1); const o = { ch, x: x + w / 2, w }; x += w; return o; });
    return { list, w: x };
  }
  function setup(S, down) {
    const p = parse(S.rows0a.join('\n'), down);
    const c = clock(S);
    const str = (k) => `${p.pre}${format(valueAt(p, k, c.n), p.d, p.sep)}${p.unit}`;
    const long = [p.from, p.to].map((v) => `${p.pre}${format(v, p.d, p.sep)}${p.unit}`).sort((a, b) => b.length - a.length)[0];
    const land = S.t - c.end;
    const pop = land > 0 ? 0.075 * Math.exp(-7 * land) * Math.cos(17 * land) : 0;
    // Mức đầy của vòng, cột nước: đi êm theo cùng đường cong, không giật theo số ngẫu nhiên
    const full = Math.max(100, Math.abs(p.from), Math.abs(p.to));
    const fill = Math.max(0, Math.min(1, (p.from + (p.to - p.from) * easeAt(c.q)) / full));
    return { p, ...c, fill, str, long, land, pop, up: p.to >= p.from, speed: c.k < 0 || c.k >= c.n ? 0 : 0.25 + 0.75 * (1 - c.q) ** 1.4 };
  }
  // Tâm số trượt êm khi thêm bớt chữ số
  function centered(S, N, z) {
    let sum = 0;
    for (let i = 0; i < 4; i++) sum += cells(S, N.str(Math.min(N.n, Math.max(-1, N.run - i))), z).w;
    return sum / 4;
  }
  const arrow = (S, x, y, r, up, col) => { const { c } = S; S.in(() => { S.at(x, y, up ? 1 : 1, up ? 0 : Math.PI); c.fillStyle = css(col); c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.95, r * 0.75); c.lineTo(-r * 0.95, r * 0.75); c.closePath(); c.lineJoin = 'round'; c.fill(); }); };

  const D = {
    countup(S) {
      const { c } = S;
      const N = setup(S, false);
      const z = Math.min(20, (84 / cells(S, N.long, 100).w) * 100);
      const now = cells(S, N.str(N.k), z);
      const w = centered(S, N, z);
      const p = out(S.p(0, 0.35));
      const y = N.p.sub ? -5 : -1;
      S.in(() => {
        S.at(0, y, (0.8 + 0.2 * back(S.p(0, 0.4))) * (1 + N.pop));
        S.alpha(p);
        const g = c.createLinearGradient(0, -z * 0.42, 0, z * 0.42);
        const lit = N.land > 0 ? Math.exp(-3.2 * N.land) : 0;
        g.addColorStop(0, css(mix(S.col, S.acc, lit * 0.6))); g.addColorStop(1, css(mix(S.col, S.acc, 0.38 + lit * 0.4)));
        // Vệt nhòe dọc theo hướng số chạy, nhạt dần khi số chậm lại
        if (N.speed > 0) for (let i = 3; i >= 1; i--) cells(S, N.str(N.k - i), z).list.forEach((o) => { if (/\d/.test(o.ch)) S.tx(o.ch, o.x - w / 2, (N.up ? -1 : 1) * i * z * 0.13 * N.speed, z, { col: S.acc, a: 0.2 * N.speed * (1 - i * 0.2) }); });
        c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = S.sh * 0.7; c.shadowOffsetY = S.sh * 0.2;
        now.list.forEach((o) => S.tx(o.ch, o.x - w / 2, 0, z, { fill: g }));
      });
      const by = y + z * 0.72;
      const bw = Math.min(64, Math.max(34, w * 0.8));
      S.in(() => { S.alpha(p); S.rr(-bw / 2, by, bw, 1.3, 0.65, css(S.col, 0.22)); S.rr(-bw / 2, by, bw * Math.max(0, N.q), 1.3, 0.65, S.acc); if (N.q > 0 && N.q < 1) S.dot(-bw / 2 + bw * N.q, by + 0.65, 1.5, S.acc); });
      if (N.p.sub) S.in(() => { const q = out(S.p(0.15, 0.4)); S.alpha(q); S.tx(N.p.sub, 0, by + 8 + (1 - q) * 4, 6.2, { max: 88 }); });
      if (N.land > 0) S.bits(20, N.end, S.acc, 44, 24);
    },
    countdown2(S) {
      const { c } = S;
      const N = setup(S, true);
      const z = Math.min(15, (72 / cells(S, N.long, 100).w) * 100);
      const now = cells(S, N.str(N.k), z);
      const gap = z * 0.13;
      const wide = (cs) => cs.w + gap * (cs.list.length - 1);
      let sum = 0;
      for (let i = 0; i < 4; i++) sum += wide(cells(S, N.str(Math.min(N.n, Math.max(-1, N.run - i))), z));
      const W0 = sum / 4;
      const h = z * 1.42;
      const y = N.p.sub ? 4 : 0;
      const p = S.p(0, 0.4);
      if (N.p.sub) S.in(() => { const q = out(S.p(0.05, 0.4)); S.alpha(q); const zz = S.fit(N.p.sub, 6, 74); const tw = S.w(N.p.sub, zz); S.tx(N.p.sub, 3, y - h * 0.5 - 8 - (1 - q) * 4, zz); arrow(S, 3 - tw / 2 - 5, y - h * 0.5 - 8 + (N.land < 0 ? Math.sin(S.t * 9) * 0.6 : 0), 2, N.up, S.acc); });
      S.in(() => {
        S.at(0, y, (0.85 + 0.15 * back(p)) * (1 + N.pop));
        S.alpha(out(p));
        const old = N.speed > 0 ? N.str(N.k - 1) : '';
        now.list.forEach((o, i) => {
          const x = o.x + gap * i - W0 / 2;
          if (!/\d/.test(o.ch)) { S.tx(o.ch, x, /[.,]/.test(o.ch) ? z * 0.1 : 0, z, { col: S.col }); return; }
          const w = o.w + gap * 0.55;
          S.card(x - w / 2, -h / 2, w, h, z * 0.17, '#171b24', 1.6);
          S.in(() => {
            c.beginPath(); c.roundRect(x - w / 2, -h / 2, w, h, z * 0.17); c.clip();
            const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, css(mix(S.acc, INK, 0.55))); g.addColorStop(0.5, css(mix(S.acc, INK, 0.72))); g.addColorStop(1, css(mix(S.acc, INK, 0.84))); c.fillStyle = g; c.fillRect(x - w / 2, -h / 2, w, h);
            // Chữ số cũ trôi khỏi ô, càng nhanh vệt càng dài
            const prev = old[old.length - (now.list.length - i)];
            if (prev && prev !== o.ch) for (const [d, a] of [[0.62, 0.2], [0.34, 0.3]]) { S.tx(prev, x, (N.up ? -1 : 1) * z * d * N.speed, z, { col: WHITE, a: a * N.speed }); S.tx(o.ch, x, (N.up ? 1 : -1) * z * d * N.speed, z, { col: WHITE, a: a * 0.6 * N.speed }); }
            S.tx(o.ch, x, 0, z, { col: WHITE });
            const s = c.createLinearGradient(0, -h / 2, 0, h / 2); s.addColorStop(0, 'rgba(0,0,0,.5)'); s.addColorStop(0.24, 'rgba(0,0,0,0)'); s.addColorStop(0.76, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = s; c.fillRect(x - w / 2, -h / 2, w, h);
          });
        });
        if (N.land > 0) S.in(() => { const e = Math.exp(-3 * N.land); S.alpha(e * 0.9); c.strokeStyle = css(S.acc); c.lineWidth = 0.7 * e + 0.1; const g = 3 + (1 - e) * 5; c.beginPath(); c.roundRect(-W0 / 2 - g, -h / 2 - g, W0 + g * 2, h + g * 2, z * 0.17 + g); c.stroke(); });
      });
    },
    // Chỉ có con số thật lớn, tăng hay giảm đều được
    percentonly(S) {
      const { c } = S;
      const N = setup(S, false);
      const z = Math.min(40, (84 / cells(S, N.long, 100).w) * 100);
      const w = centered(S, N, z);
      const y = N.p.sub ? -5 : 0;
      const lit = N.land > 0 ? Math.exp(-3.2 * N.land) : 0;
      S.in(() => {
        S.at(0, y, (0.8 + 0.2 * back(S.p(0, 0.4))) * (1 + N.pop));
        S.alpha(out(S.p(0, 0.3)));
        if (N.speed > 0) for (let i = 3; i >= 1; i--) cells(S, N.str(N.k - i), z).list.forEach((o) => { if (/\d/.test(o.ch)) S.tx(o.ch, o.x - w / 2, (N.up ? -1 : 1) * i * z * 0.1 * N.speed, z, { col: S.acc, a: 0.18 * N.speed * (1 - i * 0.2) }); });
        const g = c.createLinearGradient(0, -z * 0.4, 0, z * 0.4);
        g.addColorStop(0, css(mix(S.col, S.acc, lit * 0.5))); g.addColorStop(1, css(mix(S.col, S.acc, 0.3 + lit * 0.4)));
        c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = S.sh; c.shadowOffsetY = S.sh * 0.25;
        cells(S, N.str(N.k), z).list.forEach((o) => S.tx(o.ch, o.x - w / 2, 0, z, { fill: /[\d.,-]/.test(o.ch) ? g : css(S.acc) }));
      });
      if (N.p.sub) S.in(() => { const q = out(S.p(0.15, 0.4)); S.alpha(q); S.tx(N.p.sub, 0, y + z * 0.62 + 5, 6.2, { max: 88 }); });
    },
    percentring(S) {
      const { c } = S;
      const N = setup(S, false);
      const R = 29;
      const y = N.p.sub ? -5 : 0;
      const p = S.p(0, 0.4);
      const ring = (a0, a1, w, f) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, R, a0, a1); c.stroke(); };
      S.in(() => {
        S.at(0, y, (0.82 + 0.18 * back(p)) * (1 + N.pop * 0.6));
        S.alpha(out(p));
        S.dot(0, 0, R, css(INK, 0.42));
        ring(0, Math.PI * 2, 5.4, css(S.col, 0.16));
        const top = -Math.PI / 2;
        const end = top + Math.PI * 2 * N.fill;
        if (N.fill > 0.002) {
          // Gần đầy thì đầu và cuối vòng về cùng một màu, chỗ khép không lộ vệt nối
          const near = Math.max(0, (N.fill - 0.8) / 0.2);
          const tip = mix(S.acc, WHITE, 0.32);
          const g = c.createConicGradient(top - 0.2, 0, 0);
          g.addColorStop(0, css(mix(mix(S.acc, INK, 0.18), tip, near))); g.addColorStop(Math.max(0.05, Math.min(0.94, N.fill)), css(tip)); g.addColorStop(1, css(tip));
          S.in(() => { c.shadowColor = css(S.acc, 0.75); c.shadowBlur = S.sh * (0.8 + (N.land > 0 ? 2.4 * Math.exp(-3 * N.land) : 0)); ring(top, end, 5.4, g); });
          S.dot(Math.cos(end) * R, Math.sin(end) * R, 1.5, '#ffffff');
        }
        // Vạch chia nhỏ bên trong, sáng dần theo mức
        for (let i = 0; i < 40; i++) { const a = top + (i / 40) * Math.PI * 2; const lit = i / 40 < N.fill; c.strokeStyle = css(lit ? S.acc : S.col, lit ? 0.9 : 0.18); c.lineWidth = 0.5; c.lineCap = 'butt'; c.beginPath(); c.moveTo(Math.cos(a) * 23.6, Math.sin(a) * 23.6); c.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); c.stroke(); }
        const z = Math.min(14.5, (37 / cells(S, N.long, 100).w) * 100);
        const w = centered(S, N, z);
        c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = S.sh * 0.5;
        cells(S, N.str(N.k), z).list.forEach((o) => S.tx(o.ch, o.x - w / 2, 0, z));
      });
      if (N.p.sub) S.in(() => { const q = out(S.p(0.15, 0.4)); S.alpha(q); S.tx(N.p.sub, 0, y + R + 11 + (1 - q) * 4, 6.2, { max: 88 }); });
      if (N.land > 0 && N.up) S.bits(22, N.end, S.acc, 46, 20);
    },
    percenttank(S) {
      const { c } = S;
      const N = setup(S, true);
      const w = 62;
      const h = 34;
      const y = N.p.sub ? 5 : 0;
      const p = S.p(0, 0.4);
      if (N.p.sub) S.in(() => { const q = out(S.p(0.05, 0.4)); S.alpha(q); const zz = S.fit(N.p.sub, 6, 74); const tw = S.w(N.p.sub, zz); S.tx(N.p.sub, 3, y - h / 2 - 8 - (1 - q) * 4, zz); arrow(S, 3 - tw / 2 - 5, y - h / 2 - 8, 2, N.up, S.acc); });
      S.in(() => {
        S.at(0, y, (0.85 + 0.15 * back(p)) * (1 + N.pop * 0.7));
        S.alpha(out(p));
        S.card(-w / 2, -h / 2, w, h, 6, css(INK, 0.86), 2);
        S.rr(w / 2 + 1.2, -6, 2.6, 12, 1.3, css(S.col, 0.5));
        S.in(() => {
          c.beginPath(); c.roundRect(-w / 2 + 1.6, -h / 2 + 1.6, w - 3.2, h - 3.2, 4.6); c.clip();
          // Mặt nước nghiêng sóng nhẹ, sóng lớn khi số chạy nhanh
          const x1 = -w / 2 + (w + 3) * N.fill;
          for (const [off, a, ph] of [[1.6, 0.38, 1.7], [0, 1, 0]]) {
            const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, css(mix(S.acc, WHITE, 0.28), a)); g.addColorStop(1, css(mix(S.acc, INK, 0.22), a));
            c.fillStyle = g; c.beginPath(); c.moveTo(-w / 2, -h / 2);
            for (let i = 0; i <= 20; i++) c.lineTo(x1 + (N.fill > 0.004 ? off + Math.sin(i * 0.55 + S.t * 7 + ph) * (0.5 + 1.3 * N.speed) : -4), -h / 2 + (h * i) / 20);
            c.lineTo(-w / 2, h / 2); c.fill();
          }
          for (let i = 0; i < 9; i++) { const q = (S.t * (0.35 + rnd(i, 1) * 0.4) + rnd(i, 2)) % 1; const bx = -w / 2 + rnd(i, 3) * w * N.fill * 0.94; S.dot(bx, h / 2 - q * h, 0.4 + rnd(i, 4) * 0.7, css(WHITE, 0.3 * (1 - q))); }
        });
        c.strokeStyle = css(S.col, 0.55); c.lineWidth = 0.8; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 6); c.stroke();
        const z = Math.min(19, (50 / cells(S, N.long, 100).w) * 100);
        const cw = centered(S, N, z);
        c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = S.sh * 0.8;
        cells(S, N.str(N.k), z).list.forEach((o) => S.tx(o.ch, o.x - cw / 2, 0, z, { col: WHITE }));
      });
    }
  };
  D.numberonly = D.percentonly;
  const TEMPLATES = Scenes.add([
    ['countup', 'Số chạy tăng dần', 'Montserrat', '#22d3a6', '0 → 1.258.370đ\nDoanh thu tháng này', 96, 50, 1],
    ['countdown2', 'Số chạy giảm dần', 'Montserrat', '#ff5a5f', '2.490.000 → 0đ\nChi phí phát sinh', 96, 52, 1],
    ['numberonly', 'Chỉ con số', 'Montserrat', '#ffd166', '0 → 1.258.370', 88, 34, 1],
    ['percentonly', 'Chỉ số phần trăm', 'Montserrat', '#a3e635', '0 → 100%', 88, 44, 1],
    ['percentring', 'Phần trăm tăng dần', 'Montserrat', '#38bdf8', '0 → 100%\nTiến độ hoàn thành', 72, 84, 1],
    ['percenttank', 'Phần trăm giảm dần', 'Montserrat', '#f59e0b', '100 → 0%\nSố lượng còn lại', 72, 60, 1]
  ], D);
  TEMPLATES.forEach((t) => { t.group = 'Số nhảy'; t.count = /countup|ring|only/.test(t.id) ? 'up' : 'down'; });
  if (!Motion.GROUPS.includes('Số nhảy')) Motion.GROUPS.unshift('Số nhảy');
  return { TEMPLATES, parse, compose, read, format, valueAt };
});
