/* FrameLab Studio - Bộ chạy cảnh HTML: mọi chuyển động là hàm của thời gian, tua tới giây nào cũng ra đúng một hình.
   Viết riêng cho FrameLab. Cú pháp gsap.timeline().to(...) quen thuộc nhưng không chứa mã của GSAP.
   Đọc được cảnh kiểu HyperFrames: data-composition-id, data-start, data-duration, window.__timelines */
(function (win) {
  'use strict';
  const doc = win.document;
  const cfg = win.__CANH || { w: 1080, h: 1920, secs: 5, fps: 30, seed: 7, images: {} };
  if (!win.__timelines) win.__timelines = {};
  const errors = [];
  const note = (m) => { const s = String((m && m.message) || m).slice(0, 300); if (s && errors.length < 20 && !errors.includes(s)) errors.push(s); };
  win.addEventListener('error', (e) => { if (e.target && e.target !== win && e.target.tagName) note(`Không tải được ${e.target.tagName.toLowerCase()} ${e.target.src || e.target.href || ''}`); else note(e.message ? `${e.message}${e.lineno ? ` (dòng ${e.lineno})` : ''}` : e); }, true);
  win.addEventListener('unhandledrejection', (e) => note(e.reason));

  // ===== Thời gian ảo =====
  const realTimer = win.setTimeout.bind(win);
  const clearReal = win.clearTimeout.bind(win);
  let now = 0;
  const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  Math.random = seeded(cfg.seed || 7);
  const T0 = 1767225600000;
  const RealDate = win.Date;
  win.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(T0 + now * 1000); } static now() { return Math.round(T0 + now * 1000); } };
  try { win.performance.now = () => now * 1000; } catch (_) { Object.defineProperty(win.performance, 'now', { value: () => now * 1000 }); }
  let rafs = [];
  let rafId = 0;
  win.requestAnimationFrame = (fn) => { rafs.push([++rafId, fn]); return rafId; };
  win.cancelAnimationFrame = (id) => { rafs = rafs.filter((x) => x[0] !== id); };
  const timers = [];
  let timerId = 0;
  const later = (fn, ms, every) => { timers.push({ id: ++timerId, at: now + Math.max(0, Number(ms) || 0) / 1000, every: every ? Math.max(0.01, (Number(ms) || 0) / 1000) : 0, fn }); return timerId; };
  win.setTimeout = (fn, ms, ...a) => later(() => (typeof fn === 'function' ? fn(...a) : 0), ms, false);
  win.setInterval = (fn, ms, ...a) => later(() => fn(...a), ms, true);
  win.clearTimeout = win.clearInterval = (id) => { const i = timers.findIndex((x) => x.id === id); if (i >= 0) timers.splice(i, 1); };

  // ===== Nhịp chuyển động =====
  const POW = { power1: 2, quad: 2, power2: 3, cubic: 3, power3: 4, quart: 4, power4: 5, quint: 5, strong: 5 };
  const base = {
    sine: (p) => 1 - Math.cos((p * Math.PI) / 2),
    expo: (p) => (p <= 0 ? 0 : 2 ** (10 * (p - 1)) * p + p ** 6 * (1 - p)),
    circ: (p) => 1 - Math.sqrt(1 - Math.min(1, p * p)),
    back: (p, a = 1.70158) => p * p * ((a + 1) * p - a),
    elastic: (p, amp = 1, per = 0.3) => { if (p <= 0 || p >= 1) return p <= 0 ? 0 : 1; const a = Math.max(1, amp); const s = (per / (2 * Math.PI)) * Math.asin(1 / a); return -(a * 2 ** (10 * (p - 1)) * Math.sin(((p - 1 - s) * 2 * Math.PI) / per)); },
    bounce: (p) => { let x = 1 - p; const n = 7.5625; const d = 2.75; let v; if (x < 1 / d) v = n * x * x; else if (x < 2 / d) { x -= 1.5 / d; v = n * x * x + 0.75; } else if (x < 2.5 / d) { x -= 2.25 / d; v = n * x * x + 0.9375; } else { x -= 2.625 / d; v = n * x * x + 0.984375; } return 1 - v; }
  };
  const easeCache = new Map();
  function easeOf(spec) {
    if (typeof spec === 'function') return spec;
    const s = String(spec === undefined || spec === null ? 'power1.out' : spec).trim();
    if (easeCache.has(s)) return easeCache.get(s);
    const m = /^([a-z]+\d?)(?:\.([a-z]+))?(?:\(([^)]*)\))?$/i.exec(s);
    let fn = (p) => p;
    if (m && !/^(none|linear)$/i.test(m[1])) {
      const name = m[1].toLowerCase();
      const args = (m[3] || '').split(',').map((x) => parseFloat(x)).filter((x) => !Number.isNaN(x));
      if (name === 'steps') { const n = Math.max(1, args[0] || 1); fn = (p) => (p >= 1 ? 1 : Math.floor(p * n) / n); } else if (name === 'spring') { const k = args[0] || 6; const w = args[1] || 14; fn = (p) => (p >= 1 ? 1 : 1 - Math.exp(-k * p) * Math.cos(w * p)); } else {
        const into = POW[name] ? (p) => p ** POW[name] : (base[name] ? (p) => base[name](p, ...args) : (p) => p * p);
        const dir = (m[2] || 'out').toLowerCase();
        fn = dir === 'in' ? into : dir === 'inout' ? (p) => (p < 0.5 ? into(p * 2) / 2 : 1 - into((1 - p) * 2) / 2) : (p) => 1 - into(1 - p);
      }
    }
    easeCache.set(s, fn);
    return fn;
  }

  // ===== Giá trị =====
  const probe = doc.createElement('canvas').getContext('2d');
  const toRgba = (c) => { probe.fillStyle = '#010203'; probe.fillStyle = c; const v = probe.fillStyle; if (v[0] === '#') return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)).concat(1); return (v.match(/[\d.]+/g) || [0, 0, 0, 1]).map(Number); };
  const COLOR = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)|\b(?:transparent|white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|cyan|magenta|gold|silver|navy|teal|lime|coral|crimson|tomato)\b/gi;
  const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
  const complexCache = new Map();
  function split(v) {
    if (complexCache.has(v)) return complexCache.get(v);
    const s = String(v).replace(COLOR, (c) => `rgba(${toRgba(c).join(',')})`);
    const nums = (s.match(NUM) || []).map(Number);
    const out = { nums, parts: s.split(NUM) };
    if (complexCache.size > 4000) complexCache.clear();
    complexCache.set(v, out);
    return out;
  }
  const ONES = /(brightness|contrast|saturate|opacity|scale\w*)\(\s*[-+.\d]+/gi;
  const zeroOf = (v) => String(v).replace(COLOR, 'rgba(0,0,0,0)').replace(ONES, (m) => m.replace(/[-+.\d]+$/, '1')).replace(/\((?!\s*1\b)([^()]*)\)/g, (m, x) => (/^\s*0,0,0,0/.test(x) ? m : `(${x.replace(NUM, '0')})`));
  function mix(a, b, p) {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * p;
    let [x, y] = [split(a), split(b)];
    if (x.nums.length !== y.nums.length) {
      if (/^(none|auto|normal|)$/.test(String(a).trim())) x = split(zeroOf(b));
      else if (/^(none|auto|normal|)$/.test(String(b).trim())) y = split(zeroOf(a));
      if (x.nums.length !== y.nums.length) return p < 0.5 ? a : b;
    }
    if (p <= 0) return a;
    if (p >= 1) return b;
    const t = y.parts;
    let out = t[0];
    for (let i = 0; i < y.nums.length; i++) { const v = x.nums[i] + (y.nums[i] - x.nums[i]) * p; const byte = /rgba\($|rgba\([^)]*,$/.test(out.slice(-24)) && (out.slice(out.lastIndexOf('rgba(')).match(/,/g) || []).length < 3; out += (byte ? Math.round(v) : Math.round(v * 10000) / 10000) + t[i + 1]; }
    return out;
  }

  const TR = { x: 0, y: 0, z: 0, xPercent: 0, yPercent: 0, scaleX: 1, scaleY: 1, rotation: 0, rotationX: 0, rotationY: 0, skewX: 0, skewY: 0, transformPerspective: 0 };
  const ALIAS = { rotate: 'rotation', rotateZ: 'rotation', rotationZ: 'rotation', rotateX: 'rotationX', rotateY: 'rotationY', translateX: 'x', translateY: 'y', translateZ: 'z', alpha: 'opacity', perspective: 'perspective' };
  const UNITLESS = new Set(['opacity', 'zIndex', 'fontWeight', 'lineHeight', 'flexGrow', 'flexShrink', 'order', 'strokeOpacity', 'fillOpacity', 'scale']);
  const SKIP = new Set(['duration', 'delay', 'ease', 'stagger', 'repeat', 'yoyo', 'repeatDelay', 'onUpdate', 'onStart', 'onComplete', 'onUpdateParams', 'onStartParams', 'onCompleteParams', 'overwrite', 'immediateRender', 'id', 'paused', 'defaults', 'snap', 'keyframes', 'force3D', 'lazy', 'smoothOrigin', 'svgOrigin', 'data', 'callbackScope', 'startAt', 'yoyoEase', 'repeatRefresh', 'scrollTrigger', 'modifiers', 'runBackwards', 'inherit', 'willChange']);
  const isEl = (x) => x && x.nodeType === 1;
  const store = new Map();
  const NS = 'http://www.w3.org/2000/svg';
  function home(el) {
    let h = store.get(el);
    if (h) return h;
    h = { tr: null, init: new Map(), tracks: new Map(), order: [] };
    store.set(el, h);
    return h;
  }
  // Tách ma trận CSS đang có thành từng phần để không làm mất vị trí ban đầu
  function transformOf(el, h) {
    if (h.tr) return h.tr;
    h.tr = { ...TR };
    const m = win.getComputedStyle(el).transform;
    const v = m && m !== 'none' ? (m.match(NUM) || []).map(Number).slice(m.startsWith('matrix3d') ? 1 : 0) : null;
    if (v && !m.startsWith('matrix3d')) {
      const [a, b, c, d, e, f] = v;
      const sx = Math.hypot(a, b) || 1;
      Object.assign(h.tr, { x: e, y: f, rotation: (Math.atan2(b, a) * 180) / Math.PI, scaleX: sx, scaleY: (a * d - b * c) / sx });
    } else if (v) h.pre = `${m} `;
    return h.tr;
  }
  const len = (v) => (typeof v === 'number' ? `${v}px` : v);
  const deg = (v) => (typeof v === 'number' ? `${v}deg` : v);
  function writeTransform(el, t, h) {
    const s = [];
    if (h.pre) s.push(h.pre);
    if (t.transformPerspective) s.push(`perspective(${len(t.transformPerspective)})`);
    if (t.xPercent || t.yPercent) s.push(`translate(${t.xPercent}%,${t.yPercent}%)`);
    if (t.x || t.y || t.z) s.push(`translate3d(${len(t.x)},${len(t.y)},${len(t.z)})`);
    if (t.rotation) s.push(`rotate(${deg(t.rotation)})`);
    if (t.rotationY) s.push(`rotateY(${deg(t.rotationY)})`);
    if (t.rotationX) s.push(`rotateX(${deg(t.rotationX)})`);
    if (t.skewX || t.skewY) s.push(`skew(${deg(t.skewX)},${deg(t.skewY)})`);
    if (t.scaleX !== 1 || t.scaleY !== 1) s.push(`scale(${t.scaleX},${t.scaleY})`);
    el.style.transform = s.join(' ') || 'none';
  }
  const cssName = (k) => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
  function readCss(el, k) {
    const cs = win.getComputedStyle(el);
    const v = k.startsWith('--') ? cs.getPropertyValue(k).trim() : cs[k];
    return v === undefined ? '' : v;
  }
  // Đổi % hay em sang px bằng cách đo thật
  function measure(el, k, v) {
    if (typeof v === 'number' || !/[a-z%]/i.test(v) || /^[-+.\d]+px$/.test(v) || k.startsWith('--') || !/^(width|height|left|top|right|bottom|margin|padding|fontSize|letterSpacing|maxWidth|maxHeight|minWidth|minHeight|gap|borderRadius)/.test(k)) return v;
    const keep = el.style.getPropertyValue(cssName(k));
    el.style.setProperty(cssName(k), v);
    const px = readCss(el, k);
    if (keep) el.style.setProperty(cssName(k), keep); else el.style.removeProperty(cssName(k));
    return /px/.test(px) ? px : v;
  }
  const lengthOf = (el) => { try { return el.getTotalLength(); } catch (_) { return 0; } };

  function initial(el, k) {
    if (!isEl(el)) return Number.isFinite(Number(el[k])) ? Number(el[k]) : (el[k] ?? 0);
    const h = home(el);
    if (k in TR) return transformOf(el, h)[k];
    if (h.init.has(k)) return h.init.get(k);
    let v;
    if (k === 'autoAlpha' || k === 'opacity') v = Number(readCss(el, 'opacity'));
    else if (k.startsWith('attr:')) { v = el.getAttribute(k.slice(5)) || '0'; if (/^[-+.\d]+$/.test(v)) v = Number(v); } else if (k === 'textContent' || k === 'innerText') { const t = el.textContent; const m = /[-+]?[\d.,]*\d/.exec(t); v = m ? Number(m[0].replace(/,/g, '')) || 0 : 0; } else if (k === 'text') v = el.textContent;
    else if (k === 'drawSVG') v = '0% 100%';
    else if (k === 'motionPath') v = 0;
    else v = readCss(el, k);
    if (UNITLESS.has(k) && v !== '' && Number.isFinite(Number(v))) v = Number(v);
    h.init.set(k, v);
    return v;
  }
  function apply(el, k, v, h, seg) {
    if (!isEl(el)) { el[k] = v; return; }
    if (k in TR) { h.live[k] = v; h.dirty = true; return; }
    if (k === 'autoAlpha') { el.style.opacity = v; el.style.visibility = v <= 0.0001 ? 'hidden' : 'inherit'; return; }
    if (k.startsWith('attr:')) { el.setAttribute(k.slice(5), v); return; }
    if (k === 'textContent' || k === 'innerText') {
      if (typeof v === 'string') { el.textContent = v; return; }
      const step = seg.snap;
      const n = step ? Math.round(v / step) * step : v;
      el.textContent = seg.fmt ? seg.fmt(n) : (step && step < 1 ? n.toFixed(String(step).split('.')[1].length) : String(step ? Math.round(n) : Math.round(n * 100) / 100));
      return;
    }
    if (k === 'drawSVG') {
      const L = lengthOf(el);
      const [a, b] = String(v).split(/\s+/).map((x) => (/%/.test(x) ? (parseFloat(x) / 100) * L : parseFloat(x)));
      const [from, to] = b === undefined ? [0, a] : [Math.min(a, b), Math.max(a, b)];
      el.style.strokeDasharray = `${Math.max(0, to - from)} ${L + 10}`;
      el.style.strokeDashoffset = -from;
      el.style.visibility = to - from < 0.05 ? 'hidden' : '';
      return;
    }
    if (k === 'motionPath') {
      const mp = seg.path;
      const L = lengthOf(mp.el);
      const at = mp.el.getPointAtLength(L * Math.max(0, Math.min(1, v)));
      const o = mp.zero;
      h.live.x = at.x - o.x + mp.dx; h.live.y = at.y - o.y + mp.dy;
      if (mp.turn !== undefined) { const q = mp.el.getPointAtLength(Math.min(L, L * v + 1)); const q0 = mp.el.getPointAtLength(Math.max(0, L * v - 1)); h.live.rotation = (Math.atan2(q.y - q0.y, q.x - q0.x) * 180) / Math.PI + mp.turn; }
      h.dirty = true;
      return;
    }
    if (k === 'text') return;
    const out = typeof v === 'number' && !UNITLESS.has(k) && !k.startsWith('--') && !(el.namespaceURI === NS && /^(stroke|fill)/.test(k)) ? `${v}px` : v;
    el.style.setProperty(cssName(k), String(out));
  }

  // ===== Dòng thời gian =====
  const toArray = (t, scope) => {
    if (!t) return [];
    if (typeof t === 'string') { try { const r = [...(isEl(scope) ? scope : doc).querySelectorAll(t)]; if (!r.length && !cfg.raw) note(`Không có phần tử nào khớp "${t}"`); return r; } catch (_) { note(`Bộ chọn sai "${t}"`); return []; } }
    if (Array.isArray(t)) return t.flatMap((x) => toArray(x, scope));
    if (t.nodeType || !(typeof t.length === 'number' && typeof t !== 'function')) return [t];
    return [...t];
  };
  const roots = [];
  const REL = /^([+-])=(.+)$/;
  function staggerOf(st, n) {
    if (!st) return () => 0;
    if (typeof st === 'function') return st;
    const o = typeof st === 'object' ? st : { each: Number(st) };
    const from = o.from === undefined ? 'start' : o.from;
    const order = Array.from({ length: n }, (_, i) => (from === 'end' ? n - 1 - i : from === 'center' ? Math.abs(i - (n - 1) / 2) : from === 'edges' ? (n - 1) / 2 - Math.abs(i - (n - 1) / 2) : typeof from === 'number' ? Math.abs(i - from) : i));
    if (from === 'random') { const r = seeded(11 + n); order.sort(() => r() - 0.5); }
    const lo = Math.min(...order);
    const hi = Math.max(...order) - lo || 1;
    const all = o.amount !== undefined ? Number(o.amount) : (Number(o.each) || 0) * (o.amount === undefined && (from === 'center' || from === 'edges') ? hi : n - 1);
    const e = easeOf(o.ease || 'none');
    return (i) => e((order[i] - lo) / hi) * all;
  }
  class Tween {
    constructor(kind, targets, vars, from) {
      this.kind = kind; this.targets = toArray(targets); this.vars = vars || {}; this.from = from;
    }
    // Thời lượng một lượt, tính cả so le và lặp
    get secs() {
      const v = this.vars;
      if (this.kind === 'set') return 0;
      const d = v.keyframes && v.duration === undefined ? [].concat(v.keyframes).reduce((s, k) => s + (k.duration ?? 0.5) + (k.delay || 0), 0) : Number(v.duration ?? 0.5);
      const st = staggerOf(v.stagger, this.targets.length);
      const rep = v.repeat > 0 ? v.repeat : 0;
      return d * (rep + 1) + (v.repeatDelay || 0) * rep + Math.max(0, ...this.targets.map((_, i) => st(i, this.targets[i], this.targets)));
    }
  }
  class Timeline {
    constructor(vars = {}) { this.vars = vars; this.items = []; this.labels = {}; this.last = { start: 0, end: 0 }; this.end = 0; this.rate = 1; }
    at(pos) {
      if (pos === undefined || pos === null) return this.end;
      if (typeof pos === 'number') return Math.max(0, pos);
      const s = String(pos).trim();
      let m = /^([<>])\s*([+-]?=?[-+.\d]*)$/.exec(s);
      if (m) return Math.max(0, (m[1] === '<' ? this.last.start : this.last.end) + (Number(m[2].replace('=', '')) || 0));
      m = REL.exec(s);
      if (m) return Math.max(0, this.end + (m[1] === '-' ? -1 : 1) * Number(m[2]));
      m = /^([^+-=]+?)\s*(?:([+-])=(.+))?$/.exec(s);
      if (m && this.labels[m[1]] !== undefined) return Math.max(0, this.labels[m[1]] + (m[2] ? (m[2] === '-' ? -1 : 1) * Number(m[3]) : 0));
      if (Number.isFinite(Number(s))) return Number(s);
      this.labels[m ? m[1] : s] = this.end;
      return this.end;
    }
    put(item, pos, secs, delay = 0) {
      const start = this.at(pos) + (Number(delay) || 0);
      this.items.push({ ...item, start });
      this.last = { start, end: start + secs };
      this.end = Math.max(this.end, start + secs);
      return this;
    }
    tween(kind, targets, vars, from, pos) {
      const v = { ...(this.vars.defaults || {}), ...vars };
      const t = new Tween(kind, targets, v, from);
      return this.put({ tween: t }, pos, t.secs, v.delay);
    }
    to(t, v, pos) { return this.tween('to', t, v, null, pos); }
    from(t, v, pos) { return this.tween('from', t, v, null, pos); }
    fromTo(t, a, b, pos) { return this.tween('fromTo', t, b, a, pos); }
    set(t, v, pos) { return this.tween('set', t, v, null, pos); }
    staggerTo(t, d, v, st, pos) { return this.to(t, { ...v, duration: d, stagger: st }, pos); }
    staggerFrom(t, d, v, st, pos) { return this.from(t, { ...v, duration: d, stagger: st }, pos); }
    add(x, pos) {
      if (x instanceof Timeline) { const i = roots.indexOf(x); if (i >= 0) roots.splice(i, 1); return this.put({ child: x }, pos, x.duration()); }
      if (x instanceof Single) { const i = roots.indexOf(x.tl); if (i >= 0) roots.splice(i, 1); return this.put({ child: x.tl }, pos, x.tl.duration()); }
      if (typeof x === 'string') return this.addLabel(x, pos);
      if (typeof x === 'function') return this.call(x, [], pos);
      if (Array.isArray(x)) { const p = this.at(pos); x.forEach((y) => this.add(y, p)); return this; }
      return this;
    }
    clear() { this.items = []; this.labels = {}; this.last = { start: 0, end: 0 }; this.end = 0; return this; }
    addLabel(name, pos) { this.labels[name] = this.at(pos); return this; }
    addPause() { return this; }
    call(fn, args, pos) { return this.put({ call: () => fn(...(args || [])) }, pos, 0); }
    duration(v) { if (v === undefined) { const r = this.vars.repeat > 0 ? this.vars.repeat : 0; return (this.end * (r + 1) + (this.vars.repeatDelay || 0) * r) / this.rate; } this.rate = this.end / Math.max(0.001, v) || 1; return this; }
    totalDuration(v) { return this.duration(v); }
    timeScale(v) { if (v === undefined) return this.rate; this.rate = Number(v) || 1; return this; }
    seek(t) { if (Number.isFinite(t)) CANH.seek(t); return this; }
    time(t) { if (t === undefined) return now; return this.seek(t); }
    totalTime(t) { return this.time(t); }
    progress(p) { if (p === undefined) return now / (this.duration() || 1); return this.seek(p * this.duration()); }
    play() { return this; } pause() { return this; } resume() { return this; } restart() { return this; } reverse() { return this; } kill() { const i = roots.indexOf(this); if (i >= 0) roots.splice(i, 1); return this; } invalidate() { return this; } eventCallback() { return this; } then(fn) { if (fn) fn(); return this; } paused() { return this; } repeat(n) { this.vars.repeat = n; return this; } yoyo(y) { this.vars.yoyo = y; return this; } delay(d) { this.vars.delay = d; return this; } getChildren() { return []; }
  }
  // gsap.to(...) đứng riêng: một dòng thời gian chỉ có một chuyển động
  class Single { constructor(tl) { this.tl = tl; } }
  for (const k of ['play', 'pause', 'resume', 'restart', 'reverse', 'kill', 'seek', 'progress', 'duration', 'timeScale', 'eventCallback', 'time', 'then', 'repeat', 'yoyo', 'delay', 'invalidate']) Single.prototype[k] = function (...a) { const r = this.tl[k](...a); return r === this.tl ? this : r; };
  // gsap.set đứng riêng có hiệu lực ngay, kể cả khi gọi trong onUpdate
  function setNow(t, vars) {
    toArray(t).forEach((el, i, all) => {
      if (!el) return;
      const h = home(el);
      const on = isEl(el);
      if (on && vars.transformOrigin) el.style.transformOrigin = vars.transformOrigin;
      let move = false;
      for (const [k, v0] of Object.entries(propsOf(vars))) {
        const c = h.live && h.live[k] !== undefined ? h.live[k] : initial(el, k);
        const v = clean(el, k, typeof v0 === 'function' ? v0(i, el, all) : v0, c);
        if (on && k in TR) {
          if (built && h.tracks.has(k)) h.live = { ...h.live, [k]: v }; else { transformOf(el, h)[k] = v; if (h.live) h.live[k] = v; }
          move = true;
        } else {
          if (!built || !h.tracks.has(k)) h.init.set(k, v);
          if (on && (k === 'textContent' || k === 'innerText')) el.textContent = v; else apply(el, k, v, h, { snap: 0 });
        }
      }
      if (move) writeTransform(el, { ...TR, ...h.tr, ...(built ? h.live : null) }, h);
    });
    return new Single(new Timeline());
  }
  const alone = (kind, t, v, from) => { const tl = new Timeline(); tl.tween(kind, t, v, from); roots.push(tl); return new Single(tl); };

  // Trải phẳng mọi dòng thời gian thành danh sách đoạn theo giây tuyệt đối
  const calls = [];
  const updates = [];
  const segsOf = [];
  function flatten(tl, off, rate, depth = 0) {
    if (depth > 12) return;
    const r = rate * tl.rate;
    const one = tl.end + (tl.vars.repeatDelay || 0);
    const rep = tl.vars.repeat === -1 ? Math.min(400, Math.ceil(cfg.secs / Math.max(0.05, one / r))) : (tl.vars.repeat || 0);
    for (let k = 0; k <= rep; k++) {
      const flip = tl.vars.yoyo && k % 2 === 1;
      for (const it of tl.items) {
        const len2 = it.tween ? it.tween.secs : it.child ? it.child.duration() : 0;
        const local = flip ? tl.end - it.start - len2 : it.start;
        const at = off + (k * one + local) / r;
        if (at > cfg.secs + 30) continue;
        if (it.child) flatten(it.child, at + (it.child.vars.delay || 0) / r, r, depth + 1);
        else if (it.call) calls.push({ at, fn: it.call, done: false });
        else spread(it.tween, at, r, flip);
      }
    }
    if (typeof tl.vars.onUpdate === 'function') updates.push({ from: off, fn: () => tl.vars.onUpdate.apply(tl, tl.vars.onUpdateParams || []) });
    if (typeof tl.vars.onComplete === 'function') calls.push({ at: off + tl.duration() / rate, fn: tl.vars.onComplete, done: false });
  }
  function spread(tw, at, r, flip) {
    const v = tw.vars;
    const n = tw.targets.length;
    const st = staggerOf(v.stagger, n);
    const d = (tw.kind === 'set' ? 0 : Number(v.duration ?? 0.5)) / r;
    const e = easeOf(v.ease);
    tw.targets.forEach((el, i) => {
      const t0 = at + Number(st(i, el, tw.targets) || 0) / r;
      const get = (x) => (typeof x === 'function' ? x(i, el, tw.targets) : x);
      if (v.keyframes) {
        let q = t0;
        const list = Array.isArray(v.keyframes) ? v.keyframes : Object.entries(v.keyframes).filter(([k]) => /%$/.test(k)).map(([k, x]) => ({ ...x, _p: parseFloat(k) / 100 })).sort((a, b) => a._p - b._p);
        const given = v.duration !== undefined;
        let prev = 0;
        list.forEach((k) => {
          const kd = k._p !== undefined ? (k._p - prev) * d : (given ? d / list.length : Number(k.duration ?? 0.5) / r);
          prev = k._p ?? prev;
          const { _p, duration, ease, delay, ...props } = k;
          segsOf.push({ el, start: q + (Number(delay) || 0) / r, d: kd, e: easeOf(ease || v.ease || 'none'), to: props, kind: 'to', get });
          q += kd + (Number(delay) || 0) / r;
        });
        return;
      }
      const rep = v.repeat === -1 ? Math.ceil((cfg.secs - t0) / Math.max(0.02, d + (v.repeatDelay || 0) / r)) : Number(v.repeat) || 0;
      segsOf.push({ el, start: t0, d, e, to: v, from: tw.from, kind: tw.kind, get, rep: Math.max(0, rep), gap: (v.repeatDelay || 0) / r, yoyo: v.yoyo, snap: v.snap, flip });
    });
    const last = at + (tw.kind === 'set' ? 0 : tw.secs / r);
    if (typeof v.onStart === 'function') calls.push({ at, fn: () => v.onStart(...(v.onStartParams || [])), done: false });
    if (typeof v.onUpdate === 'function') updates.push({ from: at, fn: () => { const p = Math.max(0, Math.min(1, (now - at) / Math.max(1e-6, last - at))); const me = { progress: () => p, totalProgress: () => p, time: () => p * (last - at), duration: () => last - at, targets: () => tw.targets, ratio: easeOf(v.ease)(p), vars: v }; v.onUpdate.apply(me, v.onUpdateParams || []); } });
    if (typeof v.onComplete === 'function') calls.push({ at: last, fn: () => v.onComplete(...(v.onCompleteParams || [])), done: false });
  }
  const propsOf = (vars) => {
    const out = {};
    for (const [k0, v] of Object.entries(vars || {})) {
      if (SKIP.has(k0) || k0 === 'transformOrigin') continue;
      const k = ALIAS[k0] || k0;
      if (k === 'attr' && v && typeof v === 'object') { for (const [a, b] of Object.entries(v)) out[`attr:${a}`] = b; } else if (k === 'css' && v && typeof v === 'object') Object.assign(out, propsOf(v));
      else if (k === 'scale') { out.scaleX = v; out.scaleY = v; } else if (k === 'x' && typeof v === 'string' && /%$/.test(v)) out.xPercent = parseFloat(v);
      else if (k === 'y' && typeof v === 'string' && /%$/.test(v)) out.yPercent = parseFloat(v);
      else out[k] = v;
    }
    return out;
  };
  const clean = (el, k, v, cur) => {
    if (typeof v === 'string') {
      const rel = REL.exec(v.trim());
      if (rel) { const c = parseFloat(cur) || 0; const n = c + (rel[1] === '-' ? -1 : 1) * parseFloat(rel[2]); return typeof cur === 'number' ? n : `${n}${(/[a-z%]+$/i.exec(String(cur)) || [''])[0]}`; }
      const rnd = /^random\((.+)\)$/.exec(v.trim());
      if (rnd) { const p = rnd[1].replace(/[[\]]/g, '').split(',').map((x) => x.trim()); if (p.length === 2 && p.every((x) => Number.isFinite(Number(x)))) return Number(p[0]) + Math.random() * (p[1] - p[0]); v = p[Math.floor(Math.random() * p.length)]; }
      if (/^[-+]?[\d.]+(px|deg)?$/.test(v.trim()) && (k in TR || k === 'opacity' || k === 'autoAlpha' || k.startsWith('attr:'))) return parseFloat(v);
      if (isEl(el)) return measure(el, k, v);
    }
    if (typeof v === 'number' && isEl(el) && typeof cur === 'string' && !(k in TR) && !k.startsWith('attr:') && !k.startsWith('--') && k !== 'text') return /px$/.test(cur) || cur === 'auto' || cur === 'normal' ? `${v}px` : (UNITLESS.has(k) ? v : `${v}px`);
    return v;
  };
  let extra = null;
  function pathFor(el, mp, h) {
    const o = typeof mp === 'object' && !Array.isArray(mp) ? mp : { path: mp };
    let p = o.path;
    if (typeof p === 'string' && /^[#.]/.test(p.trim())) p = doc.querySelector(p);
    if (!isEl(p)) {
      const d = Array.isArray(p) ? p.map((q, i) => `${i ? 'L' : 'M'}${q.x},${q.y}`).join(' ') : String(p);
      if (!extra) { extra = doc.createElementNS(NS, 'svg'); extra.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden'; doc.body.append(extra); }
      p = doc.createElementNS(NS, 'path'); p.setAttribute('d', d); extra.append(p);
    }
    const t = transformOf(el, h);
    let zero = { x: 0, y: 0 };
    let [dx, dy] = [t.x, t.y];
    if (o.align) {
      // Đặt tâm vật đúng lên đường
      const L = lengthOf(p); const s = p.getPointAtLength(0); const m = p.getScreenCTM && p.getScreenCTM(); const r = el.getBoundingClientRect(); const org = o.alignOrigin || [0.5, 0.5];
      if (m && L) { zero = { x: s.x, y: s.y }; dx = t.x + (s.x * m.a + m.e) - (r.left + r.width * org[0]); dy = t.y + (s.y * m.d + m.f) - (r.top + r.height * org[1]); }
    }
    return { el: p, zero, dx, dy, turn: o.autoRotate ? (o.autoRotate === true ? 0 : Number(o.autoRotate) || 0) : undefined };
  }
  function build() {
    const tls = [...roots];
    const named = win.__timelines || {};
    for (const tl of tls) {
      const id = Object.keys(named).find((k) => named[k] === tl);
      let host = id && doc.querySelector(`[data-composition-id="${id}"]`);
      let off = 0;
      while (host) { off += Number(host.dataset.start) || 0; host = host.parentElement && host.parentElement.closest('[data-start]'); }
      flatten(tl, off + (tl.vars.delay || 0), 1);
    }
    segsOf.sort((a, b) => a.start - b.start);
    const cur = new Map(); // giá trị cuối cùng của từng thuộc tính theo thứ tự thời gian
    for (const s of segsOf) {
      if (!s.el) continue;
      const h = home(s.el);
      if (isEl(s.el)) { const org = s.to.transformOrigin || (s.from && s.from.transformOrigin); if (org) s.el.style.transformOrigin = org; }
      let c = cur.get(s.el);
      if (!c) cur.set(s.el, c = {});
      const to = propsOf(s.to);
      const from = s.from ? propsOf(s.from) : null;
      const keys = new Set([...Object.keys(to), ...(from ? Object.keys(from) : [])]);
      for (const k of keys) {
        if (c[k] === undefined) c[k] = initial(s.el, k);
        const seg = { start: s.start, d: s.d, e: s.e, rep: s.rep || 0, gap: s.gap || 0, yoyo: s.yoyo, early: s.kind === 'from' || s.kind === 'fromTo' };
        if (k === 'motionPath') { seg.path = pathFor(s.el, s.get(to[k]), h); const mp = to[k]; const [a, b] = [mp && mp.start !== undefined ? mp.start : 0, mp && mp.end !== undefined ? mp.end : 1]; [seg.a, seg.b] = s.kind === 'from' ? [b, a] : [a, b]; c[k] = seg.b; } else if (k === 'text') {
          const t = s.get(to[k]); seg.text = String(t && typeof t === 'object' ? t.value : t); seg.prev = c[k]; seg.a = 0; seg.b = 1; c[k] = seg.text;
        } else {
          const here = c[k];
          const goal = to[k] === undefined ? here : clean(s.el, k, s.get(to[k]), here);
          if (s.kind === 'from') { seg.a = goal; seg.b = here; } else if (from) { seg.a = from[k] === undefined ? here : clean(s.el, k, s.get(from[k]), here); seg.b = goal; } else { seg.a = here; seg.b = goal; }
          if ((k === 'textContent' || k === 'innerText') && isEl(s.el) && s.kind === 'set') { seg.raw = s.el.textContent; seg.b = String(s.get(to[k])); } else if ((k === 'textContent' || k === 'innerText') && isEl(s.el)) { seg.a = Number(seg.a) || 0; seg.b = Number(String(seg.b).replace(/,/g, '')) || 0; const sn = s.snap; seg.snap = sn && typeof sn === 'object' ? Number(sn[k]) || 1 : Number(sn) || 0; }
          c[k] = seg.b;
        }
        if (s.flip) [seg.a, seg.b] = [seg.b, seg.a];
        let list = h.tracks.get(k);
        if (!list) h.tracks.set(k, list = []);
        list.push(seg);
      }
    }
    for (const h of store.values()) for (const l of h.tracks.values()) l.sort((a, b) => a.start - b.start);
    calls.sort((a, b) => a.at - b.at);
  }
  function valueAt(list, k, el, t) {
    let s = null;
    for (const x of list) { if (x.start <= t + 1e-6) s = x; else break; }
    if (!s) { const f = list[0]; if (f.raw !== undefined) return { v: f.raw, s: f }; return { v: f.early || k === 'text' ? (k === 'text' ? null : f.a) : initial(el, k), s: f }; }
    if (s.d <= 0) return { v: s.b, s, p: 1 };
    const one = s.d + s.gap;
    const q = Math.min(s.rep, Math.floor((t - s.start) / one + 1e-6));
    let p = Math.max(0, Math.min(1, (t - s.start - q * one) / s.d));
    if (s.yoyo && q % 2 === 1) p = 1 - p;
    const ep = p >= 1 ? 1 : (p <= 0 ? 0 : s.e(p));
    return { v: k === 'text' ? null : (typeof s.a === 'number' && typeof s.b === 'number' ? s.a + (s.b - s.a) * ep : mix(s.a, s.b, ep)), s, p: ep };
  }
  const frames = [];
  let built = false;
  let clips = [];
  let lastT = -1;
  function render(t) {
    now = t;
    for (let guard = 0; guard < 500; guard++) {
      const i = timers.findIndex((x) => x.at <= t + 1e-6);
      if (i < 0) break;
      const x = timers[i];
      if (x.every) x.at += x.every; else timers.splice(i, 1);
      try { x.fn(); } catch (err) { note(err); }
    }
    for (const x of clips) { const on = t >= x.from - 1e-6 && t < x.to - 1e-6; if (x.on !== on) { x.on = on; x.el.style.visibility = on ? '' : 'hidden'; } }
    for (const [el, h] of store) {
      if (!h.tracks.size) continue;
      h.live = isEl(el) && h.tr ? { ...h.tr } : {};
      h.dirty = false;
      for (const [k, list] of h.tracks) {
        const { v, s, p } = valueAt(list, k, el, t);
        if (k === 'text') { const full = [...s.text]; el.textContent = p === undefined ? '' : (full.slice(0, Math.round(full.length * p)).join('')); continue; }
        apply(el, k, v, h, s);
      }
      if (h.dirty) writeTransform(el, { ...TR, ...h.tr, ...h.live }, h);
    }
    for (const c of calls) { if (!c.done && c.at <= t + 1e-6) { c.done = true; try { c.fn(); } catch (err) { note(err); } } }
    for (const u of updates) if (t >= u.from - 1e-6) { try { u.fn(); } catch (err) { note(err); } }
    for (const a of doc.getAnimations ? doc.getAnimations() : []) { try { a.pause(); a.currentTime = t * 1000; } catch (_) { /* hoạt ảnh vô hạn */ } }
    const q = rafs; rafs = [];
    for (const [, fn] of q) { try { fn(t * 1000); } catch (err) { note(err); } }
    // Cảnh three.js kiểu HyperFrames tự vẽ khi nghe hf-seek
    win.__hfThreeTime = t;
    try { win.dispatchEvent(new CustomEvent('hf-seek', { detail: { time: t } })); } catch (err) { note(err); }
    for (const fn of frames) { try { fn(t, Math.min(1, t / cfg.secs)); } catch (err) { note(err); } }
    lastT = t;
  }

  // ===== Tiện ích cho người viết cảnh =====
  function splitText(target, type = 'words,chars') {
    const out = { chars: [], words: [], lines: [] };
    const span = (cls) => { const s = doc.createElement('span'); s.className = cls; s.style.display = 'inline-block'; s.style.willChange = 'transform'; return s; };
    const wantC = /char/.test(type);
    toArray(target).forEach((el) => {
      const walk = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = doc.createDocumentFragment();
            n.nodeValue.normalize('NFC').split(/(\s+)/).forEach((w) => {
              if (!w) return;
              if (/^\s+$/.test(w)) { frag.append(doc.createTextNode(w)); return; }
              const ws = span('tu');
              if (wantC) [...w].forEach((ch) => { const c = span('chu'); c.textContent = ch; ws.append(c); out.chars.push(c); }); else ws.textContent = w;
              ws.style.whiteSpace = 'nowrap';
              frag.append(ws); out.words.push(ws);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
        });
      };
      walk(el);
    });
    if (/line/.test(type)) { let top = null; let cur = null; out.words.forEach((w) => { const y = w.offsetTop; if (top === null || Math.abs(y - top) > w.offsetHeight * 0.5) { cur = []; out.lines.push(cur); top = y; } cur.push(w); }); }
    out.revert = () => {};
    return out;
  }
  const utils = {
    toArray: (t) => toArray(t),
    selector: (scope) => (q) => toArray(q, isEl(scope) ? scope : doc),
    random: (a, b, step) => { if (Array.isArray(a)) return a[Math.floor(Math.random() * a.length)]; const v = a + Math.random() * (b - a); return typeof step === 'number' ? Math.round(v / step) * step : v; },
    clamp: (a, b, v) => (v === undefined ? (x) => Math.max(a, Math.min(b, x)) : Math.max(a, Math.min(b, v))),
    mapRange: (a, b, c, d, v) => (v === undefined ? (x) => c + ((x - a) / (b - a)) * (d - c) : c + ((v - a) / (b - a)) * (d - c)),
    interpolate: (a, b, p) => (p === undefined ? (x) => mix(a, b, x) : mix(a, b, p)),
    normalize: (a, b, v) => (v - a) / (b - a),
    wrap: (a, b, v) => { if (Array.isArray(a)) return b === undefined ? (i) => a[((i % a.length) + a.length) % a.length] : a[((b % a.length) + a.length) % a.length]; const f = (x) => ((((x - a) % (b - a)) + (b - a)) % (b - a)) + a; return v === undefined ? f : f(v); },
    snap: (s, v) => { const f = (x) => (Array.isArray(s) ? s.reduce((q, y) => (Math.abs(y - x) < Math.abs(q - x) ? y : q)) : Math.round(x / s) * s); return v === undefined ? f : f(v); },
    shuffle: (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    distribute: (o) => staggerOf(o, 10), pipe: (...f) => (x) => f.reduce((v, g) => g(v), x), unitize: (f, u) => (x) => f(x) + u, getUnit: (v) => (/[a-z%]+$/i.exec(String(v)) || [''])[0], splitColor: (c) => toRgba(c)
  };
  const gsap = {
    timeline: (v) => { const tl = new Timeline(v || {}); roots.push(tl); return tl; },
    to: (t, v) => alone('to', t, v), from: (t, v) => alone('from', t, v), fromTo: (t, a, b) => alone('fromTo', t, b, a), set: (t, v = {}) => (v.delay || v.motionPath || v.text !== undefined || v.stagger || v.keyframes ? alone('set', t, v) : setNow(t, v)),
    delayedCall: (d, fn, a) => { const tl = new Timeline(); tl.call(fn, a, d); roots.push(tl); return new Single(tl); },
    registerPlugin() {}, config() {}, defaults() {}, registerEase(n, f) { easeCache.set(n, f); }, parseEase: easeOf, utils, ticker: { add: (fn) => frames.push((t) => fn(t, 1 / cfg.fps, 0)), remove() {}, fps() {}, lagSmoothing() {} },
    getProperty: (el, k) => { const e = toArray(el)[0]; const kk = ALIAS[k] || k; const h = store.get(e); return h && h.live && h.live[kk] !== undefined ? h.live[kk] : (parseFloat(initial(e, kk)) || initial(e, kk)); },
    quickTo: (el, k) => (v) => { setNow(el, { [k]: v }); }, getTweensOf: () => [], quickSetter: (el, k) => gsap.quickTo(el, k),
    context: (fn) => { if (fn) fn(); return { revert() {}, add(f) { f(); } }; }, matchMedia: () => ({ add: (_q, fn) => fn({ conditions: {} }), revert() {} }), killTweensOf() {}, globalTimeline: { timeScale() {}, pause() {} }, version: 'FrameLab'
  };
  win.gsap = gsap;
  win.SplitText = class { constructor(t, o = {}) { Object.assign(this, splitText(t, o.type || 'words,chars,lines')); } static create(t, o) { return new win.SplitText(t, o); } };
  for (const p of ['ScrollTrigger', 'MotionPathPlugin', 'DrawSVGPlugin', 'TextPlugin', 'CustomEase', 'ScrambleTextPlugin', 'MorphSVGPlugin', 'Flip', 'EasePack']) if (!win[p]) win[p] = { create: () => ({}), register() {} };

  // ===== Soi cảnh: tìm chữ tràn, đè nhau, quá nhỏ, ra ngoài khung =====
  const seen = (el) => { let e = el; let o = 1; while (e && e.nodeType === 1) { const c = win.getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= Number(c.opacity); e = e.parentElement; } return o; };
  const nameOf = (el) => (el.id ? `#${el.id}` : el.classList.length ? `.${[...el.classList].join('.')}` : el.tagName.toLowerCase());
  function textBoxes() {
    const out = [];
    const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const owners = new Map();
    while (w.nextNode()) {
      const n = w.currentNode;
      if (!n.nodeValue.trim()) continue;
      let el = n.parentElement;
      if (!el || /^(SCRIPT|STYLE|TITLE)$/.test(el.tagName)) continue;
      while (el.parentElement && /\b(tu|chu)\b/.test(el.className && el.className.baseVal === undefined ? el.className : '')) el = el.parentElement;
      const r = doc.createRange(); r.selectNodeContents(n);
      const raw = r.getBoundingClientRect();
      if (raw.width < 1 || raw.height < 1) continue;
      // Hộp chữ cao hơn nét chữ thật: thu lại để hai dòng sát nhau không bị báo đè
      const one = (r.getClientRects()[0] || raw).height;
      const ex = Math.max(0, Math.min(one * 0.22, (one - (parseFloat(win.getComputedStyle(n.parentElement).fontSize) || one)) / 2));
      const b = { left: raw.left, right: raw.right, top: raw.top + ex, bottom: raw.bottom - ex, width: raw.width, height: raw.height };
      const vis = seen(n.parentElement);
      if (vis < 0.35) continue;
      const o = owners.get(el);
      if (o) { o.x0 = Math.min(o.x0, b.left); o.y0 = Math.min(o.y0, b.top); o.x1 = Math.max(o.x1, b.right); o.y1 = Math.max(o.y1, b.bottom); o.text += n.nodeValue; } else owners.set(el, { el, x0: b.left, y0: b.top, x1: b.right, y1: b.bottom, text: n.nodeValue, vis, size: parseFloat(win.getComputedStyle(n.parentElement).fontSize) * (n.parentElement.getBoundingClientRect().height / (n.parentElement.offsetHeight || 1) || 1) });
    }
    owners.forEach((o) => { o.text = o.el.textContent.replace(/\s+/g, ' ').trim(); out.push(o); });
    return out;
  }
  function inspect() {
    const list = textBoxes();
    const issues = [];
    const add = (code, o, msg) => issues.push({ code, at: nameOf(o.el), text: o.text.slice(0, 60), msg });
    const pad = 2;
    const S = cfg.w / 1080;
    list.forEach((o) => {
      if (o.el.closest('[data-tran], [data-layout-allow-overflow]')) return;
      const out = Math.max(-o.x0, o.x1 - cfg.w, -o.y0, o.y1 - cfg.h);
      const inside = o.x1 > 0 && o.x0 < cfg.w && o.y1 > 0 && o.y0 < cfg.h;
      if (inside && out > pad + (o.x1 - o.x0) * 0.02) add('tran_khung', o, `Chữ ra ngoài khung ${Math.round(out)}px`);
      if (inside && o.size < 20 * Math.min(1, Math.max(0.6, S)) * (cfg.h > cfg.w ? 1.2 : 1)) add('chu_nho', o, `Chữ chỉ ${Math.round(o.size)}px, khó đọc trên điện thoại`);
      let p = o.el;
      while (p && p !== doc.body) { const c = win.getComputedStyle(p); if (/hidden|clip/.test(c.overflow + c.overflowX + c.overflowY)) { const r = p.getBoundingClientRect(); const cut = Math.max(r.left - o.x0, o.x1 - r.right, r.top - o.y0, o.y1 - r.bottom); if (cut > Math.max(6, o.size * 0.3) && r.width > 4 && r.height > 4 && o.x0 < r.right && o.x1 > r.left && o.y0 < r.bottom && o.y1 > r.top) { add('chu_bi_cat', o, `Chữ bị khung ${nameOf(p)} cắt ${Math.round(cut)}px`); break; } } p = p.parentElement; }
    });
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]];
      if (a.el.contains(b.el) || b.el.contains(a.el) || a.el.closest('[data-de]') || b.el.closest('[data-de]')) continue;
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (ox > 4 && oy > 4 && ox * oy > 0.18 * Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0))) add('chu_de_chu', a, `Đè lên "${b.text.slice(0, 40)}"`);
    }
    return { issues: issues.slice(0, 12), texts: list.length, errors };
  }
  function pick(x, y) {
    const all = doc.elementsFromPoint(x, y).filter((e) => e !== doc.body && e !== doc.documentElement && seen(e) > 0.05);
    let e = all[0];
    if (!e) return null;
    while (e.parentElement && e.parentElement !== doc.body && /\b(tu|chu)\b/.test(String(e.className))) e = e.parentElement;
    const r = e.getBoundingClientRect();
    return { at: nameOf(e), tag: e.tagName.toLowerCase(), text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120), html: e.outerHTML.replace(/\sstyle="[^"]*"/g, '').slice(0, 600), box: [r.left, r.top, r.width, r.height].map(Math.round) };
  }

  const CANH = {
    W: cfg.w, H: cfg.h, D: cfg.secs, fps: cfg.fps, images: cfg.images || {},
    frame(fn) { frames.push(fn); },
    split: splitText,
    rand: seeded,
    noise(x, seed = 0) { const i = Math.floor(x); const f = x - i; const r = (n) => seeded(n * 374761393 + seed * 668265263)() * 2 - 1; const u = f * f * (3 - 2 * f); return r(i) * (1 - u) + r(i + 1) * u; },
    ease: (name, p) => easeOf(name)(Math.max(0, Math.min(1, p))),
    prog: (t, a, b, e = 'power2.out') => easeOf(e)(Math.max(0, Math.min(1, (t - a) / (b - a || 1)))),
    count(el, a, b, o = {}) { const e = toArray(el)[0]; const f = o.format || ((n) => `${o.prefix || ''}${Number(n.toFixed(o.decimals || 0)).toLocaleString('vi-VN', { minimumFractionDigits: o.decimals || 0 })}${o.suffix || ''}`); const from = o.start || 0; const d = o.duration || 1.2; const up = easeOf(o.ease || 'power2.out'); frames.push((t) => { if (e) e.textContent = f(a + (b - a) * up(Math.max(0, Math.min(1, (t - from) / d)))); }); },
    seek(t) { if (built) render(Math.max(0, Math.min(cfg.secs, Number(t) || 0))); },
    fit: (t) => { toArray(t).forEach((el) => { if (built) fitOne(el); else fits.push(el); }); },
    inspect, pick, errors
  };
  win.CANH = CANH;
  // Chữ dài tự nhỏ lại cho vừa khung của nó: phần tử có data-fit hoặc gọi CANH.fit()
  const fits = [];
  function fitOne(el) {
    // Dấu tiếng Việt luôn nhô ra ngoài dòng một chút, không tính là tràn
    const over = () => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + parseFloat(win.getComputedStyle(el).fontSize) * 0.5 || [...el.querySelectorAll('.tu')].some((w) => w.offsetWidth > el.clientWidth + 1);
    const max = parseFloat(win.getComputedStyle(el).fontSize);
    if (!max || !over()) return;
    let [lo, hi] = [max * 0.22, max];
    for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; el.style.fontSize = `${mid}px`; if (over()) hi = mid; else lo = mid; }
    el.style.fontSize = `${lo}px`;
  }
  // Cả khung nội dung cao hơn chỗ chứa thì thu nhỏ đều: phần tử có data-fit-box
  function fitBox(el) {
    let k = 1;
    for (let i = 0; i < 6; i++) {
      const kids = [...el.children].filter((c) => c.offsetHeight && !/absolute|fixed/.test(win.getComputedStyle(c).position));
      if (!kids.length) return;
      const s = win.getComputedStyle(el);
      const have = el.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
      const need = Math.max(...kids.map((c) => c.offsetTop + c.offsetHeight)) - Math.min(...kids.map((c) => c.offsetTop));
      if (need <= have * 1.01 || k < 0.4) return;
      k *= Math.max(0.7, (have / need) ** 0.6);
      el.style.zoom = k;
    }
  }
  const quiet = (p, ms) => new Promise((r) => { const real = realTimer(r, ms); p.then(() => { clearReal(real); r(); }, () => { clearReal(real); r(); }); });
  CANH.ready = (async () => {
    if (doc.readyState !== 'complete') await new Promise((r) => win.addEventListener('load', r, { once: true }));
    if (doc.fonts) { doc.fonts.forEach((f) => { if (f.status === 'unloaded') f.load().catch(() => {}); }); await quiet(doc.fonts.ready, 6000); }
    await quiet(Promise.all([...doc.images].map((i) => i.decode().catch(() => note(`Ảnh không mở được: ${i.getAttribute('src')}`)))), 8000);
    await Promise.resolve();
    // Phần khởi tạo hay nằm trong setTimeout 0 hoặc DOMContentLoaded, đã chạy xong ở đây
    for (let i = 0; i < 3; i++) { const due = timers.filter((x) => !x.every && x.at <= 0.001); if (!due.length) break; due.forEach((x) => { timers.splice(timers.indexOf(x), 1); try { x.fn(); } catch (err) { note(err); } }); }
    [...new Set([...doc.querySelectorAll('[data-fit]'), ...fits])].forEach(fitOne);
    doc.querySelectorAll('[data-fit-box]').forEach(fitBox);
    clips = [...doc.querySelectorAll('.clip[data-start], [data-composition-id][data-start]')].map((el) => { const s = Number(el.dataset.start) || 0; return { el, from: s, to: s + (Number(el.dataset.duration) || 1e6) }; });
    try { build(); } catch (err) { note(err); }
    built = true;
    render(0);
    return { errors, moves: segsOf.length + frames.length + (doc.getAnimations ? doc.getAnimations().length : 0) };
  })();
  // Khung xem trước trong app gửi mốc thời gian qua đây
  win.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.canh === 'seek') CANH.seek(d.t);
    else if (d.canh === 'pick') CANH.ready.then(() => { CANH.seek(d.t); win.parent.postMessage({ canh: 'picked', id: d.id, hit: pick(d.x, d.y) }, '*'); });
  });
  CANH.ready.then((r) => { if (win.parent !== win) win.parent.postMessage({ canh: 'ready', secs: cfg.secs, errors: r.errors, moves: r.moves }, '*'); });
})(window);
