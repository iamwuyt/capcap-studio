/* FrameLab Studio - Vẽ các lớp quanh người nói: gói chữ, thẻ bình luận, khung kênh, ảnh quay quanh, viền, vạch chia và mặt nạ. Khung xem trước và bản xuất gọi chung một hàm */
(function (root) {
  const Core = root.FrameLabLopCore;
  const CaptionAss = root.FrameLabCaptionAss;
  const { lim } = Core;
  let ctx = null;

  // ===== ẢNH DÙNG TRONG LỚP VẼ =====
  const pics = new Map();
  function img(file) {
    if (!file || !ctx) return null;
    let p = pics.get(file);
    if (!p) {
      const el = new Image();
      p = { el, ok: false };
      p.wait = new Promise((done) => {
        el.onload = () => { p.ok = true; done(); if (ctx.repaint) ctx.repaint(); };
        el.onerror = () => { p.bad = true; done(); };
      });
      el.src = ctx.fileUrl(file);
      if (pics.size > 120) pics.clear();
      pics.set(file, p);
    }
    return p.ok ? p.el : null;
  }
  const filesOf = (c) => (c.art ? [c.art.logoPath, c.art.avatarPath, ...(c.art.images || []).map((m) => m.filePath)].filter(Boolean) : []);
  async function load(clips) {
    const files = [...new Set(clips.flatMap(filesOf))];
    files.forEach(img);
    await Promise.all(files.map((f) => (pics.get(f) || {}).wait));
    const lost = files.find((f) => (pics.get(f) || {}).bad);
    if (lost) throw new Error(`Không mở được ảnh ${lost.split(/[\\/]/).pop()}`);
  }

  // ===== CHỮ =====
  const fontOf = (c, size) => `${c.italic ? 'italic ' : ''}400 ${size}px '${CaptionAss.fontInfo(c.fontFamily).face}', 'Segoe UI', sans-serif`;
  function wrap(x, text, max) {
    const out = [];
    for (const row of String(text || '').split('\n')) {
      let line = '';
      for (const w of row.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${w}` : w;
        if (line && x.measureText(next).width > max) { out.push(line); line = w; } else line = next;
      }
      out.push(line);
    }
    return out;
  }
  const clean = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const lightOf = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
  const dark = '#14141a';

  // Bộ kiểu tiêu đề. draw(x, dòng, tham số): gốc tọa độ ở giữa khối chữ, e là cỡ chữ
  const each = (o, fn) => o.lines.forEach((t, i) => fn(t, (i - (o.lines.length - 1) / 2) * o.step, i));
  const stroke = (x, o, w, color, dx = 0, dy = 0) => { x.lineWidth = w; x.strokeStyle = color; each(o, (t, y) => x.strokeText(t, dx, y + dy)); };
  const fill = (x, o, color, dx = 0, dy = 0) => { x.fillStyle = color; each(o, (t, y) => x.fillText(t, dx, y + dy)); };
  const soft = (x, o, color, blur, dy = 0) => { x.shadowColor = color; x.shadowBlur = blur * o.K; x.shadowOffsetY = dy * o.K; };
  const flat = (x) => { x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0; x.shadowOffsetX = 0; };
  const rowBox = (x, o, pad, grow = 0) => o.lines.map((t, i) => { const w = x.measureText(t || ' ').width + pad * 2; const h = o.e * (1.24 + grow); return { x: -w / 2, y: (i - (o.lines.length - 1) / 2) * o.step - h / 2, w, h }; });
  const PACK = [
    { id: 'nhan-dan', name: 'Nhãn dán', font: 'Paytone One', color: '#ff3b5c', color2: '#ffffff', rot: -4, size: 46, sample: 'Mẹo hay', draw(x, o) {
      soft(x, o, 'rgba(0,0,0,0.42)', o.e * 0.16, o.e * 0.07); stroke(x, o, o.e * 0.42, o.b); flat(x); stroke(x, o, o.e * 0.42, o.b); fill(x, o, o.a);
    } },
    { id: 'hai-vien', name: 'Hai lớp viền', font: 'Anton', color: '#ffe14d', color2: '#ff5a1f', size: 50, sample: 'Đừng bỏ lỡ', draw(x, o) {
      soft(x, o, 'rgba(0,0,0,0.5)', o.e * 0.12, o.e * 0.08); stroke(x, o, o.e * 0.5, dark); flat(x); stroke(x, o, o.e * 0.36, o.b); stroke(x, o, o.e * 0.16, dark); fill(x, o, o.a);
    } },
    { id: 'khoi', name: 'Chữ khối', font: 'Sigmar One', color: '#ffffff', color2: '#7c3aed', rot: -3, size: 42, sample: 'Quá đã', draw(x, o) {
      const n = Math.max(4, Math.round(o.e * 0.2));
      for (let i = n; i > 0; i--) { stroke(x, o, o.e * 0.12, shade(o.b, -0.45), i * 0.7, i); }
      stroke(x, o, o.e * 0.12, o.b); fill(x, o, o.a);
    } },
    { id: 'bang-giay', name: 'Băng giấy', font: 'Be Vietnam Pro', color: '#16161c', color2: '#ffe066', rot: -2, size: 38, sample: 'Ghi nhớ nhé', draw(x, o) {
      soft(x, o, 'rgba(0,0,0,0.35)', o.e * 0.2, o.e * 0.08);
      x.fillStyle = o.b;
      rowBox(x, o, o.e * 0.36, 0.12).forEach((r, i) => {
        const j = o.e * 0.08;
        x.beginPath(); x.moveTo(r.x, r.y + (i % 2 ? j : 0)); x.lineTo(r.x + r.w, r.y + (i % 2 ? 0 : j)); x.lineTo(r.x + r.w - j, r.y + r.h - (i % 2 ? j : 0)); x.lineTo(r.x + j, r.y + r.h); x.closePath(); x.fill();
      });
      flat(x); x.lineWidth = o.e * 0.035; x.strokeStyle = o.a; each(o, (t, y) => x.strokeText(t, 0, y)); fill(x, o, o.a);
    } },
    { id: 'vien-thuoc', name: 'Nền bo tròn', font: 'Montserrat', color: '#ffffff', color2: '#0ea5e9', size: 34, sample: 'Bước 1', draw(x, o) {
      soft(x, o, 'rgba(0,0,0,0.35)', o.e * 0.3, o.e * 0.1);
      rowBox(x, o, o.e * 0.55, 0.26).forEach((r) => { const g = x.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, shade(o.b, 0.22)); g.addColorStop(1, o.b); x.fillStyle = g; x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, r.h / 2); x.fill(); });
      flat(x); x.lineWidth = o.e * 0.03; x.strokeStyle = o.a; each(o, (t, y) => x.strokeText(t, 0, y)); fill(x, o, o.a);
    } },
    { id: 'bong-thoai', name: 'Bóng thoại', font: 'Nunito', color: '#17171f', color2: '#ffffff', size: 34, sample: 'Thật không?', draw(x, o) {
      const l = rowBox(x, o, o.e * 0.6, 0.3);
      const [w, y0] = [Math.max(...l.map((r) => r.w)), l[0].y - o.e * 0.12];
      const h = l[l.length - 1].y + l[l.length - 1].h + o.e * 0.12 - y0;
      soft(x, o, 'rgba(0,0,0,0.35)', o.e * 0.35, o.e * 0.12);
      x.fillStyle = o.b;
      x.beginPath(); x.roundRect(-w / 2, y0, w, h, Math.min(h / 2, o.e * 0.7)); x.moveTo(-w * 0.28, y0 + h - 1); x.quadraticCurveTo(-w * 0.27, y0 + h + o.e * 0.42, -w * 0.36, y0 + h + o.e * 0.55); x.quadraticCurveTo(-w * 0.18, y0 + h + o.e * 0.42, -w * 0.12, y0 + h - 1); x.closePath(); x.fill();
      flat(x); x.lineWidth = o.e * 0.045; x.strokeStyle = o.a; each(o, (t, y) => x.strokeText(t, 0, y)); fill(x, o, o.a);
    } },
    { id: 'phat-sang', name: 'Đèn neon', font: 'Pacifico', color: '#ff4fd8', color2: '#ffffff', size: 46, sample: 'Tối nay', draw(x, o) {
      for (const [b, a] of [[1.1, 0.9], [0.55, 1], [0.22, 1]]) { soft(x, o, o.a, o.e * b); x.globalAlpha = o.alpha * a; stroke(x, o, o.e * 0.1, o.a); }
      x.globalAlpha = o.alpha; soft(x, o, o.a, o.e * 0.16); stroke(x, o, o.e * 0.055, o.b); flat(x); fill(x, o, shade(o.a, 0.86));
    } },
    { id: 'hao-quang', name: 'Hào quang', font: 'Playfair Display', color: '#fff3c4', color2: '#ffb300', size: 46, sample: 'Khoảnh khắc', draw(x, o) {
      soft(x, o, o.b, o.e * 0.9); fill(x, o, o.a); soft(x, o, o.b, o.e * 0.4); fill(x, o, o.a); flat(x);
      const g = x.createLinearGradient(0, -o.h / 2, 0, o.h / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, o.a); fill(x, o, g);
    } },
    { id: 'chuyen-mau', name: 'Chuyển màu', font: 'Lexend', color: '#00e0ff', color2: '#b14bff', size: 46, sample: 'Mới ra mắt', draw(x, o) {
      soft(x, o, 'rgba(0,0,0,0.45)', o.e * 0.2, o.e * 0.08); stroke(x, o, o.e * 0.22, '#ffffff'); flat(x);
      const g = x.createLinearGradient(-o.w / 2, 0, o.w / 2, 0); g.addColorStop(0, o.a); g.addColorStop(1, o.b); fill(x, o, g);
    } }
  ];
  const REPLY = { id: 'tra-loi', name: 'Trả lời bình luận', font: 'Be Vietnam Pro', color: '#17171f', color2: '#ffffff', size: 26, sample: 'Làm sao để bắt đầu vậy ạ?' };
  const packOf = (id) => PACK.find((p) => p.id === id) || (id === REPLY.id ? REPLY : null);

  const popOf = (c, t) => { if (!c.art.pop) return 1; const p = Math.max(0, Math.min(1, t / 0.32)); return 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2; };
  function place(x, c, t, W, H) {
    const st = { x: W / 2 + (Number(c.posX) || 0), y: (H * (Number(c.yPos) || 50)) / 100 + (Number(c.posY) || 0), k: (Number(c.scale ?? 100) / 100), rot: Number(c.rotation) || 0, alpha: c.blendEnabled === false ? 1 : lim(c.opacity, 0, 100, 100) / 100 };
    x.translate(st.x, st.y);
    x.rotate((st.rot * Math.PI) / 180);
    const p = Math.max(0.001, popOf(c, t));
    x.scale(st.k * p, st.k * p);
    if (c.art.pop) st.alpha *= Math.min(1, t / 0.12);
    x.globalAlpha = st.alpha;
    return st;
  }
  function title(x, c, t, W, H, K) {
    const p = packOf(c.art.style) || PACK[0];
    x.save();
    const st = place(x, c, t, W, H);
    const e = Number(c.fontSize) || p.size;
    x.font = fontOf(c, e);
    if ('letterSpacing' in x) x.letterSpacing = `${Number(c.letterSpacing) || 0}px`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.miterLimit = 2;
    const lines = wrap(x, CaptionAss.displayTextOf(c), (W * lim(c.wrapWidth, 10, 100, 86)) / 100);
    const step = e * 1.32 + (Number(c.lineHeight) || 0);
    const w = Math.max(e, ...lines.map((l) => x.measureText(l).width));
    const h = step * lines.length;
    p.draw(x, { lines, step, e, w, h, K: K * st.k, alpha: st.alpha, a: clean(c.color, p.color), b: clean(c.art.color2, p.color2) });
    x.restore();
    return { cx: st.x, cy: st.y, w: (w + e) * st.k, h: (h + e * 0.5) * st.k, rotDeg: st.rot };
  }
  function face(x, file, name, cx, cy, r, color) {
    x.save();
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath();
    x.fillStyle = color; x.fill(); x.clip();
    const el = img(file);
    if (el) { const k = Math.max((r * 2) / el.naturalWidth, (r * 2) / el.naturalHeight); x.imageSmoothingQuality = 'high'; x.drawImage(el, cx - (el.naturalWidth * k) / 2, cy - (el.naturalHeight * k) / 2, el.naturalWidth * k, el.naturalHeight * k); } else {
      x.fillStyle = lightOf(clean(color, '#888888')) > 0.6 ? dark : '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(name || '?').replace(/^@/, '').trim().charAt(0).toUpperCase(), cx, cy + r * 0.06);
    }
    x.restore();
  }
  // Thẻ trả lời bình luận: ảnh đại diện, tên, câu hỏi
  function reply(x, c, t, W, H, K) {
    x.save();
    const st = place(x, c, t, W, H);
    const e = Number(c.fontSize) || REPLY.size;
    const bg = clean(c.art.color2, '#ffffff');
    const ink = clean(c.color, dark);
    const r = e * 0.95;
    const pad = e * 0.7;
    x.textBaseline = 'middle'; x.textAlign = 'left';
    const max = (W * lim(c.wrapWidth, 30, 100, 78)) / 100 - r * 2 - pad * 3;
    x.font = fontOf(c, e);
    const lines = wrap(x, CaptionAss.displayTextOf(c), Math.max(e * 4, max));
    const small = e * 0.66;
    x.font = fontOf(c, small);
    const head = `Trả lời ${c.art.name || 'bạn xem'}`;
    const headW = x.measureText(head).width;
    x.font = fontOf(c, e);
    const step = e * 1.3;
    const w = Math.max(headW, ...lines.map((l) => x.measureText(l).width)) + r * 2 + pad * 3;
    const h = Math.max(r * 2, small * 1.5 + step * lines.length) + pad * 1.6;
    soft(x, { K: K * st.k }, 'rgba(0,0,0,0.32)', e * 0.6, e * 0.18);
    x.fillStyle = bg;
    x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, e * 0.62);
    x.moveTo(-w / 2 + e * 1.1, h / 2 - 1); x.lineTo(-w / 2 + e * 0.9, h / 2 + e * 0.62); x.lineTo(-w / 2 + e * 2, h / 2 - 1); x.closePath(); x.fill();
    flat(x);
    x.font = fontOf(c, r * 1.05);
    face(x, c.art.avatarPath, c.art.name, -w / 2 + pad + r, -h / 2 + pad * 0.8 + r, r, clean(c.art.color3, '#ff7a59'));
    const left = -w / 2 + pad * 2 + r * 2;
    const top = -(small * 1.5 + step * lines.length) / 2;
    x.font = fontOf(c, small); x.globalAlpha = st.alpha * 0.58; x.fillStyle = ink; x.fillText(head, left, top + small * 0.72);
    x.globalAlpha = st.alpha; x.font = fontOf(c, e); x.lineWidth = e * 0.028; x.strokeStyle = ink; x.lineJoin = 'round';
    lines.forEach((l, i) => { const y = top + small * 1.5 + step * (i + 0.5); x.strokeText(l, left, y); x.fillText(l, left, y); });
    x.restore();
    return { cx: st.x, cy: st.y, w: w * st.k, h: (h + e) * st.k, rotDeg: st.rot };
  }

  // ===== KHUNG KÊNH =====
  // zone: phần khung che, chữ phải né: [[từ, đến]] theo bề cao
  const FRAMES = [
    { id: 'thanh', name: 'Thanh đầu', zone: [[0, 0.115]] },
    { id: 'vien', name: 'Viền quanh', zone: [[0, 0.085], [0.975, 1]] },
    { id: 'goc', name: 'Góc nhỏ', zone: [[0, 0.09]] },
    { id: 'tin', name: 'Dải dưới', zone: [[0.885, 1]] }
  ];
  function frame(x, c, t, W, H, K) {
    const a = c.art;
    const u = Math.min(W, H) / 100;
    const color = clean(a.color, '#ff3b5c');
    const on = lightOf(color) > 0.62 ? dark : '#ffffff';
    const name = c.text || '';
    const sub = a.sub || '';
    const say = (s, size, px, py, ink, alpha = 1, bold = 0.03) => { x.font = fontOf(c, size); x.fillStyle = x.strokeStyle = ink; x.globalAlpha = alpha; if (bold) { x.lineJoin = 'round'; x.lineWidth = size * bold; x.strokeText(s, px, py); } x.fillText(s, px, py); x.globalAlpha = 1; };
    const wide = (s, size) => { x.font = fontOf(c, size); return x.measureText(s).width; };
    const cut = (s, size, max) => { let q = s; while (q.length > 1 && wide(q === s ? q : `${q}…`, size) > max) q = q.slice(0, -1); return q === s ? s : `${q.trim()}…`; };
    x.save();
    x.textBaseline = 'middle';
    if (c.part === 'chay') {
      const p = Math.max(0, Math.min(1, t / Math.max(0.1, c.duration)));
      const th = u * (a.style === 'vien' ? 2 : 1.3);
      const y = a.style === 'goc' ? 0 : a.style === 'tin' ? H * 0.885 - th : H - th;
      x.globalAlpha = 0.35; x.fillStyle = '#ffffff'; x.fillRect(0, y, W, th);
      x.globalAlpha = 1; x.fillStyle = a.style === 'vien' ? '#ffffff' : color; x.fillRect(0, y, W * p, th);
      x.restore();
      return null;
    }
    if (a.style === 'vien') {
      const b = u * 2;
      const th = H * 0.075;
      x.fillStyle = color;
      x.beginPath(); x.rect(0, 0, W, H); x.roundRect(b, th, W - b * 2, H - th - b, u * 4); x.fill('evenodd');
      const s = th * 0.4;
      const room = W - b * 4 - (a.logoPath ? th * 0.68 + u * 2 : 0);
      const both = `${name} · ${sub}`;
      const label = sub && wide(both, s) <= room ? both : cut(name, s, room);
      const w = wide(label, s);
      const r = th * 0.34;
      const x0 = (W - w - (a.logoPath ? r * 2 + u * 2 : 0)) / 2;
      if (a.logoPath) { x.font = fontOf(c, r); face(x, a.logoPath, name, x0 + r, th * 0.5, r, '#ffffff'); }
      x.textAlign = 'left'; say(label, s, x0 + (a.logoPath ? r * 2 + u * 2 : 0), th * 0.52, on);
    } else if (a.style === 'tin') {
      const y = H * 0.885;
      const h = H - y;
      const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, shade(color, -0.12)); g.addColorStop(1, shade(color, -0.5));
      x.fillStyle = g; x.fillRect(0, y, W, h);
      const r = Math.min(h * 0.32, u * 5.6);
      x.font = fontOf(c, r);
      face(x, a.logoPath, name, u * 4 + r, y + h * 0.44, r, '#ffffff');
      const left = u * 7 + r * 2;
      x.textAlign = 'left';
      say(cut(name, u * 5, W - left - u * 4), u * 5, left, y + h * (sub ? 0.32 : 0.44), '#ffffff');
      if (sub) say(cut(sub, u * 3.3, W - left - u * 4), u * 3.3, left, y + h * 0.6, '#ffffff', 0.82, 0);
    } else if (a.style === 'goc') {
      const r = u * 4.4;
      const s = u * 3.7;
      const label = cut(name, s, W * 0.5);
      const w = wide(label, s) + r * 2 + u * 5;
      const [x0, y0] = [W - w - u * 4, u * 5];
      soft(x, { K }, 'rgba(0,0,0,0.4)', u * 2, u * 0.6);
      x.fillStyle = 'rgba(16,16,22,0.72)'; x.beginPath(); x.roundRect(x0, y0, w, r * 2, r); x.fill(); flat(x);
      x.font = fontOf(c, r);
      face(x, a.logoPath, name, x0 + r, y0 + r, r * 0.84, color);
      x.textAlign = 'left'; say(label, s, x0 + r * 2 + u * 1.6, y0 + r + s * 0.05, '#ffffff');
    } else {
      const h = H * 0.115;
      const g = x.createLinearGradient(0, 0, 0, h * 1.35); g.addColorStop(0, 'rgba(0,0,0,0.72)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, h * 1.35);
      const r = Math.min(h * 0.3, u * 6);
      x.strokeStyle = color; x.lineWidth = r * 0.16; x.beginPath(); x.arc(u * 5 + r, h * 0.52, r * 1.1, 0, Math.PI * 2); x.stroke();
      x.font = fontOf(c, r);
      face(x, a.logoPath, name, u * 5 + r, h * 0.52, r, color);
      const left = u * 8.5 + r * 2;
      x.textAlign = 'left';
      say(cut(name, u * 5, W - left - u * 5), u * 5, left, h * (sub ? 0.4 : 0.52), '#ffffff');
      if (sub) say(cut(sub, u * 3.4, W - left - u * 5), u * 3.4, left, h * 0.68, '#ffffff', 0.85, 0);
    }
    x.restore();
    return null;
  }

  // ===== ẢNH QUAY QUANH =====
  function orbit(x, c, t, W, H, K) {
    const a = c.art;
    const list = a.images || [];
    const st = { x: W / 2 + (Number(c.posX) || 0), y: (H * (Number(c.yPos) || 45)) / 100 + (Number(c.posY) || 0), k: Number(c.scale ?? 100) / 100 };
    const n = Math.max(1, Math.min(12, Number(a.count) || list.length || 1));
    const size = (Math.min(W, H) * lim(a.size, 5, 60, 22)) / 100;
    const show = Math.min(1, t / 0.35, Math.max(0, c.duration - t) / 0.25);
    const spots = Array.from({ length: n }, (_, i) => ({ i, ...Core.orbitAt(a, i, n, t) })).sort((p, q) => p.z - q.z);
    x.save();
    x.translate(st.x, st.y);
    x.rotate(((Number(c.rotation) || 0) * Math.PI) / 180);
    x.scale(st.k, st.k);
    x.imageSmoothingQuality = 'high';
    for (const s of spots) {
      if (c.half && (s.z < 0 ? -1 : 1) !== c.half) continue;
      const el = list.length ? img(list[s.i % list.length].filePath) : null;
      if (!el) continue;
      const k = (size * s.k) / Math.max(el.naturalWidth, el.naturalHeight);
      const [w, h] = [el.naturalWidth * k, el.naturalHeight * k];
      x.save();
      x.globalAlpha = Math.max(0, show) * (lim(c.opacity, 0, 100, 100) / 100);
      x.translate(s.x * W * show, s.y * W * show);
      const r = Math.min(w, h) * (lim(a.round, 0, 50, 14) / 100);
      if (a.round !== 0) { soft(x, { K: K * st.k }, 'rgba(0,0,0,0.38)', size * 0.12, size * 0.04); x.fillStyle = '#000'; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, r); x.fill(); flat(x); x.clip(); }
      x.drawImage(el, -w / 2, -h / 2, w, h);
      if (s.z < 0) { x.globalAlpha *= -s.z * 0.28; x.fillStyle = '#000'; if (a.round !== 0) x.fillRect(-w / 2, -h / 2, w, h); }
      x.restore();
    }
    x.restore();
    const R = (W * lim(a.radius, 10, 90, 38)) / 100;
    return { cx: st.x, cy: st.y, w: (R * 2 + size) * st.k, h: (R * 2 * (lim(a.tilt, 0, 80, 22) / 100) + size) * st.k, rotDeg: Number(c.rotation) || 0 };
  }

  // ===== MẶT NẠ, VIỀN, VẠCH CHIA =====
  const mapTime = (...a) => root.FrameLabMotionFx.mapSpeedRampTime(...a);
  function rectOf(c, t, W, H) {
    const m = ctx.state.mediaLibrary.find((q) => q.id === c.mediaId) || {};
    const k = root.FrameLabMotionFx.evaluateKeyframes(c, Math.max(0, t));
    const [kx, ky] = root.FrameLabMotionFx.stretchOf(c);
    const [mw, mh] = [m.width || 1080, m.height || 1920];
    const fit = Math.min(W / mw, H / mh) * ((k.scale || 100) / 100);
    return { cx: W / 2 + (Number(k.posX) || 0), cy: H / 2 + (Number(k.posY) || 0), w: mw * fit * kx, h: mh * fit * ky, W, H };
  }
  const mirror = (x, c, w, h) => { x.translate(c.flipH ? w : 0, c.flipV ? h : 0); x.scale(c.flipH ? -1 : 1, c.flipV ? -1 : 1); };
  function drawMask(x, c, t, w, h, W, H) {
    x.save();
    if (c.cutMask.kind === 'wipe') mirror(x, c, w, h);
    Core.paintMask(x, c.cutMask, Core.maskTime(c, t, mapTime), t, w, h, rectOf(c, t, W, H));
    x.restore();
  }
  let pad = null;
  // Gọt lớp vừa vẽ trên khung riêng; target đang đứng ở tâm hình, đã xoay và lật
  function cut(target, c, t, w, h, W, H, q) {
    if (!Core.hasMask(c)) return;
    const k = Math.min(1, 1600 / Math.max(w, h)) * Math.max(0.25, q || 1);
    const [mw, mh] = [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))];
    if (!pad) pad = document.createElement('canvas');
    if (pad.width !== mw || pad.height !== mh) { pad.width = mw; pad.height = mh; }
    const x = pad.getContext('2d');
    x.clearRect(0, 0, mw, mh);
    drawMask(x, c, t, mw, mh, W, H);
    target.save();
    target.filter = 'none';
    target.globalAlpha = 1;
    target.globalCompositeOperation = 'destination-in';
    target.drawImage(pad, -w / 2, -h / 2, w, h);
    target.restore();
  }
  function ring(x, c, t, W, H) {
    const o = c.of;
    const l = o.cutMask.line;
    const r = rectOf(o, t, W, H);
    x.save();
    x.globalAlpha = lim(root.FrameLabMotionFx.evaluateKeyframes(o, t).opacity, 0, 100, 100) / 100;
    x.translate(r.cx, r.cy);
    x.rotate(((Number(o.rotation) || 0) * Math.PI) / 180);
    x.scale(o.flipH ? -1 : 1, o.flipV ? -1 : 1);
    x.translate(-r.w / 2, -r.h / 2);
    Core.traceMask(x, o.cutMask, Core.maskTime(o, t, mapTime), r.w, r.h);
    x.lineWidth = (lim(l.w, 0, 40, 6) / 540) * Math.min(W, H);
    x.strokeStyle = clean(l.color, '#ffffff');
    x.lineJoin = 'round';
    if (l.w > 0) x.stroke();
    x.restore();
    return null;
  }
  function divider(x, c, t, W, H, K) {
    const m = c.of.cutMask;
    const doc = m.dir === 'doc';
    const v = Core.wipeAt(m, t);
    const at = v * (doc ? H : W);
    const u = Math.min(W, H) / 540;
    const color = clean(m.line.color, '#ffffff');
    x.save();
    if (m.line.names) {
      x.font = fontOf(c, 21 * u); x.textBaseline = 'middle'; x.textAlign = 'left';
      m.line.names.slice(0, 2).forEach((s, i) => {
        if (!s) return;
        const w = x.measureText(s).width + 26 * u;
        const [px, py] = doc ? [W / 2 - w / 2, i ? H * 0.82 : H * 0.14] : [i ? W - w - 20 * u : 20 * u, H * 0.14];
        x.save();
        x.beginPath();
        if (doc) x.rect(0, i ? at : 0, W, i ? H - at : at); else x.rect(i ? at : 0, 0, i ? W - at : at, H);
        x.clip();
        x.fillStyle = 'rgba(12,12,18,0.62)'; x.beginPath(); x.roundRect(px, py, w, 38 * u, 19 * u); x.fill();
        x.fillStyle = '#ffffff'; x.fillText(s, px + 13 * u, py + 20 * u);
        x.restore();
      });
    }
    if (m.line.w > 0 && v > 0.002 && v < 0.998) {
      const w = m.line.w * u;
      soft(x, { K }, 'rgba(0,0,0,0.45)', 8 * u);
      x.fillStyle = color;
      if (doc) x.fillRect(0, at - w / 2, W, w); else x.fillRect(at - w / 2, 0, w, H);
      const [cx, cy] = doc ? [W / 2, at] : [at, H / 2];
      x.beginPath(); x.arc(cx, cy, 21 * u, 0, Math.PI * 2); x.fill(); flat(x);
      x.strokeStyle = lightOf(color) > 0.6 ? dark : '#ffffff'; x.lineWidth = 3 * u; x.lineCap = x.lineJoin = 'round';
      x.translate(cx, cy); if (doc) x.rotate(Math.PI / 2);
      for (const d of [-1, 1]) { x.beginPath(); x.moveTo(d * 6 * u, -6 * u); x.lineTo(d * 12 * u, 0); x.lineTo(d * 6 * u, 6 * u); x.stroke(); }
    }
    x.restore();
    return null;
  }

  const KINDS = { title, reply, frame, orbit, ring, divider };
  // Trả khung bao để chọn, kéo trên khung xem trước; khung kênh và viền thì không
  function draw(x, c, t, W, H, K = 1) {
    const fn = KINDS[c.art.kind];
    const box = fn ? fn(x, c, t, W, H, K) : null;
    return box && { clipId: c.own || c.id, ...box };
  }
  // Từ giây t trở đi hình không đổi nữa
  function still(c, t) {
    const a = c.art;
    if (a.kind === 'orbit') return false;
    if (a.kind === 'frame') return c.part !== 'chay';
    if (a.kind === 'divider') return Core.isStillMask(c.of.cutMask);
    if (a.kind === 'ring') return !(c.of.keyframes || []).length && Core.isStillMask(c.of.cutMask);
    return !a.pop || t >= 0.34;
  }
  const mediaKey = (c) => { const m = ctx.state.mediaLibrary.find((q) => q.id === c.mediaId) || {}; return [m.width, m.height]; };
  const stamp = (c) => [c.art, c.part || '', c.half || 0, c.letterSpacing, c.lineHeight, c.of ? [c.of.cutMask, c.of.keyframes, c.of.posX, c.of.posY, c.of.scale, c.of.rotation, c.of.flipH, c.of.flipV, c.of.opacity, c.of.trimStart, c.of.speed, c.of.speedRamp, c.of.stretchX, c.of.stretchY, c.of.uniformScale, mediaKey(c.of)] : 0];

  // Trước khi xuất: mặt nạ của từng clip thành tệp, có sẵn trong bộ nhớ đệm thì dùng lại
  async function bakeMasks(job, note = () => {}, aborted = () => false) {
    const { api } = ctx;
    const [W, H] = [job.previewWidth, job.previewHeight];
    const all = [...(job.videoClips || []), ...(job.overlayClips || [])].filter(Core.hasMask);
    if (!all.length) return;
    const made = new Map();
    for (const [n, c] of all.entries()) {
      note(n, all.length, 'mặt nạ');
      const top = { ...rectOf(c, 0, W, H) };
      const big = Math.max(...(c.keyframes && c.keyframes.length ? c.keyframes.map((k) => Number(k.scale) || 100) : [Number(c.scale) || 100])) / (Number((c.keyframes && c.keyframes[0] ? c.keyframes[0] : c).scale) || 100);
      const k = Math.min((job.width / W) * big, 1920 / Math.max(top.w, top.h));
      const [w, h] = [Math.max(2, Math.round(top.w * k)), Math.max(2, Math.round(top.h * k))];
      const quiet = Core.isStillMask(c.cutMask) && !(c.cutMask.kind === 'wipe' && (c.keyframes || []).length);
      const { line, ...m } = c.cutMask;
      const key = JSON.stringify(['matna', 1, w, h, W, H, job.fps, m, quiet ? 0 : [c.duration, c.trimStart, c.speed, c.speedRamp], m.kind === 'wipe' ? [c.keyframes, c.posX, c.posY, c.scale, c.flipH, c.flipV, mediaKey(c)] : 0]);
      const begun = await api.motionBegin({ key, fps: job.fps });
      if (!begun.cached) {
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const x = cv.getContext('2d');
        try {
          const total = quiet ? 1 : Math.max(1, Math.ceil(c.duration * job.fps - 1e-6));
          for (let f = 0; f < total; f++) {
            if (aborted()) throw new Error('Đã hủy xuất');
            x.clearRect(0, 0, w, h);
            drawMask(x, c, f / job.fps + (Number(c.t0) || 0), w, h, W, H);
            const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
            if (!(await api.motionFrame(begun.id, new Uint8Array(await blob.arrayBuffer()), 1))) throw new Error('Không dựng được mặt nạ');
          }
          const res = await api.motionEnd(begun.id);
          if (!res.ok) throw new Error(res.error);
          begun.filePath = res.filePath;
        } catch (err) { await api.motionEnd(begun.id, true).catch(() => {}); throw err; }
      }
      made.set(c, begun.filePath);
    }
    for (const k of ['videoClips', 'overlayClips']) job[k] = job[k].map((c) => (made.has(c) ? { ...c, maskFile: made.get(c) } : c));
  }

  // Khung chọn của clip có mặt nạ hình tròn, chữ nhật: ôm đúng phần nhìn thấy
  function hitBox(c, t, W, H) {
    if (!Core.hasMask(c) || c.cutMask.invert || c.cutMask.kind === 'wipe') return null;
    const r = rectOf(c, t, W, H);
    const m = c.cutMask;
    const b = Core.maskBox(m);
    const k = Core.maskAt(m, Core.maskTime(c, t, mapTime));
    const [dx, dy] = [(b.x + b.w / 2 + k.x - 0.5) * r.w * (c.flipH ? -1 : 1), (b.y + b.h / 2 + k.y - 0.5) * r.h * (c.flipV ? -1 : 1)];
    const a = ((Number(c.rotation) || 0) * Math.PI) / 180;
    return { clipId: c.id, cx: r.cx + dx * Math.cos(a) - dy * Math.sin(a), cy: r.cy + dx * Math.sin(a) + dy * Math.cos(a), w: b.w * r.w * k.s, h: b.h * r.h * k.s, rotDeg: Number(c.rotation) || 0 };
  }
  // Kéo góc để phóng: phần nhìn thấy đứng yên tại chỗ
  function holdCentre(c, layer, scale, x, y, cv) {
    if (!Core.hasMask(c) || c.cutMask.invert || c.cutMask.kind === 'wipe') return;
    const k = 1 - c.scale / scale;
    c.posX = Math.round(x + (layer.cx - cv.width / 2 - x) * k);
    c.posY = Math.round(y + (layer.cy - cv.height / 2 - y) * k);
  }

  root.FrameLabLop = {
    Core, PACK, REPLY, FRAMES, packOf, draw, still, stamp, load, img, cut, bakeMasks, rectOf, hitBox, holdCentre,
    has: (c) => Boolean(c && c.type === 'text' && c.art && KINDS[c.art.kind]),
    init: (c) => { ctx = c; }
  };
})(window);
