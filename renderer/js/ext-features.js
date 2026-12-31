/* FrameLab Studio - Các tính năng của tab Mở rộng: hiệu ứng pixel, cảnh 3D, cắt khoảng lặng, phân tích nhạc, bộ lọc FFmpeg, tải video, Whisper, Real-ESRGAN, Manim */
(function (root) {
  const Tools = root.FrameLabTools;
  const K = Tools.kit;
  const { seg, sel, rng, col, chk, txt, say, check, esc } = K;
  const Core = root.FrameLabToolsCore;
  const Px = root.FrameLabPxList;
  const Scene = root.FrameLabScene3D;
  const Guard = root.FrameLabFilterGuard;
  const Ass = root.FrameLabCaptionAss;
  const C = () => Tools.context();
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const endOf = (c) => c.start + c.duration;
  const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const script = (src, name) => new Promise((resolve, reject) => {
    if (root[name]) return resolve(root[name]);
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve(root[name]);
    s.onerror = () => reject(new Error('Không mở được phần này, hãy cài lại app'));
    document.head.append(s);
  });
  const frameSize = () => { const cv = document.getElementById('previewCanvas'); const k = 1080 / Math.min(cv.width, cv.height); const e = (x) => Math.round((x * k) / 2) * 2; return [e(cv.width), e(cv.height)]; };
  // Đặt clip vừa dựng lên lớp trên, đúng chỗ kim phát
  function overlay(item, dur, label, extra = {}) {
    let clip = null;
    K.commit(label, () => {
      const at = r3(C().state.currentTime);
      clip = K.place(item, at, dur, C().freeOverlay(at, dur), extra);
      C().select(clip.id);
    });
    return clip;
  }

  // ===== HIỆU ỨNG PIXEL (PixelFX) =====
  const pxGroups = [...new Set(Px.map((x) => x.group))];
  const pxThumb = new Map();
  const pxOf = (id) => Px.find((x) => x.id === id) || Px[0];
  const openPx = () => script('vendor/pixelfx.js', 'PixelFx');
  function pxPlayer(P, id, flip = false) {
    const mod = P.effects[id];
    const m = mod.meta;
    const [w, h] = m.size;
    const frame = P.createFrame(w, h, -m.origin[0], -m.origin[1]);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    const img = g.createImageData(w, h);
    const fx = P.createFx(mod, {});
    return {
      cv, meta: m,
      paint() { P.clearFrame(frame); fx.draw(frame); P.composite(frame, img.data, null, 1); g.putImageData(img, 0, 0); return cv; },
      step(dt) { fx.update(dt); },
      put(c, W, H, hue = 0) { c.save(); c.imageSmoothingEnabled = false; if (hue) c.filter = `hue-rotate(${hue}deg)`; if (flip) { c.translate(W, 0); c.scale(-1, 1); } c.drawImage(cv, 0, 0, W, H); c.restore(); }
    };
  }
  // Ảnh mẫu lấy khung có nhiều điểm ảnh nhất trong hiệu ứng
  async function thumbOf(id) {
    if (pxThumb.has(id)) return pxThumb.get(id);
    const P = await openPx();
    const pl = pxPlayer(P, id);
    const D = pl.meta.duration;
    let best = null;
    let most = -1;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const cv = pl.paint();
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let ink = 0;
      for (let j = 3; j < d.length; j += 16) ink += d[j];
      if (ink > most) { most = ink; best = document.createElement('canvas'); best.width = cv.width; best.height = cv.height; best.getContext('2d').drawImage(cv, 0, 0); }
      pl.step((D / n) * 0.98);
    }
    pxThumb.set(id, best);
    return best;
  }
  const fitInto = (cv, box) => { const g = box.getContext('2d'); g.imageSmoothingEnabled = false; const k = Math.min(box.width / cv.width, box.height / cv.height); const s = k >= 1 ? Math.max(1, Math.floor(k)) : k; g.clearRect(0, 0, box.width, box.height); g.drawImage(cv, Math.round((box.width - cv.width * s) / 2), Math.round((box.height - cv.height * s) / 2), cv.width * s, cv.height * s); };
  const live = { raf: 0, stop: null };
  function playIn(box, id, v) {
    if (live.stop) live.stop();
    let on = true;
    live.stop = () => { on = false; };
    openPx().then((P) => {
      let pl = pxPlayer(P, id, v.flip);
      let t = 0;
      let last = performance.now();
      const tick = (now) => {
        if (!on || !box.isConnected) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const cv = pl.paint();
        const g = box.getContext('2d');
        g.filter = v.hue ? `hue-rotate(${v.hue}deg)` : 'none';
        g.save();
        if (v.flip) { g.translate(box.width, 0); g.scale(-1, 1); }
        fitInto(cv, box);
        g.restore();
        t += dt; pl.step(dt);
        if (!pl.meta.loop && t > pl.meta.duration + 0.4) { pl = pxPlayer(P, id, v.flip); t = 0; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }).catch((err) => C().toast(err.message));
  }
  const gallery = {
    t: 'own', key: 'px', agent: 'mã hiệu ứng, tra bằng list_extras {kind: "pixel"}',
    html(v) {
      const words = plain(v.q || '').split(/\s+/);
      const list = Px.filter((x) => (v.group === 'Tất cả' || x.group === v.group) && words.every((w) => plain(`${x.name} ${x.group} ${x.id}`).includes(w)));
      const cur = pxOf(v.px);
      return `<canvas class="ext-stage" width="420" height="230"></canvas>
        <div class="lib-bar"><input type="text" class="text-input" data-px-q placeholder="Tìm..." value="${esc(v.q || '')}" /><select class="select-input" data-px-g">${['Tất cả', ...pxGroups].map((g) => `<option ${g === v.group ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
        <div class="ext-px">${list.map((x) => `<button type="button" data-px="${esc(x.id)}" class="${x.id === cur.id ? 'active' : ''}"><canvas width="96" height="72"></canvas><span>${esc(x.name)}</span></button>`).join('') || '<div class="lib-empty">Không có mẫu nào</div>'}</div>`.replace('data-px-g"', 'data-px-g');
    },
    bind(el, v, redo) {
      const grid = el.querySelector('.ext-px');
      grid.scrollTop = gallery.top || 0;
      grid.addEventListener('scroll', () => { gallery.top = grid.scrollTop; });
      const see = new IntersectionObserver((list) => list.forEach((x) => {
        if (!x.isIntersecting) return;
        see.unobserve(x.target);
        thumbOf(x.target.dataset.px).then((cv) => fitInto(cv, x.target.querySelector('canvas'))).catch(() => {});
      }), { root: grid, rootMargin: '80px' });
      grid.querySelectorAll('[data-px]').forEach((b) => {
        see.observe(b);
        b.addEventListener('click', () => { v.px = b.dataset.px; v.secs = undefined; redo(); });
      });
      const q = el.querySelector('[data-px-q]');
      q.addEventListener('input', () => { v.q = q.value; clearTimeout(gallery.wait); gallery.wait = setTimeout(() => { gallery.top = 0; redo(); const n = document.querySelector('[data-px-q]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); });
      el.querySelector('select').addEventListener('change', (e) => { v.group = e.target.value; gallery.top = 0; redo(); });
      playIn(el.querySelector('.ext-stage'), pxOf(v.px).id, v);
    }
  };
  Tools.add([{ id: 'px', g: 9, name: 'Hiệu ứng pixel', opts: [gallery, { ...rng('secs', 'Độ dài', 1, 12, undefined, 's'), when: (v) => { if (!v.group) v.group = 'Tất cả'; if (!v.px) v.px = 'fire/campfire'; const x = pxOf(v.px); if (!v.secs) v.secs = Math.max(1, Math.round(x.loop ? Math.max(3, x.secs) : x.secs)); return x.loop; } }, rng('hue', 'Đổi màu', 0, 359, 0, '°'), chk('flip', 'Lật ngang', false)], go: 'Chèn', async run(v) {
    if (!Px.some((q) => q.id === v.px)) throw new Error(`Không có hiệu ứng pixel "${v.px}"`);
    const x = pxOf(v.px);
    say('Đang mở', null);
    const P = await openPx();
    const pl = pxPlayer(P, x.id, v.flip);
    // Phóng nguyên lần để điểm ảnh vuông vức
    const k = Math.max(2, Math.floor(960 / Math.max(x.w, x.h)));
    const [w, h] = [Math.round((x.w * k) / 2) * 2, Math.round((x.h * k) / 2) * 2];
    const rate = 30;
    const secs = x.loop ? Math.max(1, Number(v.secs) || x.secs) : x.secs;
    const item = await K.bakeClip({ w, h, rate, secs, name: x.name, crf: 14, draw: (g) => { pl.paint(); pl.put(g, w, h, Number(v.hue) || 0); pl.step(1 / rate); } });
    const full = x.w >= 320 && x.h === 180;
    overlay(item, secs, `Hiệu ứng ${x.name}`, full ? { scale: C().coverScale(item) } : { scale: 70 });
    return `Đã chèn ${x.name}`;
  } }]);

  // ===== BỎ CÂU NÓI VẤP =====
  const Speech = root.FrameLabSpeech;
  const slips = { list: [] };
  const SLIP = { vap: 'Vấp', 'noi-lai': 'Nói lại', 'bo-do': 'Bỏ dở' };
  const slipView = {
    t: 'own', key: 'slips',
    html: () => (slips.list.length ? `<div class="tool-list">${slips.list.map((x, i) => `<label title="${esc(x.keep ? `Giữ: ${x.keep}` : '')}"><input type="checkbox" data-slip="${i}" ${x.on ? 'checked' : ''} /><span>${SLIP[x.kind]}: ${esc(x.text)}</span><time data-seek="${x.from}">${C().clock(x.from)}</time></label>`).join('')}</div>` : ''),
    bind(el) { el.querySelectorAll('[data-slip]').forEach((x) => x.addEventListener('change', () => { slips.list[Number(x.dataset.slip)].on = x.checked; })); }
  };
  Tools.add([{ id: 'cau-vap', g: 9, name: 'Bỏ câu nói vấp', opts: [slipView], actions: [['find', 'Tìm chỗ vấp'], ['run', 'Cắt đã chọn']], async run(_v, act) {
    if (act === 'run') {
      const on = slips.list.filter((x) => x.on);
      if (!on.length) throw new Error(slips.list.length ? 'Chọn ít nhất một chỗ' : 'Bấm Tìm chỗ vấp trước');
      const out = K.cutTime(on.map((x) => [x.from, x.to]), 'Bỏ câu nói vấp');
      slips.list = [];
      return `Đã cắt ${on.length} chỗ, ngắn đi ${out.removed.toFixed(1)} giây`;
    }
    const caps = C().state.clips.filter((c) => c.type === 'text' && c.caption && !c.second && !c.disabled && c.words && c.words.length).sort((a, b) => a.start - b.start);
    let words = caps.flatMap((c) => C().timedWords(c));
    if (!words.length) words = await K.hearWords(K.pick(['video', 'audio'], 'Chọn một video có lời nói'));
    slips.list = Speech.find(words);
    return slips.list.length ? `Thấy ${slips.list.length} chỗ, bỏ chọn chỗ muốn giữ` : 'Không thấy chỗ nào vấp';
  } }]);

  // ===== CẢNH 3D (three.js) =====
  const state3 = { glb: null, glbName: '', view: null, key: '' };
  const has = (kind, k) => (Scene.NEED[kind] || []).includes(k);
  async function pictures(kind) {
    const s = C().state;
    const chosen = C().selectedAll().filter((c) => ['image', 'video'].includes(c.type));
    const t = s.currentTime;
    const under = s.clips.filter((c) => ['image', 'video'].includes(c.type) && !c.disabled && c.filePath);
    const list = (chosen.length ? chosen : (kind === 'dt' ? under.filter((c) => t >= c.start && t < endOf(c)) : under)).concat(chosen.length ? [] : under).filter((c, i, l) => l.findIndex((x) => x.filePath === c.filePath) === i).slice(0, kind === 'dt' ? 1 : 6);
    const out = [];
    for (const c of list) out.push(c.type === 'image' ? await K.imageOf(c) : await frameOf(c));
    return out;
  }
  async function build3(v, W, H) {
    const imgs = has(v.kind, 'img') ? await pictures(v.kind) : [];
    const info = Ass.FONTS[v.font] || Ass.FONTS.Montserrat;
    if (v.kind === 'cot') await C().loadFonts([v.font]).catch(() => {});
    return Scene.make({ kind: v.kind, text: v.text, fontUrl: `../assets/fonts/${info.file}`, face: info.face, c1: v.c1, c2: v.c2, mat: v.mat, move: v.move, secs: Number(v.secs), nums: v.nums, images: imgs, glb: state3.glb }, W, H);
  }
  const stage3 = {
    t: 'own', key: 'stage3',
    html: () => '<div class="ext-stage3"><canvas width="420" height="236"></canvas><em></em></div>',
    bind(el, v) {
      const cv = el.querySelector('canvas');
      const note = el.querySelector('em');
      const cvp = document.getElementById('previewCanvas');
      const r = cvp.width / cvp.height;
      cv.height = r < 1 ? 300 : 236; cv.width = Math.round(Math.min(420, cv.height * r));
      const key = JSON.stringify([v.kind, v.text, v.font, v.c1, v.c2, v.mat, v.move, v.secs, v.nums, state3.glbName, cv.width, C().state.selectedClipId]);
      stage3.want = key;
      clearTimeout(stage3.wait);
      stage3.wait = setTimeout(async () => {
        if (Tools.busy()) return;
        if (stage3.now) { stage3.now.dispose(); stage3.now = null; }
        note.textContent = '';
        try {
          const sc = await build3(v, cv.width * 2, cv.height * 2);
          if (stage3.want !== key || !cv.isConnected) { sc.dispose(); return; }
          stage3.now = sc;
          const g = cv.getContext('2d');
          const t0 = performance.now();
          const D = Number(v.secs) || 4;
          const tick = () => {
            if (stage3.now !== sc || !cv.isConnected || Tools.busy()) { if (stage3.now === sc) stage3.now = null; sc.dispose(); return; }
            try { sc.frame(((performance.now() - t0) / 1000) % D); } catch (_) { return; }
            g.clearRect(0, 0, cv.width, cv.height);
            g.drawImage(sc.canvas, 0, 0, cv.width, cv.height);
            requestAnimationFrame(tick);
          };
          tick();
        } catch (err) { note.textContent = err.message; }
      }, stage3.now ? 350 : 30);
    }
  };
  // Khung hình của video ở chỗ kim phát, kim phát ở ngoài thì lấy khung giữa
  async function frameOf(c) {
    const m = C().state.mediaLibrary.find((x) => x.id === c.mediaId) || {};
    const k = Math.min(1, 1600 / Math.max(m.width || 1, m.height || 1));
    const e = (x) => Math.max(2, Math.round((x * k) / 2) * 2);
    const [w, h] = [e(m.width || 1080), e(m.height || 1920)];
    const t = C().state.currentTime;
    const at = t >= c.start && t < endOf(c) ? t - c.start : c.duration / 2;
    const o = await C().api.tools.framesOpen({ file: c.filePath, w, h, fps: 30, start: (Number(c.trimStart) || 0) + at * (Number(c.speed) || 1), dur: 0.5 });
    if (!o.ok) throw new Error(o.error);
    const f = await C().api.tools.framesNext(o.id);
    C().api.tools.close(o.id);
    if (!f) throw new Error('Không đọc được khung hình');
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.buffer, f.byteOffset, f.byteLength), w, h), 0, 0);
    return cv;
  }
  const redoOn = (o) => ({ ...o, live: true });
  const glbPick = { t: 'own', key: 'glb', when: (v) => v.kind === 'glb', html: () => `<button type="button" class="btn-secondary">${state3.glbName ? esc(state3.glbName) : 'Chọn tệp .glb'}</button>`, bind(el, v, redo) { el.querySelector('button').addEventListener('click', async () => { const f = await C().api.tools.pick('glb'); if (f.ok) { const b = f.bytes; state3.glb = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); state3.glbName = f.files[0].name; redo(); } else if (!f.canceled) C().toast(f.error); }); } };
  Tools.add([{ id: 'canh3d', g: 9, name: 'Cảnh 3D', opts: [
    { t: 'cards', key: 'kind', def: 'chu', list: () => Scene.LIST }, stage3,
    { ...txt('text', '', 'Nhập chữ', 2), def: 'XIN CHÀO', when: (v) => v.kind === 'chu' },
    { ...txt('nums', '', 'Mỗi dòng một cột: Tháng 1 120', 4), def: 'Quý 1 120\nQuý 2 180\nQuý 3 150\nQuý 4 260', when: (v) => v.kind === 'cot' },
    { ...sel('font', 'Phông', Object.keys(Ass.FONTS).filter((f) => /^capsub-/.test(Ass.FONTS[f].file || '')).map((f) => [f, f]), 'Montserrat'), when: (v) => has(v.kind, 'font') },
    glbPick,
    { ...seg('mat', 'Chất liệu', [['nhua', 'Nhựa'], ['kim', 'Kim loại'], ['kinh', 'Kính'], ['sang', 'Phát sáng']]), when: (v) => ['chu', 'the', 'dt', 'uon', 'cot'].includes(v.kind) },
    { ...seg('move', 'Chuyển động', [['lac', 'Lắc nhẹ'], ['vong', 'Xoay tròn'], ['yen', 'Đứng yên']]), when: (v) => ['chu', 'the', 'dt', 'cot', 'glb'].includes(v.kind) },
    { ...col('c1', 'Màu chính', '#f4f4f5'), when: (v) => v.kind !== 'glb' }, { ...col('c2', 'Màu phụ', '#22d3ee'), when: (v) => v.kind !== 'hop' },
    rng('secs', 'Độ dài', 2, 12, 4, 's')
  ].map(redoOn), go: 'Chèn', async run(v) {
    const [W, H] = frameSize();
    if (stage3.now) { stage3.now.dispose(); stage3.now = null; }
    say('Đang dựng cảnh', null);
    const sc = await build3(v, W, H);
    const name = Scene.LIST.find((x) => x[0] === v.kind)[1];
    try {
      const secs = Number(v.secs);
      const item = await K.bakeClip({ w: W, h: H, rate: 30, secs, name, draw: (g, t) => { sc.frame(t); g.drawImage(sc.canvas, 0, 0); } });
      overlay(item, secs, name, { scale: 100 });
      return `Đã chèn ${name}`;
    } finally { sc.dispose(); }
  } }]);

  // ===== CẮT KHOẢNG LẶNG VÀ ĐỨNG HÌNH (theo cách của Auto-Editor) =====
  // samples một kênh; trả về các đoạn có tiếng tính bằng giây
  function loudRanges(samples, rate, db, margin, minCut) {
    const hop = Math.round(rate / 50);
    const n = Math.floor(samples.length / hop);
    const lv = new Float32Array(n);
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * hop; j < (i + 1) * hop; j++) { const a = Math.abs(samples[j]); if (a > m) m = a; } lv[i] = m; }
    const cut = 10 ** (db / 20);
    const quiet = [];
    let from = -1;
    for (let i = 0; i <= n; i++) {
      const q = i < n && lv[i] < cut;
      if (q && from < 0) from = i;
      if (!q && from >= 0) { const [a, b] = [from / 50 + (from ? margin : 0), i / 50 - (i < n ? margin : 0)]; if (b - a >= minCut) quiet.push([r3(a), r3(b)]); from = -1; }
    }
    return { quiet, lv };
  }
  // Ngưỡng tự tính: nằm giữa mức nền và mức tiếng nói
  function autoDb(samples, rate) {
    const { lv } = loudRanges(samples, rate, -90, 0, 1e9);
    const s = [...lv].filter((x) => x > 1e-5).map((x) => 20 * Math.log10(x)).sort((a, b) => a - b);
    if (!s.length) return -45;
    const at = (q) => s[Math.min(s.length - 1, Math.floor(s.length * q))];
    const [lo, hi] = [at(0.12), at(0.92)];
    return Math.round(Math.max(-55, Math.min(-18, hi - lo < 9 ? lo - 3 : lo + (hi - lo) * 0.38)));
  }
  async function stillRanges(c, minCut, margin) {
    const span = { ...K.spanOf(c), fps: 10 };
    const m = C().state.mediaLibrary.find((x) => x.id === c.mediaId) || {};
    const k = 96 / Math.max(m.width || 1, m.height || 1);
    const e = (x) => Math.max(8, Math.round((x * k) / 2) * 2);
    let prev = null;
    let from = -1;
    const out = [];
    const end = (i) => { if (from >= 0) { const [a, b] = [from / 10 + margin, i / 10 - margin]; if (b - a >= minCut) out.push([r3(a), r3(b)]); from = -1; } };
    const n = await K.eachFrame({ ...span, w: e(m.width || 1080), h: e(m.height || 1920) }, async (px, i) => {
      if (prev) { let d = 0; for (let j = 1; j < px.length; j += 4) if (Math.abs(px[j] - prev[j]) > 10) d++; if (d < px.length / 4 * 0.004) { if (from < 0) from = i - 1; } else end(i); }
      prev = px.slice();
    }, 'Đang xem hình');
    end(n);
    return out;
  }
  Tools.add([{ id: 'cat-lang', g: 9, name: 'Cắt khoảng lặng', opts: [
    seg('kind', 'Cắt đoạn', [['lang', 'Im lặng'], ['dung', 'Đứng hình'], ['ca', 'Vừa lặng vừa đứng']]),
    { ...seg('auto', 'Ngưỡng tiếng', [['1', 'Tự tính'], ['0', 'Tự chọn']]), when: (v) => v.kind !== 'dung' },
    { ...rng('db', 'Dưới mức', -60, -15, -35, ' dB'), when: (v) => v.kind !== 'dung' && v.auto === '0' },
    rng('min', 'Dài từ', 2, 30, 5, '/10s'), rng('pad', 'Chừa hai đầu', 0, 50, 15, '/100s')
  ], actions: [['run', 'Cắt'], ['find', 'Chỉ cắm mốc']], async run(v, act) {
    const s = C().state;
    const line = s.clips.filter((c) => c.track === 'V1' && c.type === 'video' && !c.disabled);
    const list = C().selected() && C().selected().type === 'video' ? [C().selected()] : line;
    if (!list.length) throw new Error('Cần có video trên timeline');
    const [minCut, pad] = [Number(v.min) / 10, Number(v.pad) / 100];
    const cuts = [];
    let heard = 0;
    for (const [i, c] of list.entries()) {
      say(`Đang nghe ${i + 1}/${list.length}`, i / list.length);
      const sp = Number(c.speed) || 1;
      let ranges = null;
      if (v.kind !== 'dung' && c.hasAudio !== false) {
        const p = await C().api.tools.pcm({ file: c.filePath, start: c.trimStart || 0, dur: K.sourceDur(c), rate: 16000, ch: 1 });
        check();
        if (p.ok && p.data.byteLength > 4000) {
          heard++;
          const f = new Float32Array(p.data.buffer, p.data.byteOffset, p.data.byteLength >> 2);
          ranges = loudRanges(f, 16000, v.auto === '1' ? autoDb(f, 16000) : Number(v.db), pad * sp, minCut * sp).quiet;
        } else if (v.kind === 'lang') continue;
      } else if (v.kind === 'lang') continue;
      if (v.kind !== 'lang') {
        const still = await stillRanges(c, minCut * sp, pad * sp);
        ranges = v.kind === 'dung' || !ranges ? still : ranges.flatMap(([a, b]) => still.map(([x, y]) => [Math.max(a, x), Math.min(b, y)])).filter(([a, b]) => b - a >= minCut * sp);
      }
      (ranges || []).forEach(([a, b]) => cuts.push([r3(c.start + a / sp), r3(Math.min(endOf(c), c.start + b / sp))]));
    }
    if (!cuts.length) { if (v.kind === 'lang' && !heard) throw new Error('Video này không có tiếng'); return 'Không có đoạn nào để cắt'; }
    const total = cuts.reduce((n, [a, b]) => n + b - a, 0);
    if (act === 'find') { K.commit('Cắm mốc khoảng lặng', () => { s.markers = cuts.map(([a], i) => ({ id: `lang_${i}`, time: a, label: `Lặng ${i + 1}` })); }); return `Có ${cuts.length} đoạn, tổng ${total.toFixed(1)} giây`; }
    if (total > C().total() - 0.3) throw new Error('Gần như cả video đều lặng, hãy hạ ngưỡng');
    K.cutTime(cuts, 'Cắt khoảng lặng');
    return `Đã cắt ${cuts.length} đoạn, ngắn đi ${total.toFixed(1)} giây`;
  } }]);

  // ===== PHÂN TÍCH NHẠC (cách tính theo Librosa) =====
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const a = (-2 * Math.PI) / len;
      for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
        const [c, s] = [Math.cos(a * k), Math.sin(a * k)];
        const [x, y] = [i + k, i + k + len / 2];
        const [tr, ti] = [re[y] * c - im[y] * s, re[y] * s + im[y] * c];
        re[y] = re[x] - tr; im[y] = im[x] - ti; re[x] += tr; im[x] += ti;
      }
    }
  }
  const NOTE = ['Đô', 'Đô thăng', 'Rê', 'Rê thăng', 'Mi', 'Fa', 'Fa thăng', 'Sol', 'Sol thăng', 'La', 'La thăng', 'Si'];
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  async function analyze(f, rate, tick = async () => {}) {
    const N = 2048;
    const hop = 512;
    const n = Math.max(1, Math.floor((f.length - N) / hop));
    const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    const flux = new Float32Array(n);
    const energy = new Float32Array(n);
    const chroma = new Float64Array(12);
    const bin = Array.from({ length: N / 2 }, (_, k) => { const hz = (k * rate) / N; return hz > 65 && hz < 2100 ? ((Math.round(12 * Math.log2(hz / 440)) % 12) + 21) % 12 : -1; });
    let prev = new Float32Array(N / 2);
    const [re, im] = [new Float32Array(N), new Float32Array(N)];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < N; j++) { re[j] = f[i * hop + j] * win[j]; im[j] = 0; }
      fft(re, im);
      const mag = new Float32Array(N / 2);
      let [fl, en] = [0, 0];
      for (let k = 1; k < N / 2; k++) { const p = Math.sqrt(re[k] * re[k] + im[k] * im[k]); en += p * p; mag[k] = Math.log1p(p * 8); const d = mag[k] - prev[k]; if (d > 0) fl += d; if (bin[k] >= 0) chroma[bin[k]] += p; }
      flux[i] = i ? fl : 0; energy[i] = Math.sqrt(en / N); prev = mag;
      if (i % 200 === 199) await tick(i / n);
    }
    const fps = rate / hop;
    // Nhịp độ: tự tương quan của độ bật, nghiêng về khoảng 60 đến 180
    const mean = flux.reduce((a, b) => a + b, 0) / n;
    const on = flux.map((x) => Math.max(0, x - mean));
    let [bpm, best] = [0, 0];
    for (let b = 60; b <= 190; b += 0.5) {
      const lag = (60 / b) * fps;
      let s = 0;
      for (const [m, w] of [[1, 1], [2, 0.6], [4, 0.35]]) { const L = lag * m; const L0 = Math.floor(L); const fr = L - L0; let q = 0; for (let i = 0; i + L0 + 1 < n; i++) q += on[i] * (on[i + L0] * (1 - fr) + on[i + L0 + 1] * fr); s += (w * q) / Math.max(1, n - L0); }
      s *= Math.exp(-0.5 * (Math.log2(b / 118) / 0.75) ** 2);
      if (s > best) { best = s; bpm = b; }
    }
    // Giọng: so 12 nốt với khuôn trưởng và thứ
    const corr = (a, b) => { const [ma, mb] = [a.reduce((x, y) => x + y) / 12, b.reduce((x, y) => x + y) / 12]; let [p, q, r] = [0, 0, 0]; for (let i = 0; i < 12; i++) { p += (a[i] - ma) * (b[i] - mb); q += (a[i] - ma) ** 2; r += (b[i] - mb) ** 2; } return p / Math.sqrt(q * r || 1); };
    let key = ['', -2];
    for (let i = 0; i < 12; i++) { const rot = Array.from({ length: 12 }, (_, k) => chroma[(k + i) % 12]); for (const [nm, tpl] of [['trưởng', MAJ], ['thứ', MIN]]) { const c = corr(rot, tpl); if (c > key[1]) key = [`${NOTE[i]} ${nm}`, c]; } }
    // Đoạn: mức năng lượng trung bình 8 giây trước và sau chênh nhau rõ
    const sec = Math.floor(n / fps);
    const lv = Array.from({ length: Math.max(1, sec) }, (_, i) => { let s = 0; const [a, b] = [Math.floor(i * fps), Math.floor((i + 1) * fps)]; for (let j = a; j < b; j++) s += energy[j]; return s / Math.max(1, b - a); });
    const top = Math.max(...lv, 1e-9);
    const L = lv.map((x) => x / top);
    const avg = (a, b) => { const p = L.slice(Math.max(0, a), Math.min(L.length, b)); return p.length ? p.reduce((x, y) => x + y, 0) / p.length : 0; };
    const nov = L.map((_, i) => (i < 4 || i > L.length - 4 ? 0 : Math.abs(avg(i, i + 6) - avg(i - 6, i))));
    const marks = [0];
    nov.map((x, i) => [x, i]).filter(([x, i]) => x > 0.11 && x === Math.max(...nov.slice(Math.max(0, i - 7), i + 8))).forEach(([, i]) => { if (i - marks[marks.length - 1] >= 7) marks.push(i); });
    const parts = marks.map((a, i) => { const b = marks[i + 1] ?? L.length; const m = avg(a, b); return { from: a, to: b, level: m }; });
    const hi = Math.max(...parts.map((p) => p.level));
    parts.forEach((p, i) => { p.name = p.level > hi * 0.86 ? 'Cao trào' : (i === 0 ? 'Mở đầu' : (i === parts.length - 1 && p.level < hi * 0.7 ? 'Kết' : (p.level < hi * 0.5 ? 'Lắng' : 'Đoạn giữa'))); });
    return { bpm: Math.round(bpm), key: key[1] > 0.35 ? key[0] : 'Không rõ', parts, level: L };
  }
  const music = { info: null, id: '' };
  const musicView = { t: 'own', key: 'info', html() {
    const x = music.info;
    if (!x) return '';
    const W = 400;
    const pts = x.level.map((v, i) => `${((i / Math.max(1, x.level.length - 1)) * W).toFixed(1)},${(62 - v * 58).toFixed(1)}`).join(' ');
    return `<div class="ext-music"><div><b>${x.bpm}</b><span>nhịp mỗi phút</span></div><div><b>${esc(x.key)}</b><span>giọng</span></div><div><b>${x.beats}</b><span>nhịp</span></div></div>
      <svg class="ext-wave" viewBox="0 0 ${W} 64" preserveAspectRatio="none">${x.parts.map((p, i) => `<rect x="${(p.from / x.level.length) * W}" width="${((p.to - p.from) / x.level.length) * W}" height="64" class="${p.name === 'Cao trào' ? 'hot' : ''}" opacity="${i % 2 ? 0.5 : 0.25}"/>`).join('')}<polyline points="${pts}"/></svg>
      <div class="tool-list">${x.parts.map((p) => `<div class="tool-row"><span>${p.name}</span><time data-seek="${x.at + p.from}">${C().clock(x.at + p.from)}</time></div>`).join('')}</div>`;
  } };
  Tools.add([{ id: 'phan-tich-nhac', g: 9, name: 'Phân tích nhạc', opts: [musicView], actions: [['run', 'Phân tích'], ['beat', 'Cắm mốc nhịp'], ['part', 'Cắm mốc đoạn'], ['cut', 'Cắt hình theo nhịp']], async run(v, act) {
    const c = K.musicClip();
    const s = C().state;
    if (!music.info || music.id !== `${c.id}${c.trimStart}${c.duration}`) {
      say('Đang nghe nhạc', null);
      const p = await C().api.tools.pcm({ file: c.filePath, start: c.trimStart || 0, dur: Math.min(600, K.sourceDur(c)), rate: 22050, ch: 1 });
      check();
      if (!p.ok) throw new Error(p.error);
      const f = new Float32Array(p.data.buffer, p.data.byteOffset, p.data.byteLength >> 2);
      if (f.length < 22050 * 3) throw new Error('Nhạc quá ngắn');
      const info = await analyze(f, 22050, async (q) => { check(); say('Đang phân tích', q); await new Promise((r) => setTimeout(r)); });
      const from = Number(c.trimStart) || 0;
      info.list = (await C().beats(c)).map((b) => b - from).filter((b) => b >= 0 && b < c.duration);
      info.beats = info.list.length;
      info.at = c.start;
      Object.assign(music, { info, id: `${c.id}${c.trimStart}${c.duration}` });
    }
    const x = music.info;
    if (act === 'beat') K.commit('Mốc nhịp', () => { s.markers = x.list.map((b, i) => ({ id: `mk_${i}`, time: r3(c.start + b), label: `Nhịp ${i + 1}` })); });
    if (act === 'part') K.commit('Mốc đoạn nhạc', () => { s.markers = x.parts.map((p, i) => ({ id: `doan_${i}`, time: r3(c.start + p.from), label: p.name })); });
    if (act === 'cut') {
      const gap = 60 / x.bpm > 0.55 ? 2 : 4;
      const pts = x.list.filter((_, i) => i % gap === 0).map((b) => r3(c.start + b));
      let n = 0;
      K.commit('Cắt hình theo nhịp', () => {
        s.clips = s.clips.flatMap((q) => {
          if (q.track !== 'V1' || !['image', 'video'].includes(q.type)) return [q];
          const at = [q.start, ...pts.filter((t) => t > q.start + 0.25 && t < endOf(q) - 0.25), endOf(q)];
          n += at.length - 2;
          const sp = Number(q.speed) || 1;
          return at.slice(0, -1).map((a, i) => ({ ...q, id: i ? K.newId() : q.id, start: r3(a), duration: r3(at[i + 1] - a), trimStart: q.type === 'video' ? r3((Number(q.trimStart) || 0) + (a - q.start) * sp) : q.trimStart, ...(i ? { transition: 'none', effect: q.effect } : {}) }));
        });
      });
      if (!n) throw new Error('Cần có hình trên V1 chạy cùng lúc với nhạc');
      return `Đã cắt ${n} chỗ theo nhịp`;
    }
    return act === 'run' ? `${x.bpm} nhịp mỗi phút, ${x.key}` : 'Đã cắm mốc';
  } }]);

  // ===== BỘ LỌC FFMPEG TỰ DO =====
  const RECIPES = [
    ['', 'Chọn mẫu'],
    ['mo-net', 'Mờ hai đầu, nét giữa', "split[a][b];[b]gblur=sigma=18[c];[a][c]blend=all_expr='A*(1-clip(abs(Y/H-0.5)*4-0.6,0,1))+B*clip(abs(Y/H-0.5)*4-0.6,0,1)'", ''],
    ['bong-ma', 'Bóng ma kéo dài', 'lagfun=decay=0.94', ''],
    ['net-vien', 'Nét viền phát sáng', 'edgedetect=low=0.08:high=0.2:mode=colormix', ''],
    ['nhiet', 'Camera nhiệt', 'format=gray,pseudocolor=preset=inferno,format=yuv420p', ''],
    ['lech-mau', 'Lệch kênh màu', 'rgbashift=rh=-8:bh=8:gv=3', ''],
    ['guong', 'Gương đối xứng', 'split[a][b];[b]hflip[c];[a][c]blend=all_expr=\'if(lte(X,W/2),A,B)\'', ''],
    ['cham-muot', 'Chậm nửa tốc độ, mượt', 'setpts=2*PTS,minterpolate=fps=30:mi_mode=blend', 'atempo=0.5'],
    ['tua-nguoc', 'Tua ngược', 'reverse', 'areverse'],
    ['vang', 'Vang như hang động', '', 'aecho=0.8:0.85:120|240:0.4|0.25'],
    ['dien-thoai', 'Giọng qua điện thoại', '', 'highpass=f=350,lowpass=f=3200,acompressor=threshold=0.1:ratio=6,volume=1.6'],
    ['robot', 'Giọng robot', '', 'afftfilt=real=\'hypot(re,im)*sin(0)\':imag=\'hypot(re,im)*cos(0)\':win_size=512:overlap=0.75'],
    ['tram', 'Tiếng trầm ấm', '', 'bass=g=7:f=110,treble=g=-2']
  ];
  const recipe = { t: 'own', key: 'mau', agent: `mẫu bộ lọc: ${RECIPES.map((x) => `${x[0]} (${x[1]})`).join(', ')}`, html: (v) => K.field('Mẫu', `<select class="select-input">${RECIPES.map((x) => `<option value="${x[0]}" ${v.mau === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select>`), bind(el, v, redo) { el.querySelector('select').addEventListener('change', (e) => { const x = RECIPES.find((q) => q[0] === e.target.value); v.mau = x[0]; if (x[0]) { v.vf = x[2]; v.af = x[3]; } redo(); }); } };
  Tools.add([{ id: 'ffmpeg-tu-do', g: 9, name: 'Bộ lọc FFmpeg', opts: [recipe, txt('ask', 'Mô tả cho AI', 'Ví dụ: ngả vàng như phim cũ, rung nhẹ, tiếng xa xăm', 2), txt('vf', 'Bộ lọc hình', 'eq=contrast=1.1,vignette', 3), txt('af', 'Bộ lọc tiếng', 'bass=g=5', 2)], actions: [['run', 'Áp dụng'], ['ai', 'AI viết bộ lọc']], async run(v, act) {
    if (act === 'ai') {
      if (!v.ask.trim()) throw new Error('Hãy mô tả hiệu ứng cần làm');
      say('AI đang viết', null);
      const ask = (more = '') => K.askAi(`Viết bộ lọc FFmpeg 6.1 cho yêu cầu: "${v.ask.trim()}".\nTrả về JSON {"vf":"chuỗi -vf hoặc rỗng","af":"chuỗi -af hoặc rỗng"}.\nChỉ dùng các bộ lọc hình: ${Guard.VIDEO.join(', ')}.\nChỉ dùng các bộ lọc tiếng: ${Guard.AUDIO.filter((x) => x !== 'arnndn').join(', ')}.\nKhông đọc hay ghi tệp, không thêm bộ lọc ngoài danh sách. Yêu cầu chỉ nói về hình thì af để rỗng, chỉ nói về tiếng thì vf để rỗng. Giữ nguyên cỡ khung hình.${more}`);
      let res = await ask();
      for (let i = 0; i < 2; i++) { try { Guard.check(res.vf, 'video'); Guard.check(res.af, 'audio'); break; } catch (err) { if (i) throw err; res = await ask(`\nLần trước sai: ${err.message}. Sửa lại.`); } }
      check();
      v.vf = String(res.vf || ''); v.af = String(res.af || ''); v.mau = '';
      return 'AI đã viết xong, bấm Áp dụng để dùng';
    }
    const c = K.pick(['video', 'image', 'audio'], 'Chọn một clip trên timeline');
    const vf = Guard.check(v.vf, 'video');
    const af = Guard.check(v.af, 'audio');
    if (!vf && !af) throw new Error('Chưa có bộ lọc nào');
    if (c.type === 'audio' ? !af : (c.type === 'image' && !vf)) throw new Error(c.type === 'audio' ? 'Clip tiếng cần bộ lọc tiếng' : 'Ảnh cần bộ lọc hình');
    if (c.type === 'audio') throw new Error('Hãy chọn clip hình, clip tiếng chỉnh ở bảng Âm thanh bên phải');
    const res = await K.renderFile({ kind: 'tu-do', file: c.filePath, image: c.type === 'image', start: Number(c.trimStart) || 0, dur: c.type === 'image' ? c.duration : K.sourceDur(c), fps: K.fps(), vf, af, hasAudio: c.hasAudio !== false, name: c.name.replace(/\.\w+$/, '') }, 'Đang chạy bộ lọc').catch((err) => { throw new Error(/^(Đã|Bộ lọc|Không dùng)/.test(err.message) ? err.message : 'Bộ lọc viết sai, kiểm lại tên và giá trị'); });
    const item = K.addFile(res, `${c.name.replace(/\.\w+$/, '')} lọc`, 'video');
    K.commit('Bộ lọc FFmpeg', () => {
      K.swapMedia(c, item);
      const x = C().state.clips.find((q) => q.id === c.id);
      // Bộ lọc có thể đổi độ dài (chậm lại, tua nhanh)
      if (x && item.duration) { const d = r3(item.duration / (Number(x.speed) || 1)); if (Math.abs(d - x.duration) > 0.1) x.duration = d; }
    });
    return 'Đã áp dụng, bấm Hoàn tác để về bản cũ';
  } }]);

  // ===== TẢI VIDEO (yt-dlp) =====
  Tools.add([{ id: 'tai-video', g: 9, name: 'Tải video', opts: [txt('url', '', 'Dán đường dẫn video', 2), seg('q', 'Chất lượng', [['1080', '1080p'], ['720', '720p'], ['2160', 'Cao nhất'], ['tieng', 'Chỉ tiếng']]), chk('put', 'Đưa vào timeline', true)], go: 'Tải', async run(v) {
    const res = await K.runExt('ytdlp', () => C().api.ext.video({ url: v.url, quality: v.q }));
    const name = res.filePath.split(/[\\/]/).pop().replace(/\.\w+$/, '');
    const item = K.addFile(res, name, v.q === 'tieng' ? 'audio' : 'video');
    if (v.put) K.commit('Tải video', () => { const v1 = C().state.clips.filter((c) => c.track === 'V1'); const at = item.type === 'video' && v1.length ? Math.max(...v1.map(endOf)) : 0; K.place(item, at, item.duration, item.type === 'video' ? 'V1' : null); });
    v.url = '';
    return 'Đã tải xong';
  } }]);

  // ===== GIỌNG CỦA BẠN (Mimvox) =====
  const mim = () => (root.FrameLabExt ? root.FrameLabExt.status().mimvox : null) || { voices: [] };
  const voicePick = {
    t: 'own', key: 'voice',
    get agent() { return mim().voices.map((x) => `${x.id} (${x.name})`).join(', ') || 'chưa có giọng, người dùng phải tự thêm'; },
    html(v) {
      const m = mim();
      if (!m.voices.some((x) => x.id === v.voice)) v.voice = (m.voices[0] || {}).id || '';
      return `${v.mode === 'doc' ? `<div class="tool-field"><label>Giọng</label><select class="select-input" data-mim-voice>${m.voices.map((x) => `<option value="${esc(x.id)}" ${x.id === v.voice ? 'selected' : ''}>${esc(x.name)}</option>`).join('') || '<option value="">Chưa có giọng</option>'}</select></div>` : ''}
        <div class="tool-seg"><button type="button" data-mim="open">Mở Mimvox</button><button type="button" data-mim="list">Cập nhật giọng</button></div>`;
    },
    bind(el, v) {
      const s = el.querySelector('[data-mim-voice]');
      if (s) s.addEventListener('change', () => { v.voice = s.value; });
      el.querySelector('[data-mim="open"]').addEventListener('click', async () => { const r = await C().api.ext.mimvoxOpen(); if (!r.ok) C().toast(r.error); });
      el.querySelector('[data-mim="list"]').addEventListener('click', () => Tools.run('mimvox', {}, 'list'));
    }
  };
  const reading = (v) => v.mode !== 'them';
  Tools.add([{ id: 'mimvox', g: 9, name: 'Giọng của bạn', opts: [
    seg('mode', '', [['doc', 'Đọc lời'], ['them', 'Thêm giọng']]), voicePick,
    { ...txt('text', '', 'Nhập lời thoại...', 4), when: reading },
    { ...rng('speed', 'Tốc độ', 80, 130, 100, '%'), when: reading },
    { ...txt('name', '', 'Tên giọng', 1), when: (v) => !reading(v) },
    { ...seg('lang', 'Tiếng trong đoạn thu', [['vi', 'Tiếng Việt'], ['en', 'Tiếng Anh']]), when: (v) => !reading(v) },
    { ...chk('own', 'Giọng của tôi, hoặc chủ giọng đã đồng ý', false), when: (v) => !reading(v) }
  ], go: 'Thực hiện', async run(v, act) {
    const X = C().api.ext;
    if (act === 'list') {
      const r = await K.runExt('mimvox', () => X.mimvoxVoices());
      await root.FrameLabExt.sync();
      return r.voices.length ? `Có ${r.voices.length} giọng` : 'Mimvox chưa có giọng nào, chọn Thêm giọng';
    }
    if (v.mode === 'them') {
      // Nhân bản giọng là việc người dùng phải tự xác nhận
      if ((Tools.status() || {}).agent) throw new Error('Thêm giọng phải do người dùng tự bấm trong app');
      const c = K.pick(['audio', 'video'], 'Chọn clip có giọng nói trên timeline');
      const r = await K.runExt('mimvox', () => X.mimvoxAdd({ name: v.name, own: v.own, lang: v.lang, filePath: c.filePath, start: Number(c.trimStart) || 0, dur: K.sourceDur(c) }));
      Object.assign(v, { mode: 'doc', voice: r.id || '', name: '', own: false });
      await root.FrameLabExt.sync();
      return 'Đã thêm giọng';
    }
    const text = String(v.text || '').trim();
    if (!text) throw new Error('Hãy nhập lời thoại cần đọc');
    const r = await K.runExt('mimvox', () => X.mimvoxSpeak({ text, voice: v.voice, rate: v.speed / 100 }));
    const saved = await C().api.saveMediaBuffer({ filename: `GiongCuaBan_${Date.now()}.mp3`, base64: r.base64 });
    const item = K.addFile(saved, `Giọng đọc ${text.slice(0, 24)}`, 'audio');
    K.commit('Giọng đọc', () => K.place(item, r3(C().state.currentTime), item.duration, null));
    return 'Đã tạo giọng đọc';
  } }]);

  // ===== NHẬN GIỌNG NÓI TRÊN MÁY (Whisper, WhisperX) =====
  const speechOpts = () => [seg('lang', 'Ngôn ngữ', [['vi', 'Tiếng Việt'], ['en', 'Tiếng Anh'], ['auto', 'Tự nhận']])];
  const speechClip = () => K.pick(['video', 'audio'], 'Chọn clip có lời nói trên timeline');
  Tools.add([{ id: 'whisper', g: 9, name: 'Whisper', opts: speechOpts(), go: 'Tạo chú thích', async run(v) {
    const c = speechClip();
    say('Tách âm thanh', null);
    const audio = await C().api.extractAudio({ inputPath: c.filePath, startSec: Number(c.trimStart) || 0, durationSec: K.sourceDur(c) });
    const res = await K.runExt('whisper', () => C().api.transcribeAudio({ provider: 'whisper', audioPath: audio.audioPath, language: v.lang }));
    const n = await C().captionsFrom(c, res.segments);
    return `Đã tạo ${n} dòng chú thích`;
  } }, { id: 'whisperx', g: 9, name: 'WhisperX', opts: [...speechOpts(), seg('size', 'Mô hình', [['small', 'Vừa'], ['medium', 'Lớn'], ['base', 'Nhẹ']])], go: 'Tạo chú thích', async run(v) {
    const c = speechClip();
    say('Tách âm thanh', null);
    const audio = await C().api.extractAudio({ inputPath: c.filePath, startSec: Number(c.trimStart) || 0, durationSec: K.sourceDur(c) });
    const res = await K.runExt('whisperx', () => C().api.ext.align({ audioPath: audio.audioPath, language: v.lang, model: v.size }));
    const n = await C().captionsFrom(c, res.segments);
    return `Đã tạo ${n} dòng chú thích`;
  } }]);

  // ===== LÀM NÉT BẰNG CARD ĐỒ HỌA (Real-ESRGAN) =====
  Tools.add([{ id: 'esrgan', g: 9, name: 'Real-ESRGAN', opts: [seg('x', 'Phóng to', [['2', '2 lần'], ['3', '3 lần'], ['4', '4 lần']]), seg('model', 'Loại hình', [['that', 'Ảnh thật'], ['hoat-hinh', 'Hoạt hình']])], go: 'Làm nét', async run(v) {
    const c = K.visual();
    const m = C().state.mediaLibrary.find((x) => x.id === c.mediaId) || {};
    const x = Number(v.x);
    if (Math.max(m.width || 0, m.height || 0) * x > 8200) throw new Error('Tệp đã đủ lớn, chọn số lần phóng nhỏ hơn');
    if (c.type === 'video' && K.sourceDur(c) > 120) throw new Error('Mỗi lần làm nét tối đa 2 phút, hãy cắt ngắn clip');
    const res = await K.runExt('esrgan', () => C().api.ext.upscale({ filePath: c.filePath, type: c.type, scale: x, model: v.model, name: `${c.name.replace(/\.\w+$/, '')} nét`, start: Number(c.trimStart) || 0, dur: K.sourceDur(c), fps: Math.min(60, m.fps || K.fps()), w: m.width, h: m.height }));
    const item = K.addFile(res, `${c.name.replace(/\.\w+$/, '')} nét ${x}x`, c.type);
    K.commit('Làm nét', () => K.swapMedia(c, item, c.type === 'image'));
    return `Đã làm nét ${x} lần`;
  } }]);

  // ===== MANIM =====
  const M = {
    'do-thi': ['Đồ thị hàm số', (p) => `from manim import *
import numpy as np
class Canh(Scene):
    def construct(self):
        W = config.frame_width
        ax = Axes(x_range=[-5, 5, 1], y_range=[-4, 4, 1], x_length=W * 0.86, y_length=min(config.frame_height * 0.5, W * 0.8), axis_config={"color": "${p.c1}", "stroke_width": 3})
        g = ax.plot(lambda x: ${p.fn}, x_range=[-5, 5, 0.02], color="${p.c2}", stroke_width=8, use_smoothing=False)
        t = Text("${p.title}", color="${p.c1}", weight=BOLD).scale_to_fit_width(min(W * 0.8, len("${p.title}") * 0.32 + 0.6)).next_to(ax, UP, buff=0.5)
        self.play(Create(ax), run_time=1)
        self.play(Create(g), Write(t), run_time=2)
        d = Dot(color="${p.c2}", radius=0.14).move_to(g.get_start())
        self.add(d)
        self.play(MoveAlongPath(d, g), run_time=2, rate_func=smooth)
        self.wait(0.6)
`],
    'bien-hinh': ['Biến hình', (p) => `from manim import *
class Canh(Scene):
    def construct(self):
        s = min(config.frame_width, config.frame_height) * 0.32
        a = Circle(radius=s, color="${p.c2}", fill_opacity=0.35, stroke_width=8)
        b = Square(side_length=s * 1.8, color="${p.c1}", fill_opacity=0.35, stroke_width=8)
        c = Star(outer_radius=s * 1.15, color="${p.c2}", fill_opacity=0.35, stroke_width=8)
        t = Text("${p.title}", color="${p.c1}", weight=BOLD)
        t.scale_to_fit_width(min(config.frame_width * 0.85, s * 3))
        self.play(Create(a))
        self.play(Transform(a, b, path_arc=PI / 2))
        self.play(Transform(a, c, path_arc=PI / 2))
        self.play(ReplacementTransform(a, t))
        self.wait(0.8)
`],
    'mang': ['Mạng lưới', (p) => `from manim import *
import numpy as np
import random
class Canh(Scene):
    def construct(self):
        random.seed(5)
        W, H = config.frame_width * 0.42, config.frame_height * 0.32
        pts = [np.array([random.uniform(-W, W), random.uniform(-H, H), 0]) for _ in range(16)]
        lines = VGroup(*[Line(a, b, color="${p.c1}", stroke_width=2, stroke_opacity=0.6) for i, a in enumerate(pts) for b in pts[i + 1:] if np.linalg.norm(a - b) < 2.6])
        dots = VGroup(*[Dot(q, radius=0.12, color="${p.c2}") for q in pts])
        t = Text("${p.title}", color="${p.c1}", weight=BOLD).scale_to_fit_width(config.frame_width * 0.7)
        self.play(LaggedStart(*[GrowFromCenter(d) for d in dots], lag_ratio=0.06), run_time=1.2)
        self.play(LaggedStart(*[Create(l) for l in lines], lag_ratio=0.03), run_time=1.4)
        self.play(dots.animate.scale(1.06), lines.animate.set_stroke(opacity=0.25), FadeIn(t, scale=0.7), run_time=0.9)
        self.wait(0.9)
`]
  };
  // Hàm số người dùng gõ: chỉ nhận x, số, phép tính và vài hàm quen
  function mathFn(src) {
    const s = String(src || 'sin(x)').replace(/\^/g, '**').replace(/,/g, '.').replace(/(\d)\s*(?=[x(a-z])/gi, '$1*').trim();
    if (!/^[\dx+\-*/().\sa-z]+$/i.test(s) || (s.match(/[a-z]+/gi) || []).some((w) => !/^(x|sin|cos|tan|exp|sqrt|abs|log|pi)$/i.test(w))) throw new Error('Hàm số chỉ gồm x, số, + - * / ^ và sin, cos, tan, sqrt, abs, log, exp');
    return s.toLowerCase().replace(/\b(sin|cos|tan|exp|sqrt|abs|log)\b/g, 'np.$1').replace(/\bpi\b/g, 'np.pi');
  }
  const MANIM_RULE = 'Dùng Manim Community 0.22. Chỉ import manim, numpy, math, random. Đúng một lớp kế thừa Scene. Nền trong suốt, không đặt màu nền. Không dùng MathTex, Tex, Code, ImageMobject, SVGMobject, tệp ngoài hay getattr; mọi chữ dùng Text. Tính cỡ theo config.frame_width và config.frame_height để không tràn khung, chừa lề 8%. Tổng thời gian 4 đến 12 giây, có self.wait cuối cảnh.';
  Tools.add([{ id: 'manim', g: 9, name: 'Manim', opts: [
    seg('kind', 'Cảnh', [...Object.entries(M).map(([id, x]) => [id, x[0]]), ['ai', 'AI viết']]),
    { ...txt('title', 'Chữ', 'Nhập chữ', 1), def: 'y = sin(x)', when: (v) => v.kind !== 'ai' },
    { ...txt('fn', 'Hàm số', 'sin(x)*2', 1), def: '2*sin(x)', when: (v) => v.kind === 'do-thi' },
    { ...txt('ask', 'Mô tả cảnh', 'Ví dụ: giải thích lãi kép bằng các cột cao dần', 3), when: (v) => v.kind === 'ai' },
    { ...txt('code', 'Mã Manim', '', 8), when: (v) => v.kind === 'ai' && v.code },
    { ...col('c1', 'Màu chữ, nét', '#ffffff'), when: (v) => v.kind !== 'ai' }, { ...col('c2', 'Màu nhấn', '#22d3ee'), when: (v) => v.kind !== 'ai' }
  ], go: 'Dựng', async run(v) {
    const [W, H] = frameSize();
    const shape = `Khung ${W}x${H} (${W >= H ? 'ngang' : 'dọc'}).`;
    const call = (code) => K.runExt('manim', () => C().api.ext.manim({ code, w: W, h: H, fps: 30 }));
    let res;
    if (v.kind === 'ai') {
      if (!v.ask.trim() && !v.code) throw new Error('Hãy mô tả cảnh cần dựng');
      const key = v.ask.trim();
      if (!v.code || v.asked !== key) {
        say('AI đang viết cảnh', null);
        v.code = String((await K.askAi(`Viết cảnh Manim cho mô tả: "${key}". ${shape} ${MANIM_RULE}\nTrả về JSON {"code":"mã Python"}`)).code || '');
        v.asked = key;
      }
      for (let turn = 0; ; turn++) {
        try { res = await call(v.code); break; } catch (err) {
          if (turn >= 2 || /Đã dừng|Cần tải|đang chạy/.test(err.message)) throw err;
          say('AI đang sửa lỗi', null);
          v.code = String((await K.askAi(`Mã Manim sau bị lỗi: ${err.message}\nSửa lại, giữ đúng ý "${key}". ${shape} ${MANIM_RULE}\nTrả về JSON {"code":"mã Python"}\n\n${v.code}`)).code || '');
          check();
        }
      }
    } else {
      const clean = (t) => String(t || '').replace(/["\\\r\n]/g, ' ').trim() || ' ';
      res = await call(M[v.kind][1]({ title: clean(v.title), fn: v.kind === 'do-thi' ? mathFn(v.fn) : '', c1: v.c1, c2: v.c2 }));
    }
    const name = v.kind === 'ai' ? `Manim ${v.ask.trim().slice(0, 24)}` : `Manim ${M[v.kind][0]}`;
    const item = K.addFile(res, name, 'video');
    overlay(item, item.duration, name, { scale: 100 });
    return 'Đã chèn cảnh Manim';
  } }]);

  root.FrameLabExtFeatures = { analyze, loudRanges, autoDb, mathFn, MANIM: M, RECIPES };
})(window);
