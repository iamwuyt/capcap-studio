/* FrameLab Studio - Rút kinh nghiệm: so bản AI vừa dựng với bản người dùng đã sửa, ghi thành câu ngắn theo từng dạng video.
   Mọi AI dùng chung; mỗi lần dựng chỉ nạp bài học của đúng dạng đang làm nên ít tốn token */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabLearn = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const ALL = 'chung';
  const PER_FORM = 40;
  const r1 = (v) => Math.round(v * 10) / 10;
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const set = (v) => v !== undefined && v !== null && v !== '' && v !== 'none' && v !== false;
  const mid = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
  const kindOf = (c) => (c.type === 'text' ? (c.caption ? 'Phụ đề' : 'Chữ') : c.type === 'audio' ? (c.duration >= 10 ? 'Nhạc' : 'Âm thanh') : c.type === 'adjustment' ? 'Lớp hiệu ứng' : /^V1$/.test(c.track) ? 'Cảnh chính' : 'Hình chồng');
  // [khóa, tên, đơn vị, chênh tối thiểu]
  const NUM = [['fontSize', 'cỡ chữ', '', 2], ['yPos', 'độ cao', '%', 4], ['strokeWidth', 'viền', '', 1], ['letterSpacing', 'giãn chữ', '', 1], ['volumeDb', 'âm lượng', ' dB', 2], ['scale', 'cỡ hình', '%', 6], ['opacity', 'độ đậm', '%', 8], ['speed', 'tốc độ', 'x', 0.1], ['strength', 'độ mạnh', '%', 8], ['fadeIn', 'mờ vào', 's', 0.3], ['fadeOut', 'mờ ra', 's', 0.3], ['rotation', 'độ nghiêng', '°', 4]];
  const PICK = [['fontFamily', 'phông'], ['color', 'màu chữ'], ['bgColor', 'nền chữ'], ['strokeColor', 'màu viền'], ['captionAnim', 'kiểu chữ động'], ['effect', 'hiệu ứng'], ['transition', 'chuyển tiếp'], ['filterPreset', 'bộ lọc'], ['blendMode', 'hòa trộn']];

  // Clip AI vừa thêm hoặc sửa, giữ lại để so về sau
  function mark(before, after, old) {
    const was = new Map(before.map((c) => [c.id, JSON.stringify(c)]));
    const now = new Map(after.map((c) => [c.id, c]));
    const out = new Map();
    for (const [id] of old || []) if (now.has(id)) out.set(id, now.get(id));
    for (const c of after) if (was.get(c.id) !== JSON.stringify(c)) out.set(c.id, c);
    return new Map([...out].slice(-400).map(([id, c]) => [id, JSON.parse(JSON.stringify(c))]));
  }
  // Người dùng đã đổi gì so với bản AI để lại. nameOf(khóa, mã): tên dễ đọc của kiểu
  function diff(made, clips, nameOf = (_k, v) => v) {
    const now = new Map(clips.map((c) => [c.id, c]));
    const fresh = clips.filter((c) => !made.has(c.id));
    const got = new Map();
    const add = (key, a, b, kind, name, unit) => { const g = got.get(key) || { key, kind, name, unit, from: [], to: [] }; g.from.push(a); g.to.push(b); got.set(key, g); };
    const gone = {};
    const total = {};
    const [upper, dots] = [[], []];
    for (const [id, a] of made) {
      const kind = kindOf(a);
      total[kind] = (total[kind] || 0) + 1;
      const b = now.get(id);
      if (!b) {
        // Tách, thay tệp cho ra mã mới thì không tính là xóa
        const swapped = fresh.some((c) => c.track === a.track && c.start < a.start + a.duration && c.start + c.duration > a.start);
        if (!swapped) (gone[kind] = gone[kind] || []).push(a);
        continue;
      }
      for (const [k, name, unit, least] of NUM) { const [x, y] = [a[k], b[k]].map((v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : undefined)); if (x !== undefined && y !== undefined && Math.abs(x - y) >= least) add(`${kind}.${k}`, x, y, kind, name, unit); }
      for (const [k, name] of PICK) { const [x, y] = [a[k], b[k]]; if ((set(x) || set(y)) && String(x || '') !== String(y || '')) add(`${kind}.${k}`, set(x) ? nameOf(k, x) : '', set(y) ? nameOf(k, y) : '', kind, name, null); }
      if (Math.abs(a.duration - b.duration) >= 0.3 && Math.abs((a.speed || 1) - (b.speed || 1)) < 0.01 && ['Cảnh chính', 'Chữ', 'Nhạc'].includes(kind)) add(`${kind}.duration`, a.duration, b.duration, kind, 'độ dài', 's');
      if (a.type === 'text' && b.type === 'text' && a.text !== b.text) {
        if (plain(a.text) === plain(b.text)) { if (b.text === b.text.toUpperCase() && a.text !== a.text.toUpperCase()) upper.push(kind); else if (/[.,]$/.test(a.text.trim()) && !/[.,]$/.test(b.text.trim())) dots.push(kind); }
      }
    }
    const out = [];
    for (const g of got.values()) {
      if (g.unit === null) {
        const count = {};
        g.to.forEach((v) => { count[v] = (count[v] || 0) + 1; });
        const [to] = Object.entries(count).sort((x, y) => y[1] - x[1])[0];
        const from = g.from[g.to.indexOf(to)];
        out.push({ key: g.key, text: to ? `${g.kind}: ${g.name} đổi ${from ? `từ ${from} ` : ''}thành ${to}` : `${g.kind}: bỏ ${g.name} ${from}` });
      } else out.push({ key: g.key, a: mid(g.from), b: mid(g.to), kind: g.kind, name: g.name, unit: g.unit });
    }
    for (const [kind, l] of Object.entries(gone)) out.push({ key: `${kind}.xoa`, text: `${kind}: ${l.length === total[kind] ? 'xóa hết' : `xóa ${l.length}/${total[kind]}`} phần AI thêm${kind === 'Nhạc' || kind === 'Âm thanh' || kind === 'Hình chồng' ? ` (${[...new Set(l.map((c) => String(c.name || '').slice(0, 24)))].slice(0, 2).join(', ')})` : ''}` });
    if (upper.length) out.push({ key: `${upper[0]}.hoa`, text: `${upper[0]}: viết hoa toàn bộ` });
    if (dots.length) out.push({ key: `${dots[0]}.cham`, text: `${dots[0]}: bỏ dấu chấm, phẩy cuối câu` });
    return out;
  }
  const words = (x) => `${x.kind}: ${x.name} ${r1(x.a)}${x.unit} sửa thành ${r1(x.b)}${x.unit}`;
  // Gộp vào sổ: cùng một điều thì tăng số lần, lấy giá trị mới nặng hơn
  function merge(list, form, found, who = '', at = Date.now()) {
    const out = list.map((x) => ({ ...x }));
    for (const f of found) {
      const old = out.find((x) => x.form === form && x.key === f.key);
      const row = old || { id: `bh${at.toString(36)}${Math.random().toString(36).slice(2, 6)}`, form, key: f.key, n: 0 };
      if (f.text === undefined) { const w = old && Number.isFinite(old.b) ? 0.6 : 1; Object.assign(row, { a: f.a, b: (old && Number.isFinite(old.b) ? old.b * (1 - w) : 0) + f.b * w, kind: f.kind, name: f.name, unit: f.unit }); row.text = words(row); } else row.text = f.text;
      Object.assign(row, { n: row.n + 1, at, who: who || row.who || '' });
      if (!old) out.push(row);
    }
    return trim(out);
  }
  const score = (x, now = Date.now()) => (x.own ? 3 : 0) + Math.min(6, x.n) - Math.min(4, (now - x.at) / (30 * 864e5));
  function trim(list) {
    const by = {};
    list.forEach((x) => (by[x.form] = by[x.form] || []).push(x));
    const keep = new Set(Object.values(by).flatMap((l) => l.sort((a, b) => score(b) - score(a)).slice(0, PER_FORM)));
    return list.filter((x) => keep.has(x));
  }
  // Điều AI tự ghi khi người dùng góp ý trong đoạn chat
  function note(list, form, text, who = '', at = Date.now()) {
    const t = String(text || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    if (t.length < 6) throw new Error('Ghi chú quá ngắn');
    if (/https?:|(?:api|secret).?key|token|mật khẩu|password/i.test(t)) throw new Error('Ghi chú chỉ nói về cách dựng, không chứa liên kết hay khóa');
    const ws = (s) => new Set(plain(s).split(' '));
    const mine = ws(t);
    const old = list.find((x) => x.own && x.form === form && (() => { const o = ws(x.text); const same = [...mine].filter((w) => o.has(w)).length; return same / Math.max(mine.size, o.size) > 0.75; })());
    if (old) return list.map((x) => (x === old ? { ...x, text: t, n: x.n + 1, at, who } : x));
    return trim([...list, { id: `bh${at.toString(36)}${Math.random().toString(36).slice(2, 6)}`, form, key: '', own: true, text: t, n: 1, at, who }]);
  }
  // Bản gọn đưa cho AI: đúng dạng trước, thêm vài điều chung
  function pick(list, form, most = 12) {
    const top = (f, n) => list.filter((x) => x.form === f).sort((a, b) => score(b) - score(a)).slice(0, n);
    const a = form && form !== ALL ? top(form, most - 4) : [];
    const has = new Set(a.map((x) => x.key).filter(Boolean));
    return [...a, ...top(ALL, most - a.length).filter((x) => !x.key || !has.has(x.key))].map((x) => `${x.text}${x.n > 1 ? ` (${x.n} lần)` : ''}`);
  }
  return { ALL, mark, diff, merge, note, pick, trim, kindOf };
});
