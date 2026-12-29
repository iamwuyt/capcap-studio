// Xử lý tiếng của clip: lọc ồn, làm rõ giọng, đổi giọng, chuẩn hóa âm lượng.
// Dựng sẵn ra một tệp; nghe thử và xuất cùng dùng tệp đó nên hai bên giống hệt nhau
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const colorVoiceTts = require('../renderer/js/color-voice-tts');
const Fx = require('../renderer/js/audio-fx');

const VERSION = 1;
const running = new Map();
const num = (v, d = 3) => String(Number((Number(v) || 0).toFixed(d)));

const EQ = {
  podcast: { mud: -3.5, warm: 2.2, pres: 4.5, air: 2.0 },
  bright: { mud: -4.5, warm: -1.0, pres: 5.5, air: 3.5 },
  warm: { mud: -2.5, warm: 4.0, pres: 2.5, air: 1.0 },
  auto: { mud: -3.5, warm: 2.0, pres: 4.2, air: 2.5 }
};

// floor: mức ồn nền đo được (dB)
function chain(clip, floor = -46) {
  const o = Fx.optionsOf(clip);
  const out = [];
  if (o.denoise) {
    const k = o.dnLevel / 100;
    out.push(`highpass=f=${o.hpFreq}`, 'bandreject=f=50:width_type=q:width=8', 'bandreject=f=60:width_type=q:width=8');
    const deep = o.denoise === 'deep';
    out.push(`afftdn=nr=${num(deep ? 10 + k * 30 : 3 + k * 17, 1)}:nf=${num(Math.max(-80, Math.min(-20, floor + (deep ? 15 : 11))), 1)}`);
  }
  if (o.voiceEnhance) {
    const p = EQ[o.voiceMode] || EQ.podcast;
    const a = o.voiceAmt / 100;
    if (!o.denoise) out.push(`highpass=f=${o.hpFreq}`);
    out.push(
      `equalizer=f=280:width_type=q:width=1.2:g=${num(p.mud * a, 2)}`, `equalizer=f=160:width_type=q:width=0.9:g=${num(p.warm * a, 2)}`,
      `equalizer=f=3200:width_type=q:width=1:g=${num(p.pres * a, 2)}`, `equalizer=f=6500:width_type=q:width=2.5:g=${num(-2.5 * a, 2)}`, `treble=f=9500:width_type=q:width=0.7:g=${num(p.air * a, 2)}`,
      `acompressor=threshold=${num(-18 - 6 * a, 1)}dB:ratio=${num(1.8 + 2.2 * a, 2)}:attack=8:release=160:knee=4:makeup=${num(1 + 0.6 * a, 2)}`
    );
  }
  if (o.voiceIsolate === 'keep') out.push('bandpass=f=1500:width_type=h:width=2600');
  else if (o.voiceIsolate === 'remove') out.push('stereotools=mlev=0.05');
  const vfx = o.voiceFx !== 'none' ? colorVoiceTts.buildVoiceFxFfmpegFilter(o.voiceFx) : '';
  if (vfx) out.push(vfx);
  return out;
}

function run(bin, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ['-hide_banner', '-nostdin', '-y', ...args], { windowsHide: true });
    let log = '';
    p.stderr.on('data', (d) => { log = (log + d).slice(-6000); });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(log) : reject(new Error(log.trim().split('\n').pop() || 'FFmpeg không xử lý được tiếng'))));
  });
}

// Mức ồn nền: lấy phần yên nhất của đoạn, bỏ qua chỗ im lặng tuyệt đối
function noiseFloor(bin, input, hp) {
  return new Promise((resolve) => {
    const p = spawn(bin, ['-v', 'error', '-nostdin', ...input, '-af', `highpass=f=${hp}`, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { windowsHide: true });
    const N = 800;
    const lv = [];
    let rest = Buffer.alloc(0);
    p.stdout.on('data', (d) => {
      const b = Buffer.concat([rest, d]);
      let at = 0;
      for (; at + N * 4 <= b.length; at += N * 4) { let e = 0; for (let i = 0; i < N; i++) { const v = b.readFloatLE(at + i * 4); e += v * v; } const db = 10 * Math.log10(e / N + 1e-12); if (db > -90) lv.push(db); }
      rest = b.subarray(at);
    });
    p.stderr.resume();
    p.on('error', () => resolve(-46));
    p.on('close', () => { lv.sort((a, b) => a - b); resolve(lv.length ? lv[Math.floor(lv.length * 0.08)] : -46); });
  });
}

// clip: { filePath, và các lựa chọn xử lý }, từ from dài dur giây của tệp nguồn. Trả về đường dẫn tệp đã xử lý
async function bake(bin, { clip, from, dur, target, mono }, cacheDir) {
  const file = String(clip.filePath || '');
  const s = fs.statSync(file);
  const o = Fx.optionsOf(clip);
  const goal = Math.max(-30, Math.min(-8, Number(target) || -16));
  const key = crypto.createHash('sha1').update(JSON.stringify([VERSION, file, s.size, Math.round(s.mtimeMs), Number(from).toFixed(3), Number(dur).toFixed(3), o, o.normalize ? goal : 0])).digest('hex').slice(0, 24);
  const out = path.join(cacheDir, `tieng_${key}.flac`);
  if (fs.existsSync(out) && fs.statSync(out).size > 100) {
    const now = new Date();
    fs.utimes(out, now, now, () => {});
    return out;
  }
  if (running.has(key)) return running.get(key);
  const job = (async () => {
    fs.mkdirSync(cacheDir, { recursive: true });
    const input = ['-ss', num(Math.max(0, from), 4), '-t', num(Math.max(0.1, dur), 4), '-i', file, '-vn', '-sn'];
    const floor = o.denoise ? await noiseFloor(bin, input, o.hpFreq) : 0;
    const base = ['aresample=48000', ...(mono ? ['pan=stereo|c0=c0|c1=c0'] : []), 'aformat=sample_fmts=fltp:channel_layouts=stereo', ...chain(clip, floor), 'aresample=48000'];
    if (o.normalize) {
      const log = await run(bin, [...input, '-af', [...base, 'ebur128=framelog=quiet'].join(','), '-f', 'null', '-']);
      const m = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
      // Đoạn im lặng thì để nguyên, không khuếch đại tiếng xì
      const gain = m && Number(m[1]) > -60 ? Math.max(-30, Math.min(30, goal - Number(m[1]))) : 0;
      base.push(`volume=${num(gain, 2)}dB`, 'alimiter=limit=0.84:level=0:attack=2:release=60');
    }
    const part = `${out}.${process.pid}.part.flac`;
    await run(bin, [...input, '-af', base.join(','), '-ar', '48000', '-c:a', 'flac', '-compression_level', '3', part]);
    fs.renameSync(part, out);
    return out;
  })().finally(() => running.delete(key));
  running.set(key, job);
  return job;
}

// Trước khi xuất: gắn tệp tiếng đã xử lý cho từng clip cần
async function prepareExport(bin, job, cacheDir, sourceDuration, stopped) {
  const fill = async (list) => {
    const out = [];
    for (const c of list || []) {
      if (stopped()) throw new Error('Đã hủy xuất');
      const need = Fx.needs(c) && c.filePath && !c.disabled && c.type !== 'image' && c.hasAudio !== false && c.audioBasicEnabled !== false;
      out.push(need ? { ...c, fxAudio: await bake(bin, { clip: c, from: Math.max(0, Number(c.trimStart) || 0), dur: sourceDuration(c), target: job.targetLoudness, mono: c.mono }, cacheDir) } : c);
    }
    return out;
  };
  return { ...job, videoClips: await fill(job.videoClips), overlayClips: await fill(job.overlayClips), audioClips: await fill(job.audioClips) };
}

// Dọn lúc mở app: tệp hai tuần không dùng thì bỏ, cần lại sẽ tự dựng
function prune(dir, days = 14) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return; }
  for (const name of names.filter((n) => n.endsWith('.flac'))) {
    const f = path.join(dir, name);
    try { if (Date.now() - fs.statSync(f).mtimeMs > days * 864e5) fs.unlinkSync(f); } catch { /* đang mở thì để lần sau */ }
  }
}

module.exports = { chain, bake, prepareExport, prune };
