/* FrameLab Studio - Lựa chọn xử lý tiếng của clip, dùng chung cho bảng điều khiển, nghe thử và bộ dựng tệp tiếng */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabAudioFx = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const lim = (v, d, a, b) => { const x = v === undefined || v === null || v === '' ? NaN : Number(v); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; };
  function optionsOf(c) {
    const deep = c.denoiseMode === 'deep';
    const o = { denoise: c.denoise ? (deep ? 'deep' : 'fast') : '', voiceEnhance: Boolean(c.voiceEnhance), voiceFx: c.voiceFx || 'none', voiceIsolate: c.voiceIsolate || 'off', normalize: Boolean(c.normalizeLoudness) };
    if (o.denoise) o.dnLevel = lim(c.dnLevel, 60, 0, 100);
    if (o.denoise || o.voiceEnhance) o.hpFreq = lim(c.hpFreq, 95, 20, 400);
    if (o.voiceEnhance) { o.voiceMode = c.voiceMode || 'podcast'; o.voiceAmt = lim(c.voiceAmt, 65, 0, 100); }
    return o;
  }
  const needs = (c) => Boolean(c && (c.type === 'video' || c.type === 'audio') && (c.denoise || c.voiceEnhance || c.normalizeLoudness || (c.voiceFx && c.voiceFx !== 'none') || (c.voiceIsolate && c.voiceIsolate !== 'off')));
  return { optionsOf, needs };
});
