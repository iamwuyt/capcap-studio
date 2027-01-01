/* FrameLab Studio - Tab Công cụ: 30 công cụ dựng nhanh, mỗi công cụ một thẻ nhỏ và một bảng tùy chọn ngắn */
(function (root) {
  const Core = root.FrameLabToolsCore;
  const ML = root.FrameLabML;
  const Painted = root.FrameLabPainted;
  const Library = root.FrameLabLibrary;
  const Kho = root.FrameLabKho;
  const Html = root.FrameLabHtml;
  const Ratios = root.FrameLabRatios;
  const esc = Html.escapeHtml;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const endOf = (c) => c.start + c.duration;
  const GROUPS = ['Ảnh và video', 'Âm thanh', 'Chữ', 'Dựng nhanh'];
  const LANGS = ['English', 'Tiếng Việt', '中文', '日本語', '한국어', 'ภาษาไทย', 'Français', 'Español'];

  let ctx = null;
  const view = { open: '', values: {}, extra: {} };
  // Một việc đang chạy: { id, note, value, stop }
  let job = null;

  // ===== TÙY CHỌN =====
  const seg = (key, label, list, def) => ({ t: 'seg', key, label, list, def: def ?? list[0][0] });
  const sel = (key, label, list, def) => ({ t: 'sel', key, label, list, def: def ?? list[0][0] });
  const rng = (key, label, min, max, def, unit = '') => ({ t: 'rng', key, label, min, max, def, unit });
  const col = (key, label, def) => ({ t: 'col', key, label, def });
  const chk = (key, label, def) => ({ t: 'chk', key, label, def });
  const txt = (key, label, hint = '', rows = 0) => ({ t: 'txt', key, label, hint, rows, def: '' });

  // Đường nét biểu tượng, khung 24x24
  const I = {
    cut: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/><path d="M2 2l20 20" stroke-dasharray="2 2"/>',
    cutv: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="10" r="2.5"/><path d="M7 19c.5-3 2.500-4.500 5-4.500s4.500 1.500 5 4.500"/>',
    up: '<path d="M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7"/>',
    erase: '<path d="M8 20h12M5 13l8-8 6 6-9 9H8z"/><path d="M9 9l6 6"/>',
    blur: '<circle cx="12" cy="12" r="9" stroke-dasharray="2 3"/><circle cx="12" cy="12" r="4"/>',
    behind: '<path d="M3 5h12M9 5v9"/><circle cx="16" cy="11" r="3"/><path d="M10 21c.6-4 3-6 6-6s5 2 5.500 6"/>',
    follow: '<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><path d="M8.500 9h7M12 9v7"/>',
    line: '<circle cx="12" cy="8" r="3"/><path d="M6 20c.5-5 3-7 6-7s5.500 2 6 7z"/><path d="M12 2a6 6 0 0 1 5 9.500c3 1.500 4 5 4 9.500H3c0-4.500 1-8 4-9.500A6 6 0 0 1 12 2z" opacity=".55"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18"/>',
    color: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
    split: '<path d="M4 9v6M8 6v12M12 3v18M16 6v12M20 9v6"/><path d="M2 12h20" stroke-dasharray="2 2"/>',
    duck: '<path d="M3 7h5l3 9h5l3-9h2"/>',
    ai: '<path d="M9 18V6l10-2v11"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="15" r="2.500"/><path d="M4 3v4M2 5h4"/>',
    voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    sfx: '<path d="M4 5l7 7-7 7zM20 5l-7 7 7 7z"/>',
    fit: '<path d="M4 4v16M20 4v16M8 12h8M8 12l3-3M8 12l3 3M16 12l-3-3M16 12l-3 3"/>',
    wave: '<path d="M3 12h2l2-7 3 14 3-10 2 6 2-3h4"/>',
    srt: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 14h6M15 14h2M7 10h3M12 10h5"/>',
    lang: '<path d="M3 6h9M7.500 4v2M10 6c-1 4-4 7-7 8M5 9c1 2 3 4 6 5"/><path d="M13 20l4-10 4 10M14.500 17h5"/>',
    key: '<path d="M4 20h16"/><path d="M6 16L12 4l6 12M8.500 11h7"/>',
    emoji: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.500 3 4 3s3-1 4-3M9 9h.01M15 9h.01"/>',
    lyric: '<path d="M4 6h10M4 11h7M4 16h5"/><path d="M15 18V9l5-1v8"/><circle cx="13.500" cy="18" r="1.800"/><circle cx="18.500" cy="16" r="1.800"/>',
    edit: '<path d="M4 7h16M4 12h10M4 17h7"/><path d="M14 17l6-6M14 11l6 6"/>',
    um: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10.500h.01M12 10.500h.01M16 10.500h.01"/>',
    beat: '<rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><path d="M3 18h3l2-3 3 6 3-8 2 5h5"/>',
    tpl: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>',
    sheet: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>',
    brand: '<path d="M12 3l2.600 5.600 6 .7-4.500 4.200 1.200 6L12 16.500 6.700 19.500l1.200-6L3.400 9.300l6-.7z"/>',
    short: '<rect x="3" y="7" width="5" height="10" rx="1"/><rect x="10" y="7" width="5" height="10" rx="1"/><rect x="17" y="7" width="4" height="10" rx="1"/>',
    ratio: '<rect x="3" y="3" width="8" height="14" rx="1.500"/><rect x="9" y="11" width="12" height="8" rx="1.500"/>'
  };

  // ===== TRỢ GIÚP CHUNG =====
  const say = (note, value) => { if (!job) return; job.note = note; if (value !== undefined) job.value = value; paintJob(); };
  const halted = () => !job || job.stopped;
  const check = () => { if (halted()) throw new Error('Đã dừng'); };
  const fps = () => Math.max(12, Math.min(60, Number(ctx.state.project.fps) || 30));
  const pick = (types, msg) => {
    const c = ctx.selected();
    if (c && types.includes(c.type)) return c;
    const t = ctx.state.currentTime;
    const under = ctx.state.clips.filter((x) => types.includes(x.type) && !x.disabled && t >= x.start && t < endOf(x));
    if (under.length) return under.sort((a, b) => a.track.localeCompare(b.track))[0];
    const only = ctx.state.clips.filter((x) => types.includes(x.type) && !x.disabled);
    if (only.length === 1) return only[0];
    throw new Error(msg);
  };
  const visual = () => pick(['video', 'image'], 'Chọn một ảnh hoặc video trên timeline');
  const mediaOf = (c) => ctx.state.mediaLibrary.find((m) => m.id === c.mediaId) || {};
  const sourceDur = (c) => ctx.sourceDuration(c);
  const captions = () => ctx.state.clips.filter((c) => c.type === 'text' && c.caption && !c.second && !c.disabled).sort((a, b) => a.start - b.start);
  const needCaptions = () => { const l = captions(); if (!l.length) throw new Error('Cần có chú thích, hãy tạo ở tab Chú thích trước'); return l; };
  const musicClip = () => {
    const c = ctx.selected();
    if (c && c.type === 'audio') return c;
    const list = ctx.state.clips.filter((x) => x.type === 'audio' && !x.disabled);
    if (!list.length) throw new Error('Cần có nhạc trên timeline');
    return list.sort((a, b) => b.duration - a.duration)[0];
  };
  // Cỡ xử lý: giữ cỡ gốc, cạnh dài tối đa 1920
  function workSize(c, cap = 1920) {
    const m = mediaOf(c);
    const k = Math.min(1, cap / Math.max(m.width || 1, m.height || 1));
    const e = (v) => Math.max(2, Math.round((v * k) / 2) * 2);
    return [e(m.width || 1080), e(m.height || 1920)];
  }
  const smallSize = (w, h, side) => { const k = Math.min(1, side / Math.max(w, h)); const e = (v) => Math.max(2, Math.round((v * k) / 2) * 2); return [e(w), e(h)]; };

  // Chạy qua từng khung hình của clip: fn(rgba, i, t) trả về dữ liệu ghi vào sink hoặc không
  async function eachFrame(p, fn, note, from = 0, to = 1) {
    const o = await ctx.api.tools.framesOpen(p);
    if (!o.ok) throw new Error(o.error);
    const total = Math.max(1, Math.round(p.dur * p.fps));
    try {
      for (let i = 0; ; i++) {
        check();
        const f = await ctx.api.tools.framesNext(o.id);
        if (!f) return i;
        await fn(new Uint8ClampedArray(f.buffer, f.byteOffset, f.byteLength), i, i / p.fps, o.w, o.h);
        say(note, from + (to - from) * Math.min(1, (i + 1) / total));
      }
    } finally { ctx.api.tools.close(o.id); }
  }
  async function withSink(p, fn) {
    const s = await ctx.api.tools.sinkOpen(p);
    if (!s.ok) throw new Error(s.error);
    try {
      await fn((bytes) => ctx.api.tools.sinkFrame(s.id, bytes).then((ok) => { if (!ok) throw new Error('Không ghi được tệp tạm'); }));
      const res = await ctx.api.tools.sinkEnd(s.id);
      if (!res.ok) throw new Error(res.error);
      return res.filePath;
    } catch (err) { ctx.api.tools.close(s.id); throw err; }
  }
  async function renderFile(p, note) {
    const token = `${Date.now()}`;
    job.token = token;
    job.onProgress = (d) => { if (d.token === token) say(note, d.value); };
    say(note, 0);
    const res = await ctx.api.tools.run({ ...p, token });
    job.token = null;
    check();
    if (!res.ok) throw new Error(res.error);
    return res;
  }
  const loadAi = (names) => ML.need(names, (v) => say('Tải mô hình AI', v));

  const spanOf = (c) => ({ file: c.filePath, start: Number(c.trimStart) || 0, dur: r3(sourceDur(c)), fps: fps() });
  // Thay tệp của clip bằng tệp đã xử lý, nhớ tệp gốc để khôi phục
  function swapMedia(old, item, sameTime) {
    const c = ctx.state.clips.find((x) => x.id === old.id);
    if (!c) return;
    if (!c.origin) c.origin = { mediaId: c.mediaId, filePath: c.filePath, name: c.name, type: c.type, trimStart: c.trimStart, hasAudio: c.hasAudio, sourceDuration: c.sourceDuration };
    Object.assign(c, { mediaId: item.id, filePath: item.filePath, name: item.name, type: item.type });
    if (!sameTime) Object.assign(c, { trimStart: 0, sourceDuration: item.duration });
  }
  // Mọi tệp công cụ tạo ra đều vào Tệp phương tiện của dự án, kèm tên công cụ đã tạo
  const addFile = (res, name, type) => {
    const item = ctx.addMediaItems([{ name, filePath: res.filePath, probe: res.probe, type }])[0];
    if (job) item.made = job.id;
    // Bộ lọc đang bật có thể che mất tệp mới: mở Tệp phương tiện ra là phải thấy
    Object.assign(ctx.state, { mediaSubTab: 'project', mediaFilter: { ...ctx.state.mediaFilter, type: 'all', query: '' } });
    return item;
  };
  const saveCanvas = async (canvas, name) => {
    const res = await ctx.api.tools.save({ name, ext: 'png', bytes: await ML.png(canvas) });
    if (!res.ok) throw new Error(res.error);
    return addFile(res, name, 'image');
  };
  const imageOf = (c) => ML.imageCanvas(ctx.fileUrl(c.filePath));
  const commit = (label, fn) => { ctx.pushHistory(label); const out = fn(); ctx.refresh(); return out; };
  const newId = (p = 'c') => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const place = (item, start, dur, track, extra = {}) => ctx.placeClip(item, start, dur, track, extra);

  // Mặt nạ người cho từng khung, làm mượt theo thời gian để viền không nhấp nháy
  async function personMaskFile(span, w, h, side) {
    const [mw, mh] = ML.personSize(w, h, side);
    let prev = null;
    return withSink({ pix: 'gray', w: mw, h: mh, fps: span.fps }, (write) => eachFrame({ ...span, w: mw, h: mh }, async (rgba) => {
      const m = await ML.personMask(rgba, mw, mh);
      if (prev) for (let i = 0; i < m.length; i++) { const d = Math.abs(m[i] - prev[i]); if (d < 90) m[i] = m[i] * 0.65 + prev[i] * 0.35; }
      prev = m;
      await write(m);
    }, 'Tách người', 0, 1));
  }
  const QUALITY = seg('q', 'Chất lượng', [['320', 'Nhanh'], ['512', 'Kỹ']], '320');
  async function cutVideo(c, side, extra = {}) {
    await loadAi(['modnet']);
    const [w, h] = workSize(c);
    const span = extra.span || spanOf(c);
    const mask = await personMaskFile(span, w, h, Number(side) || 320);
    return renderFile({ kind: 'cutout', ...span, w, h, mask, hasAudio: extra.audio !== false && c.hasAudio !== false, outline: extra.outline || 0, color: extra.color, name: c.name.replace(/\.\w+$/, '') }, 'Ghép video');
  }

  // Tách giọng và nhạc của một clip thành tệp riêng. keep: '2' cả hai, 'voice', 'rest'
  async function splitStems(c, keep, onPart = () => {}) {
    const dur = sourceDur(c);
    if (dur > 900) throw new Error('Tối đa 15 phút mỗi lần, hãy cắt ngắn trước');
    await loadAi(['vocals', 'accompaniment']);
    say('Đọc âm thanh', null);
    const pcm = await ctx.api.tools.pcm({ file: c.filePath, start: Number(c.trimStart) || 0, dur, rate: 44100, ch: 2 });
    if (!pcm.ok) throw new Error(pcm.error);
    const out = await ML.separate(new Float32Array(pcm.data.buffer, pcm.data.byteOffset, pcm.data.byteLength >> 2), (p) => { if (!halted()) onPart(p); });
    check();
    const items = [];
    const base = c.name.replace(/\.\w+$/, '');
    for (const [k, name] of [['voice', 'giọng'], ['rest', 'nhạc']]) {
      if (keep !== '2' && keep !== k) continue;
      const file = await withSink({ pix: 'f32', rate: 44100, ch: 2 }, async (write) => { const b = new Uint8Array(out[k].buffer); for (let i = 0; i < b.length; i += 4194304) await write(b.slice(i, i + 4194304)); });
      const res = await ctx.api.tools.save({ name: `${base} ${name}`, ext: 'wav', from: file });
      if (!res.ok) throw new Error(res.error);
      items.push(addFile(res, `${base} ${name}`, 'audio'));
    }
    return items;
  }

  // ===== QUÉT CHỌN VÙNG TRÊN KHUNG XEM TRƯỚC =====
  function askRegion(c) {
    const canvas = document.getElementById('previewCanvas');
    const r = canvas.getBoundingClientRect();
    if (job && job.agent) {
      const g = job.region;
      if (!g || !(g.w > 0) || !(g.h > 0)) return Promise.reject(new Error('Cần region {x, y, w, h} theo phần của khung hình, từ 0 đến 1'));
      const q = ctx.clipRect(c, ctx.state.currentTime);
      const src = (x, y) => [(x * canvas.width - (q.cx - q.w / 2)) / q.w, (y * canvas.height - (q.cy - q.h / 2)) / q.h];
      const [[x0, y0], [x1, y1]] = [src(g.x, g.y), src(g.x + g.w, g.y + g.h)];
      const cl = (v) => Math.max(0, Math.min(1, v));
      const out = { x: cl(x0), y: cl(y0), w: cl(x1) - cl(x0), h: cl(y1) - cl(y0) };
      return out.w > 0.004 && out.h > 0.004 ? Promise.resolve(out) : Promise.reject(new Error('Vùng chọn nằm ngoài hình'));
    }
    const layer = document.createElement('div');
    layer.className = 'tool-region';
    layer.innerHTML = '<span>Quét chuột quanh vật · Esc để hủy</span><i></i>';
    Object.assign(layer.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.append(layer);
    const box = layer.querySelector('i');
    say('Quét chuột quanh vật trên khung xem trước', null);
    return new Promise((resolve, reject) => {
      let a = null;
      const done = (v, err) => { layer.remove(); document.removeEventListener('keydown', key, true); if (err) reject(err); else resolve(v); };
      const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null, new Error('Đã dừng')); } };
      document.addEventListener('keydown', key, true);
      if (job) job.abort = () => done(null, new Error('Đã dừng'));
      const at = (e) => [Math.max(0, Math.min(r.width, e.clientX - r.left)), Math.max(0, Math.min(r.height, e.clientY - r.top))];
      layer.addEventListener('pointerdown', (e) => { a = at(e); layer.setPointerCapture(e.pointerId); layer.classList.add('on'); });
      layer.addEventListener('pointermove', (e) => { if (!a) return; const b = at(e); Object.assign(box.style, { left: `${Math.min(a[0], b[0])}px`, top: `${Math.min(a[1], b[1])}px`, width: `${Math.abs(a[0] - b[0])}px`, height: `${Math.abs(a[1] - b[1])}px` }); });
      layer.addEventListener('pointerup', (e) => {
        if (!a) return;
        const b = at(e);
        if (Math.abs(a[0] - b[0]) < 8 || Math.abs(a[1] - b[1]) < 8) { a = null; return; }
        // Đổi từ khung hình sang phần của tệp nguồn
        const k = canvas.width / r.width;
        const q = ctx.clipRect(c, ctx.state.currentTime);
        const toSrc = (x, y) => [(x * k - (q.cx - q.w / 2)) / q.w, (y * k - (q.cy - q.h / 2)) / q.h];
        let [x0, y0] = toSrc(Math.min(a[0], b[0]), Math.min(a[1], b[1]));
        let [x1, y1] = toSrc(Math.max(a[0], b[0]), Math.max(a[1], b[1]));
        if (c.flipH) [x0, x1] = [1 - x1, 1 - x0];
        if (c.flipV) [y0, y1] = [1 - y1, 1 - y0];
        const cl = (v) => Math.max(0, Math.min(1, v));
        const out = { x: cl(x0), y: cl(y0), w: cl(x1) - cl(x0), h: cl(y1) - cl(y0) };
        done(out.w > 0.004 && out.h > 0.004 ? out : null, out.w > 0.004 && out.h > 0.004 ? null : new Error('Vùng chọn nằm ngoài hình'));
      });
    });
  }
  const pickFile = (kind) => { if (job && job.agent) throw new Error('Công cụ này cần người dùng tự chọn tệp'); return ctx.api.tools.pick(kind); };
  // Kim phát phải nằm trong clip thì người dùng mới thấy vật để khoanh
  function ensureInside(c) {
    const t = ctx.state.currentTime;
    if (t < c.start || t >= endOf(c) - 0.02) ctx.seek(c.start + 0.02);
    return Math.max(0, Math.min(sourceDur(c) - 0.05, (ctx.state.currentTime - c.start) * (Number(c.speed) || 1)));
  }
  // Theo vết vật từ khung người dùng khoanh, chạy cả hai chiều. Trả về [giây, x, y, cỡ] theo phần của tệp nguồn
  async function track(c, box, atSec, span, to = 0.5) {
    const [w, h] = workSize(c);
    const [gw, gh] = smallSize(w, h, 360);
    const frames = [];
    await eachFrame({ ...span, w: gw, h: gh }, (rgba) => { const g = new Uint8Array(gw * gh); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 151 + rgba[j + 2] * 28) >> 8; frames.push(g); }, 'Đọc video', 0, to * 0.4);
    if (!frames.length) throw new Error('Không đọc được video');
    const at = Math.max(0, Math.min(frames.length - 1, Math.round(atSec * span.fps)));
    const px = { x: box.x * gw, y: box.y * gh, w: box.w * gw, h: box.h * gh };
    const path = new Array(frames.length);
    const mid = [px.x + px.w / 2, px.y + px.h / 2, 1];
    path[at] = [at / span.fps, mid[0] / gw, mid[1] / gh, 1];
    let lost = 0;
    for (const dir of [1, -1]) {
      const step = Core.createTracker(frames[at], gw, gh, px);
      for (let i = at + dir, n = 0; i >= 0 && i < frames.length; i += dir) {
        const p = step(frames[i]);
        if (!p.ok) lost++;
        path[i] = [i / span.fps, p.x / gw, p.y / gh, p.s];
        if (++n % 8 === 0) { check(); say('Bám theo vật', to * (0.4 + (0.6 * n) / frames.length)); await new Promise((r) => setTimeout(r)); }
      }
    }
    return { path: Core.smoothPath(path), lost: lost / frames.length };
  }

  // ===== LỜI NÓI THEO TỪNG TỪ =====
  async function hearWords(c) {
    say('Tách âm thanh', null);
    const audio = await ctx.api.extractAudio({ inputPath: c.filePath, startSec: Number(c.trimStart) || 0, durationSec: sourceDur(c) });
    say('AI đang nghe lời', null);
    const res = await ctx.callAi('stt', (cfg) => ctx.api.transcribeAudio({ ...cfg, audioPath: audio.audioPath, language: 'auto' }));
    check();
    const rate = Number(c.speed) || 1;
    return (res.segments || []).flatMap((s) => (s.words && s.words.length ? s.words : ctx.timedWords({ type: 'text', text: s.text, start: s.start, duration: s.duration })))
      .map((w) => ({ word: w.word, start: c.start + w.start / rate, end: c.start + w.end / rate }));
  }
  const parseJson = (text) => { const m = /[[{][\s\S]*[\]}]/.exec(String(text || '').replace(/```json|```/g, '')); return JSON.parse(m ? m[0] : text); };
  const askAi = async (prompt) => parseJson((await ctx.callAi('script', (cfg) => ctx.api.generateText({ ...cfg, prompt, systemInstruction: 'Chỉ trả về JSON hợp lệ, không kèm markdown.' }))).text);

  // Cắt dồn mọi lớp; nhạc nền giữ liền mạch
  function cutTime(ranges, label) {
    const s = ctx.state;
    const music = new Set(s.clips.filter((c) => c.type === 'audio' && s.clips.some((v) => v.track === 'V1' && v.type === 'video') && c.duration > 15).map((c) => c.id));
    let out = null;
    commit(label, () => {
      out = Core.rippleCut(s.clips.map((c) => (music.has(c.id) ? { ...c, keepWhole: true } : (c.type === 'text' && c.caption ? { ...c, words: ctx.timedWords(c) } : c))), ranges, () => newId());
s.clips = out.clips.map(({ keepWhole, ...c }) => c);
      s.currentTime = out.shift(s.currentTime);
    });
    return out;
  }

  // Xuất nhiều video liên tiếp. list: [{ name, setup() → trả hàm khôi phục, inOut }]
  async function exportMany(list) {
    // AI xuất hàng loạt cũng phải xem lại và được người dùng đồng ý, tệp chỉ vào thư mục exports của cầu nối
    if (job.agent) { const why = job.gate ? job.gate() : 'Chưa xuất: AI không được tự xuất bằng công cụ này'; if (why) throw new Error(why); }
    let ok = 0;
    for (const [i, one] of list.entries()) {
      check();
      const label = `${i + 1}/${list.length} ${one.name}`;
      say(`Xuất ${label}`, i / list.length);
      job.onExport = (p) => say(`Xuất ${label}`, (i + (Number(p.percent) || 0) / 100) / list.length);
      await ctx.exportVariant({ ...one, dir: job.outDir }, halted);
      ok++;
    }
    return ok;
  }

  // ===== 29 CÔNG CỤ =====
  const TOOLS = [
    // --- Ảnh và video ---
    { id: 'xoa-nen-anh', g: 0, name: 'Xóa nền ảnh', icon: I.cut, opts: [], async run() {
      const c = pick(['image'], 'Chọn một ảnh trên timeline');
      await loadAi(['isnet']);
      say('Tách nền', null);
      const item = await saveCanvas(await ML.cutImage(await imageOf(c)), `${c.name} xóa nền`);
      check();
      commit('Xóa nền ảnh', () => swapMedia(c, item, true));
      return 'Đã xóa nền ảnh';
    } },
    { id: 'xoa-nen-video', g: 0, name: 'Xóa nền video', icon: I.cutv, opts: [QUALITY], async run(v) {
      const c = pick(['video'], 'Chọn một video có người');
      const item = addFile(await cutVideo(c, v.q), `${c.name} xóa nền`, 'video');
      commit('Xóa nền video', () => swapMedia(c, item));
      return 'Đã xóa nền video';
    } },
    { id: 'net-anh', g: 0, name: 'Làm nét ảnh', icon: I.up, opts: [seg('x', 'Phóng to', [['2', '2 lần'], ['4', '4 lần']])], async run(v) {
      const c = pick(['image'], 'Chọn một ảnh trên timeline');
      const src = await imageOf(c);
      let x = Number(v.x);
      if (Math.max(src.width, src.height) * x > 8000) x = 2;
      if (Math.max(src.width, src.height) * x > 8000) throw new Error('Ảnh đã rất lớn, không cần phóng thêm');
      await loadAi(['upscale']);
      const item = await saveCanvas(await ML.upscale(src, x, (p) => say('Làm nét', p), halted), `${c.name} nét ${x}x`);
      commit('Làm nét ảnh', () => swapMedia(c, item, true));
      return `Ảnh mới ${src.width * x}×${src.height * x}`;
    } },
    { id: 'xoa-vat', g: 0, name: 'Xóa vật thể', icon: I.erase, opts: [seg('move', 'Vật trong video', [['0', 'Đứng yên'], ['1', 'Di chuyển']])], async run(v) {
      const c = visual();
      const at = ensureInside(c);
      const box = await askRegion(c);
      await loadAi(['migan']);
      if (c.type === 'image') {
        const src = await imageOf(c);
        const mask = ML.canvas(src.width, src.height);
        const b = { x: box.x * src.width, y: box.y * src.height, w: box.w * src.width, h: box.h * src.height };
        ML.ctxOf(mask).fillRect(b.x, b.y, b.w, b.h);
        say('Vẽ lại phần nền', null);
        const item = await saveCanvas(await ML.eraseImage(src, mask, b), `${c.name} đã xóa vật`);
        check();
        commit('Xóa vật thể', () => swapMedia(c, item, true));
        return 'Đã xóa vật trong ảnh';
      }
      const span = spanOf(c);
      const [w, h] = workSize(c);
      const still = v.move !== '1';
      const path = still ? null : (await track(c, box, at, span, 0.3)).path;
      const boxAt = (t) => { if (still) return box; const p = Core.pathAt(path, t); return { x: p[1] - (box.w * p[3]) / 2, y: p[2] - (box.h * p[3]) / 2, w: box.w * p[3], h: box.h * p[3] }; };
      const all = still ? [box] : path.map((p) => boxAt(p[0]));
      const x0 = Math.max(0, Math.min(...all.map((b) => b.x))) * w;
      const y0 = Math.max(0, Math.min(...all.map((b) => b.y))) * h;
      const x1 = Math.min(1, Math.max(...all.map((b) => b.x + b.w))) * w;
      const y1 = Math.min(1, Math.max(...all.map((b) => b.y + b.h))) * h;
      const crop = ML.holeCrop({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, w, h);
      const m = mediaOf(c);
      const k = (m.width || w) / w;
      const S = 512;
      const mk = ML.canvas(S, S);
      const mx = ML.ctxOf(mk);
      const patch = await withSink({ pix: 'rgba', w: S, h: S, fps: span.fps }, (write) => eachFrame({ ...span, w: S, h: S, crop: { x: crop.x * k, y: crop.y * k, w: crop.w * k, h: crop.h * k } }, async (rgba, i, t) => {
        const b = boxAt(t);
        mx.clearRect(0, 0, S, S);
        mx.filter = 'none';
        mx.fillRect(((b.x * w - crop.x) / crop.w) * S, ((b.y * h - crop.y) / crop.h) * S, ((b.w * w) / crop.w) * S, ((b.h * h) / crop.h) * S);
        const hard = mx.getImageData(0, 0, S, S).data;
        const hole = new Uint8Array(S * S);
        for (let n = 0; n < hole.length; n++) hole[n] = hard[n * 4 + 3] > 20 ? 255 : 0;
        const out = await ML.fill512(rgba, hole);
        // Mép vá mềm 3 px
        for (let n = 0; n < hole.length; n++) { let a = hole[n]; if (!a) { const q = n % S; if ((q > 2 && hole[n - 3]) || (q < S - 3 && hole[n + 3]) || hole[n - 3 * S] || hole[n + 3 * S]) a = 110; } out[n * 4 + 3] = a; }
        await write(out);
      }, 'Vẽ lại phần nền', still ? 0 : 0.3, 1));
      const res = await renderFile({ kind: 'patch', ...span, w, h, patch, crop, hasAudio: c.hasAudio !== false, name: c.name.replace(/\.\w+$/, '') }, 'Ghép video');
      const item = addFile(res, `${c.name} đã xóa vật`, 'video');
      commit('Xóa vật thể', () => swapMedia(c, item));
      return 'Đã xóa vật trong video';
    } },
    { id: 'lam-mo', g: 0, name: 'Làm mờ mặt, biển số', icon: I.blur, opts: [seg('what', 'Che', [['mat', 'Khuôn mặt'], ['vung', 'Vùng tự khoanh']]), seg('style', 'Kiểu', [['blur', 'Mờ'], ['pixel', 'Ô vuông']])], async run(v) {
      const c = visual();
      const face = v.what === 'mat';
      const at = ensureInside(c);
      const box = face ? null : await askRegion(c);
      if (face) await loadAi(['yunet']);
      const drawMask = (x, w, h, list) => {
        x.fillStyle = '#000';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#fff';
        for (const b of list) {
          x.beginPath();
          if (face) x.ellipse((b.x + b.w / 2) * w, (b.y + b.h / 2) * h, b.w * w * 0.68, b.h * h * 0.66, 0, 0, Math.PI * 2);
          else x.roundRect(b.x * w, b.y * h, b.w * w, b.h * h, Math.min(b.w * w, b.h * h) * 0.12);
          x.fill();
        }
      };
      if (c.type === 'image') {
        const src = await imageOf(c);
        const list = face ? await ML.faces(src) : [box];
        if (!list.length) throw new Error('Không thấy khuôn mặt nào');
        const [w, h] = [src.width, src.height];
        const fx = ML.canvas(w, h);
        const f = ML.ctxOf(fx);
        const s = Math.max(6, Math.round(Math.min(w, h) / 26));
        if (v.style === 'pixel') { const t = ML.canvas(w / s, h / s); ML.ctxOf(t).drawImage(src, 0, 0, t.width, t.height); f.imageSmoothingEnabled = false; f.drawImage(t, 0, 0, w, h); } else { f.filter = `blur(${s}px)`; f.drawImage(src, 0, 0); f.filter = 'none'; }
        const mk = ML.canvas(w, h);
        const x = ML.ctxOf(mk);
        drawMask(x, w, h, list);
        const d = x.getImageData(0, 0, w, h);
        for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i];
        x.putImageData(d, 0, 0);
        f.globalCompositeOperation = 'destination-in';
        f.drawImage(mk, 0, 0);
        const out = ML.canvas(w, h);
        ML.ctxOf(out).drawImage(src, 0, 0);
        ML.ctxOf(out).drawImage(fx, 0, 0);
        const item = await saveCanvas(out, `${c.name} đã che`);
        check();
        commit('Làm mờ', () => swapMedia(c, item, true));
        return face ? `Đã che ${list.length} khuôn mặt` : 'Đã che vùng chọn';
      }
      const span = spanOf(c);
      const [w, h] = workSize(c);
      const [mw, mh] = smallSize(w, h, 640);
      const mk = ML.canvas(mw, mh);
      const x = ML.ctxOf(mk);
      const src = ML.canvas(mw, mh);
      const path = face ? null : (await track(c, box, at, span, 0.5)).path;
      let tracks = [];
      let most = 0;
      const mask = await withSink({ pix: 'gray', w: mw, h: mh, fps: span.fps }, (write) => eachFrame({ ...span, w: mw, h: mh }, async (rgba, i, t) => {
        let list;
        if (face) {
          if (i % 2 === 0) {
            ML.ctxOf(src).putImageData(new ImageData(new Uint8ClampedArray(rgba), mw, mh), 0, 0);
            const found = await ML.faces(src);
            most = Math.max(most, found.length);
            // Nối với khuôn mặt của khung trước để khung che không giật; mất dấu thì giữ thêm nửa giây
            const next = [];
            for (const f of found) {
              const near = tracks.find((q) => !q.used && Math.hypot(q.x + q.w / 2 - f.x - f.w / 2, q.y + q.h / 2 - f.y - f.h / 2) < Math.max(f.w, q.w) * 1.2);
              if (near) { near.used = true; next.push({ x: near.x * 0.35 + f.x * 0.65, y: near.y * 0.35 + f.y * 0.65, w: near.w * 0.5 + f.w * 0.5, h: near.h * 0.5 + f.h * 0.5, left: 0.5 }); } else next.push({ ...f, left: 0.5 });
            }
            tracks.filter((q) => !q.used && q.left > 0).forEach((q) => next.push({ ...q, left: q.left - 2 / span.fps }));
            tracks = next.map((q) => ({ ...q, used: false }));
          }
          list = tracks;
        } else { const p = Core.pathAt(path, t); list = [{ x: p[1] - (box.w * p[3]) / 2, y: p[2] - (box.h * p[3]) / 2, w: box.w * p[3], h: box.h * p[3] }]; }
        drawMask(x, mw, mh, list);
        const d = x.getImageData(0, 0, mw, mh).data;
        const g = new Uint8Array(mw * mh);
        for (let n = 0; n < g.length; n++) g[n] = d[n * 4];
        await write(g);
      }, face ? 'Tìm khuôn mặt' : 'Tạo vùng che', face ? 0 : 0.5, 1));
      if (face && !most) throw new Error('Không thấy khuôn mặt nào');
      const res = await renderFile({ kind: 'blur', style: v.style, ...span, w, h, mask, hasAudio: c.hasAudio !== false, name: c.name.replace(/\.\w+$/, '') }, 'Ghép video');
      const item = addFile(res, `${c.name} đã che`, 'video');
      commit('Làm mờ', () => swapMedia(c, item));
      return 'Đã che xong';
    } },
    { id: 'chu-sau-nguoi', g: 0, name: 'Chữ sau người', icon: I.behind, opts: [QUALITY], async run(v) {
      const text = ctx.selected();
      if (!text || text.type !== 'text') throw new Error('Chọn chữ cần đặt sau người');
      const base = ctx.state.clips.filter((c) => c.track === 'V1' && ['video', 'image'].includes(c.type) && !c.disabled && c.start < endOf(text) - 0.05 && endOf(c) > text.start + 0.05).sort((a, b) => a.start - b.start);
      if (!base.length) throw new Error('Phía dưới chữ chưa có hình trên V1');
      const made = [];
      for (const c of base) {
        const from = Math.max(c.start, text.start);
        const to = Math.min(endOf(c), endOf(text));
        if (c.type === 'image') {
          await loadAi(['isnet']);
          say('Tách người', null);
          made.push([c, from, to, await saveCanvas(await ML.cutImage(await imageOf(c)), `${c.name} người`)]);
        } else {
          const rate = Number(c.speed) || 1;
          const span = { file: c.filePath, start: (Number(c.trimStart) || 0) + (from - c.start) * rate, dur: r3((to - from) * rate), fps: fps() };
          made.push([c, from, to, addFile(await cutVideo(c, v.q, { span, audio: false }), `${c.name} người`, 'video')]);
        }
      }
      commit('Chữ sau người', () => {
        const back = ctx.state.clips.find((x) => x.id === text.id);
        if (back) back.behind = true;
        for (const [c, from, to, item] of made) {
          const { id, origin, transition, ...look } = c;
          place(item, from, to - from, 'V2', { ...look, mediaId: item.id, filePath: item.filePath, name: item.name, type: item.type, start: from, duration: to - from, trimStart: 0, hasAudio: false, transition: 'none' });
        }
        ctx.select(text.id);
      });
      return 'Đã đặt chữ sau người';
    } },
    { id: 'chu-bam-vat', g: 0, name: 'Chữ bám theo vật', icon: I.follow, opts: [chk('zoom', 'Phóng to nhỏ theo vật', false)], async run(v) {
      const it = ctx.selected();
      if (!it || !(it.type === 'text' || (['image', 'video'].includes(it.type) && it.track !== 'V1'))) throw new Error('Chọn chữ hoặc nhãn dán cần bám');
      const s = ctx.state;
      const v1 = (t) => s.clips.find((c) => c.track === 'V1' && c.type === 'video' && !c.disabled && t >= c.start && t < endOf(c));
      let c = v1(s.currentTime);
      if (!c || s.currentTime < it.start || s.currentTime >= endOf(it)) { ctx.seek(it.start + 0.05); c = v1(s.currentTime); }
      if (!c) throw new Error('Phía dưới chưa có video trên V1');
      const now = s.currentTime;
      const box = await askRegion(c);
      const from = Math.max(c.start, it.start);
      const to = Math.min(endOf(c), endOf(it));
      const rate = Number(c.speed) || 1;
      const span = { file: c.filePath, start: (Number(c.trimStart) || 0) + (from - c.start) * rate, dur: r3((to - from) * rate), fps: fps() };
      const { path, lost } = await track(c, box, (now - from) * rate, span, 1);
      const cv = document.getElementById('previewCanvas');
      // Đường đi theo phần của khung hình, mốc thời gian tính từ đầu chữ
      const abs = path.map(([t, x, y, k]) => { const at = from + t / rate; const q = ctx.clipRect(c, at); return [r3(at - it.start), (q.cx + (x - 0.5) * q.w * (c.flipH ? -1 : 1)) / cv.width, (q.cy + (y - 0.5) * q.h * (c.flipV ? -1 : 1)) / cv.height, k]; });
      const here = Core.pathAt(abs, now - it.start);
      commit('Bám theo vật', () => {
        const x = s.clips.find((q) => q.id === it.id);
        if (!x) return;
        if (x.type === 'text') {
          // Giữ chữ đúng chỗ người dùng đang đặt tại kim phát
          x.posX = (Number(x.posX) || 0) - (here[1] - abs[0][1]) * cv.width;
          x.posY = (Number(x.posY) || 0) - (here[2] - abs[0][2]) * cv.height;
          x.follow = { path: abs, zoom: Boolean(v.zoom) };
        } else {
          const step = Math.max(1, Math.ceil(abs.length / 40));
          const pts = abs.filter((_, i) => i % step === 0 || i === abs.length - 1);
          x.keyframes = pts.map((p) => ({ t: Math.max(0, p[0]), posX: (Number(x.posX) || 0) + (p[1] - here[1]) * cv.width, posY: (Number(x.posY) || 0) + (p[2] - here[2]) * cv.height, scale: (Number(x.scale) || 100) * (v.zoom ? p[3] / here[3] : 1), opacity: Number(x.opacity ?? 100) }));
        }
      });
      return lost > 0.25 ? 'Vật bị khuất nhiều, nên khoanh lại chỗ rõ hơn' : 'Đã bám theo vật';
    } },
    { id: 'vien-nguoi', g: 0, name: 'Viền quanh người', icon: I.line, opts: [rng('px', 'Độ dày', 4, 40, 14), col('color', 'Màu viền', '#ffffff')], async run(v) {
      const c = visual();
      let item;
      if (c.type === 'image') {
        await loadAi(['isnet']);
        const src = await imageOf(c);
        say('Tạo viền', null);
        item = await saveCanvas(await ML.cutImage(src, { line: Math.max(2, (v.px / 1080) * Math.min(src.width, src.height)), color: v.color }), `${c.name} viền`);
      } else { const [w, h] = workSize(c); item = addFile(await cutVideo(c, 512, { outline: (v.px / 1080) * Math.min(w, h), color: v.color }), `${c.name} viền`, 'video'); }
      check();
      commit('Viền quanh người', () => swapMedia(c, item, c.type === 'image'));
      return 'Đã thêm viền';
    } },
    { id: 'chia-o', g: 0, name: 'Chia nhiều ô', icon: I.grid, opts: [{ t: 'grid', key: 'grid', label: 'Bố cục', def: 'doc2' }, rng('gap', 'Khe giữa ô', 0, 30, 6)], run(v) {
      const g = Core.GRIDS[v.grid] || Core.GRIDS.doc2;
      const s = ctx.state;
      const isVis = (c) => ['video', 'image'].includes(c.type) && !c.disabled;
      let list = ctx.selectedAll().filter(isVis).sort((a, b) => a.start - b.start);
      if (list.length < 2) list = s.clips.filter((c) => c.track === 'V1' && isVis(c)).sort((a, b) => a.start - b.start).slice(0, g.n);
      if (list.length < 2) throw new Error('Cần ít nhất 2 ảnh hoặc video');
      list = list.slice(0, g.n);
      const cv = document.getElementById('previewCanvas');
      commit('Chia nhiều ô', () => {
        const start = Math.min(...list.map((c) => c.start));
        const movedV1 = list.filter((c) => c.track === 'V1');
        const oldEnd = Math.max(...movedV1.map(endOf), start);
        const len = Math.max(...list.map((c) => c.duration));
        list.forEach((c, i) => {
          const m = mediaOf(c);
          const p = Core.cellPlacement(g.cells[i], m.width || 1080, m.height || 1920, cv.width, cv.height, v.grid === 'goc' ? 0 : (v.gap / 1080) * Math.min(cv.width, cv.height) * 2);
          Object.assign(c, { start, scale: r3(p.scale), posX: r3(p.posX), posY: r3(p.posY), crop: { w: r3(p.crop.w), h: r3(p.crop.h) }, rotation: 0, keyframes: [], transition: 'none', uniformScale: true });
          if (c.type === 'image') c.duration = len;
          c.track = i === 0 ? 'V1' : `V${i + 1}`;
          ctx.ensureTrack(c.track);
        });
        // Phần V1 phía sau dồn lại cho khít
        const ids = new Set(list.map((c) => c.id));
        const shift = oldEnd - (start + len);
        if (movedV1.length) s.clips.filter((c) => c.track === 'V1' && !ids.has(c.id) && c.start >= oldEnd - 0.02).forEach((c) => { c.start = r3(Math.max(0, c.start - shift)); });
        ctx.seek(start + 0.05);
      });
      return `Đã chia ${list.length} ô`;
    } },
    { id: 'can-mau', g: 0, name: 'Cân màu các clip', icon: I.color, opts: [rng('amount', 'Mức cân', 20, 100, 70, '%')], async run(v) {
      const ref = visual();
      const many = ctx.selectedAll().filter((c) => c.id !== ref.id && ['video', 'image'].includes(c.type));
      const list = many.length ? many : ctx.state.clips.filter((c) => c.track === 'V1' && c.id !== ref.id && ['video', 'image'].includes(c.type) && !c.disabled);
      if (!list.length) throw new Error('Cần thêm clip khác để cân theo');
      const stats = async (c) => {
        const all = [];
        if (c.type === 'image') all.push(ML.pixels(await ML.imageCanvas(ctx.fileUrl(c.filePath), 800), 96, 96));
        else { const o = await ctx.api.tools.framesOpen({ file: c.filePath, start: Number(c.trimStart) || 0, dur: Math.min(30, sourceDur(c)), fps: 1, w: 96, h: 96 }); if (!o.ok) throw new Error(o.error); for (let i = 0; i < 12; i++) { const f = await ctx.api.tools.framesNext(o.id); if (!f) break; all.push(f); } ctx.api.tools.close(o.id); }
        const joined = new Uint8ClampedArray(all.reduce((n, a) => n + a.length, 0));
        let at = 0;
        all.forEach((a) => { joined.set(a, at); at += a.length; });
        return Core.colorStats(joined);
      };
      const target = await stats(ref);
      const cubes = [];
      for (const [i, c] of list.entries()) {
        check();
        say('Cân màu', i / list.length);
        const cube = Core.matchCube(await stats(c), target, v.amount / 100);
        const res = await ctx.api.tools.save({ name: 'Can mau', ext: 'cube', bytes: new TextEncoder().encode(cube) });
        if (!res.ok) throw new Error(res.error);
        cubes.push([c.id, res.filePath, cube]);
      }
      commit('Cân màu', () => cubes.forEach(([id, file, cube]) => ctx.setLut(id, file, 'Cân màu', cube)));
      return `Đã cân ${cubes.length} clip theo clip mẫu`;
    } },

    // --- Âm thanh ---
    { id: 'tach-giong', g: 1, name: 'Tách giọng và nhạc', icon: I.split, opts: [seg('keep', 'Giữ lại', [['2', 'Cả hai'], ['voice', 'Giọng'], ['rest', 'Nhạc']])], async run(v) {
      const c = pick(['audio', 'video'], 'Chọn một clip có tiếng');
      if (c.type === 'video' && c.hasAudio === false) throw new Error('Video này không có tiếng');
      const items = await splitStems(c, v.keep, (p) => say('Tách giọng', p));
      commit('Tách giọng và nhạc', () => {
        const src = ctx.state.clips.find((x) => x.id === c.id);
        items.forEach((m) => place(m, c.start, c.duration, null, { speed: c.speed || 1 }));
        if (src) { if (src.type === 'audio') src.disabled = true; else Object.assign(src, { volumeDb: -60, volume: 0 }); }
      });
      return 'Đã tách thành lớp âm thanh riêng';
    } },
    { id: 'ha-nhac', g: 1, name: 'Hạ nhạc khi có lời', icon: I.duck, opts: [rng('to', 'Âm lượng khi có lời', 5, 70, 22, '%')], async run(v) {
      const music = musicClip();
      const s = ctx.state;
      let speech = s.clips.filter((c) => c.type === 'text' && c.caption && !c.second && !c.disabled).map((c) => [c.start, endOf(c)]);
      if (!speech.length) {
        const src = s.clips.filter((c) => c.id !== music.id && !c.disabled && ((c.type === 'video' && c.hasAudio !== false && (c.volumeDb ?? 0) > -50) || c.type === 'audio'));
        if (!src.length) throw new Error('Chưa có lời nói để hạ nhạc theo');
        for (const [i, c] of src.entries()) {
          check();
          say('Tìm đoạn có lời', i / src.length);
          const pcm = await ctx.api.tools.pcm({ file: c.filePath, start: Number(c.trimStart) || 0, dur: sourceDur(c), rate: 16000, ch: 1 });
          if (pcm.ok) speech.push(...Core.speechRanges(new Float32Array(pcm.data.buffer, pcm.data.byteOffset, pcm.data.byteLength >> 2), 16000).map(([a, b]) => [c.start + a / (Number(c.speed) || 1), Math.min(endOf(c), c.start + b / (Number(c.speed) || 1))]));
        }
      }
      const spans = Core.duckSpans(speech);
      if (!spans.length) throw new Error('Không tìm thấy lời nói');
      commit('Hạ nhạc khi có lời', () => { const m = s.clips.find((c) => c.id === music.id); s.clips.filter((c) => c.type === 'audio' && c.mediaId === m.mediaId).forEach((c) => { c.duck = { to: v.to / 100, spans }; }); });
      return `Nhạc tự nhỏ ở ${spans.length} đoạn có lời`;
    } },
    { id: 'nhac-ai', g: 1, name: 'Tạo nhạc bằng AI', icon: I.ai, note: 'Google tính phí theo lượt', opts: [txt('p', 'Mô tả nhạc', 'Ví dụ: lo-fi thư giãn, piano nhẹ', 3), seg('len', 'Độ dài', [['lyria-3-clip-preview', '30 giây'], ['lyria-3.5', 'Cả bài']]), chk('song', 'Có giọng hát', false)], async run(v) {
      if (!v.p.trim()) throw new Error('Hãy mô tả bản nhạc');
      if (!ctx.state.aiConfig.geminiKey) { ctx.openKeys('geminiKeyInput'); throw new Error('Cần Gemini API Key đã bật thanh toán'); }
      const Gen = root.FrameLabGen;
      Gen.gate('google', 'audio');
      if (job.agent && !await Gen.askGen({ platform: 'google', as: 'audio', prompt: v.p, model: v.len }, 'Agent')) throw new Error('Người dùng không cho phép');
      check();
      say('AI đang viết nhạc', null);
      const res = await ctx.api.generateMusic({ apiKey: ctx.state.aiConfig.geminiKey, model: v.len, prompt: `${v.p.trim()}. ${v.song ? '' : 'Instrumental only, no vocals.'}` });
      if (res.ok) Gen.charge('google', 'audio');
      check();
      if (!res.ok) throw new Error(res.error);
      const saved = await ctx.api.saveMediaBuffer({ filename: `Nhac_AI_${Date.now()}.${/wav/.test(res.mimeType) ? 'wav' : 'mp3'}`, base64: res.base64 });
      const item = addFile(saved, `Nhạc AI: ${v.p.trim().slice(0, 30)}`, 'audio');
      commit('Nhạc AI', () => place(item, 0, item.duration, null));
      return 'Đã thêm nhạc vào timeline';
    } },
    { id: 'tieng-chuyen-canh', g: 1, name: 'Tiếng chuyển cảnh', icon: I.sfx, opts: [seg('where', 'Đặt ở', [['tr', 'Có chuyển tiếp'], ['all', 'Mọi chỗ nối']]), rng('vol', 'Âm lượng', 10, 100, 55, '%')], async run(v) {
      const s = ctx.state;
      const line = s.clips.filter((c) => c.track === 'V1' && !c.disabled && c.type !== 'adjustment').sort((a, b) => a.start - b.start);
      const pts = line.filter((c, i) => i > 0 && (v.where === 'all' || (c.transition && c.transition !== 'none')));
      if (!pts.length) throw new Error(v.where === 'all' ? 'Cần ít nhất 2 clip trên V1' : 'Chưa có chuyển tiếp nào trên V1');
      const pool = Library.SFX.filter((x) => x.cat === 'Chuyển cảnh' && x.duration >= 0.25 && x.duration <= 1.6);
      const got = [];
      for (const [i, c] of pts.entries()) {
        const x = pool[(i * 5 + 1) % pool.length];
        const res = await ctx.api.importLibraryAsset(x.file);
        if (res.ok) got.push([c.start, x, addFile(res, x.name, 'audio')]);
      }
      commit('Tiếng chuyển cảnh', () => {
        s.clips = s.clips.filter((c) => !c.autoSfx);
        got.forEach(([at, x, m]) => place(m, Math.max(0, at - Math.min(0.25, x.duration * 0.4)), x.duration, null, { autoSfx: true, volume: v.vol, volumeDb: r3(20 * Math.log10(v.vol / 100)) }));
      });
      return `Đã thêm ${got.length} tiếng động`;
    } },
    { id: 'cat-nhac', g: 1, name: 'Cắt nhạc vừa video', icon: I.fit, opts: [rng('fade', 'Nhỏ dần cuối bài', 0, 5, 2, 's')], async run(v) {
      const c = musicClip();
      const s = ctx.state;
      const end = Math.max(0, ...s.clips.filter((x) => x.type !== 'audio' && !x.disabled).map(endOf));
      if (!end) throw new Error('Timeline chưa có hình');
      say('Tìm nhịp', null);
      const full = mediaOf(c).duration || c.sourceDuration || c.duration;
      const from = Number(c.trimStart) || 0;
      const beats = (await ctx.beats(c)).filter((b) => b >= from).map((b) => b - from);
      const target = Math.max(1, end - c.start);
      const parts = Core.fitMusic(full - from, beats, target);
      commit('Cắt nhạc vừa video', () => {
        const x = s.clips.find((q) => q.id === c.id);
        // Bỏ các đoạn lặp cũ của chính bản nhạc này
        s.clips = s.clips.filter((q) => q.id === x.id || q.loopOf !== x.id);
        let at = x.start;
        parts.forEach((p, i) => {
          const one = i === 0 ? x : { ...x, id: newId(), loopOf: x.id };
          Object.assign(one, { start: r3(at), trimStart: r3(from + p.from), duration: p.dur, speed: 1, fadeIn: i ? 0.05 : x.fadeIn || 0, fadeOut: i === parts.length - 1 ? Math.min(v.fade, p.dur / 2) : 0.05 });
          if (i) s.clips.push(one);
          at += p.dur;
        });
      });
      return parts.length > 1 ? `Đã nối ${parts.length} đoạn theo nhịp` : 'Đã cắt nhạc vừa video';
    } },
    { id: 'song-nhac', g: 1, name: 'Sóng nhạc', icon: I.wave, opts: [seg('style', 'Kiểu', [['cot', 'Cột'], ['chan', 'Chân cột'], ['song', 'Sóng'], ['tron', 'Tròn']]), col('color', 'Màu', '#ffffff')], async run(v) {
      const c = musicClip();
      say('Phân tích nhạc', null);
      const pcm = await ctx.api.tools.pcm({ file: c.filePath, start: Number(c.trimStart) || 0, dur: Math.min(600, sourceDur(c)), rate: 22050, ch: 1 });
      if (!pcm.ok) throw new Error(pcm.error);
      const wave = Painted.analyse(new Float32Array(pcm.data.buffer, pcm.data.byteOffset, pcm.data.byteLength >> 2), 22050, 30 / (Number(c.speed) || 1), v.style === 'tron' ? 32 : 40, root.FrameLabProEngine.fftRadix2);
      check();
      commit('Sóng nhạc', () => ctx.addText({ text: 'Sóng nhạc', name: 'Sóng nhạc', start: c.start, duration: Math.min(c.duration, 600), color: v.color, wrapWidth: 80, yPos: v.style === 'tron' ? 50 : 80, wave: { ...wave, fps: 30, style: v.style } }));
      return 'Đã thêm sóng nhạc, kéo trên khung hình để đổi chỗ';
    } },

    // --- Chữ ---
    { id: 'srt', g: 2, name: 'Nhập, xuất SRT', icon: I.srt, opts: [], actions: [['in', 'Nhập SRT'], ['out', 'Xuất SRT']], async run(v, act) {
      if (act === 'out') { ctx.saveText(Core.toSrt(needCaptions()), 'srt'); return 'Đã lưu tệp SRT'; }
      const f = await pickFile('srt');
      if (!f.ok) { if (f.canceled) return ''; throw new Error(f.error); }
      const list = Core.parseSrt(new TextDecoder(f.bytes[0] === 0xff && f.bytes[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(f.bytes));
      if (!list.length) throw new Error('Tệp không có dòng phụ đề nào');
      commit('Nhập SRT', () => list.forEach((l) => ctx.addText({ ...l, caption: true, track: 'T1', yPos: 78 })));
      return `Đã nhập ${list.length} dòng`;
    } },
    { id: 'song-ngu', g: 2, name: 'Phụ đề song ngữ', icon: I.lang, opts: [sel('lang', 'Ngôn ngữ thứ hai', LANGS.map((l) => [l, l])), seg('pos', 'Vị trí', [['duoi', 'Dòng dưới'], ['tren', 'Dòng trên']]), col('color', 'Màu', '#ffd60a')], async run(v) {
      const list = needCaptions();
      const out = [];
      for (let i = 0; i < list.length; i += 40) {
        check();
        say('Đang dịch', i / list.length);
        const part = list.slice(i, i + 40);
        const res = await askAi(`Dịch ${part.length} dòng phụ đề sau sang ${v.lang}, tự nhiên và ngắn gọn. Trả về DUY NHẤT mảng JSON gồm đúng ${part.length} chuỗi.\n${part.map((c, k) => `${k + 1}. ${c.text}`).join('\n')}`);
        if (!Array.isArray(res) || res.length !== part.length) throw new Error('AI trả về thiếu dòng, thử lại');
        out.push(...res.map((t) => String(t).trim()));
      }
      check();
      commit('Phụ đề song ngữ', () => {
        ctx.state.clips = ctx.state.clips.filter((c) => !c.second);
        const H = document.getElementById('previewCanvas').height;
        list.forEach((c, i) => {
          const { id, words, hot, ...look } = c;
          const step = (((Number(c.fontSize) || 36) * 1.35 * (Number(c.scale) || 100)) / 100 / H) * 100;
          ctx.addText({ ...look, text: out[i], name: out[i].slice(0, 26), second: true, track: 'T2', color: v.color, fontSize: Math.round((Number(c.fontSize) || 36) * 0.72), yPos: (Number(c.yPos) || 78) + (v.pos === 'duoi' ? step : -step), captionAnim: 'none', karaoke: false });
        });
      });
      return `Đã thêm ${out.length} dòng ${v.lang}`;
    } },
    { id: 'tu-khoa', g: 2, name: 'Tô nổi từ khóa', icon: I.key, opts: [col('color', 'Màu từ khóa', '#ffd60a')], actions: [['run', 'Tô từ khóa'], ['off', 'Bỏ tô']], async run(v, act) {
      const cur = ctx.selected();
      const list = captions().length ? captions() : (cur && cur.type === 'text' ? [cur] : needCaptions());
      if (act === 'off') { commit('Bỏ tô từ khóa', () => list.forEach((c) => { delete c.hot; })); return 'Đã bỏ tô'; }
      const hot = list.map((c) => Core.guessKeywords(c.text));
      if (ctx.hasAi()) {
        try {
          for (let i = 0; i < list.length; i += 50) {
            check();
            say('AI chọn từ khóa', i / list.length);
            const part = list.slice(i, i + 50);
            const res = await askAi(`Với mỗi câu phụ đề, chọn 0 đến 3 từ quan trọng nhất cần tô màu (con số, tên riêng, từ gây chú ý). Từ đánh số từ 0 theo khoảng trắng. Trả về DUY NHẤT mảng JSON gồm ${part.length} mảng số.\n${part.map((c, k) => `${k + 1}. ${c.text.trim().split(/\s+/).map((w, n) => `${n}:${w}`).join(' ')}`).join('\n')}`);
            part.forEach((c, k) => { if (Array.isArray(res[k])) hot[i + k] = res[k].map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < c.text.trim().split(/\s+/).length).slice(0, 4); });
          }
        } catch (err) { if (halted()) throw err; }
      }
      commit('Tô nổi từ khóa', () => list.forEach((c, i) => { c.hot = hot[i]; c.hotColor = v.color; if (c.karaoke) { c.karaoke = false; if (c.captionAnim === 'karaoke') c.captionAnim = 'none'; } }));
      return `Đã tô ${hot.reduce((n, h) => n + h.length, 0)} từ`;
    } },
    { id: 'emoji', g: 2, name: 'Emoji theo lời', icon: I.emoji, opts: [seg('kind', 'Kiểu', [['animated', 'Động'], ['still', 'Tĩnh']]), rng('size', 'Cỡ', 8, 40, 18, '%')], async run(v) {
      const list = needCaptions();
      const known = new Map([...Library.STICKERS, ...Kho.STICKERS].map((x) => [x.file.split('/').pop().replace('.webp', ''), x]));
      const live = new Map(Kho.ANIMATED.map((x) => [x.file.split('/').pop().replace('.webm', ''), x]));
      const find = (codes) => codes.map((k) => (v.kind === 'animated' && live.get(k)) || known.get(k)).find(Boolean);
      let plan = list.map((c) => { const e = Core.emojiFor(c.text); return e && find(e.codes); });
      if (ctx.hasAi()) {
        try {
          say('AI chọn emoji', null);
          const res = await askAi(`Với mỗi câu, chọn 1 emoji hợp nghĩa, hoặc "" nếu không cần. Khoảng một nửa số câu nên để "". Trả về DUY NHẤT mảng JSON gồm ${list.length} chuỗi.\n${list.map((c, i) => `${i + 1}. ${c.text}`).join('\n')}`);
          const hex = (e) => [...String(e || '')].map((ch) => ch.codePointAt(0).toString(16));
          if (Array.isArray(res) && res.length === list.length) plan = res.map((e, i) => { const h = hex(e); return h.length ? find([h.join('-'), h.filter((x) => x !== 'fe0f').join('-'), `${h[0]}-fe0f`]) || plan[i] : null; });
        } catch (err) { if (halted()) throw err; }
      }
      const jobs = list.map((c, i) => [c, plan[i]]).filter(([, x]) => x);
      if (!jobs.length) throw new Error('Không có câu nào hợp với emoji');
      const got = [];
      for (const [i, [c, x]] of jobs.entries()) { check(); say('Lấy emoji', i / jobs.length); const m = await ctx.libraryMedia(x.id); if (m) got.push([c, m]); }
      if (!got.length) throw new Error('Không tải được emoji, kiểm tra mạng');
      commit('Emoji theo lời', () => {
        ctx.state.clips = ctx.state.clips.filter((c) => !c.autoEmoji);
        const cv = document.getElementById('previewCanvas');
        got.forEach(([c, m]) => {
          const px = (v.size / 100) * Math.min(cv.width, cv.height);
          const y = (cv.height * (Number(c.yPos) || 78)) / 100 + (Number(c.posY) || 0) - (Number(c.fontSize) || 36) * 1.1 - px / 2 - 6;
          place(m, c.start, Math.min(c.duration, m.type === 'video' ? m.duration : 99), ctx.freeOverlay(c.start, c.duration), { autoEmoji: true, scale: r3((px / Math.min(cv.width, cv.height)) * 100), posY: r3(y - cv.height / 2), posX: 0 });
        });
      });
      return `Đã thêm ${got.length} emoji`;
    } },
    { id: 'khop-loi', g: 2, name: 'Khớp lời bài hát', icon: I.lyric, opts: [txt('lyrics', 'Lời bài hát', 'Mỗi câu một dòng', 8)], async run(v) {
      const lines = v.lyrics.split('\n').map((l) => l.trim()).filter((l) => l && !/^\[.*\]$/.test(l));
      if (!lines.length) throw new Error('Hãy dán lời bài hát');
      const c = pick(['audio', 'video'], 'Chọn bài hát trên timeline');
      const heard = (await hearWords(c)).map((w) => ({ ...w, start: w.start - c.start, end: w.end - c.start }));
      if (!heard.length) throw new Error('AI không nghe được lời trong bài này');
      const out = Core.alignLyrics(lines, heard, c.duration).filter((l) => l.start < c.duration);
      commit('Khớp lời bài hát', () => out.forEach((l) => ctx.addText({ text: l.text, start: r3(c.start + l.start), duration: l.duration, caption: true, track: 'T1', yPos: 78 })));
      return `Đã đặt ${out.length} câu theo nhạc`;
    } },
    { id: 'sua-loi-thoai', g: 2, name: 'Sửa video qua lời', icon: I.edit, opts: [{ t: 'words', key: 'words' }], go: 'Cắt phần đã gạch', run() {
      const cut = view.extra.struck || new Set();
      const words = captions().flatMap((c) => ctx.timedWords(c).map((w, i) => ({ ...w, key: `${c.id}:${i}` })));
      const hit = words.filter((w) => cut.has(w.key));
      if (!hit.length) throw new Error('Bấm vào từ cần bỏ trước');
      const out = cutTime(hit.map((w) => [w.start, w.end]), 'Sửa video qua lời');
      view.extra.struck = new Set();
      return `Đã cắt ${out.removed.toFixed(1)} giây`;
    } },
    { id: 'bo-um-a', g: 2, name: 'Bỏ tiếng ừm, à', icon: I.um, opts: [], async run() {
      const caps = captions().filter((c) => c.words && c.words.length);
      let words = caps.flatMap((c) => ctx.timedWords(c));
      if (!words.length) words = await hearWords(pick(['video', 'audio'], 'Chọn một video có lời nói'));
      const ranges = Core.fillerRanges(words);
      if (!ranges.length) return 'Không thấy tiếng ừm, à nào';
      const out = cutTime(ranges, 'Bỏ tiếng ừm, à');
      return `Đã bỏ ${ranges.length} chỗ, ngắn đi ${out.removed.toFixed(1)} giây`;
    } },

    // --- Dựng nhanh ---
    { id: 'anh-theo-nhip', g: 3, name: 'Ảnh theo nhịp nhạc', icon: I.beat, opts: [seg('gap', 'Tốc độ', [['1.6', 'Chậm'], ['0.8', 'Vừa'], ['0.4', 'Nhanh']], '0.8'), chk('zoom', 'Phóng nhẹ từng ảnh', true)], async run(v) {
      const c = musicClip();
      const s = ctx.state;
      const used = new Set(ctx.pickedMedia());
      let list = ctx.userMedia().filter((m) => ['image', 'video'].includes(m.type) && (!used.size || used.has(m.id)));
      if (list.length < 2) {
        const f = await pickFile('media');
        if (!f.ok) { if (f.canceled) return ''; throw new Error(f.error); }
        list = ctx.addMediaItems(f.files.map((x) => ({ name: x.name, filePath: x.filePath, probe: x.probe })));
      }
      say('Tìm nhịp', null);
      const from = Number(c.trimStart) || 0;
      const beats = (await ctx.beats(c)).map((b) => b - from).filter((b) => b > 0.05);
      const pts = Core.beatCuts(beats, list.length, Number(v.gap), Number(v.gap));
      commit('Ảnh theo nhịp nhạc', () => {
        s.clips = s.clips.filter((x) => x.track !== 'V1');
        list.forEach((m, i) => {
          const dur = Math.min(pts[i + 1] - pts[i], m.type === 'video' ? m.duration : 99);
          place(m, r3(c.start + pts[i]), r3(dur), 'V1', { scale: ctx.coverScale(m), ...(v.zoom && m.type === 'image' ? { effect: i % 2 ? 'zoom_out' : 'zoom_in' } : {}), volume: 0, volumeDb: -60 });
        });
        const x = s.clips.find((q) => q.id === c.id);
        const total = pts[list.length];
        if (x && x.duration > total + 0.3) { x.duration = r3(total); x.fadeOut = Math.min(1.2, total / 3); }
      });
      return `Đã xếp ${list.length} tệp theo nhịp`;
    } },
    { id: 'mau-du-an', g: 3, name: 'Mẫu dự án', icon: I.tpl, opts: [{ t: 'templates', key: 'tpl' }], go: '' },
    { id: 'bang-tinh', g: 3, name: 'Tạo loạt từ Excel', icon: I.sheet, opts: [{ t: 'table', key: 'table' }], go: 'Xuất tất cả', async run() {
      const tb = view.extra.table;
      if (!tb) throw new Error('Chọn tệp Excel hoặc CSV trước');
      const s = ctx.state;
      const texts = s.clips.filter((c) => c.type === 'text' && !c.disabled && !Painted.isWave(c)).sort((a, b) => a.start - b.start || a.track.localeCompare(b.track));
      const slots = s.clips.filter((c) => c.track === 'V1' && ['image', 'video'].includes(c.type) && !c.disabled).sort((a, b) => a.start - b.start);
      if (!slots.length) throw new Error('Hãy dựng sẵn một video mẫu trên timeline');
      const isMedia = (n) => /\.(png|jpe?g|webp|mp4|mov|mkv|webm|avi|m4v)$/i.test(String(n).trim());
      const list = [];
      for (const row of tb.rows) {
        const names = row.filter(isMedia).map((x) => x.trim());
        let files = [];
        if (names.length) { const r = await ctx.api.tools.resolve({ base: tb.path, names }); files = r.ok ? r.files : []; if (files.some((x) => !x)) throw new Error(`Không thấy tệp ${names[files.findIndex((x) => !x)]}`); }
        const media = files.length ? ctx.addMediaItems(files.map((f) => ({ name: f.name, filePath: f.filePath, probe: f.probe }))) : [];
        const words = Core.fillRow(texts.map((c) => c.text), tb.head, row.map((x) => (isMedia(x) ? '' : x)));
        list.push({ name: String(row.find((x) => x && !isMedia(x)) || `Video ${list.length + 1}`).slice(0, 40), clips: s.clips.map((c) => {
          const ti = texts.indexOf(c);
          if (ti >= 0) { const { words: _w, ...rest } = c; return { ...rest, text: words[ti] }; }
          const mi = slots.indexOf(c);
          return mi >= 0 && media[mi] ? ctx.fitMedia(c, media[mi]) : c;
        }) });
      }
      const n = await exportMany(list);
      return `Đã xuất ${n} video`;
    } },
    { id: 'thuong-hieu', g: 3, name: 'Bộ thương hiệu', icon: I.brand, opts: [{ t: 'brand', key: 'brand' }], go: 'Áp dụng', async run() {
      const b = ctx.brand();
      if (!b.logo && !b.font && !b.color) throw new Error('Chọn logo, màu hoặc phông trước');
      const s = ctx.state;
      const m = b.logo ? ctx.addMediaItems([{ name: 'Logo', filePath: b.logo, probe: b.probe, type: 'image' }])[0] : null;
      commit('Bộ thương hiệu', () => {
        s.clips.filter((c) => c.type === 'text').forEach((c) => { if (b.font) c.fontFamily = b.font; if (b.color) c.color = c.second && b.color2 ? b.color2 : b.color; if (b.color2 && c.hot) c.hotColor = b.color2; });
        if (!m) return;
        s.clips = s.clips.filter((c) => !c.brandLogo);
        const end = Math.max(1, ...s.clips.filter((c) => !c.disabled).map(endOf));
        const cv = document.getElementById('previewCanvas');
        const side = Math.min(cv.width, cv.height) * 0.16;
        const fit = Math.min(cv.width / m.width, cv.height / m.height);
        const k = side / Math.max(m.width, m.height) / fit;
        const [w, h] = [m.width * fit * k, m.height * fit * k];
        const pad = Math.min(cv.width, cv.height) * 0.045;
        const [dv, dh] = (b.pos || 'tren-phai').split('-');
        place(m, 0, end, ctx.freeOverlay(0, end), { brandLogo: true, scale: r3(k * 100), posX: r3((dh === 'phai' ? 1 : -1) * (cv.width / 2 - pad - w / 2)), posY: r3((dv === 'duoi' ? 1 : -1) * (cv.height / 2 - pad - h / 2)) });
      });
      return 'Đã áp dụng thương hiệu';
    } },
    { id: 'clip-ngan', g: 3, name: 'Cắt thành clip ngắn', icon: I.short, opts: [seg('len', 'Độ dài mỗi clip', [['15', '15s'], ['30', '30s'], ['60', '60s']], '30'), { t: 'cuts', key: 'cuts' }], actions: [['find', 'Tìm đoạn'], ['run', 'Xuất đã chọn']], async run(v, act) {
      const s = ctx.state;
      const total = ctx.total();
      if (total < 5) throw new Error('Video quá ngắn');
      if (act !== 'run') {
        const caps = captions();
        let cuts = null;
        if (caps.length && ctx.hasAi()) {
          try {
            say('AI chọn đoạn hay', null);
            const res = await askAi(`Chọn các đoạn hay nhất, trọn ý, mỗi đoạn dài khoảng ${v.len} giây để làm video ngắn (tối đa 10 đoạn, không chồng nhau). Trả về DUY NHẤT mảng JSON [{"start":0,"end":30,"title":"tiêu đề ngắn"}].\n${caps.map((c) => `[${c.start.toFixed(1)}-${endOf(c).toFixed(1)}] ${c.text}`).join('\n')}`);
            cuts = (Array.isArray(res) ? res : []).map((x) => ({ from: Math.max(0, Number(x.start) || 0), to: Math.min(total, Number(x.end) || 0), name: String(x.title || '').slice(0, 50) })).filter((x) => x.to - x.from >= 3);
          } catch (err) { if (halted()) throw err; }
        }
        if (!cuts || !cuts.length) cuts = Core.sliceLong(caps, total, Number(v.len)).map(([a, b]) => ({ from: a, to: b, name: (caps.find((c) => c.start >= a - 0.2) || { text: '' }).text.slice(0, 50) }));
        view.extra.cuts = cuts.map((x, i) => ({ ...x, name: x.name || `Đoạn ${i + 1}`, on: true }));
        return `Tìm được ${cuts.length} đoạn`;
      }
      const list = (view.extra.cuts || []).filter((x) => x.on);
      if (!list.length) throw new Error('Bấm Tìm đoạn trước');
      const n = await exportMany(list.map((x) => ({ name: x.name, inOut: [x.from, x.to] })));
      return `Đã xuất ${n} clip ngắn`;
    } },
    { id: 'nhieu-ti-le', g: 3, name: 'Xuất nhiều tỉ lệ', icon: I.ratio, opts: [{ t: 'multi', key: 'ratios', label: 'Tỉ lệ', list: [['9:16', '9:16'], ['1:1', '1:1'], ['4:5', '4:5'], ['16:9', '16:9']], def: ['9:16', '1:1', '16:9'] }, seg('fit', 'Hình', [['cover', 'Lấp đầy'], ['contain', 'Giữ trọn']])], go: 'Xuất tất cả', async run(v) {
      if (!v.ratios.length) throw new Error('Chọn ít nhất một tỉ lệ');
      const n = await exportMany(v.ratios.map((r) => ({ name: `${ctx.state.project.name} ${r.replace(':', 'x')}`, ratio: r, clips: ctx.reframe(r, v.fit) })));
      return `Đã xuất ${n} video`;
    } }
  ];
  const byId = new Map(TOOLS.map((t) => [t.id, t]));

  // ===== GIAO DIỆN =====
  const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  function valuesOf(tool) {
    const v = view.values[tool.id] || (view.values[tool.id] = {});
    (tool.opts || []).forEach((o) => { if (v[o.key] === undefined && o.def !== undefined) v[o.key] = Array.isArray(o.def) ? o.def.slice() : o.def; });
    return v;
  }
  const field = (label, body, cls = '') => `<div class="tool-field ${cls}">${label ? `<label>${esc(label)}</label>` : ''}${body}</div>`;
  const segHtml = (o, v) => `<div class="tool-seg">${o.list.map(([id, n]) => `<button type="button" data-opt="${esc(o.key)}" data-val="${esc(id)}" class="${String(v[o.key]) === String(id) ? 'active' : ''}">${esc(n)}</button>`).join('')}</div>`;
  const DRAW = {
    own: (o, v) => `<div class="tool-own" data-own="${o.key}">${o.html(v)}</div>`,
    seg: (o, v) => field(o.label, segHtml(o, v)),
    sel: (o, v) => field(o.label, `<select class="select-input" data-set="${o.key}">${o.list.map(([id, n]) => `<option value="${esc(id)}" ${v[o.key] === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`),
    rng: (o, v) => field(o.label, `<input type="range" data-set="${o.key}" data-unit="${o.unit}" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${v[o.key]}" /><b>${v[o.key]}${o.unit}</b>`),
    col: (o, v) => field(o.label, `<input type="color" data-set="${o.key}" value="${esc(v[o.key])}" />`),
    chk: (o, v) => field('', `<label class="tool-check"><input type="checkbox" data-set="${o.key}" ${v[o.key] ? 'checked' : ''} />${esc(o.label)}</label>`),
    txt: (o, v) => field(o.label, `<textarea class="text-input" rows="${o.rows}" data-set="${o.key}" placeholder="${esc(o.hint)}">${esc(v[o.key])}</textarea>`, 'col'),
    cards: (o, v) => `<div class="tool-cards">${o.list().map(([id, n]) => `<button type="button" data-opt="${o.key}" data-val="${esc(id)}" class="${v[o.key] === id ? 'active' : ''}" ${o.now ? 'data-now' : ''}>${esc(n)}</button>`).join('')}</div>`,
    multi: (o, v) => field(o.label, `<div class="tool-seg">${o.list.map(([id, n]) => `<button type="button" data-multi="${o.key}" data-val="${id}" class="${v[o.key].includes(id) ? 'active' : ''}">${n}</button>`).join('')}</div>`),
    grid: (o, v) => `<div class="tool-grids">${Object.entries(Core.GRIDS).map(([id, g]) => `<button type="button" data-opt="${o.key}" data-val="${id}" class="${v[o.key] === id ? 'active' : ''}" title="${esc(g.name)}">${g.cells.map(([x, y, w, h]) => `<i style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"></i>`).join('')}</button>`).join('')}</div>`,
    words: () => {
      const cut = view.extra.struck || new Set();
      const list = captions();
      if (!list.length) return '<div class="lib-empty">Cần có chú thích, hãy tạo ở tab Chú thích trước</div>';
      return `<div class="tool-words">${list.map((c) => `<p><time data-seek="${c.start}">${ctx.clock(c.start)}</time>${ctx.timedWords(c).map((w, i) => `<span data-word="${esc(c.id)}:${i}" class="${cut.has(`${c.id}:${i}`) ? 'cut' : ''}">${esc(w.word)}</span>`).join(' ')}</p>`).join('')}</div>`;
    },
    table: () => {
      const tb = view.extra.table;
      return `<button type="button" class="btn-secondary" data-do="table">${tb ? esc(tb.name) : 'Chọn tệp Excel, CSV'}</button>${tb ? `<div class="tool-table"><table><thead><tr>${tb.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${tb.rows.slice(0, 5).map((r) => `<tr>${tb.head.map((_, i) => `<td>${esc(r[i] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="tool-hint">${tb.rows.length} video</div>` : '<div class="tool-hint">Dòng đầu là tên cột. Ghi {tên cột} trong chữ để thay</div>'}`;
    },
    cuts: () => ((view.extra.cuts || []).length ? `<div class="tool-list">${view.extra.cuts.map((x, i) => `<label><input type="checkbox" data-cut="${i}" ${x.on ? 'checked' : ''} /><span title="${esc(x.name)}">${esc(x.name)}</span><time data-seek="${x.from}">${ctx.clock(x.from)} · ${Math.round(x.to - x.from)}s</time></label>`).join('')}</div>` : ''),
    brand: () => {
      const b = ctx.brand();
      return `${field('Logo', `<button type="button" class="tool-logo" data-do="logo">${b.logo ? `<img src="${esc(ctx.fileUrl(b.logo))}" alt="" />` : '<em class="ic ic-plus"></em>'}</button>${b.logo ? '<button type="button" class="btn-secondary" data-do="nologo">Bỏ</button>' : ''}`)}
        ${field('Góc đặt logo', `<div class="tool-seg">${[['tren-trai', '↖'], ['tren-phai', '↗'], ['duoi-trai', '↙'], ['duoi-phai', '↘']].map(([id, n]) => `<button type="button" data-brand-pos="${id}" class="${(b.pos || 'tren-phai') === id ? 'active' : ''}">${n}</button>`).join('')}</div>`)}
        ${field('Màu chữ', `<input type="color" data-brand="color" value="${esc(b.color || '#ffffff')}" />`)}
        ${field('Màu nhấn', `<input type="color" data-brand="color2" value="${esc(b.color2 || '#ffd60a')}" />`)}
        ${field('Phông', `<select class="select-input" data-brand="font"><option value="">Giữ nguyên</option>${ctx.fonts().map((f) => `<option ${b.font === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select>`)}`;
    },
    templates: () => {
      const list = ctx.templates();
      const cur = list.find((x) => x.id === view.extra.tpl);
      if (cur) {
        const slots = cur.clips.filter((c) => ctx.isSlot(c));
        const texts = cur.clips.filter((c) => c.type === 'text' && !c.wave && !(c.art && c.art.kind === 'orbit'));
        const media = view.extra.tplMedia || [];
        return `<div class="tool-hint">${esc(cur.name)}</div>
          <button type="button" class="btn-secondary" data-do="tplmedia">Chọn ${slots.length} ảnh, video${media.length ? ` (${media.length})` : ''}</button>
          ${texts.slice(0, 40).map((c, i) => `<input type="text" class="text-input" data-tpltext="${i}" value="${esc((view.extra.tplText || {})[i] ?? c.text)}" />`).join('')}
          <div class="tool-go"><button type="button" class="btn-primary" data-do="tpluse">Tạo từ mẫu</button></div>`;
      }
      return `<div class="tool-go"><button type="button" class="btn-primary" data-do="tplsave">Lưu dự án này thành mẫu</button></div>
        <div class="tool-list">${list.map((x) => `<div class="tool-row" data-tpl="${esc(x.id)}"><span>${esc(x.name)}</span><time>${Math.round(x.duration)}s</time><button type="button" class="tool-x" data-tpldel="${esc(x.id)}" title="Xóa mẫu"><em class="ic ic-x"></em></button></div>`).join('')}</div>`;
    }
  };

  function paintJob() {
    if (ctx.onToolProgress) ctx.onToolProgress();
    const el = document.getElementById('toolJob');
    if (!el) return;
    el.hidden = !job;
    if (!job) return;
    const wait = job.value === null || job.value === undefined;
    el.querySelector('span').textContent = job.note;
    el.querySelector('b').textContent = wait ? '' : `${Math.round(job.value * 100)}%`;
    el.querySelector('i').style.width = wait ? '100%' : `${Math.round(job.value * 100)}%`;
    el.classList.toggle('wait', wait);
  }
  const jobHtml = `<div class="tool-job" id="toolJob" hidden><div><span></span><b></b><button type="button" class="btn-secondary" data-do="stop">Dừng</button></div><p><i></i></p></div>`;

  async function start(tool, act) {
    if (job) return ctx.toast('Đang có một công cụ chạy');
    job = { id: tool.id, note: 'Đang chuẩn bị', value: null, stopped: false };
    paintJob();
    rerender();
    try {
      const msg = await tool.run(valuesOf(tool), act);
      if (msg) ctx.toast(msg);
    } catch (err) {
      ctx.toast(/Đã dừng|Đã hủy xuất/.test(err.message) ? 'Đã dừng' : err.message);
    } finally { job = null; paintJob(); rerender(); }
  }
  // Việc nền của app (tách người trước khi xuất) mượn thanh tiến độ của tab Công cụ; đang có việc thì chạy chung
  async function asJob(id, fn) {
    if (job) return fn();
    job = { id, note: 'Đang chuẩn bị', value: null, stopped: false };
    rerender();
    try { return await fn(); } finally { job = null; rerender(); }
  }
  // Agent chạy công cụ: trả lời nhắn hoặc ném lỗi, không mở hộp chọn tệp, vùng chọn lấy từ region
  async function call(id, values = {}, act = 'run', region = null, more = {}) {
    const tool = byId.get(id);
    if (!tool) throw new Error(`Không có công cụ "${id}"`);
    if (job) throw new Error(`Đang chạy ${(byId.get(job.id) || {}).name || 'một công cụ khác'}, chờ xong rồi gửi lại`);
    const acts = (tool.actions || [['run']]).map((x) => x[0]);
    if (!acts.includes(act)) act = acts[0];
    job = { id, note: 'Đang chuẩn bị', value: null, stopped: false, agent: true, region, gate: more.gate, outDir: more.outDir };
    const keep = { ...valuesOf(tool) };
    rerender();
    try {
      const v = valuesOf(tool);
      // Lựa chọn dở dang của người dùng trong bảng không được lẫn vào lệnh của Agent
      if (tool.fresh) (tool.opts || []).forEach((o) => { if (o.def !== undefined) v[o.key] = Array.isArray(o.def) ? o.def.slice() : o.def; });
      (tool.opts || []).forEach((o) => { if (values[o.key] !== undefined) v[o.key] = o.t === 'rng' ? Math.max(o.min, Math.min(o.max, Number(values[o.key]) || o.min)) : values[o.key]; });
      const wrong = (tool.opts || []).find((o) => ['seg', 'sel'].includes(o.t) && values[o.key] !== undefined && !o.list.some(([k]) => String(k) === String(values[o.key])));
      if (wrong) throw new Error(`${wrong.key} chỉ nhận ${wrong.list.map(([k]) => k).slice(0, 20).join(', ')}`);
      return (await tool.run(v, act)) || 'Đã xong';
    } finally { job = null; Object.assign(valuesOf(tool), keep); rerender(); }
  }
  // Danh sách công cụ cho Agent
  const describe = (query = '') => {
    const flat = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    const w = flat(query).split(/\s+/).filter(Boolean);
    return TOOLS.filter((t) => !t.hand).map((t) => {
      const options = {};
      (t.opts || []).forEach((o) => {
        const label = o.label || o.hint || '';
        if (o.t === 'seg' || o.t === 'sel') options[o.key] = `${label}: ${o.list.slice(0, 40).map(([k, n]) => (String(k) === String(n) ? k : `${k} (${n})`)).join(', ')}`;
        else if (o.t === 'rng') options[o.key] = `${label}: ${o.min} đến ${o.max}${o.unit || ''}`;
        else if (o.t === 'cards') options[o.key] = o.list().map(([k, n]) => `${k} (${n})`).join(', ');
        else if (o.t === 'chk') options[o.key] = `${label}: true, false`;
        else if (['txt', 'col'].includes(o.t)) options[o.key] = label || 'chữ';
        else if (o.t === 'multi' && !o.agent) options[o.key] = `${label}, mảng: ${o.list.map(([k]) => k).join(', ')}`;
        else if (o.agent) options[o.key] = o.agent;
      });
      return { id: t.id, name: t.name, group: t.g === 9 ? 'Mở rộng' : GROUPS[t.g], options, actions: t.actions ? t.actions.map(([k, n]) => `${k} (${n})`) : undefined, note: t.note, region: ['xoa-vat', 'chu-bam-vat', 'lam-mo'].includes(t.id) || t.region || undefined };
    }).filter((x) => w.every((q) => flat(JSON.stringify(x)).includes(q)));
  };
  function halt() {
    if (!job) return;
    job.stopped = true;
    if (job.token) ctx.api.tools.cancel(job.token);
    if (job.ext === 'canh') ctx.api.scene.cancel(); else if (job.ext === 'gen') ctx.api.gen.cancel(); else if (['web', 'slide'].includes(job.ext)) ctx.api[job.ext].cancel(); else if (job.ext) ctx.api.ext.cancel(job.ext);
    if (job.abort) job.abort();
    if (job.onExport) ctx.api.cancelExport();
    ML.stop();
    say('Đang dừng', null);
  }
  const rerender = () => { if (['tools', 'ext'].includes(ctx.state.activeTab)) ctx.rerender(); };

  function render(box) {
    const tool = byId.get(view.open);
    if (!tool || tool.g === 9) {
      box.innerHTML = `${jobHtml}${GROUPS.map((g, i) => `<section class="tool-group"><h4>${g}</h4><div class="tool-grid">${TOOLS.filter((t) => t.g === i).map((t) => `<button type="button" data-tool="${t.id}" class="${job && job.id === t.id ? 'busy' : ''}">${icon(t.icon)}<span>${t.name}</span></button>`).join('')}</div></section>`).join('')}`;
      box.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => { view.open = b.dataset.tool; ctx.rerender(); }));
    } else {
      const v = valuesOf(tool);
      const sel1 = ctx.selected();
      const acts = actsOf(tool);
      box.innerHTML = `<header class="tool-head"><button type="button" data-do="back" title="Quay lại"><em class="ic ic-back"></em></button><strong>${tool.name}</strong>${sel1 && sel1.origin && tool.g === 0 ? '<button type="button" class="btn-secondary" data-do="restore">Về bản gốc</button>' : ''}</header>
        ${formHtml(tool, v)}
        ${actsHtml(acts)}${jobHtml}`;
      bind(box, tool, v);
    }
    box.querySelector('[data-do="stop"]').addEventListener('click', halt);
    paintJob();
  }
  const actsOf = (tool) => tool.actions || (tool.go === '' || (tool.opts || []).some((o) => o.now) ? [] : [['run', tool.go || 'Thực hiện']]);
  const actsHtml = (acts) => (acts.length ? `<div class="tool-go">${acts.map(([id, n], i) => `<button type="button" class="${i === 0 ? 'btn-primary' : 'btn-secondary'}" data-act="${id}" ${job ? 'disabled' : ''}>${n}</button>`).join('')}</div>` : '');
  const shown = (tool, v) => (tool.opts || []).filter((o) => !o.when || o.when(v));
  const formHtml = (tool, v) => `${shown(tool, v).map((o) => DRAW[o.t](o, v)).join('')}${tool.note ? `<div class="tool-hint">${tool.note}</div>` : ''}`;
  // Bảng tùy chọn của một công cụ đặt trong trang khác (tab Mở rộng)
  function renderForm(box, id) {
    const tool = byId.get(id);
    const v = valuesOf(tool);
    box.innerHTML = `${formHtml(tool, v)}${jobHtml}${actsHtml(actsOf(tool))}`;
    bind(box, tool, v);
    box.querySelector('[data-do="stop"]').addEventListener('click', halt);
    paintJob();
  }

  function bind(box, tool, v) {
    const on = (q, ev, fn) => box.querySelectorAll(q).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)));
    on('[data-opt]', 'click', (b) => { v[b.dataset.opt] = b.dataset.val; if (b.dataset.now !== undefined) start(tool, 'run'); else ctx.rerender(); });
    on('[data-multi]', 'click', (b) => { const l = v[b.dataset.multi]; const i = l.indexOf(b.dataset.val); if (i < 0) l.push(b.dataset.val); else l.splice(i, 1); ctx.rerender(); });
    on('[data-set]', 'input', (el) => { v[el.dataset.set] = el.type === 'checkbox' ? el.checked : (el.type === 'range' ? Number(el.value) : el.value); if (el.type === 'range') el.nextElementSibling.textContent = `${el.value}${el.dataset.unit}`; });
    // Ô làm hiện, ẩn ô khác thì vẽ lại bảng khi nhập xong
    on('[data-set]', 'change', (el) => { if ((tool.opts || []).some((o) => o.redo && o.key === el.dataset.set)) ctx.rerender(); });
    on('[data-act]', 'click', (b) => start(tool, b.dataset.act));
    shown(tool, v).filter((o) => o.t === 'own' && o.bind).forEach((o) => o.bind(box.querySelector(`[data-own="${o.key}"]`), v, ctx.rerender));
    on('[data-seek]', 'click', (el, e) => { e.preventDefault(); ctx.seek(Number(el.dataset.seek) + 0.02); });
    on('[data-cut]', 'change', (el) => { view.extra.cuts[Number(el.dataset.cut)].on = el.checked; });
    // Lời thoại: bấm hoặc quét qua các từ để gạch
    const words = box.querySelector('.tool-words');
    if (words) {
      const cut = view.extra.struck || (view.extra.struck = new Set());
      let mode = null;
      const mark = (el) => { const k = el.dataset.word; if (mode) cut.add(k); else cut.delete(k); el.classList.toggle('cut', mode); };
      words.addEventListener('pointerdown', (e) => { const el = e.target.closest('[data-word]'); if (!el) return; e.preventDefault(); mode = !cut.has(el.dataset.word); mark(el); const up = () => { mode = null; window.removeEventListener('pointerup', up); }; window.addEventListener('pointerup', up); });
      words.addEventListener('pointerover', (e) => { const el = e.target.closest('[data-word]'); if (el && mode !== null) mark(el); });
    }
    on('[data-brand]', 'change', (el) => ctx.setBrand({ [el.dataset.brand]: el.value }));
    on('[data-brand-pos]', 'click', (el) => { ctx.setBrand({ pos: el.dataset.brandPos }); ctx.rerender(); });
    on('[data-tpl]', 'click', (el, e) => { if (e.target.closest('[data-tpldel]')) return; Object.assign(view.extra, { tpl: el.dataset.tpl, tplMedia: [], tplText: {} }); ctx.rerender(); });
    on('[data-tpldel]', 'click', (el, e) => { e.preventDefault(); e.stopPropagation(); ctx.deleteTemplate(el.dataset.tpldel); ctx.rerender(); });
    on('[data-tpltext]', 'input', (el) => { (view.extra.tplText = view.extra.tplText || {})[el.dataset.tpltext] = el.value; });
    const DO = {
      back: () => { if (view.extra.tpl) view.extra.tpl = ''; else view.open = ''; ctx.rerender(); },
      restore: () => { const c = ctx.selected(); if (c && c.origin) commit('Về bản gốc', () => { const { origin } = c; delete c.origin; Object.assign(c, origin); }); ctx.rerender(); },
      logo: async () => { const f = await ctx.api.tools.pick('image'); if (f.ok) { ctx.setBrand({ logo: f.files[0].filePath, probe: f.files[0].probe }); ctx.rerender(); } },
      nologo: () => { ctx.setBrand({ logo: '', probe: null }); ctx.rerender(); },
      table: async () => {
        const f = await ctx.api.tools.pick('table');
        if (!f.ok) { if (!f.canceled) ctx.toast(f.error); return; }
        try {
          const rows = /\.xlsx$/i.test(f.files[0].name) ? await Core.parseXlsx(f.bytes) : Core.parseCsv(new TextDecoder().decode(f.bytes));
          if (rows.length < 2) throw new Error('Bảng cần dòng tên cột và ít nhất một dòng dữ liệu');
          view.extra.table = { name: f.files[0].name, path: f.files[0].filePath, head: rows[0], rows: rows.slice(1, 201) };
        } catch (err) { ctx.toast(err.message); }
        ctx.rerender();
      },
      tplsave: () => { ctx.saveTemplate(); ctx.rerender(); },
      tplmedia: async () => { const f = await ctx.api.tools.pick('media'); if (f.ok) { view.extra.tplMedia = f.files; ctx.rerender(); } },
      tpluse: () => { const n = ctx.useTemplate(view.extra.tpl, view.extra.tplMedia || [], view.extra.tplText || {}); if (n) { view.extra.tpl = ''; ctx.toast('Đã tạo từ mẫu'); } }
    };
    on('[data-do]', 'click', (el) => { if (DO[el.dataset.do]) DO[el.dataset.do](); });
  }

  // Vẽ từng khung nền trong suốt rồi đóng thành một clip: draw(ctx2d, giây, số khung)
  async function bakeClip({ w, h, rate = fps(), secs, draw, name, note = 'Đang vẽ', sound = '', crf }) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const total = Math.max(1, Math.round(secs * rate));
    const file = await withSink({ pix: 'rgba', w, h, fps: rate }, async (write) => {
      for (let i = 0; i < total; i++) {
        check();
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
        g.clearRect(0, 0, w, h);
        await draw(g, i / rate, i, total);
        const px = g.getImageData(0, 0, w, h).data;
        await write(new Uint8Array(px.buffer));
        say(note, ((i + 1) / total) * 0.85);
        if (i % 6 === 5) await new Promise((r) => setTimeout(r));
      }
    });
    const res = await renderFile({ kind: 'alpha', file, w, h, fps: rate, dur: total / rate, name, sound, crf }, 'Đóng gói');
    return addFile(res, name, 'video');
  }
  // Việc chạy ở tiến trình chính của tab Mở rộng: hiện tiến độ và cho dừng như công cụ khác
  async function runExt(id, call, map) {
    job.ext = id;
    job.onExt = (d) => { if (d.id === id && d.note) say(map ? job.note : d.note, map && Number.isFinite(d.value) ? map(d.value) : d.value); };
    const res = await call();
    if (job) { job.ext = null; job.onExt = null; }
    check();
    if (!res || !res.ok) throw new Error((res && res.error) || 'Không chạy được');
    return res;
  }
  root.FrameLabTools = {
    kit: { seg, sel, rng, col, chk, txt, say, check, halted, fps, pick, visual, musicClip, sourceDur, spanOf, track, askRegion, loadAi, cutVideo, workSize, smallSize, personMaskFile, splitStems, saveCanvas, pickFile, captions, needCaptions, cutTime, asJob, onAbort: (fn) => { if (job) job.abort = fn; }, byAgent: () => Boolean(job && job.agent), regionOf: () => (job && job.region) || null, QUALITY, I, eachFrame, withSink, renderFile, bakeClip, runExt, addFile, imageOf, swapMedia, commit, place, newId, askAi, hearWords, ensureInside, esc, field, icon },
    add: (list) => list.forEach((t) => { TOOLS.push(t); byId.set(t.id, t); }),
    renderForm,
    onExt: (d) => { if (job && job.onExt) job.onExt(d); },
    init: (c) => { ctx = c; ML.init(c.api, c.fileUrl); c.api.tools.onProgress((d) => { if (job && job.onProgress) job.onProgress(d); }); c.api.onExportProgress((p) => { if (job && job.onExport) job.onExport(p); }); },
    render, view, TOOLS,
    open: (id) => { view.open = id; },
    run: (id, values, act = 'run') => { const t = byId.get(id); Object.assign(valuesOf(t), values || {}); view.open = id; return start(t, act); },
    call, describe,
    busy: () => Boolean(job),
    status: () => (job ? { id: job.id, note: job.note, value: job.value, agent: Boolean(job.agent) } : null),
    stop: halt,
    context: () => ctx
  };
})(window);
