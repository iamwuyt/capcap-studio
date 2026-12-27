/* Kéo chuột chọn vùng cần ghi */
(() => {
  const box = document.getElementById('box');
  const size = document.getElementById('size');
  let from = null;
  const rect = (e) => ({ x: Math.min(from.x, e.clientX), y: Math.min(from.y, e.clientY), w: Math.abs(e.clientX - from.x), h: Math.abs(e.clientY - from.y) });
  window.addEventListener('pointerdown', (e) => { if (e.button === 0) from = { x: e.clientX, y: e.clientY }; else window.recAPI.finishRegion(null); });
  window.addEventListener('pointermove', (e) => {
    if (!from) return;
    const r = rect(e);
    Object.assign(box.style, { display: 'block', left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    size.style.top = r.y < 30 ? '4px' : '-26px';
    size.textContent = `${Math.round(r.w * devicePixelRatio)} × ${Math.round(r.h * devicePixelRatio)}`;
  });
  window.addEventListener('pointerup', (e) => { if (from) window.recAPI.finishRegion(rect(e)); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.recAPI.finishRegion(null); });
})();
