/* FrameLab Studio - Motion Graphics cho chữ: mỗi mẫu là một hàm vẽ theo thời gian, dùng chung cho xem trước và xuất video */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./caption-ass'));
  else root.FrameLabMotion = factory(root.FrameLabCaptionAss);
})(typeof self !== 'undefined' ? self : this, function (CaptionAss) {
  // Đổi cách vẽ thì tăng số này để không dùng lại tệp đã dựng trước đó
  const RENDER_VERSION = 2;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const easeOut = (p) => 1 - Math.pow(1 - clamp01(p), 3);
  const spaces = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const wordsOf = (s) => spaces(s).split(' ').filter(Boolean);
  const plain = (s) => wordsOf(s).join(' ').normalize('NFC').toLocaleLowerCase('vi').replace(/[^\p{L}\p{N} ]/gu, '').replace(/ +/g, ' ').trim();

  const rgb = (css) => { const c = CaptionAss.parseColor(css); return [c.r, c.g, c.b]; };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`;
  const luma = (c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;

  // Chia hai dòng cân nhau nhất, không tách từ
  function balance(words) {
    if (words.length < 2 || words.join(' ').length <= 7) return [words.join(' ')];
    let best = 1;
    let diff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
      if (d < diff) { diff = d; best = i; }
    }
    return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
  }

  // Cách sắp chữ khi chưa có AI: đầu câu làm chữ lớn, phần còn lại làm dòng phụ
  function localLayout(text) {
    const manual = String(text || '').split(/\r?\n/).map(spaces).filter(Boolean);
    const w = wordsOf(text);
    if (manual.length > 1 && manual.length <= 3 && w.length <= 8) return { lines: manual, sub: '' };
    if (w.length <= 4) return { lines: balance(w), sub: '' };
    const big = Math.min(4, Math.max(2, Math.round(w.length * 0.45)));
    return { lines: balance(w.slice(0, big)), sub: w.slice(big).join(' ') };
  }

  // Bố cục do AI hoặc người dùng đặt chỉ còn giá trị khi nội dung chữ chưa bị sửa
  function layoutOf(clip) {
    const mg = clip.mg || {};
    const lines = (Array.isArray(mg.lines) ? mg.lines : []).map(spaces).filter(Boolean).slice(0, 3);
    // Đang xóa trắng chữ chính để gõ lại thì vẫn giữ dòng phụ
    if (mg.src === clip.text && (lines.length || !spaces(clip.text))) return { lines: lines.length ? lines : [''], sub: spaces(mg.sub) };
    return localLayout(clip.text);
  }

  // Chữ chính nằm ở clip.text. Dòng phụ hoặc là phần sau của câu (chú thích, câu dài), hoặc là chữ viết thêm chỉ lưu trong mg.sub
  const isGroup = (mg) => Boolean((get(mg && mg.tpl) || {}).group);
  const subInText = (clip, l) => Boolean(l.sub) && plain(`${l.lines.join(' ')} ${l.sub}`) === plain(clip.text);
  const hasOwnSub = (clip) => { const l = layoutOf(clip); return Boolean(l.sub) && !subInText(clip, l); };
  function splitLines(text) {
    const rows = String(text || '').split(/\r?\n/).map(spaces).filter(Boolean);
    if (rows.length > 1) return rows.length > 3 ? [rows[0], rows[1], rows.slice(2).join(' ')] : rows;
    const w = wordsOf(text);
    if (w.length < 5 || w.join(' ').length <= 24) return balance(w);
    const n = Math.ceil(w.length / 3);
    return [w.slice(0, n), w.slice(n, n * 2), w.slice(n * 2)].map((x) => x.join(' ')).filter(Boolean);
  }
  // Sửa chữ chính ở bất kỳ ô nào: dòng phụ viết thêm được giữ nguyên
  function setText(clip, text) {
    if (isMotion(clip)) {
      const l = layoutOf(clip);
      if (isGroup(clip.mg)) clip.mg = { ...clip.mg, src: '' };
      else clip.mg = { ...clip.mg, src: text, ...(hasOwnSub(clip) ? { lines: splitLines(text), sub: l.sub } : localLayout(text)) };
    }
    clip.text = text;
  }
  // Sửa từng dòng của mẫu: clip.text đổi theo để mọi ô nhập và dòng thời gian cùng một nội dung
  function setLayout(clip, lines, sub) {
    const joined = subInText(clip, layoutOf(clip));
    clip.text = joined ? [...lines, spaces(sub)].filter(Boolean).join(' ') : lines.join('\n');
    clip.mg = { ...clip.mg, src: clip.text, lines, sub: spaces(sub) };
  }
  // Dự án lưu từ bản trước có thể còn chữ cũ trong clip.text; trả về true nếu vừa sửa
  function heal(clip) {
    if (!isMotion(clip) || isGroup(clip.mg)) return false;
    const l = layoutOf(clip);
    if (!plain(l.lines.join(' ')) || `${plain(clip.text)} `.startsWith(`${plain(l.lines.join(' '))} `)) return false;
    clip.text = l.lines.join('\n');
    clip.mg = { ...clip.mg, src: clip.text };
    return true;
  }

  // strict: chú thích phải giữ đúng từng từ và đúng thứ tự vì đang khớp lời nói
  function checkLayout(text, layout, strict) {
    const lines = (Array.isArray(layout && layout.lines) ? layout.lines : []).map(spaces).filter(Boolean);
    const sub = spaces(layout && layout.sub);
    if (!lines.length || lines.length > 3 || lines.join(' ').length > 40 || sub.length > 90) return null;
    const all = plain(`${lines.join(' ')} ${sub}`);
    if (strict ? all !== plain(text) : !`${all} `.startsWith(`${plain(text)} `)) return null;
    return { lines, sub };
  }

  function buildAiPrompt(items) {
    return {
      systemPrompt: `Bạn sắp chữ cho mẫu motion graphics: 1-3 dòng chữ lớn in hoa ("lines", mỗi dòng 1-3 từ, tổng tối đa 5 từ) và một dòng phụ nhỏ nằm dưới ("sub", có thể để trống).
Quy tắc:
- strict=true là lời thoại: ghép lines rồi tới sub phải đúng y nguyên các từ gốc, đúng thứ tự, không thêm bớt. Chọn điểm tách tự nhiên theo nghĩa, không tách rời từ ghép.
- strict=false là tiêu đề: lines giữ nguyên lời gốc, sub được viết thêm tối đa 6 từ cho hợp ý, hoặc để trống.
Chỉ trả về JSON: [{"i":0,"lines":["..."],"sub":"..."}]`,
      prompt: JSON.stringify(items.map((x, i) => ({ i, text: x.text, strict: x.strict })))
    };
  }

  function parseAiReply(reply, items) {
    const m = String(reply || '').match(/\[[\s\S]*\]/);
    if (!m) return [];
    let list;
    try { list = JSON.parse(m[0]); } catch (_) { return []; }
    return items.map((x, i) => {
      const hit = Array.isArray(list) ? list.find((r) => r && Number(r.i) === i) : null;
      return hit ? checkLayout(x.text, hit, x.strict) : null;
    });
  }

  // ===== MẪU 1: chữ rơi, bóng đổ dài, dòng phụ dạng viên thuốc =====
  const TILT = [30, 26, -22, 32, -28, 24];

  function planDropShadow(ctx, clip, W, H, face) {
    const M = Math.min(W, H);
    const { lines, sub } = layoutOf(clip);
    const caps = lines.map((l) => l.normalize('NFC').toLocaleUpperCase('vi'));
    const setFont = (px) => { ctx.font = `400 ${px}px '${face}', sans-serif`; };
    const maxW = CaptionAss.wrapWidthOf(clip, W) * 0.88;
    setFont(100);
    const widest = Math.max(1, ...caps.map((l) => ctx.measureText(l).width));
    const size = Math.min((maxW / widest) * 100, M * 0.185) * ((Number(clip.fontSize) || 36) / 36);
    setFont(size);
    const capH = ctx.measureText('H').actualBoundingBoxAscent;
    const step = size * 1.36;
    let subSize = sub ? Math.max(size * 0.235, M * 0.036) : 0;
    let subW = 0;
    const subLines = [];
    if (sub) {
      setFont(subSize);
      const limit = W * 0.82;
      // Dòng phụ dài thì xuống hàng đều nhau, chỉ co chữ khi vẫn không đủ chỗ
      const words = sub.split(' ');
      const rows = Math.min(3, words.length, Math.ceil(ctx.measureText(sub).width / limit));
      const goal = ctx.measureText(sub).width / rows;
      words.forEach((w) => {
        const last = subLines[subLines.length - 1];
        const joined = last ? `${last} ${w}` : w;
        if (last && (subLines.length === rows || ctx.measureText(joined).width - ctx.measureText(w).width / 2 <= goal)) subLines[subLines.length - 1] = joined;
        else subLines.push(w);
      });
      subW = Math.max(...subLines.map((x) => ctx.measureText(x).width));
      if (subW > limit) { subSize *= limit / subW; subW = limit; }
    }
    const pillH = subSize * (1.5 + Math.max(0, subLines.length - 1) * 1.22);
    const pillGap = size * 0.42;
    const total = size * 0.28 + capH + (caps.length - 1) * step + (sub ? pillGap + pillH : 0);
    const top = -total / 2 + size * 0.28 + capH;
    setFont(size);
    const glyphs = [];
    caps.forEach((line, li) => {
      const x0 = -ctx.measureText(line).width / 2;
      const chars = Array.from(line);
      chars.forEach((ch, ci) => {
        if (ch === ' ') return;
        const w = ctx.measureText(ch).width;
        glyphs.push({ ch, w, x: x0 + ctx.measureText(chars.slice(0, ci + 1).join('')).width - w / 2, y: top + li * step, li });
      });
    });
    const dur = Math.max(0.3, Number(clip.duration) || 1);
    // Chữ ngắn thì nhịp thưa như mẫu, chữ dài thì dồn lại để kịp đọc
    const gap = Math.min(0.062, (Math.min(0.75, dur * 0.3)) / Math.max(1, glyphs.length));
    glyphs.forEach((g, i) => { g.at = 0.02 + i * gap; g.tilt = TILT[i % TILT.length]; });
    const lettersDone = 0.02 + glyphs.length * gap + 0.42;
    let subAt = Math.min(lettersDone + 0.12, dur * 0.5);
    if (clip.caption && sub) {
      // Dòng phụ bật ra đúng lúc lời nói tới từ đầu tiên của nó
      const n = wordsOf(lines.join(' ')).length;
      const spoken = CaptionAss.getTimedWords(clip)[n];
      if (spoken) subAt = Math.max(glyphs.length * gap * 0.6, Math.min(dur * 0.7, spoken.start - clip.start));
    }
    const outLen = Math.min(0.22, dur * 0.12);
    const shineLen = 0.7;
    const inEnd = Math.max(lettersDone + 0.5, sub ? subAt + 0.6 : 0);
    const shineAt = dur - outLen - inEnd > shineLen + 0.5 ? inEnd + 0.3 : -1;
    return { M, size, capH, glyphs, sub, subLines, subSize, subW, pillH, pillY: top + (caps.length - 1) * step + pillGap + pillH / 2, subAt, dur, outAt: dur - outLen, outLen, inEnd, shineAt, shineLen, face, total, width: Math.max(widest * size / 100, sub ? subW + subSize * 1.5 : 0) };
  }

  // Trạng thái một chữ cái sau khi bắt đầu rơi được tau giây
  function letterState(g, tau, size) {
    const p = easeOut(tau / 0.26);
    return {
      alpha: clamp01(tau / 0.1),
      tint: 1 - clamp01((tau - 0.05) / 0.13),
      dx: -(1 - p) * size * 0.2,
      dy: -(1 - p) * size * 0.34,
      rot: g.tilt * Math.exp(-6.2 * tau) * Math.cos(9.5 * tau),
      sx: 0.72 + 0.28 * p,
      fast: 1 - clamp01(tau / 0.22)
    };
  }

  function drawDropShadow(ctx, clip, t, pl) {
    const { size, glyphs } = pl;
    const white = rgb(clip.color || '#ffffff');
    const accent = rgb((clip.mg && clip.mg.accent) || '#ff7f1a');
    const shade = luma(white) > 0.5 ? mix(white, [118, 128, 150], 0.2) : mix(white, [255, 255, 255], 0.14);
    const shadow = [14, 22, 34];
    const out = clamp01((t - pl.outAt) / pl.outLen);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.font = `400 ${size}px '${pl.face}', sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.045;
    const base = ctx.globalAlpha * (1 - out * out);
    const states = glyphs.map((g, i) => {
      const s = letterState(g, t - g.at, size);
      if (out > 0) { s.rot += Math.sin(out * 2.6) * (glyphs.length - i) / glyphs.length * 9; s.dy -= out * size * 0.05; }
      return s;
    });
    // Bóng đổ nằm sát chân chữ, vẽ trước để chữ dòng dưới luôn đè lên bóng dòng trên
    glyphs.forEach((g, i) => {
      if (t < g.at) return;
      const s = states[i];
      ctx.save();
      ctx.translate(g.x + s.dx, g.y);
      ctx.transform(1, 0, -0.89, -0.34, 0, 0);
      ctx.translate(0, s.dy);
      ctx.rotate((s.rot * Math.PI) / 180);
      ctx.scale(s.sx, 1);
      ctx.globalAlpha = base * s.alpha * 0.34;
      ctx.fillStyle = css(shadow);
      ctx.fillText(g.ch, 0, 0);
      ctx.restore();
    });
    glyphs.forEach((g, i) => {
      if (t < g.at) return;
      const now = states[i];
      const shine = pl.shineAt >= 0 ? Math.exp(-Math.pow((g.x / (pl.width / 2) - (((t - pl.shineAt) / pl.shineLen) * 3 - 1.5)) / 0.28, 2)) : 0;
      // Lấy vài mẫu lùi về trước để tạo nhòe chuyển động lúc chữ còn bay
      const blur = now.fast > 0.02 ? [0.034, 0.022, 0.011, 0] : [0];
      blur.forEach((back, k) => {
        const s = back ? letterState(g, Math.max(0, t - g.at - back), size) : now;
        ctx.save();
        ctx.translate(g.x + s.dx, g.y + s.dy);
        ctx.rotate((s.rot * Math.PI) / 180);
        ctx.scale(s.sx, 1);
        ctx.globalAlpha = base * now.alpha * (blur.length === 1 ? 1 : [0.16, 0.24, 0.36, 0.86][k]);
        const top = mix(white, accent, s.tint * 0.62);
        const low = mix(mix(shade, accent, s.tint * 0.62), [255, 255, 255], luma(white) > 0.5 ? shine : shine * 0.4);
        const grad = ctx.createLinearGradient(0, -pl.capH, 0, 0);
        grad.addColorStop(0, css(top));
        grad.addColorStop(0.35, css(top));
        grad.addColorStop(1, css(low));
        if (!back) { ctx.shadowColor = css(shadow, 0.42); ctx.shadowBlur = pl.blur; }
        ctx.fillStyle = grad;
        ctx.strokeStyle = grad;
        // Viền cùng màu cho nét dày như chữ siêu đậm; bóng chỉ đổ từ lớp viền
        ctx.strokeText(g.ch, 0, 0);
        ctx.shadowColor = 'transparent';
        ctx.fillText(g.ch, 0, 0);
        ctx.restore();
      });
    });
    if (pl.sub && t >= pl.subAt) {
      const tau = t - pl.subAt;
      const pop = 1 - Math.exp(-9 * tau) * Math.cos(13 * tau);
      const k = Math.max(0.02, pop) * (1 - out * 0.32);
      ctx.save();
      ctx.translate(0, pl.pillY);
      ctx.scale(k, k);
      ctx.globalAlpha = base * clamp01(tau / 0.07);
      const w = pl.subW + pl.subSize * 1.17;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -pl.pillH / 2, w, pl.pillH, pl.subSize * 0.75);
      ctx.shadowColor = css(shadow, 0.4);
      ctx.shadowBlur = pl.blur * 0.8;
      ctx.fillStyle = css(accent);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.font = `400 ${pl.subSize}px '${pl.face}', sans-serif`;
      const m = ctx.measureText('H');
      ctx.fillStyle = luma(accent) > 0.45 ? '#14161a' : '#ffffff';
      pl.subLines.forEach((x, i) => ctx.fillText(x, 0, m.actualBoundingBoxAscent / 2 + (i - (pl.subLines.length - 1) / 2) * pl.subSize * 1.22));
      ctx.restore();
    }
    ctx.restore();
  }

  const TEMPLATES = [
    { id: 'drop_shadow', name: 'Chữ rơi bóng đổ', font: 'Be Vietnam Pro', accent: '#ff7f1a', demo: { text: 'Khởi đầu mới', sub: 'Bắt đầu từ hôm nay', duration: 3.8 }, plan: planDropShadow, draw: drawDropShadow }
  ];
  const get = (id) => TEMPLATES.find((x) => x.id === id) || null;
  const isMotion = (clip) => Boolean(clip && clip.mg && get(clip.mg.tpl));

  // Mọi phông một clip cần tới: phông người dùng chọn, phông phụ và phông riêng của mẫu
  function fontsOf(clip) {
    const tpl = isMotion(clip) ? get(clip.mg.tpl) : null;
    return [clip.fontFamily, ...(tpl ? [tpl.font2 ? clip.mg.font2 || tpl.font2 : '', ...(tpl.fonts || [])] : [])].filter(Boolean);
  }
  const GROUPS = ['Cảnh đồ họa', 'Chữ phối', 'Chữ động'];
  const groupOf = (tpl) => tpl.group || 'Chữ động';

  function create(id, clip) {
    const tpl = get(id);
    if (!tpl) return null;
    // Đổi sang mẫu khác thì giữ cách chia dòng và dòng phụ đang có
    let lay = isMotion(clip) ? layoutOf(clip) : localLayout(clip.text);
    const rows = String(clip.text || '').split(/\r?\n/).map(spaces).filter(Boolean);
    if (isMotion(clip) && isGroup(clip.mg) && !tpl.group && rows.length > 1) lay = { lines: splitLines(rows[0]), sub: rows.slice(1).join(' ') };
    return { tpl: id, src: clip.text, ...lay, accent: (clip.mg && clip.mg.accent) || tpl.accent };
  }

  // Vẽ clip tại thời điểm t (giây tính từ đầu clip). W, H là hệ tọa độ khung xem trước; k là tỷ lệ phóng khi xuất
  function draw(ctx, clip, t, W, H, k = 1) {
    const tpl = get(clip.mg.tpl);
    const st = CaptionAss.getStaticStyle(clip, W, H);
    ctx.save();
    const pl = tpl.plan(ctx, clip, W, H, CaptionAss.fontInfo(clip.fontFamily).face);
    // Độ nhòe của bóng không theo phép phóng của canvas nên phải nhân tay
    pl.blur = pl.size * 0.1 * st.baseScale * k;
    ctx.globalAlpha = st.opacity;
    ctx.translate(W / 2 + (Number(clip.posX) || 0), st.y);
    ctx.rotate((st.rotation * Math.PI) / 180);
    ctx.scale(st.baseScale, st.baseScale);
    tpl.draw(ctx, clip, Math.max(0, Math.min(pl.dur, t)), pl);
    ctx.restore();
    return { cx: W / 2 + (Number(clip.posX) || 0), cy: st.y, w: (pl.width + 24) * st.baseScale, h: (pl.total + 20) * st.baseScale, rotDeg: st.rotation, plan: pl };
  }

  // Khung đứng yên trùng khung trước thì không cần vẽ lại khi xuất
  function isStill(pl, t) {
    return t > pl.inEnd && t < pl.outAt && !(pl.shineAt >= 0 && t > pl.shineAt - 0.25 && t < pl.shineAt + pl.shineLen + 0.25);
  }

  return { RENDER_VERSION, TEMPLATES, GROUPS, groupOf, fontsOf, get, isMotion, create, setText, setLayout, hasOwnSub, heal, layoutOf, localLayout, checkLayout, buildAiPrompt, parseAiReply, draw, isStill };
});
