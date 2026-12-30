/* FrameLab Studio - Visual Undo/Redo History Manager (Module) */
(function initFrameLabHistory(root) {
  const esc = (typeof module !== 'undefined' && module.exports ? require('./html-safe') : root.FrameLabHtml).escapeHtml;

  function formatClock(ts) {
    const d = new Date(ts || Date.now());
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function createHistoryManager(maxEntries = 50) {
    const limit = Math.max(10, Number(maxEntries) || 50);
    let entries = [];
    let cursor = -1;

    function cloneClips(clips) {
      return JSON.stringify(Array.isArray(clips) ? clips : []);
    }

    function record(clips, label = 'Chỉnh sửa', source = 'user') {
      const snap = cloneClips(clips);
      if (cursor >= 0 && entries[cursor] && entries[cursor].snapshot === snap) {
        return entries[cursor];
      }
      if (cursor < entries.length - 1) {
        entries = entries.slice(0, cursor + 1);
      }
      const item = {
        id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: String(label || 'Chỉnh sửa').slice(0, 42),
        source: source === 'agent' ? 'agent' : 'user',
        time: Date.now(),
        clock: formatClock(Date.now()),
        clipCount: Array.isArray(clips) ? clips.length : 0,
        snapshot: snap
      };
      entries.push(item);
      if (entries.length > limit) {
        entries.shift();
      }
      cursor = entries.length - 1;
      return item;
    }

    function canUndo() {
      return cursor > 0;
    }

    function canRedo() {
      return cursor >= 0 && cursor < entries.length - 1;
    }

    function undo() {
      if (!canUndo()) return null;
      cursor -= 1;
      return { entry: entries[cursor], clips: JSON.parse(entries[cursor].snapshot), cursor };
    }

    function redo() {
      if (!canRedo()) return null;
      cursor += 1;
      return { entry: entries[cursor], clips: JSON.parse(entries[cursor].snapshot), cursor };
    }

    function jumpTo(index) {
      const idx = Number(index);
      if (!Number.isInteger(idx) || idx < 0 || idx >= entries.length) return null;
      cursor = idx;
      return { entry: entries[cursor], clips: JSON.parse(entries[cursor].snapshot), cursor };
    }

    // Đổi nội dung mọi mốc, dùng khi tệp của dự án được nối lại ở chỗ khác
    function rewrite(fn) { entries.forEach((e) => { e.snapshot = JSON.stringify(fn(JSON.parse(e.snapshot))); }); }

    function getEntries() {
      return entries.map((e, idx) => ({
        id: e.id,
        index: idx,
        label: e.label,
        source: e.source,
        clock: e.clock,
        clipCount: e.clipCount,
        active: idx === cursor,
        isFuture: idx > cursor
      }));
    }

    function clear(initialClips = []) {
      entries = [];
      cursor = -1;
      record(initialClips, 'Khởi tạo', 'user');
    }

    function renderPopover(listEl, onJump) {
      if (!listEl) return;
      const items = getEntries();
      if (items.length === 0) {
        listEl.innerHTML = `<div class="history-empty">Chưa có thao tác</div>`;
        return;
      }
      listEl.innerHTML = items.slice().reverse().map((it) => `
        <button type="button" class="history-row ${it.active ? 'active' : ''} ${it.isFuture ? 'future' : ''}" data-hidx="${it.index}">
          <span class="history-dot ${it.source === 'agent' ? 'agent' : ''}"></span>
          <span class="history-label">${esc(it.label)}</span>
          <span class="history-time">${it.clock}</span>
        </button>
      `).join('');
      listEl.querySelectorAll('[data-hidx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.hidx);
          if (typeof onJump === 'function') onJump(idx);
        });
      });
    }

    return {
      record,
      canUndo,
      rewrite,
      canRedo,
      undo,
      redo,
      jumpTo,
      getEntries,
      getCursor: () => cursor,
      clear,
      renderPopover
    };
  }

  const exported = { createHistoryManager };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.FrameLabHistory = exported;
})(typeof window !== 'undefined' ? window : globalThis);
