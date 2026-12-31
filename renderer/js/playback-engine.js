/* FrameLab Studio - Bộ phát Timeline: mỗi clip một trình phát, nạp sẵn clip kế tiếp, âm thanh giữ nhịp */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tools-core'), require('./dung-core'));
  else root.FrameLabPlayback = factory(root.FrameLabToolsCore, root.FrameLabDungCore);
})(typeof self !== 'undefined' ? self : this, function (Core, Dung) {
  const PRELOAD_SEC = 2.5;
  const KEEP_SEC = 1;
  // Số trình phát được giữ sẵn ngoài các clip đang trên hình; mỗi trình phát video tốn hàng trăm MB
  const SPARE = { video: 2, audio: 4 };
  const HARD_SEEK_SEC = 0.35;
  const HOLD_MS = 600;

  // Đồng hồ bám theo trình phát chuẩn: lệch ít thì chỉnh dần, không bao giờ chạy lùi
  function advanceClock(t, dt, masterDrift) {
    const step = Math.min(0.25, Math.max(0, dt));
    if (masterDrift === null || !Number.isFinite(masterDrift) || Math.abs(masterDrift) > HARD_SEEK_SEC) return t + step;
    return t + Math.max(0, step + Math.max(-step, Math.min(step, masterDrift * 0.12)));
  }

  // Clip lệch nhẹ thì đổi tốc độ một chút thay vì tua, vì tua làm khựng hình và vấp tiếng
  function nudgeRate(baseRate, diff, isAudio) {
    if (Math.abs(diff) < 0.03) return baseRate;
    const limit = isAudio ? 0.02 : 0.08;
    return baseRate * (1 + Math.max(-limit, Math.min(limit, diff * 0.6)));
  }

  function fadeGain(clip, localT) {
    const fi = Number(clip.fadeIn) || 0;
    const fo = Number(clip.fadeOut) || 0;
    let g = 1;
    if (fi > 0 && localT < fi) g = Math.min(g, localT / fi);
    if (fo > 0 && clip.duration - localT < fo) g = Math.min(g, (clip.duration - localT) / fo);
    return Math.max(0, Math.min(1, g));
  }

  function createEngine({ getClips, getUrl, getTrackState, MotionFx, applyAudioFx, onFrame, createPlayer, getTail = () => null, getMix = () => ({ db: 0, pan: 0 }) }) {
    const players = new Map();
    let masterId = null;
    let holdUntil = 0;

    const isMedia = (c) => c.type === 'video' || c.type === 'audio';
    const isActive = (c, t) => t >= c.start && t < c.start + c.duration;
    const rampOf = (c) => (MotionFx && c.speedRamp && c.speedRamp !== 'none' ? c.speedRamp : '');

    function sourceTime(clip, t) {
      const local = Math.max(0, t - clip.start);
      const ramp = rampOf(clip);
      return (Number(clip.trimStart) || 0) + (ramp ? MotionFx.mapSpeedRampTime(ramp, local, clip.duration) : local * (clip.speed || 1));
    }

    function clampToMedia(el, sec) {
      return Number.isFinite(el.duration) ? Math.min(sec, Math.max(0, el.duration - 0.05)) : sec;
    }

    function drop(id) {
      const p = players.get(id);
      if (!p) return;
      players.delete(id);
      if (masterId === id) masterId = null;
      try { p.el.pause(); p.el.removeAttribute('src'); p.el.load(); } catch (_) {}
    }

    function ensure(clip) {
      const url = getUrl(clip);
      if (!url) return null;
      let p = players.get(clip.id);
      if (p && p.url !== url) { drop(clip.id); p = null; }
      if (!p) {
        const el = createPlayer(clip.type);
        p = { el, url, usedAt: 0 };
        for (const ev of ['loadeddata', 'seeked']) el.addEventListener(ev, () => { if (players.get(clip.id) === p) onFrame(); });
        el.src = url;
        players.set(clip.id, p);
        holdUntil = performance.now() + HOLD_MS;
      }
      p.usedAt = performance.now();
      return p.el;
    }

    function seek(el, sec) {
      const target = clampToMedia(el, sec);
      if (Math.abs((el.currentTime || 0) - target) > 0.04) {
        try { el.currentTime = target; } catch (_) {}
      }
    }

    function sweep(clips, t) {
      const alive = new Map(clips.map((c) => [c.id, c]));
      for (const id of [...players.keys()]) if (!alive.has(id)) drop(id);
      const far = { video: [], audio: [] };
      for (const [id, p] of players) {
        const c = alive.get(id);
        if (t < c.start - PRELOAD_SEC - 0.5 || t > c.start + c.duration + KEEP_SEC) far[c.type === 'audio' ? 'audio' : 'video'].push([id, p.usedAt]);
      }
      for (const k of ['video', 'audio']) far[k].sort((x, y) => y[1] - x[1]).slice(SPARE[k]).forEach(([id]) => drop(id));
    }

    function volumeOf(clip, t) {
      const ts = getTrackState(clip.track) || {};
      if (ts.muted || clip.audioBasicEnabled === false) return 0;
      const mix = getMix(clip.track);
      return mix.off ? 0 : Math.max(0, (clip.volume ?? 100) / 100) * fadeGain(clip, t - clip.start) * (clip.duck ? Core.duckGain(clip.duck, t) : 1) * Dung.volGain(clip, t - clip.start) * Dung.gainOf(mix.db);
    }

    // Trình phát giữ nhịp: ưu tiên lớp âm thanh, sau đó tới video có tiếng
    function pickMaster(active) {
      const ok = (c) => c && !rampOf(c) && players.has(c.id) && !players.get(c.id).el.paused && !players.get(c.id).el.seeking;
      const current = active.find((c) => c.id === masterId);
      if (ok(current)) return current;
      const next = active.filter(ok).sort((a, b) => (a.type === 'audio' ? 0 : 1) - (b.type === 'audio' ? 0 : 1) || b.duration - a.duration)[0];
      masterId = next ? next.id : null;
      return next || null;
    }

    function masterDrift(t) {
      const active = getClips().filter((c) => isMedia(c) && !c.disabled && isActive(c, t));
      const m = pickMaster(active);
      if (!m) return null;
      const el = players.get(m.id).el;
      return (el.currentTime - sourceTime(m, t)) / (m.speed || 1);
    }

    function syncPlaying(t) {
      const clips = getClips().filter((c) => isMedia(c) && !c.disabled);
      for (const clip of clips) {
        if (isActive(clip, t)) {
          const el = ensure(clip);
          if (!el) continue;
          const expected = sourceTime(clip, t);
          const ramp = rampOf(clip);
          const loud = volumeOf(clip, t);
          el.volume = Math.min(1, loud);
          applyAudioFx(el, clip, Math.max(1, loud), getMix(clip.track).pan);
          if (Number.isFinite(el.duration) && expected >= el.duration - 0.04) { if (!el.paused) el.pause(); continue; }
          const diff = expected - el.currentTime;
          const base = ramp ? MotionFx.getSpeedAtProgress(ramp, (t - clip.start) / Math.max(0.1, clip.duration)) : (clip.speed || 1);
          const rate = Math.max(0.1, Math.min(10, clip.id === masterId ? base : nudgeRate(base, diff, clip.type === 'audio')));
          if (Math.abs(el.playbackRate - rate) > 0.004) el.playbackRate = rate;
          if (Math.abs(diff) > HARD_SEEK_SEC && !el.seeking) seek(el, expected);
          if (el.paused) el.play().catch(() => {});
        } else {
          const wait = clip.start - t;
          if (wait > 0 && wait <= PRELOAD_SEC) {
            const el = ensure(clip);
            if (el && !el.seeking) { if (!el.paused) el.pause(); seek(el, sourceTime(clip, clip.start)); }
          } else {
            const p = players.get(clip.id);
            if (p && !p.el.paused) p.el.pause();
          }
        }
      }
      sweep(clips, t);
    }

    function pauseAll() {
      masterId = null;
      players.forEach((p) => { if (!p.el.paused) p.el.pause(); });
    }

    // Đặt đúng khung hình khi đang dừng hoặc kéo kim phát
    function syncPaused(t) {
      const clips = getClips().filter((c) => c.type === 'video' && !c.disabled);
      for (const clip of clips) {
        if (t < clip.start || t > clip.start + clip.duration) continue;
        const el = ensure(clip);
        if (el && !el.seeking) seek(el, sourceTime(clip, t));
      }
      const tail = getTail(t);
      const el = tail && ensure(tail);
      if (el && !el.seeking) seek(el, sourceTime(tail, tail.start + tail.duration - 0.03));
      sweep(getClips().filter(isMedia), t);
    }

    // Đợi các clip tại kim phát sẵn sàng rồi mới cho đồng hồ chạy
    async function prepare(t, timeoutMs = 900) {
      const els = [];
      for (const clip of getClips()) {
        if (!isMedia(clip) || clip.disabled || !isActive(clip, t)) continue;
        const el = ensure(clip);
        if (el) { seek(el, sourceTime(clip, t)); els.push(el); }
      }
      const end = performance.now() + timeoutMs;
      while (performance.now() < end && els.some((el) => el.readyState < 3 || el.seeking)) await new Promise((r) => setTimeout(r, 15));
    }

    // Clip vừa vào hình mà chưa giải mã xong thì giữ khung cũ, không chớp đen
    function shouldHold(t) {
      if (performance.now() > holdUntil) return false;
      return getClips().some((c) => c.type === 'video' && !c.disabled && isActive(c, t) && players.has(c.id) && players.get(c.id).el.readyState < 2);
    }

    return {
      ensure,
      get: (id) => (players.get(id) || {}).el || null,
      masterDrift,
      syncPlaying,
      syncPaused,
      pauseAll,
      prepare,
      shouldHold,
      releaseAll: () => [...players.keys()].forEach(drop),
      size: () => players.size
    };
  }

  return { createEngine, advanceClock, nudgeRate, fadeGain };
});
