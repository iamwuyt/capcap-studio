/* FrameLab Studio - Mở rộng: quay trang web thành cảnh, PowerPoint và PDF thành video, xuất phân cảnh ra PowerPoint */
(function (root) {
  const Tools = root.FrameLabTools;
  const Studio = root.FrameLabStudio;
  const Panel = root.FrameLabScenePanel;
  const K = Tools.kit;
  const { seg, rng, chk, txt, say, check, esc } = K;
  const C = () => Tools.context();
  const endOf = (c) => c.start + c.duration;
  const r2 = (v) => Math.round(v * 100) / 100;
  const byAgent = () => Boolean((Tools.status() || {}).agent);
  const bytesOf = async (cv, type = 'image/jpeg', q = 0.92) => new Uint8Array(await (await new Promise((r) => cv.toBlob(r, type, q))).arrayBuffer());
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  // ===== QUAY TRANG WEB =====
  const lines = (v) => String(v || '').split('\n').map((x) => x.trim()).filter(Boolean);
  Tools.add([{ id: 'web-video', g: 9, name: 'Quay trang web', fresh: true, opts: [
    txt('url', '', 'Dán địa chỉ trang web', 1),
    seg('device', 'Giao diện', [['dien-thoai', 'Điện thoại'], ['may-tinh', 'Máy tính']]),
    rng('secs', 'Độ dài', 3, 40, 8, 's'),
    { ...txt('stops', 'Dừng ở', 'Mỗi dòng một cụm chữ có trên trang', 2), redo: true },
    { ...chk('glow', 'Khoanh chỗ dừng', true), when: (v) => lines(v.stops).length > 0 },
    { ...rng('to', 'Cuộn tới', 10, 100, 100, '%'), when: (v) => !lines(v.stops).length },
    chk('clean', 'Ẩn bảng cookie, quảng cáo nổi', true)
  ], actions: [['run', 'Quay'], ['anh', 'Chụp cả trang']], async run(v, act) {
    const url = String(v.url || '').trim();
    if (!url) throw new Error('Dán địa chỉ trang web trước đã');
    let [w, h] = Studio.size();
    // Giao diện điện thoại luôn quay khung dọc, dự án ngang vẫn đọc được chữ
    if (v.device === 'dien-thoai' && w > h) [w, h] = [1080, 1920];
    const res = await K.runExt('web', () => C().api.web.shoot({ url, w, h, device: v.device, secs: v.secs, stops: lines(v.stops), to: v.to, glow: v.glow, clean: v.clean, still: act === 'anh', fps: K.fps() }));
    const item = K.addFile(res, res.title || 'Trang web', act === 'anh' ? 'image' : 'video');
    if (act === 'anh') return 'Đã chụp, ảnh nằm trong Tệp phương tiện';
    Studio.put(item, {}, 'cuoi');
    return res.miss.length ? `Đã quay. Không thấy chữ "${res.miss[0]}" trên trang` : 'Đã quay trang web';
  } }]);

  // ===== POWERPOINT, PDF THÀNH VIDEO =====
  const P = { name: '', pages: [], row: -1 };
  let lib = null;
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không mở được phần này, hãy cài lại app')); document.head.append(s); });
  async function pdfLib() {
    if (lib) return lib;
    if (!root.PdfJs) await script('vendor/pdf.js');
    lib = root.PdfJs;
    return lib;
  }
  // Nền quanh trang khi khung dự án khác tỉ lệ trang
  function pageOn(page, w, h, back) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    g.fillStyle = back === 'trang' ? '#ffffff' : '#0b0d12';
    g.fillRect(0, 0, w, h);
    const k = Math.min(w / page.width, h / page.height);
    const gap = 1 - Math.min((page.width * k) / w, (page.height * k) / h);
    if (back === 'mo' && gap > 0.01) {
      const z = Math.max(w / page.width, h / page.height) * 1.1;
      g.save();
      g.filter = `blur(${Math.round(Math.min(w, h) / 28)}px) brightness(0.62)`;
      g.drawImage(page, (w - page.width * z) / 2, (h - page.height * z) / 2, page.width * z, page.height * z);
      g.restore();
    }
    g.drawImage(page, (w - page.width * k) / 2, (h - page.height * k) / 2, page.width * k, page.height * k);
    return cv;
  }
  // Trang ẩn có thể có hoặc không có trong bản PDF, tùy phần mềm
  const noteFor = (notes, n) => { if (notes.length === n) return notes.map((x) => x.note); const seen = notes.filter((x) => !x.hidden); return seen.length === n ? seen.map((x) => x.note) : []; };
  async function openDoc(file) {
    const r = await K.runExt('slide', async () => { const x = await C().api.slide.open(file || ''); return x.canceled ? { ok: true, canceled: true } : x; });
    if (r.canceled) return false;
    const PdfJs = await pdfLib();
    const worker = new Worker('vendor/pdf.worker.js');
    PdfJs.GlobalWorkerOptions.workerPort = worker;
    const task = PdfJs.getDocument({ data: r.bytes, isEvalSupported: false, enableXfa: false, useSystemFonts: true });
    try {
      const doc = await task.promise.catch((err) => { throw new Error(err.name === 'PasswordException' ? 'Tệp PDF có mật khẩu, hãy bỏ mật khẩu rồi chọn lại' : 'Tệp PDF bị hỏng'); });
      const n = Math.min(120, doc.numPages);
      const notes = noteFor(r.notes, doc.numPages);
      const pages = [];
      for (let i = 1; i <= n; i++) {
        check();
        say(`Đọc trang ${i}/${n}`, (i - 1) / n);
        const page = await doc.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const view = page.getViewport({ scale: 1920 / Math.max(base.width, base.height) });
        const cv = document.createElement('canvas');
        cv.width = Math.round(view.width); cv.height = Math.round(view.height);
        const g = cv.getContext('2d');
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);
        await page.render({ canvasContext: g, viewport: view, intent: 'print' }).promise;
        const words = (await page.getTextContent()).items.map((x) => x.str + (x.hasEOL ? '\n' : '')).join('').replace(/[ \t]+/g, ' ').trim();
        const thumb = document.createElement('canvas');
        const k = 240 / Math.max(cv.width, cv.height);
        thumb.width = Math.round(cv.width * k); thumb.height = Math.round(cv.height * k);
        const tg = thumb.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(cv, 0, 0, thumb.width, thumb.height);
        pages.push({ no: i, blob: await new Promise((ok) => cv.toBlob(ok, 'image/png')), thumb: thumb.toDataURL('image/jpeg', 0.8), text: words.slice(0, 3000), say: notes[i - 1] || '', on: true });
        page.cleanup();
      }
      Object.assign(P, { name: r.name, pages, row: -1, more: doc.numPages - n, hasNotes: notes.some(Boolean) });
      return true;
    } finally { task.destroy().catch(() => {}); worker.terminate(); PdfJs.GlobalWorkerOptions.workerPort = null; }
  }
  // AI viết lời theo đúng nội dung trang; trang toàn hình thì nhìn ảnh
  async function writeSay() {
    const list = P.pages.filter((p) => p.on);
    for (let at = 0; at < list.length; at += 12) {
      const part = list.slice(at, at + 12);
      say('AI đang viết lời', at / list.length);
      let seen = '';
      if (Studio.canSee() && part.some((p) => p.text.length < 40)) {
        const bmps = await Promise.all(part.map((p) => createImageBitmap(p.blob, { resizeWidth: 720, resizeQuality: 'high' })));
        seen = await Studio.see(Studio.sheetOf(bmps, part.map((p) => `trang ${p.no}`), false, 460, 3), 'Each picture is one slide, its number is in the corner. For every slide write one line "trang N: what it says and shows", in Vietnamese, with exact text and numbers.');
        bmps.forEach((b) => b.close());
        check();
      }
      const prompt = `Bài trình bày "${P.name}", ${P.pages.length} trang. Viết lời thuyết minh tiếng Việt cho các trang dưới đây, mỗi trang 1 đến 3 câu, nói tự nhiên như người thuyết trình, nối ý giữa các trang, không đọc y nguyên gạch đầu dòng. Chỉ dùng thông tin có trên trang, không thêm số liệu hay lời hứa nào khác. Trả về mảng JSON gồm đúng ${part.length} chuỗi, theo thứ tự.\n\n${part.map((p) => `--- Trang ${p.no}\n${p.text.slice(0, 1400)}${p.say ? `\n(Ghi chú: ${p.say.slice(0, 500)})` : ''}`).join('\n')}${seen ? `\n\nHình trên trang:\n${seen}` : ''}`;
      const out = await K.askAi(prompt);
      check();
      if (!Array.isArray(out) || out.length !== part.length) throw new Error('AI trả về chưa đúng, thử lại');
      part.forEach((p, i) => { p.say = String(typeof out[i] === 'string' ? out[i] : (out[i] && (out[i].say || out[i].text)) || '').trim(); });
    }
  }
  const pagesOpt = {
    t: 'own', key: 'say', def: [], agent: 'mảng lời đọc theo thứ tự trang, bỏ trống thì dùng ghi chú trong tệp',
    html() {
      if (!P.pages.length) return '';
      return `<div class="tool-hint">${esc(P.name)} · ${P.pages.filter((p) => p.on).length}/${P.pages.length} trang</div><div class="sc-plan sl-list">${P.pages.map((p, i) => `<section class="${P.row === i ? 'open' : ''} ${p.on ? '' : 'off'}"><header data-page="${i}"><b>${p.no}</b><img src="${p.thumb}" alt="" /><span><em>${esc((p.say || p.text || '').replace(/\s+/g, ' ').slice(0, 70))}</em></span><input type="checkbox" data-page-on="${i}" ${p.on ? 'checked' : ''} title="Dùng trang này" /></header>${P.row === i ? `<div class="sc-body"><textarea class="text-input" rows="3" data-page-say placeholder="Lời đọc">${esc(p.say)}</textarea></div>` : ''}</section>`).join('')}</div>`;
    },
    bind(el, _v, redo) {
      const box = el.querySelector('.sl-list');
      if (!box) return;
      box.scrollTop = P.top || 0;
      box.addEventListener('scroll', () => { P.top = box.scrollTop; });
      box.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', (e) => { if (e.target.closest('input')) return; const i = Number(b.dataset.page); P.row = P.row === i ? -1 : i; redo(); }));
      box.querySelectorAll('[data-page-on]').forEach((x) => x.addEventListener('change', () => { P.pages[Number(x.dataset.pageOn)].on = x.checked; redo(); }));
      const t = box.querySelector('[data-page-say]');
      if (t) t.addEventListener('input', () => { P.pages[P.row].say = t.value; });
    }
  };
  const voiceOpt = (key, when) => ({ t: 'sel', key, label: 'Giọng đọc', def: '', when, redo: true, get list() { return [['', 'Không'], ...Panel.voiceOpts()]; } });
  const has = () => P.pages.length > 0;
  Tools.add([{ id: 'slide-video', g: 9, name: 'PowerPoint, PDF thành video', fresh: true, opts: [
    { ...txt('file', '', 'đường dẫn tệp .pptx hoặc .pdf trên máy'), when: () => false },
    pagesOpt,
    voiceOpt('voice', has),
    { ...rng('secs', 'Mỗi trang', 2, 20, 5, 's'), when: has },
    { ...seg('back', 'Nền', [['mo', 'Mờ'], ['den', 'Đen'], ['trang', 'Trắng']]), when: has },
    { ...seg('turn', 'Chuyển trang', [['', 'Không'], ['fade', 'Mờ dần'], ['slideleft', 'Trượt']], 'fade'), when: has },
    { ...chk('subs', 'Phụ đề lời đọc', true), when: (v) => has() && Boolean(v.voice) },
    { ...chk('music', 'Nhạc nền', false), when: has }
  ],
  get actions() { return has() ? [['dung', 'Dựng'], ...(C() && C().hasAi() ? [['viet', 'AI viết lời']] : []), ['mo', 'Chọn tệp khác']] : byAgent() ? [['dung', 'Dựng']] : [['mo', 'Chọn tệp'], ['dung', 'Dựng']].slice(0, 1); },
  async run(v, act) {
    if (act === 'mo' || (byAgent() && v.file)) {
      if (byAgent() && !v.file) throw new Error('Cần file: đường dẫn tệp .pptx hoặc .pdf');
      const ok = await openDoc(byAgent() ? v.file : '');
      if (!ok) return '';
      if (act === 'mo' && !byAgent()) return P.more > 0 ? `Lấy 120 trang đầu, bỏ ${P.more} trang` : `Đã đọc ${P.pages.length} trang${P.hasNotes ? ', lời đọc lấy từ ghi chú' : ''}`;
    }
    if (!has()) throw new Error('Cần file: đường dẫn tệp .pptx hoặc .pdf');
    if (act === 'viet') { await writeSay(); return 'Đã viết lời cho từng trang'; }
    if (byAgent() && Array.isArray(v.say)) v.say.forEach((t, i) => { if (P.pages[i]) P.pages[i].say = String(t || ''); });
    const use = P.pages.filter((p) => p.on);
    if (!use.length) throw new Error('Chọn ít nhất một trang');
    const [w, h] = Studio.size();
    const images = [];
    for (const [i, p] of use.entries()) {
      check();
      say(`Lưu trang ${i + 1}/${use.length}`, (i / use.length) * 0.15);
      const bmp = await createImageBitmap(p.blob);
      const cv = pageOn(bmp, w, h, v.back);
      bmp.close();
      images.push(await K.saveCanvas(cv, `${P.name} trang ${p.no}`));
    }
    const scenes = use.map((p, i) => ({ kind: 'clip', media: `anh${i + 1}`, secs: v.secs, say: p.say.trim(), still: true }));
    const r = await Studio.film({ scenes, style: '', music: '' }, { images, videos: [], voice: v.voice, subs: v.subs, music: v.music, turn: v.turn }, Panel.runner());
    if (!byAgent()) setTimeout(() => C().reviewWithUser(r.made, `Trình chiếu ${P.name}`), 50);
    return `Đã dựng ${use.length} trang, ${r.secs}s${r.bad.length ? `. ${r.bad[0]}` : ''}`;
  } }]);

  // ===== PHÂN CẢNH RA POWERPOINT =====
  // Mỗi clip hình trên lớp chính là một cảnh, kèm lời và chữ nằm trong khoảng của nó
  function sceneList() {
    const s = C().state;
    const over = (a, c) => Math.min(endOf(a), endOf(c)) - Math.max(a.start, c.start);
    const base = s.clips.filter((c) => c.track === 'V1' && ['video', 'image'].includes(c.type) && !c.disabled).sort((a, b) => a.start - b.start);
    const caps = s.clips.filter((c) => c.type === 'text' && !c.disabled && String(c.text || '').trim()).sort((a, b) => a.start - b.start);
    const mine = (c, all) => all.filter((t) => base.reduce((best, b) => (over(b, t) > over(best, t) ? b : best), c) === c && over(c, t) > 0);
    return base.map((c, i) => ({
      no: i + 1, at: c.start + Math.min(c.duration * 0.6, Math.max(0.1, c.duration - 0.1)), secs: r2(c.duration),
      time: `${clock(c.start)} - ${clock(endOf(c))}`, name: String(c.name || '').replace(/\.\w+$/, '').slice(0, 50),
      say: mine(c, caps.filter((t) => t.caption && !t.second)).map((t) => t.text).join(' ').replace(/\s+/g, ' ').trim(),
      text: mine(c, caps.filter((t) => !t.caption)).map((t) => t.text).join('\n').trim()
    }));
  }
  Tools.add([{ id: 'xuat-slide', g: 9, name: 'Xuất phân cảnh ra slide', fresh: true, opts: [seg('mode', 'Kiểu', [['bang', 'Bảng phân cảnh'], ['day', 'Hình đầy trang']])], go: 'Xuất PowerPoint', async run(v) {
    const list = sceneList();
    if (!list.length) throw new Error('Dòng thời gian chưa có cảnh nào');
    if (list.length > 300) throw new Error('Nhiều hơn 300 cảnh, hãy chia nhỏ dự án');
    const scenes = [];
    await C().frames(list.map((x) => x.at), async (cv, _t, i) => { check(); say(`Chụp cảnh ${i + 1}/${list.length}`, i / list.length); scenes.push({ ...list[i], png: await bytesOf(cv) }); });
    say('Ghi tệp', null);
    const [w, h] = Studio.size();
    const r = await C().api.slide.save({ mode: v.mode, title: C().state.project.name || 'Phân cảnh', w, h, scenes, quiet: byAgent() });
    if (!r.ok) { if (r.canceled) return ''; throw new Error(r.error); }
    return byAgent() ? `Đã xuất ${list.length} cảnh vào ${r.filePath}` : `Đã xuất ${list.length} cảnh`;
  } }]);

  root.FrameLabSlides = { P, sceneList, pageOn, noteFor };
})(window);
