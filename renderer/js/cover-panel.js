/* FrameLab Studio - Ảnh bìa và hình minh họa: chọn khung đẹp, 8 bố cục chữ, AI gợi ý tiêu đề, AI vẽ nền và hình theo lời */
(function (root) {
  const Tools = root.FrameLabTools;
  const Studio = root.FrameLabStudio;
  const K = Tools.kit;
  const { seg, rng, txt, col, say, check, esc } = K;
  const C = () => Tools.context();
  const $ = (id) => document.getElementById(id);
  const endOf = (c) => c.start + c.duration;
  const byAgent = () => Boolean((Tools.status() || {}).agent);

  const SIZES = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350], '3:4': [1080, 1440] };
  const LAYOUTS = [['duoi', 'Dưới'], ['tren', 'Trên'], ['giua', 'Giữa'], ['khoi', 'Khối màu'], ['nghieng', 'Dải nghiêng'], ['trai', 'Lệch trái'], ['the', 'Thẻ'], ['so', 'Số lớn']];
  const LINE = 1.28; // chữ hoa tiếng Việt có dấu chồng cao hơn chữ thường
  const COLORS = ['#ffd54f', '#00e5ff', '#ffffff', '#ff5252', '#7cff6b'];

  // ===== VẼ BÌA =====
  // Phông chỉ có một nét thì không ép đậm, máy tự tô dày làm dính dấu tiếng Việt
  const weightOf = (name) => ([...document.fonts].some((f) => f.family.replace(/["']/g, '') === name && Number(String(f.weight).split(' ').pop()) >= 600) ? 800 : 400);
  const darkInk = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140; };
  function wrap(g, text, w, most) {
    const out = [];
    for (const para of text.split('\n')) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = '';
      for (const x of words) { const t = line ? `${line} ${x}` : x; if (line && g.measureText(t).width > w) { out.push(line); line = x; } else line = t; }
      if (line) out.push(line);
    }
    return out.length <= most && out.every((l) => g.measureText(l).width <= w) ? out : null;
  }
  // Cỡ chữ lớn nhất còn lọt khung; dòng cuối không để rớt một từ nếu còn cách chia đều hơn
  function fitText(g, text, font, w, h, most, top) {
    for (let s = top; s >= 18; s = Math.floor(s * 0.94)) {
      g.font = `${font.weight} ${s}px "${font.name}", "Be Vietnam Pro", sans-serif`;
      let l = wrap(g, text, w, most);
      if (!l || l.length * s * LINE > h) continue;
      for (let k = w * 0.94; l.length > 1 && k > w * 0.5; k *= 0.94) { const t = wrap(g, text, k, l.length); if (!t || t.length !== l.length) break; l = t; }
      return { size: s, lines: l, font: g.font };
    }
    const s = 18;
    g.font = `${font.weight} ${s}px "${font.name}", sans-serif`;
    return { size: s, lines: [text.replace(/\n/g, ' ').slice(0, 60)], font: g.font };
  }
  function shade(g, W, H, a, b, from, to) {
    const q = g.createLinearGradient(...a, ...b);
    q.addColorStop(0, `rgba(0,0,0,${from})`); q.addColorStop(1, `rgba(0,0,0,${to})`);
    g.fillStyle = q; g.fillRect(0, 0, W, H);
  }
  function paint(cv, src, o) {
    const [W, H] = SIZES[o.ratio] || SIZES['9:16'];
    const k = o.scale || 1;
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    const g = cv.getContext('2d');
    g.scale(k, k);
    g.fillStyle = '#12151c'; g.fillRect(0, 0, W, H);
    if (src && src.width) {
      const z = Math.max(W / src.width, H / src.height) * (o.zoom || 1);
      const [w, h] = [src.width * z, src.height * z];
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, (W - w) * (0.5 + (o.px || 0) / 2), (H - h) * (0.5 + (o.py || 0) / 2), w, h);
    }
    const title = String(o.title || '').trim();
    const sub = String(o.sub || '').trim();
    if (!title && !sub) return cv;
    const T = o.upper === false ? title : title.toLocaleUpperCase('vi');
    const color = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : COLORS[0];
    const font = { name: o.font || 'Anton', weight: weightOf(o.font || 'Anton') };
    const ink = darkInk(color) ? '#0b0d12' : '#ffffff';
    const tall = H > W;
    const M = Math.min(W, H) * 0.07;
    const most = tall ? 5 : 3;
    const big = Math.min(W, H) * (tall ? 0.16 : 0.19);
    const sf = { name: 'Be Vietnam Pro', weight: 700 };
    g.textBaseline = 'middle'; g.lineJoin = 'round';
    // TikTok, Reels che phần đáy và mép phải của khung dọc nên chữ nằm cao hơn đáy
    const low = tall ? H * 0.2 : M;
    const block = (w, h, lines = most, size = big) => { const t = T ? fitText(g, T, font, w, sub ? h * 0.78 : h, lines, size) : { size: 0, lines: [], font: '' }; const s = sub ? fitText(g, sub, sf, w, h * 0.3, 2, Math.max(26, (t.size || size) * 0.46)) : null; const th = t.lines.length * t.size * LINE; const sh = s ? s.lines.length * s.size * 1.3 + M * 0.35 : 0; return { t, s, th, sh, all: th + sh }; };
    const put = (b, x, y, align, style = {}) => {
      g.textAlign = align;
      let at = y + (b.t.size * LINE) / 2;
      const line = (l, size, fill) => { if (!style.flat) { g.lineWidth = Math.max(5, size * 0.13); g.strokeStyle = 'rgba(0,0,0,.92)'; g.strokeText(l, x, at); } g.fillStyle = fill; g.fillText(l, x, at); };
      b.t.lines.forEach((l, i) => { g.font = b.t.font; line(l, b.t.size, style.title ? style.title(i, b.t.lines.length) : color); at += b.t.size * LINE; });
      if (b.s) { at += M * 0.35 - (b.t.size * LINE) / 2 + (b.s.size * 1.3) / 2; b.s.lines.forEach((l) => { g.font = b.s.font; line(l, b.s.size, style.sub || '#ffffff'); at += b.s.size * 1.3; }); }
    };
    const w = W - M * 2;
    if (o.layout === 'tren') { shade(g, W, H, [0, 0], [0, H * 0.55], 0.8, 0); put(block(w, H * 0.42), W / 2, tall ? H * 0.1 : M, 'center'); return cv; }
    if (o.layout === 'giua') { g.fillStyle = 'rgba(0,0,0,.46)'; g.fillRect(0, 0, W, H); const b = block(w, H * 0.6); put(b, W / 2, (H - b.all) / 2, 'center'); return cv; }
    if (o.layout === 'khoi') {
      const b = block(w * 0.92, H * 0.5);
      const pad = b.t.size * 0.22;
      let y = H - low - b.all - pad * b.t.lines.length;
      shade(g, W, H, [0, H * 0.4], [0, H], 0, 0.55);
      b.t.lines.forEach((l, i) => { g.font = b.t.font; const lw = g.measureText(l).width; const h = b.t.size * LINE; g.fillStyle = i % 2 ? '#ffffff' : color; g.fillRect(M, y, lw + pad * 2, h); g.textAlign = 'left'; g.fillStyle = i % 2 ? '#0b0d12' : ink; g.fillText(l, M + pad, y + h * 0.53); y += h + pad * 0.5; });
      if (b.s) put({ t: { size: 0, lines: [] }, s: b.s }, M, y, 'left');
      return cv;
    }
    if (o.layout === 'nghieng') {
      const b = block(W * 0.86, H * 0.34, tall ? 3 : 2);
      const h = b.all + M * 1.1;
      shade(g, W, H, [0, H * 0.35], [0, H], 0, 0.5);
      g.save(); g.translate(W / 2, H - low - h / 2); g.rotate(-0.055);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-W, -h / 2 + 14, W * 2, h); g.fillStyle = color; g.fillRect(-W, -h / 2, W * 2, h);
      put(b, 0, -b.all / 2, 'center', { flat: true, title: () => ink, sub: ink });
      g.restore();
      return cv;
    }
    if (o.layout === 'trai') {
      if (tall) shade(g, W, H, [0, H * 0.3], [0, H], 0, 0.86); else shade(g, W, H, [0, 0], [W * 0.75, 0], 0.88, 0);
      const b = block(tall ? w : W * 0.52, tall ? H * 0.42 : H * 0.78, tall ? 5 : 4);
      const y = tall ? H - low - b.all : (H - b.all) / 2;
      g.fillStyle = color; g.fillRect(M, y - M * 0.6, Math.min(W, H) * 0.14, Math.min(W, H) * 0.012);
      put(b, M, y, 'left', { title: (i, n) => (i === n - 1 && n > 1 ? color : '#ffffff'), flat: true, sub: '#e5e7eb' });
      return cv;
    }
    if (o.layout === 'the') {
      const b = block(w - M * 2, H * 0.34);
      const h = b.all + M * 1.4;
      const y = H - low - h;
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.roundRect(M, y + 14, w, h, M * 0.5); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(M, y, w, h, M * 0.5); g.fill();
      g.fillStyle = color; g.beginPath(); g.roundRect(W / 2 - M * 1.2, y - M * 0.16, M * 2.4, M * 0.32, M * 0.16); g.fill();
      put(b, W / 2, y + M * 0.7, 'center', { flat: true, title: () => '#0b0d12', sub: '#4b5563' });
      return cv;
    }
    if (o.layout === 'so') {
      const m = /\d+([.,]\d+)?\s?(%|K|TR|X)?(?![\p{L}])/iu.exec(T);
      if (m) {
        const rest = `${T.slice(0, m.index)} ${T.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim();
        if (tall) shade(g, W, H, [0, H * 0.25], [0, H], 0, 0.86); else shade(g, W, H, [0, 0], [W * 0.8, 0], 0.88, 0);
        const n = fitText(g, m[0].trim(), font, tall ? w : W * 0.4, H * (tall ? 0.24 : 0.62), 1, Math.min(W, H) * 0.56);
        const keep = T ? fitText(g, rest || ' ', font, tall ? w : W * 0.44, H * (tall ? 0.24 : 0.5), 4, big * 0.9) : null;
        const s = sub ? fitText(g, sub, sf, tall ? w : W * 0.44, H * 0.14, 2, keep.size * 0.46) : null;
        const b = { t: keep, s };
        const rows = keep.lines.length * keep.size * LINE + (s ? s.lines.length * s.size * 1.3 + M * 0.35 : 0);
        g.font = n.font;
        const nw = g.measureText(n.lines[0]).width;
        g.textAlign = 'left'; g.fillStyle = color;
        g.lineWidth = n.size * 0.05; g.strokeStyle = 'rgba(0,0,0,.9)';
        const y = tall ? H - low - rows - n.size * 0.62 : H / 2;
        g.strokeText(n.lines[0], M, y); g.fillText(n.lines[0], M, y);
        put(b, tall ? M : M * 1.6 + nw, tall ? H - low - rows : (H - rows) / 2, 'left', { title: () => '#ffffff' });
        return cv;
      }
    }
    shade(g, W, H, [0, H * 0.4], [0, H], 0, 0.86);
    const b = block(w, H * 0.44);
    put(b, W / 2, H - low - b.all, 'center');
    return cv;
  }

  // ===== KHUNG HÌNH NÉT TỪ TỆP GỐC =====
  const visuals = () => C().state.clips.filter((c) => c.track === 'V1' && ['video', 'image'].includes(c.type) && !c.disabled && c.filePath).sort((a, b) => a.start - b.start);
  async function rawFrames(c, side, at, fps, n) {
    const m = C().state.mediaLibrary.find((x) => x.id === c.mediaId) || {};
    const z = Math.min(1, side / Math.max(m.width || 1080, m.height || 1920));
    const e = (v) => Math.max(2, Math.round((v * z) / 2) * 2);
    const o = await C().api.tools.framesOpen({ file: c.filePath, w: e(m.width || 1080), h: e(m.height || 1920), fps, start: Math.max(0, at), dur: Math.max(0.3, n / fps) });
    if (!o.ok) return [];
    const out = [];
    try {
      for (let i = 0; i < n; i++) {
        const f = await C().api.tools.framesNext(o.id);
        if (!f) break;
        const cv = document.createElement('canvas');
        cv.width = o.w; cv.height = o.h;
        cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.buffer, f.byteOffset, f.byteLength), o.w, o.h), 0, 0);
        out.push(cv);
      }
    } finally { C().api.tools.close(o.id); }
    return out;
  }
  const srcTime = (c, t) => (Number(c.trimStart) || 0) + Math.min(K.sourceDur(c) - 0.06, Math.max(0, t - c.start) * (Number(c.speed) || 1));
  // Khung tại giây t, lấy từ tệp gốc nên nét và không dính chữ; không có hình thì chụp khung xem trước
  async function sharp(t) {
    const c = visuals().find((x) => t >= x.start - 0.01 && t < endOf(x));
    if (c) {
      const raw = c.type === 'image' ? await K.imageOf(c).catch(() => null) : (await rawFrames(c, 2400, srcTime(c, t), 10, 1))[0];
      if (raw) return raw;
    }
    let got = null;
    await C().frames([t], (cv) => { got = cv; });
    return got;
  }
  // Chấm điểm khung: nét, đủ sáng, có tương phản
  function score(cv) {
    const s = document.createElement('canvas');
    s.width = 96; s.height = Math.max(2, Math.round((96 * cv.height) / cv.width));
    const g = s.getContext('2d', { willReadFrequently: true });
    g.drawImage(cv, 0, 0, s.width, s.height);
    const d = g.getImageData(0, 0, s.width, s.height).data;
    const W = s.width;
    const y = new Float32Array(d.length / 4);
    let sum = 0; let vivid = 0;
    for (let i = 0; i < y.length; i++) { const [r, q, b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; y[i] = r * 0.3 + q * 0.59 + b * 0.11; sum += y[i]; vivid += Math.max(r, q, b) - Math.min(r, q, b); }
    const mean = sum / y.length;
    let dev = 0; let edge = 0;
    for (let i = W + 1; i < y.length - W - 1; i++) { dev += (y[i] - mean) ** 2; edge += Math.abs(4 * y[i] - y[i - 1] - y[i + 1] - y[i - W] - y[i + W]); }
    dev = Math.sqrt(dev / y.length);
    const light = Math.max(0, 1 - Math.abs(mean - 122) / 122);
    return Math.min(1, edge / y.length / 26) * 0.45 + light * 0.25 + Math.min(1, dev / 62) * 0.2 + Math.min(1, vivid / y.length / 70) * 0.1;
  }
  async function suggest(most = 6) {
    const list = visuals().slice(0, 40);
    const all = list.reduce((a, c) => a + c.duration, 0);
    const found = [];
    for (const c of list) {
      if (c.type === 'image') { const cv = await K.imageOf(c).catch(() => null); if (cv) found.push({ t: c.start + c.duration / 2, cv, s: score(cv), c }); continue; }
      const len = K.sourceDur(c);
      const n = Math.max(1, Math.min(8, Math.round((28 * c.duration) / all)));
      const shots = await rawFrames(c, 220, (Number(c.trimStart) || 0) + len / n / 2, n / len, n);
      shots.forEach((cv, i) => found.push({ t: c.start + ((i + 0.5) / n) * c.duration, cv, s: score(cv), c }));
    }
    const out = [];
    const gap = Math.max(0.4, all / (most * 3));
    for (const x of found.sort((a, b) => b.s - a.s)) { if (out.length >= most) break; if (out.every((y) => Math.abs(y.t - x.t) > gap)) out.push(x); }
    return out.sort((a, b) => a.t - b.t);
  }
  const small = (cv, side = 200) => { const z = Math.min(1, side / Math.max(cv.width, cv.height)); const s = document.createElement('canvas'); s.width = Math.max(1, Math.round(cv.width * z)); s.height = Math.max(1, Math.round(cv.height * z)); const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, s.width, s.height); return s; };
  const canPaint = () => C().aiReady('image');
  async function aiPicture(prompt) {
    const r = await C().callAi('image', (cfg) => C().api.generateImage({ ...cfg, prompt }));
    const bytes = Uint8Array.from(atob(r.base64), (x) => x.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: r.mimeType }));
    const cv = document.createElement('canvas');
    cv.width = bmp.width; cv.height = bmp.height;
    cv.getContext('2d').drawImage(bmp, 0, 0);
    bmp.close();
    return cv;
  }
  const spoken = () => {
    const s = C().state.clips.filter((c) => c.type === 'text' && !c.disabled && !c.second && String(c.text || '').trim()).sort((a, b) => a.start - b.start);
    return { say: s.filter((c) => c.caption).map((c) => c.text).join(' ').replace(/\s+/g, ' ').slice(0, 6000), text: [...new Set(s.filter((c) => !c.caption).map((c) => c.text.replace(/\s+/g, ' ').trim()))].join(' / ').slice(0, 1500) };
  };
  async function ideas(hint = '') {
    const w = spoken();
    if (!w.say && !w.text && !hint.trim()) throw new Error('Video chưa có lời hay chữ. Ghi chủ đề vào ô tiêu đề rồi bấm lại');
    const out = await K.askAi(`Viết 5 cặp chữ cho ảnh bìa video ngắn, tiếng Việt, đánh trúng điều người xem muốn biết, đúng với nội dung, không giật tít sai sự thật, không thêm số liệu không có trong nội dung. title: 3 đến 7 từ. sub: tối đa 8 từ hoặc để trống. Trả về mảng JSON [{"title":"","sub":""}].\n\nLời trong video: ${w.say || '(không có)'}\nChữ trên hình: ${w.text || '(không có)'}\nGợi ý của người dùng: ${hint || '(không có)'}`);
    const list = (Array.isArray(out) ? out : []).map((x) => ({ title: String((x && x.title) || '').trim().slice(0, 80), sub: String((x && x.sub) || '').trim().slice(0, 80) })).filter((x) => x.title).slice(0, 5);
    if (!list.length) throw new Error('AI trả về chưa đúng, thử lại');
    return list;
  }
  const loadFont = (name) => Promise.all([name, 'Be Vietnam Pro'].map((n) => document.fonts.load(`800 40px "${n}"`, 'ăĐ'))).catch(() => {});

  // ===== HỘP THIẾT KẾ =====
  const B = { o: { ratio: '', layout: 'duoi', color: COLORS[0], font: 'Anton', title: '', sub: '', px: 0, py: 0, zoom: 1, upper: true }, src: null, shots: [], on: -1, ideas: [], run: 0, project: '' };
  const draw = () => { const cv = $('coverDesignerCanvas'); if (!cv || !B.src) return; paint(cv, B.src, B.o); };
  const drawMini = () => { const s = B.src && small(B.src, 260); document.querySelectorAll('#coverLayouts canvas').forEach((cv) => paint(cv, s, { ...B.o, layout: cv.dataset.layout, title: B.o.title || '5 điều cần biết', scale: 0.11 })); };
  let wait = 0;
  const redraw = () => { draw(); clearTimeout(wait); wait = setTimeout(drawMini, 160); };
  const busy = (note) => { const el = $('coverNote'); if (el) el.textContent = note || ''; document.querySelectorAll('#coverDesignerModal [data-cover-ai]').forEach((b) => { b.disabled = Boolean(note); }); };
  function paintSide() {
    $('coverShots').innerHTML = B.shots.map((x, i) => `<button type="button" data-shot-pick="${i}" class="${B.on === i ? 'active' : ''}"><img src="${x.url}" alt="" /></button>`).join('') + '<button type="button" data-shot-file title="Chọn ảnh khác"><em class="ic ic-plus"></em></button>';
    $('coverIdeas').innerHTML = B.ideas.map((x, i) => `<button type="button" data-idea="${i}"><b>${esc(x.title)}</b>${x.sub ? `<span>${esc(x.sub)}</span>` : ''}</button>`).join('');
    document.querySelectorAll('#coverLayouts [data-layout-pick]').forEach((b) => b.classList.toggle('active', b.dataset.layoutPick === B.o.layout));
    document.querySelectorAll('#coverColorRow [data-ccolor]').forEach((b) => b.classList.toggle('active', b.dataset.ccolor === B.o.color));
    $('coverRatioSelect').value = B.o.ratio;
    $('coverFontSelect').value = B.o.font;
    $('coverColorPick').value = B.o.color;
    $('coverTitleInput').value = B.o.title;
    $('coverSubInput').value = B.o.sub;
  }
  const addShot = (cv, t) => { B.shots.push({ cv: t === undefined ? cv : null, t, url: small(cv).toDataURL('image/jpeg', 0.8) }); return B.shots.length - 1; };
  async function pickShot(i) {
    const x = B.shots[i];
    if (!x) return;
    B.on = i;
    const cv = x.cv || await sharp(x.t);
    if (B.on !== i || !cv) return;
    Object.assign(B, { src: cv }); Object.assign(B.o, { px: 0, py: 0, zoom: 1 });
    paintSide(); redraw();
  }
  async function open() {
    const st = C().state;
    const key = st.currentProjectFilePath || st.project.name;
    if (B.project !== key) Object.assign(B, { project: key, shots: [], ideas: [], src: null, on: -1, o: { ...B.o, title: '', sub: '', ratio: '', px: 0, py: 0, zoom: 1 } });
    if (!B.o.ratio) B.o.ratio = SIZES[st.project.ratio] ? st.project.ratio : (() => { const [w, h] = Studio.size(); return w > h ? '16:9' : '9:16'; })();
    if (!$('coverFontSelect').options.length) $('coverFontSelect').innerHTML = C().fonts().map((f) => `<option>${esc(f)}</option>`).join('');
    C().modal(true);
    const run = ++B.run;
    B.shots = B.shots.filter((x) => x.cv);
    B.on = -1;
    const now = await sharp(st.currentTime);
    if (run !== B.run) return;
    B.shots.unshift({ t: st.currentTime, cv: now, url: small(now).toDataURL('image/jpeg', 0.8) });
    B.src = now; B.on = 0;
    await loadFont(B.o.font);
    paintSide(); redraw();
    document.querySelectorAll('#coverDesignerModal [data-cover-ai]').forEach((b) => { b.hidden = b.dataset.coverAi === 'chu' ? !C().hasAi() : !canPaint(); });
    busy('Đang tìm khung đẹp');
    try { const list = await suggest(); if (run !== B.run) return; list.forEach((x) => addShot(x.cv, x.t)); paintSide(); } catch (_) { /* vẫn còn khung đang xem */ } finally { if (run === B.run) busy(''); }
  }
  async function ai(kind) {
    const run = B.run;
    busy(kind === 'chu' ? 'AI đang viết' : 'AI đang vẽ');
    try {
      if (kind === 'chu') B.ideas = await ideas(B.o.title);
      else {
        const w = spoken();
        const about = `${B.o.title} ${B.o.sub}`.trim() || w.say.slice(0, 400) || w.text;
        if (!about) throw new Error('Ghi tiêu đề trước để AI biết vẽ gì');
        const cv = await aiPicture(`Background picture for a video cover, aspect ratio ${B.o.ratio}. Topic: ${about}. One clear subject, strong light, simple background, empty space where a headline will be placed later. No text, no letters, no logo, no watermark.`);
        if (run !== B.run) return;
        await pickShot(addShot(cv));
      }
      paintSide();
    } catch (err) { C().toast(err.message); } finally { busy(''); }
  }
  function bind() {
    const box = $('coverDesignerModal');
    $('coverLayouts').innerHTML = LAYOUTS.map(([id, n]) => `<button type="button" data-layout-pick="${id}" title="${n}"><canvas data-layout="${id}"></canvas></button>`).join('');
    $('coverColorRow').insertAdjacentHTML('afterbegin', COLORS.map((c) => `<button type="button" class="cover-color-dot" data-ccolor="${c}" style="background:${c}"></button>`).join(''));
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.shotPick !== undefined) pickShot(Number(b.dataset.shotPick));
      else if (b.dataset.shotFile !== undefined) { const r = await C().api.tools.pick('image'); if (r.ok) { try { await pickShot(addShot(await root.FrameLabML.imageCanvas(C().fileUrl(r.files[0].filePath)))); } catch (_) { C().toast('Không mở được ảnh này'); } } } else if (b.dataset.idea !== undefined) { Object.assign(B.o, B.ideas[Number(b.dataset.idea)]); paintSide(); redraw(); } else if (b.dataset.layoutPick) { B.o.layout = b.dataset.layoutPick; paintSide(); draw(); } else if (b.dataset.ccolor) { B.o.color = b.dataset.ccolor; paintSide(); redraw(); } else if (b.dataset.coverAi) ai(b.dataset.coverAi);
    });
    const on = (id, ev, fn) => $(id).addEventListener(ev, (e) => fn(e.target.value));
    on('coverTitleInput', 'input', (v) => { B.o.title = v; redraw(); });
    on('coverSubInput', 'input', (v) => { B.o.sub = v; redraw(); });
    on('coverRatioSelect', 'change', (v) => { B.o.ratio = v; redraw(); });
    on('coverColorPick', 'input', (v) => { B.o.color = v; redraw(); });
    on('coverFontSelect', 'change', async (v) => { B.o.font = v; await loadFont(v); redraw(); });
    // Kéo để dời hình, lăn chuột để phóng
    const cv = $('coverDesignerCanvas');
    let from = null;
    cv.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY, B.o.px, B.o.py]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointerup', () => { from = null; drawMini(); });
    cv.addEventListener('pointermove', (e) => {
      if (!from || !B.src) return;
      const [W, H] = SIZES[B.o.ratio];
      const z = Math.max(W / B.src.width, H / B.src.height) * B.o.zoom;
      const k = W / cv.clientWidth;
      const go = (d, room, was) => (Math.abs(room) < 1 ? was : Math.max(-1, Math.min(1, was + (d * k * 2) / room)));
      B.o.px = go(e.clientX - from[0], W - B.src.width * z, from[2]);
      B.o.py = go(e.clientY - from[1], H - B.src.height * z, from[3]);
      draw();
    });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); B.o.zoom = Math.max(1, Math.min(4, B.o.zoom * (e.deltaY < 0 ? 1.06 : 0.94))); redraw(); }, { passive: false });
    $('btnApplyCoverProject').addEventListener('click', () => { C().setCover(cv.toDataURL('image/jpeg', 0.92)); C().modal(false); C().toast('Đã đặt ảnh bìa dự án'); });
    $('btnExportCoverPng').addEventListener('click', async () => {
      const r = await C().api.saveCoverPng({ dataUrl: cv.toDataURL('image/png'), defaultName: `${C().state.project.name || 'FrameLab'}_Bia.png` });
      if (r && r.ok) C().toast('Đã xuất ảnh bìa'); else if (r && r.error) C().toast(r.error);
    });
  }

  // Agent và bảng Mở rộng dùng cùng một bộ vẽ
  Tools.add([{ id: 'anh-bia', g: 9, name: 'Ảnh bìa', fresh: true, opts: [
    txt('title', '', 'Tiêu đề, số đứng đầu sẽ được phóng to ở bố cục so', 1), txt('sub', '', 'Dòng phụ', 1),
    { t: 'sel', key: 'layout', label: 'Bố cục', list: LAYOUTS, def: 'duoi' },
    { t: 'sel', key: 'ratio', label: 'Tỉ lệ', list: [['', 'Theo dự án'], ...Object.keys(SIZES).map((x) => [x, x])], def: '' },
    col('color', 'Màu nhấn', COLORS[0]),
    { ...txt('font', '', 'tên phông, ví dụ Anton'), when: () => false },
    { t: 'own', key: 'time', def: '', agent: 'giây trên dòng thời gian để lấy hình; bỏ trống thì app tự chọn khung nét nhất', html: () => '', when: () => false }
  ], actions: [['run', 'Tạo']], async run(v) {
    say('Chọn khung hình', null);
    let t = Number(v.time);
    if (v.time === '' || v.time === undefined || !Number.isFinite(t)) { const best = (await suggest(8)).sort((a, b) => b.s - a.s)[0]; t = best ? best.t : C().state.currentTime; }
    check();
    const src = await sharp(t);
    const ratio = v.ratio || (SIZES[C().state.project.ratio] ? C().state.project.ratio : (Studio.size()[0] > Studio.size()[1] ? '16:9' : '9:16'));
    const font = C().fonts().includes(v.font) ? v.font : 'Anton';
    await loadFont(font);
    const cv = paint(document.createElement('canvas'), src, { ratio, layout: v.layout, title: v.title, sub: v.sub, color: v.color, font });
    const item = await K.saveCanvas(cv, `Ảnh bìa ${String(v.title || '').slice(0, 24)}`.trim());
    C().setCover(cv.toDataURL('image/jpeg', 0.92));
    return byAgent() ? `Đã tạo ảnh bìa ${ratio} từ khung ${t.toFixed(1)}s: ${item.filePath}` : 'Đã tạo ảnh bìa';
  } }]);

  // ===== HÌNH MINH HỌA THEO LỜI =====
  const LOOKS = { that: 'realistic photo, natural light, shallow depth of field', phang: 'clean flat vector illustration, few bold colours', ba: 'soft 3D render, rounded shapes, studio light', tay: 'hand drawn ink and marker illustration on white paper' };
  // Gom chú thích thành các đoạn đủ dài để một hình kịp xem
  function spans(caps, most) {
    const out = [];
    for (const c of caps) { const a = out[out.length - 1]; if (a && c.start - a.end < 1.2 && endOf(c) - a.start <= 6) { a.end = endOf(c); a.text += ` ${c.text}`; } else out.push({ start: c.start, end: endOf(c), text: c.text }); }
    const good = out.filter((x) => x.end - x.start >= 1.2);
    if (good.length <= most) return good;
    // Nhiều đoạn hơn số hình thì rải đều
    return Array.from({ length: most }, (_, i) => good[Math.floor((i * good.length) / most)]);
  }
  Tools.add([{ id: 'minh-hoa', g: 9, name: 'Hình minh họa', hand: true, opts: [
    { t: 'sel', key: 'look', label: 'Kiểu hình', list: [['that', 'Ảnh thật'], ['phang', 'Vẽ phẳng'], ['ba', '3D'], ['tay', 'Vẽ tay']], def: 'that' },
    rng('n', 'Số hình', 1, 12, 4),
    seg('where', 'Đặt', [['day', 'Đầy khung'], ['tren', 'Phía trên']])
  ], go: 'Tạo', async run(v) {
    if (!canPaint()) throw new Error('Chưa có AI vẽ ảnh. Gắn Gemini API Key trong Cài đặt AI');
    const list = spans(K.needCaptions(), v.n);
    if (!list.length) throw new Error('Chú thích quá ngắn để minh họa');
    say('AI đọc lời', null);
    const ask = await K.askAi(`For each Vietnamese narration line below write one English image prompt that shows its meaning with a concrete subject, action and place. Same look and same people across all pictures. No text in the picture, no brands, no famous people. Return a JSON array of exactly ${list.length} strings.\n${list.map((x, i) => `${i + 1}. ${x.text}`).join('\n')}`);
    if (!Array.isArray(ask) || ask.length !== list.length) throw new Error('AI trả về chưa đúng, thử lại');
    const [w, h] = Studio.size();
    const got = [];
    let bad = '';
    for (const [i, x] of list.entries()) {
      check();
      say(`Vẽ hình ${i + 1}/${list.length}`, i / list.length);
      try { got.push([x, await K.saveCanvas(await aiPicture(`${ask[i]}. ${LOOKS[v.look]}. Aspect ratio ${v.where === 'tren' ? '4:3' : `${w}:${h}`}. No text, no letters, no watermark.`), `Minh họa ${x.text.slice(0, 24)}`)]); } catch (err) { if (/Đã dừng/.test(err.message)) throw err; bad = err.message; break; }
    }
    if (!got.length) throw new Error(bad || 'Chưa vẽ được hình nào');
    K.commit('Hình minh họa', () => got.forEach(([x, item]) => {
      const dur = x.end - x.start;
      const cv = $('previewCanvas');
      const full = C().coverScale(item);
      K.place(item, x.start, dur, C().freeOverlay(x.start, dur), v.where === 'day' ? { scale: full } : { scale: 82, posY: -Math.round(cv.height * 0.2) });
    }));
    return bad ? `Được ${got.length}/${list.length} hình. ${bad}` : `Đã thêm ${got.length} hình`;
  } }]);

  const openWith = async (o) => { await open(); Object.assign(B.o, o); paintSide(); redraw(); };
  root.FrameLabCover = { open, openWith, bind, paint, suggest, sharp, score, spans, spoken, LAYOUTS, SIZES, B };
})(window);
