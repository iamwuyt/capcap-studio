// Hoàn thiện giọng đọc theo kiểu: cắt quãng nghỉ, chỉnh tốc độ giữ cao độ, làm rõ tiếng, cân âm lượng
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const RATE = 48000;

function pipe(bin, args, input) {
  return new Promise((resolve, reject) => {
    const c = spawn(bin, args, { windowsHide: true });
    const out = [];
    let log = '';
    c.stdout.on('data', (d) => out.push(d));
    c.stderr.on('data', (d) => { log = (log + d).slice(-1500); });
    c.stdin.on('error', () => {});
    c.on('error', reject);
    c.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(Object.assign(new Error('Không đọc được tệp giọng vừa tạo'), { log }))));
    c.stdin.end(input || Buffer.alloc(0));
  });
}
// Quãng lặng trong lời: so với mức tiếng của chính bản đọc nên giọng nhỏ hay to đều đúng
function silences(pcm, rate = RATE) {
  const n = Math.round(rate * 0.01);
  const level = [];
  for (let i = 0; i + n <= pcm.length; i += n) { let s = 0; for (let k = i; k < i + n; k++) s += pcm[k] * pcm[k]; level.push(Math.sqrt(s / n)); }
  const top = [...level].sort((a, b) => b - a)[Math.floor(level.length * 0.1)] || 0;
  const floor = Math.max(0.0006, top * 0.045);
  const out = [];
  let from = -1;
  level.forEach((v, i) => { if (v < floor) { if (from < 0) from = i; } else if (from >= 0) { out.push([from * n, i * n]); from = -1; } });
  if (from >= 0) out.push([from * n, pcm.length]);
  return out;
}
// Giữ tối đa `gap` giây ở mỗi quãng, hai đầu cắt sát; nối có hòa 4 ms để không nghe tiếng tách
function tighten(pcm, gap, rate = RATE) {
  const keep = Math.round(gap * rate);
  const edge = Math.round(0.03 * rate);
  const cuts = silences(pcm, rate).map(([a, b]) => {
    if (a === 0) return [0, Math.max(0, b - edge)];
    if (b >= pcm.length - 1) return [Math.min(pcm.length, a + edge * 2), pcm.length];
    return b - a > keep ? [a + Math.ceil(keep / 2), b - Math.floor(keep / 2)] : null;
  }).filter((x) => x && x[1] > x[0]);
  const parts = [];
  let at = 0;
  for (const [a, b] of cuts) { if (a > at) parts.push(pcm.subarray(at, a)); at = b; }
  if (at < pcm.length) parts.push(pcm.subarray(at));
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  const f = Math.round(0.004 * rate);
  let w = 0;
  parts.forEach((p, i) => {
    out.set(p, w);
    for (let k = 0; k < Math.min(f, p.length); k++) { if (i) out[w + k] *= k / f; if (i < parts.length - 1) out[w + p.length - 1 - k] *= k / f; }
    w += p.length;
  });
  return out;
}
const atempo = (v) => { const out = []; let r = v; while (r > 2) { out.push('atempo=2'); r /= 2; } while (r < 0.5) { out.push('atempo=0.5'); r /= 0.5; } if (Math.abs(r - 1) > 0.004) out.push(`atempo=${r.toFixed(4)}`); return out; };
// p: { base64, gap: giây | null (giữ nguyên), tempo, fit: giây tối đa, most: tốc độ tối đa khi ép vừa, clear }
async function finish(ffmpeg, p, file) {
  const raw = await pipe(ffmpeg, ['-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], Buffer.from(String(p.base64 || ''), 'base64'));
  let pcm = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
  if (pcm.length < RATE * 0.05) throw new Error('Giọng đọc trả về bị trống, thử lại');
  if (Number.isFinite(p.gap)) pcm = tighten(pcm, Math.max(0.03, p.gap));
  let tempo = Math.max(0.5, Math.min(2.5, Number(p.tempo) || 1));
  const secs = pcm.length / RATE / tempo;
  if (p.fit > 0.2 && secs > p.fit) tempo = Math.min(Math.max(tempo, Number(p.most) || 1.5), (tempo * secs) / p.fit);
  const af = [...atempo(tempo), ...(p.clear ? ['highpass=f=75', 'equalizer=f=3200:t=q:w=1.1:g=2.5', 'acompressor=threshold=-20dB:ratio=3:attack=6:release=90:makeup=2'] : []), ...(p.clear || p.level ? ['loudnorm=I=-16:TP=-1.5:LRA=7'] : [])];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await pipe(ffmpeg, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', ...(af.length ? ['-af', af.join(',')] : []), '-ar', String(RATE), '-c:a', 'libmp3lame', '-b:a', '192k', file], Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength));
  return { ok: true, filePath: file, tempo: Math.round(tempo * 100) / 100 };
}
module.exports = { finish, tighten, silences, RATE };
