// Lõi Tạo ảnh Threads và Ảnh tính năng: rút avatar không lặp, đọc thư mục, đọc nội dung AI, ngắt dòng
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../renderer/js/anh-core');
const { listImages } = require('../electron/media-tools');

module.exports = async function run() {
  // Hết kho mới lặp lại; nạp thêm ảnh giữa chừng thì ảnh mới vào lượt đang rút, ảnh đã rút không quay lại
  const row = (k) => ({ k, t: k });
  for (let round = 0; round < 40; round++) {
    const bag = Core.createBag();
    assert.strictEqual(bag.next(), '');
    bag.set(['a', 'b', 'c', 'd', 'e'].map(row));
    const seen = [bag.next(), bag.next()];
    bag.set(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(row));
    for (let i = 0; i < 5; i++) seen.push(bag.next());
    assert.strictEqual(new Set(seen).size, 7, seen.join());
    const again = Array.from({ length: 7 }, () => bag.next());
    assert(new Set(again).size === 7 && again[0] !== seen[6], 'Lượt sau cũng không lặp và không trùng ảnh vừa rút');
    bag.set([row('a')]);
    assert(bag.next() === 'a' && bag.next() === 'a' && bag.size() === 1);
  }
  assert(Core.isFace('Avatar/Lộ mặt/1.jpg') && Core.isFace('Người\\x.png') && Core.isFace('face/a.png') && !Core.isFace('Avatar/người đẹp.jpg') && !Core.isFace('Facebook/a.png'));
  // Đọc lại thư mục: thấy ảnh mới, ảnh sửa thì đổi mã, thư mục mất thì báo mất
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'Ảnh #1 '));
  try {
    fs.mkdirSync(path.join(dir, 'con'));
    for (const n of ['a.jpg', 'con/b.WEBP', 'c.txt', '.an.png']) fs.writeFileSync(path.join(dir, n), n);
    const one = await listImages(dir);
    assert.deepStrictEqual(one.files.map((f) => f.rel.split('/').slice(1).join('/')), ['a.jpg', 'con/b.WEBP']);
    fs.writeFileSync(path.join(dir, 'd.png'), 'moi'); fs.writeFileSync(path.join(dir, 'a.jpg'), 'da sua');
    const two = await listImages(dir);
    assert(two.files.length === 3 && two.files[0].k !== one.files[0].k && two.files.at(-1).k === one.files[1].k);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  assert.deepStrictEqual(await listImages(dir), { ok: false, gone: true });
  assert.strictEqual((await listImages('')).ok, false);

  // Nội dung AI thành khối
  let n = 0;
  const b = Core.toBlocks({ blocks: [{ role: 'comment', name: 'b', text: '1' }, { role: 'head', name: 'chu', text: 'bài', time: '3h', likes: '1200' }, { role: 'part', text: 'p2' }, { role: 'comment', text: 'c' }, { role: 'reply', author: true, name: 'sai', text: 'r' }] }, () => `av${++n}`);
  assert.deepStrictEqual(b.map((x) => [x.kind, x.reply, x.author]), [['post', false, false], ['comment', false, false], ['post', false, false], ['comment', false, false], ['comment', true, true]]);
  assert(b[0].likes === 1200 && b[0].liked && b[2].name === 'chu' && b[2].avatar === b[0].avatar && b[4].name === 'chu' && b[4].avatar === b[0].avatar && b[1].avatar !== b[3].avatar && b[3].name);
  assert.throws(() => Core.toBlocks({}), /không đúng dạng/);
  assert.deepStrictEqual([999, 1000, 1250, 2400000, 0].map((x) => Core.fmtNum(x, 'vi')), ['999', '1K', '1,3K', '2,4M', '']);
  assert.deepStrictEqual(['19h', '3', '25 phút', '2d', 'vừa xong'].map((x) => Core.fmtTime(x, 'vi')), ['19 giờ', '3 giờ', '25 phút', '2 ngày', 'vừa xong']);
  assert.strictEqual(Core.fmtTime('2 ngày', 'en'), '2d');
  // Ngắt dòng giữ dòng trống, cắt được đường link dài
  const m = (t) => [...t].length;
  assert.deepStrictEqual(Core.wrap(m, 'một hai ba\n\nbốn', 7, true), ['một hai', 'ba', '', 'bốn']);
  assert.deepStrictEqual(Core.wrap(m, 'x https://dai-qua.vn ok', 8, true), ['x', 'https://', 'dai-qua.', 'vn ok']);
  assert(Core.wrap(m, 'một hai ba bốn', 7).join('|') === 'một hai|ba bốn');
  // Không để lẫn danh sách tên tệp avatar hay đường dẫn riêng của người dùng trong mã công khai
  for (const f of ['anh-core.js', 'anh-tools.js']) { const s = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', f), 'utf8'); assert(!/avatar_\d|FACE_FILES|avatars\.json|[A-Z]:\\\\/.test(s), f); }
  console.log('  OK Tao anh Threads, Anh tinh nang: avatar khong lap, doc lai thu muc, noi dung AI, ngat dong');
};
if (require.main === module) module.exports().catch((e) => { console.error(e); process.exit(1); });
