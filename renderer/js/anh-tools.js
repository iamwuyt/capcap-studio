/* FrameLab Studio - Tạo ảnh Threads và Ảnh tính năng (bộ ảnh 3:4) trong tab Mở rộng. Vẽ thẳng bằng canvas, ảnh ra nằm ngay trong Tệp phương tiện */
(function (root) {
  const Tools = root.FrameLabTools;
  const Core = root.FrameLabAnhCore;
  const Fonts = root.FrameLabFonts;
  const Ass = root.FrameLabCaptionAss;
  const K = Tools.kit;
  const { esc, say, check, icon } = K;
  const C = () => Tools.context();
  const { pick, newBlock } = Core;
  const all = (el, q, ev, fn) => el.querySelectorAll(q).forEach((x) => x.addEventListener(ev, (e) => fn(x, e)));
  const SANS = '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Inter, "Helvetica Neue", Arial, "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  const I = {
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01" stroke-width="2.600"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', del: '<path d="M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', off: '<path d="M3 3l18 18M10 5.300A10 10 0 0 1 12 5c6 0 10 7 10 7a18 18 0 0 1-3 3.700M6 7a17 17 0 0 0-4 5s4 7 10 7a10 10 0 0 0 4-.8"/>', dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    pic: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.800"/><path d="M4 18l5-4 3 2 4-4 4 4"/>', plus: '<path d="M12 5v14M5 12h14"/>', undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5 5 0 0 1 0 10h-3"/>', save: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', dir: '<path d="M3 6h6l2 2h10v11H3z"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', reply: '<path d="M6 4v8a3 3 0 0 0 3 3h10M15 11l4 4-4 4"/>'
  };
  const ib = (attr, ic, title, off = false) => `<button type="button" class="an-ib" ${attr} title="${esc(title)}" ${off ? 'disabled' : ''}>${icon(I[ic])}</button>`;
  const seg = (attr, list, cur) => `<div class="tool-seg">${list.map(([id, n]) => `<button type="button" ${attr}="${esc(id)}" class="${String(id) === String(cur) ? 'active' : ''}">${esc(n)}</button>`).join('')}</div>`;
  const opts = (list, cur) => list.map(([id, n]) => `<option value="${esc(id)}" ${String(id) === String(cur) ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const hidden = (key, agent) => ({ t: 'own', key, agent, def: null, when: () => false, html: () => '' });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };

  // ===== ẢNH =====
  const loaded = new Map();
  const srcOf = (s) => (/^(data|file|blob):/.test(s) ? s : C().fileUrl(s));
  function load(src) {
    if (!loaded.has(src)) {
      const im = new Image();
      im.src = srcOf(src);
      loaded.set(src, { im, ok: false, wait: im.decode().then(() => { loaded.get(src).ok = true; return im; }, () => { loaded.delete(src); throw new Error('Không đọc được ảnh'); }) });
      if (loaded.size > 400) loaded.delete(loaded.keys().next().value);
    }
    return loaded.get(src).wait;
  }
  const got = (src) => { const x = src && loaded.get(src); return x && x.ok ? x.im : null; };
  const loadAll = (list) => Promise.all([...new Set(list.filter(Boolean))].map((s) => load(s).catch(() => null)));
  const cover = (g, im, x, y, w, h) => { const iw = im.naturalWidth || im.width; const ih = im.naturalHeight || im.height; const s = Math.max(w / iw, h / ih); g.drawImage(im, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s); };
  // Thu nhỏ về dữ liệu ảnh gọn để cất vào lịch sử; square: cắt vuông giữa
  async function shrink(src, max, type = 'image/jpeg', q = 0.9, square = false) {
    const im = await load(src);
    const [w, h] = [im.naturalWidth, im.naturalHeight];
    const k = Math.min(1, max / Math.max(w, h));
    const c = square ? canvas(max, max) : canvas(Math.max(1, w * k), Math.max(1, h * k));
    const g = c.getContext('2d');
    if (type === 'image/jpeg') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
    cover(g, im, 0, 0, c.width, c.height);
    loaded.delete(src);
    return c.toDataURL(type, q);
  }
  const pickFiles = async (many) => { const r = await C().api.tools.pick(many ? 'images' : 'image'); if (!r.ok && !r.canceled) throw new Error(r.error); return r.ok ? r.files : []; };
  // Ảnh Agent đưa: mã hoặc tên trong Tệp phương tiện, hoặc đường dẫn đầy đủ
  function refOf(v) {
    const s = String(v);
    const m = C().state.mediaLibrary.find((x) => x.type === 'image' && (x.id === s || x.name === s));
    if (m) return m.filePath;
    if (/^([a-z]:[\\/]|\\\\|\/)/i.test(s) && /\.(png|jpe?g|webp|gif)$/i.test(s)) return s;
    throw new Error(`Không thấy ảnh "${s.slice(0, 80)}" trong Tệp phương tiện`);
  }
  const redraw = () => { if (C().state.activeTab === 'ext') C().rerender(); };
  const store = { get: (n) => C().api.pics.get(n).catch(() => null), set: (n, v) => C().api.pics.set(n, v).then((r) => { if (!r.ok) C().toast(r.error); }, (err) => C().toast(err.message)) };
  const isAi = (f) => C().aiReady(f);
  const needAi = (f) => { if (!isAi(f)) { C().openKeys('geminiKeyInput'); throw new Error('Hãy gắn key AI trước'); } };

  // ===== KHO AVATAR =====
  // Nhớ đường dẫn thư mục và đọc lại mỗi lần mở bảng, vì người dùng còn thêm ảnh vào đó; thư mục mất thì dùng bản cất gần nhất
  const pool = { bag: Core.createBag(), cache: null, job: null, busy: false };
  const PALETTE = [['#fde68a', '#f59e0b'], ['#bfdbfe', '#3b82f6'], ['#fbcfe8', '#ec4899'], ['#bbf7d0', '#22c55e'], ['#ddd6fe', '#8b5cf6'], ['#fecaca', '#ef4444'], ['#a5f3fc', '#06b6d4'], ['#fed7aa', '#f97316']];
  const EMOJI = ['🐱', '🐶', '🦊', '🐼', '🐸', '🐵', '🦄', '🐧', '🐰', '🐻', '🌿', '🍜', '🎧', '📚', '☕', '🌙', '🍉', '🐥', '🦋', '🎮'];
  function drawAvatar() {
    const c = canvas(160, 160);
    const g = c.getContext('2d');
    const p = pick(PALETTE);
    const gr = g.createLinearGradient(0, 0, 160, 160);
    gr.addColorStop(0, p[0]); gr.addColorStop(1, p[1]);
    g.fillStyle = gr; g.fillRect(0, 0, 160, 160);
    g.font = '84px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pick(EMOJI), 80, 88);
    return c.toDataURL('image/jpeg', 0.88);
  }
  const makeAvatar = () => pool.bag.next() || drawAvatar();
  let detector;
  async function thumb(file) {
    try {
      const im = await load(file);
      if (detector === undefined) { try { detector = root.FaceDetector ? new root.FaceDetector({ fastMode: true }) : null; } catch (_) { detector = null; } }
      if (detector) { const f = await detector.detect(im).catch(() => []); if (f.length) return ''; }
      return await shrink(file, 128, 'image/jpeg', 0.8, true);
    } catch (_) { return ''; } finally { loaded.delete(file); }
  }
  // files: [{ path, rel, k }]; ảnh đã đọc rồi thì lấy từ bản cất, chỉ đọc ảnh mới
  async function fill(files) {
    const have = new Map(pool.cache.items.map((x) => [x.k, x]));
    const items = [];
    let fresh = 0;
    for (const f of files) {
      if (Core.isFace(f.rel || '')) continue;
      const old = have.get(f.k);
      items.push(old || { k: f.k, t: await thumb(f.path) });
      if (!old && ++fresh % 12 === 0) { pool.bag.set(items.filter((x) => x.t)); paintCount(); }
    }
    if (fresh || items.length !== pool.cache.items.length) { pool.cache = { items }; await store.set('avatar', pool.cache); }
    pool.bag.set(items.filter((x) => x.t));
    return { ok: pool.bag.size(), skip: files.length - pool.bag.size() };
  }
  function loadPool() {
    if (pool.job) return pool.job;
    pool.job = (async () => {
      if (!pool.cache) { const c = await store.get('avatar'); pool.cache = { items: c && Array.isArray(c.items) ? c.items.filter((x) => x && x.k) : [] }; pool.bag.set(pool.cache.items.filter((x) => x.t)); }
      const dir = C().state.settings.avatarDir;
      const r = dir ? await C().api.pics.listDir(dir).catch(() => null) : null;
      if (r && r.ok) await fill(r.files);
      paintCount();
    })().finally(() => { pool.job = null; });
    return pool.job;
  }
  const countText = () => (pool.bag.size() ? `${pool.bag.size()} avatar` : 'Avatar tự vẽ');
  const paintCount = () => { const el = document.querySelector('[data-an-count]'); if (el) el.textContent = countText(); };
  async function chooseAvatars(folder) {
    const s = C().state.settings;
    let files;
    if (folder) {
      const r = await C().api.pics.pickDir(s.avatarDir || '');
      if (!r.ok) { if (r.error) throw new Error(r.error); return ''; }
      const l = await C().api.pics.listDir(r.dir);
      files = l.ok ? l.files : [];
      if (!files.some((f) => !Core.isFace(f.rel))) throw new Error('Không thấy ảnh nào dùng được');
      C().setSetting('avatarDir', r.dir);
    } else {
      files = (await pickFiles(true)).map((f) => ({ path: f.filePath, rel: f.name, k: f.filePath }));
      if (!files.length) return '';
      C().setSetting('avatarDir', '');
    }
    if (pool.job) await pool.job;
    if (!pool.cache) pool.cache = { items: [] };
    say('Đang nạp ảnh', null);
    const r = await fill(files);
    freshFaces();
    return `Đã nạp ${r.ok} avatar${r.skip ? `, bỏ ${r.skip} ảnh lộ mặt hoặc hỏng` : ''}`;
  }

  // ===== ẢNH THREADS: BỐ CỤC VÀ VẼ =====
  const LOOK = {
    dark: { bg: '#101010', fg: '#f3f5f7', mut: '#777777', act: '#cccccc', line: '#4a4a4a', bd: '#2a2a2a', pill: 'rgba(74,159,245,.18)' },
    light: { bg: '#ffffff', fg: '#0a0a0a', mut: '#999999', act: '#424242', line: '#d9d9d9', bd: '#e6e6e6', pill: '#e6f3ff' }
  };
  const P = Object.fromEntries(Object.entries({
    heart: 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z', cmt: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z',
    rep: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5',
    snd: 'M3.714 3.048a.498.498 0 0 0-.683.627l2.843 7.627a2 2 0 0 1 0 1.396l-2.842 7.627a.498.498 0 0 0 .682.627l18-8.5a.5.5 0 0 0 0-.904zM6 12h16',
    ver: 'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z', tick: 'm9 12 2 2 4-4'
  }).map(([k, d]) => [k, new Path2D(d)]));
  const F = { name: `600 15px ${SANS}`, text: `400 15px ${SANS}`, pill: `500 13px ${SANS}`, act: `400 13.5px ${SANS}` };
  const pen = canvas(1, 1).getContext('2d');
  const wide = (font) => (t) => { pen.font = font; return pen.measureText(t).width; };
  const spot = (b) => { const size = b.reply ? 32 : 36; const left = 16 + (b.reply ? 44 : 0); return { size, left, center: left + size / 2 }; };
  // alone: vẽ riêng một khối, bỏ đường nối và thụt lề
  function layout(S, blocks, alone = false) {
    const vis = blocks.filter((b) => !b.hidden);
    const joined = (i) => i > 0 && (vis[i].reply || vis[i].kind === 'post');
    let y = 4;
    const items = vis.map((b0, i) => {
      const b = alone ? { ...b0, reply: false } : b0;
      const next = alone ? null : vis[i + 1];
      const cn = !alone && joined(i);
      const nx = Boolean(next) && joined(i + 1) && ((next.kind === 'post' && !next.reply) || (next.reply && !b.reply));
      const dv = !alone && S.divider && !nx && Boolean(next) && !next.reply;
      const p = spot(b);
      const x = p.left + p.size + 12;
      const w = S.width - 16 - x;
      const lines = b.text ? Core.wrap(wide(F.text), b.text, w, true) : [];
      const im = got(b.image);
      const pic = im ? Math.min(w * 4, (w * im.naturalHeight) / im.naturalWidth) : 0;
      const top = cn ? 4 : 14;
      const body = 22.5 + (lines.length ? 3 + lines.length * 21 : 0) + (pic ? 8 + pic : 0) + 12 + 20 + (nx ? 10 : 0);
      const h = top + Math.max(p.size, body) + (nx ? 0 : 14) + (dv ? 1 : 0);
      const it = { b, y, h, top, p, x, w, lines, im, pic, nx, dv, prev: !alone && b.reply && i > 0 && !vis[i - 1].reply ? spot(vis[i - 1]) : null };
      y += h;
      return it;
    });
    return { items, h: Math.ceil(y + 4) };
  }
  function strokeIcon(g, path, x, y, size, color, width = 1.8, fillIt = false) {
    g.save(); g.translate(x, y); g.scale(size / 24, size / 24);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = width; g.strokeStyle = color; g.fillStyle = color;
    if (fillIt) g.fill(path);
    g.stroke(path); g.restore();
  }
  function paint(g, S, items) {
    const L = LOOK[S.theme];
    g.textBaseline = 'middle'; g.textAlign = 'left';
    for (const it of items) {
      const { b, y, p, x, w } = it;
      const t = y + it.top;
      g.fillStyle = L.line;
      if (it.nx) g.fillRect(p.center - 1, t + p.size + 4, 2, it.h - it.top - p.size - 4);
      if (it.prev) { g.strokeStyle = L.line; g.lineWidth = 2; g.beginPath(); g.moveTo(it.prev.center, y); g.lineTo(it.prev.center, y + 6); g.arcTo(it.prev.center, y + 19, it.prev.center + 13, y + 19, 13); g.lineTo(p.left, y + 19); g.stroke(); }
      if (it.dv) { g.fillStyle = L.bd; g.fillRect(0, y + it.h - 1, S.width, 1); }
      const face = got(b.avatar);
      g.save(); g.beginPath(); g.arc(p.center, t + p.size / 2, p.size / 2, 0, 7); g.clip();
      if (face) cover(g, face, p.left, t, p.size, p.size); else { g.fillStyle = L.line; g.fillRect(p.left, t, p.size, p.size); }
      g.restore();
      // Dòng tên
      const mid = t + 11.25;
      const time = Core.fmtTime(b.time, S.ulang);
      const tag = b.author ? (S.ulang === 'vi' ? 'Tác giả' : 'Author') : '';
      const right = (b.verified ? 21 : 0) + (time ? wide(F.text)(time) + 6 : 0) + (tag ? wide(F.pill)(tag) + 20 : 0) + (S.dots ? 25 : 0);
      let name = String(b.name);
      if (wide(F.name)(name) > w - right) { while (name.length > 2 && wide(F.name)(`${name}…`) > w - right) name = name.slice(0, -1); name += '…'; }
      g.font = F.name; g.fillStyle = L.fg; g.fillText(name, x, mid);
      let at = x + g.measureText(name).width + 6;
      if (b.verified) { strokeIcon(g, P.ver, at, mid - 7.5, 15, '#0095f6', 2, true); strokeIcon(g, P.tick, at, mid - 7.5, 15, '#ffffff', 2.2); at += 21; }
      if (time) { g.font = F.text; g.fillStyle = L.mut; g.fillText(time, at, mid); at += g.measureText(time).width + 6; }
      if (tag) { g.font = F.pill; const tw = g.measureText(tag).width; g.fillStyle = L.pill; g.beginPath(); g.roundRect(at, mid - 10, tw + 14, 20, 6); g.fill(); g.fillStyle = '#4a9ff5'; g.fillText(tag, at + 7, mid); }
      if (S.dots) { g.fillStyle = '#999999'; for (const d of [-5.5, 0, 5.5]) { g.beginPath(); g.arc(S.width - 25.5 + d, mid, 1.6, 0, 7); g.fill(); } }
      let cy = t + 22.5;
      if (it.lines.length) { cy += 3; g.font = F.text; g.fillStyle = L.fg; it.lines.forEach((l, i) => g.fillText(l, x, cy + i * 21 + 10.5)); cy += it.lines.length * 21; }
      if (it.pic) { cy += 8; g.save(); g.beginPath(); g.roundRect(x, cy, w, it.pic, 8); g.save(); g.clip(); cover(g, it.im, x, cy, w, it.pic); g.restore(); g.strokeStyle = L.bd; g.lineWidth = 0.8; g.stroke(); g.restore(); cy += it.pic; }
      cy += 12;
      let ax = x - 2;
      g.font = F.act;
      for (const [k, path] of [['likes', P.heart], ['comments', P.cmt], ['reposts', P.rep], ['shares', P.snd]]) {
        const hot = k === 'likes' && b.liked;
        const color = hot ? '#ff3040' : L.act;
        strokeIcon(g, path, ax, cy + 1, 18, color, 1.8, hot);
        ax += 18;
        const n = Core.fmtNum(b[k], S.ulang);
        if (n) { g.fillStyle = color; g.fillText(n, ax + 5, cy + 10.5); ax += 5 + g.measureText(n).width; }
        ax += 18;
      }
    }
  }
  function sheet(S, blocks, scale, alone) {
    const l = layout(S, blocks, alone);
    // Trình duyệt không vẽ được ảnh cao quá 32.000 điểm: bài rất dài thì giảm độ nét
    const k = Math.min(scale, 32000 / l.h);
    const c = canvas(S.width * k, l.h * k);
    const g = c.getContext('2d');
    g.fillStyle = LOOK[S.theme].bg; g.fillRect(0, 0, c.width, c.height);
    g.scale(k, k);
    paint(g, S, l.items);
    return { c, items: l.items, k };
  }

  // ===== BẢNG THREADS =====
  const T = { theme: 'dark', ulang: 'vi', width: 600, divider: true, dots: true, scale: 3, mode: 'ai', topic: '', comments: 5, parts: 1, lang: 'vi', reply: true, blocks: null, prev: null, open: '', touched: false, side: '', hist: null };
  const byId = (id) => T.blocks.find((b) => b.id === id);
  const hint = 'Điền vào đây';
  function blocks() {
    if (T.blocks) return T.blocks;
    const head = newBlock({ kind: 'post', text: hint, liked: true }, makeAvatar);
    const list = [head, newBlock({ text: hint }, makeAvatar), newBlock({ text: hint }, makeAvatar), newBlock({ reply: true, author: true, name: head.name, avatar: head.avatar, text: hint })];
    Core.randTimes(list);
    T.blocks = list; T.open = head.id;
    return list;
  }
  // Kho avatar vừa nạp xong mà người dùng chưa sửa gì thì thay luôn avatar tự vẽ
  function freshFaces() {
    if (T.touched || !T.blocks || !pool.bag.size()) return false;
    faces(T.blocks, false);
    return true;
  }
  function faces(list, names) {
    const head = list[0];
    list.forEach((b, i) => { if (i && (b.author || b.kind === 'post')) return; if (names) b.name = Core.randName(); b.avatar = makeAvatar(); });
    list.forEach((b, i) => { if (i && (b.kind === 'post' || (b.author && b.reply))) Object.assign(b, { name: head.name, avatar: head.avatar }); });
  }
  function setBlocks(list) { T.prev = T.blocks; T.blocks = list; T.touched = true; T.open = list[0].id; }
  const history = async () => { if (!T.hist) { const h = await store.get('threads'); T.hist = Array.isArray(h) ? h : []; } return T.hist; };
  async function keep() {
    const list = await history();
    list.unshift({ id: Core.uid(), ts: Date.now(), title: (T.blocks[0].text || 'Bài trống').slice(0, 80), theme: T.theme, ulang: T.ulang, width: T.width, blocks: JSON.parse(JSON.stringify(T.blocks)) });
    list.splice(40);
    // Ảnh kèm trong lịch sử chiếm chỗ: quá 40 MB thì bỏ ảnh ở các bài cũ nhất
    for (let i = list.length - 1, n = JSON.stringify(list).length; i > 0 && n > 40e6; i--) list[i].blocks.forEach((b) => { n -= (b.image || '').length; b.image = ''; });
    await store.set('threads', list);
  }
  const label = (b, i) => (i === 0 ? 'Bài đăng' : b.reply ? 'Trả lời' : b.kind === 'post' ? `Phần ${T.blocks.slice(0, i + 1).filter((x) => x.kind === 'post').length}` : `Bình luận ${T.blocks.slice(0, i + 1).filter((x) => x.kind === 'comment' && !x.reply).length}`);

  const modes = () => {
    if (T.mode === 'ai') return `<textarea class="text-input" rows="2" data-t="topic" placeholder="Chủ đề">${esc(T.topic)}</textarea>
      <div class="an-row"><label>Bình luận<select class="select-input" data-t="comments">${opts(Array.from({ length: 13 }, (_, i) => [i, i]), T.comments)}</select></label><label>Số phần<select class="select-input" data-t="parts">${opts([1, 2, 3, 4, 5].map((i) => [i, i]), T.parts)}</select></label><label>Ngôn ngữ<select class="select-input" data-t="lang">${opts([['vi', 'Tiếng Việt'], ['en', 'English']], T.lang)}</select></label>
      <label class="tool-check"><input type="checkbox" data-t="reply" ${T.reply ? 'checked' : ''} />Tác giả trả lời</label><button type="button" class="btn-primary" data-act="viet">Viết</button></div>`;
    if (T.mode === 'doc') return '<div class="an-row"><button type="button" class="btn-primary" data-act="doc">Chọn ảnh chụp</button></div>';
    if (T.mode === 'tay') return '<div class="an-row"><button type="button" class="btn-secondary" data-do2="blank">Bài trống</button></div>';
    return `<div class="an-hist">${(T.hist || []).map((x) => `<div data-h="${esc(x.id)}"><button type="button" data-hopen><b>${esc(x.title)}</b><span>${new Date(x.ts).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })} · ${x.blocks.length} khối</span></button>${ib('data-hdel', 'del', 'Xóa')}</div>`).join('') || '<div class="lib-empty">Chưa có bài nào</div>'}</div>`;
  };
  function blockHtml(b, i) {
    const on = T.open === b.id;
    const n = T.blocks.length;
    const head = `<header><button type="button" data-b="open"><img src="${esc(srcOf(b.avatar))}" alt="" /><b>${label(b, i)}</b><span>${esc(b.text.replace(/\s+/g, ' ').slice(0, 60))}</span></button>${ib('data-b="up"', 'up', 'Lên', i === 0)}${ib('data-b="down"', 'down', 'Xuống', i === n - 1)}${ib('data-b="hide"', b.hidden ? 'off' : 'eye', b.hidden ? 'Hiện' : 'Ẩn')}${ib('data-b="dup"', 'dup', 'Nhân đôi')}${ib('data-b="del"', 'del', 'Xóa', n < 2)}</header>`;
    if (!on) return `<section class="an-block ${b.hidden ? 'dim' : ''}" data-id="${b.id}">${head}</section>`;
    const chk = (k, name, off) => `<label class="tool-check ${off ? 'dim' : ''}"><input type="checkbox" data-c="${k}" ${b[k] ? 'checked' : ''} ${off ? 'disabled' : ''} />${name}</label>`;
    return `<section class="an-block on ${b.hidden ? 'dim' : ''}" data-id="${b.id}">${head}
      <div class="an-row"><span class="an-pair">${ib('data-b="face"', 'dice', 'Avatar khác')}${ib('data-b="facefile"', 'pic', 'Chọn ảnh avatar')}</span><span class="an-pair grow"><input type="text" class="text-input" data-f="name" value="${esc(b.name)}" title="Tên tài khoản" />${ib('data-b="name"', 'dice', 'Tên khác')}</span><input type="text" class="text-input an-time" data-f="time" value="${esc(b.time)}" title="Thời gian, ví dụ 3h, 25m, 2d" /></div>
      <textarea class="text-input" rows="3" data-f="text">${esc(b.text)}</textarea>
      <div class="an-row">${b.image ? `<span class="an-pic"><img src="${esc(srcOf(b.image))}" alt="" /><button type="button" data-b="nopic" title="Bỏ ảnh">✕</button></span>` : ''}<button type="button" class="btn-secondary" data-b="pic">Ảnh kèm</button>${ib('data-b="gallery"', 'clock', 'Chọn ảnh đã dùng hoặc trong dự án')}${T.side === 'gallery' ? `<div class="an-gal">${gallery().map((s) => `<img src="${esc(srcOf(s))}" data-gal="${esc(s)}" loading="lazy" alt="" />`).join('') || '<div class="lib-empty">Chưa có ảnh nào</div>'}</div>` : ''}</div>
      <div class="an-row an-nums">${[['likes', 'Thích'], ['comments', 'Bình luận'], ['reposts', 'Đăng lại'], ['shares', 'Chia sẻ']].map(([k, name]) => `<label>${name}<input type="number" min="0" class="text-input" data-f="${k}" value="${Number(b[k]) || 0}" /></label>`).join('')}${ib('data-b="stats"', 'dice', 'Số khác')}</div>
      <div class="an-row">${chk('liked', 'Tim đỏ')}${chk('verified', 'Tick xanh')}${chk('author', 'Tác giả')}${chk('reply', 'Trả lời khối trên', i === 0 || b.kind !== 'comment')}</div>
      <div class="an-row">${b.kind === 'post' ? '<button type="button" class="btn-secondary" data-b="part">+ Phần</button>' : ''}<button type="button" class="btn-secondary" data-b="reply">+ Trả lời</button></div></section>`;
  }
  const gallery = () => [...new Set([...(T.blocks || []).map((b) => b.image), ...(T.hist || []).flatMap((x) => x.blocks.map((b) => b.image)), ...C().state.mediaLibrary.filter((m) => m.type === 'image' && m.made !== 'threads').map((m) => m.filePath)].filter(Boolean))].slice(0, 60);
  const oldComments = () => (T.hist || []).flatMap((x) => x.blocks.filter((b) => b.kind === 'comment' && b.text)).slice(0, 80);
  function threadsHtml() {
    const list = blocks();
    return `${seg('data-mode', [['ai', 'AI viết'], ['doc', 'Đọc ảnh chụp'], ['tay', 'Tự viết'], ['cu', 'Lịch sử']], T.mode)}${modes()}
      <div class="sc-two an-two"><div class="sc-left an-prev"><canvas data-view></canvas></div><div class="sc-right">
      <div class="an-row"><select class="select-input" data-t="theme" title="Giao diện">${opts([['dark', 'Nền tối'], ['light', 'Nền sáng']], T.theme)}</select><select class="select-input" data-t="ulang" title="Chữ giao diện">${opts([['vi', '19 giờ · Tác giả'], ['en', '19h · Author']], T.ulang)}</select><select class="select-input" data-t="width" title="Khổ ảnh">${opts([[430, 'Hẹp 430'], [600, 'Vừa 600'], [760, 'Rộng 760']], T.width)}</select><select class="select-input" data-t="scale" title="Độ nét">${opts([[2, 'Nét 2x'], [3, 'Nét 3x'], [4, 'Nét 4x']], T.scale)}</select></div>
      <div class="an-row"><label class="tool-check"><input type="checkbox" data-t="divider" ${T.divider ? 'checked' : ''} />Kẻ ngang</label><label class="tool-check"><input type="checkbox" data-t="dots" ${T.dots ? 'checked' : ''} />Dấu ···</label></div>
      <div class="an-row an-rand">${[['who', 'Tên, avatar'], ['num', 'Số liệu'], ['time', 'Giờ']].map(([k, n]) => `<button type="button" class="btn-secondary" data-do2="${k}">${icon(I.dice)}${n}</button>`).join('')}</div>
      <div class="an-row"><span class="grow" data-an-count>${countText()}</span>${ib('data-act="avdir"', 'dir', 'Chọn thư mục avatar')}${ib('data-act="avfile"', 'pic', 'Chọn nhiều ảnh avatar')}</div>
      <div class="an-blocks">${list.map(blockHtml).join('')}</div>
      <div class="an-row"><button type="button" class="btn-secondary" data-do2="add">+ Bình luận</button><button type="button" class="btn-secondary" data-do2="old">+ Từ lịch sử</button><span class="grow"></span>${ib('data-do2="undo"', 'undo', 'Hoàn tác nội dung', !T.prev)}${ib('data-do2="keep"', 'save', 'Lưu vào lịch sử')}</div>
      ${T.side === 'old' ? `<div class="an-hist">${oldComments().map((b, i) => `<div><button type="button" data-old="${i}"><b>${esc(b.name)}</b><span>${esc(b.text.slice(0, 90))}</span></button></div>`).join('') || '<div class="lib-empty">Chưa có bình luận nào</div>'}</div>` : ''}
      </div></div>`;
  }
  let drawAt = 0;
  function view() {
    const c = document.querySelector('[data-view]');
    if (!c || !T.blocks) return;
    const w = Math.max(120, c.parentElement.clientWidth);
    const r = sheet(T, T.blocks, Math.min(2, (w * (root.devicePixelRatio || 1)) / T.width));
    c.width = r.c.width; c.height = r.c.height;
    c.style.width = `${w}px`;
    c.getContext('2d').drawImage(r.c, 0, 0);
    c.spots = r.items.map((it) => [it.y, it.y + it.h, it.b.id]);
  }
  function show() {
    cancelAnimationFrame(drawAt);
    drawAt = requestAnimationFrame(view);
    loadAll(T.blocks.flatMap((b) => [b.avatar, b.image])).then(() => { cancelAnimationFrame(drawAt); drawAt = requestAnimationFrame(view); });
  }
  const act = (fn) => async (...a) => { try { await fn(...a); } catch (err) { C().toast(err.message); } };
  function threadsBind(el, _v, redo) {
    const again = () => { T.touched = true; redo(); };
    show();
    all(el, '[data-mode]', 'click', async (b) => { T.mode = b.dataset.mode; if (T.mode === 'cu') await history(); redo(); });
    all(el, '[data-t]', 'input', (x) => { const k = x.dataset.t; T[k] = x.type === 'checkbox' ? x.checked : ['comments', 'parts', 'width', 'scale'].includes(k) ? Number(x.value) : x.value; if (!['topic', 'comments', 'parts', 'lang', 'reply', 'scale'].includes(k)) show(); });
    all(el, '[data-view]', 'click', (c, e) => { const r = c.getBoundingClientRect(); const y = ((e.clientY - r.top) / r.height) * (c.spots.at(-1)[1] + 4); const hit = c.spots.find(([a, b]) => y >= a && y < b); if (!hit) return; T.open = hit[2]; redo(); setTimeout(() => { const s = document.querySelector('.an-block.on'); if (s) s.scrollIntoView({ block: 'nearest' }); }, 60); });
    all(el, '[data-do2]', 'click', act(async (b) => {
      const k = b.dataset.do2;
      if (k === 'blank') { setBlocks([newBlock({ kind: 'post' }, makeAvatar)]); return redo(); }
      if (k === 'who') faces(T.blocks, true);
      if (k === 'num') T.blocks.forEach((x, i) => Object.assign(x, Core.randStats(Core.statKind(x, i))));
      if (k === 'time') Core.randTimes(T.blocks);
      if (k === 'add') { const n = newBlock({}, makeAvatar); T.blocks.push(n); T.open = n.id; }
      if (k === 'old') { await history(); T.side = T.side === 'old' ? '' : 'old'; }
      if (k === 'undo') { [T.blocks, T.prev] = [T.prev, T.blocks]; T.open = T.blocks[0].id; }
      if (k === 'keep') { await keep(); return C().toast('Đã lưu vào lịch sử'); }
      again();
    }));
    all(el, '[data-old]', 'click', (b) => { const n = { ...oldComments()[Number(b.dataset.old)], id: Core.uid(), reply: false }; T.blocks.push(n); T.open = n.id; again(); });
    all(el, '[data-h]', 'click', act(async (d, e) => {
      const x = T.hist.find((q) => q.id === d.dataset.h);
      if (e.target.closest('[data-hdel]')) { T.hist = T.hist.filter((q) => q !== x); await store.set('threads', T.hist); return redo(); }
      setBlocks(JSON.parse(JSON.stringify(x.blocks))); Object.assign(T, { theme: LOOK[x.theme] ? x.theme : T.theme, ulang: x.ulang || T.ulang, width: Number(x.width) || T.width });
      redo();
    }));
    all(el, '.an-block', 'input', (s, e) => { const f = e.target.dataset.f; if (!f) return; const b = byId(s.dataset.id); T.touched = true; b[f] = Core.STATS.includes(f) ? Math.max(0, parseInt(e.target.value, 10) || 0) : e.target.value; show(); });
    all(el, '[data-c]', 'change', (x) => { byId(x.closest('.an-block').dataset.id)[x.dataset.c] = x.checked; again(); });
    all(el, '[data-gal]', 'click', act(async (x) => { const b = byId(x.closest('.an-block').dataset.id); b.image = /^data:/.test(x.dataset.gal) ? x.dataset.gal : await shrink(x.dataset.gal, 1600); T.side = ''; again(); }));
    all(el, '[data-b]', 'click', act(async (x) => {
      const b = byId(x.closest('.an-block').dataset.id);
      const L = T.blocks;
      const i = L.indexOf(b);
      const k = x.dataset.b;
      if (k === 'open') { T.open = T.open === b.id ? '' : b.id; T.side = ''; return redo(); }
      if (k === 'up') [L[i - 1], L[i]] = [L[i], L[i - 1]];
      if (k === 'down') [L[i + 1], L[i]] = [L[i], L[i + 1]];
      if (k === 'hide') b.hidden = !b.hidden;
      if (k === 'dup') L.splice(i + 1, 0, { ...b, id: Core.uid() });
      if (k === 'del') L.splice(i, 1);
      if (k === 'face') b.avatar = makeAvatar();
      if (k === 'name') b.name = Core.randName();
      if (k === 'stats') Object.assign(b, Core.randStats(Core.statKind(b, i)));
      if (k === 'nopic') b.image = '';
      if (k === 'facefile' || k === 'pic') { const [f] = await pickFiles(); if (!f) return; if (k === 'pic') b.image = await shrink(f.filePath, 1600); else b.avatar = await shrink(f.filePath, 160, 'image/jpeg', 0.9, true); }
      if (k === 'gallery') { await history(); T.side = T.side === 'gallery' ? '' : 'gallery'; return redo(); }
      if (k === 'part') { let end = i; while (L[end + 1] && L[end + 1].kind === 'post') end += 1; const h = L[0]; const n = newBlock({ kind: 'post', name: h.name, avatar: h.avatar, time: h.time, verified: h.verified, author: h.author, ...Core.randStats('part') }); L.splice(end + 1, 0, n); T.open = n.id; }
      if (k === 'reply') { const n = newBlock({ reply: true, author: true, name: L[0].name, avatar: L[0].avatar }); L.splice(i + 1, 0, n); T.open = n.id; }
      L[0].reply = false;
      again();
    }));
  }
  async function readShots() {
    needAi('vision');
    const files = (await pickFiles(true)).slice(0, 30);
    if (!files.length) return '';
    const out = [];
    for (let i = 0; i < files.length; i += 5) {
      say(`Đang đọc ${Math.min(i + 5, files.length)}/${files.length} ảnh`, i / files.length);
      const shots = [];
      for (const f of files.slice(i, i + 5)) shots.push(await shrink(f.filePath, 1600));
      check();
      const [imageBase64, ...more] = shots;
      const res = await C().callAi('vision', (cfg) => C().api.analyzeFrame({ ...cfg, imageBase64, more, prompt: Core.readPrompt(i > 0) }));
      check();
      const r = root.FrameLabForms.parseJson(res.text);
      (Array.isArray(r) ? r : r.blocks || []).forEach((x) => { if (i > 0 && x.role === 'head') x.role = 'comment'; out.push(x); });
    }
    setBlocks(Core.toBlocks(out, makeAvatar));
    await keep();
    return `Đã đọc ${T.blocks.length} khối`;
  }
  async function write(o) {
    needAi('script');
    say('AI đang viết', null);
    const list = Core.toBlocks(await K.askAi(Core.writePrompt(o)), makeAvatar);
    check();
    Core.randTimes(list);
    setBlocks(list);
    await keep();
  }
  const on = (v) => v === true || v === 'true' || v === 1;
  async function runThreads(v, what) {
    if (what === 'avdir' || what === 'avfile') return chooseAvatars(what === 'avdir');
    if (what === 'doc') return readShots();
    if (what === 'viet') { await loadPool(); await write(T); return 'Đã viết xong'; }
    // Agent gửi nội dung và cách trình bày qua tùy chọn; người dùng bấm nút thì lấy từ bảng
    await loadPool();
    const num = (x, list, d) => (list.includes(Number(x)) ? Number(x) : d);
    if (v.theme) T.theme = LOOK[v.theme] ? v.theme : T.theme;
    if (v.lang) T.ulang = v.lang === 'en' ? 'en' : 'vi';
    if (v.width) T.width = num(v.width, [430, 600, 760], T.width);
    if (v.scale) T.scale = num(v.scale, [2, 3, 4], T.scale);
    for (const k of ['divider', 'dots']) if (v[k] !== null) T[k] = on(v[k]);
    if (v.blocks) {
      const list = Core.toBlocks(typeof v.blocks === 'string' ? root.FrameLabForms.parseJson(v.blocks) : v.blocks, makeAvatar);
      const faceOf = new Map();
      for (const b of list) {
        if (b.image) b.image = await shrink(refOf(b.image), 1600);
        if (b.avatar && !/^data:/.test(b.avatar)) { if (!faceOf.has(b.avatar)) faceOf.set(b.avatar, await shrink(refOf(b.avatar), 160, 'image/jpeg', 0.9, true)); b.avatar = faceOf.get(b.avatar); }
      }
      setBlocks(list);
      await keep();
    } else if (v.topic) await write({ topic: v.topic, comments: Math.max(0, Math.min(12, Number(v.comments ?? 5))), parts: Math.max(1, Math.min(5, Number(v.parts) || 1)), lang: v.lang === 'en' ? 'en' : 'vi', reply: v.reply === null || on(v.reply) });
    const list = blocks().filter((b) => !b.hidden);
    if (!list.length) throw new Error('Mọi khối đang ẩn');
    await loadAll(list.flatMap((b) => [b.avatar, b.image]));
    const split = what === 'tach';
    const parts = split ? list.map((b) => [b]) : [list];
    for (let i = 0; i < parts.length; i++) {
      check();
      say('Đang vẽ', i / parts.length);
      await K.saveCanvas(sheet(T, parts[i], T.scale, split).c, split ? `Threads ${String(i + 1).padStart(2, '0')}` : 'Threads');
    }
    return `Đã thêm ${parts.length} ảnh vào Tệp phương tiện`;
  }

  // ===== ẢNH TÍNH NĂNG =====
  const [W, H] = [1080, 1440];
  const S = { tab: 'folder', wall: 'b5', folder: 'Cày band', hook: Core.HOOKS[0], apps: [
    { name: 'Babbel', lines: ['Học bài ngắn gọn mười lăm phút mỗi ngày', 'Bản free giới hạn bài học nên hơi bất tiện'] }, { name: 'Spotify', lines: ['Nghe podcast luyện nghe lúc đi đường', 'Đang nghe cuốn mà dính quảng cáo hơi cụt hứng tí'] },
    { name: 'Duolingo', lines: ['Có chuỗi ngày học nên lười cũng phải mở app', 'Quảng cáo chen giữa bài hơi nhiều'] }, { name: 'Cake', lines: ['Luyện câu giao tiếp qua trích đoạn phim siêu cuốn', 'Chỉ học ngắt quãng từng câu nên khó luyện thi'] }], tour: [], ls: 'outline', extra: '' };
  const my = { icons: {}, walls: [], ready: null };
  const iconOf = (a) => a.icon || my.icons[Core.key(a.name)] || '';
  function openMine() {
    if (!my.ready) my.ready = Promise.all([store.get('icon'), store.get('nen'), store.get('slide')]).then(([ic, wl, s]) => {
      if (ic && typeof ic === 'object') my.icons = ic;
      if (Array.isArray(wl)) my.walls = wl.filter((x) => /^data:image\//.test(x));
      if (s && Array.isArray(s.apps)) Object.assign(S, { wall: String(s.wall || 'b5'), folder: String(s.folder || ''), hook: String(s.hook || ''), ls: s.ls === 'box' ? 'box' : 'outline', extra: String(s.extra || ''), apps: s.apps.slice(0, 9).map((a) => ({ name: String(a.name || ''), lines: (a.lines || []).map(String).slice(0, 4) })) });
      else S.wall = pick(wallKeys());
    });
    return my.ready;
  }
  let saveAt = 0;
  const keepSlides = () => { clearTimeout(saveAt); saveAt = setTimeout(() => store.set('slide', { wall: S.wall, folder: S.folder, hook: S.hook, ls: S.ls, extra: S.extra, apps: S.apps.map(({ name, lines }) => ({ name, lines })) }), 600); };

  // Hình nền dựng sẵn
  const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lg = (c, stops) => { const g = c.createLinearGradient(0, 0, 0, H); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  const glow = (c, x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  const hills = (c, y, col, amp, seed) => { const r = rng(seed); c.fillStyle = col; c.beginPath(); c.moveTo(0, H); c.lineTo(0, y); for (let x = 0; x <= W; x += 120) c.lineTo(x, y - r() * amp); c.lineTo(W, H); c.fill(); };
  const stars = (c, n, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; c.beginPath(); c.arc(r() * W, r() * H * 0.75, r() * 2.4 + 0.4, 0, 7); c.fill(); } };
  const WALLS = [
    (c) => { lg(c, ['#7aa7c7', '#3e7a5d', '#2b5e3f', '#1e3b2a']); glow(c, 540, 300, 420, '#ffffffaa'); hills(c, 900, '#2f6b4a', 220, 3); glow(c, 520, 700, 180, '#e8f4ff88'); },
    (c) => { lg(c, ['#ece4d6', '#ddd2bf']); const r = rng(4); c.strokeStyle = '#0000000c'; c.lineWidth = 3; for (let i = 0; i < 500; i++) { c.beginPath(); const x = r() * W; const y = r() * H; c.moveTo(x, y); c.quadraticCurveTo(x + 40, y + r() * 30, x + r() * 90, y + r() * 20); c.stroke(); } },
    (c) => { lg(c, ['#06243d', '#0b4a6e', '#0e6b8f', '#0a3550']); c.strokeStyle = '#ffffff22'; c.lineWidth = 5; for (let y = 80; y < H; y += 60) { c.beginPath(); for (let x = 0; x <= W; x += 20) c.lineTo(x, y + Math.sin(x / 80 + y) * 12); c.stroke(); } },
    (c) => { lg(c, ['#1b1430', '#7a2f3b', '#e0753a', '#f6c35b']); glow(c, 540, 860, 230, '#fff1b8dd'); hills(c, 1050, '#1c1222', 40, 7); },
    (c) => { lg(c, ['#060a1f', '#16163d', '#2c2552']); stars(c, 300, 9); c.fillStyle = '#ffffff10'; c.beginPath(); c.ellipse(540, 700, 900, 140, -0.6, 0, 7); c.fill(); },
    (c) => { lg(c, ['#b9d6e8', '#6aa6c8', '#2f6f93', '#1a4057']); hills(c, 1000, '#d8c7a3', 60, 13); c.fillStyle = '#e9dcc0'; c.fillRect(0, 1150, W, 300); },
    (c) => { lg(c, ['#a6c0cf', '#6f8f6a', '#3d6b3a', '#24452a']); hills(c, 760, '#5d7f52', 200, 5); hills(c, 980, '#3e6436', 160, 11); hills(c, 1200, '#28482a', 120, 15); },
    (c) => { lg(c, ['#3b3520', '#8a7a3c', '#d8c37a', '#4a4026']); glow(c, 600, 500, 500, '#fff3c066'); },
    (c) => { lg(c, ['#1a2d1c', '#3f5c2c', '#203a1e']); const r = rng(22); const col = ['#e05a8a', '#f28bb0', '#c23b6b', '#ffd1e0']; for (let i = 0; i < 90; i++) { c.fillStyle = col[Math.floor(r() * 4)]; c.beginPath(); c.arc(r() * W, r() * H, 10 + r() * 28, 0, 7); c.fill(); } },
    (c) => { lg(c, ['#2a1a3e', '#a8326b', '#f06c7a', '#ffb07a']); hills(c, 1100, '#1f1222', 70, 17); },
    (c) => { lg(c, ['#9cc6e6', '#4f8fb8', '#2a6b5e', '#174539']); hills(c, 700, '#3a6f8a', 300, 19); c.fillStyle = '#1b5e74aa'; c.fillRect(0, 1050, W, 400); },
    (c) => { lg(c, ['#03121f', '#062a3a', '#0a1f2e']); glow(c, 300, 500, 500, '#19d3a255'); glow(c, 800, 700, 460, '#5b6cff44'); stars(c, 120, 31); }
  ];
  const wallKeys = () => [...my.walls.map((_, i) => `u${i}`), ...WALLS.map((_, i) => `b${i}`)];
  const built = new Map();
  const wallAt = (i) => { if (!built.has(i)) { const c = canvas(W, H); WALLS[i](c.getContext('2d')); built.set(i, c); } return built.get(i); };
  const wallImg = () => (S.wall[0] === 'u' && got(my.walls[Number(S.wall.slice(1))])) || wallAt(WALLS[Number(S.wall.slice(1))] && S.wall[0] === 'b' ? Number(S.wall.slice(1)) : 0);
  const wallThumbs = new Map();
  const wallThumb = (i) => { if (!wallThumbs.has(i)) { const t = canvas(92, 124); cover(t.getContext('2d'), wallAt(i), 0, 0, 92, 124); wallThumbs.set(i, t.toDataURL('image/jpeg', 0.8)); } return wallThumbs.get(i); };

  const HAND = 'Patrick Hand';
  const shadow = (c, b, y = 3, a = 0.5) => { c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = b; c.shadowOffsetY = y; };
  const plainInk = (c) => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; };
  const soft = { from: null, c: null };
  function backdrop(c) {
    const im = wallImg();
    if (soft.from !== im) { soft.c = canvas(W, H); const g = soft.c.getContext('2d'); g.filter = 'blur(34px)'; cover(g, im, -90, -90, W + 180, H + 180); g.filter = 'none'; g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 0, W, H); soft.from = im; }
    c.drawImage(soft.c, 0, 0);
  }
  // Chữ viết tay căn giữa trong khối, khối neo trái, phải hoặc giữa
  function hand(c, t, anchor, x, y, size, maxW, lh = 1.38) {
    c.font = `${size}px '${Ass.fontInfo(HAND).face}', cursive`;
    const ls = Core.wrap((s) => c.measureText(s).width, t, maxW);
    if (!ls.length) return;
    const bw = Math.max(...ls.map((l) => c.measureText(l).width));
    const cx = anchor === 'l' ? x + bw / 2 : anchor === 'r' ? x - bw / 2 : x;
    c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = '#ffffff'; shadow(c, size * 0.3, 2, 0.55);
    ls.forEach((l, i) => c.fillText(l, cx, y + i * size * lh));
    plainInk(c);
  }
  function appIcon(c, a, x, y, s) {
    c.save(); c.beginPath(); c.roundRect(x, y, s, s, s * 0.225); c.clip();
    const im = got(iconOf(a));
    if (im) cover(c, im, x, y, s, s);
    else {
      const h = Core.hue(a.name);
      const g = c.createLinearGradient(x, y, x, y + s);
      g.addColorStop(0, h); g.addColorStop(1, `${h}cc`);
      c.fillStyle = '#000000'; c.fillRect(x, y, s, s); c.fillStyle = g; c.fillRect(x, y, s, s);
      c.fillStyle = '#ffffff'; c.font = `800 ${s * 0.36}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(Core.initials(a.name), x + s / 2, y + s / 2 + s * 0.02);
    }
    c.restore();
  }
  function drawCover(c) {
    backdrop(c);
    hand(c, S.folder, 'c', W / 2, 118, 104, 960, 1.2);
    hand(c, S.hook, 'c', W / 2, 300, 60, 600);
    const rows = Math.max(2, Math.ceil(S.apps.length / 3));
    const k = rows > 2 ? 0.86 : 1;
    const [ic, dx, dy, bw] = [190 * k, 286 * k, 316 * k, 864];
    const bh = rows * dy + (rows > 2 ? 120 : 128);
    const by = Math.min(530, H - 70 - bh);
    c.beginPath(); c.roundRect((W - bw) / 2, by, bw, bh, 72); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill();
    S.apps.forEach((a, i) => {
      const cx = W / 2 + ((i % 3) - 1) * dx;
      const y = by + 76 * k + Math.floor(i / 3) * dy;
      c.save(); shadow(c, 22, 8, 0.28); c.beginPath(); c.roundRect(cx - ic / 2, y, ic, ic, ic * 0.225); c.fillStyle = '#000000'; c.fill(); c.restore();
      appIcon(c, a, cx - ic / 2, y, ic);
      c.font = `600 ${30 * k}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = '#ffffff'; shadow(c, 6, 1, 0.45);
      let nm = a.name;
      while (c.measureText(nm).width > dx - 20 && nm.length > 3) nm = `${nm.replace(/…$/, '').slice(0, -1)}…`;
      c.fillText(nm, cx, y + ic + 14); plainInk(c);
    });
  }
  function drawApp(c, a, k) {
    backdrop(c);
    const s = 576;
    const x = (W - s) / 2;
    const y = 468;
    c.save(); shadow(c, 40, 14, 0.35); c.beginPath(); c.roundRect(x, y, s, s, s * 0.225); c.fillStyle = '#000000'; c.fill(); c.restore();
    appIcon(c, a, x, y, s);
    c.font = `700 100px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = '#ffffff'; shadow(c, 18, 3, 0.45); c.fillText(a.name, W / 2, y + s + 40, 980); plainInk(c);
    const L = a.lines.filter((l) => l.trim()).slice(0, 4);
    const A = k % 2 ? 'r' : 'l';
    const B = A === 'l' ? 'r' : 'l';
    const pos = L.length === 4 ? [[A, 110], [B, 268], [A, 1236], [B, 1330]] : L.length === 3 ? [[A, 110], [B, 268], [A, 1250]] : [[A, 170], [B, 1250]];
    L.forEach((l, i) => hand(c, l, pos[i][0], pos[i][0] === 'l' ? 88 : W - 88, pos[i][1], 52, 560));
  }
  function drawTour(c, t, i) {
    const im = got(t.src);
    c.fillStyle = '#111111'; c.fillRect(0, 0, W, H);
    if (!im) return;
    c.save(); c.filter = 'blur(30px) brightness(.6)'; cover(c, im, -60, -60, W + 120, H + 120); c.restore();
    c.save(); c.translate(W / 2, H / 2); c.rotate(((i % 2 ? 1.6 : -1.8) * Math.PI) / 180); c.scale(1.07, 1.07); cover(c, im, -W / 2, -H / 2, W, H); c.restore();
    if (!t.label.trim()) return;
    c.font = `700 58px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const y0 = i === 0 ? H * 0.36 : H * 0.72;
    Core.wrap((s) => c.measureText(s).width, t.label, 880).forEach((l, j) => {
      const y = y0 + j * 76;
      if (S.ls === 'box') { const w = c.measureText(l).width + 44; c.fillStyle = 'rgba(0,0,0,.82)'; c.beginPath(); c.roundRect(W / 2 - w / 2, y - 38, w, 76, 14); c.fill(); c.fillStyle = '#ffffff'; c.fillText(l, W / 2, y + 2); } else { c.lineJoin = 'round'; c.lineWidth = 10; c.strokeStyle = '#000000'; c.strokeText(l, W / 2, y); c.fillStyle = '#ffffff'; c.fillText(l, W / 2, y); }
    });
  }
  const slides = () => (S.tab === 'tour' ? S.tour.map((t, i) => (c) => drawTour(c, t, i)) : [drawCover, ...S.apps.map((a, i) => (c) => drawApp(c, a, i))]);
  const needs = () => Promise.all([Fonts.load(HAND).catch(() => {}), loadAll([...S.apps.map(iconOf), S.wall[0] === 'u' ? my.walls[Number(S.wall.slice(1))] : '', ...S.tour.map((t) => t.src)])]);
  const slideOf = (fn) => { const c = canvas(W, H); fn(c.getContext('2d')); return c; };
  let stripAt = 0;
  function strip() {
    const box = document.querySelector('[data-strip]');
    if (!box) return;
    const list = slides();
    const cells = box.querySelectorAll('canvas');
    const full = canvas(W, H);
    list.forEach((fn, i) => { if (!cells[i]) return; const g = full.getContext('2d'); g.reset(); fn(g); const o = cells[i].getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(full, 0, 0, 270, 360); });
  }
  const showSlides = (now) => { clearTimeout(stripAt); stripAt = setTimeout(strip, now ? 0 : 90); keepSlides(); };

  const picStyle = (a) => { const u = iconOf(a); return u ? `background-image:url(&quot;${esc(srcOf(u))}&quot;)` : `background:${Core.hue(a.name)}`; };
  const icoHtml = (a) => `<i class="an-ico" style="${picStyle(a)}">${iconOf(a) ? '' : esc(Core.initials(a.name))}</i>`;
  const view2 = { add: false };
  function slidesHtml() {
    const tour = S.tab === 'tour';
    const count = tour ? S.tour.length : S.apps.length + 1;
    const strip2 = count ? `<div class="an-strip" data-strip>${Array.from({ length: count }, (_, i) => `<figure><canvas width="270" height="360"></canvas><figcaption>${i + 1}${ib(`data-act="mot-${i}"`, 'save', 'Thêm riêng ảnh này vào dự án')}</figcaption></figure>`).join('')}</div>` : '';
    const top = `${seg('data-tab', [['folder', 'Folder app'], ['tour', 'Tour tính năng']], S.tab)}${strip2}`;
    if (tour) return `${top}<div class="an-row"><button type="button" class="btn-secondary" data-s="tour">+ Ảnh chụp màn hình</button><span class="grow"></span>${seg('data-ls', [['outline', 'Chữ viền'], ['box', 'Nền đen']], S.ls)}</div>
      <div class="an-list">${S.tour.map((t, i) => `<div data-i="${i}"><img src="${esc(srcOf(t.src))}" alt="" /><b>${i + 1}</b><input type="text" class="text-input" data-tl value="${esc(t.label)}" placeholder="${i ? 'Nhãn chữ' : 'Câu hook'}" />${ib('data-ta="up"', 'up', 'Lên', i === 0)}${ib('data-ta="down"', 'down', 'Xuống', i === S.tour.length - 1)}${ib('data-ta="del"', 'del', 'Xóa')}</div>`).join('')}</div>`;
    const have = new Set(S.apps.map((a) => Core.key(a.name)));
    const known = new Set(Object.keys(Core.CAT).map(Core.key));
    const extra = Object.keys(my.icons).filter((k) => !known.has(k));
    return `${top}
      <div class="an-row an-rand"><button type="button" class="btn-secondary" data-s="all">${icon(I.dice)}Cả bài</button><button type="button" class="btn-secondary" data-s="lines">${icon(I.dice)}Nhận xét</button><span class="grow"></span><button type="button" class="btn-primary" data-act="viet" ${S.apps.length ? '' : 'disabled'}>AI viết chữ</button></div>
      <input type="text" class="text-input" data-k="extra" value="${esc(S.extra)}" placeholder="Yêu cầu thêm cho AI" />
      <div class="an-walls"><button type="button" class="an-add" data-s="wall" title="Thêm ảnh nền của bạn">${icon(I.plus)}</button><button type="button" class="an-add" data-s="rndwall" title="Nền ngẫu nhiên">${icon(I.dice)}</button>${my.walls.map((u, i) => `<span><button type="button" data-w="u${i}" class="${S.wall === `u${i}` ? 'active' : ''}" style="background-image:url(&quot;${esc(u)}&quot;)" title="Nền của bạn"></button><button type="button" data-wdel="${i}" title="Xóa nền này">✕</button></span>`).join('')}${WALLS.map((_, i) => `<button type="button" data-w="b${i}" class="${S.wall === `b${i}` ? 'active' : ''}" style="background-image:url(${wallThumb(i)})" title="Nền ${i + 1}"></button>`).join('')}</div>
      <div class="an-row"><span class="an-pair"><input type="text" class="text-input" data-k="folder" value="${esc(S.folder)}" placeholder="Tên thư mục" />${ib('data-s="folder"', 'dice', 'Tên khác')}</span><span class="an-pair grow"><input type="text" class="text-input" data-k="hook" value="${esc(S.hook)}" placeholder="Câu hook" />${ib('data-s="hook"', 'dice', 'Câu khác')}</span></div>
      <div class="an-list">${S.apps.map((a, i) => `<div class="app" data-i="${i}"><button type="button" data-a="icon" title="Đổi icon">${icoHtml(a)}</button><b>${i + 2}</b><input type="text" class="text-input" data-name value="${esc(a.name)}" title="Tên app" />${ib('data-a="rnd"', 'dice', 'Nhận xét khác')}${ib('data-a="up"', 'up', 'Lên', i === 0)}${ib('data-a="down"', 'down', 'Xuống', i === S.apps.length - 1)}${ib('data-a="del"', 'del', 'Xóa')}
        <div>${a.lines.map((l, j) => `<span class="an-pair"><input type="text" class="text-input" data-l="${j}" value="${esc(l)}" placeholder="${j ? 'Chê nhẹ một điểm' : 'Dùng để làm gì'}" />${ib(`data-a="rml" data-j="${j}"`, 'del', 'Xóa dòng')}</span>`).join('')}${a.lines.length < 4 ? '<button type="button" class="an-link" data-a="addl">+ Dòng</button>' : ''}</div></div>`).join('')}</div>
      <div class="an-row"><button type="button" class="btn-secondary" data-s="add" ${S.apps.length >= 9 ? 'disabled' : ''}>+ App (${S.apps.length}/9)</button><button type="button" class="btn-secondary" data-s="pack" title="Tên tệp trùng tên app thì tự khớp">Nạp bộ icon</button></div>
      ${view2.add && S.apps.length < 9 ? `<div class="an-pick">${[...Core.CATS, ...(extra.length ? [['Icon của bạn', 'own', extra]] : [])].map(([t, , l]) => `<h4>${esc(t)}</h4><div>${l.map((n) => `<button type="button" data-add="${esc(n)}" ${have.has(Core.key(n)) ? 'disabled' : ''}>${icoHtml({ name: n })}${esc(n)}</button>`).join('')}</div>`).join('')}<span class="an-pair"><input type="text" class="text-input" data-newapp placeholder="Tên app khác" /><button type="button" class="btn-secondary" data-s="custom">Thêm</button></span></div>` : ''}`;
  }
  const addApp = (name) => { if (S.apps.length < 9) S.apps.push({ name, lines: Core.CAT[name] ? Core.linesFor(name) : ['', ''] }); };
  function slidesBind(el, _v, redo) {
    needs().then(() => showSlides(true));
    const again = () => { keepSlides(); redo(); };
    all(el, '[data-tab]', 'click', (b) => { S.tab = b.dataset.tab; redo(); });
    all(el, '[data-ls]', 'click', (b) => { S.ls = b.dataset.ls; again(); });
    all(el, '[data-k]', 'input', (x) => { S[x.dataset.k] = x.value; showSlides(); });
    all(el, '[data-w]', 'click', (b) => { S.wall = b.dataset.w; again(); });
    all(el, '[data-wdel]', 'click', (b) => { my.walls.splice(Number(b.dataset.wdel), 1); if (S.wall[0] === 'u') S.wall = 'b0'; store.set('nen', my.walls); again(); });
    all(el, '[data-add]', 'click', (b) => { addApp(b.dataset.add); again(); });
    all(el, '[data-s]', 'click', act(async (b) => {
      const k = b.dataset.s;
      if (k === 'all') { S.folder = pick(Core.FOLDERS); S.hook = pick(Core.HOOKS); S.apps = Core.shuffle(Object.keys(Core.CAT)).slice(0, Core.ri(3, 5)).map((name) => ({ name, lines: Core.linesFor(name) })); S.wall = pick(wallKeys().filter((x) => x !== S.wall)); }
      if (k === 'lines') S.apps.forEach((a) => { if (Core.CAT[a.name]) a.lines = Core.linesFor(a.name); });
      if (k === 'folder') S.folder = pick(Core.FOLDERS.filter((x) => x !== S.folder));
      if (k === 'hook') S.hook = pick(Core.HOOKS.filter((x) => x !== S.hook));
      if (k === 'rndwall') S.wall = pick(wallKeys().filter((x) => x !== S.wall));
      if (k === 'add') view2.add = !view2.add;
      if (k === 'custom') { const n = el.querySelector('[data-newapp]').value.trim(); if (!n) return; addApp(n); }
      if (k === 'wall') { const l = await pickFiles(true); if (!l.length) return; for (const f of l) my.walls.unshift(await shrink(f.filePath, 1440, 'image/jpeg', 0.88)); my.walls.splice(24); await store.set('nen', my.walls); S.wall = 'u0'; }
      if (k === 'pack') {
        const l = await pickFiles(true);
        if (!l.length) return;
        const names = new Set(Object.keys(Core.CAT).map(Core.key));
        let hit = 0;
        for (const f of l) { const id = Core.key(f.name.replace(/\.[^.]+$/, '')); if (!id) continue; my.icons[id] = await shrink(f.filePath, 512, 'image/png'); if (names.has(id)) hit += 1; }
        await store.set('icon', my.icons);
        C().toast(`Đã nạp ${l.length} icon, khớp ${hit} app`);
      }
      if (k === 'tour') { const l = (await pickFiles(true)).slice(0, 15 - S.tour.length); if (!l.length) return; for (const f of l) S.tour.push({ src: await shrink(f.filePath, 1600), label: '' }); }
      again();
    }));
    const at = (x) => Number(x.closest('[data-i]').dataset.i);
    all(el, '[data-name]', 'input', (x) => { S.apps[at(x)].name = x.value; showSlides(); });
    all(el, '[data-l]', 'input', (x) => { S.apps[at(x)].lines[Number(x.dataset.l)] = x.value; showSlides(); });
    all(el, '[data-tl]', 'input', (x) => { S.tour[at(x)].label = x.value; showSlides(); });
    const move = (L, i, k) => { if (k === 'up') [L[i - 1], L[i]] = [L[i], L[i - 1]]; if (k === 'down') [L[i + 1], L[i]] = [L[i], L[i + 1]]; if (k === 'del') L.splice(i, 1); };
    all(el, '[data-ta]', 'click', (b) => { move(S.tour, at(b), b.dataset.ta); redo(); });
    all(el, '[data-a]', 'click', act(async (b) => {
      const i = at(b);
      const a = S.apps[i];
      const k = b.dataset.a;
      move(S.apps, i, k);
      if (k === 'rnd') a.lines = Core.linesFor(a.name);
      if (k === 'addl') a.lines.push('');
      if (k === 'rml') a.lines.splice(Number(b.dataset.j), 1);
      if (k === 'icon') { const [f] = await pickFiles(); if (!f) return; my.icons[Core.key(a.name)] = await shrink(f.filePath, 512, 'image/png'); delete a.icon; await store.set('icon', my.icons); }
      again();
    }));
  }
  async function writeSlides() {
    needAi('script');
    say('AI đang viết', null);
    const r = await K.askAi(Core.appsPrompt(S.apps.map((a) => a.name), S.extra.trim()));
    check();
    if (r && r.folder) S.folder = String(r.folder).slice(0, 60);
    if (r && r.hook) S.hook = String(r.hook).slice(0, 200);
    ((r && r.apps) || []).forEach((x, i) => { if (S.apps[i] && x && Array.isArray(x.lines)) S.apps[i].lines = x.lines.map((l) => String(l).slice(0, 200)).slice(0, 4); });
    keepSlides();
  }
  async function runSlides(v, what) {
    await openMine();
    if (what === 'viet') { await writeSlides(); return 'Đã viết xong'; }
    if (v.apps || v.slides || v.hook || v.folder) {
      const list = (x) => { const l = typeof x === 'string' ? root.FrameLabForms.parseJson(x) : x; if (!Array.isArray(l) || !l.length) throw new Error('Cần một danh sách'); return l; };
      if (v.slides) {
        const l = [];
        for (const x of list(v.slides).slice(0, 15)) l.push({ src: await shrink(refOf(x.image || x.mediaId || x), 1600), label: String(x.label || '').slice(0, 200) });
        S.tour = l; S.tab = 'tour';
      } else {
        S.tab = 'folder';
        if (v.apps) { const l = []; for (const x of list(v.apps).slice(0, 9)) { const name = String((x && x.name) || x).slice(0, 40); l.push({ name, lines: Array.isArray(x.lines) ? x.lines.map((s) => String(s).slice(0, 200)).slice(0, 4) : Core.linesFor(name), ...(x.icon ? { icon: await shrink(refOf(x.icon), 512, 'image/png') } : {}) }); } S.apps = l; }
        if (v.folder) S.folder = String(v.folder).slice(0, 60);
        if (v.hook) S.hook = String(v.hook).slice(0, 200);
      }
      if (v.wall && wallKeys().includes(String(v.wall))) S.wall = String(v.wall);
      if (v.label) S.ls = v.label === 'box' ? 'box' : 'outline';
      if (on(v.ai) && S.tab === 'folder') { S.extra = String(v.extra || S.extra); await writeSlides(); }
      keepSlides();
    }
    const list = slides();
    if (!list.length) throw new Error('Chưa có ảnh nào');
    await needs();
    const one = /^mot-(\d+)$/.exec(what);
    const want = one ? [Number(one[1])] : list.map((_, i) => i);
    const name = (S.tab === 'tour' ? 'Tour' : S.folder.trim() || 'Folder app').slice(0, 30);
    for (const i of want) { check(); say('Đang vẽ', want.indexOf(i) / want.length); await K.saveCanvas(slideOf(list[i]), `${name} ${String(i + 1).padStart(2, '0')}`); }
    return `Đã thêm ${want.length} ảnh vào Tệp phương tiện`;
  }

  Tools.add([
    { id: 'threads', g: 9, name: 'Tạo ảnh Threads', opts: [
      { t: 'own', key: 'bang', html: threadsHtml, bind: threadsBind },
      hidden('blocks', 'mảng khối [{role: head | part | comment | reply, name, time ("3h", "25m", "2d"), text, author: true nếu là tác giả, verified, liked, likes, comments, reposts, shares, image, avatar}]; image và avatar là mã hoặc tên ảnh trong Tệp phương tiện. Bỏ trống avatar, name, số liệu thì app tự lấy ngẫu nhiên từ kho avatar của người dùng'),
      hidden('topic', 'chủ đề, dùng khi muốn AI trong app tự viết (cần key trong app)'), hidden('comments', 'số bình luận 0 đến 12, đi với topic'), hidden('parts', 'bài chia mấy phần 1 đến 5, đi với topic'), hidden('reply', 'tác giả có trả lời: true, false, đi với topic'),
      hidden('theme', 'dark, light'), hidden('lang', 'chữ giao diện: vi, en'), hidden('width', '430, 600, 760'), hidden('scale', 'độ nét 2, 3, 4'), hidden('divider', 'kẻ ngang giữa bình luận: true, false'), hidden('dots', 'dấu ba chấm: true, false')
    ], actions: [['run', 'Tạo một ảnh'], ['tach', 'Tách từng ảnh']], run: runThreads },
    { id: 'anh-tinh-nang', g: 9, name: 'Ảnh tính năng', opts: [
      { t: 'own', key: 'bang', html: slidesHtml, bind: slidesBind },
      hidden('apps', 'kiểu Folder app: tối đa 9 mục [{name, lines: [dùng làm gì, chê nhẹ một điểm], icon: mã ảnh}]; ra 1 ảnh bìa và mỗi app một ảnh 1080x1440'), hidden('folder', 'tên thư mục trên bìa, 1 đến 3 từ'), hidden('hook', 'câu hook trên bìa, 6 đến 12 từ'), hidden('wall', 'nền dựng sẵn b0 đến b11, nền của người dùng u0, u1...'),
      hidden('slides', 'kiểu Tour tính năng: tối đa 15 mục [{image: mã hoặc tên ảnh trong Tệp phương tiện, label: nhãn chữ}]; mục đầu là bìa'), hidden('label', 'kiểu nhãn của Tour: outline, box'), hidden('ai', 'true: AI trong app viết lại chữ cho Folder app'), hidden('extra', 'yêu cầu thêm cho AI')
    ], actions: [['run', 'Tạo bộ ảnh']], run: runSlides }
  ]);
  // Mở bảng: đọc lại thư mục avatar, nạp icon và nền đã cất
  root.FrameLabAnh = {
    enter(id) {
      if (id === 'threads') loadPool().then(() => { if (freshFaces()) redraw(); }).catch(() => {});
      if (id === 'anh-tinh-nang') openMine().then(redraw).catch(() => {});
    },
    pool, T, S, sheet, slideOf, slides, loadPool, makeAvatar
  };
})(window);
