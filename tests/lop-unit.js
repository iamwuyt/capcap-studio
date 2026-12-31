// Lõi các công cụ quanh người nói: mặt nạ theo thời gian, lớp người, chọn câu, tránh mặt, bộ nhớ đệm, bộ lọc xuất
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const L = require('../renderer/js/lop-core');
const engine = require('../electron/ffmpeg-engine');
const { keep } = require('../electron/media-tools');

module.exports = async function run() {
  console.log('--- Quanh nguoi noi ---');
  // Mốc mặt nạ: nội suy đều, đường bám rút gọn vẫn đúng
  const path1 = Array.from({ length: 151 }, (_, i) => [i / 30, 0.5 + 0.2 * Math.sin(i / 20), 0.5, 1 + i / 600]);
  const kf = L.keysFromTrack(path1, 2, 3);
  assert(kf.length > 3 && kf.length < 40, `So moc ${kf.length}`);
  for (const [t, x, , s] of path1) { const k = L.maskAt({ kf }, t + 2); assert(Math.abs(k.x - (x - path1[30][1])) < 0.004 && Math.abs(k.s - s / path1[30][3]) < 0.02, `Lech tai ${t}`); }
  assert(Math.abs(L.maskAt({ kf }, 3).x) < 0.002, 'Luc ve phai dung yen');
  const m = L.putKey({ kf: [{ t: 0, x: 0, y: 0, s: 1, r: 0 }, { t: 2, x: 0.4, y: 0, s: 1, r: 0 }] }, 1, { y: 0.1 });
  assert.deepStrictEqual(m.kf[1], { t: 1, x: 0.2, y: 0.1, s: 1, r: 0 });
  // Đổi tốc độ, cắt đầu clip: mặt nạ vẫn theo giây của tệp nguồn
  assert.strictEqual(L.maskTime({ type: 'video', trimStart: 3, speed: 2 }, 1.5), 6);
  const ring = Array.from({ length: 200 }, (_, i) => ({ x: 0.5 + 0.3 * Math.cos((i / 199) * 6.283), y: 0.5 + 0.3 * Math.sin((i / 199) * 6.283) }));
  const thin = L.thinPoints(ring);
  assert(thin.length >= 8 && thin.length < 40);
  assert(L.wipeAt({ p: L.wipePlan('quet', 4) }, 0) === 1 && L.wipeAt({ p: L.wipePlan('quet', 4) }, 4) === 0);

  // Lớp người: chỉ dựng ở đoạn cần, đúng giây nguồn, hai clip cùng nguồn dùng chung phần đã tách
  const v = { id: 'v', type: 'video', track: 'V1', filePath: 'a.mp4', start: 2, duration: 6, trimStart: 1, speed: 2, keyframes: [{ t: 0, scale: 100 }], matte: [] };
  const back = { id: 'b', type: 'image', track: 'V2', filePath: 'b.png', start: 3, duration: 2, behindPerson: true };
  const miss = L.missing([v, back]);
  assert(miss.length === 1 && miss[0].from === 3 && miss[0].dur === 4, JSON.stringify(miss));
  v.matte = [{ src: 'a.mp4', from: 2.6, dur: 4.8, file: 'n.webm' }];
  assert.strictEqual(L.missing([v, back]).length, 0);
  const [p] = L.persons([v, back]);
  assert(p.start === 3 && p.duration === 2 && p.t0 === 1 && p.trimStart === 0.4 && p.filePath === 'n.webm' && p.hasAudio === false, JSON.stringify(p));
  assert.strictEqual(L.missing([{ ...v, filePath: 'khac.mp4' }, back]).length, 1, 'Doi tep nguon phai tach lai');
  assert.strictEqual(L.missing([v, back], null, () => false).length, 1, 'Mat tep dem phai tach lai');
  assert.strictEqual(L.missing([{ ...v, effect: 'zoom_in' }, back])[0].dur, 12, 'Hieu ung theo thoi gian phai tach tron clip');
  const all = L.expand([v, back, { id: 't', type: 'text', track: 'T1', start: 0, duration: 9, art: { kind: 'frame', bar: true, full: true } }, { id: 'o', type: 'text', track: 'T2', start: 2, duration: 3, art: { kind: 'orbit' } }]);
  assert.deepStrictEqual(all.map((c) => c.id), ['v', 'b', 't', 't~chay', 'o~sau', 'o', 'v~nguoi0']);
  assert(all[6].start === 2.8 && all[6].duration === 2.2, 'Cho chua tach thi bo trong, cho da tach van dung');
  assert(all[2].duration === 8 && all[4].behind && !all[5].behind);
  const order = [{ track: 'V3' }, p, back, { track: 'V1' }].map((c, i) => [L.level(c, Number(String(c.track).slice(1))), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  assert.deepStrictEqual(order, [3, 2, 1, 0]);
  const plain = [{ id: 'x', type: 'video', track: 'V1' }];
  assert.strictEqual(L.expand(plain), plain, 'Du an khong dung thi khong doi gi');

  // Vòng quay: nửa sau nửa trước, ảnh gần to hơn
  const spots = [0, 0.25, 0.5, 0.75].map((k) => L.orbitAt({ secs: 4, radius: 40, tilt: 20 }, 0, 1, k * 4));
  assert(spots[0].z > 0.99 && spots[2].z < -0.99 && spots[0].k > spots[2].k && Math.abs(spots[1].x - 0.4) < 1e-6);

  // Chọn câu
  const lines = ['Xin chào các bạn', 'Giảm 50% chi phí là điều quan trọng nhất', 'ờ thì', 'Đừng bao giờ mắc sai lầm này'].map((text, i) => ({ text, start: i * 5, duration: 3 }));
  assert.deepStrictEqual(L.keyLines(lines, 2).map((l) => l.i), [1, 3]);

  // Phóng vào mặt: không lộ mép, chạy lại không chồng
  const base = { posX: 0, posY: 0, scale: 100, opacity: 100 };
  const to = L.punchTo(base, { w: 540, h: 960 }, { x: 200, y: -300 }, 540, 960, 1.3);
  assert(to.scale === 130 && Math.abs(to.posX) <= 81.01 && Math.abs(to.posY) <= 144.01 && to.posX < 0 && to.posY > 0, JSON.stringify(to));
  const keys = L.punchKeys(() => base, 1, 3, 6, (k) => L.punchTo(k, { w: 540, h: 960 }, null, 540, 960, 1.2), base);
  assert(keys.length === 4 && keys[0].scale === 100 && keys[1].scale === 120 && keys[3].scale === 100);
  assert.deepStrictEqual(L.mergeKeys(keys, keys), keys);

  // Chữ tránh mặt: dời khỏi mặt, đứng yên qua nhiều câu, chỉ đổi khi vướng
  const box = { x: 0.3, y: 0.4, w: 0.4, h: 0.25 };
  const y = L.freeY([box], 0.8, 0.1, 50);
  assert(L.yHit([box], 0.8, 0.1, y / 100) < 1e-5 && y > 65, String(y));
  assert.strictEqual(L.freeY([box], 0.8, 0.1, 80), 80, 'Khong vuong thi khong dong vao');
  const low = { x: 0.3, y: 0.68, w: 0.4, h: 0.2 };
  const ys = L.settle([{ boxes: [box], w: 0.8, h: 0.1, x: 0.5, y: 50 }, { boxes: [box], w: 0.6, h: 0.08, x: 0.5, y: 50 }, { boxes: [low], w: 0.8, h: 0.1, x: 0.5, y: 50 }]);
  assert(ys[0] === ys[1] && L.yHit([low], 0.8, 0.1, ys[2] / 100) < 1e-5, JSON.stringify(ys));
  const frames = Array.from({ length: 20 }, (_, i) => ({ faces: [{ x: 0.4 + i * 0.005, y: 0.3, w: 0.2, h: 0.15 }, ...(i === 3 ? [{ x: 0.05, y: 0.9, w: 0.05, h: 0.05 }] : [])] }));
  assert.strictEqual(L.faceZone(frames).length, 1, 'Khung nhan nham le te phai bo');

  // Ô người thu nhỏ: mặt nằm giữa ô, ô đúng góc
  const spot = L.pipPlace({ x: 0.4, y: 0.2, w: 0.2, h: 0.12 }, { w: 1080, h: 1920 }, 540, 960, 180, 'duoi-phai', 'tron');
  const k = (spot.scale / 100) * 0.5;
  const cx = 270 + spot.posX + (spot.box.x + spot.box.w / 2 - 0.5) * 1080 * k;
  assert(Math.abs(cx - (540 - 27 - 90)) < 0.6 && Math.abs(spot.box.w * 1080 * k - 180) < 0.6, JSON.stringify([spot, cx]));

  // Bộ nhớ đệm: khóa theo tệp nguồn, đổi tệp là khóa khác, chỉ nhận tệp từ thư mục công cụ
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab-lop-'));
  const [src, out, cache] = [path.join(dir, 'a.bin'), path.join(dir, 'ra'), path.join(dir, 'dem')];
  fs.mkdirSync(out);
  fs.writeFileSync(src, 'mot');
  assert.strictEqual(keep(cache, out, { src, key: ['x'] }).filePath, '');
  fs.writeFileSync(path.join(out, 'n.webm'), 'hinh');
  const got = keep(cache, out, { src, key: ['x'], from: path.join(out, 'n.webm') });
  assert(fs.readFileSync(got.filePath, 'utf8') === 'hinh' && keep(cache, out, { src, key: ['x'] }).filePath === got.filePath);
  assert.deepStrictEqual(keep(cache, out, { has: [got.filePath, path.join(dir, 'khong')] }).lost, [path.join(dir, 'khong')]);
  keep(cache, out, { src, key: ['m'], ext: 'json', data: [[0, []]] });
  assert.deepStrictEqual(keep(cache, out, { src, key: ['m'], ext: 'json' }).data, [[0, []]]);
  assert.throws(() => keep(cache, out, { src, key: ['x'], from: src }), /hợp lệ/);
  fs.writeFileSync(src, 'hai ba');
  assert.strictEqual(keep(cache, out, { src, key: ['x'] }).filePath, '');

  // Bộ lọc xuất: tệp mặt nạ khoét đúng, một khung thì giữ suốt clip
  const bin = engine.resolveBinary('ffmpeg');
  const mask = path.join(dir, 'm.mov');
  execFileSync(bin, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=white:s=90x160:r=30:d=0.034,format=rgba,geq=r=255:g=255:b=255:a=if(lt(X\\,45)\\,255\\,0)', '-frames:v', '1', '-c:v', 'png', mask]);
  const [lam, dop] = ['blue', 'red'].map((c) => { const f = path.join(dir, `${c}.png`); execFileSync(bin, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=${c}:s=180x320`, '-frames:v', '1', f]); return f; });
  const clip = (id, filePath, extra) => ({ id, type: 'image', filePath, start: 0, duration: 1, scale: 100, track: 'V1', hasAudio: false, ...extra });
  const file = path.join(dir, 'ra.mp4');
  await engine.exportTimeline({ width: 180, height: 320, previewWidth: 540, previewHeight: 960, fps: 30, codec: 'libx264', crf: 12, totalDuration: 1, outputPath: file, videoClips: [clip('a', lam)], overlayClips: [clip('b', dop, { track: 'V2', maskFile: mask })], audioClips: [], captions: [] }, () => {});
  const px = execFileSync(bin, ['-v', 'error', '-ss', '0.8', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const at = (x, y2) => [...px.subarray((y2 * 180 + x) * 3, (y2 * 180 + x) * 3 + 3)];
  assert(at(40, 160)[0] > 200 && at(140, 160)[2] > 200, `Mat na sai: ${at(40, 160)} ${at(140, 160)}`);
  console.log('  OK mat na, lop nguoi, chon cau, tranh mat, bo nho dem');
};
