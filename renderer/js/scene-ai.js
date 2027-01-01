/* FrameLab Studio - Lõi Xưởng cảnh: viết cảnh, tự xem lại và sửa, quay thành video, dựng cả video từ phân cảnh.
   Bảng trong tab Mở rộng, AI Editor và cầu nối Claude, Gemini đều gọi vào đây */
(function (root) {
  const Forms = root.FrameLabForms;
  const Scenes = root.FrameLabScenes;
  const Tools = root.FrameLabTools;
  const C = () => Tools.context();
  const r2 = (v) => Math.round(v * 100) / 100;
  const endOf = (c) => c.start + c.duration;
  const quiet = { say() {}, check() {} };

  // Khung cảnh bằng khung dự án, cạnh ngắn 1080
  function size() {
    const cv = document.getElementById('previewCanvas');
    const k = 1080 / Math.min(cv.width, cv.height);
    const e = (x) => Math.round((x * k) / 2) * 2;
    return [e(cv.width), e(cv.height)];
  }
  const fps = () => Math.max(12, Math.min(60, Number(C().state.project.fps) || 30));
  const media = (id) => C().state.mediaLibrary.find((m) => m.id === id);
  const pic = (m) => ({ filePath: m.filePath, name: String(m.name || '').replace(/\.\w+$/, ''), width: m.width, height: m.height, desc: m.xem || '' });
  // Ảnh giao cho cảnh: ảnh đang chọn, không thì mọi ảnh của dự án
  function images(ids) {
    const all = C().state.mediaLibrary.filter((m) => m.type === 'image' && m.filePath && !m.cu);
    const list = Array.isArray(ids) ? ids.map((x) => all.find((m) => m.id === x || m.name === x || m.filePath === x)).filter(Boolean) : all;
    return list.slice(0, 24).map(pic);
  }
  const videos = () => C().state.mediaLibrary.filter((m) => m.type === 'video' && m.filePath && !m.cu && m.made !== 'xuong-canh' && m.duration > 0.4).slice(0, 12);

  // ===== XEM KHUNG HÌNH =====
  const decode = (b64) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return createImageBitmap(new Blob([a], { type: 'image/png' })); };
  // Khung trống và khung đứng yên: máy tự đo, không tốn lượt AI
  function measure(bmps, shots, secs, clear) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 40;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const blank = [];
    const data = bmps.map((b, i) => {
      g.clearRect(0, 0, 40, 40);
      g.drawImage(b, 0, 0, 40, 40);
      const d = g.getImageData(0, 0, 40, 40).data;
      let a = 0; let lo = 255; let hi = 0;
      for (let k = 0; k < d.length; k += 4) { a += d[k + 3]; const l = (d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11) * (d[k + 3] / 255); if (l < lo) lo = l; if (l > hi) hi = l; }
      const t = shots[i].t;
      const edge = t < Math.min(0.5, secs * 0.12) || (clear && t > secs - 0.45);
      if (!edge && (a / 1600 < 1.2 || (!clear && hi - lo < 6))) blank.push(t);
      return new Uint8ClampedArray(d);
    });
    let move = 0;
    for (let i = 1; i < data.length; i++) { let s = 0; for (let k = 0; k < data[i].length; k++) s += Math.abs(data[i][k] - data[i - 1][k]); move = Math.max(move, s / data[i].length); }
    return { blank, still: data.length > 2 && move < 0.35 };
  }
  function sheetOf(bmps, times, clear, side = 300, cols = 0) {
    const n = bmps.length;
    const [bw, bh] = [bmps[0].width, bmps[0].height];
    const k = side / Math.max(bw, bh);
    const [w, h] = [Math.round(bw * k), Math.round(bh * k)];
    const c = cols || (bw > bh ? Math.min(3, n) : Math.min(6, n));
    const cv = document.createElement('canvas');
    cv.width = c * (w + 6) + 6;
    cv.height = Math.ceil(n / c) * (h + 6) + 6;
    const g = cv.getContext('2d');
    g.fillStyle = '#1f2937'; g.fillRect(0, 0, cv.width, cv.height);
    bmps.forEach((b, i) => {
      const [x, y] = [6 + (i % c) * (w + 6), 6 + Math.floor(i / c) * (h + 6)];
      if (clear) for (let u = 0; u < w; u += 16) for (let v = 0; v < h; v += 16) { g.fillStyle = (u + v) % 32 ? '#7c8694' : '#949daa'; g.fillRect(x + u, y + v, Math.min(16, w - u), Math.min(16, h - v)); }
      g.drawImage(b, x, y, w, h);
      g.font = '700 15px sans-serif';
      const tx = String(times[i]);
      g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(x, y, g.measureText(tx).width + 12, 22);
      g.fillStyle = '#fff'; g.fillText(tx, x + 6, y + 16);
    });
    return cv.toDataURL('image/jpeg', 0.86);
  }
  async function look(o, times) {
    const r = await C().api.scene.look({ html: o.html, raw: o.raw, w: o.w, h: o.h, secs: o.secs, fps: o.fps || fps(), images: o.images, times });
    if (!r.ok) return { errors: [r.error], issues: [], moves: 1, blank: [], still: false, sheet: '', failed: true };
    const bmps = await Promise.all(r.shots.map((s) => decode(s.png)));
    const m = measure(bmps, r.shots, r.secs, o.clear);
    const sheet = sheetOf(bmps, r.shots.map((s) => `${s.t}s`), o.clear);
    bmps.forEach((b) => b.close());
    return { ...r, shots: undefined, ...m, sheet };
  }

  // ===== AI =====
  const canWrite = () => C().aiReady('scene');
  const canSee = () => C().aiReady('vision');
  const needWrite = () => { if (!canWrite()) throw new Error('Chưa gắn API Key cho AI. Mở Cài đặt AI để gắn, hoặc dùng cảnh mẫu'); };
  const askText = async (p) => (await C().callAi('scene', (cfg) => C().api.generateText({ ...cfg, prompt: p.prompt, systemInstruction: p.system }), { tokens: root.FrameLabAIRouter.guess(p.prompt, p.system) })).text;
  const see = async (dataUrl, prompt) => { if (!canSee() || !dataUrl) return ''; try { return String((await C().callAi('vision', (cfg) => C().api.analyzeFrame({ ...cfg, imageBase64: dataUrl, prompt }))).text || ''); } catch (_) { return ''; } };
  const spec = (o) => {
    const [w, h] = o.w && o.h ? [o.w, o.h] : size();
    return { ...o, w, h, secs: Math.max(0.5, Math.min(120, Number(o.secs) || 4)), style: Forms.findStyle(o.style), images: o.images || [], clear: Boolean(o.clear), fps: o.fps || fps() };
  };
  // AI viết cảnh rồi tự xem lại: máy đo lỗi, AI nhìn ảnh, sửa tối đa `rounds` vòng, giữ bản ít lỗi nhất
  async function draw(req, run = quiet) {
    needWrite();
    const o = spec(req);
    if (o.style && o.style.doc) { run.say('Đọc phong cách'); await learnFilm(o.style); }
    const rounds = Number.isFinite(req.rounds) ? req.rounds : 3;
    let html = req.html || '';
    let best = null;
    let list = [];
    for (let i = 0; i <= rounds; i++) {
      run.say(i ? `Sửa lần ${i}` : (req.html ? 'AI đang sửa cảnh' : 'AI đang viết cảnh'));
      const p = i ? Forms.fixPrompt(o, html, list) : (req.html ? Forms.editPrompt(o, req.html, req.ask || o.brief) : Forms.scenePrompt(o));
      let got;
      try { got = Forms.parseHtml(await askText(p)); } catch (err) { if (best) break; throw err; }
      run.check();
      if (!got.html || got.why) {
        if (i === rounds) break;
        if (!got.html) { list = [got.why, 'Return the complete scene inside one html block.']; html = html || '(empty)'; continue; }
        html = got.html; list = [`${got.why}. Write it shorter and complete.`]; continue;
      }
      html = got.html;
      run.say('Xem lại cảnh');
      const rep = await look({ ...o, html });
      run.check();
      // Máy thấy lỗi thì sửa trước; hết lỗi máy đo mới nhờ AI nhìn
      const hard = Forms.problems(rep);
      let note = '';
      if (!hard.length && i < rounds) { note = await see(rep.sheet, Forms.seePrompt(o)); run.check(); }
      list = hard.length ? hard : (note && !Forms.isOk(note) ? Forms.problems({ moves: 1 }, note) : []);
      const score = hard.length * 10 + (rep.failed ? 100 : 0) + list.length;
      if (!best || score <= best.score) best = { html, rep, score, left: hard };
      if (!list.length) break;
    }
    if (!best || best.rep.failed) throw new Error(best ? `Cảnh AI viết chưa chạy được: ${best.rep.errors[0]}` : 'AI chưa viết được cảnh, hãy thử lại');
    return { ...o, html: best.html, sheet: best.rep.sheet, left: best.left, errors: best.rep.errors };
  }
  // ===== KHO MẪU TRÊN MẠNG =====
  const Kho = root.FrameLabKhoCanh;
  const khoHad = new Map();
  async function khoGet(id) {
    if (!khoHad.has(id)) { const r = await C().api.khoMau.scene(id); if (!r.ok) throw new Error(r.error); khoHad.set(id, r.scene); while (khoHad.size > 12) khoHad.delete(khoHad.keys().next().value); }
    return khoHad.get(id);
  }
  // p: mẫu đã tải. Mẫu co theo mọi khung thì dùng khung dự án, còn lại giữ khung gốc
  function fromKho(p, req) {
    const [w, h] = p.duo ? size() : [p.w, p.h];
    const o = spec({ ...req, w, h, secs: Number(req.secs) || p.secs });
    return { ...o, style: null, ...(p.local ? { khoP: p } : { kho: p.id }), raw: true, v: req.v || {}, html: Kho.build(p, req.v || {}, o.clear) };
  }
  // Mã Remotion (React, TSX): biên dịch rồi chạy trong cùng khung cách ly
  const isTsx = (code) => /from\s+['"](remotion|@remotion\/[\w/-]+)['"]/.test(String(code || ''));
  const tsxHad = new Map();
  async function fromTsx(code, req) {
    const o = spec(req);
    const key = [code, o.w, o.h, o.secs, o.fps].join('\n');
    if (!tsxHad.has(key)) { const r = await C().api.scene.tsx({ code, w: o.w, h: o.h, secs: o.secs, fps: o.fps }); if (!r.ok) throw new Error(r.error); tsxHad.set(key, r.html); while (tsxHad.size > 8) tsxHad.delete(tsxHad.keys().next().value); }
    return { ...o, style: null, raw: true, tsx: code, html: tsxHad.get(key) };
  }
  // Mở lại nguồn của cảnh đã đặt, kể cả cảnh lấy từ kho
  const revive = async (k) => (k.tsx ? fromTsx(k.tsx, { ...k, html: undefined, images: (k.images || []).map((x) => ({ ...x })) }) : k.kho || k.khoP ? fromKho(k.khoP || await khoGet(k.kho), { ...k, images: (k.images || []).map((x) => ({ ...x })) }) : restore(k));
  // Phong cách phim: tải bản mô tả một lần rồi đưa vào lời dặn
  async function learnFilm(st) {
    if (!st || !st.doc || st.notes) return;
    const r = await C().api.khoMau.style(st.doc);
    if (!r.ok) throw new Error(r.error);
    st.notes = r.text;
  }

  // Cảnh từ mẫu có sẵn, không cần AI
  function compose(req) {
    const o = spec(req);
    const T = Scenes.byId.get(req.tpl);
    if (!T) throw new Error(`Không có cảnh mẫu "${req.tpl}"`);
    if (req.clear === undefined) o.clear = Boolean(T.clear);
    if (!Number(req.secs)) o.secs = T.secs;
    return { ...o, tpl: T.id, v: req.v || {}, html: Scenes.build(T.id, req.v, { w: o.w, h: o.h, secs: o.secs, style: o.style, clear: o.clear, images: o.images.length }) };
  }

  // ===== QUAY VÀ ĐẶT LÊN TIMELINE =====
  // Nguồn của cảnh lưu cùng tệp trong dự án, mở lại sửa tiếp được
  const keep = (o) => ({ html: o.kho || o.khoP || o.tsx ? '' : o.html, ...(o.tsx ? { tsx: o.tsx } : {}), ...(o.kho ? { kho: o.kho } : {}), ...(o.khoP ? { khoP: o.khoP } : {}), secs: o.secs, w: o.w, h: o.h, clear: o.clear, style: o.style ? o.style.id : '', tpl: o.tpl || '', v: o.v || null, brief: o.brief || '', images: (o.images || []).map((x) => ({ filePath: x.filePath, name: x.name })) });
  async function bake(o, name, run = quiet) {
    const call = () => C().api.scene.bake({ html: o.html, raw: o.raw, w: o.w, h: o.h, secs: o.secs, fps: o.fps || fps(), images: o.images, transparent: o.clear, name });
    const res = await (run.wrap ? run.wrap(call) : call());
    run.check();
    if (!res.ok) throw new Error(res.error);
    const item = C().addMediaItems([{ name, filePath: res.filePath, probe: res.probe, type: 'video' }])[0];
    Object.assign(item, { made: 'xuong-canh', canh: keep(o) });
    Object.assign(C().state, { mediaSubTab: 'project', mediaFilter: { ...C().state.mediaFilter, type: 'all', query: '' } });
    return item;
  }
  const commit = (label, fn) => { C().pushHistory(label); const out = fn(); C().refresh(); return out; };
  const videoEnd = () => C().state.clips.filter((c) => ['video', 'image'].includes(c.type) && !c.disabled).reduce((m, c) => Math.max(m, endOf(c)), 0);
  // at: 'phat' chỗ kim phát, 'cuoi' nối đuôi, hoặc số giây
  function put(item, o, at = 'phat', track) {
    return commit('Thêm cảnh', () => {
      const s = C().state;
      const v1 = s.clips.some((c) => c.track === 'V1' && !c.disabled);
      const start = at === 'cuoi' ? s.clips.filter((c) => c.track === 'V1').reduce((m, c) => Math.max(m, endOf(c)), 0) : (Number.isFinite(at) ? Math.max(0, at) : (v1 ? r2(s.currentTime) : 0));
      const to = track || (!v1 || at === 'cuoi' ? 'V1' : C().freeOverlay(start, item.duration));
      const c = C().placeClip(item, start, item.duration, to, {});
      C().select(c.id);
      return c;
    });
  }
  // Thay cảnh cũ bằng bản mới ngay tại chỗ. Dài hoặc ngắn hơn trên lớp chính thì phần sau dời theo
  function swap(clip, item, silent) {
    return (silent ? (_l, fn) => fn() : commit)('Sửa cảnh', () => {
      const s = C().state;
      const c = s.clips.find((x) => x.id === clip.id);
      if (!c) return null;
      const old = media(c.mediaId);
      const whole = !old || Math.abs(c.duration * (Number(c.speed) || 1) - old.duration) < 0.12;
      const was = endOf(c);
      Object.assign(c, { mediaId: item.id, filePath: item.filePath, name: item.name, type: item.type, sourceDuration: item.duration });
      if (whole || c.duration * (Number(c.speed) || 1) > item.duration - (Number(c.trimStart) || 0)) Object.assign(c, { trimStart: 0, duration: r2(item.duration / (Number(c.speed) || 1)) });
      const move = endOf(c) - was;
      if (c.track === 'V1' && Math.abs(move) > 0.02) s.clips.forEach((x) => { if (x !== c && x.start >= was - 0.02) x.start = Math.max(0, r2(x.start + move)); });
      if (old && old.canh) old.cu = true; // bản cũ ẩn khỏi danh sách, hoàn tác thì hiện lại vì đang được dùng
      return c;
    });
  }
  const sceneOf = (clip) => { const m = clip && media(clip.mediaId); return m && m.canh ? m.canh : null; };
  const restore = (k) => spec({ ...k, images: (k.images || []).map((x) => ({ ...x })) });

  // ===== XEM TƯ LIỆU CỦA NGƯỜI DÙNG =====
  async function framesOf(m, n) {
    const k = Math.min(1, 360 / Math.max(m.width || 1, m.height || 1));
    const e = (x) => Math.max(2, Math.round((x * k) / 2) * 2);
    const [w, h] = [e(m.width || 1080), e(m.height || 1920)];
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = Math.min(m.duration - 0.1, ((i + 0.5) / n) * m.duration);
      const o = await C().api.tools.framesOpen({ file: m.filePath, w, h, fps: 10, start: Math.max(0, t), dur: 0.3 });
      if (!o.ok) continue;
      const f = await C().api.tools.framesNext(o.id);
      C().api.tools.close(o.id);
      if (!f) continue;
      out.push([r2(t), await createImageBitmap(new ImageData(new Uint8ClampedArray(f.buffer, f.byteOffset, f.byteLength), w, h))]);
    }
    return out;
  }
  async function studyMedia(vids, run) {
    if (!canSee()) return;
    for (const [i, m] of vids.slice(0, 6).entries()) {
      if (m.xem) continue;
      run.say(`Xem video ${i + 1}/${Math.min(6, vids.length)}`);
      const f = await framesOf(m, Math.max(4, Math.min(12, Math.round(m.duration / 2))));
      run.check();
      if (!f.length) continue;
      const url = sheetOf(f.map((x) => x[1]), f.map((x) => `${x[0]}s`), false, 280);
      f.forEach((x) => x[1].close());
      const t = await see(url, `Frames of one video clip (${r2(m.duration)} s), the time is on each frame. Name the 2 to 4 best usable parts for an edit as "from-to s: what is seen", most interesting first, then one word on quality problems if any. One line, under 60 words, in Vietnamese.`);
      if (t) m.xem = t.replace(/\s+/g, ' ').trim().slice(0, 420);
    }
  }
  async function studyImages(list, run) {
    const todo = list.filter((m) => !m.desc).slice(0, 12);
    if (!canSee() || !todo.length) return;
    run.say('Xem ảnh');
    const bmps = [];
    const real = [];
    for (const x of todo) { try { const cv = await root.FrameLabML.imageCanvas(C().fileUrl(x.filePath)); const k = 320 / Math.max(cv.width, cv.height); bmps.push(await createImageBitmap(cv, { resizeWidth: Math.max(1, Math.round(cv.width * k)), resizeHeight: Math.max(1, Math.round(cv.height * k)) })); real.push(x); } catch (_) { /* ảnh hỏng: bỏ qua */ } }
    if (!bmps.length) return;
    const side = Math.max(...bmps.map((b) => Math.max(b.width, b.height)));
    const same = await Promise.all(bmps.map(async (b) => { const cv = document.createElement('canvas'); cv.width = side; cv.height = side; cv.getContext('2d').drawImage(b, (side - b.width) / 2, (side - b.height) / 2); b.close(); return createImageBitmap(cv); }));
    const t = await see(sheetOf(same, real.map((x) => `anh${list.indexOf(x) + 1}`), false, 280, 4), 'Each picture has a code in its corner. For every picture write one line "code: what it shows", under 14 words, in Vietnamese.');
    same.forEach((b) => b.close());
    t.split('\n').forEach((l) => { const m = /anh\s*(\d+)\W+(.{3,})/i.exec(l); const x = m && list[Number(m[1]) - 1]; if (x) { x.desc = m[2].trim().slice(0, 120); const it = C().state.mediaLibrary.find((q) => q.filePath === x.filePath); if (it) it.xem = x.desc; } });
  }

  // ===== DỰNG CẢ VIDEO =====
  async function plan(req, run = quiet) {
    const o = spec(req);
    o.form = Forms.formById.get(req.form) || null;
    o.secs = Math.max(5, Math.min(300, Number(req.secs) || (o.form ? o.form.secs : 30)));
    o.style = o.style || (o.form && Forms.styleById.get(o.form.style)) || Forms.STYLES[0];
    o.images = req.images || images();
    const vids = req.videos || videos();
    o.draw = req.draw !== false;
    if (!String(o.brief || '').trim() || !canWrite()) {
      const f = o.form || Forms.FORMS[0];
      return { ...Forms.blankPlan(f, { ...o, videos: vids }), style: o.style.id, blank: true };
    }
    await studyMedia(vids, run);
    await studyImages(o.images, run);
    run.check();
    o.videos = vids.map((m) => ({ name: String(m.name).replace(/\.\w+$/, ''), duration: m.duration, desc: m.xem || '' }));
    const p = Forms.planPrompt(o);
    let out = null;
    let why = '';
    for (let i = 0; i < 2 && !out; i++) {
      run.say(i ? 'Lập lại phân cảnh' : 'AI đang lập phân cảnh');
      const text = await askText(why ? { ...p, prompt: `${p.prompt}\n\nYour last answer could not be used: ${why}. Return valid JSON in the shape above.` } : p);
      run.check();
      try { const t = Forms.tidyPlan(Forms.parseJson(text), o); if (t.scenes.length) out = t; else why = 'no usable scene'; } catch (err) { why = err.message; }
    }
    if (!out) throw new Error('AI chưa lập được phân cảnh, hãy thử lại hoặc tả rõ hơn');
    return { ...out, style: o.style.id };
  }
  // Chia lời đọc thành cụm ngắn cho phụ đề, mốc theo số chữ
  function cutSay(say, start, dur) {
    const words = String(say).split(/\s+/).filter(Boolean);
    const out = [];
    for (let i = 0; i < words.length;) {
      let n = Math.min(6, words.length - i);
      if (words.length - i - n === 1) n -= 1;
      for (let k = 2; k < n; k++) if (/[.,!?;:]$/.test(words[i + k - 1])) { n = k; break; }
      out.push(words.slice(i, i + Math.max(1, n)).join(' '));
      i += Math.max(1, n);
    }
    const all = out.reduce((a, x) => a + x.length + 2, 0);
    let t = start;
    return out.map((text) => { const d = (dur * (text.length + 2)) / all; const c = { text: text.replace(/[,;:]$/, ''), start: r2(t), duration: r2(d) }; t += d; return c; });
  }
  // Ảnh tĩnh có chuyển động máy, đổi hướng theo từng cảnh
  const drift = (i, base, secs) => { const a = base * 1.02; const b = base * 1.14; const [x, y] = i % 2 ? [b, a] : [a, b]; return [{ t: 0, scale: x, posX: 0, posY: 0, opacity: 100 }, { t: secs, scale: y, posX: 0, posY: 0, opacity: 100 }]; };
  // o: { voice: 'free:vi-VN-...', music: true, subs: true, at: 'cuoi' }. Cảnh nào hỏng thì bỏ cảnh đó, cả video vẫn dựng xong
  async function film(p, o = {}, run = quiet) {
    const ctx = C();
    const st = Forms.styleById.get(p.style) || Forms.STYLES[0];
    const imgs = o.images || images();
    const vids = o.videos || videos();
    const [w, h] = size();
    const list = p.scenes.map((s) => ({ ...s }));
    if (!list.length) throw new Error('Phân cảnh đang trống');
    const bad = [];
    // Lời đọc trước, vì độ dài cảnh theo lời
    if (o.voice) {
      for (const [i, s] of list.entries()) {
        if (!s.say) continue;
        run.say(`Đọc lời ${i + 1}/${list.length}`, (i / list.length) * 0.15);
        try {
          s.voice = await ctx.speak(o.voice, s.say);
          if (s.voice && s.voice.duration) s.secs = Math.max(s.secs, r2(s.voice.duration + 0.35)); else s.voice = null;
        } catch (err) { bad.push(`Cảnh ${i + 1} chưa có giọng đọc: ${err.message}`); if (/mạng|network|ENOTFOUND|ECONN|fetch/i.test(err.message)) o.voice = ''; }
        run.check();
        if (!o.voice) break;
      }
    }
    const done = [];
    const total = list.length;
    for (const [i, s] of list.entries()) {
      const from = 0.15 + (i / total) * 0.75;
      run.span = [from, 0.75 / total];
      run.say(`Dựng cảnh ${i + 1}/${total}`, from);
      try {
        const base = { w, h, secs: s.secs, style: st, images: imgs };
        if (s.kind === 'clip') {
          const m = s.media[0] === 'v' ? vids[Number(s.media.slice(1)) - 1] : ctx.state.mediaLibrary.find((x) => x.filePath === (imgs[Number(s.media.slice(3)) - 1] || {}).filePath);
          if (!m) throw new Error('thiếu tệp');
          s.item = m;
          if (m.type === 'video') {
            const have = Math.max(0.3, m.duration - (s.from || 0));
            if (s.secs > have) { s.from = Math.max(0, Math.min(s.from || 0, m.duration - s.secs)); const len = m.duration - s.from; if (len < s.secs) { s.speed = Math.max(0.5, r2(len / s.secs)); s.secs = Math.min(s.secs, r2(len / s.speed)); } }
          }
          if (s.over) s.overItem = await bake(compose({ ...base, tpl: s.over.tpl, v: s.over.v, clear: true, secs: Math.max(1.2, s.secs) }), `${Scenes.byId.get(s.over.tpl).name} ${i + 1}`, run);
        } else if (s.kind === 've') {
          let o1;
          try { o1 = await draw({ ...base, brief: `${s.brief}${s.say ? `\nNarration during this scene: ${s.say}` : ''}`, rounds: 2 }, run); } catch (err) {
            if (/Đã dừng/.test(err.message)) throw err;
            // AI không vẽ được thì dùng chữ của lời đọc, không để trống
            if (!s.say) throw err;
            bad.push(`Cảnh ${i + 1} AI chưa vẽ được, đã thay bằng cảnh chữ`);
            o1 = compose({ ...base, tpl: 'chu-lon', v: { dong: cutSay(s.say, 0, 1).map((x) => x.text).slice(0, 6) }, clear: false });
          }
          s.item = await bake(o1, `Cảnh vẽ ${i + 1}`, run);
        } else s.item = await bake(compose({ ...base, tpl: s.tpl, v: s.v, clear: false }), `${Scenes.byId.get(s.tpl).name} ${i + 1}`, run);
        done.push(s);
      } catch (err) {
        if (/Đã dừng/.test(err.message)) throw err;
        bad.push(`Bỏ cảnh ${i + 1}: ${err.message}`);
      }
      run.check();
    }
    run.span = null;
    if (!done.length) throw new Error(bad[0] || 'Không dựng được cảnh nào');
    run.say('Đặt lên dòng thời gian', 0.92);
    const start = ctx.state.clips.filter((c) => c.track === 'V1').reduce((m, c) => Math.max(m, endOf(c)), 0);
    const before = new Set(ctx.state.clips.map((c) => c.id));
    const acts = [];
    const subs = [];
    let t = start;
    done.forEach((s, i) => {
      const secs = s.kind === 'clip' ? s.secs : s.item.duration;
      const a = { type: 'add_clip', mediaId: s.item.id, track: 'V1', start: r2(t), duration: r2(secs), as: `c${i}`, fit: 'cover' };
      if (s.item.type === 'video' && s.kind === 'clip') { a.trimStart = s.from || 0; if (s.speed) a.speed = s.speed; if (s.voice) a.volumeDb = -20; }
      if (s.item.type === 'image' && !s.still) a.keyframes = drift(i, ctx.coverScale(s.item), secs);
      // Hai cảnh quay thật liền nhau thì cắt thẳng; giữa cảnh vẽ và cảnh thật có một cú chuyển ngắn
      const prev = done[i - 1];
      if (prev && (prev.kind === 'clip') !== (s.kind === 'clip')) a.transition = 'slideup';
      if (prev && o.turn) a.transition = o.turn;
      acts.push(a);
      if (s.overItem) acts.push({ type: 'add_clip', mediaId: s.overItem.id, track: 'V2', start: r2(t), duration: r2(Math.min(secs, s.overItem.duration)) });
      if (s.voice) {
        acts.push({ type: 'add_clip', mediaId: s.voice.id, track: 'A2', start: r2(t + 0.12), duration: r2(Math.min(s.voice.duration, secs)) });
        if (o.subs !== false) subs.push(...cutSay(s.say, t + 0.12, s.voice.duration));
      }
      t += secs;
    });
    if (subs.length) acts.push({ type: 'batch_captions', captions: subs, yPos: 86, fontFamily: 'Be Vietnam Pro', bold: true, fontSize: 30, color: '#ffffff', strokeWidth: 4, strokeColor: '#000000' });
    if (o.music !== false) {
      run.say('Chọn nhạc', 0.96);
      const words = String(p.music || '').trim();
      let song = null;
      for (const q of [words, ...words.split(/[\s,]+/).filter((x) => x.length > 2), 'vui', ''].filter((x, k, l) => l.indexOf(x) === k)) {
        const r = await ctx.agent([{ type: 'search_assets', query: q, kind: 'music', limit: 5 }]).catch(() => null);
        const hits = r && r.results[0] && r.results[0].ok ? r.results[0].items || [] : [];
        // Bài dài hơn video thì khỏi lặp
        song = hits.find((x) => Number(x.duration) >= t - start) || hits[0];
        if (song) break;
      }
      if (song) acts.push({ type: 'add_clip', asset: song.id, kind: 'music', start: r2(start), duration: r2(t - start), volumeDb: o.voice ? -20 : -8, fadeIn: 0.3, fadeOut: 1.4 });
      else bad.push('Chưa chọn được nhạc nền');
    }
    const res = await ctx.agent(acts);
    res.results.forEach((r) => { if (r && !r.ok) bad.push(r.msg || 'Có thao tác chưa đặt được'); });
    const made = ctx.state.clips.filter((c) => !before.has(c.id)).map((c) => c.id);
    ctx.seek(start + 0.05);
    return { made, start, secs: r2(t - start), bad };
  }

  // ===== DỰNG LẠI CHUYỂN ĐỘNG TỪ VIDEO MẪU =====
  async function learn(m, range, run = quiet) {
    if (!canSee()) throw new Error('Cần AI nhìn được ảnh. Gắn Gemini hoặc Claude API Key trong Cài đặt AI');
    run.say('Đọc video mẫu');
    const [a, b] = range;
    const n = 12;
    const k = Math.min(1, 420 / Math.max(m.width || 1, m.height || 1));
    const e = (x) => Math.max(2, Math.round((x * k) / 2) * 2);
    const [w, h] = [e(m.width || 1080), e(m.height || 1920)];
    const o = await C().api.tools.framesOpen({ file: m.filePath, w, h, fps: Math.max(1, Math.min(30, n / (b - a))), start: a, dur: b - a });
    if (!o.ok) throw new Error(o.error);
    const bmps = [];
    try { for (let i = 0; i < n; i++) { const q = await C().api.tools.framesNext(o.id); if (!q) break; bmps.push(await createImageBitmap(new ImageData(new Uint8ClampedArray(q.buffer, q.byteOffset, q.byteLength), w, h))); } } finally { C().api.tools.close(o.id); }
    if (bmps.length < 3) throw new Error('Đoạn mẫu quá ngắn');
    run.check();
    run.say('AI đang phân tích chuyển động');
    const step = (b - a) / bmps.length;
    const text = await see(sheetOf(bmps, bmps.map((_, i) => `${r2(i * step)}s`), false, 340), `These are ${bmps.length} frames in time order from a ${r2(b - a)}-second reference shot. Describe its motion grammar so another designer can rebuild the MOVEMENT with different content: layout zones in percent, order and timing in seconds of each entrance and exit, direction, scale and rotation changes, easing feel, camera move, background behaviour, type treatment, colours as hex. Do not copy any logo, brand name, character or text. Under 260 words, English.`);
    bmps.forEach((x) => x.close());
    run.check();
    if (text.length < 60) throw new Error('AI chưa đọc được video mẫu, hãy thử lại');
    return { text, secs: r2(Math.min(15, b - a)) };
  }

  root.FrameLabStudio = { size, images, videos, look, sheetOf, draw, compose, bake, put, swap, sceneOf, restore, revive, khoGet, fromKho, learnFilm, isTsx, fromTsx, plan, film, learn, canWrite, canSee, spec, keep, videoEnd, cutSay, see, askText, commit };
})(typeof window !== 'undefined' ? window : globalThis);
