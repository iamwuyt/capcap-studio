// Nối lại tệp thiếu, đóng gói dự án thành một tệp, giữ các bản trước
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Kit = require('../electron/project-kit');

module.exports = async function run() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'Dự án #1 '));
  const put = (rel, buf) => { const f = path.join(top, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); return f; };
  // Đọc tệp giả: nội dung là "thời lượng rộng cao"
  const probe = async (f) => { const [duration, width, height] = fs.readFileSync(f, 'utf8').trim().split(' ').map(Number); if (!duration) throw new Error('hỏng'); return { duration, width, height }; };
  try {
    // ===== Nối lại =====
    const old = (n) => `D:\\Máy cũ\\${n}`;
    const media = [
      { id: 'a', type: 'video', filePath: old('Quay 1.MP4'), size: 9, duration: 5 },
      { id: 'b', type: 'video', filePath: old('trung.mp4'), size: 12, duration: 7 },
      { id: 'c', type: 'audio', filePath: old('nhac.mp3'), duration: 30.05 },
      { id: 'd', type: 'image', filePath: old('ảnh.png'), width: 400, height: 300 },
      { id: 'e', type: 'video', filePath: old('khac.mp4'), size: 99, duration: 5 },
      { id: 'f', type: 'video', filePath: put('con/con.mp4', '1 2 3'), size: 5, duration: 1 }
    ];
    const clips = [{ id: '1', mediaId: 'a', type: 'video', filePath: old('Quay 1.MP4'), lutPath: old('màu.cube'), text: old('khong-phai-tep.mp4') }, { id: '2', type: 'compound', subClips: [{ mediaId: 'b', filePath: old('trung.mp4') }] }];
    const right = { a: put('moi/x/quay 1.mp4', '5 100 20'), b: put('moi/y/trung.mp4', '7 1080 1920'), c: put('moi/nhac.mp3', '30 0 0'), d: put('moi/ảnh.png'.normalize('NFD'), '1 400 300'), lut: put('moi/màu.cube', 'x') };
    media[0].size = fs.statSync(right.a).size; media[1].size = fs.statSync(right.b).size;
    put('moi/trung.mp4', '3 1 1'); // trùng tên, khác cỡ và thời lượng
    put('moi/khac.mp4', '4 1 1');
    const r = await Kit.relink({ mediaLibrary: media, clips }, [path.join(top, 'khong-co'), path.join(top, 'moi')], probe);
    assert.deepStrictEqual(r.map, { [old('Quay 1.MP4')]: right.a, [old('trung.mp4')]: right.b, [old('nhac.mp3')]: right.c, [old('ảnh.png')]: right.d, [old('màu.cube')]: right.lut });
    assert.deepStrictEqual(r.left, [old('khac.mp4')], 'Trùng tên mà khác cỡ, khác thời lượng thì không nhận bừa');
    const st = Kit.stamp({ mediaLibrary: [{ filePath: right.a }, { filePath: old('mat.mp4'), size: 77 }] }).mediaLibrary;
    assert(st[0].size === fs.statSync(right.a).size && st[1].size === 77);
    console.log('  OK Noi lai tep thieu: theo ten, co tep, thoi luong; khong nhan nham');

    // ===== Đóng gói =====
    const big = put('nguon/Phim dài: đầu?.mp4'.replace(/[:?]/g, '_'), Buffer.alloc(5 * 1024 * 1024 + 7, 3));
    const pic = put('nguon/con.png', 'anh');
    const font = { name: 'Phông của tôi', face: 'CapSub U0123abcd', file: '0123abcd.ttf', ratio: 1.3, path: put('phong/0123abcd.ttf', 'phong') };
    const data = {
      project: { name: 'Bài: 1/2', ratio: '9:16', path: '/Users/ai do/bi mat' },
      mediaLibrary: [{ id: 'v', type: 'video', name: 'phim', filePath: big, objectUrl: 'file:///x' }, { id: 'p', type: 'image', filePath: pic }, { id: 'thua', type: 'image', filePath: right.d }, { id: 'mat', type: 'video', filePath: old('mat.mp4') }],
      clips: [{ id: '1', mediaId: 'v', filePath: big, lutPath: right.lut }, { id: '2', type: 'compound', subClips: [{ mediaId: 'p', filePath: pic }] }, { id: '3', type: 'text', text: big, fontFamily: 'Phông của tôi' }, { id: '4', mediaId: 'mat', filePath: old('mat.mp4') }]
    };
    const out = path.join(top, 'goi.framelabz');
    const steps = [];
    const packed = await Kit.pack({ data, out, fonts: [font, { ...font, name: 'Không dùng', face: 'CapSub U99999999' }] }, (p) => steps.push(p));
    assert(packed.files === 4 && packed.gone === 1 && !fs.existsSync(`${out}.part`), JSON.stringify(packed));
    assert(steps.every((x, i) => !i || x >= steps[i - 1]) && steps.length > 3);
    const inside = fs.readFileSync(out).toString('latin1');
    assert(!inside.includes('bi mat') && !inside.includes(top), 'Gói không được lộ đường dẫn trên máy');
    // Mở ở "máy khác": tệp gốc không còn
    fs.renameSync(path.join(top, 'nguon'), path.join(top, 'nguon-da-doi'));
    const projects = path.join(top, 'May khac', 'Du-an');
    const fonts = [];
    const got = await Kit.unpack({ file: out, projects, addFont: (f, x) => fonts.push([fs.readFileSync(f, 'utf8'), x.face]) });
    assert.strictEqual(got.filePath, path.join(projects, 'Bài_ 1_2', 'project.framelab'));
    const back = JSON.parse(fs.readFileSync(got.filePath, 'utf8'));
    assert.deepStrictEqual(back.mediaLibrary.map((m) => m.id), ['v', 'p', 'mat']);
    assert(fs.readFileSync(back.clips[0].filePath).equals(Buffer.alloc(5 * 1024 * 1024 + 7, 3)) && back.clips[0].filePath === back.mediaLibrary[0].filePath && back.clips[0].filePath.startsWith(path.dirname(got.filePath)));
    assert(fs.readFileSync(back.clips[1].subClips[0].filePath, 'utf8') === 'anh' && fs.readFileSync(back.clips[0].lutPath, 'utf8') === 'x' && back.mediaLibrary[0].objectUrl === '');
    assert.deepStrictEqual(fonts, [['phong', 'CapSub U0123abcd']]);
    const twice = await Kit.unpack({ file: out, projects });
    assert(twice.filePath !== got.filePath && fs.readdirSync(projects).every((n) => !n.startsWith('_')), 'Mở lần hai thành dự án khác, không đè');
    // Dừng giữa chừng và gói hỏng: không để lại gì
    await assert.rejects(Kit.unpack({ file: out, projects }, () => {}, () => true), /Đã dừng/);
    fs.renameSync(path.join(top, 'nguon-da-doi'), path.join(top, 'nguon'));
    await assert.rejects(Kit.pack({ data, out: path.join(top, 'dung.framelabz') }, () => {}, () => true), /Đã dừng/);
    assert(!fs.readdirSync(top).some((n) => n.startsWith('dung')));
    const bytes = fs.readFileSync(out);
    const broken = Buffer.from(bytes); broken[2000] ^= 1;
    await assert.rejects(Kit.unpack({ file: put('hong.framelabz', broken), projects }), /hỏng/);
    await assert.rejects(Kit.unpack({ file: put('cut.framelabz', bytes.subarray(0, 90000)), projects }), /hỏng/);
    await assert.rejects(Kit.unpack({ file: put('la.framelabz', '{}'), projects }), /không phải/);
    // Tên tệp cố thoát ra ngoài thư mục dự án
    const forge = (name) => {
      const body = Buffer.from('doc hai');
      const ix = Buffer.from(JSON.stringify({ v: 1, files: [{ name, size: body.length, sha: require('crypto').createHash('sha1').update(body).digest('hex') }], project: { project: { name: 'x' }, clips: [] } }));
      const n = Buffer.alloc(8); n.writeBigUInt64LE(BigInt(ix.length));
      return Buffer.concat([Kit.MAGIC, body, ix, n, Kit.MAGIC]);
    };
    for (const bad of ['../../x.exe', 'tep/../../x', 'tep/..', 'tep\\..\\x', '/etc/x', 'C:/x', 'tep/a/b', 'tep/a:b', 'khac/x', 'tep/x.', 'tep/']) await assert.rejects(Kit.unpack({ file: put('doc.framelabz', forge(bad)), projects }), /hỏng/, bad);
    await Kit.unpack({ file: put('lanh.framelabz', forge('tep/lanh.txt')), projects });
    assert.strictEqual(fs.readdirSync(projects).length, 3);
    assert(!fs.readdirSync(top).includes('x.exe'));
    console.log('  OK Dong goi du an: ghi doc theo luong, kem phong, mo o may khac, chan ten tep thoat ra ngoai');

    // ===== Các bản trước =====
    const hist = path.join(top, 'He-thong', 'Lich-su');
    const file = put('May khac/Du-an/Phim/project.framelab', '{}');
    const save = (n) => { const d = { project: { name: 'P', path: String(n) }, clips: Array.from({ length: n }, (_, i) => ({ id: String(i), start: i, duration: 1 })), mediaLibrary: [], updatedAt: n }; return d; };
    const write = (n, now, o = {}) => { const next = save(n); const kept = Kit.keep(hist, file, projects, { next, now, ...o }); fs.writeFileSync(file, JSON.stringify(next)); return kept; };
    const T = 1.8e12;
    assert.strictEqual(write(1, T), false, 'Dự án trống không cần giữ');
    fs.writeFileSync(file, JSON.stringify(save(3)));
    assert.strictEqual(write(4, T + 6e5), true, 'Cất bản trên đĩa trước khi ghi đè');
    assert.strictEqual(write(4, T + 2e6), false, 'Không đổi gì thì không cất');
    assert.strictEqual(write(5, T + 7e5), false, 'Chưa đủ 5 phút');
    assert.strictEqual(write(6, T + 6e5 + 3e5), true);
    let list = Kit.versions(hist, file, projects);
    assert.deepStrictEqual(list.map((x) => x.clips), [5, 3]);
    // Khôi phục: bản đang dùng được cất trước
    const was = Kit.restore(hist, file, projects, list[1].id);
    assert.strictEqual(was.clips.length, 3);
    assert.deepStrictEqual(Kit.versions(hist, file, projects).map((x) => x.clips).sort(), [3, 5, 6]);
    assert.throws(() => Kit.restore(hist, file, projects, '../../x'), /Không có/);
    for (let i = 0; i < 60; i++) write(10 + i, T + 1e7 + i * 6 * 36e5);
    list = Kit.versions(hist, file, projects);
    assert(list.length <= Kit.KEEP + Kit.KEEP_DAYS && list.length > Kit.KEEP && list[0].clips === 68, String(list.length));
    assert.strictEqual(Kit.versions(hist, put('May khac/Du-an/Khac/project.framelab', '{}'), projects).length, 0, 'Mỗi dự án một chỗ riêng');
    console.log('  OK Cac ban truoc: tu cat 5 phut mot lan, co gioi han, khoi phuc van giu ban dang dung');
  } finally { fs.rmSync(top, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
};
if (require.main === module) module.exports().catch((e) => { console.error(e); process.exit(1); });
