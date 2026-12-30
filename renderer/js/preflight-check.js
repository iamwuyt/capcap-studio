/* FrameLab Studio - Pre-Flight Export Check Engine (Module) */
(function initFrameLabPreflight(root) {
  const esc = (typeof module !== 'undefined' && module.exports ? require('./html-safe') : root.FrameLabHtml).escapeHtml;

  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function runPreflight(state, opts = {}) {
    const items = [];
    const clips = Array.isArray(state && state.clips) ? state.clips : [];
    const mediaLib = Array.isArray(state && state.mediaLibrary) ? state.mediaLibrary : [];
    const ratio = (state && state.project && state.project.ratio) || '9:16';
    const useInOut = Boolean(opts.useInOut);
    const inPoint = opts.inPoint != null ? Number(opts.inPoint) : null;
    const outPoint = opts.outPoint != null ? Number(opts.outPoint) : null;

    const v1Clips = clips
      .filter((c) => c && c.track === 'V1' && !c.disabled)
      .sort((a, b) => (Number(a.start) || 0) - (Number(b.start) || 0));

    if (v1Clips.length === 0) {
      items.push({
        id: 'pf_empty_v1',
        severity: 'error',
        code: 'EMPTY_V1',
        label: 'Trống lớp V1',
        time: 0,
        clipId: null
      });
    } else {
      // 1. Check black frame gaps on V1 (>= 0.04s)
      if ((Number(v1Clips[0].start) || 0) >= 0.04) {
        items.push({
          id: 'pf_gap_start',
          severity: 'warn',
          code: 'BLACK_GAP',
          label: `Khe đen 00:00`,
          time: 0,
          clipId: v1Clips[0].id
        });
      }
      for (let i = 1; i < v1Clips.length; i++) {
        const prevEnd = (Number(v1Clips[i - 1].start) || 0) + (Number(v1Clips[i - 1].duration) || 0);
        const curStart = Number(v1Clips[i].start) || 0;
        if (curStart - prevEnd >= 0.04) {
          items.push({
            id: `pf_gap_${i}`,
            severity: 'warn',
            code: 'BLACK_GAP',
            label: `Khe đen ${fmtSec(prevEnd)}`,
            time: prevEnd,
            clipId: v1Clips[i].id
          });
        }
      }
    }

    // 2. Check missing media paths for active video/image/audio clips
    const mediaMap = new Map(mediaLib.map((m) => [m.id, m]));
    clips.forEach((c) => {
      if (!c || c.disabled) return;
      if (c.type === 'video' || c.type === 'image' || c.type === 'audio') {
        const m = c.mediaId ? mediaMap.get(c.mediaId) : null;
        const hasSrc = Boolean(c.filePath || (m && (m.filePath || m.objectUrl || m.url)));
        if (!hasSrc) {
          items.push({
            id: `pf_src_${c.id}`,
            severity: 'error',
            code: 'MISSING_SOURCE',
            label: `Mất tệp ${fmtSec(c.start)}`,
            time: Number(c.start) || 0,
            clipId: c.id
          });
        }
      }
      // 3. Check very low volume (dưới 15 trên thang 0-100, chưa tắt tiếng)
      if ((c.type === 'video' || c.type === 'audio') && c.audioBasicEnabled !== false && !c.muted) {
        const vol = c.volume !== undefined ? Number(c.volume) : 100;
        if (vol > 0 && vol < 15) {
          items.push({
            id: `pf_vol_${c.id}`,
            severity: 'warn',
            code: 'LOW_VOLUME',
            label: `Âm nhỏ ${fmtSec(c.start)}`,
            time: Number(c.start) || 0,
            clipId: c.id
          });
        }
      }
      // 4. Check overflowing caption lines
      if (c.type === 'text' || (c.track && String(c.track).startsWith('T'))) {
        const maxChars = ratio === '16:9' ? 72 : 46;
        const lines = String(c.text || '').split(/\r?\n/);
        if (lines.some((ln) => ln.length > maxChars)) {
          items.push({
            id: `pf_txt_${c.id}`,
            severity: 'warn',
            code: 'TEXT_OVERFLOW',
            label: `Chữ dài ${fmtSec(c.start)}`,
            time: Number(c.start) || 0,
            clipId: c.id
          });
        }
      }
    });

    // 5. Check In/Out range validity
    if (useInOut) {
      if (inPoint === null || outPoint === null || outPoint - inPoint < 0.1) {
        items.push({
          id: 'pf_inout',
          severity: 'error',
          code: 'INVALID_IN_OUT',
          label: 'Vùng In–Out lỗi',
          time: inPoint || 0,
          clipId: null
        });
      }
    }

    const errors = items.filter((x) => x.severity === 'error');
    const warnings = items.filter((x) => x.severity === 'warn');
    return {
      ok: errors.length === 0,
      clean: items.length === 0,
      errors,
      warnings,
      items
    };
  }

  function renderStrip(containerEl, report, onJump) {
    if (!containerEl) return;
    if (!report || report.clean) {
      containerEl.innerHTML = `<span class="pf-pill ok">✓ Sẵn sàng xuất</span>`;
      return;
    }
    const visible = report.items.slice(0, 6);
    const extra = report.items.length - visible.length;
    containerEl.innerHTML = visible.map((it) => `
      <button type="button" class="pf-pill ${it.severity}" data-pftime="${Number(it.time) || 0}" data-pfclip="${esc(it.clipId || '')}" title="Nhảy tới vị trí">
        ${it.severity === 'error' ? '✕' : '⚠'} ${esc(it.label)}
      </button>
    `).join('') + (extra > 0 ? `<span class="pf-pill warn">+${extra}</span>` : '');

    containerEl.querySelectorAll('[data-pftime]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof onJump === 'function') {
          onJump(Number(btn.dataset.pftime) || 0, btn.dataset.pfclip || null);
        }
      });
    });
  }

  const exported = { runPreflight, renderStrip };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.FrameLabPreflight = exported;
})(typeof window !== 'undefined' ? window : globalThis);
