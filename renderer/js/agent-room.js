/* FrameLab Studio - Nhiều AI trên một dự án: mỗi AI một phiên có tên, sửa lần lượt, từ chối lệnh dựa trên bản cũ, giữ chỗ lớp hoặc khoảng thời gian.
   Kèm danh sách việc chạy nền có tiến độ và nút dừng */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else Object.assign(root, factory());
})(typeof self !== 'undefined' ? self : this, function () {
  // Lệnh chỉ xem, không đổi dòng thời gian: không cần đúng bản mới nhất
  const LOOK = new Set(['ping', 'search_assets', 'list_extras', 'review_video', 'review_scene', 'review_draft', 'view_media', 'capture_snapshot', 'vision_feedback', 'seek', 'play', 'pause', 'select_clip', 'save_project', 'learn_style', 'lab', 'job', 'reserve', 'release', 'learn_sample', 'compare_variants', 'save_recipe', 'export_video', 'swarm', 'lessons']);
  const SWITCH = new Set(['create_project', 'open_project', 'variant']);
  const lower = (t) => String(t || '').toLowerCase();
  const typeOf = (a) => lower(a && a.type);
  const nameOf = (v, spare = 'Agent') => String(v || spare).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 24) || spare;
  const end = (c) => c.start + c.duration;
  // Mỗi subagent một mã theo tên, nên chạy chung hay riêng tiến trình vẫn nhận đúng phần việc
  const MOST = 10;
  const slug = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
  const crewId = (v) => { const s = slug(v); return s ? `to:${s}` : ''; };

  function createRoom({ stamp, now = Date.now }) {
    let rev = 1;
    let print = null;
    let actor = '';
    let log = []; // [bản, ai sửa]
    const crew = new Map(); // mã -> { name, task, tracks, from, to, by, edits, at }
    let held = []; // { session, tracks, from, to, until }
    const seen = new Map(); // phiên -> { agent, at }
    let line = Promise.resolve();
    // So dấu vân tay: khác lần trước nghĩa là có người vừa sửa
    function sync(state, who = '') {
      const s = stamp(state);
      if (print === null) { print = s; return rev; }
      if (s !== print) { print = s; rev += 1; log.push([rev, who || actor || 'user']); if (log.length > 400) log = log.slice(-300); }
      return rev;
    }
    const alive = () => { held = held.filter((h) => h.until > now()); return held; };
    const stale = (from, session) => log.filter(([r, who]) => r > Number(from) && who !== session).map(([, who]) => who);
    function meet(session, agent) { seen.set(session, { agent, at: now() }); while (seen.size > 30) seen.delete(seen.keys().next().value); }
    function laneOf(session, o, minutes) {
      const tracks = (Array.isArray(o.tracks) ? o.tracks : o.track ? [o.track] : []).map((t) => String(t).toUpperCase()).filter((t) => /^[VATF]\d{0,2}$/.test(t));
      const from = Math.max(0, Number(o.from) || 0);
      const to = Number(o.to) > from ? Number(o.to) : Infinity;
      if (!tracks.length && to === Infinity && !from) throw new Error('Cần tracks hoặc from, to để giữ chỗ');
      return { session, agent: (seen.get(session) || {}).agent || session, tracks, from, to, until: now() + Math.max(1, Math.min(60, Number(minutes) || 10)) * 60000 };
    }
    function reserve(session, o) {
      const mine = laneOf(session, o, o.minutes);
      const clash = alive().find((h) => h.session !== session && overlap(h, mine));
      if (clash) throw new Error(`${clash.agent} đang giữ ${words(clash)}`);
      held.push(mine);
      return words(mine);
    }
    const onTrack = (list, t) => !list.length || list.some((x) => t === x || (x.length === 1 && String(t).startsWith(x)));
    const overlap = (a, b) => a.from < b.to && b.from < a.to && (!a.tracks.length || !b.tracks.length || a.tracks.some((t) => onTrack(b.tracks, t)) || b.tracks.some((t) => onTrack(a.tracks, t)));
    const words = (h) => [h.tracks.join(', '), h.to === Infinity ? (h.from ? `từ ${h.from}s` : '') : `${h.from}-${h.to}s`].filter(Boolean).join(' · ');
    // ===== CHIA VIỆC CHO NHIỀU SUBAGENT =====
    function openCrew(session, agent, parts, minutes) {
      const list = (Array.isArray(parts) ? parts : []).filter((p) => p && typeof p === 'object');
      if (list.length < 2) throw new Error('Cần parts: từ 2 phần việc trở lên');
      if (list.length > MOST) throw new Error(`Tối đa ${MOST} subagent cùng lúc`);
      const made = list.map((p, i) => {
        const name = nameOf(p.worker || p.name, `Phần ${i + 1}`);
        const id = crewId(name);
        if (!id) throw new Error(`Tên "${p.worker}" không dùng được`);
        return { id, name, task: String(p.task || '').replace(/\s+/g, ' ').trim().slice(0, 600), ...laneOf(id, p, Math.max(15, Number(minutes) || 30)), agent: name };
      });
      if (new Set(made.map((m) => m.id)).size !== made.length) throw new Error('Mỗi subagent cần một tên khác nhau');
      const others = alive().filter((h) => !crew.has(h.session));
      for (const [i, m] of made.entries()) {
        const hit = made.slice(0, i).find((x) => overlap(x, m)) || others.find((h) => overlap(h, m));
        if (hit) throw new Error(`"${m.name}" và "${hit.agent}" cùng chạm ${words(m) || 'một chỗ'}. Chia lại theo lớp hoặc theo giây`);
      }
      closeCrew();
      for (const m of made) { crew.set(m.id, { name: m.name, task: m.task, by: session, agent, edits: 0, at: 0 }); held.push({ session: m.id, agent: m.name, tracks: m.tracks, from: m.from, to: m.to, until: m.until }); }
      return crewList();
    }
    function closeCrew() { const n = crew.size; held = held.filter((h) => !crew.has(h.session)); crew.clear(); return n; }
    const lane = (session) => alive().find((h) => h.session === session && crew.has(session)) || null;
    const crewList = () => [...crew].map(([id, m]) => { const h = lane(id); return { worker: m.name, task: m.task, tracks: h && h.tracks.length ? h.tracks : undefined, from: h && h.from ? h.from : undefined, to: h && h.to !== Infinity ? h.to : undefined, edits: m.edits, state: !h ? 'hết giờ' : m.done ? 'xong' : m.edits ? 'đang làm' : 'chưa bắt đầu', note: m.note }; });
    function crewDid(session, info = {}) { const m = crew.get(session); if (!m) return; if (info.edit) m.edits += 1; if (info.done !== undefined) m.done = Boolean(info.done); if (info.note) m.note = String(info.note).slice(0, 160); m.at = now(); const h = lane(session); if (h) h.until = Math.max(h.until, now() + 15 * 60000); }
    // Lệnh không ghi lớp hoặc mốc thì mặc định nằm trong phần của subagent đó
    function dress(session, actions) {
      const h = lane(session);
      if (!h) return actions;
      const first = (f) => h.tracks.find((t) => t[0] === f && t.length > 1);
      return actions.map((a) => {
        const t = typeOf(a);
        const b = { ...a };
        if (a.track === undefined) {
          const f = ['add_text', 'batch_captions'].includes(t) ? 'T' : ['add_clip', 'import_media', 'create_scene', 'gen_media'].includes(t) ? (['music', 'sfx'].includes(a.kind) ? 'A' : a.effect || a.filter ? 'F' : 'V') : t === 'add_bgm' ? 'A' : '';
          if (f && first(f)) b.track = first(f);
        }
        if (b.track) b.inLane = true;
        if (h.from && ['add_text', 'add_clip', 'create_scene'].includes(t) && a.start === undefined && a.after === undefined && a.before === undefined) b.start = h.from;
        return b;
      });
    }
    const release = (session) => { const n = held.length; held = held.filter((h) => h.session !== session); return n - held.length; };
    // Sau khi chạy: clip nào đổi mà nằm trong chỗ người khác giữ thì cả loạt bị trả lại
    function touching(before, after, session) {
      const others = alive().filter((h) => h.session !== session);
      if (!others.length) return null;
      const a = new Map(before.map((c) => [c.id, c]));
      const b = new Map(after.map((c) => [c.id, c]));
      for (const id of new Set([...a.keys(), ...b.keys()])) {
        const [x, y] = [a.get(id), b.get(id)];
        if (x && y && JSON.stringify(x) === JSON.stringify(y)) continue;
        for (const c of [x, y].filter(Boolean)) { const h = others.find((q) => onTrack(q.tracks, c.track) && c.start < q.to && end(c) > q.from); if (h) return { agent: h.agent, what: words(h), clip: id }; }
      }
      return null;
    }
    // Một lượt sửa tại một thời điểm, kể cả lượt của AI Editor trong app
    function enter(session, fn) {
      const go = line.then(async () => { actor = session; try { return await fn(); } finally { actor = ''; } });
      line = go.catch(() => {});
      return go;
    }
    // Lý do từ chối trước khi chạy; rỗng là được
    function refuse(state, { session, rev: base, actions }) {
      sync(state);
      const edits = (actions || []).filter((a) => a && !LOOK.has(typeOf(a)));
      if (!edits.length) return '';
      if (edits.some((a) => SWITCH.has(typeOf(a)))) { const h = alive().find((x) => x.session !== session); return h ? `${h.agent} đang giữ ${words(h)} nên chưa đổi dự án hay bản dựng được` : ''; }
      if (base === undefined || base === null || base === '') return '';
      // Subagent có phần riêng chỉ cần làm lại khi chính người dùng vừa sửa
      const who = [...new Set(stale(base, session))].filter((w) => !lane(session) || w === 'user');
      return who.length ? `Bản dựng đã đổi (${who.map((w) => (w === 'user' ? 'người dùng' : (seen.get(w) || {}).agent || w)).join(', ')} vừa sửa). Xem lại clips bên dưới rồi gửi lại lệnh với rev ${rev}` : '';
    }
    const reset = (state) => { print = stamp(state); rev += 1; log = [[rev, actor || 'user']]; closeCrew(); };
    return { lane, dress, openCrew, closeCrew, crewList, crewDid, sync, rev: () => rev, meet, enter, refuse, reserve, release, touching, reset, held: () => alive().map((h) => ({ agent: h.agent, session: h.session, what: words(h), minutes: Math.ceil((h.until - now()) / 60000) })), sessions: () => [...seen].map(([session, x]) => ({ session, agent: x.agent, ago: Math.round((now() - x.at) / 1000) })) };
  }

  // ===== VIỆC CHẠY NỀN =====
  function createJobs({ onChange = () => {}, now = Date.now } = {}) {
    const all = new Map();
    let seq = 0;
    const row = (j) => ({ id: j.id, name: j.name, who: j.who, state: j.state, note: j.note, percent: j.value === null || j.value === undefined ? undefined : Math.round(j.value * 100), secs: Math.round(((j.end || now()) - j.at) / 1000), error: j.error });
    // fn(j): j.say(chữ, 0..1), j.check() ném lỗi khi đã dừng, j.onStop(hàm)
    function start(name, fn, { id = '', who = '' } = {}) {
      const j = { id: id || `viec_${now().toString(36)}_${++seq}`, name, who, state: 'chay', note: 'Đang chuẩn bị', value: null, at: now(), stops: [], stopped: false };
      j.say = (note, v) => { if (note) j.note = String(note).slice(0, 90); if (v !== undefined) j.value = v === null ? null : Math.max(0, Math.min(1, Number(v) || 0)); onChange(); };
      j.check = () => { if (j.stopped) throw new Error('Đã dừng'); };
      j.onStop = (f) => { if (j.stopped) f(); else j.stops.push(f); };
      all.set(j.id, j);
      while (all.size > 40) { const old = [...all.values()].find((x) => x.state !== 'chay'); if (!old) break; all.delete(old.id); }
      onChange();
      j.done = Promise.resolve().then(() => fn(j)).then((r) => { j.check(); j.state = 'xong'; j.value = 1; j.note = 'Xong'; j.result = r; return r; })
        .catch((err) => { j.state = j.stopped ? 'dung' : 'loi'; j.error = j.stopped ? 'Đã dừng' : String((err && err.message) || err); j.note = j.error; throw new Error(j.error); })
        .finally(() => { j.end = now(); onChange(); });
      j.done.catch(() => {});
      return j;
    }
    function stop(id) {
      const j = all.get(id);
      if (!j || j.state !== 'chay') return false;
      j.stopped = true; j.note = 'Đang dừng';
      j.stops.splice(0).forEach((f) => { try { f(); } catch (_) { /* đã dừng */ } });
      onChange();
      return true;
    }
    return { start, stop, get: (id) => all.get(id), list: () => [...all.values()].map(row), active: () => [...all.values()].filter((j) => j.state === 'chay').map(row), row, clear: () => { [...all.values()].filter((j) => j.state !== 'chay').forEach((j) => all.delete(j.id)); onChange(); } };
  }
  return { FrameLabRoom: { create: createRoom, LOOK, nameOf, crewId, MOST }, FrameLabJobs: { create: createJobs } };
});
