/* FrameLab Studio - Công cụ quanh người nói: lớp sau người, ảnh quay quanh, nhấn câu, người thu nhỏ, trước sau, khung kênh, chữ tránh mặt, dựng reel, gói chữ, mặt nạ vẽ tay */
(function (root) {
  const Tools = root.FrameLabTools;
  const Lop = root.FrameLabLop;
  const Core = Lop.Core;
  const TCore = root.FrameLabToolsCore;
  const ML = root.FrameLabML;
  const Library = root.FrameLabLibrary;
  const K = Tools.kit;
  const { seg, rng, col, chk, txt, say, check, commit, esc } = K;
  const { r3, lim, endOf, isPic } = Core;
  const C = () => Tools.context();
  const S = () => C().state;
  const live = (id) => S().clips.find((c) => c.id === id);
  const view = () => { const c = document.getElementById('previewCanvas'); return [c.width, c.height]; };
  const mapTime = (...a) => root.FrameLabMotionFx.mapSpeedRampTime(...a);
  const sizeOf = (c) => { const m = S().mediaLibrary.find((q) => q.id === c.mediaId) || {}; return { w: m.width || 1080, h: m.height || 1920 }; };
  const base = () => S().clips.filter((c) => c.track === 'V1' && isPic(c)).sort((a, b) => a.start - b.start);
  const baseAt = (t) => base().find((c) => t >= c.start - 0.001 && t < endOf(c));
  const hits = (c, a, b) => c.start < b - 0.02 && endOf(c) > a + 0.02;
  const media = (id) => S().mediaLibrary.find((m) => m.id === id);

  // ===== NGƯỜI ĐÃ TÁCH: cất theo tệp nguồn, dùng lại cho mọi dự án =====
  const gone = new Set();
  const known = new Set();
  Lop.live = (f) => !gone.has(f);
  async function look() {
    const files = [...new Set(S().clips.flatMap((c) => (c.matte || []).map((m) => m.file)))];
    if (!files.length) return;
    const r = await C().api.tools.keep({ has: files });
    files.forEach((f) => { known.add(f); if ((r.lost || []).includes(f)) gone.add(f); else gone.delete(f); });
  }
  async function cutOne(job, side) {
    const c = job.clip;
    if (c.stabilize && c.type === 'video') throw new Error('Tắt Ổn định hình ảnh của clip trên V1 trước khi đặt lớp sau người');
    const { api } = C();
    const store = (p) => api.tools.keep({ src: c.filePath, ...p }).then((r) => { if (!r.ok) throw new Error(r.error); return r; });
    let m;
    if (c.type === 'image') {
      const key = ['anh', 1, side];
      let got = await store({ key, ext: 'png' });
      if (!got.filePath) {
        await K.loadAi(['modnet']);
        say('Tách người', null);
        const src = await K.imageOf(c);
        const [w, h] = ML.personSize(src.width, src.height, side);
        const mask = ML.maskCanvas(await ML.personMask(ML.pixels(src, w, h), w, h), w, h);
        const out = ML.canvas(src.width, src.height);
        const x = ML.ctxOf(out);
        x.imageSmoothingQuality = 'high';
        x.drawImage(mask, 0, 0, src.width, src.height);
        x.globalCompositeOperation = 'source-in';
        x.drawImage(src, 0, 0);
        check();
        got = await store({ key, ext: 'png', bytes: await ML.png(out) });
      }
      m = { src: c.filePath, from: 0, dur: 0, file: got.filePath, q: side };
    } else {
      // Tách đúng từng khung của tệp gốc để lớp người không lệch hình dưới
      const info = await api.probeMedia(c.filePath);
      const f = Math.max(10, Math.min(60, Number(info.fps) || 30));
      const from = Math.floor(Math.max(0, job.from - 0.4) * f) / f;
      const dur = Math.min((Number(info.duration) || 1e6) - from, job.from + job.dur + 0.4 - from);
      const key = ['video', 1, side, r3(from), r3(dur), f];
      let got = await store({ key });
      if (!got.filePath) {
        await K.loadAi(['modnet']);
        const res = await K.cutVideo(c, side, { span: { file: c.filePath, start: from, dur: r3(dur), fps: f }, audio: false });
        got = await store({ key, from: res.filePath });
      }
      m = { src: c.filePath, from: r3(from), dur: r3(dur), file: got.filePath, q: side };
    }
    gone.delete(m.file); known.add(m.file);
    // Clip khác cùng nguồn (đã tách, nhân đôi) cũng dùng được ngay
    S().clips.filter((x) => x.track === 'V1' && x.filePath === c.filePath && (x.id === c.id || x.type === 'video')).forEach((x) => { x.matte = [...(x.matte || []).filter((q) => q.src === m.src && q.file !== m.file && !gone.has(q.file)), m]; });
  }
  // Tách nốt phần người còn thiếu của những lớp đã bật Sau người
  async function ready(side) {
    if (!C()) return 0;
    if (!S().clips.some(Core.wantsPerson)) { sync(); return 0; }
    await look();
    sync();
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const left = Core.missing(S().clips, mapTime, Lop.live);
      if (!left.length) break;
      const q = side || ((left[0].clip.matte || [])[0] || {}).q || '320';
      // Người dùng có thể đang đứng ở hộp Xuất: báo tiến độ bằng dòng nhắn
      const tell = side ? 0 : setInterval(() => { const j = Tools.status(); if (j) C().toast(`${j.note}${Number.isFinite(j.value) ? ` ${Math.round(j.value * 100)}%` : ''}`); }, 2500);
      try { await K.asJob('sau-nguoi', () => cutOne(left[0], q)); } catch (err) { err.lop = true; throw err; } finally { clearInterval(tell); }
      n++;
    }
    return n;
  }
  const lacking = (c) => { const list = Core.missing(S().clips.filter((x) => x.track === 'V1' || x.id === c.id), mapTime, Lop.live); return list.length > 0; };
  // Mở dự án có sẵn lớp người: hỏi một lần tệp nào còn
  let asked = '';
  function sync() {
    if (!C()) return;
    const files = S().clips.flatMap((c) => (c.matte || []).map((m) => m.file)).filter((f) => !known.has(f));
    if (files.length && asked !== files.join()) { asked = files.join(); look().then(() => C().repaint()); }
    // Khung kênh luôn dài bằng cả video
    const full = S().clips.filter((c) => c.art && c.art.full);
    if (full.length) { const end = Math.max(0, ...S().clips.filter((c) => !c.disabled && !(c.art && c.art.full) && c.type !== 'adjustment').map(endOf)); if (end > 0.1) full.forEach((c) => { c.start = 0; c.duration = r3(end); }); }
  }

  // ===== KHUÔN MẶT =====
  const faceMem = new Map(); // tệp nguồn -> [{ from, dur, list: [[giây, [[x, y, w, h]]]] }]
  async function scanFaces(c) {
    const same = base().filter((x) => x.filePath === c.filePath && x.type === c.type).concat(c);
    const spans = same.map((x) => Core.srcSpan(x, mapTime));
    let [a, b] = [Math.min(...spans.map((s) => s[0])), Math.max(...spans.map((s) => s[1]))];
    const mine = Core.srcSpan(c, mapTime);
    if (b - a > 40 && b - a > 3 * spans.reduce((n, s) => n + s[1] - s[0], 0)) [a, b] = mine;
    const list = faceMem.get(c.filePath) || [];
    const hit = list.find((m) => c.type === 'image' || (m.from <= mine[0] + 0.05 && m.from + m.dur >= mine[1] - 0.05));
    if (hit) return hit.list;
    const { api } = C();
    const from = r3(Math.max(0, a));
    const dur = r3(b - a);
    const key = c.type === 'image' ? ['mat', 1] : ['mat', 1, from, dur];
    const kept = await api.tools.keep({ src: c.filePath, key, ext: 'json' });
    let got = kept.ok && kept.data;
    if (!got) {
      await K.loadAi(['yunet']);
      got = [];
      const pack = (l) => l.filter((f) => f.w > 0.02).map((f) => [f.x, f.y, f.w, f.h].map(Core.r4));
      if (c.type === 'image') got.push([0, pack(await ML.faces(await K.imageOf(c)))]);
      else {
        const m = sizeOf(c);
        const [w, h] = K.smallSize(m.w, m.h, 640);
        const cv = ML.canvas(w, h);
        const f = dur > 240 ? 2 : 5;
        await K.eachFrame({ file: c.filePath, start: from, dur, fps: f, w, h }, async (rgba, i) => { ML.ctxOf(cv).putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0); got.push([r3(from + i / f), pack(await ML.faces(cv))]); }, 'Tìm khuôn mặt');
      }
      await api.tools.keep({ src: c.filePath, key, ext: 'json', data: got });
    }
    faceMem.set(c.filePath, [...list, { from, dur, list: got }]);
    return got;
  }
  // Mặt trên khung hình trong khoảng [a, b] của timeline: [{ t, faces: [{x, y, w, h}] }], đã tính phóng, dời, lật của clip
  async function facesOn(a, b) {
    const [W, H] = view();
    const out = [];
    for (const c of base().filter((x) => hits(x, a, b))) {
      const list = await scanFaces(c);
      const s0 = Number(c.trimStart) || 0;
      const rate = Number(c.speed) || 1;
      const rows = c.type === 'image' ? [[s0 + (Math.max(a, c.start) - c.start) * rate, list[0] ? list[0][1] : []]] : list;
      rows.forEach(([src, faces]) => {
        const t = c.start + (src - s0) / rate;
        if (t < Math.max(a, c.start) - 0.12 || t > Math.min(b, endOf(c)) + 0.12) return;
        const r = Lop.rectOf(c, Math.max(0, t - c.start), W, H);
        out.push({ t, faces: faces.map(([x, y, w, h]) => { const [fx, fy] = [c.flipH ? 1 - x - w : x, c.flipV ? 1 - y - h : y]; return { x: (r.cx + (fx - 0.5) * r.w) / W, y: (r.cy + (fy - 0.5) * r.h) / H, w: (w * r.w) / W, h: (h * r.h) / H }; }).filter((f) => f.x < 1 && f.y < 1 && f.x + f.w > 0 && f.y + f.h > 0) });
      });
    }
    return out;
  }
  // Mặt lớn nhất, lấy giữa các khung cho chắc. Tọa độ theo phần của hình nguồn
  async function mainFace(c, a = c.start, b = endOf(c)) {
    const s0 = Number(c.trimStart) || 0;
    const rate = Number(c.speed) || 1;
    const list = (await scanFaces(c)).filter(([t]) => c.type === 'image' || (t >= s0 + (a - c.start) * rate - 0.15 && t <= s0 + (b - c.start) * rate + 0.15)).map(([, f]) => f.slice().sort((p, q) => q[2] * q[3] - p[2] * p[3])[0]).filter(Boolean);
    if (!list.length) return null;
    const mid = (i) => { const l = list.map((f) => f[i]).sort((p, q) => p - q); return l[l.length >> 1]; };
    return { x: mid(0), y: mid(1), w: mid(2), h: mid(3) };
  }
  const onScreen = (c, f, t) => { const [W, H] = view(); const r = Lop.rectOf(c, Math.max(0, t - c.start), W, H); return { x: r.cx - W / 2 + ((f.x + f.w / 2 - 0.5) * r.w) * (c.flipH ? -1 : 1), y: r.cy - H / 2 + ((f.y + f.h / 2 - 0.5) * r.h) * (c.flipV ? -1 : 1), h: f.h * r.h, w: f.w * r.w }; };
  // Không tải được mô hình thì vẫn làm tiếp, coi như không thấy mặt
  const tryFace = async (fn, d, notes) => { try { return await fn(); } catch (err) { if (/Đã dừng/.test(err.message)) throw err; if (notes && !notes.includes('chưa tìm được mặt')) notes.push('chưa tìm được mặt'); return d; } };

  // ===== Ô CHỌN DÙNG CHUNG =====
  const pics = (key, types, label, more = {}) => ({
    t: 'own', key, def: [], agent: `${label}: mảng mediaId`, ...more,
    html(v) {
      const list = C().userMedia().filter((m) => types.includes(m.type)).slice(-40).reverse();
      return `<div class="lop-label">${esc(label)}</div><div class="lop-pics"><button type="button" data-lop-add title="Thêm tệp"><em class="ic ic-plus"></em></button>${list.map((m) => { const src = C().mediaThumb(m, C().rerender); const i = v[key].indexOf(m.id); return `<button type="button" data-lop-pic="${esc(m.id)}" class="${i >= 0 ? 'active' : ''}" title="${esc(m.name)}">${src ? `<img src="${esc(src)}" alt="" />` : ''}${i >= 0 ? `<b>${i + 1}</b>` : ''}</button>`; }).join('')}</div>`;
    },
    bind(el, v, redo) {
      el.querySelectorAll('[data-lop-pic]').forEach((b) => b.addEventListener('click', () => { const i = v[key].indexOf(b.dataset.lopPic); if (i < 0) v[key].push(b.dataset.lopPic); else v[key].splice(i, 1); redo(); }));
      el.querySelector('[data-lop-add]').addEventListener('click', async () => {
        const f = await C().api.tools.pick(types.includes('video') ? 'media' : 'images');
        if (!f.ok) { if (!f.canceled) C().toast(f.error); return; }
        v[key].push(...C().addMediaItems(f.files.map((x) => ({ name: x.name, filePath: x.filePath, probe: x.probe }))).filter((m) => types.includes(m.type)).map((m) => m.id)); redo();
      });
    }
  });
  const gotMedia = (ids, types) => (Array.isArray(ids) ? ids : [ids]).map((id) => media(id) || S().mediaLibrary.find((m) => m.name === id)).filter((m) => m && types.includes(m.type));
  const lines = (key, more = {}) => ({
    t: 'own', key, def: [], agent: 'mảng số thứ tự câu chú thích (từ 1), mã clip chữ, hoặc [giây đầu, giây cuối]', ...more,
    html(v) {
      const list = K.captions();
      if (!list.length) return '<div class="lib-empty">Cần có chú thích, hãy tạo ở tab Chú thích trước</div>';
      return `<div class="tool-list lop-lines">${list.map((c) => `<label><input type="checkbox" data-lop-line="${esc(c.id)}" ${v[key].includes(c.id) ? 'checked' : ''} /><span title="${esc(c.text)}">${esc(c.text)}</span><time data-seek="${c.start}">${C().clock(c.start)}</time></label>`).join('')}</div>`;
    },
    bind(el, v) { el.querySelectorAll('[data-lop-line]').forEach((b) => b.addEventListener('change', () => { v[key] = v[key].filter((x) => x !== b.dataset.lopLine); if (b.checked) v[key].push(b.dataset.lopLine); })); }
  });
  function gotLines(list) {
    const caps = K.captions();
    return (Array.isArray(list) ? list : []).map((x) => {
      if (Array.isArray(x)) return { start: Math.max(0, Number(x[0]) || 0), duration: Math.max(0.3, (Number(x[1]) || 0) - (Number(x[0]) || 0)), text: '' };
      const c = Number.isInteger(Number(x)) && String(x).length < 6 ? caps[Number(x) - 1] : caps.find((q) => q.id === x);
      return c && { start: c.start, duration: c.duration, text: c.text };
    }).filter(Boolean).sort((a, b) => a.start - b.start);
  }

  // ===== 46. ĐẶT SAU NGƯỜI =====
  async function setBack(c, on, side) {
    if (!c || c.track === 'V1' || c.type === 'audio' || c.type === 'adjustment') throw new Error('Chọn chữ, ảnh, video, cảnh hoặc nhãn dán nằm trên V1');
    if (!on) { commit('Bỏ sau người', () => { const x = live(c.id); if (x) delete x.behindPerson; }); return 'Đã đưa lớp ra trước'; }
    if (!base().some((x) => hits(x, c.start, endOf(c)))) throw new Error('Phía dưới lớp này chưa có hình trên V1');
    const had = Boolean(c.behindPerson);
    commit('Sau người', () => { live(c.id).behindPerson = true; });
    try { await ready(side); } catch (err) { const x = live(c.id); if (x && !had) delete x.behindPerson; C().refresh(); throw err; }
    C().refresh();
    return 'Đã đặt sau người';
  }

  // ===== 48. NHẤN CÂU: phóng vào mặt và thẻ ảnh =====
  async function chooseLines(count) {
    const caps = K.captions();
    if (!caps.length) return [];
    let list = null;
    if (C().hasAi()) {
      try {
        say('AI chọn câu', null);
        const r = await K.askAi(`Chọn đúng ${count} câu quan trọng nhất để nhấn mạnh trong video nói (con số, kết luận, điều gây chú ý), rải đều, không liền nhau. Trả về DUY NHẤT mảng JSON số thứ tự.\n${caps.slice(0, 200).map((c, i) => `${i + 1}. ${c.text}`).join('\n')}`);
        list = (Array.isArray(r) ? r : []).map((n) => caps[Number(n) - 1]).filter(Boolean).slice(0, count);
      } catch (_) { check(); }
    }
    if (!list || !list.length) list = Core.keyLines(caps, count, Math.max(2, Math.min(6, C().total() / (count + 1) / 1.5)));
    return list.map((c) => ({ start: c.start, duration: c.duration, text: c.text })).sort((a, b) => a.start - b.start);
  }
  async function punch(list, zoom, notes) {
    const [W, H] = view();
    const plan = [];
    for (const l of list) {
      const [a, b] = [l.start, l.start + Math.max(0.9, Math.min(4, l.duration))];
      for (const c of base().filter((x) => hits(x, a, b) && Math.min(endOf(x), b) - Math.max(x.start, a) > 0.35)) {
        const f = await tryFace(() => mainFace(c, Math.max(a, c.start), Math.min(b, endOf(c))), null, notes);
        plan.push([c.id, a - c.start, b - c.start, f]);
      }
    }
    return () => plan.forEach(([id, a, b, f]) => {
      const c = live(id);
      if (!c) return;
      if (!(c.keyframes || []).length) c.still0 = { posX: Number(c.posX) || 0, posY: Number(c.posY) || 0, scale: Number(c.scale) || 100, opacity: Number(c.opacity ?? 100) };
      const from = c.still0 || C().evalKeys(c, Math.max(0, a));
      const m = sizeOf(c);
      const fit = Math.min(W / m.w, H / m.h) * (from.scale / 100);
      const size = { w: m.w * fit, h: m.h * fit };
      const at = f && { x: from.posX + (f.x + f.w / 2 - 0.5) * size.w * (c.flipH ? -1 : 1), y: from.posY + (f.y + f.h / 2 - 0.5) * size.h * (c.flipV ? -1 : 1) };
      c.keyframes = Core.mergeKeys(c.keyframes, Core.punchKeys((t) => C().evalKeys(c, t), a, b, c.duration, (k) => Core.punchTo(k, size, at, W, H, zoom / 100), c.still0 || null));
    });
  }
  // Thẻ ảnh bật lên ở chỗ trống cạnh mặt
  async function cards(list, items, notes) {
    const [W, H] = view();
    const plan = [];
    for (const [i, l] of list.entries()) {
      const m = items[i];
      if (!m) break;
      const dur = Math.max(1.2, Math.min(4, l.duration));
      const boxes = Core.faceZone(await tryFace(() => facesOn(l.start, l.start + dur), [], notes));
      const k = Math.min((W * 0.62) / m.width, (H * 0.27) / m.height);
      const [w, h] = [m.width * k, m.height * k];
      const y = Core.freeY(boxes, w / W, h / H + 0.02, 22, 0.5, zones());
      plan.push([m, l.start, dur, r3((k / Math.min(W / m.width, H / m.height)) * 100), r3((y / 100 - 0.5) * H)]);
    }
    return () => plan.forEach(([m, at, dur, scale, posY]) => {
      const c = K.place(m, r3(at), r3(dur), C().freeOverlay(at, dur), { card: true, scale, posX: 0, posY, volume: 0, volumeDb: -60, cutMask: { kind: 'rect', box: { x: 0, y: 0, w: 1, h: 1 }, round: 9, line: { w: 5, color: '#ffffff' } } });
      const f = (t, s, o) => ({ t, scale: r3(scale * s), posX: 0, posY, opacity: o });
      c.keyframes = [f(0, 0.3, 0), f(0.16, 1.1, 100), f(0.28, 1, 100), f(r3(dur - 0.16), 1, 100), f(r3(dur), 0.6, 0)];
    });
  }

  // ===== 51. KHUNG KÊNH =====
  const channels = () => (Array.isArray(S().settings.channels) ? S().settings.channels : []);
  const zones = () => S().clips.filter((c) => c.art && c.art.kind === 'frame' && !c.disabled).flatMap((c) => (Lop.FRAMES.find((f) => f.id === c.art.style) || Lop.FRAMES[0]).zone);
  function putFrame(d) {
    const s = S();
    s.clips = s.clips.filter((c) => !(c.art && c.art.kind === 'frame'));
    if (d.logo) C().addMediaItems([{ name: `Logo ${d.name}`, filePath: d.logo, type: 'image', probe: d.probe }]);
    const dur = Math.max(1, C().total());
    // Chừa T1 cho phụ đề, khung nằm trên cùng
    const track = `T${Math.max(1, ...s.clips.filter((c) => c.type === 'text').map((c) => Number(c.track.slice(1)) || 1)) + 1}`;
    return C().addText({ track, text: d.name, name: `Khung ${d.name}`.slice(0, 26), start: 0, duration: dur, fontFamily: d.font || 'Be Vietnam Pro', art: { kind: 'frame', style: d.style || 'thanh', sub: d.sub || '', logoPath: d.logo || '', color: d.color || '#ff3b5c', bar: d.bar !== false, full: true } });
  }

  // ===== 52. CHỮ TRÁNH MẶT =====
  async function dodge(list) {
    const [W, H] = view();
    const texts = (list || S().clips.filter((c) => c.type === 'text' && !c.disabled && !c.wave && !(c.follow && c.follow.path) && !c.behindPerson && !c.behind && !(c.art && ['frame', 'orbit'].includes(c.art.kind)))).sort((a, b) => a.start - b.start);
    if (!texts.length) throw new Error('Chưa có chữ nào');
    const small = S().clips.filter((c) => isPic(c) && (c.pip || c.card));
    const rows = [];
    for (const [i, c] of texts.entries()) {
      check();
      const frames = await facesOn(c.start, endOf(c));
      say('Tìm chỗ trống', i / texts.length);
      const boxes = Core.faceZone(frames);
      small.filter((p) => hits(p, c.start, endOf(c))).forEach((p) => { const pt = Math.max(0, Math.max(p.start, c.start) + 0.3 - p.start); const b = Lop.hitBox(p, pt, W, H) || (p.pip ? Lop.rectOf(p, pt, W, H) : null); if (b) boxes.push({ x: (b.cx - b.w / 2) / W, y: (b.cy - b.h / 2) / H, w: b.w / W, h: b.h / H }); });
      const b = C().textBox(c) || { cx: W / 2, cy: (H * (c.yPos || 78)) / 100, w: W * 0.8, h: 60 };
      rows.push({ c, boxes, w: b.w / W, h: b.h / H, x: b.cx / W, y: (b.cy / H) * 100 });
    }
    const moves = [];
    for (const tr of new Set(texts.map((c) => c.track))) {
      const mine = rows.filter((r) => r.c.track === tr);
      Core.settle(mine, zones()).forEach((y, i) => { if (Math.abs(y - mine[i].y) > 0.05) moves.push([mine[i].c.id, y - mine[i].y]); });
    }
    return { faces: rows.filter((r) => r.boxes.length).length, moves, apply: () => moves.forEach(([id, d]) => { const c = live(id); if (c) { c.yPos = r3((Number(c.yPos) || 78) + d + ((Number(c.posY) || 0) / H) * 100); c.posY = 0; } }) };
  }

  // ===== 47. ẢNH QUAY QUANH =====
  async function orbitAround(v) {
    const list = gotMedia(v.images, ['image']);
    if (!list.length) throw new Error('Chọn ảnh cho vòng quay');
    const s = S();
    const cur = C().selected();
    const c = (cur && cur.track === 'V1' && isPic(cur) && cur) || baseAt(s.currentTime) || base()[0];
    if (!c) throw new Error('Cần có người trên V1');
    const start = s.currentTime >= c.start && s.currentTime < endOf(c) - 1 ? s.currentTime : c.start;
    const dur = Math.min(Number(v.len) || 6, endOf(c) - start);
    const [W, H] = view();
    await tryFace(() => scanFaces(c), null);
    const f = await tryFace(() => mainFace(c, start, start + dur), null);
    const p = f && onScreen(c, f, start);
    let follow = null;
    if (v.follow && c.type === 'video' && p) {
      const rows = (await facesOn(start, start + dur)).map((r) => [r3(Math.max(0, r.t - start)), r.faces.slice().sort((a, b) => b.w * b.h - a.w * a.h)[0]]).filter((r) => r[1]).map(([t, q]) => [t, q.x + q.w / 2, q.y + q.h / 2, 1]);
      if (rows.length > 3) follow = { path: TCore.smoothPath(rows, 3).map((q) => q.map(Core.r4)), zoom: false };
    }
    let made;
    commit('Ảnh quay quanh', () => {
      made = C().addText({ text: '', name: 'Ảnh quay quanh', start: r3(start), duration: r3(dur), posX: p ? r3(p.x) : 0, yPos: p ? r3(((H / 2 + p.y + p.h * 0.75) / H) * 100) : 48, art: { kind: 'orbit', images: list.map((m) => ({ filePath: m.filePath, id: m.id })), count: Number(v.count) || Math.max(3, list.length), size: Number(v.size), secs: Number(v.secs), radius: Number(v.radius), tilt: Number(v.tilt), dir: v.dir, round: v.round ? 14 : 0 }, ...(follow ? { follow } : {}) });
      C().select(made.id);
    });
    try { await ready(v.q); } catch (err) { C().refresh(); throw err; }
    C().refresh();
    return `Đã đặt ${made.art.count} ảnh quay quanh`;
  }

  // ===== 49. NGƯỜI THU NHỎ TRÊN B-ROLL =====
  const covers = (c) => { const [W, H] = view(); const r = Lop.rectOf(c, 0, W, H); return !Core.hasMask(c) && !c.crop && Math.min(r.w, W) * Math.min(r.h, H) > W * H * 0.5; };
  const broll = () => S().clips.filter((c) => /^V/.test(c.track) && c.track !== 'V1' && isPic(c) && !c.pip && !c.card && !c.behindPerson && covers(c));
  async function shrink(v) {
    const [W, H] = view();
    let ranges;
    const add = [];
    if (v.when === 'cau') {
      const picked = gotLines(v.lines);
      if (!picked.length) throw new Error('Chọn câu cần chuyển cảnh');
      const pool = gotMedia(v.media, ['image', 'video']);
      ranges = picked.map((l) => [l.start, l.start + l.duration]);
      const bare = ranges.filter(([a, b]) => !broll().some((c) => c.start <= a + 0.1 && endOf(c) >= b - 0.1));
      if (bare.length && !pool.length) throw new Error('Chọn ảnh hoặc video làm b-roll cho các câu này');
      bare.forEach(([a, b], i) => add.push([pool[i % pool.length], a, b]));
    } else {
      ranges = broll().map((c) => [c.start, endOf(c)]);
      if (!ranges.length) throw new Error('Chưa có b-roll phủ trên V1, hãy chọn Theo câu để thêm');
    }
    ranges = TCore.mergeRanges(ranges);
    const jobs = [];
    for (const [a, b] of ranges) for (const c of base().filter((x) => hits(x, a, b))) {
      const [from, to] = [Math.max(a, c.start), Math.min(b, endOf(c))];
      if (to - from < 0.15) continue;
      const m = sizeOf(c);
      let item = null;
      if (v.shape === 'nguoi') {
        if (c.type === 'image') throw new Error('Cắt nền cần video người nói');
        const rate = Number(c.speed) || 1;
        item = K.addFile(await K.cutVideo(c, v.q || 320, { span: { file: c.filePath, start: (Number(c.trimStart) || 0) + (from - c.start) * rate, dur: r3((to - from) * rate), fps: K.fps() }, audio: false }), `${c.name} người`, 'video');
      }
      const f = v.shape === 'nguoi' ? null : await tryFace(() => mainFace(c, from, to), null);
      jobs.push({ c, from, to, item, spot: v.shape === 'nguoi' ? Core.cutPlace(m, W, H, (Number(v.size) || 34) / 100 * 1.35, v.at) : Core.pipPlace(f, m, W, H, Math.min(W, H) * (Number(v.size) || 34) / 100, v.at, v.shape) });
    }
    if (!jobs.length) throw new Error('Không có người nói phía dưới b-roll');
    // Khung ở góc dưới đứng ngay trên dòng phụ đề
    const caps = K.captions().filter((c) => ranges.some(([a, b]) => hits(c, a, b))).map((c) => C().textBox(c)).filter((b) => b && b.cy > H * 0.6);
    const floor = [...caps.map((b) => b.cy - b.h / 2), ...zones().filter((z) => z[0] > 0.6 && z[0] < 0.95).map((z) => z[0] * H)];
    if (floor.length && /^duoi/.test(v.at) && v.shape !== 'nguoi') { const top = Math.min(...floor); const side = (Math.min(W, H) * (Number(v.size) || 34)) / 100; jobs.forEach((j) => { j.spot.posY = r3(j.spot.posY - Math.max(0, H - H * 0.1 - (top - 14))); if (H * 0.9 - side < 0) j.spot.posY = 0; }); }
    commit('Người thu nhỏ', () => {
      const s = S();
      s.clips = s.clips.filter((c) => !(c.pip && ranges.some(([a, b]) => hits(c, a, b))));
      add.forEach(([m, a, b]) => {
        const dur = m.type === 'video' ? Math.min(b - a, m.duration) : b - a;
        K.place(m, r3(a), r3(dur), C().freeOverlay(a, dur), { scale: Math.ceil(C().coverScale(m) * 10) / 10, volume: 0, volumeDb: -60, ...(m.type === 'image' ? { effect: 'zoom_in' } : {}) });
      });
      jobs.forEach(({ c, from, to, item, spot }) => {
        // Luôn nằm trên mọi lớp hình đang có ở khoảng đó
        const top = Math.max(1, ...s.clips.filter((x) => /^V/.test(x.track) && hits(x, from, to)).map((x) => Number(x.track.slice(1))));
        const track = `V${top + 1}`;
        C().ensureTrack(track);
        const { box, kind, ...at } = spot;
        const { id, origin, matte, still0, ...rest } = c;
        s.clips.push({ ...rest, ...(item ? { mediaId: item.id, filePath: item.filePath, name: item.name, trimStart: 0, sourceDuration: item.duration } : { trimStart: r3((Number(c.trimStart) || 0) + (from - c.start) * (Number(c.speed) || 1)) }), id: K.newId(), track, start: r3(from), duration: r3(to - from), pip: true, hasAudio: false, volume: 0, volumeDb: -60, keyframes: [], effect: 'none', transition: 'none', fadeIn: 0, fadeOut: 0, crop: undefined, uniformScale: true, rotation: 0, ...at, ...(box ? { cutMask: { kind, box, round: 16, line: { w: 7, color: v.color } } } : {}) });
      });
    });
    return `Đã thu nhỏ người ở ${ranges.length} đoạn`;
  }

  // ===== 50. TRƯỚC VÀ SAU =====
  function split(v) {
    const s = S();
    let two = C().selectedAll().filter(isPic).sort((a, b) => a.start - b.start || a.track.localeCompare(b.track));
    if (Array.isArray(v.clips) && v.clips.length === 2) two = v.clips.map(live).filter(isPic);
    if (two.length !== 2) { const at = baseAt(s.currentTime); const l = base(); const i = Math.max(0, l.indexOf(at)); two = l.slice(i, i + 2); if (two.length < 2) two = l.slice(-2); }
    if (two.length !== 2) throw new Error('Cần hai ảnh hoặc video: trước rồi tới sau');
    const [a, b] = two;
    commit('Trước và sau', () => {
      const [ea, eb] = [endOf(a), endOf(b)];
      const pair = hits(b, a.start, ea) && a.track !== b.track;
      if (!pair) {
        const dur = a.type === 'video' && b.type === 'video' ? Math.min(a.duration, b.duration) : a.type === 'video' ? a.duration : b.type === 'video' ? b.duration : Math.max(a.duration, b.duration, 4);
        const wasBase = b.track === 'V1';
        Object.assign(a, { duration: r3(dur) });
        Object.assign(b, { start: a.start, duration: r3(dur), transition: 'none' });
        b.track = 'V99'; b.track = C().freeOverlay(a.start, dur);
        C().ensureTrack(b.track);
        if (a.track === 'V1' && wasBase) { const cut = Math.max(ea, eb) - endOf(a); s.clips.filter((c) => c.track === 'V1' && c !== a && c.start >= Math.max(ea, eb) - 0.05).forEach((c) => { c.start = r3(Math.max(0, c.start - cut)); }); }
        [a, b].forEach((c) => { const m = media(c.mediaId); if (m && !c.crop) Object.assign(c, { scale: Math.ceil(C().coverScale(m) * 10) / 10, posX: 0, posY: 0, rotation: 0, keyframes: [] }); });
      }
      const top = pair && Number(a.track.slice(1)) > Number(b.track.slice(1)) ? a : b;
      top.cutMask = { kind: 'wipe', dir: v.dir, p: Core.wipePlan(v.kind, top.duration), line: { w: Number(v.w), color: v.color, names: v.names ? (Array.isArray(v.labels) ? v.labels.map(String) : ['Trước', 'Sau']) : null } };
      C().select(top.id);
      C().seek(top.start + top.duration * 0.45);
    });
    return 'Đã ghép trước và sau';
  }

  // ===== 4. MẶT NẠ VẼ TAY =====
  // Đổi qua lại giữa khung xem trước và hình nguồn của clip tại kim phát
  function mapper(c) {
    const [W, H] = view();
    const t = Math.max(0, Math.min(c.duration, S().currentTime - c.start));
    const r = Lop.rectOf(c, t, W, H);
    const a = ((Number(c.rotation) || 0) * Math.PI) / 180;
    const [fx, fy] = [c.flipH ? -1 : 1, c.flipV ? -1 : 1];
    return {
      W, H, r, t, at: Core.maskTime(c, t, mapTime),
      src: (x, y) => { const [dx, dy] = [x - r.cx, y - r.cy]; return { x: ((dx * Math.cos(a) + dy * Math.sin(a)) * fx) / r.w + 0.5, y: ((-dx * Math.sin(a) + dy * Math.cos(a)) * fy) / r.h + 0.5 }; },
      out: (x, y) => { const [dx, dy] = [(x - 0.5) * r.w * fx, (y - 0.5) * r.h * fy]; return [r.cx + dx * Math.cos(a) - dy * Math.sin(a), r.cy + dx * Math.sin(a) + dy * Math.cos(a)]; }
    };
  }
  // Điểm của mặt nạ sau khi dời, phóng theo mốc tại t, và chiều ngược lại. Tính trên hình nguồn w x h
  function warp(m, at, w, h) {
    const k = Core.maskAt(m, at);
    const b = Core.maskBox(m);
    const [cx, cy] = [(b.x + b.w / 2) * w, (b.y + b.h / 2) * h];
    const a = (k.r * Math.PI) / 180;
    return {
      k,
      go: (p) => { const [dx, dy] = [(p.x * w - cx) * k.s, (p.y * h - cy) * k.s]; return { x: (cx + dx * Math.cos(a) - dy * Math.sin(a)) / w + k.x, y: (cy + dx * Math.sin(a) + dy * Math.cos(a)) / h + k.y }; },
      back: (p) => { const [dx, dy] = [(p.x - k.x) * w - cx, (p.y - k.y) * h - cy]; return { x: (cx + (dx * Math.cos(a) + dy * Math.sin(a)) / k.s) / w, y: (cy + (-dx * Math.sin(a) + dy * Math.cos(a)) / k.s) / h }; }
    };
  }
  let board = null;
  function closeBoard() { if (board) { board.end(); board = null; } }
  // Bảng vẽ đè trên khung xem trước. mode: 'free' vẽ liền tay, 'pen' chấm điểm, 'ellipse', 'rect' kéo khung, 'edit' sửa điểm
  function openBoard(c, mode) {
    closeBoard();
    const cv = document.getElementById('previewCanvas');
    const box = document.createElement('div');
    box.className = 'lop-board';
    box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg"><path class="shade"/><path class="line"/><g></g></svg><div class="lop-bar"><button type="button" class="btn-primary" data-ok>Xong</button><button type="button" class="btn-secondary" data-no>Hủy</button></div>`;
    document.body.append(box);
    const svg = box.querySelector('svg');
    const [shadeEl, lineEl, dots] = [svg.querySelector('.shade'), svg.querySelector('.line'), svg.querySelector('g')];
    let map = mapper(c);
    let pts = []; // toạ độ trên khung xem trước khi đang vẽ mới
    let drag = null;
    const old = c.cutMask ? JSON.stringify(c.cutMask) : '';
    const fit = () => { const r = cv.getBoundingClientRect(); Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }); svg.setAttribute('viewBox', `0 0 ${cv.width} ${cv.height}`); };
    const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
    const f1 = (n) => n.toFixed(1);
    // Đường nét của mặt nạ hiện có, vẽ bằng cách ghi lại lệnh vẽ canvas
    const rec = () => { const d = []; const m = map; const P = (x, y) => m.out(x / 1000, y / 1000).map(f1).join(' '); return { d, beginPath() {}, moveTo: (x, y) => d.push(`M${P(x, y)}`), lineTo: (x, y) => d.push(`L${P(x, y)}`), bezierCurveTo: (a, b, p, q, x, y) => d.push(`C${P(a, b)} ${P(p, q)} ${P(x, y)}`), closePath: () => d.push('Z') }; };
    const outline = () => {
      const m = live(c.id).cutMask;
      if (m.kind === 'path') { const r = rec(); Core.traceMask(r, m, map.at, 1000, 1000); return r.d.join(' '); }
      const b = Core.maskBox(m);
      const w = warp(m, map.at, map.r.w, map.r.h);
      const ring = m.kind === 'ellipse' ? Array.from({ length: 48 }, (_, i) => ({ x: b.x + b.w / 2 + (Math.cos((i / 24) * Math.PI) * b.w) / 2, y: b.y + b.h / 2 + (Math.sin((i / 24) * Math.PI) * b.h) / 2 })) : [[0, 0], [1, 0], [1, 1], [0, 1]].map(([p, q]) => ({ x: b.x + b.w * p, y: b.y + b.h * q }));
      return `M${ring.map((p) => { const q = w.go(p); return map.out(q.x, q.y).map(f1).join(' '); }).join('L')}Z`;
    };
    function paint() {
      fit();
      if (mode === 'edit') {
        const m = (live(c.id) || {}).cutMask;
        if (!m) return closeBoard();
        const d = outline();
        shadeEl.setAttribute('d', d); lineEl.setAttribute('d', d);
        const w = warp(m, map.at, map.r.w, map.r.h);
        const b = Core.maskBox(m);
        const grip = w.go({ x: b.x + b.w, y: b.y + b.h });
        dots.innerHTML = `${m.kind === 'path' ? m.pts.map((p, i) => { const q = w.go(p); const [x, y] = map.out(q.x, q.y); return `<circle data-i="${i}" cx="${f1(x)}" cy="${f1(y)}" r="6"/>`; }).join('') : ''}<rect data-grip x="${f1(map.out(grip.x, grip.y)[0] + 4)}" y="${f1(map.out(grip.x, grip.y)[1] + 4)}" width="14" height="14" rx="3"/>`;
        return;
      }
      const d = pts.length ? (mode === 'ellipse' || mode === 'rect' ? (pts.length > 1 ? (mode === 'rect' ? `M${pts[0].join(' ')}H${pts[1][0]}V${pts[1][1]}H${pts[0][0]}Z` : `M${pts[0][0]} ${(pts[0][1] + pts[1][1]) / 2}A${Math.abs(pts[1][0] - pts[0][0]) / 2} ${Math.abs(pts[1][1] - pts[0][1]) / 2} 0 1 1 ${pts[1][0]} ${(pts[0][1] + pts[1][1]) / 2}A${Math.abs(pts[1][0] - pts[0][0]) / 2} ${Math.abs(pts[1][1] - pts[0][1]) / 2} 0 1 1 ${pts[0][0]} ${(pts[0][1] + pts[1][1]) / 2}Z`) : '')
        : `M${pts.map((p, i) => (i && p.h ? `C${f1(pts[i - 1][0] + (pts[i - 1].h ? pts[i - 1].h[0] : 0))} ${f1(pts[i - 1][1] + (pts[i - 1].h ? pts[i - 1].h[1] : 0))} ${f1(p[0] - p.h[0])} ${f1(p[1] - p.h[1])} ${f1(p[0])} ${f1(p[1])}` : `${i ? 'L' : ''}${f1(p[0])} ${f1(p[1])}`)).join(' ')}`) : '';
      shadeEl.setAttribute('d', d); lineEl.setAttribute('d', d);
      dots.innerHTML = mode === 'pen' ? pts.map((p, i) => `<circle data-i="${i}" cx="${f1(p[0])}" cy="${f1(p[1])}" r="6"/>`).join('') : '';
    }
    let settle;
    const done = new Promise((ok, no) => { settle = { ok, no }; });
    const finish = () => {
      if (mode === 'edit') { settle.ok(null); return closeBoard(); }
      let m = null;
      if (mode === 'ellipse' || mode === 'rect') {
        if (pts.length > 1 && Math.abs(pts[1][0] - pts[0][0]) > 8 && Math.abs(pts[1][1] - pts[0][1]) > 8) { const [p, q] = pts.map((z) => map.src(...z)); m = { kind: mode, box: { x: Core.r4(Math.min(p.x, q.x)), y: Core.r4(Math.min(p.y, q.y)), w: Core.r4(Math.abs(p.x - q.x)), h: Core.r4(Math.abs(p.y - q.y)) }, ...(mode === 'rect' ? { round: 10 } : {}) }; }
      } else if (mode === 'pen') {
        if (pts.length > 2) m = { kind: 'path', smooth: false, pts: pts.map((p) => { const q = map.src(p[0], p[1]); if (!p.h) return { x: Core.r4(q.x), y: Core.r4(q.y) }; const e = map.src(p[0] + p.h[0], p[1] + p.h[1]); return { x: Core.r4(q.x), y: Core.r4(q.y), ax: Core.r4(q.x - e.x), ay: Core.r4(q.y - e.y), bx: Core.r4(e.x - q.x), by: Core.r4(e.y - q.y) }; }) };
      } else if (pts.length > 8) { const l = Core.thinPoints(pts.map((p) => map.src(...p))); if (l.length > 2) m = { kind: 'path', smooth: true, pts: l }; }
      if (!m) { pts = []; paint(); return; }
      settle.ok(m); closeBoard();
    };
    const quit = () => { if (mode === 'edit' && live(c.id)) { if (old) live(c.id).cutMask = JSON.parse(old); C().refresh(); } settle.no(new Error('Đã dừng')); closeBoard(); };
    box.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.lop-bar')) return;
      e.preventDefault();
      box.setPointerCapture(e.pointerId);
      const p = at(e);
      if (mode === 'edit') {
        const m = live(c.id).cutMask;
        const i = e.target.dataset.i;
        drag = { p, kind: i !== undefined ? 'pt' : e.target.dataset.grip !== undefined ? 'size' : 'move', i: Number(i), k: Core.maskAt(m, map.at), pts: JSON.parse(JSON.stringify(m.pts || [])), box: { ...(m.box || {}) } };
      } else if (mode === 'pen') {
        if (pts.length > 2 && Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) < 14) return finish();
        pts.push(p); drag = { p };
      } else { pts = [p]; drag = { p }; }
      paint();
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = at(e);
      if (mode === 'edit') {
        const m = live(c.id).cutMask;
        const [a, b] = [map.src(...drag.p), map.src(...p)];
        if (drag.kind === 'pt') { const q = warp(m, map.at, map.r.w, map.r.h).back(b); m.pts[drag.i] = { ...m.pts[drag.i], x: Core.r4(q.x), y: Core.r4(q.y) }; } else if (drag.kind === 'move') {
          if (m.kf && m.kf.length) Core.putKey(m, map.at, { x: drag.k.x + b.x - a.x, y: drag.k.y + b.y - a.y });
          else if (m.kind === 'path') m.pts = drag.pts.map((q) => ({ ...q, x: Core.r4(q.x + b.x - a.x), y: Core.r4(q.y + b.y - a.y) }));
          else m.box = { ...drag.box, x: Core.r4(drag.box.x + b.x - a.x), y: Core.r4(drag.box.y + b.y - a.y) };
        } else {
          const w = Core.maskBox(m);
          const mid = map.out(w.x + w.w / 2 + drag.k.x, w.y + w.h / 2 + drag.k.y);
          const k = Math.max(0.15, Math.hypot(p[0] - mid[0], p[1] - mid[1]) / Math.max(8, Math.hypot(drag.p[0] - mid[0], drag.p[1] - mid[1])));
          Core.putKey(m, map.at, { s: Math.max(0.05, drag.k.s * k) });
          if (m.kf.length === 1 && !drag.hadKeys) m.kf[0].t = map.at;
        }
        C().repaint();
      } else if (mode === 'pen') { const d = [p[0] - drag.p[0], p[1] - drag.p[1]]; pts[pts.length - 1].h = Math.hypot(...d) > 5 ? d : null; } else if (mode === 'free') { const l = pts[pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 2.5) pts.push(p); } else pts[1] = p;
      paint();
    });
    box.addEventListener('pointerup', () => { if (!drag) return; drag = null; if (mode === 'edit') { C().batchSave(); } else if (mode !== 'pen') finish(); });
    box.addEventListener('dblclick', () => { if (mode === 'pen') { while (pts.length > 1 && Math.hypot(pts[pts.length - 1][0] - pts[pts.length - 2][0], pts[pts.length - 1][1] - pts[pts.length - 2][1]) < 4) pts.pop(); finish(); } });
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); quit(); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finish(); } else if (e.key === 'Backspace' && mode === 'pen') { e.preventDefault(); e.stopPropagation(); pts.pop(); paint(); } };
    document.addEventListener('keydown', key, true);
    box.querySelector('[data-ok]').addEventListener('click', finish);
    box.querySelector('[data-no]').addEventListener('click', quit);
    // Kim phát chạy, cửa sổ đổi cỡ: nét vẽ đi theo
    let last = '';
    const tick = setInterval(() => { const r = cv.getBoundingClientRect(); const n = [S().currentTime, r.left, r.top, r.width].join(); if (n === last || drag) return; last = n; if (!live(c.id)) return quit(); map = mapper(live(c.id)); paint(); }, 120);
    board = { end: () => { clearInterval(tick); document.removeEventListener('keydown', key, true); box.remove(); settle.no(new Error('Đã dừng')); C().renderInspector(); }, id: c.id, mode };
    paint();
    return done;
  }
  const inClip = (c) => { const t = S().currentTime; if (t < c.start || t >= endOf(c) - 0.02) C().seek(c.start + Math.min(0.05, c.duration / 2)); };
  async function drawMask(c, v, agent) {
    inClip(c);
    const map = mapper(c);
    let m;
    if (agent) {
      if (Array.isArray(v.points) && v.points.length > 2) m = { kind: 'path', smooth: v.smooth !== false, pts: v.points.map((p) => (Array.isArray(p) ? p : [p.x, p.y])).map(([x, y]) => { const q = map.src(Number(x) * map.W, Number(y) * map.H); return { x: Core.r4(q.x), y: Core.r4(q.y) }; }) };
      else {
        const g = v.region;
        if (!g || !(g.w > 0) || !(g.h > 0)) throw new Error('Cần points [[x, y], ...] hoặc region {x, y, w, h} theo phần của khung hình, từ 0 đến 1');
        const [p, q] = [map.src(g.x * map.W, g.y * map.H), map.src((g.x + g.w) * map.W, (g.y + g.h) * map.H)];
        m = { kind: v.mode === 'rect' ? 'rect' : 'ellipse', box: { x: Core.r4(Math.min(p.x, q.x)), y: Core.r4(Math.min(p.y, q.y)), w: Core.r4(Math.abs(q.x - p.x)), h: Core.r4(Math.abs(q.y - p.y)) } };
      }
      if (![...(m.pts || []).flatMap((p) => [p.x, p.y]), ...Object.values(m.box || {})].every(Number.isFinite)) throw new Error('Tọa độ mặt nạ không hợp lệ');
    } else { say(v.mode === 'pen' ? 'Chấm từng điểm trên khung xem trước' : 'Vẽ trên khung xem trước', null); const drawn = openBoard(c, v.mode); K.onAbort(closeBoard); m = await drawn; }
    return { ...m, feather: Number(v.feather) || 0, invert: Boolean(v.invert) };
  }
  // Bám vật nằm trong mặt nạ bằng bộ theo vết có sẵn, ra các mốc sửa được
  async function chase(c, m) {
    if (c.type !== 'video') throw new Error('Bám vật chỉ dùng cho video');
    inClip(c);
    const at = mapper(c).at;
    const span = K.spanOf(c);
    const b = Core.maskBox(m);
    const k = Core.maskAt(m, at);
    const cl = (x) => Math.max(0, Math.min(1, x));
    const box = { x: cl(b.x + k.x), y: cl(b.y + k.y), w: 0, h: 0 };
    box.w = Math.max(0.02, cl(b.x + k.x + b.w) - box.x); box.h = Math.max(0.02, cl(b.y + k.y + b.h) - box.y);
    const { path, lost } = await K.track(c, box, at - span.start, span, 1);
    const kf = Core.keysFromTrack(path, span.start, at).map((q) => ({ ...q, x: Core.r4(q.x + k.x), y: Core.r4(q.y + k.y), s: Core.r4(q.s * k.s) }));
    return { kf, lost };
  }

  // ===== 53. DỰNG REEL =====
  const speechOf = async (c) => {
    const pcm = await C().api.tools.pcm({ file: c.filePath, start: Number(c.trimStart) || 0, dur: K.sourceDur(c), rate: 16000, ch: 1 });
    if (!pcm.ok) return null;
    const rate = Number(c.speed) || 1;
    return TCore.speechRanges(new Float32Array(pcm.data.buffer, pcm.data.byteOffset, pcm.data.byteLength >> 2), 16000).map(([a, b]) => [c.start + a / rate, Math.min(endOf(c), c.start + b / rate)]);
  };
  const canHear = () => C().aiReady('stt') || Boolean(S().settings.sttLocal && root.FrameLabExt && root.FrameLabExt.whisperReady());
  async function reel(v) {
    const ctx = C();
    const s = S();
    const notes = [];
    const did = [];
    const talk = () => base().filter((c) => c.type === 'video' && c.hasAudio !== false);
    if (!talk().length) {
      const m = ctx.userMedia().find((x) => x.type === 'video' && x.hasAudio);
      if (!m || base().length) throw new Error('Cần một video quay người nói trên V1');
      commit('Dựng reel', () => K.place(m, 0, m.duration, 'V1', {}));
    }
    // 1. Phụ đề theo từng từ
    if (v.subs && !K.captions().length) {
      if (canHear()) {
        for (const c of talk()) {
          try {
            say('Đang nghe lời', null);
            const a = await ctx.api.extractAudio({ inputPath: c.filePath, startSec: Number(c.trimStart) || 0, durationSec: K.sourceDur(c) });
            const res = await ctx.callAi('stt', (cfg) => ctx.api.transcribeAudio({ ...cfg, audioPath: a.audioPath, language: 'auto' }));
            check();
            if ((res.segments || []).length) await ctx.captionsFrom(c, res.segments);
          } catch (err) { check(); notes.push(`chưa nghe được lời: ${err.message}`); break; }
        }
      } else notes.push('chưa có AI nghe lời nên không có phụ đề');
    }
    // 2. Bỏ khoảng lặng, tiếng ừm à
    let voice = [];
    if (v.cut) {
      say('Tìm khoảng lặng', null);
      const cuts = [];
      for (const c of talk()) {
        const on = await speechOf(c);
        check();
        if (!on || !on.length) continue;
        const pad = 0.12;
        let at = c.start;
        on.concat([[endOf(c), endOf(c)]]).forEach(([a, b]) => { const [x, y] = [at === c.start ? at : at + pad, a >= endOf(c) ? endOf(c) : a - pad]; if (y - x >= 0.4) cuts.push([r3(x), r3(y)]); at = b; });
      }
      const words = K.captions().flatMap((c) => (c.words && c.words.length ? ctx.timedWords(c) : []));
      cuts.push(...TCore.fillerRanges(words));
      // Cắt đúng mép khung hình để hình xuất ra không lệch nửa khung
      const f = Number(s.project.fps) || 30;
      cuts.forEach((c) => { c[0] = Math.round(c[0] * f) / f; c[1] = Math.round(c[1] * f) / f; });
      const total = TCore.mergeRanges(cuts).reduce((n, [a, b]) => n + b - a, 0);
      if (total > 0.2 && total < ctx.total() - 1) { K.cutTime(cuts, 'Dựng reel'); did.push(`cắt ${total.toFixed(1)} giây lặng`); }
    }
    for (const c of talk()) voice.push(...(await speechOf(c) || []));
    check();
    const [W, H] = view();
    // 3. Hình phủ kín khung, mặt ở giữa
    if (v.fill) {
      const plan = [];
      for (const c of talk()) {
        const m = media(c.mediaId);
        if (!m || (c.keyframes || []).length || c.crop) continue;
        const full = ctx.coverScale(m);
        if ((Number(c.scale) || 100) >= full * 0.995) continue;
        const f = await tryFace(() => mainFace(c), null, notes);
        const fit = Math.min(W / m.width, H / m.height);
        plan.push([c.id, Core.punchTo({ posX: 0, posY: 0, scale: 100 }, { w: m.width * fit, h: m.height * fit }, f && { x: (f.x + f.w / 2 - 0.5) * m.width * fit, y: (f.y + f.h / 2 - 0.5) * m.height * fit }, W, H, (Math.ceil(full * 10) / 10) / 100)]);
      }
      if (plan.length) commit('Dựng reel', () => plan.forEach(([id, p]) => Object.assign(live(id), { posX: r3(p.posX), posY: r3(p.posY), scale: r3(p.scale) })));
    }
    // 4. Câu cần nhấn; chưa có phụ đề thì lấy các đoạn nói dài
    const total = ctx.total();
    const count = Math.max(1, Math.min(8, Math.round(total / 9)));
    let keys = await chooseLines(count);
    if (!keys.length) keys = voice.filter(([a, b]) => b - a > 0.8).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, count).map(([a, b]) => ({ start: a, duration: Math.min(3, b - a), text: '' })).sort((a, b) => a.start - b.start);
    if (v.zoom && keys.length) { const go = await punch(keys, 118, notes); commit('Dựng reel', go); did.push(`phóng ${keys.length} chỗ`); }
    // 5. Ảnh thành thẻ, video thừa thành b-roll
    if (v.pics) {
      const used = new Set(s.clips.map((c) => c.mediaId));
      const free = ctx.userMedia().filter((m) => !used.has(m.id) && !m.made && !/^Logo /.test(m.name));
      const go = await cards(keys, free.filter((m) => m.type === 'image'), notes);
      const films = free.filter((m) => m.type === 'video');
      const caps = K.captions();
      const rest = Core.keyLines(caps.filter((c) => c.start > 1.5 && !keys.some((k) => hits(c, k.start, k.start + 4))), films.length, 5);
      commit('Dựng reel', () => {
        go();
        rest.forEach((l, i) => { const m = films[i]; const dur = Math.min(3, m.duration, Math.max(1.4, l.duration)); K.place(m, l.start, r3(dur), ctx.freeOverlay(l.start, dur), { scale: Math.ceil(ctx.coverScale(m) * 10) / 10, volume: 0, volumeDb: -60 }); });
      });
      const n = Math.min(keys.length, free.filter((m) => m.type === 'image').length) + rest.length;
      if (n) did.push(`chèn ${n} ảnh, b-roll`);
    }
    // 6. Kiểu phụ đề
    const caps = K.captions();
    if (v.subs && caps.length) {
      commit('Dựng reel', () => caps.forEach((c) => { if (!(Number(c.strokeWidth) > 0) && !c.bgColor && !c.mg && (!c.captionAnim || c.captionAnim === 'none')) Object.assign(c, { fontFamily: 'Montserrat', fontSize: Math.max(38, Number(c.fontSize) || 36), strokeWidth: 6, strokeColor: '#000000', hot: TCore.guessKeywords(c.text), hotColor: '#ffd60a', wrapWidth: 82 }); }));
      did.push(`${caps.length} câu phụ đề`);
    }
    // 7. Nhạc nền nhỏ đi khi có lời
    if (v.music !== 'khong' && !s.clips.some((c) => c.type === 'audio' && !c.disabled && c.duration > 15)) {
      const song = Library.MUSIC.find((x) => x.id === v.music) || Library.MUSIC.filter((x) => x.duration > 40 && (!v.music || x.cat === v.music))[0] || Library.MUSIC[0];
      say('Thêm nhạc', null);
      const res = await ctx.api.importLibraryAsset(song.file);
      if (res && res.ok) {
        const m = K.addFile(res, song.name, 'audio');
        const spans = TCore.duckSpans(caps.length ? caps.map((c) => [c.start, endOf(c)]) : voice);
        commit('Dựng reel', () => {
          let at = 0;
          TCore.fitMusic(m.duration, [], total).forEach((p, i, l) => { K.place(m, r3(at), p.dur, null, { trimStart: p.from, volumeDb: -10, volume: 32, duck: { to: 0.3, spans }, fadeIn: i ? 0.05 : 0.4, fadeOut: i === l.length - 1 ? Math.min(1.5, p.dur / 3) : 0.05 }); at += p.dur; });
        });
        did.push('nhạc');
      } else notes.push('chưa lấy được nhạc');
    }
    // 8. Khung kênh đã lưu
    const ch = channels()[0];
    if (v.frame && ch && !s.clips.some((c) => c.art && c.art.kind === 'frame')) { commit('Dựng reel', () => putFrame(ch)); did.push('khung kênh'); }
    // 9. Chữ tránh mặt, tính sau cùng vì hình đã phóng và có khung
    if (v.dodge && K.captions().length) { const r = await tryFace(() => dodge(), null, notes); if (r) { commit('Dựng reel', r.apply); did.push('chữ tránh mặt'); } }
    s.currentTime = 0;
    ctx.select(null);
    return { did, notes };
  }

  // ===== 55. GÓI CHỮ =====
  const PACKS = [...Lop.PACK, Lop.REPLY];
  function addPack(id, o = {}) {
    const p = Lop.packOf(id);
    if (!p) throw new Error(`Không có gói chữ "${id}"`);
    const s = S();
    const isReply = id === Lop.REPLY.id;
    const at = Number.isFinite(Number(o.start)) && o.start !== undefined && o.start !== '' ? Math.max(0, Number(o.start)) : s.currentTime;
    const dur = Math.max(0.5, Number(o.duration) || 3);
    const av = o.avatar && (media(o.avatar) || {}).filePath;
    let c;
    commit('Gói chữ', () => {
      c = C().addText({ text: String(o.text || p.sample), start: r3(at), duration: dur, fontFamily: p.font, fontSize: p.size, color: o.color || p.color, rotation: p.rot || 0, wrapWidth: isReply ? 80 : 86, yPos: isReply ? 24 : 30, art: { kind: isReply ? 'reply' : 'title', style: id, color2: o.color2 || p.color2, pop: true, ...(isReply ? { name: o.name || '@ban_xem', avatarPath: av || '', color3: '#ff7a59' } : {}) } });
      C().select(c.id);
      if (s.currentTime < at || s.currentTime >= at + dur) C().seek(at + 0.4);
    });
    return c;
  }
  async function packPanel(box) {
    box.className = 'lop-pack';
    box.innerHTML = PACKS.map((p) => `<button type="button" data-pack="${p.id}" title="${esc(p.name)}"><canvas width="300" height="170"></canvas><span>${esc(p.name)}</span></button>`).join('');
    box.querySelectorAll('[data-pack]').forEach((b) => b.addEventListener('click', () => { const c = addPack(b.dataset.pack); if (S().currentTime < c.start + 0.36) C().seek(c.start + 0.4); C().refresh(); }));
    await C().loadFonts(PACKS.map((p) => p.font)).catch(() => {});
    box.querySelectorAll('canvas').forEach((cv, i) => {
      const p = PACKS[i];
      const x = cv.getContext('2d');
      x.clearRect(0, 0, 300, 170);
      const isReply = p === Lop.REPLY;
      Lop.draw(x, { type: 'text', text: p.sample, fontFamily: p.font, fontSize: isReply ? 21 : p.size * 1.02, color: p.color, rotation: p.rot || 0, wrapWidth: 90, yPos: 50, scale: 100, opacity: 100, art: { kind: isReply ? 'reply' : 'title', style: p.id, color2: p.color2, name: '@ban_xem' } }, 1, 300, 170, 1);
    });
  }

  // ===== BẢNG CHI TIẾT =====
  const sw = (key, on, name, sub = '', off = false) => `<div class="cc-feature-row"><div class="cc-feature-info"><span class="cc-feature-title">${name}</span>${sub !== null ? `<span class="cc-feature-sub" data-lop-sub="${key}">${sub}</span>` : ''}</div><label class="cc-switch"><input type="checkbox" data-lop="${key}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''} /><span class="cc-switch-slider"></span></label></div>`;
  const slide = (key, name, lo, hi, val, step = 1) => `<div class="cc-row"><span class="cc-label">${name}</span><input type="range" class="cc-slider" data-lop="${key}" min="${lo}" max="${hi}" step="${step}" value="${val}" /><input type="number" class="cc-num-box" data-lop="${key}" min="${lo}" max="${hi}" step="${step}" value="${val}" /></div>`;
  const tint = (key, name, val) => `<div class="cc-row"><span class="cc-label">${name}</span><input type="color" class="lop-color" data-lop="${key}" value="${esc(val)}" /></div>`;
  const word = (key, name, val) => `<div class="cc-row"><span class="cc-label">${name}</span><input type="text" class="text-input" data-lop="${key}" value="${esc(val)}" /></div>`;
  const pick = (key, name, list, val) => `<div class="cc-row"><span class="cc-label">${name}</span><select class="select-input" data-lop="${key}">${list.map(([id, n]) => `<option value="${esc(id)}" ${String(id) === String(val) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
  const btns = (list) => `<div class="lop-btns">${list.map(([id, n, on]) => `<button type="button" class="btn-secondary ${on ? 'active' : ''}" data-lop-do="${id}">${n}</button>`).join('')}</div>`;
  const section = (title, body) => `<div class="cc-section lop-sec"><div class="cc-sec-head"><span class="cc-sec-title">${title}</span></div>${body}</div>`;
  let backJob = '';
  const backNote = (c) => { const s = backJob && Tools.status(); return s ? `${s.note}${Number.isFinite(s.value) ? ` ${Math.round(s.value * 100)}%` : '…'}` : !c.behindPerson ? '' : lacking(c) ? 'Cần tách thêm, tự làm khi xuất' : 'Đã áp dụng'; };
  function showJob() { if (!C()) return; const el = document.querySelector('[data-lop-sub="back"]'); const c = C() && C().selected(); if (el && c) el.textContent = backNote(c); }
  function maskHtml(c) {
    const m = c.cutMask;
    const has = Core.hasMask(c);
    if (has && m.kind === 'wipe') {
      const t = Math.max(0, Math.min(c.duration, S().currentTime - c.start));
      const near = (m.p || []).some((k) => Math.abs(k.t - t) < 0.05);
      const l = m.line || { w: 0 };
      return section('Vạch trước sau', `${slide('wv', 'Vị trí', 0, 100, Math.round(Core.wipeAt(m, t) * 100))}
        ${pick('wdir', 'Hướng', [['ngang', 'Ngang'], ['doc', 'Dọc']], m.dir || 'ngang')}${slide('lw', 'Vạch', 0, 20, l.w || 0)}${tint('lc', 'Màu vạch', l.color || '#ffffff')}
        ${word('n0', 'Nhãn trước', (l.names || [])[0] || '')}${word('n1', 'Nhãn sau', (l.names || [])[1] || '')}
        ${btns([['wquet', 'Quét'], ['wlac', 'Qua lại'], ['wgiua', 'Đứng giữa'], ...(near && m.p.length > 1 ? [['wdel', 'Xóa mốc']] : []), ['off', 'Bỏ']])}`);
    }
    if (!has) return section('Mặt nạ vẽ', btns([['free', 'Vẽ tay'], ['pen', 'Chấm điểm'], ['ellipse', 'Tròn'], ['rect', 'Chữ nhật']]));
    const at = mapper(c).at;
    const near = (m.kf || []).some((k) => Math.abs(k.t - at) < 0.05);
    const l = m.line || { w: 0, color: '#ffffff' };
    return section('Mặt nạ vẽ', `${slide('feather', 'Viền mềm', 0, 100, Number(m.feather) || 0)}${m.kind === 'rect' ? slide('round', 'Bo góc', 0, 50, Number(m.round ?? 12)) : ''}${slide('lw', 'Nét viền', 0, 30, l.w || 0)}${l.w ? tint('lc', 'Màu viền', l.color || '#ffffff') : ''}${sw('invert', m.invert, 'Đảo vùng', null)}
      ${btns([['edit', 'Sửa nét', board && board.id === c.id && board.mode === 'edit'], ...(c.type === 'video' ? [['chase', 'Bám vật']] : []), ['key', near ? 'Xóa mốc' : 'Thêm mốc', near], ...((m.kf || []).length ? [['nokey', 'Bỏ bám']] : []), ['off', 'Xóa']])}`);
  }
  const artHtml = {
    title: (c) => section('Gói chữ', `${pick('style', 'Kiểu', Lop.PACK.map((p) => [p.id, p.name]), c.art.style)}${tint('color2', 'Màu phụ', c.art.color2 || '#ffffff')}${sw('pop', c.art.pop, 'Bật nảy khi vào', null)}`),
    reply: (c) => section('Thẻ bình luận', `${word('name', 'Tên', c.art.name || '')}${tint('color2', 'Màu nền', c.art.color2 || '#ffffff')}${tint('color3', 'Màu ảnh', c.art.color3 || '#ff7a59')}${btns([['avatar', c.art.avatarPath ? 'Đổi ảnh' : 'Ảnh đại diện'], ...(c.art.avatarPath ? [['noavatar', 'Bỏ ảnh']] : [])])}${sw('pop', c.art.pop, 'Bật nảy khi vào', null)}`),
    frame: (c) => section('Khung kênh', `${pick('style', 'Kiểu', Lop.FRAMES.map((f) => [f.id, f.name]), c.art.style)}${word('sub', 'Dòng phụ', c.art.sub || '')}${tint('acolor', 'Màu', c.art.color)}${sw('bar', c.art.bar, 'Thanh tiến độ', null)}${btns([['logo', c.art.logoPath ? 'Đổi logo' : 'Logo'], ...(c.art.logoPath ? [['nologo', 'Bỏ logo']] : []), ['save', 'Lưu kênh']])}`),
    orbit: (c) => section('Ảnh quay quanh', `${slide('count', 'Số ảnh', 1, 12, c.art.count)}${slide('size', 'Cỡ', 5, 60, c.art.size)}${slide('secs', 'Giây mỗi vòng', 1, 20, c.art.secs, 0.5)}${slide('radius', 'Bán kính', 10, 90, c.art.radius)}${slide('tilt', 'Độ nghiêng', 0, 80, c.art.tilt)}${pick('dir', 'Chiều', [['phai', 'Sang phải'], ['trai', 'Sang trái']], c.art.dir)}${slide('round', 'Bo góc', 0, 50, c.art.round)}`)
  };
  function inspector(c, body, tab) {
    if (!C() || c.type === 'audio' || c.type === 'adjustment' || (c.type !== 'text' && tab !== 'video') || (c.type === 'text' && S().textInspectorTab === 'effects')) return;
    if (body.querySelector('.lop-wrap')) return;
    const el = document.createElement('div');
    el.className = 'lop-wrap';
    const isText = c.type === 'text';
    const art = isText && c.art && artHtml[c.art.kind];
    el.innerHTML = `${art ? art(c) : ''}${c.track !== 'V1' && !(c.art && ['frame', 'orbit'].includes(c.art.kind)) ? `<div class="cc-section lop-sec">${sw('back', c.behindPerson, 'Sau người', backNote(c))}${c.behindPerson && !backJob && lacking(c) ? btns([['more', 'Tách tiếp']]) : ''}</div>` : ''}${isText ? '' : maskHtml(c)}`;
    const near = body.querySelector(isText ? '#inspTextContent' : '#inspMaskShape');
    const home = near && near.closest('.cc-section');
    // Đang có mặt nạ thì đưa lên đầu cho dễ chỉnh
    const top = !isText && Core.hasMask(c) && body.querySelector('.cc-section');
    if (top) top.before(el); else if (home) home.after(el); else body.append(el);
    // Kéo thanh trượt: một mốc hoàn tác cho cả lượt kéo
    let saved = false;
    const keep = (label) => { if (!saved) { saved = true; C().pushHistory(label); } };
    const set = {
      feather: (m, v) => { m.feather = v; }, round: (m, v) => { m.round = v; }, invert: (m, v) => { m.invert = v; },
      lw: (m, v) => { m.line = { color: '#ffffff', ...(m.line || {}), w: v }; }, lc: (m, v) => { m.line = { ...(m.line || {}), color: v }; },
      n0: (m, v) => { m.line = { w: 0, ...(m.line || {}) }; m.line.names = [v, (m.line.names || [])[1] || '']; }, n1: (m, v) => { m.line = { w: 0, ...(m.line || {}) }; m.line.names = [(m.line.names || [])[0] || '', v]; },
      wdir: (m, v) => { m.dir = v; }, wv: (m, v, x) => { const t = r3(Math.max(0, Math.min(x.duration, S().currentTime - x.start))); if ((m.p || []).length < 2) m.p = [{ t: 0, v: v / 100 }]; else m.p = [...m.p.filter((k) => Math.abs(k.t - t) > 0.05), { t, v: v / 100 }].sort((a, b) => a.t - b.t); }
    };
    el.querySelectorAll('[data-lop]').forEach((inp) => {
      const key = inp.dataset.lop;
      const live1 = inp.type === 'range' || inp.type === 'color' || inp.type === 'text';
      inp.addEventListener('pointerdown', () => { saved = false; });
      inp.addEventListener('focus', () => { saved = false; });
      inp.addEventListener(live1 ? 'input' : 'change', async () => {
        const x = live(c.id);
        if (!x) return;
        const val = inp.type === 'checkbox' ? inp.checked : ['range', 'number'].includes(inp.type) ? lim(inp.value, Number(inp.min), Number(inp.max), Number(inp.min)) : inp.value;
        if (key === 'back') {
          if (Tools.busy()) { inp.checked = !val; return C().toast('Đang có một công cụ chạy'); }
          backJob = c.id;
          try { await K.asJob('sau-nguoi', () => setBack(x, val)); } catch (err) { C().toast(/Đã dừng/.test(err.message) ? 'Đã dừng' : err.message); } finally { backJob = ''; }
          return C().renderInspector();
        }
        keep('Chỉnh lớp');
        if (x.art) { const k = key === 'acolor' ? 'color' : key; x.art = { ...x.art, [k]: val }; if (k === 'style' && x.art.kind === 'title') { const p = Lop.packOf(val); Object.assign(x, { fontFamily: p.font, color: p.color, rotation: p.rot || 0 }); x.art.color2 = p.color2; } } else set[key](x.cutMask, val, x);
        el.querySelectorAll(`[data-lop="${key}"]`).forEach((q) => { if (q !== inp && q.type !== 'checkbox') q.value = val; });
        C().batchSave(); C().repaint();
        if (inp.tagName === 'SELECT' || inp.type === 'checkbox') C().renderInspector();
      });
    });
    const askFile = async (fn) => { const f = await C().api.tools.pick('image'); if (!f.ok) { if (!f.canceled) C().toast(f.error); return; } const [m] = C().addMediaItems([{ name: f.files[0].name, filePath: f.files[0].filePath, probe: f.files[0].probe }]); C().pushHistory('Chỉnh lớp'); fn(live(c.id), m); C().refresh(); };
    const change = (label, fn) => { commit(label, () => fn(live(c.id))); };
    const DO = {
      more: async () => { backJob = c.id; try { await K.asJob('sau-nguoi', () => ready()); } catch (err) { C().toast(/Đã dừng/.test(err.message) ? 'Đã dừng' : err.message); } finally { backJob = ''; C().refresh(); } },
      off: () => { closeBoard(); change('Xóa mặt nạ', (x) => { delete x.cutMask; }); },
      edit: () => { if (board && board.id === c.id) return closeBoard(); inClip(c); C().pushHistory('Sửa mặt nạ'); openBoard(live(c.id), 'edit').catch(() => {}); C().renderInspector(); },
      chase: () => Tools.run('mat-na-ve', {}, 'chase').then(() => C().renderInspector()),
      key: () => change('Mốc mặt nạ', (x) => { const at = mapper(x).at; const m = x.cutMask; const l = (m.kf || []).filter((k) => Math.abs(k.t - at) >= 0.05); if (l.length < (m.kf || []).length) m.kf = l; else Core.putKey(m, at, {}); }),
      nokey: () => change('Bỏ bám', (x) => { delete x.cutMask.kf; }),
      wdel: () => change('Xóa mốc', (x) => { const t = S().currentTime - x.start; x.cutMask.p = x.cutMask.p.filter((k) => Math.abs(k.t - t) >= 0.05); }),
      avatar: () => askFile((x, m) => { x.art = { ...x.art, avatarPath: m.filePath }; }), noavatar: () => change('Bỏ ảnh', (x) => { x.art = { ...x.art, avatarPath: '' }; }),
      logo: () => askFile((x, m) => { x.art = { ...x.art, logoPath: m.filePath }; }), nologo: () => change('Bỏ logo', (x) => { x.art = { ...x.art, logoPath: '' }; }),
      save: () => { const x = live(c.id); saveChannel({ name: x.text, sub: x.art.sub, style: x.art.style, color: x.art.color, bar: x.art.bar, logo: x.art.logoPath, font: x.fontFamily }); C().toast('Đã lưu kênh'); }
    };
    ['free', 'pen', 'ellipse', 'rect'].forEach((k) => { DO[k] = () => { C().select(c.id); Tools.run('mat-na-ve', { mode: k, chase: false }); }; });
    ['quet', 'lac', 'giua'].forEach((k) => { DO[`w${k}`] = () => change('Vạch chạy', (x) => { x.cutMask.p = Core.wipePlan(k, x.duration); }); });
    el.querySelectorAll('[data-lop-do]').forEach((b) => b.addEventListener('click', () => { if (Tools.busy()) return C().toast('Đang có một công cụ chạy'); DO[b.dataset.lopDo](); }));
  }
  function saveChannel(d) { C().setSetting('channels', [d, ...channels().filter((x) => x.name !== d.name)].slice(0, 30)); }

  // ===== THẺ CÔNG CỤ =====
  const IC = {
    back: '<rect x="3" y="4" width="13" height="10" rx="1.500"/><circle cx="16.500" cy="12" r="3"/><path d="M10.500 21c.6-3.500 3-5 6-5s4.900 1.500 5 5"/>',
    orbit: '<circle cx="12" cy="9" r="3"/><path d="M7 19c.5-3.500 2.500-5 5-5s4.500 1.500 5 5"/><path d="M4.500 9C1 11.500 2 14 6 15M19.500 9c3.500 2.500 2.500 5-1.500 6"/><rect x="2" y="4" width="4" height="4" rx="1"/><rect x="18" y="4" width="4" height="4" rx="1"/>',
    key: '<path d="M3 8V4h4M21 8V4h-4M3 16v4h4M21 16v4h-4"/><circle cx="12" cy="10" r="2.500"/><path d="M8 17c.4-2.500 2-3.500 4-3.500s3.600 1 4 3.500"/>',
    pip: '<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="16" cy="14.500" r="3.500"/><path d="M5 8h7M5 11h4"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 2v20M9 10l-2 2 2 2M15 10l2 2-2 2"/>',
    frame: '<rect x="3" y="2.500" width="18" height="19" rx="2"/><path d="M3 7.500h18M3 18.500h11"/><circle cx="6.500" cy="5" r=".8"/>',
    dodge: '<circle cx="12" cy="7.500" r="4"/><path d="M4 16h16M7 20h10"/><path d="M19 6l2.500 2.500L19 11" opacity=".6"/>',
    reel: '<rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M10.500 9l4 2.500-4 2.500z"/><path d="M2.500 7v10M21.500 7v10"/>',
    pack: '<path d="M4 5h10l6 6v8H4z"/><path d="M8 10h5M10.500 10v6"/>',
    mask: '<path d="M5 14c-3-5 1-10 6-9s9 1 8 7-4 8-8 7-4-2-6-5z" stroke-dasharray="3 2.500"/><circle cx="5" cy="14" r="1.500"/><circle cx="11" cy="5" r="1.500"/><circle cx="19" cy="12" r="1.500"/>'
  };
  const styleCards = (key, list, def) => ({ t: 'cards', key, def, list: () => list });
  const kenh = {
    t: 'own', key: 'kenh', def: '', agent: `kênh đã lưu: tên`,
    html: () => (channels().length ? `<div class="tool-list">${channels().map((c) => `<div class="tool-row" data-kenh="${esc(c.name)}"><span>${esc(c.name)}</span><button type="button" class="tool-x" data-kenh-del="${esc(c.name)}" title="Xóa kênh"><em class="ic ic-x"></em></button></div>`).join('')}</div>` : ''),
    bind(el, v, redo) {
      el.querySelectorAll('[data-kenh]').forEach((b) => b.addEventListener('click', (e) => {
        const c = channels().find((x) => x.name === b.dataset.kenh);
        if (e.target.closest('[data-kenh-del]')) { C().setSetting('channels', channels().filter((x) => x !== c)); return redo(); }
        Object.assign(v, { name: c.name, sub: c.sub || '', style: c.style, color: c.color, bar: c.bar !== false, logo: c.logo || '' }); redo();
      }));
    }
  };
  const logoPick = {
    t: 'own', key: 'logo', def: '', agent: 'mediaId của ảnh logo',
    html: (v) => `<div class="tool-field"><label>Logo</label><button type="button" class="tool-logo" data-lg>${v.logo ? `<img src="${esc(C().fileUrl(v.logo))}" alt="" />` : '<em class="ic ic-plus"></em>'}</button>${v.logo ? '<button type="button" class="btn-secondary" data-nolg>Bỏ</button>' : ''}</div>`,
    bind(el, v, redo) {
      el.querySelector('[data-lg]').addEventListener('click', async () => { const f = await C().api.tools.pick('image'); if (f.ok) { v.logo = f.files[0].filePath; redo(); } else if (!f.canceled) C().toast(f.error); });
      const no = el.querySelector('[data-nolg]');
      if (no) no.addEventListener('click', () => { v.logo = ''; redo(); });
    }
  };
  const moods = () => [...new Set(Library.MUSIC.map((x) => x.cat))];
  const LIST = [
    { id: 'sau-nguoi', g: 0, name: 'Lớp sau người', icon: IC.back, opts: [K.QUALITY], actions: [['run', 'Đặt sau người'], ['off', 'Đưa ra trước']], run: (v, act) => setBack(C().selected(), act !== 'off', v.q) },
    { id: 'anh-quay', g: 0, name: 'Ảnh quay quanh người', icon: IC.orbit, opts: [pics('images', ['image'], 'Ảnh'), rng('count', 'Số ảnh', 1, 12, 5), rng('size', 'Cỡ', 5, 60, 22, '%'), rng('secs', 'Mỗi vòng', 1, 20, 6, 's'), rng('radius', 'Bán kính', 10, 90, 38, '%'), rng('tilt', 'Độ nghiêng', 0, 80, 22, '%'), rng('len', 'Độ dài', 2, 30, 6, 's'), seg('dir', 'Chiều', [['phai', 'Sang phải'], ['trai', 'Sang trái']]), chk('round', 'Bo góc, đổ bóng', true), chk('follow', 'Đi theo người', false), K.QUALITY], run: orbitAround },
    { id: 'nguoi-nho', g: 0, name: 'Người thu nhỏ', icon: IC.pip, opts: [seg('shape', 'Khung', [['tron', 'Tròn'], ['bo', 'Bo góc'], ['nguoi', 'Cắt nền']]), seg('at', 'Vị trí', Core.CORNERS, 'duoi-phai'), rng('size', 'Cỡ', 18, 70, 34, '%'), { ...col('color', 'Màu viền', '#ffffff'), when: (v) => v.shape !== 'nguoi' }, { ...seg('when', 'Lúc nào', [['broll', 'Khi có b-roll'], ['cau', 'Theo câu']]), now: false }, { ...lines('lines'), when: (v) => v.when === 'cau' }, { ...pics('media', ['image', 'video'], 'B-roll'), when: (v) => v.when === 'cau' }, { ...K.QUALITY, when: (v) => v.shape === 'nguoi' }], run: shrink },
    { id: 'truoc-sau', g: 0, name: 'Trước và sau', icon: IC.split, opts: [seg('dir', 'Vạch chạy', [['ngang', 'Ngang'], ['doc', 'Dọc']]), seg('kind', 'Cách chạy', [['quet', 'Quét'], ['lac', 'Qua lại'], ['giua', 'Đứng giữa']]), rng('w', 'Vạch', 0, 20, 5), col('color', 'Màu vạch', '#ffffff'), chk('names', 'Nhãn Trước, Sau', true), { t: 'own', key: 'clips', def: null, agent: '[mã clip trước, mã clip sau]', html: () => '', when: () => false }, { t: 'own', key: 'labels', def: null, agent: '[nhãn trước, nhãn sau]', html: () => '', when: () => false }], run: split },
    { id: 'mat-na-ve', g: 0, name: 'Mặt nạ vẽ tay', icon: IC.mask, region: true, opts: [seg('mode', 'Cách vẽ', [['free', 'Vẽ tay'], ['pen', 'Chấm điểm'], ['ellipse', 'Tròn'], ['rect', 'Chữ nhật']]), rng('feather', 'Viền mềm', 0, 100, 12), chk('invert', 'Đảo vùng', false), chk('chase', 'Bám theo vật', false), { t: 'own', key: 'points', def: null, agent: '[[x, y], ...] theo phần của khung hình 0 đến 1', html: () => '', when: () => false }], actions: [['run', 'Vẽ'], ['chase', 'Bám vật'], ['off', 'Xóa mặt nạ']], async run(v, act) {
      const c = K.visual();
      if (act === 'off') { commit('Xóa mặt nạ', () => { delete live(c.id).cutMask; }); return 'Đã xóa mặt nạ'; }
      let m = act === 'chase' ? c.cutMask : null;
      if (act === 'chase' && (!Core.hasMask(c) || m.kind === 'wipe')) throw new Error('Vẽ mặt nạ trước');
      if (!m) { m = await drawMask(c, { ...v, region: K.regionOf() }, K.byAgent()); commit('Mặt nạ vẽ', () => { live(c.id).cutMask = m; C().select(c.id); }); }
      if (act !== 'chase' && !v.chase) return 'Đã đặt mặt nạ';
      const { kf, lost } = await chase(live(c.id), m);
      commit('Mặt nạ bám vật', () => { const x = live(c.id); if (x && x.cutMask) x.cutMask = { ...x.cutMask, kf }; });
      return lost > 0.25 ? 'Vật bị khuất nhiều, nên vẽ lại ở chỗ rõ hơn' : `Đã bám theo vật, ${kf.length} mốc`;
    } },
    { id: 'tranh-mat', g: 2, name: 'Chữ tránh mặt', icon: IC.dodge, opts: [], async run() {
      const r = await dodge();
      if (!r.moves.length) return r.faces ? 'Chữ không che mặt' : 'Không thấy khuôn mặt nào';
      commit('Chữ tránh mặt', r.apply);
      return `Đã dời ${r.moves.length} chữ`;
    } },
    { id: 'goi-chu', g: 2, name: 'Gói chữ', icon: IC.pack, opts: [styleCards('style', PACKS.map((p) => [p.id, p.name]), PACKS[0].id), txt('text', 'Chữ', 'Nội dung', 2), { ...txt('name', 'Tên người bình luận', '@ten', 1), when: (v) => v.style === 'tra-loi' }, ...['start', 'duration', 'color', 'color2', 'avatar'].map((k) => ({ t: 'own', key: k, def: '', agent: { start: 'giây bắt đầu', duration: 'số giây', color: 'màu chữ', color2: 'màu phụ', avatar: 'mediaId ảnh đại diện' }[k], html: () => '', when: () => false }))], go: 'Thêm chữ', run(v) { addPack(v.style, v); return 'Đã thêm chữ'; } },
    { id: 'dung-reel', g: 3, name: 'Dựng reel từ video nói', icon: IC.reel, opts: [chk('cut', 'Cắt lặng, bỏ ừm à', true), chk('subs', 'Phụ đề', true), chk('fill', 'Phủ kín khung', true), chk('zoom', 'Phóng vào câu hay', true), chk('pics', 'Ảnh, b-roll trong dự án', true), chk('frame', 'Khung kênh đã lưu', true), chk('dodge', 'Chữ tránh mặt', true), { t: 'sel', key: 'music', label: 'Nhạc', list: [['', 'Tự chọn'], ...moods().map((m) => [m, m]), ['khong', 'Không nhạc']], def: '' }], go: 'Dựng reel', async run(v) {
      const keep = JSON.stringify(S().clips);
      C().batch.begin('Dựng reel');
      try {
        const { did, notes } = await reel(v);
        C().refresh();
        return `${did.length ? `Đã ${did.join(', ')}` : 'Không có gì để dựng'}${notes.length ? `. Còn ${notes.join(', ')}` : ''}`;
      } catch (err) { S().clips = JSON.parse(keep); C().refresh(); throw err; } finally { C().batch.end(); }
    } },
    { id: 'nhan-cau', g: 3, name: 'Nhấn câu quan trọng', icon: IC.key, opts: [{ ...seg('pick', 'Chọn câu', [['tu', 'Tự chọn'], ['tay', 'Chọn tay']]) }, { ...rng('count', 'Số câu', 1, 10, 3), when: (v) => v.pick === 'tu' }, { ...lines('lines'), when: (v) => v.pick === 'tay' }, rng('zoom', 'Phóng', 100, 160, 120, '%'), pics('images', ['image', 'video'], 'Thẻ ảnh bật lên')], async run(v) {
      const own = gotLines(v.lines);
      const list = v.pick === 'tay' || own.length ? own : await chooseLines(Number(v.count) || 3);
      if (!list.length) throw new Error(v.pick === 'tay' ? 'Chọn câu cần nhấn' : 'Cần có chú thích, hãy tạo ở tab Chú thích trước');
      const notes = [];
      const go = v.zoom > 100 ? await punch(list, Number(v.zoom), notes) : () => {};
      const items = gotMedia(v.images, ['image', 'video']);
      let put = () => {};
      if (items.length) { put = await cards(list, list.map((_, i) => items[i % items.length]), notes); }
      commit('Nhấn câu', () => { S().clips = S().clips.filter((c) => !(c.card && list.some((l) => Math.abs(c.start - l.start) < 0.05))); go(); put(); });
      return `Đã nhấn ${list.length} câu${notes.length ? `, ${notes.join(', ')}` : ''}`;
    } },
    { id: 'khung-kenh', g: 3, name: 'Khung kênh', icon: IC.frame, opts: [kenh, styleCards('style', Lop.FRAMES.map((f) => [f.id, f.name]), 'thanh'), txt('name', 'Tên kênh', 'Tên kênh', 1), txt('sub', 'Dòng phụ', '@kenh hoặc chủ đề', 1), logoPick, col('color', 'Màu', '#ff3b5c'), chk('bar', 'Thanh tiến độ', true)], actions: [['run', 'Đặt khung'], ['save', 'Lưu kênh'], ['off', 'Bỏ khung']], async run(v, act) {
      if (act === 'off') { commit('Bỏ khung kênh', () => { S().clips = S().clips.filter((c) => !(c.art && c.art.kind === 'frame')); }); return 'Đã bỏ khung'; }
      const old = v.kenh && channels().find((c) => c.name === v.kenh);
      if (v.kenh && !old) throw new Error(`Chưa lưu kênh "${v.kenh}"${channels().length ? `, đang có ${channels().map((c) => c.name).join(', ')}` : ''}`);
      const m = v.logo && media(v.logo);
      const d = old || { name: String(v.name).replace(/\s+/g, ' ').trim(), sub: String(v.sub).replace(/\s+/g, ' ').trim(), style: v.style, color: v.color, bar: Boolean(v.bar), logo: m ? m.filePath : v.logo };
      if (!d.name) throw new Error('Nhập tên kênh');
      if (d.logo) d.probe = await C().api.probeMedia(d.logo).catch(() => null);
      if (act === 'save') { const { probe, ...rest } = d; saveChannel(rest); return 'Đã lưu kênh'; }
      if (!C().total()) throw new Error('Timeline đang trống');
      commit('Khung kênh', () => putFrame(d));
      return 'Đã đặt khung kênh';
    } }
  ];
  Tools.add(LIST.map((t) => ({ ...t, fresh: true })));

  // Thuộc tính cho Agent sửa thẳng trên clip
  if (root.FrameLabBridgeEdit) {
    const yes = (v) => (typeof v === 'string' ? !/^(false|off|none|0|no|không)$/i.test(v) : Boolean(v));
    Object.assign(root.FrameLabBridgeEdit.PROPS, {
      behindPerson: (c, v) => { if (yes(v) && c.track !== 'V1') c.behindPerson = true; else delete c.behindPerson; },
      cutMask: (c, v) => { if (!yes(v)) delete c.cutMask; else if (typeof v === 'object') { const m = { ...(c.cutMask || {}), ...v }; if (Core.hasMask({ cutMask: m })) c.cutMask = m; } },
      art: (c, v) => { if (c.art && v && typeof v === 'object') c.art = { ...c.art, ...v, kind: c.art.kind }; }
    });
  }
  const start = Lop.init;
  Object.assign(Lop, { ready, sync, inspector, showJob, packPanel, closeBoard, openBoard, facesOn, mainFace, scanFaces, dodge, addPack, PACKS, init: (c) => { start(c); } });
})(window);
