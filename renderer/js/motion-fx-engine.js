/* FrameLab Studio - Stage 3 Motion & FX Engine (Keyframes, Compound Clip, Speed Ramp, Mask, Chroma Key) */
(function initFrameLabMotionFx(root) {
  const Dung = typeof module !== 'undefined' && module.exports ? require('./dung-core') : root.FrameLabDungCore;
  // Thu phóng riêng bề rộng và bề cao khi tắt Thu phóng đồng nhất
  const stretchOf = (c) => (c.uniformScale === false ? [c.stretchX, c.stretchY].map((v) => Math.max(0.1, Math.min(3, (Number(v) || 100) / 100))) : [1, 1]);
  const SPEED_RAMP_PRESETS = [
    { id: 'none', label: 'Đều', points: [[0, 1], [1, 1]] },
    { id: 'montage', label: 'Montage', points: [[0, 2.2], [0.25, 0.55], [0.7, 0.6], [1, 2.4]] },
    { id: 'hero', label: 'Hero', points: [[0, 1.8], [0.35, 0.35], [0.65, 0.35], [1, 2.0]] },
    { id: 'bullet', label: 'Bullet', points: [[0, 3.0], [0.2, 0.4], [0.8, 0.4], [1, 2.8]] },
    { id: 'jump_cut', label: 'Jump Cut', points: [[0, 1.0], [0.4, 3.2], [0.6, 0.5], [1, 1.2]] },
    { id: 'flash_in', label: 'Flash In', points: [[0, 3.5], [0.3, 1.0], [1, 1.0]] },
    { id: 'flash_out', label: 'Flash Out', points: [[0, 1.0], [0.7, 1.0], [1, 3.5]] }
  ];

  const MASK_SHAPES = [
    { id: 'none', label: 'Không' },
    { id: 'circle', label: 'Tròn' },
    { id: 'rect', label: 'Chữ nhật' },
    { id: 'split_h', label: 'Chia ngang' },
    { id: 'split_v', label: 'Chia dọc' },
    { id: 'heart', label: 'Trái tim' }
  ];

  function easeInOutCubic(t) {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  // ===== 1. KEYFRAMES (posX, posY, scale, opacity) =====
  function addOrUpdateKeyframe(clip, localTime, values = {}) {
    if (!clip) return null;
    if (!Array.isArray(clip.keyframes)) clip.keyframes = [];
    const t = Math.max(0, Math.round((Number(localTime) || 0) * 100) / 100);
    const kf = {
      t,
      posX: values.posX !== undefined ? Number(values.posX) : (Number(clip.posX) || 0),
      posY: values.posY !== undefined ? Number(values.posY) : (Number(clip.posY) || 0),
      scale: values.scale !== undefined ? Number(values.scale) : (Number(clip.scale) || 100),
      opacity: values.opacity !== undefined ? Number(values.opacity) : (clip.opacity !== undefined ? Number(clip.opacity) : 100)
    };
    const existingIdx = clip.keyframes.findIndex((k) => Math.abs(k.t - t) <= 0.08);
    const how = Dung.cleanEase(values.e !== undefined ? values.e : existingIdx >= 0 ? clip.keyframes[existingIdx].e : undefined);
    if (how) kf.e = how;
    if (existingIdx >= 0) clip.keyframes[existingIdx] = kf;
    else clip.keyframes.push(kf);
    clip.keyframes.sort((a, b) => a.t - b.t);
    return kf;
  }

  function removeKeyframeAt(clip, localTime, tol = 0.08) {
    if (!clip || !Array.isArray(clip.keyframes)) return false;
    const t = Number(localTime) || 0;
    const idx = clip.keyframes.findIndex((k) => Math.abs(k.t - t) <= tol);
    if (idx < 0) return false;
    clip.keyframes.splice(idx, 1);
    return true;
  }

  function evaluateKeyframes(clip, localTime) {
    const base = {
      posX: Number(clip && clip.posX) || 0,
      posY: Number(clip && clip.posY) || 0,
      scale: Number(clip && clip.scale) || 100,
      opacity: (clip && clip.opacity !== undefined) ? Number(clip.opacity) : 100
    };
    if (!clip || !Array.isArray(clip.keyframes) || clip.keyframes.length === 0) return base;
    const kfs = clip.keyframes;
    const t = Math.max(0, Number(localTime) || 0);
    if (t <= kfs[0].t) return { posX: kfs[0].posX, posY: kfs[0].posY, scale: kfs[0].scale, opacity: kfs[0].opacity };
    const last = kfs[kfs.length - 1];
    if (t >= last.t) return { posX: last.posX, posY: last.posY, scale: last.scale, opacity: last.opacity };
    for (let i = 0; i < kfs.length - 1; i++) {
      const a = kfs[i];
      const b = kfs[i + 1];
      if (t >= a.t && t <= b.t) {
        const span = Math.max(0.0001, b.t - a.t);
        const u = Dung.ease(a.e, (t - a.t) / span);
        return {
          posX: a.posX + (b.posX - a.posX) * u,
          posY: a.posY + (b.posY - a.posY) * u,
          scale: a.scale + (b.scale - a.scale) * u,
          opacity: a.opacity + (b.opacity - a.opacity) * u
        };
      }
    }
    return base;
  }

  // ===== 2. COMPOUND CLIP (Lossless Group & Ungroup) =====
  function groupClipsToCompound(clips, targetIds) {
    const idSet = new Set(Array.isArray(targetIds) ? targetIds : [targetIds]);
    const members = (clips || []).filter((c) => idSet.has(c.id));
    if (members.length === 0) return null;
    const minStart = members.reduce((m, c) => Math.min(m, Number(c.start) || 0), Infinity);
    const maxEnd = members.reduce((m, c) => Math.max(m, (Number(c.start) || 0) + (Number(c.duration) || 1)), 0);
    const primary = members.find((c) => c.track === 'V1') || members[0];
    const subClips = members.map((c) => ({
      ...JSON.parse(JSON.stringify(c)),
      relStart: Math.round(((Number(c.start) || 0) - minStart) * 1000) / 1000
    }));
    const compound = {
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type: 'compound',
      track: primary.track || 'V1',
      name: `Nhóm · ${members.length} clip`,
      start: Math.round(minStart * 1000) / 1000,
      duration: Math.max(0.2, Math.round((maxEnd - minStart) * 1000) / 1000),
      filePath: primary.filePath || '',
      mediaId: primary.mediaId || '',
      scale: 100,
      posX: 0,
      posY: 0,
      opacity: 100,
      subClips
    };
    const remaining = (clips || []).filter((c) => !idSet.has(c.id));
    remaining.push(compound);
    return { compound, clips: remaining };
  }

  function ungroupCompoundClip(clips, compoundId) {
    const idx = (clips || []).findIndex((c) => c.id === compoundId && c.type === 'compound' && Array.isArray(c.subClips));
    if (idx < 0) return null;
    const cmp = clips[idx];
    const restored = cmp.subClips.map((sub) => {
      const copy = JSON.parse(JSON.stringify(sub));
      copy.start = Math.max(0, Math.round(((Number(cmp.start) || 0) + (Number(sub.relStart) || 0)) * 1000) / 1000);
      delete copy.relStart;
      return copy;
    });
    const nextClips = clips.slice();
    nextClips.splice(idx, 1, ...restored);
    return { restored, clips: nextClips };
  }

  // ===== 3. SPEED RAMP =====
  let rampSeq = 0;

  function getSpeedAtProgress(presetId, progress01) {
    const own = Dung.rampPoints(presetId);
    const preset = own ? { points: own } : SPEED_RAMP_PRESETS.find((p) => p.id === presetId);
    if (!preset || preset.id === 'none') return 1;
    const p = Math.max(0, Math.min(1, Number(progress01) || 0));
    const pts = preset.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      if (p >= x0 && p <= x1) {
        const u = easeInOutCubic((p - x0) / Math.max(0.0001, x1 - x0));
        return Math.round((y0 + (y1 - y0) * u) * 1000) / 1000;
      }
    }
    return 1;
  }

  function mapSpeedRampTime(presetId, localTime, duration) {
    if (!presetId || presetId === 'none' || !duration || duration <= 0) return Math.max(0, Number(localTime) || 0);
    const steps = 24;
    const clamped = Math.max(0, Math.min(duration, Number(localTime) || 0));
    const dt = clamped / steps;
    let mapped = 0;
    for (let i = 0; i < steps; i++) {
      const prog = ((i + 0.5) * dt) / duration;
      mapped += dt * getSpeedAtProgress(presetId, prog);
    }
    return Math.round(mapped * 1000) / 1000;
  }

  // Bảng quy đổi thời gian timeline -> thời gian nguồn theo đúng đường cong xem trước
  function getSpeedRampTable(presetId, duration, steps = 32) {
    const dur = Math.max(0.2, Number(duration) || 3);
    const rows = [];
    for (let i = 0; i <= steps; i++) {
      const out = (dur * i) / steps;
      rows.push([out, mapSpeedRampTime(presetId, out, dur)]);
    }
    return rows;
  }

  function buildSpeedRampFfmpegExpr(presetId, duration) {
    if (!presetId || presetId === 'none') return '';
    const rows = getSpeedRampTable(presetId, duration);
    const T = '((PTS-STARTPTS)*TB)';
    const terms = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const [o0, s0] = rows[i];
      const [o1, s1] = rows[i + 1];
      const rate = (o1 - o0) / Math.max(1e-4, s1 - s0);
      const upper = i === rows.length - 2 ? '' : `*lt(${T},${s1.toFixed(4)})`;
      terms.push(`gte(${T},${s0.toFixed(4)})${upper}*(${o0.toFixed(4)}+(${T}-${s0.toFixed(4)})*${rate.toFixed(5)})`);
    }
    return `setpts='(${terms.join('+')})/TB'`;
  }

  function buildSpeedRampAudioFilter(presetId, duration) {
    const rows = getSpeedRampTable(presetId, duration);
    const tempo = (i) => {
      const v = (rows[i + 1][1] - rows[i][1]) / Math.max(1e-4, rows[i + 1][0] - rows[i][0]);
      return Math.sqrt(Math.max(0.25, Math.min(4, v))).toFixed(4);
    };
    const id = `r${++rampSeq}`;
    const cmds = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const v = tempo(i);
      cmds.push(`${rows[i][1].toFixed(3)} atempo@${id}a tempo ${v},atempo@${id}b tempo ${v}`);
    }
    return `asendcmd=c='${cmds.join(';')}',atempo@${id}a=${tempo(0)},atempo@${id}b=${tempo(0)}`;
  }

  // ===== 4. MASK (Canvas & FFmpeg) =====
  function applyCanvasMask(ctx, w, h, mask) {
    if (!ctx || !mask || !mask.shape || mask.shape === 'none') return;
    const scale = Math.max(0.2, Math.min(1, (Number(mask.scale) || 80) / 100));
    const cx = w / 2;
    const cy = h / 2;
    ctx.beginPath();
    if (mask.shape === 'circle') {
      const r = (Math.min(w, h) / 2) * scale;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    } else if (mask.shape === 'rect') {
      const rw = w * scale;
      const rh = h * scale;
      const rad = Math.min(rw, rh) * 0.08;
      const x = cx - rw / 2;
      const y = cy - rh / 2;
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + rw - rad, y);
      ctx.quadraticCurveTo(x + rw, y, x + rw, y + rad);
      ctx.lineTo(x + rw, y + rh - rad);
      ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rad, y + rh);
      ctx.lineTo(x + rad, y + rh);
      ctx.quadraticCurveTo(x, y + rh, x, y + rh - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
    } else if (mask.shape === 'split_h') {
      ctx.rect(0, 0, w, h * scale);
    } else if (mask.shape === 'split_v') {
      ctx.rect(0, 0, w * scale, h);
    } else if (mask.shape === 'heart') {
      const s = Math.min(w, h) * 0.42 * scale;
      ctx.moveTo(cx, cy + s * 0.7);
      ctx.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.7, cy - s * 1.1, cx, cy - s * 0.35);
      ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.7);
    }
    ctx.closePath();
    ctx.clip();
  }

  // Biểu thức geq cho một khung mặt nạ xám W x H, cùng hình học với applyCanvasMask()
  function buildMaskFfmpegFilter(mask, w = 1080, h = 1920) {
    if (!mask || !mask.shape || mask.shape === 'none' || !MASK_SHAPES.some((m) => m.id === mask.shape)) return '';
    const scale = Math.max(0.2, Math.min(1, (Number(mask.scale) || 80) / 100));
    const f = (v) => Number(v.toFixed(3));
    const cx = w / 2;
    const cy = h / 2;
    let inside;
    if (mask.shape === 'circle') {
      const r = (Math.min(w, h) / 2) * scale;
      inside = `lte(hypot(X+0.5-${f(cx)},Y+0.5-${f(cy)}),${f(r)})`;
    } else if (mask.shape === 'split_h') {
      inside = `lt(Y,${f(h * scale)})`;
    } else if (mask.shape === 'split_v') {
      inside = `lt(X,${f(w * scale)})`;
    } else if (mask.shape === 'rect') {
      const rw = (w * scale) / 2;
      const rh = (h * scale) / 2;
      const rad = Math.min(rw, rh) * 2 * 0.08;
      inside = `lte(hypot(max(0,abs(X+0.5-${f(cx)})-${f(rw - rad)}),max(0,abs(Y+0.5-${f(cy)})-${f(rh - rad)})),${f(rad)})`;
    } else {
      const s = Math.min(w, h) * 0.42 * scale;
      const pts = [];
      const bez = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        pts.push([bez(0, 0.7, 1.3, 0, t) * s, bez(-0.35, -1.1, -0.1, 0.7, t) * s]);
      }
      const px = `abs(X+0.5-${f(cx)})`;
      const py = `(Y+0.5-${f(cy)})`;
      const cross = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        if (Math.abs(y1 - y0) < 1e-6) continue;
        cross.push(`between(${py},${f(Math.min(y0, y1))},${f(Math.max(y0, y1) - 0.001)})*lt(${px},${f(x0)}+(${py}-(${f(y0)}))*${f((x1 - x0) / (y1 - y0))})`);
      }
      inside = `mod(${cross.join('+')},2)`;
    }
    return `geq=lum='255*${inside}'`;
  }

  // ===== 5. CHROMA KEY (Canvas & FFmpeg) =====
  function parseHexRgb(hex) {
    const clean = String(hex || '#00ff00').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    return {
      r: parseInt(full.slice(0, 2), 16) || 0,
      g: parseInt(full.slice(2, 4), 16) || 0,
      b: parseInt(full.slice(4, 6), 16) || 0
    };
  }

  function applyChromaKeyToImageData(imgData, chromaKey) {
    if (!imgData || !imgData.data || !chromaKey || !chromaKey.enabled) return imgData;
    const key = parseHexRgb(chromaKey.color || '#00ff00');
    const sim = Math.max(0.02, Math.min(0.85, Number(chromaKey.similarity) || 0.28)) * 441.67;
    const blend = Math.max(0.01, Math.min(0.5, Number(chromaKey.blend) || 0.1)) * 441.67;
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - key.r;
      const dg = data[i + 1] - key.g;
      const db = data[i + 2] - key.b;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist < sim) {
        data[i + 3] = 0;
      } else if (dist < sim + blend) {
        data[i + 3] = Math.round(data[i + 3] * ((dist - sim) / blend));
      }
    }
    return imgData;
  }

  // colorkey đo khoảng cách RGB giống hệt applyChromaKeyToImageData()
  function buildChromaKeyFfmpegFilter(chromaKey) {
    if (!chromaKey || !chromaKey.enabled) return '';
    const { r, g, b } = parseHexRgb(chromaKey.color || '#00ff00');
    const hex = [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    const sim = Math.max(0.02, Math.min(0.85, Number(chromaKey.similarity) || 0.28)).toFixed(2);
    const blend = Math.max(0.01, Math.min(0.5, Number(chromaKey.blend) || 0.1)).toFixed(2);
    return `colorkey=0x${hex}:${sim}:${blend}`;
  }

  const exported = {
    SPEED_RAMP_PRESETS,
    MASK_SHAPES,
    addOrUpdateKeyframe,
    removeKeyframeAt,
    evaluateKeyframes,
    groupClipsToCompound,
    ungroupCompoundClip,
    getSpeedAtProgress,
    stretchOf,
    mapSpeedRampTime,
    buildSpeedRampFfmpegExpr,
    buildSpeedRampAudioFilter,
    applyCanvasMask,
    buildMaskFfmpegFilter,
    parseHexRgb,
    applyChromaKeyToImageData,
    buildChromaKeyFfmpegFilter
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.FrameLabMotionFx = exported;
})(typeof window !== 'undefined' ? window : globalThis);
