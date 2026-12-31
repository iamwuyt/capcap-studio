/* FrameLab Studio - Kho chung: tài nguyên của người dùng, dùng lại được ở mọi dự án (D:\FrameLab\Kho-chung) */
(function initFrameLabSharedAssets(root) {
  const CATEGORIES = [
    { id: 'all', label: 'Tất cả' },
    { id: 'audio', label: 'Nhạc' },
    { id: 'sfx', label: 'SFX' },
    { id: 'font', label: 'Văn bản' },
    { id: 'motion', label: 'Motion' },
    { id: 'effect', label: 'Hiệu ứng' },
    { id: 'transition', label: 'Chuyển tiếp' },
    { id: 'filter', label: 'Bộ lọc' },
    { id: 'sticker', label: 'Nhãn dán' },
    { id: 'meme', label: 'Meme' },
    { id: 'overlay', label: 'Lớp phủ' },
    { id: 'bg', label: 'Nền' }
  ];
  const PAGE = 120;
  const FEW = 6;

  const esc = (typeof module !== 'undefined' && module.exports ? require('./html-safe') : root.FrameLabHtml).escapeHtml;
  const fileUrl = (fp) => `file:///${String(fp).replace(/\\/g, '/').replace(/^\/+/, '').split('/').map((seg, i) => (i === 0 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg))).join('/')}`;

  function classifyAsset(fileName, folderCategory) {
    if (folderCategory && folderCategory !== 'all' && CATEGORIES.some((c) => c.id === folderCategory)) return folderCategory;
    const ext = (String(fileName || '').split('.').pop() || '').toLowerCase();
    if (['mp3', 'wav', 'aac', 'm4a', 'flac', 'ogg'].includes(ext)) return 'audio';
    if (['ttf', 'otf', 'zip'].includes(ext)) return 'font';
    if (ext === 'cube') return 'filter';
    if (ext === 'mov') return 'motion';
    if (['png', 'webp', 'gif'].includes(ext)) return 'overlay';
    return 'bg';
  }

  function filterAssets(list, category) {
    const arr = Array.isArray(list) ? list : [];
    if (!category || category === 'all') return arr;
    return arr.filter((item) => item.category === category);
  }

  const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const titleOf = (name) => String(name).normalize('NFC').replace(/\.[^.]+$/, '').replace(/([-\s]*剪辑版)+$/, ' (bản cắt)').replace(/[_\s]+/g, ' ').trim() || String(name);
  // Gõ có dấu thì tìm đúng dấu, không thấy mới bỏ dấu; so từ đầu mỗi từ để "đón" không ra "Indonesia"
  function searchAssets(list, q) {
    const want = String(q || '').normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean);
    if (!want.length) return list;
    const run = (norm, keys) => list.filter((m) => {
      const hay = norm(`${titleOf(m.name)} ${m.folder || ''}`.normalize('NFC'));
      const words = hay.split(/[^\p{L}\p{N}#%&]+/u);
      return keys.every((k) => words.some((w) => w.startsWith(k)) || (/[\u3000-\u9fff]/.test(k) && hay.includes(k)));
    });
    const exact = run((t) => t.toLowerCase(), want);
    return exact.length ? exact : run(plain, want.map(plain));
  }

  // Bài nằm trên kho GitHub mà chưa có trong thư mục Kho chung; Windows không phân biệt hoa thường
  const relOf = (a) => `${a.folder ? `${a.folder.split(' · ').join('/')}/` : ''}${a.name}`.normalize('NFC').toLowerCase();
  function farSongs(songs, assets) {
    const here = new Set((assets || []).filter((a) => a.category === 'audio').map(relOf));
    return (songs || []).filter((s) => !here.has(String(s.rel).normalize('NFC').toLowerCase()));
  }

  const view = { q: '', shown: PAGE, cat: '' };
  let typing = 0;

  // Mỗi mục là một thẻ; phông và motion lấy từ danh sách riêng vì phải nạp trước mới dùng được
  function cardOf(a, o) {
    const title = esc(titleOf(a.name));
    const del = `<i class="mine-del" data-shared-del title="Xóa khỏi kho chung"><em class="ic ic-x"></em></i>`;
    const id = `data-shared="${esc(a.key)}"`;
    if (a.type === 'audio') {
      const on = o.playing() === a.key;
      return `<div class="bgm-row ${on ? 'playing' : ''}" ${id}>
        <button type="button" class="bgm-play-btn" data-shared-play title="Nghe thử"><em class="ic ic-${on ? 'stop' : 'play'}"></em></button>
        <div class="bgm-meta"><div class="bgm-title" title="${title}">${title}</div>${a.folder ? `<div class="bgm-sub">${esc(a.folder)}</div>` : ''}</div>
        ${a.far ? `<i class="far-get" title="Tải về">${o.busy(a.key) || '<em class="ic ic-bb"></em>'}</i>` : del}<button type="button" class="bgm-add-btn" data-shared-use title="Thêm tại kim phát"><em class="ic ic-plus"></em></button></div>`;
    }
    if (a.type === 'font') return `<div role="button" tabindex="0" class="font-card" ${id}><span class="font-sample-pill" ${a.face ? `data-lazy-font="${esc(a.name)}" style="font-family:'${esc(a.face)}',sans-serif;"` : ''}>${a.face ? esc(a.name) : title}</span>${a.far ? `<i class="far-get">${o.busy(a.key) || '<em class="ic ic-bb"></em>'}</i>` : del}</div>`;
    const pic = a.thumb ? `<img class="motion-demo" loading="lazy" draggable="false" alt="" src="${esc(a.thumb)}" />`
      : a.type === 'image' ? `<img class="motion-demo" loading="lazy" draggable="false" alt="" src="${esc(fileUrl(a.filePath))}" />`
        : a.type === 'video' ? '' : '<div class="motion-demo shared-lut">LUT</div>';
    const clip = a.type === 'video' && !a.far ? `<video class="motion-demo" muted loop playsinline preload="none" ${a.poster ? `poster="${esc(fileUrl(a.poster))}"` : ''} data-src="${esc(fileUrl(a.preview || a.filePath))}"></video>` : '';
    return `<div role="button" tabindex="0" class="preset-card-rich motion-card ${a.far ? 'far' : ''}" ${id} title="${title}">${pic}${clip}<span>${title}</span>${a.far ? `<i class="far-get">${o.busy(a.key) || '<em class="ic ic-bb"></em>'}</i>` : del}</div>`;
  }
  const boxOf = (cat) => (['audio', 'sfx'].includes(cat) ? 'lib-rows' : cat === 'font' ? 'font-preview-strip' : 'motion-grid');

  function renderSharedPanel(el, opts) {
    if (!el) return;
    const o = { busy: () => '', playing: () => '', bulk: null, ...opts };
    const cat = o.activeCat || 'all';
    if (view.cat !== cat) { view.cat = cat; view.shown = PAGE; }
    const all = o.assets || [];
    const found = searchAssets(filterAssets(all, cat), view.q);
    const has = new Set(all.map((a) => a.category));
    const far = filterAssets(all, cat).filter((a) => a.far).length;
    const groups = cat === 'all'
      ? CATEGORIES.slice(1).map((c) => [c, found.filter((a) => a.category === c.id)]).filter(([, l]) => l.length)
      : [[CATEGORIES.find((c) => c.id === cat), found]];
    const cut = cat === 'all' ? FEW : view.shown;
    const body = found.length ? groups.map(([c, l]) => `<section class="lib-group">${cat === 'all' ? `<h4>${c.label}</h4>` : ''}<div class="${boxOf(c.id)}">${l.slice(0, cut).map((a) => cardOf(a, o)).join('')}</div>${l.length > cut ? `<button type="button" class="lib-more" data-shared-more="${c.id}">Xem thêm ${l.length - cut}</button>` : ''}</section>`).join('')
      : `<div class="lib-empty">${view.q ? 'Không có kết quả' : 'Trống'}</div>`;
    const keep = el.querySelector('.shared-list') && el.closest('.media-content');
    const top = keep ? keep.scrollTop : 0;
    el.innerHTML = `
      <div class="lib-bar">
        <input type="text" class="text-input" id="sharedQuery" placeholder="Tìm..." value="${esc(view.q)}" />
        <button type="button" class="btn-secondary" id="btnSharedAddFile">+ Thêm</button>
        <button type="button" class="btn-secondary" id="btnSharedOpenDir" title="Mở thư mục kho chung trên máy">Thư mục</button>
      </div>
      <div class="shared-cats">${CATEGORIES.map((c) => `<button type="button" class="shared-cat-chip ${cat === c.id ? 'active' : ''} ${c.id === 'all' || has.has(c.id) ? '' : 'none'}" data-scat="${c.id}">${c.label}</button>`).join('')}</div>
      ${o.bulk || (far && ['font', 'motion', 'audio'].includes(cat)) ? `<button type="button" class="btn-secondary" id="btnSharedBulk">${o.bulk ? `Dừng ${o.bulk.done}/${o.bulk.total}` : `Tải hết ${far} mục về máy`}</button>` : ''}
      <div class="shared-list">${body}</div>`;
    if (keep) keep.scrollTop = top;

    const again = () => renderSharedPanel(el, opts);
    const q = el.querySelector('#sharedQuery');
    q.addEventListener('input', () => {
      view.q = q.value;
      view.shown = PAGE;
      clearTimeout(typing);
      typing = setTimeout(() => {
        again();
        const next = el.querySelector('#sharedQuery');
        next.focus();
        next.setSelectionRange(next.value.length, next.value.length);
      }, 180);
    });
    el.querySelectorAll('[data-scat]').forEach((b) => b.addEventListener('click', () => o.onSelectCat(b.dataset.scat)));
    el.querySelectorAll('[data-shared-more]').forEach((b) => b.addEventListener('click', () => { if (cat === 'all') return o.onSelectCat(b.dataset.sharedMore); view.shown += PAGE; again(); }));
    el.querySelector('#btnSharedAddFile').addEventListener('click', () => o.onSaveNewAsset(cat));
    el.querySelector('#btnSharedOpenDir').addEventListener('click', () => o.onOpenDir());
    el.querySelector('#btnSharedBulk')?.addEventListener('click', () => o.onBulk(cat));
    const byKey = new Map(all.map((a) => [a.key, a]));
    el.querySelectorAll('[data-shared]').forEach((card) => {
      const a = byKey.get(card.dataset.shared);
      const v = card.querySelector('video');
      if (v) {
        card.addEventListener('pointerenter', () => { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); });
        card.addEventListener('pointerleave', () => v.pause());
      }
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-shared-del]')) return o.onRemove(a);
        if (a.song && !e.target.closest('[data-shared-use]')) return o.onFarSong(a, Boolean(e.target.closest('[data-shared-play]')));
        if (e.target.closest('[data-shared-play]')) return o.onPlay(a.key, fileUrl(a.filePath));
        if (a.type !== 'audio' || e.target.closest('[data-shared-use]')) o.onImportAsset(a);
      });
    });
    if (o.onFonts) o.onFonts(el);
    // Video không có ảnh bìa: nạp khung đầu khi hiện ra, tệp trình duyệt không đọc được thì để tên
    const look = new IntersectionObserver((l) => l.forEach((e) => { if (!e.isIntersecting) return; look.unobserve(e.target); e.target.preload = 'metadata'; e.target.src = `${e.target.dataset.src}#t=0.5`; }));
    el.querySelectorAll('video:not([poster])').forEach((v) => look.observe(v));
  }

  const exported = { CATEGORIES, classifyAsset, filterAssets, searchAssets, titleOf, farSongs, fileUrl, renderSharedPanel, view };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.FrameLabSharedAssets = exported;
})(typeof window !== 'undefined' ? window : globalThis);
