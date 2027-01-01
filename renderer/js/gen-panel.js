/* FrameLab Studio - Bảng nền tảng tạo ảnh, video, giọng; máy chủ MCP; phần mềm nối thêm; lấy phong cách từ trang web hoặc ảnh */
(function (root) {
  const Tools = root.FrameLabTools;
  const List = root.FrameLabGenList;
  const Forms = root.FrameLabForms;
  const K = Tools.kit;
  const { esc } = K;
  const C = () => Tools.context();
  const Q = (el, q) => el.querySelector(q);
  const all = (el, q, ev, fn) => el.querySelectorAll(q).forEach((x) => x.addEventListener(ev, (e) => fn(x, e)));
  const byId = new Map(List.PLATFORMS.map((p) => [p.id, p]));
  const KINDS = { video: 'Video', image: 'Ảnh', audio: 'Âm thanh' };
  const RATIOS = ['9:16', '16:9', '1:1', '4:5'];

  // ===== KEY =====
  let keys = {};
  let customs = [];
  const notes = {}; // lời báo sau khi kiểm tra key
  const voices = {};
  const keyOf = (id) => (byId.get(id) && byId.get(id).shared ? C().state.aiConfig.geminiKey : keys[id]) || '';
  async function setKey(id, v) {
    const s = String(v || '').trim();
    if (s) keys[id] = s; else delete keys[id];
    await C().api.saveConfig({ genKeys: Object.keys(keys).length ? JSON.stringify(keys) : '' });
  }
  async function sync() {
    const cfg = await C().api.getConfig().catch(() => ({}));
    try { keys = JSON.parse(cfg.genKeys || '{}'); } catch (_) { keys = {}; }
    customs = Array.isArray(cfg.genCustom) ? cfg.genCustom.filter((x) => x && x.id && x.url) : [];
    loadStyles(cfg.settings && cfg.settings.myStyles);
    await syncMcp();
  }
  const guide = (steps, more = '') => `<details class="kho-guide"><summary>Hướng dẫn</summary><ol>${steps.map((x) => `<li>${x}</li>`).join('')}</ol>${more}</details>`;
  function keyHtml(p) {
    if (p.shared) return `<div class="tool-hint gen-line"><span>${keyOf(p.id) ? 'Đang dùng key Gemini trong Cài đặt' : 'Chưa có key Gemini'}</span><button type="button" class="btn-secondary" data-keys>Mở Cài đặt</button></div>${guide(p.steps)}`;
    return `<div class="ai-row"><input type="password" class="text-input" data-key autocomplete="off" spellcheck="false" placeholder="${esc(p.ph || 'API Key')}" value="${esc(keyOf(p.id))}" />
      <button type="button" class="btn-secondary" data-page="${esc(p.keyUrl)}">Lấy key</button><button type="button" class="btn-secondary" data-eye>Hiện</button><button type="button" class="btn-primary" data-test>Kiểm tra</button></div>
      <div class="gen-note" data-note>${esc(notes[p.id] || '')}</div>${guide(p.steps, `<p>${List.PAID}</p>`)}`;
  }
  function bindKey(el, p, redo) {
    all(el, '[data-keys]', 'click', () => C().openKeys('geminiKeyInput'));
    all(el, '[data-page]', 'click', (b) => C().openPage(b.dataset.page));
    const box = Q(el, '[data-key]');
    if (!box) return;
    all(el, '[data-eye]', 'click', (b) => { const on = box.type === 'password'; box.type = on ? 'text' : 'password'; b.textContent = on ? 'Ẩn' : 'Hiện'; });
    box.addEventListener('change', () => { notes[p.id] = ''; setKey(p.id, box.value); });
    all(el, '[data-test]', 'click', async (b) => {
      const note = Q(el, '[data-note]');
      b.disabled = true;
      note.textContent = 'Đang kiểm tra...';
      await setKey(p.id, box.value);
      const r = await C().api.gen.test(p.id, box.value);
      notes[p.id] = r.ok ? r.note : r.error;
      if (r.ok && p.id === 'elevenlabs') await loadVoices(true);
      redo();
    });
  }
  async function loadVoices(force) {
    if ((voices.elevenlabs && !force) || !keyOf('elevenlabs')) return;
    voices.elevenlabs = voices.elevenlabs || [];
    const r = await C().api.gen.voices('elevenlabs').catch(() => ({}));
    if (r && r.ok) voices.elevenlabs = r.voices;
  }

  // ===== ẢNH GỬI KÈM =====
  const pics = () => C().state.mediaLibrary.filter((m) => m.type === 'image' && m.filePath && !m.cu && /\.(png|jpe?g|webp)$/i.test(m.filePath));
  async function frameNow() {
    const cv = document.getElementById('previewCanvas');
    const copy = document.createElement('canvas');
    copy.width = cv.width; copy.height = cv.height;
    copy.getContext('2d').drawImage(cv, 0, 0);
    const bytes = new Uint8Array(await (await new Promise((r) => copy.toBlob(r, 'image/png'))).arrayBuffer());
    const res = await C().api.tools.save({ name: 'Khung hình', ext: 'png', bytes });
    if (!res.ok) throw new Error(res.error);
    return res.filePath;
  }
  const projectRatio = () => (RATIOS.includes(C().state.project.ratio) ? C().state.project.ratio : (() => { const cv = document.getElementById('previewCanvas'); const r = cv.width / cv.height; return r > 1.3 ? '16:9' : r > 0.9 ? '1:1' : r > 0.7 ? '4:5' : '9:16'; })());

  // ===== CHI PHÍ: giá do người dùng nhập, không có thì ghi là không rõ =====
  const Core = root.FrameLabAiCore;
  const purse = () => C().state.settings.genCost || {};
  const costOf = (platform, kind, n = 1) => Core.costOf({ ...purse(), ledger: C().state.settings.genLedger }, platform, kind, n);
  const cur = () => (purse().cur === 'VND' ? 'VND' : 'USD');
  const setPurse = (part) => C().setSetting('genCost', { ...purse(), ...part });
  const OVER = 'Đã chạm hạn mức chi phí tháng này. Người dùng đổi hạn mức trong bảng nền tảng, mục Chi phí';
  function gate(platform, kind, n = 1) { const c = costOf(platform, kind, n); if (c.over) throw new Error(OVER); return c; }
  function charge(platform, kind, n = 1) {
    const { one } = costOf(platform, kind, n);
    const old = Date.now() - 100 * 86400000;
    C().setSetting('genLedger', [...(C().state.settings.genLedger || []).filter((x) => x && x.t > old), { t: Date.now(), p: platform, k: kind, n, c: one === null ? null : one * n }].slice(-3000));
  }
  const costText = (platform, kind, n = 1) => { const c = costOf(platform, kind, n); return { add: Core.costLine(c, cur()), month: Core.monthLine(c, cur()), over: c.over }; };
  function costHtml(platform, kind, n, open) {
    const c = costOf(platform, kind, n);
    return `<details class="gen-cost ${c.over ? 'over' : ''}" ${open ? 'open' : ''}><summary>Chi phí <b>${esc(Core.costLine(c, cur()))}</b><span>Tháng này ${esc(Core.monthLine(c, cur()))}</span></summary>
      <div class="tool-field"><label>Giá mỗi lượt</label><input type="number" class="text-input" min="0" step="any" data-cost="price" placeholder="Không rõ" value="${c.one === null ? '' : c.one}" /><select class="select-input" data-cost="cur"><option value="USD">USD</option><option value="VND" ${cur() === 'VND' ? 'selected' : ''}>VND</option></select></div>
      <div class="tool-field"><label>Hạn mức tháng</label><input type="number" class="text-input" min="0" step="any" data-cost="cap" placeholder="Không đặt" value="${c.cap === null ? '' : c.cap}" /></div></details>`;
  }
  function bindCost(el, platform, kind, f, redo) {
    all(el, '.gen-cost', 'toggle', (x) => { f.costOpen = x.open; });
    all(el, '[data-cost]', 'change', (x) => {
      const v = x.value === '' ? null : Math.max(0, Number(x.value) || 0);
      if (x.dataset.cost === 'price') setPurse({ prices: { ...(purse().prices || {}), [`${platform}:${kind}`]: v } });
      else setPurse({ [x.dataset.cost]: x.dataset.cost === 'cur' ? x.value : v });
      redo();
    });
  }

  // ===== NHIỀU BẢN, NHIỀU ĐOẠN =====
  let cast = []; // nhân vật, sản phẩm trong kho chung
  const CHAIN = new Set(['google', 'fal', 'replicate', 'kling', 'runway', 'seedance', 'higgsfield']); // nhận ảnh đầu nên nối được bằng khung cuối
  const canChain = (p, kind) => Boolean(p && kind === 'video' && CHAIN.has(p.id) && p.secs);
  // Cảnh dài hơn giới hạn của model thì chia đều thành các đoạn vừa sức
  function partsOf(p, kind, o) {
    const scenes = (Array.isArray(o.scenes) ? o.scenes : []).map((x) => (typeof x === 'string' ? { prompt: x } : x || {})).filter((x) => String(x.prompt || '').trim()).slice(0, 12);
    const max = p && p.secs ? p.secs[1] : 0;
    const secs = Number(o.secs) || 0;
    if (!canChain(p, kind)) return [{ prompt: o.prompt, secs }];
    if (scenes.length > 1) return scenes.map((x) => ({ prompt: x.prompt, secs: Math.min(max, Number(x.secs) || (secs ? Math.max(p.secs[0], Math.round(secs / scenes.length)) : 0)) }));
    if (!secs || secs <= max) return [{ prompt: o.prompt, secs }];
    const n = Math.min(12, Math.ceil(secs / max));
    return Array.from({ length: n }, (_, i) => ({ prompt: `${o.prompt}${i ? '\nContinue seamlessly from the first frame: same subject, light, camera direction and motion.' : ''}`, secs: Math.max(p.secs[0], Math.round(secs / n)) }));
  }
  const takesOf = (o, parts) => (parts.length > 1 ? 1 : Math.max(1, Math.min(4, Math.round(Number(o.takes) || 1))));
  function planOf(o) {
    const custom = customs.find((x) => x.id === o.platform);
    const p = byId.get(o.platform);
    const kind = o.as || (custom ? custom.kind : (o.kind && p && p.kinds.includes(o.kind) ? o.kind : p ? p.kinds[0] : 'video'));
    const parts = partsOf(p, kind, o);
    const takes = takesOf(o, parts);
    return { kind, parts, takes, runs: parts.length * takes, who: kind === 'audio' ? [] : Core.castIn([o.prompt, ...parts.map((x) => x.prompt)].join(' '), cast) };
  }

  // ===== TẠO: bảng trong app, AI Editor và Agent đều đi qua đây =====
  async function make(o) {
    const id = o.platform;
    const custom = customs.find((x) => x.id === id);
    const p = byId.get(id);
    if (!p && !custom) throw new Error(`Không có nền tảng "${id}". Có: ${[...byId.keys(), ...customs.map((x) => x.id)].join(', ')}`);
    const kind = custom ? custom.kind : (o.kind && p.kinds.includes(o.kind) ? o.kind : p.kinds[0]);
    const images = [];
    for (const x of [].concat(o.images || [])) {
      if (x === 'khung' || x === 'frame') { images.push(await frameNow()); continue; }
      const nth = /^anh(\d+)$/.exec(x);
      const m = nth ? C().state.mediaLibrary.filter((y) => y.type === 'image' && y.filePath && !y.cu && y.made !== 'xuong-canh')[nth[1] - 1] : C().state.mediaLibrary.find((y) => y.type === 'image' && (y.id === x || y.name === x || y.filePath === x));
      if (!m) throw new Error(`Không có ảnh "${x}" trong dự án`);
      images.push(m.filePath);
    }
    const { parts, takes, runs, who } = planOf({ ...o, platform: id, kind });
    // Tranh có tối đa 6 ảnh kèm; video chưa có ảnh đầu thì lấy ảnh mẫu của nhân vật đầu tiên
    const refs = who.flatMap((c) => (c.pics || []).slice(0, 2));
    if (kind === 'image') refs.slice(0, Math.max(0, 6 - images.length)).forEach((f) => images.push(f));
    else if (kind === 'video' && !images.length && refs[0] && (custom || CHAIN.has(id))) images.push(refs[0]);
    gate(id, kind, runs);
    const items = [];
    let first = images;
    for (let i = 0; i < runs; i++) {
      const part = parts[i % parts.length];
      const label = parts.length > 1 ? `Đoạn ${i + 1}/${parts.length}` : takes > 1 ? `Bản ${i + 1}/${takes}` : '';
      gate(id, kind);
      if (label) K.say(label);
      let res;
      try {
        res = await K.runExt('gen', () => C().api.gen.run({
          provider: id, kind, prompt: Core.castPrompt(part.prompt, who), images: first, ratio: o.ratio || projectRatio(), secs: part.secs || 0, extra: o.extra, mode: o.mode || (p && p.modes ? p.modes[0][0] : ''), voice: o.voice,
          model: o.model || (p && (p.models[kind] || [])[0]) || '', name: o.name
        }));
      } catch (err) {
        // Dừng giữa chừng thì nền tảng có thể đã tính tiền, nên vẫn ghi sổ
        if (/Đã dừng/.test(err.message)) charge(id, kind);
        if (!items.length || /Đã dừng/.test(err.message)) throw err;
        C().toast(`${label}: ${err.message}. Giữ ${items.length} tệp đã xong`);
        break;
      }
      charge(id, kind);
      res.files.forEach((f, j) => {
        const item = K.addFile(f, `${o.name || String(o.prompt || part.prompt).split(/\s+/).slice(0, 5).join(' ')}${runs > 1 || res.files.length > 1 ? ` ${items.length + 1}` : ''}`, f.kind);
        Object.assign(item, { made: custom ? 'gen-khac' : `gen-${id}`, tao: { platform: id, model: o.model || '', prompt: String(part.prompt).slice(0, 600) } });
        items.push(item);
        if (j === 0 && parts.length > 1) items.chain = true;
      });
      if (parts.length > 1 && i < runs - 1) {
        K.say('Lấy khung cuối');
        const last = await C().api.lab.lastFrame(items[items.length - 1].filePath);
        if (!last.ok) throw new Error(last.error);
        first = [last.filePath];
      }
    }
    return items;
  }

  // ===== BẢNG CỦA TỪNG NỀN TẢNG =====
  const F = {};
  const formOf = (p) => F[p.id] || (F[p.id] = { kind: p.kinds[0], mode: p.modes ? p.modes[0][0] : '', model: {}, prompt: '', imgs: [], ratio: '', secs: p.secs ? p.secs[2] : 5, voice: '', extra: '', more: false, put: true, takes: 1, picks: [] });
  const seg = (name, list, cur) => (list.length > 1 ? `<div class="tool-seg">${list.map(([k, n]) => `<button type="button" data-f="${name}" data-v="${k}" class="${k === cur ? 'active' : ''}">${n}</button>`).join('')}</div>` : '');
  function picsHtml(f) {
    const list = pics().slice(-24).reverse();
    return `<div class="tool-field col"><label>Ảnh gửi kèm${f.imgs.length ? ` (${f.imgs.length})` : ''}</label><div class="gen-pics"><button type="button" data-pic="khung" class="${f.imgs.includes('khung') ? 'active' : ''}" title="Khung hình đang xem">Khung hình</button>${list.map((m) => `<button type="button" data-pic="${esc(m.id)}" class="${f.imgs.includes(m.id) ? 'active' : ''}" title="${esc(m.name)}"><img src="${esc(C().mediaThumb(m, () => {}) || '')}" alt="" /></button>`).join('')}</div></div>`;
  }
  // Nền tảng tự thêm dùng chung một bảng nên giá ghi theo mã riêng của nó
  const costId = (p) => (p.id === 'khac' ? (customs.find((x) => x.id === N.cur) || customs[0] || { id: 'khac' }).id : p.id);
  const runsOf = (p, f) => { const n = partsOf(p, f.kind, { prompt: f.prompt, secs: f.kind === 'video' ? f.secs : 0 }).length; return n > 1 ? n : f.takes || 1; };
  const secsText = (p, f) => { const n = partsOf(p, f.kind, { prompt: '', secs: f.secs }).length; return `${f.secs}s${n > 1 ? ` · ${n} đoạn` : ''}`; };
  function picksHtml(f) {
    const list = (f.picks || []).map((id) => C().state.mediaLibrary.find((m) => m.id === id)).filter(Boolean);
    if (list.length < 2) return '';
    return `<div class="tool-field col"><label>Chọn bản</label><div class="gen-choose">${list.map((m, i) => { const src = esc(C().fileUrl(m.filePath)); return `<button type="button" data-take="${esc(m.id)}" class="${f.chosen === m.id ? 'active' : ''}">${m.type === 'video' ? `<video src="${src}" muted loop playsinline preload="metadata"></video>` : m.type === 'image' ? `<img src="${src}" alt="" />` : '<i>♪</i>'}<span>Bản ${i + 1}</span></button>`; }).join('')}</div></div>`;
  }
  function bindPicks(el, p, f, redo) {
    all(el, '[data-takes]', 'click', (b) => { f.takes = Number(b.dataset.takes); redo(); });
    all(el, '[data-take]', 'click', (b) => { const m = C().state.mediaLibrary.find((x) => x.id === b.dataset.take); if (!m) return; f.chosen = m.id; placeAll([m]); redo(); });
    all(el, '[data-take] video', 'mouseenter', (v) => v.play().catch(() => {}));
    all(el, '[data-take] video', 'mouseleave', (v) => { v.pause(); v.currentTime = 0; });
    bindCost(el, costId(p), f.kind, f, redo);
  }
  function bodyHtml(p, f) {
    const talk = f.mode === 'tts' || f.mode === 'avatar';
    const hasModel = p.models && !['sfx', 'music', 'avatar'].includes(f.mode);
    const ideas = hasModel ? [...new Set([...(p.models[f.kind] || []), ...(p.id === 'google' ? (C().state.aiConfig.discoveredModels.gemini || []).map((m) => m.id).filter((x) => (f.kind === 'image' ? /image/.test(x) && !/imagen/.test(x) : /omni/.test(x))) : [])])] : [];
    const hint = { sfx: 'Tiếng cửa gỗ đóng mạnh, vọng nhẹ', music: 'Nhạc nền vui, nhịp vừa, không lời', tts: 'Lời cần đọc', avatar: 'Lời nhân vật sẽ nói' }[f.mode] || (f.kind === 'image' ? 'Tả ảnh: chủ thể, bối cảnh, ánh sáng, góc máy' : f.kind === 'audio' ? 'Tả âm thanh cần tạo' : 'Tả cảnh: chủ thể làm gì, máy quay di chuyển thế nào, ánh sáng');
    return `${seg('kind', p.kinds.map((k) => [k, KINDS[k]]), f.kind)}${p.modes ? seg('mode', p.modes, f.mode) : ''}
      ${hasModel ? `<div class="tool-field"><label>Model</label><input type="text" class="text-input" list="gen-m-${p.id}" data-i="model" spellcheck="false" placeholder="${p.models[f.kind] && p.models[f.kind][0] ? esc(p.models[f.kind][0]) : 'nha/ten-model'}" value="${esc(f.model[f.kind] || '')}" /><datalist id="gen-m-${p.id}">${ideas.map((m) => `<option value="${esc(m)}"></option>`).join('')}</datalist>${p.site ? `<button type="button" class="btn-secondary" data-page="${esc(p.site)}">Xem model</button>` : ''}</div>` : ''}
      ${f.mode === 'tts' ? `<div class="tool-field"><label>Giọng</label>${(voices.elevenlabs || []).length ? `<select class="select-input" data-i="voice">${voices.elevenlabs.map((v) => `<option value="${esc(v.id)}" ${v.id === f.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>` : `<input type="text" class="text-input" data-i="voice" placeholder="Bấm Kiểm tra để tải danh sách" value="${esc(f.voice)}" />`}</div>` : ''}
      ${f.mode === 'avatar' ? `<div class="tool-field"><label>Mã nhân vật</label><input type="text" class="text-input" data-i="voice" placeholder="avatar_id" value="${esc(f.voice)}" /></div>` : ''}
      <textarea class="text-input" rows="4" data-i="prompt" placeholder="${esc(hint)}">${esc(f.prompt)}</textarea>
      ${f.kind === 'audio' || p.id === 'heygen' ? '' : picsHtml(f)}
      ${f.kind === 'audio' ? '' : `<div class="tool-field"><label>Tỉ lệ</label><select class="select-input" data-i="ratio"><option value="">Theo dự án (${projectRatio()})</option>${RATIOS.map((r) => `<option ${r === f.ratio ? 'selected' : ''}>${r}</option>`).join('')}</select></div>`}
      ${f.kind === 'image' || talk ? '' : `<div class="tool-field"><label>Độ dài</label><input type="range" min="${p.secs[0]}" max="${canChain(p, f.kind) ? p.secs[1] * 4 : p.secs[1]}" step="1" value="${f.secs}" data-i="secs" /><b>${secsText(p, f)}</b></div>`}
      ${partsOf(p, f.kind, { prompt: f.prompt, secs: f.kind === 'video' ? f.secs : 0 }).length > 1 ? '' : `<div class="tool-field"><label>Số bản</label><div class="tool-seg gen-takes">${[1, 2, 3, 4].map((n) => `<button type="button" data-takes="${n}" class="${n === f.takes ? 'active' : ''}">${n}</button>`).join('')}</div></div>`}
      ${picksHtml(f)}${costHtml(costId(p), f.kind, runsOf(p, f), f.costOpen)}
      <label class="tool-check"><input type="checkbox" data-i="put" ${f.put ? 'checked' : ''} />Đặt vào dòng thời gian khi xong</label>
      <details class="sc-setup" ${f.more ? 'open' : ''}><summary>Thông số thêm</summary><div class="gen-more"><textarea class="text-input sc-code" rows="3" data-i="extra" spellcheck="false" placeholder='{"seed": 7}'>${esc(f.extra)}</textarea>${['fal', 'replicate'].includes(p.id) ? '<button type="button" class="btn-secondary" data-params>Xem thông số của model</button><div class="gen-params" data-plist></div>' : ''}</div></details>`;
  }
  function bindBody(el, p, f, redo) {
    bindPicks(el, p, f, redo);
    all(el, '[data-f]', 'click', (b) => { f[b.dataset.f] = b.dataset.v; redo(); });
    all(el, '[data-i]', 'input', (x) => {
      const k = x.dataset.i;
      if (k === 'model') f.model[f.kind] = x.value.trim();
      else if (k === 'secs') { const n = runsOf(p, f); f.secs = Number(x.value); x.nextElementSibling.textContent = secsText(p, f); if (runsOf(p, f) !== n) { clearTimeout(f.wait); f.wait = setTimeout(redo, 350); } } else f[k] = x.type === 'checkbox' ? x.checked : x.value;
    });
    all(el, '[data-pic]', 'click', (b) => { const i = f.imgs.indexOf(b.dataset.pic); if (i >= 0) f.imgs.splice(i, 1); else if (f.imgs.length < 6) f.imgs.push(b.dataset.pic); redo(); });
    all(el, '.sc-setup', 'toggle', (x) => { f.more = x.open; });
    all(el, '[data-params]', 'click', async (b) => {
      const box = Q(el, '[data-plist]');
      const model = f.model[f.kind] || (p.models[f.kind] || [])[0] || '';
      if (!model) { box.textContent = 'Điền tên model trước'; return; }
      b.disabled = true;
      box.textContent = 'Đang đọc...';
      const r = await C().api.gen.params(p.id, model);
      b.disabled = false;
      box.innerHTML = r.ok ? (r.params.map((x) => `<div title="${esc(x.note)}"><b>${esc(x.key)}${x.need ? ' *' : ''}</b><span>${esc(x.enum ? x.enum.slice(0, 10).join(', ') : [x.type, x.min !== undefined || x.max !== undefined ? `${x.min ?? ''} đến ${x.max ?? ''}` : ''].filter(Boolean).join(' '))}</span></div>`).join('') || 'Model này không công bố thông số') : esc(r.error);
    });
  }
  const placeAll = (items) => {
    if (!items.length) return;
    C().pushHistory('Thêm tài nguyên vừa tạo');
    // Nhiều đoạn nối nhau thì đặt liền mạch, còn lại chỉ đặt tệp đầu
    if (!items.chain) { C().addAtPlayhead(items[0]); return; }
    let t = C().state.currentTime;
    const total = items.reduce((n, m) => n + m.duration, 0);
    const track = C().freeOverlay(t, total);
    items.forEach((m) => { K.place(m, t, m.duration, track); t += m.duration; });
    C().refresh();
  };
  // Tạo xong: nhiều bản thì để người dùng chọn, một bản hoặc nhiều đoạn nối thì đặt luôn
  function settle(f, items) {
    const many = items.length > 1 && !items.chain;
    f.picks = many ? items.map((m) => m.id) : []; f.chosen = '';
    if (f.put && !many) placeAll(items);
    return items.chain ? `Đã tạo ${items.length} đoạn nối nhau` : many ? `Đã tạo ${items.length} bản, bấm để chọn` : `Đã tạo ${KINDS[items[0].type].toLowerCase()}, nằm trong Tệp phương tiện`;
  }
  const toolOf = (p) => ({
    id: `gen-${p.id}`, g: 9, name: p.name, hand: true, go: 'Tạo',
    opts: [{
      t: 'own', key: 'gen',
      html: () => { const f = formOf(p); f.imgs = f.imgs.filter((x) => x === 'khung' || pics().some((m) => m.id === x)); return `${keyHtml(p)}${bodyHtml(p, f)}`; },
      bind(el, _v, redo) { bindKey(el, p, redo); bindBody(el, p, formOf(p), redo); if (p.id === 'elevenlabs' && !voices.elevenlabs && keyOf(p.id)) loadVoices().then(redo); }
    }],
    async run() {
      const f = formOf(p);
      const items = await make({ platform: p.id, kind: f.kind, mode: f.mode, model: f.model[f.kind], prompt: f.prompt, images: f.imgs, ratio: f.ratio, secs: f.kind === 'image' ? 0 : f.secs, voice: f.voice || ((voices.elevenlabs || [])[0] || {}).id, extra: f.extra, takes: f.takes });
      return settle(f, items);
    }
  });

  // ===== NỀN TẢNG TỰ THÊM =====
  const N = { cur: '', add: false, name: '', kind: 'video', curl: '', key: '', poll: '', note: '' };
  const otherTool = {
    id: 'gen-khac', g: 9, name: 'Nền tảng khác', hand: true,
    get actions() { return customs.length && !N.add ? [['run', 'Tạo']] : [['them', 'Thêm nền tảng']]; },
    opts: [{
      t: 'own', key: 'khac',
      html() {
        const c = customs.find((x) => x.id === N.cur) || customs[0];
        const rows = customs.length ? `<div class="gen-rows">${customs.map((x) => `<div class="${!N.add && c === x ? 'active' : ''}"><button type="button" data-c="${esc(x.id)}">${esc(x.name)}<small>${KINDS[x.kind]}</small></button><button type="button" class="tool-x" data-cdel="${esc(x.id)}" title="Xóa">✕</button></div>`).join('')}<button type="button" class="btn-secondary" data-cadd>${N.add ? 'Đóng' : '+ Thêm'}</button></div>` : '';
        if (N.add || !c) {
          return `${rows}<div class="tool-field"><label>Tên</label><input type="text" class="text-input" data-n="name" placeholder="Ví dụ Luma, MiniMax, Ideogram" value="${esc(N.name)}" /></div>
            <div class="tool-seg">${Object.entries(KINDS).map(([k, n]) => `<button type="button" data-nk="${k}" class="${k === N.kind ? 'active' : ''}">${n}</button>`).join('')}</div>
            <div class="tool-field col"><label>Lệnh mẫu cURL trong tài liệu của nền tảng</label><textarea class="text-input sc-code" rows="6" spellcheck="false" data-n="curl" placeholder="curl -X POST https://api.example.com/v1/videos -H &quot;Authorization: Bearer ...&quot; -d '{&quot;prompt&quot;: &quot;...&quot;}'">${esc(N.curl)}</textarea></div>
            <div class="ai-row"><input type="password" class="text-input" data-n="key" autocomplete="off" placeholder="API Key" value="${esc(N.key)}" /><button type="button" class="btn-secondary" data-eye>Hiện</button></div>
            <div class="tool-field col"><label>Địa chỉ hỏi kết quả (nếu tài liệu có ghi)</label><input type="text" class="text-input" data-n="poll" spellcheck="false" placeholder="https://api.example.com/v1/videos/{id}" value="${esc(N.poll)}" /></div>
            <div class="gen-note">${esc(N.note)}</div>${guide(['Mở trang tài liệu API của nền tảng, tìm ví dụ tạo ảnh hoặc video.', 'Chọn thẻ <b>cURL</b>, chép nguyên lệnh, dán vào ô trên. App tự nhận chỗ mô tả, ảnh, tỉ lệ, độ dài và key.', 'Tạo key trên nền tảng, dán vào ô key rồi bấm <b>Thêm nền tảng</b>.', 'Nền tảng trả kết quả chậm và không tự báo địa chỉ thì điền ô <b>Địa chỉ hỏi kết quả</b>, chỗ mã yêu cầu ghi <b>{id}</b>.'], `<p>${List.PAID}</p>`)}`;
        }
        const f = formOf({ id: c.id, kinds: [c.kind], secs: [2, 30, 5] });
        return `${rows}${bodyHtml({ id: 'khac', kinds: [c.kind], secs: [2, 30, 5] }, f)}`;
      },
      bind(el, _v, redo) {
        all(el, '[data-c]', 'click', (b) => { N.cur = b.dataset.c; N.add = false; redo(); });
        all(el, '[data-cadd]', 'click', () => { N.add = !N.add; N.note = ''; redo(); });
        all(el, '[data-cdel]', 'click', async (b) => { customs = customs.filter((x) => x.id !== b.dataset.cdel); await C().api.saveConfig({ genCustom: customs }); await setKey(`khac:${b.dataset.cdel}`, ''); redo(); });
        all(el, '[data-n]', 'input', (x) => { N[x.dataset.n] = x.value; });
        all(el, '[data-nk]', 'click', (b) => { N.kind = b.dataset.nk; redo(); });
        all(el, '[data-eye]', 'click', (b) => { const box = Q(el, '[data-n="key"]'); const on = box.type === 'password'; box.type = on ? 'text' : 'password'; b.textContent = on ? 'Ẩn' : 'Hiện'; });
        const c = customs.find((x) => x.id === N.cur) || customs[0];
        if (c && !N.add) bindBody(el, { id: 'khac', kinds: [c.kind], models: null }, formOf({ id: c.id, kinds: [c.kind], secs: [2, 30, 5] }), redo);
      }
    }],
    async run(_v, act) {
      if (act === 'them') {
        const r = await C().api.gen.recipe(N.curl);
        if (!r.ok) { N.note = r.error; throw new Error(r.error); }
        if (N.poll && !/^https:\/\/\S+$/.test(N.poll)) throw new Error('Địa chỉ hỏi kết quả phải bắt đầu bằng https://');
        const name = N.name.trim() || new URL(r.recipe.url.replace('{{key}}', 'k')).hostname.replace(/^(api|www)\./, '');
        const c = { ...r.recipe, id: `k${Date.now().toString(36)}`, name: name.slice(0, 40), kind: N.kind, poll: N.poll.trim() };
        if (c.hasKey && !N.key.trim()) throw new Error('Dán API Key của nền tảng');
        customs.push(c);
        await C().api.saveConfig({ genCustom: customs });
        if (N.key.trim()) await setKey(`khac:${c.id}`, N.key);
        Object.assign(N, { cur: c.id, add: false, name: '', curl: '', key: '', poll: '', note: '' });
        return `Đã thêm ${c.name}`;
      }
      const c = customs.find((x) => x.id === N.cur) || customs[0];
      const f = formOf({ id: c.id, kinds: [c.kind], secs: [2, 30, 5] });
      const items = await make({ platform: c.id, prompt: f.prompt, images: f.imgs, ratio: f.ratio, secs: f.secs, extra: f.extra });
      return settle(f, items);
    }
  };

  // ===== MÁY CHỦ MCP =====
  let servers = [];
  const M = { text: '', key: '', tool: {}, vals: {}, out: {}, note: {}, need: {}, add: false, cmd: {} };
  async function syncMcp() { servers = await C().api.mcp.list().catch(() => []); }
  const srv = (id) => servers.find((x) => x.id === id);
  // Bảng nhập dựng từ mô tả của công cụ
  function schemaHtml(s, vals) {
    const props = Object.entries((s && s.properties) || {});
    const need = new Set((s && s.required) || []);
    return props.sort((a, b) => need.has(b[0]) - need.has(a[0])).slice(0, 40).map(([k, p]) => {
      const type = Array.isArray(p.type) ? p.type.find((x) => x !== 'null') : p.type || ((p.anyOf || []).find((x) => x.type !== 'null') || {}).type;
      const v = vals[k] !== undefined ? vals[k] : p.default !== undefined ? (typeof p.default === 'object' && p.default ? JSON.stringify(p.default) : p.default) : '';
      const label = `<label title="${esc(p.description || '')}">${esc(p.title || k)}${need.has(k) ? ' *' : ''}</label>`;
      if (Array.isArray(p.enum)) return `<div class="tool-field">${label}<select class="select-input" data-a="${esc(k)}" data-t="${esc(type || 'string')}">${need.has(k) ? '' : '<option value=""></option>'}${p.enum.slice(0, 200).map((x) => `<option ${String(x) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
      if (type === 'boolean') return `<label class="tool-check" title="${esc(p.description || '')}"><input type="checkbox" data-a="${esc(k)}" data-t="boolean" ${v === true || v === 'true' ? 'checked' : ''} />${esc(p.title || k)}</label>`;
      if (type === 'number' || type === 'integer') return `<div class="tool-field">${label}<input type="number" class="text-input" data-a="${esc(k)}" data-t="number" value="${esc(v)}" /></div>`;
      const long = type === 'object' || type === 'array' || /prompt|code|script|text|description|content/i.test(k);
      return `<div class="tool-field ${long ? 'col' : ''}">${label}${long ? `<textarea class="text-input ${type === 'object' || type === 'array' ? 'sc-code' : ''}" rows="${type === 'object' || type === 'array' ? 2 : 3}" data-a="${esc(k)}" data-t="${esc(type || 'string')}" placeholder="${type === 'array' ? '[...]' : type === 'object' ? '{...}' : ''}">${esc(v)}</textarea>` : `<input type="text" class="text-input" data-a="${esc(k)}" data-t="${esc(type || 'string')}" value="${esc(v)}" />`}</div>`;
    }).join('');
  }
  function argsOf(s, vals) {
    const out = {};
    for (const [k, p] of Object.entries((s && s.properties) || {})) {
      let v = vals[k];
      const type = Array.isArray(p.type) ? p.type.find((x) => x !== 'null') : p.type || ((p.anyOf || []).find((x) => x.type !== 'null') || {}).type;
      if (v === undefined || v === '') continue;
      if (type === 'number' || type === 'integer') { v = Number(v); if (!Number.isFinite(v)) throw new Error(`Ô ${k} phải là số`); } else if (type === 'boolean') v = v === true || v === 'true';
      else if ((type === 'object' || type === 'array') && typeof v === 'string') { try { v = JSON.parse(v); } catch (_) { if (type === 'array') v = v.split(/\s*[,\n]\s*/).filter(Boolean); else throw new Error(`Ô ${k} phải là JSON`); } }
      out[k] = v;
    }
    return out;
  }
  function liveHtml(s) {
    const cur = s.tools.find((t) => t.name === M.tool[s.id]) || s.tools[0];
    if (!cur) return '<div class="tool-hint">Máy chủ không có công cụ nào</div>';
    M.tool[s.id] = cur.name;
    const vals = M.vals[`${s.id}|${cur.name}`] || (M.vals[`${s.id}|${cur.name}`] = {});
    return `<div class="tool-field"><label>Công cụ</label><select class="select-input" data-mt>${s.tools.map((t) => `<option value="${esc(t.name)}" ${t === cur ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></div>
      ${cur.note ? `<div class="tool-hint gen-clip">${esc(cur.note.trim())}</div>` : ''}${schemaHtml(cur.schema, vals)}${M.out[s.id] ? `<pre class="gen-out">${esc(M.out[s.id])}</pre>` : ''}`;
  }
  function bindLive(el, s, redo) {
    all(el, '[data-mt]', 'change', (x) => { M.tool[s.id] = x.value; M.out[s.id] = ''; redo(); });
    all(el, '[data-a]', 'input', (x) => { (M.vals[`${s.id}|${M.tool[s.id]}`] = M.vals[`${s.id}|${M.tool[s.id]}`] || {})[x.dataset.a] = x.type === 'checkbox' ? x.checked : x.value; });
  }
  async function connect(id) {
    const r = await K.runExt('gen', async () => { const x = await C().api.mcp.connect(id); if (!x.ok) M.need[id] = x.need || ''; return x; });
    M.need[id] = ''; M.note[id] = '';
    await syncMcp();
    return r;
  }
  async function callMcp(id, tool, args) {
    const s = findSrv(id);
    if (!s.live) await connect(s.id);
    const r = await K.runExt('gen', () => C().api.mcp.call(s.id, tool, args));
    const items = r.files.map((f, i) => { const it = K.addFile(f, `${s.name}${r.files.length > 1 ? ` ${i + 1}` : ''}`, f.kind); it.made = s.made || 'may-chu'; return it; });
    return { text: r.text, items };
  }
  const needHtml = (s) => {
    const need = M.need[s.id];
    if (need === 'uv') return '<div class="tool-hint gen-line"><span>Cần uv để chạy máy chủ này (16 MB)</span><button type="button" class="btn-primary" data-uv>Tải uv</button></div>';
    if (need === 'node') return '<div class="tool-hint gen-line"><span>Cần Node.js, cài xong mở lại app</span><button type="button" class="btn-secondary" data-page="https://nodejs.org/">Trang tải</button></div>';
    if (need === 'login' && s.web) return `<div class="tool-hint gen-line"><span>Máy chủ cần đăng nhập</span><button type="button" class="btn-secondary" data-login="${esc(s.id)}">Đăng nhập bằng trình duyệt</button></div>`;
    return '';
  };
  function bindNeed(el, redo) {
    all(el, '[data-page]', 'click', (b) => C().openPage(b.dataset.page));
    all(el, '[data-uv]', 'click', () => Tools.run('may-chu', {}, 'uv'));
    all(el, '[data-login]', 'click', async (b) => {
      const s = srv(b.dataset.login);
      const r = await C().api.mcp.add(JSON.stringify({ mcpServers: { [s.name]: { command: 'npx', args: ['-y', 'mcp-remote', s.where] } } }), '');
      if (!r.ok) C().toast(r.error);
      await syncMcp(); M.cur = r.ok ? r.ids[0] : M.cur; redo();
      if (r.ok) Tools.run('may-chu', {}, 'noi');
    });
  }
  const mcpTool = {
    id: 'may-chu', g: 9, name: 'Máy chủ MCP', hand: true,
    get actions() { const s = srv(M.cur) || servers[0]; if (M.add || !s) return [['them', 'Thêm máy chủ']]; return s.live ? [['chay', 'Chạy'], ['ngat', 'Ngắt']] : [['noi', 'Kết nối']]; },
    opts: [{
      t: 'own', key: 'mcp',
      html() {
        const s = srv(M.cur) || servers[0];
        const rows = servers.length ? `<div class="gen-rows">${servers.map((x) => `<div class="${!M.add && s === x ? 'active' : ''}"><button type="button" data-s="${esc(x.id)}" title="${esc(x.where)}"><i class="ext-dot ${x.live ? 'on' : ''}"></i>${esc(x.name)}<small>${x.live ? `${x.tools.length} công cụ` : ''}</small></button><button type="button" class="tool-x" data-sdel="${esc(x.id)}" title="Xóa">✕</button></div>`).join('')}<button type="button" class="btn-secondary" data-sadd>${M.add ? 'Đóng' : '+ Thêm'}</button></div>` : '';
        if (M.add || !s) {
          return `${rows}<div class="tool-field col"><label>Địa chỉ, lệnh hoặc khối cấu hình mcpServers</label><textarea class="text-input sc-code" rows="5" spellcheck="false" data-m="text" placeholder="https://mcp.example.com/mcp&#10;uvx ten-may-chu&#10;{&quot;mcpServers&quot;: {...}}">${esc(M.text)}</textarea></div>
            <div class="ai-row"><input type="password" class="text-input" data-m="key" autocomplete="off" placeholder="Khóa truy cập, để trống nếu không có" value="${esc(M.key)}" /><button type="button" class="btn-secondary" data-eye>Hiện</button></div>
            <div class="tool-hint">Lệnh sẽ chạy trên máy bạn. Chỉ thêm máy chủ từ nguồn bạn tin.</div>${guide(['Mở trang MCP của nền tảng, chép địa chỉ <b>https://...</b> hoặc khối cấu hình dành cho Claude Desktop.', 'Dán vào ô trên. Máy chủ cần khóa thì dán khóa vào ô dưới.', 'Bấm <b>Thêm máy chủ</b>, rồi <b>Kết nối</b>.', 'Chọn công cụ, điền ô, bấm <b>Chạy</b>. Ảnh, video tạo ra vào thẳng Tệp phương tiện.'])}`;
        }
        return `${rows}${s.live ? liveHtml(s) : `<div class="gen-note">${esc(s.where)}</div>`}${needHtml(s)}`;
      },
      bind(el, _v, redo) {
        all(el, '[data-s]', 'click', (b) => { M.cur = b.dataset.s; M.add = false; redo(); });
        all(el, '[data-sadd]', 'click', () => { M.add = !M.add; redo(); });
        all(el, '[data-sdel]', 'click', async (b) => { await C().api.mcp.remove(b.dataset.sdel); await syncMcp(); redo(); });
        all(el, '[data-m]', 'input', (x) => { M[x.dataset.m] = x.value; });
        all(el, '[data-eye]', 'click', (b) => { const box = Q(el, '[data-m="key"]'); const on = box.type === 'password'; box.type = on ? 'text' : 'password'; b.textContent = on ? 'Ẩn' : 'Hiện'; });
        const s = srv(M.cur) || servers[0];
        if (s && !M.add) { if (s.live) bindLive(el, s, redo); bindNeed(el, redo); }
      }
    }],
    async run(_v, act) {
      const s = srv(M.cur) || servers[0];
      if (act === 'them') {
        const r = await C().api.mcp.add(M.text, M.key);
        if (!r.ok) throw new Error(r.error);
        Object.assign(M, { text: '', key: '', add: false, cur: r.ids[0] });
        await syncMcp();
        return 'Đã thêm, bấm Kết nối';
      }
      if (act === 'uv') { const r = await K.runExt('uv', () => C().api.mcp.uv()); Object.keys(M.need).forEach((k) => { if (M.need[k] === 'uv') M.need[k] = ''; }); return r.ok ? 'Đã có uv, bấm Kết nối lại' : ''; }
      if (act === 'noi') { const r = await connect(s.id); return `Đã kết nối, ${r.tools.length} công cụ`; }
      if (act === 'ngat') { await C().api.mcp.close(s.id); await syncMcp(); return 'Đã ngắt'; }
      return runLive(s);
    }
  };
  async function runLive(s) {
    const t = s.tools.find((x) => x.name === M.tool[s.id]) || s.tools[0];
    const r = await callMcp(s.id, t.name, argsOf(t.schema, M.vals[`${s.id}|${t.name}`] || {}));
    M.out[s.id] = r.text;
    if (r.items.length) { placeAll(r.items); return `Đã nhận ${r.items.length} tệp vào Tệp phương tiện`; }
    return 'Đã chạy xong';
  }

  // ===== PHẦN MỀM NỐI THÊM =====
  const linkTool = (x) => {
    const mine = () => servers.find((s) => s.name === x.name);
    return {
      id: `noi-${x.id}`, g: 9, name: x.name, hand: true,
      get actions() { if (!x.cmd) return []; const s = mine(); return s && s.live ? [['chay', 'Chạy'], ['ngat', 'Ngắt']] : [['noi', 'Kết nối'], ...(x.prep ? [['cai', 'Cài phần bổ trợ']] : [])]; },
      opts: [{
        t: 'own', key: 'noi',
        html() {
          const s = mine();
          return `<div class="gen-line"><button type="button" class="btn-secondary" data-page="${esc(x.site)}">Trang tải</button></div>${guide(x.steps)}
            ${x.cmd && !(s && s.live) ? `<div class="tool-field"><label>Lệnh</label><input type="text" class="text-input sc-code" spellcheck="false" data-cmd value="${esc(M.cmd[x.id] || (s && s.where) || x.cmd)}" /></div>` : ''}${s && s.live ? liveHtml(s) : M.out[x.id] ? `<pre class="gen-out">${esc(M.out[x.id])}</pre>` : ''}${needHtml(s || { id: x.id })}`;
        },
        bind(el, _v, redo) { bindNeed(el, redo); all(el, '[data-cmd]', 'input', (b) => { M.cmd[x.id] = b.value; }); const s = mine(); if (s && s.live) bindLive(el, s, redo); }
      }],
      async run(_v, act) {
        let s = mine();
        if (act === 'ngat') { await C().api.mcp.close(s.id); await syncMcp(); return 'Đã ngắt'; }
        if (act === 'chay') { s.made = `noi-${x.id}`; return runLive(s); }
        if (act === 'cai') {
          M.out[x.id] = '';
          const r = await K.runExt('gen', async () => { const y = await C().api.mcp.prep(x.id); if (!y.ok) M.need[(s || x).id] = y.need || ''; return y; });
          M.need[(s || x).id] = '';
          M.out[x.id] = r.text;
          return `Đã cài phần bổ trợ cho ${x.name}`;
        }
        const cmd = (M.cmd[x.id] || (s && s.where) || x.cmd).trim();
        const words = [...cmd.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] || m[2]);
        if (!s || s.where !== words.join(' ')) {
          const r = await C().api.mcp.add(JSON.stringify({ mcpServers: { [x.name]: { command: words[0], args: words.slice(1), env: x.env } } }), '');
          if (!r.ok) throw new Error(r.error);
          await syncMcp();
          s = mine();
        }
        const r = await connect(s.id);
        return `Đã kết nối ${x.name}, ${r.tools.length} công cụ`;
      }
    };
  };

  // ===== PHONG CÁCH CỦA BẠN: lấy màu và chữ từ trang web hoặc ảnh =====
  const L = { url: '', img: '', name: '' };
  const hex = (r, g, b) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  // Gom màu: chia ô thô rồi lấy ô đông nhất, cách xa nhau; ô ít nhưng rực vẫn được chọn làm màu nhấn
  function paletteOf(img) {
    const cv = document.createElement('canvas');
    const k = 160 / Math.max(img.width, img.height);
    cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, cv.width, cv.height);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const bins = new Map();
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue;
      n += 1;
      const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
      const b = bins.get(key) || [0, 0, 0, 0];
      b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3] += 1;
      bins.set(key, b);
    }
    if (!n) throw new Error('Ảnh trống, không lấy được màu');
    const list = [...bins.values()].map((b) => { const c = [b[0] / b[3], b[1] / b[3], b[2] / b[3]]; const mx = Math.max(...c); const mn = Math.min(...c); return { c, share: b[3] / n, sat: mx ? (mx - mn) / mx : 0, val: mx / 255 }; });
    const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const out = [];
    const take = (score, gap) => { const x = list.filter((q) => out.every((o) => far(o, q.c) > gap)).sort((a, b) => score(b) - score(a))[0]; if (x) out.push(x.c); };
    take((q) => q.share, 0);
    take((q) => (q.share > 0.0015 ? q.sat * q.val * Math.min(1, q.share * 40 + 0.35) : 0), 60);
    take((q) => q.share, 50);
    take((q) => (q.share > 0.001 ? q.sat * q.val * Math.min(1, q.share * 40 + 0.3) : 0), 70);
    take((q) => far(q.c, out[0]) * (q.share > 0.002 ? 1 : 0.2), 40);
    return out.map((c) => hex(...c));
  }
  const bitmap = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
  function loadStyles(list) {
    for (let i = Forms.STYLES.length - 1; i >= 0; i--) if (Forms.STYLES[i].from === 'my') { Forms.styleById.delete(Forms.STYLES[i].id); Forms.STYLES.splice(i, 1); }
    (Array.isArray(list) ? list : []).filter((s) => s && s.id && Array.isArray(s.pal) && s.pal.length > 1).forEach((s) => { const x = { ...s, group: 'Của bạn', from: 'my' }; Forms.STYLES.push(x); Forms.styleById.set(x.id, x); });
  }
  const myStyles = () => (C().state.settings.myStyles || []);
  const saveStyles = (list) => { C().setSetting('myStyles', list); loadStyles(list); };
  async function learnStyle({ url, file, name }) {
    let src;
    let info = {};
    if (url) {
      const r = await K.runExt('gen', () => C().api.gen.look(url));
      src = `data:image/png;base64,${r.png}`;
      info = r;
    } else src = C().fileUrl(file);
    K.say('Đang lấy màu', 0.6);
    const pal = paletteOf(await bitmap(src));
    const fonts = (info.fonts || []).slice(0, 2);
    let look = `Layout and mood of the reference: background ${pal[0]}, accent ${pal[1]}${fonts.length ? `, type close to ${fonts.join(' and ')}` : ''}. Keep generous spacing, one focal point per scene`;
    let move = 'Calm entrances with power3.out, elements slide a short distance and settle, one accent moment per scene';
    let title = String(name || info.title || '').split(/[|·–:-]/)[0].trim().slice(0, 36) || 'Phong cách mới';
    if (C().aiReady('vision')) {
      K.say('AI đang tả phong cách', 0.8);
      try {
        const img = await bitmap(src);
        const cv = document.createElement('canvas');
        const k = Math.min(1, 1024 / Math.max(img.width, img.height));
        cv.width = img.width * k; cv.height = img.height * k;
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const prompt = 'Describe the visual STYLE of this design so a motion designer can make new, original video scenes in the same spirit. Do not mention or copy its text, logo, brand or pictures. Reply with JSON only: {"look":"max 45 words: shapes, spacing, type, texture, light","move":"max 30 words: how elements should enter and move","name":"2 to 4 Vietnamese words"}';
        const imageBase64 = cv.toDataURL('image/jpeg', 0.86);
        const j = Forms.parseJson((await C().callAi('vision', (cfg) => C().api.analyzeFrame({ ...cfg, imageBase64, prompt }))).text);
        if (j && j.look) { look = String(j.look).slice(0, 400); move = String(j.move || move).slice(0, 260); if (!name && j.name) title = String(j.name).slice(0, 36); }
      } catch (_) { /* không có AI thì vẫn dùng bảng màu */ }
    }
    const st = { id: `my-${Date.now().toString(36)}`, name: title, pal, fonts: fonts.join(', ') || 'Be Vietnam Pro', look, move };
    saveStyles([...myStyles(), st].slice(-60));
    return st;
  }
  const styleTool = {
    id: 'lay-phong-cach', g: 9, name: 'Lấy phong cách', hand: true, go: 'Lấy phong cách',
    note: 'Chỉ học màu, chữ và cách bày. Không chép hình, chữ hay logo của trang',
    opts: [{
      t: 'own', key: 'pc',
      html() {
        const mine = myStyles().slice().reverse();
        return `<div class="tool-field"><label>Trang web</label><input type="text" class="text-input" data-l="url" spellcheck="false" placeholder="https://..." value="${esc(L.url)}" /></div>
          <div class="tool-field"><label>Hoặc ảnh</label><select class="select-input" data-l="img"><option value=""></option>${pics().map((m) => `<option value="${esc(m.id)}" ${m.id === L.img ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>
          <div class="tool-field"><label>Tên</label><input type="text" class="text-input" data-l="name" placeholder="Tự đặt nếu để trống" value="${esc(L.name)}" /></div>
          ${mine.length ? `<div class="gen-mine">${mine.map((s) => `<div title="${esc(s.look)}"><i class="sc-pal">${s.pal.slice(0, 5).map((c) => `<u style="background:${esc(c)}"></u>`).join('')}</i><span>${esc(s.name)}</span><button type="button" class="btn-secondary" data-use="${esc(s.id)}">Dùng</button><button type="button" class="tool-x" data-sx="${esc(s.id)}" title="Xóa">✕</button></div>`).join('')}</div>` : ''}
          ${List.IDEAS.map(([g, l]) => `<div class="gen-ideas"><h4>${g}</h4><div>${l.map(([n, u, d]) => `<button type="button" data-page="${esc(u)}" title="${esc(d)}">${esc(n)}</button>`).join('')}</div></div>`).join('')}`;
      },
      bind(el, _v, redo) {
        all(el, '[data-l]', 'input', (x) => { L[x.dataset.l] = x.value; });
        all(el, '[data-page]', 'click', (b) => C().openPage(b.dataset.page));
        all(el, '[data-use]', 'click', (b) => { root.FrameLabScenePanel.set({ style: b.dataset.use, open: '' }); root.FrameLabScenePanel.setFilm({ style: b.dataset.use }); root.FrameLabExt.open('film'); C().rerender(); });
        all(el, '[data-sx]', 'click', (b) => { saveStyles(myStyles().filter((s) => s.id !== b.dataset.sx)); redo(); });
      }
    }],
    async run() {
      const m = pics().find((x) => x.id === L.img);
      let url = L.url.trim();
      if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
      if (!url && !m) throw new Error('Dán địa chỉ trang web hoặc chọn một ảnh');
      const st = await learnStyle({ url, file: m && m.filePath, name: L.name.trim() });
      Object.assign(L, { url: '', img: '', name: '' });
      return `Đã lưu phong cách ${st.name}, nằm trong nhóm Của bạn`;
    }
  };

  // ===== XIN PHÉP: AI, Agent muốn dùng nền tảng tính tiền hoặc máy chủ trên máy =====
  const allowed = new Set(); // nền tảng, máy chủ người dùng đã cho phép tới khi đóng app
  let asking = null;
  function approve(key, name, title, lines) {
    if (allowed.has(key)) return Promise.resolve(true);
    if (asking) return Promise.reject(new Error('Đang chờ người dùng trả lời một yêu cầu khác'));
    return new Promise((resolve) => {
      const box = document.createElement('div');
      box.className = 'modal-backdrop open gen-ask';
      box.innerHTML = `<div class="modal-card" role="dialog" aria-label="Xin phép"><h3>${esc(title)}</h3><dl>${lines.filter((x) => x[1]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><label class="tool-check"><input type="checkbox" />Không hỏi lại với ${esc(name)} tới khi đóng app</label><div><button type="button" class="btn-secondary" data-no>Không</button><button type="button" class="btn-primary" data-yes>Cho phép</button></div></div>`;
      const end = (ok) => { clearTimeout(t); if (ok && Q(box, 'input').checked) allowed.add(key); box.remove(); asking = null; resolve(ok); };
      const t = setTimeout(() => end(false), 5 * 60000);
      Q(box, '[data-no]').addEventListener('click', () => end(false));
      Q(box, '[data-yes]').addEventListener('click', () => end(true));
      asking = end;
      document.body.appendChild(box);
      // Hộp hiện ra lúc đang gõ thì phím Enter không được thành lời đồng ý
      Q(box, '[data-no]').focus();
    });
  }
  const askGen = (o, who) => {
    const p = byId.get(o.platform) || customs.find((x) => x.id === o.platform) || { name: o.platform };
    const d = planOf(o);
    const c = costText(o.platform, d.kind, d.runs);
    if (c.over) return Promise.reject(new Error(OVER));
    return approve(`gen:${o.platform}`, p.name, `${who} muốn tạo ${KINDS[d.kind].toLowerCase()} bằng ${p.name}`, [['Mô tả', String(o.prompt || d.parts.map((x) => x.prompt).join(' / ')).slice(0, 220)], ['Model', o.model || ((p.models || {})[d.kind] || [])[0]], ['Số lượt', d.runs > 1 ? `${d.runs}${d.parts.length > 1 ? ' đoạn nối nhau' : ' bản để chọn'}` : ''], ['Nhân vật', d.who.map((x) => x.name).join(', ')], ['Chi phí', `${c.add}, tính vào tài khoản của bạn`], ['Tháng này', c.month]]);
  };
  const askMcp = (s, tool, args, who) => approve(`mcp:${s.id}`, s.name, `${who} muốn dùng ${s.name}`, [['Công cụ', tool], ['Nội dung', JSON.stringify(args || {}).slice(0, 300)]]);

  Tools.add([...List.PLATFORMS.map(toolOf), otherTool, mcpTool, ...List.LINKS.map(linkTool), styleTool]);
  // Danh sách cho Agent: chỉ nói có key hay chưa, không bao giờ đưa key ra
  // Kiểm trước khi hỏi người dùng: thiếu key hay sai tên thì báo ngay cho Agent
  function checkGen(o) {
    const c = customs.find((x) => x.id === o.platform || x.name === o.platform);
    const p = byId.get(o.platform) || List.PLATFORMS.find((x) => x.name.toLowerCase() === String(o.platform || '').toLowerCase());
    if (!p && !c) throw new Error(`Không có nền tảng "${o.platform || ''}". Có: ${[...byId.keys(), ...customs.map((x) => x.id)].join(', ')}`);
    const id = c ? c.id : p.id;
    if (c ? c.hasKey && !keys[`khac:${id}`] : !keyOf(id)) throw new Error(`Chưa có key ${(c || p).name}. Nhờ người dùng dán key ở tab Mở rộng, mục Nền tảng. Không hỏi key trong đoạn chat`);
    if (!String(o.prompt || '').trim() && !(Array.isArray(o.scenes) && o.scenes.length)) throw new Error('Cần prompt');
    if (p && o.kind && !p.kinds.includes(o.kind)) throw new Error(`${p.name} chỉ tạo ${p.kinds.join(', ')}`);
    const d = planOf({ ...o, platform: id });
    gate(id, d.kind, d.runs);
    return id;
  }
  const findSrv = (q) => { const s = srv(q) || servers.find((x) => x.name === q) || servers.find((x) => x.name.toLowerCase().includes(String(q || ' ').toLowerCase())); if (!s) throw new Error(`Không có máy chủ "${q || ''}". Có: ${servers.map((x) => x.name).join(', ') || 'chưa có'}. Chỉ người dùng thêm được máy chủ, ở tab Mở rộng, mục Kết nối`); return s; };
  const describe = () => ({
    platforms: [...List.PLATFORMS.map((p) => ({ id: p.id, name: p.name, ready: Boolean(keyOf(p.id)), kinds: p.kinds, modes: p.modes ? p.modes.map(([k, n]) => `${k} (${n})`) : undefined, models: p.models, secs: p.secs ? `${p.secs[0]} đến ${p.secs[1]}` : undefined })), ...customs.map((c) => ({ id: c.id, name: c.name, ready: !c.hasKey || Boolean(keys[`khac:${c.id}`]), kinds: [c.kind] }))],
    servers: servers.map((s) => ({ id: s.id, name: s.name, live: s.live, tools: s.tools.map((t) => ({ name: t.name, note: t.note.slice(0, 200), args: Object.fromEntries(Object.entries((t.schema || {}).properties || {}).slice(0, 30).map(([k, v]) => [k, (v.enum ? v.enum.slice(0, 12).join(' | ') : v.type || '') + (((t.schema || {}).required || []).includes(k) ? ' (bắt buộc)' : '')])) })) }))
  });
  // Việc của Agent cũng chạy trong khung tiến độ và nút Dừng của công cụ
  let duty = null;
  Tools.add([{ id: 'gen-agent', g: 9, name: 'Nền tảng', hand: true, opts: [], run: () => duty() }]);
  async function asJob(fn) { let out; duty = async () => { out = await fn(); return 'Đã xong'; }; await Tools.call('gen-agent'); return out; }
  // Chi phí tháng này cho Agent tra; giá chưa nhập thì là không rõ
  const costs = () => { const m = Core.spent(C().state.settings.genLedger); const c = purse(); return { month: Core.money(m.total, cur()), runs: m.runs, unknownRuns: m.unknown, cap: Number(c.cap) > 0 ? Core.money(Number(c.cap), cur()) : 'không đặt', prices: Object.fromEntries([...List.PLATFORMS.flatMap((p) => p.kinds.map((k) => `${p.id}:${k}`)), ...customs.map((x) => `${x.id}:${x.kind}`)].map((k) => [k, Core.money(Core.priceOf(c.prices, ...k.split(':')), cur())])) }; };
  root.FrameLabGen = { gate, charge, costs, costText, planOf, partsOf, setCast: (l) => { cast = Array.isArray(l) ? l : []; }, cast: () => cast, asJob, checkGen, findSrv,  sync, make, connect, callMcp, askGen, askMcp, learnStyle, addStyle: (st) => saveStyles([...myStyles(), st].slice(-60)), describe, paletteOf, loadStyles, servers: () => servers, customs: () => customs, has: (id) => Boolean(keyOf(id)), answer: (ok) => asking && asking(ok), F, M, N, L };
})(window);
