/* FrameLab Studio - Stage 2 Media Organizer (Color Tags, Search & Type Filter) */
(function initFrameLabMediaOrg(root) {
  const COLOR_TAGS = [
    { id: 'none', hex: 'transparent', label: 'Tất cả' },
    { id: 'red', hex: '#ef4444', label: 'Đỏ' },
    { id: 'amber', hex: '#f59e0b', label: 'Vàng' },
    { id: 'green', hex: '#22c55e', label: 'Lục' },
    { id: 'cyan', hex: '#00c4cc', label: 'Xanh' },
    { id: 'purple', hex: '#a855f7', label: 'Tím' }
  ];

  function getColorHex(tagId) {
    const found = COLOR_TAGS.find((t) => t.id === tagId);
    return found ? found.hex : 'transparent';
  }

  function cycleColorTag(currentId) {
    const idx = COLOR_TAGS.findIndex((t) => t.id === (currentId || 'none'));
    const next = COLOR_TAGS[(idx + 1) % COLOR_TAGS.length];
    return next.id;
  }

  // Tệp do công cụ hoặc mục Mở rộng của app tạo ra
  const isMade = (m) => /[\\/](?:_library[\\/](?:cong-cu|mo-rong)|Tai-nguyen[\\/](?:Cong-cu|Mo-rong))[\\/]/.test(String((m && m.filePath) || ''));
  function filterMediaLibrary(list, opts = {}) {
    const arr = Array.isArray(list) ? list : [];
    const q = String(opts.query || '').trim().toLowerCase();
    const type = opts.type || 'all';
    const color = opts.color || 'all';
    return arr.filter((m) => {
      if (!m) return false;
      if (type === 'made' ? !isMade(m) : (type !== 'all' && m.type !== type)) return false;
      if (color !== 'all' && color !== 'none' && (m.colorTag || 'none') !== color) return false;
      if (q && !String(m.name || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  const exported = {
    COLOR_TAGS,
    getColorHex,
    cycleColorTag,
    isMade,
    filterMediaLibrary
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.FrameLabMediaOrg = exported;
})(typeof window !== 'undefined' ? window : globalThis);
