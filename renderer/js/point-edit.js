/* FrameLab Studio - Chỉ vào hình để sửa: bấm hoặc quét trên khung xem trước, AI biết đúng clip, đúng chữ, đúng vật và mốc giờ */
(function (root) {
  const r2 = (v) => Math.round(v * 100) / 100;
  let ctx = null;
  let layer = null;
  // Điểm nằm trong một lớp đã vẽ, tính cả góc xoay
  const inside = (l, x, y) => {
    const a = (-(l.rotDeg || 0) * Math.PI) / 180;
    const [dx, dy] = [x - l.cx, y - l.cy];
    return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= l.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= l.h / 2;
  };
  // Hỏi khung cảnh xem điểm đó là phần tử nào
  async function pickScene(k, t, x, y) {
    const Studio = root.FrameLabStudio;
    const o = Studio.restore(k);
    const r = await ctx.api.scene.open({ html: o.html, w: o.w, h: o.h, secs: o.secs, fps: o.fps, images: o.images });
    if (!r.ok) return null;
    const f = document.createElement('iframe');
    f.sandbox = 'allow-scripts';
    Object.assign(f.style, { position: 'fixed', left: '-20000px', top: '0', width: `${o.w}px`, height: `${o.h}px`, border: '0' });
    f.src = r.url;
    document.body.append(f);
    return new Promise((resolve) => {
      const done = (v) => { clearTimeout(wait); window.removeEventListener('message', on); f.remove(); resolve(v); };
      const wait = setTimeout(() => done(null), 6000);
      const on = (e) => {
        if (e.source !== f.contentWindow || !e.data) return;
        if (e.data.canh === 'ready') f.contentWindow.postMessage({ canh: 'pick', id: 2, t, x, y }, '*');
        if (e.data.canh === 'picked') done(e.data.hit);
      };
      window.addEventListener('message', on);
    });
  }
  async function resolve(x0, y0, x1, y1) {
    const { state } = ctx;
    const cv = document.getElementById('previewCanvas');
    const area = x1 - x0 > 8 && y1 - y0 > 8;
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const t = r2(state.currentTime);
    const hit = [...(state.renderedLayers || [])].reverse().find((l) => inside(l, cx, cy));
    const clip = hit && state.clips.find((c) => c.id === hit.clipId);
    const p = { time: t, region: { x: r2(x0 / cv.width), y: r2(y0 / cv.height), w: r2((x1 - x0) / cv.width), h: r2((y1 - y0) / cv.height) }, isArea: area };
    if (!clip) return p;
    Object.assign(p, { clipId: clip.id, track: clip.track, type: clip.type, name: clip.name, start: r2(clip.start), duration: r2(clip.duration) });
    if (clip.type === 'text') p.text = clip.text;
    const k = root.FrameLabStudio && root.FrameLabStudio.sceneOf(clip);
    if (k) {
      const q = ctx.clipRect(clip, state.currentTime);
      const [sx, sy] = [((cx - (q.cx - q.w / 2)) / q.w) * k.w, ((cy - (q.cy - q.h / 2)) / q.h) * k.h];
      const el = await pickScene(k, (state.currentTime - clip.start) * (Number(clip.speed) || 1) + (Number(clip.trimStart) || 0), sx, sy).catch(() => null);
      Object.assign(p, { scene: true, template: k.tpl || undefined, values: k.tpl ? k.v : undefined, element: el ? { at: el.at, text: el.text, html: el.html } : undefined });
    }
    // Ảnh cắt quanh chỗ chỉ để AI nhìn đúng vật
    const pad = area ? 0.15 : 0;
    const [w, h] = area ? [(x1 - x0) * (1 + pad * 2), (y1 - y0) * (1 + pad * 2)] : [cv.width * 0.34, cv.width * 0.34];
    const crop = document.createElement('canvas');
    const s = Math.min(1, 640 / Math.max(w, h));
    crop.width = Math.max(8, Math.round(w * s)); crop.height = Math.max(8, Math.round(h * s));
    const g = crop.getContext('2d');
    g.drawImage(cv, cx - w / 2, cy - h / 2, w, h, 0, 0, crop.width, crop.height);
    if (!area) { g.strokeStyle = '#ff2d55'; g.lineWidth = 3; g.beginPath(); g.arc(crop.width / 2, crop.height / 2, 12, 0, 7); g.stroke(); }
    try { p.image = crop.toDataURL('image/jpeg', 0.85); } catch (_) { /* khung có ảnh ngoài */ }
    return p;
  }
  const label = (p) => {
    const m = Math.floor(p.time / 60);
    const at = `${String(m).padStart(2, '0')}:${(p.time % 60).toFixed(1).padStart(4, '0')}`;
    const what = p.element && p.element.text ? `"${p.element.text.slice(0, 26)}"` : p.text ? `"${String(p.text).slice(0, 26)}"` : (p.name || (p.isArea ? 'vùng đã quét' : 'khung hình'));
    return `${at} · ${what}`;
  };
  function stop() { document.body.classList.remove('pointing'); if (layer) { layer.remove(); layer = null; document.removeEventListener('keydown', key, true); } }
  function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } }
  // Mở lớp chọn trên khung xem trước, trả kết quả cho fn
  function start(fn) {
    if (layer) { stop(); return; }
    if (ctx.state.isPlaying) ctx.pause();
    const cv = document.getElementById('previewCanvas');
    const r = cv.getBoundingClientRect();
    layer = document.createElement('div');
    layer.className = 'tool-region';
    layer.innerHTML = '<span>Bấm hoặc quét vào chỗ cần sửa · Esc để hủy</span><i></i>';
    Object.assign(layer.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, background: 'rgba(0,0,0,.12)' });
    document.body.append(layer);
    document.body.classList.add('pointing'); // ẩn tạm khung chat đang che hình
    document.addEventListener('keydown', key, true);
    const box = layer.querySelector('i');
    let a = null;
    const at = (e) => [Math.max(0, Math.min(r.width, e.clientX - r.left)), Math.max(0, Math.min(r.height, e.clientY - r.top))];
    layer.addEventListener('pointerdown', (e) => { a = at(e); layer.setPointerCapture(e.pointerId); layer.classList.add('on'); });
    layer.addEventListener('pointermove', (e) => { if (!a) return; const b = at(e); Object.assign(box.style, { left: `${Math.min(a[0], b[0])}px`, top: `${Math.min(a[1], b[1])}px`, width: `${Math.abs(a[0] - b[0])}px`, height: `${Math.abs(a[1] - b[1])}px` }); });
    layer.addEventListener('pointerup', async (e) => {
      if (!a) return;
      const b = at(e);
      const k = cv.width / r.width;
      const q = [Math.min(a[0], b[0]) * k, Math.min(a[1], b[1]) * k, Math.max(a[0], b[0]) * k, Math.max(a[1], b[1]) * k];
      stop();
      const p = await resolve(...q);
      ctx.state.pointed = { ...p, image: undefined, label: label(p) };
      if (p.clipId) ctx.select(p.clipId);
      fn(p, label(p));
    });
  }
  root.FrameLabPoint = { init: (c) => { ctx = c; }, start, stop, resolve, label, clear: () => { if (ctx) ctx.state.pointed = null; } };
})(window);
