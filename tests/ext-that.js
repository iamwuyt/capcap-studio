// Tải và chạy thật một công cụ của mục Mở rộng: node tests/ext-that.js <tên>
const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const T = require('../electron/ext-tools');
const ffmpeg = require('ffmpeg-static');
const ffprobe = require('ffprobe-static').path;

const id = process.argv[2];
// Tên người dùng có dấu và khoảng trắng như máy thật
const root = path.join(os.tmpdir(), 'Quýt Việt Nam', 'mo-rong');
const dir = path.join(root, 'ra');
fs.mkdirSync(dir, { recursive: true });
T.setup({ root, ffmpeg: () => ffmpeg, node: process.execPath });
let last = '';
const pr = (d) => { const s = `${d.note} ${d.value == null ? '' : `${Math.round(d.value * 5) * 20}%`}`; if (s !== last) { last = s; console.log('  ', s); } };
const probe = (f) => JSON.parse(spawnSync(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f], { encoding: 'utf8' }).stdout);
const ff = (...a) => { const r = spawnSync(ffmpeg, ['-y', '-v', 'error', ...a], { encoding: 'utf8' }); assert.strictEqual(r.status, 0, r.stderr); };
const step = async (name, fn) => { const t = Date.now(); const r = await fn(); console.log(`OK ${name} ${((Date.now() - t) / 1000).toFixed(1)}s`, r === undefined ? '' : JSON.stringify(r).slice(0, 700)); return r; };
const jfk = async () => {
  const f = path.join(root, 'jfk.wav');
  fs.writeFileSync(f, Buffer.from(await (await fetch('https://github.com/ggml-org/whisper.cpp/raw/v1.8.4/samples/jfk.wav')).arrayBuffer()));
  return f;
};

const RUN = {
  async ytdlp() {
    await step('tải video', async () => {
      const r = await T.downloadVideo({ url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/c/c0/Big_Buck_Bunny_4K.webm/Big_Buck_Bunny_4K.webm.240p.vp9.webm', quality: '720', dir }, pr).catch((e) => ({ loi: e.message }));
      return r;
    });
    await step('trang có bộ đọc riêng', async () => { const r = await T.downloadVideo({ url: 'https://archive.org/details/ElephantsDream', quality: '480', dir }, pr); const p = probe(r.filePath); assert(p.streams.some((s) => s.codec_type === 'video')); return [r.filePath, p.format.duration]; });
    await step('YouTube (máy chủ có thể bị chặn)', () => T.downloadVideo({ url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw', quality: '720', dir }, pr).catch((e) => ({ loi: e.message })));
    await assert.rejects(T.downloadVideo({ url: 'https://khong-ton-tai.example.invalid/a', dir }));
  },
  async whisper() {
    const audioPath = await jfk();
    await assert.rejects(T.transcribe({ audioPath }), /mô hình/);
    await step('tải mô hình', () => T.installModel('tiny', pr));
    const r = await step('nghe', () => T.transcribe({ audioPath, language: 'en' }, pr));
    const text = r.segments.map((s) => s.text).join(' ').toLowerCase();
    assert(/ask not what your country can do for you/.test(text.replace(/[^a-z ]/g, '')), text);
    const words = r.segments.flatMap((s) => s.words);
    assert(words.length > 18 && words.every((w, i) => w.end > w.start && (!i || w.start >= words[i - 1].start - 0.01)), 'Mốc từng từ phải tăng dần');
    ff('-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-t', '3', path.join(root, 'im.wav'));
    await assert.rejects(T.transcribe({ audioPath: path.join(root, 'im.wav'), language: 'vi' }), /Không nghe thấy lời nói/);
    const p = T.transcribe({ audioPath, language: 'auto' }, () => {});
    setTimeout(() => T.cancel('whisper'), 400);
    await step('bấm dừng', () => p.then(() => 'xong trước khi dừng', (e) => { assert.strictEqual(e.message, 'Đã dừng'); return e.message; }));
    await T.remove('whisper', 'tiny');
    assert.strictEqual(T.bestModel(), '');
  },
  async esrgan() {
    const img = path.join(root, 'ảnh thử.png');
    const vid = path.join(root, 'phim thử.mp4');
    ff('-f', 'lavfi', '-i', 'testsrc2=s=160x120', '-frames:v', '1', img);
    ff('-f', 'lavfi', '-i', 'testsrc2=s=160x120:r=10:d=1', '-f', 'lavfi', '-i', 'sine=d=1', '-pix_fmt', 'yuv420p', '-shortest', vid);
    const one = await T.upscale({ filePath: img, type: 'image', scale: 2, name: 'Ảnh', dir }, pr).catch((e) => e);
    if (process.platform === 'win32' && one instanceof Error) { assert.match(one.message, /Vulkan|Visual C/); console.log('OK máy không có card:', one.message); return; }
    if (one instanceof Error) throw one;
    const s = probe(one.filePath).streams[0];
    assert.deepStrictEqual([s.width, s.height], [320, 240]);
    await step('ảnh hoạt hình 3 lần', async () => { const r = await T.upscale({ filePath: img, type: 'image', scale: 3, model: 'hoat-hinh', name: 'x', dir }, pr); assert.strictEqual(probe(r.filePath).streams[0].width, 480); });
    await step('video 2 lần', async () => { const r = await T.upscale({ filePath: vid, type: 'video', scale: 2, start: 0.2, dur: 0.5, fps: 10, w: 160, h: 120, name: 'v', dir }, pr); const p = probe(r.filePath); const v = p.streams.find((x) => x.codec_type === 'video'); assert.strictEqual(v.width, 320); assert(p.streams.some((x) => x.codec_type === 'audio')); return [p.format.duration, v.nb_frames]; });
  },
  async manim() {
    const scene = (body) => `from manim import *\nimport numpy as np\nclass Canh(Scene):\n    def construct(self):\n${body.map((l) => `        ${l}`).join('\n')}\n`;
    const ok = async (name, code, more = {}) => step(name, async () => { const r = await T.manimScene({ code, w: 540, h: 960, fps: 15, dir, ...more }, pr); const v = probe(r.filePath).streams[0]; assert.strictEqual(v.codec_name, 'vp9'); assert.strictEqual((v.tags || {}).alpha_mode || (v.tags || {}).ALPHA_MODE, '1', 'Phải có nền trong suốt'); return [v.width, v.height, probe(r.filePath).format.duration]; });
    global.window = { FrameLabTools: { kit: { seg: (...a) => a, sel: (...a) => a, rng: (key) => ({ key }), col: (key) => ({ key }), chk: (key) => ({ key }), txt: (key) => ({ key }), esc: String }, add() {} }, FrameLabPxList: [{ group: 'x' }], FrameLabScene3D: { LIST: [], NEED: {} }, FrameLabFilterGuard: require('../renderer/js/filter-guard'), FrameLabCaptionAss: { FONTS: {} } };
    require('../renderer/js/ext-features.js');
    const { MANIM, mathFn } = window.FrameLabExtFeatures;
    for (const [k, [name, make]] of Object.entries(MANIM)) await ok(name, make({ title: 'Lãi kép tăng dần', fn: mathFn('2sin(x)+x^2/8'), c1: '#ffffff', c2: '#22d3ee' }));
    await ok('khung ngang', MANIM['bien-hinh'][1]({ title: 'Đường tròn', c1: '#ffffff', c2: '#ff5a36' }), { w: 960, h: 540 });
    await assert.rejects(T.manimScene({ code: 'import os\nclass A: pass', dir }), /không cho phép: os/);
    await assert.rejects(T.manimScene({ code: scene(['self.play(KhongCo())']), dir }), (e) => { console.log('  ', e.message); return /Manim lỗi: .*NameError/.test(e.message); });
    await assert.rejects(T.manimScene({ code: scene(['self.play(Write(MathTex("x^2")))']), dir }), (e) => { console.log('  ', e.message, '\n', (e.log || '').slice(-900)); return /LaTeX/.test(e.message); });
    await assert.rejects(T.manimScene({ code: scene(['while True:', '    pass']), dir, limit: 25 }), /quá lâu/);
  },
  async edge() {
    for (const [voice, text, o] of [['vi-VN-HoaiMyNeural', 'Xin chào "các bạn", đây là giọng đọc thử & kiểm tra.', {}], ['vi-VN-NamMinhNeural', 'Xe này chạy rất khỏe.', { pitch: 12, volume: 8 }], ['en-US-GuyNeural', 'Hello everyone.', {}], ['ja-JP-NanamiNeural', 'こんにちは、皆さん。', {}], ['zh-CN-XiaoxiaoNeural', '大家好。', {}], ['th-TH-PremwadeeNeural', 'สวัสดีค่ะ', {}]]) {
      await step(voice, async () => { const r = await T.edgeSpeak(text, voice, 1.2, o); assert(r.ok, voice); const f = path.join(dir, `${voice}.mp3`); fs.writeFileSync(f, r.buffer); const d = Number(probe(f).format.duration); assert(d > 0.5 && d < 12); return [d]; });
    }
    const V = require('../renderer/js/voice-kit');
    for (const [id] of V.LANGS.flatMap((l) => l.voices)) { const r = await T.edgeSpeak('1 2 3', id); console.log(r.ok ? 'OK' : 'HONG', id); assert(r.ok, id); }
    const a = await T.edgeSpeak('Xin chào các bạn. Đây là câu thứ hai. Còn đây là câu thứ ba.', 'vi-VN-HoaiMyNeural');
    const out = await require('../electron/voice-style').finish(ffmpeg, { base64: a.buffer.toString('base64'), gap: 0.11, tempo: 1, clear: true }, path.join(dir, 'review.mp3'));
    fs.writeFileSync(path.join(dir, 'goc.mp3'), a.buffer);
    console.log('cắt quãng nghỉ:', probe(path.join(dir, 'goc.mp3')).format.duration, '→', probe(out.filePath).format.duration);
  },
  async whisperx() {
    const audioPath = await jfk();
    const r = await step('nghe và khớp từ', () => T.alignX({ audioPath, language: 'en', model: 'tiny' }, pr));
    const words = r.segments.flatMap((s) => s.words);
    assert(/country/.test(words.map((w) => w.word).join(' ')) && words.length > 18);
    assert(words.every((w) => w.end >= w.start));
  }
};
(async () => {
  await step(`cài ${id}`, () => T.install(id, pr));
  assert(T.isReady(id));
  console.log('   dung lượng', T.status()[id].mb, 'MB');
  await RUN[id]();
  await step('gỡ', () => T.remove(id));
  assert(!fs.existsSync(path.join(root, id)) && !T.isReady(id));
  console.log('=== XONG', id);
  process.exit(0);
})().catch((e) => { console.error('LỖI', e.message, '\n', (e.log || e.stack || '').slice(-3000)); process.exit(1); });
