// FrameLab Pro Engine v1.5.0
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
    if (!el || el._framelabFx) return el ? el._framelabFx : null;
    const ctx = ensureAudioCtx();
    if (!ctx) return null;
    try {
      const src = ctx.createMediaElementSource(el);
      const makeup = ctx.createGain();
      // Luôn coi là hai kênh, không thì tiếng một kênh bị nhỏ đi ở giữa
      makeup.channelCount = 2; makeup.channelCountMode = 'explicit';
      const pan = ctx.createStereoPanner();
      const meter = ctx.createAnalyser();
      meter.fftSize = 1024;
      src.connect(makeup); makeup.connect(pan); pan.connect(meter);
      meter.connect(ctx.destination);
      el._framelabFx = { src, makeup, pan, meter };
      return el._framelabFx;
    } catch (_) {
      return null;
    }
  }

  // el.volume tối đa là 1, phần trên 0 dB phải khuếch đại riêng. Lọc ồn, EQ, đổi giọng nằm ở tệp tiếng dựng sẵn
  let metering = false;
  function applyClipAudioFX(el, clip, boost = 1, pan = 0) {
    if (!el || !clip) return;
    if (boost <= 1.001 && !pan && !metering && !el._framelabFx) return;
    const fx = wireMediaElement(el);
    if (!fx || !audioCtx) return;
    fx.makeup.gain.setTargetAtTime(boost, audioCtx.currentTime, 0.02);
    fx.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan / 100)), audioCtx.currentTime, 0.02);
  }
  const setMetering = (on) => { metering = on; };
  const wave = new Float32Array(1024);
  // Đỉnh sóng đang phát (0..1+) của một trình phát
  function levelOf(el) {
    const fx = el && el._framelabFx;
    if (!fx || el.paused) return 0;
    fx.meter.getFloatTimeDomainData(wave);
    let p = 0; for (let i = 0; i < wave.length; i++) { const v = Math.abs(wave[i]); if (v > p) p = v; }
    return p * 1;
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

  // ===== FILMSTRIP THUMBNAILS =====
  const thumbStripCache = new Map();
  const thumbPending = new Set();

  // Bản thu nhỏ của một ảnh, cạnh dài tối đa side; không làm được thì trả về null
  let shrinkLine = Promise.resolve();
  function smallImage(src, side, quality) { // lần lượt từng ảnh, không giải mã cả kho cùng lúc
    const job = shrinkLine.then(() => shrinkOne(src, side, quality));
    shrinkLine = job;
    return job;
  }
  async function shrinkOne(src, side, quality) {
    try {
      const blob = await (await fetch(src)).blob();
      const full = await createImageBitmap(blob);
      const k = side / Math.max(full.width, full.height);
      if (k >= 1) { full.close(); return null; }
      const c = new OffscreenCanvas(Math.max(1, Math.round(full.width * k)), Math.max(1, Math.round(full.height * k)));
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(full, 0, 0, c.width, c.height);
      full.close();
      return await c.convertToBlob({ type: 'image/webp', quality });
    } catch (_) { return null; }
  }

  function getThumbnailStrip(mediaId, item, el, onReady) {
    if (thumbStripCache.has(mediaId)) return thumbStripCache.get(mediaId);
    if (!item) return null;
    if (item.type === 'image') {
      const src = item.url || (el && el.src) || '';
      if (!src) return null;
      // Ảnh lớn làm ảnh thu nhỏ riêng: để nguyên thì mỗi ô nhỏ bắt trình duyệt giữ cả ảnh gốc trong RAM
      const big = (Number(item.width) || 0) * (Number(item.height) || 0);
      if (/\.(gif|svg|webp|apng)$/i.test(item.filePath || item.name || '') || (big && big < 1e6)) { thumbStripCache.set(mediaId, [src]); return [src]; }
      if (!thumbPending.has(mediaId)) {
        thumbPending.add(mediaId);
        const lane = thumbTurn++ % thumbLines.length;
        thumbLines[lane] = thumbLines[lane].then(() => smallImage(src, 512, 0.86)).then((b) => (b ? new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(src); r.readAsDataURL(b); }) : src)).then((x) => {
          thumbPending.delete(mediaId);
          thumbStripCache.set(mediaId, [x]);
          if (typeof onReady === 'function') onReady([x]);
        });
      }
      return null;
    }
    const tries = thumbTries.get(item.url) || 0;
    if (item.type !== 'video' || !item.url || thumbPending.has(mediaId) || tries >= 3) return null;
    thumbPending.add(mediaId);
    const show = (frames) => { thumbStripCache.set(mediaId, frames.slice()); if (typeof onReady === 'function') onReady(frames); };
    const lane = thumbTurn++ % thumbLines.length;
    thumbLines[lane] = thumbLines[lane].then(() => grabFrames(item, show)).catch(() => []).then((frames) => {
      thumbPending.delete(mediaId);
      // Chỉ đếm lần hỏng: nhiều mục trỏ chung một tệp vẫn lấy được ảnh
      if (frames.length) { thumbStripCache.set(mediaId, frames); thumbTries.delete(item.url); } else thumbTries.set(item.url, (thumbTries.get(item.url) || 0) + 1);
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

  global.FrameLabProEngine = {
    QUICK_TEXT_PRESETS,
    easeBack,
    easeOut,
    wrapLines,
    ensureAudioCtx,
    wireMediaElement,
    applyClipAudioFX,
    setMetering,
    levelOf,
    fftRadix2,
    spectralDenoisePCM,
    acousticStats,
    encodeWavFromFloat32,
    decodeUrlToMonoPCM,
    getThumbnailStrip,
    smallImage
  };
})(typeof window !== 'undefined' ? window : globalThis);
