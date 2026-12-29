// CapCap Gemini Task Live Folder Bridge v1.1
// Enables real-time remote control and live visual co-editing between
// Gemini Task and CapCap Desktop via <CapCap Projects>/_gemini_bridge.
// Agent Pill 3 states:
//   - Gray (idle): no active task
//   - Green (editing): Gemini Task is actively editing
//   - Red (paused): user clicked Agent to stop OR interacted with timeline (auto-resumes after 10s idle)

(function (global) {
  function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, Number(ms) || 0)));
  }

  function buildStateSnapshot(ctx) {
    const { state, $, getTotalDuration } = ctx;
    const isHomeOpen = Boolean($ && $('homeScreen') && $('homeScreen').classList.contains('open'));
    const clips = (state.clips || []).map((c) => ({
      id: c.id,
      track: c.track,
      type: c.type,
      name: c.name || '',
      mediaId: c.mediaId || '',
      filePath: c.filePath || '',
      start: Number((Number(c.start) || 0).toFixed(3)),
      duration: Number((Number(c.duration) || 0).toFixed(3)),
      trimStart: Number((Number(c.trimStart) || 0).toFixed(3)),
      speed: Number(c.speed || 1),
      volumeDb: c.volumeDb !== undefined ? Number(c.volumeDb) : 0,
      disabled: Boolean(c.disabled),
      text: c.text !== undefined ? String(c.text) : undefined,
      fontFamily: c.fontFamily || undefined,
      fontSize: c.fontSize !== undefined ? Number(c.fontSize) : undefined,
      captionAnim: c.captionAnim || undefined,
      color: c.color || undefined,
      yPos: c.yPos !== undefined ? Number(c.yPos) : undefined,
      filter: c.filter || c.filterPreset || undefined,
      effect: c.effect || undefined,
      transition: c.transition || undefined
    }));
    const mediaLibrary = (state.mediaLibrary || []).map((m) => ({
      id: m.id,
      name: m.name || '',
      type: m.type || '',
      filePath: m.filePath || '',
      duration: Number((Number(m.duration) || 0).toFixed(3)),
      width: m.width || 0,
      height: m.height || 0,
      hasAudio: Boolean(m.hasAudio)
    }));

    return {
      screen: isHomeOpen ? 'home' : 'editor',
      project: {
        name: (state.project && state.project.name) || 'CapCap',
        ratio: (state.project && state.project.ratio) || '9:16',
        fps: (state.project && state.project.fps) || 30,
        filePath: state.currentProjectFilePath || ''
      },
      currentTime: Number((Number(state.currentTime) || 0).toFixed(3)),
      totalDuration: Number((typeof getTotalDuration === 'function' ? getTotalDuration() : 0).toFixed(3)),
      isPlaying: Boolean(state.isPlaying),
      selectedClipId: state.selectedClipId || null,
      clipCount: clips.length,
      mediaCount: mediaLibrary.length,
      mediaLibrary,
      clips
    };
  }

  function describeAction(act) {
    if (!act || !act.type) return 'Thao tác không xác định';
    const t = String(act.type).toLowerCase();
    const map = {
      ping: 'Kiểm tra kết nối CapCap',
      create_project: `Tạo dự án mới "${act.name || 'CapCap'}"`,
      open_project: `Mở dự án "${act.name || act.filePath || ''}"`,
      save_project: 'Lưu dự án hiện tại',
      import_media: `Nhập tệp "${String(act.filePath || '').split(/[\\/]/).pop() || 'media'}"`,
      add_clip: `Chèn clip lên ${act.track || 'V1'}`,
      update_clip: `Cập nhật clip ${act.clipId || act.track || ''}`,
      delete_clip: act.clearTrack ? `Xóa toàn bộ track ${act.clearTrack}` : `Xóa clip ${act.clipId || ''}`,
      batch_captions: `Chèn ${Array.isArray(act.captions) ? act.captions.length : 0} dòng phụ đề lên T1`,
      seek: `Chuyển đầu phát tới ${Number(act.time || 0).toFixed(1)}s`,
      play: 'Phát xem trước',
      pause: 'Tạm dừng xem trước',
      select_clip: `Chọn clip ${act.clipId || ''}`,
      capture_snapshot: 'Chụp khung hình xem trước',
      vision_feedback: 'Phân tích khung hình trực quan cho Gemini',
      export_video: 'Xuất video bằng FFmpeg',
      trim_silence: 'Cắt khoảng lặng tự động',
      add_text: `Thêm chữ "${String(act.text || '').slice(0, 24)}"`,
      style_all_text: 'Định dạng toàn bộ phụ đề T1',
      add_bgm: 'Chèn nhạc nền vào A1',
      update_audio: 'Chỉnh thông số âm thanh',
      apply_filter: 'Áp bộ lọc màu lên V1',
      apply_effect: 'Áp hiệu ứng lên V1',
      apply_transition: 'Gắn hiệu ứng chuyển tiếp V1',
      set_speed: `Chỉnh tốc độ ${act.speed || 1}x`,
      cut_range: `Cắt đoạn ${act.start || 0}s - ${act.end || 0}s`,
      set_ratio: `Đổi tỷ lệ ${act.ratio || '9:16'}`
    };
    return map[t] || `Thực thi ${t}`;
  }

  // ===== Danh mục cho Agent: nhận mã, tên tiếng Việt hoặc từ khóa =====
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const SAME = [[/\b(vay may|whip pan|whip|lia may|quet may)\b/g, 'lia may mo'], [/\b(zoom giat|zoom punch|punch in)\b/g, 'dap can canh'], [/\b(giat|shake)\b/g, 'rung'], [/\b(fade in|fade out|crossfade|cross fade)\b/g, 'fade'], [/\b(flash)\b/g, 'chop'], [/\b(spin)\b/g, 'xoay'], [/\b(glitch)\b/g, 'nhieu'], [/\b(light leak)\b/g, 'ro sang']];
  const LOOKS = { transition: ['VIDEO_TRANSITIONS', 'chuyển tiếp'], effect: ['VIDEO_EFFECTS', 'hiệu ứng'], filter: ['COLOR_FILTERS', 'bộ lọc'] };

  function findLook(Catalog, kind, query) {
    const list = (Catalog && Catalog[LOOKS[kind][0]]) || [];
    const raw = String(query === undefined || query === null ? '' : query).trim();
    const byId = list.find((x) => x.id === raw);
    if (byId) return { hit: byId, near: [] };
    const alias = (q) => SAME.reduce((s, [re, to]) => s.replace(re, to), q);
    const q0 = plain(raw);
    const exact = list.find((x) => plain(x.name) === q0 || plain(x.id) === q0) || (q0 && list.find((x) => plain(x.name) === alias(q0)));
    if (exact) return { hit: exact, near: [] };
    const words = alias(q0).split(' ').filter((w) => w.length > 1);
    const near = list.map((x) => { const hay = ` ${plain(x.name)} ${plain(x.id)} ${plain(x.group)} `; return [words.filter((w) => hay.includes(` ${w} `)).length, x]; })
      .filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, 12).map(([, x]) => x);
    return { hit: null, near: near.length ? near : list.slice(0, 12) };
  }

  // Đổi tên thành mã trước khi áp; không có thì báo kiểu gần nhất thay vì áp bừa
  function resolveLooks(Catalog, act, logs) {
    if (!Catalog) return true;
    const t = String(act.type).toLowerCase();
    const pairs = t === 'apply_transition' ? [['transition', 'transitionId', 'transitionName']] : t === 'apply_effect' ? [['effect', 'effectId', 'effectName']]
      : t === 'apply_filter' ? [['filter', 'filterId', 'filterName']] : t === 'update_clip' ? [['transition', 'transition'], ['effect', 'effect'], ['filter', 'filter']] : [];
    let ok = true;
    for (const [kind, key, nameKey] of pairs) {
      const want = act[key] !== undefined ? act[key] : nameKey && act[nameKey];
      if (want === undefined || want === null) continue;
      const { hit, near } = findLook(Catalog, kind, want);
      if (hit) { act[key] = hit.id; continue; }
      logs.push(`Chưa áp ${LOOKS[kind][1]} vì không có "${want}". Kiểu gần nhất: ${near.map((x) => `${x.id} (${x.name})`).join(', ')}`);
      delete act[key];
      if (nameKey) { delete act[nameKey]; ok = false; }
    }
    return ok;
  }

  const agentGuide = (Catalog) => {
    if (!Catalog) return undefined;
    const pick = (list, ids) => ids.map((id) => list.find((x) => x.id === id)).filter(Boolean).map((x) => `${x.id} = ${x.name}`).join('; ');
    return {
      viec: 'Dựng và sửa video ngay trong CapCap bằng capcap_edit, xuất bằng export_video. Không dựng thay bằng ffmpeg hay công cụ khác, trừ khi người dùng yêu cầu làm ngoài CapCap.',
      chuyenTiep: `Có ${Catalog.VIDEO_TRANSITIONS.length - 1} kiểu, không chỉ fade/wipeleft/dissolve. Gắn riêng từng chỗ nối: update_clip {clipId của clip đứng sau, transition}. transition nhận mã, tên tiếng Việt hoặc từ khóa; không khớp sẽ trả về các kiểu gần nhất. Hay dùng: ${pick(Catalog.VIDEO_TRANSITIONS, ['t2_whip', 't2_x_m_whipup', 't2_x_m_whipdiag', 'zoomin', 't2_through', 't2_x_m_doublezoom', 't2_slam', 't2_jolt', 't2_x_m_beat', 't2_speed', 't2_burst', 't2_leak', 't2_digital', 'fadewhite', 'fadeblack', 'smoothleft', 't2_defocus', 't2_x_m_cube'])}`,
      hieuUng: `Có ${Catalog.VIDEO_EFFECTS.length - 1} hiệu ứng, dùng update_clip {clipId, effect} theo mã, tên hoặc từ khóa. Hay dùng: ${pick(Catalog.VIDEO_EFFECTS, ['zoom_in', 'zoom_out', 'shake_soft', 'shake_hard', 'm_beatzoom', 'm_stepzoom', 'flash_white', 'glitch_rgb', 'vignette_dark'])}`,
      boLoc: `Có ${Catalog.COLOR_FILTERS.length - 1} bộ lọc màu (Fujifilm, Kodak, điện ảnh, vintage...), dùng update_clip {clipId, filter} theo mã, tên hoặc từ khóa.`,
      lopRieng: 'Kết hợp nhiều hiệu ứng, bộ lọc: add_clip {effect hoặc filter, start, duration, strength 0-100} không kèm mediaId sẽ tạo một lớp riêng phủ lên mọi hình bên dưới; thêm nhiều lớp cùng lúc sẽ chồng lên nhau. Xóa bằng delete_clip.',
      tocDo: 'Speed ramp: thêm nhiều clip cùng nguồn sát nhau, mỗi clip có trimStart, duration và speed riêng (0.2 đến 5).',
      khongChu: 'Bản không chữ: delete_clip {clearTrack: "T1"} cho từng track chữ rồi export_video với tên khác.'
    };
  };

  const agentNote = (status, sec) => (status === 'paused_manual'
    ? 'Người dùng đã bấm dừng Agent. Vẫn gửi lệnh bằng capcap_edit: lệnh được xếp hàng và tự chạy khi họ bấm lại ô Agent trên thanh tiêu đề. Nhắc họ bấm rồi chờ bằng capcap_result; không chuyển sang dựng ngoài CapCap.'
    : status === 'paused_timeline'
      ? `Người dùng vừa thao tác trên timeline, Agent tự chạy tiếp sau ${sec} giây. Cứ gửi lệnh bình thường.`
      : 'Sẵn sàng nhận lệnh.');

  function resolveTargetClips(state, act) {
    if (act.clipId) {
      const found = (state.clips || []).find((c) => c.id === act.clipId);
      return found ? [found] : [];
    }
    if (act.track) {
      const list = (state.clips || [])
        .filter((c) => c.track === act.track)
        .sort((a, b) => (Number(a.start) || 0) - (Number(b.start) || 0));
      if (act.index !== undefined && act.index !== null) {
        const idx = Number(act.index);
        return list[idx] ? [list[idx]] : [];
      }
      return list;
    }
    if (state.selectedClipId) {
      const sel = (state.clips || []).find((c) => c.id === state.selectedClipId);
      return sel ? [sel] : [];
    }
    return [];
  }

  async function executeBridgeActions(ctx, actions, options = {}) {
    const {
      $, state, api, Pro,
      pushHistory, addMediaItems, addMediaToTimeline, addTextClip,
      loadProjectIntoEditor, createNewProjectAndEnter, saveCurrentProjectSilently,
      togglePlay, getTotalDuration, getExportDimensions,
      renderTimeline, renderMediaPanel, renderInspector, renderPreview, showToast,
      aiEditorExecuteActions
    } = ctx;

    const list = Array.isArray(actions) ? actions : [];
    const logs = [];
    const artifacts = { snapshots: [], exports: [] };
    const stepDelayMs = options.stepDelayMs !== undefined ? Number(options.stepDelayMs) : 160;
    const onStep = typeof options.onStep === 'function' ? options.onStep : () => {};

    const beforeClipsSnapshot = JSON.parse(JSON.stringify(state.clips || []));
    let historySaved = false;
    const ensureHistory = () => {
      if (!historySaved && typeof pushHistory === 'function') {
        pushHistory(`${options.agent || 'Gemini'} Agent`);
        historySaved = true;
      }
    };

    const refreshAll = () => {
      if (typeof renderTimeline === 'function') renderTimeline();
      if (typeof renderMediaPanel === 'function') renderMediaPanel();
      if (typeof renderInspector === 'function') renderInspector();
      if (typeof renderPreview === 'function') renderPreview();
    };

    for (let i = 0; i < list.length; i++) {
      if (!list[i] || !list[i].type) continue;
      const act = { ...list[i] };
      if (typeof options.beforeStep === 'function') {
        await options.beforeStep(i + 1, list.length, act);
      }
      const t = String(act.type).toLowerCase();
      onStep(i + 1, list.length, describeAction(act), act);

      const known = resolveLooks(ctx.Catalog, act, logs);

      if (!known) {
        // đã ghi kiểu gần nhất vào nhật ký
      } else if (t === 'ping') {
        logs.push('Pong: CapCap đang hoạt động và sẵn sàng nhận lệnh');
      } else if (t === 'create_project') {
        if (typeof createNewProjectAndEnter === 'function') {
          if (state.clips.length > 0 && typeof saveCurrentProjectSilently === 'function') await saveCurrentProjectSilently();
          createNewProjectAndEnter(act.ratio || '9:16');
          if (act.name) {
            state.project.name = String(act.name);
            if ($ && $('projectTitleInput')) $('projectTitleInput').value = state.project.name;
          }
          if (act.fps) state.project.fps = Number(act.fps) || 30;
          if (typeof saveCurrentProjectSilently === 'function') await saveCurrentProjectSilently();
          logs.push(`Đã tạo và mở dự án "${state.project.name}"`);
        }
      } else if (t === 'open_project') {
        let targetPath = act.filePath || '';
        if (!targetPath && act.name && api && api.listRecentProjects) {
          const recents = await api.listRecentProjects().catch(() => []);
          const q = String(act.name).toLowerCase();
          const hit = recents.find((p) => String(p.name || '').toLowerCase() === q || String(p.name || '').toLowerCase().includes(q));
          if (hit) targetPath = hit.filePath;
        }
        if (targetPath && api && api.openProjectByPath) {
          const opened = await api.openProjectByPath(targetPath);
          if (opened && opened.data && typeof loadProjectIntoEditor === 'function') {
            if (state.clips.length > 0 && typeof saveCurrentProjectSilently === 'function') await saveCurrentProjectSilently();
            loadProjectIntoEditor(opened.data, opened.filePath);
            logs.push(`Đã mở dự án "${state.project.name}"`);
          } else {
            logs.push(`Không thể mở dự án tại ${targetPath}`);
          }
        } else {
          logs.push('Không tìm thấy dự án khớp yêu cầu');
        }
      } else if (t === 'save_project') {
        if (typeof saveCurrentProjectSilently === 'function') {
          const saved = await saveCurrentProjectSilently();
          logs.push(saved && saved.filePath ? `Đã lưu dự án tại ${saved.filePath}` : 'Đã lưu dự án');
        }
      } else if (t === 'import_media') {
        const fp = String(act.filePath || '').trim();
        if (!fp) {
          logs.push('Bỏ qua import_media vì thiếu filePath');
        } else if (api && api.bridgeProbeFile) {
          const probed = await api.bridgeProbeFile(fp);
          if (!probed || !probed.ok) {
            logs.push(`Không tìm thấy tệp media: ${fp}`);
          } else {
            const addedItems = typeof addMediaItems === 'function' ? addMediaItems([probed]) : [];
            const item = addedItems[0];
            logs.push(`Đã nhập media "${probed.name}" vào Kho dự án`);
            if (item && act.addToTimeline !== false && typeof addMediaToTimeline === 'function') {
              const dropStart = act.start !== undefined && act.start !== null ? Number(act.start) : null;
              addMediaToTimeline(item.id, dropStart, act.track || null);
              const created = (state.clips || []).find((c) => c.id === state.selectedClipId);
              if (created) {
                if (act.duration !== undefined && Number(act.duration) > 0) created.duration = Number(act.duration);
                if (act.volumeDb !== undefined) {
                  const db = Math.max(-60, Math.min(20, Number(act.volumeDb)));
                  created.volumeDb = db;
                  created.volume = db <= -59.5 ? 0 : Math.round(Math.pow(10, db / 20) * 100);
                }
                if (act.speed !== undefined) created.speed = Math.max(0.2, Math.min(5, Number(act.speed) || 1));
              }
              logs.push(`Đã đặt "${probed.name}" lên dòng thời gian`);
            }
          }
        }
      } else if (t === 'add_clip' && (act.effect || act.filter) && !act.mediaId && !act.mediaName) {
        // Lớp hiệu ứng hoặc bộ lọc riêng, chồng được nhiều lớp
        const kind = act.effect ? 'effect' : 'filter';
        const { hit, near } = findLook(ctx.Catalog, kind, act[kind]);
        if (!hit || !ctx.addLook) logs.push(`Chưa thêm lớp vì không có "${act[kind]}". Kiểu gần nhất: ${near.map((q) => `${q.id} (${q.name})`).join(', ')}`);
        else {
          const c = ctx.addLook(kind, hit.id, act.start !== undefined ? { start: Number(act.start) || 0, duration: Number(act.duration) || 3 } : null);
          if (c && act.strength !== undefined) c.strength = Math.max(0, Math.min(100, Number(act.strength)));
          logs.push(c ? `Đã thêm lớp ${kind === 'effect' ? 'hiệu ứng' : 'bộ lọc'} ${hit.name} trên ${c.track}, ${c.start}s dài ${c.duration}s` : 'Chưa có video để thêm lớp');
        }
      } else if (t === 'add_clip') {
        let media = null;
        if (act.mediaId) media = (state.mediaLibrary || []).find((m) => m.id === act.mediaId);
        if (!media && act.mediaName) {
          const q = String(act.mediaName).toLowerCase();
          media = (state.mediaLibrary || []).find((m) => String(m.name || '').toLowerCase().includes(q));
        }
        if (media && typeof addMediaToTimeline === 'function') {
          const dropStart = act.start !== undefined && act.start !== null ? Number(act.start) : null;
          addMediaToTimeline(media.id, dropStart, act.track || null);
          const created = (state.clips || []).find((c) => c.id === state.selectedClipId);
          if (created) {
            if (act.duration !== undefined && Number(act.duration) > 0) created.duration = Number(act.duration);
            if (act.trimStart !== undefined) created.trimStart = Math.max(0, Number(act.trimStart) || 0);
            if (act.volumeDb !== undefined) {
              const db = Math.max(-60, Math.min(20, Number(act.volumeDb)));
              created.volumeDb = db;
              created.volume = db <= -59.5 ? 0 : Math.round(Math.pow(10, db / 20) * 100);
            }
            if (act.speed !== undefined) created.speed = Math.max(0.2, Math.min(5, Number(act.speed) || 1));
          }
          logs.push(`Đã chèn clip "${media.name}" lên ${created ? created.track : (act.track || 'V1')}`);
        } else {
          logs.push('Không tìm thấy media trong kho để chèn clip');
        }
      } else if (t === 'update_clip') {
        const targets = resolveTargetClips(state, act);
        if (targets.length > 0) {
          ensureHistory();
          targets.forEach((c) => {
            if (act.start !== undefined) c.start = Math.max(0, Number(act.start));
            if (act.duration !== undefined) c.duration = Math.max(0.1, Number(act.duration));
            if (act.trimStart !== undefined) c.trimStart = Math.max(0, Number(act.trimStart));
            if (act.text !== undefined) { if (global.CapCapMotion) global.CapCapMotion.setText(c, String(act.text)); else c.text = String(act.text); }
            if (act.fontFamily !== undefined) c.fontFamily = String(act.fontFamily);
            if (act.fontSize !== undefined) c.fontSize = Number(act.fontSize);
            if (act.color !== undefined) c.color = String(act.color);
            if (act.strokeWidth !== undefined) c.strokeWidth = Number(act.strokeWidth);
            if (act.strokeColor !== undefined) c.strokeColor = String(act.strokeColor);
            if (act.yPos !== undefined) c.yPos = Number(act.yPos);
            if (act.wrapWidth !== undefined) c.wrapWidth = Math.max(10, Math.min(100, Number(act.wrapWidth) || 90));
            if (act.captionAnim !== undefined) { c.captionAnim = String(act.captionAnim); c.karaoke = c.captionAnim === 'karaoke' || Boolean(act.karaoke); }
            if (act.motion !== undefined && global.CapCapMotion) c.mg = global.CapCapMotion.create(String(act.motion), c);
            if (act.scale !== undefined) c.scale = Number(act.scale);
            if (act.posX !== undefined) c.posX = Number(act.posX);
            if (act.posY !== undefined) c.posY = Number(act.posY);
            if (act.opacity !== undefined) c.opacity = Math.max(0, Math.min(100, Number(act.opacity)));
            if (act.speed !== undefined) c.speed = Math.max(0.2, Math.min(5, Number(act.speed) || 1));
            if (act.volumeDb !== undefined) {
              const db = Math.max(-60, Math.min(20, Number(act.volumeDb)));
              c.volumeDb = db;
              c.volume = db <= -59.5 ? 0 : Math.round(Math.pow(10, db / 20) * 100);
            }
            if (act.fadeIn !== undefined) c.fadeIn = Math.max(0, Number(act.fadeIn));
            if (act.fadeOut !== undefined) c.fadeOut = Math.max(0, Number(act.fadeOut));
            if (act.denoise !== undefined) c.denoise = Boolean(act.denoise);
            if (act.stabilize !== undefined) { const mode = { nhe: 'light', vua: 'mid', manh: 'strong', 'khoa may': 'lock' }[plain(act.stabilize)] || (['light', 'mid', 'strong', 'lock'].includes(act.stabilize) ? act.stabilize : 'mid'); c.stabilize = Boolean(act.stabilize) && !['none', 'off', 'false'].includes(String(act.stabilize)); c.stab = { crop: 15, ...(c.stab || {}), mode }; }
            if (act.voiceEnhance !== undefined) c.voiceEnhance = Boolean(act.voiceEnhance);
            if (act.filter !== undefined) c.filterPreset = String(act.filter);
            if (act.effect !== undefined) c.effect = String(act.effect);
            if (act.transition !== undefined) c.transition = String(act.transition);
            if (act.disabled !== undefined) c.disabled = Boolean(act.disabled);
          });
          state.selectedClipId = targets[0].id;
          logs.push(`Đã cập nhật ${targets.length} clip`);
        } else {
          logs.push('Không tìm thấy clip cần cập nhật');
        }
      } else if (t === 'delete_clip') {
        ensureHistory();
        const before = state.clips.length;
        if (act.clearTrack) {
          state.clips = state.clips.filter((c) => c.track !== act.clearTrack);
        } else if (act.clipId) {
          state.clips = state.clips.filter((c) => c.id !== act.clipId);
        } else if (state.selectedClipId) {
          state.clips = state.clips.filter((c) => c.id !== state.selectedClipId);
        }
        if (state.selectedClipId && !state.clips.some((c) => c.id === state.selectedClipId)) {
          state.selectedClipId = null;
        }
        logs.push(`Đã xóa ${before - state.clips.length} clip`);
      } else if (t === 'batch_captions') {
        const captions = Array.isArray(act.captions) ? act.captions : [];
        if (captions.length > 0 && typeof addTextClip === 'function') {
          ensureHistory();
          if (act.clearExisting) {
            state.clips = state.clips.filter((c) => c.track !== 'T1');
          }
          const preset = Pro && Pro.QUICK_TEXT_PRESETS
            ? Pro.QUICK_TEXT_PRESETS.find((p) => p.id === act.preset)
            : null;
          for (const cap of captions) {
            if (!cap || !String(cap.text || '').trim()) continue;
            const startSec = Math.max(0, Number(cap.start) || 0);
            const dur = Math.max(0.2, Number(cap.duration) || 2);
            const fontId = cap.fontFamily || act.fontFamily || (preset && preset.fontFamily) || null;
            addTextClip(String(cap.text).trim(), startSec, dur, fontId);
            const added = (state.clips || []).find((c) => c.id === state.selectedClipId);
            if (added) {
              added.caption = true;
              if (cap.captionAnim || act.captionAnim || (preset && preset.captionAnim)) {
                added.captionAnim = cap.captionAnim || act.captionAnim || preset.captionAnim;
                added.karaoke = added.captionAnim === 'karaoke';
              }
              if (cap.fontSize || act.fontSize || (preset && preset.fontSize)) {
                added.fontSize = Number(cap.fontSize || act.fontSize || preset.fontSize);
              }
              if (cap.color || act.color) added.color = cap.color || act.color;
              if (cap.yPos !== undefined || act.yPos !== undefined) {
                added.yPos = Number(cap.yPos !== undefined ? cap.yPos : act.yPos);
              }
              if (preset) {
                added.strokeWidth = preset.strokeWidth;
                added.strokeColor = preset.strokeColor;
              }
            }
          }
          logs.push(`Đã chèn ${captions.length} dòng phụ đề lên lớp T1`);
        }
      } else if (t === 'seek') {
        state.currentTime = Math.max(0, Number(act.time) || 0);
        logs.push(`Đã chuyển đầu phát tới ${state.currentTime.toFixed(2)}s`);
      } else if (t === 'play') {
        if (!state.isPlaying && typeof togglePlay === 'function') togglePlay();
        logs.push('Đã bật phát xem trước');
      } else if (t === 'pause') {
        if (state.isPlaying && typeof togglePlay === 'function') togglePlay();
        logs.push('Đã tạm dừng xem trước');
      } else if (t === 'select_clip') {
        const hit = (state.clips || []).find((c) => c.id === act.clipId);
        if (hit) {
          state.selectedClipId = hit.id;
          state.currentTime = Number(hit.start) || 0;
          logs.push(`Đã chọn clip "${hit.name || hit.id}"`);
        }
      } else if (t === 'capture_snapshot') {
        if (act.time !== undefined && act.time !== null) {
          state.currentTime = Math.max(0, Number(act.time));
          if (typeof renderPreview === 'function') renderPreview();
          await waitMs(80);
        }
        const canvas = $ && $('previewCanvas');
        if (canvas && api && api.bridgeSaveSnapshot) {
          const dataUrl = ctx.captureFrame ? ctx.captureFrame('image/jpeg', 0.88) : canvas.toDataURL('image/jpeg', 0.88);
          const snapRes = await api.bridgeSaveSnapshot({
            dataUrl,
            filename: act.filename || `snap_${Date.now()}.jpg`
          });
          if (snapRes && snapRes.ok) {
            artifacts.snapshots.push(snapRes.filePath);
            logs.push(`Đã chụp khung hình tại ${state.currentTime.toFixed(2)}s: ${snapRes.filePath}`);
          } else {
            logs.push('Không chụp được khung hình xem trước');
          }
        }
      } else if (t === 'vision_feedback') {
        if (act.time !== undefined && act.time !== null) {
          state.currentTime = Math.max(0, Number(act.time));
          if (typeof renderPreview === 'function') renderPreview();
          await waitMs(80);
        }
        const canvas = $ && $('previewCanvas');
        const AiAuto = global.CapCapAiAutomation || null;
        if (canvas && api && api.bridgeSaveVisionFeedback) {
          const dataUrl = ctx.captureFrame ? ctx.captureFrame('image/png') : canvas.toDataURL('image/png');
          const report = AiAuto ? AiAuto.analyzePreviewLayoutForVision(canvas.width, canvas.height, state.renderedLayers, state.clips, state.currentTime) : { time: state.currentTime };
          const vfRes = await api.bridgeSaveVisionFeedback({ dataUrl, report });
          if (vfRes && vfRes.ok) {
            artifacts.snapshots.push(vfRes.imagePath);
            logs.push(`Đã gửi Vision Feedback: ${vfRes.reportPath}`);
          }
        }
      } else if (t === 'export_video') {
        if (api && api.exportTimeline) {
          if (typeof ctx.ensureCaptionFonts === 'function') await ctx.ensureCaptionFonts();
          if (ctx.collectExportClips().videoClips.length === 0) {
            logs.push('Không thể xuất video vì chưa có clip đang bật trên V1');
          } else {
            const dims = typeof getExportDimensions === 'function' ? getExportDimensions() : [1080, 1920];
            const baseName = String(act.filename || state.project.name || 'CapCap-Export').replace(/[\\/:*?"<>|]/g, '_');
            const outPath = `${options.bridgeDir || ''}/exports/${baseName.endsWith('.mp4') ? baseName : `${baseName}.mp4`}`;
            const job = {
              outputPath: outPath,
              width: Number(act.width) || dims[0],
              height: Number(act.height) || dims[1],
              fps: Number(act.fps) || (state.project && state.project.fps) || 30,
              codec: act.codec || 'libx264',
              crf: Number(act.crf) || 20,
              targetLoudness: Number((state.settings && state.settings.targetLoudness) || -16),
              totalDuration: typeof getTotalDuration === 'function' ? getTotalDuration() : 0,
              ...ctx.collectExportClips()
            };
            if (ctx.renderMotionClips) job.motionClips = await ctx.renderMotionClips(job);
            const expRes = await api.exportTimeline(job);
            if (expRes && expRes.ok) {
              artifacts.exports.push(expRes.outputPath);
              logs.push(`Đã xuất video thành công: ${expRes.outputPath}`);
            } else {
              logs.push(`Xuất video không thành công${expRes && expRes.error ? `: ${expRes.error}` : ''}`);
            }
          }
        }
      } else if (typeof aiEditorExecuteActions === 'function') {
        const subLogs = await aiEditorExecuteActions([act]);
        if (Array.isArray(subLogs)) logs.push(...subLogs);
      } else {
        logs.push(`Chưa hỗ trợ lệnh: ${t}`);
      }

      refreshAll();
      if (stepDelayMs > 0 && i < list.length - 1) {
        await waitMs(stepDelayMs);
      }
    }

    const AiAuto = global.CapCapAiAutomation || null;
    const switchedProject = list.some((a) => a && /^(create|open)_project$/i.test(String(a.type || '')));
    const diff = AiAuto && !switchedProject ? AiAuto.computeTimelineDiff(beforeClipsSnapshot, state.clips || []) : { changed: false, summary: '' };
    if (diff.changed && typeof ctx.onGeminiDiffReady === 'function') {
      ctx.onGeminiDiffReady(beforeClipsSnapshot, diff, options.agent || 'Gemini');
    }

    if (logs.length > 0 && typeof showToast === 'function' && options.silentToast !== true) {
      showToast(`Agent đã thực thi ${logs.length} thao tác`);
    }

    return { logs, artifacts, diff };
  }

  function createAgentController(options = {}) {
    const timelineResumeMs = Math.max(50, Number(options.timelineResumeMs) || 10000);
    const onChange = typeof options.onChange === 'function' ? options.onChange : () => {};

    let status = 'idle'; // 'idle' | 'editing' | 'paused_manual' | 'paused_timeline'
    let resumeAt = 0;
    let resumeTimer = null;
    let tickTimer = null;
    const waiters = [];

    function clearTimers() {
      if (resumeTimer) { clearTimeout(resumeTimer); resumeTimer = null; }
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
      resumeAt = 0;
    }

    function flushWaiters() {
      while (waiters.length > 0) {
        const fn = waiters.shift();
        try { fn(); } catch (_) {}
      }
    }

    function getResumeInSec() {
      if (status !== 'paused_timeline' || !resumeAt) return 0;
      return Math.max(0, Math.ceil((resumeAt - Date.now()) / 1000));
    }

    function getVisualState() {
      if (status === 'editing') return 'editing';
      if (status === 'paused_manual' || status === 'paused_timeline') return 'paused';
      return 'idle';
    }

    function notify() {
      onChange({
        status,
        visual: getVisualState(),
        resumeInSec: getResumeInSec()
      });
    }

    function setEditing(isEditing) {
      if (isEditing) {
        if (status === 'idle') {
          status = 'editing';
          notify();
        }
      } else if (status === 'editing') {
        status = 'idle';
        notify();
      }
    }

    function pauseManual() {
      clearTimers();
      status = 'paused_manual';
      notify();
    }

    function pauseByTimelineActivity(hasPendingWork) {
      if (status === 'paused_manual') return;
      clearTimers();
      status = 'paused_timeline';
      resumeAt = Date.now() + timelineResumeMs;
      notify();

      tickTimer = setInterval(() => {
        if (status !== 'paused_timeline') {
          clearTimers();
          return;
        }
        notify();
      }, 1000);

      resumeTimer = setTimeout(() => {
        clearTimers();
        if (status === 'paused_timeline') {
          const shouldEdit = typeof hasPendingWork === 'function' ? Boolean(hasPendingWork()) : Boolean(hasPendingWork);
          status = shouldEdit ? 'editing' : 'idle';
          notify();
          flushWaiters();
        }
      }, timelineResumeMs);
    }

    function resume(hasPendingWork) {
      clearTimers();
      const shouldEdit = typeof hasPendingWork === 'function' ? Boolean(hasPendingWork()) : Boolean(hasPendingWork);
      status = shouldEdit ? 'editing' : 'idle';
      notify();
      flushWaiters();
    }

    function toggleManual(hasPendingWork) {
      if (status === 'paused_manual' || status === 'paused_timeline') {
        resume(hasPendingWork);
        return status;
      }
      pauseManual();
      return status;
    }

    function isPaused() {
      return status === 'paused_manual' || status === 'paused_timeline';
    }

    function waitIfPaused() {
      if (!isPaused()) return Promise.resolve();
      return new Promise((resolve) => {
        waiters.push(resolve);
      });
    }

    function dispose() {
      clearTimers();
      flushWaiters();
    }

    return {
      getStatus: () => status,
      getVisualState,
      getResumeInSec,
      isPaused,
      setEditing,
      pauseManual,
      pauseByTimelineActivity,
      resume,
      toggleManual,
      waitIfPaused,
      dispose
    };
  }

  function init(ctx) {
    const { $, api, showToast } = ctx;
    if (!api || !api.bridgeStart) return null;

    let active = false;
    let bridgeDir = '';
    let publishTimer = null;
    let busy = false;
    let lastStepText = '';
    const queue = [];

    const pillBtn = $ && $('btnGeminiBridgeTop');
    const pillLabel = $ && $('geminiBridgeLabel');

    let liveBanner = typeof document !== 'undefined' ? document.getElementById('geminiLiveBanner') : null;
    if (!liveBanner && typeof document !== 'undefined') {
      liveBanner = document.createElement('div');
      liveBanner.id = 'geminiLiveBanner';
      liveBanner.className = 'gemini-live-banner';
      liveBanner.innerHTML = '<span class="gemini-live-pulse"></span><span id="geminiLiveText">Agent đang chỉnh trực tiếp...</span>';
      document.body.appendChild(liveBanner);
    }

    let virtualCursor = typeof document !== 'undefined' ? document.getElementById('geminiVirtualCursor') : null;
    if (!virtualCursor && typeof document !== 'undefined') {
      virtualCursor = document.createElement('div');
      virtualCursor.id = 'geminiVirtualCursor';
      virtualCursor.className = 'gemini-virtual-cursor';
      virtualCursor.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="#22c55e" stroke="#052e16" stroke-width="1.6"><path d="M4 3l7.2 17.5 2.6-6.2 6.2-2.6L4 3z"/></svg><span class="gemini-cursor-tag" id="geminiCursorTag">Agent</span>';
      document.body.appendChild(virtualCursor);
    }

    function resolveCursorTarget(act) {
      if (typeof document === 'undefined' || !act) return null;
      const t = String(act.type || '').toLowerCase();
      const centerOf = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 && r.height <= 0) return null;
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      };
      if (act.clipId) {
        const clipEl = document.querySelector(`[data-clip-id="${act.clipId}"]`);
        if (clipEl) return centerOf(clipEl);
      }
      if (t === 'export_video') return centerOf($ && $('btnExportTop'));
      if (t === 'play' || t === 'pause') return centerOf($ && $('btnPlayPause'));
      if (t === 'capture_snapshot' || t === 'capture_cover') return centerOf($ && $('previewCanvas'));
      if (t === 'seek') {
        const ruler = $ && $('timeRuler');
        if (ruler) {
          const r = ruler.getBoundingClientRect();
          const px = Math.min(r.width - 12, Math.max(12, (Number(act.time) || 0) * ((ctx.state && ctx.state.pxPerSec) || 60)));
          return { x: Math.round(r.left + px), y: Math.round(r.top + r.height / 2) };
        }
      }
      const trackName = act.track || ((t === 'add_text' || t === 'batch_captions' || t === 'style_all_text') ? 'T1' : ((t === 'add_bgm' || t === 'update_audio' || t === 'spectral_denoise') ? 'A1' : 'V1'));
      const lane = document.querySelector(`.track-lane[data-track="${trackName}"]`) || document.querySelector('.track-lane');
      if (lane) {
        const r = lane.getBoundingClientRect();
        const sc = $ && $('timelineScroll');
        const startSec = Number(act.start !== undefined ? act.start : ((ctx.state && ctx.state.currentTime) || 0));
        const rawX = r.left + startSec * ((ctx.state && ctx.state.pxPerSec) || 60) + 32;
        const minX = sc ? sc.getBoundingClientRect().left + 24 : r.left + 24;
        const maxX = sc ? sc.getBoundingClientRect().right - 24 : r.right - 24;
        return { x: Math.round(Math.max(minX, Math.min(maxX, rawX))), y: Math.round(r.top + r.height / 2) };
      }
      return centerOf($ && $('previewCanvas'));
    }

    async function moveVirtualCursorTo(act, labelText) {
      if (!virtualCursor || typeof document === 'undefined') return;
      const pt = resolveCursorTarget(act);
      if (!pt) return;
      const tagEl = document.getElementById('geminiCursorTag');
      if (tagEl) tagEl.textContent = labelText ? String(labelText).slice(0, 26) : 'Agent';
      virtualCursor.classList.add('visible');
      virtualCursor.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
      await waitMs(220);
      const ripple = document.createElement('div');
      ripple.className = 'gemini-cursor-ripple';
      ripple.style.left = `${pt.x}px`;
      ripple.style.top = `${pt.y}px`;
      document.body.appendChild(ripple);
      setTimeout(() => { try { ripple.remove(); } catch (_) {} }, 460);
    }

    function hideVirtualCursor() {
      if (virtualCursor) virtualCursor.classList.remove('visible');
    }

    const hasPendingWork = () => busy || queue.length > 0;

    function showLiveBanner(text, paused = false) {
      if (!liveBanner) return;
      const textEl = document.getElementById('geminiLiveText');
      if (textEl) textEl.textContent = text;
      liveBanner.classList.toggle('paused', Boolean(paused));
      liveBanner.classList.add('open');
    }

    function hideLiveBanner() {
      if (!liveBanner) return;
      liveBanner.classList.remove('open');
      liveBanner.classList.remove('paused');
    }

    const agentCtrl = createAgentController({
      timelineResumeMs: 10000,
      onChange: ({ status, visual, resumeInSec }) => {
        if (pillBtn) {
          pillBtn.classList.remove('state-idle', 'state-editing', 'state-paused');
          pillBtn.classList.add(`state-${visual}`);
          if (status === 'paused_timeline') {
            pillBtn.title = `Agent tạm dừng do bạn đang thao tác timeline · Tự tiếp tục sau ${resumeInSec}s. Bấm để tiếp tục ngay`;
          } else if (status === 'paused_manual') {
            pillBtn.title = 'Agent đang tạm dừng theo yêu cầu của bạn. Bấm để tiếp tục';
          } else if (status === 'editing') {
            pillBtn.title = 'Agent Gemini Task đang chỉnh sửa trực tiếp. Bấm để dừng ngay';
          } else {
            pillBtn.title = 'Agent Gemini Task đang chờ lệnh. Bấm để khóa tạm thời, chuột phải mở thư mục cầu nối';
          }
        }
        if (pillLabel) pillLabel.textContent = 'Agent';

        if (status === 'paused_timeline' && hasPendingWork()) {
          hideVirtualCursor();
          showLiveBanner(`Agent tạm dừng vì bạn đang thao tác timeline · Tự tiếp tục sau ${resumeInSec}s`, true);
        } else if (status === 'paused_manual' && hasPendingWork()) {
          hideVirtualCursor();
          showLiveBanner('Agent đã dừng theo yêu cầu · Bấm ô Agent để tiếp tục', true);
        } else if (status === 'editing' && lastStepText) {
          showLiveBanner(lastStepText, false);
        } else if (!hasPendingWork()) {
          hideVirtualCursor();
          hideLiveBanner();
        }

        scheduleStatePublish(120);
        if (!agentCtrl.isPaused() && queue.length > 0 && !busy) {
          processQueue();
        }
      }
    });

    function fullState() {
      const snap = buildStateSnapshot(ctx);
      const status = agentCtrl.getStatus();
      snap.resumeInSec = agentCtrl.getResumeInSec();
      // Dừng do người dùng chạm timeline sẽ tự hết, nên không báo ra ngoài là đang tạm dừng
      snap.agentStatus = status === 'paused_timeline' ? 'ready_soon' : status;
      snap.agentVisual = status === 'paused_timeline' ? 'idle' : agentCtrl.getVisualState();
      snap.agentNote = agentNote(status, snap.resumeInSec);
      snap.guide = agentGuide(ctx.Catalog);
      return snap;
    }

    async function publishStateNow() {
      if (!api || !api.bridgePublishState) return;
      try { await api.bridgePublishState(fullState()); } catch (_) {}
    }

    function scheduleStatePublish(delay = 320) {
      clearTimeout(publishTimer);
      publishTimer = setTimeout(publishStateNow, delay);
    }

    async function processQueue() {
      if (busy || queue.length === 0) return;
      if (agentCtrl.isPaused()) return;
      busy = true;
      agentCtrl.setEditing(true);

      while (queue.length > 0) {
        await agentCtrl.waitIfPaused();
        agentCtrl.setEditing(true);
        const job = queue.shift();
        const { id, payload } = job;
        const actions = Array.isArray(payload && payload.actions)
          ? payload.actions
          : (payload && payload.type ? [payload] : []);
        lastStepText = (payload && payload.label) || 'Agent đang chỉnh trực tiếp...';
        showLiveBanner(lastStepText, false);

        try {
          const res = await executeBridgeActions(ctx, actions, {
            stepDelayMs: payload && payload.stepDelayMs !== undefined ? payload.stepDelayMs : 220,
            bridgeDir: job.bridgeDir || bridgeDir,
            agent: payload && payload.agent === 'Claude' ? 'Claude' : 'Gemini',
            beforeStep: async (_idx, _total, act) => {
              await agentCtrl.waitIfPaused();
              agentCtrl.setEditing(true);
              await moveVirtualCursorTo(act, describeAction(act));
            },
            onStep: (idx, total, desc) => {
              lastStepText = `Agent đang edit · ${idx}/${total}: ${desc}`;
              if (!agentCtrl.isPaused()) showLiveBanner(lastStepText, false);
            }
          });
          const stateSummary = fullState();
          await api.bridgePublishState(stateSummary);
          await api.bridgeWriteResult(id, {
            ok: true,
            logs: res.logs,
            artifacts: res.artifacts,
            stateSummary
          });
        } catch (err) {
          await api.bridgeWriteResult(id, {
            ok: false,
            error: String((err && err.message) || err || 'Lỗi thực thi lệnh Agent')
          });
        }
      }

      busy = false;
      lastStepText = '';
      hideVirtualCursor();
      if (!agentCtrl.isPaused()) {
        agentCtrl.setEditing(false);
        hideLiveBanner();
      }
    }

    async function start() {
      const res = await api.bridgeStart();
      active = Boolean(res && res.active);
      bridgeDir = (res && res.bridgeDir) || '';
      await publishStateNow();
      return res;
    }

    async function stop() {
      const res = await api.bridgeStop();
      active = false;
      agentCtrl.pauseManual();
      return res;
    }

    api.onBridgeCommand((cmdJob) => {
      queue.push(cmdJob);
      if (agentCtrl.isPaused()) {
        if (agentCtrl.getStatus() === 'paused_timeline') {
          showLiveBanner(`Agent tạm dừng vì bạn đang thao tác timeline · Tự tiếp tục sau ${agentCtrl.getResumeInSec()}s`, true);
        } else {
          showLiveBanner('Agent đã dừng theo yêu cầu · Bấm ô Agent để tiếp tục', true);
        }
        return;
      }
      processQueue();
    });

    // Detect real user interaction inside the timeline panel -> turn dot RED and auto-resume after 10s idle
    if (typeof document !== 'undefined') {
      const timelinePanel = document.querySelector('.timeline-panel');
      if (timelinePanel) {
        const handleTimelineUserAction = (e) => {
          if (e && e.isTrusted === false) return;
          agentCtrl.pauseByTimelineActivity(hasPendingWork);
        };
        ['pointerdown', 'wheel', 'dragstart', 'drop', 'keydown'].forEach((evtName) => {
          timelinePanel.addEventListener(evtName, handleTimelineUserAction, { capture: true, passive: true });
        });
      }
    }

    if (pillBtn) {
      pillBtn.addEventListener('click', async (e) => {
        if (e.shiftKey && bridgeDir && api.openInExplorer) {
          api.openInExplorer(bridgeDir);
          return;
        }
        const nextStatus = agentCtrl.toggleManual(hasPendingWork);
        if (nextStatus === 'paused_manual') {
          if (typeof showToast === 'function') showToast('Đã dừng Agent · Bấm lại ô Agent để tiếp tục');
        } else {
          if (!active) await start();
          if (typeof showToast === 'function') showToast(hasPendingWork() ? 'Agent đang tiếp tục chỉnh sửa' : 'Agent đã sẵn sàng nhận lệnh');
          if (queue.length > 0 && !busy) processQueue();
        }
      });
      pillBtn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (bridgeDir && api.openInExplorer) {
          api.openInExplorer(bridgeDir);
        }
      });
    }

    // Auto-start folder watcher silently (pill remains GRAY / idle until Gemini Task starts editing)
    start().catch(() => {});

    return {
      start,
      stop,
      publishStateNow,
      scheduleStatePublish,
      getBridgeDir: () => bridgeDir,
      isActive: () => active,
      getAgentStatus: () => agentCtrl.getStatus(),
      pauseManual: () => agentCtrl.pauseManual(),
      resume: () => agentCtrl.resume(hasPendingWork)
    };
  }

  const exported = {
    init,
    createAgentController,
    buildStateSnapshot,
    executeBridgeActions,
    describeAction
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  global.CapCapGeminiBridge = exported;
})(typeof window !== 'undefined' ? window : globalThis);
