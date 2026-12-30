/* FrameLab Studio - Stage 2 Audio Timeline Tools (Real Web Audio Waveform, Beat Detection, Audio Sync, Magnetic Snap) */
(function initFrameLabAudioTools(root) {
  const decodedCache = new Map();

  function extractWaveformPeaks(samples, barCount = 120) {
    const count = Math.max(8, Math.min(400, Number(barCount) || 120));
    if (!samples || !samples.length) return new Array(count).fill(0.08);
    const step = Math.max(1, Math.floor(samples.length / count));
    const raw = new Float32Array(count);
    let maxVal = 0.0001;
    for (let i = 0; i < count; i++) {
      const start = i * step;
      const end = Math.min(samples.length, start + step);
      let sumSq = 0;
      for (let j = start; j < end; j++) {
        const v = samples[j];
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, end - start));
      raw[i] = rms;
      if (rms > maxVal) maxVal = rms;
    }
    const out = new Array(count);
    for (let i = 0; i < count; i++) {
      out[i] = Math.max(0.05, Math.min(1, raw[i] / maxVal));
    }
    return out;
  }

  async function decodeAudioSamples(mediaId, srcUrl) {
    if (!mediaId || !srcUrl) return null;
    if (decodedCache.has(mediaId)) return decodedCache.get(mediaId);
    const AudioCtx = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx || typeof fetch !== 'function') return null;
    try {
      const resp = await fetch(srcUrl);
      const buf = await resp.arrayBuffer();
      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        const ch0 = decoded.getChannelData(0);
        const copy = new Float32Array(ch0.length);
        copy.set(ch0);
        const result = { sampleRate: decoded.sampleRate, samples: copy, duration: decoded.duration };
        decodedCache.set(mediaId, result);
        return result;
      } finally {
        try { await ctx.close(); } catch (_) {}
      }
    } catch (_) {
      return null;
    }
  }

  // ===== SÓNG ÂM THẬT =====
  // Đọc lần lượt từng tệp qua FFmpeg, giữ biên độ 25 mốc mỗi giây; đọc được cả định dạng trình phát không mở được
  const WAVE_RATE = 25;
  const waves = new Map();
  let waveLine = Promise.resolve();
  let readPcm = null;
  const setWaveReader = (fn) => { readPcm = fn; };
  const forgetWave = (mediaId) => waves.delete(mediaId);

  function toWave(samples, sampleRate) {
    const step = Math.max(1, Math.round(sampleRate / WAVE_RATE));
    const out = new Float32Array(Math.ceil(samples.length / step));
    let max = 0;
    for (let i = 0; i < out.length; i++) {
      let p = 0;
      for (let j = i * step, end = Math.min(samples.length, j + step); j < end; j++) { const a = Math.abs(samples[j]); if (a > p) p = a; }
      out[i] = p;
      if (p > max) max = p;
    }
    out.peak = max;
    if (max > 0.02) for (let i = 0; i < out.length; i++) out[i] /= max;
    return out;
  }

  function getWave(mediaId, filePath, srcUrl, onReady) {
    if (!mediaId || waves.has(mediaId)) return waves.get(mediaId) || null;
    waves.set(mediaId, null);
    waveLine = waveLine.then(async () => {
      let samples = null;
      let rate = 8000;
      if (readPcm && filePath) samples = await readPcm(filePath).catch(() => null);
      if (!samples || !samples.length) {
        const dec = await decodeAudioSamples(mediaId, srcUrl);
        decodedCache.delete(mediaId);
        if (!dec) return;
        samples = dec.samples;
        rate = dec.sampleRate;
      }
      if (!waves.has(mediaId)) return;
      waves.set(mediaId, toWave(samples, rate));
      if (typeof onReady === 'function') onReady();
    }).catch(() => {});
    return null;
  }

  // Chỉ vẽ đoạn đang dùng của tệp; cao thấp theo âm lượng, rõ dần, mờ dần. gainAt(giây trong clip) trả về hệ số
  function drawClipWave(canvas, wave, clip, widthPx, gainAt, color) {
    if (!canvas) return;
    const w = Math.max(24, Math.min(8000, Math.round(widthPx)));
    const h = Math.max(12, canvas.clientHeight || 22);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, h - 1, w, 1);
    ctx.globalAlpha = 1;
    if (!wave || !wave.length) return;
    const speed = Number(clip.speed) || 1;
    const from = Number(clip.trimStart) || 0;
    const per = clip.duration / w;
    for (let x = 0; x < w; x += 3) {
      const a = Math.floor((from + x * per * speed) * WAVE_RATE);
      const b = Math.max(a + 1, Math.floor((from + (x + 3) * per * speed) * WAVE_RATE));
      let p = 0;
      for (let i = a; i < b && i < wave.length; i++) if (wave[i] > p) p = wave[i];
      const raw = p * gainAt(x * per);
      if (raw <= 0.004) continue;
      const bh = Math.max(1, Math.min(1, raw * 0.7) * h);
      ctx.fillStyle = raw * 0.7 >= 1 ? '#f97316' : color; // chạm trần là đang quá to
      ctx.fillRect(x, h - bh, 2, bh);
    }
  }

  function detectBeatsFromSamples(samples, sampleRate, opts = {}) {
    if (!samples || !samples.length || !sampleRate) return [];
    const frameSec = Number(opts.frameSec) || 0.02;
    const hop = Math.max(1, Math.floor(sampleRate * frameSec));
    const numFrames = Math.floor(samples.length / hop);
    if (numFrames < 4) return [];

    const energies = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      const start = f * hop;
      const end = Math.min(samples.length, start + hop);
      let s = 0;
      for (let i = start; i < end; i++) s += samples[i] * samples[i];
      energies[f] = Math.sqrt(s / Math.max(1, end - start));
    }

    const win = Math.max(5, Math.floor(0.8 / frameSec));
    const mult = Number(opts.thresholdMult) || 1.45;
    const minGapSec = Number(opts.minGapSec) || 0.28;
    const beats = [];
    let lastBeat = -999;

    for (let f = 1; f < numFrames - 1; f++) {
      const lo = Math.max(0, f - Math.floor(win / 2));
      const hi = Math.min(numFrames, f + Math.floor(win / 2));
      let avg = 0;
      for (let k = lo; k < hi; k++) avg += energies[k];
      avg /= Math.max(1, hi - lo);
      const e = energies[f];
      if (e > 0.04 && e > avg * mult && e >= energies[f - 1] && e >= energies[f + 1]) {
        const t = Math.round(f * frameSec * 100) / 100;
        if (t - lastBeat >= minGapSec) {
          beats.push(t);
          lastBeat = t;
        }
      }
    }
    return beats;
  }

  function downsampleEnvelope(samples, sampleRate, envRate = 100) {
    const hop = Math.max(1, Math.floor(sampleRate / envRate));
    const len = Math.floor(samples.length / hop);
    const env = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      let s = 0;
      const base = i * hop;
      for (let j = 0; j < hop; j++) s += Math.abs(samples[base + j]);
      env[i] = s / hop;
    }
    return env;
  }

  function computeAudioSyncOffset(refSamples, targetSamples, sampleRate, maxLagSec = 10) {
    if (!refSamples || !targetSamples || !refSamples.length || !targetSamples.length || !sampleRate) {
      return { offsetSec: 0, confidence: 0 };
    }
    const envRate = 100;
    const a = downsampleEnvelope(refSamples, sampleRate, envRate);
    const b = downsampleEnvelope(targetSamples, sampleRate, envRate);
    if (a.length < 10 || b.length < 10) return { offsetSec: 0, confidence: 0 };

    let totalA = 0;
    let totalB = 0;
    for (let i = 0; i < a.length; i++) totalA += a[i] * a[i];
    for (let i = 0; i < b.length; i++) totalB += b[i] * b[i];
    const denom = Math.sqrt(totalA * totalB);
    if (denom <= 1e-8) return { offsetSec: 0, confidence: 0 };

    const maxLag = Math.min(Math.floor(maxLagSec * envRate), Math.max(a.length, b.length) - 5);
    let bestLag = 0;
    let bestCorr = -Infinity;

    for (let lag = -maxLag; lag <= maxLag; lag++) {
      let dot = 0;
      const startA = Math.max(0, lag);
      const endA = Math.min(a.length, b.length + lag);
      if (endA - startA < 10) continue;
      for (let i = startA; i < endA; i++) {
        dot += a[i] * b[i - lag];
      }
      const corr = dot / denom;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }
    return {
      offsetSec: Math.round((bestLag / envRate) * 1000) / 1000,
      confidence: Math.max(0, Math.min(1, Math.round((bestCorr || 0) * 1000) / 1000))
    };
  }

  function snapTimeMagnetic(rawTime, candidates, thresholdSec = 0.16) {
    let best = rawTime;
    let bestDist = thresholdSec;
    let snapped = false;
    for (const t of (candidates || [])) {
      const d = Math.abs(rawTime - t);
      if (d < bestDist) {
        bestDist = d;
        best = t;
        snapped = true;
      }
    }
    return { time: Math.max(0, Math.round(best * 1000) / 1000), snapped };
  }

  const exported = {
    extractWaveformPeaks,
    decodeAudioSamples,
    setWaveReader,
    forgetWave,
    getWave,
    drawClipWave,
    detectBeatsFromSamples,
    computeAudioSyncOffset,
    snapTimeMagnetic
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.FrameLabAudioTools = exported;
})(typeof window !== 'undefined' ? window : globalThis);
