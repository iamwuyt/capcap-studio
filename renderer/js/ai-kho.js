/* FrameLab Studio - Bảng dành cho AI trong tab Mở rộng: nhân vật, gu của kênh, công thức, kỹ năng, sổ tay, phòng AI, các bản dựng.
   Kèm danh sách việc chạy nền ở thanh tiêu đề và hàng chọn bản dựng trên dòng thời gian */
(function (root) {
  const Tools = root.FrameLabTools;
  const Lab = root.FrameLabLab;
  const Core = root.FrameLabAiCore;
  const Book = root.FrameLabSoTay;
  const K = Tools.kit;
  const { esc } = K;
  const C = () => Tools.context();
  const $ = (id) => document.getElementById(id);
  const all = (el, q, ev, fn) => el.querySelectorAll(q).forEach((x) => x.addEventListener(ev, (e) => fn(x, e)));
  const own = (key, html, bind) => [{ t: 'own', key, html, bind }];
  const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.500A1.500 1.500 0 0 1 3 13.500v-9A1.500 1.500 0 0 1 4.500 3h9A1.500 1.500 0 0 1 15 4.500V5"/></svg>';
  const copyBtn = (k) => `<button type="button" class="ai-copy" data-copy="${esc(k)}" title="Sao chép" aria-label="Sao chép">${COPY}</button>`;
  const xBtn = (k) => `<button type="button" class="tool-x" data-del="${esc(k)}" title="Xóa" aria-label="Xóa">✕</button>`;
  async function copy(text) { await navigator.clipboard.writeText(text); C().toast('Đã sao chép'); }
  const safely = (fn) => async (...a) => { try { await fn(...a); } catch (err) { C().toast(err.message); } };
  const field = (label, name, value, ph = '') => `<div class="tool-field"><label>${label}</label><input type="text" class="text-input" data-i="${name}" placeholder="${esc(ph)}" value="${esc(value || '')}" /></div>`;

  // ===== NHÂN VẬT, SẢN PHẨM =====
  const P = { edit: null };
  const pics = () => C().state.mediaLibrary.filter((m) => m.type === 'image' && m.filePath && !m.cu && /\.(png|jpe?g|webp)$/i.test(m.filePath)).slice(-24).reverse();
  const castTool = {
    id: 'nhan-vat', g: 9, name: 'Nhân vật, sản phẩm', hand: true,
    get actions() { return P.edit ? [['luu', 'Lưu'], ['bo', 'Hủy']] : [['them', 'Thêm']]; },
    opts: own('nv', () => {
      const e = P.edit;
      if (!e) return `<div class="cast-grid">${Lab.know['nhan-vat'].map((c) => `<div><button type="button" data-edit="${esc(c.id)}">${c.pics && c.pics[0] ? `<img src="${esc(C().fileUrl(c.pics[0]))}" alt="" />` : '<i></i>'}<span>${esc(c.name)}</span></button>${xBtn(c.id)}</div>`).join('') || '<div class="lib-empty">Chưa có nhân vật nào</div>'}</div>`;
      return `${field('Tên', 'name', e.name, 'Ví dụ Lan, Xe X1')}<textarea class="text-input" rows="3" data-i="desc" placeholder="Tuổi, tóc, trang phục, màu, chất liệu...">${esc(e.desc)}</textarea>
        <div class="tool-field col"><label>Ảnh mẫu${e.pics.length ? ` (${e.pics.length})` : ''}</label><div class="gen-pics"><button type="button" data-pick>+ Tệp</button>${e.pics.map((f, i) => `<button type="button" class="active" data-off="${i}" title="Bỏ ảnh"><img src="${esc(C().fileUrl(f))}" alt="" /></button>`).join('')}${pics().filter((m) => !e.from.includes(m.filePath)).map((m) => `<button type="button" data-on="${esc(m.id)}" title="${esc(m.name)}"><img src="${esc(C().fileUrl(m.filePath))}" alt="" /></button>`).join('')}</div></div>`;
    }, (el, _v, redo) => {
      all(el, '[data-i]', 'input', (x) => { P.edit[x.dataset.i] = x.value; });
      all(el, '[data-edit]', 'click', (b) => { const c = Lab.know['nhan-vat'].find((x) => x.id === b.dataset.edit); P.edit = { ...c, pics: [...(c.pics || [])], from: [] }; C().rerender(); });
      all(el, '[data-del]', 'click', safely(async (b) => { const c = Lab.know['nhan-vat'].find((x) => x.id === b.dataset.del); await Lab.keep('nhan-vat', Lab.know['nhan-vat'].filter((x) => x !== c)); await C().api.know.drop(c.pics); redo(); }));
      all(el, '[data-off]', 'click', (b) => { P.edit.pics.splice(Number(b.dataset.off), 1); P.edit.from = []; redo(); });
      const add = async (file) => { if (P.edit.pics.length >= 6) throw new Error('Tối đa 6 ảnh mẫu'); P.edit.pics.push(file); P.edit.from.push(file); redo(); };
      all(el, '[data-on]', 'click', safely(async (b) => add(C().state.mediaLibrary.find((m) => m.id === b.dataset.on).filePath)));
      all(el, '[data-pick]', 'click', safely(async () => { const f = await C().api.tools.pick('image'); if (f.ok) await add(f.files[0].filePath); else if (f.error) throw new Error(f.error); }));
    }),
    async run(_v, act) {
      if (act === 'them') { P.edit = { id: '', name: '', desc: '', pics: [], from: [] }; return ''; }
      const e = P.edit;
      if (act === 'bo') { P.edit = null; return ''; }
      const name = String(e.name || '').replace(/[@\n]/g, '').trim().slice(0, 40);
      if (!name) throw new Error('Đặt tên cho nhân vật');
      if (Lab.know['nhan-vat'].some((x) => x.id !== e.id && Core.plain(x.name) === Core.plain(name))) throw new Error('Đã có tên này');
      const kept = [];
      for (const f of e.pics) { const r = await C().api.know.pic(f); if (!r.ok) throw new Error(r.error); kept.push(r.filePath); }
      const old = Lab.know['nhan-vat'].find((x) => x.id === e.id);
      const row = { id: e.id || Lab.newId('nv'), name, desc: String(e.desc || '').trim().slice(0, 600), pics: kept };
      await Lab.keep('nhan-vat', old ? Lab.know['nhan-vat'].map((x) => (x === old ? row : x)) : [...Lab.know['nhan-vat'], row]);
      if (old) await C().api.know.drop((old.pics || []).filter((f) => !kept.includes(f)));
      P.edit = null;
      return `Đã lưu ${name}, nhắc @${name} khi tạo ảnh, video`;
    }
  };

  // ===== GU CỦA KÊNH =====
  const G = { edit: null };
  const TONES = ['Trẻ trung', 'Chuyên nghiệp', 'Ấm áp, kể chuyện', 'Hài hước', 'Sang trọng'];
  const chanTool = {
    id: 'kenh', g: 9, name: 'Gu của kênh', hand: true,
    get actions() { return G.edit ? [['luu', 'Lưu'], ['bo', 'Hủy']] : [['them', 'Thêm kênh'], ...(Lab.channel() ? [['hoc', 'Học từ bản này']] : [])]; },
    opts: own('kenh', () => {
      const e = G.edit;
      const now = Lab.channel();
      if (!e) {
        const t = now && Core.tasteOf(now);
        const chips = t ? [t.ratio, ...(t.fonts || []), t.secondsPerShot && `${t.secondsPerShot}s mỗi cảnh`, t.tone, t.musicDb !== undefined && `Nhạc ${t.musicDb} dB`].filter(Boolean) : [];
        return `<div class="gen-rows"><div class="${now ? '' : 'active'}"><button type="button" data-use="">Không theo kênh nào</button></div>${Lab.know.kenh.map((c) => `<div class="${c === now ? 'active' : ''}"><button type="button" data-use="${esc(c.id)}">${esc(c.name)}<small>${c.auto && c.auto.n ? `${c.auto.n} bản đã học` : ''}</small></button><button type="button" class="btn-secondary" data-edit="${esc(c.id)}">Sửa</button>${xBtn(c.id)}</div>`).join('')}</div>
          ${t ? `<div class="taste">${(t.colors || []).map((c) => `<u style="background:${esc(c)}" title="${esc(c)}"></u>`).join('')}${chips.map((c) => `<span>${esc(c)}</span>`).join('')}</div>` : ''}`;
      }
      const s = e.set;
      const sel = (label, k, list) => `<div class="tool-field"><label>${label}</label><select class="select-input" data-s="${k}"><option value="">Tự học</option>${list.map((x) => `<option ${String(s[k] || '') === String(x) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
      const txt = (label, k, ph) => `<div class="tool-field"><label>${label}</label><input type="text" class="text-input" data-s="${k}" placeholder="${esc(ph)}" value="${esc(s[k] || '')}" /></div>`;
      return `${field('Tên kênh', 'name', e.name)}${sel('Khung', 'ratio', ['9:16', '16:9', '1:1', '4:5'])}${sel('Phông', 'font', C().fonts())}${txt('Màu', 'colors', '#ffd400 #111111')}${txt('Giây mỗi cảnh', 'shot', 'Tự học')}${txt('Độ dài', 'secs', 'Tự học')}${sel('Giọng điệu', 'tone', TONES)}${txt('Nhạc', 'music', 'Tự học')}
        <div class="tool-field col"><label>Nên</label><textarea class="text-input" rows="2" data-s="dos">${esc(s.dos || '')}</textarea></div><div class="tool-field col"><label>Không nên</label><textarea class="text-input" rows="2" data-s="donts">${esc(s.donts || '')}</textarea></div>
        <label class="tool-check"><input type="checkbox" data-auto ${e.stop ? '' : 'checked'} />Học từ các bản bấm Chấp nhận</label>`;
    }, (el, _v, redo) => {
      all(el, '[data-use]', 'click', (b) => { const s = C().state; if (b.dataset.use) s.project.channel = b.dataset.use; else delete s.project.channel; Lab.context().saveCurrentProjectSilently(); C().rerender(); });
      all(el, '[data-edit]', 'click', (b) => { const c = Lab.know.kenh.find((x) => x.id === b.dataset.edit); G.edit = { ...c, set: { ...(c.set || {}) } }; C().rerender(); });
      all(el, '[data-del]', 'click', safely(async (b) => { await Lab.keep('kenh', Lab.know.kenh.filter((x) => x.id !== b.dataset.del)); redo(); }));
      all(el, '[data-i]', 'input', (x) => { G.edit.name = x.value; });
      all(el, '[data-s]', 'input', (x) => { G.edit.set[x.dataset.s] = x.value; });
      all(el, '[data-auto]', 'change', (x) => { G.edit.stop = !x.checked; });
    }),
    async run(_v, act) {
      if (act === 'them') { G.edit = { id: '', name: '', set: {} }; return ''; }
      if (act === 'bo') { G.edit = null; return ''; }
      if (act === 'hoc') { const ch = Lab.channel(); const next = Core.learnTaste(ch, C().state); if (next === ch) throw new Error('Dòng thời gian đang trống'); await Lab.keep('kenh', Lab.know.kenh.map((x) => (x === ch ? next : x))); return `Đã học cách dựng này cho ${ch.name}`; }
      const e = G.edit;
      const name = String(e.name || '').trim().slice(0, 50);
      if (!name) throw new Error('Đặt tên kênh');
      const row = { ...e, name, id: e.id || Lab.newId('k') };
      await Lab.keep('kenh', e.id ? Lab.know.kenh.map((x) => (x.id === e.id ? row : x)) : [...Lab.know.kenh, row]);
      if (!e.id) { C().state.project.channel = row.id; await Lab.keep('kenh', Lab.know.kenh); Lab.context().saveCurrentProjectSilently(); }
      G.edit = null;
      return `Đã lưu ${name}`;
    }
  };

  // ===== CÔNG THỨC =====
  const R = { cur: '', texts: {}, name: '' };
  const media = () => { const l = C().state.mediaPicked; const ids = l && l.size ? [...l] : []; return C().state.mediaLibrary.filter((m) => ids.includes(m.id) && ['video', 'image'].includes(m.type)).map((m) => m.id); };
  const recipeTool = {
    id: 'cong-thuc', g: 9, name: 'Công thức dựng', hand: true,
    get actions() { return R.cur && Lab.know['cong-thuc'].some((x) => x.id === R.cur) ? [['ap', 'Dựng'], ['luu', 'Lưu bản đang dựng']] : [['luu', 'Lưu bản đang dựng']]; },
    opts: own('ct', () => {
      const r = Lab.know['cong-thuc'].find((x) => x.id === R.cur);
      const texts = r ? r.others.filter((c) => c.type === 'text') : [];
      return `<div class="gen-rows">${Lab.know['cong-thuc'].map((x) => `<div class="${x === r ? 'active' : ''}"><button type="button" data-use="${esc(x.id)}">${esc(x.name)}<small>${x.slots.length} cảnh · ${Math.round(x.secs)}s</small></button>${xBtn(x.id)}</div>`).join('') || '<div class="lib-empty">Chưa có công thức nào</div>'}</div>
        ${texts.slice(0, 12).map((c, i) => `<div class="tool-field"><label>Chữ ${i + 1}</label><input type="text" class="text-input" data-t="${i}" value="${esc(R.texts[i] === undefined ? c.text : R.texts[i])}" /></div>`).join('')}`;
    }, (el, _v, redo) => {
      all(el, '[data-use]', 'click', (b) => { R.cur = R.cur === b.dataset.use ? '' : b.dataset.use; R.texts = {}; C().rerender(); });
      all(el, '[data-t]', 'input', (x) => { R.texts[Number(x.dataset.t)] = x.value; });
      all(el, '[data-del]', 'click', safely(async (b) => { await Lab.keep('cong-thuc', Lab.know['cong-thuc'].filter((x) => x.id !== b.dataset.del)); redo(); }));
    }),
    async run(_v, act) {
      if (act === 'luu') { const r = await Lab.saveRecipe(C().state.project.name); R.cur = r.id; return `Đã lưu công thức ${r.name}`; }
      const r = Lab.know['cong-thuc'].find((x) => x.id === R.cur);
      const texts = []; Object.entries(R.texts).forEach(([i, t]) => { texts[i] = t; });
      const n = await Lab.applyRecipe(r, media(), texts, jobLike(), () => C().pushHistory('Dựng theo công thức'));
      return `Đã dựng ${n} cảnh`;
    }
  };
  // Việc của bảng dùng thanh tiến độ của công cụ
  const jobLike = () => ({ say: (n, v) => K.say(n, v), check: K.check, onStop() {} });

  // ===== KỸ NĂNG TỪ GITHUB =====
  const S = { url: '', list: null, view: '' };
  async function addSkill(url) {
    const r = await C().api.know.skill(url);
    if (!r.ok) throw new Error(r.error);
    if (r.choose) { S.list = r.choose; return ''; }
    S.list = null;
    const old = Lab.know['ky-nang'].find((x) => x.url === r.skill.url);
    // Nội dung mới thì tắt lại: phải xem rồi mới bật được
    const row = { ...r.skill, id: old ? old.id : Lab.newId('kn'), on: Boolean(old && old.on && old.text === r.skill.text), seen: Boolean(old && old.seen && old.text === r.skill.text) };
    await Lab.keep('ky-nang', old ? Lab.know['ky-nang'].map((x) => (x === old ? row : x)) : [...Lab.know['ky-nang'], row]);
    S.view = row.id;
    await saw(row.id);
    return `Đã tải ${row.name}`;
  }
  const saw = (id) => Lab.keep('ky-nang', Lab.know['ky-nang'].map((x) => (x.id === id ? { ...x, seen: true } : x)));
  const skillTool = {
    id: 'ky-nang', g: 9, name: 'Kỹ năng từ GitHub', hand: true, go: 'Tải',
    opts: own('kn', () => `<input type="text" class="text-input" data-i="url" spellcheck="false" placeholder="https://github.com/..." value="${esc(S.url)}" />
      ${S.list ? `<div class="gen-rows">${S.list.map((x, i) => `<div><button type="button" data-one="${i}">${esc(x.name)}</button></div>`).join('')}</div>` : ''}
      <div class="ai-rows">${Lab.know['ky-nang'].map((x) => `<div class="${x.id === S.view ? 'open' : ''}"><button type="button" class="ai-name" data-view="${esc(x.id)}">${esc(x.name)}</button>${copyBtn(x.id)}<label class="ai-switch" title="${x.on ? 'Tắt' : 'Bật'}"><input type="checkbox" data-on="${esc(x.id)}" ${x.on ? 'checked' : ''} ${x.seen ? '' : 'disabled'} /><i></i></label>${xBtn(x.id)}${x.id === S.view ? `<pre>${esc(x.text.slice(0, 60000))}</pre>` : ''}</div>`).join('')}</div>`, (el, _v, redo) => {
      all(el, '[data-i]', 'input', (x) => { S.url = x.value; });
      all(el, '[data-one]', 'click', safely(async (b) => { const x = S.list[Number(b.dataset.one)]; await addSkill(x.url); redo(); }));
      all(el, '[data-view]', 'click', safely(async (b) => { S.view = S.view === b.dataset.view ? '' : b.dataset.view; if (S.view) await saw(S.view); redo(); }));
      all(el, '[data-copy]', 'click', safely((b) => copy(Lab.know['ky-nang'].find((x) => x.id === b.dataset.copy).text)));
      all(el, '[data-on]', 'change', safely(async (x) => { await Lab.keep('ky-nang', Lab.know['ky-nang'].map((y) => (y.id === x.dataset.on ? { ...y, on: x.checked } : y))); redo(); }));
      all(el, '[data-del]', 'click', safely(async (b) => { await Lab.keep('ky-nang', Lab.know['ky-nang'].filter((x) => x.id !== b.dataset.del)); redo(); }));
    }),
    async run() { if (!S.url.trim()) throw new Error('Dán địa chỉ GitHub trước đã'); const m = await addSkill(S.url.trim()); if (m) S.url = ''; return m; }
  };

  // ===== SỔ TAY: chỉ hiện tên, bấm chép =====
  const bookTool = {
    id: 'so-tay', g: 9, name: 'Sổ tay 3D và chuyển động', hand: true, go: '',
    opts: own('st', () => `<div class="ai-rows">${Book.LIST.map((x) => `<div><span class="ai-name">${esc(x.name)}</span>${copyBtn(x.id)}</div>`).join('')}</div>`, (el) => all(el, '[data-copy]', 'click', safely((b) => copy(Book.byId(b.dataset.copy).text))))
  };

  // ===== PHÒNG AI =====
  const W = { files: null };
  const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const scan = async () => { const r = await C().api.lab.list(await Lab.room()); W.files = r.ok ? r.files : []; };
  const labTool = {
    id: 'phong-ai', g: 9, name: 'Phòng AI', hand: true, actions: [['mo', 'Mở thư mục']],
    opts: own('pa', () => `<div class="ai-rows">${(W.files || []).slice(0, 60).map((f) => `<div><span class="ai-name" title="${esc(f.name)}">${esc(f.name)}</span><small>${size(f.size)}</small>${/\.(png|jpe?g|webp|gif|mp4|mov|webm|mkv|mp3|wav|m4a|ogg|flac)$/i.test(f.name) ? `<button type="button" class="btn-secondary" data-take="${esc(f.name)}">Thêm</button>` : ''}${xBtn(f.name)}</div>`).join('') || `<div class="lib-empty">${W.files ? 'Chưa có tệp nào' : 'Đang đọc...'}</div>`}</div>`, (el, _v, redo) => {
      if (!W.busy && (!W.files || Date.now() - W.at > 4000)) { W.busy = true; scan().catch(() => { W.files = []; }).finally(() => { W.busy = false; W.at = Date.now(); if (el.isConnected) redo(); }); }
      all(el, '[data-take]', 'click', safely(async (b) => { const r = await Lab.context().api.lab.take({ ...await Lab.room(), file: b.dataset.take }); if (!r.ok) throw new Error(r.error); C().addMediaItems([{ name: b.dataset.take.split('/').pop().replace(/\.\w+$/, ''), filePath: r.filePath, probe: r.probe }])[0].made = 'phong-ai'; C().toast('Đã đưa vào Tệp phương tiện'); redo(); }));
      all(el, '[data-del]', 'click', safely(async (b) => { await C().api.lab.remove({ ...await Lab.room(), file: b.dataset.del }); await scan(); redo(); }));
    }),
    async run() { await C().api.lab.open(await Lab.room()); return ''; }
  };

  // ===== CÁC BẢN DỰNG =====
  const sheetView = { src: '' };
  const verTool = {
    id: 'ban-dung', g: 9, name: 'Các bản dựng', hand: true,
    get actions() { return [['them', 'Thêm bản'], ...(Lab.variants().length > 1 ? [['so', 'So các bản']] : [])]; },
    opts: own('bd', () => { const l = Lab.variants(); const cur = C().state.project.variant; return `<div class="gen-rows">${l.map((v) => `<div class="${v.id === cur ? 'active' : ''}"><button type="button" data-open="${esc(v.id)}">${esc(v.name)}</button>${l.length > 1 ? xBtn(v.id) : ''}</div>`).join('') || '<div class="active"><button type="button">Bản 1</button></div>'}</div>${sheetView.src && l.length > 1 ? `<img class="ver-sheet" src="${sheetView.src}" alt="" />` : ''}`; }, (el) => {
      all(el, '[data-open]', 'click', (b) => openVer(b.dataset.open));
      all(el, '[data-del]', 'click', safely((b) => { Lab.dropVariant(Lab.variants().find((v) => v.id === b.dataset.del)); C().rerender(); }));
    }),
    async run(_v, act) {
      if (act === 'them') { const v = Lab.newVariant(''); return `Đang sửa trên ${v.name}`; }
      await Lab.compare(jobLike());
      sheetView.src = Lab.lastSheet();
      return '';
    }
  };
  function openVer(id) { const v = Lab.variants().find((x) => x.id === id); if (v && v.id !== C().state.project.variant) { Lab.openVariant(v); C().rerender(); } }
  function paintVersions() {
    const bar = $('variantBar');
    if (!bar || !Lab.context()) return;
    const l = Lab.variants();
    const key = JSON.stringify([l.map((v) => [v.id, v.name]), C().state.project.variant]);
    if (bar.dataset.key === key) return;
    bar.dataset.key = key;
    bar.hidden = l.length < 2;
    bar.innerHTML = l.length < 2 ? '' : l.map((v) => `<button type="button" data-ver="${esc(v.id)}" class="${v.id === C().state.project.variant ? 'active' : ''}">${esc(v.name)}</button>`).join('');
    all(bar, '[data-ver]', 'click', (b) => openVer(b.dataset.ver));
  }

  // ===== CẢI THIỆN KHẢ NĂNG =====
  const okBtn = (k) => `<button type="button" class="tool-x ai-ok" data-yes="${esc(k)}" title="Giữ" aria-label="Giữ">✓</button>`;
  const ideaRow = (x) => `<div class="cho"><span class="ai-name" title="${esc(x.text)}">${esc(x.text)}</span>${okBtn(x.id)}${`<button type="button" class="tool-x" data-no="${esc(x.id)}" title="Bỏ" aria-label="Bỏ">✕</button>`}</div>`;
  const bindIdeas = (el, redo) => { for (const [k, yes] of [['yes', true], ['no', false]]) all(el, `[data-${k}]`, 'click', safely(async (b) => { await Lab.decide(b.dataset[k], yes); redo(); })); };
  // Bảng nhỏ dưới thanh xuất: chỉ hiện khi có đề xuất
  let ideaRun = 0;
  async function afterExport() {
    const box = $('exportIdeas');
    if (!box || !Lab.context()) return;
    const run = ++ideaRun;
    box.innerHTML = '';
    const form = Lab.formOf();
    await Lab.improve();
    const paint = () => { if (run !== ideaRun) return; const l = Lab.waiting(form); box.innerHTML = l.length ? `<b>Cải thiện khả năng</b><div class="ai-rows">${l.map(ideaRow).join('')}</div>` : ''; bindIdeas(box, paint); };
    paint();
  }
  const learnTool = {
    id: 'kinh-nghiem', g: 9, name: 'Cải thiện khả năng', hand: true, go: '', actions: [],
    opts: own('bh', () => {
      const { FORMS, GROUPS } = root.FrameLabForms;
      const form = Lab.formOf();
      const n = {};
      Lab.know['bai-hoc'].filter((x) => !x.is).forEach((x) => { n[x.form] = (n[x.form] || 0) + 1; });
      const opt = (id, name) => `<option value="${id}" ${id === form ? 'selected' : ''}>${esc(name)}${n[id] ? ` (${n[id]})` : ''}</option>`;
      const list = Lab.know['bai-hoc'].filter((x) => !x.is && x.form === form).sort((a, b) => b.at - a.at);
      return `<div class="tool-field"><label>Dạng video này</label><select class="select-input" data-form>${opt('chung', 'Chung')}${GROUPS.map((g, i) => `<optgroup label="${esc(g)}">${FORMS.filter((f) => f.g === i).map((f) => opt(f.id, f.name)).join('')}</optgroup>`).join('')}</select></div>
        <div class="tool-field"><input class="text-input" data-new maxlength="180" placeholder="Thêm điều AI cần nhớ" aria-label="Thêm điều AI cần nhớ"><button type="button" class="btn-secondary" data-add>Thêm</button></div>
        <div class="ai-rows">${Lab.waiting(form).map(ideaRow).join('')}${list.map((x) => `<div><span class="ai-name" title="${esc(x.text)}">${esc(x.text)}</span>${copyBtn(x.id)}${xBtn(x.id)}</div>`).join('') || (Lab.waiting(form).length ? '' : '<div class="lib-empty">Chưa có</div>')}</div>`;
    }, (el, _v, redo) => {
      bindIdeas(el, redo);
      const add = safely(async () => { const i = el.querySelector('[data-new]'); if (!i.value.trim()) return; await Lab.lessons({ note: i.value, form: Lab.formOf() }, 'Bạn'); redo(); });
      all(el, '[data-add]', 'click', add);
      all(el, '[data-new]', 'keydown', (_x, e) => { if (e && e.key === 'Enter') add(); });
      all(el, '[data-form]', 'change', (x) => { const p = C().state.project; if (x.value === 'chung') delete p.form; else p.form = x.value; Lab.context().saveCurrentProjectSilently(); redo(); });
      all(el, '[data-copy]', 'click', safely((b) => copy(Lab.know['bai-hoc'].find((x) => x.id === b.dataset.copy).text)));
      all(el, '[data-del]', 'click', safely(async (b) => { await Lab.keep('bai-hoc', Lab.know['bai-hoc'].filter((x) => x.id !== b.dataset.del)); redo(); }));
    })
  };

  Tools.add([learnTool, castTool, chanTool, recipeTool, skillTool, bookTool, labTool, verTool]);

  // ===== VIỆC CHẠY NỀN Ở THANH TIÊU ĐỀ =====
  let raf = 0;
  function paintJobs() {
    if (raf) return;
    raf = setTimeout(() => { raf = 0; draw(); }, 120);
  }
  function rows() {
    const ctx = Lab.context();
    const list = ctx && ctx.jobs ? ctx.jobs.active() : [];
    const t = Tools.status();
    // Công cụ người dùng bấm chạy cũng hiện ở đây nên đổi tab không mất dấu
    if (t && !t.agent) { const tool = Tools.TOOLS.find((x) => x.id === t.id); list.push({ id: '', name: tool ? tool.name : 'Công cụ', note: t.note, percent: Number.isFinite(t.value) ? Math.round(t.value * 100) : undefined }); }
    return list;
  }
  function draw() {
    const btn = $('btnJobs');
    if (!btn) return;
    const list = rows();
    btn.hidden = !list.length;
    const pop = $('jobsPop');
    if (!list.length) { pop.classList.remove('open'); return; }
    const known = list.filter((j) => j.percent !== undefined);
    $('jobsLabel').textContent = `${list.length} việc${list.length === 1 && known.length ? ` · ${known[0].percent}%` : ''}`;
    if (!pop.classList.contains('open')) return;
    pop.innerHTML = list.map((j) => `<div class="job-row"><div><b>${esc(j.name)}</b>${j.who ? `<small>${esc(j.who)}</small>` : ''}<button type="button" class="tool-x" data-stop="${esc(j.id)}" title="Dừng" aria-label="Dừng">✕</button></div><span>${esc(j.note || '')}</span><p class="${j.percent === undefined ? 'wait' : ''}"><i style="width:${j.percent === undefined ? 100 : j.percent}%"></i></p></div>`).join('');
  }
  function init(ctx) {
    const btn = $('btnJobs');
    if (btn) {
      btn.addEventListener('click', (e) => { e.stopPropagation(); $('jobsPop').classList.toggle('open'); draw(); });
      $('jobsPop').addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-stop]'); if (!b) return; if (b.dataset.stop) ctx.jobs.stop(b.dataset.stop); else Tools.stop(); });
      document.addEventListener('click', () => $('jobsPop').classList.remove('open'));
    }
    Lab.onChange(() => { paintVersions(); if (C().state.activeTab === 'ext') C().rerender(); });
    paintVersions();
    links();
  }

  // ===== NỐI AI: một nút, chỉ hiện chấm trạng thái =====
  const NAMES = { claude: 'Claude', gemini: 'Gemini', antigravity: 'Antigravity' };
  const dot = (a) => (a.live || (a.id === 'gemini' && a.linked) ? 'ok' : a.linked ? 'warn' : '');
  const said = (a) => (a.live ? 'Đang nối' : a.id === 'gemini' && a.linked ? 'Sẵn sàng' : a.linked ? 'Đã nối, đang chờ mở' : a.found ? 'Chưa nối' : 'Chưa thấy trên máy');
  function paintLinks(r) { const box = $('agentLinks'); if (box && r && r.ok) box.innerHTML = r.agents.map((a) => `<span title="${said(a)}"><i class="status-dot ${dot(a)}" data-agent="${a.id}"></i>${NAMES[a.id]}</span>`).join(''); }
  function links() {
    const api = Lab.context() && Lab.context().api;
    if (!api || !api.agents || !$('btnLinkAll')) return;
    const see = () => api.agents.status().then(paintLinks).catch(() => {});
    $('btnLinkAll').addEventListener('click', async () => {
      $('btnLinkAll').disabled = true;
      const r = await api.agents.connect().catch((err) => ({ ok: false, error: err.message }));
      $('btnLinkAll').disabled = false;
      if (!r.ok) return C().toast(r.error);
      paintLinks(r);
      C().toast(r.notes.length ? r.notes.join('. ') : r.none ? 'Chưa thấy Claude, Gemini hay Antigravity trên máy' : `Đã nối${(r.skills || []).length ? ' và cài cẩm nang dựng video' : ''}, mở lại phần mềm AI để dùng`);
    });
    // Chỉ dò khi bảng Agent đang mở
    setInterval(() => { const p = $('agentLinks'); if (p && p.offsetParent) see(); }, 3000);
    see();
  }
  root.FrameLabAiPanel = { init, afterExport, paintJobs, paintVersions, draw, P, G, R, S, W };
})(window);
