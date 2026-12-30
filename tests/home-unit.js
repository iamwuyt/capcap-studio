// Kiểm phần xếp lại thư mục dữ liệu: không mất tệp, sửa đúng đường dẫn cũ, không đụng thư mục lạ
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Home = require('../electron/data-home');

module.exports = async function run() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'Nhà CapCap #1 '));
  const put = (rel, text = rel) => { const f = path.join(base, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
  const has = (rel) => fs.existsSync(path.join(base, ...rel.split('/')));
  try {
    const old = { nhac: put('_library/nhac.mp3'), px: put('_library/online/px_1.jpg'), ct: put('_library/cong-cu/a b.webm'), mr: put('_library/mo-rong/canh.mp4'), giong: put('_media_cache/doc.wav'), kho: put('_shared_assets/meme/Mèo/cười #1.webp') };
    const out = path.join(os.tmpdir(), 'ngoai.mp4');
    const project = { project: { name: '1227_1208', path: path.join(base, 'DuAn_x') }, coverDataUrl: `data:image/png;base64,${'A'.repeat(5000)}`, clips: Object.values(old).map((filePath, i) => ({ id: `c${i}`, filePath })).concat({ id: 'n', filePath: out }, { id: 'mat', filePath: path.join(base, '_library', 'da-mat.mp3') }, { id: 'u', url: `file:///${old.kho.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace('%3A', ':')}`, text: '_library là chữ thường' }) };
    put('1227_1208/project.capcap', JSON.stringify(project));
    put('_trash/cu_1700000000000/project.capcap', JSON.stringify({ project: {}, clips: [{ filePath: old.px }] }));
    put('hong/project.capcap', '{ hỏng');
    put('Microsoft/Windows/PowerShell/cache', 'x');
    fs.mkdirSync(path.join(base, 'product'));
    put('_gemini_bridge/state.json'); put('Video-xuat/v.mp4');
    const mark = new Date(1.7e12);
    fs.utimesSync(path.join(base, '1227_1208', 'project.capcap'), mark, mark);

    const log = Home.tidy(base);
    assert(log.projects === 2 && !log.left.length, JSON.stringify(log));
    assert.deepStrictEqual(fs.readdirSync(base).sort(), ['Du-an', 'He-thong', 'Kho-chung', 'Microsoft', 'Tai-nguyen', 'Video-xuat', '_gemini_bridge', 'product'].sort());
    for (const f of ['Tai-nguyen/Thu-vien/nhac.mp3', 'Tai-nguyen/Tai-ve/px_1.jpg', 'Tai-nguyen/Cong-cu/a b.webm', 'Tai-nguyen/Mo-rong/canh.mp4', 'Tai-nguyen/Giong-ghi-am/doc.wav', 'Kho-chung/meme/Mèo/cười #1.webp', 'Microsoft/Windows/PowerShell/cache', '_gemini_bridge/state.json', 'He-thong/Sao-luu/1227_1208.capcap', 'Du-an/hong/project.capcap']) assert(has(f), f);
    const file = path.join(base, 'Du-an', '1227_1208', 'project.capcap');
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
    assert.strictEqual(fix(path.join(base, '1227_1208', 'project.capcap')), file);
    assert.strictEqual(fix(path.join(base, 'product')), path.join(base, 'product'));
    assert.strictEqual(fix({ a: [1, null, true] }).a[2], true);

    // Bản app cũ chạy lại rồi tạo thư mục cũ: gộp vào, trùng tên khác nội dung thì giữ cả hai
    put('_library/online/px_1.jpg'); put('_library/online/px_2.jpg'); put('_library/nhac.mp3', 'nội dung khác hẳn');
    put('1227_1208/project.capcap', '{"clips":[]}');
    const again = Home.tidy(base);
    assert(has('Tai-nguyen/Tai-ve/px_2.jpg') && !has('_library/online') && has('_library/nhac.mp3') && has('1227_1208/project.capcap') && again.left.length === 2, JSON.stringify(again));
    assert.strictEqual(fix(path.join(base, '_library', 'nhac.mp3')), path.join(base, '_library', 'nhac.mp3'));
    assert.deepStrictEqual(Home.tidy(path.join(base, 'khong-co')), { moved: 0, left: [], projects: 0 });
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
  console.log('  OK Thu muc du lieu: xep lai, sua duong dan cu, giu thu muc la');
};
if (require.main === module) module.exports().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
