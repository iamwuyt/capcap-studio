/* FrameLab Studio - Kho prompt, màu và phông theo ngành, Lottie trong tab Mở rộng */
(function (root) {
  const Tools = root.FrameLabTools;
  const Forms = root.FrameLabForms;
  const Studio = root.FrameLabStudio;
  const { COLORS, FONTS } = root.FrameLabNganh;
  const { esc } = Tools.kit;
  const { plain } = Forms;
  const C = () => Tools.context();
  const all = (el, q, ev, fn) => el.querySelectorAll(q).forEach((x) => x.addEventListener(ev, (e) => fn(x, e)));
  const own = (key, html, bind) => [{ t: 'own', key, html, bind }];
  const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.500A1.500 1.500 0 0 1 3 13.500v-9A1.500 1.500 0 0 1 4.500 3h9A1.500 1.500 0 0 1 15 4.500V5"/></svg>';
  const copy = async (t, said = 'Đã sao chép') => { await navigator.clipboard.writeText(t); C().toast(said); };

  // ===== KHO PROMPT =====
  const P = { items: null, err: '', q: '', cat: '', open: '', max: 48, pics: new Map(), line: [] };
  const CATS = { motion: 'Chuyển động', '3d': '3D', explainer: 'Giải thích', interactive: 'Tương tác' };
  const shortOf = (x) => { const t = x.prompt.replace(/[#*`>_"]/g, '').replace(/\s+/g, ' ').trim().replace(/^(please |can you |i want (you )?to |i need |create |make |build |generate )(me )?(an? |the )?/i, ''); const s = t.split(' ').slice(0, 7).join(' ').slice(0, 46); return s.charAt(0).toUpperCase() + s.slice(1); };
  async function loadPrompts(redo) {
    if (P.busy || P.items) return;
    P.busy = true;
    const r = await C().api.khoMau.prompts().catch((err) => ({ ok: false, error: err.message }));
    P.busy = false;
    P.err = r.ok ? '' : r.error;
    if (r.ok) P.items = r.items.map((x) => ({ ...x, name: shortOf(x) }));
    redo();
  }
  // Ảnh tải lần lượt vài tấm một, chỉ những ô đang thấy
  let going = 0;
  function pump() {
    while (going < 4 && P.line.length) {
      const [x, img] = P.line.shift();
      if (!img.isConnected) continue;
      going += 1;
      C().api.khoMau.poster(x.id, x.pic).then((r) => { if (r.ok) { P.pics.set(x.id, C().fileUrl(r.filePath)); img.src = P.pics.get(x.id); } }).catch(() => {}).finally(() => { going -= 1; pump(); });
    }
  }
  const promptTool = {
    id: 'kho-prompt', g: 9, name: 'Kho prompt', hand: true, go: '', actions: [],
    opts: own('kp', () => {
      if (!P.items) return `<div class="lib-empty">${P.err ? `${esc(P.err)}<br><button type="button" class="btn-secondary" data-retry>Thử lại</button>` : 'Đang tải'}</div>`;
      const x = P.open && P.items.find((q) => q.id === P.open);
      if (x) return `<div class="kp-one"><div class="kp-top"><button type="button" class="btn-secondary" data-close>Quay lại</button><strong>${esc(x.name)}</strong><button type="button" class="ai-copy" data-copy title="Sao chép" aria-label="Sao chép">${COPY}</button></div>
        ${x.pic ? `<img data-pic="${esc(x.id)}" alt="" src="${esc(P.pics.get(x.id) || '')}" />` : ''}
        <pre>${esc(x.prompt)}</pre>
        <div class="kp-top">${x.page ? `<button type="button" class="kp-by" data-page>${esc(x.by)}</button>` : `<span class="kp-by">${esc(x.by)}</span>`}<button type="button" class="btn-primary" data-use>Vẽ cảnh</button></div></div>`;
      const w = plain(P.q).split(/\s+/).filter(Boolean);
      const list = P.items.filter((q) => (!P.cat || q.cat === P.cat) && w.every((k) => plain(`${q.name} ${q.by} ${q.prompt.slice(0, 600)}`).includes(k)));
      return `<div class="lib-bar"><input type="text" class="text-input" data-q placeholder="Tìm trong ${P.items.length} prompt" value="${esc(P.q)}" /><select class="select-input" data-c><option value="">Tất cả</option>${Object.entries(CATS).map(([id, n]) => `<option value="${id}" ${P.cat === id ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="kp-grid">${list.slice(0, P.max).map((q) => `<button type="button" data-open="${esc(q.id)}">${q.pic ? `<img data-pic="${esc(q.id)}" alt="" loading="lazy" ${P.pics.has(q.id) ? `src="${esc(P.pics.get(q.id))}"` : ''} />` : '<i></i>'}<span>${esc(q.name)}</span><small>${esc(q.by)}</small></button>`).join('') || '<div class="lib-empty">Không tìm thấy</div>'}</div>
        ${list.length > P.max ? '<button type="button" class="btn-secondary" data-more>Xem thêm</button>' : ''}`;
    }, (el, _v, redo) => {
      // Lần trước mất mạng thì mở lại là tự thử tiếp
      if (!P.items && P.err && Date.now() - P.errAt > 5000) { P.err = ''; redo(); return; }
      if (!P.items && !P.err) loadPrompts(() => { P.errAt = Date.now(); C().rerender(); });
      const x = P.open && (P.items || []).find((q) => q.id === P.open);
      all(el, '[data-retry]', 'click', () => { P.err = ''; redo(); });
      all(el, '[data-q]', 'input', (i) => { P.q = i.value; P.max = 48; clearTimeout(P.wait); P.wait = setTimeout(() => { redo(); const n = document.querySelector('.ext-form [data-q]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); });
      all(el, '[data-c]', 'change', (i) => { P.cat = i.value; P.max = 48; redo(); });
      all(el, '[data-more]', 'click', () => { P.max += 96; redo(); });
      all(el, '[data-open]', 'click', (b) => { P.open = b.dataset.open; redo(); });
      all(el, '[data-close]', 'click', () => { P.open = ''; redo(); });
      all(el, '[data-copy]', 'click', () => copy(x.prompt));
      all(el, '[data-page]', 'click', () => C().openPage(x.page));
      all(el, '[data-use]', 'click', () => { root.FrameLabScenePanel.set({ mode: 'ai', brief: x.prompt.slice(0, 6000), html: '', edit: '', pick: null, open: '' }); root.FrameLabExt.open('xuong'); C().rerender(); });
      P.line = [...el.querySelectorAll('img[data-pic]')].filter((i) => !i.getAttribute('src')).map((i) => [P.items.find((q) => q.id === i.dataset.pic), i]);
      pump();
    })
  };

  // ===== MÀU VÀ PHÔNG THEO NGÀNH =====
  const N = { i: 0, f: 0 };
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
  const styleOf = (i = N.i, f = N.f) => { const [name, bg, ink, main, hot, sub] = COLORS[i]; const [mood, head, body] = FONTS[f]; return { id: `my-${Date.now().toString(36)}`, name: `${name} · ${mood}`.slice(0, 36), pal: [bg, ink, main, hot, sub], fonts: `${head}, ${body}`, look: `Clean professional design for ${name}, one focal point per scene, primary colour on shapes, accent colour only on the key word or number`, move: 'Calm confident entrances with power3.out, one accent moment per scene' }; };
  const tradeTool = {
    id: 'mau-nganh', g: 9, name: 'Màu và phông theo ngành', hand: true,
    actions: [['chu', 'Áp cho chữ'], ['phong-cach', 'Lưu thành phong cách']],
    opts: own('mn', () => {
      const [, ...pal] = COLORS[N.i];
      const [, head, body] = FONTS[N.f];
      return `<div class="tool-field"><label>Ngành</label><select class="select-input" data-i>${COLORS.map((c, i) => `<option value="${i}" ${i === N.i ? 'selected' : ''}>${esc(c[0])}</option>`).join('')}</select></div>
        <div class="mn-pal">${pal.map((c) => `<button type="button" data-hex="${c}" style="background:${c};color:${lum(c) > 140 ? '#111827' : '#ffffff'}" title="Sao chép">${c.toUpperCase()}</button>`).join('')}</div>
        <div class="tool-field"><label>Phông</label><select class="select-input" data-f>${FONTS.map((c, i) => `<option value="${i}" ${i === N.f ? 'selected' : ''}>${esc(c[0])}</option>`).join('')}</select></div>
        <div class="mn-see" style="background:${pal[0]};color:${pal[1]}"><b style="font-family:'${esc(head)}'">${esc(head)}</b><span style="font-family:'${esc(body)}'">${esc(body)}, rõ ràng, dễ đọc</span><i style="background:${pal[2]};color:${lum(pal[2]) > 140 ? '#111827' : '#ffffff'};font-family:'${esc(body)}'">Tìm hiểu</i><i style="background:${pal[3]};color:${lum(pal[3]) > 140 ? '#111827' : '#ffffff'};font-family:'${esc(body)}'">Mua ngay</i></div>`;
    }, (el, _v, redo) => {
      C().loadFonts([FONTS[N.f][1], FONTS[N.f][2]]);
      all(el, '[data-i]', 'change', (x) => { N.i = Number(x.value); redo(); });
      all(el, '[data-f]', 'change', (x) => { N.f = Number(x.value); redo(); });
      all(el, '[data-hex]', 'click', (b) => copy(b.dataset.hex, `Đã sao chép ${b.dataset.hex}`));
    }),
    async run(_v, act) {
      if (act === 'phong-cach') { const st = styleOf(); root.FrameLabGen.addStyle(st); root.FrameLabScenePanel.set({ style: st.id }); root.FrameLabScenePanel.setFilm({ style: st.id }); return `Đã lưu "${st.name}"`; }
      const picked = C().selectedAll().filter((c) => c.type === 'text');
      const list = picked.length ? picked : C().state.clips.filter((c) => c.type === 'text' && !c.disabled);
      if (!list.length) throw new Error('Dòng thời gian chưa có chữ');
      const [, bg, ink, main] = COLORS[N.i];
      const [, head, body] = FONTS[N.f];
      await C().loadFonts([head, body]);
      C().pushHistory('Màu và phông theo ngành');
      list.forEach((c) => { c.fontFamily = c.caption ? body : head; c.color = lum(bg) > lum(ink) ? bg : ink; c.strokeColor = main; c.strokeWidth = Math.max(4, Number(c.strokeWidth) || 0); });
      C().refresh();
      return `Đã áp cho ${list.length} chữ`;
    }
  };

  // ===== LOTTIE =====
  // Màu và chữ trong tệp thành ô sửa được, dùng lại bảng của Kho trong Xưởng cảnh
  function lottieKit(data, name) {
    const [A, B] = ['\uE000', '\uE001'];
    const f = [];
    const seen = new Map();
    const d = JSON.parse(JSON.stringify(data));
    const hex = (k) => `#${k.slice(0, 3).map((x) => Math.round(Math.max(0, Math.min(1, x > 1 ? x / 255 : x)) * 255).toString(16).padStart(2, '0')).join('')}`;
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if ((o.ty === 'fl' || o.ty === 'st') && o.c && Array.isArray(o.c.k) && typeof o.c.k[0] === 'number') {
        const h = hex(o.c.k);
        if (!seen.has(h) && seen.size < 10) { seen.set(h, `m${seen.size}`); f.push({ k: seen.get(h), t: 'mau', label: `Màu ${seen.size}`, d: h, as: 'js' }); }
        if (seen.has(h)) o.c.k = `${A}${seen.get(h)}${B}`;
      }
      if (o.ty === 5 && o.t && o.t.d && Array.isArray(o.t.d.k)) o.t.d.k.forEach((s) => { if (s && s.s && typeof s.s.t === 'string' && s.s.t.trim() && f.length < 24) { const k = `c${f.length}`; f.push({ k, label: 'Chữ', d: s.s.t.replace(/\r/g, ' '), as: 'js' }); s.s.t = `${A}${k}${B}`; } });
      Object.values(o).forEach(walk);
    };
    walk([d.layers, (d.assets || []).map((a) => a.layers)]);
    delete d.chars;
    const scale = 1080 / Math.min(d.w, d.h);
    const even = (v) => Math.round((v * scale) / 2) * 2;
    const secs = Math.max(0.5, Math.min(60, (d.op - (d.ip || 0)) / d.fr));
    const json = JSON.stringify(d).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');
    return { id: 'lottie', local: true, name, w: even(d.w), h: even(d.h), secs: Math.round(secs * 100) / 100, clear: true, f,
      html: `<style>#root{position:absolute;inset:0}#root svg{display:block;width:100%;height:100%}</style><div id="root"></div><script>/*LOTTIE*/(()=>{const d=${json};const rgb=(h)=>[1,3,5].map((i)=>parseInt(h.slice(i,i+2),16)/255).concat(1);const fix=(o)=>{if(!o||typeof o!=='object')return;if(!Array.isArray(o)&&(o.ty==='fl'||o.ty==='st')&&o.c&&typeof o.c.k==='string')o.c.k=rgb(o.c.k);Object.values(o).forEach(fix)};fix(d);const a=lottie.loadAnimation({container:document.getElementById('root'),renderer:'svg',autoplay:false,loop:false,animationData:d,rendererSettings:{preserveAspectRatio:'xMidYMid meet'}});const n=d.op-(d.ip||0);const go=(t)=>{const x=t*d.fr;a.goToAndStop(x<n?x:(x%n),true)};CANH.frame(go);go(0)})();</script>` };
  }
  const lottieTool = {
    id: 'lottie', g: 9, name: 'Lottie', hand: true,
    actions: [['mo', 'Mở tệp'], ['xuat', 'Xuất clip đang chọn']],
    opts: [Tools.kit.seg ? Tools.kit.seg('side', 'Cỡ khi xuất', [['360', 'Nhỏ'], ['540', 'Vừa'], ['1080', 'Lớn']], '540') : { t: 'none' }].filter((x) => x.t !== 'none'),
    async run(v, act) {
      if (act === 'mo') {
        const r = await C().api.lottie.open();
        if (!r.ok) { if (r.error) throw new Error(r.error); return ''; }
        const p = lottieKit(r.data, r.name);
        Object.assign(root.FrameLabScenePanel.H, { id: '', p, v: {}, top: 0 });
        root.FrameLabScenePanel.set({ mode: 'kho', secs: 0, clear: true, edit: '', open: '', play: true });
        setTimeout(() => { root.FrameLabExt.open('xuong'); C().openTab('ext'); C().rerender(); }, 40);
        return 'Đã mở, sửa màu và chữ rồi bấm Chèn';
      }
      const c = C().selected();
      if (!c || !['video', 'image'].includes(c.type) || !c.filePath) throw new Error('Chọn một cảnh, nhãn dán, ảnh hoặc video trên dòng thời gian');
      const r = await C().api.lottie.save({ file: c.filePath, from: c.trimStart || 0, secs: c.duration, speed: c.speed || 1, side: Number(v.side) || 540, name: c.name });
      if (!r.ok) { if (r.error) throw new Error(r.error); return ''; }
      return `Đã xuất ${r.frames} khung, ${(r.bytes / 1048576).toFixed(1)} MB`;
    }
  };
  Tools.add([promptTool, tradeTool, lottieTool]);
  root.FrameLabMau = { P, N, styleOf, lottieKit, shortOf };
})(window);
