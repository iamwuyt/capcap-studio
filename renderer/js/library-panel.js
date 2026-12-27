/* CapCap Studio - Bảng Âm thanh và Nhãn dán: thư viện tích hợp sẵn và tìm nhạc miễn phí trên mạng */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./library-catalog'), require('./html-safe'));
  else root.CapCapLibraryPanel = factory(root.CapCapLibrary, root.CapCapHtml);
})(typeof self !== 'undefined' ? self : this, function (Library, Html) {
  const esc = Html.escapeHtml;
  const SYNTH = 'Tổng hợp';
  const assetUrl = (item) => `../assets/library/${item.file}`;
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const durText = (s) => (s < 10 ? `${(Math.round(s * 10) / 10).toFixed(1)}s` : mmss(s));

  const view = { audioTab: 'music', musicCat: 'Tất cả', sfxCat: 'Tất cả', stickerCat: 'Tất cả', online: { kind: 'music', q: '', items: [], page: 0, busy: false, note: '' } };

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

  const pills = (list, active, attr) => `<div class="filter-pills">${list.map((c) => `<button type="button" class="filter-pill ${c === active ? 'active' : ''}" data-${attr}="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
  const row = ({ id, title, sub, playing, extra = '', star = '', drag = false }) => `
    <div class="bgm-row ${playing ? 'playing' : ''}" data-row="${esc(id)}" ${drag ? 'draggable="true"' : ''}>
      <button type="button" class="bgm-play-btn" data-play="${esc(id)}" title="Nghe thử">${playing ? '■' : '▶'}</button>
      <div class="bgm-meta"><div class="bgm-title">${esc(title)}</div><div class="bgm-sub">${esc(sub)}</div></div>
      ${extra}${star}
      <button type="button" class="bgm-add-btn" data-add="${esc(id)}" title="Thêm tại kim phát">+</button>
    </div>`;

  const bindDrag = (box, ctx) => box.querySelectorAll('[data-row][draggable]').forEach((el) => {
    el.addEventListener('dragstart', (e) => { ctx.onDragStart(el.dataset.row); e.dataTransfer.setData('text/plain', el.dataset.row); e.dataTransfer.effectAllowed = 'copy'; });
    el.addEventListener('dragend', () => ctx.onDragStart(null));
  });

  function renderMusic(box, ctx) {
    const cats = ['Tất cả', ...Library.categories(Library.MUSIC), SYNTH];
    const synth = view.musicCat === SYNTH;
    const list = Library.MUSIC.filter((m) => view.musicCat === 'Tất cả' || m.cat === view.musicCat);
    box.innerHTML = pills(cats, view.musicCat, 'cat') + `<div class="bgm-list">${synth
      ? ctx.favFirst('music', ctx.synthTracks).map((t) => row({ star: ctx.favStar('music', t.id), id: t.id, title: t.name, sub: `${t.genre} · ${t.bpm} BPM · ${mmss(t.duration)}`, playing: ctx.synthPlayingId() === t.id })).join('')
      : ctx.favFirst('music', list).map((m) => row({ star: ctx.favStar('music', m.id), id: m.id, title: m.name, sub: `${m.cat} · ${mmss(m.duration)}`, playing: playingId === m.id, drag: true })).join('')}</div>`;
    box.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { view.musicCat = b.dataset.cat; ctx.rerender(); }));
    box.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => {
      if (synth) { stopPreview(); ctx.onSynthPlay(b.dataset.play); } else { ctx.onSynthStop(); togglePreview(b.dataset.play, assetUrl(Library.get(b.dataset.play))); }
    }));
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => { if (synth) ctx.onSynthAdd(b.dataset.add); else ctx.onAdd(b.dataset.add); }));
    bindDrag(box, ctx);
  }

  function renderSfx(box, ctx) {
    const list = Library.SFX.filter((m) => view.sfxCat === 'Tất cả' || m.cat === view.sfxCat);
    box.innerHTML = pills(['Tất cả', ...Library.categories(Library.SFX)], view.sfxCat, 'cat')
      + `<div class="bgm-list sfx-list">${ctx.favFirst('sfx', list).map((m) => row({ star: ctx.favStar('sfx', m.id), id: m.id, title: m.name, sub: durText(m.duration), playing: playingId === m.id, drag: true })).join('')}</div>`;
    box.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { view.sfxCat = b.dataset.cat; ctx.rerender(); }));
    box.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => { ctx.onSynthStop(); togglePreview(b.dataset.play, assetUrl(Library.get(b.dataset.play))); }));
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => ctx.onAdd(b.dataset.add)));
    bindDrag(box, ctx);
  }

  function renderOnline(box, ctx) {
    const o = view.online;
    box.innerHTML = `
      <div style="display:flex;gap:6px;">
        <select id="onlineKind" class="select-input" style="width:104px;"><option value="music" ${o.kind === 'music' ? 'selected' : ''}>Nhạc</option><option value="sfx" ${o.kind === 'sfx' ? 'selected' : ''}>Hiệu ứng</option></select>
        <input id="onlineQuery" class="text-input" style="flex:1;min-width:80px;" placeholder="Từ khóa tiếng Anh, vd: happy, whoosh" value="${esc(o.q)}" />
        <button type="button" class="btn-primary" id="btnOnlineSearch" ${o.busy ? 'disabled' : ''}>${o.busy ? 'Đang tìm...' : 'Tìm'}</button>
      </div>
      ${o.note ? `<div style="font-size:11px;color:var(--text-muted);">${esc(o.note)}</div>` : ''}
      <div class="bgm-list">${o.items.map((m) => row({
        id: m.id,
        title: m.title,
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
    const find = (id) => o.items.find((m) => m.id === id);
    box.querySelector('#btnOnlineSearch').addEventListener('click', () => search(false));
    box.querySelector('#btnOnlineMore')?.addEventListener('click', () => search(true));
    box.querySelector('#onlineQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(false); });
    box.querySelector('#onlineKind').addEventListener('change', (e) => { o.kind = e.target.value; });
    box.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => { ctx.onSynthStop(); togglePreview(b.dataset.play, find(b.dataset.play).url); }));
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; b.textContent = '…'; await ctx.onAddOnline(find(b.dataset.add)); b.disabled = false; b.textContent = '+'; }));
    box.querySelectorAll('[data-credit]').forEach((b) => b.addEventListener('click', () => ctx.onCopyCredit(find(b.dataset.credit).credit)));
  }

  function renderAudio(box, ctx) {
    onPlayChange = () => { if (box.isConnected) ctx.rerender(); };
    if (view.audioTab === 'music') renderMusic(box, ctx);
    else if (view.audioTab === 'sfx') renderSfx(box, ctx);
    else renderOnline(box, ctx);
  }

  function renderStickers(box, ctx) {
    const list = Library.STICKERS.filter((s) => view.stickerCat === 'Tất cả' || s.cat === view.stickerCat);
    box.innerHTML = pills(['Tất cả', ...Library.categories(Library.STICKERS)], view.stickerCat, 'cat')
      + `<div class="sticker-grid">${ctx.favFirst('sticker', list).map((s) => `<button type="button" class="sticker-cell ${s.id.startsWith('l_') ? 'wide' : ''}" data-row="${esc(s.id)}" draggable="true" title="${esc(s.name)}"><img loading="lazy" draggable="false" src="${esc(assetUrl(s))}" alt="${esc(s.name)}" />${ctx.favStar('sticker', s.id)}</button>`).join('')}</div>`;
    box.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { view.stickerCat = b.dataset.cat; ctx.rerender(); }));
    box.querySelectorAll('.sticker-cell').forEach((b) => b.addEventListener('click', () => ctx.onAdd(b.dataset.row)));
    bindDrag(box, ctx);
  }

  return { view, renderAudio, renderStickers, stopPreview };
});
