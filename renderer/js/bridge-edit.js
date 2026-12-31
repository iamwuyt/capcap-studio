/* FrameLab Studio - Phép dựng cho Agent: chọn clip, đổi mọi thuộc tính, tách, xếp, thay nguồn, soát lỗi sau khi sửa */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(Object.assign(Object.create(globalThis), { FrameLabDungCore: require('./dung-core') }));
  else root.FrameLabBridgeEdit = factory(root);
})(typeof self !== 'undefined' ? self : this, function (g) {
  const r3 = (v) => Math.round(Number(v) * 1000) / 1000;
  const lim = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const fam = (t) => String(t || '').charAt(0);
  const end = (c) => c.start + c.duration;
  const yes = (v) => (typeof v === 'string' ? !/^(false|off|none|0|no|không)$/i.test(v) : Boolean(v));
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
  const pickOf = (map, v, d) => { const k = plain(v); return Object.values(map).includes(v) ? v : map[k] || d; };
  const BLEND = { 'binh thuong': 'normal', normal: 'normal', screen: 'screen', 'man hinh': 'screen', multiply: 'multiply', 'nhan toi': 'multiply', overlay: 'overlay', phu: 'overlay' };
  const MASK = { none: 'none', khong: 'none', circle: 'circle', tron: 'circle', rect: 'rect', 'chu nhat': 'rect', split_h: 'split_h', split_v: 'split_v', heart: 'heart', 'trai tim': 'heart' };
  const STAB = { nhe: 'light', vua: 'mid', manh: 'strong', 'khoa may': 'lock', light: 'light', mid: 'mid', strong: 'strong', lock: 'lock' };
  const RAMP = ['none', 'montage', 'hero', 'bullet', 'jump_cut', 'flash_in', 'flash_out'];
  const ADJ = ['brightness', 'temp', 'tint', 'saturation', 'exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'sharpen', 'clarity', 'grain', 'fade', 'vignette'];

  // ----- Chọn clip -----
  const has = (a) => ['clipId', 'clipIds', 'where', 'track'].some((k) => a[k] !== undefined);
  function targets(state, a) {
    const all = [...(state.clips || [])].sort((x, y) => x.start - y.start);
    if (a.clipIds) return a.clipIds.map((id) => all.find((c) => c.id === id)).filter(Boolean);
    if (a.clipId) return all.filter((c) => c.id === a.clipId);
    const w = a.where || (a.track ? { track: a.track } : null);
    if (!w) return all.filter((c) => c.id === state.selectedClipId);
    let l = all.filter((c) => (!w.track || (Array.isArray(w.track) ? w.track : [w.track]).some((t) => c.track === t || (t.length === 1 && fam(c.track) === t))) && (!w.type || c.type === w.type)
      && (!w.name || plain(c.name).includes(plain(w.name))) && (!w.text || plain(c.text).includes(plain(w.text)))
      && (w.from === undefined || end(c) > Number(w.from)) && (w.to === undefined || c.start < Number(w.to)));
    const idx = a.index !== undefined ? a.index : w.index;
    if (idx !== undefined && idx !== null) l = (Array.isArray(idx) ? idx : [idx]).map((i) => l[i < 0 ? l.length + Number(i) : Number(i)]).filter(Boolean);
    return l;
  }

  function setVolume(c, v) { const db = lim(v, -60, 20, 0); c.volumeDb = db; c.volume = db <= -59.5 ? 0 : Math.round(Math.pow(10, db / 20) * 100); }

  // ----- Thuộc tính: tên -> cách áp. Dùng chung cho mọi lệnh tạo và sửa -----
  const num = (key, lo, hi) => (c, v) => { const n = Number(v); if (Number.isFinite(n)) c[key] = Math.max(lo, Math.min(hi, n)); };
  const str = (key) => (c, v) => { c[key] = String(v); };
  const bool = (key) => (c, v) => { c[key] = yes(v); };
  const sides = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? [v.left, v.top, v.right, v.bottom] : []);
  const PROPS = {
    text: (c, v) => { if (g.FrameLabMotion) g.FrameLabMotion.setText(c, String(v)); else c.text = String(v); },
    fontFamily: str('fontFamily'), fontSize: num('fontSize', 6, 400), color: str('color'), strokeWidth: num('strokeWidth', 0, 60), strokeColor: str('strokeColor'), bgColor: (c, v) => { c.bgColor = yes(v) ? String(v) : ''; },
    bold: bool('bold'), italic: bool('italic'), underline: bool('underline'), letterSpacing: num('letterSpacing', -20, 100), lineHeight: num('lineHeight', -50, 200), alignH: str('alignH'),
    yPos: num('yPos', 0, 100), wrapWidth: num('wrapWidth', 10, 100), captionAnim: (c, v, a) => { c.captionAnim = String(v); c.karaoke = c.captionAnim === 'karaoke' || Boolean(a.karaoke); }, karaoke: bool('karaoke'),
    motion: (c, v) => { if (g.FrameLabMotion) c.mg = yes(v) ? g.FrameLabMotion.create(String(v), c) : null; },
    scale: num('scale', 1, 2000), posX: num('posX', -8000, 8000), posY: num('posY', -8000, 8000), rotation: num('rotation', -3600, 3600), opacity: num('opacity', 0, 100), flipH: bool('flipH'), flipV: bool('flipV'),
    blendMode: (c, v) => { c.blendMode = pickOf(BLEND, v, 'normal'); c.blendEnabled = true; }, strength: num('strength', 0, 100), reverse: bool('reverse'),
    mask: (c, v) => { const o = v && typeof v === 'object' ? v : { shape: v }; c.mask = { shape: pickOf(MASK, o.shape === false ? 'none' : o.shape, 'none'), scale: lim(o.scale, 20, 100, 80) }; },
    crop: (c, v) => { if (!v || typeof v !== 'object') delete c.crop; else c.crop = { w: lim(v.w, 0.05, 1, 1), h: lim(v.h, 0.05, 1, 1) }; },
    speedRamp: (c, v) => { const D = g.FrameLabDungCore; c.speedRamp = Array.isArray(v) ? D.rampId(v) : D.isDrawn(v) ? D.rampId(D.rampPoints(v)) : RAMP.includes(String(v)) ? String(v) : 'none'; },
    cut: (c, v) => { const l = g.FrameLabDungCore.cleanV('cut', sides(v)); if (l.some((x) => x > 0)) c.cut = l; else delete c.cut; },
    keys: (c, v) => {
      const D = g.FrameLabDungCore;
      if (!yes(v)) { delete c.keys; return; }
      for (const [k, list] of Object.entries(v)) {
        if (!D.KEYS[k]) continue;
        if (c.keys) { c.keys = { ...c.keys }; delete c.keys[k]; if (!Object.keys(c.keys).length) delete c.keys; }
        (Array.isArray(list) ? list : []).slice(0, 200).forEach((p) => { const [t, x, e] = Array.isArray(p) ? p : [p.t, p.v, p.e]; if (Number.isFinite(Number(t))) D.setKey(c, k, Number(t), k === 'cut' ? sides(x) : x, e); });
      }
    },
    keyframes: (c, v) => {
      if (!Array.isArray(v) || !v.length) { c.keyframes = []; return; }
      let last = { posX: Number(c.posX) || 0, posY: Number(c.posY) || 0, scale: Number(c.scale) || 100, opacity: c.opacity === undefined ? 100 : Number(c.opacity) };
      c.keyframes = [...v].filter((k) => k && Number.isFinite(Number(k.t))).sort((a, b) => a.t - b.t).map((k) => { last = Object.fromEntries(Object.keys(last).map((p) => [p, k[p] === undefined ? last[p] : Number(k[p])])); const e = g.FrameLabDungCore.cleanEase(k.e !== undefined ? k.e : k.ease); return { t: Math.max(0, r3(k.t)), ...last, ...(e ? { e } : {}) }; });
    },
    adjust: (c, v) => { c.adjust = { ...(c.adjust || {}) }; Object.entries(v || {}).forEach(([k, x]) => { if (ADJ.includes(k)) { const top = k === 'saturation' || ['sharpen', 'clarity', 'grain', 'fade'].includes(k) ? 100 : 50; c.adjust[k] = lim(x, ['sharpen', 'clarity', 'grain', 'fade'].includes(k) ? 0 : -top, top, 0); } });
      const D = g.FrameLabDungCore;
      if (v && v.curves !== undefined) { const o = Object.fromEntries(D.CH.map((k) => [k, D.cleanCurve((v.curves || {})[k])]).filter(([, p]) => !D.flat(p))); if (Object.keys(o).length) c.adjust.curves = o; else delete c.adjust.curves; }
      if (v && v.hsl !== undefined) { const o = Object.fromEntries(D.BANDS.map(([k]) => [k, [0, 1, 2].map((i) => lim(((v.hsl || {})[k] || [])[i], -100, 100, 0))]).filter(([, l]) => l.some((x) => x))); if (Object.keys(o).length) c.adjust.hsl = o; else delete c.adjust.hsl; }
    },
    lutPath: str('lutPath'), lutName: str('lutName'), lutIntensity: num('lutIntensity', 0, 100),
    volumeDb: setVolume, fadeIn: num('fadeIn', 0, 60), fadeOut: num('fadeOut', 0, 60), normalizeLoudness: bool('normalizeLoudness'), voiceEnhance: bool('voiceEnhance'), voiceFx: str('voiceFx'), voiceMode: str('voiceMode'),
    denoise: (c, v) => { c.denoise = yes(v); c.denoiseMode = plain(v) === 'deep' || plain(v) === 'ky' ? 'deep' : 'fast'; }, dnLevel: num('dnLevel', 0, 100),
    stabilize: (c, v) => { c.stabilize = yes(v); c.stab = { crop: 15, ...(c.stab || {}), mode: pickOf(STAB, v, 'mid') }; },
    enhance: bool('enhance'), denoiseVideo: bool('denoiseVideo'), opticalFlow: bool('opticalFlow'),
    filter: str('filterPreset'), effect: str('effect'), transition: str('transition'), disabled: bool('disabled'), name: str('name')
  };
  // Khóa điều khiển lệnh, không phải thuộc tính của clip
  const CONTROL = new Set(['inLane', 'type', 'as', 'clipId', 'clipIds', 'where', 'track', 'index', 'start', 'end', 'duration', 'trimStart', 'speed', 'after', 'before', 'gap', 'ripple', 'fit', 'asset', 'kind', 'pick', 'mediaId', 'mediaName', 'filePath', 'query', 'addToTimeline', 'preset', 'caption', 'lut', 'label', 'why', 'note', 'userSaid']);

  // Mốc thời gian viết được theo clip khác: after "$a" là ngay sau clip a, end "video" là hết phần hình
  function when(state, a, c) {
    const of = (id) => (state.clips || []).find((x) => x.id === id);
    const gap = Number(a.gap) || 0;
    if (a.after && of(a.after)) return Math.max(0, r3(end(of(a.after)) + gap));
    if (a.before && of(a.before)) return Math.max(0, r3(of(a.before).start - gap - (Number(a.duration) || (c && c.duration) || 0)));
    return a.start === undefined || a.start === null ? undefined : Math.max(0, r3(a.start));
  }
  const videoEnd = (state) => Math.max(0, ...(state.clips || []).filter((c) => fam(c.track) === 'V').map(end));

  // Áp mọi thuộc tính có trong lệnh. notes nhận những chỗ phải tự điều chỉnh
  function apply(state, c, a, notes, isNew) {
    const old = { duration: c.duration, speed: Number(c.speed) || 1 };
    const start = when(state, a, c);
    if (start !== undefined) c.start = start;
    if (a.trimStart !== undefined) c.trimStart = Math.max(0, Number(a.trimStart) || 0);
    if (a.speed !== undefined) c.speed = lim(a.speed, 0.1, 10, 1);
    if (a.end !== undefined) c.duration = Math.max(0.1, r3((plain(a.end) === 'video' ? videoEnd(state) : Number(a.end)) - c.start)) || c.duration;
    else if (a.duration !== undefined && Number(a.duration) > 0) c.duration = Math.max(0.1, r3(a.duration));
    else if (a.speed !== undefined && c.speed !== old.speed && ['video', 'audio'].includes(c.type)) c.duration = Math.max(0.1, r3((old.duration * old.speed) / c.speed));
    const media = c.mediaId && (state.mediaLibrary || []).find((m) => m.id === c.mediaId);
    if (media && ['video', 'audio'].includes(c.type) && media.duration > 0 && !(c.speedRamp && c.speedRamp !== 'none') && !(a.speedRamp && a.speedRamp !== 'none')) {
      const left = (media.duration - (c.trimStart || 0)) / (Number(c.speed) || 1);
      if (left < 0.1) notes.push(`"${c.name}" có trimStart vượt quá nguồn dài ${r3(media.duration)}s`);
      else if (c.duration > left + 0.05) { notes.push(`"${c.name}" chỉ còn ${r3(left)}s nguồn nên đã rút từ ${c.duration}s`); c.duration = r3(left); }
    }
    if (!isNew && a.toTrack !== undefined) { if (fam(a.toTrack) === fam(c.track)) c.track = String(a.toTrack); else notes.push(`Không chuyển được từ ${c.track} sang ${a.toTrack}`); }
    for (const [k, v] of Object.entries(a)) {
      if (v === undefined || v === null || CONTROL.has(k) || k === 'toTrack') continue;
      if (PROPS[k]) PROPS[k](c, v, a);
      else if (!notes.some((n) => n.includes(`"${k}"`))) notes.push(`Không có thuộc tính "${k}"`);
    }
  }

  // ----- Phép dựng -----
  let seq = 0;
  const newId = (c) => `${c.type === 'text' ? 't' : 'c'}_${Date.now()}_${(seq += 1).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  function splitAt(state, c, t) {
    if (t <= c.start + 0.05 || t >= end(c) - 0.05) return null;
    const left = r3(t - c.start);
    const right = { ...JSON.parse(JSON.stringify(c)), id: newId(c), start: r3(t), duration: r3(c.duration - left), trimStart: r3((c.trimStart || 0) + left * (Number(c.speed) || 1)) };
    g.FrameLabDungCore.splitKeys(c, right, left, c.duration);
    // Chuyển tiếp thuộc đầu clip, rõ dần ở đầu và mờ dần ở cuối nên không nhân đôi ở chỗ tách
    if (right.transition) right.transition = 'none';
    right.fadeIn = 0;
    c.duration = left;
    c.fadeOut = 0;
    state.clips.push(right);
    return right;
  }
  // Bỏ một khoảng trên mọi lớp rồi dồn phần sau lên
  function removeRange(state, from, to, opt = {}) {
    const on = (c) => !opt.track || c.track === opt.track;
    [from, to].forEach((t) => [...state.clips].filter(on).forEach((c) => splitAt(state, c, t)));
    const gone = state.clips.filter((c) => on(c) && c.start >= from - 0.02 && end(c) <= to + 0.02);
    state.clips = state.clips.filter((c) => !gone.includes(c));
    if (opt.ripple !== false) state.clips.forEach((c) => { if (on(c) && c.start >= to - 0.02) c.start = Math.max(0, r3(c.start - (to - from))); });
    return gone.length;
  }
  function closeGaps(state, track, order, gap = 0) {
    const l = state.clips.filter((c) => c.track === track).sort((a, b) => a.start - b.start);
    if (order) l.sort((a, b) => { const i = order.indexOf(a.id); const j = order.indexOf(b.id); return (i < 0 ? 1e6 : i) - (j < 0 ? 1e6 : j); });
    let t = order ? Math.min(...l.map((c) => c.start)) : l.length ? l[0].start : 0;
    if (!order && t < 0.3) t = 0;
    l.forEach((c) => { c.start = r3(t); t += c.duration + gap; });
    return l.length;
  }

  // Soát nhanh để Agent tự sửa: khe đen, chồng nhau ở lớp chính, nhạc dài hơn hình, thiếu phông
  function check(state) {
    const out = [];
    const v = state.clips.filter((c) => c.track === 'V1' && !c.disabled).sort((a, b) => a.start - b.start);
    if (v.length && v[0].start > 0.05) out.push(`V1 trống ${r3(v[0].start)}s đầu`);
    v.forEach((c, i) => {
      const n = v[i + 1];
      if (!n) return;
      const d = r3(n.start - end(c));
      if (d > 0.05) out.push(`V1 hở ${d}s tại ${r3(end(c))}s`);
      if (d < -0.05) out.push(`V1 chồng nhau ${-d}s tại ${n.start}s giữa ${c.id} và ${n.id}`);
    });
    const stop = videoEnd(state);
    state.clips.filter((c) => ['A', 'T'].includes(fam(c.track)) && !c.disabled && stop > 0 && end(c) > stop + 0.3).slice(0, 6).forEach((c) => out.push(`${c.track} "${String(c.name || '').slice(0, 24)}" dài hơn hình ${r3(end(c) - stop)}s`));
    return out.slice(0, 20);
  }
  return { PROPS, CONTROL, has, targets, apply, when, splitAt, removeRange, closeGaps, check, videoEnd, newId, end, r3, fam };
});
