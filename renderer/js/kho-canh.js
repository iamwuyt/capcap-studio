/* FrameLab Studio - Kho cảnh mẫu: cảnh mã nguồn mở nằm trên GitHub, bấm mới tải. Danh mục và ảnh xem trước có sẵn trong app */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabKhoCanh = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const [A, B] = ['\uE000', '\uE001'];
  const html = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Chữ nằm giữa một chuỗi trong mã nên phải thoát như chuỗi JavaScript
  const inJs = (s) => JSON.stringify(String(s)).slice(1, -1).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ').replace(/`/g, '\\u0060').replace(/\$\{/g, '\\u0024{').replace(/'/g, '\\u0027');
  const valueOf = (f, v) => {
    const x = v && v[f.k] !== undefined && v[f.k] !== null && v[f.k] !== '' ? v[f.k] : f.d;
    if (f.t === 'so') { const n = Number(x); return Number.isFinite(n) ? n : Number(f.d) || 0; }
    if (f.t === 'co') return x === true || x === 'true' || x === '1';
    return x === undefined ? '' : String(x);
  };
  // Ghép chữ, màu, ảnh người dùng vào cảnh. p: tệp mẫu đã tải, v: giá trị đã sửa, clear: bỏ nền
  function build(p, v = {}, clear = false) {
    const by = new Map(p.f.map((f) => [f.k, f]));
    const body = p.html.replace(new RegExp(`${A}(\\w+)${B}`, 'g'), (m, k) => { const f = by.get(k); return f ? (f.as === 'js' ? inJs : html)(valueOf(f, v)) : ''; });
    const vals = { ...(p.vals || {}) };
    const pics = [];
    for (const f of p.f) if (!f.as) { if (f.t === 'img') { if (v[f.k]) { vals[f.k] = v[f.k]; pics.push(f.k); } } else vals[f.k] = valueOf(f, v); }
    const data = JSON.stringify(vals).replace(/</g, '\\u003c');
    return `<script>(()=>{const v=${data};${JSON.stringify(pics)}.forEach((k)=>{v[k]=CANH.images[v[k]]||v[k]});window.__CHU=v;window.__hyperframes=Object.assign(window.__hyperframes||{},{getVariables:()=>v,getDuration:()=>CANH.D,assetUrl:(x)=>x});document.addEventListener('DOMContentLoaded',()=>{document.querySelectorAll('[data-var-src]').forEach((e)=>{const x=v[e.dataset.varSrc];if(x)e.src=x});document.querySelectorAll('[data-var-text]').forEach((e)=>{const x=v[e.dataset.varText];if(x!==undefined)e.textContent=x})})})();</script>${clear ? '<style>html,body,#root,#stage,#demo,.demo-frame,.scene,[data-composition-id]{background:transparent!important}</style>' : ''}${body}`;
  }
  return { build, valueOf, A, B };
});
