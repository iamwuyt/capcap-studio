/* FrameLab Studio - Trợ lý viết: caption cho từng nền tảng theo đúng nội dung video, kịch bản có câu mở đầu và bảng cảnh */
(function (root) {
  const Tools = root.FrameLabTools;
  const Studio = root.FrameLabStudio;
  const Panel = root.FrameLabScenePanel;
  const Forms = root.FrameLabForms;
  const K = Tools.kit;
  const { seg, rng, txt, say, check, esc } = K;
  const C = () => Tools.context();
  const byAgent = () => Boolean((Tools.status() || {}).agent);

  // max: số ký tự của cả bài, tags: số thẻ tối đa, see: phần hiện trước nút xem thêm
  const SITES = {
    tiktok: { name: 'TikTok', max: 2200, tags: 5, see: 90, how: '1 đến 3 dòng, dòng đầu gây tò mò và chứa từ khóa người xem sẽ gõ tìm, 3 đến 5 thẻ' },
    facebook: { name: 'Facebook', max: 5000, tags: 3, see: 120, how: '3 đến 6 câu có xuống dòng, kể chuyện gần gũi, kết bằng câu hỏi hoặc lời mời, tối đa 3 thẻ' },
    instagram: { name: 'Instagram', max: 2200, tags: 5, see: 125, how: '2 đến 4 dòng, dòng đầu là ý mạnh nhất, 3 đến 5 thẻ' },
    threads: { name: 'Threads', max: 500, tags: 1, see: 500, how: 'dưới 400 ký tự, như đang trò chuyện, tối đa 1 thẻ' },
    youtube: { name: 'YouTube', max: 5000, tags: 3, see: 100, title: 100, how: 'title dưới 70 ký tự có từ khóa ở đầu; text là mô tả 2 đến 4 câu; tối đa 3 thẻ' }
  };
  const TONES = [['tu-nhien', 'Tự nhiên'], ['chuyen-gia', 'Chuyên gia'], ['hai', 'Hài hước'], ['ban', 'Bán hàng']];
  const toneOf = { 'tu-nhien': 'tự nhiên như đang nói với bạn bè', 'chuyen-gia': 'rõ ràng, chắc chắn, có lý lẽ', hai: 'dí dỏm, duyên, không lố', ban: 'nêu lợi ích cụ thể, kêu gọi hành động rõ, không phóng đại' };
  const RULE = 'Viết tiếng Việt như người thật viết: câu ngắn, từ thường ngày. Tránh văn mẫu, tránh "không chỉ... mà còn", không mở đầu bằng "Bạn có biết". Chỉ dùng thông tin được cho, thiếu thì bỏ qua, không bịa giá, số liệu, khuyến mãi, lời khách hàng.';
  const R = { caption: null, script: null, hook: 0 };

  const cut = (t, n) => { const s = Array.from(String(t || '').trim()); if (s.length <= n) return s.join(''); const a = s.slice(0, n - 1).join(''); const k = a.lastIndexOf(' '); return `${(k > n * 0.6 ? a.slice(0, k) : a).replace(/[\s,;:.-]+$/, '')}…`; };
  const tagOf = (t) => { const s = String(t || '').normalize('NFC').replace(/[^\p{L}\p{N}_]/gu, ''); return s && !/^\d+$/.test(s) ? `#${s}` : ''; };
  // Ép đúng giới hạn từng nền tảng, không tin AI tự đếm
  function tidy(out, want) {
    const got = {};
    for (const id of want) {
      const S = SITES[id];
      const x = out && out[id];
      if (!x) continue;
      let text = String(typeof x === 'string' ? x : x.text || '').trim();
      const inside = text.match(/#[\p{L}\p{N}_]+/gu) || [];
      text = text.replace(/(?:^|\s)#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]+\n/g, '\n').trim();
      const tags = [...new Set([...(Array.isArray(x.tags) ? x.tags : []), ...inside].map(tagOf).filter(Boolean))].slice(0, S.tags);
      const tail = tags.length ? `\n\n${tags.join(' ')}` : '';
      if (!text) continue;
      got[id] = { ...(S.title ? { title: cut(x.title || text.split('\n')[0], S.title) } : {}), text: `${cut(text, S.max - Array.from(tail).length)}${tail}` };
    }
    return got;
  }
  // Con số AI viết mà nguồn không có: báo để người dùng kiểm lại
  const nums = (t) => (String(t || '').match(/\d+(?:[.,]\d+)*/g) || []).map((x) => x.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'));
  function strange(text, source) { const have = new Set(nums(source)); return [...new Set(nums(text))].filter((n) => !have.has(n) && (n.length > 1 || /[.]/.test(n))); }

  async function content(extra) {
    const w = root.FrameLabCover.spoken();
    let seen = '';
    // Video không lời: cho AI nhìn vài khung
    if (w.say.length < 60 && Studio.canSee()) {
      const end = C().total();
      if (end > 0.5) {
        say('AI xem video', null);
        const times = Array.from({ length: 6 }, (_, i) => ((i + 0.5) / 6) * end);
        const bmps = [];
        await C().frames(times, async (cv) => { bmps.push(await createImageBitmap(cv)); });
        seen = await Studio.see(Studio.sheetOf(bmps, times.map((t) => `${t.toFixed(1)}s`), false, 320), 'Frames of one short video in time order. Describe in Vietnamese, under 120 words, what happens, what is shown and any text on screen. Only what is visible.');
        bmps.forEach((b) => b.close());
        check();
      }
    }
    const src = [w.say && `Lời trong video: ${w.say}`, w.text && `Chữ trên hình: ${w.text}`, seen && `Hình ảnh: ${seen}`, extra && `Thông tin thêm: ${extra}`].filter(Boolean).join('\n');
    if (!src) throw new Error('Video chưa có lời hay chữ. Ghi nội dung vào ô bên trên');
    return src;
  }
  async function writeCaption(v) {
    const want = (v.sites || []).filter((x) => SITES[x]);
    if (!want.length) throw new Error('Chọn ít nhất một nền tảng');
    const src = await content(String(v.info || '').trim());
    say('AI đang viết', null);
    const out = await K.askAi(`${RULE}\nGiọng: ${toneOf[v.tone]}.\nViết caption đăng kèm video cho từng nền tảng, mỗi nơi một cách viết khác nhau:\n${want.map((id) => `- ${id}: ${SITES[id].how}`).join('\n')}\nTrả về JSON {${want.map((id) => `"${id}":{${SITES[id].title ? '"title":"",' : ''}"text":"","tags":["..."]}`).join(',')}}. Thẻ không để trong text.\n\n${src}`);
    const got = tidy(out, want);
    if (!Object.keys(got).length) throw new Error('AI trả về chưa đúng, thử lại');
    Object.values(got).forEach((x) => { const odd = strange(`${x.title || ''} ${x.text}`, src); if (odd.length) x.odd = odd; });
    return got;
  }
  async function writeScript(v) {
    const brief = String(v.brief || '').trim();
    if (!brief) throw new Error('Ghi chủ đề và thông tin thật về sản phẩm, câu chuyện');
    const form = Forms.formById.get(v.form) || Forms.FORMS[0];
    say('AI đang viết', null);
    const words = Math.round(v.secs * 3.2);
    const out = await K.askAi(`${RULE}\nGiọng: ${toneOf[v.tone]}.\nViết kịch bản video ngắn dạng "${form.name}" dài ${v.secs} giây, tổng lời đọc khoảng ${words} từ.\nhooks: 3 câu mở đầu khác hẳn nhau, mỗi câu tối đa 12 từ, đọc xong trong 3 giây. scenes: các cảnh SAU câu mở đầu, mỗi cảnh 2 đến 6 giây: show là hình cần quay hoặc dựng, say là lời đọc, text là chữ trên hình tối đa 6 từ. cta: câu kêu gọi cuối. cover: 3 dòng chữ ảnh bìa, mỗi dòng tối đa 6 từ.\nTrả về JSON {"hooks":["","",""],"scenes":[{"secs":3,"show":"","say":"","text":""}],"cta":"","cover":["","",""]}.\n\nChủ đề: ${brief}`);
    const list = (x) => (Array.isArray(x) ? x : []).map((t) => String(t || '').trim()).filter(Boolean);
    const s = { brief, form: form.id, secs: v.secs, hooks: list(out && out.hooks).slice(0, 3), cta: String((out && out.cta) || '').trim(), cover: list(out && out.cover).slice(0, 3), scenes: (Array.isArray(out && out.scenes) ? out.scenes : []).map((x) => ({ secs: Math.max(1, Math.min(15, Number(x.secs) || 3)), show: String(x.show || '').trim(), say: String(x.say || '').trim(), text: String(x.text || '').trim() })).filter((x) => x.show || x.say) };
    if (!s.hooks.length || !s.scenes.length) throw new Error('AI trả về chưa đúng, thử lại');
    const odd = strange(JSON.stringify([s.hooks, s.scenes.map((x) => [x.say, x.text]), s.cta, s.cover]), brief);
    if (odd.length) s.odd = odd;
    return s;
  }
  const plainScript = (s, hook = 0) => `Mở đầu: ${s.hooks[hook] || s.hooks[0]}\n\n${s.scenes.map((x, i) => `Cảnh ${i + 1} (${x.secs}s)\nHình: ${x.show}\nLời: ${x.say}${x.text ? `\nChữ: ${x.text}` : ''}`).join('\n\n')}${s.cta ? `\n\nKết: ${s.cta}` : ''}${s.cover.length ? `\n\nChữ ảnh bìa: ${s.cover.join(' / ')}` : ''}`;

  const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.500A1.500 1.500 0 0 1 3 13.500v-9A1.500 1.500 0 0 1 4.500 3h9A1.500 1.500 0 0 1 15 4.500V5"/></svg>';
  const copyBtn = (k) => `<button type="button" class="ai-copy" data-vt-copy="${k}" title="Sao chép" aria-label="Sao chép">${COPY}</button>`;
  const oddHtml = (x) => (x.odd ? `<div class="vt-odd">Kiểm lại số: ${esc(x.odd.join(', '))}</div>` : '');
  const result = {
    t: 'own', key: 'out',
    html(v) {
      if (v.mode === 'caption') {
        if (!R.caption) return '';
        return Object.entries(R.caption).map(([id, x]) => `<section class="vt-card"><header><b>${SITES[id].name}</b><small>${Array.from(x.text).length}</small>${copyBtn(id)}</header>${x.title !== undefined ? `<div class="vt-line"><input class="text-input" data-vt-title="${id}" value="${esc(x.title)}" maxlength="100" />${copyBtn(`${id}:title`)}</div>` : ''}<textarea class="text-input" rows="${Math.min(9, 2 + x.text.split('\n').length)}" data-vt-text="${id}">${esc(x.text)}</textarea>${oddHtml(x)}</section>`).join('');
      }
      const s = R.script;
      if (!s) return '';
      return `<section class="vt-card"><header><b>Câu mở đầu</b></header>${s.hooks.map((h, i) => `<label class="vt-hook"><input type="radio" name="vtHook" data-vt-hook="${i}" ${R.hook === i ? 'checked' : ''} /><span>${esc(h)}</span></label>`).join('')}</section>
        <section class="vt-card"><header><b>${s.scenes.length} cảnh</b><small>${s.scenes.reduce((a, x) => a + x.secs, 0)}s</small>${copyBtn('script')}</header><table class="vt-table">${s.scenes.map((x, i) => `<tr><td>${i + 1}</td><td><em>${esc(x.show)}</em>${esc(x.say)}${x.text ? `<b>${esc(x.text)}</b>` : ''}</td><td>${x.secs}s</td></tr>`).join('')}</table>${s.cta ? `<p>${esc(s.cta)}</p>` : ''}${oddHtml(s)}</section>
        ${s.cover.length ? `<section class="vt-card"><header><b>Chữ ảnh bìa</b></header>${s.cover.map((t, i) => `<button type="button" class="vt-cover" data-vt-cover="${i}" title="Mở ảnh bìa với dòng này">${esc(t)}</button>`).join('')}</section>` : ''}`;
    },
    bind(el) {
      const all = (q, ev, fn) => el.querySelectorAll(q).forEach((x) => x.addEventListener(ev, () => fn(x)));
      all('[data-vt-text]', 'input', (x) => { R.caption[x.dataset.vtText].text = x.value; x.closest('section').querySelector('small').textContent = Array.from(x.value).length; });
      all('[data-vt-title]', 'input', (x) => { R.caption[x.dataset.vtTitle].title = x.value; });
      all('[data-vt-hook]', 'change', (x) => { R.hook = Number(x.dataset.vtHook); });
      all('[data-vt-cover]', 'click', (x) => { root.FrameLabCover.openWith({ title: R.script.cover[Number(x.dataset.vtCover)] }); });
      all('[data-vt-copy]', 'click', async (x) => {
        const [id, part] = x.dataset.vtCopy.split(':');
        try { await navigator.clipboard.writeText(id === 'script' ? plainScript(R.script, R.hook) : R.caption[id][part || 'text']); C().toast('Đã sao chép'); } catch (_) { C().toast('Không sao chép được'); }
      });
    }
  };
  const isScript = (v) => v.mode === 'kich-ban';
  const mode = () => (Tools.view.values['tro-ly-viet'] || {}).mode;
  Tools.add([{ id: 'tro-ly-viet', g: 9, name: 'Kịch bản, caption', fresh: true, opts: [
    seg('mode', '', [['caption', 'Caption'], ['kich-ban', 'Kịch bản']]),
    { ...txt('brief', '', 'Chủ đề, sản phẩm, thông tin thật, lời kêu gọi', 4), when: isScript },
    { t: 'sel', key: 'form', label: 'Dạng video', get list() { return Forms.FORMS.map((f) => [f.id, f.name]); }, def: 'meo', when: isScript },
    { ...rng('secs', 'Độ dài', 10, 180, 30, 's'), when: isScript },
    { t: 'multi', key: 'sites', label: 'Đăng ở', list: Object.entries(SITES).map(([id, s]) => [id, s.name]), def: ['tiktok', 'facebook'], agent: `mảng: ${Object.keys(SITES).join(', ')}`, when: (v) => !isScript(v) },
    { ...txt('info', '', 'Thông tin thêm: giá, địa chỉ, khuyến mãi', 2), when: (v) => !isScript(v) },
    { t: 'sel', key: 'tone', label: 'Giọng văn', list: TONES, def: 'tu-nhien' },
    result
  ],
  get actions() { return mode() === 'kich-ban' && R.script ? [['run', 'Viết lại'], ['dua', 'Đưa sang Dựng cả video']] : [['run', (mode() === 'kich-ban' ? R.script : R.caption) ? 'Viết lại' : 'Viết']]; },
  async run(v, act) {
    if (act === 'dua' && R.script) {
      const s = R.script;
      Panel.setFilm({ form: s.form, secs: s.secs, style: '', plan: null, row: -1, brief: `${s.brief}\n\nDùng đúng kịch bản này:\n${plainScript(s, R.hook)}` });
      setTimeout(() => { root.FrameLabExt.open('film'); C().openTab('ext'); }, 0);
      return 'Đã đưa kịch bản sang, bấm Lập phân cảnh';
    }
    if (!C().hasAi()) throw new Error('Chưa gắn API Key cho AI. Mở Cài đặt AI để gắn');
    if (isScript(v)) { const s = await writeScript(v); check(); if (byAgent()) return JSON.stringify(s); Object.assign(R, { script: s, hook: 0 }); return 'Đã viết kịch bản'; }
    const got = await writeCaption(v);
    check();
    if (byAgent()) return JSON.stringify(got);
    R.caption = got;
    return 'Đã viết caption';
  } }]);

  root.FrameLabWriter = { tidy, strange, cut, SITES, R, plainScript };
})(window);
