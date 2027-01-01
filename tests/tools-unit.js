// Kiểm thử phần tính toán của tab Công cụ và các kho trên mạng
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Readable } = require('stream');
const { execFileSync } = require('child_process');
const T = require('../renderer/js/tools-core');
const Painted = require('../renderer/js/painted');
const Kho = require('../renderer/js/kho-catalog');
const Covers = require('../renderer/js/covers');
const online = require('../electron/online-assets');
const mediaTools = require('../electron/media-tools');
const engine = require('../electron/ffmpeg-engine');
const CaptionAss = require('../renderer/js/caption-ass');
const Playback = require('../renderer/js/playback-engine');

module.exports = async () => {
  console.log('--- Tab Cong cu va kho tai nguyen ---');
  // Phông: danh mục, kiểm dấu tiếng Việt, đổi tên, gom thư mục xuất
  {
    const FT = require('../electron/font-tools');
    const { FONTS } = require('../renderer/js/font-catalog');
    const them = path.join(__dirname, '..', 'assets', 'fonts-them');
    assert(FONTS.length >= 201 && new Set(FONTS.map((f) => f.face)).size === FONTS.length && new Set(FONTS.map((f) => f.name)).size === FONTS.length);
    const own = FONTS.filter((f) => f.them);
    for (const f of own) {
      const t = FT.tablesOf(fs.readFileSync(path.join(them, f.them)));
      assert.deepStrictEqual(FT.missingOf(t), [], `${f.name} thieu dau`);
      assert.strictEqual(FT.nameOf(t, 1), f.face);
      assert(Math.abs(FT.ratioOf(t) - f.ratio) < 0.01, `${f.name} sai ty le`);
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab-phong-'));
    const src = path.join(them, own[0].them);
    const bad = path.join(dir, 'hong.ttf');
    fs.writeFileSync(bad, 'khong phai phong');
    const r = FT.importFiles([src, src, bad], path.join(dir, 'kho'), []);
    assert(r.fonts.length === 1 && r.failed.length === 1 && /^CapSub U[0-9a-f]{8}$/.test(r.fonts[0].face));
    const again = FT.tablesOf(fs.readFileSync(r.fonts[0].path));
    assert(FT.nameOf(again, 1) === r.fonts[0].face && !FT.missingOf(again).length, 'Ban sao doi ten phai con du chu');
    const goc = path.join(__dirname, '..', 'assets', 'fonts');
    const gom = FT.exportDir(goc, [{ path: r.fonts[0].path }], dir);
    assert(fs.existsSync(path.join(gom, 'capsub-01.ttf')) && fs.existsSync(path.join(gom, path.basename(r.fonts[0].path))) && FT.exportDir(goc, [], dir) === goc);
    assert.strictEqual(FT.remove(r.fonts[0].face, path.join(dir, 'kho')).length, 0);
    await assert.rejects(online.downloadKho('../x.ttf', 'https://raw.githubusercontent.com/iamwuyt/framelab/x/', dir), /hợp lệ/);
    assert(Kho.SFX.length > 6000 && new Set(Kho.SFX.map((x) => x.id)).size === Kho.SFX.length, 'Kho am thanh phai du va khong trung ma');
    console.log(`  OK ${FONTS.length} phong mo, ${Kho.SFX.length} am thanh`);
  }
  // Tệp motion nền trong suốt: bản xem trước giữ nền trong
  {
    const ML = require('../electron/motion-local');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab-mau-'));
    const mov = path.join(dir, 'piklab-thu-nghiem-9x16.mov');
    execFileSync(engine.resolveBinary('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', 'color=red@0.5:s=360x640:d=0.5,format=rgba', '-c:v', 'png', mov]);
    const r = await ML.importFiles(engine.resolveBinary('ffmpeg'), engine.probeMedia, [mov, path.join(dir, 'khong-co.mov')], path.join(dir, 'kho'), () => {});
    assert(r.added === 1 && r.failed.length === 1 && r.items[0].name === 'Thu nghiem' && r.items[0].hasAlpha);
    assert((await engine.probeMedia(r.items[0].preview)).hasAlpha, 'Ban xem truoc mat nen trong suot');
    const px = await engine.generateProxyVideo(mov, path.join(dir, 'px'), { force: true });
    assert(/\.webm$/.test(px.proxyPath) && (await engine.probeMedia(px.proxyPath)).hasAlpha, 'Proxy phai giu nen trong suot');
    assert(ML.remove(r.items[0].id, path.join(dir, 'kho')).length === 0 && fs.existsSync(mov), 'Bo khoi danh sach khong duoc xoa tep goc');
    console.log('  OK motion cua nguoi dung');
  }
  // Kho
  const all = [...Kho.MUSIC, ...Kho.SFX, ...Kho.STICKERS, ...Kho.ANIMATED];
  assert(all.length > 2500 && new Set(all.map((x) => x.id)).size === all.length, `Kho có ${all.length} mục, không được trùng mã`);
  assert(all.every((x) => /^[\w-]+\/[\w.-]+\.(ogg|webp|webm)$/.test(x.file) && x.name && x.cat), 'Mục trong kho phải đủ tên, nhóm, tệp');
  assert(/raw\.githubusercontent\.com\/iamwuyt\/framelab\/[0-9a-f]{40}\/$/.test(Kho.BASE), 'Kho phải ghim theo commit');
  Covers.ALL.forEach((n) => assert(fs.existsSync(path.join(__dirname, '..', 'assets', 'covers', `${n}.webp`)), `Thiếu ảnh bìa ${n}`));
  Object.values(Covers.MAP).forEach(([l]) => l.split(',').forEach((n) => assert(Covers.ALL.includes(n), `Ảnh bìa ${n} không có trong danh sách`)));

  // Pixabay, Freesound
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kho-'));
  const body = (o, status = 200) => async (url) => { assert(online.allowed(url)); body.last = url; if (status !== 200) throw Object.assign(new Error('x'), { status }); const r = Readable.from([Buffer.from(typeof o === 'string' ? o : JSON.stringify(o))]); r.headers = {}; return r; };
  assert.deepStrictEqual(await online.searchPixabay({ q: 'a' }, tmp), { ok: false, needKey: true });
  const px = await online.searchPixabay({ key: 'K', q: 'biển', kind: 'video' }, tmp, body({ totalHits: 90, hits: [
    { id: 5, tags: 'sea', user: 'An', duration: 9, pageURL: 'https://pixabay.com/videos/5/', videos: { large: { url: '', size: 0 }, medium: { url: 'https://cdn.pixabay.com/m.mp4', width: 1920, height: 1080 }, tiny: { url: 'https://cdn.pixabay.com/t.mp4', width: 640, height: 360, thumbnail: 'https://cdn.pixabay.com/t.jpg' } } },
    { id: 6, videos: { medium: { url: 'https://evil.example/x.mp4', width: 1920, height: 1080 } } }] }));
  assert(px.ok && px.more && px.items.length === 1 && px.items[0].url.endsWith('m.mp4') && px.items[0].thumb.endsWith('t.jpg'), 'Pixabay video');
  assert(/lang=vi/.test(body.last) && /safesearch=true/.test(body.last));
  // Tỉ lệ khung: ảnh gửi kèm hướng, video tự lọc theo kích thước thật, còn ít thì xem tiếp trang sau
  const vid = (id, width, height) => ({ id, videos: { medium: { url: 'https://cdn.pixabay.com/m.mp4', width, height } } });
  const pages = []; const byPage = (list) => async (url) => { pages.push(url); return body(list[Number(new URL(url).searchParams.get('page')) - 1])(url); };
  const tall = await online.searchPixabay({ key: 'K', q: 'phố', kind: 'video', ratio: '9:16' }, tmp, byPage([{ totalHits: 350, hits: [vid(1, 1920, 1080), vid(2, 1080, 1920), vid(3, 1080, 1350)] }, { totalHits: 350, hits: [vid(4, 720, 1280), vid(5, 0, 0)] }]));
  assert.deepStrictEqual([tall.items.map((x) => x.id), tall.page, tall.more, pages.length], [['px_v2', 'px_v4'], 2, false, 2]);
  assert(/per_page=200/.test(pages[0]) && !/orientation/.test(pages[0]));
  const wide = await online.searchPixabay({ key: 'K', q: 'phố', kind: 'video', ratio: 'ngang' }, tmp, async () => { throw new Error('đổi tỉ lệ video không được tốn thêm lượt'); });
  assert.deepStrictEqual(wide.items.map((x) => x.id), ['px_v1']);
  const pic = (id, imageWidth, imageHeight) => ({ id, webformatURL: 'https://cdn.pixabay.com/a.jpg', largeImageURL: 'https://cdn.pixabay.com/b.jpg', imageWidth, imageHeight });
  const pics = await online.searchPixabay({ key: 'K', q: 'hoa', ratio: '4:5' }, tmp, body({ totalHits: 3, hits: [pic(1, 4000, 5000), pic(2, 4000, 6000), pic(3, 5000, 4000)] }));
  assert(/orientation=vertical/.test(body.last) && pics.items.length === 1);
  assert((await online.searchPixabay({ key: 'K', q: 'hoa', ratio: 'constructor' }, tmp, body({ totalHits: 1, hits: [pic(1, 4, 5)] }))).items.length === 1 && /per_page=40/.test(body.last), 'Tỉ lệ lạ thì bỏ qua');
  let hits = 0;
  await online.searchPixabay({ key: 'K', q: 'biển', kind: 'video' }, tmp, async () => { hits++; throw new Error('không được gọi mạng'); });
  // Hết lượt: báo số giây phải chờ, không gọi thêm; ảnh bìa chạy ngầm nhường người đang tìm
  online.px.gap = 0;
  const full = async () => { hits++; throw Object.assign(new Error('HTTP 429'), { status: 429, reset: 37 }); };
  hits = 0;
  assert.deepStrictEqual((({ ok, status, wait }) => ({ ok, status, wait }))(await online.searchPixabay({ key: 'K', q: 'núi' }, tmp, full)), { ok: false, status: 429, wait: 37 });
  assert((await online.searchPixabay({ key: 'K', q: 'rừng' }, tmp, full)).wait > 30 && hits === 1, 'Đang hết lượt thì không gọi thêm');
  assert.deepStrictEqual(await online.covers({ key: 'K', q: 'sea' }, tmp, full), []);
  assert.strictEqual(hits, 1, 'Ảnh bìa không được giành lượt');
  Object.assign(online.px, { until: 0, asked: 0 });
  hits = 0;
  assert.strictEqual(hits, 0, 'Kết quả Pixabay phải được nhớ 24 giờ');
  assert(!fs.readdirSync(tmp).some((f) => fs.readFileSync(path.join(tmp, f), 'utf8').includes('"K"')), 'Không lưu khóa vào bộ nhớ tạm');
  const fsr = await online.searchFreesound({ key: 'K', q: 'bell' }, tmp, body({ next: null, results: [
    { id: 1, name: 'a', username: 'u', duration: 1, license: 'http://creativecommons.org/publicdomain/zero/1.0/', previews: { 'preview-hq-mp3': 'https://cdn.freesound.org/a.mp3' } },
    { id: 2, name: 'b', username: 'u', duration: 1, license: 'https://creativecommons.org/licenses/by/4.0/', previews: { 'preview-hq-mp3': 'https://cdn.freesound.org/b.mp3' } },
    { id: 3, name: 'c', username: 'u', duration: 1, license: 'https://creativecommons.org/licenses/by-nc/4.0/', previews: { 'preview-hq-mp3': 'https://cdn.freesound.org/c.mp3' } }] }));
  assert.deepStrictEqual(fsr.items.map((x) => [x.id, x.needCredit]), [['fs_1', false], ['fs_2', true]], 'Freesound phải bỏ giấy phép phi thương mại');
  assert.strictEqual((await online.searchFreesound({ key: 'K', q: 'z' }, tmp, body('', 429))).status, 429);
  for (const bad of ['../a.ogg', 'nhac/../../a.ogg', 'nhac/a.exe', '/etc/x.ogg', '']) await assert.rejects(online.downloadKho(bad, Kho.BASE, tmp, body('x')), `Phải chặn ${bad}`);
  assert.strictEqual(fs.readFileSync(await online.downloadKho('nhac/a.ogg', Kho.BASE, tmp, body('xyz')), 'utf8'), 'xyz');
  // Mô hình tải hỏng thì không được dùng
  await assert.rejects(mediaTools.model('yunet.onnx', Kho.BASE, tmp, () => {}, body('hong')), /hỏng/);
  await assert.rejects(mediaTools.model('../x', Kho.BASE, tmp));
  assert(!fs.existsSync(path.join(tmp, 'yunet.onnx')));

  // Phụ đề, cắt dồn
  const srt = T.toSrt([{ start: 1.5, duration: 2, text: 'Xin chào' }, { start: 3661, duration: 1.25, text: 'Hai\ndòng' }]);
  assert.deepStrictEqual(T.parseSrt(srt), [{ start: 1.5, duration: 2, text: 'Xin chào' }, { start: 3661, duration: 1.25, text: 'Hai\ndòng' }]);
  let k = 0;
  const cut = T.rippleCut([
    { id: 'v', type: 'video', start: 0, duration: 10, trimStart: 2, speed: 2 },
    { id: 'm', type: 'audio', keepWhole: true, start: 0, duration: 10 },
    { id: 't', type: 'text', start: 1, duration: 4, text: 'a b c', words: [{ word: 'a', start: 1, end: 2 }, { word: 'b', start: 2, end: 3 }, { word: 'c', start: 3, end: 5 }] }
  ], [[2, 3]], () => `n${k++}`);
  assert.deepStrictEqual(cut.clips.map((c) => [c.id, c.start, c.duration, c.trimStart]), [['v', 0, 2, 2], ['n0', 2, 7, 8], ['m', 0, 9, undefined], ['t', 1, 3, undefined]]);
  assert.strictEqual(cut.clips[3].text, 'a c');
  assert.deepStrictEqual(['ừm', 'à', 'uhm', 'Ờ', 'anh', 'ạ', 'em', 'ơi'].map(T.isFiller), [true, true, true, true, false, false, false, false]);

  // Hạ nhạc: xem trước và FFmpeg cùng một mức
  const duck = { to: 0.2, spans: [[2, 3]] };
  assert(T.duckGain(duck, 1) === 1 && Math.abs(T.duckGain(duck, 2.5) - 0.2) < 1e-9 && Math.abs(T.duckGain(duck, 1.875) - 0.6) < 1e-9);
  const af = engine.buildAudioFilterForClip({ start: 1, duration: 6, duck }, 6);
  assert(/volume='1-0\.8\*/.test(af) && af.includes('t-0.75'), `Bộ lọc hạ nhạc sai: ${af}`);
  const raw = execFileSync(engine.resolveBinary('ffmpeg'), ['-v', 'error', '-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=6', '-af', af, '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1e8 });
  const pcm = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const level = (t) => { let s = 0; for (let i = 0; i < 4800; i++) s += pcm[Math.round(t * 48000) + i] ** 2; return Math.sqrt(s / 4800); };
  assert(Math.abs(level(1.4) / level(4) - 0.2) < 0.02, `Hạ nhạc khi xuất ra ${(level(1.4) / level(4)).toFixed(3)}`);
  assert.strictEqual(typeof Playback.createEngine, 'function');

  // Nhạc, nhịp, chia ô, lời hát, đoạn ngắn
  const fit = T.fitMusic(10, [0.5, 1, 9], 25);
  assert(Math.abs(fit.reduce((n, p) => n + p.dur, 0) - 25) < 0.01 && fit.every((p) => p.from + p.dur <= 10.001));
  assert.deepStrictEqual(T.beatCuts([0.5, 1, 1.5, 2, 2.5], 3, 0.9), [0, 1, 2, 2.9]);
  for (const g of Object.values(T.GRIDS)) { assert.strictEqual(g.cells.length, g.n); g.cells.forEach((c) => { const p = T.cellPlacement(c, 1920, 1080, 540, 960); assert(p.crop.w <= 1 && p.crop.h <= 1 && p.scale > 0); }); }
  assert.deepStrictEqual(T.alignLyrics(['Một con vịt', 'xòe hai cánh', 'nó kêu'], [{ word: 'một', start: 1, end: 1.2 }, { word: 'con', start: 1.2, end: 1.5 }, { word: 'vịt', start: 1.5, end: 2 }, { word: 'nó', start: 6, end: 6.3 }, { word: 'kêu', start: 6.3, end: 7 }], 10).map((l) => l.start), [1, 2, 6]);
  assert(T.sliceLong([], 100, 30).length === 3);
  assert.deepStrictEqual(T.parseCsv('Tên;Giá\n"a;b";2\n'), [['Tên', 'Giá'], ['a;b', '2']]);
  assert.deepStrictEqual(T.fillRow(['Xe {tên}', 'Giá {GIÁ}'], ['Tên', 'Giá'], ['A', '1']), ['Xe A', 'Giá 1']);

  // Bám vật: ô vuông chạy chéo, lệch không quá 1 px
  const [W, H] = [160, 120];
  const scene = (x, y) => { const g = new Float32Array(W * H); for (let i = 0; i < g.length; i++) g[i] = 40 + 20 * Math.sin(i * 0.37) + 15 * Math.sin(((i / W) | 0) * 0.5); for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) g[(y + j) * W + x + i] = ((j >> 2) + (i >> 2)) % 2 ? 230 : 90 + i * 4; return g; };
  const step = T.createTracker(scene(20, 20), W, H, { x: 20, y: 20, w: 20, h: 20 });
  for (let f = 1; f < 30; f++) { const p = step(scene(20 + f * 3, 20 + f * 2)); assert(Math.hypot(p.x - 30 - f * 3, p.y - 30 - f * 2) < 1, `Bám vật lệch ở khung ${f}`); }
  const moved = Painted.at({ posX: 5, posY: 0, scale: 100, follow: { path: [[0, 0.5, 0.5, 1], [1, 0.7, 0.5, 2]], zoom: true } }, 1, 100, 100);
  assert(Math.abs(moved.posX - 25) < 1e-6 && moved.scale === 200);

  // Cân màu: cùng một ảnh thì LUT phải giữ nguyên màu
  const st = T.colorStats(new Uint8ClampedArray([200, 100, 50, 255, 180, 90, 60, 255, 20, 30, 40, 255]));
  const cube = T.matchCube(st, st, 1, 3).split('\n').slice(2).map((l) => l.split(' ').map(Number));
  assert(cube.length === 27 && cube.every((v, i) => [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9)].every((q, n) => Math.abs(v[n] - q / 2) < 0.002)));

  // Tô từ khóa: thẻ ASS đổi màu đúng từ
  const ass = CaptionAss.buildCaptionAss([{ type: 'text', text: 'Giảm 50% nay', hot: [1], hotColor: '#00ff00', color: '#ffffff', start: 0, duration: 1, captionAnim: 'none', strokeWidth: 0 }], {});
  assert(/Giảm \{\\1c&H00FF00&\}50%\{\\1c&HFFFFFF&\} ?nay/.test(ass), 'Thẻ màu từ khóa sai');

  // Video trong suốt từ công cụ phải được xuất kèm alpha
  const args = mediaTools.buildArgs({ kind: 'cutout', file: 'a.mp4', mask: 'm.mkv', start: 0, dur: 1, fps: 30, w: 100, h: 100, outline: 6, color: '#ff0000' }, 'o.webm').join(' ');
  assert(args.includes('yuva420p') && args.includes('0xff0000'));
  assert.throws(() => mediaTools.buildArgs({ kind: 'khac' }, 'o'));
  // Kho riêng: từ chối repo công khai, lọc danh mục, không gửi mã truy cập sang máy chủ khác
  const PK = require('../electron/private-kho');
  const krDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'kr-'));
  const list = { fonts: [{ name: '<b>A</b>', face: 'CapSub U0123abcd', file: '0123abcd.ttf' }, { name: 'X', face: 'CapSub U0123abcd', file: '../../x.ttf' }], motion: [{ id: 'a1b2c3d4e5f6', ext: 'mov', name: 'M', thumb: 'javascript:1' }, { id: '../x', ext: 'mov' }, { id: 'a1b2c3d4e5f6', ext: 'exe' }] };
  const fake = (priv) => () => async (u) => Readable.from([Buffer.from(u.endsWith('danh-muc.json') ? JSON.stringify(list) : u.includes('/contents/') ? 'tep' : JSON.stringify({ private: priv }))]);
  const who = { repo: 'https://github.com/a/b.git', token: 't' };
  await assert.rejects(PK.refresh(who, krDir, fake(false)), /công khai/);
  await assert.rejects(PK.refresh({ repo: 'a/../b', token: 't' }, krDir, fake(true)), /Tên repo/);
  const got = await PK.refresh(who, krDir, fake(true));
  assert(got.fonts.length === 1 && got.motion.length === 1 && !/[<>]/.test(got.fonts[0].name) && got.motion[0].thumb === '');
  assert(PK.cached(krDir, 'a/b').motion.length === 1 && PK.cached(krDir, 'a/khac').motion.length === 0);
  const mo = await PK.getMotion(who, got.motion[0], krDir, () => {}, fake(true));
  assert(fs.readFileSync(mo.src, 'utf8') === 'tep' && fs.existsSync(path.join(krDir, 'a1b2c3d4e5f6.webm')));
  const https = require('https');
  const realGet = https.get;
  const sent = [];
  https.get = (url, opt, cb) => { sent.push([new URL(url).hostname, opt.headers.Authorization]); const first = sent.length === 1; cb(Object.assign(Readable.from(['x']), { statusCode: first ? 302 : 200, headers: first ? { location: 'https://raw.githubusercontent.com/x' } : {} })); return { on() {} }; };
  try {
    await PK.getter('bi-mat')('https://api.github.com/x');
    assert.deepStrictEqual(sent, [['api.github.com', 'Bearer bi-mat'], ['raw.githubusercontent.com', undefined]]);
    await assert.rejects(PK.getter('bi-mat')('https://example.com/x'), /không hợp lệ/);
  } finally { https.get = realGet; }
  // Kho mã đổi tên: GitHub trả 301, app phải đi theo và vẫn thấy bản mới
  try {
    const asked = [];
    https.get = (opt, cb) => { asked.push(opt.path); const old = asked.length === 1; cb(Object.assign(Readable.from([old ? '{}' : JSON.stringify({ tag_name: 'v9.9.9', html_url: 'x', assets: [] })]), { statusCode: old ? 301 : 200, headers: old ? { location: 'https://api.github.com/repositories/15/releases/latest' } : {}, setEncoding() {} })); return { on() {} }; };
    const up = await require('../electron/updater-service').checkForUpdates({ currentVersion: '1.0.0', localUpdatesDir: path.join(os.tmpdir(), 'khong-co'), githubRepo: 'a/ten-cu' });
    assert.deepStrictEqual(asked, ['/repos/a/ten-cu/releases/latest', '/repositories/15/releases/latest']);
    assert.strictEqual(up.hasUpdate, true, 'Kho đổi tên vẫn phải thấy bản mới');
  } finally { https.get = realGet; }
  fs.rmSync(krDir, { recursive: true, force: true });

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`  OK ${all.length} tai nguyen, Pixabay, Freesound, mo hinh, phu de, ha nhac, chia o, bam vat, can mau, tu khoa`);
};
if (require.main === module) module.exports().catch((e) => { console.error(e); process.exit(1); });
