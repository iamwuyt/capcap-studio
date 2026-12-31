/* FrameLab Studio - Bảng dựng chuyên sâu: cắt khung, đường cong, tốc độ tự vẽ, đường âm lượng trên clip, bàn trộn, biểu đồ màu, hút màu, nhiều máy quay */
(function (root) {
  const D = root.FrameLabDungCore;
  const Tools = root.FrameLabTools;
  let X = null; // ngữ cảnh của app
  const $ = (id) => document.getElementById(id);
  const esc = (s) => root.FrameLabHtml.escapeHtml(s);
  const S = () => X.state;
  const lim = D.lim;
  const here = (c) => lim(S().currentTime - c.start, 0, c.duration);
  const all = (el, q, ev, fn) => el.querySelectorAll(q).forEach((x) => x.addEventListener(ev, (e) => fn(x, e)));
  const row = (name, inner) => `<div class="cc-row"><span class="cc-label">${name}</span>${inner}</div>`;
  const slider = (k, v, lo, hi, step = 1) => `<input type="range" class="cc-slider" data-r="${k}" min="${lo}" max="${hi}" step="${step}" value="${v}" /><input type="number" class="cc-num-box" data-n="${k}" min="${lo}" max="${hi}" step="${step}" value="${v}" />`;
  const keyBtn = (on, id, title = 'Thêm hoặc xóa keyframe') => `<button type="button" class="cc-icon-btn ${on ? 'active' : ''}" data-key="${id}" title="${title}"><em class="ic ic-key"></em></button>`;
  const resetBtn = (id) => `<button type="button" class="cc-icon-btn" data-reset="${id}" title="Đặt lại"><em class="ic ic-reset"></em></button>`;
  // Thanh trượt và ô số đi đôi; một lần kéo là một bước hoàn tác
  function pair(el, label, set, done) {
    all(el, '[data-r]', 'pointerdown', () => X.history(label));
    all(el, '[data-r]', 'input', (x) => { const n = el.querySelector(`[data-n="${x.dataset.r}"]`); n.value = x.value; set(x.dataset.r, Number(x.value)); });
    all(el, '[data-r]', 'change', () => { X.save(); if (done) done(); });
    all(el, '[data-n]', 'change', (x) => { X.history(label); const v = lim(Number(x.value) || 0, Number(x.min), Number(x.max)); x.value = v; el.querySelector(`[data-r="${x.dataset.n}"]`).value = v; set(x.dataset.n, v); X.save(); if (done) done(); });
  }

  // ===== KHUNG VẼ ĐƯỜNG CONG =====
  const NS = 'http://www.w3.org/2000/svg';
  // o: { points, y(v)->0..1 từ trên xuống, v(y), path(points)->[[x, v]], add, ends, change(points, done), label, color, grid }
  function board(host, o) {
    const W = 240; const H = o.h || 130;
    host.innerHTML = `<svg class="dg-board" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${(o.grid || [0.25, 0.5, 0.75]).map((g) => `<line x1="0" x2="${W}" y1="${g * H}" y2="${g * H}"/>`).join('')}${[0.25, 0.5, 0.75].map((g) => `<line y1="0" y2="${H}" x1="${g * W}" x2="${g * W}"/>`).join('')}<polyline class="dg-line" style="stroke:${o.color || 'var(--cyan)'}"/><g></g></svg><div class="dg-dots"></div><span class="dg-tip"></span>`;
    host.classList.add('dg-host');
    const svg = host.querySelector('svg'); const dots = host.querySelector('.dg-dots'); const tip = host.querySelector('.dg-tip');
    let pts = o.points.map((p) => [...p]);
    const paint = () => {
      host.querySelector('.dg-line').setAttribute('points', o.path(pts).map(([x, v]) => `${(x * W).toFixed(1)},${(lim(o.y(v), -0.2, 1.2) * H).toFixed(1)}`).join(' '));
      if (o.extra) host.querySelector('g').innerHTML = o.extra(pts, W, H);
      dots.innerHTML = pts.map((p, i) => `<i data-i="${i}" style="left:${p[0] * 100}%;top:${lim(o.y(p[1]), 0, 1) * 100}%"></i>`).join('');
    };
    const spot = (e) => { const b = svg.getBoundingClientRect(); return [lim((e.clientX - b.left) / b.width, 0, 1), o.v((e.clientY - b.top) / b.height)]; };
    const grab = (e, i) => {
      e.preventDefault();
      o.start();
      const move = (ev) => {
        const [x, v] = spot(ev);
        const lo = i > 0 ? pts[i - 1][0] + 0.01 : 0; const hi = i < pts.length - 1 ? pts[i + 1][0] - 0.01 : 1;
        const fixed = o.free ? false : (o.ends && (i === 0 || i === pts.length - 1));
        pts[i] = [fixed ? pts[i][0] : o.free ? x : lim(x, lo, hi), v];
        tip.textContent = o.label ? o.label(pts[i]) : '';
        paint(); o.change(pts, false);
      };
      const up = () => { root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); tip.textContent = ''; o.change(pts, true); };
      root.addEventListener('pointermove', move); root.addEventListener('pointerup', up);
      if (e.type === 'pointerdown') move(e);
    };
    host.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const d = e.target.closest('[data-i]');
      if (d) return grab(e, Number(d.dataset.i));
      if (!o.add || pts.length >= 14) return;
      const [x, v] = spot(e);
      let i = pts.findIndex((p) => p[0] > x); if (i < 0) i = pts.length;
      if ((i > 0 && x - pts[i - 1][0] < 0.02) || (i < pts.length && pts[i][0] - x < 0.02)) return;
      pts.splice(i, 0, [x, v]); paint(); grab(e, i);
    });
    const drop = (e) => { const d = e.target.closest('[data-i]'); if (!d) return; e.preventDefault(); const i = Number(d.dataset.i); if (!o.add || (o.ends && (i === 0 || i === pts.length - 1)) || pts.length <= 2) return; o.start(); pts.splice(i, 1); paint(); o.change(pts, true); };
    host.addEventListener('contextmenu', drop);
    host.addEventListener('dblclick', drop);
    paint();
  }

  // ----- Đường cong giữa hai keyframe quanh kim phát -----
  const easeIcon = (id) => { const p = Array.from({ length: 17 }, (_, i) => `${2 + i},${(17 - lim(D.ease(id === 'mem' ? undefined : id, i / 16), -0.12, 1.12) * 13 - 1).toFixed(1)}`).join(' '); return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><polyline points="${p}"/></svg>`; };
  function easeBox(host, clip, list, after) {
    if (!host) return;
    if (list.length < 2) { host.innerHTML = ''; return; }
    const t = here(clip);
    let i = 0; while (i < list.length - 2 && list[i + 1].t <= t + 0.001) i += 1;
    const a = list[i];
    const set = (e, done) => { const c = D.cleanEase(e); if (c) a.e = c; else delete a.e; X.renderPreview(); if (done) { X.save(); after(); } };
    const now = D.cleanEase(a.e);
    host.innerHTML = `<div class="dg-eases">${D.EASES.map(([id, name]) => `<button type="button" class="${(now || 'mem') === id ? 'active' : ''}" data-ease="${id}" title="${name}">${easeIcon(id)}</button>`).join('')}</div>${now === 'giu' ? '' : '<div class="dg-ease"></div>'}`;
    all(host, '[data-ease]', 'click', (b) => { X.history('Đường cong keyframe'); set(b.dataset.ease, true); });
    const box = host.querySelector('.dg-ease');
    if (!box) return;
    const h = D.handles(a.e);
    const [top, span] = [1.6, 2.2];
    board(box, {
      h: 120, points: [[h[0], h[1]], [h[2], h[3]]], free: true, grid: [(top - 1) / span, top / span], start: () => X.history('Đường cong keyframe'),
      y: (v) => (top - v) / span, v: (y) => lim(top - y * span, -0.6, 1.6),
      path: (p) => Array.from({ length: 41 }, (_, k) => [k / 40, D.ease([p[0][0], p[0][1], p[1][0], p[1][1]], k / 40)]),
      extra: (p, W, H) => [[0, 0, ...p[0]], [1, 1, ...p[1]]].map(([x1, y1, x2, y2]) => `<line class="dg-arm" x1="${x1 * W}" y1="${((top - y1) / span) * H}" x2="${x2 * W}" y2="${((top - y2) / span) * H}"/>`).join(''),
      change: (p, done) => set([p[0][0], p[0][1], p[1][0], p[1][1]], done)
    });
  }

  // ===== THẺ VIDEO =====
  const SIDES = ['Trái', 'Trên', 'Phải', 'Dưới'];
  function video(clip) {
    const box = $('dungVideo');
    if (!box) return;
    const cutNow = () => D.at(D.listOf(clip, 'cut'), here(clip)) || D.cleanV('cut', clip.cut);
    const v = cutNow().map((x) => Math.round(x));
    box.innerHTML = `<div class="cc-section dg-main"></div>
      <div class="cc-section"><div class="cc-sec-head"><span class="cc-sec-title">Cắt khung</span><div class="cc-sec-actions">${keyBtn(D.keyAt(clip, 'cut', here(clip)), 'cut')}${resetBtn('cut')}</div></div>
      ${SIDES.map((n, i) => row(n, slider(i, v[i], 0, 95))).join('')}<div class="dg-cutease"></div></div>`;
    const main = box.querySelector('.dg-main');
    const keys = clip.keyframes || [];
    if (keys.length > 1) easeBox(main, clip, keys, () => video(clip)); else main.remove();
    easeBox(box.querySelector('.dg-cutease'), clip, D.listOf(clip, 'cut'), () => video(clip));
    const put = (list) => { if (D.listOf(clip, 'cut').length) D.setKey(clip, 'cut', here(clip), list); else if (list.some((x) => x > 0)) clip.cut = D.cleanV('cut', list); else delete clip.cut; X.renderPreview(); };
    pair(box, 'Cắt khung', (k, x) => { const l = [...cutNow()]; l[k] = x; const other = (Number(k) + 2) % 4; l[other] = Math.min(l[other], 98 - x); put(l); }, () => X.renderTimeline());
    all(box, '[data-key="cut"]', 'click', () => {
      X.history('Keyframe cắt khung');
      if (D.keyAt(clip, 'cut', here(clip))) { const last = cutNow(); D.dropKey(clip, 'cut', here(clip)); if (!D.listOf(clip, 'cut').length) clip.cut = last; } else D.setKey(clip, 'cut', here(clip), cutNow());
      X.renderTimeline(); X.renderInspector(); X.renderPreview(); X.save();
    });
    all(box, '[data-reset="cut"]', 'click', () => { X.history('Cắt khung'); delete clip.cut; if (clip.keys) { const { cut: _, ...rest } = clip.keys; if (Object.keys(rest).length) clip.keys = rest; else delete clip.keys; } X.renderTimeline(); X.renderInspector(); X.renderPreview(); X.save(); });
    ramp(clip);
  }
  // Đã có keyframe thì đổi vị trí, tỷ lệ, độ mờ là đổi mốc tại kim phát
  function touch(clip, part) {
    if (!clip || !(clip.keyframes || []).length || clip.type === 'text') return;
    X.motionFx.addOrUpdateKeyframe(clip, here(clip), { ...X.motionFx.evaluateKeyframes(clip, here(clip)), ...part });
  }

  // ----- Tốc độ tự vẽ -----
  const yOf = (v) => (Math.log(10) - Math.log(lim(v, 0.1, 10))) / Math.log(100);
  const vOf = (y) => Math.exp(Math.log(10) - lim(y, 0, 1) * Math.log(100));
  function ramp(clip) {
    const box = $('dungRamp');
    if (!box) return;
    const p = D.rampPoints(clip.speedRamp);
    if (!p) { box.innerHTML = ''; box.className = ''; return; }
    box.innerHTML = '<div></div>';
    board(box.firstChild, {
      points: p, add: true, ends: true, grid: [yOf(3), yOf(1), yOf(0.3)], start: () => X.history('Tốc độ tự vẽ'), y: yOf, v: (y) => { const v = vOf(y); return Math.abs(v - 1) < 0.06 ? 1 : Math.round(v * 100) / 100; },
      path: (l) => { const id = D.rampId(l); return Array.from({ length: 81 }, (_, i) => [i / 80, X.motionFx.getSpeedAtProgress(id, i / 80)]); },
      label: (q) => `${q[1]}x`,
      change: (l, done) => { clip.speedRamp = D.rampId(l); if (done) { X.save(); X.renderTimeline(); } X.renderPreview(); }
    });
  }

  // ===== THẺ ÂM THANH =====
  function audio(clip) {
    const at = $('inspVolDbNum') && $('inspVolDbNum').closest('.cc-row');
    if (!at) return;
    const l = D.listOf(clip, 'vol');
    const now = () => D.at(D.listOf(clip, 'vol'), here(clip)) || 0;
    at.insertAdjacentHTML('afterend', `<div class="dg-vol">${row('Tại kim phát', `${slider('vol', Math.round(now() * 10) / 10, -60, 20, 0.5)}${keyBtn(D.keyAt(clip, 'vol', here(clip)), 'vol', 'Thêm hoặc xóa điểm âm lượng')}${l.length ? resetBtn('vol') : ''}`)}</div>`);
    const box = at.nextElementSibling;
    pair(box, 'Điểm âm lượng', (_k, v) => { D.setKey(clip, 'vol', here(clip), v); X.wave(clip); if (S().isPlaying) X.sync(); }, () => { X.renderTimeline(); X.renderInspector(); });
    all(box, '[data-key]', 'click', () => { X.history('Điểm âm lượng'); if (D.keyAt(clip, 'vol', here(clip))) D.dropKey(clip, 'vol', here(clip)); else D.setKey(clip, 'vol', here(clip), now()); X.renderTimeline(); X.renderInspector(); X.save(); });
    all(box, '[data-reset]', 'click', () => { X.history('Bỏ điểm âm lượng'); D.listOf(clip, 'vol').forEach((p) => D.dropKey(clip, 'vol', p.t)); X.renderTimeline(); X.renderInspector(); X.save(); });
    if (clip.type !== 'video' || !hasSound(clip)) return;
    box.closest('.cc-section').insertAdjacentHTML('beforeend', `<div class="dg-jl">${row('Cắt J, L', '<input type="number" class="cc-num-box" data-jl-sec min="0.1" max="10" step="0.1" value="0.5" /><button type="button" class="btn-secondary" data-jl="j" title="Tiếng vào trước hình">J</button><button type="button" class="btn-secondary" data-jl="l" title="Tiếng ra sau hình">L</button>')}</div>`);
    const jl = box.closest('.cc-section').querySelector('.dg-jl');
    all(jl, '[data-jl]', 'click', (b) => { try { const n = Number(jl.querySelector('[data-jl-sec]').value) || 0.5; X.toast(jlCut(clip, b.dataset.jl === 'j' ? n : 0, b.dataset.jl === 'l' ? n : 0)); } catch (err) { X.toast(err.message); } });
  }
  const mediaOf = (c) => S().mediaLibrary.find((m) => m.id === c.mediaId);
  const hasSound = (c) => { const m = mediaOf(c); return c.hasAudio !== false && !(m && m.hasAudio === false); };
  const SOUND = ['volumeDb', 'volume', 'denoise', 'denoiseMode', 'dnLevel', 'hpFreq', 'voiceEnhance', 'voiceMode', 'voiceAmt', 'voiceFx', 'normalizeLoudness', 'duck', 'audioBasicEnabled'];
  function soundClip(c, part) {
    const id = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const out = { id, mediaId: c.mediaId, name: c.name, filePath: c.filePath, type: 'audio', hasAudio: true, speed: Number(c.speed) || 1, sourceDuration: (mediaOf(c) || {}).duration || c.sourceDuration, fadeIn: c.fadeIn || 0, fadeOut: c.fadeOut || 0, disabled: false, ...part };
    SOUND.forEach((k) => { if (c[k] !== undefined) out[k] = JSON.parse(JSON.stringify(c[k])); });
    out.track = X.freeTrack('A', out.start, out.duration);
    return out;
  }
  function jlCut(clip, lead, tail) {
    if (clip.type !== 'video' || !hasSound(clip)) throw new Error('Chọn clip video có tiếng');
    if (clip.speedRamp && clip.speedRamp !== 'none') throw new Error('Clip đang đổi tốc độ, chưa cắt J, L được');
    if (clip.reverse) throw new Error('Clip đang phát ngược, chưa cắt J, L được');
    // Đã tách tiếng rồi thì nối dài tiếp clip tiếng đó
    const old = clip.soundId && S().clips.find((c) => c.id === clip.soundId);
    if (old ? S().clips.filter((c) => c.soundId === clip.soundId).length > 1 : clip.cam !== undefined) throw new Error('Tiếng đã nằm riêng, hãy kéo mép clip tiếng ở lớp dưới');
    const from = old ? { ...old, speed: old.speed } : clip;
    const m = mediaOf(clip);
    const p = D.jl(from, lead, tail, (m && m.duration) || Number(clip.sourceDuration) || 0);
    if (!p.lead && !p.tail) throw new Error(lead ? 'Phía trước clip không còn tiếng để kéo' : 'Phía sau clip không còn tiếng để kéo');
    X.history(lead ? 'Cắt J' : 'Cắt L');
    const { lead: a, tail: b, ...place } = p;
    if (old) {
      if (old.keys) old.keys = { ...old.keys, ...(old.keys.vol ? { vol: old.keys.vol.map((k) => ({ ...k, t: D.lim(k.t + a, 0, 1e6) })) } : {}) };
      Object.assign(old, place);
      const clash = S().clips.some((c) => c !== old && c.track === old.track && c.start < old.start + old.duration - 0.01 && c.start + c.duration > old.start + 0.01);
      if (clash) { old.track = ''; old.track = X.freeTrack('A', old.start, old.duration); }
    } else {
      const s = soundClip(clip, place);
      if (Number(s.volumeDb) <= -59.5) { s.volumeDb = 0; s.volume = 100; }
      if (D.listOf(clip, 'vol').length) s.keys = { vol: clip.keys.vol.map((k) => ({ ...k, t: Math.round((k.t + a) * 1000) / 1000 })) };
      if (a) s.fadeIn = Math.max(s.fadeIn, Math.min(0.15, a)); if (b) s.fadeOut = Math.max(s.fadeOut, Math.min(0.15, b));
      S().clips.push(s);
      clip.soundId = s.id; clip.volumeDb = -60; clip.volume = 0;
      if (clip.keys && clip.keys.vol) { const { vol: _, ...rest } = clip.keys; clip.keys = rest; }
    }
    X.refresh();
    return lead ? `Tiếng vào trước ${a}s` : `Tiếng ra sau ${b}s`;
  }

  // ===== CƯỜNG ĐỘ LỚP =====
  function strength(clip, set) {
    const r = $('lookStrength'); const n = $('lookStrengthNum');
    const line = r.closest('.cc-row');
    const keyed = () => D.listOf(clip, 'strength').length > 0;
    const val = () => D.at(D.listOf(clip, 'strength'), here(clip)) ?? Number(clip.strength ?? 100);
    line.insertAdjacentHTML('beforeend', keyBtn(D.keyAt(clip, 'strength', here(clip)), 'strength'));
    line.insertAdjacentHTML('afterend', '<div class="dg-strease"></div>');
    r.value = Math.round(val()); n.value = Math.round(val());
    r.addEventListener('pointerdown', () => X.history('Cường độ'));
    const put = (v) => { if (!keyed()) return; D.setKey(clip, 'strength', here(clip), Number(v)); X.renderPreview(); };
    r.addEventListener('input', () => put(r.value)); n.addEventListener('change', () => put(n.value));
    r.addEventListener('change', () => { X.save(); if (keyed()) X.renderTimeline(); });
    all(line, '[data-key]', 'click', () => {
      X.history('Keyframe cường độ');
      if (D.keyAt(clip, 'strength', here(clip))) { const v = val(); D.dropKey(clip, 'strength', here(clip)); if (!keyed()) set(v); } else D.setKey(clip, 'strength', here(clip), val());
      X.renderTimeline(); X.renderInspector(); X.renderPreview(); X.save();
    });
    easeBox(line.parentNode.querySelector('.dg-strease'), clip, D.listOf(clip, 'strength'), () => X.renderInspector());
  }

  // ===== THẺ ĐIỀU CHỈNH =====
  const CC = { m: ['Chung', '#e5e7eb'], r: ['Đỏ', '#f87171'], g: ['Lục', '#4ade80'], b: ['Lam', '#60a5fa'] };
  const V = { ch: 'm', band: 'do' };
  const HUE = (h) => `hsl(${h} 85% 55%)`;
  function color(clip, body) {
    const first = body.querySelector('.cc-section');
    first.insertAdjacentHTML('afterend', `<div class="cc-section" id="dgCurves"></div><div class="cc-section" id="dgHsl"></div>`);
    curves(clip); hsl(clip);
  }
  function curves(clip) {
    const box = $('dgCurves');
    const c = (clip.adjust && clip.adjust.curves) || {};
    box.innerHTML = `<div class="cc-sec-head"><span class="cc-sec-title">Đường cong</span><div class="cc-sec-actions">${Object.entries(CC).map(([k, [n, col]]) => `<button type="button" class="dg-dot ${V.ch === k ? 'active' : ''}" data-ch="${k}" title="${n}" style="--c:${col}"></button>`).join('')}${resetBtn('curves')}</div></div><div class="dg-curve"></div>`;
    all(box, '[data-ch]', 'click', (b) => { V.ch = b.dataset.ch; curves(clip); });
    all(box, '[data-reset]', 'click', () => { X.history('Đường cong màu'); if (clip.adjust) { clip.adjust = { ...clip.adjust }; delete clip.adjust.curves; } curves(clip); X.renderPreview(); X.save(); });
    const pts = D.cleanCurve(c[V.ch]);
    board(box.querySelector('.dg-curve'), {
      points: pts.length > 1 ? pts : [[0, 0], [1, 1]], add: true, ends: false, h: 150, color: CC[V.ch][1], start: () => X.history('Đường cong màu'), y: (v) => 1 - v, v: (y) => lim(1 - y, 0, 1),
      path: (p) => { const f = D.curveFn(p) || ((x) => x); return Array.from({ length: 65 }, (_, i) => [i / 64, f(i / 64)]); },
      change: (p, done) => { const next = { ...((clip.adjust || {}).curves || {}), [V.ch]: D.cleanCurve(p) }; if (D.flat(next[V.ch])) delete next[V.ch]; clip.adjust = { ...(clip.adjust || {}), curves: next }; if (!Object.keys(next).length) delete clip.adjust.curves; X.look(clip); X.renderPreview(); if (done) X.save(); }
    });
  }
  function hsl(clip) {
    const box = $('dgHsl');
    const h = (clip.adjust && clip.adjust.hsl) || {};
    const v = h[V.band] || [0, 0, 0];
    box.innerHTML = `<div class="cc-sec-head"><span class="cc-sec-title">Từng màu</span><div class="cc-sec-actions">${root.EyeDropper ? '<button type="button" class="cc-icon-btn" data-pick title="Hút màu trên hình">' + PIPE + '</button>' : ''}${resetBtn('hsl')}</div></div>
      <div class="dg-bands">${D.BANDS.map(([k, n, deg]) => `<button type="button" class="dg-dot ${V.band === k ? 'active' : ''} ${h[k] ? 'set' : ''}" data-band="${k}" title="${n}" style="--c:${HUE(deg)}"></button>`).join('')}</div>
      ${['Sắc', 'Đậm nhạt', 'Sáng tối'].map((n, i) => row(n, slider(i, v[i], -100, 100))).join('')}`;
    all(box, '[data-band]', 'click', (b) => { V.band = b.dataset.band; hsl(clip); });
    all(box, '[data-reset]', 'click', () => { X.history('Từng màu'); if (clip.adjust) { clip.adjust = { ...clip.adjust }; delete clip.adjust.hsl; } hsl(clip); X.renderPreview(); X.save(); });
    all(box, '[data-pick]', 'click', async () => { const hex = await suck(); if (hex) { V.band = bandOf(hex); hsl(clip); } });
    pair(box, 'Từng màu', (k, x) => {
      const next = { ...((clip.adjust || {}).hsl || {}) }; const l = [...(next[V.band] || [0, 0, 0])]; l[k] = x;
      if (l.some((y) => y)) next[V.band] = l; else delete next[V.band];
      clip.adjust = { ...(clip.adjust || {}), hsl: next }; if (!Object.keys(next).length) delete clip.adjust.hsl;
      X.look(clip); X.renderPreview();
    });
  }
  function bandOf(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const hi = Math.max(r, g, b); const c = hi - Math.min(r, g, b);
    const h = c < 1e-4 ? 0 : hi === r ? 60 * (((g - b) / c + 6) % 6) : hi === g ? 60 * ((b - r) / c + 2) : 60 * ((r - g) / c + 4);
    return D.BANDS.map(([k, , d]) => [k, Math.min(Math.abs(h - d), 360 - Math.abs(h - d))]).sort((x, y) => x[1] - y[1])[0][0];
  }

  // ===== HÚT MÀU: nút đứng cạnh mọi ô chọn màu =====
  const PIPE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 6l7 7M13 4l1.500-1.500a2.800 2.800 0 0 1 4 0l3 3a2.800 2.800 0 0 1 0 4L20 11l-7-7zM14.500 9.500L6 18l-3 3 .5-4 8-8"/></svg>';
  async function suck() {
    try { return (await new root.EyeDropper().open()).sRGBHex.toLowerCase(); } catch (_) { return ''; }
  }
  function pipettes() {
    if (!root.EyeDropper) return;
    let wait = 0;
    const scan = () => { wait = 0; document.querySelectorAll('input[type="color"]:not([data-pipe])').forEach((i) => {
      i.dataset.pipe = '1';
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cc-icon-btn dg-pipe'; b.title = 'Hút màu trên màn hình'; b.innerHTML = PIPE;
      b.addEventListener('click', async (e) => { e.preventDefault(); e.stopPropagation(); const hex = await suck(); if (!hex) return; i.value = hex; ['input', 'change'].forEach((n) => i.dispatchEvent(new Event(n, { bubbles: true }))); });
      i.after(b);
    }); };
    new MutationObserver(() => { if (!wait) wait = setTimeout(scan, 60); }).observe(document.body, { childList: true, subtree: true });
    scan();
  }

  // ===== ĐƯỜNG ÂM LƯỢNG TRÊN CLIP =====
  const MID = 0.36;
  const toY = (db) => (db >= 0 ? MID * (1 - Math.min(1, db / 12)) : MID + (1 - MID) * Math.min(1, -db / 36));
  const toDb = (y) => { const v = y < MID ? 12 * (1 - y / MID) : -36 * ((y - MID) / (1 - MID)); return y >= 0.985 ? -60 : Math.abs(v) < 0.7 ? 0 : Math.round(v * 2) / 2; };
  function line(el, clip, w, chosen) {
    const l = D.listOf(clip, 'vol');
    const marks = [...D.listOf(clip, 'cut'), ...D.listOf(clip, 'strength')];
    marks.forEach((p) => { const d = document.createElement('span'); d.className = 'tl-kf-dot soft'; d.style.left = `${lim(p.t * S().pxPerSec, 4, w - 4)}px`; d.addEventListener('pointerdown', (e) => { e.stopPropagation(); S().selectedClipId = clip.id; X.seek(clip.start + p.t); X.renderInspector(); }); el.appendChild(d); });
    if (w < 44 || !(clip.type === 'audio' || (clip.type === 'video' && hasSound(clip) && Number(clip.volumeDb ?? 0) > -59.5 || (clip.type === 'video' && l.length))) || !(chosen || l.length)) return;
    const box = document.createElement('div');
    box.className = 'tl-vol';
    const paint = () => {
      const pts = D.listOf(clip, 'vol');
      const base = Number(clip.volumeDb) || 0;
      const total = (t) => (pts.length ? D.at(pts, t) : 0) + base;
      const line2 = pts.length ? [0, ...pts.map((p) => p.t), clip.duration] : [0, clip.duration];
      const fine = [...new Set(line2.flatMap((t, i) => (i ? Array.from({ length: 6 }, (_, k) => line2[i - 1] + ((t - line2[i - 1]) * (k + 1)) / 6) : [t])))];
      const d = fine.map((t) => `${((t / clip.duration) * 1000).toFixed(1)},${(toY(total(t)) * 100).toFixed(1)}`).join(' ');
      box.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none"><polyline class="hit" points="${d}"/><polyline points="${d}"/></svg>${pts.map((p, i) => `<i data-p="${i}" style="left:${(p.t / clip.duration) * 100}%;top:${toY(p.v + base) * 100}%"></i>`).join('')}<span></span>`;
    };
    const spot = (e) => { const b = box.getBoundingClientRect(); return [lim((e.clientX - b.left) / b.width, 0, 1) * clip.duration, toDb(lim((e.clientY - b.top) / b.height, 0, 1))]; };
    box.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !(e.target.dataset.p !== undefined || e.target.classList.contains('hit'))) return;
      e.stopPropagation(); e.preventDefault();
      S().lastFocusZone = 'timeline';
      const base0 = Number(clip.volumeDb) || 0;
      const y0 = e.clientY; const high = box.getBoundingClientRect().height;
      let i = e.target.dataset.p !== undefined ? Number(e.target.dataset.p) : -1;
      let grabbed = false;
      const begin = () => { if (!grabbed) { grabbed = true; X.history(i >= 0 ? 'Điểm âm lượng' : 'Âm lượng'); } };
      if (i < 0 && (e.ctrlKey || e.metaKey)) {
        const [t] = spot(e); i = -2; begin();
        const p = D.setKey(clip, 'vol', t, D.at(D.listOf(clip, 'vol'), t) || 0);
        i = D.listOf(clip, 'vol').indexOf(p); if (i < 0) i = D.listOf(clip, 'vol').findIndex((q) => Math.abs(q.t - p.t) < 0.001);
        paint();
      }
      const move = (ev) => {
        if (!grabbed && Math.abs(ev.clientY - y0) < 2 && i < 0) return;
        begin();
        const [t, db] = spot(ev);
        if (i >= 0) {
          const list = D.listOf(clip, 'vol').map((p) => ({ ...p }));
          const lo = i ? list[i - 1].t + 0.05 : 0; const hi = i < list.length - 1 ? list[i + 1].t - 0.05 : clip.duration;
          Object.assign(list[i], { t: Math.round(lim(t, lo, hi) * 1000) / 1000, v: D.cleanV('vol', db - (Number(clip.volumeDb) || 0)) });
          clip.keys = { ...clip.keys, vol: list };
        } else {
          const v = toDb(lim(toY(base0) + (ev.clientY - y0) / high, 0, 1));
          clip.volumeDb = v; clip.volume = v <= -59.5 ? 0 : Math.round(10 ** (v / 20) * 100);
        }
        paint();
        box.querySelector('span').textContent = `${i >= 0 ? Math.round((D.listOf(clip, 'vol')[i].v + (Number(clip.volumeDb) || 0)) * 10) / 10 : clip.volumeDb} dB`;
        X.wave(clip); if (S().isPlaying) X.sync();
      };
      const up = () => { root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); if (grabbed) { X.save(); X.renderTimeline(); X.renderInspector(); } else if (S().selectedClipId !== clip.id) { S().selectedClipId = clip.id; X.renderTimeline(); X.renderInspector(); } };
      root.addEventListener('pointermove', move); root.addEventListener('pointerup', up);
    });
    const drop = (e) => { if (e.target.dataset.p === undefined) return; e.preventDefault(); e.stopPropagation(); X.history('Xóa điểm âm lượng'); D.dropKey(clip, 'vol', D.listOf(clip, 'vol')[Number(e.target.dataset.p)].t); X.save(); X.renderTimeline(); X.renderInspector(); };
    box.addEventListener('contextmenu', drop); box.addEventListener('dblclick', drop);
    box.title = 'Kéo: đổi âm lượng · Ctrl + bấm: thêm điểm · Chuột phải vào điểm: xóa';
    paint();
    el.appendChild(box);
  }

  // ===== BÀN TRỘN =====
  const dbText = (v) => (v <= -59.5 ? '-∞' : `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}`);
  const loud = new Map();
  let mixRaf = 0;
  const mixOpen = () => Boolean($('mixPanel') && $('mixPanel').classList.contains('open'));
  const soundTracks = () => { const s = new Set(S().clips.filter((c) => c.type === 'audio' || (c.type === 'video' && hasSound(c))).map((c) => c.track)); return [...s].sort((a, b) => (a[0] === b[0] ? Number(a.slice(1)) - Number(b.slice(1)) : a[0] === 'V' ? -1 : 1)); };
  function paintMix() {
    if (!mixOpen()) return;
    const p = S().project; const m = p.mix || {};
    const strip = (tr, db, pan) => `<div class="mix-strip" data-tr="${tr}"><b>${tr === 'master' ? 'Tổng' : tr}</b>${tr === 'master' ? '<div class="mix-pan"></div>' : `<input type="range" class="mix-pan" min="-100" max="100" value="${pan}" title="Trái phải" />`}<div class="mix-body"><div class="mix-meter"><i></i></div><input type="range" class="mix-db" min="-60" max="12" step="0.5" value="${db}" title="Âm lượng" /></div><span>${dbText(db)}</span><div class="mix-btns">${tr === 'master' ? '' : `<button type="button" data-m class="${(S().trackState[tr] || {}).muted ? 'on' : ''}" title="Tắt tiếng">M</button><button type="button" data-s class="${(S().trackState[tr] || {}).solo ? 'on' : ''}" title="Nghe riêng">S</button>`}</div></div>`;
    const l = soundTracks();
    $('mixPanel').innerHTML = `<div class="mix-head"><strong>Bàn trộn</strong><button type="button" class="tool-x" data-x title="Đóng" aria-label="Đóng">✕</button></div><div class="mix-rows">${l.map((tr) => { const t = (m.tracks || {})[tr] || {}; return strip(tr, Number(t.db) || 0, Number(t.pan) || 0); }).join('') || '<div class="lib-empty">Chưa có lớp tiếng</div>'}${strip('master', Number(m.db) || 0, 0)}</div>`;
    const box = $('mixPanel');
    box.querySelector('[data-x]').addEventListener('click', () => toggleMix(false));
    all(box, '.mix-strip input', 'pointerdown', () => X.history('Bàn trộn'));
    all(box, '.mix-strip input', 'dblclick', (i) => { i.value = 0; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); });
    all(box, '.mix-strip input', 'input', (i) => { const st = i.closest('.mix-strip'); let v = Number(i.value); if (Math.abs(v) < 2 && i.classList.contains('mix-pan')) v = 0; D.setMix(S().project, st.dataset.tr, i.classList.contains('mix-pan') ? { pan: v } : { db: v }); if (i.classList.contains('mix-db')) st.querySelector('span').textContent = dbText(v); if (S().isPlaying) X.sync(); });
    all(box, '.mix-strip input', 'change', () => X.save());
    all(box, '[data-m], [data-s]', 'click', (b) => { const ts = X.ensureTrack(b.closest('.mix-strip').dataset.tr); const k = b.dataset.m !== undefined ? 'muted' : 'solo'; ts[k] = !ts[k]; X.renderTimeline(); X.renderPreview(); if (S().isPlaying) X.sync(); paintMix(); });
  }
  function toggleMix(on = !mixOpen()) {
    $('mixPanel').classList.toggle('open', on);
    $('btnMixer').classList.toggle('active', on);
    X.pro.setMetering(on);
    if (!on) { cancelAnimationFrame(mixRaf); return; }
    paintMix();
    if (S().isPlaying) X.sync();
    const tick = () => {
      if (!mixOpen()) return;
      const now = X.levels();
      let sum = 0;
      $('mixPanel').querySelectorAll('.mix-strip').forEach((st) => {
        const tr = st.dataset.tr;
        const v = tr === 'master' ? sum : now[tr] || 0;
        if (tr !== 'master') sum += v;
        const was = loud.get(tr) || 0;
        const show = Math.max(v, was * 0.9);
        loud.set(tr, show);
        const db = 20 * Math.log10(show + 1e-5);
        const i = st.querySelector('.mix-meter i');
        i.style.transform = `scaleY(${lim((db + 48) / 48, 0, 1).toFixed(3)})`;
        i.className = db > -1 ? 'hot' : db > -9 ? 'warm' : '';
      });
      mixRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  // ===== BIỂU ĐỒ ĐO MÀU =====
  const SCOPES = [['song', 'Sóng'], ['rgb', 'RGB'], ['vec', 'Vectơ'], ['bieu', 'Biểu đồ']];
  const Z = { on: false, kind: 'song', at: 0, pad: null, wait: 0 };
  function toggleScope() {
    Z.on = !Z.on;
    $('btnScope').classList.toggle('active', Z.on);
    $('scopePanel').classList.toggle('open', Z.on);
    if (Z.on) { $('scopePanel').innerHTML = `<div class="sc-tabs">${SCOPES.map(([k, n]) => `<button type="button" data-k="${k}" class="${Z.kind === k ? 'active' : ''}">${n}</button>`).join('')}</div><canvas width="256" height="140"></canvas>`; all($('scopePanel'), '[data-k]', 'click', (b) => { Z.kind = b.dataset.k; $('scopePanel').querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('active', x === b)); Z.at = 0; X.renderPreview(); }); Z.at = 0; X.renderPreview(); }
  }
  // Nhận khung vừa vẽ, chưa có viền chọn
  function frame(canvas) {
    if (!Z.on) return;
    const now = performance.now();
    if (now - Z.at < 90) { if (!Z.wait && !S().isPlaying) Z.wait = setTimeout(() => { Z.wait = 0; Z.at = 0; X.renderPreview(); }, 100); return; }
    Z.at = now;
    if (!Z.pad) Z.pad = document.createElement('canvas');
    const [w, h] = [256, Math.max(32, Math.min(256, Math.round((256 * canvas.height) / canvas.width)))];
    Z.pad.width = w; Z.pad.height = h;
    const p = Z.pad.getContext('2d', { willReadFrequently: true });
    p.drawImage(canvas, 0, 0, w, h);
    draw($('scopePanel').querySelector('canvas'), p.getImageData(0, 0, w, h), Z.kind);
  }
  function draw(cv, img, kind) {
    const [W, H] = [cv.width, cv.height];
    const c = cv.getContext('2d');
    const out = c.createImageData(W, H); const o = out.data;
    const { data: d, width: w, height: h } = img;
    for (let i = 3; i < o.length; i += 4) o[i] = 255;
    const dot = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const k = (y * W + x) * 4; o[k] = Math.min(255, o[k] + r); o[k + 1] = Math.min(255, o[k + 1] + g); o[k + 2] = Math.min(255, o[k + 2] + b); };
    const luma = (i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const yAt = (v) => Math.round((1 - v / 255) * (H - 3)) + 1;
    if (kind === 'bieu') {
      const n = [0, 1, 2, 3].map(() => new Float32Array(256));
      for (let i = 0; i < d.length; i += 4) { n[0][d[i]] += 1; n[1][d[i + 1]] += 1; n[2][d[i + 2]] += 1; n[3][Math.round(luma(i))] += 1; }
      const top = Math.max(1, ...n.slice(0, 3).map((l) => [...l].slice(2, 254).sort((a, b) => b - a)[2] || 1));
      const rgb = [[200, 40, 40], [40, 190, 60], [50, 90, 230]];
      for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) { const v = Math.min(1, Math.sqrt(n[k][Math.floor((x * 256) / W)] / top)) * (H - 4); for (let y = 0; y < v; y++) dot(x, H - 1 - y, ...rgb[k]); }
    } else if (kind === 'vec') {
      const [cx, cy, R] = [W / 2, H / 2, H / 2 - 4];
      for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]]; const y = luma(i); const u = (b - y) / 236.6; const v = (r - y) / 200.8; dot(Math.round(cx + u * R * 0.95), Math.round(cy - v * R * 0.95), 8 + r / 9, 8 + g / 9, 8 + b / 9); }
    } else {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (kind === 'song') { const v = luma(i); dot(Math.floor((x * W) / w), yAt(v), 14, 30, 26); } else for (let k = 0; k < 3; k++) dot(Math.floor(((x / w + k) * W) / 3), yAt(d[i + k]), k === 0 ? 44 : 6, k === 1 ? 40 : 6, k === 2 ? 56 : 8);
      }
    }
    c.putImageData(out, 0, 0);
    c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 1; c.beginPath();
    if (kind === 'vec') {
      const [cx, cy, R] = [W / 2, H / 2, H / 2 - 4];
      c.arc(cx, cy, R, 0, 7); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R);
      c.stroke(); c.beginPath(); c.strokeStyle = 'rgba(255,190,140,0.75)'; // đường màu da
      const a = (123 * Math.PI) / 180; c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R, cy - Math.sin(a) * R);
    } else if (kind === 'bieu') [0.25, 0.5, 0.75].forEach((x) => { c.moveTo(x * W, 0); c.lineTo(x * W, H); });
    else [0, 0.25, 0.5, 0.75, 1].forEach((y) => { c.moveTo(0, yAt(y * 255) + 0.5); c.lineTo(W, yAt(y * 255) + 0.5); });
    c.stroke();
  }

  // ===== BẢNG MÀU 3D TRÊN CARD ĐỒ HỌA =====
  let gl = null;
  function gpu() {
    if (gl !== null) return gl;
    try {
      const cv = document.createElement('canvas');
      const g = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true });
      if (!g) { gl = false; return gl; }
      const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
      const p = g.createProgram();
      g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nout vec2 u;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0,1);}'));
      g.attachShader(p, sh(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp sampler3D;in vec2 u;uniform sampler2D s;uniform sampler3D l;uniform float n;out vec4 o;void main(){vec4 c=texture(s,u);vec3 r=texture(l,c.rgb*(n-1.)/n+.5/n).rgb;o=vec4(r*c.a,c.a);}'));
      g.linkProgram(p); g.useProgram(p);
      const tex = [g.createTexture(), g.createTexture()];
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex[0]);
      [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v));
      g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, tex[1]);
      [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_R, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_3D, k, v));
      g.uniform1i(g.getUniformLocation(p, 's'), 0); g.uniform1i(g.getUniformLocation(p, 'l'), 1);
      cv.addEventListener('webglcontextlost', () => { gl = null; });
      gl = { cv, g, size: g.getUniformLocation(p, 'n'), key: '' };
    } catch (_) { gl = false; }
    return gl;
  }
  function paintLut(canvas, lut) {
    const u = gpu();
    const c = canvas.getContext('2d');
    if (!u) { const i = c.getImageData(0, 0, canvas.width, canvas.height); X.cpuLut(i, lut); c.putImageData(i, 0, 0); return; }
    const { g, cv } = u;
    if (cv.width !== canvas.width || cv.height !== canvas.height) { cv.width = canvas.width; cv.height = canvas.height; }
    g.viewport(0, 0, cv.width, cv.height);
    if (u.key !== lut.key) {
      const n = lut.data.length / 3; const b = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) b[i * 4 + k] = Math.round(lut.data[i * 3 + k] * 255); b[i * 4 + 3] = 255; }
      g.activeTexture(g.TEXTURE1); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA8, lut.size, lut.size, lut.size, 0, g.RGBA, g.UNSIGNED_BYTE, b);
      g.uniform1f(u.size, lut.size); u.key = lut.key;
    }
    g.activeTexture(g.TEXTURE0);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, canvas);
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = 'none'; c.globalAlpha = 1; c.globalCompositeOperation = 'copy'; c.drawImage(cv, 0, 0); c.restore();
  }

  // ===== NHIỀU MÁY QUAY =====
  const cam = () => (S().project.cam && S().clips.some((c) => c.cam !== undefined) ? S().project.cam : null);
  const media = (id) => S().mediaLibrary.find((m) => m.id === id);
  const camAt = (t) => S().clips.find((c) => c.cam !== undefined && c.track === 'V1' && t >= c.start - 1e-3 && t < c.start + c.duration - 1e-3);
  const r3 = (v) => Math.round(v * 1000) / 1000;
  function camClip(i, start, dur) {
    const k = S().project.cam; const a = k.angles[i]; const m = media(a.mediaId);
    return { ...X.blank(m), id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, track: 'V1', start: r3(start), duration: r3(dur), trimStart: r3(a.at + start - k.from), volumeDb: -60, volume: 0, cam: i, scale: X.cover(m) };
  }
  // Bấm máy nào thì từ kim phát trở đi là máy đó, tới chỗ chuyển kế tiếp
  function pickCam(i, t = S().currentTime) {
    const k = cam();
    if (!k || !k.angles[i]) return;
    const c = camAt(lim(t, k.from, k.to - 0.05));
    if (!c || c.cam === i) return;
    X.history('Đổi máy quay');
    const at = t - c.start < 0.12 ? c.start : t;
    const end = c.start + c.duration;
    if (at > c.start) { D.splitKeys(c, {}, at - c.start, c.duration); c.duration = r3(at - c.start); } else S().clips = S().clips.filter((x) => x !== c);
    S().clips.push(camClip(i, at, end - at));
    joinCams();
    X.renderTimeline(); X.renderPreview(); X.save(); if (S().isPlaying) X.sync();
  }
  // Hai đoạn liền nhau cùng máy, chưa chỉnh riêng thì nhập lại
  function joinCams() {
    const plain = (c) => !c.keys && !(c.keyframes || []).length && (!c.effect || c.effect === 'none') && (!c.transition || c.transition === 'none') && !c.cut && (Number(c.speed) || 1) === 1;
    const l = S().clips.filter((c) => c.cam !== undefined && c.track === 'V1').sort((a, b) => a.start - b.start);
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      if (a.cam === b.cam && Math.abs(a.start + a.duration - b.start) < 0.02 && Math.abs(a.trimStart + a.duration - b.trimStart) < 0.03 && plain(a) && plain(b)) { a.duration = r3(b.start + b.duration - a.start); S().clips = S().clips.filter((c) => c !== b); l[i] = a; }
    }
  }
  async function setCams(ids) {
    const list = ids.map(media).filter((m) => m && m.type === 'video' && m.filePath);
    if (list.length < 2) throw new Error('Chọn ít nhất 2 video quay cùng lúc');
    const r = await X.api.camSync(list.map((m) => m.filePath));
    if (!r.ok) throw new Error(r.error);
    const lost = r.cams.findIndex((c) => !c.ok);
    if (lost >= 0) throw new Error(`Tiếng của "${list[lost].name}" không khớp với "${list[0].name}"`);
    // Lấy phần mọi máy đều có hình
    const a = Math.max(...r.cams.map((c) => -c.at)); const b = Math.min(...r.cams.map((c, i) => (list[i].duration || c.seconds) - c.at));
    if (b - a < 1) throw new Error('Các video không có đoạn nào quay cùng lúc');
    X.history('Nhiều máy quay');
    const S0 = S();
    const old = S0.project.cam;
    if (old) S0.clips = S0.clips.filter((c) => c.cam === undefined && !c.camSound);
    const used = S0.clips.filter((c) => c.track === 'V1');
    // Video đang nằm sẵn trên dòng thời gian được thay bằng bản nhiều máy
    const mine = new Set(list.map((m) => m.id));
    const at = old ? old.from : Math.min(...S0.clips.filter((c) => mine.has(c.mediaId)).map((c) => c.start), used.length ? Math.max(...used.map((c) => c.start + c.duration)) : 0);
    S0.clips = S0.clips.filter((c) => !mine.has(c.mediaId));
    const V1 = S0.clips.filter((c) => c.track === 'V1');
    const len = r3(b - a);
    const from = V1.some((c) => c.start < at + len && c.start + c.duration > at) ? Math.max(...V1.map((c) => c.start + c.duration)) : at;
    const best = r.cams.map((c, i) => [i, [...c.levels].sort((x, y) => x - y)[Math.floor(c.levels.length * 0.9)] || -90]).sort((x, y) => y[1] - x[1])[0][0];
    S0.project.cam = { from: r3(from), to: r3(from + len), sound: best, angles: list.map((m, i) => ({ mediaId: m.id, at: r3(r.cams[i].at + a) })) };
    levels = { key: JSON.stringify(ids), step: r.step, list: r.cams.map((c, i) => c.levels.slice(Math.round((r.cams[i].at + a) / r.step), Math.round((r.cams[i].at + b) / r.step))) };
    S0.clips.push(camClip(0, from, len));
    camSound(best);
    X.seek(from);
    X.refresh();
    return `Đã khớp ${list.length} máy, dài ${X.clock(len)}`;
  }
  let levels = null;
  function camSound(i) {
    const k = S().project.cam; const a = k.angles[i]; const m = media(a.mediaId);
    k.sound = i;
    const old = S().clips.find((c) => c.camSound);
    const base = { mediaId: m.id, name: m.name, filePath: m.filePath, start: k.from, duration: r3(k.to - k.from), trimStart: a.at };
    if (old) { Object.assign(old, base); return; }
    S().clips.push({ ...soundClip({ ...base, speed: 1 }, base), camSound: true });
  }
  async function autoCam(least) {
    const k = S().project.cam;
    if (!levels || levels.key !== JSON.stringify(k.angles.map((a) => a.mediaId))) {
      const r = await X.api.camSync(k.angles.map((a) => media(a.mediaId).filePath));
      if (!r.ok) throw new Error(r.error);
      levels = { key: JSON.stringify(k.angles.map((a) => a.mediaId)), step: r.step, list: r.cams.map((c, i) => c.levels.slice(Math.round(k.angles[i].at / r.step), Math.round((k.angles[i].at + k.to - k.from) / r.step))) };
    }
    const cuts = D.autoCuts(levels.list, levels.step, least);
    X.history('Tự đổi máy quay');
    S().clips = S().clips.filter((c) => c.cam === undefined);
    cuts.forEach((c, i) => { const end = cuts[i + 1] ? cuts[i + 1].t : k.to - k.from; if (end - c.t > 0.05) S().clips.push(camClip(c.cam, k.from + c.t, end - c.t)); });
    X.refresh();
    return `Đã đổi máy ${cuts.length - 1} lần theo người nói`;
  }
  const screens = new Map();
  function camGrid(el) {
    const k = cam();
    el.innerHTML = `<div class="cam-grid">${k.angles.map((a, i) => `<div data-cam="${i}"><b>${i + 1}</b><button type="button" data-ear="${i}" class="${k.sound === i ? 'active' : ''}" title="Lấy tiếng máy này"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.070 4.930a10 10 0 0 1 0 14.140"/></svg></button></div>`).join('')}</div>`;
    const tiles = [...el.querySelectorAll('[data-cam]')];
    tiles.forEach((t, i) => {
      const m = media(k.angles[i].mediaId);
      if (!m) return;
      let v = screens.get(m.id);
      if (!v) { v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = X.src(m); screens.set(m.id, v); }
      t.prepend(v);
      t.addEventListener('click', () => pickCam(i));
    });
    all(el, '[data-ear]', 'click', (b, e) => { e.stopPropagation(); X.history('Tiếng máy quay'); camSound(Number(b.dataset.ear)); X.refresh(); });
    const box = el.firstChild;
    const tick = () => {
      if (!box.isConnected || !cam()) { screens.forEach((v) => v.pause()); return; }
      const t = S().currentTime; const c = camAt(t);
      tiles.forEach((tile, i) => {
        const v = tile.querySelector('video'); const a = cam().angles[i];
        tile.classList.toggle('active', Boolean(c && c.cam === i));
        if (!v || !a) return;
        const want = lim(a.at + t - cam().from, 0, 1e7);
        const on = S().isPlaying && t >= cam().from && t < cam().to;
        if (on && v.paused) v.play().catch(() => {}); if (!on && !v.paused) v.pause();
        if (Math.abs(v.currentTime - want) > (on ? 0.25 : 0.04) && !v.seeking) v.currentTime = want;
      });
      requestAnimationFrame(tick);
    };
    tick();
  }
  const camShown = () => Boolean(document.querySelector('.cam-grid')) && Boolean(cam());

  function addTools() {
    const list = () => X.media().filter((m) => m.type === 'video');
    Tools.add([
      { id: 'nhieu-may', g: 3, name: 'Nhiều máy quay', fresh: true, icon: '<rect x="2" y="4" width="12" height="9" rx="1.500"/><path d="M14 7.500l4-2v6l-4-2"/><rect x="7" y="15" width="10" height="6" rx="1.500"/><path d="M17 17.500l4-1.500v4l-4-1.500"/>',
        opts: [
          { t: 'own', key: 'videos', def: [], agent: 'mảng mediaId của 2 đến 9 video quay cùng lúc', when: () => !cam(),
            html: (v) => { const l = list(); return l.length < 2 ? '<div class="lib-empty">Cần ít nhất 2 video quay cùng lúc</div>' : `<div class="lop-pics">${l.map((m) => { const src = X.thumb(m); const i = v.videos.indexOf(m.id); return `<button type="button" data-v="${esc(m.id)}" class="${i >= 0 ? 'active' : ''}" title="${esc(m.name)}">${src ? `<img src="${esc(src)}" alt="" />` : ''}${i >= 0 ? `<b>${i + 1}</b>` : ''}</button>`; }).join('')}</div>`; },
            bind: (el, v, redo) => all(el, '[data-v]', 'click', (b) => { const i = v.videos.indexOf(b.dataset.v); if (i < 0) v.videos.push(b.dataset.v); else v.videos.splice(i, 1); redo(); }) },
          { t: 'own', key: 'cuts', def: null, agent: '[[giây tính từ đầu đoạn, số máy từ 1], ...], gửi sau khi đã khớp', when: () => Boolean(cam()), html: () => '<div></div>', bind: (el) => camGrid(el) },
          { t: 'rng', key: 'least', label: 'Mỗi cảnh ít nhất', min: 1, max: 10, def: 2, unit: 's', when: () => Boolean(cam()) }
        ],
        get actions() { return cam() ? [['auto', 'Tự đổi theo người nói'], ['off', 'Làm lại']] : [['run', 'Khớp tiếng'], ['auto', 'Khớp và tự đổi máy']]; },
        async run(v, act) {
          if (act === 'off') { X.history('Bỏ nhiều máy quay'); S().clips = S().clips.filter((c) => c.cam === undefined && !c.camSound); delete S().project.cam; X.refresh(); return 'Đã bỏ'; }
          if (Array.isArray(v.cuts)) {
            if (!cam()) throw new Error('Khớp tiếng các máy trước');
            for (const [t, n] of v.cuts || []) pickCam(Number(n) - 1, cam().from + Number(t));
            return `Đã đổi máy ${(v.cuts || []).length} lần`;
          }
          const made = cam() ? '' : await setCams(v.videos);
          return act === 'auto' ? autoCam(Number(v.least) || 2) : made;
        } },
      { id: 'cat-jl', g: 1, name: 'Cắt J, L', fresh: true, icon: '<path d="M3 6h11v5H3zM10 14h11v5H10z"/><path d="M14 6v5M10 14v5" stroke-width="2.500"/>',
        opts: [{ t: 'rng', key: 'sec', label: 'Số giây', min: 0.1, max: 5, step: 0.1, def: 0.5, unit: 's' }], actions: [['j', 'Tiếng vào trước'], ['l', 'Tiếng ra sau']],
        async run(v, act) { const c = X.selected(); if (!c) throw new Error('Chọn một clip video'); const n = Number(v.sec) || 0.5; return jlCut(c, act === 'l' ? 0 : n, act === 'l' ? n : 0); } },
      { id: 'ban-tron', g: 1, name: 'Bàn trộn', fresh: true, icon: '<path d="M6 3v18M12 3v18M18 3v18"/><rect x="4" y="13" width="4" height="3" rx="1" fill="currentColor"/><rect x="10" y="6" width="4" height="3" rx="1" fill="currentColor"/><rect x="16" y="10" width="4" height="3" rx="1" fill="currentColor"/>',
        opts: [{ t: 'own', key: 'tracks', def: null, agent: '{ "A1": { "db": -6, "pan": -30 }, "master": { "db": 0 } }', html: () => '', when: () => false }], actions: [['run', 'Mở bàn trộn']],
        async run(v) {
          if (v.tracks && typeof v.tracks === 'object') { X.history('Bàn trộn'); Object.entries(v.tracks).forEach(([tr, p]) => { if (/^(master|[AV]\d+)$/.test(tr) && p) D.setMix(S().project, tr, p); }); v.tracks = null; paintMix(); X.save(); if (S().isPlaying) X.sync(); return 'Đã chỉnh bàn trộn'; }
          toggleMix(true); return '';
        } }
    ]);
  }

  function init(ctx) {
    X = ctx;
    addTools();
    pipettes();
    $('btnMixer').addEventListener('click', () => toggleMix());
    $('btnScope').addEventListener('click', toggleScope);
    // Đang mở bảng nhiều máy: phím 1 đến 9 đổi máy, cả khi đang phát
    root.addEventListener('keydown', (e) => {
      if (!/^[1-9]$/.test(e.key) || e.ctrlKey || e.altKey || e.metaKey || !camShown() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' || e.target.isContentEditable) return;
      e.preventDefault(); e.stopImmediatePropagation(); pickCam(Number(e.key) - 1);
    }, true);
  }
  root.FrameLabDungUi = { init, video, ramp, audio, color, strength, touch, line, paintMix, toggleMix, frame, paintLut, pickCam, jlCut, drawScope: draw };
})(window);
