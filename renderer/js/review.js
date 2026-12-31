/* FrameLab Studio - Agent tự xem lại bản dựng: chữ đè hình, chữ khó đọc, nhạc khớp nhịp, khung đen... rồi mới được xuất khi người dùng đồng ý */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabReview = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const r2 = (v) => Math.round(Number(v) * 100) / 100;
  const end = (c) => c.start + c.duration;
  const fam = (t) => String(t || '').charAt(0);
  const short = (s) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > 28 ? `${t.slice(0, 27)}…` : t; };
  const boxOf = (l) => ({ x0: l.cx - l.w / 2, x1: l.cx + l.w / 2, y0: l.cy - l.h / 2, y1: l.cy + l.h / 2 });
  const area = (b) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
  const cross = (a, b) => area({ x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), y0: Math.max(a.y0, b.y0), y1: Math.min(a.y1, b.y1) });

  // Dấu vân tay của bản dựng: sửa gì trên timeline thì phải xem lại từ đầu
  function stamp(state) {
    const s = JSON.stringify([state.project && state.project.ratio, (state.clips || []).map(({ stab: _s, ...c }) => c).sort((a, b) => (a.id < b.id ? -1 : 1))]);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return `${h.toString(36)}_${s.length}`;
  }

  // ----- Đo điểm ảnh -----
  const luma = (r, g, b) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const colorOf = (hex) => { const m = String(hex || '').match(/^#?([0-9a-f]{6})/i); if (!m) return null; const n = parseInt(m[1], 16); return luma(n >> 16, (n >> 8) & 255, n & 255); };
  const ratioOf = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  // Lưới 48 ô ngang: độ sáng và độ chi tiết của từng ô
  function gridOf(img) {
    const { data, width: w, height: h } = img;
    const Y = new Float32Array(w * h);
    let sum = 0;
    let top = 0;
    for (let i = 0; i < Y.length; i++) { const v = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]; Y[i] = v; sum += v; if (v > top) top = v; }
    const edge = new Float32Array(w * h);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x; edge[i] = Math.abs(Y[i] - Y[i + 1]) + Math.abs(Y[i] - Y[i + w]); }
    const mean = (b, src) => { let s = 0; let n = 0; for (let y = Math.max(0, Math.floor(b.y0 * h)); y < Math.min(h, b.y1 * h); y++) for (let x = Math.max(0, Math.floor(b.x0 * w)); x < Math.min(w, b.x1 * w); x++) { s += src(y * w + x); n += 1; } return n ? s / n : 0; };
    return { avg: sum / Y.length, top, detail: (b) => mean(b, (i) => edge[i]), light: (b) => mean(b, (i) => luma(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) };
  }

  // ----- Nhạc -----
  function musicOf(state) { const pic = Math.max(0, ...(state.clips || []).filter((c) => fam(c.track) === 'V').map(end)); return (state.clips || []).filter((c) => c.type === 'audio' && !c.disabled && c.duration >= Math.min(4, pic * 0.6 || 4) && (c.volumeDb === undefined || c.volumeDb > -50)).sort((a, b) => b.duration - a.duration); }
  function beatsOn(clip, beats) {
    const v = Number(clip.speed) || 1;
    return beats.map((b) => clip.start + (b - (clip.trimStart || 0)) / v).filter((t) => t >= clip.start && t <= end(clip));
  }
  const cutsOf = (state) => (state.clips || []).filter((c) => c.track === 'V1' && !c.disabled && c.start > 0.1).map((c) => c.start).sort((a, b) => a - b);
  function sync(cuts, beats, tol = 0.12) {
    const near = (t) => beats.reduce((p, b) => (Math.abs(b - t) < Math.abs(p - t) ? b : p), Infinity);
    const rows = cuts.map((t) => ({ t: r2(t), beat: r2(near(t)) })).filter((x) => Number.isFinite(x.beat));
    return { cuts: rows.length, hit: rows.filter((x) => Math.abs(x.t - x.beat) <= tol).length, off: rows.filter((x) => Math.abs(x.t - x.beat) > tol) };
  }
  // Dời các chỗ cắt trên V1 về nhịp gần nhất, giữ các clip liền nhau và không lấy quá nguồn
  function snapCuts(state, beats, max = 0.35) {
    const v = state.clips.filter((c) => c.track === 'V1' && !c.disabled).sort((a, b) => a.start - b.start);
    let moved = 0;
    for (let i = 0; i < v.length - 1; i++) {
      const [a, b] = [v[i], v[i + 1]];
      if (Math.abs(b.start - end(a)) > 0.06) continue;
      const m = a.type === 'video' && (state.mediaLibrary || []).find((x) => x.id === a.mediaId);
      // Thử từ nhịp gần nhất ra xa dần, chọn nhịp đầu tiên mà cả hai cảnh còn đủ nguồn
      const okay = (d) => a.duration + d >= 0.4 && b.duration - d >= 0.4
        && !(d > 0 && m && m.duration && (a.trimStart || 0) + (a.duration + d) * (Number(a.speed) || 1) > m.duration + 0.02)
        && !(d < 0 && b.type === 'video' && (b.trimStart || 0) + d * (Number(b.speed) || 1) < 0);
      const to = beats.filter((t) => Math.abs(t - b.start) <= max).sort((x, y) => Math.abs(x - b.start) - Math.abs(y - b.start)).find((t) => Math.abs(t - b.start) < 0.02 || okay(t - b.start));
      if (to === undefined || Math.abs(to - b.start) < 0.02) continue;
      const d = to - b.start;
      a.duration = Math.round((a.duration + d) * 1000) / 1000;
      if (b.type === 'video') b.trimStart = Math.max(0, Math.round(((b.trimStart || 0) + d * (Number(b.speed) || 1)) * 1000) / 1000);
      b.start = Math.round(to * 1000) / 1000;
      b.duration = Math.round((b.duration - d) * 1000) / 1000;
      moved += 1;
    }
    return moved;
  }

  // ----- Các mốc cần xem -----
  function timesOf(state, total, most = 30) {
    const on = (state.clips || []).filter((c) => !c.disabled);
    const want = [Math.min(0.2, total / 2), ...on.filter((c) => c.type === 'text').map((c) => Math.min(end(c), total) - Math.min(c.duration, Math.max(0.01, total - c.start)) * 0.4), ...cutsOf(state).map((t) => t + 0.25), Math.max(0, total - 0.15)].filter((t) => t >= 0 && t < total).sort((a, b) => a - b);
    const out = want.filter((t, i) => !i || t - want[i - 1] > 0.12);
    // Clip dài không có chỗ cắt vẫn phải ghé qua
    for (let t = 1.5; t < total; t += 3) if (!out.some((x) => Math.abs(x - t) < 1.4)) out.push(t);
    out.sort((a, b) => a - b);
    if (out.length <= most) return out.map(r2);
    return Array.from({ length: most }, (_, i) => r2(out[Math.round((i * (out.length - 1)) / (most - 1))]));
  }

  // frames: [{ t, W, H, grid, layers }]
  function judge(state, total, frames, music) {
    const out = [];
    const add = (level, kind, t, msg, fix) => out.push({ level, kind, ...(t === null ? {} : { t: r2(t) }), msg, ...(fix ? { fix } : {}) });
    const clips = (state.clips || []).filter((c) => !c.disabled);
    const byId = new Map(clips.map((c) => [c.id, c]));
    const media = new Map((state.mediaLibrary || []).map((m) => [m.id, m]));
    const texts = clips.filter((c) => c.type === 'text');
    // Phụ đề cùng chỗ thì sửa chung một lần, không để mỗi câu nhảy một nơi
    const groupOf = (c) => { const g = texts.filter((x) => x.track === c.track && x.yPos === c.yPos); return g.length >= 3 ? { key: `${c.track}|${c.yPos}`, ids: g.map((x) => x.id), many: true } : { key: c.id, ids: [c.id] }; };
    const seen = new Map();
    const note = (kind, c, f, msg, fix, level = 'luu_y') => {
      const g = groupOf(c);
      const k = `${kind}|${g.key}`;
      if (seen.has(k)) { seen.get(k).n += 1; return; }
      const act = fix && { type: 'update_clip', ...(g.many ? { clipIds: g.ids } : { clipId: c.id }), ...fix };
      add(level, kind, f.t, msg, act);
      seen.set(k, { n: 1, row: out[out.length - 1] });
    };

    for (const f of frames) {
      if (f.grid.top < 26 && f.grid.avg < 9) add('loi', 'khung_den', f.t, 'Khung hình đen');
      const boxes = f.layers.map((l) => ({ c: byId.get(l.clipId), b: boxOf({ cx: l.cx / f.W, cy: l.cy / f.H, w: l.w / f.W, h: l.h / f.H }) })).filter((x) => x.c);
      const T = boxes.filter((x) => x.c.type === 'text' && !(x.c.art && x.c.art.kind === 'orbit'));
      T.forEach(({ c, b }, i) => {
        const name = `"${short(c.text)}"`;
        const h = b.y1 - b.y0;
        const cy = (b.y0 + b.y1) / 2;
        const moveTo = (y) => ({ yPos: Math.round(Math.max(4, Math.min(96, (Number(c.yPos) || 50) + (y - cy) * 100))) });
        if (b.x0 < -0.01 || b.x1 > 1.01 || b.y0 < -0.01 || b.y1 > 1.01) note('chu_ngoai_khung', c, f, `Chữ ${name} bị cắt ngoài khung`, { ...(b.x1 - b.x0 > 1 ? { fontSize: Math.max(12, Math.floor((Number(c.fontSize) || 36) * 0.9 / (b.x1 - b.x0))) } : {}), ...(b.y0 < 0 ? moveTo(h / 2 + 0.08) : b.y1 > 1 ? moveTo(0.86 - h / 2) : {}) }, 'loi');
        else if (f.H > f.W && (b.y1 > 0.88 || b.y0 < 0.06)) note('vung_an_toan', c, f, `Chữ ${name} sát mép ${b.y1 > 0.88 ? 'dưới' : 'trên'}, dễ bị nút của TikTok che`, moveTo(b.y1 > 0.88 ? 0.84 - h / 2 : 0.09 + h / 2));
        T.slice(i + 1).forEach((o) => {
          if (cross(b, o.b) > 0.08 * Math.min(area(b), area(o.b))) {
            const under = b.y0 > h + 0.1 ? b.y0 - (o.b.y1 - o.b.y0) / 2 - 0.015 : b.y1 + (o.b.y1 - o.b.y0) / 2 + 0.015;
            note('chu_de_chu', o.c, f, `Chữ "${short(o.c.text)}" đè lên chữ ${name}`, { yPos: Math.round(Math.max(4, Math.min(96, (Number(o.c.yPos) || 50) + (under - (o.b.y0 + o.b.y1) / 2) * 100))) }, 'loi');
          }
        });
        boxes.filter((o) => o.c.type !== 'text' && o.c.track !== 'V1' && area(o.b) < 0.5).forEach((o) => { if (cross(b, o.b) > 0.25 * Math.min(area(b), area(o.b))) note('hinh_de_chu', c, f, `Chữ ${name} chồng lên hình "${short(o.c.name)}"`, null); });
        const all = { x0: 0, x1: 1, y0: 0, y1: 1 };
        const busy = f.grid.detail(b) / Math.max(1.5, f.grid.detail(all));
        if (busy > 1.6 && area(b) > 0.03) {
          // Tìm dải ngang ít chi tiết nhất trong vùng an toàn
          let best = null;
          for (let y = 0.1 + h / 2; y <= 0.84 - h / 2; y += 0.03) { const d = f.grid.detail({ x0: b.x0, x1: b.x1, y0: y - h / 2, y1: y + h / 2 }); if (!best || d < best[1]) best = [y, d]; }
          note('chu_de_hinh', c, f, `Chữ ${name} nằm trên vùng nhiều chi tiết, có thể che chủ thể`, best && best[1] < f.grid.detail(b) * 0.6 ? moveTo(best[0]) : null);
        }
        const ink = !c.mg && !c.art && !c.bgColor && !(Number(c.strokeWidth) > 0.5) && !c.shadow && ['none', 'karaoke', undefined, ''].includes(c.captionAnim) ? colorOf(c.color) : null;
        if (ink !== null && ratioOf(ink, f.grid.light(b)) < 2.4) note('kho_doc', c, f, `Chữ ${name} gần trùng màu nền, khó đọc`, { strokeWidth: 4, strokeColor: ink > 0.4 ? '#000000' : '#ffffff' });
        if (h / Math.max(1, String(c.text).split('\n').length) < 0.022) note('chu_nho', c, f, `Chữ ${name} quá nhỏ trên điện thoại`, { fontSize: Math.round((Number(c.fontSize) || 24) * 1.5) });
      });
    }
    seen.forEach((v) => { if (v.n > 1) v.row.msg += ` (${v.n} mốc)`; });

    texts.forEach((c) => {
      const n = String(c.text || '').replace(/\s/g, '').length;
      if (/^(Văn bản mặc định|Tiêu đề nổi bật)$/i.test(String(c.text).trim())) add('loi', 'chu_mau', c.start, `Còn chữ mẫu "${c.text}"`);
      else if (n > 6 && n / c.duration > 20) add('luu_y', 'doc_khong_kip', c.start, `Chữ "${short(c.text)}" hiện ${r2(c.duration)}s, không kịp đọc`);
    });

    const v1 = clips.filter((c) => c.track === 'V1').sort((a, b) => a.start - b.start);
    if (!v1.length) add('loi', 'khong_hinh', null, 'Chưa có hình trên V1');
    v1.forEach((c, i) => {
      const n = v1[i + 1];
      if (n && n.start - end(c) > 0.05) add('loi', 'ho', end(c), `Hở ${r2(n.start - end(c))}s không có hình`, { type: 'arrange', track: 'V1' });
      if (n && end(c) - n.start > 0.05) add('loi', 'chong', n.start, `Hai cảnh chồng nhau ${r2(end(c) - n.start)}s`, { type: 'arrange', track: 'V1' });
      const twin = v1.slice(0, i).find((o) => o.type === 'video' && c.type === 'video' && o.mediaId === c.mediaId && Boolean(o.flipH) === Boolean(c.flipH) && Math.min((o.trimStart || 0) + o.duration * (o.speed || 1), (c.trimStart || 0) + c.duration * (c.speed || 1)) - Math.max(o.trimStart || 0, c.trimStart || 0) > Math.min(o.duration, c.duration) * 0.5);
      if (twin) add('luu_y', 'lap_canh', c.start, `Lặp lại cảnh đã dùng ở ${r2(twin.start)}s`);
    });
    const low = v1.filter((c) => { const m = media.get(c.mediaId); return m && m.width && Math.min(m.width, m.height) < 700; });
    if (low.length) { const m = media.get(low[0].mediaId); add('luu_y', 'mo', low[0].start, `${low.length > 1 ? `${low.length} cảnh` : `Nguồn "${short(low[0].name)}"`} độ nét thấp (${Math.min(m.width, m.height)}P), lên hình sẽ mờ`); }
    // Hình chưa phủ kín, lộ viền đen
    const thin = new Map();
    frames.forEach((f) => { const own = f.layers.filter((l) => { const c = byId.get(l.clipId); return c && c.type !== 'text' && fam(c.track) === 'V'; }); const l = own.find((x) => byId.get(x.clipId).track === 'V1'); if (l && own.length === 1 && Math.min(l.w / f.W, l.h / f.H) < 0.97 && !thin.has(l.clipId)) thin.set(l.clipId, f.t); });
    if (thin.size) {
      const [id, t] = [...thin][0];
      add('luu_y', 'vien_den', t, `${thin.size > 1 ? `${thin.size} cảnh` : `Cảnh "${short(byId.get(id).name)}"`} chưa phủ kín khung, còn viền đen`, { type: 'update_clip', ...(thin.size > 1 ? { clipIds: [...thin.keys()] } : { clipId: id }), fit: 'cover' });
    }
    const songs = clips.filter((c) => c.type === 'audio' && c.duration >= 4 && c.volume !== 0 && !/giọng|tts|voice|ghi âm|đọc/i.test(c.name));
    songs.forEach((c, k) => { const o = songs.slice(0, k).find((x) => Math.min(end(x), end(c)) - Math.max(x.start, c.start) > 1); if (o) add('luu_y', 'hai_nhac', Math.max(o.start, c.start), `Hai bài nhạc phát cùng lúc: "${short(o.name)}" và "${short(c.name)}"`); });

    const track = music && music.clip;
    if (!clips.some((c) => (c.type === 'audio' || (c.type === 'video' && c.hasAudio !== false)) && c.volume !== 0)) add('luu_y', 'khong_tieng', null, 'Video chưa có tiếng');
    if (track) {
      const over = end(track) - total;
      const pic = Math.max(0, ...clips.filter((c) => fam(c.track) === 'V').map(end));
      if (pic && end(track) - pic > 0.3) add('loi', 'nhac_dai', pic, `Nhạc dài hơn hình ${r2(end(track) - pic)}s`, { type: 'update_clip', clipId: track.id, end: 'video', fadeOut: 1 });
      else if (over < -0.8) add('luu_y', 'nhac_het', end(track), `Nhạc hết trước video ${r2(-over)}s`);
      else if (!(track.fadeOut > 0.1)) add('luu_y', 'nhac_cut', end(track), 'Nhạc kết thúc đột ngột, chưa mờ dần', { type: 'update_clip', clipId: track.id, fadeOut: 1 });
      const s = music.sync;
      if (s && s.cuts >= 3 && s.hit / s.cuts < 0.6) add('luu_y', 'lech_nhip', s.off[0].t, `Chỉ ${s.hit}/${s.cuts} chỗ cắt khớp nhịp nhạc. Lệch: ${s.off.slice(0, 5).map((x) => `${x.t}s (nhịp ${x.beat}s)`).join(', ')}`, { type: 'snap_to_beat' });
      if (music.louder) add('luu_y', 'nhac_at_tieng', null, 'Nhạc to ngang hoặc hơn tiếng nói, dễ át lời', { type: 'update_clip', clipId: track.id, volumeDb: Math.max(-40, Math.round((Number(track.volumeDb) || 0) - 8)) });
    }
    return out.sort((a, b) => (a.level === b.level ? (a.t || 0) - (b.t || 0) : a.level === 'loi' ? -1 : 1));
  }

  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10) % 10)}`;
  function words(rep) {
    const bad = rep.issues.filter((x) => x.level === 'loi').length;
    const head = rep.issues.length ? `${bad ? `${bad} lỗi` : 'Không có lỗi'}${rep.issues.length - bad ? `, ${rep.issues.length - bad} điểm cần lưu ý` : ''}` : 'Không thấy lỗi';
    return `Đã xem lại ${rep.frames} mốc trong ${r2(rep.duration)}s: ${head}${rep.music ? `. Nhạc khớp ${rep.music.hit}/${rep.music.cuts} chỗ cắt` : ''}`;
  }
  const lines = (rep) => rep.issues.map((x) => `${x.level === 'loi' ? '●' : '○'} ${x.t === undefined ? '' : `${mmss(x.t)} · `}${x.msg}`);

  function create(ctx) {
    const { state, api } = ctx;
    const pcms = new Map();
    const pcm = (file) => { if (!pcms.has(file)) pcms.set(file, ctx.pcm(file).catch(() => null)); return pcms.get(file); };
    const gate = { stamp: '', job: '', report: null };

    async function beats() {
      const clip = musicOf(state)[0];
      if (!clip || !clip.filePath) return { clip: clip || null, beats: [] };
      const p = await pcm(clip.filePath);
      return { clip, beats: p ? beatsOn(clip, ctx.detectBeats(p, 8000)) : [] };
    }
    async function rms(clip) {
      const p = clip.filePath && await pcm(clip.filePath);
      if (!p) return 0;
      const a = Math.floor((clip.trimStart || 0) * 8000);
      const b = Math.min(p.length, a + Math.floor(Math.min(20, clip.duration) * 8000));
      let s = 0;
      for (let i = a; i < b; i++) s += p[i] * p[i];
      return b > a ? Math.sqrt(s / (b - a)) * 10 ** ((Number(clip.volumeDb) || 0) / 20) : 0;
    }

    async function run(opt = {}) {
      const total = ctx.total();
      const back = state.currentTime;
      const wasPlaying = state.isPlaying;
      if (wasPlaying) ctx.stop();
      const canvas = ctx.canvas();
      // Phần chỉ còn nhạc sau khi hết hình đã được báo riêng, không cần lướt qua
      const pic = Math.max(0, ...state.clips.filter((c) => fam(c.track) === 'V' && !c.disabled).map(end));
      const times = timesOf(state, pic ? Math.min(total, pic) : total, Number(opt.most) || 30);
      const frames = [];
      const small = document.createElement('canvas');
      const cols = canvas.width > canvas.height ? 3 : 5;
      const shown = new Set(Array.from({ length: Math.min(times.length, cols * (cols === 3 ? 4 : 2)) }, (_, i, n = Math.min(times.length, cols * (cols === 3 ? 4 : 2))) => (n < 2 ? 0 : Math.round((i * (times.length - 1)) / (n - 1)))));
      const tw = cols === 3 ? 420 : 250;
      const th = Math.round((tw * canvas.height) / canvas.width);
      const sheet = document.createElement('canvas');
      sheet.width = cols * tw;
      sheet.height = Math.ceil(shown.size / cols) * th;
      const sx = sheet.getContext('2d');
      sx.fillStyle = '#111';
      sx.fillRect(0, 0, sheet.width, sheet.height);
      let cell = 0;
      state.hideGuides = true;
      try {
        for (const [i, t] of times.entries()) {
          if (opt.onStep) opt.onStep(i + 1, times.length);
          state.currentTime = t;
          await ctx.settle(t);
          // Lần một: không chữ, để đo nền thật bên dưới. Ẩn và hiện lại trong cùng một nhịp nên không lọt vào bản lưu
          const texts = state.clips.filter((c) => c.type === 'text' && !c.disabled);
          texts.forEach((c) => { c.disabled = true; });
          try { ctx.draw(); } finally { texts.forEach((c) => { c.disabled = false; }); }
          small.width = 160; small.height = Math.round((160 * canvas.height) / canvas.width);
          const g = small.getContext('2d', { willReadFrequently: true });
          g.drawImage(canvas, 0, 0, small.width, small.height);
          const grid = gridOf(g.getImageData(0, 0, small.width, small.height));
          ctx.draw();
          frames.push({ t, W: canvas.width, H: canvas.height, grid, layers: (state.renderedLayers || []).map((l) => ({ ...l })) });
          if (shown.has(i)) {
            const [x, y] = [(cell % cols) * tw, Math.floor(cell / cols) * th];
            sx.drawImage(canvas, x, y, tw, th);
            sx.fillStyle = 'rgba(0,0,0,0.72)'; sx.fillRect(x, y, 62, 22);
            sx.fillStyle = '#fff'; sx.font = '600 14px sans-serif'; sx.fillText(mmss(t), x + 7, y + 16);
            sx.strokeStyle = '#111'; sx.lineWidth = 2; sx.strokeRect(x, y, tw, th);
            cell += 1;
          }
        }
      } finally {
        state.hideGuides = false;
        state.currentTime = back;
        await ctx.settle(back);
        ctx.draw();
      }
      const b = await beats();
      let music = null;
      if (b.clip) {
        music = { clip: b.clip, sync: b.beats.length >= 3 ? sync(cutsOf(state).filter((t) => t > b.clip.start && t < end(b.clip)), b.beats) : null };
        // Chỉ so với lời khi thật sự có giọng: có phụ đề hoặc giọng đọc riêng
        const voice = state.clips.filter((c) => !c.disabled && c !== b.clip && c.type !== 'text' && c.hasAudio !== false && (c.volumeDb === undefined || c.volumeDb > -40) && (fam(c.track) === 'A' ? /giọng|tts|voice|ghi âm|đọc/i.test(c.name) : c.track === 'V1' && state.clips.some((x) => x.caption)));
        if (voice.length) { const lv = Math.max(...await Promise.all(voice.slice(0, 4).map(rms))); music.louder = lv > 0.005 && (await rms(b.clip)) > lv * 0.7; }
      }
      const report = { duration: total, frames: frames.length, issues: judge(state, total, frames, music) };
      if (music && music.sync) report.music = { name: music.clip.name, hit: music.sync.hit, cuts: music.sync.cuts };
      report.dataUrl = sheet.toDataURL('image/jpeg', 0.85);
      report.summary = words(report);
      if (api && api.bridgeSaveSnapshot) { const r = await api.bridgeSaveSnapshot({ dataUrl: report.dataUrl, filename: `review_${Date.now()}.jpg` }).catch(() => null); if (r && r.ok) report.sheet = r.filePath; }
      Object.assign(gate, { stamp: stamp(state), job: opt.job || '', report });
      return report;
    }

    // Lý do chưa được xuất; rỗng là được
    function why(act, job) {
      if (!gate.stamp || gate.stamp !== stamp(state)) return `Chưa xuất: ${gate.stamp ? 'bản dựng đã đổi sau lần xem lại' : 'chưa xem lại bản dựng'}. Chạy review_video, sửa lỗi, rồi hỏi người dùng trong đoạn chat.`;
      if (job && gate.job === job) return 'Chưa xuất: phải kể kết quả xem lại và hỏi người dùng trong đoạn chat trước, không xem lại rồi xuất ngay trong cùng một lệnh.';
      if (!String((act && act.userSaid) || '').trim()) return 'Chưa xuất: cần người dùng đồng ý trong đoạn chat. Hỏi họ, rồi gửi lại export_video kèm userSaid là nguyên văn câu đồng ý.';
      return '';
    }
    return { run, beats, why, gate, ready: () => Boolean(gate.stamp) && gate.stamp === stamp(state) };
  }
  return { create, stamp, judge, timesOf, sync, snapCuts, beatsOn, gridOf, lines, words };
});
