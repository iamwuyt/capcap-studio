/* FrameLab Studio - Kho tài nguyên cho Agent: một danh mục chung cho mọi nguồn, tìm bằng tiếng Việt, tự tải về khi dùng */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabBridgeAssets = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9\u3000-\u9fff]+/g, ' ').trim();
  const KINDS = {
    media: 'Tệp trong dự án', music: 'Nhạc', sfx: 'Hiệu ứng âm thanh', sticker: 'Nhãn dán', font: 'Phông chữ', motion: 'Motion graphics dạng video', text_motion: 'Mẫu chữ chuyển động',
    text_effect: 'Hiệu ứng chữ', effect: 'Hiệu ứng video', transition: 'Chuyển tiếp', filter: 'Bộ lọc màu', overlay: 'Lớp phủ', bg: 'Nền', photo: 'Ảnh Pixabay', video: 'Video Pixabay'
  };
  const SHARED = { audio: 'music', sfx: 'sfx', motion: 'motion', effect: 'effect', transition: 'transition', filter: 'filter', sticker: 'sticker', meme: 'sticker', overlay: 'overlay', bg: 'bg' };
  // Từ hay dùng khi dựng video, quy về từ có trong tên tài nguyên
  const MORE = { vui: 'happy fun upbeat', buon: 'sad emotional', nhe: 'soft calm light', manh: 'epic power hard', 'sang trong': 'luxury elegant', tet: 'xuan lunar festive', giang: 'christmas', click: 'chuot go', whoosh: 'vut luot', ding: 'chuong bell', pop: 'bup', sao: 'star', mui: 'arrow', lua: 'fire', phao: 'firework confetti', tim: 'heart', like: 'thumb', camera: 'shutter chup', dem: 'countdown count', thang: 'win success', thua: 'fail lose' };

  const FILLER = new Set(['tieng', 'nhac', 'am', 'thanh', 'hieu', 'ung', 'chu', 'kieu', 'cai', 'mot', 'icon', 'sticker', 'nhan', 'dan', 'phong', 'font', 'sound', 'music', 'nen']);
  const PHRASES = [['sang trong', 'quang cao,cam hung'], ['cong nghe', 'cong nghe,dien tu'], ['hoanh trang', 'hung trang'], ['nhe nhang', 'thu gian'], ['soi dong', 'dien tu,vui tuoi'], ['cam dong', 'lang man,cam hung'], ['hai', 'hai huoc'], ['so hai', 'kinh di'], ['gay can', 'kich tinh'], ['ban hang', 'ban hang,quang cao']];

  function rank(rows, query, opt = {}) {
    const q = plain(query);
    let words = q.split(' ').filter(Boolean);
    // Từ chỉ loại ("tiếng", "nhạc") không giúp tìm khi đã có từ khác
    const main = words.filter((w) => !FILLER.has(w));
    if (main.length) words = main;
    const mood = PHRASES.filter(([k]) => ` ${q} `.includes(` ${k} `)).flatMap(([, v]) => v.split(','));
    // Gõ có dấu thì từ đúng dấu xếp trên từ chỉ giống khi bỏ dấu
    const marked = String(query).normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && plain(w) !== w);
    const near = Number(opt.duration) || 0;
    const out = [];
    for (const r of rows) {
      if (opt.minDuration && !(r.duration >= opt.minDuration)) continue;
      if (opt.maxDuration && !(r.duration <= opt.maxDuration)) continue;
      if (!r.p) { r.p = plain(r.name); r.w = ` ${r.p} `; r.g = ` ${plain(`${r.group || ''} ${r.tags || ''}`)} `; }
      let score = 0;
      if (words.length) {
        if (r.p === q) score = 200;
        else {
          let hit = 0;
          for (const w of words) {
            let s = 0;
            if (r.w.includes(` ${w} `)) s = 10; else if (r.w.includes(` ${w}`)) s = 6; else if (r.g.includes(` ${w} `)) s = 5; else if (w.length > 2 && r.g.includes(` ${w}`)) s = 3;
            if (!s) { const alt = opt.alias && opt.alias(w); if (alt && alt.some((x) => r.w.includes(` ${x}`) || r.g.includes(` ${x}`))) s = 4; }
            if (s) hit += 1;
            score += s;
          }
          const theme = mood.some((m) => r.g.includes(` ${m} `) || r.w.includes(` ${m} `));
          if (!hit && !theme) continue;
          if (theme) { score += 9; hit = Math.max(hit, words.length); }
          if (marked.length) { r.v = r.v || ` ${`${r.name} ${r.group || ''}`.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).join(' ')} `; const same = marked.filter((w) => r.v.includes(` ${w} `)).length; if (same < marked.length) score *= 0.35 + (0.65 * same) / marked.length; }
          score = (score * hit) / words.length + (r.w.includes(` ${q} `) ? 12 : 0) - Math.min(4, r.p.length / 20);
        }
      }
      if (r.ready) score += 0.5;
      if (r.fav) score += 2;
      if (near && r.duration) score -= Math.min(4, Math.abs(r.duration - near) / Math.max(near, 1));
      out.push([score, r]);
    }
    return out.sort((a, b) => b[0] - a[0]).map(([, r]) => r);
  }

  function create(c) {
    const { state, api, Catalog, LibraryPanel, Fonts, Motion } = c;
    const synonyms = { ...(LibraryPanel && LibraryPanel.VI) };
    Object.entries(MORE).forEach(([k, v]) => { synonyms[k] = `${synonyms[k] ? `${synonyms[k]} ` : ''}${v}`; });
    const alias = (w) => synonyms[w] && synonyms[w].split(' ');
    let fixed = null;
    let shared = { from: null, rows: [] };
    let sharedAt = 0;
    const online = new Map();

    function builtin() {
      if (fixed) return fixed;
      const lib = (list, kind) => (list || []).map((x) => ({ id: x.id, kind, name: x.name, group: x.cat, tags: `${x.tags || ''} ${x.by || ''}`, duration: x.duration || 0, item: x, src: LibraryPanel.isKho(x) ? 'kho' : 'app' }));
      const look = (list, kind) => (list || []).filter((x) => x.id !== 'none').map((x) => ({ id: x.id, kind, name: x.name, group: x.group || 'Cơ bản', preset: true, src: 'app', ready: true }));
      const L = LibraryPanel ? LibraryPanel.LISTS : {};
      fixed = [
        ...lib(L.music, 'music'), ...lib(L.sfx, 'sfx'), ...lib(L.sticker, 'sticker'), ...lib(L.animated, 'sticker').map((x) => ({ ...x, tags: `${x.tags} động animated`, moving: true })),
        ...look(Catalog.VIDEO_EFFECTS, 'effect'), ...look(Catalog.VIDEO_TRANSITIONS, 'transition'), ...look(Catalog.COLOR_FILTERS, 'filter'), ...look(Catalog.TEXT_EFFECTS, 'text_effect'),
        ...(Motion ? Motion.TEMPLATES.map((t) => ({ id: t.id, kind: 'text_motion', name: t.name, group: Motion.groupOf(t), preset: true, src: 'app', ready: true })) : [])
      ];
      return fixed;
    }
    function rows() {
      if (shared.from !== state.sharedAssets) {
        shared = { from: state.sharedAssets, rows: (state.sharedAssets || []).filter((a) => SHARED[a.category]).map((a) => ({ id: `kho:${a.category}/${a.folder ? `${a.folder.split(' · ').join('/')}/` : ''}${a.name}`.normalize('NFC'), kind: SHARED[a.category], name: a.name.normalize('NFC').replace(/\.[^.]+$/, ''), group: ['Kho chung', a.folder].filter(Boolean).join(' '), type: a.type, filePath: a.filePath, src: 'kho chung', ready: true, fav: true })) };
      }
      const media = (state.mediaLibrary || []).map((m) => ({ id: m.id, kind: 'media', name: m.name, group: { video: 'video', image: 'ảnh', audio: 'âm thanh' }[m.type] || '', duration: m.type === 'image' ? 0 : m.duration, media: m, src: 'dự án', ready: true }));
      const fonts = Fonts ? Fonts.shown().map((f) => ({ id: f.id, kind: 'font', name: f.name, group: f.cat, far: f.remote, src: f.remote ? 'kho riêng' : f.face ? 'kho chung' : 'app', ready: !f.remote })) : [];
      const mo = c.motions ? c.motions() : { local: [], remote: [] };
      const motion = [...mo.local.map((m) => ({ id: `motion:${m.id}`, kind: 'motion', name: m.name, group: 'Kho chung', duration: m.duration, motion: m, src: 'kho chung', ready: true })),
        ...mo.remote.filter((m) => !mo.local.some((x) => x.id === m.id)).map((m) => ({ id: `motion:${m.id}`, kind: 'motion', name: m.name, group: 'Kho GitHub', duration: m.duration, far: m.id, src: 'kho riêng' }))];
      const far = (c.pics ? c.pics() : []).map((x) => ({ id: x.id, kind: 'sticker', name: x.name, group: x.cat, type: x.type, pic: x.id.slice(4), src: 'kho riêng' }));
      // Bài trong kho riêng chưa có trên máy; tải rồi thì đã nằm ở Kho chung
      const mine = LibraryPanel && LibraryPanel.mine ? LibraryPanel.mine.items : [];
      const songs = (globalThis.FrameLabSharedAssets ? globalThis.FrameLabSharedAssets.farSongs(mine, state.sharedAssets) : mine).map((x) => ({ id: x.id, kind: 'music', name: x.name, group: `Kho chung ${x.by}`, duration: x.duration || 0, song: x, src: 'kho riêng', fav: true }));
      return [...media, ...shared.rows, ...songs, ...far, ...motion, ...fonts, ...builtin(), ...online.values()];
    }
    // Tệp vừa bỏ vào thư mục Kho chung cũng phải tìm được, không cần mở tab
    async function refresh(force) {
      if (!c.refreshShared || (!force && Date.now() - sharedAt < 4000)) return;
      sharedAt = Date.now();
      await c.refreshShared().catch(() => {});
    }

    const kindsOf = (kind) => (!kind || kind === 'all' ? null : (Array.isArray(kind) ? kind : [kind]).map((k) => ({ audio: 'music', sound: 'sfx', animated: 'sticker', lut: 'filter', caption: 'text_effect' }[k] || k)));
    const listOf = (kind) => { const ks = kindsOf(kind); return ks ? rows().filter((r) => ks.includes(r.kind)) : rows(); };
    function pick(query, kind, opt = {}) {
      const raw = String(query === undefined || query === null ? '' : query).normalize('NFC').trim();
      if (!raw) return null;
      const list = listOf(kind);
      return list.find((r) => r.id === raw) || rank(list, raw, { ...opt, alias })[Math.max(0, (Number(opt.pick) || 1) - 1)] || null;
    }
    const show = (r) => ({ id: r.id, kind: r.kind, name: r.name, group: r.group || undefined, duration: r.duration ? Math.round(r.duration * 10) / 10 : undefined, from: r.src, size: r.size, download: r.ready || r.src === 'app' ? undefined : true });

    async function search(act) {
      const ks = kindsOf(act.kind);
      const limit = Math.max(1, Math.min(200, Number(act.limit) || 20));
      if (act.online || (ks && ks.some((k) => ['photo', 'video'].includes(k)))) {
        const k = ks ? ks[0] : 'photo';
        const q = { q: String(act.query || ''), page: Number(act.page) || 1 };
        const res = await (k === 'music' ? api.searchFreeAudio({ ...q, kind: 'music' }) : k === 'sfx' ? api.searchOnline({ ...q, source: 'freesound' }) : api.searchOnline({ ...q, source: 'pixabay', kind: k, ratio: String(act.ratio || '') })).catch((err) => ({ ok: false, error: err.message }));
        if (!res || !res.ok) return { error: res && res.needKey ? `Chưa gắn key ${k === 'sfx' ? 'Freesound' : 'Pixabay'} trong Cài đặt cấu hình` : (res && res.error) || 'Không tìm được trên mạng, kiểm tra mạng' };
        const list = res.items.slice(0, limit).map((x) => ({ id: `mang:${x.id}`, kind: k, name: x.title || x.id, group: x.creator || '', duration: x.duration || 0, size: x.width && x.height ? `${x.width}x${x.height}` : undefined, online: x, src: 'mạng' }));
        list.forEach((r) => online.set(r.id, r));
        return { items: list.map(show), total: list.length };
      }
      await refresh();
      const found = rank(listOf(act.kind), act.query, { ...act, alias });
      const at = Math.max(0, Number(act.offset) || 0);
      const out = { items: found.slice(at, at + limit).map(show), total: found.length };
      if (!found.length) out.groups = [...new Set(listOf(act.kind).map((r) => r.group).filter(Boolean))].slice(0, 60);
      return out;
    }

    // Có mặt trên máy và trong kho phương tiện của dự án
    const jobs = new Map();
    function fetch(r) {
      if (r.kind === 'media') return Promise.resolve(r.media);
      if (!jobs.has(r.id)) jobs.set(r.id, load(r).finally(() => jobs.delete(r.id)));
      return jobs.get(r.id);
    }
    const must = (res, why) => { if (!res || !res.ok) throw new Error((res && res.error) || why); return res; };
    async function load(r) {
      const add = (raw) => { const [m] = c.addMediaItems([raw]); if (!m) throw new Error(`Không thêm được "${r.name}"`); return m; };
      if (r.online) {
        const o = r.online;
        const res = must(await (r.kind === 'music' ? api.downloadFreeAudio(o) : api.downloadOnline(o)), 'Không tải được tệp này');
        const m = add({ name: r.name, filePath: res.filePath, probe: res.probe, type: r.kind === 'photo' ? 'image' : r.kind === 'video' ? 'video' : 'audio' });
        if (o.needCredit || r.kind === 'photo' || r.kind === 'video') m.credit = o.credit || `${o.creator} · Pixabay`;
        return m;
      }
      if (r.kind === 'motion') {
        let m = r.motion;
        if (!m && r.far) { const res = must(await api.privateKho.motion(r.far), 'Không tải được từ kho riêng'); c.setMotions(res.items); m = res.items.find((x) => x.id === r.far); }
        if (m) return add({ name: m.name, filePath: m.missing ? m.preview : m.src, proxyPath: m.preview, type: 'video', duration: m.duration, probe: { width: m.width, height: m.height, duration: m.duration, hasVideo: true, hasAudio: m.hasAudio && !m.missing } });
      }
      if (r.song) { const res = must(await api.music.get(r.song.rel), 'Không tải được từ kho riêng'); refresh(true); return add({ name: r.name, filePath: res.filePath, type: 'audio', probe: res.probe, duration: r.duration }); }
      if (r.pic) { const res = must(await api.privateKho.pic(r.pic), 'Không tải được từ kho riêng'); return add({ name: r.name, filePath: res.filePath, type: res.type, probe: res.probe, duration: res.type === 'video' ? res.probe.duration : 3 }); }
      if (r.filePath) {
        const probe = r.type === 'image' ? null : await api.probeMedia(r.filePath).catch(() => null);
        if (r.type !== 'image' && !probe) throw new Error(`Không đọc được "${r.name}"`);
        const m = add({ name: r.name, filePath: r.filePath, type: r.type, probe });
        if (probe) m.hasAlpha = Boolean(probe.hasAlpha);
        return m;
      }
      if (r.item) {
        const res = must(await (r.src === 'kho' ? api.getKhoAsset(r.item.file) : api.importLibraryAsset(r.item.file)), `Không tải được "${r.name}", kiểm tra mạng`);
        const moving = /\.webm$/.test(r.item.file);
        const still = r.kind === 'sticker' && !moving;
        return add({ name: r.name, filePath: res.filePath, probe: res.probe, type: r.kind === 'sticker' ? (moving ? 'video' : 'image') : 'audio', duration: still ? 3 : r.item.duration });
      }
      throw new Error(`"${r.name}" không phải tệp để đặt lên timeline`);
    }
    async function font(r) {
      if (r.far) { const res = must(await api.privateKho.font(r.far), 'Không tải được phông từ kho riêng'); Fonts.setMine(res.fonts); }
      await Fonts.load(r.id);
      return r.id;
    }
    async function lut(r) {
      if (!state.lutCache.has(r.filePath)) { const res = must(await api.readLut(r.filePath), 'Không đọc được tệp màu'); state.lutCache.set(r.filePath, c.parseLut(res.content)); }
      return { lutPath: r.filePath, lutName: r.name };
    }

    // Danh mục dạng chữ cho Agent đọc thẳng từ thư mục cầu nối: mỗi dòng một mục
    function text() {
      const by = {};
      rows().forEach((r) => { if (r.kind !== 'media' && !r.online) (by[r.kind] = by[r.kind] || []).push([r.id, r.name, r.group || '', r.duration ? `${Math.round(r.duration * 10) / 10}s` : ''].join(' | ')); });
      return Object.fromEntries(Object.entries(by).map(([k, l]) => [k, `# ${KINDS[k]}: ${l.length} mục. Mã | Tên | Nhóm | Thời lượng\n${l.join('\n')}\n`]));
    }
    const near = (q, kind) => rank(listOf(kind), q, { alias }).slice(0, 5).map((r) => `${r.name} (${r.id})`);
    async function file(fp) {
      const p = await api.bridgeProbeFile(fp);
      if (!p || !p.ok) throw new Error(`Không tìm thấy tệp: ${fp}`);
      return c.addMediaItems([p])[0];
    }
    return { search, pick, near, fetch, file, font, lut, refresh, text, rows };
  }
  return { create, rank, plain, KINDS };
});
