// CapCap Pro Engine v1.5.0
// Real-time Web Audio FX chain, FFT Radix-2 Spectral AI Denoise, Acoustic Stats,
// Cached Waveform Peaks, Video Filmstrip Thumbnails, Smooth Easing & Quick Text Presets.

(function (global) {
  const QUICK_TEXT_PRESETS = [
    {
      id: 'anton_pop',
      label: 'Anton · Pop từng từ',
      fontFamily: 'Anton',
      captionAnim: 'word_pop',
      fontSize: 64,
      color: '#ffffff',
      strokeWidth: 0,
      strokeColor: '',
      duration: 3,
      sampleText: 'Nội dung nổi bật từng từ'
    },
    {
      id: 'oswald_slide',
      label: 'Oswald · Trượt lên',
      fontFamily: 'Oswald',
      captionAnim: 'slide_up_fade',
      fontSize: 54,
      color: '#ffffff',
      strokeWidth: 6,
      strokeColor: '#000000',
      duration: 3,
      sampleText: 'Tiêu đề trượt mượt lên'
    },
    {
      id: 'oswald_type',
      label: 'Oswald · Đánh máy',
      fontFamily: 'Oswald',
      captionAnim: 'typewriter',
      fontSize: 48,
      color: '#ffffff',
      strokeWidth: 5,
      strokeColor: '#000000',
      duration: 3,
      sampleText: 'Hiệu ứng gõ chữ từng ký tự'
    }
  ];

  // Smooth cubic & overshoot easing curves
  function easeBack(p) {
    const x = Math.max(0, Math.min(1, p));
    return 1 + 4 * Math.pow(x - 1, 3) + 3 * Math.pow(x - 1, 2);
  }

  function easeOut(p) {
    const x = Math.max(0, Math.min(1, p));
    return 1 - Math.pow(1 - x, 3);
  }

  function wrapLines(ctx, text, maxWidth) {
    const out = [];
    const paragraphs = String(text || '').split(/\r?\n/);
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        out.push('');
        continue;
      }
      let line = '';
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > maxWidth && line) {
          out.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      if (line) out.push(line);
    }
    return out.length ? out : [''];
  }

  // ===== WEB AUDIO REAL-TIME FX CHAIN =====
  let audioCtx = null;

  function ensureAudioCtx() {
    if (!audioCtx && typeof window !== 'undefined') {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function wireMediaElement(el) {
    if (!el || el._capcapFx) return el ? el._capcapFx : null;
    const ctx = ensureAudioCtx();
    if (!ctx) return null;
    try {
      const src = ctx.createMediaElementSource(el);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 20;
      hp.Q.value = 0.7;

      const n50 = ctx.createBiquadFilter();
      n50.type = 'allpass';
      n50.frequency.value = 50;
      n50.Q.value = 8;

      const n60 = ctx.createBiquadFilter();
      n60.type = 'allpass';
      n60.frequency.value = 60;
      n60.Q.value = 8;

      const an = ctx.createAnalyser();
      an.fftSize = 256;
      an.smoothingTimeConstant = 0.5;

      const gate = ctx.createGain();
      gate.gain.value = 1;

      const mud = ctx.createBiquadFilter();
      mud.type = 'peaking';
      mud.frequency.value = 280;
      mud.Q.value = 1.2;
      mud.gain.value = 0;

      const warm = ctx.createBiquadFilter();
      warm.type = 'peaking';
      warm.frequency.value = 160;
      warm.Q.value = 0.9;
      warm.gain.value = 0;

      const pres = ctx.createBiquadFilter();
      pres.type = 'peaking';
      pres.frequency.value = 3200;
      pres.Q.value = 1.0;
      pres.gain.value = 0;

      const deess = ctx.createBiquadFilter();
      deess.type = 'peaking';
      deess.frequency.value = 6500;
      deess.Q.value = 2.5;
      deess.gain.value = 0;

      const air = ctx.createBiquadFilter();
      air.type = 'highshelf';
      air.frequency.value = 9500;
      air.gain.value = 0;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = 0;
      comp.ratio.value = 1;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;
      comp.knee.value = 12;

      const makeup = ctx.createGain();
      makeup.gain.value = 1;

      src.connect(hp);
      hp.connect(n50);
      n50.connect(n60);
      n60.connect(an);
      an.connect(gate);
      gate.connect(mud);
      mud.connect(warm);
      warm.connect(pres);
      pres.connect(deess);
      deess.connect(air);
      air.connect(comp);
      comp.connect(makeup);
      makeup.connect(ctx.destination);

      el._capcapFx = {
        src, hp, n50, n60, an,
        anBuf: new Float32Array(256),
        gate, mud, warm, pres, deess, air, comp, makeup
      };
      return el._capcapFx;
    } catch (_) {
      return null;
    }
  }

  function applyClipAudioFX(el, clip) {
    if (!el || !clip) return;
    const needsFx = Boolean(clip.denoise || clip.voiceEnhance || clip.normalizeLoudness);
    if (!needsFx && !el._capcapFx) return;
    const fx = wireMediaElement(el);
    if (!fx || !audioCtx) return;

    const t0 = audioCtx.currentTime;
    const bypass = Boolean(clip.audioBypass);
    const dn = !bypass && Boolean(clip.denoise);
    const hpFreq = Number(clip.hpFreq ?? 95);
    fx.hp.frequency.setTargetAtTime(dn ? hpFreq : 20, t0, 0.02);

    const humType = dn && clip.deHum !== false ? 'notch' : 'allpass';
    if (fx.n50.type !== humType) fx.n50.type = humType;
    if (fx.n60.type !== humType) fx.n60.type = humType;

    const vo = !bypass && Boolean(clip.voiceEnhance);
    const va = Number(clip.voiceAmt ?? 65) / 100;
    const mode = clip.voiceMode || 'podcast';
    const prof = mode === 'bright'
      ? { mud: -4.5, warm: -1.0, pres: 5.5, air: 3.5 }
      : mode === 'warm'
        ? { mud: -2.5, warm: 4.0, pres: 2.5, air: 1.0 }
        : mode === 'auto'
          ? { mud: -3.5, warm: 2.0, pres: 4.2, air: 2.5 }
          : { mud: -3.5, warm: 2.2, pres: 4.5, air: 2.0 };

    fx.mud.gain.setTargetAtTime(vo ? prof.mud * va : 0, t0, 0.02);
    fx.warm.gain.setTargetAtTime(vo ? prof.warm * va : 0, t0, 0.02);
    fx.pres.gain.setTargetAtTime(vo ? prof.pres * va : 0, t0, 0.02);
    fx.air.gain.setTargetAtTime(vo ? prof.air * va : 0, t0, 0.02);
    fx.deess.gain.setTargetAtTime(vo && clip.deEss !== false ? -4.5 * va : 0, t0, 0.02);

    const useComp = vo || (!bypass && Boolean(clip.normalizeLoudness));
    fx.comp.threshold.setTargetAtTime(useComp ? (-16 - 10 * va) : 0, t0, 0.02);
    fx.comp.ratio.setTargetAtTime(useComp ? (2.2 + 3.2 * va) : 1, t0, 0.02);
    fx.makeup.gain.setTargetAtTime(useComp ? (1 + 0.55 * va) : 1, t0, 0.02);
  }

  function updateNoiseGate(el, clip) {
    const fx = el && el._capcapFx;
    if (!fx || !audioCtx || !clip) return;
    const t0 = audioCtx.currentTime;
    const active = !clip.audioBypass && Boolean(clip.denoise);
    if (!active) {
      fx.gate.gain.setTargetAtTime(1, t0, 0.03);
      return;
    }
    fx.an.getFloatTimeDomainData(fx.anBuf);
    let sum = 0;
    for (let i = 0; i < fx.anBuf.length; i++) sum += fx.anBuf[i] * fx.anBuf[i];
    const rms = Math.sqrt(sum / fx.anBuf.length);
    const dnLvl = Number(clip.dnLevel ?? 60) / 100;
    const thresh = 0.004 + dnLvl * 0.026;
    const floor = Math.max(0.08, 0.42 - dnLvl * 0.34);
    const target = rms >= thresh ? 1 : floor;
    fx.gate.gain.setTargetAtTime(target, t0, target > 0.5 ? 0.012 : 0.06);
  }

  // ===== FFT RADIX-2 & SPECTRAL AI DENOISE =====
  function fftRadix2(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const tr = re[i]; re[i] = re[j]; re[j] = tr;
        const ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (2 * Math.PI / len) * (inv ? 1 : -1);
      const wR = Math.cos(ang);
      const wI = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let uR = 1;
        let uI = 0;
        for (let j = 0; j < len / 2; j++) {
          const k = i + j;
          const l = k + len / 2;
          const tR = re[l] * uR - im[l] * uI;
          const tI = re[l] * uI + im[l] * uR;
          re[l] = re[k] - tR;
          im[l] = im[k] - tI;
          re[k] += tR;
          im[k] += tI;
          const nR = uR * wR - uI * wI;
          uI = uR * wI + uI * wR;
          uR = nR;
        }
      }
    }
    if (inv) {
      for (let i = 0; i < n; i++) {
        re[i] /= n;
        im[i] /= n;
      }
    }
  }

  function spectralDenoisePCM(pcm, strength = 0.7) {
    const N = 1024;
    const H = 256;
    const nFrames = Math.max(1, Math.floor((pcm.length - N) / H) + 1);
    const win = new Float32Array(N);
    for (let i = 0; i < N; i++) win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N - 1)));

    const re = new Float32Array(N);
    const im = new Float32Array(N);
    const frames = [];
    const energies = [];

    for (let f = 0; f < nFrames; f++) {
      const off = f * H;
      for (let i = 0; i < N; i++) {
        re[i] = (pcm[off + i] || 0) * win[i];
        im[i] = 0;
      }
      fftRadix2(re, im, false);
      const pwr = new Float32Array(N / 2 + 1);
      let e = 0;
      for (let k = 0; k <= N / 2; k++) {
        const p = re[k] * re[k] + im[k] * im[k];
        pwr[k] = p;
        e += p;
      }
      if (e > 1e-8) energies.push({ e, pwr });
      frames.push({ re: new Float32Array(re), im: new Float32Array(im), pwr });
    }

    const noisePSD = new Float32Array(N / 2 + 1);
    if (energies.length) {
      energies.sort((a, b) => a.e - b.e);
      const cnt = Math.max(1, Math.floor(energies.length * 0.12));
      for (let i = 0; i < cnt; i++) {
        for (let k = 0; k <= N / 2; k++) noisePSD[k] += energies[i].pwr[k] / cnt;
      }
    }

    const alpha = 1.2 + strength * 2.2;
    const floor = Math.max(0.06, 0.28 - strength * 0.2);
    const out = new Float32Array(pcm.length);
    const norm = new Float32Array(pcm.length);
    const gain = new Float32Array(N / 2 + 1);
    const smGain = new Float32Array(N / 2 + 1);

    for (let f = 0; f < frames.length; f++) {
      const fr = frames[f];
      const off = f * H;
      for (let k = 0; k <= N / 2; k++) {
        const snr = fr.pwr[k] / (noisePSD[k] * alpha + 1e-12);
        gain[k] = Math.max(floor, 1 - 1 / (1 + snr));
      }
      for (let k = 0; k <= N / 2; k++) {
        smGain[k] = 0.2 * gain[Math.max(0, k - 1)] + 0.6 * gain[k] + 0.2 * gain[Math.min(N / 2, k + 1)];
      }
      for (let k = 0; k <= N / 2; k++) {
        const g = smGain[k];
        fr.re[k] *= g;
        fr.im[k] *= g;
        if (k > 0 && k < N / 2) {
          fr.re[N - k] *= g;
          fr.im[N - k] *= g;
        }
      }
      fftRadix2(fr.re, fr.im, true);
      for (let i = 0; i < N && off + i < out.length; i++) {
        out[off + i] += fr.re[i] * win[i];
        norm[off + i] += win[i] * win[i];
      }
    }

    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      out[i] = norm[i] > 1e-4 ? out[i] / norm[i] : pcm[i];
      const a = Math.abs(out[i]);
      if (a > peak) peak = a;
    }
    if (peak > 1e-4) {
      const scale = Math.min(2.5, 0.89 / peak);
      for (let i = 0; i < out.length; i++) {
        out[i] = Math.max(-1, Math.min(1, out[i] * scale));
      }
    }
    return out;
  }

  function acousticStats(pcm, sr = 16000) {
    const step = Math.max(64, Math.floor(sr * 0.05));
    const rmsList = [];
    let peak = 0;
    let sumSq = 0;
    for (let i = 0; i < pcm.length; i++) {
      const a = Math.abs(pcm[i]);
      if (a > peak) peak = a;
      sumSq += pcm[i] * pcm[i];
    }
    for (let i = 0; i + step <= pcm.length; i += step) {
      let s = 0;
      for (let j = 0; j < step; j++) s += pcm[i + j] * pcm[i + j];
      const r = Math.sqrt(s / step);
      if (r > 1e-5) rmsList.push(r);
    }
    rmsList.sort((a, b) => a - b);
    const noiseRms = rmsList.length ? rmsList[Math.floor(rmsList.length * 0.1)] : 1e-4;
    const speechRms = rmsList.length ? rmsList[Math.floor(rmsList.length * 0.75)] : Math.sqrt(sumSq / Math.max(1, pcm.length));
    return {
      peakDb: Number((20 * Math.log10(peak + 1e-7)).toFixed(1)),
      rmsDb: Number((20 * Math.log10(speechRms + 1e-7)).toFixed(1)),
      noiseDb: Number((20 * Math.log10(noiseRms + 1e-7)).toFixed(1)),
      snrDb: Number((20 * Math.log10((speechRms + 1e-7) / (noiseRms + 1e-7))).toFixed(1))
    };
  }

  function encodeWavFromFloat32(pcm, sr = 16000) {
    const numSamples = pcm.length;
    const buf = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const s = Math.max(-1, Math.min(1, pcm[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return buf;
  }

  async function decodeUrlToMonoPCM(url, targetSr = 16000) {
    const resp = await fetch(url);
    const arr = await resp.arrayBuffer();
    const ctx = ensureAudioCtx();
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    const len = Math.max(1, Math.ceil(decoded.duration * targetSr));
    const offCtx = new OfflineAudioContext(1, len, targetSr);
    const src = offCtx.createBufferSource();
    src.buffer = decoded;
    src.connect(offCtx.destination);
    src.start(0);
    const rendered = await offCtx.startRendering();
    return { pcm: rendered.getChannelData(0), sampleRate: targetSr, duration: decoded.duration };
  }

  // ===== CACHED WAVEFORM PEAKS & FILMSTRIP THUMBNAILS =====
  const waveformCache = new Map();
  const waveformPending = new Set();
  const thumbStripCache = new Map();
  const thumbPending = new Set();

  function getWaveformPeaks(mediaId, url, onReady, barCount = 180) {
    if (waveformCache.has(mediaId)) return waveformCache.get(mediaId);
    if (!url || waveformPending.has(mediaId)) return null;
    waveformPending.add(mediaId);
    decodeUrlToMonoPCM(url, 8000).then(({ pcm }) => {
      const peaks = new Float32Array(barCount);
      const step = Math.max(1, Math.floor(pcm.length / barCount));
      let maxP = 0.01;
      for (let i = 0; i < barCount; i++) {
        let p = 0;
        const start = i * step;
        const end = Math.min(pcm.length, start + step);
        for (let j = start; j < end; j++) {
          const a = Math.abs(pcm[j]);
          if (a > p) p = a;
        }
        peaks[i] = p;
        if (p > maxP) maxP = p;
      }
      for (let i = 0; i < barCount; i++) peaks[i] = Math.min(1, peaks[i] / maxP);
      waveformCache.set(mediaId, peaks);
      waveformPending.delete(mediaId);
      if (typeof onReady === 'function') onReady(peaks);
    }).catch(() => {
      waveformPending.delete(mediaId);
    });
    return null;
  }

  function drawWaveformCanvas(canvas, peaks, clipWidthPx) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(24, Math.floor(clipWidthPx));
    const h = 30;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Subtle horizontal center reference line
    ctx.fillStyle = 'rgba(120, 195, 245, 0.22)';
    ctx.fillRect(0, Math.floor(h * 0.56), w, 1);

    const barW = 2;
    const gap = 1;
    const stride = barW + gap;
    const count = Math.max(4, Math.floor(w / stride));

    for (let i = 0; i < count; i++) {
      let amp = 0.45;
      if (peaks && peaks.length > 0) {
        const idx = Math.min(peaks.length - 1, Math.floor((i / count) * peaks.length));
        amp = Math.max(0.08, peaks[idx]);
      } else {
        // Fallback deterministic waveform while audio decodes
        amp = 0.25 + 0.65 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.13));
      }
      const barH = Math.max(3, Math.round(amp * (h - 3)));
      const x = i * stride;
      const y = h - barH;
      ctx.fillStyle = '#1b8cc4';
      ctx.fillRect(x, y, barW, barH);
      // Orange peak tip matching CapCut waveform style
      if (amp > 0.52) {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(x, y, barW, 2);
      }
    }
  }

  function getThumbnailStrip(mediaId, item, el, onReady) {
    if (thumbStripCache.has(mediaId)) return thumbStripCache.get(mediaId);
    if (!item) return null;
    if (item.type === 'image') {
      const src = item.url || (el && el.src) || '';
      if (src) {
        const arr = [src];
        thumbStripCache.set(mediaId, arr);
        return arr;
      }
      return null;
    }
    const tries = thumbTries.get(item.url) || 0;
    if (item.type !== 'video' || !item.url || thumbPending.has(mediaId) || tries >= 3) return null;
    thumbTries.set(item.url, tries + 1);
    thumbPending.add(mediaId);
    const show = (frames) => { thumbStripCache.set(mediaId, frames.slice()); if (typeof onReady === 'function') onReady(frames); };
    const lane = thumbTurn++ % thumbLines.length;
    thumbLines[lane] = thumbLines[lane].then(() => grabFrames(item, show)).catch(() => []).then((frames) => {
      thumbPending.delete(mediaId);
      if (frames.length) thumbStripCache.set(mediaId, frames);
      if (typeof onReady === 'function') onReady(frames);
    });
    return null;
  }

  // Lấy ảnh thu nhỏ hai tệp một lúc, có hình đầu là hiện ngay; chờ khung hình giải mã xong mới chụp, nếu không sẽ ra ảnh đen
  const thumbLines = [Promise.resolve(), Promise.resolve()];
  let thumbTurn = 0;
  const thumbTries = new Map();
  async function grabFrames(item, onFirst) {
    const vid = document.createElement('video');
    const wait = (name, ms) => new Promise((resolve) => {
      const end = (ok) => { clearTimeout(timer); vid.removeEventListener(name, yes); vid.removeEventListener('error', no); resolve(ok); };
      const yes = () => end(true);
      const no = () => end(false);
      const timer = setTimeout(no, ms);
      vid.addEventListener(name, yes);
      vid.addEventListener('error', no);
    });
    try {
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      const loaded = wait('loadeddata', 8000);
      vid.src = item.url;
      if (!(await loaded) || !vid.videoWidth) return [];
      const dur = Math.max(0.1, Number.isFinite(vid.duration) ? vid.duration : item.duration || 5);
      const count = Math.min(6, Math.max(2, Math.ceil(dur / 2)));
      // Gấp đôi cỡ hiển thị để vẫn nét trên màn hình phóng 150–200%; cắt vừa khung, không bóp méo video dọc
      const [W, H] = [384, 216];
      const k = Math.max(W / vid.videoWidth, H / vid.videoHeight);
      const [w, h] = [vid.videoWidth * k, vid.videoHeight * k];
      const frames = [];
      for (let i = 0; i < count; i++) {
        const seeked = wait('seeked', 4000);
        vid.currentTime = Math.max(0, Math.min(dur - 0.05, (i + 0.2) * (dur / count)));
        if (!(await seeked) || vid.readyState < 2) continue;
        const cvs = document.createElement('canvas');
        cvs.width = W;
        cvs.height = H;
        // Dùng drawImage vì createImageBitmap bỏ qua cờ xoay của video điện thoại
        const c = cvs.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(vid, (W - w) / 2, (H - h) / 2, w, h);
        frames.push(cvs.toDataURL('image/jpeg', 0.88));
        if (frames.length === 1) onFirst(frames);
      }
      return frames;
    } finally {
      vid.removeAttribute('src');
      vid.load();
    }
  }

  global.CapCapProEngine = {
    QUICK_TEXT_PRESETS,
    easeBack,
    easeOut,
    wrapLines,
    ensureAudioCtx,
    wireMediaElement,
    applyClipAudioFX,
    updateNoiseGate,
    fftRadix2,
    spectralDenoisePCM,
    acousticStats,
    encodeWavFromFloat32,
    decodeUrlToMonoPCM,
    getWaveformPeaks,
    drawWaveformCanvas,
    getThumbnailStrip
  };
})(typeof window !== 'undefined' ? window : globalThis);
