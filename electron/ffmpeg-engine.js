const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const color709 = require('./color709');
const catalog = require('../renderer/js/catalog');
const motionFx = require('../renderer/js/motion-fx-engine');
const colorVoiceTts = require('../renderer/js/color-voice-tts');
const captionAss = require('../renderer/js/caption-ass');
const fontTools = require('./font-tools');
const stabilizer = require('./stabilizer');
const audioFx = require('./audio-fx');
const videoFx = require('./video-fx');
const fxPack = require('../renderer/js/fx-pack');
const videoFxCore = require('../renderer/js/video-fx');
const adjust = require('../renderer/js/adjust');
const toolsCore = require('../renderer/js/tools-core');
const dung = require('../renderer/js/dung-core');

let customFfmpegPath = '';
let customFfprobePath = '';
let activeExportProcess = null;
let exportCanceled = false;
let exportBusy = false;

function setCustomPaths(ffmpegPath, ffprobePath) {
  customFfmpegPath = ffmpegPath || '';
  customFfprobePath = ffprobePath || '';
}

function fixAsarPath(binPath) {
  if (!binPath) return binPath;
  return binPath.replace('app.asar', 'app.asar.unpacked');
}

// Phông nằm ngoài asar vì FFmpeg không đọc được tệp bên trong gói
function getFontsDir() {
  return fixAsarPath(path.join(global.CAPCAP_BASE || path.join(__dirname, '..'), 'assets', 'fonts'));
}

// Gói cập nhật nhẹ không kèm FFmpeg nên lấy từ bản cài gốc
function requireTool(name) {
  try {
    return require(name);
  } catch (err) {
    if (!global.CAPCAP_BASE) throw err;
    return require('module').createRequire(path.join(global.CAPCAP_BASE, 'package.json'))(name);
  }
}

function resolveBinary(name) {
  if (name === 'ffmpeg' && customFfmpegPath && fs.existsSync(customFfmpegPath)) {
    return customFfmpegPath;
  }
  if (name === 'ffprobe' && customFfprobePath && fs.existsSync(customFfprobePath)) {
    return customFfprobePath;
  }

  try {
    if (name === 'ffmpeg') {
      const staticBin = fixAsarPath(requireTool('ffmpeg-static'));
      if (staticBin && fs.existsSync(staticBin)) return staticBin;
    } else if (name === 'ffprobe') {
      const probePkg = requireTool('ffprobe-static');
      const staticBin = fixAsarPath(probePkg && probePkg.path);
      if (staticBin && fs.existsSync(staticBin)) return staticBin;
    }
  } catch (_) {
    // Fallback to common Windows/Linux paths or PATH
  }

  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const candidates = [
    path.join(__dirname, '..', 'resources', 'ffmpeg', exe),
    path.join('C:\\ffmpeg\\bin', exe),
    path.join('C:\\Program Files\\ffmpeg\\bin', exe),
    exe
  ];
  for (const c of candidates) {
    if (c === exe || fs.existsSync(c)) return c;
  }
  return exe;
}

function execText(bin, args, timeoutMs = 8000, quiet = false) {
  return new Promise((resolve, reject) => {
    const p = execFile(bin, args, { timeout: timeoutMs, windowsHide: true }, (err, stdout, stderr) => {
      if (err) return reject(err);
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
    // Việc chạy nền nhường máy cho khung xem
    if (quiet && p.pid) try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (_) { /* tiến trình đã xong */ }
  });
}

async function checkEnvironment() {
  const ffmpegBin = resolveBinary('ffmpeg');
  const ffprobeBin = resolveBinary('ffprobe');
  const info = {
    available: false,
    ffmpegPath: ffmpegBin,
    ffprobePath: ffprobeBin,
    version: '',
    hwEncoders: []
  };
  try {
    const { stdout } = await execText(ffmpegBin, ['-version']);
    const firstLine = stdout.split(/\r?\n/)[0] || '';
    info.available = true;
    info.version = firstLine.trim();

    const encRes = await execText(ffmpegBin, ['-hide_banner', '-encoders']).catch(() => ({ stdout: '' }));
    const encText = encRes.stdout;
    const hwCandidates = ['h264_nvenc', 'hevc_nvenc', 'h264_amf', 'hevc_amf', 'h264_qsv', 'hevc_qsv', 'libx264', 'libx265', 'libaom-av1'];
    info.hwEncoders = hwCandidates.filter((c) => encText.includes(c));
  } catch (err) {
    info.error = err.message;
  }
  return info;
}

async function probeMedia(filePath) {
  const ffprobeBin = resolveBinary('ffprobe');
  const args = [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath
  ];
  const { stdout } = await execText(ffprobeBin, args, 10000);
  const parsed = JSON.parse(stdout || '{}');
  const streams = parsed.streams || [];
  const vStream = streams.find((s) => s.codec_type === 'video');
  const aStream = streams.find((s) => s.codec_type === 'audio');
  let fps = 30;
  if (vStream && vStream.r_frame_rate && vStream.r_frame_rate.includes('/')) {
    const [n, d] = vStream.r_frame_rate.split('/').map(Number);
    if (n && d) fps = Math.round((n / d) * 100) / 100;
  }
  // Kích thước hiển thị: tính cả cờ xoay của video điện thoại và điểm ảnh không vuông
  let width = vStream ? Number(vStream.width) || 0 : 0;
  let height = vStream ? Number(vStream.height) || 0 : 0;
  if (vStream) {
    const [sn, sd] = String(vStream.sample_aspect_ratio || '1:1').split(':').map(Number);
    if (sn > 0 && sd > 0 && sn !== sd) width = Math.round((width * sn) / sd);
    const side = (vStream.side_data_list || []).find((x) => x.rotation !== undefined);
    const rot = Math.abs(Number(side ? side.rotation : (vStream.tags && vStream.tags.rotate)) || 0) % 180;
    if (rot === 90) [width, height] = [height, width];
  }
  // WebM trong suốt giữ kênh alpha ở luồng phụ, pix_fmt chỉ báo yuv420p
  const webmAlpha = Boolean(vStream && /^vp[89]$/.test(vStream.codec_name) && String((vStream.tags || {}).alpha_mode || (vStream.tags || {}).ALPHA_MODE || '') === '1');
  return {
    duration: parseFloat((parsed.format && parsed.format.duration) || (vStream && vStream.duration) || 0) || 0,
    width,
    height,
    fps,
    hasVideo: Boolean(vStream),
    hasAudio: Boolean(aStream),
    hasAlpha: webmAlpha || Boolean(vStream && /^(yuva|gbrap|rgba|bgra|argb|abgr|ya8|ya16|pal8)/.test(vStream.pix_fmt || '')),
    alphaDecoder: webmAlpha ? `libvpx${vStream.codec_name === 'vp9' ? '-vp9' : ''}` : '',
    videoCodec: vStream ? vStream.codec_name : '',
    audioCodec: aStream ? aStream.codec_name : '',
    mono: Boolean(aStream && Number(aStream.channels) === 1),
    color: vStream ? color709.kindOf(vStream, color709.isImage(filePath)) : ''
  };
}

function extractAudio(inputPath, outputPath, startSec = 0, durationSec = 0) {
  const ffmpegBin = resolveBinary('ffmpeg');
  const args = ['-y'];
  if (startSec > 0) args.push('-ss', String(startSec));
  args.push('-i', inputPath);
  if (durationSec > 0) args.push('-t', String(durationSec));
  const isWav = outputPath.toLowerCase().endsWith('.wav');
  if (/\.flac$/i.test(outputPath)) {
    args.push('-vn', '-ar', '48000', '-c:a', 'flac', outputPath);
  } else if (isWav) {
    args.push('-vn', '-ac', '2', '-ar', '44100', outputPath);
  } else {
    args.push('-vn', '-ac', '1', '-ar', '16000', '-b:a', '64k', outputPath);
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, { windowsHide: true });
    let errBuf = '';
    proc.stderr.on('data', (d) => { errBuf += d.toString(); });
    proc.on('close', (code) => {
      if (code === 0) resolve(outputPath);
      else reject(new Error(`Lỗi tách âm thanh FFmpeg (mã ${code}): ${errBuf.slice(-400)}`));
    });
    proc.on('error', reject);
  });
}

function buildAtempoChain(speed) {
  const clamped = Math.max(0.1, Math.min(10.0, Number(speed) || 1));
  const filters = [];
  let remaining = clamped;
  while (remaining > 2.0) {
    filters.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(3)}`);
  return filters.join(',');
}

function formatSrtTime(sec) {
  const totalMs = Math.max(0, Math.round((Number(sec) || 0) * 1000));
  const hh = Math.floor(totalMs / 3600000);
  const mm = Math.floor((totalMs % 3600000) / 60000);
  const ss = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function buildSrtContent(captions = []) {
  return captions
    .filter((c) => !c.disabled)
    .slice()
    .sort((a, b) => a.start - b.start)
    .map((cap, idx) => {
      const start = formatSrtTime(cap.start);
      const end = formatSrtTime(cap.start + (cap.duration || 2));
      const text = String(cap.text || '').trim();
      return `${idx + 1}\n${start} --> ${end}\n${text}\n`;
    })
    .join('\n');
}

// ===== Lớp clip dùng chung cho V1 và V2+: mọi công thức bám theo renderPreview() trong app.js =====
const PREVIEW_SIZES = [[540, 960], [960, 540], [720, 720], [640, 800]];

const even = (v) => Math.max(2, Math.round(v / 2) * 2);
const num = (v, d = 4) => String(Number((Number(v) || 0).toFixed(d)));

function getPreviewSize(job) {
  const w = Number(job.previewWidth);
  const h = Number(job.previewHeight);
  if (w > 0 && h > 0) return [w, h];
  const ratio = (Number(job.width) || 1080) / (Number(job.height) || 1920);
  return PREVIEW_SIZES.slice().sort((a, b) => Math.abs(a[0] / a[1] - ratio) - Math.abs(b[0] / b[1] - ratio))[0];
}

function getRamp(clip) {
  return clip.speedRamp && clip.speedRamp !== 'none' && clip.type === 'video' ? clip.speedRamp : '';
}

// Thời lượng nguồn cần đọc cho một clip dài dur giây trên timeline
function getSourceDuration(clip, dur) {
  const ramp = getRamp(clip);
  if (ramp) return motionFx.mapSpeedRampTime(ramp, dur, dur);
  return dur * Math.max(0.1, Math.min(10.0, Number(clip.speed) || 1));
}

function buildTimeFilters(clip, dur, fps) {
  const out = [];
  if (clip.reverse && clip.type === 'video') out.push('reverse');
  const ramp = getRamp(clip);
  const speed = Math.max(0.1, Math.min(10.0, Number(clip.speed) || 1));
  if (ramp) out.push(motionFx.buildSpeedRampFfmpegExpr(ramp, dur));
  else if (speed !== 1) out.push(`setpts=(PTS-STARTPTS)/${speed.toFixed(3)}`);
  // setpts làm mất tốc độ khung cố định: đặt lại fps và khóa đúng thời lượng clip trên timeline
  const d = dur.toFixed(3);
  out.push(`fps=${fps}`, `tpad=stop_mode=clone:stop_duration=${d}`, `trim=duration=${d}`, 'setpts=PTS-STARTPTS', `fps=${fps}`);
  return out;
}

function buildColorFilters(clip, w = 1080, h = 1920, scale = 2) {
  const filters = [];
  // Bảng Điều chỉnh: cùng công thức với khung xem trước
  const grade = adjust.colorFfOf(clip);
  if (grade) filters.push(grade);
  filters.push(...adjust.detailFf(clip, w, h));

  if (clip.filterPreset && clip.filterPreset !== 'none') {
    const foundFilter = catalog.COLOR_FILTERS.find((f) => f.id === clip.filterPreset);
    if (foundFilter && foundFilter.ffmpeg) filters.push(foundFilter.ffmpeg);
  }
  if (clip.effect && clip.effect !== 'none') {
    const foundEffect = catalog.VIDEO_EFFECTS.find((e) => e.id === clip.effect);
    if (foundEffect && foundEffect.ffmpeg) filters.push(foundEffect.fx ? foundEffect.ffmpeg : fxPack.cssFf(foundEffect.css, scale));
  }
  return filters;
}

// Áp LUT đúng cường độ: tách đôi luồng rồi trộn bản có LUT lên bản gốc
function pushLut(parts, inLabel, outLabel, key, lutPath, intensity, enable = '') {
  const mix = Math.max(0, Math.min(1, (Number(intensity ?? 100)) / 100));
  const lut = mix > 0.004 ? colorVoiceTts.buildLutFfmpegFilter(lutPath, enable) : '';
  if (!lut) {
    parts.push(`[${inLabel}]null[${outLabel}]`);
  } else if (mix >= 0.996) {
    parts.push(`[${inLabel}]${lut}[${outLabel}]`);
  } else {
    parts.push(`[${inLabel}]format=gbrp,split=2[${key}la][${key}lb]`);
    parts.push(`[${key}lb]${lut}[${key}lc]`);
    parts.push(`[${key}lc][${key}la]blend=all_mode=normal:all_opacity=${num(mix)}[${outLabel}]`);
  }
}

// Biểu thức keyframe theo thời gian T, cùng đường cong easeInOutCubic với xem trước
function keyframeExpr(clip, prop, T, map) {
  const kfs = Array.isArray(clip.keyframes) ? clip.keyframes : [];
  const base = motionFx.evaluateKeyframes(clip, 0);
  if (kfs.length === 0) return num(map(base[prop]));
  // Có đường cong riêng thì tính theo lõi dùng chung với xem trước
  if (kfs.some((k) => dung.cleanEase(k.e))) return dung.expr(kfs.map((k) => ({ t: Number(k.t) || 0, v: Number(k[prop]) || 0, e: k.e })), T, map);
  const vals = kfs.map((k) => map(Number(k[prop]) || 0));
  if (vals.every((v) => Math.abs(v - vals[0]) < 1e-6)) return num(vals[0]);
  const last = kfs.length - 1;
  const terms = [`lt(${T},${num(kfs[0].t)})*(${num(vals[0])})`, `gte(${T},${num(kfs[last].t)})*(${num(vals[last])})`];
  for (let i = 0; i < last; i++) {
    const a = Number(kfs[i].t) || 0;
    const span = Math.max(0.0001, (Number(kfs[i + 1].t) || 0) - a);
    const u = `((${T}-${num(a)})/${num(span)})`;
    const ease = `if(lt(${u},0.5),4*pow(${u},3),1-pow(2-2*${u},3)/2)`;
    terms.push(`gte(${T},${num(a)})*lt(${T},${num(a + span)})*(${num(vals[i])}+(${num(vals[i + 1] - vals[i])})*${ease})`);
  }
  return `(${terms.join('+')})`;
}

const isConst = (e) => /^-?[\d.]+$/.test(e);
const mul = (...xs) => {
  const consts = xs.filter(isConst).reduce((a, b) => a * Number(b), 1);
  const dyn = xs.filter((x) => !isConst(x)).map((x) => `(${x})`);
  if (dyn.length === 0) return num(consts, 5);
  return (Math.abs(consts - 1) < 1e-9 ? dyn : [num(consts, 5), ...dyn]).join('*');
};
const add = (...xs) => {
  const consts = xs.filter(isConst).reduce((a, b) => a + Number(b), 0);
  const dyn = xs.filter((x) => !isConst(x)).map((x) => `(${x})`);
  if (dyn.length === 0) return num(consts, 5);
  return (Math.abs(consts) < 1e-9 ? dyn : [`(${num(consts, 5)})`, ...dyn]).join('+');
};

function getClipMotion(clip, T, view, isOverlay) {
  const kx = view.width / view.previewWidth;
  const ky = view.height / view.previewHeight;
  const blendOn = clip.blendEnabled !== false;
  if (Number(clip.t0)) T = `(${T}+${num(clip.t0, 3)})`; // lớp người chỉ lấy một đoạn của clip gốc
  let x = keyframeExpr(clip, 'posX', T, (v) => v * kx);
  let y = keyframeExpr(clip, 'posY', T, (v) => v * ky);
  let scale = keyframeExpr(clip, 'scale', T, (v) => Math.max(1, v || 100) / 100);
  let opacity = blendOn ? keyframeExpr(clip, 'opacity', T, (v) => Math.max(0, Math.min(1, v / 100))) : '1';

  const fx = catalog.VIDEO_EFFECTS.find((e) => e.id === clip.effect);
  const anim = (fx && fx.anim) || '';
  if (anim === 'shake_soft') { x = add(x, `sin(${T}*18)*${num(5 * kx)}`); y = add(y, `cos(${T}*15)*${num(4 * ky)}`); scale = mul(scale, '1.03'); }
  else if (anim === 'shake_hard') { x = add(x, `sin(${T}*32)*${num(12 * kx)}`); y = add(y, `cos(${T}*28)*${num(9 * ky)}`); scale = mul(scale, '1.07'); }
  else if (anim === 'zoom_in') scale = mul(scale, `1+min(0.25,${T}*0.04)`);
  else if (anim === 'zoom_out') scale = mul(scale, `max(1,1.25-${T}*0.04)`);
  else if (anim === 'pulse') scale = mul(scale, `1+0.04*sin(${T}*5)`);
  const mv = fxPack.effectFx(clip.effect).mv || {};
  const at = (e) => fxPack.toFf(e, 't', T);
  if (mv.x) x = add(x, `(${at(mv.x)})*${num(view.width)}`);
  if (mv.y) y = add(y, `(${at(mv.y)})*${num(view.height)}`);
  if (mv.s) scale = mul(scale, at(mv.s));
  if (mv.o) opacity = mul(opacity, at(mv.o));

  // Lớp V2+ không nối tiếp nhau nên chuyển cảnh là hiệu ứng vào 0,6 giây như xem trước
  const tr = isOverlay ? String(clip.transition || 'none') : 'none';
  if (tr !== 'none') {
    const p = `min(1,${T}/0.6)`;
    const slideX = num(view.width * 0.5);
    const slideY = num(view.height * 0.5);
    if (['fade', 'dissolve', 'fadeblack', 'fadewhite'].includes(tr)) opacity = mul(opacity, p);
    else if (tr.includes('left')) x = add(x, `(1-${p})*${slideX}`);
    else if (tr.includes('right')) x = add(x, `-(1-${p})*${slideX}`);
    else if (tr.includes('up')) y = add(y, `(1-${p})*${slideY}`);
    else if (tr.includes('down')) y = add(y, `-(1-${p})*${slideY}`);
    else if (tr === 'zoomin' || tr === 'circleopen') { scale = mul(scale, `0.55+0.45*${p}`); opacity = mul(opacity, p); }
    else opacity = mul(opacity, `0.35+0.65*${p}`);
  }
  return { x, y, scale, opacity, sx: mv.sx ? at(mv.sx) : '1', sy: mv.sy ? at(mv.sy) : '1', spin: mv.r ? at(mv.r) : '' };
}

function getMaxScale(clip) {
  const kfs = Array.isArray(clip.keyframes) && clip.keyframes.length ? clip.keyframes.map((k) => Number(k.scale) || 100) : [Number(clip.scale) || 100];
  // Đường cong quá đà phóng to hơn cả hai mốc
  if ((clip.keyframes || []).some((k) => dung.cleanEase(k.e))) { const end = clip.keyframes[clip.keyframes.length - 1].t; for (let i = 0; i <= 200; i++) kfs.push(motionFx.evaluateKeyframes(clip, (end * i) / 200).scale); }
  return Math.max(...kfs) / 100;
}

// Trả về nhãn lớp clip đã qua màu, tách nền, mặt nạ, xoay, tỷ lệ, độ mờ; giữ kênh alpha khi cần
function buildClipLayer(parts, inLabel, clip, key, dur, view, isOverlay) {
  const { width: W, height: H, fps } = view;
  const srcW = Number(clip.srcWidth) || W;
  const srcH = Number(clip.srcHeight) || H;
  const fit = Math.min(W / srcW, H / srcH);
  const motion = getClipMotion(clip, 't', view, isOverlay);
  const steady = isConst(motion.scale) && motion.sx === '1' && motion.sy === '1';
  const pre = steady ? Number(motion.scale) : Math.max(0.05, Math.min(2, getMaxScale(clip) * 1.07));
  // Cắt giữa khung khi chia ô: chỉ giữ phần nhìn thấy
  const crop = clip.crop ? { w: Math.max(0.02, Math.min(1, Number(clip.crop.w) || 1)), h: Math.max(0.02, Math.min(1, Number(clip.crop.h) || 1)) } : null;
  const [kx, ky] = motionFx.stretchOf(clip);
  const lw = even(srcW * fit * pre * kx * (crop ? crop.w : 1));
  const lh = even(srcH * fit * pre * ky * (crop ? crop.h : 1));

  const chroma = clip.chromaKey && clip.chromaKey.enabled ? motionFx.buildChromaKeyFfmpegFilter(clip.chromaKey) : '';
  const mask = motionFx.buildMaskFfmpegFilter(clip.mask, lw, lh);
  const rot = ((Number(clip.rotation) || 0) % 360 + 360) % 360;
  const freeRot = rot % 90 !== 0;
  const cut = dung.hasCut(clip);
  const needAlpha = Boolean(clip.hasAlpha || chroma || mask || cut || clip.maskFile || freeRot || motion.spin || motion.opacity !== '1');

  const steadyFf = view.stab && view.stab[clip.id];
  const head = [...(steadyFf ? [steadyFf] : []), ...(crop ? [`crop=iw*${num(crop.w, 5)}:ih*${num(crop.h, 5)}`] : []), `scale=${lw}:${lh}`, 'setsar=1', ...(clip.type === 'image' && clip.filePath ? ['loop=loop=-1:size=1:start=0', `setpts=N/${fps}/TB`] : []), ...buildTimeFilters(clip, dur, fps)];
  const color = buildColorFilters(clip, srcW * fit * pre, srcH * fit * pre, W / view.previewWidth);
  const vig = adjust.vignetteFf(clip);
  const applyVig = () => { if (vig) { parts.push(`[${cur}]${vig}[${key}vg]`); cur = `${key}vg`; } };
  let cur = `${key}c0`;
  // Chỉnh từng màu: bảng màu dựng từ cùng công thức với xem trước
  const applyHue = () => { if (clip.hueFile) { pushLut(parts, cur, `${key}hu`, `${key}h`, clip.hueFile, 100); cur = `${key}hu`; } };
  const px = fxPack.effectFx(clip.effect).px;
  const applyPx = () => {
    if (!px) return;
    fxPack.pxFf(px, parts, cur, `${key}px`, `${key}q`, lw, lh);
    cur = `${key}px`;
  };
  if (needAlpha) {
    parts.push(`[${inLabel}]${head.join(',')},format=${clip.hasAlpha ? 'yuva420p' : 'yuv420p'},split=2[${key}c0][${key}k0]`);
    const alpha = chroma ? ['format=rgba', chroma, 'alphaextract', 'format=gray'] : (clip.hasAlpha ? ['alphaextract', 'format=gray'] : ['format=gray', 'lut=c0=255']);
    if (motion.opacity !== '1') {
      if (isConst(motion.opacity)) alpha.push(`lut=c0='val*${motion.opacity}'`);
      else alpha.push(`eq=contrast='${motion.opacity}':brightness='0.5*(${motion.opacity})-0.5':eval=frame`);
    }
    parts.push(`[${key}k0]${alpha.join(',')}[${key}k1]`);
    let al = `${key}k1`;
    if (mask) {
      // Mặt nạ tĩnh: chỉ tính một khung rồi lặp lại
      parts.push(`color=c=black:s=${lw}x${lh}:r=${fps}:d=1,format=gray,${mask},trim=end_frame=1,loop=loop=-1:size=1:start=0,setpts=N/${fps}/TB,trim=duration=${dur.toFixed(3)}[${key}m]`);
      parts.push(`[${al}][${key}m]blend=all_mode=multiply:eof_action=repeat[${key}k2]`);
      al = `${key}k2`;
    }
    if (cut) {
      dung.cutFf(clip, parts, `${key}cu`, lw, lh, fps, dur, `${key}mc`);
      parts.push(`[${al}][${key}mc]blend=all_mode=multiply:eof_action=repeat[${key}k4]`);
      al = `${key}k4`;
    }
    if (clip.maskFile && view.addInput) {
      // Mặt nạ vẽ tay: tệp trắng trong suốt, mỗi khung một hình; chỉ một khung thì đứng yên
      parts.push(`[${view.addInput(['-i', clip.maskFile])}:v]format=rgba,alphaextract,format=gray,fps=${fps},scale=${lw}:${lh},setsar=1,tpad=stop_mode=clone:stop=-1,trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS[${key}mf]`);
      parts.push(`[${al}][${key}mf]blend=all_mode=multiply:eof_action=repeat[${key}k3]`);
      al = `${key}k3`;
    }
    if (color.length) { parts.push(`[${cur}]${color.join(',')}[${key}c1]`); cur = `${key}c1`; }
    applyHue();
    if (clip.lutPath) { pushLut(parts, cur, `${key}c2`, key, clip.lutPath, clip.lutIntensity); cur = `${key}c2`; }
    applyPx();
    applyVig();
    parts.push(`[${cur}]format=yuva420p[${key}c3]`);
    parts.push(`[${key}c3][${al}]alphamerge[${key}a]`);
    cur = `${key}a`;
  } else {
    parts.push(`[${inLabel}]${[...head, ...color].join(',')}[${key}c0]`);
    applyHue();
    if (clip.lutPath) { pushLut(parts, cur, `${key}c2`, key, clip.lutPath, clip.lutIntensity); cur = `${key}c2`; }
    applyPx();
    applyVig();
  }

  const tail = [];
  if (Boolean(clip.flipH) !== (clip.effect === 'mirror_h')) tail.push('hflip');
  if (Boolean(clip.flipV) !== (clip.effect === 'flip_v')) tail.push('vflip');
  if (rot === 90) tail.push('transpose=1');
  else if (rot === 180) tail.push('hflip,vflip');
  else if (rot === 270) tail.push('transpose=2');
  else if (freeRot) {
    const a = (rot * Math.PI / 180).toFixed(5);
    tail.push(`rotate=${a}:ow='rotw(${a})':oh='roth(${a})':c=black@0`);
  }
  if (motion.spin) tail.push(`rotate=a='(${motion.spin})*PI/180':ow='hypot(iw,ih)':oh='hypot(iw,ih)':c=black@0`);
  if (!steady) {
    const s = mul(motion.scale, num(1 / pre, 6));
    tail.push(`scale=w='max(2,trunc(iw*(${mul(s, motion.sx)})/2)*2)':h='max(2,trunc(ih*(${mul(s, motion.sy)})/2)*2)':eval=frame`);
  }
  if (tail.length) { parts.push(`[${cur}]${tail.join(',')}[${key}t]`); cur = `${key}t`; }
  return { label: cur, motion, plain: !needAlpha && rot === 0 && steady && Number(motion.scale) === 1 && motion.x === '0' && motion.y === '0' };
}

// Đặt lớp lên nền, kèm chế độ hòa trộn khi người dùng chọn khác Bình thường
function compositeLayer(parts, base, layer, clip, key, out, opts) {
  const { startSec, dur, view } = opts;
  const T = startSec > 0 ? `(t-${num(startSec, 3)})` : 't';
  const pos = getClipMotion(clip, T, view, opts.isOverlay);
  const x = `(W-w)/2+(${pos.x})`;
  const y = `(H-h)/2+(${pos.y})`;
  const enable = opts.isOverlay ? `:enable='between(t,${num(startSec, 3)},${num(startSec + dur - 0.5 / view.fps, 3)})'` : '';
  const place = `overlay=x='${x}':y='${y}':eof_action=pass${enable}`;
  const mode = clip.blendEnabled !== false ? String(clip.blendMode || 'normal') : 'normal';
  const ffMode = { screen: 'screen', multiply: 'multiply', overlay: 'overlay', lighten: 'lighten' }[mode];
  if (!ffMode) {
    parts.push(`[${base}][${layer}]${place},format=yuv420p[${out}]`);
    return;
  }
  parts.push(`[${base}]split=3[${key}b1][${key}b2][${key}b3]`);
  parts.push(`[${key}b3]format=yuva420p,colorchannelmixer=rr=0:gg=0:bb=0:aa=0,format=yuva420p[${key}cv]`);
  parts.push(`[${key}cv][${layer}]${place}[${key}lf]`);
  parts.push(`[${key}lf]split=2[${key}l1][${key}l2]`);
  parts.push(`[${key}l2]alphaextract,format=gray[${key}la]`);
  parts.push(`[${key}l1]format=gbrp[${key}lr]`, `[${key}b1]format=gbrp[${key}br]`);
  parts.push(`[${key}br][${key}lr]blend=all_mode=${ffMode},format=yuva420p[${key}bl]`);
  parts.push(`[${key}bl][${key}la]alphamerge[${key}bm]`);
  parts.push(`[${key}b2][${key}bm]overlay=0:0,format=yuv420p[${out}]`);
}

// Lớp phủ (hạt rơi, khung, ánh sáng) dựng sẵn thành đoạn lặp, nằm trên toàn khung hình
const loopsFor = (clip) => { if (clip.person) return []; const gr = adjust.grainOf(clip); return [...fxPack.loopsOf(clip.effect), ...(gr ? [fxPack.grainLoop(gr)] : [])]; };
function pushOverlayLoop(parts, inLabel, clip, key, dur, startSec, view, out) {
  if (!view.addInput) return inLabel;
  const list = loopsFor(clip).map((x) => ({ ...x, file: view.fxFiles && view.fxFiles[x.key] })).filter((x) => x.file);
  return list.reduce((cur, x, n) => pushLoop(parts, cur, x, `${key}${n || ''}`, dur, startSec, view, n === list.length - 1 ? out : `${key}lp${n}`), inLabel);
}
function pushLoop(parts, inLabel, { file, mode }, key, dur, startSec, view, out) {
  const i = view.addInput(['-stream_loop', '-1', '-t', num(dur + 0.2, 3), '-i', file]);
  const enable = startSec > 0 ? `:enable='between(t,${num(startSec, 3)},${num(startSec + dur - 0.5 / view.fps, 3)})'` : '';
  if (mode) {
    // Hạt phim trộn overlay: xám giữa là không đổi nên phần trước khi clip bắt đầu được lấp bằng xám
    const wait = startSec > 0 ? `,tpad=start_duration=${num(startSec, 3)}:start_mode=add:color=gray` : '';
    parts.push(`[${i}:v]fps=${view.fps},setpts=PTS-STARTPTS,format=gbrp${wait},setsar=1[${key}ov]`, `[${inLabel}]format=gbrp,setsar=1[${key}ob]`);
    parts.push(`[${key}ob][${key}ov]blend=all_mode=${mode}:eof_action=repeat${enable},format=yuv420p[${out}]`);
    return out;
  }
  parts.push(`[${i}:v]fps=${view.fps},format=rgba,setpts=PTS-STARTPTS+${num(startSec, 3)}/TB[${key}ov]`);
  parts.push(`[${inLabel}][${key}ov]overlay=0:0:eof_action=pass${enable},format=yuv420p[${out}]`);
  return out;
}

function buildV1Segment(parts, inLabel, clip, key, dur, view, out) {
  const target = out;
  if (loopsFor(clip).length) out = `${key}raw`;
  const finish = () => {
    if (out === target) return;
    if (pushOverlayLoop(parts, out, clip, key, dur, 0, view, target) !== target) parts.push(`[${out}]null[${target}]`);
  };
  const { width: W, height: H, fps } = view;
  const layer = buildClipLayer(parts, inLabel, clip, key, dur, view, false);
  if (layer.plain && (clip.blendEnabled === false || !['multiply', 'overlay'].includes(clip.blendMode))) {
    parts.push(`[${layer.label}]pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:${view.ground || 'black'},setsar=1,format=yuv420p,fps=${fps}[${out}]`);
    finish();
    return;
  }
  const d = dur.toFixed(3);
  parts.push(`color=c=${view.ground || 'black'}:s=${W}x${H}:r=${fps}:d=${d},setsar=1,format=yuv420p[${key}bg]`);
  compositeLayer(parts, `${key}bg`, layer.label, clip, key, `${key}o`, { startSec: 0, dur, view, isOverlay: false });
  parts.push(`[${key}o]setsar=1,format=yuv420p[${out}]`);
  finish();
}

// Chuỗi lọc đầy đủ của một clip đứng riêng trên nền đen
function buildVideoFilterForClip(clip, width, height, fps) {
  const [previewWidth, previewHeight] = getPreviewSize({ width, height });
  const parts = [];
  buildV1Segment(parts, '0:v', clip, 'c', Math.max(0.1, Number(clip.duration) || 3), { width, height, fps, previewWidth, previewHeight }, 'vout');
  return parts.join(';');
}

function buildAudioFilterForClip(clip, clipDur, targetLoudness = -16) {
  const aChain = [];
  const fades = [];
  // Tệp đã xử lý sẵn thì chỉ còn âm lượng, tốc độ, rõ dần. Âm lượng chỉnh tay chạy sau chuẩn hóa nên vẫn giữ tác dụng
  if (!clip.fxAudio) {
    if (clip.mono) aChain.push('pan=stereo|c0=c0|c1=c0'); // FFmpeg tự nâng đơn kênh sẽ nhỏ đi 3 dB so với lúc nghe thử
    aChain.push(...audioFx.chain(clip));
    if (clip.normalizeLoudness) aChain.push(`loudnorm=I=${Number(targetLoudness) || -16}:TP=-1.5:LRA=11`);
  }
  if (clip.audioBasicEnabled === false) {
    aChain.push('volume=0');
  } else {
    if (clip.volumeDb !== undefined && clip.volumeDb !== null) {
      const db = Math.max(-60, Math.min(20, Number(clip.volumeDb) || 0));
      if (db <= -59.5) aChain.push('volume=0');
      else aChain.push(`volume=${db.toFixed(1)}dB`);
    } else {
      const vol = Math.max(0, Math.min(2, (Number(clip.volume ?? 100)) / 100));
      aChain.push(`volume=${vol.toFixed(2)}`);
    }

    const fadeIn = Math.max(0, Number(clip.fadeIn) || 0);
    const fadeOut = Math.max(0, Number(clip.fadeOut) || 0);
    if (fadeIn > 0) fades.push(`afade=t=in:st=0:d=${fadeIn.toFixed(2)}`);
    if (fadeOut > 0 && clipDur > fadeOut) {
      fades.push(`afade=t=out:st=${Math.max(0, clipDur - fadeOut).toFixed(2)}:d=${fadeOut.toFixed(2)}`);
    }
  }

  if (clip.reverse) aChain.push('areverse');

  const ramp = getRamp(clip);
  const speed = Number(clip.speed) || 1;
  if (ramp) {
    aChain.push(motionFx.buildSpeedRampAudioFilter(ramp, clipDur));
  } else if (speed !== 1) {
    aChain.push(buildAtempoChain(speed));
  }
  // Rõ dần, nhỏ dần và hạ nhạc tính theo timeline nên phải chạy sau khi đổi tốc độ
  if (clip.duck) aChain.push('asetpts=N/SR/TB', ...toolsCore.duckFilters(clip.duck, Number(clip.start) || 0, Math.max(0.1, Number(clipDur) || 3)));
  aChain.push(...fades, ...dung.audioFf(clip), 'apad', `atrim=duration=${Math.max(0.1, Number(clipDur) || 3).toFixed(3)}`);
  aChain.push('aresample=48000', 'aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo');
  return aChain.join(',');
}

// Clip V1 chồng nhau: clip sau thay clip trước từ mốc bắt đầu của nó
function lineDurs(clips) {
  return clips.map((clip, i) => {
    if (clip.ready) return clip.duration;
    const own = Math.max(0.1, Number(clip.duration) || 3);
    const next = clips[i + 1];
    const room = next ? Number(next.start) - Number(clip.start) : NaN;
    return room >= 0.1 ? Math.min(own, room) : own;
  });
}

function buildExportCommand(job, srtPath = '') {
  const width = even(Number(job.width) || 1080);
  const height = even(Number(job.height) || 1920);
  const fps = Number(job.fps) || 30;
  const codec = job.codec || 'libx264';
  const crf = String(job.crf ?? 20);
  const [previewWidth, previewHeight] = getPreviewSize({ ...job, width, height });
  // Nền dưới cùng: đen; xuất nền trong suốt thì dựng hai lượt trên nền đen và trắng rồi tính ra phần trong
  const ground = job.ground === 'white' ? 'white' : 'black';
  const view = { width, height, fps, previewWidth, previewHeight, stab: job.stabFilters, ground };
  const clipDurOf = (c) => Math.max(0.1, Number(c.duration) || 3);
  const endOf = (c) => (Number(c.start) || 0) + clipDurOf(c);
  const usable = (list) => (list || []).filter((c) => c.filePath && !c.disabled);
  const clips = usable(job.videoClips);
  const overlayClips = usable(job.overlayClips);
  const audioClips = usable(job.audioClips);

  // Chỉ có chữ hay lớp nổi thì dựng trên nền đen, giống hệt bản xem trước
  const upper = overlayClips.length + (job.captions || []).length + (job.motionClips || []).length;
  if (clips.length === 0 && !job.noBase && !upper) {
    throw new Error('Chưa có gì để xuất');
  }

  const args = ['-y'];
  const filterParts = [];
  // Mỗi tệp đang mở giữ khung hình cho từng luồng giải mã: càng nhiều tệp thì mỗi tệp càng ít luồng
  const videoCount = [...clips, ...overlayClips].filter((c) => c.type !== 'image').length;
  const decoders = videoCount <= 2 ? 6 : videoCount <= 6 ? 3 : videoCount <= 16 ? 2 : 1;
  const pushInput = (clip, dur) => {
    // Đoạn đã dựng sẵn; đoạn dẫn chỉ cần khung cuối làm cảnh cũ cho chuyển cảnh
    if (clip.ready) { args.push('-threads', '1', ...(clip.lead ? ['-sseof', '-0.5'] : []), '-i', clip.filePath); return; }
    if (clip.type !== 'audio') args.push('-threads', clip.type === 'image' ? '1' : String(Math.min(decoders, os.cpus().length)));
    const pic = clip.type !== 'audio' && clip.fxVideo;
    if (clip.alphaDecoder && clip.type !== 'audio') args.push('-c:v', pic ? 'libvpx-vp9' : clip.alphaDecoder);
    // Ảnh chỉ đọc một lần rồi lặp lại sau khi đã thu về cỡ dùng (xem buildClipLayer)
    if (clip.type === 'image') args.push('-framerate', String(fps), '-i', pic ? pic.filePath : clip.filePath);
    else if (pic) args.push('-ss', num(Math.max(0, pic.trimStart - 0.0005), 5), '-t', String(getSourceDuration(clip, dur)), '-i', pic.filePath);
    // Lùi nửa mili giây: mốc cắt đã làm tròn không được bỏ mất đúng khung đang thấy ở bản xem trước
    else args.push('-ss', num(Math.max(0, (Number(clip.trimStart) || 0) - (clip.type === 'audio' ? 0 : 0.0005)), 5), '-t', String(getSourceDuration(clip, dur)), '-i', clip.filePath);
  };
  const silence = (sec, label) => filterParts.push(`anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=${sec.toFixed(3)},aformat=sample_fmts=fltp[${label}]`);
  const black = (sec, label) => filterParts.push(`color=c=${ground}:s=${width}x${height}:r=${fps}:d=${sec.toFixed(3)},setsar=1,format=yuv420p,fps=${fps}[${label}]`);

  const durs = lineDurs(clips);

  // Đưa mọi nguồn về BT.709 trước khi dựng, để hình xuất ra đúng màu như xem trước
  const kindOf = (clip) => (clip.type === 'image' ? (clip.fxVideo ? '601' : clip.color || '601') : (clip.fxVideo ? '709' : clip.color || '709'));
  const srcV = (clip, idx) => { const f = color709.fix(kindOf(clip)); if (!f) return `${idx}:v`; filterParts.push(`[${idx}:v]${f}[mau${idx}]`); return `mau${idx}`; };
  clips.forEach((clip, idx) => pushInput(clip, durs[idx]));
  let nextInputIdx = clips.length;
  view.fxFiles = job.fxFiles || {};
  view.addInput = (list) => { args.push(...list); return nextInputIdx++; };
  // Tiếng đã xử lý nằm ở tệp riêng, bắt đầu đúng từ đầu clip
  const rawSound = (clip, dur) => { pushInput({ ...clip, type: 'audio' }, dur); return nextInputIdx++; };
  const soundOf = (clip, i, dur) => (clip.fxAudio ? view.addInput(['-i', clip.fxAudio]) : clip.fxVideo ? rawSound(clip, dur) : i);
  clips.forEach((clip, idx) => {
    if (clip.ready) {
      // Khóa số khung theo mốc timeline để các đoạn nối nhau không trôi
      const n = clip.lead ? 1 : Math.round((Number(clip.start) + durs[idx]) * fps) - Math.round(Number(clip.start) * fps);
      filterParts.push(`[${idx}:v]${clip.lead ? 'reverse,trim=end_frame=1,setpts=PTS-STARTPTS,' : ''}setsar=1,format=yuv420p,fps=${fps},tpad=stop_mode=clone:stop=4,trim=end_frame=${n},fps=${fps}[v${idx}]`);
      if (clip.lead) silence(durs[idx], `a${idx}`);
      else filterParts.push(`[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,apad,atrim=duration=${num(n / fps, 6)}[a${idx}]`);
      return;
    }
    if (job.soundOnly) black(durs[idx], `v${idx}`);
    else buildV1Segment(filterParts, srcV(clip, idx), clip, `s${idx}`, durs[idx], view, `v${idx}`);
    if (clip.type !== 'image' && clip.hasAudio !== false) {
      filterParts.push(`[${soundOf(clip, idx, durs[idx])}:a]${buildAudioFilterForClip(clip, durs[idx], job.targetLoudness)}[a${idx}]`);
    } else {
      silence(durs[idx], `a${idx}`);
    }
  });

  // Ghép tuần tự, giữ đúng mốc timeline: khe trống thành nền đen, chuyển cảnh không làm ngắn video
  let curV = '';
  let curA = '';
  let curDur = 0;
  const appendGap = (gap, tag) => {
    black(gap, `gv${tag}`);
    silence(gap, `ga${tag}`);
    if (curV) {
      filterParts.push(`[${curV}][${curA}][gv${tag}][ga${tag}]concat=n=2:v=1:a=1[vg${tag}][ag${tag}]`);
      curV = `vg${tag}`;
      curA = `ag${tag}`;
    } else {
      curV = `gv${tag}`;
      curA = `ga${tag}`;
    }
    curDur += gap;
  };
  const trFrames = job.trFrames || fxPack.planTransitions(clips, fps);
  clips.forEach((clip, i) => {
    const gap = Number.isFinite(Number(clip.start)) ? Number(clip.start) - curDur : 0;
    if (gap > 0.02) appendGap(gap, String(i));
    if (!curV) {
      curV = `v${i}`;
      curA = `a${i}`;
      curDur = durs[i];
      return;
    }
    const foundTr = catalog.VIDEO_TRANSITIONS.find((t) => t.id === clip.transition);
    const pack = fxPack.transitionFx(clip.transition);
    const glFile = pack && pack.gl && view.fxFiles[`gl:${i}`];
    const files = pack && (pack.gl || job.soundOnly ? {} : view.fxFiles[`tr:${clip.transition}:${trFrames[i]}`]);
    if (pack && files && trFrames[i]) {
      // Khung cuối của phần trước đứng yên làm cảnh cũ, ghép với đoạn đầu của clip mới rồi nối lại
      const n = trFrames[i];
      const td = num(n / fps, 5);
      const inputs = {};
      for (const k of ['mask', 'over']) if (files[k]) inputs[k] = view.addInput(['-i', files[k]]);
      const same = `fps=${fps},settb=1/${fps}`;
      const norm = 'setsar=1,format=yuv420p';
      // Khóa số khung theo timeline: khung cuối của đoạn trước đôi khi không mang thời lượng nên fps có thể bỏ mất
      const exact = (sec) => `tpad=stop_mode=clone:stop=4,${same},trim=end_frame=${Math.round(sec * fps)}`;
      const from = Math.round(curDur * fps);
      filterParts.push(`[${curV}]${exact(curDur)},split=2[ta${i}][tb${i}]`);
      filterParts.push(`[tb${i}]tpad=stop_mode=clone:stop_duration=${num((n + 2) / fps, 5)},trim=start_frame=${from},setpts=PTS-STARTPTS,trim=end_frame=${n}[tc${i}]`);
      filterParts.push(`[v${i}]${exact(durs[i])},split=2[td${i}][te${i}]`);
      filterParts.push(`[td${i}]trim=end_frame=${n},setpts=PTS-STARTPTS[tf${i}]`, `[te${i}]trim=start_frame=${n},setpts=PTS-STARTPTS,${norm},${same}[tg${i}]`);
      if (glFile) {
        filterParts.push(`[tc${i}]nullsink`, `[tf${i}]nullsink`, `[${view.addInput(['-i', glFile])}:v]${norm},setpts=PTS-STARTPTS[th${i}]`);
      } else if (pack.gl || job.soundOnly) filterParts.push(`[tc${i}]${norm},${same}[tk${i}]`, `[tf${i}]${norm},${same}[tl${i}]`, `[tk${i}][tl${i}]xfade=transition=fade:duration=${td}:offset=0[th${i}]`);
      else fxPack.transitionFf(pack, filterParts, `tc${i}`, `tf${i}`, `th${i}`, `t${i}x`, width, height, fps, n, inputs);
      // concat tính độ dài từng đoạn theo thời lượng khung cuối, nên mỗi đoạn phải đi qua fps sau cùng
      filterParts.push(`[ta${i}]${norm},${same}[ti${i}]`, `[th${i}]${same},tpad=stop_mode=clone:stop=2,trim=end_frame=${n},${same}[tj${i}]`, `[ti${i}][tj${i}][tg${i}]concat=n=3:v=1:a=0,fps=${fps}[vx${i}]`);
      filterParts.push(`[${curA}]apad=pad_dur=${td}[ap${i}]`, `[ap${i}][a${i}]acrossfade=d=${td}:c1=tri:c2=tri[ay${i}]`);
    } else if (i > 0 && gap <= 0.02 && foundTr && foundTr.id !== 'none') {
      const td = Math.min(0.6, (curDur + (job.before || 0)) * 0.4, durs[i] * 0.4).toFixed(3);
      filterParts.push(`[${curV}]tpad=stop_mode=clone:stop_duration=${td},fps=${fps},settb=1/${fps}[vp${i}]`);
      // Sau concat mốc thời gian là 1/1000000, xfade đòi hai đầu vào cùng mốc và cùng fps
      filterParts.push(`[v${i}]fps=${fps},settb=1/${fps}[vq${i}]`);
      filterParts.push(`[vp${i}][vq${i}]xfade=transition=${foundTr.xfade || 'fade'}:duration=${td}:offset=${curDur.toFixed(5)}[vx${i}]`);
      filterParts.push(`[${curA}]apad=pad_dur=${td}[ap${i}]`);
      filterParts.push(`[ap${i}][a${i}]acrossfade=d=${td}:c1=tri:c2=tri[ay${i}]`);
    } else {
      filterParts.push(`[${curV}][${curA}][v${i}][a${i}]concat=n=2:v=1:a=1[vx${i}][ay${i}]`);
    }
    curV = `vx${i}`;
    curA = `ay${i}`;
    curDur += durs[i];
  });
  // Lớp V2, âm thanh hoặc phụ đề kéo dài quá V1: nối nền đen như bản xem trước
  const captions = (job.captions || []).filter((c) => c && !c.disabled);
  const totalEnd = [...overlayClips, ...audioClips, ...captions, ...(job.motionClips || [])].reduce((m, c) => Math.max(m, endOf(c)), curDur);
  if (totalEnd - curDur > 0.04) appendGap(totalEnd - curDur, 'end');
  // Chỉ lấy cảnh quanh một mối nối để giao diện vẽ chuyển tiếp GL: khung đầu là cảnh cũ, các khung sau là cảnh mới
  if (job.joinScene) {
    const { from, n, out } = job.joinScene;
    filterParts.push(`[${curA}]anullsink`, `[${curV}]tpad=stop_mode=clone:stop=${n + 4},fps=${fps},settb=1/${fps},trim=start_frame=${from}:end_frame=${from + n + 1},setpts=PTS-STARTPTS,format=gbrp[vjoin]`);
    args.push('-filter_complex', color709.graph(filterParts.join(';')), '-map', '[vjoin]', '-frames:v', String(n + 1), '-c:v', 'ffv1', '-level', '3', out);
    return args;
  }
  if (job.part) {
    const { out, skip, lossless } = job.part;
    filterParts.push(`[${curV}]${skip ? `fps=${fps},trim=start_frame=1,setpts=PTS-STARTPTS,` : ''}format=yuv420p,${color709.MARK}[vpart]`, `[${curA}]${skip ? `atrim=start=${num(1 / fps, 6)},asetpts=PTS-STARTPTS` : 'anull'}[apart]`);
    args.push('-filter_complex', color709.graph(filterParts.join(';')), '-map', '[vpart]', '-map', '[apart]', '-c:v', 'libx264', '-preset', 'ultrafast', ...(lossless ? ['-qp', '0'] : ['-crf', '6']), '-g', String(Math.max(1, Math.round(fps / 2))), '-pix_fmt', 'yuv420p', ...color709.TAGS, '-c:a', 'pcm_f32le', out);
    return args;
  }
  filterParts.push(`[${curV}]null[vbase]`, `[${curA}]anull[abase]`);

  let finalVideoLabel = 'vbase';
  const mixLabels = [];
  const pushMixAudio = (clip, inputIndex, dur, label) => {
    const delayMs = Math.max(0, Math.round((Number(clip.start) || 0) * 1000));
    filterParts.push(`[${soundOf(clip, inputIndex, dur)}:a]${buildAudioFilterForClip(clip, dur, job.targetLoudness)},adelay=${delayMs}|${delayMs}[${label}]`);
    mixLabels.push(`[${label}]`);
  };

  // Motion graphics và chữ vẽ sẵn: đúng cỡ khung xuất, nền trong suốt
  const pushPainted = (mc, i) => {
    const start = Math.max(0, Number(mc.start) || 0);
    // Nhiều lớp chữ: đọc bằng bộ lọc movie, tới lượt mới giải mã nên không giữ sẵn khung của mọi lớp
    let from = '';
    if (job.motionClips.length > 4) from = `movie=filename='${colorVoiceTts.escapeFfmpegPath(mc.filePath)}',`;
    else { args.push('-i', mc.filePath); from = `[${nextInputIdx++}:v]`; }
    filterParts.push(`${from}format=rgba,setpts=PTS-STARTPTS+${start.toFixed(3)}/TB[mg${i}]`);
    filterParts.push(`[${finalVideoLabel}][mg${i}]overlay=0:0:eof_action=pass:enable='between(t,${num(start, 3)},${num(start + clipDurOf(mc) - 0.5 / fps, 3)})',format=yuv420p[vmg${i}]`);
    finalVideoLabel = `vmg${i}`;
  };
  // Chữ nằm sau người: trên V1, dưới mọi lớp V2 trở lên
  (job.motionClips || []).forEach((mc, i) => { if (mc.under) pushPainted(mc, i); });

  overlayClips.forEach((oc, oIdx) => {
    const inIdx = nextInputIdx++;
    const dur = clipDurOf(oc);
    const startSec = Math.max(0, Number(oc.start) || 0);
    pushInput(oc, dur);
    const key = `o${oIdx}`;
    if (job.soundOnly) { if (oc.type !== 'image' && oc.hasAudio !== false) pushMixAudio(oc, inIdx, dur, `ao${oIdx}`); return; }
    const layer = buildClipLayer(filterParts, srcV(oc, inIdx), oc, key, dur, view, true);
    filterParts.push(`[${layer.label}]setpts=PTS-STARTPTS+${startSec.toFixed(3)}/TB[${key}s]`);
    compositeLayer(filterParts, finalVideoLabel, `${key}s`, oc, key, `vov${oIdx}`, { startSec, dur, view, isOverlay: true });
    finalVideoLabel = pushOverlayLoop(filterParts, `vov${oIdx}`, oc, `ob${oIdx}`, dur, startSec, view, `vow${oIdx}`);
    if (oc.type !== 'image' && oc.hasAudio !== false) pushMixAudio(oc, inIdx, dur, `ao${oIdx}`);
  });

  // Lớp hiệu ứng, bộ lọc, màu: cắt đúng đoạn của lớp, cho đi qua bộ lọc như một clip rồi nối lại; mọi lớp chồng tiếp lên kết quả của lớp dưới
  const allFrames = Math.round(curDur * fps);
  (job.adjustmentClips || []).filter((c) => c && !c.disabled).forEach((ac, i) => {
    const moves = dung.listOf(ac, 'strength');
    const k = moves.length ? 0.5 : Math.max(0, Math.min(1, Number(ac.strength ?? 100) / 100));
    const from = Math.max(0, Math.round((Number(ac.start) || 0) * fps));
    const to = Math.min(allFrames, Math.round(((Number(ac.start) || 0) + clipDurOf(ac)) * fps));
    if (k < 0.005 || to - from < 1) return;
    const key = `j${i}`;
    const same = `fps=${fps},settb=1/${fps}`;
    const segs = [...(from > 0 ? ['a'] : []), 'm', ...(to < allFrames ? ['z'] : [])];
    const cutOf = { a: `trim=end_frame=${from}`, m: `trim=start_frame=${from}:end_frame=${to}`, z: `trim=start_frame=${to}` };
    filterParts.push(`[${finalVideoLabel}]${same}${segs.length > 1 ? `,split=${segs.length}` : ',null'}${segs.map((x) => `[${key}${x}0]`).join('')}`);
    segs.forEach((x) => filterParts.push(`[${key}${x}0]${cutOf[x]},setpts=PTS-STARTPTS,${same}[${key}${x}1]`));
    const dur = (to - from) / fps;
    const look = { type: 'image', duration: dur, srcWidth: width, srcHeight: height, effect: ac.effect, filterPreset: ac.filterPreset, adjust: ac.adjust, hueFile: ac.hueFile, lutPath: ac.lutPath, lutIntensity: ac.lutIntensity };
    let src = `${key}m1`;
    if (k < 0.995) { filterParts.push(`[${src}]split=2[${key}o][${key}i]`); src = `${key}i`; }
    buildV1Segment(filterParts, src, look, key, dur, view, `${key}x`);
    let mid = `${key}x`;
    if (moves.length) {
      // Độ mạnh đổi theo thời gian: lớp đã áp nằm trên bản gốc, độ đục chạy theo keyframe
      const e = dung.expr(moves, 't', (v) => v / 100);
      filterParts.push(`[${key}x]split=2[${key}xa][${key}xb]`, `[${key}xb]format=gray,lut=c0=255,eq=contrast='${e}':brightness='0.5*(${e})-0.5':eval=frame[${key}xk]`);
      filterParts.push(`[${key}xa]format=yuva420p[${key}xc]`, `[${key}xc][${key}xk]alphamerge[${key}xd]`, `[${key}o]setsar=1[${key}oo]`, `[${key}oo][${key}xd]overlay=0:0:eof_action=pass:shortest=1,format=yuv420p[${key}b]`);
      mid = `${key}b`;
    } else if (k < 0.995) { filterParts.push(`[${key}x][${key}o]blend=all_mode=normal:all_opacity=${num(k, 3)}:shortest=1,format=yuv420p[${key}b]`); mid = `${key}b`; }
    if (segs.length === 1) finalVideoLabel = mid;
    else {
      segs.forEach((x) => filterParts.push(`[${x === 'm' ? mid : `${key}${x}1`}]setsar=1,format=yuv420p,${same}[${key}${x}2]`));
      filterParts.push(`${segs.map((x) => `[${key}${x}2]`).join('')}concat=n=${segs.length}:v=1:a=0,fps=${fps}[${key}v]`);
      finalVideoLabel = `${key}v`;
    }
  });

  // Motion graphics nằm trên mọi lớp hình như bản xem trước
  (job.motionClips || []).forEach((mc, i) => { if (!mc.under) pushPainted(mc, i); });

  if (srtPath && fs.existsSync(srtPath)) {
    const esc = colorVoiceTts.escapeFfmpegPath;
    const fontsDir = job.fontsDir || getFontsDir();
    // libass tô màu chữ theo BT.601 khi gặp YUV nên cho nó vẽ trên RGB
    filterParts.push(`[${finalVideoLabel}]format=rgb24,ass=filename='${esc(srtPath)}'${fs.existsSync(fontsDir) ? `:fontsdir='${esc(fontsDir)}'` : ''},format=yuv420p[vsub]`);
    finalVideoLabel = 'vsub';
  }

  audioClips.forEach((ac, aIdx) => {
    const dur = clipDurOf(ac);
    if (ac.hasAudio === false) return;
    if (!ac.fxAudio) pushInput({ ...ac, type: 'audio' }, dur);
    pushMixAudio(ac, ac.fxAudio ? -1 : nextInputIdx++, dur, `ax${aIdx}`);
  });
  let finalAudioLabel = 'abase';
  if (mixLabels.length > 0) {
    filterParts.push(`[abase]${mixLabels.join('')}amix=inputs=${mixLabels.length + 1}:duration=first:normalize=0,alimiter=limit=0.97:level=0[amixed]`);
    finalAudioLabel = 'amixed';
  }

  const hasInOut = job.inPoint != null && job.outPoint != null && Number(job.outPoint) > Number(job.inPoint) + 0.05;
  if (hasInOut) {
    const tStart = Math.max(0, Number(job.inPoint)).toFixed(3);
    const tEnd = Number(job.outPoint).toFixed(3);
    filterParts.push(`[${finalVideoLabel}]trim=start=${tStart}:end=${tEnd},setpts=PTS-STARTPTS[vinout]`);
    filterParts.push(`[${finalAudioLabel}]atrim=start=${tStart}:end=${tEnd},asetpts=PTS-STARTPTS[ainout]`);
    finalVideoLabel = 'vinout';
    finalAudioLabel = 'ainout';
  }

  if (job.soundOnly) {
    const secs = num(hasInOut ? job.outPoint - job.inPoint : curDur, 3);
    filterParts.push(`[${finalVideoLabel}]nullsink`, `[${finalAudioLabel}]apad=whole_dur=${secs}[achot]`);
    args.push('-filter_complex', filterParts.join(';'), '-map', '[achot]', '-vn', ...(job.soundOnly === 'wav' ? ['-c:a', 'pcm_s16le'] : ['-c:a', 'libmp3lame', '-b:a', '320k']), '-t', secs, job.outputPath);
    return args;
  }
  filterParts.push(`[${finalVideoLabel}]format=yuv420p,${color709.MARK}[vmau]`);
  args.push('-filter_complex', color709.graph(filterParts.join(';')));
  args.push('-map', '[vmau]', '-map', `[${finalAudioLabel}]`);
  args.push('-c:v', codec);
  if (codec === 'libx264' || codec === 'libx265') {
    args.push('-preset', job.preset || 'faster', '-crf', crf);
  } else if (codec.includes('amf') || codec.includes('nvenc') || codec.includes('qsv')) {
    args.push('-b:v', job.bitrate || '8M');
  }
  args.push('-pix_fmt', 'yuv420p', ...color709.TAGS, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', job.outputPath);

  return args;
}

function parseTimeToSec(timeStr) {
  const m = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(timeStr);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

// Đổi lỗi kỹ thuật của FFmpeg thành một câu ngắn người dùng hiểu được
function explainExportError(log, code) {
  const missing = /Error opening input(?: file)?:? (.+?): No such file|Error opening input file (.+?)\.\s/.exec(log);
  if (/same as Input #/i.test(log)) return 'Tệp xuất trùng tệp nguồn, hãy đổi tên';
  if (/No space left on device/i.test(log)) return 'Ổ đĩa đã đầy';
  if (/Cannot allocate memory|Error while decoding.*memory|std::bad_alloc|Out of memory/i.test(log)) return 'Không đủ RAM, hãy hạ độ phân giải hoặc fps';
  if (/Error opening output[^\n]*|Could not open file/i.test(log) && /Permission denied|Device or resource busy/i.test(log)) return 'Tệp xuất đang mở ở chương trình khác hoặc không có quyền ghi';
  if (missing) return `Không mở được tệp nguồn: ${path.basename((missing[1] || missing[2]).trim())}`;
  const line = String(log).split(/[\r\n]+/).filter((l) => /error|invalid|failed|unable|do not match|cannot/i.test(l) && !/Conversion failed|Terminating thread|Task finished/i.test(l))[0];
  return `FFmpeg lỗi ${code}${line ? `: ${line.replace(/^\[[^\]]*\]\s*/, '').slice(0, 160)}` : ''}`;
}

// Chặn sớm những lỗi chắc chắn làm hỏng lượt xuất
function checkExportFiles(job) {
  const norm = (f) => (process.platform === 'win32' ? path.resolve(f).toLowerCase() : path.resolve(f));
  const out = norm(job.outputPath);
  for (const c of [...(job.videoClips || []), ...(job.overlayClips || []), ...(job.audioClips || []), ...(job.motionClips || [])]) {
    if (!c || !c.filePath || c.disabled) continue;
    if (!fs.existsSync(c.filePath)) throw new Error(`Không tìm thấy tệp nguồn: ${path.basename(c.filePath)}`);
    if (norm(c.filePath) === out) throw new Error('Tệp xuất trùng tệp nguồn, hãy đổi tên');
  }
}

function runFfmpegOnce(ffmpegBin, args, totalDuration, onProgress) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, { windowsHide: true });
    activeExportProcess = proc;
    // Xuất nhường máy cho các việc khác để app và máy không khựng
    if (proc.pid) try { os.setPriority(proc.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (_) { /* đã xong */ }
    let errTail = '';

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      errTail = (errTail + text).slice(-16000);
      const curSec = parseTimeToSec(text);
      if (curSec !== null && typeof onProgress === 'function') {
        const percent = Math.min(99, Math.max(0, Math.round((curSec / totalDuration) * 100)));
        onProgress({ percent, currentSec: curSec, totalDuration });
      }
    });

    proc.on('close', (code) => {
      activeExportProcess = null;
      if (code === 0) resolve({ ok: true });
      else reject(Object.assign(new Error(explainExportError(errTail, code)), { log: errTail }));
    });

    proc.on('error', (err) => {
      activeExportProcess = null;
      reject(err);
    });
  });
}

// Windows giới hạn dòng lệnh 32767 ký tự: đưa filtergraph ra tệp
function moveFilterToFile(args, scriptPath) {
  const i = args.indexOf('-filter_complex');
  fs.writeFileSync(scriptPath, args[i + 1], 'utf8');
  const out = args.slice();
  out.splice(i, 2, '-filter_complex_script', scriptPath);
  return out;
}

async function exportTimeline(job, onProgress) {
  if (exportBusy) throw new Error('Đang có một lượt xuất khác');
  exportBusy = true;
  exportCanceled = false;
  try {
    return await exportAs(job, onProgress);
  } finally {
    exportBusy = false;
  }
}

// Đọc kích thước hiển thị và luồng tiếng thật của từng tệp nguồn trước khi dựng filtergraph
async function attachMediaInfo(job) {
  const cache = new Map();
  // Đọc thông tin bốn tệp một lúc, không mở cả trăm tiến trình
  const files = [...new Set([...(job.videoClips || []), ...(job.overlayClips || []), ...(job.audioClips || [])].filter((c) => c && c.filePath && !c.disabled).map((c) => c.filePath))];
  await Promise.all([0, 1, 2, 3].map(async () => { while (files.length) { const f = files.shift(); cache.set(f, await probeMedia(f).catch(() => null)); } }));
  const fill = async (list) => Promise.all((list || []).map(async (c) => {
    if (!c || !c.filePath || c.disabled) return c;
    const info = cache.get(c.filePath);
    if (!info) return c;
    return { ...c, srcWidth: info.width || undefined, srcHeight: info.height || undefined, hasAudio: info.hasAudio, mono: info.mono, hasAlpha: info.hasAlpha, alphaDecoder: info.alphaDecoder, color: info.color };
  }));
  return {
    ...job,
    videoClips: await fill(job.videoClips),
    overlayClips: await fill(job.overlayClips),
    audioClips: await fill(job.audioClips)
  };
}

// Phông ngoài gói gốc: đăng ký tên cho phụ đề và gom tệp vào một thư mục cho libass
function useFonts(job) {
  const extra = (job.fonts || []).filter((f) => f && /^CapSub [GU][0-9a-f]{3,8}$/.test(f.face) && f.name)
    .map((f) => ({ ...f, path: /^g\d{3}\.ttf$/.test(f.them || '') ? path.join(__dirname, '..', 'assets', 'fonts-them', f.them) : f.path }));
  if (!extra.length) return job;
  extra.forEach((f) => { captionAss.FONTS[f.name] = { face: f.face, ratio: Math.max(0.5, Math.min(5, Number(f.ratio) || 1.2)) }; });
  return { ...job, fontsDir: fontTools.exportDir(getFontsDir(), extra, os.tmpdir()) };
}

// Bảng màu của phần Chỉnh từng màu ghi ra tệp .cube tạm cho FFmpeg đọc
function hueFiles(job) {
  const made = new Map();
  const fill = (list) => (list || []).map((c) => {
    const lut = c && !c.disabled ? dung.hueLut(c.adjust) : null;
    if (!lut) return c;
    if (!made.has(lut.key)) { const file = path.join(os.tmpdir(), `framelab_mau_${process.pid}_${Date.now()}_${made.size}.cube`); fs.writeFileSync(file, dung.cubeText(lut)); made.set(lut.key, file); }
    return { ...c, hueFile: made.get(lut.key) };
  });
  return { job: { ...job, videoClips: fill(job.videoClips), overlayClips: fill(job.overlayClips), adjustmentClips: fill(job.adjustmentClips) }, clean: () => made.forEach((f) => fs.rmSync(f, { force: true })) };
}

// FFmpeg mở mọi tệp của một lượt cùng lúc, nên timeline nhiều clip được dựng từng đoạn ngắn trước rồi mới ghép:
// RAM giữ ở mức vài clip dù timeline dài bao nhiêu
const PART_MIN = 8;
const PART_DIR = '.framelab_tam_';
function planParts(job) {
  const clips = (job.videoClips || []).filter((c) => c.filePath && !c.disabled);
  if (clips.length <= PART_MIN) return null;
  const fps = Number(job.fps) || 30;
  const durs = lineDurs(clips);
  const frames = fxPack.planTransitions(clips, fps);
  const size = Math.max(6, Math.min(12, Math.ceil(Math.sqrt(clips.length))));
  const parts = [];
  let end = 0; // mốc đã dựng tới, tính như lúc ghép
  for (let from = 0; from < clips.length; from += size) {
    const list = clips.slice(from, from + size);
    const at = (c) => (Number.isFinite(Number(c.start)) ? Number(c.start) : end);
    const gap = at(list[0]) - end;
    const lead = from > 0 && gap <= 0.02 && list[0].transition && list[0].transition !== 'none';
    const head = gap > 0.02 ? at(list[0]) : end;
    const pad = lead ? 1 / fps : 0;
    let cur = head;
    list.forEach((c, i) => { const g = at(c) - cur; if (i && g > 0.02) cur += g; cur += durs[from + i]; });
    parts.push({ from, lead, before: end, start: head, duration: cur - head, clips: list.map((c, i) => ({ ...c, start: at(c) - head + pad, duration: durs[from + i] })), frames: [...(lead ? [0] : []), ...frames.slice(from, from + size)] });
    end = cur;
  }
  return parts;
}
async function bakeParts(ffmpegBin, job, dir, onPart) {
  const parts = planParts(job);
  if (!parts) return job;
  const fps = Number(job.fps) || 30;
  const sum = parts.reduce((n, p) => n + p.duration, 0);
  const lossless = (Number(job.width) || 1080) * (Number(job.height) || 1920) * sum * fps < 1.2e10;
  fs.mkdirSync(dir, { recursive: true });
  const ready = [];
  let done = 0;
  for (const [k, p] of parts.entries()) {
    const out = path.join(dir, `doan_${k}.mov`);
    const shift = p.lead ? 1 : 0;
    const fxFiles = {};
    for (const [key, file] of Object.entries(job.fxFiles || {})) {
      const m = /^gl:(\d+)$/.exec(key);
      if (!m) fxFiles[key] = file;
      else if (m[1] >= p.from && m[1] < p.from + p.clips.length) fxFiles[`gl:${m[1] - p.from + shift}`] = file;
    }
    const lead = p.lead ? [{ ready: true, lead: true, type: 'video', filePath: ready[k - 1].filePath, start: 0, duration: 1 / fps }] : [];
    const one = { ...job, videoClips: [...lead, ...p.clips], overlayClips: [], audioClips: [], captions: [], motionClips: [], adjustmentClips: [], inPoint: null, outPoint: null, fxFiles, trFrames: p.frames, before: p.lead ? p.before : 0, part: { out, skip: p.lead, lossless } };
    const script = path.join(dir, `doan_${k}.txt`);
    await runFfmpegOnce(ffmpegBin, moveFilterToFile(buildExportCommand(one), script), p.duration, (x) => onPart((done + Math.min(p.duration, Number(x.currentSec) || 0)) / sum));
    if (exportCanceled) throw new Error('Đã hủy xuất');
    done += p.duration;
    onPart(done / sum);
    ready.push({ ready: true, type: 'video', filePath: out, start: p.start, duration: p.duration, transition: 'none' });
  }
  return { ...job, videoClips: ready, fxFiles: Object.fromEntries(Object.entries(job.fxFiles || {}).filter(([k]) => !/^gl:/.test(k))) };
}

// Ảnh lớn hơn cỡ dùng nhiều lần thì thu nhỏ trước: một ảnh 12 triệu điểm mở thẳng trong lượt xuất tốn gần 200 MB
async function shrinkPics(ffmpegBin, job, dir) {
  const W = Number(job.width) || 1080;
  const H = Number(job.height) || 1920;
  const live = [...(job.videoClips || []), ...(job.overlayClips || [])].filter((c) => c && c.type === 'image' && c.filePath && !c.disabled);
  if (live.length <= 4) return job;
  const want = new Map();
  for (const c of live) {
    if (c.fxVideo || !(c.srcWidth * c.srcHeight > 2.5e6)) continue;
    const k = Math.min(W / c.srcWidth, H / c.srcHeight) * Math.max(1, getMaxScale(c)) * 1.35;
    const w = want.get(c.filePath);
    want.set(c.filePath, { w: c.srcWidth, h: c.srcHeight, alpha: c.hasAlpha || !/\.jpe?g$/i.test(c.filePath), k: Math.max(k, w ? w.k : 0) });
  }
  const got = new Map();
  let n = 0;
  for (const [file, o] of want) {
    if (o.k > 0.8 || exportCanceled) continue;
    const out = path.join(dir, `anh_${n++}.${o.alpha ? 'png' : 'jpg'}`);
    fs.mkdirSync(dir, { recursive: true });
    const ok = await execText(ffmpegBin, ['-v', 'error', '-y', '-threads', '1', '-i', file, '-vf', `scale=${even(o.w * o.k)}:${even(o.h * o.k)}:flags=lanczos+accurate_rnd`, '-frames:v', '1', ...(o.alpha ? [] : ['-q:v', '1', '-qmin', '1']), out], 60000, true).then(() => true, () => false);
    const info = ok ? await probeMedia(out).catch(() => null) : null;
    if (info) got.set(file, { filePath: out, color: info.color, hasAlpha: info.hasAlpha, alphaDecoder: info.alphaDecoder });
  }
  const swap = (list) => (list || []).map((c) => (c && c.type === 'image' && !c.fxVideo && got.has(c.filePath) ? { ...c, ...got.get(c.filePath) } : c));
  return { ...job, videoClips: swap(job.videoClips), overlayClips: swap(job.overlayClips) };
}

// Các kiểu xuất ngoài video thường. kind: 'mp3' | 'wav' | 'gif' | 'mov-trong' | 'webm-trong'
async function exportAs(job, onProgress) {
  const kind = job.kind || '';
  if (!['mp3', 'wav', 'gif', 'mov-trong', 'webm-trong'].includes(kind)) return exportTimelineInner(job, onProgress);
  if (kind === 'mp3' || kind === 'wav') return exportTimelineInner({ ...job, soundOnly: kind, width: 64, height: 64, captions: [], motionClips: [], adjustmentClips: [], videoClips: (job.videoClips || []).map((c) => ({ ...c, stabilize: null })), overlayClips: (job.overlayClips || []).filter((c) => c.type !== 'image') }, onProgress);
  const ffmpegBin = resolveBinary('ffmpeg');
  const home = path.join(path.dirname(path.resolve(job.outputPath)), `.framelab_xuat_${process.pid}`);
  const secs = Math.max(0.5, Number(job.totalDuration) || 1);
  const tell = (v) => { if (typeof onProgress === 'function') onProgress({ percent: Math.min(99, Math.round(v * 100)), currentSec: v * secs, totalDuration: secs }); };
  const at = (from, to) => (x) => tell(from + (to - from) * Math.min(1, (x.percent ?? ((Number(x.currentSec) || 0) / secs) * 100) / 100));
  const finish = () => { if (typeof onProgress === 'function') onProgress({ percent: 100, currentSec: secs, totalDuration: secs }); return { ok: true, outputPath: job.outputPath }; };
  const plain = { ...job, kind: '', codec: 'libx264', preset: 'ultrafast' };
  const last = async (args, range) => { try { await runFfmpegOnce(ffmpegBin, ['-y', ...args, job.outputPath], secs, range); } catch (err) { fs.rmSync(job.outputPath, { force: true }); throw err; } if (exportCanceled) { fs.rmSync(job.outputPath, { force: true }); throw new Error('Đã hủy xuất'); } };
  try {
    if (kind === 'gif') {
      const tmp = path.join(home, 'hinh.mkv');
      const fps = Math.min(20, Number(job.fps) || 20); // GIF tính thời gian theo phần trăm giây, 20 hình một giây chia chẵn
      await exportTimelineInner({ ...plain, fps, crf: 8, outputPath: tmp }, at(0, 0.6));
      await last(['-i', tmp, '-filter_complex', '[0:v]split=2[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-an', '-loop', '0'], at(0.6, 1));
      return finish();
    }
    const [dark, light] = [path.join(home, 'den.mkv'), path.join(home, 'trang.mkv')];
    await exportTimelineInner({ ...plain, crf: 0, outputPath: dark }, at(0, 0.4));
    await exportTimelineInner({ ...plain, crf: 0, ground: 'white', audioClips: [], outputPath: light }, at(0.4, 0.8));
    // Chỗ nào hai lượt giống nhau là hình đặc, khác nhau bao nhiêu là trong bấy nhiêu
    const rgb = 'scale=in_color_matrix=bt709:in_range=tv,format=gbrp,setparams=colorspace=gbr';
    const graph = `sws_flags=bicubic+accurate_rnd+full_chroma_int;[0:v]${rgb},split=2[d1][d2];[1:v]${rgb}[l];[l][d1]blend=all_mode=subtract,extractplanes=g,negate,lut=c0='if(lt(val,5),0,if(gt(val,250),255,val))'[a];[a]split=2[a1][a2];[d2][a1]unpremultiply=inplace=0[c];[c][a2]alphamerge,scale=out_color_matrix=bt709:out_range=tv,format=${kind === 'mov-trong' ? 'yuva444p10le' : 'yuva420p'},${color709.MARK}[v]`;
    await last(['-i', dark, '-i', light, '-filter_complex', graph, '-map', '[v]', '-map', '0:a', ...(kind === 'mov-trong'
      ? ['-c:v', 'prores_ks', '-profile:v', '4444', '-vendor', 'apl0', '-alpha_bits', '16', ...color709.TAGS, '-c:a', 'pcm_s16le']
      : ['-c:v', 'libvpx-vp9', '-auto-alt-ref', '0', '-b:v', '0', '-crf', '22', '-row-mt', '1', '-cpu-used', '4', ...color709.TAGS, '-c:a', 'libopus', '-b:a', '160k'])], at(0.8, 1));
    return finish();
  } finally { fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 }); }
}

async function exportTimelineInner(job, onProgress) {
  const ffmpegBin = resolveBinary('ffmpeg');
  checkExportFiles(job);
  fs.mkdirSync(path.dirname(path.resolve(job.outputPath)), { recursive: true });
  const scriptPath = path.join(os.tmpdir(), `framelab_fg_${process.pid}_${Date.now()}.txt`);
  job = useFonts(job);
  let srtPath = '';
  if ((job.captions || []).some((c) => c && !c.disabled && String(c.text || '').trim())) {
    const [previewWidth, previewHeight] = getPreviewSize(job);
    srtPath = path.join(os.tmpdir(), `framelab_sub_${process.pid}_${Date.now()}.ass`);
    fs.writeFileSync(srtPath, captionAss.buildCaptionAss(job.captions, { previewWidth, previewHeight, fps: job.fps }), 'utf8');
  }
  job = await attachMediaInfo(job);
  job.stabFilters = await stabilizer.prepareExport(ffmpegBin, job, job.stabDir || path.join(os.tmpdir(), 'framelab_chong_rung'), probeMedia, (c) => getSourceDuration(c, Math.max(0.1, Number(c.duration) || 3)), () => exportCanceled);

  if (!job.soundOnly) job = await videoFx.prepareExport(ffmpegBin, job, job.videoFxDir || path.join(os.tmpdir(), 'framelab_hinh'), probeMedia, (c) => getSourceDuration(c, Math.max(0.1, Number(c.duration) || 3)), () => exportCanceled);
  if (Object.keys(job.stabFilters).length) await stabilizer.refit(job, (c) => getSourceDuration(c, Math.max(0.1, Number(c.duration) || 3)));
  job = await audioFx.prepareExport(ffmpegBin, job, job.audioFxDir || path.join(os.tmpdir(), 'framelab_tieng'), (c) => getSourceDuration(c, Math.max(0.1, Number(c.duration) || 3)), () => exportCanceled);

  const hue = hueFiles(job);
  job = hue.job;
  const totalDuration = Math.max(0.5, Number(job.totalDuration) || 1);
  const isHwCodec = /amf|nvenc|qsv/i.test(job.codec || '');

  const home = path.dirname(path.resolve(job.outputPath));
  const partDir = path.join(home, `${PART_DIR}${process.pid}`);
  try {
    // Lần trước bị tắt ngang thì dọn phần dở
    for (const n of fs.readdirSync(home)) if (n.startsWith(PART_DIR)) fs.rmSync(path.join(home, n), { recursive: true, force: true });
    const tell = onProgress;
    const many = !job.soundOnly && Boolean(planParts(job));
    const show = (part) => { if (typeof tell === 'function') tell({ percent: Math.min(99, Math.round(part * 100)), currentSec: part * totalDuration, totalDuration }); };
    if (!job.soundOnly) job = await shrinkPics(ffmpegBin, job, partDir);
    if (many) {
      job = await bakeParts(ffmpegBin, job, partDir, (p) => show(p * 0.6));
      onProgress = (x) => show(0.6 + 0.4 * Math.min(1, (Number(x.currentSec) || 0) / totalDuration));
    }
    const args = moveFilterToFile(buildExportCommand(job, srtPath), scriptPath);
    try {
      await runFfmpegOnce(ffmpegBin, args, totalDuration, onProgress);
    } catch (hwErr) {
      if (exportCanceled) throw new Error('Đã hủy xuất');
      if (isHwCodec) {
        const fallbackJob = { ...job, codec: 'libx264' };
        const fallbackArgs = moveFilterToFile(buildExportCommand(fallbackJob, srtPath), scriptPath);
        await runFfmpegOnce(ffmpegBin, fallbackArgs, totalDuration, onProgress);
      } else {
        throw hwErr;
      }
    }
    if (typeof tell === 'function') tell({ percent: 100, currentSec: totalDuration, totalDuration });
    return { ok: true, outputPath: job.outputPath };
  } finally {
    fs.rmSync(partDir, { recursive: true, force: true, maxRetries: 3 });
    try { fs.unlinkSync(scriptPath); } catch (_) {}
    hue.clean();
    if (srtPath && fs.existsSync(srtPath)) {
      try { fs.unlinkSync(srtPath); } catch (_) {}
    }
  }
}

// Clip trước dài thì chỉ cần vài giây cuối; phần có chuyển động theo thời gian phải giữ nguyên cả clip
function tailOf(clip) {
  const dur = Math.max(0.1, Number(clip.duration) || 3);
  const cut = Math.floor((dur - 3) / fxPack.LOOP) * fxPack.LOOP;
  if (cut < fxPack.LOOP || clip.type !== 'video' || (clip.keyframes || []).length || clip.keys || getRamp(clip) || clip.reverse || clip.stabilize || videoFxCore.needs(clip)) return clip;
  return { ...clip, duration: dur - cut, trimStart: (Number(clip.trimStart) || 0) + cut * (Number(clip.speed) || 1) };
}
async function joinScenes(job, i, n, dir) {
  const ffmpegBin = resolveBinary('ffmpeg');
  const line = (job.videoClips || []).filter((c) => c.filePath && !c.disabled);
  const clip = line[i];
  if (!clip || !line[i - 1]) throw new Error('Không có mối nối này');
  const room = Number(clip.start) - Number(line[i - 1].start);
  const prev = tailOf({ ...line[i - 1], duration: room >= 0.1 ? Math.min(room, Number(line[i - 1].duration) || room) : line[i - 1].duration });
  const fps = Number(job.fps) || 30;
  const prevDur = Math.max(0.1, Number(prev.duration) || 3);
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `ct_noi_${process.pid}_${Date.now()}_${i}.mkv`);
  const total = (c) => getSourceDuration(c, Math.max(0.1, Number(c.duration) || 3));
  let one = { ...job, videoClips: [{ ...prev, start: 0, transition: 'none' }, { ...clip, start: prevDur, transition: 'none' }], overlayClips: [], audioClips: [], captions: [], motionClips: [], adjustmentClips: [], inPoint: null, outPoint: null };
  one = await attachMediaInfo(one);
  exportCanceled = false;
  one.stabFilters = await stabilizer.prepareExport(ffmpegBin, one, one.stabDir || path.join(os.tmpdir(), 'framelab_chong_rung'), probeMedia, total, () => exportCanceled);
  one = await videoFx.prepareExport(ffmpegBin, one, one.videoFxDir || path.join(os.tmpdir(), 'framelab_hinh'), probeMedia, total, () => exportCanceled);
  if (Object.keys(one.stabFilters).length) await stabilizer.refit(one, total);
  const hue = hueFiles(one);
  one = hue.job;
  one.joinScene = { from: Math.round(prevDur * fps) - 1, n, out };
  const script = path.join(os.tmpdir(), `framelab_noi_${process.pid}_${Date.now()}_${i}.txt`);
  try {
    await runFfmpegOnce(ffmpegBin, moveFilterToFile(buildExportCommand(one), script), prevDur + 1);
    return { ok: true, filePath: out };
  } catch (err) {
    fs.rmSync(out, { force: true });
    throw err;
  } finally { fs.rmSync(script, { force: true }); hue.clean(); }
}

function cancelCurrentExport() {
  exportCanceled = true;
  if (activeExportProcess) {
    try { activeExportProcess.kill('SIGKILL'); } catch (_) {}
    activeExportProcess = null;
    return true;
  }
  return false;
}

async function benchmarkHardwareEncoders() {
  const ffmpegBin = resolveBinary('ffmpeg');
  const candidates = [
    { encoder: 'h264_nvenc', label: 'NVIDIA NVENC' },
    { encoder: 'h264_qsv', label: 'Intel QSV' },
    { encoder: 'h264_amf', label: 'AMD AMF' },
    { encoder: 'libx264', label: 'CPU libx264' }
  ];
  const env = await checkEnvironment();
  const results = [];
  for (const item of candidates) {
    if (item.encoder !== 'libx264' && !(env.hwEncoders || []).includes(item.encoder)) {
      results.push({ ...item, available: false, ms: 0, speedX: 0 });
      continue;
    }
    const t0 = Date.now();
    try {
      await execText(ffmpegBin, [
        '-hide_banner', '-loglevel', 'error',
        '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=0.4',
        '-c:v', item.encoder,
        '-pix_fmt', 'yuv420p',
        '-f', 'null', '-'
      ], 6000);
      const ms = Math.max(1, Date.now() - t0);
      const speedX = Math.round((400 / ms) * 10) / 10;
      results.push({ ...item, available: true, ms, speedX });
    } catch (_) {
      results.push({ ...item, available: false, ms: 0, speedX: 0 });
    }
  }
  const workingHw = results.filter((r) => r.available && r.encoder !== 'libx264').sort((a, b) => a.ms - b.ms);
  const cpu = results.find((r) => r.encoder === 'libx264' && r.available);
  const recommended = workingHw[0] || cpu || { encoder: 'libx264', label: 'CPU libx264', available: false, ms: 0, speedX: 0 };
  return { ok: true, recommended: recommended.encoder, recommendedLabel: recommended.label, speedX: recommended.speedX, results };
}

// Tệp tiếng mà trình phát không mở được (ruột khác đuôi, AC3, WMA...) thì chuyển sang M4A để nghe thử
async function makePlayableAudio(sourcePath, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const base = path.basename(sourcePath, path.extname(sourcePath)).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const out = path.join(outDir, `${base}_${fs.statSync(sourcePath).size}_nghe.m4a`);
  if (!fs.existsSync(out) || fs.statSync(out).size < 512) {
    const part = out.replace(/\.m4a$/, `.part${Date.now()}.m4a`);
    await execText(resolveBinary('ffmpeg'), ['-y', '-hide_banner', '-loglevel', 'error', '-i', sourcePath, '-vn', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', part], 1800000)
      .catch((err) => { try { fs.unlinkSync(part); } catch (_) {} throw err; });
    fs.renameSync(part, out);
  }
  return { ok: true, created: true, proxyPath: out };
}

async function generateProxyVideo(sourcePath, proxyDir, opts = {}) {
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    return { ok: false, missing: true, error: 'Không tìm thấy tệp nguồn' };
  }
  if (opts.audio) return makePlayableAudio(sourcePath, proxyDir);
  const probe = await probeMedia(sourcePath).catch(() => null);
  const w = Number(probe && probe.width) || 0;
  const h = Number(probe && probe.height) || 0;
  // Xét cạnh ngắn, vì video dọc 1080x1920 vẫn là 1080p
  const isHighRes = Math.min(w, h) >= 1440;
  if (!opts.force && !isHighRes) {
    return { ok: true, created: false, proxyPath: '', width: w, height: h, reason: 'below_2k_4k' };
  }
  fs.mkdirSync(proxyDir, { recursive: true });
  const stat = fs.statSync(sourcePath);
  const safeBase = path.basename(sourcePath, path.extname(sourcePath)).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  // Video nền trong suốt phải dựng bản xem trước giữ kênh alpha
  const ext = probe && probe.hasAlpha ? 'webm' : 'mp4';
  const proxyName = `${safeBase}_${stat.size}_${ext === 'webm' ? '720m' : opts.lite ? '540m' : '1080m'}.${ext}`;
  const proxyPath = path.join(proxyDir, proxyName);
  if (fs.existsSync(proxyPath) && fs.statSync(proxyPath).size > 1024) {
    return { ok: true, created: true, cached: true, proxyPath, width: w, height: h };
  }
  const side = opts.lite ? 540 : 1080;
  const ffmpegBin = resolveBinary('ffmpeg');
  const partPath = proxyPath.replace(/\.(mp4|webm)$/, `.part${Date.now()}.$1`);
  // Bản nhẹ nhỏ hơn 720p nên phải ghi rõ nhãn màu, không thì trình duyệt đoán sai chuẩn
  const vfOf = (x) => ['-vf', `${color709.line(probe && probe.color, x)},${color709.MARK}`, ...color709.TAGS];
  await execText(ffmpegBin, [
    '-y', '-hide_banner', '-loglevel', 'error',
    ...(probe && probe.alphaDecoder ? ['-c:v', probe.alphaDecoder] : []),
    '-threads', '2', '-i', sourcePath, '-threads', '3', '-filter_threads', '1',
    ...(ext === 'webm'
      ? [...vfOf("scale='min(720,iw)':-2"), '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-b:v', '0', '-crf', '24', '-auto-alt-ref', '0', '-c:a', 'libopus', '-b:a', '96k']
      : [...vfOf(`scale=${w > h ? `-2:'min(${side},ih)'` : `'min(${side},iw)':-2`},crop=trunc(iw/2)*2:trunc(ih/2)*2`), '-c:v', 'libx264', '-preset', opts.lite ? 'ultrafast' : 'veryfast', '-crf', '22', '-g', opts.lite ? '15' : '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart']),
    partPath
  ], 3600000, true).catch((err) => {
    try { fs.unlinkSync(partPath); } catch (_) {}
    throw err;
  });
  fs.renameSync(partPath, proxyPath);
  return { ok: true, created: true, cached: false, proxyPath, width: w, height: h };
}

async function detectScenes(filePath, threshold = 0.35, startSec = 0, durationSec = 0, timeoutMs = 120000) {
  if (!filePath || !fs.existsSync(filePath)) {
    return { ok: false, cuts: [], error: 'Không tìm thấy tệp video' };
  }
  const th = Math.max(0.1, Math.min(0.85, Number(threshold) || 0.35));
  const from = Math.max(0, Number(startSec) || 0);
  const range = ['-ss', String(from)];
  if (Number(durationSec) > 0) range.push('-t', String(Number(durationSec)));
  const res = await new Promise((resolve) => {
    const p = execFile(
      resolveBinary('ffmpeg'),
      ['-hide_banner', ...range, '-i', filePath, '-an', '-vf', `scale=320:-2,select='gt(scene,${th})',showinfo`, '-f', 'null', '-'],
      { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024, windowsHide: true },
      // ffmpeg bị ngắt có lúc vẫn thoát êm với mã 0, nên hỏi thẳng tiến trình
      (err, _stdout, stderr) => resolve({ err, killed: p.killed, stderr: String(stderr || '') })
    );
  });
  const timedOut = Boolean(res.killed || (res.err && res.err.killed));
  if (res.err && !timedOut) return { ok: false, cuts: [], error: res.stderr.slice(-300) };
  const cuts = [];
  const rx = /pts_time:(\d+(?:\.\d+)?)/g;
  let m;
  let last = -1;
  while ((m = rx.exec(res.stderr)) !== null) {
    const t = Math.round(Number(m[1]) * 100) / 100;
    if (t > 0.35 && t - last >= 0.4) {
      cuts.push(Math.round((from + t) * 100) / 100);
      last = t;
    }
  }
  return { ok: true, threshold: th, cuts, timedOut };
}

module.exports = {
  joinScenes,
  setCustomPaths,
  resolveBinary,
  checkEnvironment,
  benchmarkHardwareEncoders,
  generateProxyVideo,
  detectScenes,
  probeMedia,
  extractAudio,
  buildSrtContent,
  buildVideoFilterForClip,
  buildAudioFilterForClip,
  buildExportCommand,
  planParts,
  getFontsDir,
  exportTimeline,
  cancelCurrentExport
};
