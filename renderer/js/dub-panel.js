/* FrameLab Studio - Lồng tiếng: dịch, đọc lại bằng giọng khác, giữ nhạc nền. Kèm công cụ đọc lời cho AI Agent */
(function (root) {
  const Tools = root.FrameLabTools;
  const Studio = root.FrameLabStudio;
  const Voice = root.FrameLabVoice;
  const K = Tools.kit;
  const { seg, rng, txt, say, check, esc } = K;
  const C = () => Tools.context();
  const endOf = (c) => c.start + c.duration;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const sel = (key, label, list, def, more = {}) => ({ t: 'sel', key, label, list, def, ...more });
  const KIND = () => sel('kind', 'Kiểu đọc', Voice.KINDS.map((x) => [x.id, x.name]), 'thuong');

  // Giọng đọc được thứ tiếng đang chọn
  function voicesOf(lang) {
    const own = ['', 'vi', 'en'].includes(lang) ? C().ownVoices().map((x) => [`mimvox:${x.id}`, x.name]) : [];
    const L = Voice.langOf(lang || 'vi');
    const free = [...L.voices.map(([id, n]) => [`free:${id}`, `${n} · Edge`]), [`free:gtts-${L.id}`, 'Google']];
    return [...own, ...free, ...(C().aiReady('tts') ? C().apiVoices().map((x) => [`api:${x.id}`, `${x.label} · API`]) : [])];
  }
  const fix = (v, lang) => { const l = voicesOf(lang); return l.some(([id]) => id === v) ? v : l[0][0]; };
  const voiceField = {
    t: 'own', key: 'voice', def: '', agent: 'mã giọng, ví dụ free:en-US-AriaNeural, free:vi-VN-NamMinhNeural, mimvox:<mã>; bỏ trống thì app chọn',
    html(v) { v.voice = fix(v.voice, v.lang); return `<div class="tool-field"><label>Giọng</label><select class="select-input" data-dub-voice>${voicesOf(v.lang).map(([id, n]) => `<option value="${esc(id)}" ${id === v.voice ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`; },
    bind(el, v) { el.querySelector('select').addEventListener('change', (e) => { v.voice = e.target.value; }); }
  };

  const sounding = (c) => ['video', 'audio'].includes(c.type) && !c.disabled && c.hasAudio !== false && c.filePath && (c.volumeDb ?? 0) > -50;
  function targets() {
    const c = C().selected();
    if (c && sounding(c)) return [c];
    const main = C().state.clips.filter((x) => x.track === 'V1' && sounding(x)).sort((a, b) => a.start - b.start);
    if (!main.length) throw new Error('Chọn clip có lời nói cần lồng tiếng');
    return main;
  }
  async function linesOf(list) {
    const caps = K.captions().filter((t) => list.some((c) => t.start < endOf(c) - 0.05 && endOf(t) > c.start + 0.05));
    if (caps.length) return Voice.sentences(caps);
    const out = [];
    for (const [i, c] of list.entries()) {
      say(`AI nghe lời ${i + 1}/${list.length}`, null);
      const a = await C().api.extractAudio({ inputPath: c.filePath, startSec: Number(c.trimStart) || 0, durationSec: K.sourceDur(c) });
      check();
      const r = await C().callAi('stt', (cfg) => C().api.transcribeAudio({ ...cfg, audioPath: a.audioPath, language: 'auto' }));
      check();
      const k = Number(c.speed) || 1;
      (r.segments || []).forEach((s) => { const start = c.start + s.start / k; if (start < endOf(c)) out.push({ start, duration: Math.min(s.duration / k, endOf(c) - start), text: s.text }); });
    }
    return Voice.sentences(out.sort((a, b) => a.start - b.start));
  }
  async function translate(lines, lang) {
    const L = Voice.langOf(lang);
    const out = [];
    for (let i = 0; i < lines.length; i += 40) {
      const part = lines.slice(i, i + 40);
      say('AI đang dịch', i / lines.length);
      const ask = `Translate these spoken lines of one video into natural spoken ${L.en} for dubbing. Keep names, brands and numbers exact. Each line has a maximum length in characters, shorten the wording to fit instead of dropping the meaning. Return a JSON array of exactly ${part.length} strings in the same order.\n${part.map((x, n) => `${n + 1}. (max ${Math.max(8, Math.round(x.room * L.cps * 1.2))}) ${x.text}`).join('\n')}`;
      let got = null;
      for (let t = 0; t < 2 && !got; t++) { const r = await K.askAi(ask).catch((err) => { if (t) throw err; return null; }); check(); if (Array.isArray(r) && r.length === part.length && r.every((x) => String(x || '').trim())) got = r.map((x) => String(x).trim()); }
      if (!got) throw new Error('AI dịch chưa đủ câu, thử lại');
      out.push(...got);
    }
    return out;
  }

  Tools.add([{ id: 'long-tieng', g: 9, name: 'Lồng tiếng', fresh: true, opts: [
    sel('lang', 'Đọc bằng', [...Voice.LANGS.map((x) => [x.id, x.name]), ['', 'Giữ nguyên lời, chỉ đổi giọng']], 'en', { redo: true }),
    voiceField,
    KIND(),
    seg('bg', 'Tiếng gốc', [['nhac', 'Giữ nhạc, bỏ giọng'], ['nho', 'Nhỏ lại'], ['tat', 'Tắt']]),
    seg('subs', 'Phụ đề', [['', 'Không đổi'], ['thay', 'Thay bằng lời mới'], ['them', 'Thêm dòng dịch']])
  ], go: 'Lồng tiếng', async run(v) {
    const list = targets();
    const total = Math.max(...list.map(endOf));
    const lines = Voice.fitLines(await linesOf(list), total);
    if (!lines.length) throw new Error('Không nghe thấy lời nói nào');
    const voice = fix(v.voice, v.lang);
    const texts = v.lang ? await translate(lines, v.lang) : lines.map((x) => x.text);
    const read = [];
    let bad = '';
    for (const [i, x] of lines.entries()) {
      check();
      say(`Đọc câu ${i + 1}/${lines.length}`, (i / lines.length) * (v.bg === 'nhac' ? 0.6 : 1));
      try { read.push({ ...x, text: texts[i], item: await C().speak(voice, texts[i], { kind: v.kind, fit: x.room, most: 1.5 }) }); } catch (err) { bad = err.message; if (!read.length || /mạng|network|ENOTFOUND|ECONN|hạn mức/i.test(bad)) break; }
    }
    if (!read.length) throw new Error(bad || 'Chưa đọc được câu nào');
    // Chưa đọc đủ thì không thay tiếng gốc, tránh video mất lời giữa chừng
    if (read.length < lines.length) throw new Error(`Mới đọc được ${read.length}/${lines.length} câu. ${bad}`);
    const stems = new Map();
    if (v.bg === 'nhac') for (const [i, c] of list.entries()) { stems.set(c.id, (await K.splitStems(c, 'rest', (p) => say(`Tách nhạc nền ${i + 1}/${list.length}`, 0.6 + 0.4 * ((i + p) / list.length))))[0]); check(); }
    K.commit('Lồng tiếng', () => {
      const s = C().state;
      list.forEach((t) => {
        const c = s.clips.find((x) => x.id === t.id);
        const rest = stems.get(t.id);
        if (rest) K.place(rest, c.start, c.duration, null, { speed: c.speed || 1, volumeDb: c.volumeDb || 0, volume: c.volume ?? 100 });
        if (v.bg === 'nho') c.volumeDb = Math.min(c.volumeDb ?? 0, -20); else if (c.type === 'audio') c.disabled = true; else Object.assign(c, { volumeDb: -60, volume: 0 });
      });
      read.forEach((x) => K.place(x.item, r3(x.start), x.item.duration, null, { dub: true }));
      if (!v.subs) return;
      const old = K.captions();
      const look = old[0] ? { ...old[0] } : { fontFamily: 'Be Vietnam Pro', bold: true, fontSize: 32, color: '#ffffff', strokeWidth: 4, strokeColor: '#000000', yPos: 80, wrapWidth: 90 };
      ['id', 'words', 'hot', 'name', 'art', 'origin'].forEach((k) => { delete look[k]; });
      if (v.subs === 'thay') old.filter((t) => read.some((x) => t.start < x.end && endOf(t) > x.start)).forEach((t) => { t.disabled = true; });
      const second = v.subs === 'them';
      // Tiếng Trung, Nhật, Thái không có dấu cách nên giữ nguyên cả câu
      const cut = (x) => (/\s/.test(x.text) ? Studio.cutSay(x.text, x.start, x.item.duration) : [{ text: x.text, start: x.start, duration: x.item.duration }]);
      read.flatMap((x) => (second ? [{ text: x.text, start: x.start, duration: x.item.duration }] : cut(x))).forEach((t) => C().addText({ ...look, ...t, name: t.text.slice(0, 26), caption: true, second, track: second ? 'T2' : undefined, ...(second ? { fontSize: Math.round((look.fontSize || 32) * 0.72), yPos: Math.min(94, (Number(look.yPos) || 78) + 7), color: '#ffd60a' } : {}) }));
    });
    const over = read.filter((x) => x.item.duration > x.room + 0.15).length;
    return `Đã lồng ${read.length} câu${over ? `, ${over} câu dài hơn chỗ trống nên lấn sang câu sau, nghe lại` : ''}`;
  } }]);

  // ===== KHỚP MÔI =====
  const LIP = { fal: [['fal-ai/sync-lipsync/v2', 'Sync 2.0'], ['veed/lipsync/v2', 'VEED 2'], ['fal-ai/latentsync', 'LatentSync']], replicate: [['bytedance/latentsync', 'LatentSync'], ['sync/lipsync-2', 'Sync 2.0']] };
  const Gen = () => root.FrameLabGen;
  const lipModel = {
    t: 'own', key: 'model', def: '', agent: Object.entries(LIP).map(([k, l]) => `${k}: ${l.map((x) => x[0]).join(', ')}`).join('; '),
    html(v) {
      const l = LIP[v.platform] || LIP.fal;
      if (!l.some((x) => x[0] === v.model)) v.model = l[0][0];
      return `<div class="tool-field"><label>Model</label><select class="select-input">${l.map(([id, n]) => `<option value="${id}" ${id === v.model ? 'selected' : ''}>${n}</option>`).join('')}</select></div>${Gen().has(v.platform) ? `<div class="tool-hint">Chi phí ${esc(Gen().costText(v.platform, 'video').add)}</div>` : `<div class="tool-seg"><button type="button" data-lip-key>Gắn key ${v.platform === 'fal' ? 'fal.ai' : 'Replicate'}</button></div>`}`;
    },
    bind(el, v) { el.querySelector('select').addEventListener('change', (e) => { v.model = e.target.value; }); const b = el.querySelector('[data-lip-key]'); if (b) b.addEventListener('click', () => { root.FrameLabExt.open(`gen-${v.platform}`); C().openTab('ext'); }); }
  };
  Tools.add([{ id: 'khop-moi', g: 9, name: 'Khớp môi', fresh: true, opts: [
    sel('platform', 'Nền tảng', [['fal', 'fal.ai'], ['replicate', 'Replicate']], 'fal', { redo: true }), lipModel
  ], note: 'Chọn clip thấy rõ mặt, đã có giọng mới nằm bên dưới. Video và giọng được gửi lên nền tảng, tính tiền theo giây', go: 'Khớp môi', async run(v) {
    const c = K.pick(['video'], 'Chọn clip thấy rõ mặt người nói');
    if (c.speedRamp && c.speedRamp !== 'none') throw new Error('Clip đang dùng đường cong tốc độ, bỏ đi rồi khớp môi');
    if (c.duration > 180) throw new Error('Mỗi lần tối đa 3 phút, hãy cắt ngắn clip');
    // Giọng lồng trước, chưa lồng thì lấy lớp tiếng nằm dưới clip, trừ nhạc nền dài hơn hẳn
    const under = C().state.clips.filter((a) => a.type === 'audio' && !a.disabled && (a.volumeDb ?? 0) > -50 && a.start < endOf(c) - 0.05 && endOf(a) > c.start + 0.05);
    const dub = under.filter((a) => a.dub);
    const voices = dub.length ? dub : under.filter((a) => !/nhạc/i.test(a.name || '') && a.duration <= c.duration + 2);
    if (!voices.length) throw new Error('Chưa có giọng mới dưới clip này. Dùng Lồng tiếng hoặc đặt tệp giọng vào trước');
    if (!Gen().has(v.platform)) throw new Error(`Chưa gắn key ${v.platform === 'fal' ? 'fal.ai' : 'Replicate'} trong Mở rộng`);
    Gen().gate(v.platform, 'video');
    if (K.byAgent() && !await Gen().askGen({ platform: v.platform, kind: 'video', model: v.model, prompt: `Khớp môi clip "${c.name}", ${c.duration.toFixed(1)} giây` }, 'Agent')) throw new Error('Người dùng không cho phép');
    const res = await K.runExt('gen', () => C().api.gen.lips({
      provider: v.platform, model: v.model, name: `${c.name.replace(/\.\w+$/, '')} khớp môi`, file: c.filePath, trimStart: Number(c.trimStart) || 0, duration: c.duration, speed: Number(c.speed) || 1,
      voices: voices.map((a) => { const cut = Math.max(0, c.start - a.start); return { type: 'audio', filePath: a.filePath, hasAudio: true, start: Math.max(0, a.start - c.start), duration: a.duration - cut, trimStart: (Number(a.trimStart) || 0) + cut * (Number(a.speed) || 1), speed: a.speed || 1, volume: 100, volumeDb: 0 }; })
    }));
    Gen().charge(v.platform, 'video');
    const item = K.addFile(res, `${c.name.replace(/\.\w+$/, '')} khớp môi`, 'video');
    K.commit('Khớp môi', () => { K.swapMedia(c, item); const x = C().state.clips.find((q) => q.id === c.id); if (x) Object.assign(x, { speed: 1, volumeDb: -60, volume: 0, duration: Math.min(c.duration, item.duration || c.duration) }); });
    return 'Đã khớp môi. Muốn bỏ thì bấm Hoàn tác';
  } }]);

  // Đọc một đoạn lời: bảng trong thẻ Giọng Edge và lệnh của Agent
  Tools.add([{ id: 'doc-loi', g: 9, name: 'Đọc lời', fresh: true, opts: [
    txt('text', '', 'Nhập lời thoại...', 4),
    sel('lang', 'Thứ tiếng', Voice.LANGS.map((x) => [x.id, x.name]), 'vi', { redo: true }),
    voiceField, KIND(),
    { ...rng('speed', 'Tốc độ', 0, 180, 0, '%, 0 là theo kiểu đọc'), when: () => false },
    { ...rng('gap', 'Quãng nghỉ tối đa', 0, 600, 0, ' ms, 0 là theo kiểu đọc, 600 là giữ nguyên'), when: () => false },
    sel('mood', 'Cảm xúc', [['theo', 'Theo kiểu đọc'], ...Voice.MOODS.map((x) => [x.id || 'tu-nhien', x.name])], 'theo', { when: () => false })
  ], go: 'Đọc', async run(v) {
    const text = String(v.text || '').trim();
    if (!text) throw new Error('Hãy nhập lời thoại cần đọc');
    say('Đang đọc', null);
    const item = await C().speak(fix(v.voice, v.lang), text, { kind: v.kind, ...(v.speed ? { speed: v.speed } : {}), ...(v.gap ? { gap: v.gap } : {}), ...(v.mood !== 'theo' ? { mood: v.mood === 'tu-nhien' ? '' : v.mood } : {}) });
    check();
    K.commit('Giọng đọc', () => K.place(item, r3(C().state.currentTime), item.duration, null));
    return `Đã đọc, dài ${item.duration.toFixed(1)}s`;
  } }]);
  root.FrameLabDub = { voicesOf, linesOf, targets };
})(window);
