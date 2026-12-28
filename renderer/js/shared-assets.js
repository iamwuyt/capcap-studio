/* CapCap Studio - Shared Assets Library Module (D:\CapCap\_shared_assets) */
(function initCapCapSharedAssets(root) {
  const CATEGORIES = [
    { id: 'all', label: 'Tất cả' },
    { id: 'audio', label: 'Nhạc' },
    { id: 'sfx', label: 'SFX' },
    { id: 'overlay', label: 'Lớp phủ' },
    { id: 'bg', label: 'Nền' }
  ];

  const esc = (typeof module !== 'undefined' && module.exports ? require('./html-safe') : root.CapCapHtml).escapeHtml;
  const fileUrl = (fp) => `file:///${String(fp).replace(/\\/g, '/').replace(/^\/+/, '').split('/').map((seg, i) => (i === 0 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg))).join('/')}`;

  function classifyAsset(fileName, folderCategory) {
    if (folderCategory && ['audio', 'sfx', 'overlay', 'bg'].includes(folderCategory)) {
      return folderCategory;
    }
    const ext = (String(fileName || '').split('.').pop() || '').toLowerCase();
    if (['mp3', 'wav', 'aac', 'm4a', 'flac', 'ogg'].includes(ext)) return 'audio';
    if (['png', 'webp', 'gif'].includes(ext)) return 'overlay';
    return 'bg';
  }

  function filterAssets(list, category) {
    const arr = Array.isArray(list) ? list : [];
    if (!category || category === 'all') return arr;
    return arr.filter((item) => item.category === category);
  }

  function renderSharedPanel(containerEl, opts) {
    if (!containerEl) return;
    const assets = filterAssets(opts.assets || [], opts.activeCat || 'all');
    const activeCat = opts.activeCat || 'all';
    const catChips = CATEGORIES.map((c) => `
      <button type="button" class="shared-cat-chip ${activeCat === c.id ? 'active' : ''}" data-scat="${c.id}">${c.label}</button>
    `).join('');

    const cards = assets.length > 0
      ? `<div class="media-grid">
          ${assets.map((a) => `
            <div class="media-card shared-asset-card" data-shared-path="${esc(a.filePath)}" title="${esc(a.name)}">
              <div class="media-thumb">
                ${a.type === 'image'
                  ? `<img draggable="false" src="${esc(fileUrl(a.filePath))}" />`
                  : `<span style="color:var(--cyan);font-weight:600;font-size:10.5px;">${esc(String(a.category).toUpperCase())}</span>`}
                <button class="media-add-btn" data-shared-add="${esc(a.filePath)}" title="Đưa vào dự án"><em class="ic ic-plus"></em></button>
              </div>
              <div class="media-name" title="${esc(a.name)}">${esc(a.name)}</div>
            </div>
          `).join('')}
        </div>`
      : `<div class="shared-empty-box">
          <span>Trống</span>
          <button type="button" class="btn-secondary" id="btnSharedEmptyOpen">Mở thư mục</button>
        </div>`;

    containerEl.innerHTML = `
      <div class="shared-bar">
        <div class="shared-cats">${catChips}</div>
        <div class="shared-actions">
          <button type="button" class="btn-secondary" id="btnSharedAddFile" title="Thêm tệp vào kho chung">+ Thêm</button>
          <button type="button" class="btn-secondary" id="btnSharedOpenDir" title="Mở D:\\CapCap\\_shared_assets">📁</button>
        </div>
      </div>
      ${cards}
    `;

    containerEl.querySelectorAll('[data-scat]').forEach((btn) => {
      btn.addEventListener('click', () => opts.onSelectCat && opts.onSelectCat(btn.dataset.scat));
    });
    containerEl.querySelectorAll('[data-shared-add]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fp = btn.dataset.sharedAdd;
        const found = (opts.assets || []).find((x) => x.filePath === fp);
        if (found && opts.onImportAsset) opts.onImportAsset(found);
      });
    });
    const addBtn = containerEl.querySelector('#btnSharedAddFile');
    if (addBtn) addBtn.addEventListener('click', () => opts.onSaveNewAsset && opts.onSaveNewAsset(activeCat === 'all' ? 'audio' : activeCat));
    const openBtn = containerEl.querySelector('#btnSharedOpenDir');
    if (openBtn) openBtn.addEventListener('click', () => opts.onOpenDir && opts.onOpenDir());
    const emptyOpen = containerEl.querySelector('#btnSharedEmptyOpen');
    if (emptyOpen) emptyOpen.addEventListener('click', () => opts.onOpenDir && opts.onOpenDir());
  }

  const exported = { CATEGORIES, classifyAsset, filterAssets, renderSharedPanel };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.CapCapSharedAssets = exported;
})(typeof window !== 'undefined' ? window : globalThis);
