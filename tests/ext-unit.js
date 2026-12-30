// Kiểm tab Mở rộng: tải tệp trong các tình huống xấu, giải nén, bộ lọc tự nhập, Whisper, Manim, chuyển tiếp GL
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const Ext = require('../electron/ext-tools');
const Guard = require('../renderer/js/filter-guard');
const T = Ext._test;

function zipOf(entries) {
  const parts = [];
  const dir = [];
  let at = 0;
  for (const [name, text] of entries) {
    const n = Buffer.from(name);
    const raw = Buffer.from(text);
    const data = zlib.deflateRawSync(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, data); dir.push(c, n); at += 30 + n.length + data.length;
  }
  const d = Buffer.concat(dir);
  const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}

module.exports = async () => {
  console.log('--- 17. Tab Mo rong ---');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mo rộng '));
  const big = crypto.randomBytes(700000);
  const sha256 = crypto.createHash('sha256').update(big).digest('hex');
  const seen = [];
  let fails = 0;
  const srv = http.createServer((q, r) => {
    const from = Number((/bytes=(\d+)-/.exec(q.headers.range || '') || [])[1]) || 0;
    seen.push([q.url, from]);
    if (q.url === '/404') { r.statusCode = 404; return r.end(); }
    if (q.url === '/loi' && fails++ < 2) { r.statusCode = 503; return r.end(); }
    if (q.url === '/dut' && !from) { r.writeHead(200, { 'content-length': big.length }); r.write(big.subarray(0, 300000)); setTimeout(() => r.destroy(), 120); return; }
    if (q.url === '/cham') { r.writeHead(200, { 'content-length': big.length }); r.write(big.subarray(0, 1000)); return; }
    if (from && q.url !== '/khong-range') { r.writeHead(206, { 'content-length': big.length - from }); return r.end(big.subarray(from)); }
    r.writeHead(200, { 'content-length': big.length });
    r.end(big);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  Ext.setup({ root: dir, ffmpeg: () => 'ffmpeg', fetch: (...a) => fetch(...a) });
  const file = (u, more = {}) => ({ url: base + u, size: big.length, sha256, ...more });
  const to = (n) => path.join(dir, n);
  try {
    await T.download(file('/tot'), to('a.bin'));
    assert(fs.readFileSync(to('a.bin')).equals(big) && !fs.existsSync(to('a.bin.tai')), 'Tải bình thường');
    // Đứt mạng giữa chừng: tải tiếp phần còn lại chứ không làm lại từ đầu
    await T.download(file('/dut'), to('b.bin'));
    assert(fs.readFileSync(to('b.bin')).equals(big), 'Đứt giữa chừng phải nối lại');
    assert(seen.some(([u, f]) => u === '/dut' && f > 0), 'Phải xin tải tiếp từ chỗ dở');
    // Tắt app giữa chừng, lần sau mở lại vẫn tải tiếp; máy chủ không hỗ trợ thì tải lại từ đầu
    fs.writeFileSync(to('c.bin.tai'), big.subarray(0, 250000));
    await T.download(file('/tiep'), to('c.bin'));
    assert(fs.readFileSync(to('c.bin')).equals(big) && seen.some(([u, f]) => u === '/tiep' && f === 250000));
    fs.writeFileSync(to('d.bin.tai'), big.subarray(0, 250000));
    await T.download(file('/khong-range'), to('d.bin'));
    assert(fs.readFileSync(to('d.bin')).equals(big), 'Máy chủ không cho tải tiếp');
    // Phần dở là rác: mã kiểm sai thì xóa và tải lại
    fs.writeFileSync(to('e.bin.tai'), crypto.randomBytes(200000));
    await T.download(file('/rac'), to('e.bin'));
    assert(fs.readFileSync(to('e.bin')).equals(big), 'Phần dở hỏng phải tải lại');
    await T.download(file('/loi'), to('f.bin'));
    assert(fs.existsSync(to('f.bin')), 'Máy chủ lỗi tạm thời phải thử lại');
    await assert.rejects(T.download(file('/404'), to('g.bin')), /không còn trên máy chủ/);
    await assert.rejects(T.download(file('/tot', { sha256: '0'.repeat(64) }), to('h.bin')), /bị hỏng/);
    assert(!fs.existsSync(to('h.bin')) && !fs.existsSync(to('h.bin.tai')), 'Tệp hỏng không được để lại');
    await assert.rejects(T.download({ url: 'http://127.0.0.1:1/x', size: 10 }, to('i.bin')), /Không kết nối được mạng/);
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 200);
    await assert.rejects(T.download(file('/cham'), to('k.bin'), { signal: ctrl.signal }), /Đã dừng/);
    assert.strictEqual(T.explain(Object.assign(new Error('x'), { code: 'ENOSPC' })), 'Ổ đĩa đã đầy');
    const keep = fs.promises.statfs;
    fs.promises.statfs = async () => ({ bavail: 10, bsize: 1024 });
    await assert.rejects(T.download(file('/tot'), to('l.bin')), /Ổ đĩa còn 0 MB/);
    fs.promises.statfs = keep;

    // Giải nén: bỏ thư mục Release, chỉ lấy tệp cần, chặn đường dẫn thoát ra ngoài
    fs.writeFileSync(to('z.zip'), zipOf([['Release/a.exe', 'MZ'], ['Release/thua.txt', 'x'], ['models/m.bin', 'mm']]));
    T.unzip(to('z.zip'), to('ra'), /\.(exe|bin)$/);
    assert(fs.existsSync(to('ra/a.exe')) && fs.existsSync(to('ra/models/m.bin')) && !fs.existsSync(to('ra/thua.txt')));
    fs.writeFileSync(to('x.zip'), zipOf([['../../thoat.txt', 'x']]));
    assert.throws(() => T.unzip(to('x.zip'), to('ra2')), /không an toàn/);
    fs.writeFileSync(to('y.zip'), 'không phải zip mà chỉ là chữ dài hơn hai mươi hai ký tự');
    assert.throws(() => T.unzip(to('y.zip'), to('ra3')), /bị hỏng/);

    // Chưa tải thì báo rõ, gỡ thứ chưa có không lỗi, tên lạ bị chặn
    assert(Object.values(Ext.status()).every((s) => !s.ready && !s.busy));
    await assert.rejects(Ext.downloadVideo({ url: 'https://a.b/c', dir }), /Cần tải yt-dlp trước/);
    await assert.rejects(Ext.transcribe({ audioPath: 'x' }), /Cần tải Whisper trước/);
    await Ext.remove('manim');
    await assert.rejects(Ext.remove('../../x'), /Không có công cụ này/);
    await assert.rejects(Ext.remove('whisper', '../../x'), /Không có mô hình này/);
    // Đánh dấu đã cài mà tệp chạy bị xóa (diệt virus) thì coi như chưa có
    fs.mkdirSync(to('ytdlp'), { recursive: true });
    fs.writeFileSync(to('ytdlp/cai.json'), JSON.stringify({ version: Ext.TOOLS.ytdlp.version }));
    assert.strictEqual(Ext.status().ytdlp.ready, false);
  } finally { srv.closeAllConnections(); srv.close(); }

  for (const bad of ['', 'abc', 'file:///c:/x', 'javascript:alert(1)', '--exec calc', 'ftp://a/b']) assert.throws(() => T.cleanUrl(bad), /đường dẫn|Đường dẫn/i, bad);
  const args = T.ytArgs({ url: 'https://youtu.be/x', quality: '720', dir: '/d' });
  assert(args.includes('--ignore-config') && args[args.length - 2] === '--' && args.join(' ').includes('height<=720'));
  assert(T.ytArgs({ url: 'https://youtu.be/x', quality: 'tieng', dir: '/d' }).includes('mp3'));
  assert.match(T.ytError({ message: 'x', log: 'ERROR: [youtube] a: Sign in to confirm you’re not a bot' }), /đăng nhập/);
  assert.match(T.ytError({ message: 'x', log: 'ERROR: Unsupported URL: https://a' }), /chưa hỗ trợ/);

  // Whisper trả từng mảnh: ghép lại thành từ rồi thành câu
  const row = (text, from, to2) => ({ text, offsets: { from, to: to2 } });
  const seg = T.groupWords([row(' Xin', 0, 300), row(' ch', 300, 450), row('ào', 450, 700), row(' bạn', 700, 1000), row('.', 1000, 1010), row(' Hôm', 1500, 1700), row(' nay', 1700, 2000), row(' [nhạc]', 2000, 2100), row(' vui', 4000, 4300)]);
  assert.deepStrictEqual(seg.map((s) => s.text), ['Xin chào bạn.', 'Hôm nay', 'vui']);
  assert(seg[0].words.length === 3 && Math.abs(seg[2].start - 4) < 1e-6 && seg.every((s) => s.duration > 0));
  const wx = T.fromWhisperX({ segments: [{ text: ' Xin chào 2024 ', start: 1, end: 2, words: [{ word: 'Xin', start: 1, end: 1.2 }, { word: 'chào' }, { word: '2024', start: 1.6, end: 2 }] }] });
  assert(wx[0].words[1].start === 1.2 && wx[0].text === 'Xin chào 2024', 'Từ không khớp được mốc phải nằm sau từ trước');

  // Bộ lọc tự nhập
  for (const ok of ['eq=contrast=1.2', "geq=r='if(gt(X,W/2),255,0)':g=0:b=0", '[in]split[a][b];[a]hflip[c];[b][c]blend=all_mode=screen', 'curves=preset=vintage']) Guard.check(ok, 'video');
  for (const bad of ['movie=/etc/passwd', 'null,movie=x', '[in]null[a];movie=x[b];[a][b]overlay', 'ass=x.ass', 'subtitles=x', 'lut3d=file=x', 'drawtext=textfile=x', 'sendcmd=f=x', 'zmq', 'curves=psfile=x', 'curves=plot=x', "eq=contrast='1", 'eq=1\nmovie=x', 'frei0r=x', 'metadata=print:file=x']) assert.throws(() => Guard.check(bad, 'video'), undefined, bad);
  assert.throws(() => Guard.check('amovie=x', 'audio'));

  // Mã Manim: chỉ được vẽ hình
  const py = ['python3', 'python'].find((p) => spawnSync(p, ['--version']).status === 0);
  if (py) {
    fs.writeFileSync(to('g.py'), T.GUARD);
    const run = (code) => { fs.writeFileSync(to('m.py'), code); const r = spawnSync(py, [to('g.py'), to('m.py')], { encoding: 'utf8' }); return r.stdout + r.stderr; };
    const wrap = (l, head = 'from manim import *') => `${head}\nclass Canh(Scene):\n    def construct(self):\n        ${l}\n`;
    assert.match(run(wrap('self.play(Create(Circle()))')), /DUOC\|Canh/);
    for (const bad of [wrap('open("x","w")'), wrap('pass', 'import os'), wrap('pass', 'from subprocess import run'), wrap('eval("1")'), wrap('().__class__'), wrap('getattr(self,"x")'), wrap('np.save("x",1)', 'import numpy as np\nfrom manim import *'), wrap('self.add(ImageMobject("x"))'), wrap('__import__("os")'), wrap('x="__class__"'), 'x = 1']) assert.match(run(bad), /CHAN\|/, bad);
    assert.match(run('class A(:\n pass'), /CU_PHAP\|/);
  }
  assert.match(T.manimError({ message: 'x', log: 'CHAN|os' }), /không cho phép: os/);
  assert.match(T.manimError({ message: 'x', log: 'LaTeX Error converting' }), /LaTeX/);

  // Danh sách gói sẵn: đủ mã, không trùng, mã GLSL không còn tham số treo
  const Gl = require('../renderer/js/gl-list');
  const Shaders = require('../renderer/vendor/gl-shaders');
  assert(Gl.length >= 499 && new Set(Gl.map((x) => x.id)).size === Gl.length && new Set(Gl.map((x) => x.name)).size === Gl.length);
  for (const x of Gl) { assert(Shaders[x.tr.gl] && x.group && x.name, x.id); assert(!/\buniform\b/.test(Shaders[x.tr.gl]), x.id); }
  const Px = require('../renderer/js/px-list');
  const Fx = require('../renderer/vendor/pixelfx');
  assert(Px.length === 244 && Px.every((x) => Fx.effects[x.id] && x.w > 0 && x.secs > 0));

  // Mối nối GL khi xuất: có tệp vẽ sẵn thì dùng, không có thì hòa tan, không bao giờ hỏng lệnh
  const engine = require('../electron/ffmpeg-engine');
  const clip = (id, start, transition = 'none') => ({ id, type: 'image', filePath: `/x/${id}.jpg`, start, duration: 3, scale: 100, transition });
  const job = { width: 1080, height: 1920, fps: 30, videoClips: [clip('a', 0), clip('b', 3, 'gl_PaperTear')], outputPath: '/x/o.mp4' };
  const graph = (j) => { const a = engine.buildExportCommand(j); return a[a.indexOf('-filter_complex') + 1]; };
  assert(graph(job).includes('xfade=transition=fade'), 'Không có tệp thì hòa tan');
  const g2 = graph({ ...job, fxFiles: { 'gl:1': '/x/noi.mkv' } });
  assert(g2.includes('[tc1]nullsink') && !g2.includes('xfade'), 'Có tệp thì dùng tệp');
  const jn = engine.buildExportCommand({ ...job, videoClips: [clip('a', 0), clip('b', 3)], joinScene: { from: 89, n: 18, out: '/x/j.mkv' } });
  assert(jn.includes('ffv1') && jn[jn.length - 1] === '/x/j.mkv' && jn.join(' ').includes('start_frame=89:end_frame=108'));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('  OK Mo rong: tai tep, giai nen, bo loc, Whisper, Manim, GL Transitions, PixelFX');
};
if (require.main === module) module.exports().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
