/* FrameLab Studio - Bảng Âm thanh và Nhãn dán: thư viện tích hợp sẵn và tìm nhạc miễn phí trên mạng */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./library-catalog'), require('./html-safe'), require('./kho-catalog'), require('./covers'));
  else root.FrameLabLibraryPanel = factory(root.FrameLabLibrary, root.FrameLabHtml, root.FrameLabKho, root.FrameLabCovers);
})(typeof self !== 'undefined' ? self : this, function (Library, Html, Kho, Covers) {
  const esc = Html.escapeHtml;
  const SYNTH = 'Tổng hợp';
  const isKho = (item) => /^k[a-z]_/.test(item.id);
  const assetUrl = (item) => (isKho(item) ? Kho.BASE + item.file : `../assets/library/${item.file}`);
  const thumbUrl = (item) => assetUrl(item).replace(/\.webm$/, '.webp');
  const LISTS = { music: [...Library.MUSIC, ...Kho.MUSIC], sfx: [...Library.SFX, ...Kho.SFX], sticker: [...Library.STICKERS, ...Kho.STICKERS], animated: Kho.ANIMATED };
  // Nhạc trong kho riêng của người dùng: { items, sync }
  const MINE = 'Kho chung';
  const mine = { items: [], sync: null, left: null };
  function setMine(songs) {
    mine.items = songs.map((s) => { const parts = s.rel.split('/'); const last = parts.pop(); return { id: `nhac:${s.rel}`, rel: s.rel, name: s.name || last.replace(/\.[^.]+$/, '').replace(/[_\s]+/g, ' ').trim() || last, cat: MINE, by: s.cat || parts.join(' · ') || 'Kho riêng', duration: s.duration, size: s.size }; });
  }
  const isMine = (item) => item.id.startsWith('nhac:');
  const find = (id) => Library.get(id) || Kho.get(id) || mine.items.find((x) => x.id === id);
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const durText = (s) => (s < 10 ? `${(Math.round(s * 10) / 10).toFixed(1)}s` : mmss(s));

  const ALL = 'Tất cả';
  const view = { audioTab: 'music', musicCat: ALL, sfxCat: ALL, stickerCat: ALL, stickerKind: 'sticker', q: { music: '', sfx: '', sticker: '' }, pixabay: { kind: 'photo', ratio: '', q: '', items: [], page: 0, busy: false, note: '' }, online: { kind: 'music', q: '', items: [], page: 0, busy: false, note: '' } };

  // ===== Nghe thử: một trình phát dùng chung =====
  let player = null;
  let playingId = '';
  let onPlayChange = () => {};
  function stopPreview() {
    if (player) { player.pause(); player.removeAttribute('src'); player.load(); }
    if (playingId) { playingId = ''; onPlayChange(); }
  }
  function togglePreview(id, url) {
    if (playingId === id) return stopPreview();
    if (!player) {
      player = new Audio();
      player.volume = 0.8;
      player.addEventListener('ended', stopPreview);
      player.addEventListener('error', () => { if (playingId) stopPreview(); });
    }
    player.src = url;
    playingId = id;
    onPlayChange();
    player.play().catch(stopPreview);
  }

  // Tìm không phân biệt dấu; gõ tiếng Việt vẫn ra âm thanh tên tiếng Anh
  const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const VI = { vut: 'whoosh', gio: 'wind air', no: 'boom explosion', dap: 'hit impact slam', chuong: 'bell chime', tien: 'cash coin money', sung: 'gun shot', mua: 'rain', sam: 'thunder', cuoi: 'laugh', vo: 'glass break', cua: 'door', go: 'type knock', chup: 'camera shutter', may: 'machine', nuoc: 'water', loi: 'error wrong', dung: 'correct success', trong: 'drum', giay: 'paper page', phep: 'magic sparkle', tim: 'heart' };
  const haystack = new Map();
  function matches(item, q) {
    let hay = haystack.get(item.id);
    if (!hay) { hay = plain(`${item.name} ${item.cat} ${item.orig || ''} ${item.by || ''} ${item.tags || ''}`); haystack.set(item.id, hay); }
    const words = hay.split(/[^a-z0-9]+/);
    return plain(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w) || (VI[w] && VI[w].split(' ').some((x) => words.some((y) => y.startsWith(x)))));
  }

  const bar = (key, cats, cur) => `
    <div class="lib-bar">
      <input type="text" class="text-input" data-lib-q="${key}" placeholder="Tìm..." value="${esc(view.q[key])}" />
      <select class="select-input" data-lib-cat>${[ALL, ...cats].map((c) => `<option ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    </div>`;
  const mineBar = () => `<div class="mine-dir"><span>Kho chung${mine.items.length ? ` · ${mine.items.length} bài` : ''}</span>${mine.sync ? `<button type="button" class="btn-secondary" data-nhac="stop" title="Bấm để dừng">Đang đưa lên ${mine.sync.percent}%</button>` : `${mine.left ? `<button type="button" class="btn-primary" data-nhac="tiep" title="Đưa nốt phần còn lại">Tiếp tục ${mine.left.percent}%</button>` : ''}<button type="button" class="btn-secondary" data-nhac="files" title="Đưa tệp nhạc lên kho riêng">+ Tệp</button><button type="button" class="btn-secondary" data-nhac="folder" title="Đưa cả thư mục nhạc lên kho riêng">+ Thư mục</button>`}</div>`;
  let typing = 0;
  function bindBar(box, ctx, setCat) {
    box.querySelector('[data-lib-cat]').addEventListener('change', (e) => { setCat(e.target.value); ctx.rerender(); });
    const input = box.querySelector('[data-lib-q]');
    input.addEventListener('input', () => {
      const key = input.dataset.libQ;
      view.q[key] = input.value;
      clearTimeout(typing);
      typing = setTimeout(() => {
        ctx.rerender();
        const next = document.querySelector(`[data-lib-q="${key}"]`);
        if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      }, 180);
    });
  }

  const row = ({ id, title, sub, playing, cover = '', extra = '', star = '', drag = false }) => `
    <div class="bgm-row ${playing ? 'playing' : ''}" data-row="${esc(id)}" ${drag ? 'draggable="true"' : ''}>
      <button type="button" class="bgm-play-btn cover" data-play="${esc(id)}" title="Nghe thử">${cover ? `<img loading="lazy" draggable="false" alt="" src="${esc(cover)}" />` : ''}<i><em class="ic ic-${playing ? 'stop' : 'play'}"></em></i></button>
      <div class="bgm-meta"><div class="bgm-title" title="${esc(title)}">${esc(title)}</div><div class="bgm-sub">${esc(sub)}</div></div>
      ${extra}${star}
      <button type="button" class="bgm-add-btn" data-add="${esc(id)}" title="Thêm tại kim phát"><em class="ic ic-plus"></em></button>
    </div>`;

  // Mỗi nhóm một tiêu đề như thư viện nhạc quen thuộc; mục đã gắn sao nằm riêng trên cùng
  function grouped(ctx, kind, list, draw, order, cut = 0) {
    const fav = list.filter((x) => ctx.isFav(kind, x.id));
    const rest = list.filter((x) => !fav.includes(x));
    const blocks = [['Yêu thích', fav], ...order.map((c) => [c, rest.filter((x) => x.cat === c)])].filter(([, l]) => l.length);
    // Nhiều nhóm cùng lúc thì mỗi nhóm hiện vài mục, bấm để mở cả nhóm; kho hàng nghìn tệp vẫn cuộn nhẹ
    const capOf = (name) => (blocks.length > 2 ? (cut || (name === MINE ? 8 : Infinity)) : Infinity);
    return blocks.map(([name, l]) => { const cap = capOf(name); return `<section class="lib-group ${kind === 'sticker' ? 'lazy' : ''}"><h4>${esc(name)}</h4>${draw(name === 'Yêu thích' ? l : l.slice(0, cap))}${l.length > cap && name !== 'Yêu thích' ? `<button type="button" class="lib-more" data-lib-more="${esc(name)}">Xem hết ${l.length}</button>` : ''}</section>`; }).join('') || '<div class="lib-empty">Không có kết quả</div>';
  }

  const bindDrag = (box, ctx) => {
    const list = box.querySelector('.bgm-list') || box;
    list.addEventListener('dragstart', (e) => {
      const el = e.target.closest && e.target.closest('[data-row][draggable]');
      if (!el) return;
      ctx.onDragStart(el.dataset.row); e.dataTransfer.setData('text/plain', el.dataset.row); e.dataTransfer.effectAllowed = 'copy';
    });
    list.addEventListener('dragend', () => ctx.onDragStart(null));
  };

  const coverIndex = new Map();
  ['music', 'sfx'].forEach((k) => { const n = {}; LISTS[k].forEach((x) => { n[x.cat] = (n[x.cat] || 0) + 1; coverIndex.set(x.id, n[x.cat] - 1); }); });
  const coverOf = (item, ctx) => { Covers.request(item.cat, ctx.rerender); return Covers.urlFor(item, coverIndex.get(item.id) || 0); };

  function renderSounds(box, ctx, kind) {
    const music = kind === 'music';
    const catKey = music ? 'musicCat' : 'sfxCat';
    const source = music ? [...mine.items, ...LISTS.music] : LISTS[kind];
    const cats = Library.categories(source);
    const synth = music && view.musicCat === SYNTH;
    if (![ALL, SYNTH, ...cats].includes(view[catKey])) view[catKey] = ALL;
    const list = source.filter((m) => (view[catKey] === ALL || m.cat === view[catKey]) && matches(m, view.q[kind]));
    const seen = new Set(list.map((x) => x.cat));
    // Chỉ xin ảnh Pixabay cho nhóm người dùng đang mở, không quét cả kho
    const one = view[catKey] !== ALL || seen.size <= 3;
    const cover = (m, i) => (isMine(m) ? Covers.urlFor({ cat: 'Đa dạng' }, i) : one ? coverOf(m, ctx) : Covers.urlFor(m, coverIndex.get(m.id) || i));
    const draw = (l) => `<div class="${music ? 'lib-rows' : 'lib-rows two'}">${l.map((m, i) => row({ star: ctx.favStar(kind, m.id), id: m.id, title: m.name, cover: cover(m, i), sub: music ? [m.by || 'FreePD', m.duration ? mmss(m.duration) : ''].filter(Boolean).join(' · ') : durText(m.duration), playing: playingId === m.id, drag: true })).join('')}</div>`;
    box.innerHTML = bar(kind, music ? [...cats, SYNTH] : cats, view[catKey]) + (music && [ALL, MINE].includes(view.musicCat) ? mineBar() : '') + `<div class="bgm-list">${synth
      ? `<div class="lib-rows">${ctx.favFirst('music', ctx.synthTracks).map((t, i) => row({ star: ctx.favStar('music', t.id), id: t.id, title: t.name, cover: Covers.urlFor({ cat: 'Điện tử' }, i), sub: `${t.genre} · ${mmss(t.duration)}`, playing: ctx.synthPlayingId() === t.id })).join('')}</div>`
      : grouped(ctx, kind, list, draw, cats, music ? 0 : 10)}</div>`;
    bindBar(box, ctx, (c) => { view[catKey] = c; });
    box.querySelectorAll('[data-nhac]').forEach((b) => b.addEventListener('click', () => ctx.onMusic(b.dataset.nhac)));
    box.querySelectorAll('[data-lib-more]').forEach((b) => b.addEventListener('click', () => { view[catKey] = b.dataset.libMore; ctx.rerender(); }));
    box.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', async () => {
      const own = b.dataset.play.startsWith('nhac:') && find(b.dataset.play);
      if (own) {
        if (playingId === own.id) return stopPreview();
        b.disabled = true; b.classList.add('ic-busy');
        const file = await ctx.mineFile(own);
        b.disabled = false; b.classList.remove('ic-busy');
        if (file) { ctx.onSynthStop(); togglePreview(own.id, ctx.fileUrl(file)); }
        return;
      }
      if (synth) { stopPreview(); ctx.onSynthPlay(b.dataset.play); } else { ctx.onSynthStop(); togglePreview(b.dataset.play, assetUrl(find(b.dataset.play))); }
    }));
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', async () => {
      if (synth) return ctx.onSynthAdd(b.dataset.add);
      b.disabled = true;
      await ctx.onAdd(b.dataset.add);
      b.disabled = false;
    }));
    bindDrag(box, ctx);
  }

  function renderOnline(box, ctx) {
    const o = view.online;
    box.innerHTML = `
      <div style="display:flex;gap:6px;">
        <select id="onlineKind" class="select-input" style="width:104px;"><option value="music" ${o.kind === 'music' ? 'selected' : ''}>Nhạc</option><option value="sfx" ${o.kind === 'sfx' ? 'selected' : ''}>Hiệu ứng</option><option value="freesound" ${o.kind === 'freesound' ? 'selected' : ''}>Freesound</option></select>
        <input id="onlineQuery" class="text-input" style="flex:1;min-width:80px;" placeholder="Từ khóa tiếng Anh, vd: happy, whoosh" value="${esc(o.q)}" />
        <button type="button" class="btn-primary" id="btnOnlineSearch" ${o.busy ? 'disabled' : ''}>${o.busy ? 'Đang tìm...' : 'Tìm'}</button>
      </div>
      ${o.note ? `<div style="font-size:11px;color:var(--text-muted);">${esc(o.note)}</div>` : ''}
      <div class="bgm-list">${o.items.map((m, i) => row({
        id: m.id,
        title: m.title,
        cover: Covers.urlFor({ cat: o.kind === 'music' ? 'Đa dạng' : 'Vút' }, i),
        sub: `${m.creator || 'Không rõ'} · ${durText(m.duration)}`,
        playing: playingId === m.id,
        extra: m.needCredit
          ? `<button type="button" class="lic-tag" data-credit="${esc(m.id)}" title="Phải ghi tên tác giả. Bấm để chép dòng ghi nguồn">Ghi nguồn</button>`
          : '<span class="lic-tag free" title="Không cần ghi nguồn">CC0</span>'
      })).join('')}</div>
      ${o.items.length > 0 && o.more ? '<button type="button" class="btn-secondary" id="btnOnlineMore">Xem thêm</button>' : ''}`;
    const search = async (next) => {
      if (o.busy) return;
      o.kind = box.querySelector('#onlineKind').value;
      o.q = box.querySelector('#onlineQuery').value.trim();
      if (!o.q) return;
      o.busy = true;
      o.note = '';
      if (!next) { o.items = []; o.page = 0; }
      ctx.rerender();
      const res = await ctx.searchOnline({ q: o.q, kind: o.kind, page: o.page + 1 });
      if (res && res.needKey) { o.busy = false; ctx.rerender(); return ctx.onNeedKey(); }
      o.busy = false;
      if (res && res.ok) {
        o.page += 1;
        o.items = o.items.concat(res.items);
        o.more = res.more;
        if (o.items.length === 0) o.note = 'Không có kết quả';
      } else {
        o.note = res && res.status === 429 ? 'Tìm quá nhiều lần, đợi một phút rồi thử lại' : 'Không kết nối được kho nhạc';
      }
      ctx.rerender();
    };
    const pick = (id) => o.items.find((m) => m.id === id);
    box.querySelector('#btnOnlineSearch').addEventListener('click', () => search(false));
    box.querySelector('#btnOnlineMore')?.addEventListener('click', () => search(true));
    box.querySelector('#onlineQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(false); });
    box.querySelector('#onlineKind').addEventListener('change', (e) => { o.kind = e.target.value; });
    box.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => { ctx.onSynthStop(); togglePreview(b.dataset.play, pick(b.dataset.play).url); }));
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; b.classList.add('ic-busy'); await ctx.onAddOnline(pick(b.dataset.add)); b.disabled = false; b.classList.remove('ic-busy'); }));
    box.querySelectorAll('[data-credit]').forEach((b) => b.addEventListener('click', () => ctx.onCopyCredit(pick(b.dataset.credit).credit)));
  }

  function renderAudio(box, ctx) {
    onPlayChange = () => { if (box.isConnected) ctx.rerender(); };
    if (view.audioTab === 'music' || view.audioTab === 'sfx') renderSounds(box, ctx, view.audioTab);
    else renderOnline(box, ctx);
  }

  function renderStickers(box, ctx) {
    onPlayChange = () => {};
    const kind = view.stickerKind;
    // Sticker và Meme: bộ riêng của người dùng, gồm mục trên kho và tệp đã có trong Kho chung
    const mine = kind === 'pack' || kind === 'meme';
    const source = mine ? ctx.pics(kind) : LISTS[kind];
    const cats = Library.categories(source);
    if (view.stickerCat !== ALL && !cats.includes(view.stickerCat)) view.stickerCat = ALL;
    const list = source.filter((s) => (view.stickerCat === ALL || s.cat === view.stickerCat) && matches(s, view.q.sticker));
    const cols = Math.max(1, Math.floor((box.clientWidth + 6) / 64)); // đo trước khi dựng, đo sau sẽ ép vẽ cả nghìn ô
    const own = (l) => `<div class="sticker-grid ${kind === 'meme' ? 'memes' : ''}">${l.map((s) => `<button type="button" class="sticker-cell ${ctx.picBusy(s.id) ? 'busy' : ''}" data-row="${esc(s.id)}" draggable="true" title="${esc(s.name)}">${s.src ? `<img loading="lazy" draggable="false" src="${esc(s.src)}" alt="" />` : s.type === 'video' ? `<video muted loop playsinline preload="metadata" src="${esc(s.file)}"></video>` : ''}${kind === 'meme' ? `<span>${esc(s.name)}</span>` : ''}${s.type === 'video' ? '<i class="pic-video"><em class="ic ic-play"></em></i>' : ''}${ctx.favStar('sticker', s.id)}</button>`).join('')}</div>`;
    const draw = mine ? own : (l) => `<div class="sticker-grid">${l.map((s) => `<button type="button" class="sticker-cell ${s.id.startsWith('l_') ? 'wide' : ''}" data-row="${esc(s.id)}" draggable="true" title="${esc(s.name)}"><img loading="lazy" draggable="false" src="${esc(thumbUrl(s))}" alt="" />${ctx.favStar('sticker', s.id)}</button>`).join('')}</div>`;
    box.innerHTML = `<div class="media-subtabs">${[['sticker', 'Tĩnh'], ['animated', 'Động'], ['pack', 'Sticker'], ['meme', 'Meme']].map(([id, n]) => `<button type="button" class="media-subtab ${id === kind ? 'active' : ''}" data-skind="${id}">${n}</button>`).join('')}</div>`
      + bar('sticker', cats, view.stickerCat) + `${mine && ctx.picFar(kind) ? `<button type="button" class="btn-secondary" id="btnPicAll">${ctx.picBulk() || `Tải hết ${ctx.picFar(kind)} mục về máy`}</button>` : ''}<div class="bgm-list">${mine && !source.length ? '<div class="lib-empty">Gắn kho riêng trong Cài đặt cấu hình để hiện bộ của bạn</div>' : grouped(ctx, 'sticker', list, draw, cats)}</div>`;
    bindBar(box, ctx, (c) => { view.stickerCat = c; });
    const all = box.querySelector('#btnPicAll');
    if (all) all.addEventListener('click', () => ctx.onPicAll(kind));
    box.querySelectorAll('[data-skind]').forEach((b) => b.addEventListener('click', () => { view.stickerKind = b.dataset.skind; ctx.rerender(); }));
    // Nhóm ngoài tầm nhìn chưa cần vẽ; báo trước chiều cao để thanh cuộn không nhảy
    const mount = box.querySelector('.bgm-list');
    mount.querySelectorAll('.lib-group').forEach((g) => {
      const n = [...g.querySelectorAll('.sticker-cell')].reduce((sum, c) => sum + (c.classList.contains('wide') ? 2 : 1), 0);
      g.style.containIntrinsicSize = kind === 'meme' ? `auto ${22 + Math.ceil(n / Math.max(1, Math.floor((box.clientWidth + 6) / 112))) * 112}px` : `auto ${22 + Math.ceil(n / cols) * 64}px`;
      g.classList.add('lazy');
    });
    // Ảnh nhỏ chưa tải được thì hiện tên thay cho ô vỡ
    if (mine) mount.addEventListener('error', (e) => { if (e.target.tagName !== 'IMG') return; const cell = e.target.closest('.sticker-cell'); e.target.remove(); if (cell && !cell.querySelector('span')) cell.insertAdjacentHTML('beforeend', `<b>${esc(cell.title)}</b>`); }, true);
    mount.addEventListener('click', (e) => { const b = e.target.closest('.sticker-cell'); if (b && !e.target.closest('.fav-star')) ctx.onAdd(b.dataset.row); });
    if (kind === 'animated' || kind === 'meme') {
      // Rê chuột thì chạy thử, không mở hàng trăm video cùng lúc
      let live = null;
      const stop = () => { if (!live) return; live.classList.remove('live'); live.querySelectorAll('video').forEach((v) => { v.removeAttribute('src'); v.load(); v.remove(); }); live = null; };
      mount.addEventListener('mouseover', (e) => {
        const b = e.target.closest('.sticker-cell');
        if (b === live) return;
        stop();
        const clip = b && mine ? source.find((x) => x.id === b.dataset.row) : null;
        if (!b || (mine && !(clip && clip.type === 'video' && clip.file && clip.src))) return;
        live = b;
        const v = document.createElement('video');
        Object.assign(v, { muted: true, loop: true, autoplay: true, src: clip ? clip.file : assetUrl(find(b.dataset.row)) });
        v.addEventListener('playing', () => { if (live === b) b.classList.add('live'); });
        b.append(v);
      });
      mount.addEventListener('mouseleave', stop);
    }
    bindDrag(box, ctx);
  }

  // Ảnh và video Pixabay trong tab Tệp phương tiện
  function renderPixabay(box, ctx) {
    const o = view.pixabay;
    box.innerHTML = `
      <div class="lib-bar">
        <input type="text" class="text-input" id="pixabayQuery" placeholder="Tìm trên Pixabay" value="${esc(o.q)}" />
        <select class="select-input" id="pixabayKind">${[['photo', 'Ảnh'], ['video', 'Video'], ['illustration', 'Minh họa']].map(([id, n]) => `<option value="${id}" ${o.kind === id ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select class="select-input" id="pixabayRatio" title="Tỉ lệ khung hình">${[['', 'Mọi tỉ lệ'], ['doc', 'Dọc'], ['ngang', 'Ngang'], ...['9:16', '16:9', '1:1', '4:5', '4:3'].map((r) => [r, r])].map(([id, n]) => `<option value="${id}" ${o.ratio === id ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <button type="button" class="btn-primary" id="btnPixabay" ${o.busy ? 'disabled' : ''}>Tìm</button>
      </div>
      ${o.note ? `<div class="lib-empty" data-px-note>${esc(o.note)}</div>` : ''}
      <div class="media-grid">${o.items.map((m) => `
        <div class="media-card" data-px="${esc(m.id)}" title="${esc(m.title)}">
          <div class="media-thumb"><img loading="lazy" draggable="false" src="${esc(m.thumb)}" alt="" />${m.type === 'video' ? `<span class="media-dur">${mmss(m.duration)}</span>` : ''}<button class="media-add-btn" title="Thêm vào dòng thời gian"><em class="ic ic-plus"></em></button></div>
          <a class="media-name" data-page title="Mở trang nguồn">${esc(m.creator)} · Pixabay</a>
        </div>`).join('')}</div>
      ${o.items.length && o.more ? '<button type="button" class="btn-secondary" id="btnPixabayMore">Xem thêm</button>' : ''}`;
    const go = async (next) => {
      o.kind = box.querySelector('#pixabayKind').value;
      o.ratio = box.querySelector('#pixabayRatio').value;
      o.q = box.querySelector('#pixabayQuery').value.trim();
      const asked = `${o.kind} ${o.ratio} ${o.q}`;
      if (!o.q || (o.busy && (next || o.asked === asked))) return;
      Object.assign(o, { busy: true, note: '' }, next ? {} : { items: [], page: 0 });
      ctx.rerender();
      o.asked = asked;
      let res;
      // Hết lượt thì đếm ngược rồi tự tìm lại; đổi từ khóa thì bỏ lần chờ cũ
      for (let n = 0; ; n++) {
        res = await ctx.searchPixabay({ q: o.q, kind: o.kind, ratio: o.ratio, page: o.page + 1 });
        if (!res || res.status !== 429 || !res.wait || n > 2) break;
        for (let s = res.wait; s > 0 && o.asked === asked; s--) {
          o.note = `Pixabay hết lượt, tự tìm lại sau ${s} giây`;
          const line = document.querySelector('[data-px-note]');
          if (line) line.textContent = o.note; else if (s === res.wait) ctx.rerender();
          await new Promise((r) => setTimeout(r, 1000));
        }
        if (o.asked !== asked) return;
        o.note = '';
      }
      if (o.asked !== asked) return;
      o.busy = false;
      if (res && res.ok) {
        const have = new Set(o.items.map((x) => x.id));
        Object.assign(o, { page: res.page || o.page + 1, items: o.items.concat(res.items.filter((x) => !have.has(x.id))), more: res.more });
        if (!o.items.length) o.note = o.ratio ? 'Không có kết quả ở tỉ lệ này' : 'Không có kết quả';
      } else if (res && res.needKey) ctx.onNeedKey();
      else o.note = res && res.status === 429 ? 'Pixabay vẫn hết lượt, thử lại sau ít phút' : (res && res.status === 400 ? 'Key Pixabay không đúng' : 'Không kết nối được Pixabay');
      ctx.rerender();
    };
    box.querySelector('#btnPixabay').addEventListener('click', () => go(false));
    box.querySelector('#btnPixabayMore')?.addEventListener('click', () => go(true));
    box.querySelector('#pixabayQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(false); });
    ['#pixabayKind', '#pixabayRatio'].forEach((id) => box.querySelector(id).addEventListener('change', () => go(false)));
    box.querySelectorAll('[data-px]').forEach((card) => {
      const item = o.items.find((x) => x.id === card.dataset.px);
      card.querySelector('[data-page]').addEventListener('click', () => ctx.openPage(item.page));
      card.querySelector('.media-add-btn').addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; b.classList.add('ic-busy'); await ctx.onAddPixabay(item); b.disabled = false; b.classList.remove('ic-busy'); });
    });
  }

  return { find, isKho, mine, setMine, MINE, VI, renderPixabay, LISTS, view, renderAudio, renderStickers, stopPreview, togglePreview: (id, url, onChange) => { onPlayChange = onChange; togglePreview(id, url); }, playingId: () => playingId };
});
