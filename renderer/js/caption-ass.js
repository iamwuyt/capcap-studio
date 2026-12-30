/* FrameLab Studio - Phụ đề dùng chung: một bộ công thức cho cả Canvas xem trước và tệp ASS xuất video */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./catalog'), require('./text-fx'));
  else root.FrameLabCaptionAss = factory(root.FrameLabCatalog, root.FrameLabTextFx);
})(typeof self !== 'undefined' ? self : this, function (Catalog, TextFx) {
  const FONTS = {
    "Anton": { face: 'CapSub 01', file: 'capsub-01.ttf', ratio: 1.5054 },
    "Be Vietnam Pro": { face: 'CapSub 02', file: 'capsub-02.ttf', ratio: 1.265 },
    "Montserrat": { face: 'CapSub 03', file: 'capsub-03.ttf', ratio: 1.219 },
    "Oswald": { face: 'CapSub 04', file: 'capsub-04.ttf', ratio: 1.482 },
    "Roboto": { face: 'CapSub 05', file: 'capsub-05.ttf', ratio: 1.1719 },
    "Roboto Condensed": { face: 'CapSub 06', file: 'capsub-06.ttf', ratio: 1.1719 },
    "Plus Jakarta Sans": { face: 'CapSub 07', file: 'capsub-07.ttf', ratio: 1.26 },
    "Inter": { face: 'CapSub 08', file: 'capsub-08.ttf', ratio: 1.21 },
    "Lexend": { face: 'CapSub 09', file: 'capsub-09.ttf', ratio: 1.25 },
    "Barlow Condensed": { face: 'CapSub 10', file: 'capsub-10.ttf', ratio: 1.2 },
    "Archivo Black": { face: 'CapSub 11', file: 'capsub-11.ttf', ratio: 1.088 },
    "Bungee": { face: 'CapSub 12', file: 'capsub-12.ttf', ratio: 1.32 },
    "Paytone One": { face: 'CapSub 13', file: 'capsub-13.ttf', ratio: 1.396 },
    "Chakra Petch": { face: 'CapSub 14', file: 'capsub-14.ttf', ratio: 1.3 },
    "Playfair Display": { face: 'CapSub 15', file: 'capsub-15.ttf', ratio: 1.333 },
    "Merriweather": { face: 'CapSub 16', file: 'capsub-16.ttf', ratio: 1.257 },
    "Lora": { face: 'CapSub 17', file: 'capsub-17.ttf', ratio: 1.28 },
    "Dancing Script": { face: 'CapSub 18', file: 'capsub-18.ttf', ratio: 1.2 },
    "Pacifico": { face: 'CapSub 19', file: 'capsub-19.ttf', ratio: 1.756 },
    "Lobster": { face: 'CapSub 20', file: 'capsub-20.ttf', ratio: 1.25 },
    "Comfortaa": { face: 'CapSub 21', file: 'capsub-21.ttf', ratio: 1.115 },
    "Quicksand": { face: 'CapSub 22', file: 'capsub-22.ttf', ratio: 1.25 },
    "Nunito": { face: 'CapSub 23', file: 'capsub-23.ttf', ratio: 1.364 },
    "Mulish": { face: 'CapSub 24', file: 'capsub-24.ttf', ratio: 1.255 },
    "Space Grotesk": { face: 'CapSub 25', file: 'capsub-25.ttf', ratio: 1.276 },
    "Saira Condensed": { face: 'CapSub 26', file: 'capsub-26.ttf', ratio: 1.574 },
    "Rowdies": { face: 'CapSub 27', file: 'capsub-27.ttf', ratio: 1.242 },
    "Sigmar One": { face: 'CapSub 28', file: 'capsub-28.ttf', ratio: 1.638 },
    "Bangers": { face: 'CapSub 29', file: 'capsub-29.ttf', ratio: 1.064 },
    "JetBrains Mono": { face: 'CapSub 30', file: 'capsub-30.ttf', ratio: 1.32 }
  };

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const easeBack = (p) => 1 + 4 * Math.pow(clamp01(p) - 1, 3) + 3 * Math.pow(clamp01(p) - 1, 2);
  const easeOut = (p) => 1 - Math.pow(1 - clamp01(p), 3);
  const rnd = (v, d = 2) => Number((Number(v) || 0).toFixed(d));

  function fontInfo(fontId) {
    return FONTS[fontId] || FONTS.Anton;
  }

  function resolveAnim(tc) {
    const raw = tc.captionAnim || 'none';
    const id = raw === 'slide_up' || raw === 'slide' ? 'slide_up_fade'
      : (raw === 'word' ? 'word_pop' : (raw === 'type' ? 'typewriter' : raw));
    return Catalog.CAPTION_ANIMATIONS.find((a) => a.id === id)
      || { id: 'none', mode: 'line', style: 'none', accent: tc.color || '#ffffff', glow: '' };
  }

  function isKaraoke(tc) {
    return Boolean(tc.karaoke) || tc.captionAnim === 'karaoke' || resolveAnim(tc).mode === 'karaoke';
  }

  // Hiệu ứng luôn dùng màu chữ đã chọn: từ chưa đọc thì dịu đi, chữ trên hộp thì lấy màu tương phản
  function karaokeColors(tc) {
    const hit = tc.color || '#ffffff';
    const c = parseColor(hit);
    const bright = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255 > 0.45;
    const mix = (v) => hex2((v + (bright ? 0 : 255)) / 2);
    return { hit, dim: `#${mix(c.r)}${mix(c.g)}${mix(c.b)}`, onBox: bright ? '#111111' : '#ffffff' };
  }

  // Bề rộng tối đa của một dòng (% khung hình), thu hẹp thì chữ tự xuống dòng
  function wrapWidthOf(tc, canvasW) {
    return (canvasW * Math.max(10, Math.min(100, Number(tc.wrapWidth) || 90))) / 100;
  }

  function applyCase(text, mode) {
    if (mode === 'upper') return text.toUpperCase();
    if (mode === 'lower') return text.toLowerCase();
    if (mode === 'title') return text.replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());
    return text;
  }

  function displayTextOf(tc) {
    return applyCase(String(tc.text || ''), tc.textCase || tc.caseMode || 'none');
  }

  // Mốc từng từ; mốc lưu sẵn chỉ được dùng khi còn khớp nội dung, điểm đầu và thời lượng clip
  function getTimedWords(tc) {
    const list = displayTextOf(tc).trim().split(/\s+/).filter(Boolean);
    if (list.length === 0) return [];
    const start = Math.max(0, Number(tc.start) || 0);
    const dur = Math.max(0.1, Number(tc.duration) || 1);
    const saved = Array.isArray(tc.words) ? tc.words : [];
    // Nhịp từng từ do AI nghe được vẫn dùng tiếp khi clip chỉ bị dời chỗ
    const same = saved.length === list.length
      && saved.every((w, i) => String(w.word || '').toLowerCase() === list[i].toLowerCase())
      && Math.abs(Number(saved[saved.length - 1].end) - Number(saved[0].start) - dur) < 0.05;
    if (same) {
      const shift = start - Number(saved[0].start);
      return saved.map((w, i) => ({ word: list[i], start: Number(w.start) + shift, end: Number(w.end) + shift }));
    }
    const weights = list.map((w) => Math.max(1, w.replace(/[^\p{L}\p{N}]/gu, '').length));
    const sum = weights.reduce((a, b) => a + b, 0);
    let cursor = start;
    return list.map((word, i) => {
      const from = cursor;
      cursor += (weights[i] / sum) * dur;
      return { word, start: from, end: cursor };
    });
  }

  // Trạng thái chuyển động tại một thời điểm, tính theo px của khung xem trước
  function getAnimState(tc, localT) {
    const meta = resolveAnim(tc);
    const text = displayTextOf(tc);
    const fontSize = Number(tc.fontSize) || 42;
    const dur = Math.max(0.1, Number(tc.duration) || 1);
    const t = Math.max(0, localT);
    const s = { text, wordIdx: -1, scale: 1, dx: 0, dy: 0, rot: 0, alpha: 1, reveal: -1, spacing: Number(tc.letterSpacing) || 0 };
    if (isKaraoke(tc)) return s;
    if (meta.mode === 'word') {
      const words = text.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) return s;
      const per = dur / words.length;
      const idx = Math.min(words.length - 1, Math.max(0, Math.floor(t / per + 1e-6)));
      const p = clamp01((t - idx * per) / Math.min(0.2, per * 0.7));
      s.text = words[idx];
      s.wordIdx = idx;
      if (meta.style === 'pop' || meta.style === 'viral') { s.scale = 0.45 + 0.55 * easeBack(p); s.alpha = Math.min(1, p * 1.6); }
      else if (meta.style === 'punch') { s.scale = 1.35 - p * 0.35; s.alpha = Math.min(1, p * 1.6); }
      else if (meta.style === 'drop') { s.dy = -45 * Math.pow(1 - p, 2); s.alpha = Math.min(1, p * 1.6); }
      else if (meta.style === 'tilt') { s.rot = (idx % 2 === 0 ? 1 : -1) * 6; s.scale = 0.65 + 0.35 * easeBack(p); }
      else if (meta.style === 'shake') s.dx = Math.sin(t * 36) * 5;
      else if (meta.style === 'stretch') s.scale = 1 + 0.18 * Math.sin(p * Math.PI);
    } else if (meta.mode === 'chars') {
      s.reveal = Math.ceil(text.length * Math.min(1, t / Math.max(0.2, dur * 0.7)));
    } else {
      const intro = clamp01(t / 0.45);
      if (meta.style === 'bounce') s.scale = 0.45 + 0.55 * easeBack(intro);
      else if (meta.style === 'slide_up') { s.alpha = intro; s.dy = (1 - easeOut(intro)) * fontSize * 0.9; }
      else if (meta.style === 'slide_down') { s.alpha = intro; s.dy = -(1 - easeOut(intro)) * fontSize * 0.9; }
      else if (meta.style === 'slide_left') { s.alpha = intro; s.dx = (1 - easeOut(intro)) * 70; }
      else if (meta.style === 'slide_right') { s.alpha = intro; s.dx = -(1 - easeOut(intro)) * 70; }
      else if (meta.style === 'fade') s.alpha = Math.max(0, Math.min(1, t / 0.4, (dur - t) / 0.4));
      else if (meta.style === 'wave') s.dy = Math.sin(t * 8) * 7;
      else if (meta.style === 'flicker') s.alpha = 0.65 + 0.35 * Math.abs(Math.sin(t * 22));
      else if (meta.style === 'flip') s.scale = 0.2 + intro * 0.8;
      else if (meta.style === 'expand') s.spacing += Math.round(clamp01(t / dur) * 8);
    }
    return s;
  }

  // Kiểu tĩnh của clip chữ, dùng chung cho Canvas và ASS
  function getStaticStyle(tc, canvasW, canvasH) {
    const meta = resolveAnim(tc);
    const fontSize = Number(tc.fontSize) || 42;
    const align = ['left', 'right'].includes(tc.alignH) ? tc.alignH : 'center';
    const strokeW = tc.strokeWidth !== undefined ? Number(tc.strokeWidth) || 0 : Math.max(2, fontSize / 7);
    return {
      meta,
      fontSize,
      align,
      baseScale: Number(tc.scale ?? 100) / 100,
      x: (align === 'left' ? canvasW * 0.1 : (align === 'right' ? canvasW * 0.9 : canvasW / 2)) + (Number(tc.posX) || 0),
      y: (canvasH * (Number(tc.yPos) || 78)) / 100 + (Number(tc.posY) || 0),
      rotation: Number(tc.rotation) || 0,
      opacity: tc.blendEnabled !== false ? clamp01(Number(tc.opacity ?? 100) / 100) : 1,
      strokeW: tc.strokeEnabled !== false ? Math.max(0, strokeW) : 0,
      strokeColor: tc.strokeColor || '#000000',
      color: tc.color || '#ffffff',
      glowColor: meta.glow ? (tc.color || '#ffffff') : '',
      bgColor: tc.bgEnabled !== false ? (tc.bgColor || '') : '',
      lineStep: fontSize * 1.25 + (Number(tc.lineHeight) || 0)
    };
  }

  // Từ khóa tô màu riêng: vị trí từ tính trên cả câu
  const hotOf = (tc) => (Array.isArray(tc.hot) && tc.hot.length && !isKaraoke(tc) ? new Set(tc.hot.map(Number)) : null);
  const hotColor = (tc) => (/^#[0-9a-f]{6}$/i.test(tc.hotColor || '') ? tc.hotColor : '#ffd60a');
  // Cắt một dòng thành các đoạn cùng màu; first là số thứ tự của từ đầu dòng. t có thể ngắn hơn full khi chữ hiện dần
  function hotRuns(t, first, hot) {
    const out = [];
    let word = first - 1;
    let inWord = false;
    for (const ch of t) {
      const blank = !ch.trim();
      if (!blank && !inWord) word += 1;
      inWord = !blank;
      const on = !blank && hot.has(word);
      const last = out[out.length - 1];
      if (last && (last.on === on || (blank && last.on))) { if (blank && last.on) out.push({ on: false, t: ch }); else last.t += ch; } else out.push({ on, t: ch });
    }
    return out;
  }
  const lineStarts = (lines) => { let n = 0; return lines.map((t) => { const at = n; n += countWords(t); return at; }); };
  const countWords = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
  // Tô lại đúng các từ khóa đè lên dòng đã vẽ, x0 là mép trái của dòng
  function paintHot(ctx, tc, line, first, x0, y) {
    const hot = hotOf(tc);
    if (!hot) return;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = hotColor(tc);
    let done = '';
    for (const r of hotRuns(line, first, hot)) { if (r.on) ctx.fillText(r.t, x0 + ctx.measureText(done).width, y); done += r.t; }
    ctx.restore();
  }

  // Khung ôm một từ của hiệu ứng Hộp: cân giữa theo chữ in hoa thật của từng phông
  function wordBox(ctx, fontSize) {
    const m = ctx.measureText('H');
    const pad = fontSize * 0.2;
    return { top: rnd(-m.actualBoundingBoxAscent - pad), h: rnd(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + pad * 2) };
  }

  // ===== HIỆU ỨNG THEO ĐƠN VỊ (chữ cái, từ, dòng) =====
  const unitFxOf = (tc) => (isKaraoke(tc) ? null : TextFx.get(resolveAnim(tc).id));

  // Tách chữ thành đơn vị kèm vị trí tâm so với gốc chữ (px, trước khi phóng). width đo bằng font đang đặt
  function layoutUnits(tc, def, lines, width) {
    const st = getStaticStyle(tc, 1, 1);
    const y0 = -((lines.length - 1) * st.lineStep) / 2;
    const out = [];
    let word = 0;
    lines.forEach((ln, row) => {
      const w = width(ln);
      const left = st.align === 'left' ? 0 : (st.align === 'right' ? -w : -w / 2);
      const y = y0 + row * st.lineStep;
      if (def.u === 'l') { if (ln) out.push({ t: ln, x: left + w / 2, y, word }); return; }
      const parts = def.u === 'w' ? ln.split(/(\s+)/) : Array.from(ln);
      let done = '';
      let inWord = false;
      parts.forEach((p) => {
        const blank = !p.trim();
        if (blank && inWord) { word += 1; inWord = false; }
        const from = width(done);
        done += p;
        if (blank) return;
        inWord = true;
        out.push({ t: p, x: rnd(left + (from + width(done)) / 2), y: rnd(y), word });
      });
      if (inWord) word += 1;
    });
    return out;
  }

  function unitStates(tc, def, units, localT) {
    const dur = Math.max(0.1, Number(tc.duration) || 1);
    const fs = Number(tc.fontSize) || 42;
    const timed = def.timed || def.now ? getTimedWords(tc) : [];
    const t0 = Math.max(0, Number(tc.start) || 0);
    return units.map((u, i) => {
      const w = timed[u.word];
      return TextFx.stateOf(def, i, units.length, u.x / fs, localT, dur, w ? { start: w.start - t0, end: w.end - t0 } : { start: 0, end: dur });
    });
  }

  // ctx đã đặt font, gốc tọa độ và tỷ lệ của clip
  function drawUnits(ctx, tc, st, lines, localT, paint) {
    const def = unitFxOf(tc);
    const units = layoutUnits(tc, def, lines, (s) => ctx.measureText(s).width);
    const states = unitStates(tc, def, units, localT);
    const hot = hotOf(tc);
    const first = def.u === 'l' ? lineStarts(units.map((u) => u.t)) : [];
    const base = ctx.globalAlpha;
    ctx.textAlign = 'center';
    units.forEach((u, i) => {
      const s = states[i];
      if (s.a <= 0.004) return;
      ctx.save();
      ctx.globalAlpha = base * s.a;
      ctx.translate(u.x + s.x * st.fontSize, u.y + s.y * st.fontSize);
      ctx.rotate((s.r * Math.PI) / 180);
      ctx.scale(s.s * s.sx, s.s * s.sy);
      if (s.k) ctx.transform(1, 0, s.k, 1, 0, 0);
      if (hot) ctx.fillStyle = hot.has(u.word) ? hotColor(tc) : st.color;
      paint(u.t);
      ctx.restore();
      if (hot && def.u === 'l') { ctx.save(); ctx.globalAlpha = base * s.a; ctx.translate(u.x + s.x * st.fontSize, u.y + s.y * st.fontSize); ctx.rotate((s.r * Math.PI) / 180); ctx.scale(s.s * s.sx, s.s * s.sy); if (s.k) ctx.transform(1, 0, s.k, 1, 0, 0); paintHot(ctx, tc, u.t, first[i], -ctx.measureText(u.t).width / 2, 0); ctx.restore(); }
    });
  }

  // Đo chữ bằng chính Canvas xem trước (ctx đã đặt font), để ASS ngắt dòng và đặt khung đúng như màn hình
  function measureLayout(ctx, tc, canvasW, wrapLines) {
    const width = (s) => rnd(ctx.measureText(s).width);
    const text = displayTextOf(tc);
    // Canvas căn theo giữa khung em, libass căn theo giữa khung dòng: lưu độ lệch để bù
    ctx.textBaseline = 'middle';
    const m = ctx.measureText('Ag');
    const fx = unitFxOf(tc);
    const wrapped = wrapLines(ctx, text, wrapWidthOf(tc, canvasW));
    return {
      units: fx ? layoutUnits(tc, fx, wrapped, (s) => ctx.measureText(s).width) : null,
      box: wordBox(ctx, Number(tc.fontSize) || 42),
      dy: rnd(((m.fontBoundingBoxDescent || 0) - (m.fontBoundingBoxAscent || 0)) / 2),
      lines: wrapped.map((t) => ({ t, w: width(t) })),
      words: text.trim().split(/\s+/).filter(Boolean).map((t) => ({ t, w: width(t), adv: width(`${t} `) })),
      full: width(text.trim().split(/\s+/).join(' '))
    };
  }

  // Chia từ Karaoke thành nhiều dòng để không tràn khung; trả về vị trí từ đầu, từ cuối và bề rộng từng dòng
  function wrapKaraokeWords(words, maxW) {
    const rows = [];
    let row = null;
    words.forEach((w, i) => {
      if (row && row.x + w.w <= maxW) {
        row.to = i;
        row.w = row.x + w.w;
        row.x += w.adv;
      } else {
        row = { from: i, to: i, w: w.w, x: w.adv };
        rows.push(row);
      }
    });
    return rows;
  }

  function estimateLayout(tc, canvasW) {
    const fs = Number(tc.fontSize) || 42;
    const width = (s) => rnd(s.length * fs * 0.5);
    const lines = [];
    for (const para of displayTextOf(tc).split(/\r?\n/)) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${w}` : w;
        if (line && width(next) > wrapWidthOf(tc, canvasW)) { lines.push(line); line = w; } else line = next;
      }
      lines.push(line);
    }
    const words = displayTextOf(tc).trim().split(/\s+/).filter(Boolean);
    const fx = unitFxOf(tc);
    return {
      units: fx ? layoutUnits(tc, fx, lines, width) : null,
      lines: lines.map((t) => ({ t, w: width(t) })),
      words: words.map((t) => ({ t, w: width(t), adv: width(`${t} `) })),
      full: width(words.join(' '))
    };
  }

  function parseColor(css, fallback = '#ffffff') {
    const s = String(css || '').trim();
    let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
    if (m) {
      const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
    }
    m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)$/i.exec(s);
    if (m) return { r: Math.min(255, +m[1]), g: Math.min(255, +m[2]), b: Math.min(255, +m[3]), a: m[4] === undefined ? 1 : clamp01(+m[4]) };
    return fallback ? parseColor(fallback, '') : { r: 255, g: 255, b: 255, a: 1 };
  }

  const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  const assColor = (c) => `&H${hex2(c.b)}${hex2(c.g)}${hex2(c.r)}&`;
  const assAlpha = (a) => `&H${hex2(255 * (1 - clamp01(a)))}&`;
  const assEscape = (s) => String(s).replace(/\\/g, '\\\u2060').replace(/\{/g, '\\{').replace(/\}/g, '\\}').replace(/[\r\n]+/g, ' ');

  function assTime(sec) {
    const cs = Math.max(0, Math.round(sec * 100));
    const p = (n) => String(n).padStart(2, '0');
    return `${Math.floor(cs / 360000)}:${p(Math.floor((cs % 360000) / 6000))}:${p(Math.floor((cs % 6000) / 100))}.${p(cs % 100)}`;
  }

  // Dời điểm (0, ly) trong hệ tọa độ chữ ra tọa độ khung hình
  function place(st, s, lx, ly) {
    const k = st.baseScale * s.scale;
    const rad = ((st.rotation + s.rot) * Math.PI) / 180;
    return {
      x: rnd(st.x + s.dx + (lx * Math.cos(rad) - ly * Math.sin(rad)) * k),
      y: rnd(st.y + s.dy + (lx * Math.sin(rad) + ly * Math.cos(rad)) * k)
    };
  }

  function rectText(w, h) {
    return `m 0 0 l ${rnd(w)} 0 ${rnd(w)} ${rnd(h)} 0 ${rnd(h)}`;
  }

  function buildCaptionEvents(tc, canvasW, canvasH, fps) {
    const text = displayTextOf(tc);
    if (!text.trim()) return [];
    const st = getStaticStyle(tc, canvasW, canvasH);
    const font = fontInfo(tc.fontFamily);
    const lay = tc._layout || estimateLayout(tc, canvasW);
    const dy = Number(lay.dy) || 0;
    const wBox = lay.box || { top: -st.fontSize * 0.62, h: st.fontSize * 1.25 };
    const start = Math.max(0, Number(tc.start) || 0);
    const dur = Math.max(0.1, Number(tc.duration) || 1);
    const trackIdx = Math.max(1, parseInt(String(tc.track || 'T1').slice(1), 10) || 1);
    const base = trackIdx * 10;
    const out = [];
    const emit = (layer, from, to, tags, body) => {
      if (to - from < 0.004) return;
      out.push(`Dialogue: ${base + layer},${assTime(from)},${assTime(to)},Cap,,0,0,0,,{${tags}}${body}`);
    };
    const textTags = (s, pos, an, opts = {}) => {
      const k = st.baseScale * s.scale;
      const alpha = st.opacity * s.alpha * (opts.alpha ?? 1);
      const fill = parseColor(opts.color || st.color);
      const line = parseColor(opts.stroke || st.strokeColor, '#000000');
      const bord = opts.bord !== undefined ? opts.bord : st.strokeW;
      return `\\an${an}\\pos(${pos.x},${pos.y})\\fn${font.face}\\fs${rnd(st.fontSize * font.ratio * k)}\\b0\\i${tc.italic ? 1 : 0}`
        + `\\fsp${rnd(s.spacing * k)}\\frz${rnd(-(st.rotation + s.rot))}`
        + `\\1c${assColor(fill)}\\3c${assColor(line)}\\1a${assAlpha(alpha * fill.a)}\\3a${assAlpha(alpha * line.a)}\\bord${rnd(bord * k)}\\shad0`;
    };
    const boxTags = (s, pos, color) => {
      const c = parseColor(color, '#000000');
      const k = rnd(100 * st.baseScale * s.scale);
      return `\\an7\\pos(${pos.x},${pos.y})\\frz${rnd(-(st.rotation + s.rot))}\\fscx${k}\\fscy${k}\\1c${assColor(c)}\\1a${assAlpha(st.opacity * s.alpha * c.a)}\\bord0\\shad0\\p1`;
    };

    const hot = hotOf(tc);
    const hotTag = `{\\1c${assColor(parseColor(hotColor(tc)))}}`;
    const coolTag = `{\\1c${assColor(parseColor(st.color))}}`;
    const hotBody = (t, first) => (hot ? hotRuns(t, first, hot).map((r) => (r.on ? hotTag + assEscape(r.t) + coolTag : assEscape(r.t))).join('') : assEscape(t));

    if (isKaraoke(tc)) {
      const s = getAnimState(tc, 0);
      const words = getTimedWords(tc);
      const tone = karaokeColors(tc);
      const an = 5;
      const rows = wrapKaraokeWords(lay.words, wrapWidthOf(tc, canvasW));
      const rowY = (n) => (n - (rows.length - 1) / 2) * st.lineStep;
      if (st.meta.mode === 'karaoke' && st.meta.style === 'box') {
        // Kiểu hộp: khung màu nhảy theo từng từ, đúng như xem trước
        const baseCol = assColor(parseColor(st.color));
        const hitCol = assColor(parseColor(tone.onBox));
        words.forEach((w, i) => {
          const to = i === words.length - 1 ? start + dur : w.end;
          rows.forEach((row, n) => {
            let cursor = -row.w / 2;
            const body = [];
            for (let j = row.from; j <= row.to; j++) {
              const adv = lay.words[j].adv;
              if (j === i) emit(0, w.start, to, boxTags(s, place(st, s, cursor - 4, rowY(n) + wBox.top), tone.hit), rectText(adv, wBox.h));
              body.push(j === i ? `{\\1c${hitCol}\\bord0}${assEscape(words[j].word)}{\\1c${baseCol}\\bord${rnd(st.strokeW * st.baseScale * s.scale)}}` : assEscape(words[j].word));
              cursor += adv;
            }
            emit(3, w.start, to, textTags(s, place(st, s, 0, rowY(n) + dy), an), body.join(' '));
          });
        });
        return out;
      }
      rows.forEach((row, n) => {
        const lead = Math.max(0, Math.round((words[row.from].start - start) * 100));
        let doneCs = lead;
        const body = [];
        for (let j = row.from; j <= row.to; j++) {
          const cs = Math.max(1, Math.round((words[j].end - start) * 100) - doneCs);
          doneCs += cs;
          body.push(`{\\kf${cs}}${assEscape(words[j].word)}`);
        }
        const tags = `${textTags(s, place(st, s, 0, rowY(n) + dy), an, { color: tone.hit })}\\2c${assColor(parseColor(tone.dim))}\\2a${assAlpha(st.opacity)}`;
        emit(3, start, start + dur, tags, (lead > 0 ? `{\\k${lead}}` : '') + body.join(' '));
      });
      return out;
    }

    const fx = unitFxOf(tc);
    if (fx) {
      const units = lay.units || estimateLayout(tc, canvasW).units;
      const unitFirst = fx.u === 'l' ? lineStarts(units.map((u) => u.t)) : [];
      const k0 = Math.ceil(start * fps - 1e-6);
      const k1 = Math.max(k0, Math.ceil((start + dur) * fps - 1e-6) - 1);
      const rot = (st.rotation * Math.PI) / 180;
      const still = { scale: 1, dx: 0, dy: 0, rot: 0, alpha: 1, spacing: Number(tc.letterSpacing) || 0 };
      const live = units.map(() => null);
      const sh = tc.shadow ? String(tc.shadow) : '';
      const hard = /^[34]px/.test(sh);
      const soft = /1[24]px/.test(sh);
      if (st.bgColor) {
        lay.lines.forEach((ln, i) => {
          const h = st.fontSize + 14;
          const bx = st.align === 'left' ? -14 : (st.align === 'right' ? -ln.w - 14 : -ln.w / 2 - 14);
          emit(0, (k0 - 0.5) / fps, (k1 + 0.5) / fps, boxTags(still, place(st, still, bx, (i - (lay.lines.length - 1) / 2) * st.lineStep - h / 2), st.bgColor), rectText(ln.w + 28, h));
        });
      }
      const close = (u, run) => {
        const s = run.s;
        if (s.a <= 0.004) return;
        const bs = st.baseScale;
        const lx = (u.x + s.x * st.fontSize) * bs;
        const ly = (u.y + s.y * st.fontSize) * bs;
        const ang = rot + (s.r * Math.PI) / 180;
        const off = dy * bs * s.s * s.sy;
        const pos = { x: rnd(st.x + lx * Math.cos(rot) - ly * Math.sin(rot) - off * Math.sin(ang)), y: rnd(st.y + lx * Math.sin(rot) + ly * Math.cos(rot) + off * Math.cos(ang)) };
        const state = { ...still, scale: s.s, rot: s.r, alpha: s.a };
        // libass nghiêng xéo quanh đỉnh dòng, Canvas nghiêng quanh tâm chữ: dời lại cho trùng
        if (s.k) { const d = s.k * s.s * s.sx * bs * (dy - (st.fontSize * font.ratio) / 2); pos.x = rnd(pos.x + d * Math.cos(ang)); pos.y = rnd(pos.y + d * Math.sin(ang)); }
        const stretch = Math.abs(s.sx - 1) + Math.abs(s.sy - 1) > 0.002 ? `\\fscx${rnd(100 * s.sx, 1)}\\fscy${rnd(100 * s.sy, 1)}` : '';
        const skew = s.k ? `\\fax${rnd(s.k, 3)}` : '';
        const from = (run.from - 0.5) / fps;
        const to = (run.to + 0.5) / fps;
        const plainBody = assEscape(u.t);
        const body = !hot ? plainBody : (fx.u === 'l' ? hotBody(u.t, unitFirst[units.indexOf(u)]) : (hot.has(u.word) ? hotTag + plainBody : plainBody));
        if (hard || soft) emit(1, from, to, `${textTags(state, { x: pos.x + (hard ? 3 : 0), y: pos.y + (hard ? 4 : 0) }, 5, { color: '#000000', stroke: '#000000' })}${stretch}${skew}${soft ? '\\blur6' : ''}`, plainBody);
        emit(3, from, to, textTags(state, pos, 5) + stretch + skew, body);
      };
      for (let k = k0; k <= k1; k++) {
        unitStates(tc, fx, units, k / fps - start).forEach((s, i) => {
          const key = [rnd(s.x, 3), rnd(s.y, 3), rnd(s.s, 3), rnd(s.sx, 3), rnd(s.sy, 3), rnd(s.r, 1), rnd(s.k, 3), rnd(s.a)].join('|');
          const run = live[i];
          if (run && run.key === key) { run.to = k; return; }
          if (run) close(units[i], run);
          live[i] = { key, s, from: k, to: k };
        });
      }
      units.forEach((u, i) => { if (live[i]) close(u, live[i]); });
      return out;
    }

    // Chụp trạng thái theo từng khung hình rồi gộp các khung giống nhau
    const firstK = Math.ceil(start * fps - 1e-6);
    const lastK = Math.max(firstK, Math.ceil((start + dur) * fps - 1e-6) - 1);
    const runs = [];
    for (let k = firstK; k <= lastK; k++) {
      const s = getAnimState(tc, k / fps - start);
      const key = [s.text, s.wordIdx, rnd(s.scale, 3), rnd(s.dx, 1), rnd(s.dy, 1), rnd(s.rot, 1), rnd(s.alpha), s.reveal, s.spacing].join('|');
      const prev = runs[runs.length - 1];
      if (prev && prev.key === key) prev.to = k;
      else runs.push({ key, s, from: k, to: k });
    }
    const an = st.align === 'left' ? 4 : (st.align === 'right' ? 6 : 5);
    const glow = st.glowColor;
    const shadow = !glow && tc.shadow ? String(tc.shadow) : '';
    const hardShadow = shadow.startsWith('4px') || shadow.startsWith('3px');
    const softShadow = shadow.includes('12px') || shadow.includes('14px');

    for (const r of runs) {
      const s = r.s;
      if (s.alpha <= 0.004 || s.reveal === 0) continue;
      const from = (r.from - 0.5) / fps;
      const to = (r.to + 0.5) / fps;
      const lines = s.wordIdx >= 0 ? [lay.words[s.wordIdx] || { t: s.text, w: 0 }] : lay.lines;
      const y0 = -((lines.length - 1) * st.lineStep) / 2;
      let left = s.reveal;
      const firsts = s.wordIdx >= 0 ? [s.wordIdx] : lineStarts(lines.map((l) => l.t));
      lines.forEach((ln, i) => {
        if (left === 0) return;
        let t = ln.t;
        let w = ln.w;
        if (left > 0) {
          t = t.slice(0, left);
          w = ln.t.length ? (ln.w * t.length) / ln.t.length : 0;
          left = Math.max(0, left - t.length);
        }
        if (!t) return;
        const ly = y0 + i * st.lineStep;
        if (st.bgColor) {
          const boxH = st.fontSize + 14;
          const bx = st.align === 'left' ? -14 : (st.align === 'right' ? -w - 14 : -w / 2 - 14);
          emit(0, from, to, boxTags(s, place(st, s, bx, ly - boxH / 2), st.bgColor), rectText(w + 28, boxH));
        }
        const pos = place(st, s, 0, ly + dy);
        const body = assEscape(t);
        // Canvas đổ bóng cho cả viền lẫn chữ nên quầng sáng có hai lớp
        if (glow) for (const [b, blur] of [[5, 18], [3, 11]]) emit(1, from, to, `${textTags(s, pos, an, { color: glow, stroke: glow, bord: st.strokeW + b, alpha: 0.7 })}\\blur${blur}`, body);
        if (hardShadow || softShadow) {
          const sp = { x: pos.x + (hardShadow ? 3 : 0), y: pos.y + (hardShadow ? 4 : 0) };
          emit(1, from, to, `${textTags(s, sp, an, { color: '#000000', stroke: '#000000' })}${softShadow ? '\\blur6' : ''}`, body);
        }
        if (st.meta.style === 'glitch') {
          emit(2, from, to, textTags(s, place(st, s, -3, ly + dy), an, { color: 'rgba(0,255,255,0.75)', bord: 0 }), body);
          emit(2, from, to, textTags(s, place(st, s, 3, ly + dy), an, { color: 'rgba(255,0,110,0.75)', bord: 0 }), body);
        }
        emit(3, from, to, textTags(s, pos, an), hot ? hotBody(t, firsts[i]) : body);
      });
    }
    return out;
  }

  // PlayRes bằng đúng khung xem trước nên mọi số px dùng lại nguyên vẹn, libass tự phóng ra độ phân giải xuất
  function buildCaptionAss(captions, opts = {}) {
    const w = Math.max(2, Math.round(Number(opts.previewWidth) || 540));
    const h = Math.max(2, Math.round(Number(opts.previewHeight) || 960));
    const fps = Math.max(1, Number(opts.fps) || 30);
    const events = (captions || [])
      .filter((c) => c && !c.disabled)
      .slice()
      .sort((a, b) => (Number(a.start) || 0) - (Number(b.start) || 0))
      .flatMap((c) => buildCaptionEvents(c, w, h, fps));
    return [
      '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${w}`, `PlayResY: ${h}`, 'WrapStyle: 2', 'ScaledBorderAndShadow: yes', '',
      '[V4+ Styles]',
      'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
      `Style: Cap,${FONTS.Anton.face},42,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,0,5,0,0,0,1`, '',
      '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
      ...events
    ].join('\n');
  }

  return { FONTS, fontInfo, resolveAnim, isKaraoke, karaokeColors, wrapWidthOf, displayTextOf, wordBox, getTimedWords, getAnimState, unitFxOf, drawUnits, paintHot, lineStarts, getStaticStyle, measureLayout, wrapKaraokeWords, parseColor, buildCaptionAss };
});
