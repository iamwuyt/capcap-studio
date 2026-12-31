/* FrameLab Studio - Bảng Xưởng cảnh, Dựng cả video, Dựng theo video mẫu trong tab Mở rộng */
(function (root) {
  const Tools = root.FrameLabTools;
  const Forms = root.FrameLabForms;
  const Scenes = root.FrameLabScenes;
  const Studio = root.FrameLabStudio;
  const K = Tools.kit;
  const { esc } = K;
  const C = () => Tools.context();
  const { plain } = Forms;
  const Q = (el, q) => el.querySelector(q);
  const all = (el, q, ev, fn) => el.querySelectorAll(q).forEach((x) => x.addEventListener(ev, (e) => fn(x, e)));

  // Cảnh đang làm và phân cảnh đang làm; giữ nguyên khi đổi tab
  const S = { mode: 'mau', tpl: 'mo-dau', vals: {}, brief: '', ask: '', shot: '', style: 'bento', secs: 0, clear: null, code: '', html: '', edit: '', from: null, pick: null, q: '', grp: '', open: '', play: true };
  const F = { form: 'giai-thich', brief: '', style: '', secs: 0, voice: '', music: true, subs: true, plan: null, row: -1 };
  // Việc đang chạy báo tiến độ lên thanh của công cụ
  const runner = () => {
    const r = { span: null, say: (n, v) => K.say(n, v === undefined ? (r.span ? r.span[0] : null) : v), check: K.check };
    r.wrap = (call) => K.runExt('canh', call, r.span ? (v) => r.span[0] + r.span[1] * v : null);
    return r;
  };

  // ===== PHONG CÁCH =====
  const swatch = (s) => `<i class="sc-pal">${s.pal.slice(0, 5).map((c) => `<u style="background:${esc(c)}"></u>`).join('')}</i>`;
  const styleBtn = (id, key) => { const s = Forms.styleById.get(id); return `<div class="tool-field"><label>Phong cách</label><button type="button" class="sc-style" data-style-open="${key}">${s ? `${swatch(s)}<span>${esc(s.name)}</span>` : '<span>Theo dạng video</span>'}</button></div>`; };
  // Phong cách tự lấy (nhóm Của bạn) đứng đầu
  const groupsOf = () => { const all = [...new Set(Forms.STYLES.map((s) => s.group))]; return all.includes('Của bạn') ? ['Của bạn', ...all.filter((g) => g !== 'Của bạn')] : all; };
  function styleList(cur) {
    const w = plain(S.q).split(/\s+/).filter(Boolean);
    const list = Forms.STYLES.filter((s) => (!S.grp || s.group === S.grp || s.from === S.grp) && w.every((x) => plain(`${s.name} ${s.group} ${s.look}`).includes(x)));
    return `<div class="sc-styles"><div class="lib-bar"><input type="text" class="text-input" data-style-q placeholder="Tìm trong ${Forms.STYLES.length} phong cách" value="${esc(S.q)}" /><select class="select-input" data-style-g><option value="">Tất cả</option>${groupsOf().map((g) => `<option value="${esc(g)}" ${S.grp === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
      <div class="sc-list">${list.map((s) => `<button type="button" data-style="${s.id}" class="${s.id === cur ? 'active' : ''}" title="${esc(s.look)}">${swatch(s)}<span>${esc(s.name)}</span></button>`).join('') || '<div class="lib-empty">Không tìm thấy</div>'}</div></div>`;
  }
  function bindStyles(el, key, set, redo) {
    all(el, '[data-style-open]', 'click', () => { S.open = S.open === key ? '' : key; redo(); });
    all(el, '[data-style]', 'click', (b) => { set(b.dataset.style); S.open = ''; redo(); });
    all(el, '[data-style-g]', 'change', (x) => { S.grp = x.value; redo(); });
    const q = Q(el, '[data-style-q]');
    if (q) q.addEventListener('input', () => { S.q = q.value; clearTimeout(S.wait); S.wait = setTimeout(() => { redo(); const n = document.querySelector('[data-style-q]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 180); });
  }

  // ===== KHUNG XEM TRƯỚC =====
  // Cảnh chạy trong khung cách ly, app chỉ gửi mốc thời gian vào và nhận trạng thái ra
  // Mẫu trong kho: chọn là tải, chữ và màu sửa ngay bên cạnh
  const List = root.FrameLabKhoList;
  const H = { id: '', p: null, v: {}, q: '', g: '', busy: '', max: 60 };
  async function pickKho(id, redo) {
    if (H.busy) return;
    H.busy = id; redo();
    try { const p = await Studio.khoGet(id); Object.assign(H, { id, p, v: {} }); S.secs = 0; S.clear = null; stage.t = 0; S.play = true; } catch (err) { C().toast(err.message); }
    H.busy = ''; redo();
  }
  const khoFields = () => (H.p ? H.p.f : []);
  const khoShort = (x) => x.t !== 'img' && !x.t;
  async function khoViet() {
    const list = khoFields().filter(khoShort);
    if (!list.length) return 'Mẫu này không có chữ';
    const now = list.map((x) => String(H.v[x.k] ?? x.d ?? ''));
    const res = await C().callAi('script', (cfg) => C().api.generateText({ ...cfg, systemInstruction: 'You localise on-screen text of a motion graphic into natural Vietnamese. Keep each line about as short as the original, keep numbers, units, brand names and markup. Return a JSON array of strings only, same length and order.', prompt: JSON.stringify(now) }), { tokens: root.FrameLabAIRouter.guess(JSON.stringify(now)) });
    const out = Forms.parseJson(res.text);
    if (!Array.isArray(out) || out.length !== list.length) throw new Error('AI trả về chưa đúng, thử lại');
    list.forEach((x, i) => { H.v[x.k] = String(out[i]); });
    return 'Đã chuyển sang tiếng Việt';
  }
  const stage = { url: '', key: '', w: 1080, h: 1920, secs: 4, t: 0, at: 0, err: '' };
  const secsNow = () => S.secs || (S.mode === 'mau' ? Scenes.byId.get(S.tpl).secs : S.mode === 'kho' && H.p ? H.p.secs : 4);
  const sizeNow = () => (S.mode === 'kho' && H.p && !H.p.duo ? [H.p.w, H.p.h] : Studio.size());
  const clearNow = () => (S.clear === null ? ((S.mode === 'mau' && Boolean(Scenes.byId.get(S.tpl).clear)) || (S.mode === 'kho' && Boolean(H.p && H.p.clear))) : S.clear);
  const values = () => S.vals[S.tpl] || (S.vals[S.tpl] = Scenes.defaults(Scenes.byId.get(S.tpl)));
  const picsNow = () => (S.from && S.from.length ? S.from : Studio.images());
  const current = () => {
    const base = { style: S.style, secs: secsNow(), clear: clearNow(), images: picsNow() };
    if (S.mode === 'mau') return Studio.compose({ ...base, tpl: S.tpl, v: values() });
    if (S.mode === 'kho') return H.p ? Studio.fromKho(H.p, { secs: S.secs, clear: clearNow(), images: picsNow(), v: H.v }) : null;
    const html = S.mode === 'ma' ? S.code : S.html;
    if (S.mode === 'ma' && Studio.isTsx(html)) return Studio.fromTsx(html, base);
    return html.trim() ? Studio.spec({ ...base, html, brief: S.mode === 'ai' ? S.brief : '' }) : null;
  };
  function stageHtml() {
    const [w, h] = sizeNow();
    const box = w > h ? [250, Math.round((250 * h) / w)] : [Math.round(Math.min(210, (300 * w) / h)), Math.round(Math.min(300, (210 * h) / w))];
    return `<div class="sc-stage" style="width:${box[0]}px;height:${box[1]}px"><iframe sandbox="allow-scripts" title="Xem trước cảnh" style="width:${w}px;height:${h}px;transform:scale(${box[0] / w})"></iframe><b data-hit></b><em></em></div>
      <div class="sc-play"><button type="button" data-play title="Phát, dừng">${S.play ? '❚❚' : '▶'}</button><input type="range" min="0" max="1000" value="0" /><time></time></div>`;
  }
  function bindStage(el) {
    const frame = Q(el, 'iframe');
    if (!frame) return;
    const [bar, time, note, hit] = [Q(el, '.sc-play input'), Q(el, '.sc-play time'), Q(el, '.sc-stage em'), Q(el, '[data-hit]')];
    const send = (m) => { try { frame.contentWindow.postMessage(m, '*'); } catch (_) { /* khung vừa đóng */ } };
    let ready = false;
    let last = 0;
    const show = (t) => { stage.t = t; if (ready) send({ canh: 'seek', t }); bar.value = String(Math.round((t / stage.secs) * 1000)); time.textContent = `${t.toFixed(1)}s`; };
    const load = async () => {
      let o = null;
      note.textContent = '';
      try { o = await current(); } catch (err) { note.textContent = err.message; return; }
      if (!o) { note.textContent = S.mode === 'ma' ? 'Dán mã cảnh để xem' : ''; frame.removeAttribute('src'); ready = false; return; }
      const r = await C().api.scene.open({ html: o.html, raw: o.raw, w: o.w, h: o.h, secs: o.secs, fps: o.fps, images: o.images });
      if (!frame.isConnected) return;
      if (!r.ok) { note.textContent = r.error; return; }
      stage.secs = o.secs; ready = false;
      frame.src = r.url;
    };
    const onMsg = (e) => {
      if (!frame.isConnected) { window.removeEventListener('message', onMsg); return; }
      if (e.source !== frame.contentWindow || !e.data) return;
      if (e.data.canh === 'ready') { ready = true; stage.t = Math.min(stage.t, stage.secs); note.textContent = e.data.errors && e.data.errors.length ? `Cảnh lỗi: ${e.data.errors[0]}` : ''; show(S.play ? 0 : stage.t); }
      if (e.data.canh === 'picked') {
        const p = e.data.hit;
        S.pick = p ? { ...p, t: Math.round(stage.t * 100) / 100 } : null;
        const [W] = sizeNow();
        const k = frame.parentElement.clientWidth / W;
        Object.assign(hit.style, p ? { display: 'block', left: `${p.box[0] * k}px`, top: `${p.box[1] * k}px`, width: `${p.box[2] * k}px`, height: `${p.box[3] * k}px` } : { display: 'none' });
        const chip = Q(el.closest('.ext-form') || el, '[data-chip]');
        if (chip) { chip.hidden = !p; chip.firstChild.textContent = p ? (p.text ? `"${p.text.slice(0, 40)}"` : p.at) : ''; }
      }
    };
    window.addEventListener('message', onMsg);
    const tick = (now) => {
      if (!frame.isConnected) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (ready && S.play && !Tools.busy()) show((stage.t + dt) % stage.secs);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const setPlay = (on) => { S.play = on; Q(el, '[data-play]').textContent = on ? '❚❚' : '▶'; hit.style.display = 'none'; };
    Q(el, '[data-play]').addEventListener('click', () => setPlay(!S.play));
    bar.addEventListener('input', () => { setPlay(false); show((Number(bar.value) / 1000) * stage.secs); });
    // Bấm vào hình: dừng lại và chọn đúng phần tử để sửa
    Q(el, '.sc-stage').addEventListener('click', (e) => {
      if (!ready) return;
      const r = e.currentTarget.getBoundingClientRect();
      const [W, tall] = sizeNow();
      setPlay(false);
      send({ canh: 'pick', id: 1, t: stage.t, x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * tall });
    });
    load();
    return { reload: () => { clearTimeout(stage.wait); stage.wait = setTimeout(load, 260); } };
  }

  // ===== CÁC Ô CỦA MỘT CẢNH MẪU =====
  function fieldHtml(x, val, attr) {
    const v = esc(Array.isArray(val) ? val.join('\n') : val ?? '');
    if (x.t === 'img') {
      const list = picsNow();
      return `<div class="tool-field"><label>${esc(x.label)}</label><select class="select-input" ${attr}="${x.k}"><option value="">Không</option>${list.map((p, i) => `<option value="anh${i + 1}" ${val === `anh${i + 1}` ? 'selected' : ''}>${esc(p.name || `Ảnh ${i + 1}`)}</option>`).join('')}</select></div>`;
    }
    if (x.t === 'lines' || x.rows) return `<div class="tool-field col"><label>${esc(x.label)}</label><textarea class="text-input" rows="${x.rows || 4}" ${attr}="${x.k}">${v}</textarea></div>`;
    return `<div class="tool-field"><label>${esc(x.label)}</label><input type="text" class="text-input" ${attr}="${x.k}" value="${v}" /></div>`;
  }

  // ===== XƯỞNG CẢNH =====
  const MODES = [['mau', 'Cảnh mẫu'], ['kho', 'Kho'], ['ai', 'AI vẽ'], ['ma', 'Dán mã']];
  const khoCell = (i) => `background-position:${(i % List.COLS) * (100 / (List.COLS - 1))}% ${Math.floor(i / List.COLS) * (100 / (Math.ceil(List.LIST.length / List.COLS) - 1))}%`;
  function khoGrid() {
    const w = plain(H.q).split(/\s+/).filter(Boolean);
    const all = List.LIST.filter((x) => (!H.g || x.g === H.g) && w.every((q) => plain(`${x.name} ${List.GROUPS[x.g]} ${x.en}`).includes(q)));
    return `<div class="lib-bar"><input type="text" class="text-input" data-kho-q placeholder="Tìm trong ${List.LIST.length} mẫu" value="${esc(H.q)}" /><select class="select-input" data-kho-g><option value="">Tất cả</option>${Object.entries(List.GROUPS).map(([id, n]) => `<option value="${id}" ${H.g === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      <div class="kho-grid">${all.slice(0, H.max).map((x) => `<button type="button" data-kho="${x.id}" class="${x.id === H.id ? 'active' : ''} ${x.id === H.busy ? 'busy' : ''}" title="${esc(x.by)}"><i style="${khoCell(x.i)}"></i><span>${esc(x.name)}</span></button>`).join('') || '<div class="lib-empty">Không tìm thấy</div>'}${all.length > H.max ? '<button type="button" class="btn-secondary" data-kho-more>Xem thêm</button>' : ''}</div>`;
  }
  function khoField(x) {
    const v = H.v[x.k] ?? x.d ?? '';
    const name = esc(x.label);
    if (x.t === 'img' || x.t === 'lines') return fieldHtml(x, H.v[x.k] ?? (x.t === 'img' ? '' : x.d), 'data-kv');
    if (x.t === 'mau') return `<div class="tool-field"><label>${name}</label><input type="color" data-kv="${x.k}" value="${esc(/^#[0-9a-f]{6}$/i.test(v) ? v : '#ffffff')}" /></div>`;
    if (x.t === 'chon') return `<div class="tool-field"><label>${name}</label><select class="select-input" data-kv="${x.k}">${(x.o || []).map((o) => (Array.isArray(o) ? o : [o, o])).map(([id, n]) => `<option value="${esc(id)}" ${String(id) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
    if (x.t === 'co') return `<label class="tool-check"><input type="checkbox" data-kv="${x.k}" ${v === true || v === 'true' ? 'checked' : ''} />${name}</label>`;
    if (x.t === 'so') return `<div class="tool-field"><label>${name}</label><input type="number" step="any" class="text-input" data-kv="${x.k}" value="${esc(v)}" /></div>`;
    return `<input type="text" class="text-input" data-kv="${x.k}" value="${esc(v)}" placeholder="${esc(x.d)}" />`;
  }
  const posters = () => `<div class="sc-tpls">${Scenes.LIST.map((t, i) => `<button type="button" data-tpl-pick="${t.id}" class="${t.id === S.tpl ? 'active' : ''}"><i style="background-position:${(i % 6) * 20}% ${Math.floor(i / 6) * (100 / (Math.ceil(Scenes.LIST.length / 6) - 1))}%"></i><span>${esc(t.name)}</span></button>`).join('')}</div>`;
  const studio = {
    t: 'own', key: 'xuong',
    html() {
      const T = Scenes.byId.get(S.tpl);
      const editing = S.edit && C().state.clips.some((c) => c.id === S.edit);
      if (!editing) S.edit = '';
      if (S.open === 'canh') return styleBtn(S.style, 'canh') + styleList(S.style);
      const shots = `<div class="tool-field"><label>Cú máy</label><select class="select-input" data-shot><option value="">AI tự chọn</option>${Forms.SHOTS.map((s) => `<option value="${s.id}" ${S.shot === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>`;
      return `${editing ? '<div class="sc-edit"><span>Đang sửa cảnh trên dòng thời gian</span><button type="button" class="tool-x" data-new title="Thôi sửa, làm cảnh mới">✕</button></div>' : ''}
        <div class="tool-seg">${MODES.map(([id, n]) => `<button type="button" data-mode="${id}" class="${S.mode === id ? 'active' : ''}">${n}</button>`).join('')}</div>
        ${S.mode === 'mau' ? posters() : ''}${S.mode === 'kho' ? khoGrid() : ''}
        ${S.mode === 'ai' ? `<textarea class="text-input" rows="3" data-brief placeholder="Ví dụ: hệ mặt trời xoay, camera lướt từ Trái Đất ra Sao Mộc, tên hành tinh hiện dần">${esc(S.brief)}</textarea>${shots}` : ''}
        ${S.mode === 'ma' ? `<textarea class="text-input sc-code" rows="7" spellcheck="false" data-code placeholder="HTML, CSS, GSAP, Three.js, HyperFrames hoặc Remotion">${esc(S.code)}</textarea>` : ''}
        <div class="sc-two">${(S.mode !== 'ai' || S.html) && (S.mode !== 'kho' || H.p) ? `<div class="sc-left">${stageHtml()}</div>` : ''}<div class="sc-right">
        ${S.mode === 'mau' || S.mode === 'ai' ? styleBtn(S.style, 'canh') : ''}${S.mode === 'kho' ? khoFields().map(khoField).join('') : ''}
        ${S.mode === 'mau' ? T.f.map((x) => fieldHtml(x, values()[x.k], 'data-val')).join('') : ''}
        ${S.mode !== 'mau' && S.mode !== 'kho' && (S.mode === 'ai' ? S.html : S.code.trim() && !Studio.isTsx(S.code)) && Studio.canWrite() ? `<div class="sc-ask"><span class="sc-chip" data-chip ${S.pick ? '' : 'hidden'}><b>${S.pick ? esc(S.pick.text ? `"${S.pick.text.slice(0, 40)}"` : S.pick.at) : ''}</b><button type="button" data-unpick>✕</button></span><input type="text" class="text-input" data-ask placeholder="Muốn sửa gì? Bấm vào hình để chỉ chỗ" value="${esc(S.ask)}" /></div>` : ''}
        <div class="tool-field"><label>Độ dài</label><input type="range" min="1" max="20" step="0.5" value="${secsNow()}" data-secs /><b>${secsNow()}s</b></div>
        <div class="tool-field"><label>Nền</label><div class="tool-seg"><button type="button" data-clear="0" class="${clearNow() ? '' : 'active'}">Kín</button><button type="button" data-clear="1" class="${clearNow() ? 'active' : ''}">Trong suốt</button></div></div></div></div>`;
    },
    bind(el, _v, redo) {
      const view = bindStage(el) || { reload() {} };
      bindStyles(el, 'canh', (id) => { S.style = id; }, redo);
      all(el, '[data-mode]', 'click', (b) => { if (b.dataset.mode === 'ma' && !S.code) { try { const o = current(); S.code = o && o.html && !o.raw ? o.html : ''; } catch (_) { /* chưa có cảnh */ } } S.mode = b.dataset.mode; S.pick = null; redo(); });
      all(el, '[data-tpl-pick]', 'click', (b) => { S.tpl = b.dataset.tplPick; S.secs = 0; S.clear = null; redo(); });
      all(el, '[data-val]', 'input', (x) => { values()[x.dataset.val] = x.value; view.reload(); });
      all(el, '[data-kho]', 'click', (b) => pickKho(b.dataset.kho, redo));
      all(el, '[data-kho-g]', 'change', (x) => { H.g = x.value; H.max = 60; redo(); });
      all(el, '[data-kho-more]', 'click', () => { H.max += 120; redo(); });
      all(el, '[data-kv]', 'input', (x) => { H.v[x.dataset.kv] = x.type === 'checkbox' ? x.checked : x.value; view.reload(); });
      all(el, '[data-kho-q]', 'input', (x) => { H.q = x.value; H.max = 60; clearTimeout(S.wait); S.wait = setTimeout(() => { redo(); const n = document.querySelector('[data-kho-q]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); });
      const box = Q(el, '.kho-grid');
      if (box) { box.scrollTop = H.top || 0; box.addEventListener('scroll', () => { H.top = box.scrollTop; }); }
      all(el, '[data-brief]', 'input', (x) => { S.brief = x.value; });
      all(el, '[data-code]', 'input', (x) => { S.code = x.value; view.reload(); });
      all(el, '[data-ask]', 'input', (x) => { S.ask = x.value; });
      all(el, '[data-shot]', 'change', (x) => { S.shot = x.value; });
      all(el, '[data-unpick]', 'click', () => { S.pick = null; redo(); });
      all(el, '[data-secs]', 'input', (x) => { S.secs = Number(x.value); x.nextElementSibling.textContent = `${x.value}s`; view.reload(); });
      all(el, '[data-clear]', 'click', (b) => { S.clear = b.dataset.clear === '1'; redo(); });
      all(el, '[data-new]', 'click', () => { S.edit = ''; S.from = null; redo(); });
      const grid = Q(el, '.sc-tpls .active');
      if (grid) grid.parentElement.scrollLeft = grid.offsetLeft - grid.parentElement.offsetLeft - 80;
    }
  };
  const shotDone = async (o, at) => {
    const run = runner();
    const name = S.mode === 'mau' ? Scenes.byId.get(S.tpl).name : S.mode === 'kho' ? (H.p.local ? H.p.name : List.byId.get(H.id).name) : (S.brief.trim().split(/\s+/).slice(0, 5).join(' ') || 'Cảnh');
    const item = await Studio.bake(o, name, run);
    const clip = S.edit && C().state.clips.find((c) => c.id === S.edit);
    if (clip) { Studio.swap(clip, item); return 'Đã cập nhật cảnh'; }
    Studio.put(item, o, at);
    return 'Đã thêm cảnh';
  };
  const studioTool = {
    id: 'xuong-canh', g: 9, name: 'Xưởng cảnh', opts: [studio], hand: true,
    get actions() {
      const put = S.edit ? [['chen', 'Cập nhật']] : [['chen', 'Chèn'], ['cuoi', 'Nối cuối']];
      if (S.open === 'canh') return [];
      if (S.mode === 'ai') return S.html ? [...put, ['sua', 'Sửa theo ý'], ['ve', 'Vẽ lại']] : [['ve', 'Vẽ']];
      if (S.mode === 'kho') return H.p ? [...put, ...(khoFields().some(khoShort) && C().aiReady('script') ? [['viet', 'Sang tiếng Việt']] : [])] : [];
      if (S.mode === 'ma') return [...put, ...(Studio.canWrite() && !Studio.isTsx(S.code) ? [['sua', 'Sửa theo ý']] : []), ['soi', 'Soi lỗi']];
      return put;
    },
    async run(_v, act) {
      if (act === 'viet') return khoViet();
      if (act === 've') {
        if (!S.brief.trim()) throw new Error('Tả cảnh bạn muốn trước đã');
        const o = await Studio.draw({ brief: S.brief.trim(), shot: S.shot, style: S.style, secs: secsNow(), clear: clearNow(), images: picsNow() }, runner());
        S.html = o.html; S.pick = null; stage.t = 0; S.play = true;
        return o.left.length ? `Còn ${o.left.length} điểm AI chưa sửa được, xem kỹ trước khi chèn` : 'Đã vẽ xong';
      }
      if (act === 'sua') {
        const base = S.mode === 'ma' ? S.code : S.html;
        if (!S.ask.trim()) throw new Error('Ghi điều bạn muốn sửa vào ô bên trên');
        const where = S.pick ? ` (chỉ vào phần tử ${S.pick.at}${S.pick.text ? ` có chữ "${S.pick.text}"` : ''} lúc ${S.pick.t}s, mã của nó: ${S.pick.html})` : '';
        const o = await Studio.draw({ html: base, ask: `${S.ask.trim()}${where}`, brief: S.brief || S.ask, style: S.mode === 'ma' ? null : S.style, secs: secsNow(), clear: clearNow(), images: picsNow(), rounds: 2 }, runner());
        if (S.mode === 'ma') S.code = o.html; else S.html = o.html;
        S.ask = ''; S.pick = null;
        return 'Đã sửa cảnh';
      }
      const o = await current();
      if (!o) throw new Error(S.mode === 'ma' ? 'Dán mã cảnh trước đã' : S.mode === 'kho' ? 'Chọn một mẫu trước đã' : 'Chưa có cảnh');
      if (act === 'soi') {
        K.say('Soi cảnh', null);
        const list = Forms.problems(await Studio.look(o));
        return list.length ? `${list.length} điểm cần sửa: ${list[0]}` : 'Không thấy lỗi';
      }
      return shotDone(o, act === 'cuoi' ? 'cuoi' : 'phat');
    }
  };

  // ===== DỰNG CẢ VIDEO =====
  const nameOf = (s) => (s.kind === 'clip' ? (s.media[0] === 'v' ? 'Cảnh quay' : 'Ảnh') : s.kind === 've' ? 'AI vẽ riêng' : Scenes.byId.get(s.tpl).name);
  const lead = (s) => (s.kind === 've' ? s.brief : s.kind === 'clip' ? s.say : Object.values(s.v || {}).map((x) => (Array.isArray(x) ? x[0] : x)).find((x) => x && !/^anh\d+$/.test(x))) || '';
  const total = () => Math.round(F.plan.scenes.reduce((a, s) => a + s.secs, 0));
  function rowsHtml() {
    return `<div class="sc-plan">${F.plan.scenes.map((s, i) => `<section class="${F.row === i ? 'open' : ''}"><header data-row="${i}"><b>${i + 1}</b><span><strong>${esc(nameOf(s))}</strong><em>${esc(String(lead(s)).slice(0, 60))}</em></span><time>${s.secs}s</time></header>
      ${F.row === i ? `<div class="sc-body">
        ${s.kind === 'canh' ? `<div class="tool-field"><label>Cảnh mẫu</label><select class="select-input" data-p-tpl>${Scenes.LIST.filter((t) => !t.clear).map((t) => `<option value="${t.id}" ${t.id === s.tpl ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>${Scenes.byId.get(s.tpl).f.map((x) => fieldHtml(x, s.v[x.k], 'data-p-val')).join('')}` : ''}
        ${s.kind === 've' ? `<textarea class="text-input" rows="3" data-p-brief>${esc(s.brief)}</textarea>` : ''}
        ${s.kind === 'clip' ? `<div class="tool-field"><label>Tệp</label><select class="select-input" data-p-media>${Studio.videos().map((m, k) => `<option value="v${k + 1}" ${s.media === `v${k + 1}` ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}${picsNow().map((m, k) => `<option value="anh${k + 1}" ${s.media === `anh${k + 1}` ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>${s.media[0] === 'v' ? `<div class="tool-field"><label>Lấy từ giây</label><input type="number" class="text-input" min="0" step="0.5" value="${s.from || 0}" data-p-from /></div>` : ''}` : ''}
        <div class="tool-field"><label>Độ dài</label><input type="range" min="1" max="15" step="0.5" value="${s.secs}" data-p-secs /><b>${s.secs}s</b></div>
        <div class="tool-field col"><label>Lời đọc</label><textarea class="text-input" rows="2" data-p-say>${esc(s.say || '')}</textarea></div>
        <div class="tool-seg"><button type="button" data-p-up>Lên</button><button type="button" data-p-down>Xuống</button><button type="button" data-p-dup>Nhân đôi</button><button type="button" data-p-del>Xóa</button></div></div>` : ''}</section>`).join('')}
      <button type="button" class="btn-secondary" data-p-add>Thêm cảnh</button></div>`;
  }
  const filmOpt = {
    t: 'own', key: 'film',
    html() {
      const form = Forms.formById.get(F.form);
      if (S.open === 'film') return styleBtn(F.style || form.style, 'film') + styleList(F.style || form.style);
      const vids = Studio.videos().length;
      const pics = picsNow().length;
      const setup = `<div class="tool-field"><label>Dạng video</label><select class="select-input" data-form>${Forms.GROUPS.map((g, i) => `<optgroup label="${esc(g)}">${Forms.FORMS.filter((f) => f.g === i).map((f) => `<option value="${f.id}" ${f.id === F.form ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <textarea class="text-input" rows="4" data-f-brief placeholder="Chủ đề, ý chính, số liệu thật, lời kêu gọi">${esc(F.brief)}</textarea>
        ${styleBtn(F.style || form.style, 'film')}
        <div class="tool-field"><label>Độ dài</label><input type="range" min="8" max="180" step="1" value="${F.secs || form.secs}" data-f-secs /><b>${F.secs || form.secs}s</b></div>
        <div class="tool-field"><label>Giọng đọc</label><select class="select-input" data-f-voice><option value="">Không</option>${(C().ownVoices ? C().ownVoices() : []).map((x) => `<option value="mimvox:${esc(x.id)}" ${F.voice === `mimvox:${x.id}` ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}${C().voices().map((x) => `<option value="free:${x.id}" ${F.voice === `free:${x.id}` ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></div>
        <label class="tool-check"><input type="checkbox" data-f-music ${F.music ? 'checked' : ''} />Nhạc nền</label>
        ${F.voice ? `<label class="tool-check"><input type="checkbox" data-f-subs ${F.subs ? 'checked' : ''} />Phụ đề lời đọc</label>` : ''}
        <div class="tool-hint">Tư liệu trong dự án: ${vids} video, ${pics} ảnh</div>`;
      if (!F.plan) return setup;
      return `<div class="tool-hint">${F.plan.scenes.length} cảnh, khoảng ${total()} giây. Bấm từng cảnh để sửa</div>${rowsHtml()}<details class="sc-setup" ${F.setup ? 'open' : ''}><summary>Thiết lập</summary>${setup}</details>`;
    },
    bind(el, _v, redo) {
      bindStyles(el, 'film', (id) => { F.style = id; }, redo);
      all(el, '[data-form]', 'change', (x) => { F.form = x.value; F.style = ''; F.secs = 0; redo(); });
      all(el, '[data-f-brief]', 'input', (x) => { F.brief = x.value; });
      all(el, '[data-f-secs]', 'input', (x) => { F.secs = Number(x.value); x.nextElementSibling.textContent = `${x.value}s`; });
      all(el, '[data-f-voice]', 'change', (x) => { F.voice = x.value; redo(); });
      all(el, '[data-f-music]', 'change', (x) => { F.music = x.checked; });
      all(el, '[data-f-subs]', 'change', (x) => { F.subs = x.checked; });
      all(el, '.sc-setup', 'toggle', (x) => { F.setup = x.open; });
      if (!F.plan) return;
      const list = F.plan.scenes;
      const s = list[F.row];
      all(el, '[data-row]', 'click', (b) => { const i = Number(b.dataset.row); F.row = F.row === i ? -1 : i; redo(); });
      all(el, '[data-p-add]', 'click', () => { const T = Scenes.byId.get('mo-dau'); list.push({ kind: 'canh', tpl: T.id, v: Scenes.defaults(T), secs: 3, say: '' }); F.row = list.length - 1; redo(); });
      if (!s) return;
      all(el, '[data-p-tpl]', 'change', (x) => { const T = Scenes.byId.get(x.value); s.tpl = T.id; s.v = { ...Scenes.defaults(T), ...Object.fromEntries(Object.entries(s.v).filter(([k]) => T.f.some((y) => y.k === k))) }; redo(); });
      all(el, '[data-p-val]', 'input', (x) => { s.v[x.dataset.pVal] = x.value; });
      all(el, '[data-p-brief]', 'input', (x) => { s.brief = x.value; });
      all(el, '[data-p-media]', 'change', (x) => { s.media = x.value; redo(); });
      all(el, '[data-p-from]', 'input', (x) => { s.from = Math.max(0, Number(x.value) || 0); });
      all(el, '[data-p-secs]', 'input', (x) => { s.secs = Number(x.value); x.nextElementSibling.textContent = `${x.value}s`; });
      all(el, '[data-p-say]', 'input', (x) => { s.say = x.value; });
      const move = (d) => { const j = F.row + d; if (j < 0 || j >= list.length) return; [list[F.row], list[j]] = [list[j], list[F.row]]; F.row = j; redo(); };
      all(el, '[data-p-up]', 'click', () => move(-1));
      all(el, '[data-p-down]', 'click', () => move(1));
      all(el, '[data-p-dup]', 'click', () => { list.splice(F.row + 1, 0, JSON.parse(JSON.stringify(s))); F.row += 1; redo(); });
      all(el, '[data-p-del]', 'click', () => { list.splice(F.row, 1); F.row = -1; if (!list.length) F.plan = null; redo(); });
    }
  };
  const filmTool = {
    id: 'dung-video', g: 9, name: 'Dựng cả video', opts: [filmOpt], hand: true,
    get actions() { if (S.open === 'film') return []; return F.plan ? [['dung', 'Dựng'], ['plan', 'Lập lại']] : [['plan', 'Lập phân cảnh']]; },
    async run(_v, act) {
      const form = Forms.formById.get(F.form);
      const run = runner();
      if (act === 'plan') {
        const p = await Studio.plan({ form: F.form, brief: F.brief, style: F.style || form.style, secs: F.secs || form.secs, voice: Boolean(F.voice) }, run);
        F.plan = p; F.row = -1;
        return p.blank ? (F.brief.trim() ? 'Chưa gắn AI nên dùng khung mẫu, bấm từng cảnh để sửa chữ' : 'Đã có khung mẫu, bấm từng cảnh để sửa chữ') : `Đã lập ${p.scenes.length} cảnh`;
      }
      C().state.project.form = F.form;
      const r = await Studio.film({ ...F.plan, style: F.style || F.plan.style }, { voice: F.voice, music: F.music, subs: F.subs }, run);
      setTimeout(() => C().reviewWithUser(r.made, F.brief || form.name), 50);
      return r.bad.length ? `Đã dựng ${r.secs}s. ${r.bad.slice(0, 2).join('. ')}` : `Đã dựng ${r.secs}s`;
    }
  };

  // ===== DỰNG THEO VIDEO MẪU =====
  const likeTool = {
    id: 'theo-mau', g: 9, name: 'Dựng theo video mẫu', hand: true,
    opts: [K.txt('brief', '', 'Nội dung mới: chữ, ảnh, chủ đề của bạn', 3), K.rng('from', 'Bắt đầu từ giây', 0, 60, 0, 's'), K.rng('len', 'Độ dài đoạn mẫu', 1, 12, 4, 's')],
    note: 'Chọn video mẫu trên dòng thời gian. Chỉ học nhịp và cách chuyển động, không chép chữ, logo hay hình của người khác',
    actions: [['run', 'Vẽ theo mẫu'], ['nhip', 'Dựng theo nhịp']],
    async run(v, act) {
      if (act === 'nhip') {
        // Lấy nhịp cắt, zoom, chỗ đặt chữ của mẫu rồi xếp tư liệu của người dùng vào
        const Lab = root.FrameLabLab;
        const job = { say: (n, x) => K.say(n, x), check: K.check, onStop() {} };
        const sel = C().selected();
        const lib = C().state.mediaLibrary.filter((x) => x.type === 'video' && x.filePath);
        const m = (sel && lib.find((x) => x.id === sel.mediaId)) || lib.find((x) => C().pickedMedia().has(x.id));
        if (!m) throw new Error('Chọn video mẫu trong Tệp phương tiện hoặc trên dòng thời gian');
        const { plan, msg } = await Lab.learnSample({ mediaId: m.id }, job);
        const n = await Lab.applySample(plan, null, [m.id], job, () => C().pushHistory('Dựng theo nhịp mẫu'));
        return `Đã xếp ${n} cảnh. Mẫu có ${msg}`;
      }
      const c = K.pick(['video'], 'Chọn video mẫu trên dòng thời gian');
      if (!String(v.brief).trim()) throw new Error('Ghi nội dung mới của bạn trước đã');
      const m = { ...(C().state.mediaLibrary.find((x) => x.id === c.mediaId) || {}), filePath: c.filePath };
      const a = Math.min((Number(c.trimStart) || 0) + Number(v.from), Math.max(0, (m.duration || c.duration) - 1));
      const run = runner();
      const g = await Studio.learn(m, [a, Math.min(m.duration || a + 4, a + Number(v.len))], run);
      Object.assign(S, { mode: 'ai', brief: String(v.brief).trim(), secs: Math.max(1.5, g.secs), clear: false, html: '', pick: null, edit: '' });
      const o = await Studio.draw({ brief: `${S.brief}\nREFERENCE MOTION (rebuild the movement and rhythm, with the new content only): ${g.text}`, secs: S.secs, clear: false, images: picsNow() }, run);
      S.html = o.html;
      setTimeout(() => { root.FrameLabExt.open('xuong'); C().rerender(); }, 60);
      return 'Đã vẽ theo mẫu, xem rồi bấm Chèn';
    }
  };

  Tools.add([studioTool, filmTool, likeTool]);
  // Mở lại nguồn của một cảnh đã đặt trên dòng thời gian
  function editClip(clip) {
    const k = Studio.sceneOf(clip);
    if (!k) return false;
    Object.assign(S, { edit: clip.id, style: k.style || S.style, secs: k.secs, clear: k.clear, from: k.images && k.images.length ? k.images : null, pick: null, open: '' });
    if (k.tsx) { S.mode = 'ma'; S.code = k.tsx; } else if (k.khoP) { S.mode = 'kho'; Object.assign(H, { id: '', p: k.khoP, v: { ...(k.v || {}) } }); } else if (k.kho) { S.mode = 'kho'; H.id = k.kho; H.p = null; H.v = { ...(k.v || {}) }; const { secs, clear } = k; Studio.khoGet(k.kho).then((p) => { if (H.id !== k.kho) return; H.p = p; S.secs = secs; S.clear = clear; C().rerender(); }).catch((err) => C().toast(err.message)); } else if (k.tpl && Scenes.byId.has(k.tpl)) { S.mode = 'mau'; S.tpl = k.tpl; S.vals[k.tpl] = { ...(k.v || {}) }; } else if (k.brief) { S.mode = 'ai'; S.brief = k.brief; S.html = k.html; } else { S.mode = 'ma'; S.code = k.html; }
    root.FrameLabExt.open('xuong');
    C().openTab('ext');
    return true;
  }
  root.FrameLabScenePanel = { S, F, H, editClip, set: (o) => Object.assign(S, o), setFilm: (o) => Object.assign(F, o) };
})(window);
