(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FrameLabColorVoiceTts = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const VOICE_FX_PRESETS = [
    { id: 'none', name: 'Gốc', ffmpeg: '', rate: 1.0, lowGain: 0, midGain: 0, highGain: 0 },
    {
      id: 'podcast',
      name: 'Podcast ấm',
      ffmpeg: 'highpass=f=85,equalizer=f=180:width_type=h:width=140:g=3,equalizer=f=3200:width_type=h:width=1000:g=2.5,acompressor=threshold=-18dB:ratio=3',
      rate: 1.0, lowGain: 3.5, midGain: 1.5, highGain: 2.0
    },
    {
      id: 'reverb',
      name: 'Vang phòng',
      ffmpeg: 'aecho=0.8:0.88:55|110:0.35|0.22',
      rate: 1.0, lowGain: 1.0, midGain: 0, highGain: 1.5
    },
    {
      id: 'radio',
      name: 'Radio nén',
      ffmpeg: 'highpass=f=350,lowpass=f=3200,acompressor=threshold=-20dB:ratio=5',
      rate: 1.0, lowGain: -10, midGain: 5, highGain: -8
    },
    {
      id: 'cartoon',
      name: 'Hoạt hình',
      ffmpeg: 'aresample=48000,asetrate=48000*1.28,aresample=48000,atempo=0.781',
      rate: 1.28, lowGain: -4, midGain: 2, highGain: 4
    },
    {
      id: 'deep',
      name: 'Giọng trầm',
      ffmpeg: 'aresample=48000,asetrate=48000*0.80,aresample=48000,atempo=1.25',
      rate: 0.80, lowGain: 6, midGain: -1, highGain: -3
    },
    {
      id: 'phone',
      name: 'Điện thoại',
      ffmpeg: 'highpass=f=420,lowpass=f=2800,acompressor=threshold=-20dB:ratio=4',
      rate: 1.0, lowGain: -12, midGain: 6, highGain: -10
    },
    {
      id: 'child',
      name: 'Trẻ em',
      ffmpeg: 'aresample=48000,asetrate=48000*1.45,aresample=48000,atempo=0.690',
      rate: 1.45, lowGain: -6, midGain: 2, highGain: 5
    },
    {
      id: 'monster',
      name: 'Quái vật',
      ffmpeg: 'aresample=48000,asetrate=48000*0.64,aresample=48000,atempo=1.5625,bass=g=5',
      rate: 0.64, lowGain: 8, midGain: -1, highGain: -5
    },
    {
      id: 'speaker',
      name: 'Loa phóng thanh',
      ffmpeg: 'highpass=f=500,lowpass=f=3800,acompressor=threshold=-24dB:ratio=8:makeup=3,aecho=0.8:0.6:28:0.25',
      rate: 1.0, lowGain: -14, midGain: 8, highGain: -6
    },
    {
      id: 'hall',
      name: 'Hội trường',
      ffmpeg: 'aecho=0.8:0.9:90|180|320:0.4|0.28|0.18',
      rate: 1.0, lowGain: 1.5, midGain: 0, highGain: 1
    }
  ];

  const FREE_TTS_VOICES = [
    { id: 'vi-VN-HoaiMyNeural', label: 'Nữ Việt · Edge', lang: 'vi', engine: 'edge' },
    { id: 'vi-VN-NamMinhNeural', label: 'Nam Việt · Edge', lang: 'vi', engine: 'edge' },
    { id: 'en-US-AriaNeural', label: 'Nữ Anh · Edge', lang: 'en', engine: 'edge' },
    { id: 'en-US-GuyNeural', label: 'Nam Anh · Edge', lang: 'en', engine: 'edge' },
    { id: 'gtts-vi', label: 'Tiếng Việt · Google', lang: 'vi', engine: 'gtts' },
    { id: 'gtts-en', label: 'Tiếng Anh · Google', lang: 'en', engine: 'gtts' }
  ];

  // Giọng có sẵn của Gemini TTS, đọc được tiếng Việt, dùng API Key của người dùng
  const API_TTS_VOICES = [
    { id: 'Kore', label: 'Nữ · Kore' },
    { id: 'Aoede', label: 'Nữ · Aoede' },
    { id: 'Leda', label: 'Nữ · Leda' },
    { id: 'Zephyr', label: 'Nữ · Zephyr' },
    { id: 'Puck', label: 'Nam · Puck' },
    { id: 'Charon', label: 'Nam · Charon' },
    { id: 'Fenrir', label: 'Nam · Fenrir' },
    { id: 'Orus', label: 'Nam · Orus' }
  ];

  function buildVoiceFxFfmpegFilter(presetId) {
    const found = VOICE_FX_PRESETS.find((p) => p.id === presetId);
    return (found && found.ffmpeg) || '';
  }

  function getVoiceFxProfile(presetId) {
    return VOICE_FX_PRESETS.find((p) => p.id === presetId) || VOICE_FX_PRESETS[0];
  }

  function parseCubeLut(cubeText) {
    if (!cubeText || typeof cubeText !== 'string') {
      throw new Error('Nội dung tệp .cube trống');
    }
    const lines = cubeText.split(/\r?\n/);
    let title = 'LUT';
    let size = 0;
    const values = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('#')) continue;
      if (line.toUpperCase().startsWith('TITLE')) {
        const m = line.match(/TITLE\s+"?([^"]+)"?/i);
        if (m && m[1]) title = m[1].trim();
        continue;
      }
      if (line.toUpperCase().startsWith('LUT_3D_SIZE')) {
        const parts = line.split(/\s+/);
        size = parseInt(parts[1], 10) || 0;
        continue;
      }
      if (/^(DOMAIN_MIN|DOMAIN_MAX|LUT_1D_SIZE)/i.test(line)) continue;
      const parts = line.split(/\s+/);
      if (parts.length >= 3) {
        const r = parseFloat(parts[0]);
        const g = parseFloat(parts[1]);
        const b = parseFloat(parts[2]);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          values.push(r, g, b);
        }
      }
    }

    if (size < 2 || size > 65) {
      throw new Error(`Kích thước LUT_3D_SIZE không hợp lệ (${size})`);
    }
    const expected = size * size * size * 3;
    if (values.length < expected) {
      throw new Error(`Tệp .cube thiếu dữ liệu (${Math.floor(values.length / 3)}/${size * size * size})`);
    }
    return {
      title,
      size,
      data: new Float32Array(values.slice(0, expected))
    };
  }

  function applyLutToImageData(imageData, lut, intensity = 1) {
    if (!imageData || !imageData.data || !lut || !lut.data || !lut.size) return imageData;
    const mix = Math.max(0, Math.min(1, Number(intensity)));
    if (mix <= 0) return imageData;
    const d = imageData.data;
    const size = lut.size;
    const maxIdx = size - 1;
    const table = lut.data;
    const inv255 = 1 / 255;

    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i] * inv255 * maxIdx;
      const g = d[i + 1] * inv255 * maxIdx;
      const b = d[i + 2] * inv255 * maxIdx;

      const r0 = Math.floor(r);
      const g0 = Math.floor(g);
      const b0 = Math.floor(b);
      const r1 = Math.min(maxIdx, r0 + 1);
      const g1 = Math.min(maxIdx, g0 + 1);
      const b1 = Math.min(maxIdx, b0 + 1);
      const fr = r - r0;
      const fg = g - g0;
      const fb = b - b0;

      const idx000 = ((b0 * size + g0) * size + r0) * 3;
      const idx100 = ((b0 * size + g0) * size + r1) * 3;
      const idx010 = ((b0 * size + g1) * size + r0) * 3;
      const idx110 = ((b0 * size + g1) * size + r1) * 3;
      const idx001 = ((b1 * size + g0) * size + r0) * 3;
      const idx101 = ((b1 * size + g0) * size + r1) * 3;
      const idx011 = ((b1 * size + g1) * size + r0) * 3;
      const idx111 = ((b1 * size + g1) * size + r1) * 3;

      for (let c = 0; c < 3; c++) {
        const c00 = table[idx000 + c] * (1 - fr) + table[idx100 + c] * fr;
        const c10 = table[idx010 + c] * (1 - fr) + table[idx110 + c] * fr;
        const c01 = table[idx001 + c] * (1 - fr) + table[idx101 + c] * fr;
        const c11 = table[idx011 + c] * (1 - fr) + table[idx111 + c] * fr;
        const c0 = c00 * (1 - fg) + c10 * fg;
        const c1 = c01 * (1 - fg) + c11 * fg;
        const outVal = (c0 * (1 - fb) + c1 * fb) * 255;
        d[i + c] = Math.max(0, Math.min(255, Math.round(d[i + c] * (1 - mix) + outVal * mix)));
      }
    }
    return imageData;
  }

  function escapeFfmpegPath(filePath) {
    return String(filePath || '')
      .replace(/\\/g, '/')
      .replace(/:/g, '\\:')
      .replace(/'/g, "'\\\\\\''");
  }

  function buildLutFfmpegFilter(lutPath, enableExpr = '') {
    if (!lutPath) return '';
    const esc = escapeFfmpegPath(lutPath);
    const en = enableExpr ? `:enable='${enableExpr}'` : '';
    return `lut3d=file='${esc}':interp=trilinear${en}`;
  }

  function createAdjustmentClip(start = 0, duration = 5, track = 'V2') {
    return {
      id: `adj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      track,
      type: 'adjustment',
      name: 'Lớp màu',
      start: Math.max(0, Number(start) || 0),
      duration: Math.max(0.5, Number(duration) || 5),
      disabled: false,
      adjust: { brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0 },
      lutPath: '',
      lutName: '',
      lutIntensity: 100
    };
  }

  function getActiveAdjustmentsAt(clips, t) {
    return (clips || []).filter((c) =>
      c && c.type === 'adjustment' && !c.disabled && t >= c.start && t <= c.start + (c.duration || 0)
    );
  }

  function buildCssFilterFromAdjust(adj = {}) {
    const b = 1 + (Number(adj.brightness) || 0) / 100;
    const c = 1 + (Number(adj.contrast) || 0) / 100;
    const s = 1 + (Number(adj.saturation) || 0) / 100;
    const temp = Number(adj.temp) || 0;
    const parts = [];
    if (Math.abs(b - 1) > 0.005) parts.push(`brightness(${Math.max(0.1, b).toFixed(2)})`);
    if (Math.abs(c - 1) > 0.005) parts.push(`contrast(${Math.max(0.1, c).toFixed(2)})`);
    if (Math.abs(s - 1) > 0.005) parts.push(`saturate(${Math.max(0, s).toFixed(2)})`);
    if (temp > 0) parts.push(`sepia(${Math.min(0.45, temp / 150).toFixed(2)})`);
    else if (temp < 0) parts.push(`hue-rotate(${Math.max(-35, temp * 0.4).toFixed(1)}deg)`);
    return parts.join(' ');
  }

  function buildAdjustmentFfmpegFilters(adjClips = []) {
    const out = [];
    (adjClips || []).filter((c) => c && c.type === 'adjustment' && !c.disabled).forEach((c) => {
      const s = Math.max(0, Number(c.start) || 0).toFixed(3);
      const e = (Math.max(0, Number(c.start) || 0) + Math.max(0.1, Number(c.duration) || 3)).toFixed(3);
      const en = `between(t,${s},${e})`;
      const adj = c.adjust || {};
      const br = (Number(adj.brightness) || 0) / 100;
      const ct = 1 + (Number(adj.contrast) || 0) / 100;
      const st = 1 + (Number(adj.saturation) || 0) / 100;
      if (Math.abs(br) > 0.005 || Math.abs(ct - 1) > 0.005 || Math.abs(st - 1) > 0.005) {
        out.push(`eq=brightness=${br.toFixed(2)}:contrast=${Math.max(0.2, ct).toFixed(2)}:saturation=${Math.max(0, st).toFixed(2)}:enable='${en}'`);
      }
      const temp = Number(adj.temp) || 0;
      const tint = Number(adj.tint) || 0;
      if (temp !== 0 || tint !== 0) {
        const rs = Math.max(-0.5, Math.min(0.5, temp / 200)).toFixed(2);
        const bs = Math.max(-0.5, Math.min(0.5, -temp / 200)).toFixed(2);
        const gs = Math.max(-0.5, Math.min(0.5, -tint / 200)).toFixed(2);
        out.push(`colorbalance=rs=${rs}:gs=${gs}:bs=${bs}:enable='${en}'`);
      }
      if (c.lutPath) {
        out.push(buildLutFfmpegFilter(c.lutPath, en));
      }
    });
    return out;
  }

  return {
    VOICE_FX_PRESETS,
    FREE_TTS_VOICES,
    API_TTS_VOICES,
    buildVoiceFxFfmpegFilter,
    getVoiceFxProfile,
    parseCubeLut,
    applyLutToImageData,
    buildLutFfmpegFilter,
    escapeFfmpegPath,
    createAdjustmentClip,
    getActiveAdjustmentsAt,
    buildCssFilterFromAdjust,
    buildAdjustmentFfmpegFilters
  };
});
