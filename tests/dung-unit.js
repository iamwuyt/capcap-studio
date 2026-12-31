// Đợt 5: đường cong, cắt khung, tốc độ tự vẽ, màu, âm lượng, bàn trộn, nhiều máy quay. Đối chiếu bản xuất FFmpeg với công thức xem trước
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const D = require('../renderer/js/dung-core');
const M = require('../renderer/js/motion-fx-engine');
const Adjust = require('../renderer/js/adjust');
const E = require('../electron/ffmpeg-engine');
const Cam = require('../electron/cam-sync');
const Edit = require('../renderer/js/bridge-edit');
const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= tol, `${msg}: ${a} khác ${b}`);

module.exports = async () => {
  // ----- Đường cong -----
  for (const [id] of D.EASES) { near(D.ease(id, 0), 0, 1e-6, id); near(D.ease(id, 1), 1, 1e-6, id); }
  near(D.ease('deu', 0.3), 0.3, 1e-3, 'đều'); assert(D.ease('nay', 0.7) > 1 && D.ease('lay', 0.3) < 0 && D.ease('giu', 0.99) === 0);
  near(D.ease(undefined, 0.25), 0.0625, 1e-9, 'mặc định như trước'); assert.strictEqual(D.cleanEase('mem'), undefined); assert.strictEqual(D.cleanEase([1, 2]), undefined); assert.deepStrictEqual(D.cleanEase([2, 9, -1, 0]), [1, 2, 0, 0]);
  const kf = { duration: 4, keyframes: [{ t: 0, posX: 0, posY: 0, scale: 100, opacity: 100, e: 'ra' }, { t: 2, posX: 200, posY: 0, scale: 150, opacity: 50 }, { t: 4, posX: 0, posY: 90, scale: 100, opacity: 100 }], keys: { vol: [{ t: 1, v: 0, e: 'deu' }, { t: 3, v: -20 }], cut: [{ t: 0, v: [0, 0, 0, 0] }, { t: 4, v: [40, 0, 40, 0] }] } };
  const [L, R] = [JSON.parse(JSON.stringify(kf)), {}];
  D.splitKeys(L, R, 1.3, 4);
  for (const t of [0, 0.5, 1, 1.29]) near(M.evaluateKeyframes(L, t).posX, M.evaluateKeyframes(kf, t).posX, 1.5, `phần đầu ${t}`);
  for (const t of [1.31, 1.7, 2, 3, 3.9]) { near(M.evaluateKeyframes(R, t - 1.3).posX, M.evaluateKeyframes(kf, t).posX, 1.5, `phần sau ${t}`); near(D.at(R.keys.vol, t - 1.3), D.at(kf.keys.vol, t), 0.1, 'âm lượng'); near(D.at(R.keys.cut, t - 1.3)[0], D.at(kf.keys.cut, t)[0], 0.8, 'cắt khung'); }
  { const c = { duration: 5 }; D.setKey(c, 'vol', 1, 99); D.setKey(c, 'vol', 1.03, -5); assert.deepStrictEqual(c.keys.vol, [{ t: 1.03, v: -5, e: 'deu' }]); D.dropKey(c, 'vol', 1); assert(!c.keys); }

  // ----- Tốc độ tự vẽ: chạy được qua đúng các hàm cũ -----
  const ramp = D.rampId([[0, 1], [0.5, 0.25], [1, 4]]);
  assert.strictEqual(M.getSpeedAtProgress(ramp, 0.5), 0.25); assert(M.buildSpeedRampFfmpegExpr(ramp, 2).startsWith("setpts='("));
  assert.deepStrictEqual(D.rampPoints(D.rampId([[0.4, 99], ['x', 1]])), [[0, 10], [0.4, 10], [1, 10]]); assert.strictEqual(D.rampPoints('hero'), null);

  // ----- Màu -----
  assert.strictEqual(D.curvesOf({ curves: { m: [[0, 0], [1, 1]] } }), null); assert.strictEqual(D.hueLut({ hsl: { do: [0, 0, 0] } }), null);
  const inv = Adjust.gradeOf({ adjust: { curves: { m: [[0, 1], [1, 0]] } } });
  near(inv.curves[0][0], 1, 1e-6, 'đảo'); near(inv.curves[1][32], 0, 1e-6, 'đảo');
  { const f = D.curveFn([[0, 0], [0.3, 0.6], [0.6, 0.6], [1, 1]]); for (let i = 0; i <= 100; i++) { const y = f(i / 100); assert(y >= -1e-9 && y <= 1 + 1e-9); } near(f(0.45), 0.6, 1e-6, 'không vọt quá'); }
  const lut = D.hueLut({ hsl: { do: [0, -100, 0] } });
  const px = (r, g, b) => { const i = ((Math.round(b * 32) * 33 + Math.round(g * 32)) * 33 + Math.round(r * 32)) * 3; return Array.from(lut.data.slice(i, i + 3)); };
  { const [r, g, b] = px(1, 0, 0); assert(Math.max(r, g, b) - Math.min(r, g, b) < 0.02, 'đỏ thành xám'); assert.deepStrictEqual(px(0, 0, 1).map((v) => Math.round(v * 100)), [0, 0, 100]); assert.deepStrictEqual(px(0.5, 0.5, 0.5).map((v) => Math.round(v * 100)), [50, 50, 50]); }

  // ----- Bàn trộn -----
  { const p = {}; D.setMix(p, 'A1', { db: -6, pan: 250 }); D.setMix(p, 'master', { db: 3 }); assert.deepStrictEqual(D.mixOf(p, 'A1'), { db: -3, off: false, pan: 100 }); D.setMix(p, 'A1', { db: 0, pan: 0 }); D.setMix(p, 'master', { db: 0 }); assert(!p.mix); }
  assert.strictEqual(D.panFf(0), '');

  // ----- Cắt J, L -----
  assert.deepStrictEqual(D.jl({ start: 5, trimStart: 0.3, duration: 4, speed: 1 }, 1, 9, 6), { lead: 0.3, tail: 1.7, start: 4.7, trimStart: 0, duration: 6 });

  // ----- Nhiều máy quay -----
  const cuts = D.autoCuts([0, 1].map((i) => Array.from({ length: 200 }, (_, k) => (Math.floor(k / 50) % 2 === i ? -20 : -55))), 0.1, 2);
  assert.deepStrictEqual(cuts.map((c) => c.cam), [0, 1, 0, 1]); cuts.slice(1).forEach((c, i) => near(c.t, (i + 1) * 5, 0.8, 'mốc đổi máy'));

  // ----- Lệnh của Agent -----
  { const c = { id: 'a', type: 'video', start: 0, duration: 4, name: 'x' }; const notes = []; Edit.apply({ clips: [c] }, c, { cut: { left: 20, right: 200 }, keys: { vol: [[0, 0], [2, -12, 'giu']], la: [[0, 1]] }, speedRamp: [[0, 1], [1, 3]], adjust: { curves: { m: [[0, 0], [0.5, 0.7], [1, 1]], z: 1 }, hsl: { do: [10, 500, 0], la: [1, 1, 1] } }, keyframes: [{ t: 0, scale: 100, e: 'nay' }, { t: 1, scale: 200 }] }, notes); assert.deepStrictEqual(notes, []); assert.deepStrictEqual(c.cut, [20, 0, 95, 0]); assert.strictEqual(c.keys.vol[1].e, 'giu'); assert(!c.keys.la && c.speedRamp === 'c:0,1;1,3' && c.adjust.hsl.do[1] === 100 && !c.adjust.hsl.la && !c.adjust.curves.z && c.keyframes[0].e === 'nay', JSON.stringify(c)); }

  // ===== XUẤT THẬT RỒI ĐO =====
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab_dung_'));
  const ff = E.resolveBinary('ffmpeg');
  const run = (a) => execFileSync(ff, ['-v', 'error', '-y', ...a]);
  const f = (n) => path.join(dir, n);
  run(['-f', 'lavfi', '-i', 'color=c=white:s=360x640:r=30:d=4', '-f', 'lavfi', '-i', 'sine=440:d=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f('trang.mp4')]);
  run(['-f', 'lavfi', '-i', 'color=c=0xC83232:s=360x640:r=30:d=4', '-c:v', 'libx264', '-qp', '4', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709', f('do.mp4')]);
  run(['-f', 'lavfi', '-i', 'sine=440:d=6:r=48000', '-ac', '2', f('tieng.wav')]);
  const gray = (file, t, w = 90, h = 160) => { const b = spawnSync(ff, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout; assert.strictEqual(b.length, w * h * 3, `đọc khung ${t}`); return (x, y) => [0, 1, 2].map((k) => b[(Math.floor(y * h) * w + Math.floor(x * w)) * 3 + k]); };
  const pcm = (file, from, dur) => { const b = spawnSync(ff, ['-v', 'error', '-ss', String(from), '-t', String(dur), '-i', file, '-ac', '2', '-ar', '48000', '-f', 'f32le', '-']).stdout; const o = [0, 0]; const n = Math.floor(b.length / 8); for (let i = 0; i < n; i++) { o[0] += b.readFloatLE(i * 8) ** 2; o[1] += b.readFloatLE(i * 8 + 4) ** 2; } return o.map((v) => 10 * Math.log10(v / n + 1e-12)); };
  const base = { width: 360, height: 640, fps: 30, crf: 12, totalDuration: 4, previewWidth: 540, previewHeight: 960, overlayClips: [], audioClips: [], captions: [], adjustmentClips: [] };
  const clip = (o) => ({ id: 'v', type: 'video', track: 'V1', filePath: f('trang.mp4'), start: 0, trimStart: 0, duration: 4, speed: 1, scale: 100, ...o });

  // Cắt khung đổi theo thời gian, đường cong quá đà
  const cutClip = clip({ keys: { cut: [{ t: 0, v: [0, 0, 0, 0], e: 'nay' }, { t: 2, v: [50, 0, 0, 25] }] } });
  await E.exportTimeline({ ...base, videoClips: [cutClip], outputPath: f('cat.mp4') });
  for (const t of [0.5, 1, 1.5, 3]) {
    const g = gray(f('cat.mp4'), t); const r = D.cutAt(cutClip, t) || { x: 0, y: 0, w: 1, h: 1 };
    const [a, b] = [g(Math.min(0.99, r.x + 0.05), 0.1), r.x > 0.06 ? g(r.x - 0.05, 0.1) : [0]];
    assert(a[0] > 200 && b[0] < 60, `cắt khung lệch tại ${t}: ${a} ${b} ${JSON.stringify(r)}`);
    if (r.y + r.h < 0.95) assert(g(0.9, r.y + r.h + 0.03)[0] < 60 && g(0.9, r.y + r.h - 0.03)[0] > 200, `mép dưới ${t}`);
  }
  // Độ mờ và cỡ theo đường cong riêng
  const move = clip({ keyframes: [{ t: 0, posX: 0, posY: 0, scale: 40, opacity: 100, e: 'vao' }, { t: 3, posX: 0, posY: 0, scale: 100, opacity: 40 }] });
  await E.exportTimeline({ ...base, videoClips: [move], outputPath: f('mo.mp4') });
  for (const t of [0.5, 1.5, 2.5, 3.5]) { const g = gray(f('mo.mp4'), t); const v = M.evaluateKeyframes(move, t); near(g(0.5, 0.5)[0], v.opacity * 2.55, 8, `độ mờ ${t}`); const half = v.scale / 200; if (half < 0.46) assert(g(0.5 + half - 0.03, 0.5)[0] > g(0.5 + half + 0.03, 0.5)[0] + 60, `cỡ ${t}`); }
  // Độ mạnh lớp màu theo thời gian
  const look = { id: 'l', type: 'adjustment', track: 'F1', start: 1, duration: 3, adjust: { curves: { m: [[0, 0], [1, 0]] } }, keys: { strength: [{ t: 0, v: 0, e: 'deu' }, { t: 2, v: 100 }] } };
  await E.exportTimeline({ ...base, videoClips: [clip({})], adjustmentClips: [look], outputPath: f('manh.mp4') });
  for (const [t, want] of [[0.5, 255], [1.5, 191], [2, 128], [2.5, 64], [3.5, 0]]) near(gray(f('manh.mp4'), t)(0.5, 0.5)[0], want, 9, `độ mạnh ${t}`);
  // Chỉnh từng màu khớp bảng màu, đường cong khớp công thức
  for (const [name, adjust] of [['tung-mau', { hsl: { do: [60, -30, 20] } }], ['duong-cong', { curves: { m: [[0, 0], [0.5, 0.7], [1, 1]], b: [[0, 0.3], [1, 1]] } }]]) {
    await E.exportTimeline({ ...base, videoClips: [clip({ filePath: f('do.mp4'), adjust })], outputPath: f(`${name}.mp4`) });
    const src = gray(f('do.mp4'), 1)(0.5, 0.5); const got = gray(f(`${name}.mp4`), 1)(0.5, 0.5);
    let want;
    if (adjust.hsl) { const img = { data: Uint8ClampedArray.from([...src, 255]) }; require('../renderer/js/color-voice-tts').applyLutToImageData(img, D.hueLut(adjust), 1); want = [...img.data].slice(0, 3); } else { const c = D.curvesOf(adjust); want = src.map((v, i) => c[i](v / 255) * 255); }
    got.forEach((v, i) => near(v, want[i], 7, `${name} kênh ${i} (${got} / ${want.map(Math.round)})`));
    assert(want.some((v, i) => Math.abs(v - src[i]) > 15), name);
  }
  assert(!fs.readdirSync(os.tmpdir()).some((x) => x.startsWith(`framelab_mau_${process.pid}_`)), 'Còn tệp màu tạm');
  // Âm lượng theo điểm, bàn trộn, lệch trái phải
  const song = { id: 'a', type: 'audio', track: 'A1', filePath: f('tieng.wav'), start: 0, trimStart: 0, duration: 4, speed: 1, volumeDb: 0, volume: 100, hasAudio: true };
  const sound = async (n, o) => { await E.exportTimeline({ ...base, videoClips: [clip({ volumeDb: -60, volume: 0 })], audioClips: [{ ...song, ...o }], outputPath: f(n) }); return f(n); };
  const plain = pcm(await sound('goc.mp4', {}), 1, 0.2)[0];
  { const k = { vol: [{ t: 0, v: 0, e: 'deu' }, { t: 2, v: -24, e: 'deu' }, { t: 4, v: 0 }] }; const p = await sound('diem.mp4', { keys: k }); for (const t of [0.5, 1, 2, 3]) near(pcm(p, t - 0.02, 0.04)[0] - plain, D.at(k.vol, t), 0.7, `âm lượng ${t}`); }
  { const p = await sound('tron.mp4', { mixDb: -10, pan: -100 }); const [l, r] = pcm(p, 1, 0.3); assert(r < -70, `phải còn tiếng ${r}`); near(l - plain, -10 + 6.02, 0.6, 'dồn trái'); }
  { const k = Math.SQRT1_2; const p = await sound('nua.mp4', { pan: 50 }); const [l, r] = pcm(p, 1, 0.3); near(l - plain, 20 * Math.log10(k), 0.4, 'trái'); near(r - plain, 20 * Math.log10(1 + k), 0.4, 'phải'); }
  // Khớp tiếng ba máy, máy ba thu xa và ồn
  let s = 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const lv = Array.from({ length: 400 }, () => (rnd() < 0.35 ? 0.02 : rnd()));
  const wav = (n, from, dur, k, noise) => { const N = Math.round(dur * 8000); const b = Buffer.alloc(44 + N * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 2, 40); for (let i = 0; i < N; i++) { const at = from + i / 8000; b.writeInt16LE(Math.round(((Math.sin(i * 1.7) * lv[Math.floor(at * 7)] * k) + (rnd() - 0.5) * noise) * 20000), 44 + i * 2); } fs.writeFileSync(f(n), b); return f(n); };
  const r = await Cam.sync(ff, [wav('m1.wav', 10, 25, 1, 0.01), wav('m2.wav', 6.5, 30, 0.8, 0.02), wav('m3.wav', 14.2, 20, 0.15, 0.05)]);
  near(r.cams[1].at, 3.5, 0.03, 'máy 2'); near(r.cams[2].at, -4.2, 0.03, 'máy 3'); assert(r.cams.every((c) => c.ok), JSON.stringify(r.cams.map((c) => c.ok)));
  { // Hai buổi quay khác nhau không được coi là khớp
    const talk = (seed) => { let q = seed; const rr = () => { q = (q * 48271) % 2147483647; return q / 2147483647; }; const o = new Float32Array(8000 * 40); let i = 0; while (i < o.length) { const n = Math.round(8000 * (0.06 + rr() * 0.3)); const k = rr() < 0.35 ? 0.02 : rr(); for (let e = Math.min(o.length, i + n); i < e; i++) o[i] = (rr() - 0.5) * k; } return o; };
    for (const [a, b] of [[11, 22], [33, 44], [55, 66]]) assert(!D.offsetOf(talk(a), talk(b), 8000).ok, `khác buổi ${a}`);
    const a = talk(77); const o = D.offsetOf(a, a.slice(8000 * 5), 8000); assert(o.ok && Math.abs(o.sec - 5) < 0.02);
  }
  await assert.rejects(() => Cam.sync(ff, [f('m1.wav'), f('do.mp4')]), /không có tiếng/); await assert.rejects(() => Cam.sync(ff, [f('m1.wav')]), /2 đến 9/);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('  OK Dựng chuyên sâu: đường cong, cắt khung, độ mạnh, tốc độ tự vẽ, màu, âm lượng, bàn trộn, J/L, nhiều máy quay');
};
if (require.main === module) module.exports().catch((err) => { console.error(err); process.exit(1); });
