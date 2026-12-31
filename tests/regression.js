// Kiểm thử hồi quy bằng tệp thật: xuất FFmpeg thật, đọc lại màu điểm ảnh và thời lượng
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

module.exports = async function runRegression({ rootDir, ffmpegEngine, aiService, aiRouter, updater }) {
  const CaptionAss = require('../renderer/js/caption-ass');
  const Html = require('../renderer/js/html-safe');
  const ff = ffmpegEngine.resolveBinary('ffmpeg');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab_reg_'));
  const M = path.join(tmp, 'media');
  fs.mkdirSync(M);
  const run = (args) => execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', ...args], { timeout: 60000, windowsHide: true });
  const file = (n) => path.join(M, n);
  const src = (name, color) => run(['-f', 'lavfi', '-i', `color=c=${color}:s=360x640:r=30:d=3`, '-f', 'lavfi', '-i', 'sine=440:r=48000:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', file(name)]);
  src('red.mp4', 'red');
  src('green.mp4', '0x00ff00');
  run(['-f', 'lavfi', '-i', 'color=c=blue:s=360x640', '-frames:v', '1', file('blue.png')]);
  run(['-f', 'lavfi', '-i', 'color=c=white:s=360x640:r=30:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', file('silent.mp4')]);
  run(['-f', 'lavfi', '-i', 'sine=440:r=44100:d=1', file('tone.wav')]);
  run(['-f', 'lavfi', '-i', 'color=c=red:s=360x640:r=30:d=6', '-f', 'lavfi', '-i', 'sine=440:r=48000:d=6', '-af', "volume=0:enable='between(t,2,4)'", '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', file('lang.mp4')]);
  const invert = ['LUT_3D_SIZE 2', '1 1 1', '0 1 1', '1 0 1', '0 0 1', '1 1 0', '0 1 0', '1 0 0', '0 0 0'].join('\n');

  const clip = (name, o = {}) => ({ filePath: file(name), type: 'video', track: 'V1', start: 0, trimStart: 0, duration: 1, speed: 1, volume: 100, scale: 100, opacity: 100, ...o });
  let n = 0;
  const exportVideo = async (job) => {
    const outputPath = path.join(tmp, `out_${++n}.mp4`);
    const r = await ffmpegEngine.exportTimeline({ width: 180, height: 320, fps: 30, codec: 'libx264', crf: 14, preset: 'ultrafast', audioClips: [], ...job, outputPath });
    assert(r && r.ok !== false && fs.existsSync(outputPath), `Xuất lỗi: ${JSON.stringify(r).slice(0, 400)}`);
    return outputPath;
  };
  const rgb = (f, t, x, y) => [...run(['-ss', String(t), '-i', f, '-frames:v', '1', '-vf', `scale=in_color_matrix=bt709,format=rgb24,crop=1:1:${x}:${y}:exact=1`, '-f', 'rawvideo', '-'])];
  const near = (got, want, msg, tol = 14) => assert(got.length === 3 && got.every((v, i) => Math.abs(v - want[i]) <= tol), `${msg}: ra ${got}, cần ${want}`);
  const volume = (f, ss, d) => Number(/mean_volume: ([-\d.]+)/.exec(spawnSync(ff, ['-ss', String(ss), '-t', String(d), '-i', f, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)[1]);
  const RED = [253, 0, 0];
  const BLACK = [0, 0, 0];
  const dur = async (f) => Number((await ffmpegEngine.probeMedia(f)).duration);

  try {
    console.log('--- 16. Kiem thu hoi quy: xuat FFmpeg that va doc lai diem anh ---');
    let f = await exportVideo({ videoClips: [clip('red.mp4', { mask: { shape: 'circle', scale: 60 } })] });
    near(rgb(f, 0.5, 90, 160), RED, 'Giữa mặt nạ tròn');
    near(rgb(f, 0.5, 4, 4), BLACK, 'Ngoài mặt nạ tròn');
    f = await exportVideo({ videoClips: [clip('red.mp4')], overlayClips: [clip('green.mp4', { track: 'V2', chromaKey: { enabled: true, color: '#00ff00' } })] });
    near(rgb(f, 0.5, 90, 160), RED, 'Tách nền V2 phải lộ V1');
    f = await exportVideo({ videoClips: [clip('red.mp4', { scale: 50, posX: 0, opacity: 50 })] });
    near(rgb(f, 0.5, 4, 160), BLACK, 'Thu nhỏ V1 phải lộ nền đen');
    near(rgb(f, 0.5, 90, 160), [126, 0, 0], 'Độ mờ V1 50%');
    f = await exportVideo({ videoClips: [clip('red.mp4', { duration: 2, scale: 40, keyframes: [{ t: 0, posX: 0, posY: -300, scale: 40, opacity: 100 }, { t: 2, posX: 0, posY: 300, scale: 40, opacity: 100 }] })] });
    near(rgb(f, 0.1, 90, 70), RED, 'Keyframe lúc đầu ở phía trên');
    near(rgb(f, 1.85, 90, 70), BLACK, 'Keyframe lúc cuối đã rời đi');
    near(rgb(f, 1.85, 90, 250), RED, 'Keyframe lúc cuối ở phía dưới');
    f = await exportVideo({ videoClips: [clip('silent.mp4', { duration: 2 })], overlayClips: [clip('red.mp4', { track: 'V2', start: 1, scale: 50 })] });
    assert(volume(f, 0, 0.8) < -80 && volume(f, 1.15, 0.7) > -40, 'Tiếng của V2 phải vào đúng lúc');
    f = await exportVideo({ videoClips: [clip('red.mp4'), clip('blue.png', { type: 'image', start: 3, hasAudio: false })] });
    near(rgb(f, 2, 90, 160), BLACK, 'Khoảng trống trên V1');
    assert(Math.abs((await dur(f)) - 4) < 0.05, 'Thời lượng phải giữ khoảng trống');
    f = await exportVideo({ videoClips: [clip('red.mp4', { duration: 2, speedRamp: 'montage' }), clip('red.mp4', { start: 2, duration: 1, speed: 2 })] });
    assert(Math.abs((await dur(f)) - 3) < 0.05, 'Đổi tốc độ không được lệch thời lượng');
    console.log('  OK 16A: mat na, tach nen, thu phong, do mo, keyframe, tieng V2, khoang trong, toc do');

    // Chuyển cảnh đứng sau chỗ cắt thẳng hoặc khoảng trống từng làm FFmpeg báo lệch mốc thời gian
    f = await exportVideo({ fps: 60, videoClips: [clip('red.mp4'), clip('silent.mp4', { start: 1 }), clip('green.mp4', { start: 2, transition: 'fade' }), clip('red.mp4', { start: 3 }), clip('green.mp4', { start: 4, transition: 'wipeleft' })], audioClips: [clip('tone.wav', { type: 'audio', duration: 5 })] });
    assert(Math.abs((await dur(f)) - 5) < 0.05, 'Cắt thẳng rồi chuyển cảnh: sai thời lượng');
    near(rgb(f, 2.8, 90, 160), [0, 253, 0], 'Sau chuyển cảnh phải là clip thứ ba', 20);
    f = await exportVideo({ videoClips: [clip('red.mp4', { start: 1 }), clip('green.mp4', { start: 2, transition: 'fade' })] });
    assert(Math.abs((await dur(f)) - 3) < 0.05, 'Khoảng trống rồi chuyển cảnh: sai thời lượng');
    await assert.rejects(exportVideo({ videoClips: [clip('khongco.mp4')] }), /Không tìm thấy tệp nguồn: khongco\.mp4/);
    await assert.rejects(ffmpegEngine.exportTimeline({ width: 180, height: 320, videoClips: [clip('red.mp4')], outputPath: file('red.mp4') }), /trùng tệp nguồn/);
    console.log('  OK 16A2: chuyen canh sau cho cat thang, bao loi tep nguon');

    const freeAudio = require('../electron/free-audio.js');
    assert(freeAudio.isAllowedUrl('https://prod-1.storage.jamendo.com/a.mp3') && !freeAudio.isAllowedUrl('http://jamendo.com/a') && !freeAudio.isAllowedUrl('https://jamendo.com.evil.io/a'));
    assert(/license=cc0%2Cpdm%2Cby(&|$)/.test(freeAudio.buildSearchUrl({ q: 'vui', kind: 'music' })));
    const Lib = require('../renderer/js/library-catalog.js');
    for (const it of [...Lib.MUSIC, ...Lib.SFX, ...Lib.STICKERS]) assert(fs.existsSync(path.join(__dirname, '..', 'assets', 'library', it.file)), `Thiếu ${it.file}`);
    console.log('  OK 16A3: thu vien du tep, tim nhac online chi nhan nguon cho phep');

    const weird = path.join(tmp, "Thư mục O'Brien, [1];100%");
    fs.mkdirSync(weird);
    const cube = path.join(weird, "mau d'or.cube");
    fs.writeFileSync(cube, invert);
    fs.copyFileSync(file('red.mp4'), path.join(weird, "clip's.mp4"));
    for (const [q, want] of [[0, RED], [50, [126, 126, 126]], [100, [0, 255, 255]]]) {
      f = await exportVideo({ videoClips: [clip('red.mp4', { filePath: path.join(weird, "clip's.mp4"), lutPath: cube, lutIntensity: q })] });
      near(rgb(f, 0.5, 90, 160), want, `LUT ${q}% với đường dẫn có dấu nháy`);
    }
    console.log('  OK 16B: duong dan co dau nhay don, cuong do LUT 0/50/100');

    const cap = (o) => ({ type: 'text', track: 'T1', text: 'HHHHHH', start: 0, duration: 1, fontFamily: 'Anton', fontSize: 90, color: '#ffffff', strokeWidth: 0, ...o });
    const plain = CaptionAss.buildCaptionAss([cap({})], {});
    const kara = CaptionAss.buildCaptionAss([cap({ track: 'T2', karaoke: true })], {});
    assert(!plain.includes('\\kf') && kara.includes('\\kf'), 'Thẻ \\kf chỉ dành cho clip Karaoke');
    const mixed = CaptionAss.buildCaptionAss([cap({ color: '#112233', strokeColor: '#445566', alignH: 'left', fontFamily: 'Lobster' }), cap({ track: 'T2', karaoke: true })], {}).split('\n').filter((l) => l.startsWith('Dialogue'));
    const normal = mixed.filter((l) => l.startsWith('Dialogue: 1'));
    assert(normal.length > 0 && normal.every((l) => !l.includes('\\kf') && l.includes('\\1c&H332211&') && l.includes('\\3c&H665544&') && l.includes('\\an4')), 'Câu thường phải giữ màu, viền, căn lề riêng');
    assert.strictEqual(new Set(mixed.map((l) => /\\fn([^\\]+)/.exec(l)[1])).size, 2, 'Mỗi clip phải giữ phông riêng');
    const long = CaptionAss.buildCaptionAss([cap({ karaoke: true, text: 'Sẵn sàng xuất sắc nét ngay lập tức' })], {}).split('\n').filter((l) => l.startsWith('Dialogue'));
    assert(long.length > 1 && long.every((l) => l.includes('\\kf')), 'Karaoke dài phải xuống dòng');
    assert.strictEqual(new Set(long.map((l) => /\\pos\([^,]+,([^)]+)\)/.exec(l)[1])).size, long.length, 'Mỗi dòng Karaoke phải có chỗ riêng');
    // Hiệu ứng nào cũng phải giữ màu chữ đã chọn, trừ hai bóng lệch của Glitch
    const Cat = require('../renderer/js/catalog.js');
    const ids = new Set(Cat.TEXT_EFFECTS.flatMap((e) => [e.id, ...(e.same || [])]));
    for (const a of Cat.CAPTION_ANIMATIONS) assert(ids.has(a.id), `Hiệu ứng cũ ${a.id} phải thuộc một nhóm`);
    for (const id of ids) {
      const ass = CaptionAss.buildCaptionAss([cap({ text: 'Một hai ba', color: '#336699', captionAnim: id, karaoke: id === 'karaoke' })], {});
      const used = new Set([...ass.matchAll(/\\[12]c(&H[0-9A-F]{6}&)/g)].map((x) => x[1]));
      const allow = new Set(['&H996633&', ...(CaptionAss.isKaraoke({ captionAnim: id, karaoke: id === 'karaoke' }) ? ['&HFFFFFF&', '&HCCB399&'] : []), ...(id === 'glitch_neon' ? ['&HFFFF00&', '&H6E00FF&'] : [])]);
      for (const c of used) assert(allow.has(c), `Hiệu ứng ${id} tự đổi sang màu ${c}`);
      assert(used.has('&H996633&'), `Hiệu ứng ${id} phải dùng màu chữ đã chọn`);
    }
    const linesAt = (w) => new Set(CaptionAss.buildCaptionAss([cap({ text: 'Văn bản dài để thử xuống dòng', fontSize: 40, wrapWidth: w })], {}).split('\n').filter((l) => l.startsWith('Dialogue')).map((l) => /\\pos\([^,]+,([^)]+)\)/.exec(l)[1])).size;
    assert(linesAt(100) < linesAt(45) && linesAt(45) < linesAt(15), 'Thu hẹp chiều ngang thì phải thêm dòng');
    const count = (file2, test) => {
      const buf = run(['-ss', '0.5', '-i', file2, '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709,format=rgb24', '-f', 'rawvideo', '-']);
      let c = 0;
      let sumY = 0;
      for (let i = 0; i < buf.length; i += 3) if (test(buf[i], buf[i + 1], buf[i + 2])) { c++; sumY += Math.floor(i / 3 / 180); }
      return { c, y: c ? sumY / c : 0 };
    };
    const yellow = (r, g, b) => r > 180 && g > 180 && b < 90;
    f = await exportVideo({ videoClips: [clip('red.mp4')], captions: [cap({ color: '#ffff00', posY: -500 })] });
    const top = count(f, yellow);
    f = await exportVideo({ videoClips: [clip('red.mp4')], captions: [cap({ color: '#ffff00', posY: 0 })] });
    const low = count(f, yellow);
    assert(top.c > 200 && low.c > 200, `Chữ phải hiện đúng màu (${top.c}, ${low.c})`);
    assert(low.y - top.y > 120, 'Chữ phải theo đúng vị trí đã đặt');
    console.log('  OK 16C: phu de ASS theo tung clip, \\kf chi cho Karaoke');

    const cuts = path.join(M, 'canh.mp4');
    run(['-i', file('red.mp4'), '-i', file('green.mp4'), '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0', cuts]);
    const inside = await ffmpegEngine.detectScenes(cuts, 0.3, 2, 2);
    assert(inside.cuts.length === 1 && Math.abs(inside.cuts[0] - 3) < 0.15, `Mốc cảnh phải tính theo tệp gốc, ra ${inside.cuts}`);
    assert.deepStrictEqual((await ffmpegEngine.detectScenes(cuts, 0.3, 0, 2)).cuts, [], 'Không quét ngoài đoạn clip dùng');
    assert.strictEqual((await ffmpegEngine.detectScenes(cuts, 0.3, 0, 6, 1)).timedOut, true, 'Hết giờ phải được báo rõ');
    console.log('  OK 16D: quet canh gioi han theo doan va bao het gio');

    console.log('--- 17. Kiem thu hoi quy: cap nhat, giong doc, AI, HTML, dong goi ---');
    const upd = path.join(tmp, 'upd');
    fs.mkdirSync(upd);
    const exe = Buffer.from('bo cai gia');
    const sha = crypto.createHash('sha512').update(exe).digest('base64');
    fs.writeFileSync(path.join(upd, 'FrameLab-Setup-1.8.0.exe'), exe);
    const yml = (name, sum) => fs.writeFileSync(path.join(upd, 'latest.yml'), `version: 1.8.0\npath: ${name}\nsha512: ${sum}\n`);
    yml('FrameLab-Setup-1.8.0.exe', sha);
    assert.strictEqual(updater.verifyLocalInstaller(upd, path.join(upd, 'FrameLab-Setup-1.8.0.exe')), true, 'sha512 đúng phải qua');
    yml('FrameLab-Setup-1.8.0.exe', crypto.createHash('sha512').update('khac').digest('base64'));
    assert.strictEqual(updater.verifyLocalInstaller(upd, path.join(upd, 'FrameLab-Setup-1.8.0.exe')), false, 'sha512 sai phải bị chặn');
    fs.writeFileSync(path.join(tmp, 'doc.exe'), exe);
    yml('../doc.exe', sha);
    assert.strictEqual(updater.verifyLocalInstaller(upd, path.join(tmp, 'doc.exe')), false, 'Đường dẫn .. phải bị chặn');
    const esc = await updater.checkForUpdates({ currentVersion: '1.7.1', localUpdatesDir: upd });
    assert(!esc.installerPath || path.dirname(path.resolve(esc.installerPath)) === path.resolve(upd), 'latest.yml không được trỏ ra ngoài');
    const { Readable } = require('stream');
    const updDir = path.join(tmp, 'capnhat');
    const sha256 = crypto.createHash('sha256').update(exe).digest('hex');
    const asset = { name: '../FrameLab-Setup-1.8.0.exe', url: 'x', size: exe.length, version: '1.8.0', sha256 };
    const pct = [];
    const pending = await updater.downloadUpdate(asset, updDir, (p) => pct.push(p), async () => Readable.from([exe]));
    assert.strictEqual(path.dirname(pending.file), updDir, 'Tệp tải về không được ra ngoài thư mục cập nhật');
    assert.strictEqual(pct.pop(), 100);
    assert.strictEqual(updater.readPending(updDir).version, '1.8.0');
    fs.appendFileSync(pending.file, 'x');
    assert.strictEqual(await updater.verifyPending(updater.readPending(updDir)), false, 'Tệp bị sửa sau khi tải phải bị chặn');
    await assert.rejects(updater.downloadUpdate({ ...asset, sha256: '0'.repeat(64) }, updDir, () => {}, async () => Readable.from([exe])));
    assert.strictEqual(updater.readPending(updDir), null, 'Tệp sai mã kiểm tra không được giữ lại');
    assert(updater.isGithubHost('https://release-assets.githubusercontent.com/a') && updater.isGithubHost('https://github.com/a'));
    assert(!updater.isGithubHost('https://github.com.evil.com/a') && !updater.isGithubHost('http://github.com/a') && !updater.isGithubHost('https://evilgithub.com/a'));
    const light = require('../electron/light-update.js');
    const store = path.join(tmp, 'goi');
    const put = (version, shell = 's1') => {
      const src = path.join(tmp, 'tai.goi');
      fs.writeFileSync(src, `goi ${version}`);
      return light.install(store, { file: src, version, shell, sha256: crypto.createHash('sha256').update(`goi ${version}`).digest('hex') });
    };
    put('1.9.0');
    assert.strictEqual(light.pick(store, '1.8.1', 's1').version, '1.9.0');
    const next = put('1.9.1');
    assert.strictEqual(light.pick(store, '1.8.1', 's1').version, '1.9.1');
    assert.deepStrictEqual(fs.readdirSync(store).sort(), ['capcap-1.9.1.asar', 'current.json'], 'Gói cũ phải được dọn');
    fs.appendFileSync(light.packagePath(store, next), 'x');
    assert.strictEqual(light.pick(store, '1.8.1', 's1'), null, 'Gói bị sửa không được chạy');
    for (const [base, shell, tries] of [['1.9.2', 's1', 0], ['1.8.1', 's2', 0], ['1.8.1', 's1', 2]]) {
      const i = put('1.9.2');
      light.saveTries(store, i, tries);
      assert.strictEqual(light.pick(store, base, shell), null, `Không được dùng gói: ${base} ${shell} ${tries}`);
    }
    console.log('  OK 17A2: goi cap nhat nhe kiem ma, dung vo, tu quay ve khi hong');
    console.log('  OK 17A: cap nhat kiem sha512 va sha256, chan duong dan .. va may chu la');

    const used = [];
    const fake = { edge: async (_t, v) => { used.push(`edge:${v}`); return { ok: true, buffer: Buffer.from('mp3') }; }, google: async () => { used.push('google'); return Buffer.from('mp3'); } };
    const { FREE_TTS_VOICES } = require('../renderer/js/color-voice-tts');
    const neural = FREE_TTS_VOICES.filter((v) => /Neural$/i.test(v.id));
    assert(neural.length > 0, 'Danh sách phải có giọng Neural');
    for (const v of neural) assert.strictEqual((await aiService.freeTextToSpeech({ text: 'xin chào', voice: v.id }, fake)).provider, 'edge-tts', v.id);
    assert.deepStrictEqual(used, neural.map((v) => `edge:${v.id}`), 'Giọng Neural phải đi qua Edge TTS');
    assert.strictEqual((await aiService.freeTextToSpeech({ text: 'xin chào', voice: 'gtts-vi' }, fake)).provider, 'google-free-tts');

    const e429 = aiService.apiError({ status: 429, headers: { 'retry-after': '30' }, json: { error: { message: 'het luot' } } }, 'Gemini');
    assert.strictEqual(e429.status, 429);
    assert.strictEqual(e429.retryAfter, 30);
    const res = await aiService.toResult(() => { throw aiService.apiError({ status: 503, json: null }, 'Groq'); });
    assert.deepStrictEqual([res.ok, res.status], [false, 503]);
    assert.deepStrictEqual([400, 401, 429, 500, 503].filter(aiRouter.isRotatableStatus), [429, 503], 'Chỉ 429 và 503 được xoay model');
    const counts = {};
    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'].map((id) => ({ id, provider: 'gemini', methods: ['generateContent'] }));
    const first = aiRouter.getCandidatesForFeature('script', models, { usageMap: counts })[0].id;
    aiRouter.markModelBlocked(counts, 'gemini', first, e429);
    assert.notStrictEqual(aiRouter.getCandidatesForFeature('script', models, { usageMap: counts })[0].id, first, 'Model hết lượt phải nhường chỗ');
    console.log('  OK 17B: Edge TTS Neural, ma loi HTTP, danh dau model het luot');

    const x = '"><img src=x onerror=alert(1)>';
    assert(!/[<>"]/.test(Html.escapeHtml(x)));
    const clean = Html.sanitizeProjectData({ project: { name: x, ratio: x }, clips: [{ id: x, start: 'NaN', duration: x, color: x, track: x, text: x }], mediaLibrary: [{ id: x, objectUrl: 'javascript:1' }] });
    assert(!/[<>"]/.test(clean.clips[0].id + clean.clips[0].color + clean.clips[0].track + clean.project.ratio) && clean.mediaLibrary[0].objectUrl === '');
    assert.strictEqual(clean.clips[0].text, x, 'Nội dung chữ phải giữ nguyên');
    console.log('  OK 17C: thoat HTML va lam sach du lieu du an');

    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.updateRepo, 'iamwuyt/capcap-studio');
    assert.strictEqual(pkg.devDependencies.electron, '^32.2.5');
    assert.strictEqual(pkg.devDependencies['electron-builder'], '^25.1.8');
    assert.strictEqual(pkg.build.win.signAndEditExecutable, true, 'Tắt cờ này thì .exe mất logo FrameLab');
    assert(pkg.build.asarUnpack.includes('assets/fonts/**/*'), 'libass cần đọc phông ngoài app.asar');
    for (const need of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) assert(fs.existsSync(path.join(rootDir, need)) && pkg.build.files.includes(need), `Thiếu ${need}`);
    for (const { file: face } of Object.values(CaptionAss.FONTS).map((v) => ({ file: `capsub-${v.face.slice(-2)}.ttf` }))) assert(fs.existsSync(path.join(rootDir, 'assets', 'fonts', face)), `Thiếu ${face}`);
    const readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
    assert(readme.includes('FrameLab-Setup-') && readme.includes('FrameLab.exe'));
    console.log('  OK 17D: package.json, giay phep, phong chu, README');

    console.log('--- 18. Kiem thu giao dien that trong Electron ---');
    let electronBin = '';
    try { electronBin = require('electron'); } catch (_) {}
    const headless = process.platform === 'linux' && !process.env.DISPLAY;
    const hasXvfb = headless && spawnSync('which', ['xvfb-run']).status === 0;
    if (!electronBin || !fs.existsSync(electronBin) || (headless && !hasXvfb)) {
      console.log('  BO QUA: may nay khong co Electron hoac man hinh, cac ca giao dien CHUA duoc chay');
      return;
    }
    const env = { ...process.env, FRAMELAB_TEST_DIR: tmp };
    delete env.ELECTRON_RUN_AS_NODE;
    const args = [path.join(__dirname, 'ui')];
    if (process.platform === 'linux') args.push('--no-sandbox', '--disable-gpu');
    const r = hasXvfb ? spawnSync('xvfb-run', ['-a', electronBin, ...args], { env, encoding: 'utf8', timeout: 1800000 }) : spawnSync(electronBin, args, { env, encoding: 'utf8', timeout: 1800000 });
    const lines = String(r.stdout || '').split(/\r?\n/).filter((l) => l.startsWith('UI_'));
    lines.forEach((l) => console.log(`  ${l.replace('UI_OK', 'OK').replace('UI_LOI', 'LOI')}`));
    assert.strictEqual(r.status, 0, `Kiểm thử giao diện lỗi (mã ${r.status}) ${String(r.stderr || '').slice(-600)}`);
    const fire = rgb(path.join(tmp, 'thuvien.mp4'), 1, 90, 172);
    assert(fire[0] > 200 && fire[1] > 90, `Nhãn dán phải có trong video xuất, ra ${fire}`);
    const pic = (args) => run([...args, '-frames:v', '1', '-vf', 'scale=90:160:flags=area:in_color_matrix=bt709,format=rgb24', '-f', 'rawvideo', '-']);
    [0.5, 1.2, 2.2, 3.1, 3.7].forEach((t, i) => {
      const a = pic(['-i', path.join(tmp, `goi${i}.jpg`)]);
      const b = pic(['-ss', String(t - 0.01), '-i', path.join(tmp, 'goi.mp4')]);
      const bad = a.reduce((n, v, k) => n + (Math.abs(v - b[k]) > 70 ? 1 : 0), 0) / a.length;
      assert(a.length === b.length && bad < 0.03, `Gói mẫu tại ${t}s lệch bản xem trước ${(bad * 100).toFixed(1)}%`);
    });
    // Khung xuất của Motion Graphics phải trùng khung xem trước
    const gray = (args) => run([...args, '-frames:v', '1', '-vf', 'scale=135:240,format=gray', '-f', 'rawvideo', '-']);
    const shotA = gray(['-i', path.join(tmp, 'mg.jpg')]);
    const shotB = gray(['-ss', '1.2', '-i', path.join(tmp, 'mg.mp4')]);
    const off = shotA.reduce((n, v, i) => n + (Math.abs(v - shotB[i]) > 60 ? 1 : 0), 0) / shotA.length;
    const white = shotB.reduce((n, v) => n + (v > 215 ? 1 : 0), 0);
    assert(white > 350 && off < 0.02, `Motion Graphics lệch bản xem trước: sáng ${white}, lệch ${(off * 100).toFixed(1)}%`);
    // Mẫu phối phông và tệp motion nền trong suốt của người dùng: xuất phải trùng khung xem trước
    const phA = pic(['-i', path.join(tmp, 'ph.jpg')]);
    const phB = pic(['-ss', '1', '-i', path.join(tmp, 'ph.mp4')]);
    const phOff = phA.reduce((n, v, k) => n + (Math.abs(v - phB[k]) > 60 ? 1 : 0), 0) / phA.length;
    const ben = (x) => [...phB.subarray((30 * 90 + x) * 3, (30 * 90 + x) * 3 + 3)];
    assert(phOff < 0.03, `Phông và motion của người dùng lệch bản xem trước ${(phOff * 100).toFixed(1)}%`);
    assert(ben(20)[2] > 200 && ben(20)[0] < 60 && ben(75)[0] > 200 && ben(75)[2] < 60, `Motion phải trong suốt nửa phải: ${ben(20)} ${ben(75)}`);
    near(rgb(path.join(tmp, 'nhom.mp4'), 1, 90, 160), RED, 'Clip nhóm: nửa đầu');
    near(rgb(path.join(tmp, 'nhom.mp4'), 3, 90, 160), [0, 0, 253], 'Clip nhóm: nửa sau');
    console.log('  OK Clip nhom xuat dung mau tung phan');
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
  }
};
