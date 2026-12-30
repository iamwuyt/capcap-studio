/* FrameLab Studio - Lựa chọn xử lý hình dựng sẵn ra tệp: giảm nhiễu, luồng quang học. Bảng điều khiển, xem trước và bản xuất dùng chung */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabVideoFx = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const needs = (c) => Boolean(c && c.filePath && (((c.type === 'video' || c.type === 'image') && c.denoiseVideo) || (c.type === 'video' && c.opticalFlow)));
  // Chỗ chậm nhất của clip: đường tốc độ thay cho tốc độ đều
  function slowest(c, MotionFx) {
    const ramp = c.speedRamp && c.speedRamp !== 'none' && MotionFx ? MotionFx.SPEED_RAMP_PRESETS.find((p) => p.id === c.speedRamp) : null;
    return Math.max(0.1, Math.min(10, ramp ? Math.min(...ramp.points.map((p) => p[1])) : Number(c.speed) || 1));
  }
  // from, dur: đoạn nguồn clip đang dùng. Dựng dư hai đầu để kéo mép clip một chút không phải làm lại
  function request(c, { from, dur }, fps, MotionFx) {
    if (c.type === 'image') return { type: 'image', filePath: c.filePath, denoise: true, from: 0, to: 0, rate: 0 };
    const pad = c.opticalFlow ? 0.25 : 1;
    const from0 = Math.max(0, Math.floor((from - pad) * 2) / 2);
    return { type: 'video', filePath: c.filePath, denoise: Boolean(c.denoiseVideo), from: from0, to: Math.ceil((from + dur + pad) * 2) / 2, rate: c.opticalFlow ? Number((fps / slowest(c, MotionFx)).toFixed(3)) : 0 };
  }
  return { needs, slowest, request };
});
