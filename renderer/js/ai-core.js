/* FrameLab Studio - Phần tính toán cho AI: hỏi trước khi dựng, chi phí, gu của kênh, công thức, học video mẫu, đo tiếng. Không đụng giao diện */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabAiCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const r2 = (v) => Math.round(Number(v) * 100) / 100;
  const r3 = (v) => Math.round(Number(v) * 1000) / 1000;
  const plain = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  const end = (c) => c.start + c.duration;
  const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
  const mid = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

  // ===== HỎI TRƯỚC =====
  const ASK = [
    { key: 'noi', q: 'Đăng ở đâu?', options: ['TikTok, Reels (dọc)', 'YouTube (ngang)', 'Facebook (vuông)'], has: /tik ?tok|reels?|short|youtube|facebook|instagram|zalo|\bdoc\b|\bngang\b|vuong|\b\d{1,2}:\d{1,2}\b/ },
    { key: 'dai', q: 'Dài bao lâu?', options: ['15 giây', '30 giây', '60 giây'], has: /\d+\s*(s\b|giay|phut|p\b|')|ban ngan|nua phut|mot phut/ },
    { key: 'giong', q: 'Giọng điệu?', options: ['Trẻ trung', 'Chuyên nghiệp', 'Ấm áp, kể chuyện'], has: /tre trung|chuyen nghiep|vui|hai huoc|am ap|ke chuyen|dien anh|sang trong|nghiem tuc|giong dieu|phong cach|nhe nhang|soi dong|cute|manh me/ },
    { key: 'chu', q: 'Phụ đề, giọng đọc?', options: ['Phụ đề và giọng đọc', 'Chỉ phụ đề', 'Không cần'], has: /phu de|giong doc|\bdoc loi\b|thuyet minh|caption|khong chu|co chu|sub\b/ },
    { key: 'nhac', q: 'Nhạc nền?', options: ['Sôi động', 'Nhẹ nhàng', 'Không nhạc'], has: /nhac|bgm|music|khong tieng/ }
  ];
  const isBuild = (t) => /(^|\s)(dung|lam|tao|san xuat|edit|bien tap|ghep)\s+(cho\s+(toi|minh|em)\s+)?(ca\s+|tron\s+|mot\s+|1\s+|cac\s+|ban\s+)?(video|clip|phim|trailer|vlog|reels?|short|tvc|quang cao)/.test(plain(t).replace(/\s+/g, ' ').trim());
  // Chỉ hỏi khi thật sự dựng cả video và lời yêu cầu thiếu từ ba điều trở lên; điều nào gu của kênh đã rõ thì thôi
  function questions(text, known = {}) {
    if (!isBuild(text)) return [];
    const t = plain(text);
    const left = ASK.filter((a) => !a.has.test(t) && !known[a.key]);
    return left.length >= 3 ? left.slice(0, 3).map(({ key, q, options }) => ({ key, q, options })) : [];
  }
  const answers = (list, picks) => list.map((a) => (picks[a.key] ? `${a.q.replace('?', '')}: ${picks[a.key]}` : '')).filter(Boolean).join('. ');

  // ===== CHI PHÍ =====
  // prices: { "kling:video": 0.5 }; sổ: [{ t, p: nền tảng, k: loại, n: số lượt, c: tiền hoặc null }]
  const monthOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}`; };
  const priceOf = (prices, platform, kind) => { const v = (prices || {})[`${platform}:${kind}`]; return v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v); };
  function spent(ledger, now = Date.now()) {
    const rows = (ledger || []).filter((x) => x && monthOf(x.t) === monthOf(now));
    return { total: r2(rows.reduce((a, x) => a + (Number(x.c) || 0), 0)), runs: rows.reduce((a, x) => a + (x.n || 1), 0), unknown: rows.filter((x) => x.c === null || x.c === undefined).reduce((a, x) => a + (x.n || 1), 0) };
  }
  function costOf(cfg, platform, kind, n = 1, now = Date.now()) {
    const one = priceOf(cfg.prices, platform, kind);
    const cap = Number(cfg.cap) > 0 ? Number(cfg.cap) : null;
    const m = spent(cfg.ledger, now);
    const add = one === null ? null : r2(one * n);
    const over = cap !== null && (m.total >= cap || (add !== null && r2(m.total + add) > cap));
    return { one, n, add, cap, ...m, over };
  }
  const money = (v, cur = 'USD') => (v === null || v === undefined ? 'không rõ' : cur === 'VND' ? `${Math.round(v).toLocaleString('vi-VN')} đ` : `${r2(v).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} $`);
  const costLine = (c, cur) => `${money(c.add, cur)}${c.n > 1 ? ` (${c.n} lượt)` : ''}`;
  const monthLine = (c, cur) => `${money(c.total, cur)}${c.cap !== null ? ` / ${money(c.cap, cur)}` : ''}${c.unknown ? `, ${c.unknown} lượt không rõ giá` : ''}`;

  // ===== GU CỦA KÊNH =====
  const top = (map, n) => Object.entries(map || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
  const blend = (old, now, w) => (old === undefined || old === null ? r2(now) : r2(old * (1 - w) + now * w));
  function tally(old, list, keep) { const m = Object.fromEntries(Object.entries(old || {}).map(([k, v]) => [k, v * keep]).filter(([, v]) => v > 0.05)); const total = list.length || 1; list.forEach((k) => { if (k) m[k] = r3((m[k] || 0) + 1 / total); }); return m; }
  // Học từ một bản dựng đã được người dùng chấp nhận; bản mới nặng ký hơn bản cũ
  function learnTaste(ch, state) {
    const clips = (state.clips || []).filter((c) => !c.disabled);
    const text = clips.filter((c) => c.type === 'text' && String(c.text || '').trim());
    const v1 = clips.filter((c) => c.track === 'V1' && c.type !== 'adjustment').sort((a, b) => a.start - b.start);
    const song = clips.filter((c) => c.type === 'audio' && c.duration >= 5).sort((a, b) => b.duration - a.duration)[0];
    if (!text.length && !v1.length) return ch;
    const a = { ...(ch.auto || {}) };
    const w = a.n ? 0.35 : 1;
    const has = (v) => v && v !== 'none';
    if (text.length) {
      a.fonts = tally(a.fonts, text.map((c) => c.fontFamily), 0.7);
      a.colors = tally(a.colors, text.map((c) => String(c.color || '').toLowerCase()).filter((c) => /^#[0-9a-f]{6}$/.test(c)), 0.7);
      a.anims = tally(a.anims, text.map((c) => c.captionAnim).filter(has), 0.7);
      a.motions = tally(a.motions, text.map((c) => c.mg && c.mg.tpl).filter(has), 0.7);
      const sized = text.filter((c) => Number(c.fontSize) > 0);
      if (sized.length) a.size = blend(a.size, avg(sized.map((c) => Number(c.fontSize))), w);
      a.y = blend(a.y, mid(text.map((c) => (c.yPos === undefined ? 50 : Number(c.yPos)))), w);
      a.words = blend(a.words, avg(text.map((c) => String(c.text).trim().split(/\s+/).length)), w);
      a.stroke = blend(a.stroke, avg(text.map((c) => Number(c.strokeWidth) || 0)), w);
    }
    if (v1.length > 1) a.shot = blend(a.shot, avg(v1.map((c) => c.duration)), w);
    if (v1.length) {
      a.trans = tally(a.trans, v1.slice(1).map((c) => c.transition).filter(has), 0.7);
      a.filters = tally(a.filters, clips.map((c) => c.filterPreset).filter(has), 0.7);
      a.effects = tally(a.effects, clips.map((c) => c.effect).filter(has), 0.7);
      a.secs = blend(a.secs, Math.max(...clips.filter((c) => c.type !== 'adjustment').map(end)), w);
    }
    if (song) { a.songs = tally(a.songs, [song.name], 0.8); a.songDb = blend(a.songDb, Number(song.volumeDb) || 0, w); }
    a.ratio = (state.project && state.project.ratio) || a.ratio;
    a.n = (a.n || 0) + 1;
    return { ...ch, auto: a };
  }
  const split = (s) => String(s || '').split(/\n|;/).map((x) => x.trim()).filter(Boolean).slice(0, 12);
  // Bản gọn đưa cho AI: phần đặt tay đứng trước phần tự học
  function tasteOf(ch) {
    if (!ch) return null;
    const a = ch.auto || {};
    const s = ch.set || {};
    const out = { name: ch.name, fonts: s.font ? [s.font] : top(a.fonts, 2), colors: s.colors ? String(s.colors).split(/[\s,]+/).filter(Boolean) : top(a.colors, 3), captionAnim: s.anim || top(a.anims, 1)[0], fontSize: a.size ? Math.round(a.size) : undefined, yPos: a.y ? Math.round(a.y) : undefined, wordsPerCaption: a.words ? Math.round(a.words) : undefined, secondsPerShot: Number(s.shot) || a.shot || undefined, transitions: top(a.trans, 3), filters: top(a.filters, 2), effects: top(a.effects, 2), ratio: s.ratio || a.ratio, seconds: Number(s.secs) || (a.secs ? Math.round(a.secs) : undefined), tone: s.tone || undefined, music: s.music || top(a.songs, 2).join('; ') || undefined, musicDb: a.songDb === undefined ? undefined : Math.round(a.songDb), nen: split(s.dos), khongNen: split(s.donts), learntFrom: a.n || 0 };
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));
  }
  const knownBy = (ch) => { const t = tasteOf(ch); return t ? { noi: t.ratio, dai: t.seconds, giong: t.tone, chu: t.captionAnim || t.fonts, nhac: t.music } : {}; };

  // ===== XẾP TƯ LIỆU VÀO CÁC Ô THỜI GIAN: dùng chung cho công thức và video mẫu =====
  // media: [{ id, type, duration }]; best: { id: [[từ, đến]...] } là các đoạn đáng dùng nếu đã biết
  function fill(slots, media, best = {}) {
    if (!media.length) throw new Error('Cần ít nhất một ảnh hoặc video');
    const left = new Map(media.map((m) => [m.id, m.type === 'image' ? null : ((best[m.id] || []).filter(([a, b]) => b - a > 0.3).length ? best[m.id].map((x) => [...x]) : [[0, Number(m.duration) || 5]])]));
    const uses = new Map(media.map((m) => [m.id, 0]));
    let t = 0;
    return slots.map((s, i) => {
      const speed = Number(s.speed) || 1;
      const need = s.duration * speed;
      // Lần lượt từng tệp; tệp hết nguồn thì nhường tệp còn dài nhất
      const order = [...media].sort((a, b) => uses.get(a.id) - uses.get(b.id) || media.indexOf(a) - media.indexOf(b));
      const room = (m) => (m.type === 'image' ? Infinity : Math.max(0, ...left.get(m.id).map(([a, b]) => b - a)));
      const m = order.find((x) => room(x) >= need) || [...media].sort((a, b) => room(b) - room(a))[0];
      uses.set(m.id, uses.get(m.id) + 1);
      const out = { slot: i, mediaId: m.id, type: m.type, start: r3(t), duration: r3(s.duration), speed, trimStart: 0 };
      if (m.type !== 'image') {
        const parts = left.get(m.id);
        let k = parts.findIndex(([a, b]) => b - a >= need);
        if (k < 0) k = parts.reduce((p, x, j) => (x[1] - x[0] > parts[p][1] - parts[p][0] ? j : p), 0);
        const [a, b] = parts[k];
        if (b - a >= need) { out.trimStart = r3(a); parts[k][0] = a + need; } else {
          const dur = Number(m.duration) || need;
          out.trimStart = r3(Math.max(0, Math.min(a, dur - need)));
          if (dur < need) out.duration = r3(Math.max(0.3, dur / speed));
          left.set(m.id, [[0, dur]]);
        }
      }
      t += out.duration;
      return out;
    });
  }

  // ===== CÔNG THỨC =====
  const isSlot = (c) => c.track === 'V1' && ['video', 'image'].includes(c.type);
  const LOOK = ['effect', 'filterPreset', 'transition', 'adjust', 'keyframes', 'speedRamp', 'mask', 'crop', 'strength', 'stabilize', 'enhance', 'flipH', 'volumeDb', 'volume', 'opacity', 'rotation', 'lutPath', 'lutName', 'lutIntensity'];
  function recipeOf(state, name) {
    const clips = (state.clips || []).filter((c) => !c.disabled).sort((a, b) => a.start - b.start);
    const v = clips.filter(isSlot);
    if (!v.length) throw new Error('Cần có ít nhất một ảnh hoặc video trên V1');
    const total = Math.max(...v.map(end));
    const used = new Set(clips.filter((c) => !isSlot(c) && c.mediaId).map((c) => c.mediaId));
    const words = clips.filter((c) => c.type === 'text');
    const caption = words.find((c) => c.caption);
    const copy = (c) => JSON.parse(JSON.stringify(c));
    return {
      name: String(name || (state.project && state.project.name) || 'Công thức').slice(0, 60), at: Date.now(), ratio: state.project && state.project.ratio, secs: r2(total),
      slots: v.map((c) => ({ duration: r3(c.duration), speed: Number(c.speed) || 1, look: Object.fromEntries(LOOK.filter((k) => c[k] !== undefined).map((k) => [k, copy(c[k])])) })),
      // Phụ đề theo lời thì không mang sang vì lời mới sẽ khác, chỉ giữ kiểu
      others: clips.filter((c) => !isSlot(c) && !c.caption && !(c.type === 'audio' && /giọng|tts|voice|ghi âm|đọc/i.test(c.name || ''))).map(copy),
      captionStyle: caption ? Object.fromEntries(['fontFamily', 'fontSize', 'color', 'strokeWidth', 'strokeColor', 'bgColor', 'captionAnim', 'yPos', 'mg'].filter((k) => caption[k] !== undefined).map((k) => [k, copy(caption[k])])) : null,
      media: (state.mediaLibrary || []).filter((m) => used.has(m.id) && m.filePath).map(({ objectUrl, ...m }) => m)
    };
  }
  // Trả danh sách clip mới; không đủ tư liệu thì các ô vẫn đầy vì được dùng lại đoạn khác
  function useRecipe(r, media, texts = [], best = {}) {
    const placed = fill(r.slots, media, best);
    let n = 0;
    const total = placed.length ? end(placed[placed.length - 1]) : r.secs;
    const k = total / (r.secs || total);
    const others = r.others.map((c) => {
      const x = JSON.parse(JSON.stringify(c));
      x.start = r3(c.start * k);
      if (c.type === 'audio' || c.type === 'text' || c.type === 'adjustment') x.duration = r3(c.duration * k);
      if (c.type === 'text' && texts[n] !== undefined) { x.text = String(texts[n]); x.name = x.text.slice(0, 26); delete x.words; delete x.hot; }
      if (c.type === 'text') n += 1;
      return x;
    });
    return { placed: placed.map((p) => ({ ...p, look: r.slots[p.slot].look })), others, total: r3(total) };
  }

  // ===== HỌC VIDEO MẪU =====
  const shotsOf = (cuts, from, to) => { const t = [from, ...cuts.filter((c) => c > from + 0.15 && c < to - 0.15), to]; return t.slice(1).map((x, i) => r2(x - t[i])); };
  // Mức phóng giữa hai khung xám cùng cỡ: thử các tỉ lệ rồi lấy chỗ khớp nhất; trả 1 khi không rõ
  function zoomOf(a, b, w, h) {
    const cost = (k) => { let s = 0; let n = 0; for (let y = Math.floor(h * 0.2); y < h * 0.8; y += 1) for (let x = Math.floor(w * 0.2); x < w * 0.8; x += 1) { const u = Math.round((x - w / 2) / k + w / 2); const v = Math.round((y - h / 2) / k + h / 2); if (u < 0 || v < 0 || u >= w || v >= h) continue; s += Math.abs(a[v * w + u] - b[y * w + x]); n += 1; } return n ? s / n : 999; };
    const flat = cost(1);
    let best = [1, flat];
    for (let k = 0.8; k <= 1.301; k += 0.025) { const c = cost(k); if (c < best[1]) best = [k, c]; }
    return best[1] < flat * 0.75 && flat > 2 && best[1] < 24 ? r2(best[0]) : 1;
  }
  // Dải chữ: hàng có nhiều cạnh gắt lặp lại ở cùng chỗ qua nhiều khung. Ước lượng, AI nhìn ảnh sẽ chuẩn hơn
  function textBand(frames, w, h) {
    if (frames.length < 3) return null;
    const rows = frames.map((f) => { const r = new Float32Array(h); for (let y = 0; y < h; y++) { let n = 0; for (let x = 1; x < w; x++) if (Math.abs(f[y * w + x] - f[y * w + x - 1]) > 70) n += 1; r[y] = n / w; } return r; });
    const share = new Float32Array(h);
    rows.forEach((r) => { const m = mid([...r]); for (let y = 0; y < h; y++) if (r[y] > 0.1 && r[y] > m * 2.2) share[y] += 1 / rows.length; });
    let best = null;
    const win = Math.max(2, Math.round(h * 0.05));
    for (let y = 0; y + win <= h; y++) { let s = 0; for (let i = 0; i < win; i++) s += share[y + i]; s /= win; if (!best || s > best[1]) best = [y + win / 2, s]; }
    return best && best[1] >= 0.3 ? { y: Math.round((best[0] / h) * 100), share: r2(best[1]) } : null;
  }
  function planOf(x) {
    const shots = shotsOf(x.cuts || [], x.from || 0, x.to);
    const secs = x.to - (x.from || 0);
    const edges = shots.slice(0, -1).reduce((l, d) => [...l, (l[l.length - 1] || 0) + d], []);
    const beats = (x.beats || []).map((b) => b - (x.from || 0));
    const hit = beats.length > 2 && edges.length ? edges.filter((t) => beats.some((b) => Math.abs(b - t) <= 0.12)).length / edges.length : null;
    return { secs: r2(secs), ratio: x.ratio, shots, average: r2(avg(shots)), shortest: Math.min(...shots), longest: Math.max(...shots), cutsPerMinute: Math.round(((shots.length - 1) / Math.max(1, secs)) * 60), cutsOnBeat: hit === null ? undefined : r2(hit), bpm: x.bpm || undefined, zooms: shots.map((_, i) => (x.zooms || [])[i] || 1), captions: x.band || null, sound: x.sound || undefined, palette: x.palette || undefined, note: x.note || undefined };
  }
  // Áp nhịp của mẫu cho tư liệu của người dùng
  function usePlan(plan, media, best = {}) {
    const shots = (Array.isArray(plan.shots) ? plan.shots : []).map(Number).filter((d) => d >= 0.15 && d <= 120).slice(0, 300);
    if (!shots.length) throw new Error('Kế hoạch không có shots');
    return fill(shots.map((d) => ({ duration: Math.max(0.3, d) })), media, best).map((p) => { const z = Math.max(0.7, Math.min(1.4, Number((plan.zooms || [])[p.slot]) || 1)); return { ...p, zoom: z }; });
  }

  // ===== ĐO TIẾNG TRÊN DÒNG THỜI GIAN: chỗ nhạc đè lời =====
  // Mỗi nguồn: { start, duration, db: [mức dB từng nửa giây tính từ đầu clip] }
  function overlap(voices, songs, need = 8) {
    const at = (list, t) => Math.max(-90, ...list.filter((c) => t >= c.start && t < end(c)).map((c) => { const v = c.db[Math.floor((t - c.start) * 2)]; return v === undefined ? -90 : v; }));
    const total = Math.max(0, ...voices.map(end));
    const out = [];
    for (let t = 0.25; t < total; t += 0.5) {
      const [v, m] = [at(voices, t), at(songs, t)];
      if (v < -42 || m < v - need) continue;
      const last = out[out.length - 1];
      if (last && t - last.to < 1.1) { last.to = r2(t + 0.25); last.gap = Math.min(last.gap, Math.round(v - m)); } else out.push({ from: r2(t - 0.25), to: r2(t + 0.25), gap: Math.round(v - m) });
    }
    return out.filter((x) => x.to - x.from >= 1).slice(0, 20);
  }
  function soundWords(s) {
    if (!s || s.silent) return 'Không có tiếng';
    const out = [`Độ to chung ${s.lufs === null ? 'không đo được' : `${s.lufs} LUFS`}${s.peak === null || s.peak === undefined ? '' : `, đỉnh ${s.peak} dBFS`}`];
    if (s.lufs !== null && s.lufs < -20) out.push('hơi nhỏ, mạng xã hội thường quanh -14'); else if (s.lufs !== null && s.lufs > -9) out.push('quá to');
    if (s.clips && s.clips.length) out.push(`vỡ tiếng ở ${s.clips.slice(0, 6).map((t) => `${t}s`).join(', ')}`);
    if (s.silences && s.silences.length) out.push(`${s.silences.length} khoảng lặng: ${s.silences.slice(0, 6).map(([a, b]) => `${a}-${b}s`).join(', ')}`);
    if (s.over && s.over.length) out.push(`nhạc dễ đè lời ở ${s.over.slice(0, 5).map((x) => `${x.from}-${x.to}s`).join(', ')}`);
    return out.join('; ');
  }
  const thin = (line, most = 120) => { if (line.length <= most) return line; const k = Math.ceil(line.length / most); return Array.from({ length: Math.ceil(line.length / k) }, (_, i) => { const l = line.slice(i * k, i * k + k); return [l[0][0], Math.round(avg(l.map((x) => x[1])))]; }); };

  // ===== NHÂN VẬT, SẢN PHẨM =====
  // Tìm tên được nhắc trong mô tả: @Tên hoặc đúng nguyên tên
  function castIn(prompt, cast) {
    let p = ` ${plain(prompt).replace(/[^a-z0-9@]+/g, ' ')} `;
    const hit = new Set();
    // Tên dài xét trước để "Lan" không ăn vào "Lan Anh"
    [...(cast || [])].sort((a, b) => String(b.name).length - String(a.name).length).forEach((c) => {
      const n = plain(c.name).replace(/[^a-z0-9]+/g, ' ').trim();
      const k = n && (p.includes(`@${n} `) ? `@${n} ` : n.length > 2 && p.includes(` ${n} `) ? ` ${n} ` : '');
      if (k) { hit.add(c); p = p.split(k).join(' | '); }
    });
    return (cast || []).filter((c) => hit.has(c));
  }
  const castPrompt = (prompt, list) => (list.length ? `${String(prompt).replace(/@(?=[\p{L}\p{N}])/gu, '')}\n${list.map((c) => `${c.name}: ${c.desc || 'như ảnh mẫu'}. Giữ đúng ngoại hình này trong mọi cảnh.`).join('\n')}` : String(prompt));

  return { ASK, isBuild, questions, answers, priceOf, spent, costOf, money, costLine, monthLine, learnTaste, tasteOf, knownBy, fill, recipeOf, useRecipe, shotsOf, zoomOf, textBand, planOf, usePlan, overlap, soundWords, thin, castIn, castPrompt, plain };
});
