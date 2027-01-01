// Kiểm phần xếp lại thư mục dữ liệu: không mất tệp, sửa đúng đường dẫn cũ, không đụng thư mục lạ
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Home = require('../electron/data-home');

// Đổi thư mục dữ liệu CapCap sang FrameLab
function renameHome() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'Đổi tên #1 '));
  const [was, now] = [path.join(top, 'CapCap'), path.join(top, 'FrameLab')];
  const put = (f, t = 'x') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
  const url = (p) => `file:///${encodeURI(p.replace(/\\/g, '/').replace(/^\//, '')).replace(/#/g, '%23')}`;
  const clip = path.join(was, 'Tai-nguyen', 'Tai-ve', 'a b.mp4');
  try {
    // Máy mới: không có gì để đổi, không tạo lối tắt
    assert.deepStrictEqual(Home.adopt(was, now), { dir: now, live: false, renamed: false, linked: false });
    assert(!fs.existsSync(was) && !fs.existsSync(now));
    put(clip); put(path.join(was, 'Du-an', 'Cu', 'project.capcap'), '{}');
    // Đang có tệp bị mở: dùng tiếp chỗ cũ, không mất gì, lần sau thử lại
    const locked = { ...fs, renameSync() { throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); } };
    assert.deepStrictEqual(Home.adopt(was, now, locked), { dir: was, live: false, renamed: false, linked: false });
    assert(fs.existsSync(clip) && !fs.existsSync(now));
    assert.strictEqual(Home.fixer(was, [[was, now]])(clip), clip, 'Chưa đổi tên thì đường dẫn giữ nguyên');
    // Chỗ mới đã có đồ của ai đó: để yên cả hai
    put(path.join(now, 'la.txt'), 'cua ai');
    assert.strictEqual(Home.adopt(was, now).dir, was);
    assert(fs.existsSync(clip) && fs.readFileSync(path.join(now, 'la.txt'), 'utf8') === 'cua ai');
    fs.rmSync(path.join(now, 'la.txt'));
    // Chỗ mới chỉ là thư mục rỗng: đổi được
    assert.deepStrictEqual(Home.adopt(was, now), { dir: now, live: true, renamed: true, linked: true });
    assert(fs.lstatSync(was).isSymbolicLink() && fs.existsSync(clip) && fs.existsSync(path.join(now, 'Du-an', 'Cu', 'project.capcap')), 'Đường dẫn cũ vẫn phải mở được');
    fs.writeFileSync(path.join(was, 'gemini.txt'), 'qua chỗ cũ');
    assert(fs.existsSync(path.join(now, 'gemini.txt')), 'Agent ghi vào chỗ cũ thì app phải thấy');
    assert.deepStrictEqual(Home.adopt(was, now), { dir: now, live: true, renamed: false, linked: true }, 'Lần mở sau không làm gì thêm');
    // Đường dẫn cũ trong dự án và cài đặt
    const fix = Home.fixer(now, [[was, now]]);
    const real = path.join(now, 'Tai-nguyen', 'Tai-ve', 'a b.mp4');
    assert.deepStrictEqual(fix({ a: [clip], b: was, c: path.join(was, 'da-mat.mp4'), d: path.join(top, 'CapCap2', 'x'), e: url(clip) }), { a: [real], b: now, c: path.join(now, 'da-mat.mp4'), d: path.join(top, 'CapCap2', 'x'), e: url(real) });
    assert.strictEqual(fix(path.join(was, '_library', 'online', 'a b.mp4')), real, 'Chỗ cũ của cả hai lần đổi');
    assert.deepStrictEqual(Home.rebase({ settings: { draftDir: was, exportDir: path.join(top, 'Khac') } }, was, now), { settings: { draftDir: now, exportDir: path.join(top, 'Khac') } }, 'Thư mục tự chọn phải giữ nguyên');
    assert.deepStrictEqual(Home.rebase(['D:\\CapCap\\Video-xuat', 'd:/capcap', 'D:\\CapCapX'], 'D:\\CapCap', 'D:\\FrameLab'), ['D:\\FrameLab\\Video-xuat', 'D:\\FrameLab', 'D:\\CapCapX']);
    // Ổ không hỗ trợ lối tắt: vẫn đổi được, chỉ báo là chưa nối
    fs.unlinkSync(was); fs.renameSync(now, was);
    const r = Home.adopt(was, now, { ...fs, symlinkSync() { throw new Error('EPERM'); } });
    assert(r.renamed && !r.linked && fs.existsSync(real) && !fs.existsSync(was));
    // Tệp dự án: ưu tiên tên mới, tên cũ vẫn nhận
    const p = path.join(now, 'Du-an', 'Cu');
    assert(Home.isProject(p) && Home.projectFile(p).endsWith('project.capcap') && !Home.isProject(now) && Home.projectFile(now).endsWith('project.framelab'));
    put(path.join(p, 'project.framelab'), '{}');
    assert(Home.projectFile(p).endsWith('project.framelab'));
  } finally { fs.rmSync(top, { recursive: true, force: true }); }
  console.log('  OK doi thu muc CapCap sang FrameLab: loi tat cho cu, bi khoa thi dung tiep, khong ghi de, du an .capcap van nhan');
}

module.exports = async function run() {
  renameHome();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'Nhà FrameLab #1 '));
  const put = (rel, text = rel) => { const f = path.join(base, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
  const has = (rel) => fs.existsSync(path.join(base, ...rel.split('/')));
  try {
    const old = { nhac: put('_library/nhac.mp3'), px: put('_library/online/px_1.jpg'), ct: put('_library/cong-cu/a b.webm'), mr: put('_library/mo-rong/canh.mp4'), giong: put('_media_cache/doc.wav'), kho: put('_shared_assets/meme/Mèo/cười #1.webp') };
    const out = path.join(os.tmpdir(), 'ngoai.mp4');
    const project = { project: { name: '1227_1208', path: path.join(base, 'DuAn_x') }, coverDataUrl: `data:image/png;base64,${'A'.repeat(5000)}`, clips: Object.values(old).map((filePath, i) => ({ id: `c${i}`, filePath })).concat({ id: 'n', filePath: out }, { id: 'mat', filePath: path.join(base, '_library', 'da-mat.mp3') }, { id: 'u', url: `file:///${old.kho.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace('%3A', ':')}`, text: '_library là chữ thường' }) };
    put('1227_1208/project.framelab', JSON.stringify(project));
    put('_trash/cu_1700000000000/project.capcap', JSON.stringify({ project: {}, clips: [{ filePath: old.px }] }));
    put('hong/project.framelab', '{ hỏng');
    put('Microsoft/Windows/PowerShell/cache', 'x');
    fs.mkdirSync(path.join(base, 'product'));
    put('connect-bridge/state.json'); put('Video-xuat/v.mp4');
    const mark = new Date(1.7e12);
    fs.utimesSync(path.join(base, '1227_1208', 'project.framelab'), mark, mark);

    const log = Home.tidy(base);
    assert(log.projects === 2 && !log.left.length, JSON.stringify(log));
    assert.deepStrictEqual(fs.readdirSync(base).sort(), ['Du-an', 'He-thong', 'Kho-chung', 'Microsoft', 'Tai-nguyen', 'Video-xuat', 'connect-bridge', 'product'].sort());
    for (const f of ['Tai-nguyen/Thu-vien/nhac.mp3', 'Tai-nguyen/Tai-ve/px_1.jpg', 'Tai-nguyen/Cong-cu/a b.webm', 'Tai-nguyen/Mo-rong/canh.mp4', 'Tai-nguyen/Giong-ghi-am/doc.wav', 'Kho-chung/meme/Mèo/cười #1.webp', 'Microsoft/Windows/PowerShell/cache', 'connect-bridge/state.json', 'He-thong/Sao-luu/1227_1208.framelab', 'Du-an/hong/project.framelab']) assert(has(f), f);
    const file = path.join(base, 'Du-an', '1227_1208', 'project.framelab');
    const now = JSON.parse(fs.readFileSync(file, 'utf8'));
    now.clips.slice(0, 6).forEach((c) => assert(fs.existsSync(c.filePath) && !/_library|_media_cache|_shared_assets/.test(c.filePath), c.filePath));
    assert.strictEqual(now.clips[6].filePath, out, 'Tệp ngoài thư mục app giữ nguyên');
    assert.strictEqual(now.clips[7].filePath, project.clips[7].filePath, 'Tệp đã mất thì không đoán mò');
    assert(now.clips[8].url.includes('/Kho-chung/meme/') && now.clips[8].url.endsWith('%231.webp') && now.clips[8].text === '_library là chữ thường');
    assert.strictEqual(now.coverDataUrl, project.coverDataUrl);
    assert.strictEqual(Math.round(fs.statSync(file).mtimeMs / 1000), 1.7e9, 'Thứ tự dự án gần đây không đổi');
    assert(JSON.parse(fs.readFileSync(path.join(base, 'He-thong', 'Thung-rac', 'cu_1700000000000', 'project.capcap'), 'utf8')).clips[0].filePath.includes('Tai-ve'));
    // Lần sau không còn việc gì làm; đường dẫn cũ do Agent hay dự án để nơi khác gửi vào vẫn hiểu
    assert.deepStrictEqual(Home.tidy(base), { moved: 0, left: [], projects: 0 });
    const fix = Home.fixer(base);
    assert.strictEqual(fix(path.join(base, '1227_1208', 'project.framelab')), file);
    assert.strictEqual(fix(path.join(base, 'product')), path.join(base, 'product'));
    assert.strictEqual(fix({ a: [1, null, true] }).a[2], true);

    // Bản app cũ chạy lại rồi tạo thư mục cũ: gộp vào, trùng tên khác nội dung thì giữ cả hai
    put('_library/online/px_1.jpg'); put('_library/online/px_2.jpg'); put('_library/nhac.mp3', 'nội dung khác hẳn');
    put('1227_1208/project.framelab', '{"clips":[]}');
    const again = Home.tidy(base);
    assert(has('Tai-nguyen/Tai-ve/px_2.jpg') && !has('_library/online') && has('_library/nhac.mp3') && has('1227_1208/project.framelab') && again.left.length === 2, JSON.stringify(again));
    assert.strictEqual(fix(path.join(base, '_library', 'nhac.mp3')), path.join(base, '_library', 'nhac.mp3'));
    assert.deepStrictEqual(Home.tidy(path.join(base, 'khong-co')), { moved: 0, left: [], projects: 0 });
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
  // Đổi tên cầu nối: giữ dữ liệu, lối tắt tên cũ vẫn đọc ghi được, tệp đang bị giữ thì gộp, không mất gì
  for (const mode of ['gon', 'da-co', 'khoa']) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cau nối '));
    const w = (rel, text = 'x') => { const f = path.join(dir, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
    try {
      w('_gemini_bridge/exports/phim.mp4', 'PHIM'); w('_gemini_bridge/state.json', '{}'); w('_gemini_bridge/macros/a.json', '{}');
      if (mode === 'da-co') w('connect-bridge/state.json', '{"moi":1}');
      const io = mode === 'khoa' ? { renameSync() { throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); }, symlinkSync: fs.symlinkSync } : fs;
      const r = Home.moveBridge(dir, io);
      assert(r.moved, mode);
      assert.strictEqual(fs.readFileSync(path.join(dir, 'connect-bridge', 'exports', 'phim.mp4'), 'utf8'), 'PHIM');
      if (mode === 'da-co') { assert.strictEqual(fs.readFileSync(path.join(dir, 'connect-bridge', 'state.json'), 'utf8'), '{"moi":1}', 'không ghi đè'); assert(fs.existsSync(path.join(dir, '_gemini_bridge', 'state.json')), 'tệp trùng tên còn nguyên'); } else {
        assert(r.linked, mode);
        fs.writeFileSync(path.join(dir, '_gemini_bridge', 'lenh.txt'), 'qua lối tắt');
        assert.strictEqual(fs.readFileSync(path.join(dir, 'connect-bridge', 'lenh.txt'), 'utf8'), 'qua lối tắt');
        assert.deepStrictEqual(Home.moveBridge(dir), { moved: false, linked: true, left: [] }, 'lần sau không làm gì');
        assert.deepStrictEqual(Home.tidy(dir).left, []);
        assert(fs.existsSync(path.join(dir, 'connect-bridge', 'lenh.txt')), 'dọn thư mục không đụng vào lối tắt');
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  console.log('  OK Thu muc du lieu: xep lai, sua duong dan cu, giu thu muc la');
};
if (require.main === module) module.exports().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
