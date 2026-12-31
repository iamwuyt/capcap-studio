/* FrameLab Studio - Việc với cả dự án: nối lại tệp thiếu, đóng gói thành một tệp, xem và khôi phục các bản trước */
(function (root) {
  const esc = root.FrameLabHtml.escapeHtml;
  const $ = (id) => document.getElementById(id);
  let C = null;
  let left = [];      // tệp vẫn thiếu sau khi đã tự tìm
  let waiting = 0;
  let turn = 0;

  const data = () => ({ project: C.state.project, clips: C.state.clips, mediaLibrary: C.state.mediaLibrary });
  const remap = (v, map) => (typeof v === 'string' ? (Object.hasOwn(map, v) ? map[v] : v) : Array.isArray(v) ? v.map((x) => remap(x, map))
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'text' ? x : remap(x, map)])) : v);

  // ===== TỆP THIẾU =====
  function apply(map) {
    const s = C.state;
    const n = Object.keys(map).length;
    if (!n) return 0;
    s.clips = remap(s.clips, map);
    (s.project.variants || []).forEach((v) => { v.clips = remap(v.clips, map); });
    // Hoàn tác về trước đó cũng phải thấy tệp ở chỗ mới
    for (const k of ['history', 'future']) s[k] = s[k].map((x) => JSON.stringify(remap(JSON.parse(x), map)));
    if (C.history()) C.history().rewrite((clips) => remap(clips, map));
    const back = s.mediaLibrary.filter((m) => Object.hasOwn(map, m.filePath));
    back.forEach((m) => { m.filePath = map[m.filePath]; m.proxyPath = ''; });
    C.revive(back);
    return n;
  }
  async function find(ask) {
    const at = ++turn;
    const res = await C.api.kit.relink(data(), C.state.currentProjectFilePath || '', ask).catch(() => null);
    if (!res || !res.ok || at !== turn) return res && res.error && C.toast(res.error);
    const n = apply(res.map);
    const was = left.length;
    left = res.left;
    if (n) C.toast(`Đã nối lại ${n} tệp${left.length ? `, còn thiếu ${left.length}` : ''}`);
    else if (left.length && (ask || !was)) C.toast(ask ? 'Không có tệp nào khớp trong thư mục này' : `Thiếu ${left.length} tệp`);
    if (n || was !== left.length || ask) C.refresh();
    return n;
  }
  // Tự tìm sau khi mở dự án hoặc khi một tệp vừa báo mất
  function check() { clearTimeout(waiting); waiting = setTimeout(() => find(false), 250); }
  const bar = () => (left.length ? `<button type="button" class="missing-bar" data-relink title="${esc(left.map((p) => p.split(/[\\/]/).pop()).slice(0, 20).join('\n'))}"><span>Thiếu ${left.length} tệp</span><b>Chọn thư mục</b></button>` : '');

  // ===== HỘP NHỎ DÙNG CHUNG =====
  function box(title, html) { $('kitTitle').textContent = title; $('kitBody').innerHTML = html; C.openModal('kitModal'); }
  const TITLES = { pack: 'Đóng gói dự án', open: 'Mở dự án đóng gói' };
  let packing = false;
  function progress(p) {
    // Kết quả đóng gói có thể tới trước báo tiến độ cuối, lúc đó hộp đã sang phần xong
    if (p.kind === 'pack' && !packing && !p.end) return;
    if (p.end) return $('kitJob') && C.closeModal('kitModal');
    if (!$('kitJob')) {
      box(TITLES[p.kind], '<div class="tool-job" id="kitJob"><div><span></span><b></b><button type="button" class="btn-secondary">Dừng</button></div><p><i></i></p></div>');
      $('kitJob').querySelector('button').addEventListener('click', () => C.api.kit.cancel());
    }
    const el = $('kitJob');
    el.querySelector('span').textContent = p.kind === 'pack' ? 'Đang đóng gói' : 'Đang mở';
    el.querySelector('b').textContent = `${p.percent}%`;
    el.querySelector('i').style.width = `${p.percent}%`;
  }
  async function pack() {
    if (!C.state.clips.length && !C.state.mediaLibrary.length) return C.toast('Dự án chưa có gì');
    await C.save();
    packing = true;
    const r = await C.api.kit.pack(JSON.parse(JSON.stringify({ ...data(), coverDataUrl: C.cover() }))).catch((err) => ({ ok: false, error: err.message }));
    packing = false;
    if ($('kitJob')) C.closeModal('kitModal');
    if (r.canceled) return;
    if (!r.ok) return C.toast(r.stopped ? 'Đã dừng' : r.error);
    box(TITLES.pack, `<div class="kit-done"><div><b>${esc(r.filePath.split(/[\\/]/).pop())}</b><span>${C.size(r.size)} · ${r.files} tệp${r.gone ? ` · thiếu ${r.gone} tệp` : ''}</span></div><button type="button" class="btn-primary">Mở thư mục</button></div>`);
    $('kitBody').querySelector('button').addEventListener('click', () => { C.api.openInExplorer(r.filePath); C.closeModal('kitModal'); });
  }

  // ===== CÁC BẢN TRƯỚC =====
  const when = (t) => { const d = new Date(t); const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); const two = (n) => String(n).padStart(2, '0'); return `${days === 0 ? 'Hôm nay' : days === 1 ? 'Hôm qua' : `${two(d.getDate())}/${two(d.getMonth() + 1)}`} ${two(d.getHours())}:${two(d.getMinutes())}`; };
  async function versions() {
    await C.save();
    const file = C.state.currentProjectFilePath;
    const list = file ? await C.api.kit.versions(file) : [];
    box('Các bản trước', list.length ? `<div class="kit-list">${list.map((v) => `<div class="kit-row">${/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v.cover) ? `<img src="${esc(v.cover)}" alt="" />` : '<i></i>'}<div><b>${when(v.at)}</b><span>${v.clips} clip · ${C.clock(v.duration)}</span></div><button type="button" class="btn-secondary" data-version="${esc(v.id)}">Khôi phục</button></div>`).join('')}</div>` : '<div class="lib-empty">Chưa có bản nào</div>');
    $('kitBody').querySelectorAll('[data-version]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      await C.save();
      const r = await C.api.kit.restore(file, b.dataset.version);
      if (!r.ok) { b.disabled = false; return C.toast(r.error); }
      C.closeModal('kitModal');
      C.load(r.data, r.filePath);
      await C.save();
      C.toast('Đã khôi phục, bản vừa rồi vẫn còn trong danh sách');
    }));
  }

  root.FrameLabProjectTools = {
    init(c) { C = c; if (C.api && C.api.kit) C.api.kit.onProgress(progress); },
    check: () => C && C.api && C.api.kit && check(),
    reset: () => { left = []; turn += 1; },
    bar, find, pack, versions, missing: () => left.slice()
  };
})(window);
