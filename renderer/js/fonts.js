/* FrameLab Studio - Nạp phông: có sẵn, tải từ kho GitHub, hoặc do người dùng thêm vào */
(function (root) {
  const CaptionAss = root.FrameLabCaptionAss;
  const Catalog = root.FrameLabCatalog;
  const FontCatalog = root.FrameLabFontCatalog;
  const MINE = 'Kho chung';
  const api = () => root.framelabAPI || null;

  FontCatalog.FONTS.forEach((f) => { if (!CaptionAss.FONTS[f.name]) CaptionAss.FONTS[f.name] = f; });
  const own = Catalog.VIETNAMESE_FONTS.map((f) => ({ id: f.id, name: f.name, cat: 'Có sẵn', family: f.family }));
  const more = FontCatalog.FONTS.map((f) => ({ id: f.name, name: f.name, cat: f.cat, row: f.row }));
  let mine = [];
  let remote = [];

  function setMine(list) {
    mine.forEach((m) => delete CaptionAss.FONTS[m.id]);
    mine = (list || []).filter((f) => !own.some((o) => o.id === f.name) && !more.some((o) => o.id === f.name)).map((f) => {
      CaptionAss.FONTS[f.name] = { face: f.face, ratio: f.ratio, mine: true, path: f.path };
      return { id: f.name, name: f.name, cat: MINE, face: f.face };
    });
  }
  // Phông trong kho riêng chưa tải về máy: hiện trong danh sách nhưng chưa dùng được
  const setRemote = (list) => { remote = list || []; };
  const waiting = () => remote.filter((f) => !mine.some((m) => m.face === f.face) && !CaptionAss.FONTS[f.name]).map((f) => ({ id: f.name, name: f.name, cat: MINE, remote: f.face }));
  const all = () => [...mine, ...own, ...more];
  const shown = () => [...mine, ...waiting(), ...own, ...more];
  const cats = () => [...(mine.length || remote.length ? [MINE] : []), 'Có sẵn', ...FontCatalog.CATS];

  const fileUrl = (p) => `file:///${encodeURI(String(p).replace(/\\/g, '/').replace(/^\/+/, '')).replace(/[?#']/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`;
  const jobs = new Map();
  const ready = new Set();
  // Mỗi phông chỉ nạp một lần; hỏng thì lần sau thử lại
  function load(id) {
    const f = CaptionAss.fontInfo(id);
    if (!jobs.has(f.face)) {
      const run = (async () => {
        if (f.them || f.kho || f.mine) {
          if (f.kho && !f.path) {
            const res = await (api() ? api().getKhoAsset(f.kho) : Promise.resolve({ ok: false }));
            if (!res || !res.ok) throw new Error(`Chưa tải được phông ${id}`);
            f.path = res.filePath;
          }
          const face = new FontFace(f.face, `url('${f.them ? `../assets/fonts-them/${f.them}` : fileUrl(f.path)}')`);
          await face.load().catch(() => { throw new Error(`Không mở được phông ${id}`); });
          document.fonts.add(face);
        } else await document.fonts.load(`42px '${f.face}'`, 'Aắệ');
        ready.add(f.face);
      })();
      jobs.set(f.face, run);
      run.catch(() => jobs.delete(f.face));
    }
    return jobs.get(f.face);
  }
  const isReady = (id) => ready.has(CaptionAss.fontInfo(id).face);
  const loadAll = (ids) => Promise.all([...new Set(ids)].map(load));
  // Phông ngoài gói gốc mà bộ xuất cần biết
  const forExport = (ids) => [...new Set(ids)].map((id) => [id, CaptionAss.FONTS[id]]).filter(([, f]) => f && (f.them || f.kho || f.mine)).map(([name, f]) => ({ name, face: f.face, ratio: f.ratio, them: f.them || '', path: f.path || '' }));

  root.FrameLabFonts = { MINE, all, shown, cats, setMine, setRemote, load, loadAll, isReady, forExport, options: () => cats().map((c) => [c, all().filter((f) => f.cat === c)]) };
})(typeof self !== 'undefined' ? self : this);
