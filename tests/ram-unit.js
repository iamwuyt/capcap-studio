// Xuất timeline nhiều clip: dựng từng đoạn, giữ đúng số khung, dọn tệp tạm, không mở cả trăm tệp một lúc
const assert = require('assert');
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const E = require('../electron/ffmpeg-engine.js');
const FF = E.resolveBinary('ffmpeg');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab-ram-'));
const run = (a) => { const r = cp.spawnSync(FF, ['-v', 'error', '-y', ...a]); assert.strictEqual(r.status, 0, String(r.stderr)); };
const info = (f) => { const t = String(cp.spawnSync(FF, ['-i', f, '-map', '0:v', '-f', 'null', '-']).stderr); return Number(t.match(/frame=\s*(\d+)/g).pop().replace(/\D/g, '')); };
const inputs = (args) => args.filter((x) => x === '-i').length;
const at = (f, sec) => cp.spawnSync(FF, ['-v', 'error', '-ss', String(sec), '-i', f, '-frames:v', '1', '-vf', 'scale=out_range=pc:in_color_matrix=bt709,crop=2:2:88:158', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout.subarray(0, 3);

module.exports = async () => {
  const colors = ['red', 'green', 'blue', 'white'];
  const p = (n) => path.join(T, n);
  colors.forEach((c, i) => run(['-f', 'lavfi', '-i', `color=c=${c}:s=${i ? '180x320' : '2400x3200'}`, '-frames:v', '1', p(`${c}.png`)]));
  run(['-f', 'lavfi', '-i', 'color=c=yellow:s=180x320:r=30:d=2', '-f', 'lavfi', '-i', 'sine=440:d=2', '-pix_fmt', 'yuv420p', p('v.mp4')]);
  const clips = [];
  let t = 0;
  for (let i = 0; i < 26; i++) {
    const vid = i % 5 === 4;
    const d = [0.5, 0.4333, 0.7][i % 3];
    if (i === 15) t += 0.4;
    clips.push({ id: `c${i}`, type: vid ? 'video' : 'image', track: 'V1', filePath: p(vid ? 'v.mp4' : `${colors[i % 4]}.png`), start: Number(t.toFixed(4)), trimStart: 0, duration: d, speed: 1, scale: 100, volume: 100, hasAudio: vid, transition: i % 6 === 0 && i ? 'fade' : 'none' });
    t += d;
  }
  const job = { width: 180, height: 320, fps: 30, videoClips: clips, overlayClips: [], audioClips: [], captions: [], totalDuration: t, ratio: '9:16', outputPath: p('ra.mp4') };
  const parts = E.planParts(job);
  assert(parts.length >= 3 && parts.every((x) => x.clips.length <= 12));
  assert(parts.some((x) => x.lead), 'Có đoạn mở đầu bằng chuyển cảnh');
  assert.strictEqual(E.planParts({ ...job, videoClips: clips.slice(0, 5) }), null, 'Ít clip thì xuất một lượt');
  assert(Math.abs(parts.reduce((n, x) => Math.max(n, x.start + x.duration), 0) - t) < 0.001);
  const seen = [];
  await E.exportTimeline(job, (x) => seen.push(x.percent));
  assert(seen.every((v, i) => !i || v >= seen[i - 1]) && seen.pop() === 100, 'Phần trăm chỉ tăng');
  assert.strictEqual(info(job.outputPath), Math.round(t * 30), 'Đúng số khung của timeline');
  assert(!fs.readdirSync(T).some((n) => n.startsWith('.framelab_tam_')), 'Phải dọn đoạn tạm');
  const want = { red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255], white: [255, 255, 255], v: [255, 255, 0] };
  clips.forEach((c, i) => {
    const got = at(job.outputPath, c.start + c.duration - 0.08);
    const w = want[path.basename(c.filePath).split('.')[0]];
    assert(w.every((v, k) => Math.abs(v - got[k]) < 14), `Clip ${i} sai màu: ${[...got]} cần ${w}`);
  });
  // Ảnh chỉ đọc một lần, video nhiều thì ít luồng
  const args = E.buildExportCommand({ ...job, videoClips: clips.slice(0, 4) });
  assert(!args.includes('-loop') && inputs(args) === 4);
  // Lỗi giữa chừng cũng phải dọn
  fs.writeFileSync(p('hong.mp4'), 'x');
  await assert.rejects(E.exportTimeline({ ...job, videoClips: clips.map((c, i) => (i === 20 ? { ...c, type: 'video', filePath: p('hong.mp4') } : c)), outputPath: p('ra2.mp4') }, () => {}));
  assert(!fs.readdirSync(T).some((n) => n.startsWith('.framelab_tam_')));
  fs.rmSync(T, { recursive: true, force: true });
  console.log('RAM: xuất từng đoạn đúng khung, đúng màu, dọn sạch');
};
if (require.main === module) module.exports().catch((e) => { console.error(e); process.exit(1); });
