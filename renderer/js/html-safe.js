/* FrameLab Studio - Thoát HTML và làm sạch dữ liệu dự án nạp từ ngoài */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ratios'));
  else root.FrameLabHtml = factory(root.FrameLabRatios);
})(typeof self !== 'undefined' ? self : this, function (Ratios) {
  const ID_KEYS = new Set(['id', 'mediaId', 'bgmTrackId']);
  const COLOR_KEYS = new Set(['color', 'strokeColor', 'bgColor', 'karaokeColor', 'accent']);
  const TEXT_KEYS = new Set(['name', 'text', 'word', 'filePath', 'lutPath', 'lutName', 'proxyPath', 'fontFamily', 'shadow', 'credit', 'lines', 'sub', 'src']);

  const NUM_KEYS = new Set(['volume', 'scale', 'opacity', 'rotation', 'speed', 'xPos', 'yPos', 'trimStart', 'sourceDuration', 'brightness', 'contrast', 'saturation', 'fontSize', 'fadeIn', 'fadeOut', 'transitionDuration', 'strength']);

  function escapeHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, (ch) => `&#${ch.charCodeAt(0)};`);
  }

  function cleanValue(key, v) {
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (Array.isArray(v)) return v.map((x) => cleanValue(key, x));
    if (typeof v === 'object') return cleanObject(v);
    const s = String(v);
    if (ID_KEYS.has(key)) return s.replace(/[^\w.-]/g, '_');
    if (COLOR_KEYS.has(key)) return /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|transparent)?$/i.test(s) ? s : '#ffffff';
    if (key === 'objectUrl') return /^data:(image|audio|video)\/[\w.+-]+[;,]/i.test(s) ? s : '';
    if (TEXT_KEYS.has(key)) return s;
    return s.replace(/[<>"'`&]/g, '');
  }

  function cleanObject(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === '__proto__' || v === undefined) continue;
      if (NUM_KEYS.has(k) && (typeof v === 'string' || v === null)) { const n = v === null || !v.trim() ? NaN : Number(v); if (Number.isFinite(n)) out[k] = n; continue; }
      out[k] = cleanValue(k, v);
    }
    return out;
  }

  // Dữ liệu .framelab có thể do người khác gửi: chuẩn hóa trước khi đưa vào giao diện
  function sanitizeProjectData(data) {
    const d = data && typeof data === 'object' ? data : {};
    const finite = (v, min) => Math.max(min, Number(v) || 0);
    const project = d.project && typeof d.project === 'object' ? cleanObject(d.project) : null;
    if (project) {
      project.name = String((d.project.name ?? '') || 'FrameLab');
      project.path = String(d.project.path || '');
      project.ratio = Ratios.valid(project.ratio);
      project.fps = Math.min(120, finite(project.fps, 0)) || 30;
    }
    const list = (x) => (Array.isArray(x) ? x : []).filter((c) => c && typeof c === 'object').map(cleanObject);
    const clipsOf = (x) => list(x).map((c) => ({ ...c, start: finite(c.start, 0), duration: finite(c.duration, 0.1), ...(/^cap_/.test(c.id || '') ? { caption: true } : {}) }));
    if (project && project.variants) { project.variants = (Array.isArray(project.variants) ? project.variants : []).filter((v) => v && v.id).slice(0, 12).map((v) => ({ ...v, name: String(v.name || 'Bản'), ratio: Ratios.valid(v.ratio), clips: clipsOf(v.clips) })); if (!project.variants.some((v) => v.id === project.variant)) { delete project.variants; delete project.variant; } }
    return {
      project,
      mediaLibrary: list(d.mediaLibrary).map((m) => ({ ...m, duration: finite(m.duration, 0) })),
      clips: clipsOf(d.clips)
    };
  }

  return { escapeHtml, sanitizeProjectData };
});
