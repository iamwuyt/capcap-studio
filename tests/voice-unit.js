// Kiểu đọc: cắt quãng nghỉ, ép vừa thời gian, gom câu, giọng Edge báo thiếu đúng cách
const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const S = require('../electron/voice-style');
const V = require('../renderer/js/voice-kit');
const Ext = require('../electron/ext-tools');
const ai = require('../electron/ai-service');
const FF = require('../electron/ffmpeg-engine').resolveBinary('ffmpeg');

const talk = (plan, rate = S.RATE) => { const n = plan.reduce((a, [d]) => a + Math.round(d * rate), 0); const out = new Float32Array(n); let w = 0; for (const [d, loud] of plan) { const m = Math.round(d * rate); for (let i = 0; i < m; i++) out[w + i] = loud * Math.min(1, i / 480, (m - i) / 480) * Math.sin(i * 0.05) + 0.0004 * Math.sin(i * 1.7); w += m; } return out; };
module.exports = async () => {
  for (const loud of [0.5, 0.05]) {
    const pcm = talk([[0.5, 0], [1, loud], [0.8, 0], [1, loud], [0.08, 0], [0.5, loud], [0.6, 0]]);
    const a = S.tighten(pcm, 0.12);
    assert(Math.abs(a.length / S.RATE - 2.79) < 0.1, `giọng ${loud}: ${a.length / S.RATE}`);
    let jump = 0; for (let i = 1; i < a.length; i++) jump = Math.max(jump, Math.abs(a[i] - a[i - 1]));
    assert(jump < loud * 0.12, `chỗ nối bị tách: ${jump}`);
    assert(Math.abs(S.tighten(pcm, 5).length / S.RATE - 3.47) < 0.1, 'quãng ngắn hơn mức thì giữ nguyên');
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'giong-'));
  const secs = (f) => { const b = execFileSync(FF, ['-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', '8000', '-'], { maxBuffer: 1e8 }); return b.length / 4 / 8000; };
  try {
    const wav = path.join(dir, 'a.wav');
    execFileSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=220:d=2', '-f', 'lavfi', '-i', 'anullsrc=d=1', '-f', 'lavfi', '-i', 'sine=220:d=2', '-filter_complex', '[0][1][2]concat=n=3:v=0:a=1', wav]);
    const base64 = fs.readFileSync(wav).toString('base64');
    const go = async (p) => { const r = await S.finish(FF, { base64, ...p }, path.join(dir, `${Math.random()}.mp3`)); return [secs(r.filePath), r.tempo]; };
    assert(Math.abs((await go({ gap: null, tempo: 1 }))[0] - 5) < 0.12);
    assert(Math.abs((await go({ gap: 0.1, tempo: 1.25, clear: true }))[0] - 4.1 / 1.25) < 0.15);
    assert(Math.abs((await go({ gap: null, tempo: 1, fit: 4, most: 1.5 }))[0] - 4) < 0.12, 'ép vừa 4 giây');
    assert.strictEqual((await go({ gap: null, tempo: 1, fit: 1, most: 1.5 }))[1], 1.5, 'không đọc nhanh quá mức còn nghe rõ');
    await assert.rejects(S.finish(FF, { base64: Buffer.from('hỏng').toString('base64') }, path.join(dir, 'x.mp3')), /giọng/);
    Ext.setup({ root: path.join(dir, 'mr') });
    assert.deepStrictEqual(await Ext.edgeSpeak('a', 'vi-VN-HoaiMyNeural'), { ok: false, missing: true });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }

  // Giọng thay thế phải đúng thứ tiếng và báo là giọng khác
  const asked = [];
  const fake = { edge: async () => ({ ok: false }), google: async (_t, l) => { asked.push(l); return Buffer.from('x'); } };
  for (const [v, l] of [['ja-JP-NanamiNeural', 'ja'], ['zh-CN-YunxiNeural', 'zh-CN'], ['gtts-zh', 'zh'], ['gtts-vi', 'vi'], ['en-GB-RyanNeural', 'en']]) { const r = await ai.freeTextToSpeech({ text: 'a', voice: v }, fake); assert.strictEqual(r.instead, /Neural/.test(v)); assert.strictEqual(r.rated, false); asked[asked.length - 1] === l || assert.fail(`${v}: ${asked[asked.length - 1]}`); }

  assert.deepStrictEqual(V.norm('review'), { kind: 'review', speed: 125, gap: 110, mood: 'hao-hung' });
  assert.deepStrictEqual(V.norm({ kind: 'review', speed: 999, mood: '' }), { kind: 'review', speed: 180, gap: 110, mood: '' });
  assert(V.isPlain(V.norm(null)) && !V.isPlain(V.norm('tin')));
  assert.deepStrictEqual(V.sentences([{ start: 0, duration: 1, text: 'Xin chào' }, { start: 1.1, duration: 1, text: 'các bạn.' }, { start: 2.2, duration: 1, text: 'Câu hai' }, { start: 6, duration: 1, text: 'xa' }]).map((x) => x.text), ['Xin chào các bạn.', 'Câu hai', 'xa']);
  assert.deepStrictEqual(V.fitLines([{ start: 0 }, { start: 3 }], 5).map((x) => Math.round(x.room * 100)), [294, 194]);
  assert.strictEqual(new Set(V.LANGS.flatMap((l) => l.voices.map((x) => x[0]))).size, V.LANGS.reduce((a, l) => a + l.voices.length, 0));
  console.log('OK kiểu đọc, lồng tiếng');
};
