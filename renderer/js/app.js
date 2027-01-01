(() => {
  const api = window.framelabAPI || null;
  const Router = window.FrameLabAIRouter;
  const Ratios = window.FrameLabRatios;
  const FxPack = window.FrameLabFxPack;
  const Posters = window.FrameLabPosters;
  const Gl = window.FrameLabGl;
  const Motion = window.FrameLabMotion;
  const Count = window.FrameLabMotionCount;
  const Stab = window.FrameLabStabilize;
  const Adjust = window.FrameLabAdjust;
  const AudioFx = window.FrameLabAudioFx;
  const VideoFx = window.FrameLabVideoFx;
  const Fonts = window.FrameLabFonts;
  const CaptionSplit = window.FrameLabCaptionSplit;
  const Catalog = window.FrameLabCatalog;
  const BgmSynth = window.FrameLabBgmSynth;
  const Pro = window.FrameLabProEngine;
  const HistoryMod = window.FrameLabHistory || null;
  const PreflightMod = window.FrameLabPreflight || null;
  const SharedAssetsMod = window.FrameLabSharedAssets || null;
  const AudioTools = window.FrameLabAudioTools || null;
  const MediaOrg = window.FrameLabMediaOrg || null;
  const MotionFx = window.FrameLabMotionFx || null;
  const ColorVoiceTts = window.FrameLabColorVoiceTts || null;
  const AiAuto = window.FrameLabAiAutomation || null;
  const CaptionAss = window.FrameLabCaptionAss;
  const Covers = window.FrameLabCovers;
  const Core = window.FrameLabToolsCore;
  const Painted = window.FrameLabPainted;
  const Tools = window.FrameLabTools;
  const Lop = window.FrameLabLop;
  const ExtPanel = window.FrameLabExt;
  const LibraryPanel = window.FrameLabLibraryPanel;
  const Playback = window.FrameLabPlayback;
  const ProjectTools = window.FrameLabProjectTools;
  const Dung = window.FrameLabDungCore;
  const DungUi = window.FrameLabDungUi;
  const { escapeHtml, sanitizeProjectData } = window.FrameLabHtml;
  const macroRecorder = AiAuto ? AiAuto.createMacroRecorder() : null;
  const historyMgr = HistoryMod ? HistoryMod.createHistoryManager(50) : null;
  let aiEditorCtrl = null;
  let connectBridgeCtrl = null;

  const state = {
    project: {
      name: '1225',
      path: '',
      ratio: '9:16',
      fps: 30,
      proxy: false,
      layered: true
    },
    activeTab: 'media',
    activeSide: 'import',
    inspectorTab: 'video',
    bgmGenre: 'Tất cả',
    playingBgmId: null,
    selectedFontId: 'Be Vietnam Pro',
    selectedTextColor: '#ffffff',
    splitCompare: false,
    splitCompareX: 0.5,
    lutCache: new Map(),
    freeTtsVoice: 'vi-VN-HoaiMyNeural',
    apiTtsVoice: 'Kore',
    captionVoice: 'free:vi-VN-HoaiMyNeural',
    geminiDiffBase: null,
    customJsonTemplates: [],
    socialPreviewMode: 'none',
    renderedLayers: [],
    canvasSnapGuide: { x: false, y: false },
    previewQuality: 1,
    previewZoomed: false,
    clipboardClips: [],
    clipboardAttrs: null,
    savedPresets: [],
    homeRatio: '9:16',
    homeTrashView: false,
    homeSearch: '',
    homeViewMode: 'grid',
    currentProjectFilePath: '',
    settings: {
      draftDir: '',
      presetsDir: '',
      cachePolicy: 'keep',
      cacheDays: 30,
      stepFrames: 10,
      defaultImageDuration: 5,
      targetLoudness: -16,
      autoLayer: true,
      defaultFps: 30,
      timecodeFormat: 'frames',
      exportBeep: true,
      hwEncode: true,
      gpuEncoder: 'auto',
      hwDecode: true,
      gpuUi: true,
      optimizeMode: 'smart',
      proxyEnabled: false,
      maxCacheGb: 10,
      screenRecRes: '1080',
      screenRecFps: 30,
      screenRecBitrate: 4500000,
      screenRecCountdown: 3,
      screenRecMic: true,
      screenRecMinOnRec: true,
      screenRecAutoTimeline: true
    },
    mediaLibrary: [],
    mediaSubTab: 'project',
    mediaFilter: { query: '', type: 'all' },
    sharedAssets: [],
    sharedAssetCat: 'all',
    clips: [],
    markers: [],
    selectedClipId: null,
    selectedIds: [],
    currentTime: 0,
    inPoint: null,
    outPoint: null,
    isPlaying: false,
    pxPerSec: 60,
    timelineFitMode: false,
    magnet: true,
    ripple: true,
    showGrid: false,
    history: [],
    future: [],
    aiConfig: {
      geminiKey: '',
      groqKey: '',
      claudeKey: '',
      freeOnly: true,
      discoveredModels: { gemini: [], groq: [], claude: [] },
      assignments: {},
      dailyUsage: {
        geminiDayKey: Router.getGeminiDayKey(),
        groqDayKey: Router.getGroqDayKey(),
        counts: {}
      }
    },
    ffmpegEnv: null,
    mediaElements: new Map(),
    isRecording: false,
    recorder: null,
    trackState: {
      T1: { hidden: false },
      V1: { hidden: false, muted: false },
      A1: { muted: false }
    },
    smartCuts: [],
    audioDiagnosis: {},
    coverThumbDataUrl: '',
    previewMediaId: null,
    selectedMediaId: null,
    mediaPicked: [],
    lastFocusZone: 'timeline',
    isSourcePlaying: false
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    if (held()) return;
    const el = $('toastEl');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function updateAutosaveStamp() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    $('autosaveText').textContent = `Tự động lưu: ${hh}:${mm}:${ss}`;
  }

  // Lưu thật sau 2 giây ngừng thao tác; nhãn giờ chỉ đổi khi ghi đĩa xong
  let _autosaveTimer = null;
  function scheduleAutosave() {
    clearTimeout(_autosaveTimer);
    _autosaveTimer = setTimeout(flushAutosave, 2000);
  }
  async function flushAutosave() {
    clearTimeout(_autosaveTimer);
    if (!api || $('homeScreen').classList.contains('open')) return;
    if (state.clips.length === 0 && state.mediaLibrary.length === 0) return;
    const res = await saveCurrentProjectSilently();
    if (res && res.ok) updateAutosaveStamp();
  }

  // Clip nhóm được trải phẳng để xem trước và xuất cùng một danh sách
  function getFlatClips() {
    if (!MotionFx) return state.clips;
    let list = state.clips;
    for (let i = 0; i < 200; i++) {
      const cmp = list.find((c) => c.type === 'compound' && Array.isArray(c.subClips) && !c.disabled);
      if (!cmp) break;
      const res = MotionFx.ungroupCompoundClip(list, cmp.id);
      if (!res) break;
      list = res.clips;
    }
    return list;
  }

  // Danh sách clip để vẽ và để xuất: thêm người nằm trước lớp khác, viền, vạch chia, vòng ảnh
  const sceneOf = (list) => Lop.Core.expand(list, MotionFx.mapSpeedRampTime, Lop.live);

  // Có hình, chữ hay lớp nổi nào để dựng thành video không
  const hasPicture = (p) => p.videoClips.length + p.overlayClips.length + (p.captions || []).length + (p.motionSource || []).length > 0;
  function collectExportClips() {
    const ts = (c) => state.trackState[c.track] || {};
    const live = getFlatClips().filter((c) => !c.disabled)
      .map((c) => { const m = Dung.mixOf(state.project, c.track); return { ...c, ...(m.db ? { mixDb: m.db } : {}), ...(m.off ? { mixOff: true } : {}), ...(m.pan ? { pan: m.pan } : {}), ...(ts(c).muted ? { volumeDb: -60, volume: 0 } : {}) }; });
    const visible = sceneOf(live.filter((c) => !ts(c).hidden));
    const over = (c) => Lop.Core.level(c, getTrackIndex(c.track));
    const byStart = (a, b) => a.start - b.start;
    return {
      videoClips: visible.filter((c) => c.track === 'V1' && c.type !== 'adjustment').sort(byStart),
      overlayClips: visible.filter((c) => getTrackFamily(c.track) === 'V' && getTrackIndex(c.track) > 1 && c.type !== 'adjustment')
        .sort((a, b) => over(a) - over(b) || a.start - b.start),
      adjustmentClips: looksOn(visible),
      audioClips: live.filter((c) => getTrackFamily(c.track) === 'A' && !ts(c).muted),
      motionSource: visible.filter((c) => c.type === 'text' && (Motion.isMotion(c) || Painted.isPainted(c))).sort(byPaint),
      captions: visible.filter((c) => getTrackFamily(c.track) === 'T' && !Motion.isMotion(c) && !Painted.isPainted(c)).map((c) => ({ ...c, _layout: measureCaption(c) })),
      fonts: Fonts.forExport(visible.filter((c) => c.type === 'text').flatMap(Motion.fontsOf)),
      previewWidth: $('previewCanvas').width,
      previewHeight: $('previewCanvas').height
    };
  }

  function resetProjectSession() {
    projectPass = {};
    saveWarned = false;
    state.coverThumbDataUrl = '';
    state.history = [];
    state.future = [];
    state.markers = (Array.isArray(state.project.markers) ? state.project.markers : []).filter((m) => m && Number.isFinite(m.time));
    state.inPoint = null;
    state.outPoint = null;
    state.geminiDiffBase = null;
    $('geminiDiffBar')?.classList.remove('open');
    if (historyMgr) { historyMgr.clear(state.clips); refreshHistoryPopoverUI(); }
  }

  function formatTimecode(sec, fps = 30) {
    const s = Math.max(0, Number(sec) || 0);
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = Math.floor(s % 60);
    if (state.settings.timecodeFormat === 'ms') {
      const ms = Math.floor((s - Math.floor(s)) * 1000);
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
    }
    const ff = Math.floor((s - Math.floor(s)) * fps);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
  }

  function formatMmSs(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function ensureFreshUsageCycle() {
    const du = state.aiConfig.dailyUsage;
    const gKey = Router.getGeminiDayKey();
    const qKey = Router.getGroqDayKey();
    let changed = false;

    if (du.geminiDayKey !== gKey) {
      du.geminiDayKey = gKey;
      for (const k of Object.keys(du.counts || {})) {
        if (k.startsWith('gemini::')) delete du.counts[k];
      }
      changed = true;
    }
    if (du.groqDayKey !== qKey) {
      du.groqDayKey = qKey;
      for (const k of Object.keys(du.counts || {})) {
        if (k.startsWith('groq::')) delete du.counts[k];
      }
      changed = true;
    }
    if (changed && api) {
      api.saveConfig({ dailyUsage: du }).catch(() => {});
    }
  }

  async function recordAiUsage(provider, modelId, rateLimit = null) {
    ensureFreshUsageCycle();
    const key = Router.usageKey(provider, modelId);
    const quota = Router.getModelQuotaInfo(provider, modelId);
    const prev = state.aiConfig.dailyUsage.counts[key] || { used: 0, limit: quota.rpd };

    let nextUsed = (Number(prev.used) || 0) + 1;
    let nextLimit = prev.limit !== undefined ? prev.limit : quota.rpd;

    if (rateLimit && rateLimit.limit !== null) {
      nextLimit = rateLimit.limit;
      if (rateLimit.used !== null) nextUsed = rateLimit.used;
    }

    state.aiConfig.dailyUsage.counts[key] = {
      used: nextUsed,
      limit: nextLimit,
      updatedAt: Date.now()
    };

    recomputeAiAssignments();
    if (api) {
      await api.saveConfig({
        dailyUsage: state.aiConfig.dailyUsage,
        aiAssignments: state.aiConfig.assignments
      }).catch(() => {});
    }
    updateAiStatusPill();
    renderAiAssignmentTable();
    renderMediaPanel();
  }

  function recomputeAiAssignments(resetOverrides = false) {
    ensureFreshUsageCycle();
    state.aiConfig.assignments = Router.autoAssignModels(
      state.aiConfig.discoveredModels.gemini,
      state.aiConfig.discoveredModels.groq,
      resetOverrides ? {} : state.aiConfig.assignments,
      {
        freeOnly: state.aiConfig.freeOnly,
        claude: state.aiConfig.claudeKey ? state.aiConfig.discoveredModels.claude : [],
        usageMap: state.aiConfig.dailyUsage.counts
      }
    );
  }

  function getProviderTotalsToday() {
    ensureFreshUsageCycle();
    let gemini = 0;
    let groq = 0;
    for (const [k, v] of Object.entries(state.aiConfig.dailyUsage.counts || {})) {
      const u = Number(v && v.used) || 0;
      if (k.startsWith('gemini::')) gemini += u;
      else if (k.startsWith('groq::')) groq += u;
    }
    return { gemini, groq, total: gemini + groq };
  }

  function refreshHistoryPopoverUI() {
    const listEl = $('historyListEl');
    const badgeEl = $('historyCountBadge');
    if (!historyMgr) return;
    const entries = historyMgr.getEntries();
    if (badgeEl) badgeEl.textContent = String(entries.length);
    if (listEl) {
      historyMgr.renderPopover(listEl, (idx) => {
        const res = historyMgr.jumpTo(idx);
        if (!res) return;
        state.clips = res.clips;
        renderTimeline();
        renderMediaPanel();
        renderInspector();
        renderPreview();
        refreshHistoryPopoverUI();
        showToast(`Lịch sử: ${res.entry.label}`);
      });
    }
  }

  // Agent đang dựng cả loạt: chỉ một mốc hoàn tác, chưa vẽ lại cho tới khi cần
  let agentBatch = null;
  const held = () => Boolean(agentBatch && agentBatch.hold);
  const batchCtl = {
    // Lồng được: dựng cả video gọi thêm một loạt lệnh bên trong mà vẫn là một lần hoàn tác
    begin: (label) => { agentBatch = { label: agentBatch ? agentBatch.label : label, saved: Boolean(agentBatch && agentBatch.saved), hold: false, depth: ((agentBatch && agentBatch.depth) || 0) + 1 }; },
    hold: (on) => { if (agentBatch) agentBatch.hold = on; },
    end: () => { if (agentBatch && agentBatch.depth > 1) { agentBatch.depth -= 1; agentBatch.hold = false; } else agentBatch = null; }
  };
  // Bàn trộn và nhóm máy quay nằm ở dự án nên đi kèm mỗi mốc hoàn tác
  const snapshot = () => { const { mix, cam } = state.project; return JSON.stringify(mix || cam ? { clips: state.clips, mix, cam } : state.clips); };
  function bringBack(text) {
    const s = JSON.parse(text);
    state.clips = Array.isArray(s) ? s : s.clips;
    for (const k of ['mix', 'cam']) if (!Array.isArray(s) && s[k]) state.project[k] = s[k]; else delete state.project[k];
    DungUi.paintMix();
  }
  function pushHistory(label = 'Chỉnh sửa', source = 'user') {
    if (agentBatch) {
      if (agentBatch.saved) return;
      agentBatch.saved = true;
      label = agentBatch.label;
    }
    state.history.push(snapshot());
    if (state.history.length > 50) state.history.shift();
    state.future = [];
    if (historyMgr) {
      historyMgr.record(state.clips, label, source);
      refreshHistoryPopoverUI();
    }
    if (macroRecorder && macroRecorder.isRecording() && source === 'user') {
      macroRecorder.record(label, { selectedClipId: state.selectedClipId, currentTime: Number(state.currentTime.toFixed(2)), clipCount: state.clips.length });
    }
    scheduleAutosave();
  }

  function getTotalDuration() {
    if (state.clips.length === 0) return 0;
    const real = state.clips.filter((c) => c.type !== 'adjustment');
    return (real.length ? real : state.clips).reduce((max, c) => Math.max(max, c.start + c.duration), 0);
  }

  // Clip nhận hiệu ứng, bộ lọc: clip đang chọn, nếu không thì clip nằm trên cùng tại kim phát, rồi tới clip gần nhất
  const looksOf = () => state.clips.filter((c) => getTrackFamily(c.track) === 'V' && c.type !== 'adjustment');
  // ===== LỚP HIỆU ỨNG, BỘ LỌC, MÀU =====
  // Mỗi lớp là một clip kiểu adjustment trên hàng F: lấy cả khung hình bên dưới làm nguồn nên chồng bao nhiêu lớp cũng được
  const LOOKS = { effect: ['effect', 'Hiệu ứng', 'effects', () => Catalog.VIDEO_EFFECTS], filter: ['filterPreset', 'Bộ lọc', 'filters', () => Catalog.COLOR_FILTERS] };
  const isLook = (c) => Boolean(c && c.type === 'adjustment');
  const has = (v) => Boolean(v && v !== 'none');
  const lookKind = (c) => (has(c.effect) ? 'effect' : has(c.filterPreset) ? 'filter' : 'color');
  const nameOfLook = (kind, id) => (LOOKS[kind][3]().find((x) => x.id === id) || { name: id }).name;
  const lookName = (c) => { const k = lookKind(c); return k === 'color' ? (c.lutName || 'Lớp màu') : nameOfLook(k, c[LOOKS[k][0]]); };
  const looksOn = (list) => list.filter((c) => isLook(c) && !c.disabled).sort((a, b) => getTrackIndex(a.track) - getTrackIndex(b.track) || a.start - b.start);
  function liftOldLooks() {
    state.clips.filter((c) => isLook(c) && getTrackFamily(c.track) !== 'F').forEach((c) => { c.track = findFreeTrack('F', c.start, c.duration, c.id); });
  }
  function addLook(kind, id, at = null) {
    const sel = getSelectedClip();
    const base = isLook(sel) ? sel : clipForLook();
    if (!base) { showToast('Hãy thêm video hoặc ảnh vào timeline'); return null; }
    const span = at ? { start: Math.max(0, at.start), duration: Math.max(0.3, at.duration) } : { start: base.start, duration: base.duration };
    pushHistory('Thêm lớp hiệu ứng');
    const c = { ...ColorVoiceTts.createAdjustmentClip(span.start, span.duration, findFreeTrack('F', span.start, span.duration)), strength: 100 };
    if (LOOKS[kind]) { c[LOOKS[kind][0]] = id; c.name = nameOfLook(kind, id); }
    state.clips.push(c);
    if (state.currentTime < c.start || state.currentTime >= c.start + c.duration) state.currentTime = c.start;
    focusClip(c);
    renderPreview();
    return c;
  }
  // Bấm một ô: lớp đang chọn cùng loại thì đổi kiểu tại chỗ để thử nhanh, không thì thêm lớp mới
  function pickLook(kind, id, stack = false) {
    const key = LOOKS[kind][0];
    const sel = getSelectedClip();
    if (id === 'none') {
      const goner = isLook(sel) && lookKind(sel) === kind ? sel : null;
      const c = goner ? null : clipForLook();
      if (!goner && !(c && has(c[key]))) return showToast('Hãy chọn lớp cần bỏ trên timeline');
      pushHistory('Bỏ hiệu ứng');
      if (goner) { state.clips = state.clips.filter((x) => x !== goner); setSelection([]); } else c[key] = 'none';
      renderTimeline(); renderInspector(); renderMediaPanel(); renderPreview();
      return showToast(`Đã bỏ ${LOOKS[kind][1].toLowerCase()}`);
    }
    if (!stack && isLook(sel) && lookKind(sel) === kind) {
      pushHistory('Đổi hiệu ứng');
      sel[key] = id;
      sel.name = nameOfLook(kind, id);
      focusClip(sel);
      renderPreview();
      return showToast(`${LOOKS[kind][1]}: ${sel.name}`);
    }
    const c = addLook(kind, id);
    if (c) showToast(`Đã thêm lớp ${LOOKS[kind][1].toLowerCase()} ${c.name}`);
  }
  const stackBtn = '<i class="look-add" data-look-add title="Thêm thành lớp mới"><em class="ic ic-plus"></em></i>';
  let _dragLook = null;
  function bindLooks(kind, el, attr) {
    el.ondragstart = (e) => {
      const b = e.target.closest && e.target.closest(`[data-${attr}]`);
      const id = b && b.getAttribute(`data-${attr}`);
      if (!id || id === 'none') return e.preventDefault();
      _dragLook = { kind, id };
      e.dataTransfer.setData('text/plain', id);
      e.dataTransfer.effectAllowed = 'copy';
    };
    el.ondragend = () => { _dragLook = null; };
  }
  // Thả ô hiệu ứng lên timeline: trúng clip thì phủ đúng clip đó, chỗ trống thì dài 3 giây; chuyển tiếp thì vào chỗ nối gần nhất
  function dropLook({ kind, id }, sec, track) {
    if (kind === 'transition') {
      const line = looksOf().filter((c) => c.track === 'V1' && !c.disabled).sort((a, b) => a.start - b.start).slice(1);
      const c = line.sort((a, b) => Math.abs(a.start - sec) - Math.abs(b.start - sec))[0];
      return c ? setTransition(c, id) : showToast('Chuyển tiếp cần hai clip nằm sát nhau');
    }
    const hit = state.clips.find((c) => c.track === track && getTrackFamily(track) !== 'T' && getTrackFamily(track) !== 'A' && sec >= c.start && sec < c.start + c.duration);
    const c = addLook(kind, id, hit ? hit : { start: sec, duration: 3 });
    if (c) showToast(`Đã thêm lớp ${LOOKS[kind][1].toLowerCase()} ${c.name}`);
  }
  function setTransition(c, id) {
    pushHistory();
    c.transition = id;
    const prev = id === 'none' ? null : closeGap(c);
    focusClip(c);
    renderPreview();
    if (id !== 'none') playJoin(c);
    showToast(id === 'none' ? 'Đã bỏ chuyển tiếp' : !joinShows(prev, c) ? 'Hai clip cùng một ảnh nên không thấy kiểu này, hãy đổi ảnh hoặc chọn kiểu trượt, xoay' : `Đã gắn chuyển tiếp ${transName(id)}`);
  }
  const transName = (id) => (Catalog.VIDEO_TRANSITIONS.find((x) => x.id === id) || { name: id }).name;
  const joinSec = (c) => { const j = findJoin(getFlatClips(), c); return j ? j.frames / (Number(state.project.fps) || 30) : Math.min(0.6, c.duration * 0.4); };
  const nextOnLine = (c) => looksOf().filter((x) => x.track === 'V1' && c.track === 'V1' && !x.disabled && Math.abs(x.start - c.start - c.duration) < 0.05)[0];

  // Clip đang chịu những gì: chuyển tiếp hai đầu, hiệu ứng riêng, các lớp phủ lên nó
  function appliedOf(clip) {
    const sec = (v) => `${v.toFixed(1).replace('.', ',')}s`;
    const rows = [];
    if (clip.type === 'text') {
      const name = textFxName(clip);
      return name ? [{ key: 'text', label: 'Hiệu ứng chữ', name, text: true, go: clip, drop: () => Object.assign(clip, { captionAnim: 'none', karaoke: false, mg: null }) }] : [];
    }
    const next = nextOnLine(clip);
    if (has(clip.transition)) rows.push({ key: 'in', label: 'Chuyển tiếp vào', name: transName(clip.transition), note: sec(joinSec(clip)), tab: 'transitions', drop: () => { clip.transition = 'none'; } });
    if (next && has(next.transition)) rows.push({ key: 'out', label: 'Chuyển tiếp ra', name: transName(next.transition), note: sec(joinSec(next)), tab: 'transitions', go: next, drop: () => { next.transition = 'none'; } });
    for (const kind of ['effect', 'filter']) if (has(clip[LOOKS[kind][0]])) rows.push({ key: kind, label: `${LOOKS[kind][1]} của clip`, name: nameOfLook(kind, clip[LOOKS[kind][0]]), tab: LOOKS[kind][2], drop: () => { clip[LOOKS[kind][0]] = 'none'; } });
    if (Stab.isOn(clip)) rows.push({ key: 'stab', label: 'Ổn định hình ảnh', name: Stab.MODES.find((m) => m.id === Stab.optionsOf(clip).mode).name, tab: '', drop: () => { clip.stabilize = false; } });
    if (clip.lutPath) rows.push({ key: 'lut', label: 'LUT', name: clip.lutName || 'LUT', tab: 'adjust', drop: () => { clip.lutPath = ''; clip.lutName = ''; } });
    looksOn(state.clips).filter((l) => l.start < clip.start + clip.duration - 0.01 && l.start + l.duration > clip.start + 0.01).forEach((l) => {
      const k = lookKind(l);
      rows.push({ key: l.id, label: k === 'color' ? 'Lớp màu' : `Lớp ${LOOKS[k][1].toLowerCase()}`, name: lookName(l), note: (l.strength ?? 100) < 100 ? `${l.strength}%` : '', tab: k === 'color' ? 'adjust' : LOOKS[k][2], go: l, drop: () => { state.clips = state.clips.filter((x) => x !== l); } });
    });
    // Chữ nằm trên đoạn này, gộp theo hiệu ứng vì phụ đề có thể dài hàng chục câu
    const texts = new Map();
    state.clips.filter((c) => c.type === 'text' && !c.disabled && c.start < clip.start + clip.duration - 0.01 && c.start + c.duration > clip.start + 0.01).forEach((c) => {
      const name = textFxName(c);
      if (name) texts.set(name, [...(texts.get(name) || []), c]);
    });
    texts.forEach((list, name) => rows.push({ key: `t:${name}`, label: 'Hiệu ứng chữ', name, note: list.length > 1 ? `${list.length} chữ` : '', text: true, go: list[0], drop: () => list.forEach((c) => { Object.assign(c, { captionAnim: 'none', karaoke: false, mg: null }); }) }));
    return rows;
  }
  function textFxName(c) {
    if (Motion.isMotion(c)) return (Motion.get(c.mg.tpl) || {}).name || 'Motion';
    const id = textEffectOf(c);
    return has(id) ? (Catalog.TEXT_EFFECTS.find((x) => x.id === id) || {}).name : '';
  }
  function showApplied(clip, bodyEl) {
    const rows = appliedOf(clip);
    bodyEl.insertAdjacentHTML('afterbegin', `<div class="cc-section applied"><div class="cc-sec-head"><span class="cc-sec-title">Đang áp dụng</span></div>${rows.map((x, i) => `
      <div class="ap-row"><button type="button" data-ap="${i}"><span>${escapeHtml(x.label)}</span><b>${escapeHtml(x.name)}</b>${x.note ? `<i>${x.note}</i>` : ''}</button><button type="button" class="ap-x" data-ap-x="${i}" title="Bỏ"><em class="ic ic-x"></em></button></div>`).join('') || '<div class="ap-none">Chưa có hiệu ứng</div>'}</div>`);
    bodyEl.querySelectorAll('[data-ap]').forEach((b) => b.addEventListener('click', () => {
      const x = rows[Number(b.dataset.ap)];
      if (x.text) state.textInspectorTab = 'effects';
      if (x.go) { setSelection([x.go.id]); renderTimeline(); renderInspector(); }
      if (x.text) return;
      if (!x.tab) { $('stabInfo')?.scrollIntoView({ block: 'center' }); return; }
      setActiveTab(x.tab);
      const on = $('mediaBody').querySelector('.preset-card-rich.active');
      if (on) on.scrollIntoView({ block: 'center' });
    }));
    bodyEl.querySelectorAll('[data-ap-x]').forEach((b) => b.addEventListener('click', () => {
      pushHistory('Bỏ hiệu ứng');
      rows[Number(b.dataset.apX)].drop();
      renderTimeline(); renderInspector(); renderMediaPanel(); renderPreview();
    }));
  }
  function showStrength(clip, bodyEl) {
    const v = Number(clip.strength ?? 100);
    bodyEl.insertAdjacentHTML('afterbegin', `<div class="cc-section"><div class="cc-row"><span class="cc-label">Cường độ</span><input type="range" id="lookStrength" class="cc-slider" min="0" max="100" value="${v}" /><input type="number" id="lookStrengthNum" class="cc-num-box" min="0" max="100" value="${v}" /></div></div>`);
    const set = (x) => { clip.strength = Math.max(0, Math.min(100, Math.round(Number(x)) || 0)); $('lookStrength').value = clip.strength; $('lookStrengthNum').value = clip.strength; renderPreview(); };
    $('lookStrength').addEventListener('input', (e) => set(e.target.value));
    $('lookStrengthNum').addEventListener('change', (e) => set(e.target.value));
    DungUi.strength(clip, set);
  }

  function clipForLook() {
    const list = looksOf();
    const sel = getSelectedClip();
    if (sel && list.includes(sel)) return sel;
    const t = state.currentTime;
    const far = (c) => Math.max(0, c.start - t, t - c.start - c.duration + 0.001);
    return list.sort((a, b) => far(a) - far(b) || getTrackIndex(b.track) - getTrackIndex(a.track))[0] || null;
  }
  // Clip nhận chuyển tiếp: chỗ nối ngay trước clip đang chọn, rồi chỗ nối ngay sau nó, rồi chỗ nối gần kim phát nhất
  function clipForJoin() {
    const sel = getSelectedClip();
    if (sel && looksOf().includes(sel) && sel.track !== 'V1') return sel;
    const line = looksOf().filter((c) => c.track === 'V1' && !c.disabled).sort((a, b) => a.start - b.start);
    const joins = line.filter((c, i) => i > 0 && c.start - line[i - 1].start - line[i - 1].duration < 0.2);
    if (joins.includes(sel)) return sel;
    const next = line[line.indexOf(sel) + 1];
    if (line.includes(sel) && joins.includes(next)) return next;
    const t = state.currentTime;
    return joins.sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t))[0] || null;
  }
  // Hở vài khung hình nhìn vẫn như sát nhau, nên khép lại để chuyển tiếp chạy được
  function closeGap(c) {
    const prev = c.track === 'V1' && looksOf().filter((x) => x.track === 'V1' && !x.disabled && x.start < c.start).sort((a, b) => b.start - a.start)[0];
    const gap = prev ? c.start - prev.start - prev.duration : 0;
    if (gap <= 0 || gap >= 0.2) return prev;
    if (prev.type === 'image') prev.duration += gap;
    else {
      c.start -= gap;
      if (c.type === 'image') c.duration += gap;
    }
    return prev;
  }
  // Hai bên cùng một ảnh thì kiểu mở hình, rèm, ô không để lại khác biệt nào: thử ngay trên ảnh đó
  function joinShows(prev, c) {
    const def = FxPack.transitionFx(c.transition);
    const el = getClipVisual(c);
    if (!def || !prev || prev.type !== 'image' || c.type !== 'image' || prev.filePath !== c.filePath || !el || !el.naturalWidth) return true;
    const look = (x) => JSON.stringify([x.scale, x.posX, x.posY, x.rotation, x.opacity, x.flipH, x.flipV, x.effect, x.filterPreset, Object.entries(x.adjust || {}).filter(([, v]) => v).sort(), x.crop, x.lutPath || '']);
    if (look(prev) !== look(c)) return true;
    const [W, H] = Ratios.previewSize(state.project.ratio).map((v) => Math.max(2, Math.round(v / 8)));
    const make = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
    const pad = new Map();
    const read = (k) => k.getContext('2d').getImageData(0, 0, W, H).data;
    const still = make();
    const g = still.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    const k = Math.min(W / el.naturalWidth, H / el.naturalHeight) * ((Number(c.scale) || 100) / 100);
    g.drawImage(el, (W - el.naturalWidth * k) / 2, (H - el.naturalHeight * k) / 2, el.naturalWidth * k, el.naturalHeight * k);
    const a = read(still);
    return [0.25, 0.5, 0.75].some((p) => {
      const out = make();
      FxPack.drawTransition(def, out.getContext('2d'), still, still, W, H, p, (n) => pad.get(n) || pad.set(n, make()).get(n));
      const b = read(out);
      let sum = 0;
      for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
      return sum / a.length > 0.75;
    });
  }
  function focusClip(c) {
    setSelection([c.id]);
    renderTimeline();
    renderInspector();
    renderMediaPanel();
  }

  function getSelectedClip() {
    return state.clips.find((c) => c.id === state.selectedClipId) || null;
  }

  // selectedClipId là clip chính; nhóm chỉ có hiệu lực khi còn chứa clip chính
  function getSelectedClips() {
    const main = getSelectedClip();
    if (!main) return [];
    if (!state.selectedIds.includes(main.id)) return [main];
    return state.clips.filter((c) => state.selectedIds.includes(c.id));
  }

  function setSelection(ids) {
    state.selectedIds = [...new Set(ids)];
    state.selectedClipId = state.selectedIds[state.selectedIds.length - 1] || null;
  }

  function paintSelection() {
    const ids = new Set(getSelectedClips().map((c) => c.id));
    $('tracksContainer').querySelectorAll('.tl-clip').forEach((n) => n.classList.toggle('selected', ids.has(n.dataset.clipId)));
  }

  function selectAllClips() {
    if (state.clips.length === 0) return;
    setSelection(state.clips.map((c) => c.id));
    paintSelection();
    renderInspector();
    renderPreview();
    showToast(`Đã chọn ${state.clips.length} clip`);
  }

  // Bấm vào vùng trống: đưa kim phát tới đó. Kéo: quét chọn các clip chạm vào khung
  function startMarquee(e, onClick) {
    const sc = $('timelineScroll');
    const canvas = $('timelineCanvas');
    const toContent = (ev) => { const b = canvas.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; };
    const from = toContent(e);
    const keep = e.ctrlKey || e.shiftKey || e.metaKey ? getSelectedClips().map((c) => c.id) : [];
    let last = e;
    let box = null;
    let raf = null;
    const paint = () => {
      raf = null;
      const p = toContent(last);
      const L = Math.max(0, Math.min(from.x, p.x));
      const T = Math.max(0, Math.min(from.y, p.y));
      Object.assign(box.style, { left: `${L}px`, top: `${T}px`, width: `${Math.max(from.x, p.x) - L}px`, height: `${Math.max(from.y, p.y) - T}px` });
      const m = box.getBoundingClientRect();
      const hit = [...$('tracksContainer').querySelectorAll('.tl-clip')].filter((n) => {
        const q = n.getBoundingClientRect();
        return q.left < m.right && q.right > m.left && q.top < m.bottom && q.bottom > m.top;
      }).map((n) => n.dataset.clipId);
      setSelection([...keep, ...hit]);
      paintSelection();
    };
    const onMove = (ev) => {
      last = ev;
      if (!box) {
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
        box = document.createElement('div');
        box.className = 'tl-marquee';
        canvas.appendChild(box);
      }
      const v = sc.getBoundingClientRect();
      if (ev.clientX > v.right - 24) sc.scrollLeft += 16; else if (ev.clientX < v.left + 24) sc.scrollLeft -= 16;
      if (ev.clientY > v.bottom - 20) sc.scrollTop += 10; else if (ev.clientY < v.top + 20) sc.scrollTop -= 10;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (raf) { cancelAnimationFrame(raf); paint(); }
      if (!box) {
        setSelection(keep);
        onClick(e);
      } else {
        box.remove();
        const n = getSelectedClips().length;
        if (n > 1) showToast(`Đã chọn ${n} clip`);
      }
      paintSelection();
      renderInspector();
      renderPreview();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  // ===== CHỈNH CHỮ ĐỒNG BỘ =====
  // Đang chọn nhiều chữ thì áp cho nhóm đó; nếu bật đồng bộ thì áp cho mọi chữ cùng lớp
  function getTextTargets(clip) {
    const picked = getSelectedClips().filter((c) => c.type === 'text');
    if (picked.length > 1 && picked.includes(clip)) return picked;
    if (state.settings.syncText === false || clip.art) return [clip];
    return state.clips.filter((c) => c.type === 'text' && c.track === clip.track && !c.art);
  }

  // Vị trí, cỡ khung, góc xoay: chú thích cùng lớp đi chung khi bật đồng bộ
  function getPlaceTargets(clip) {
    const picked = getSelectedClips().filter((c) => c.type === 'text');
    if (picked.length > 1 && picked.includes(clip)) return picked;
    if (state.settings.syncText === false || !clip.caption) return [clip];
    return state.clips.filter((c) => c.caption && c.track === clip.track);
  }

  const PLACE_KEYS = ['posX', 'posY', 'yPos', 'scale', 'rotation', 'uniformScale', 'stretchX', 'stretchY'];
  function syncPlace(clip) {
    if (clip.type !== 'text') return;
    const place = Object.fromEntries(PLACE_KEYS.filter((k) => clip[k] !== undefined).map((k) => [k, clip[k]]));
    getPlaceTargets(clip).forEach((c) => { if (c !== clip) Object.assign(c, place); });
  }

  let _textEdit = { key: '', at: 0 };
  function applyTextStyle(clip, patch, label = 'Chỉnh chữ') {
    const key = `${clip.id}|${Object.keys(patch).join()}`;
    // Kéo thanh trượt liên tục chỉ tính là một bước hoàn tác
    if (key !== _textEdit.key || Date.now() - _textEdit.at > 900) pushHistory(label);
    else scheduleAutosave();
    _textEdit = { key, at: Date.now() };
    const targets = getTextTargets(clip);
    targets.forEach((c) => Object.assign(c, patch));
    renderPreview();
    return targets.length;
  }

  function setSyncText(on) {
    state.settings.syncText = on;
    if (api) api.saveConfig({ settings: state.settings }).catch(() => {});
  }

  // ===== HIỆU ỨNG CHỮ dùng chung cho tab Văn bản và bảng Chi tiết =====
  function textEffectOf(clip) {
    if (Motion.isMotion(clip)) return '';
    const id = clip.karaoke ? 'karaoke' : (clip.captionAnim || 'none');
    const fx = Catalog.TEXT_EFFECTS.find((e) => e.id === id || (e.same || []).includes(id));
    return fx ? fx.id : 'none';
  }

  // ===== Ô MẪU SỐNG: vẽ bằng đúng công thức của bản xuất, chỉ chạy khi ô đang nằm trong tầm nhìn =====
  const demoImages = {};
  function demoImage(name) {
    if (!demoImages[name]) { demoImages[name] = new Image(); demoImages[name].src = name === 'p' ? '../assets/sample-portrait.jpg' : `../assets/sample-scene-${name}.jpg`; }
    return demoImages[name];
  }
  const coverDraw = (ctx, img, w, h) => {
    if (!img.naturalWidth) return;
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    ctx.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  };
  const DEMO_PAINT = {
    effect(ctx, w, h, t, id) {
      const fx = FxPack.effectFx(id);
      const val = (k, d) => (fx.mv && fx.mv[k] ? FxPack.ev(fx.mv[k], t) : d);
      const base = getScratchCanvas(20, w, h).getContext('2d');
      if (fx.g) base.filter = `url(#cf-${id})`;
      coverDraw(base, demoImage('p'), w, h);
      base.filter = 'none';
      let src = base.canvas;
      if (fx.px) { const o = getScratchCanvas(21, w, h).getContext('2d'); FxPack.drawPx(fx.px, o, src, w, h, t); src = o.canvas; }
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = val('o', 1);
      ctx.translate(w / 2 + val('x', 0) * w, h / 2 + val('y', 0) * h);
      ctx.scale(val('s', 1) * val('sx', 1), val('s', 1) * val('sy', 1));
      ctx.rotate((val('r', 0) * Math.PI) / 180);
      ctx.drawImage(src, -w / 2, -h / 2, w, h);
      ctx.restore();
      // Ô mẫu nhỏ thì hạt phải to hơn thật mới nhìn thấy
      if (fx.gr) FxPack.drawGrain({ ...fx.gr, size: fx.gr.size * 2.4, a: fx.gr.a * 1.3 }, ctx, w, h, t);
      if (fx.ov) FxPack.drawOverlay(fx.ov, ctx, w, h, t);
    },
    trans(ctx, w, h, t, id) {
      const p = Math.max(0, Math.min(1, ((t % 2) - 0.4) / 0.9));
      const scene = (slot, name) => { const o = getScratchCanvas(slot, w, h).getContext('2d'); coverDraw(o, demoImage(name), w, h); return o.canvas; };
      const [a, b] = [scene(20, 'a'), scene(21, 'b')];
      if (p <= 0 || p >= 1) ctx.drawImage(p <= 0 ? a : b, 0, 0);
      else FxPack.drawTransition(FxPack.transitionFx(id), ctx, a, b, w, h, p, (s) => getScratchCanvas(22 + s, w, h));
    },
    textfx(ctx, w, h, t, id) {
      const tc = { type: 'text', text: 'Văn bản', captionAnim: id, start: 0, duration: 2.4, fontFamily: 'Be Vietnam Pro', fontSize: h * 0.36, strokeWidth: 0, color: '#ffffff', yPos: 50, wrapWidth: 100 };
      ctx.clearRect(0, 0, w, h);
      renderAnimatedCaption(ctx, ctx.canvas, tc, t % 2.4);
    },
    motion(ctx, w, h, t, id, cv) {
      const tpl = Motion.get(id);
      const demo = cv._demo || (cv._demo = { type: 'text', text: tpl.demo.text, duration: tpl.demo.duration, start: 0, fontFamily: tpl.font, fontSize: 36, color: '#ffffff', yPos: 50, wrapWidth: 96, mg: { ...Motion.create(tpl.id, tpl.demo), src: tpl.demo.text, sub: tpl.demo.sub } });
      requestCaptionFont(demo);
      ctx.clearRect(0, 0, w, h);
      const k = tpl.spec ? 0.7 : 1;
      ctx.save();
      ctx.scale(k, k);
      Motion.draw(ctx, demo, t % (demo.duration + 0.4), w / k, h / k, k);
      ctx.restore();
    }
  };
  // Ảnh mẫu dựng sẵn hiện ngay; rê chuột vào ô nào thì chỉ ô đó chạy
  const thumbHtml = (kind, id, cls) => {
    const p = Posters.at(kind, id);
    return `<div class="${cls} live-thumb" data-live="${kind}:${id}" ${p ? `style="background-image:url('../assets/mau/${p.file}')${kind === 'motion' ? ',linear-gradient(160deg,#56738c,#34495c)' : ''};background-size:${p.size}${kind === 'motion' ? ',100% 100%' : ''};background-position:${p.pos}${kind === 'motion' ? ',0 0' : ''};"` : ''}></div>`;
  };
  let demoCard = null;
  function stopDemo() {
    if (!demoCard) return;
    clearTimeout(demoCard.wait);
    if (demoCard.cv) demoCard.cv.remove();
    demoCard.box.classList.remove('on');
    demoCard = null;
  }
  function startDemo(card) {
    const box = card.querySelector('.live-thumb');
    if (!box) return;
    const [kind, id] = box.dataset.live.split(':');
    const me = demoCard = { card, box, cv: null, wait: 0 };
    me.wait = setTimeout(() => {
      const cv = document.createElement('canvas');
      [cv.width, cv.height] = Posters.SIZE[kind];
      const t0 = performance.now();
      let last = -100;
      const run = (now) => {
        if (demoCard !== me) return;
        if (!box.isConnected) return stopDemo();
        // Đang phát video thì nhường máy cho khung xem trước, ô mẫu quay về ảnh tĩnh
        if (state.isPlaying) return stopDemo();
        requestAnimationFrame(run);
        if (now - last < 32) return;
        last = now;
        try { DEMO_PAINT[kind](cv.getContext('2d'), cv.width, cv.height, Math.max(0, now - t0) / 1000, id, cv); } catch (_) { return stopDemo(); }
        if (!me.cv) { me.cv = cv; box.append(cv); box.classList.add('on'); }
      };
      requestAnimationFrame(run);
    }, 70);
  }
  document.addEventListener('pointerover', (e) => {
    const card = e.target.closest ? e.target.closest('.preset-card-rich') : null;
    if (demoCard && demoCard.card === card) return;
    stopDemo();
    if (card && !state.isPlaying) startDemo(card);
  });

  // Danh sách mẫu dài được giữ nguyên khi vẽ lại bảng; chỉ dựng lại khi nội dung danh sách đổi
  const grids = {};
  function gridHtml(key, cls, sig, build) {
    const s = JSON.stringify(sig);
    if (!grids[key] || grids[key].sig !== s) {
      const el = document.createElement('div');
      el.className = cls;
      el.innerHTML = build();
      grids[key] = { sig: s, el };
    }
    return `<div data-grid="${key}"></div>`;
  }
  // Đưa html vào bảng. Danh sách đang nằm sẵn đó thì để yên tại chỗ, chỉ thay phần quanh nó
  function setPanel(box, html, key) {
    const { el } = grids[key];
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const spot = tpl.content.querySelector(`[data-grid="${key}"]`);
    if (box.contains(el)) {
      while (el.previousSibling) el.previousSibling.remove();
      while (el.nextSibling) el.nextSibling.remove();
      const kids = [...spot.parentNode.childNodes];
      el.before(...kids.slice(0, kids.indexOf(spot)));
      el.after(...kids.slice(kids.indexOf(spot) + 1));
      return;
    }
    spot.replaceWith(el);
    box.replaceChildren(tpl.content);
  }
  function mountGrid(key, attr, active, onPick) {
    const { el } = grids[key];
    const on = active ? el.querySelector(`[data-${attr}="${active}"]`) : null;
    if (el._on !== on) { if (el._on) el._on.classList.remove('active'); if (on) on.classList.add('active'); el._on = on; }
    el.onclick = (e) => { const b = e.target.closest(`[data-${attr}]`); if (b) onPick(b.getAttribute(`data-${attr}`), b, Boolean(e.target.closest('[data-look-add]'))); };
    const look = { filter: 'filter', effect: 'effect', trans: 'transition' }[attr];
    if (look) bindLooks(look, el, attr);
    return el;
  }

  function textEffectsHtml(key = 'textfx') {
    return `
      ${listBar(key, Catalog.GROUPS.textfx)}
      ${gridHtml(key, 'caption-anim-grid', [listView[key], favList('textfx')], () => favFirst('textfx', Catalog.TEXT_EFFECTS).filter(seen(key)).map((fx) => `
          <button type="button" class="preset-card-rich" data-capanim="${fx.id}">
            ${CaptionAss.unitFxOf({ captionAnim: fx.id }) ? thumbHtml('textfx', fx.id, 'preset-swatch fx-swatch') : `<div class="preset-swatch fx-swatch" data-fx="${fx.id}"><b>Văn</b> <i>bản</i></div>`}
            <span>${fx.name}</span>${fx.id === 'none' ? '' : favStar('textfx', fx.id)}
          </button>`).join(''))}`;
  }

  // ===== MOTION GRAPHICS =====
  const MINE = Fonts.MINE;
  const listView = Object.fromEntries(['motion', 'font', 'filter', 'effect', 'transition', 'textfx', 'textfxIns'].map((k) => [k, { q: '', cat: 'Tất cả' }]));
  const seen = (key) => (x) => x.id === 'none' || inView(key, x.name, x.group);
  let localMotions = [];
  let localBusy = null;
  let remoteMotions = [];
  const remoteBusy = new Map();
  const plainText = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const inView = (key, name, cat) => { const v = listView[key]; return (v.cat === 'Tất cả' || v.cat === cat) && plainText(v.q).split(/\s+/).every((w) => plainText(name).includes(w)); };
  const listBar = (key, cats, add = '') => `
    <div class="lib-bar">
      <input type="text" class="text-input" data-list-q="${key}" placeholder="Tìm..." value="${escapeHtml(listView[key].q)}" />
      <select class="select-input" data-list-cat="${key}">${['Tất cả', ...cats].map((c) => `<option ${c === listView[key].cat ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}</select>
      ${add}
    </div>`;
  let listTyping = 0;
  function bindListBar(box, key, redo = renderMediaPanel) {
    box.querySelector(`[data-list-cat="${key}"]`).addEventListener('change', (e) => { listView[key].cat = e.target.value; redo(); });
    box.querySelector(`[data-list-q="${key}"]`).addEventListener('input', (e) => {
      listView[key].q = e.target.value;
      clearTimeout(listTyping);
      listTyping = setTimeout(() => {
        redo();
        const next = document.querySelector(`[data-list-q="${key}"]`);
        if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
      }, 180);
    });
  }
  const fontOptions = (cur) => Fonts.options().map(([c, l]) => `<optgroup label="${escapeHtml(c)}">${l.map((f) => `<option value="${escapeHtml(f.id)}" ${f.id === cur ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}</optgroup>`).join('');

  function motionHtml(clip) {
    const mg = clip && clip.type === 'text' && Motion.isMotion(clip) ? clip.mg : null;
    const lay = mg ? Motion.layoutOf(clip) : null;
    const tpl = mg ? Motion.get(mg.tpl) : null;
    const shown = favFirst('motion', Motion.TEMPLATES).filter((t) => inView('motion', t.name, Motion.groupOf(t)));
    const mineList = localMotions.filter((x) => inView('motion', x.name, MINE));
    const farList = remoteMotions.filter((x) => !localMotions.some((m) => m.id === x.id) && inView('motion', x.name, MINE));
    const farCard = (x) => `
      <button type="button" class="preset-card-rich motion-card far" data-far="${x.id}" title="Tải về">
        <img class="motion-demo" loading="lazy" alt="" src="${x.thumb}" />
        <span>${escapeHtml(x.name)}</span><i class="far-get">${remoteBusy.has(x.id) ? `${remoteBusy.get(x.id)}%` : '⤓'}</i>
      </button>`;
    const mineCard = (x) => `
      <div role="button" tabindex="0" class="preset-card-rich motion-card" data-mine="${x.id}" title="${escapeHtml(x.name)}">
        <video class="motion-demo" muted loop playsinline preload="none" poster="${escapeHtml(toFileUrl(x.thumb))}" data-src="${escapeHtml(toFileUrl(x.preview))}"></video>
        <span>${escapeHtml(x.name)}</span><i class="mine-del" data-mine-del="${x.id}" title="Bỏ khỏi danh sách"><em class="ic ic-x"></em></i>
      </div>`;
    const card = (id, name) => `
      <button type="button" class="preset-card-rich motion-card" data-motion="${id}">
        ${id === 'none' ? '<div class="preset-swatch motion-none">⊘</div>' : thumbHtml('motion', id, 'motion-demo')}
        <span>${name}</span>${id === 'none' ? '' : favStar('motion', id)}
      </button>`;
    return `
      ${mg && tpl.count ? (() => { const n = Count.parse(clip.text, tpl.count === 'down'); return `
        <div class="count-row"><label>Từ<input type="text" inputmode="decimal" class="text-input" data-count="from" value="${Count.format(n.from, n.d, n.sep)}" /></label>
          <button type="button" class="cc-icon-btn" id="btnCountSwap" title="Đảo chiều"><em class="ic ic-swap"></em></button>
          <label>Đến<input type="text" inputmode="decimal" class="text-input" data-count="to" value="${Count.format(n.to, n.d, n.sep)}" /></label>
          <label class="unit">Đơn vị<input type="text" class="text-input" data-count="unit" maxlength="14" value="${escapeHtml(n.unit)}" /></label></div>
        <div class="cap-row"><input type="text" class="text-input" data-count="sub" placeholder="Dòng phụ" value="${escapeHtml(n.sub)}" />
          <label class="motion-accent">Màu nhấn<input type="color" id="inpMotionAccent" value="${escapeHtml(mg.accent || '#ff7f1a')}" /></label></div>`; })() : ''}
      ${mg && tpl.group && !tpl.count ? `
        <textarea id="inpMotionText" class="textarea-input" rows="4" placeholder="Mỗi dòng một ý">${escapeHtml(clip.text)}</textarea>
        <div class="cap-row">
          ${tpl.font2 ? `<select id="selMotionFont2" class="select-input" title="Phông phụ">${fontOptions(mg.font2 || tpl.font2)}</select>` : ''}
          <label class="motion-accent">Màu nhấn<input type="color" id="inpMotionAccent" value="${escapeHtml(mg.accent || '#ff7f1a')}" /></label>
        </div>` : ''}
      ${mg && !tpl.group ? `
        <div class="cap-row">
          <button type="button" class="btn-primary" id="btnMotionAi" title="${escapeHtml(featureQuotaSummary('script'))}" ${state.motionBusy ? 'disabled' : ''}>${state.motionBusy ? 'AI đang sắp chữ...' : 'AI sắp chữ'}</button>
          <label class="motion-accent">Màu nhấn<input type="color" id="inpMotionAccent" value="${escapeHtml(mg.accent || '#ff7f1a')}" /></label>
        </div>
        <textarea id="inpMotionLines" class="textarea-input" rows="2" placeholder="Chữ lớn">${escapeHtml(lay.lines.join('\n'))}</textarea>
        <input type="text" id="inpMotionSub" class="text-input" placeholder="Dòng phụ" value="${escapeHtml(lay.sub)}" />` : ''}
      ${listBar('motion', [MINE, ...Motion.GROUPS], `<button type="button" class="btn-secondary" id="btnMotionMine" title="Thêm tệp .mov, .webm vào Kho chung">${localBusy ? `Dừng ${localBusy.done}/${localBusy.total}` : '+ Tệp'}</button>`)}
      ${gridHtml('motion', 'motion-grid', [listView.motion, favList('motion'), mineList.map((x) => x.id), farList.map((x) => x.id), [...remoteBusy.keys()]], () => `${card('none', 'Không')}${mineList.map(mineCard).join('')}${farList.map(farCard).join('')}${shown.map((t) => card(t.id, t.name)).join('')}`)}`;
  }

  // Áp mẫu ngay bằng cách sắp chữ có sẵn, rồi nhờ AI chỉnh lại nếu máy đã gắn key
  function applyMotion(id) {
    const picked = getSelectedClip();
    const tpl = Motion.get(id);
    if (!picked || picked.type !== 'text') addTextClip(id === 'none' ? DEFAULT_TEXT : (tpl.group ? tpl.demo.text : 'Khởi đầu mới'), null, tpl && tpl.group ? tpl.demo.duration : 3);
    else pushHistory('Motion Graphics');
    const targets = getTextTargets(getSelectedClip());
    // Mẫu nhiều dòng đọc thẳng nội dung chữ, nên dòng phụ viết thêm phải nằm trong đó
    targets.forEach((c) => {
      if (tpl && tpl.group && Motion.isMotion(c) && !Motion.get(c.mg.tpl).group) { const l = Motion.layoutOf(c); if (l.sub) c.text = `${l.lines.join(' ')}\n${l.sub}`; }
      // Chữ đang có mà chưa có số thì thành dòng phụ của mẫu số nhảy
      if (tpl && tpl.count && !/\d/.test(c.text.split('\n')[0])) { c.text = `${tpl.demo.text.split('\n')[0]}\n${c.text.replace(/\s+/g, ' ').trim()}`; showClipText(c); }
      c.mg = Motion.create(id, c);
      if (tpl) Object.assign(c, { fontFamily: tpl.font, fontSize: 36 });
    });
    renderMediaPanel();
    renderInspector();
    renderPreview();
    showToast(`${tpl ? tpl.name : 'Đã bỏ Motion Graphics'}${targets.length > 1 ? ` · ${targets.length} chữ` : ''}`);
    // Đã có dòng phụ viết thêm thì không để AI tự viết đè
    if (tpl && !tpl.group && !targets.some(Motion.hasOwnSub) && getAiCandidates('script').length) arrangeMotionWithAi(true);
  }

  async function arrangeMotionWithAi(quiet = false) {
    const clip = getSelectedClip();
    if (!clip || !Motion.isMotion(clip) || state.motionBusy) return;
    const targets = getTextTargets(clip).filter(Motion.isMotion);
    const items = targets.map((c) => ({ id: c.id, text: c.text, strict: Boolean(c.caption) }));
    state.motionBusy = true;
    renderMediaPanel();
    let done = 0;
    let failed = '';
    try {
      for (let i = 0; i < items.length; i += 40) {
        const part = items.slice(i, i + 40);
        const res = await callAi('script', (cfg) => api.generateText({ ...cfg, ...Motion.buildAiPrompt(part) }));
        const lays = Motion.parseAiReply(res.text, part);
        if (i === 0 && !quiet) pushHistory('AI sắp chữ');
        part.forEach((x, k) => {
          // Người dùng có thể đã sửa chữ hoặc bỏ mẫu trong lúc chờ AI
          const c = state.clips.find((y) => y.id === x.id);
          if (!lays[k] || !c || c.text !== x.text || !Motion.isMotion(c)) return;
          c.mg = { ...c.mg, src: c.text, ...lays[k] };
          done += 1;
        });
      }
    } catch (err) {
      failed = err.message;
    }
    state.motionBusy = false;
    if (done) scheduleAutosave();
    renderMediaPanel();
    renderPreview();
    if (done) showToast(`AI đã sắp ${done} chữ`);
    else if (!quiet) showToast(failed || 'AI trả về bố cục không hợp lệ, giữ cách sắp hiện tại');
  }

  // Đặt tệp motion của người dùng lên timeline: xem trước bằng bản nhẹ, xuất bằng tệp gốc
  function placeLocalMotion(id) {
    const x = localMotions.find((m) => m.id === id);
    if (!x) return;
    const [m] = addMediaItems([{ name: x.name, filePath: x.missing ? x.preview : x.src, proxyPath: x.preview, type: 'video', duration: x.duration, probe: { width: x.width, height: x.height, duration: x.duration, hasVideo: true, hasAudio: x.hasAudio && !x.missing } }]);
    if (!m) return;
    addMediaToTimeline(m.id, state.currentTime, freeOverlayTrack(state.currentTime, m.duration));
    if (x.missing) showToast('Tệp gốc không còn, dùng bản xem trước 720p');
  }
  async function importLocalMotions() {
    if (localBusy) return api.localMotion.cancel();
    const res = await api.localMotion.add().catch((err) => ({ ok: false, error: err.message }));
    localBusy = null;
    if (res && res.items) localMotions = res.items;
    if (res && res.ok) { listView.motion = { q: '', cat: MINE }; showToast(`Đã thêm ${res.added} motion${res.failed.length ? `, lỗi ${res.failed.length}: ${res.failed[0].name}` : ''}`); }
    renderMediaPanel();
  }

  // Tải một mẫu từ kho riêng rồi đặt luôn lên timeline
  async function takeRemoteMotion(id) {
    if (remoteBusy.has(id)) return;
    remoteBusy.set(id, 0);
    renderMediaPanel();
    const res = await api.privateKho.motion(id).catch((err) => ({ ok: false, error: err.message }));
    remoteBusy.delete(id);
    if (res.ok) localMotions = res.items;
    renderMediaPanel();
    if (!res.ok) return showToast(res.error);
    placeLocalMotion(id);
  }
  async function loadPrivateKho(fresh) {
    const res = await (fresh ? api.privateKho.refresh() : api.privateKho.cached()).catch((err) => ({ ok: false, error: err.message }));
    if (res.fonts) { remoteMotions = res.motion; remotePics = res.pics || []; Fonts.setRemote(res.fonts); await refreshSharedAssetsList(); if (connectBridgeCtrl) connectBridgeCtrl.publishAssets(); if (['text', 'stickers'].includes(state.activeTab)) renderMediaPanel(); }
    return res;
  }

  // Một chữ, nhiều ô nhập: sửa ở ô này thì các ô kia đổi theo, trừ ô đang gõ
  function showClipText(c, ...typing) {
    c.name = c.text.replace(/\s+/g, ' ').trim().slice(0, 26) || 'Văn bản';
    const put = (id, v) => { const el = $(id); if (el && !typing.includes(el) && el.value !== v) el.value = v; };
    put('inspTextContent', c.text);
    if (!Motion.isMotion(c)) return;
    const l = Motion.layoutOf(c);
    put('inpMotionText', c.text);
    put('inpMotionLines', l.lines.join('\n'));
    put('inpMotionSub', l.sub);
  }

  function bindMotion(box) {
    const cur = getSelectedClip();
    const list = mountGrid('motion', 'motion', cur && cur.type === 'text' ? (Motion.isMotion(cur) ? cur.mg.tpl : 'none') : '', applyMotion);
    const fresh = !list._bound;
    list._bound = true;
    if (fresh) list.querySelectorAll('[data-far]').forEach((el) => el.addEventListener('click', () => takeRemoteMotion(el.dataset.far)));
    bindListBar(box, 'motion');
    $('btnMotionMine').addEventListener('click', importLocalMotions);
    if (fresh) list.querySelectorAll('[data-mine]').forEach((el) => {
      const v = el.querySelector('video');
      el.addEventListener('pointerenter', () => { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); });
      el.addEventListener('pointerleave', () => v.pause());
      el.addEventListener('click', async (e) => {
        if (e.target.dataset.mineDel) { localMotions = await api.localMotion.remove(e.target.dataset.mineDel); return renderMediaPanel(); }
        placeLocalMotion(el.dataset.mine);
      });
    });
    $('inpMotionText')?.addEventListener('input', (e) => {
      const c = getSelectedClip();
      if (!c || !e.target.value.trim()) return;
      Motion.setText(c, e.target.value);
      showClipText(c, e.target);
      scheduleAutosave();
      renderTimeline();
      renderPreview();
    });
    const setCount = (change) => {
      const c = getSelectedClip();
      if (!c || !Motion.isMotion(c)) return;
      const n = Count.parse(c.text, Motion.get(c.mg.tpl).count === 'down');
      change(n);
      Motion.setText(c, Count.compose(n));
      showClipText(c);
      scheduleAutosave();
      renderTimeline();
      renderPreview();
    };
    box.querySelectorAll('[data-count]').forEach((el) => {
      const k = el.dataset.count;
      const isNum = k === 'from' || k === 'to';
      el.addEventListener('input', () => setCount((n) => {
        if (!isNum) { n[k] = el.value; return; }
        if (!/\d/.test(el.value)) return;
        const r = Count.read(el.value.trim());
        n[k] = r.v;
        const other = Count.read(box.querySelector(`[data-count="${k === 'from' ? 'to' : 'from'}"]`).value);
        n.d = Math.max(r.d, other.d);
      }));
      // Gõ xong mới chấm lại hàng nghìn, để con trỏ không nhảy khi đang gõ
      if (isNum) el.addEventListener('change', () => { const c = getSelectedClip(); if (c && Motion.isMotion(c)) { const n = Count.parse(c.text, false); el.value = Count.format(n[k], n.d, n.sep); } });
    });
    $('btnCountSwap')?.addEventListener('click', () => { pushHistory('Đảo chiều số'); setCount((n) => { [n.from, n.to] = [n.to, n.from]; }); renderMediaPanel(); });
    $('selMotionFont2')?.addEventListener('change', (e) => {
      getTextTargets(getSelectedClip()).filter(Motion.isMotion).forEach((c) => { c.mg = { ...c.mg, font2: e.target.value }; });
      scheduleAutosave();
      renderPreview();
    });
    $('btnMotionAi')?.addEventListener('click', () => arrangeMotionWithAi());
    $('inpMotionAccent')?.addEventListener('input', (e) => {
      getTextTargets(getSelectedClip()).filter(Motion.isMotion).forEach((c) => { c.mg = { ...c.mg, accent: e.target.value }; });
      scheduleAutosave();
      renderPreview();
    });
    const editLayout = () => {
      const c = getSelectedClip();
      const lines = $('inpMotionLines').value.split('\n').map((x) => x.trim()).filter(Boolean);
      if (!c || !lines.length) return;
      Motion.setLayout(c, lines, $('inpMotionSub').value);
      showClipText(c, $('inpMotionLines'), $('inpMotionSub'));
      scheduleAutosave();
      renderTimeline();
      renderPreview();
    };
    $('inpMotionLines')?.addEventListener('input', editLayout);
    $('inpMotionSub')?.addEventListener('input', editLayout);
  }

  // Chọn phông: chưa có trên máy thì tải, rồi đổi cho chữ đang chọn hoặc thêm chữ mới
  async function pickFont(fontId, btn) {
    const far = Fonts.shown().find((f) => f.id === fontId && f.remote);
    if (far) {
      btn?.classList.add('loading');
      const res = await api.privateKho.font(far.remote).catch((err) => ({ ok: false, error: err.message }));
      btn?.classList.remove('loading');
      if (!res.ok) return showToast(res.error);
      Fonts.setMine(res.fonts);
      renderMediaPanel();
    }
    if (!Fonts.isReady(fontId)) {
      btn?.classList.add('loading');
      const err = await Fonts.load(fontId).then(() => null, (e) => e);
      btn?.classList.remove('loading');
      if (err) return showToast(`${err.message}, kiểm tra mạng`);
    }
    state.selectedFontId = fontId;
    const c = getSelectedClip();
    if (c && c.type === 'text') {
      applyTextStyle(c, { fontFamily: fontId }, 'Đổi phông chữ');
      renderMediaPanel();
      renderInspector();
      renderPreview();
      showToast(`Đã đổi phông chữ ${fontId}`);
    } else {
      addTextClip(DEFAULT_TEXT, null, 3, fontId);
      showToast(`Đã thêm chữ phông ${fontId}`);
    }
  }

  // Phông của người dùng có thể nặng nên chỉ nạp khi ô hiện ra
  const lazyFonts = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { lazyFonts.unobserve(e.target); Fonts.load(e.target.dataset.lazyFont).catch(() => {}); } }));
  function bindFontList(box) {
    bindListBar(box, 'font');
    box.querySelectorAll('[data-lazy-font]').forEach((el) => lazyFonts.observe(el));
    $('btnAddFonts').addEventListener('click', async () => {
      const res = await api.importFonts(Object.keys(CaptionAss.FONTS)).catch(() => null);
      if (!res || !res.ok) return;
      Fonts.setMine(res.fonts);
      if (res.added.length) listView.font = { q: '', cat: MINE };
      renderMediaPanel();
      renderInspector();
      showToast(`Đã thêm ${res.added.length} phông${res.failed.length ? `. Bỏ qua ${res.failed.length}: ${res.failed.slice(0, 3).map((f) => `${f.name} ${f.why}`).join('; ')}` : ''}`);
    });
  }

  function bindTextEffects(box, key = 'textfx') {
    const cur = getSelectedClip();
    mountGrid(key, 'capanim', cur && cur.type === 'text' ? textEffectOf(cur) : '', (id, btn) => {
      const picked = getSelectedClip();
      if (!picked || picked.type !== 'text') addTextClip(DEFAULT_TEXT);
      const n = applyTextStyle(getSelectedClip(), { captionAnim: id, karaoke: id === 'karaoke', mg: null }, 'Hiệu ứng chữ');
      renderMediaPanel();
      renderInspector();
      showToast(`${btn.querySelector('span').textContent}${n > 1 ? ` · ${n} chữ` : ''}`);
    });
  }

  // ===== YÊU THÍCH: bấm sao thì ghim lên đầu danh sách, nhớ qua mọi dự án =====
  const favList = (kind) => (state.settings.favorites && state.settings.favorites[kind]) || [];
  const favStar = (kind, id) => {
    const on = favList(kind).includes(id);
    return `<span class="fav-star ${on ? 'on' : ''}" role="button" data-fav="${kind}:${escapeHtml(id)}" title="${on ? 'Bỏ yêu thích' : 'Yêu thích'}"><em class="ic ic-star"></em></span>`;
  };
  function favFirst(kind, list) {
    const fav = favList(kind);
    if (!fav.length) return list;
    const rank = (x) => (x.id === 'none' ? 0 : (fav.includes(x.id) ? 1 : 2));
    return list.slice().sort((a, b) => rank(a) - rank(b));
  }
  function toggleFavorite(key) {
    const kind = key.slice(0, key.indexOf(':'));
    const id = key.slice(key.indexOf(':') + 1);
    const cur = favList(kind);
    const on = !cur.includes(id);
    state.settings.favorites = { ...(state.settings.favorites || {}), [kind]: on ? [...cur, id] : cur.filter((x) => x !== id) };
    if (api) api.saveConfig({ settings: state.settings }).catch(() => {});
    renderMediaPanel();
    renderInspector();
    showToast(on ? 'Đã ghim lên đầu' : 'Đã bỏ yêu thích');
  }

  // Nhạc, âm thanh, nhãn dán có sẵn của FrameLab không hiện trong kho phương tiện của người dùng
  const isBuiltinMedia = (m) => Boolean(m.bgmTrackId) || /\/(?:_library|Tai-nguyen\/Thu-vien)\/[^/]+$/i.test(normalizeMediaPath(m.filePath));
  // Bản cũ của cảnh đã sửa (cu) không hiện nữa, trừ khi hoàn tác đưa nó về dòng thời gian
  const userMedia = () => state.mediaLibrary.filter((m) => !isBuiltinMedia(m) && (!m.cu || state.clips.some((c) => c.mediaId === m.id)));

  // ===== THƯ VIỆN TÍCH HỢP =====
  let _dragLibraryId = null;
  function freeOverlayTrack(start, duration) {
    let i = 2;
    while (overlapsAny(state.clips.filter((c) => c.track === `V${i}`), { start, duration })) i++;
    return `V${i}`;
  }

  // ===== BỘ STICKER VÀ MEME RIÊNG =====
  // Danh mục nằm ở kho riêng; bấm vào mới tải, tải rồi thì nằm trong Kho chung nên dự án nào cũng dùng lại
  let remotePics = [];
  let picBulk = null;
  function pics(kind) {
    const cat = kind === 'pack' ? 'sticker' : 'meme';
    const have = new Map(state.sharedAssets.filter((a) => a.category === cat && ['image', 'video'].includes(a.type)).map((a) => [`${a.folder}/${a.name}`.normalize('NFC'), a]));
    const list = remotePics.filter((x) => x.kind === cat).map((x) => {
      const key = `${x.cat}/${x.name}.${x.ext}`.normalize('NFC');
      const got = have.get(key);
      have.delete(key);
      const file = got ? toFileUrl(got.filePath) : '';
      return { id: `pic:${x.id}`, name: x.name, cat: x.cat, type: x.type, far: !got, filePath: got ? got.filePath : '', file, src: x.thumb || (x.type === 'image' && file) || (x.drive ? `https://lh3.googleusercontent.com/d/${x.drive}=w160` : '') };
    });
    const others = [...have.values()].map((a) => ({ id: `pic:${a.filePath}`, name: SharedAssetsMod.titleOf(a.name), cat: a.folder || 'Khác', type: a.type, far: false, filePath: a.filePath, file: toFileUrl(a.filePath), src: a.type === 'image' ? toFileUrl(a.filePath) : '' }));
    return [...others, ...list];
  }
  async function addPic(id, atSec, track) {
    const kind = pics('meme').some((x) => x.id === id) ? 'meme' : 'pack';
    const item = pics(kind).find((x) => x.id === id);
    if (!item || remoteBusy.has(id)) return;
    let { filePath } = item;
    if (item.far) {
      remoteBusy.set(id, 0);
      renderMediaPanel();
      const res = await api.privateKho.pic(id.slice(4)).catch((err) => ({ ok: false, error: err.message }));
      remoteBusy.delete(id);
      await refreshSharedAssetsList();
      renderMediaPanel();
      if (!res.ok) return showToast(res.error);
      filePath = res.filePath;
    }
    const probe = item.type === 'video' ? await api.probeMedia(filePath).catch(() => null) : null;
    if (item.type === 'video' && !probe) return showToast('Không đọc được tệp này');
    const [m] = addMediaItems([{ name: item.name, filePath, type: item.type, probe, duration: probe ? probe.duration : 3 }]);
    if (!m) return;
    const start = atSec === null ? state.currentTime : Math.max(0, atSec);
    addMediaToTimeline(m.id, start, track && getTrackFamily(track) === 'V' && track !== 'V1' ? track : freeOverlayTrack(start, m.duration));
    const clip = getSelectedClip();
    if (!clip) return;
    clip.scale = kind === 'meme' ? 60 : 35;
    state.inspectorTab = 'video';
    renderInspector();
    renderPreview();
  }
  async function takeAllPics(kind) {
    if (picBulk) { picBulk.stop = true; return; }
    const list = pics(kind).filter((x) => x.far);
    const job = { done: 0, total: list.length, stop: false, bad: '' };
    picBulk = job;
    renderMediaPanel();
    const worker = async () => {
      while (list.length && !job.stop) {
        const res = await api.privateKho.pic(list.shift().id.slice(4)).catch((err) => ({ ok: false, error: err.message }));
        if (res.ok) job.done += 1; else { job.bad = res.error; if (/giới hạn|kết nối|Mã truy cập/.test(res.error)) job.stop = true; }
        const b = document.querySelector('#btnPicAll');
        if (b) b.textContent = `Dừng ${job.done}/${job.total}`;
      }
    };
    await Promise.all([1, 2, 3, 4].map(worker));
    picBulk = null;
    await refreshSharedAssetsList();
    renderMediaPanel();
    showToast(job.bad ? `Đã tải ${job.done}/${job.total}. ${job.bad}` : `Đã lưu ${job.done} mục vào kho chung`);
  }

  // ===== NHẠC TRONG KHO RIÊNG =====
  async function loadMyMusic(fresh) {
    const res = await (fresh ? api.music.list().then((r) => (r.ok ? r.songs : null)) : api.music.cached()).catch(() => null);
    if (!LibraryPanel.mine.sync) LibraryPanel.mine.left = await api.music.left().catch(() => null);
    if (!res || (fresh && LibraryPanel.mine.sync)) return;
    LibraryPanel.setMine(res);
    if (connectBridgeCtrl) connectBridgeCtrl.publishAssets();
    if (['audio', 'media'].includes(state.activeTab)) renderMediaPanel();
  }
  // Bài còn trên kho thì tải về Kho chung rồi mới nghe hoặc thêm
  async function mineFile(item) {
    const res = await api.music.get(item.rel).catch((err) => ({ ok: false, error: err.message }));
    if (!res.ok) { showToast(res.error); return ''; }
    if (res.probe) { item.duration = res.probe.duration; item.probe = res.probe; }
    refreshSharedAssetsList();
    return res.filePath;
  }
  async function myMusic(what) {
    if (what === 'stop') { api.music.stop(); return; }
    if (LibraryPanel.mine.sync) return;
    LibraryPanel.mine.sync = { percent: what === 'tiep' && LibraryPanel.mine.left ? LibraryPanel.mine.left.percent : 0 };
    renderMediaPanel();
    const res = await api.music.upload(what).catch((err) => ({ ok: false, error: err.message }));
    LibraryPanel.mine.sync = null;
    LibraryPanel.mine.left = await api.music.left().catch(() => null);
    if (res.ok) LibraryPanel.setMine(res.songs); else await loadMyMusic(false);
    renderMediaPanel();
    if (res.canceled) return;
    if (res.needSetup) { openModal('aiModal'); $('khoRepoInput').scrollIntoView({ block: 'center' }); }
    showToast(!res.ok ? res.error : [`${res.stopped ? `Đã dừng ở ${res.percent}%, đưa` : 'Đã đưa'} lên ${res.added} bài`, res.skipped ? `bỏ ${res.skipped} bài trùng` : '', res.big ? `bỏ ${res.big} bài quá nặng` : ''].filter(Boolean).join(', '));
    if (connectBridgeCtrl) connectBridgeCtrl.publishAssets();
  }

  async function addLibraryItem(id, atSec = null, track = null) {
    if (String(id).startsWith('pic:')) return addPic(id, atSec, track);
    const item = LibraryPanel.find(id);
    if (!item || !api) return;
    if (item.rel) {
      const filePath = await mineFile(item);
      const [m] = filePath ? addMediaItems([{ name: item.name, filePath, probe: item.probe, type: 'audio', duration: item.duration }]) : [];
      if (m) addMediaToTimeline(m.id, atSec === null ? state.currentTime : Math.max(0, atSec), track && getTrackFamily(track) === 'A' ? track : null);
      return;
    }
    const kho = LibraryPanel.isKho(item);
    const res = await (kho ? api.getKhoAsset(item.file) : api.importLibraryAsset(item.file)).catch(() => null);
    if (!res || !res.ok) return showToast(kho ? 'Không tải được từ kho, kiểm tra mạng' : 'Không lấy được tệp từ thư viện');
    const isSticker = /^(stickers|nhan-dan|nhan-dan-dong)\//.test(item.file);
    const moving = item.file.endsWith('.webm');
    const [m] = addMediaItems([{ name: item.name, filePath: res.filePath, probe: res.probe, type: isSticker ? (moving ? 'video' : 'image') : 'audio', duration: isSticker && !moving ? 3 : item.duration }]);
    if (!m) return;
    const start = atSec === null ? state.currentTime : Math.max(0, atSec);
    const wanted = isSticker
      ? (track && getTrackFamily(track) === 'V' && track !== 'V1' ? track : freeOverlayTrack(start, m.duration))
      : (track && getTrackFamily(track) === 'A' ? track : null);
    addMediaToTimeline(m.id, start, wanted);
    if (isSticker) {
      const clip = getSelectedClip();
      clip.scale = item.id.startsWith('l_') ? 55 : 30;
      state.inspectorTab = 'video';
      renderInspector();
      renderPreview();
    }
  }

  async function addOnlineAudio(item) {
    const res = await (item.id.startsWith('fs_') ? api.downloadOnline(item) : api.downloadFreeAudio(item)).catch(() => null);
    if (!res || !res.ok) return showToast('Không tải được tệp này');
    const [m] = addMediaItems([{ name: item.title, filePath: res.filePath, probe: res.probe, type: 'audio' }]);
    if (!m) return;
    if (item.needCredit) m.credit = item.credit;
    addMediaToTimeline(m.id, state.currentTime);
  }

  async function addPixabay(item) {
    const res = await api.downloadOnline(item).catch(() => null);
    if (!res || !res.ok) return showToast('Không tải được tệp này');
    const [m] = addMediaItems([{ name: item.title, filePath: res.filePath, probe: res.probe, type: item.type }]);
    if (!m) return;
    m.credit = `${item.creator} · Pixabay`;
    addMediaToTimeline(m.id);
  }

  // Có key Pixabay thì bìa nhạc lấy ảnh đúng chủ đề từng nhóm
  function useOnlineCovers(on) {
    Covers.setLoader(on && api ? (q) => api.onlineCovers(q).then((l) => l.map(toFileUrl)) : null);
  }

  function libraryContext() {
    return {
      favFirst,
      favStar,
      isFav: (kind, id) => favList(kind).includes(id),
      rerender: renderMediaPanel,
      onNeedKey: () => { openModal('aiModal'); $('pixabayKeyInput').scrollIntoView({ block: 'center' }); },
      searchPixabay: (q) => (api ? api.searchOnline({ ...q, source: 'pixabay' }).catch(() => null) : Promise.resolve(null)),
      onAddPixabay: addPixabay,
      openPage: (url) => api && api.openSourcePage(url),
      onDragStart: (id) => { _dragLibraryId = id; },
      onAdd: (id) => addLibraryItem(id),
      onMusic: myMusic,
      mineFile,
      fileUrl: toFileUrl,
      pics,
      picBusy: (id) => remoteBusy.has(id),
      picFar: (kind) => pics(kind).filter((x) => x.far).length,
      picBulk: () => (picBulk ? `Dừng ${picBulk.done}/${picBulk.total}` : ''),
      onPicAll: takeAllPics,
      searchOnline: (q) => (api ? (q.kind === 'freesound' ? api.searchOnline({ ...q, source: 'freesound' }) : api.searchFreeAudio(q)).catch(() => null) : Promise.resolve(null)),
      onAddOnline: addOnlineAudio,
      onCopyCredit: (text) => navigator.clipboard.writeText(text).then(() => showToast('Đã chép dòng ghi nguồn')),
      synthTracks: Catalog.BGM_TRACKS,
      synthPlayingId: () => state.playingBgmId,
      onSynthStop: () => { if (state.playingBgmId) { BgmSynth.stopPreview(); state.playingBgmId = null; } },
      onSynthPlay: (id) => {
        if (state.playingBgmId === id) { BgmSynth.stopPreview(); state.playingBgmId = null; return renderMediaPanel(); }
        const track = Catalog.BGM_TRACKS.find((t) => t.id === id);
        if (!track) return;
        state.playingBgmId = id;
        renderMediaPanel();
        BgmSynth.previewTrack(track, () => { if (state.playingBgmId === id) { state.playingBgmId = null; renderMediaPanel(); } });
      },
      onSynthAdd: (id) => { const track = Catalog.BGM_TRACKS.find((t) => t.id === id); if (track) addBgmTrackToTimeline(track); }
    };
  }

  const subTabs = (list, active, attr) => `<div class="media-subtabs">${list.map(([id, label]) => `<button type="button" class="media-subtab ${active === id ? 'active' : ''}" data-${attr}="${id}">${label}</button>`).join('')}</div>`;

  function detectMediaType(name) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (['mp3', 'wav', 'aac', 'm4a', 'flac', 'ogg'].includes(ext)) return 'audio';
    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
    return 'video';
  }

  // Bản 540p cho mức xem 1/2 và 1/4, chỉ sống trong phiên này
  const liteOf = new Map();
  function getMediaSrc(mediaItem) {
    if (!mediaItem) return '';
    if (state.previewQuality !== 1 && liteOf.has(mediaItem.id)) return toFileUrl(liteOf.get(mediaItem.id));
    if (mediaItem.proxyPath) return toFileUrl(mediaItem.proxyPath);
    return mediaItem.objectUrl || toFileUrl(mediaItem.filePath) || mediaItem.url || '';
  }

  function enterSourcePreview(mediaId) {
    const m = state.mediaLibrary.find((x) => x.id === mediaId);
    if (!m) return;
    if (state.isPlaying) togglePlay();
    stopSourcePreviewPlayback();
    if (state.previewMediaId && state.previewMediaId !== m.id) closeElement(state.previewMediaId);
    state.previewMediaId = m.id;
    openElement(m.id);
    state.selectedMediaId = m.id;
    state.lastFocusZone = 'media';
    const typeLabel = m.type === 'image' ? 'Hình ảnh' : m.type === 'video' ? 'Video' : 'Âm thanh';
    const hdr = $('playerHeaderTitle');
    if (hdr) hdr.textContent = `Xem trước — ${typeLabel}`;
    const exitBtn = $('btnExitSourcePreview');
    if (exitBtn) exitBtn.style.display = 'inline-flex';
    renderMediaPanel();
    renderPreview();
  }

  function exitSourcePreview(silent = false) {
    if (!state.previewMediaId) return;
    stopSourcePreviewPlayback();
    closeElement(state.previewMediaId);
    state.previewMediaId = null;
    const hdr = $('playerHeaderTitle');
    if (hdr) hdr.textContent = 'Trình phát';
    const exitBtn = $('btnExitSourcePreview');
    if (exitBtn) exitBtn.style.display = 'none';
    if (!silent) {
      renderMediaPanel();
      renderPreview();
      updatePlayheadUI();
    }
  }

  function deletePickedMedia() {
    const ids = state.mediaPicked.filter((id) => state.mediaLibrary.some((m) => m.id === id));
    if (ids.length < 2) return deleteSelectedMediaItem();
    ids.forEach((id) => { state.selectedMediaId = id; deleteSelectedMediaItem(); });
    state.mediaPicked = [];
    showToast(`Đã xóa ${ids.length} tệp khỏi kho dự án`);
    return true;
  }

  function deleteSelectedMediaItem() {
    const targetId = state.selectedMediaId || state.previewMediaId;
    if (!targetId) return false;
    const idx = state.mediaLibrary.findIndex((x) => x.id === targetId);
    if (idx === -1) return false;
    const item = state.mediaLibrary[idx];
    const hasLinkedClips = state.clips.some((c) => c.mediaId === targetId);
    if (hasLinkedClips) pushHistory();
    state.mediaLibrary.splice(idx, 1);
    if (hasLinkedClips) {
      state.clips = state.clips.filter((c) => c.mediaId !== targetId);
      if (state.selectedClipId && !state.clips.some((c) => c.id === state.selectedClipId)) {
        state.selectedClipId = null;
      }
    }
    if (state.previewMediaId === targetId) exitSourcePreview(true);
    state.selectedMediaId = null;
    const el = state.mediaElements.get(targetId);
    releaseElement(el);
    revokeItemUrl(item);
    state.mediaElements.delete(targetId);
    renderMediaPanel();
    renderTimeline();
    renderInspector();
    renderPreview();
    scheduleAutosave();
    showToast(`Đã xóa "${item.name}" khỏi kho dự án`);
    return true;
  }

  let _srcPreviewRaf = null;
  function stopSourcePreviewPlayback() {
    if (!state.isSourcePlaying) return;
    state.isSourcePlaying = false;
    if (_srcPreviewRaf) cancelAnimationFrame(_srcPreviewRaf);
    _srcPreviewRaf = null;
    if (state.previewMediaId) {
      const el = state.mediaElements.get(state.previewMediaId);
      if (el && typeof el.pause === 'function') el.pause();
    }
    const icon = $('playIcon');
    if (icon) icon.innerHTML = '<polygon points="6 4 20 12 6 20 6 4"/>';
  }

  function toFileUrl(filePath) {
    if (!filePath) return '';
    if (filePath.startsWith('blob:') || filePath.startsWith('data:') || filePath.startsWith('file://')) return filePath;
    const normalized = filePath.replace(/\\/g, '/');
    const encoded = normalized.split('/').map((seg, i) => (i === 0 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg))).join('/');
    return encoded.startsWith('/') ? `file://${encoded}` : `file:///${encoded}`;
  }

  // Thu hồi blob và ngắt nguồn để Chromium trả lại RAM
  function revokeItemUrl(item) {
    if (item && String(item.objectUrl || '').startsWith('blob:')) {
      URL.revokeObjectURL(item.objectUrl);
      item.objectUrl = '';
    }
  }

  function releaseElement(el) {
    if (!(el instanceof HTMLMediaElement)) return;
    try { el.pause(); el.removeAttribute('src'); el.load(); } catch (_) {}
  }

  function releaseMediaElements() {
    if (playback) playback.releaseAll();
    state.mediaElements.forEach(releaseElement);
    state.mediaElements.clear();
    state.mediaLibrary.forEach(revokeItemUrl);
  }

  function createMediaElement(item) {
    releaseElement(state.mediaElements.get(item.id));
    const hasFile = Boolean(item.filePath);
    const validObjUrl = item.objectUrl && !String(item.objectUrl).startsWith('blob:') ? item.objectUrl : '';
    const url = hasFile ? toFileUrl(item.proxyPath || item.filePath) : (item.objectUrl || validObjUrl);
    if (item.type === 'image') {
      const img = new Image();
      img.onload = () => renderPreview();
      img.onerror = () => { if (state.mediaElements.get(item.id) === img) checkLost(item); };
      state.mediaElements.set(item.id, img);
      // Khung xem cao nhất 1920 điểm: ảnh máy ảnh vài chục triệu điểm chỉ làm khựng lúc giải mã. Xuất vẫn lấy ảnh gốc
      const px = (Number(item.width) || 0) * (Number(item.height) || 0);
      if ((!px || px > 8e6) && item.filePath && !/\.(gif|svg|apng)$/i.test(item.filePath || item.name || '')) {
        Pro.smallImage(url, 2880, 0.94).then((b) => {
          if (state.mediaElements.get(item.id) !== img) return;
          if (!b) { img.src = url; return; }
          const u = URL.createObjectURL(b);
          img.addEventListener('load', () => URL.revokeObjectURL(u), { once: true });
          img.src = u;
        });
      } else img.src = url;
    } else if (item.type === 'video' || item.type === 'audio') {
      const el = document.createElement(item.type);
      const live = () => state.mediaElements.get(item.id) === el;
      el.preload = 'metadata';
      el.playsInline = true;
      if (item.type === 'video') {
        el.addEventListener('loadeddata', () => { if (!state.isPlaying) renderPreview(); });
        el.addEventListener('seeked', () => { if (!state.isPlaying) renderPreview(); });
        el.addEventListener('loadedmetadata', () => { if (live() && !el.videoWidth) mediaUnplayable(item); });
      }
      el.addEventListener('error', () => { if (live() && el.getAttribute('src')) mediaUnplayable(item); });
      state.mediaElements.set(item.id, el);
      tryLine.push({ item, el, url });
      tryNext();
    }
  }

  // Mỗi trình phát đang mở giữ hẳn một bộ giải mã và vùng nhớ khung hình, nên tệp trong kho chỉ được mở lần lượt
  // để biết có đọc được không rồi đóng ngay; chỉ tệp đang xem trước mới được mở lâu
  const tryLine = [];
  let trying = 0;
  async function tryNext() {
    if (trying >= 2 || !tryLine.length) return;
    const { item, el, url } = tryLine.shift();
    trying++;
    if (state.mediaElements.get(item.id) === el && !el.getAttribute('src')) {
      await new Promise((done) => {
        const timer = setTimeout(done, 5000);
        for (const ev of ['loadeddata', 'error']) el.addEventListener(ev, () => { clearTimeout(timer); done(); }, { once: true });
        el.src = url;
      });
      if (state.previewMediaId !== item.id) releaseElement(el);
    }
    trying--;
    tryNext();
  }
  function openElement(id) {
    const el = state.mediaElements.get(id);
    const m = state.mediaLibrary.find((x) => x.id === id);
    if (!(el instanceof HTMLMediaElement) || !m) return;
    el.preload = 'auto';
    if (!el.getAttribute('src')) el.src = m.filePath ? toFileUrl(m.proxyPath || m.filePath) : m.objectUrl;
  }
  function closeElement(id) {
    const el = state.mediaElements.get(id);
    if (el instanceof HTMLMediaElement) { el.preload = 'metadata'; releaseElement(el); }
  }

  let activeInternalDragMediaId = null;

  function normalizeMediaPath(fp) {
    return String(fp || '').trim().replace(/\\/g, '/').toLowerCase();
  }

  let activeInternalDragIds = [];
  // Tệp nằm trong nhóm đang chọn thì lấy cả nhóm, theo thứ tự hiển thị trong kho
  function pickedWith(id) {
    return state.mediaPicked.length > 1 && state.mediaPicked.includes(id)
      ? state.mediaLibrary.filter((m) => state.mediaPicked.includes(m.id)).map((m) => m.id)
      : [id];
  }

  function pickMedia(ids) {
    state.mediaPicked = [...new Set(ids)];
    state.selectedMediaId = state.mediaPicked[state.mediaPicked.length - 1] || null;
    state.lastFocusZone = 'media';
    $('mediaBody').querySelectorAll('.media-card').forEach((c) => c.classList.toggle('selected', state.mediaPicked.includes(c.dataset.mid)));
  }

  // Quét vùng trong kho phương tiện để chọn nhiều tệp
  function startMediaMarquee(e) {
    if (e.button !== 0 || e.target.closest('.media-card, button, input, select, .dropzone')) return;
    const area = e.currentTarget;
    const at = (ev) => { const b = area.getBoundingClientRect(); return { x: ev.clientX - b.left + area.scrollLeft, y: ev.clientY - b.top + area.scrollTop }; };
    if (e.clientX - area.getBoundingClientRect().left > area.clientWidth) return;
    const from = at(e);
    const keep = e.shiftKey || e.ctrlKey || e.metaKey ? state.mediaPicked.slice() : [];
    let box = null;
    let last = e;
    let timer = null;
    const paint = () => {
      const v = area.getBoundingClientRect();
      if (last.clientY > v.bottom - 24) area.scrollTop += 14; else if (last.clientY < v.top + 24) area.scrollTop -= 14;
      const p = at(last);
      const L = Math.max(0, Math.min(from.x, p.x));
      const T = Math.max(0, Math.min(from.y, p.y));
      Object.assign(box.style, { left: `${L}px`, top: `${T}px`, width: `${Math.min(area.clientWidth, Math.max(from.x, p.x)) - L}px`, height: `${Math.min(area.scrollHeight, Math.max(from.y, p.y)) - T}px` });
      const m = box.getBoundingClientRect();
      pickMedia([...keep, ...[...area.querySelectorAll('.media-card')].filter((c) => {
        const q = c.getBoundingClientRect();
        return q.left < m.right && q.right > m.left && q.top < m.bottom && q.bottom > m.top;
      }).map((c) => c.dataset.mid)]);
    };
    const onMove = (ev) => {
      last = ev;
      if (!box) {
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
        box = document.createElement('div');
        box.className = 'tl-marquee';
        area.appendChild(box);
        timer = setInterval(paint, 30);
      }
      paint();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      clearInterval(timer);
      if (box) box.remove();
      else pickMedia(keep);
      if (state.mediaPicked.length > 1) showToast(`Đã chọn ${state.mediaPicked.length} tệp`);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  // Đặt nhiều tệp nối tiếp nhau; ảnh và video chung một mạch, âm thanh một mạch riêng
  function addManyMedia(ids, dropSec = null, track = null) {
    if (ids.length === 1) return addMediaToTimeline(ids[0], dropSec, track);
    const items = ids.map((id) => state.mediaLibrary.find((m) => m.id === id)).filter(Boolean);
    if (!items.length) return;
    pushHistory('Thêm nhiều tệp');
    const made = [];
    for (const fam of ['V', 'A']) {
      const list = items.filter((m) => (m.type === 'audio' ? 'A' : 'V') === fam);
      if (!list.length) continue;
      const total = list.reduce((t, m) => t + (Number(m.duration) || 0), 0);
      const end = state.clips.filter((c) => c.track === `${fam}1`).reduce((t, c) => Math.max(t, c.start + c.duration), 0);
      let at = dropSec === null ? end : dropSec;
      const seat = track && getTrackFamily(track) === fam && dropSec !== null ? { track, start: at, duration: total } : null;
      if (seat) seatClips([seat], planLayer([seat], getTrackIndex(track)));
      const lane = seat ? seat.track : track && getTrackFamily(track) === fam ? track : (dropSec === null ? `${fam}1` : findFreeTrack(fam, at, total));
      for (const m of list) {
        addMediaToTimeline(m.id, at, lane, true);
        const c = state.clips[state.clips.length - 1];
        made.push(c.id);
        at = c.start + c.duration;
      }
    }
    setSelection(made);
    state.mediaPicked = [];
    exitSourcePreview(true);
    renderTimeline();
    renderMediaPanel();
    renderInspector();
    renderPreview();
    showToast(`Đã thêm ${made.length} tệp vào dòng thời gian`);
  }

  function extractInternalMediaId(e) {
    if (activeInternalDragMediaId && state.mediaLibrary.some((m) => m.id === activeInternalDragMediaId)) {
      return activeInternalDragMediaId;
    }
    const dt = e && e.dataTransfer;
    if (!dt || !dt.getData) return '';
    const direct = dt.getData('application/x-framelab-media');
    if (direct && state.mediaLibrary.some((m) => m.id === direct)) return direct;
    const plain = dt.getData('text/plain');
    if (plain && state.mediaLibrary.some((m) => m.id === plain)) return plain;
    return '';
  }

  function getTrackFamily(track) {
    const t = String(track || 'V1').toUpperCase();
    return ['T', 'A', 'F'].includes(t[0]) ? t[0] : 'V'; // F: lớp hiệu ứng, bộ lọc, màu phủ lên mọi hình bên dưới
  }

  function getTrackIndex(track) {
    const n = parseInt(String(track || 'V1').slice(1), 10);
    return Number.isFinite(n) && n >= 1 ? n : 1;
  }

  function ensureTrackState(trackName) {
    if (!state.trackState[trackName]) {
      state.trackState[trackName] = { hidden: false, muted: false };
    }
    return state.trackState[trackName];
  }

  // Nghe, xem riêng một lớp: chỉ đổi bản xem trước, không đổi bản xuất
  function trackLive(tr) {
    const ts = state.trackState[tr] || {};
    const on = Object.entries(state.trackState).filter(([, v]) => v.solo).map(([k]) => k).filter((k) => state.clips.some((c) => c.track === k));
    if (!on.length) return ts;
    const fam = getTrackFamily(tr);
    return { ...ts, hidden: ts.hidden || (fam !== 'A' && on.some((k) => getTrackFamily(k) !== 'A') && !ts.solo), muted: ts.muted || (on.some((k) => ['A', 'V'].includes(getTrackFamily(k))) && !ts.solo) };
  }

  function getActiveTracks() {
    let maxT = 1, maxV = 1, maxA = 1, maxF = 0;
    state.clips.forEach((c) => {
      const fam = getTrackFamily(c.track);
      const idx = getTrackIndex(c.track);
      if (fam === 'T' && idx > maxT) maxT = idx;
      if (fam === 'V' && idx > maxV) maxV = idx;
      if (fam === 'A' && idx > maxA) maxA = idx;
      if (fam === 'F' && idx > maxF) maxF = idx;
    });
    const tTracks = [];
    for (let i = maxT; i >= 1; i--) tTracks.push(`T${i}`);
    const vTracks = [];
    for (let i = maxV; i >= 1; i--) vTracks.push(`V${i}`);
    const aTracks = [];
    for (let i = 1; i <= maxA; i++) aTracks.push(`A${i}`);
    const fTracks = [];
    for (let i = maxF; i >= 1; i--) fTracks.push(`F${i}`);
    return { tTracks, fTracks, vTracks, aTracks, maxT, maxV, maxA };
  }

  const overlapsAny = (list, c) => list.some((o) => c.start < o.start + o.duration - 0.02 && c.start + c.duration > o.start + 0.02);

  function findFreeTrack(family, start, duration, excludeClipId = null) {
    const me = { start: Math.max(0, Number(start) || 0), duration: Math.max(0.1, Number(duration) || 1) };
    let idx = 1;
    while (overlapsAny(state.clips.filter((c) => c.id !== excludeClipId && c.track === `${family}${idx}`), me)) idx++;
    return `${family}${idx}`;
  }

  // ===== XẾP LỚP BẰNG CÁCH KÉO LÊN XUỐNG =====
  // Chỗ trống thì nằm vào lớp đó, vướng clip khác thì chen một lớp mới ngay cạnh
  function planLayer(group, want, dir = 1) {
    const fam = getTrackFamily(group[0].track);
    const others = state.clips.filter((c) => getTrackFamily(c.track) === fam && !group.includes(c));
    const lo = Math.min(...group.map((c) => getTrackIndex(c.track)));
    const span = Math.max(...group.map((c) => getTrackIndex(c.track))) - lo + 1;
    const top = others.reduce((m, c) => Math.max(m, getTrackIndex(c.track)), 0);
    const fits = (at) => group.every((g) => !overlapsAny(others.filter((o) => getTrackIndex(o.track) === at + getTrackIndex(g.track) - lo), g));
    const at = Math.max(1, Math.min(want, Math.max(top + 1, lo)));
    if (fits(at)) return { fam, at, lo, span, insert: false };
    let next = dir > 0 ? at + 1 : at;
    if (fam === 'V') next = Math.max(2, next); // V1 là lớp chính, không chen xuống dưới
    return { fam, at: next, lo, span, insert: !fits(next) };
  }
  function moveLayers(fam, to) {
    const kept = {};
    for (const [k, v] of Object.entries(state.trackState)) {
      const n = getTrackFamily(k) === fam ? to(getTrackIndex(k)) : 0;
      kept[n ? `${fam}${n}` : k] = v;
    }
    state.trackState = kept;
    const mix = state.project.mix;
    if (mix && mix.tracks) mix.tracks = Object.fromEntries(Object.entries(mix.tracks).map(([k, v]) => { const n = getTrackFamily(k) === fam ? to(getTrackIndex(k)) : 0; return [n ? `${fam}${n}` : k, v]; }));
  }
  function seatClips(group, plan) {
    const { fam, at, lo, span, insert } = plan;
    const all = () => state.clips.filter((c) => getTrackFamily(c.track) === fam);
    const hadBase = all().some((c) => c.track === `${fam}1`);
    if (insert) {
      all().forEach((c) => { const n = getTrackIndex(c.track); if (!group.includes(c) && n >= at) c.track = `${fam}${n + span}`; });
      moveLayers(fam, (n) => (n >= at ? n + span : n));
    }
    group.forEach((c) => { c.track = `${fam}${at + getTrackIndex(c.track) - lo}`; });
    // Lớp vừa bị kéo hết clip đi thì dồn lại, không để dòng trống
    const used = [...new Set([...all(), ...group].map((c) => getTrackIndex(c.track)))].sort((a, b) => a - b);
    if (!hadBase && !used.includes(1)) used.unshift(1);
    const spot = new Map(used.map((n, i) => [n, i + 1]));
    if (used.some((n, i) => n !== i + 1)) {
      moveLayers(fam, (n) => spot.get(n) || used.length + n);
      new Set([...all(), ...group]).forEach((c) => { c.track = `${fam}${spot.get(getTrackIndex(c.track))}`; });
    }
    group.forEach((c) => ensureTrackState(c.track));
  }

  // Bản xem nhẹ chỉ dùng để xem trước (video trên 1080p, nền trong suốt, hoặc máy không giải mã được). Xuất luôn lấy tệp gốc
  const shortSide = (m) => Math.min(Number(m.width) || 0, Number(m.height) || 0);
  const needsProxy = (m) => m.type === 'video' && m.filePath && !m.proxyPath && (m.seeThrough || shortSide(m) >= 1440 || state.settings.proxyEnabled);
  const proxyTried = new Set();
  let proxyLine = Promise.resolve();
  function makeProxy(item) {
    if (!api || !api.generateProxy || proxyTried.has(item.id)) return;
    proxyTried.add(item.id);
    // Làm lần lượt từng tệp để không chiếm hết máy
    proxyLine = proxyLine.then(async () => {
      await whenStopped();
      if (!state.mediaLibrary.includes(item)) return;
      const pr = await api.generateProxy({ sourcePath: item.filePath, force: true });
      if (!pr || !pr.ok || !pr.created || !pr.proxyPath || !state.mediaLibrary.includes(item)) return;
      item.proxyPath = pr.proxyPath;
      createMediaElement(item);
      if (state.activeTab === 'media') renderMediaPanel();
      scheduleTimelineRefresh();
      renderPreview();
    }).catch(() => {});
  }
  const whenStopped = async () => { while (state.isPlaying) await new Promise((r) => setTimeout(r, 400)); };
  // Mức 1/2 và 1/4: dựng dần bản 540p cho các video đang nằm trên timeline
  const liteTried = new Set();
  function ensureLite() {
    if (state.previewQuality === 1 || !api || !api.generateProxy) return;
    for (const id of new Set(getFlatClips().filter((c) => c.type === 'video').map((c) => c.mediaId))) {
      const item = state.mediaLibrary.find((m) => m.id === id);
      if (!item || !item.filePath || item.seeThrough || /\.webm$/i.test(item.proxyPath || item.filePath) || shortSide(item) <= 540 || liteTried.has(id)) continue;
      liteTried.add(id);
      proxyLine = proxyLine.then(async () => {
        await whenStopped();
        if (state.previewQuality === 1 || !state.mediaLibrary.includes(item)) return liteTried.delete(id);
        const pr = await api.generateProxy({ sourcePath: item.filePath, force: true, lite: true });
        await whenStopped(); // đổi tệp giữa lúc đang phát sẽ khựng
        if (pr && pr.ok && pr.proxyPath && /_540s\.mp4$/.test(pr.proxyPath)) { liteOf.set(id, pr.proxyPath); renderPreview(); }
      }).catch(() => {});
    }
  }
  // Bản xem nhẹ hỏng hay đã xóa thì về tệp gốc; tệp gốc không giải mã được thì dựng bản xem nhẹ
  const lostMedia = new Set();
  async function checkLost(item) {
    if (!api || !api.bridgeProbeFile || !item.filePath) return false;
    const res = await api.bridgeProbeFile(item.filePath).catch(() => null);
    const lost = Boolean(res && !res.ok);
    if (lost === lostMedia.has(item.id)) return lost;
    if (lost) { lostMedia.add(item.id); ProjectTools.check(); }
    else { lostMedia.delete(item.id); if (AudioTools) AudioTools.forgetWave(item.id); createMediaElement(item); }
    scheduleTimelineRefresh();
    return lost;
  }
  async function playableAudio(item) {
    if (proxyTried.has(item.id)) return;
    proxyTried.add(item.id);
    const res = await api.generateProxy({ sourcePath: item.filePath, audio: true }).catch(() => null);
    if (!res || !res.ok || !state.mediaLibrary.includes(item)) return showToast(`Không đọc được âm thanh "${item.name}"`);
    item.proxyPath = res.proxyPath;
    createMediaElement(item);
    if (state.isPlaying) syncPlaybackMedia(true);
  }
  async function mediaUnplayable(item) {
    if (!state.mediaLibrary.includes(item) || !item.filePath || !api) return;
    if (await checkLost(item)) return;
    if (item.type === 'audio' && !item.proxyPath) return playableAudio(item);
    if (item.proxyPath && !proxyTried.has(item.id)) { item.proxyPath = ''; createMediaElement(item); return; }
    if (!item.proxyPath) makeProxy(item);
  }
  // Dự án cũ còn trỏ tới bản xem nhẹ cao 720 điểm ảnh thì bỏ, dùng lại tệp gốc
  function refreshOldProxy(item) {
    if (item.type === 'video' && /_720p\.mp4$/i.test(item.proxyPath || '')) item.proxyPath = '';
    if (needsProxy(item)) makeProxy(item);
  }
  function resLabel(m) {
    const n = shortSide(m);
    return n >= 2160 ? '4K' : n >= 1440 ? '2K' : n ? `${n}P` : '';
  }

  function addMediaItems(items) {
    const resolved = [];
    for (const raw of items) {
      // Đã có tệp trên đĩa thì không giữ bản sao trong bộ nhớ
      if (raw.filePath && raw.objectUrl) {
        revokeItemUrl(raw);
        raw.objectUrl = '';
      }
      const type = raw.type || (raw.probe && !raw.probe.hasVideo && raw.probe.hasAudio ? 'audio' : detectMediaType(raw.name || ''));
      const duration = Math.max(0.1, Number(raw.duration || (raw.probe && raw.probe.duration) || (type === 'image' ? (Number(state.settings.defaultImageDuration) || 5) : 6)) || 5);
      if (raw.bgmTrackId) {
        const exBgm = state.mediaLibrary.find((m) => m.bgmTrackId === raw.bgmTrackId);
        if (exBgm) { resolved.push(exBgm); continue; }
      }
      const normPath = normalizeMediaPath(raw.filePath);
      if (normPath) {
        const existing = state.mediaLibrary.find((m) => normalizeMediaPath(m.filePath) === normPath);
        if (existing) { resolved.push(existing); continue; }
      } else if (raw.name) {
        const existingByName = state.mediaLibrary.find((m) => m.name === raw.name && m.type === type && Math.abs((m.duration || 0) - duration) < 0.25);
        if (existingByName) { resolved.push(existingByName); continue; }
      }
      const item = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: raw.name || 'Tệp không tên',
        filePath: raw.filePath || '',
        objectUrl: raw.objectUrl || '',
        bgmTrackId: raw.bgmTrackId || '',
        type,
        duration,
        credit: raw.credit || '',
        width: (raw.probe && raw.probe.width) || 1080,
        height: (raw.probe && raw.probe.height) || 1920,
        hasAudio: raw.probe ? raw.probe.hasAudio : type !== 'image',
        colorTag: raw.colorTag || 'none',
        proxyPath: raw.proxyPath || ''
      };
      state.mediaLibrary.push(item);
      createMediaElement(item);
      resolved.push(item);
      item.seeThrough = Boolean(raw.probe && raw.probe.hasAlpha && !/\.webm$/i.test(item.filePath));
      if (needsProxy(item)) makeProxy(item);
    }
    renderMediaPanel();
    scheduleAutosave();
    return resolved;
  }

  function addMediaToTimeline(mediaId, dropStartTime = null, preferredTrack = null, batch = false) {
    const m = state.mediaLibrary.find((x) => x.id === mediaId);
    if (!m) return;
    if (!batch) pushHistory();
    const family = m.type === 'audio' ? 'A' : 'V';
    const baseTrack = `${family}1`;
    let track = (preferredTrack && getTrackFamily(preferredTrack) === family) ? preferredTrack : baseTrack;
    const trackClips = state.clips.filter((c) => c.track === track);
    const endTime = trackClips.reduce((end, c) => Math.max(end, c.start + c.duration), 0);
    let start;
    if (dropStartTime !== null && Number.isFinite(dropStartTime)) {
      start = Math.max(0, Math.round(dropStartTime * 100) / 100);
      if (!preferredTrack && state.settings.autoLayer !== false) {
        track = findFreeTrack(family, start, m.duration);
      }
    } else if (m.type === 'audio' && !preferredTrack && state.settings.autoLayer !== false && state.clips.some((c) => c.track === 'A1')) {
      start = Math.max(0, state.currentTime);
      track = findFreeTrack('A', start, m.duration);
    } else {
      start = endTime;
    }
    if (dropStartTime !== null && preferredTrack && !batch) {
      const seat = { track, start, duration: m.duration };
      seatClips([seat], planLayer([seat], getTrackIndex(track)));
      track = seat.track;
    }
    ensureTrackState(track);
    const clip = {
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      mediaId: m.id,
      name: m.name,
      filePath: m.filePath,
      type: m.type,
      track,
      start,
      trimStart: 0,
      duration: m.duration,
      sourceDuration: m.duration,
      hasAudio: m.hasAudio,
      // Video cơ bản & nâng cao
      scale: 100,
      uniformScale: true,
      posX: 0,
      posY: 0,
      rotation: 0,
      flipH: false,
      flipV: false,
      blendEnabled: true,
      blendMode: 'normal',
      opacity: 100,
      stabilize: false,
      enhance: false,
      denoiseVideo: false,
      opticalFlow: false,
      // Âm thanh cơ bản & nâng cao
      audioBasicEnabled: true,
      volumeDb: 0,
      volume: 100,
      fadeIn: 0,
      fadeOut: 0,
      normalizeLoudness: false,
      voiceEnhance: false,
      denoise: false,
      voiceIsolate: 'off',
      // Tốc độ, hiệu ứng, bộ lọc, chuyển tiếp
      speed: 1,
      filterPreset: 'none',
      effect: 'none',
      transition: 'none',
      disabled: false,
      reverse: false,
      adjust: { temp: 0, tint: 0, saturation: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, brilliance: 0, sharpen: 0, clarity: 0, grain: 0, fade: 0, vignette: 0 }
    };
    state.clips.push(clip);
    state.selectedClipId = clip.id;
    if (batch) return;
    exitSourcePreview(true);
    renderTimeline();
    renderMediaPanel();
    renderInspector();
    renderPreview();
    showToast(`Đã thêm "${m.name}" vào dòng thời gian ${track}`);
  }

  // Chữ mới luôn là văn bản thuần: không hiệu ứng, không viền, không nền
  const DEFAULT_TEXT = 'Văn bản mặc định';
  const DEFAULT_FONT = 'Be Vietnam Pro';
  const plainTextStyle = () => ({
    fontFamily: state.selectedFontId || DEFAULT_FONT,
    color: state.selectedTextColor || '#ffffff',
    captionAnim: 'none',
    karaoke: false,
    stylePreset: 'none',
    strokeWidth: 0,
    strokeColor: '#000000',
    bgColor: '',
    shadow: ''
  });

  const textClipBase = () => ({
    ...plainTextStyle(),
    fontSize: 36, bold: false, underline: false, italic: false, textCase: 'none', letterSpacing: 0, lineHeight: 0,
    alignH: 'center', alignV: 'middle', wrapWidth: 90, scale: 100, uniformScale: true, posX: 0, posY: 0, rotation: 0,
    blendEnabled: true, opacity: 100, yPos: 82, disabled: false
  });

  function addTextClip(text, startSec = null, durationSec = 3, fontId = null, preferredTrack = null) {
    pushHistory();
    const start = Math.max(0, startSec !== null ? startSec : state.currentTime);
    const dur = Math.max(0.5, durationSec);
    const track = (preferredTrack && getTrackFamily(preferredTrack) === 'T')
      ? preferredTrack
      : (state.settings.autoLayer !== false ? findFreeTrack('T', start, dur) : 'T1');
    ensureTrackState(track);
    const clip = {
      id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'text',
      track,
      name: text.slice(0, 26),
      text,
      start: Math.max(0, start),
      duration: Math.max(0.5, durationSec),
      ...textClipBase(),
      ...(fontId ? { fontFamily: fontId } : {})
    };
    state.clips.push(clip);
    state.selectedClipId = clip.id;
    renderTimeline();
    renderInspector();
    renderPreview();
  }

  async function addBgmTrackToTimeline(track) {
    try {
      const existing = state.mediaLibrary.find((m) => m.bgmTrackId === track.id || (m.type === 'audio' && m.name === `${track.name}.wav`));
      if (existing) {
        addMediaToTimeline(existing.id);
        return;
      }
      showToast(`Đang tạo tệp nhạc ${track.name}...`);
      const wav = BgmSynth.generateTrackWav(track);
      let filePath = '';
      if (api) {
        const saved = await api.saveMediaBuffer({ filename: `${track.id}.wav`, base64: wav.base64 });
        filePath = saved.filePath;
      }
      const [added] = addMediaItems([{
        name: `${track.name}.wav`,
        bgmTrackId: track.id,
        type: 'audio',
        filePath,
        objectUrl: filePath ? '' : URL.createObjectURL(new Blob([wav.bytes], { type: 'audio/wav' })),
        duration: wav.duration
      }]);
      if (added) addMediaToTimeline(added.id);
    } catch (err) {
      showToast(`Không thể thêm nhạc nền: ${err.message}`);
    }
  }

  function featureQuotaSummary(featId) {
    const a = state.aiConfig.assignments[featId] || {};
    if (!a.model) return 'Chưa có model phù hợp';
    const qText = Router.formatQuotaLabel(a.usedToday || 0, a.rpd);
    return `${a.provider.toUpperCase()} / ${a.model} · Hôm nay: ${qText}`;
  }

  // ===== RENDER MEDIA & 11 TOOL TABS =====
  // Vẽ lại bảng mà không làm nhảy vị trí cuộn; đổi sang mục khác thì mới về đầu
  function keepScroll(root, key, draw) {
    const same = root.dataset.viewKey === key;
    const seen = new Map();
    const nameOf = (el) => { const base = el.id || el.className || el.tagName; const n = (seen.get(base) || 0) + 1; seen.set(base, n); return `${base}#${n}`; };
    const spots = new Map();
    const all = () => [root, ...root.querySelectorAll('*:not(.preset-card-rich, .preset-card-rich *, svg *, option)')];
    if (same) for (const el of all()) { const id = nameOf(el); if (el.scrollTop || el.scrollLeft) spots.set(id, [el.scrollTop, el.scrollLeft]); }
    draw();
    root.dataset.viewKey = key;
    if (!spots.size) return;
    seen.clear();
    for (const el of all()) { const p = spots.get(nameOf(el)); if (p) { el.scrollTop = p[0]; el.scrollLeft = p[1]; } }
  }

  function renderMediaPanel() {
    if (held()) return;
    const v = LibraryPanel.view;
    const sub = {
      media: [state.mediaSubTab, state.sharedAssetCat, state.mediaFilter.type, state.mediaFilter.query],
      audio: [v.audioTab, v.musicCat, v.sfxCat],
      stickers: [v.stickerKind, v.stickerCat],
      text: [state.textSub || 'fonts'],
      tools: [Tools.view.open]
    }[state.activeTab] || [];
    _textPanelClip = state.selectedClipId;
    keepScroll($('mediaBody'), [state.activeTab, ...sub].join('|'), drawMediaPanel);
  }

  let _textPanelClip = null;
  function drawMediaPanel() {
    const body = $('mediaBody');
    const tab = state.activeTab;

    if (tab === 'media') {
      const mine = userMedia();
      const filteredMedia = MediaOrg ? MediaOrg.filterMediaLibrary(mine, state.mediaFilter) : mine;
      const filterBarHtml = mine.length > 0 && MediaOrg ? `
        <div class="media-filter-bar">
          <input type="text" id="mediaSearchInput" class="media-search-mini" placeholder="Tìm..." value="${escapeHtml(state.mediaFilter.query || '')}" />
          <select id="mediaTypeFilter" class="media-type-select" title="Loại tệp">
            ${[['all', 'Tất cả'], ['image', 'Ảnh'], ['video', 'Video'], ['audio', 'Âm thanh'], ['made', 'Tạo trong app']].map(([id, label]) => {
              const n = id === 'all' ? mine.length : mine.filter((m) => (id === 'made' ? MediaOrg.isMade(m) : m.type === id)).length;
              if (id === 'made' && !n && state.mediaFilter.type !== 'made') return '';
              return `<option value="${id}" ${state.mediaFilter.type === id ? 'selected' : ''}>${label} (${n})</option>`;
            }).join('')}
          </select>
        </div>` : '';
      const mediaCardsHtml = mine.length > 0
        ? `<div class="media-grid">
            ${filteredMedia.map((m) => {
              const isUsed = state.clips.some((c) => c.mediaId === m.id);
              const isSel = state.previewMediaId === m.id || state.mediaPicked.includes(m.id);
              const srcUrl = getMediaSrc(m);
              const cachedFrames = m.type !== 'audio' ? Pro.getThumbnailStrip(m.id, { ...m, url: srcUrl }, state.mediaElements.get(m.id), () => { if (state.activeTab === 'media') renderMediaPanel(); }) : null;
              const thumbInner = (cachedFrames && cachedFrames.length > 0
                  ? `<img draggable="false" src="${escapeHtml(cachedFrames[0])}" />`
                  : `<span style="color:var(--cyan);font-weight:600;font-size:11px;">${escapeHtml(String(m.type).toUpperCase())}</span>`);
              return `
              <div class="media-card ${isSel ? 'selected' : ''}" data-mid="${escapeHtml(m.id)}" draggable="true" title="Bấm để xem trước · Giữ Shift hoặc quét chuột để chọn nhiều">
                <div class="media-thumb">
                  ${lostMedia.has(m.id) ? '<span class="media-added-badge lost">Thiếu</span>' : isUsed ? '<span class="media-added-badge">Đã thêm</span>' : ''}
                  ${m.type === 'video' && resLabel(m) ? `<span class="media-proxy-badge" title="${Number(m.width)} × ${Number(m.height)}">${resLabel(m)}</span>` : ''}
                  ${thumbInner}
                  <span class="media-dur">${formatMmSs(m.duration)}</span>
                  <button class="media-add-btn" data-add-mid="${escapeHtml(m.id)}" title="Thêm vào dòng thời gian"><em class="ic ic-plus"></em></button>
                </div>
                <div class="media-name" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</div>
              </div>`;
            }).join('')}
          </div>`
        : `<div class="dropzone" id="mediaDropzone">
            <div class="dropzone-title"><span class="plus-circle"><em class="ic ic-plus"></em></span><span>Nhập</span></div>
            <div class="dropzone-sub">Kéo và thả video, ảnh và tệp âm thanh vào đây</div>
          </div>`;

      const subBarHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <div class="media-subtabs">
            <button type="button" class="media-subtab ${!['shared', 'pixabay'].includes(state.mediaSubTab) ? 'active' : ''}" data-msub="project">Dự án</button>
            <button type="button" class="media-subtab ${state.mediaSubTab === 'pixabay' ? 'active' : ''}" data-msub="pixabay">Pixabay</button>
            <button type="button" class="media-subtab ${state.mediaSubTab === 'shared' ? 'active' : ''}" data-msub="shared">Kho chung</button>
          </div>
          ${!['shared', 'pixabay'].includes(state.mediaSubTab) && mine.length > 0 ? '<button class="btn-secondary" id="btnMoreImport">+ Nhập</button>' : ''}
        </div>`;

      if (state.mediaSubTab === 'pixabay') {
        body.innerHTML = `<div class="media-content">${subBarHtml}<div id="libraryMount" class="library-mount"></div></div>`;
        body.querySelectorAll('[data-msub]').forEach((b) => b.addEventListener('click', () => { LibraryPanel.stopPreview(); state.mediaSubTab = b.dataset.msub; renderMediaPanel(); if (b.dataset.msub === 'shared') refreshSharedAssetsList(); }));
        return LibraryPanel.renderPixabay($('libraryMount'), libraryContext());
      }

      if (state.mediaSubTab === 'shared' && SharedAssetsMod) {
        body.innerHTML = `<div class="media-content">${subBarHtml}<div id="sharedAssetsMount"></div></div>`;
        body.querySelectorAll('[data-msub]').forEach((b) => b.addEventListener('click', () => { LibraryPanel.stopPreview(); state.mediaSubTab = b.dataset.msub; renderMediaPanel(); if (b.dataset.msub === 'shared') refreshSharedAssetsList(); }));
        renderSharedAssets();
        return;
      }

      body.innerHTML = `
        <div class="media-content">
          ${subBarHtml}
          ${ProjectTools.bar()}
          ${filterBarHtml}
          ${mediaCardsHtml}
          <div class="quick-divider">Công cụ tạo nhanh</div>
          <div class="quick-cards" style="grid-template-columns:repeat(2,1fr);">
            <button class="quick-card ${state.isScreenRecording ? 'recording' : ''}" id="qcScreenRec">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="13" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><circle cx="12" cy="10.5" r="2.2" fill="currentColor"/></svg>
              <span>${state.isScreenRecording ? 'Dừng ghi màn hình' : 'Ghi màn hình'}</span>
            </button>
            <button class="quick-card ${state.isRecording ? 'recording' : ''}" id="qcRecord">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
              <span>${state.isRecording ? 'Dừng ghi âm' : 'Ghi âm'}</span>
            </button>
          </div>
        </div>
      `;
      body.querySelectorAll('[data-msub]').forEach((b) => b.addEventListener('click', async () => {
        state.mediaSubTab = b.dataset.msub;
        if (state.mediaSubTab === 'shared') await refreshSharedAssetsList();
        else renderMediaPanel();
      }));

      body.querySelector('[data-relink]')?.addEventListener('click', () => ProjectTools.find(true));
      const dz = $('mediaDropzone');
      if (dz) {
        dz.addEventListener('click', handleImportMedia);
        dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
        dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
        dz.addEventListener('drop', handleFileDrop);
      }
      const moreBtn = $('btnMoreImport');
      if (moreBtn) moreBtn.addEventListener('click', handleImportMedia);

      $('mediaSearchInput')?.addEventListener('input', (e) => { state.mediaFilter.query = e.target.value; renderMediaPanel(); const el = $('mediaSearchInput'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
      $('mediaTypeFilter')?.addEventListener('change', (e) => { state.mediaFilter.type = e.target.value; renderMediaPanel(); });
      body.querySelectorAll('[data-add-mid]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          addManyMedia(pickedWith(btn.dataset.addMid));
        });
      });
      body.querySelectorAll('.media-card').forEach((card) => {
        card.addEventListener('click', (e) => {
          const id = card.dataset.mid;
          if (e.shiftKey || e.ctrlKey || e.metaKey) {
            const base = state.mediaPicked.length ? state.mediaPicked : [state.previewMediaId].filter(Boolean);
            return pickMedia(base.includes(id) ? base.filter((x) => x !== id) : [...base, id]);
          }
          state.mediaPicked = [id];
          enterSourcePreview(id);
        });
        card.addEventListener('dblclick', () => addMediaToTimeline(card.dataset.mid));
        card.addEventListener('dragstart', (e) => {
          const ids = pickedWith(card.dataset.mid);
          activeInternalDragMediaId = card.dataset.mid;
          activeInternalDragIds = ids;
          e.dataTransfer.setData('application/x-framelab-media', card.dataset.mid);
          e.dataTransfer.setData('text/plain', card.dataset.mid);
          e.dataTransfer.effectAllowed = 'copy';
          if (ids.length > 1) {
            const tag = document.createElement('div');
            tag.className = 'media-drag-count';
            tag.textContent = `${ids.length} tệp`;
            document.body.appendChild(tag);
            e.dataTransfer.setDragImage(tag, 14, 14);
            setTimeout(() => tag.remove());
          }
        });
        card.addEventListener('dragend', () => {
          activeInternalDragMediaId = null;
          activeInternalDragIds = [];
        });
      });
      body.querySelector('.media-content').addEventListener('pointerdown', startMediaMarquee);
      $('qcScreenRec')?.addEventListener('click', () => { if (state.isScreenRecording) stopScreenRecording(); else openScreenRecModal(); });
      $('qcRecord')?.addEventListener('click', toggleVoiceRecording);
      return;
    }

    if (tab === 'captions') {
      const open = state.captionOpen || (state.captionOpen = {});
      const group = (id, label, html) => `<details class="cap-group" data-cap="${id}" ${open[id] ? 'open' : ''}><summary>${label}</summary><div class="cap-group-body">${html}</div></details>`;
      body.innerHTML = `
        <div class="subtool-pane">
          <div class="cap-row">
            <select id="sttLangSelect" class="select-input" title="Ngôn ngữ">
              <option value="vi" selected>Tiếng Việt</option>
              <option value="en">Tiếng Anh</option>
              <option value="auto">Tự nhận diện</option>
            </select>
            <button class="btn-primary" id="btnRunAutoCaption" title="${escapeHtml(featureQuotaSummary('stt'))}">Tạo phụ đề</button>
            <button class="btn-secondary" id="btnAddManualCaption" title="Thêm chú thích"><em class="ic ic-plus"></em></button>
          </div>
          <div id="captionStatusLog" class="cap-status"></div>
          <div class="cap-row">
            <select id="captionSize" class="select-input" title="Số chữ mỗi câu">${CaptionSplit.SIZES.map((s) => `<option value="${s.id}" ${captionSize().id === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}</select>
            <button class="btn-secondary" id="btnSplitCaptions" ${state.captionSplitting || !captionSize().max ? 'disabled' : ''}>${state.captionSplitting ? 'Đang tách...' : 'Tách câu'}</button>
          </div>
          <label class="sync-text-toggle" title="Di chuyển hoặc đổi kiểu một chú thích thì các chú thích cùng lớp đổi theo"><input type="checkbox" id="chkSyncCaption" ${state.settings.syncText !== false ? 'checked' : ''} />Đồng bộ chú thích</label>
          ${group('tts', 'Giọng đọc', `
            <select id="captionVoice" class="select-input">
              <optgroup label="Miễn phí">${ColorVoiceTts.FREE_TTS_VOICES.map((v) => `<option value="free:${v.id}">${v.label}</option>`).join('')}</optgroup>
              ${ownVoices().length ? `<optgroup label="Giọng của bạn">${ownVoices().map((v) => `<option value="mimvox:${escapeHtml(v.id)}">${escapeHtml(v.name)}</option>`).join('')}</optgroup>` : ''}
              <optgroup label="API Key">${ColorVoiceTts.API_TTS_VOICES.map((v) => `<option value="api:${v.id}">${v.label}</option>`).join('')}</optgroup>
            </select>
            <div class="cap-row">
              <select id="captionTtsMode" class="select-input">
                <option value="merged" selected>Đọc liền mạch</option>
                <option value="per_clip">Khớp từng dòng</option>
              </select>
              <button class="btn-secondary" id="btnCaptionTimelineTts">Tạo giọng đọc</button>
            </div>`)}
          ${group('translate', 'Dịch', `
            <div class="cap-row">
              <select id="captionTranslateLang" class="select-input">
                <option value="English">Tiếng Anh</option>
                <option value="Vietnamese">Tiếng Việt</option>
                <option value="Chinese">Tiếng Trung</option>
                <option value="Japanese">Tiếng Nhật</option>
              </select>
              <button class="btn-secondary" id="btnTranslateCaptions">Dịch</button>
            </div>`)}
          ${group('cuts', 'Điểm cắt', `
            <div class="cap-row">
              <button class="btn-secondary" id="btnAiSmartCut">Gợi ý điểm cắt</button>
              <button class="btn-secondary" id="btnExportTranscriptTxt">Lưu TXT</button>
              <button class="btn-secondary" id="btnExportTranscriptJson">Lưu JSON</button>
            </div>
            ${state.smartCuts.length > 0 ? `
              <div class="smart-cut-list">
                ${state.smartCuts.map((sc, idx) => `
                  <div class="smart-cut-card">
                    <div class="smart-cut-top">
                      <span>${idx + 1}. ${escapeHtml(sc.title || 'Đoạn nổi bật')}</span>
                      <span class="smart-cut-time">${formatMmSs(sc.start)} - ${formatMmSs(sc.end)}</span>
                    </div>
                    ${sc.reason ? `<div class="smart-cut-reason">${escapeHtml(sc.reason)}</div>` : ''}
                    <div class="smart-cut-actions">
                      <button class="btn-secondary" style="padding:3px 8px;font-size:10.5px;" data-sc-jump="${idx}">Nhảy tới</button>
                      <button class="btn-primary" style="padding:3px 8px;font-size:10.5px;" data-sc-cut="${idx}">Cắt đoạn</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : ''}`)}
        </div>
      `;
      body.querySelectorAll('[data-cap]').forEach((d) => d.addEventListener('toggle', () => { open[d.dataset.cap] = d.open; }));
      $('btnRunAutoCaption').addEventListener('click', runAutoCaptions);
      $('btnAddManualCaption').addEventListener('click', () => {
        addTextClip(DEFAULT_TEXT);
        getSelectedClip().caption = true;
      });
      $('captionSize').addEventListener('change', (e) => {
        state.settings.captionSize = e.target.value;
        if (api) api.saveConfig({ settings: state.settings }).catch(() => {});
        renderMediaPanel();
      });
      $('btnSplitCaptions').addEventListener('click', splitCaptions);
      $('chkSyncCaption').addEventListener('change', (e) => { setSyncText(e.target.checked); renderInspector(); });
      $('btnCaptionTimelineTts').addEventListener('click', runTimelineCaptionTts);
      $('captionVoice').value = state.captionVoice;
      $('captionVoice').addEventListener('change', (e) => { state.captionVoice = e.target.value; });
      $('btnAiSmartCut')?.addEventListener('click', runSmartCutAi);
      $('btnExportTranscriptTxt')?.addEventListener('click', () => exportTranscript('txt'));
      $('btnExportTranscriptJson')?.addEventListener('click', () => exportTranscript('json'));
      $('btnTranslateCaptions')?.addEventListener('click', runBatchTranslateCaptions);
      body.querySelectorAll('[data-sc-jump]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = state.smartCuts[Number(b.dataset.scJump)];
          if (!item) return;
          state.currentTime = Math.max(0, Number(item.start) || 0);
          updatePlayheadUI();
          renderPreview();
        });
      });
      body.querySelectorAll('[data-sc-cut]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = state.smartCuts[Number(b.dataset.scCut)];
          if (!item) return;
          cutRangeOnTimeline(Number(item.start) || 0, Number(item.end) || 0);
        });
      });
      return;
    }

    if (tab === 'text') {
      const cur = getSelectedClip();
      const curFont = (cur && cur.type === 'text' && cur.fontFamily) || state.selectedFontId || DEFAULT_FONT;
      const t1Clips = state.clips.filter((c) => c.track === 'T1').sort((a, b) => a.start - b.start);
      const sub = state.textSub || 'fonts';
      const sections = {
        fonts: () => `
          <div style="display:flex;gap:5px;">
            <button class="btn-primary" id="btnAddDefaultText">+ Thêm chữ</button>
            <button class="btn-secondary" id="btnSaveJsonTpl">Lưu mẫu</button>
          </div>
          ${(state.customJsonTemplates || []).length ? `<div class="json-tpl-chips">${state.customJsonTemplates.map((tp) => `<button type="button" class="json-tpl-chip" data-json-tpl="${escapeHtml(tp.id)}">${escapeHtml(tp.name)}</button>`).join('')}</div>` : ''}
          <div class="text-color-bar">
            ${['#ffffff', '#fde047', '#00f2ea', '#4ade80', '#38bdf8', '#fb923c', '#f43f5e', '#c084fc', '#111111'].map((hex) => {
              const curCol = (cur && cur.type === 'text' && cur.color) || state.selectedTextColor || '#ffffff';
              return `<button type="button" class="text-color-dot ${curCol.toLowerCase() === hex ? 'active' : ''}" data-pick-tcolor="${hex}" style="background:${hex};" title="${hex}"></button>`;
            }).join('')}
            <input type="color" id="inpTextColorCustom" class="text-color-custom" value="${escapeHtml((cur && cur.type === 'text' && cur.color) || state.selectedTextColor || '#ffffff')}" title="Chọn màu chữ tùy chỉnh" />
          </div>
          ${listBar('font', Fonts.cats(), '<button type="button" class="btn-secondary" id="btnAddFonts" title="Thêm tệp .ttf, .otf hoặc .zip vào Kho chung">+ Phông</button>')}
          <div class="font-preview-strip">
            ${favFirst('font', Fonts.shown()).filter((f) => inView('font', f.name, f.cat)).map((f) => `
              <div role="button" tabindex="0" class="font-card ${curFont === f.id ? 'active' : ''}" data-pick-font="${escapeHtml(f.id)}">
                ${f.row === undefined
                  ? `<span class="font-sample-pill" ${f.remote ? 'data-remote-font' : ''} ${f.face ? `data-lazy-font="${escapeHtml(f.id)}"` : ''} style="font-family:${f.remote ? 'inherit' : `'${CaptionAss.fontInfo(f.id).face}',sans-serif`};">${escapeHtml(f.name)}</span>`
                  : `<span class="font-name-img" role="img" aria-label="${escapeHtml(f.name)}" style="--row:${f.row};"></span>`}
                <span class="font-card-sub">${escapeHtml(f.cat)}</span>${favStar('font', f.id)}${f.face ? `<i class="mine-del" data-font-del="${escapeHtml(f.face)}" title="Xóa khỏi app"><em class="ic ic-x"></em></i>` : ''}${f.remote ? '<i class="far-get"><em class="ic ic-bb"></em></i>' : ''}
              </div>`).join('') || '<div class="lib-empty">Không có kết quả</div>'}
          </div>`,
        effects: () => textEffectsHtml(),
        pack: () => '<div id="lopPack"></div>',
        motion: () => motionHtml(cur),
        ai: () => `
          <div class="quick-divider">Viết tiêu đề và kịch bản bằng AI · ${featureQuotaSummary('script')}</div>
          <textarea id="aiScriptPrompt" class="textarea-input" style="min-height:54px;" placeholder="Nhập chủ đề để AI viết hook, tiêu đề hoặc dịch phụ đề..."></textarea>
          <div style="display:flex;gap:8px;">
            <button class="btn-primary" id="btnGenScriptAi">Tạo nội dung bằng AI</button>
            <button class="btn-secondary" id="btnPutScriptToTimeline">Đưa lên track T1</button>
          </div>
          <textarea id="aiScriptOutput" class="textarea-input" style="min-height:52px;" placeholder="Kết quả từ AI sẽ hiện ở đây..." readonly></textarea>`,
        list: () => `
          <div class="quick-divider">Danh sách chữ và phụ đề trên T1 · ${t1Clips.length} mục</div>
          ${t1Clips.length === 0
            ? `<div style="font-size:11px;color:var(--text-muted);">Chưa có thẻ chữ nào trên track T1.</div>`
            : `<div class="sub-quick-list">
                ${t1Clips.map((tc) => `
                  <div class="sub-quick-row ${tc.id === state.selectedClipId ? 'active' : ''}">
                    <button class="sub-time-btn" data-sub-jump="${escapeHtml(tc.id)}" title="Nhảy tới mốc này">${formatMmSs(tc.start)}</button>
                    <input type="text" class="sub-inline-input" data-sub-edit="${escapeHtml(tc.id)}" value="${escapeHtml(tc.text || '')}" />
                    <button class="sub-del-btn" data-sub-del="${escapeHtml(tc.id)}" title="Xóa thẻ chữ"><em class="ic ic-x"></em></button>
                  </div>
                `).join('')}
              </div>`}`
      };
      const html = `
        <div class="subtool-pane">
          <div class="text-sub-row">
            ${subTabs([['fonts', 'Phông chữ'], ['effects', 'Hiệu ứng chữ'], ['motion', 'Motion Graphics'], ['pack', 'Gói chữ'], ['ai', 'Viết bằng AI'], ['list', 'Danh sách']], sub, 'textsub')}
            <label class="sync-text-toggle" title="Đổi phông, cỡ, màu, kiểu hoặc hiệu ứng cho mọi chữ cùng lớp"><input type="checkbox" id="chkSyncTextPanel" ${state.settings.syncText !== false ? 'checked' : ''} />Đồng bộ</label>
          </div>
          ${sections[sub]()}
        </div>
      `;
      const keep = { effects: 'textfx', motion: 'motion' }[sub];
      if (keep) setPanel(body, html, keep); else body.innerHTML = html;
      body.querySelectorAll('[data-textsub]').forEach((b) => b.addEventListener('click', () => { state.textSub = b.dataset.textsub; renderMediaPanel(); }));
      $('chkSyncTextPanel').addEventListener('change', (e) => { setSyncText(e.target.checked); renderInspector(); });
      if (sub === 'effects') { bindListBar(body, 'textfx'); return bindTextEffects(body); }
      if (sub === 'motion') return bindMotion(body);
      if (sub === 'pack') return Lop.packPanel($('lopPack'));
      $('btnAddDefaultText')?.addEventListener('click', () => addTextClip(DEFAULT_TEXT, null, 3, curFont));
      $('btnSaveJsonTpl')?.addEventListener('click', async () => {
        if (!AiAuto) return;
        const sel = getSelectedClip();
        if (!sel || sel.type !== 'text') return showToast('Chọn 1 clip chữ trước để lưu mẫu JSON');
        try {
          const tpl = AiAuto.exportClipAsJsonTemplate(sel);
          state.customJsonTemplates.push(tpl);
          if (api && api.saveJsonTemplate) await api.saveJsonTemplate(tpl);
          renderMediaPanel();
          showToast(`Đã lưu mẫu JSON: ${tpl.name}`);
        } catch (err) { showToast(err.message); }
      });
      body.querySelectorAll('[data-json-tpl]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!AiAuto) return;
          const found = (state.customJsonTemplates || []).find((x) => x.id === btn.dataset.jsonTpl);
          if (!found) return;
          pushHistory(`Chèn mẫu ${found.name}`);
          const newClip = AiAuto.instantiateTemplateClip(found, state.currentTime, 'T1');
          state.clips.push(newClip);
          state.selectedClipId = newClip.id;
          renderTimeline();
          renderInspector();
          renderPreview();
          showToast(`Đã chèn mẫu ${found.name}`);
        });
      });
      body.querySelectorAll('[data-sub-jump]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tc = state.clips.find((x) => x.id === btn.dataset.subJump);
          if (!tc) return;
          state.selectedClipId = tc.id;
          state.currentTime = tc.start;
          renderTimeline();
          renderInspector();
          renderMediaPanel();
          renderPreview();
        });
      });
      body.querySelectorAll('[data-sub-edit]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const tc = state.clips.find((x) => x.id === inp.dataset.subEdit);
          if (!tc) return;
          Motion.setText(tc, e.target.value);
          showClipText(tc, e.target);
          renderTimeline();
          renderPreview();
        });
      });
      body.querySelectorAll('[data-sub-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          pushHistory();
          state.clips = state.clips.filter((x) => x.id !== btn.dataset.subDel);
          if (state.selectedClipId === btn.dataset.subDel) state.selectedClipId = null;
          renderTimeline();
          renderMediaPanel();
          renderInspector();
          renderPreview();
        });
      });
      const applyTextColorChoice = (hex) => {
        state.selectedTextColor = hex;
        const c = getSelectedClip();
        if (c && c.type === 'text') {
          applyTextStyle(c, { color: hex }, 'Đổi màu chữ');
          renderInspector();
        }
        renderMediaPanel();
        showToast(`Đã chọn màu chữ ${hex}`);
      };
      body.querySelectorAll('[data-pick-tcolor]').forEach((btn) => {
        btn.addEventListener('click', () => applyTextColorChoice(btn.dataset.pickTcolor));
      });
      $('inpTextColorCustom')?.addEventListener('input', (e) => applyTextColorChoice(e.target.value));

      if (sub === 'fonts') bindFontList(body);
      body.querySelectorAll('[data-pick-font]').forEach((btn) => {
        btn.addEventListener('click', async (ev) => {
          if (ev.target.dataset.fontDel) { Fonts.setMine(await api.removeFont(ev.target.dataset.fontDel)); return renderMediaPanel(); }
          pickFont(btn.dataset.pickFont, btn);
        });
      });
      $('btnGenScriptAi')?.addEventListener('click', runScriptAi);
      $('btnPutScriptToTimeline')?.addEventListener('click', () => {
        const val = $('aiScriptOutput').value.trim();
        if (!val) return showToast('Chưa có nội dung để đưa lên timeline');
        const lines = val.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 12);
        let t = state.currentTime;
        lines.forEach((line) => {
          addTextClip(line, t, 2.5, curFont);
          t += 2.6;
        });
        showToast(`Đã tạo ${lines.length} thẻ chữ trên track T1`);
      });
      return;
    }

    if (tab === 'audio') {
      const audioTab = LibraryPanel.view.audioTab;
      const voiceOptions = (list, cur) => list.map((v) => `<option value="${v.id}" ${cur === v.id ? 'selected' : ''}>${v.label}</option>`).join('');
      const gapName = (v) => (v >= Voice.KEEP ? 'Giữ' : `${(v / 1000).toFixed(2)}s`);
      const voiceHtml = () => `
          <textarea id="ttsTextInput" class="textarea-input" style="min-height:64px;" placeholder="Nhập lời thoại...">${escapeHtml(state.ttsDraft || '')}</textarea>
          <div class="tool-seg">${Voice.KINDS.map((k) => `<button type="button" data-vk="${k.id}" class="${voiceStyle().kind === k.id ? 'active' : ''}">${k.name}</button>`).join('')}</div>
          <div class="tool-field"><label>Cảm xúc</label><select id="selVoiceMood" class="select-input">${voiceOptions(Voice.MOODS.map((m) => ({ id: m.id, label: m.name })), voiceStyle().mood)}</select></div>
          <div class="tool-field"><label>Tốc độ</label><input type="range" id="rngVoiceSpeed" min="60" max="180" step="1" value="${voiceStyle().speed}" /><b>${voiceStyle().speed}%</b></div>
          <div class="tool-field"><label>Quãng nghỉ</label><input type="range" id="rngVoiceGap" min="30" max="${Voice.KEEP}" step="10" value="${voiceStyle().gap}" /><b>${gapName(voiceStyle().gap)}</b></div>
          <div class="tts-label">Miễn phí</div>
          <div class="cap-row">
            <select id="selFreeTtsVoice" class="select-input">${voiceOptions(ColorVoiceTts.FREE_TTS_VOICES, state.freeTtsVoice)}</select>
            <button class="btn-primary" id="btnRunFreeTts">Tạo</button>
          </div>
          <div class="tts-label">Giọng của bạn</div>
          ${ownVoices().length ? `<div class="cap-row">
            <select id="selOwnVoice" class="select-input">${voiceOptions(ownVoices().map((v) => ({ id: escapeHtml(v.id), label: escapeHtml(v.name) })), state.ownVoice)}</select>
            <button class="btn-secondary" id="btnOwnVoice">Thêm giọng</button>
            <button class="btn-primary" id="btnRunOwnVoice">Tạo</button>
          </div>` : '<button class="btn-secondary" id="btnOwnVoice" style="align-self:flex-start;">Cài Mimvox</button>'}
          <div class="tts-label">API Key<span>${escapeHtml(featureQuotaSummary('tts'))}</span></div>
          <div class="cap-row">
            <select id="selApiTtsVoice" class="select-input">${voiceOptions(ColorVoiceTts.API_TTS_VOICES, state.apiTtsVoice)}</select>
            <button class="btn-secondary" id="btnTtsKey">Gắn key</button>
            <button class="btn-primary" id="btnRunTts">Tạo</button>
          </div>
          <button class="btn-secondary ${state.isRecording ? 'recording' : ''}" id="btnRecordAudioTab" style="align-self:flex-start;">${state.isRecording ? 'Dừng ghi' : 'Ghi âm'}</button>`;
      body.innerHTML = `
        <div class="subtool-pane">
          ${subTabs([['music', 'Nhạc nền'], ['sfx', 'Hiệu ứng'], ['online', 'Tìm online'], ['voice', 'Giọng đọc']], audioTab, 'audiosub')}
          ${audioTab === 'voice' ? voiceHtml() : '<div id="libraryMount" class="library-mount"></div>'}
        </div>
      `;
      body.querySelectorAll('[data-audiosub]').forEach((b) => b.addEventListener('click', () => { LibraryPanel.stopPreview(); LibraryPanel.view.audioTab = b.dataset.audiosub; renderMediaPanel(); }));
      if (audioTab !== 'voice') return LibraryPanel.renderAudio($('libraryMount'), libraryContext());
      $('selFreeTtsVoice')?.addEventListener('change', (e) => { state.freeTtsVoice = e.target.value; });
      const setStyle = (part) => { state.settings.voiceStyle = { ...voiceStyle(), ...part }; api.saveConfig({ settings: state.settings }).catch(() => {}); };
      body.querySelectorAll('[data-vk]').forEach((b) => b.addEventListener('click', () => { state.settings.voiceStyle = null; setStyle(Voice.norm(b.dataset.vk)); renderMediaPanel(); }));
      $('selVoiceMood').addEventListener('change', (e) => setStyle({ mood: e.target.value }));
      [['rngVoiceSpeed', 'speed', (v) => `${v}%`], ['rngVoiceGap', 'gap', gapName]].forEach(([id, k, show]) => $(id).addEventListener('input', (e) => { setStyle({ [k]: Number(e.target.value) }); e.target.nextElementSibling.textContent = show(Number(e.target.value)); }));
      $('btnRunFreeTts')?.addEventListener('click', runFreeTts);
      $('btnOwnVoice').addEventListener('click', () => { ExtPanel.open('mimvox'); setActiveTab('ext'); });
      $('selOwnVoice')?.addEventListener('change', (e) => { state.ownVoice = e.target.value; });
      $('btnRunOwnVoice')?.addEventListener('click', () => runTts(`mimvox:${$('selOwnVoice').value}`));
      $('btnRunTts').addEventListener('click', runTtsAi);
      $('selApiTtsVoice').addEventListener('change', (e) => { state.apiTtsVoice = e.target.value; });
      $('btnTtsKey').addEventListener('click', () => openModal('aiModal'));
      $('ttsTextInput').addEventListener('input', (e) => { state.ttsDraft = e.target.value; });
      $('btnRecordAudioTab').addEventListener('click', toggleVoiceRecording);
      return;
    }

    if (tab === 'filters') {
      const cur = getSelectedClip();
      setPanel(body, `
        <div class="subtool-pane">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>Bộ lọc màu</strong>
            <span style="font-size:10.5px;color:var(--text-muted);">Bấm để thử · + để chồng thêm lớp</span>
          </div>
          ${listBar('filter', Catalog.GROUPS.filter)}
          ${gridHtml('filter', 'preset-grid-compact', [listView.filter, favList('filter')], () => favFirst('filter', Catalog.COLOR_FILTERS).filter(seen('filter')).map((p) => `
              <button class="preset-card-rich" draggable="true" data-filter="${p.id}">
                <div class="preset-thumb-img-wrap">
                  <img src="../assets/sample-color.jpg" loading="lazy" alt="${p.name}" style="filter:${p.css || 'none'};" />
                </div>
                <span>${p.name}</span>${p.id === 'none' ? '' : stackBtn + favStar('filter', p.id)}
              </button>
            `).join(''))}
        </div>
      `, 'filter');
      bindListBar(body, 'filter');
      mountGrid('filter', 'filter', cur && has(cur.filterPreset) ? cur.filterPreset : '', (id, btn, stack) => {
        pickLook('filter', id, stack);
      });
      return;
    }

    if (tab === 'effects') {
      const cur = getSelectedClip();
      setPanel(body, `
        <div class="subtool-pane">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>Hiệu ứng video</strong>
            <span style="font-size:10.5px;color:var(--text-muted);">Bấm để thử · + để chồng thêm lớp</span>
          </div>
          ${listBar('effect', Catalog.GROUPS.effect)}
          ${gridHtml('effect', 'preset-grid-compact', [listView.effect, favList('effect')], () => favFirst('effect', Catalog.VIDEO_EFFECTS).filter(seen('effect')).map((ef) => `
              <button class="preset-card-rich" draggable="true" data-effect="${ef.id}">
                ${ef.fx ? thumbHtml('effect', ef.id, 'preset-thumb-img-wrap') : `<div class="preset-thumb-img-wrap ${ef.thumbOverlay ? 'fx-' + ef.thumbOverlay : ''}">
                  <img src="../assets/sample-portrait.jpg" alt="${ef.name}" style="filter:${ef.css || 'none'};" />
                </div>`}
                <span>${ef.name}</span>${ef.id === 'none' ? '' : stackBtn + favStar('effect', ef.id)}
              </button>
            `).join(''))}
        </div>
      `, 'effect');
      bindListBar(body, 'effect');
      mountGrid('effect', 'effect', cur && has(cur.effect) ? cur.effect : '', (id, btn, stack) => {
        pickLook('effect', id, stack);
      });
      return;
    }

    if (tab === 'ext') {
      body.innerHTML = '<div class="subtool-pane tool-pane"></div>';
      ExtPanel.render(body.firstChild);
      return;
    }
    if (tab === 'tools') {
      body.innerHTML = '<div class="subtool-pane tool-pane"></div>';
      return Tools.render(body.firstChild);
    }

    if (tab === 'stickers') {
      body.innerHTML = '<div class="subtool-pane"><div id="libraryMount" class="library-mount"></div></div>';
      return LibraryPanel.renderStickers($('libraryMount'), libraryContext());
    }

    if (tab === 'transitions') {
      const cur = getSelectedClip();
      setPanel(body, `
        <div class="subtool-pane">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>Chuyển tiếp</strong>
            <span style="font-size:10.5px;color:var(--text-muted);">Chỗ nối gần clip đang chọn hoặc kim phát</span>
          </div>
          ${listBar('transition', Catalog.GROUPS.transition)}
          ${gridHtml('transition', 'preset-grid-compact', [listView.transition, favList('transition')], () => favFirst('transition', Catalog.VIDEO_TRANSITIONS).filter(seen('transition')).map((tr) => `
              <button class="preset-card-rich" draggable="true" data-trans="${tr.id}">
                ${tr.tr ? thumbHtml('trans', tr.id, 'trans-thumb-wrap') : `<div class="trans-thumb-wrap tr-${tr.kind || 'fade'}">
                  <img class="tr-img-a" src="../assets/sample-scene-a.jpg" alt="" />
                  <img class="tr-img-b" src="../assets/sample-scene-b.jpg" alt="${tr.name}" />
                  <div class="trans-seam"></div>
                </div>`}
                <span>${tr.name}</span>${tr.id === 'none' ? '' : favStar('transition', tr.id)}
              </button>
            `).join(''))}
        </div>
      `, 'transition');
      bindListBar(body, 'transition');
      mountGrid('transition', 'trans', cur ? cur.transition || 'none' : '', (id, btn) => {
        const c = clipForJoin();
        if (!c) return showToast('Chuyển tiếp cần hai clip nằm sát nhau');
        setTransition(c, id);
      });
      return;
    }

    if (tab === 'adjust') {
      const c = getSelectedClip();
      const lutName = (c && c.lutName) || '';
      const lutInt = Number(c && c.lutIntensity != null ? c.lutIntensity : 100);
      body.innerHTML = `
        <div class="subtool-pane">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn-primary" id="btnAddAdjLayer">+ Lớp màu</button>
            <button class="btn-secondary" id="btnImportLut">Nhập .cube LUT</button>
            ${lutName ? `<button class="btn-secondary" id="btnClearLut" title="Gỡ LUT">✕ ${escapeHtml(lutName)}</button>` : ''}
          </div>
          ${lutName ? `<div class="control-row"><label>Mức LUT</label><input type="range" id="adjLutInt" min="0" max="100" value="${lutInt}" /><span class="control-val" id="adjLutIntVal">${lutInt}%</span></div>` : ''}
        </div>
      `;
      $('btnAddAdjLayer')?.addEventListener('click', () => {
        if (!ColorVoiceTts) return;
        if (addLook('color')) showToast('Đã thêm lớp màu');
      });
      $('btnImportLut')?.addEventListener('click', async () => {
        if (!api || !api.openLutDialog || !ColorVoiceTts) return;
        const clip = getSelectedClip();
        if (!clip || (clip.type !== 'video' && clip.type !== 'image' && clip.type !== 'adjustment')) {
          return showToast('Chọn một clip video, ảnh hoặc lớp màu trước');
        }
        try {
          const res = await api.openLutDialog();
          if (!res || !res.ok) return;
          const parsed = ColorVoiceTts.parseCubeLut(res.content);
          state.lutCache.set(res.filePath, parsed);
          pushHistory('Gắn LUT .cube');
          clip.lutPath = res.filePath;
          clip.lutName = res.name;
          clip.lutIntensity = 100;
          renderMediaPanel();
          renderTimeline();
          renderPreview();
          showToast(`Đã gắn LUT ${res.name}`);
        } catch (err) {
          showToast(`Lỗi đọc LUT: ${err.message}`);
        }
      });
      $('btnClearLut')?.addEventListener('click', () => {
        const clip = getSelectedClip();
        if (!clip) return;
        pushHistory('Gỡ LUT');
        clip.lutPath = '';
        clip.lutName = '';
        renderMediaPanel();
        renderTimeline();
        renderPreview();
      });
      $('adjLutInt')?.addEventListener('input', (e) => {
        const clip = getSelectedClip();
        if (!clip) return;
        clip.lutIntensity = Number(e.target.value);
        if ($('adjLutIntVal')) $('adjLutIntVal').textContent = `${clip.lutIntensity}%`;
        renderPreview();
      });
      return;
    }


  }

  // ===== RENDER MIDDLE INSPECTOR / CHI TIẾT =====
  let _inspKey = '';
  function renderInspector() {
    if (held()) return;
    const c = getSelectedClip();
    keepScroll($('inspectorBody'), c ? [c.type, c.type === 'text' ? state.textInspectorTab : state.inspectorTab].join('|') : 'project', drawInspector);
    const key = c ? `${c.id}|${c.type === 'text' ? state.textInspectorTab : state.inspectorTab}` : '';
    if (c && c.type !== 'audio' && !isLook(c) && (c.type !== 'text' || state.textInspectorTab !== 'effects')) showApplied(c, $('inspectorBody'));
    // Cảnh của Xưởng cảnh giữ nguồn trong dự án, mở lại sửa được
    if (c && c.type === 'video' && window.FrameLabStudio && window.FrameLabStudio.sceneOf(c) && !$('inspectorBody').querySelector('[data-scene-edit]')) {
      const b = document.createElement('button');
      b.className = 'btn-secondary'; b.dataset.sceneEdit = ''; b.textContent = 'Sửa cảnh'; b.style.width = '100%';
      b.addEventListener('click', () => window.FrameLabScenePanel.editClip(c));
      $('inspectorBody').prepend(b);
    }
    if (c) Lop.inspector(c, $('inspectorBody'), state.inspectorTab);
    if (key !== _inspKey) { _inspKey = key; ease($('inspectorBody'), { opacity: 0.2 }, { duration: 130 }); }
    // Chọn clip khác hoặc bỏ chọn thì danh sách mẫu phải sáng đúng theo clip đó
    if (['text', 'filters', 'effects', 'transitions'].includes(state.activeTab) && _textPanelClip !== state.selectedClipId && !$('mediaBody').contains(document.activeElement)) renderMediaPanel();
  }

  function drawInspector() {
    const clip = getSelectedClip();
    const tabsEl = $('inspectorTabs');
    const bodyEl = $('inspectorBody');
    const footerEl = $('inspectorFooter');

    if (!clip) {
      tabsEl.innerHTML = `<button class="panel-tab active">Chi tiết</button>`;
      bodyEl.innerHTML = `
        <div class="detail-row"><span class="detail-label">Tên:</span><span class="detail-value">${escapeHtml(state.project.name)}</span></div>
        <div class="detail-row"><span class="detail-label">Đường dẫn:</span><span class="detail-value">${escapeHtml(state.currentProjectFilePath || state.project.path)}</span></div>
        <div class="detail-row"><span class="detail-label">Tệp phương tiện:</span><span class="detail-value">${state.mediaLibrary.length}</span></div>
        <div class="detail-row"><span class="detail-label">Sắp xếp lớp:</span><span class="detail-value">${state.settings.autoLayer !== false ? 'Đã bật' : 'Đã tắt'}</span></div>
        <div class="detail-row"><span class="detail-label">Proxy:</span><span class="detail-value">${state.settings.proxyEnabled ? 'Đã bật' : 'Đã tắt'}</span></div>
        <div class="detail-sep"></div>
        <div class="detail-row"><span class="detail-label">Tỷ lệ khung hình:</span><span class="detail-value">${escapeHtml(state.project.ratio)}</span></div>
        <div class="detail-row"><span class="detail-label">Độ phân giải:</span><span class="detail-value">${Ratios.exportSize(state.project.ratio, $('exportResSelect')?.value).join(' × ')}</span></div>
        <div class="detail-row"><span class="detail-label">Tốc độ khung hình:</span><span class="detail-value">${Number(state.project.fps).toFixed(2)}fps</span></div>
      `;
      footerEl.innerHTML = `<button class="btn-secondary" id="btnEditProjectDetails">Sửa đổi</button>`;
      $('btnEditProjectDetails').addEventListener('click', openProjectModal);
      return;
    }

    // ===== TEXT INSPECTOR (image_f0a80f, image_f0a779, image_f0a6f7, image_f0a3f5) =====
    if (clip.type === 'text') {
      if (Motion.heal(clip)) { showClipText(clip); renderTimeline(); }
      const textTab = state.textInspectorTab === 'effects' ? 'effects' : 'style';
      const targetCount = getTextTargets(clip).length;
      const picked = getSelectedClips().filter((c) => c.type === 'text').length;
      tabsEl.innerHTML = [['style', 'Văn bản'], ['effects', 'Hiệu ứng']].map(([id, label]) => `<button class="panel-tab ${textTab === id ? 'active' : ''}" data-ttab="${id}">${label}</button>`).join('');
      tabsEl.querySelectorAll('[data-ttab]').forEach((b) => b.addEventListener('click', () => { state.textInspectorTab = b.dataset.ttab; renderInspector(); }));
      const syncRow = `<label class="sync-text-toggle"><input type="checkbox" id="chkSyncText" ${picked > 1 || state.settings.syncText !== false ? 'checked' : ''} ${picked > 1 ? 'disabled' : ''} />${picked > 1 ? `Áp dụng cho ${picked} chữ đang chọn` : `Đồng bộ cả lớp ${escapeHtml(clip.track)}${targetCount > 1 ? ` · ${targetCount} chữ` : ''}`}</label>`;
      const bindSync = () => $('chkSyncText').addEventListener('change', (e) => { setSyncText(e.target.checked); renderInspector(); renderMediaPanel(); });
      if (textTab === 'effects') {
        setPanel(bodyEl, `<div class="cc-section">${syncRow}${textEffectsHtml('textfxIns')}</div>`, 'textfxIns');
        footerEl.innerHTML = '<button class="btn-secondary" id="btnDeselectClip">Về Chi tiết dự án</button>';
        $('btnDeselectClip').addEventListener('click', () => { state.selectedClipId = null; renderTimeline(); renderInspector(); });
        bindSync();
        bindListBar(bodyEl, 'textfxIns', renderInspector);
        bindTextEffects(bodyEl, 'textfxIns');
        return;
      }
      const fontId = clip.fontFamily || 'Anton';
      const fontSize = Number(clip.fontSize) || 36;
      const letterSpacing = Number(clip.letterSpacing) || 0;
      const lineHeight = Number(clip.lineHeight) || 0;
      const scale = Number(clip.scale ?? 100);
      const posX = Number(clip.posX) || 0;
      const posY = Number(clip.posY) || 0;
      const rot = Number(clip.rotation) || 0;
      const opacity = Number(clip.opacity ?? 100);
      const blendOn = clip.blendEnabled !== false;

      bodyEl.innerHTML = `
        <div class="cc-section">
          ${syncRow}
          <textarea id="inspTextContent" class="textarea-input" style="min-height:54px;">${escapeHtml(clip.text || '')}</textarea>

          <div class="cc-row">
            <span class="cc-label">Phông chữ</span>
            <select id="inspTextFont" class="select-input">
              ${fontOptions(fontId)}
            </select>
          </div>

          <div class="cc-row">
            <span class="cc-label">Cỡ chữ</span>
            <input type="range" id="inspFontSize" class="cc-slider" min="10" max="120" value="${fontSize}" />
            <input type="number" id="inspFontSizeNum" class="cc-num-box" min="10" max="120" value="${fontSize}" />
          </div>

          <div class="cc-row">
            <span class="cc-label">Chiều ngang</span>
            <input type="range" id="inspWrapWidth" class="cc-slider" min="10" max="100" value="${Number(clip.wrapWidth) || 90}" />
            <input type="number" id="inspWrapWidthNum" class="cc-num-box" min="10" max="100" value="${Number(clip.wrapWidth) || 90}" />
          </div>

          <div class="cc-row">
            <span class="cc-label">Hoa văn</span>
            <div class="cc-seg-group">
              <button class="cc-seg-btn ${clip.bold ? 'active' : ''}" id="btnTextBold" title="In đậm"><b>B</b></button>
              <button class="cc-seg-btn ${clip.underline ? 'active' : ''}" id="btnTextUnder" title="Gạch chân"><u>U</u></button>
              <button class="cc-seg-btn ${clip.italic ? 'active' : ''}" id="btnTextItalic" title="In nghiêng"><i>I</i></button>
            </div>
          </div>

          <div class="cc-row">
            <span class="cc-label">Chữ hoa/thường</span>
            <div class="cc-seg-group">
              <button class="cc-seg-btn ${clip.textCase === 'upper' ? 'active' : ''}" data-tcase="upper" title="Viết hoa toàn bộ">TT</button>
              <button class="cc-seg-btn ${clip.textCase === 'lower' ? 'active' : ''}" data-tcase="lower" title="Viết thường toàn bộ">tt</button>
              <button class="cc-seg-btn ${clip.textCase === 'title' ? 'active' : ''}" data-tcase="title" title="Viết hoa đầu từ">Tt</button>
            </div>
          </div>

          <div class="cc-row">
            <span class="cc-label">Màu sắc</span>
            <input type="color" id="inspTextColor" value="${escapeHtml(clip.color || '#ffffff')}" style="width:58px;height:24px;border:1px solid #3c3c48;background:#141418;border-radius:4px;cursor:pointer;" />
            
          </div>

          <div class="cc-row">
            <span class="cc-label">Ký tự</span>
            <input type="number" id="inspLetterSp" class="cc-num-box" min="-10" max="40" value="${letterSpacing}" />
            <span class="cc-label" style="min-width:48px;text-align:right;">Đường</span>
            <input type="number" id="inspLineH" class="cc-num-box" min="-20" max="60" value="${lineHeight}" />
          </div>

          <div class="cc-row">
            <span class="cc-label">Căn chỉnh</span>
            <div class="cc-seg-group">
              <button class="cc-seg-btn ${clip.alignH === 'left' ? 'active' : ''}" data-alignh="left" title="Căn trái"><em class="ic ic-al"></em></button>
              <button class="cc-seg-btn ${(clip.alignH || 'center') === 'center' ? 'active' : ''}" data-alignh="center" title="Căn giữa ngang"><em class="ic ic-ac"></em></button>
              <button class="cc-seg-btn ${clip.alignH === 'right' ? 'active' : ''}" data-alignh="right" title="Căn phải"><em class="ic ic-ar"></em></button>
              <button class="cc-seg-btn ${clip.alignV === 'top' ? 'active' : ''}" data-alignv="top" title="Căn trên"><em class="ic ic-bt"></em></button>
              <button class="cc-seg-btn ${(clip.alignV || 'middle') === 'middle' ? 'active' : ''}" data-alignv="middle" title="Căn giữa dọc"><em class="ic ic-bv"></em></button>
              <button class="cc-seg-btn ${clip.alignV === 'bottom' ? 'active' : ''}" data-alignv="bottom" title="Căn dưới"><em class="ic ic-bb"></em></button>
            </div>
          </div>
        </div>

        <div class="cc-section">
          <div class="cc-sec-head"><span class="cc-sec-title">Kiểu mặc định</span></div>
          <div class="aa-preset-grid">
            ${Catalog.TEXT_STYLE_PRESETS.map((pr) => {
              const bgStyle = pr.bg ? `background:${pr.bg};` : '';
              const strokeStyle = pr.stroke ? `-webkit-text-stroke:1px ${pr.stroke};` : '';
              const shadowStyle = pr.shadow ? `text-shadow:${pr.shadow};` : '';
              return `<button class="aa-preset-btn ${(clip.stylePreset || 'none') === pr.id ? 'active' : ''}" data-tpreset="${pr.id}" style="${bgStyle}color:${pr.color};${strokeStyle}${shadowStyle}">${pr.label}</button>`;
            }).join('')}
          </div>
        </div>

        <div class="cc-section">
          <div class="cc-sec-head">
            <span class="cc-sec-title">Biến đổi</span>
            <div class="cc-sec-actions">
              <button class="cc-icon-btn" id="btnResetTextTrans" title="Đặt lại Biến đổi"><em class="ic ic-reset"></em></button>
              
            </div>
          </div>
          <div class="cc-row">
            <span class="cc-label">Tỷ lệ</span>
            <input type="range" id="inspTextScale" class="cc-slider" min="20" max="300" value="${scale}" />
            <input type="number" id="inspTextScaleNum" class="cc-num-box" min="20" max="300" value="${scale}" />
          </div>
          <div class="cc-row">
            <span class="cc-label">Thu phóng đồng nhất</span>
            <label class="cc-switch"><input type="checkbox" id="inspTextUniform" ${clip.uniformScale !== false ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
          </div>
          ${clip.uniformScale === false ? [['stretchX', 'Rộng'], ['stretchY', 'Cao']].map(([k, n]) => `
          <div class="cc-row"><span class="cc-label">${n}</span><input type="range" class="cc-slider" data-tstretch="${k}" min="10" max="300" value="${Number(clip[k]) || 100}" /><input type="number" class="cc-num-box" data-tstretch="${k}" min="10" max="300" value="${Number(clip[k]) || 100}" /></div>`).join('') : ''}
          <div class="cc-row">
            <span class="cc-label">Vị trí</span>
            <span style="color:var(--text-muted);font-size:11px;">X</span>
            <input type="number" id="inspTextPosX" class="cc-num-box" value="${posX}" />
            <span style="color:var(--text-muted);font-size:11px;">Y</span>
            <input type="number" id="inspTextPosY" class="cc-num-box" value="${posY}" />
          </div>
          <div class="cc-row">
            <span class="cc-label">Xoay mặt phẳng</span>
            <input type="number" id="inspTextRot" class="cc-num-box" min="-360" max="360" step="1" value="${rot}" />
            <div class="cc-rot-dial"><div class="cc-rot-needle" style="transform:translateX(-50%) rotate(${rot}deg);"></div></div>
          </div>
        </div>

        <div class="cc-section">
          <div class="cc-sec-head">
            <label class="cc-sec-title" style="cursor:pointer;">
              <input type="checkbox" id="inspTextBlend" ${blendOn ? 'checked' : ''} style="accent-color:var(--cyan);" />
              <span>Hòa trộn</span>
            </label>
            <div class="cc-sec-actions">
              <button class="cc-icon-btn" id="btnResetTextBlend" title="Đặt lại độ mờ"><em class="ic ic-reset"></em></button>
              
            </div>
          </div>
          <div class="cc-row">
            <span class="cc-label">Độ mờ</span>
            <input type="range" id="inspTextOpacity" class="cc-slider" min="0" max="100" value="${opacity}" />
            <input type="number" id="inspTextOpacityNum" class="cc-num-box" min="0" max="100" value="${opacity}" />
          </div>
          <div class="cc-row">
            <span class="cc-label">Thời lượng</span>
            <input type="number" step="0.1" min="0.5" id="inspTextDur" class="cc-num-box" value="${clip.duration.toFixed(1)}" />
          </div>
        </div>
      `;

      footerEl.innerHTML = `<button class="btn-secondary" id="btnDeselectClip">Về Chi tiết dự án</button>`;

      $('inspTextContent').addEventListener('input', (e) => { Motion.setText(clip, e.target.value); showClipText(clip, e.target); scheduleAutosave(); renderTimeline(); renderPreview(); });
      bindSync();
      $('inspTextFont').addEventListener('change', (e) => { applyTextStyle(clip, { fontFamily: e.target.value }, 'Đổi phông chữ'); });
      const syncSize = (val) => { applyTextStyle(clip, { fontSize: Math.max(10, Math.min(120, Number(val) || 36)) }, 'Đổi cỡ chữ'); $('inspFontSize').value = clip.fontSize; $('inspFontSizeNum').value = clip.fontSize; };
      $('inspFontSize').addEventListener('input', (e) => syncSize(e.target.value));
      $('inspFontSizeNum').addEventListener('change', (e) => syncSize(e.target.value));
      const syncWrap = (val) => { applyTextStyle(clip, { wrapWidth: Math.max(10, Math.min(100, Number(val) || 90)) }, 'Đổi chiều ngang chữ'); $('inspWrapWidth').value = clip.wrapWidth; $('inspWrapWidthNum').value = clip.wrapWidth; };
      $('inspWrapWidth').addEventListener('input', (e) => syncWrap(e.target.value));
      $('inspWrapWidthNum').addEventListener('change', (e) => syncWrap(e.target.value));
      $('btnTextBold').addEventListener('click', () => { applyTextStyle(clip, { bold: !clip.bold }); renderInspector(); });
      $('btnTextUnder').addEventListener('click', () => { applyTextStyle(clip, { underline: !clip.underline }); renderInspector(); });
      $('btnTextItalic').addEventListener('click', () => { applyTextStyle(clip, { italic: !clip.italic }); renderInspector(); });
      bodyEl.querySelectorAll('[data-tcase]').forEach((b) => {
        b.addEventListener('click', () => {
          applyTextStyle(clip, { textCase: clip.textCase === b.dataset.tcase ? 'none' : b.dataset.tcase });
          renderInspector();
        });
      });
      $('inspTextColor').addEventListener('input', (e) => { applyTextStyle(clip, { color: e.target.value }, 'Đổi màu chữ'); });
      $('inspLetterSp').addEventListener('input', (e) => { applyTextStyle(clip, { letterSpacing: Number(e.target.value) || 0 }); });
      $('inspLineH').addEventListener('input', (e) => { applyTextStyle(clip, { lineHeight: Number(e.target.value) || 0 }); });
      bodyEl.querySelectorAll('[data-alignh]').forEach((b) => {
        b.addEventListener('click', () => { applyTextStyle(clip, { alignH: b.dataset.alignh }); renderInspector(); });
      });
      bodyEl.querySelectorAll('[data-alignv]').forEach((b) => {
        b.addEventListener('click', () => {
          const v = b.dataset.alignv;
          applyTextStyle(clip, { alignV: v, yPos: v === 'top' ? 16 : (v === 'bottom' ? 84 : 50), posY: 0 });
          renderInspector();
        });
      });
      bodyEl.querySelectorAll('[data-tpreset]').forEach((b) => {
        b.addEventListener('click', () => {
          const pr = Catalog.TEXT_STYLE_PRESETS.find((x) => x.id === b.dataset.tpreset);
          if (!pr) return;
          applyTextStyle(clip, { stylePreset: pr.id, color: pr.color, strokeColor: pr.stroke, strokeWidth: pr.strokeW, bgColor: pr.bg, shadow: pr.shadow }, 'Kiểu chữ');
          renderInspector();
        });
      });
      const syncTScale = (v) => { applyTextStyle(clip, { scale: Math.max(20, Math.min(300, Number(v) || 100)) }); $('inspTextScale').value = clip.scale; $('inspTextScaleNum').value = clip.scale; };
      $('inspTextScale').addEventListener('input', (e) => syncTScale(e.target.value));
      $('inspTextScaleNum').addEventListener('change', (e) => syncTScale(e.target.value));
      $('inspTextUniform').addEventListener('change', (e) => { applyTextStyle(clip, { uniformScale: e.target.checked }, 'Thu phóng đồng nhất'); renderInspector(); });
      bodyEl.querySelectorAll('input[data-tstretch]').forEach((inp) => inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
        const k = inp.dataset.tstretch;
        applyTextStyle(clip, { uniformScale: false, [k]: Math.max(10, Math.min(300, Number(inp.value) || 100)) });
        bodyEl.querySelectorAll(`input[data-tstretch="${k}"]`).forEach((x) => { x.value = clip[k]; });
      }));
      $('inspTextPosX').addEventListener('input', (e) => { clip.posX = Number(e.target.value) || 0; syncPlace(clip); renderPreview(); });
      $('inspTextPosY').addEventListener('input', (e) => { clip.posY = Number(e.target.value) || 0; syncPlace(clip); renderPreview(); });
      $('inspTextRot').addEventListener('input', (e) => { clip.rotation = Number(e.target.value) || 0; renderInspector(); syncPlace(clip); renderPreview(); });
      $('btnResetTextTrans').addEventListener('click', () => { clip.scale = 100; clip.stretchX = 100; clip.stretchY = 100; clip.posX = 0; clip.posY = 0; clip.rotation = 0; syncPlace(clip); renderInspector(); renderPreview(); });
      $('inspTextBlend').addEventListener('change', (e) => { clip.blendEnabled = e.target.checked; renderPreview(); });
      const syncTOp = (v) => { clip.opacity = Math.max(0, Math.min(100, Number(v) || 100)); $('inspTextOpacity').value = clip.opacity; $('inspTextOpacityNum').value = clip.opacity; renderPreview(); };
      $('inspTextOpacity').addEventListener('input', (e) => syncTOp(e.target.value));
      $('inspTextOpacityNum').addEventListener('change', (e) => syncTOp(e.target.value));
      $('btnResetTextBlend').addEventListener('click', () => { clip.opacity = 100; clip.blendEnabled = true; renderInspector(); renderPreview(); });
      $('inspTextDur').addEventListener('change', (e) => { clip.duration = Math.max(0.5, Number(e.target.value) || 2); renderTimeline(); });
      $('btnDeselectClip').addEventListener('click', () => { state.selectedClipId = null; renderTimeline(); renderInspector(); });
      return;
    }

    // ===== VIDEO / AUDIO / SPEED / ADJUST INSPECTOR =====
    const isAudioOnly = clip.type === 'audio';
    const availableTabs = isLook(clip) ? (lookKind(clip) === 'color' ? [{ id: 'adjust', label: 'Lớp màu' }] : [{ id: 'look', label: `Lớp ${LOOKS[lookKind(clip)][1].toLowerCase()}` }]) : isAudioOnly
      ? [{ id: 'audio', label: 'Âm thanh' }, { id: 'speed', label: 'Tốc độ' }]
      : [
          { id: 'video', label: 'Video' },
          { id: 'audio', label: 'Âm thanh' },
          { id: 'speed', label: 'Tốc độ' },
          { id: 'adjust', label: 'Điều chỉnh' }
        ];
    if (!availableTabs.some((t) => t.id === state.inspectorTab)) {
      state.inspectorTab = availableTabs[0].id;
    }

    tabsEl.innerHTML = availableTabs.map((t) => `<button class="panel-tab ${state.inspectorTab === t.id ? 'active' : ''}" data-itab="${t.id}">${t.label}</button>`).join('');
    tabsEl.querySelectorAll('[data-itab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.inspectorTab = btn.dataset.itab;
        renderInspector();
      });
    });

    footerEl.innerHTML = `<button class="btn-secondary" id="btnDeselectClip">Về Chi tiết dự án</button>`;
    $('btnDeselectClip').addEventListener('click', () => { state.selectedClipId = null; renderTimeline(); renderInspector(); });

    if (state.inspectorTab === 'look') {
      const kind = lookKind(clip);
      bodyEl.innerHTML = `<div class="cc-section"><div class="ap-row"><button type="button" id="btnLookSwap"><span>${LOOKS[kind][1]}</span><b>${escapeHtml(lookName(clip))}</b><i>Đổi</i></button></div></div>`;
      $('btnLookSwap').addEventListener('click', () => { setActiveTab(LOOKS[kind][2]); const on = $('mediaBody').querySelector('.preset-card-rich.active'); if (on) on.scrollIntoView({ block: 'center' }); });
      showStrength(clip, bodyEl);
      return;
    }

    // TAB 1: VIDEO (image_f04d79 & image_f04d04)
    if (state.inspectorTab === 'video') {
      const kfNow = MotionFx.evaluateKeyframes(clip, Math.max(0, Math.min(clip.duration, state.currentTime - clip.start)));
      const scale = Math.round(kfNow.scale);
      const posX = Math.round(kfNow.posX);
      const posY = Math.round(kfNow.posY);
      const rot = Number(clip.rotation) || 0;
      const opacity = Math.round(kfNow.opacity);

      bodyEl.innerHTML = `
        <div class="cc-section">
          <div class="cc-sec-head">
            <span class="cc-sec-title">Biến đổi</span>
            <div class="cc-sec-actions">
              <button class="cc-icon-btn ${Array.isArray(clip.keyframes) && clip.keyframes.some((k) => Math.abs(k.t - Math.max(0, state.currentTime - clip.start)) <= 0.08) ? 'active' : ''}" id="btnToggleKeyframe" title="Thêm hoặc xóa Keyframe tại đầu phát"><em class="ic ic-key"></em></button>
              <button class="cc-icon-btn" id="btnResetVidTrans" title="Đặt lại Biến đổi"><em class="ic ic-reset"></em></button>
            </div>
          </div>
          <div class="cc-row">
            <span class="cc-label">Tỷ lệ</span>
            <input type="range" id="inspScale" class="cc-slider" min="10" max="300" value="${scale}" />
            <input type="number" id="inspScaleNum" class="cc-num-box" min="10" max="300" value="${scale}" />
          </div>
          <div class="cc-row">
            <span class="cc-label">Thu phóng đồng nhất</span>
            <label class="cc-switch"><input type="checkbox" id="inspUniformScale" ${clip.uniformScale !== false ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
          </div>
          ${clip.uniformScale === false ? [['stretchX', 'Rộng'], ['stretchY', 'Cao']].map(([k, n]) => `
          <div class="cc-row"><span class="cc-label">${n}</span><input type="range" class="cc-slider" data-stretch="${k}" min="10" max="300" value="${Number(clip[k]) || 100}" /><input type="number" class="cc-num-box" data-stretch="${k}" min="10" max="300" value="${Number(clip[k]) || 100}" /></div>`).join('') : ''}
          <div class="cc-row">
            <span class="cc-label">Vị trí</span>
            <span style="color:var(--text-muted);font-size:11px;">X</span>
            <input type="number" id="inspPosX" class="cc-num-box" value="${posX}" />
            <span style="color:var(--text-muted);font-size:11px;">Y</span>
            <input type="number" id="inspPosY" class="cc-num-box" value="${posY}" />
          </div>
          <div class="cc-row">
            <span class="cc-label">Xoay</span>
            <input type="number" id="inspRot" class="cc-num-box" min="-360" max="360" value="${rot}" />
            <div class="cc-rot-dial"><div class="cc-rot-needle" style="transform:translateX(-50%) rotate(${rot}deg);"></div></div>
          </div>
          <div class="cc-align-bar">
            <button class="cc-icon-btn" data-valign="left" title="Căn trái"><em class="ic ic-bl"></em></button>
            <button class="cc-icon-btn" data-valign="centerH" title="Căn giữa ngang"><em class="ic ic-bh"></em></button>
            <button class="cc-icon-btn" data-valign="right" title="Căn phải"><em class="ic ic-br"></em></button>
            <button class="cc-icon-btn" data-valign="top" title="Căn trên"><em class="ic ic-bt"></em></button>
            <button class="cc-icon-btn" data-valign="centerV" title="Căn giữa dọc"><em class="ic ic-bv"></em></button>
            <button class="cc-icon-btn" data-valign="bottom" title="Căn dưới"><em class="ic ic-bb"></em></button>
            <button class="cc-icon-btn ${clip.flipH ? 'active' : ''}" id="btnVidFlipH" title="Lật ngang"><em class="ic ic-fh"></em></button>
            <button class="cc-icon-btn ${clip.flipV ? 'active' : ''}" id="btnVidFlipV" title="Lật dọc"><em class="ic ic-fv"></em></button>
          </div>
        </div>

        <div id="dungVideo"></div>
        <div class="cc-section">
          <div class="cc-sec-head">
            <label class="cc-sec-title" style="cursor:pointer;">
              <input type="checkbox" id="inspBlendEnabled" ${clip.blendEnabled !== false ? 'checked' : ''} style="accent-color:var(--cyan);" />
              <span>Hòa trộn</span>
            </label>
            <button class="cc-icon-btn" id="btnResetVidBlend" title="Đặt lại Hòa trộn"><em class="ic ic-reset"></em></button>
          </div>
          <div class="cc-row">
            <span class="cc-label">Chế độ</span>
            <select id="inspBlendMode" class="select-input">
              <option value="normal" ${(clip.blendMode || 'normal') === 'normal' ? 'selected' : ''}>Bình thường</option>
              <option value="screen" ${clip.blendMode === 'screen' ? 'selected' : ''}>Màn hình Screen</option>
              <option value="multiply" ${clip.blendMode === 'multiply' ? 'selected' : ''}>Nhân tối Multiply</option>
              <option value="overlay" ${clip.blendMode === 'overlay' ? 'selected' : ''}>Phủ lớp Overlay</option>
              <option value="lighten" ${clip.blendMode === 'lighten' ? 'selected' : ''}>Làm sáng Lighten</option>
            </select>
          </div>
          <div class="cc-row">
            <span class="cc-label">Độ mờ</span>
            <input type="range" id="inspOpacity" class="cc-slider" min="0" max="100" value="${opacity}" />
            <input type="number" id="inspOpacityNum" class="cc-num-box" min="0" max="100" value="${opacity}" />
          </div>
        </div>

        <div class="cc-section">
          <div class="cc-sec-head"><span class="cc-sec-title">Kỹ xảo</span></div>
          <div class="cc-row">
            <span class="cc-label">Đổi tốc độ</span>
            <select id="inspSpeedRamp" class="select-input">
              ${(MotionFx ? MotionFx.SPEED_RAMP_PRESETS : [{ id: 'none', label: 'Đều' }]).map((p) => `<option value="${p.id}" ${(clip.speedRamp || 'none') === p.id ? 'selected' : ''}>${p.label}</option>`).join('')}
              <option value="ve" ${Dung.isDrawn(clip.speedRamp) ? 'selected' : ''}>Tự vẽ</option>
            </select>
          </div>
          <div id="dungRamp"></div>
          <div class="cc-row">
            <span class="cc-label">Mặt nạ</span>
            <select id="inspMaskShape" class="select-input">
              ${(MotionFx ? MotionFx.MASK_SHAPES : [{ id: 'none', label: 'Không' }]).map((m) => `<option value="${m.id}" ${((clip.mask && clip.mask.shape) || 'none') === m.id ? 'selected' : ''}>${m.label}</option>`).join('')}
            </select>
            <input type="range" id="inspMaskScale" class="cc-slider" min="20" max="100" value="${(clip.mask && clip.mask.scale) || 80}" style="max-width:68px;" title="Cỡ mặt nạ" />
          </div>
          <div class="cc-row">
            <label style="display:flex;align-items:center;gap:5px;font-size:11.5px;cursor:pointer;">
              <input type="checkbox" id="chkChromaKey" ${(clip.chromaKey && clip.chromaKey.enabled) ? 'checked' : ''} style="accent-color:var(--cyan);" />
              <span>Phông xanh</span>
            </label>
            <input type="color" id="inspChromaColor" value="${escapeHtml((clip.chromaKey && clip.chromaKey.color) || '#00ff00')}" style="width:24px;height:22px;border:none;background:transparent;cursor:pointer;" />
            <input type="range" id="inspChromaSim" class="cc-slider" min="5" max="60" value="${Math.round(((clip.chromaKey && clip.chromaKey.similarity) || 0.25) * 100)}" style="max-width:74px;" title="Ngưỡng tách" />
          </div>
        </div>

        <div class="cc-section">
          <div class="cc-sec-head"><span class="cc-sec-title">Nâng cao</span></div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Ổn định hình ảnh</span><span class="cc-feature-sub" id="stabInfo">${clip.type === 'video' ? '' : 'Chỉ dùng cho video'}</span></div>
            <label class="cc-switch"><input type="checkbox" id="chkVidStab" ${clip.stabilize ? 'checked' : ''} ${clip.type === 'video' ? '' : 'disabled'} /><span class="cc-switch-slider"></span></label>
          </div>
          ${Stab.isOn(clip) ? `
          <div class="cc-row"><span class="cc-label">Độ mượt</span><div class="cc-seg-group stab-modes">${Stab.MODES.map((m) => `<button type="button" class="cc-seg-btn ${Stab.optionsOf(clip).mode === m.id ? 'active' : ''}" data-stab="${m.id}">${m.name}</button>`).join('')}</div></div>
          <div class="cc-row"><span class="cc-label" title="Phóng tối đa để giấu viền">Cắt viền</span><input type="range" id="stabCrop" class="cc-slider" min="4" max="40" value="${Stab.optionsOf(clip).crop}" /><input type="number" id="stabCropNum" class="cc-num-box" min="4" max="40" value="${Stab.optionsOf(clip).crop}" /></div>` : ''}
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Cải thiện chất lượng</span><span class="cc-feature-sub">Tăng độ nét chi tiết và tương phản sáng</span></div>
            <label class="cc-switch"><input type="checkbox" id="chkVidEnh" ${clip.enhance ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
          </div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Giảm nhiễu hình ảnh</span><span class="cc-feature-sub" id="dnInfo">Làm mịn hạt nhiễu khi quay thiếu sáng</span></div>
            <label class="cc-switch"><input type="checkbox" id="chkVidDenoise" ${clip.denoiseVideo ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
          </div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Luồng quang học</span><span class="cc-feature-sub" id="flowInfo">${clip.type === 'video' ? 'Chèn thêm khung để làm chậm vẫn mượt' : 'Chỉ dùng cho video'}</span></div>
            <label class="cc-switch"><input type="checkbox" id="chkVidOptFlow" ${clip.opticalFlow ? 'checked' : ''} ${clip.type === 'video' ? '' : 'disabled'} /><span class="cc-switch-slider"></span></label>
          </div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Xóa bằng AI</span><span class="cc-feature-sub" id="aiRemInfo">Tách người hoặc vật khỏi nền</span></div>
            <div style="display:flex;align-items:center;gap:4px;">
              <button class="cc-icon-btn" id="btnResetAiRem" title="Đặt lại"><em class="ic ic-reset"></em></button>
              <label class="cc-switch"><input type="checkbox" id="chkVidAiRem" ${clip.origin || _aiRem === clip.id ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
            </div>
          </div>
        </div>
      `;

      const syncScale = (v) => { clip.scale = Math.max(10, Math.min(300, Number(v) || 100)); $('inspScale').value = clip.scale; $('inspScaleNum').value = clip.scale; DungUi.touch(clip, { scale: clip.scale }); renderPreview(); };
      $('inspScale').addEventListener('input', (e) => syncScale(e.target.value));
      $('inspScaleNum').addEventListener('change', (e) => syncScale(e.target.value));
      $('inspUniformScale').addEventListener('change', (e) => { pushHistory('Thu phóng đồng nhất'); clip.uniformScale = e.target.checked; renderInspector(); renderPreview(); });
      bodyEl.querySelectorAll('input[data-stretch]').forEach((inp) => {
        inp.addEventListener('pointerdown', () => pushHistory('Thu phóng'));
        inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => { const k = inp.dataset.stretch; clip[k] = Math.max(10, Math.min(300, Number(inp.value) || 100)); bodyEl.querySelectorAll(`input[data-stretch="${k}"]`).forEach((x) => { x.value = clip[k]; }); scheduleAutosave(); renderPreview(); });
      });
      $('inspPosX').addEventListener('input', (e) => { clip.posX = Number(e.target.value) || 0; DungUi.touch(clip, { posX: clip.posX }); renderPreview(); });
      $('inspPosY').addEventListener('input', (e) => { clip.posY = Number(e.target.value) || 0; DungUi.touch(clip, { posY: clip.posY }); renderPreview(); });
      $('inspRot').addEventListener('input', (e) => { clip.rotation = Number(e.target.value) || 0; renderInspector(); renderPreview(); });
      $('btnToggleKeyframe')?.addEventListener('click', () => {
        if (!MotionFx) return;
        const localT = Math.max(0, Math.min(clip.duration, state.currentTime - clip.start));
        pushHistory('Keyframe', 'user');
        if (!MotionFx.removeKeyframeAt(clip, localT, 0.08)) {
          MotionFx.addOrUpdateKeyframe(clip, localT, (clip.keyframes || []).length ? MotionFx.evaluateKeyframes(clip, localT) : { posX: clip.posX, posY: clip.posY, scale: clip.scale, opacity: clip.opacity });
          showToast(`Keyframe ${formatMmSs(clip.start + localT)}`);
        } else {
          showToast('Đã xóa Keyframe');
        }
        renderTimeline(); renderInspector(); renderPreview();
      });
      $('inspSpeedRamp')?.addEventListener('change', (e) => { pushHistory('Speed Ramp', 'user'); clip.speedRamp = e.target.value === 've' ? Dung.rampId((MotionFx.SPEED_RAMP_PRESETS.find((p) => p.id === clip.speedRamp) || { points: [[0, 1], [0.5, 1], [1, 1]] }).points.concat(clip.speedRamp && clip.speedRamp !== 'none' ? [] : [[0.5, 1]])) : e.target.value; DungUi.ramp(clip); renderTimeline(); renderPreview(); });
      DungUi.video(clip);
      const updateMask = () => {
        clip.mask = { shape: $('inspMaskShape')?.value || 'none', scale: Number($('inspMaskScale')?.value) || 80 };
        renderPreview();
      };
      $('inspMaskShape')?.addEventListener('change', updateMask);
      $('inspMaskScale')?.addEventListener('input', updateMask);
      const updateChroma = () => {
        clip.chromaKey = {
          enabled: Boolean($('chkChromaKey')?.checked),
          color: $('inspChromaColor')?.value || '#00ff00',
          similarity: (Number($('inspChromaSim')?.value) || 25) / 100,
          blend: 0.1
        };
        renderPreview();
      };
      $('chkChromaKey')?.addEventListener('change', updateChroma);
      $('inspChromaColor')?.addEventListener('input', updateChroma);
      $('inspChromaSim')?.addEventListener('input', updateChroma);
      $('btnResetVidTrans').addEventListener('click', () => { clip.scale = 100; clip.stretchX = 100; clip.stretchY = 100; clip.posX = 0; clip.posY = 0; clip.rotation = 0; clip.flipH = false; clip.flipV = false; clip.keyframes = []; delete clip.cut; if (clip.keys) { clip.keys = { ...clip.keys }; delete clip.keys.cut; } renderTimeline(); renderInspector(); renderPreview(); });
      bodyEl.querySelectorAll('[data-valign]').forEach((b) => {
        b.addEventListener('click', () => {
          const a = b.dataset.valign;
          if (a === 'left') clip.posX = -120;
          else if (a === 'centerH') clip.posX = 0;
          else if (a === 'right') clip.posX = 120;
          else if (a === 'top') clip.posY = -160;
          else if (a === 'centerV') clip.posY = 0;
          else if (a === 'bottom') clip.posY = 160;
          renderInspector();
          renderPreview();
        });
      });
      $('btnVidFlipH').addEventListener('click', () => { clip.flipH = !clip.flipH; renderInspector(); renderPreview(); });
      $('btnVidFlipV').addEventListener('click', () => { clip.flipV = !clip.flipV; renderInspector(); renderPreview(); });
      $('inspBlendEnabled').addEventListener('change', (e) => { clip.blendEnabled = e.target.checked; renderPreview(); });
      $('inspBlendMode').addEventListener('change', (e) => { clip.blendMode = e.target.value; renderPreview(); });
      const syncOp = (v) => { clip.opacity = Math.max(0, Math.min(100, Number(v) || 100)); $('inspOpacity').value = clip.opacity; $('inspOpacityNum').value = clip.opacity; DungUi.touch(clip, { opacity: clip.opacity }); renderPreview(); };
      $('inspOpacity').addEventListener('input', (e) => syncOp(e.target.value));
      $('inspOpacityNum').addEventListener('change', (e) => syncOp(e.target.value));
      $('btnResetVidBlend').addEventListener('click', () => { clip.blendEnabled = true; clip.blendMode = 'normal'; clip.opacity = 100; renderInspector(); renderPreview(); });
      // Đang chọn nhiều clip thì áp cho tất cả
      const stabAll = (change) => { const list = getSelectedClips().filter((c) => c.type === 'video'); (list.includes(clip) ? list : [clip]).forEach(change); };
      $('chkVidStab').addEventListener('change', (e) => {
        const on = e.target.checked;
        pushHistory('Ổn định hình ảnh');
        stabAll((c) => { c.stabilize = on; if (!on && window.framelabAPI && window.framelabAPI.stab) window.framelabAPI.stab.cancel(c.filePath); });
        renderTimeline(); renderInspector(); renderPreview();
      });
      const setStab = (part) => { stabAll((c) => { c.stab = { ...Stab.optionsOf(c), ...part }; }); scheduleAutosave(); showStab(); renderPreview(); };
      bodyEl.querySelectorAll('[data-stab]').forEach((b) => b.addEventListener('click', () => { pushHistory('Độ mượt ổn định hình ảnh'); setStab({ mode: b.dataset.stab }); renderInspector(); }));
      const setCrop = (v) => { const x = Math.max(4, Math.min(40, Math.round(Number(v)) || 15)); $('stabCrop').value = x; $('stabCropNum').value = x; setStab({ crop: x }); };
      $('stabCrop')?.addEventListener('input', (e) => setCrop(e.target.value));
      $('stabCropNum')?.addEventListener('change', (e) => setCrop(e.target.value));
      showStab();
      const flip = (id, key, label, types) => $(id).addEventListener('change', (e) => {
        const on = e.target.checked;
        pushHistory(label);
        const list = getSelectedClips().filter((c) => types.includes(c.type));
        (list.includes(clip) ? list : [clip]).forEach((c) => { c[key] = on; if (!on && key !== 'enhance' && api && api.videoFx) api.videoFx.cancel(c.filePath); });
        scheduleAutosave(); renderPreview(); showPic();
      });
      flip('chkVidEnh', 'enhance', 'Cải thiện chất lượng', ['video', 'image']);
      flip('chkVidDenoise', 'denoiseVideo', 'Giảm nhiễu hình ảnh', ['video', 'image']);
      flip('chkVidOptFlow', 'opticalFlow', 'Luồng quang học', ['video']);
      showPic();
      // Bật: tách nền thật bằng AI trên máy. Tắt: dừng hoặc trả lại tệp gốc
      const backToOrigin = () => { if (_aiRem) Tools.stop(); if (!clip.origin) return; pushHistory('Về bản gốc'); const { origin } = clip; delete clip.origin; Object.assign(clip, origin); refreshAll(); };
      $('chkVidAiRem').addEventListener('change', async (e) => {
        if (!e.target.checked) return backToOrigin();
        if (Tools.busy()) { e.target.checked = false; return showToast('Đang có một công cụ chạy'); }
        _aiRem = clip.id;
        try { await Tools.run(clip.type === 'image' ? 'xoa-nen-anh' : 'xoa-nen-video', {}); } finally { _aiRem = ''; }
        renderInspector();
      });
      showAiRem();
      $('btnResetAiRem').addEventListener('click', backToOrigin);
      return;
    }

    // TAB 2: ÂM THANH (image_f049b7 & image_f04924)
    if (state.inspectorTab === 'audio') {
      const db = Number(clip.volumeDb ?? 0);
      const fadeIn = Number(clip.fadeIn) || 0;
      const fadeOut = Number(clip.fadeOut) || 0;

      bodyEl.innerHTML = `
        <div class="cc-section">
          <div class="cc-sec-head">
            <label class="cc-sec-title" style="cursor:pointer;">
              <input type="checkbox" id="chkAudioBasic" ${clip.audioBasicEnabled !== false ? 'checked' : ''} style="accent-color:var(--cyan);" />
              <span>Cơ bản</span>
            </label>
            <div class="cc-sec-actions">
              <button class="cc-icon-btn" id="btnResetAudioBasic" title="Đặt lại Âm thanh"><em class="ic ic-reset"></em></button>
              
            </div>
          </div>
          <div class="cc-row">
            <span class="cc-label">Âm lượng</span>
            <input type="range" id="inspVolDb" class="cc-slider" min="-60" max="20" step="0.5" value="${db}" />
            <input type="number" id="inspVolDbNum" class="cc-num-box" min="-60" max="20" step="0.5" value="${db.toFixed(1)}" />
            <span style="font-size:10.5px;color:var(--text-muted);">dB</span>
          </div>
          <div class="cc-row">
            <span class="cc-label">Rõ dần</span>
            <input type="range" id="inspFadeIn" class="cc-slider" min="0" max="5" step="0.1" value="${fadeIn}" />
            <input type="number" id="inspFadeInNum" class="cc-num-box" min="0" max="5" step="0.1" value="${fadeIn.toFixed(1)}" />
            <span style="font-size:10.5px;color:var(--text-muted);">s</span>
          </div>
          <div class="cc-row">
            <span class="cc-label">Mờ dần</span>
            <input type="range" id="inspFadeOut" class="cc-slider" min="0" max="5" step="0.1" value="${fadeOut}" />
            <input type="number" id="inspFadeOutNum" class="cc-num-box" min="0" max="5" step="0.1" value="${fadeOut.toFixed(1)}" />
            <span style="font-size:10.5px;color:var(--text-muted);">s</span>
          </div>
        </div>

        <div class="cc-section">
          <div class="cc-sec-head"><span class="cc-sec-title">Nâng cao</span><span class="cc-feature-sub" id="fxInfo"></span></div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Chuẩn hóa âm lượng</span><span class="cc-feature-sub">Đưa về ${Number(state.settings.targetLoudness) || -16} LUFS</span></div>
            <label class="cc-switch"><input type="checkbox" id="chkNormLoud" ${clip.normalizeLoudness ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
          </div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Cải thiện giọng nói</span><span class="cc-feature-sub">Tăng độ rõ lời thoại bằng EQ và nén dải động</span></div>
            <label class="cc-switch"><input type="checkbox" id="chkVoiceEnh" ${clip.voiceEnhance ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
          </div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">So sánh A/B</span><span class="cc-feature-sub">Bật để nghe tiếng gốc, không ảnh hưởng bản xuất</span></div>
            <label class="cc-switch"><input type="checkbox" id="chkAudioBypass" ${clip.audioBypass ? 'checked' : ''} /><span class="cc-switch-slider"></span></label>
          </div>
          <div class="cc-feature-row">
            <div class="cc-feature-info"><span class="cc-feature-title">Giảm tiếng ồn</span><span class="cc-feature-sub">Kỹ: khử mạnh hơn, hợp chỗ rất ồn</span></div>
            <select id="selDenoise" class="select-input" style="width:96px;padding:4px 6px;font-size:11px;">
              <option value="off" ${clip.denoise ? '' : 'selected'}>Tắt</option>
              <option value="fast" ${clip.denoise && clip.denoiseMode !== 'deep' ? 'selected' : ''}>Nhanh</option>
              <option value="deep" ${clip.denoise && clip.denoiseMode === 'deep' ? 'selected' : ''}>Kỹ</option>
            </select>
          </div>
          <div class="cc-row">
            <span class="cc-label">Mức lọc ồn</span>
            <input type="range" id="inspDnLevel" class="cc-slider" min="0" max="100" value="${Number(clip.dnLevel ?? 60)}" />
            <span class="cc-num-box" id="inspDnLevelVal" style="text-align:center;">${Number(clip.dnLevel ?? 60)}%</span>
          </div>
          <div class="cc-row">
            <span class="cc-label">Cắt trầm HPF</span>
            <input type="range" id="inspHpFreq" class="cc-slider" min="60" max="180" step="5" value="${Number(clip.hpFreq ?? 95)}" />
            <span class="cc-num-box" id="inspHpFreqVal" style="text-align:center;">${Number(clip.hpFreq ?? 95)}Hz</span>
          </div>
          <div class="cc-row">
            <span class="cc-label">Chế độ giọng</span>
            <select id="selVoiceMode" class="select-input">
              <option value="podcast" ${(clip.voiceMode || 'podcast') === 'podcast' ? 'selected' : ''}>Podcast rõ nét</option>
              <option value="bright" ${clip.voiceMode === 'bright' ? 'selected' : ''}>Sáng rõ</option>
              <option value="warm" ${clip.voiceMode === 'warm' ? 'selected' : ''}>Ấm áp</option>
              <option value="auto" ${clip.voiceMode === 'auto' ? 'selected' : ''}>Tự động cân bằng</option>
            </select>
          </div>
          <div class="cc-row">
            <span class="cc-label">Đổi giọng</span>
            <select id="selVoiceFx" class="select-input">
              ${(ColorVoiceTts ? ColorVoiceTts.VOICE_FX_PRESETS : [{ id: 'none', name: 'Gốc' }]).map((p) => `<option value="${p.id}" ${(clip.voiceFx || 'none') === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}
            </select>
          </div>
          <div class="cc-row">
            <span class="cc-label">Cường độ EQ</span>
            <input type="range" id="inspVoiceAmt" class="cc-slider" min="0" max="100" value="${Number(clip.voiceAmt ?? 65)}" />
            <span class="cc-num-box" id="inspVoiceAmtVal" style="text-align:center;">${Number(clip.voiceAmt ?? 65)}%</span>
          </div>
          <div class="cc-feature-row" style="gap:6px;flex-wrap:wrap;padding-top:6px;">
            <button class="btn-secondary" id="btnAnalyzeAudioAi" style="flex:1;font-size:11px;padding:6px 8px;">Phân tích và tự chỉnh</button>
          </div>
          ${state.audioDiagnosis[clip.id] ? `<div class="audio-ai-diag">${escapeHtml(state.audioDiagnosis[clip.id])}</div>` : ''}
          <div class="cc-feature-row" style="align-items:center;">
            <div class="cc-feature-info"><span class="cc-feature-title">Tách giọng và nhạc</span><span class="cc-feature-sub">Tách bằng AI ngay trên máy</span></div>
            ${(clip.voiceIsolate || 'off') !== 'off' ? '<button class="cc-icon-btn" id="btnClearIsolate" title="Bỏ lọc giọng kiểu cũ"><em class="ic ic-reset"></em></button>' : ''}
            <button class="btn-secondary" id="btnSplitVoice" style="padding:4px 10px;font-size:11px;">Tách</button>
          </div>
        </div>
      `;

      DungUi.audio(clip);
      $('chkAudioBasic').addEventListener('change', (e) => { clip.audioBasicEnabled = e.target.checked; repaintWave(clip); renderPreview(); });
      const syncDb = (v) => {
        const val = Math.max(-60, Math.min(20, Number(v) || 0));
        clip.volumeDb = val;
        clip.volume = val <= -59.5 ? 0 : Math.round(Math.pow(10, val / 20) * 100);
        $('inspVolDb').value = val;
        $('inspVolDbNum').value = val.toFixed(1);
        repaintWave(clip);
        if (state.isPlaying) syncPlaybackMedia(true);
      };
      $('inspVolDb').addEventListener('input', (e) => syncDb(e.target.value));
      $('inspVolDbNum').addEventListener('change', (e) => syncDb(e.target.value));
      const syncFi = (v) => { clip.fadeIn = Math.max(0, Math.min(5, Number(v) || 0)); $('inspFadeIn').value = clip.fadeIn; $('inspFadeInNum').value = clip.fadeIn.toFixed(1); repaintWave(clip); };
      $('inspFadeIn').addEventListener('input', (e) => syncFi(e.target.value));
      $('inspFadeInNum').addEventListener('change', (e) => syncFi(e.target.value));
      const syncFo = (v) => { clip.fadeOut = Math.max(0, Math.min(5, Number(v) || 0)); $('inspFadeOut').value = clip.fadeOut; $('inspFadeOutNum').value = clip.fadeOut.toFixed(1); repaintWave(clip); };
      $('inspFadeOut').addEventListener('input', (e) => syncFo(e.target.value));
      $('inspFadeOutNum').addEventListener('change', (e) => syncFo(e.target.value));
      $('btnResetAudioBasic').addEventListener('click', () => { clip.audioBasicEnabled = true; clip.volumeDb = 0; clip.volume = 100; clip.fadeIn = 0; clip.fadeOut = 0; renderInspector(); repaintWave(clip); renderPreview(); });
      const refreshLiveFx = () => { scheduleAutosave(); showFx(); repaintWave(clip); };
      // Chỉnh mức của một bộ lọc đang tắt thì bật luôn bộ lọc đó, để kéo là có tác dụng
      const needDenoise = () => { if (!clip.denoise) { clip.denoise = true; $('selDenoise').value = clip.denoiseMode === 'deep' ? 'deep' : 'fast'; } };
      const needVoice = () => { if (!clip.voiceEnhance) { clip.voiceEnhance = true; $('chkVoiceEnh').checked = true; } };
      ['inspDnLevel', 'inspHpFreq', 'inspVoiceAmt'].forEach((id) => $(id).addEventListener('pointerdown', () => pushHistory('Xử lý tiếng')));
      $('chkNormLoud').addEventListener('change', (e) => { pushHistory('Chuẩn hóa âm lượng'); clip.normalizeLoudness = e.target.checked; refreshLiveFx(); });
      $('chkVoiceEnh').addEventListener('change', (e) => { pushHistory('Cải thiện giọng nói'); clip.voiceEnhance = e.target.checked; refreshLiveFx(); });
      showFx();
      $('selDenoise').addEventListener('change', (e) => { pushHistory('Giảm tiếng ồn'); clip.denoise = e.target.value !== 'off'; clip.denoiseMode = e.target.value === 'deep' ? 'deep' : 'fast'; refreshLiveFx(); });
      $('chkAudioBypass')?.addEventListener('change', (e) => { clip.audioBypass = e.target.checked; refreshLiveFx(); if (state.isPlaying) syncPlaybackMedia(true); });
      $('inspDnLevel')?.addEventListener('input', (e) => { clip.dnLevel = Number(e.target.value); needDenoise(); $('inspDnLevelVal').textContent = `${clip.dnLevel}%`; refreshLiveFx(); });
      $('inspHpFreq')?.addEventListener('input', (e) => { clip.hpFreq = Number(e.target.value); if (!clip.voiceEnhance) needDenoise(); $('inspHpFreqVal').textContent = `${clip.hpFreq}Hz`; refreshLiveFx(); });
      $('selVoiceMode')?.addEventListener('change', (e) => { pushHistory('Chế độ giọng'); clip.voiceMode = e.target.value; needVoice(); refreshLiveFx(); });
      $('selVoiceFx')?.addEventListener('change', (e) => { pushHistory('Đổi giọng'); getSelectedClips().filter((x) => ['audio', 'video'].includes(x.type)).forEach((x) => { x.voiceFx = e.target.value; }); refreshLiveFx(); });
      $('inspVoiceAmt')?.addEventListener('input', (e) => { clip.voiceAmt = Number(e.target.value); needVoice(); $('inspVoiceAmtVal').textContent = `${clip.voiceAmt}%`; refreshLiveFx(); });
      $('btnAnalyzeAudioAi')?.addEventListener('click', () => runAnalyzeAudioAi(clip));
      $('btnClearIsolate')?.addEventListener('click', () => { clip.voiceIsolate = 'off'; refreshLiveFx(); renderInspector(); });
      $('btnSplitVoice').addEventListener('click', splitVoiceAi);
      return;
    }

    // TAB 3: TỐC ĐỘ (image_f045b8)
    if (state.inspectorTab === 'speed') {
      const speed = Math.max(0.1, Math.min(10, Number(clip.speed) || 1));
      const srcDur = Number(clip.sourceDuration) || Number(clip.duration) || 5;
      const dur = Number(clip.duration) || srcDur;
      const barPct = Math.max(8, Math.min(100, Math.round((dur / Math.max(srcDur * 2, dur)) * 100)));

      bodyEl.innerHTML = `
        <div class="cc-section">
          <div class="cc-sec-head">
            <span class="cc-sec-title">Tiêu chuẩn</span>
            <button class="cc-icon-btn" id="btnResetSpeed" title="Đặt lại tốc độ 1.00x"><em class="ic ic-reset"></em></button>
          </div>
          <div class="cc-row">
            <span class="cc-label">Tốc độ</span>
            <input type="range" id="inspSpeed" class="cc-slider" min="0.1" max="10" step="0.05" value="${speed}" />
            <input type="number" id="inspSpeedNum" class="cc-num-box" min="0.1" max="10" step="0.05" value="${speed.toFixed(2)}" />
            <span style="font-size:10.5px;color:var(--text-muted);">x</span>
          </div>
          <div class="speed-ticks">
            <span>0.1x</span><span>1.0x</span><span>2.0x</span><span>5.0x</span><span>10.0x</span>
          </div>
          <div class="cc-row" style="margin-top:6px;">
            <span class="cc-label">Thời lượng</span>
            <div class="duration-bar-wrap"><div class="duration-bar-fill" style="width:${barPct}%;"></div></div>
            <input type="number" id="inspSpeedDur" class="cc-num-box" min="0.2" max="600" step="0.1" value="${dur.toFixed(1)}" />
            <span style="font-size:10.5px;color:var(--text-muted);">s</span>
          </div>
        </div>
      `;

      const applySpeed = (nextSpeed) => {
        const s = Math.max(0.1, Math.min(10, Number(nextSpeed) || 1));
        clip.speed = Number(s.toFixed(2));
        if (!clip.sourceDuration) clip.sourceDuration = clip.duration;
        clip.duration = Math.max(0.2, Number((clip.sourceDuration / clip.speed).toFixed(2)));
        renderTimeline();
        renderInspector();
        renderPreview();
      };
      $('inspSpeed').addEventListener('input', (e) => applySpeed(e.target.value));
      $('inspSpeedNum').addEventListener('change', (e) => applySpeed(e.target.value));
      $('inspSpeedDur').addEventListener('change', (e) => {
        const targetDur = Math.max(0.2, Number(e.target.value) || clip.duration);
        if (!clip.sourceDuration) clip.sourceDuration = clip.duration;
        clip.duration = targetDur;
        clip.speed = Math.max(0.1, Math.min(10, Number((clip.sourceDuration / targetDur).toFixed(2))));
        renderTimeline();
        renderInspector();
        renderPreview();
      });
      $('btnResetSpeed').addEventListener('click', () => applySpeed(1));
      return;
    }

    // TAB 4: ĐIỀU CHỈNH CHUYÊN SÂU 15 THÔNG SỐ (image_f03ed1 & image_f03e77)
    if (!clip.adjust) clip.adjust = {};
    const adj = clip.adjust;
    const renderAdjSlider = (key, label, min, max, extraClass = '') => {
      const val = Number(adj[key]) || 0;
      return `
        <div class="cc-row">
          <span class="cc-label">${label}</span>
          <input type="range" class="cc-slider ${extraClass}" data-adj-range="${key}" min="${min}" max="${max}" value="${val}" />
          <input type="number" class="cc-num-box" data-adj-num="${key}" min="${min}" max="${max}" value="${val}" />
          
        </div>
      `;
    };

    bodyEl.innerHTML = `
      <div class="cc-section">
        <div class="cc-sec-head">
          <span class="cc-sec-title">Màu sắc</span>
          <button class="cc-icon-btn" id="btnResetAllAdj" title="Đặt lại toàn bộ Điều chỉnh"><em class="ic ic-reset"></em></button>
        </div>
        ${renderAdjSlider('temp', 'Nhiệt độ màu', -50, 50, 'grad-temp')}
        ${renderAdjSlider('tint', 'Tông màu', -50, 50, 'grad-tint')}
        ${renderAdjSlider('saturation', 'Độ bão hoà', -100, 100, 'grad-sat')}
      </div>

      <div class="cc-section">
        <div class="cc-sec-head"><span class="cc-sec-title">Độ sáng</span></div>
        ${renderAdjSlider('brightness', 'Độ sáng', -50, 50)}
        ${renderAdjSlider('exposure', 'Phơi sáng', -50, 50)}
        ${renderAdjSlider('contrast', 'Tương phản', -50, 50)}
        ${renderAdjSlider('highlights', 'Vùng sáng', -50, 50)}
        ${renderAdjSlider('shadows', 'Bóng', -50, 50)}
        ${renderAdjSlider('whites', 'Vùng sáng nhất', -50, 50)}
        ${renderAdjSlider('blacks', 'Vùng tối nhất', -50, 50)}
        ${renderAdjSlider('brilliance', 'Độ chói', -50, 50)}
      </div>

      <div class="cc-section">
        <div class="cc-sec-head"><span class="cc-sec-title">Hiệu ứng</span></div>
        ${renderAdjSlider('sharpen', 'Làm sắc nét', 0, 100)}
        ${renderAdjSlider('clarity', 'Độ rõ nét', 0, 100)}
        ${renderAdjSlider('grain', 'Hạt nhỏ', 0, 100)}
        ${renderAdjSlider('fade', 'Làm mờ', 0, 100)}
        ${renderAdjSlider('vignette', 'Viền mờ dần', -50, 50)}
      </div>
    `;

    // Kim phát nằm ngoài clip thì đưa về trong clip, nếu không kéo thanh nào cũng không thấy đổi
    const lookAt = () => {
      if (state.currentTime >= clip.start && state.currentTime < clip.start + clip.duration) return;
      state.currentTime = clip.start + Math.min(0.7, clip.duration / 2);
      updatePlayheadUI();
    };
    bodyEl.querySelectorAll('[data-adj-range]').forEach((inp) => {
      inp.addEventListener('pointerdown', () => pushHistory('Điều chỉnh màu'));
      inp.addEventListener('change', scheduleAutosave);
      inp.addEventListener('dblclick', () => { inp.value = 0; inp.dispatchEvent(new Event('input')); scheduleAutosave(); });
      inp.addEventListener('input', (e) => {
        const k = inp.dataset.adjRange;
        clip.adjust[k] = Number(e.target.value) || 0;
        const numBox = bodyEl.querySelector(`[data-adj-num="${k}"]`);
        if (numBox) numBox.value = clip.adjust[k];
        lookAt();
        renderPreview();
      });
    });
    bodyEl.querySelectorAll('[data-adj-num]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const k = inp.dataset.adjNum;
        pushHistory('Điều chỉnh màu');
        clip.adjust[k] = Math.max(Number(inp.min), Math.min(Number(inp.max), Number(e.target.value) || 0));
        inp.value = clip.adjust[k];
        const rng = bodyEl.querySelector(`[data-adj-range="${k}"]`);
        if (rng) rng.value = clip.adjust[k];
        lookAt();
        scheduleAutosave();
        renderPreview();
      });
    });
    DungUi.color(clip, bodyEl);
    if (isLook(clip)) showStrength(clip, bodyEl);
    $('btnResetAllAdj').addEventListener('click', () => {
      pushHistory('Đặt lại Điều chỉnh');
      clip.adjust = { brightness: 0, temp: 0, tint: 0, saturation: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, brilliance: 0, sharpen: 0, clarity: 0, grain: 0, fade: 0, vignette: 0 };
      renderInspector();
      renderPreview();
      showToast('Đã đặt lại toàn bộ thông số Điều chỉnh');
    });
  }

  // ===== TIMELINE RENDER & INTERACTION (CAPCUT STYLE + 60FPS SMOOTH) =====
  let _tlRefreshScheduled = false;
  function scheduleTimelineRefresh() {
    if (_tlRefreshScheduled) return;
    _tlRefreshScheduled = true;
    requestAnimationFrame(() => {
      _tlRefreshScheduled = false;
      renderTimeline();
    });
  }

  function snapT(val, exclude) {
    const skip = new Set([].concat(exclude));
    if (!state.magnet) return Math.max(0, val);
    const tol = Math.max(0.08, 10 / Math.max(20, state.pxPerSec));
    let best = Math.max(0, val);
    let minD = tol;
    const pts = [0, state.currentTime];
    if (state.inPoint != null) pts.push(state.inPoint);
    if (state.outPoint != null) pts.push(state.outPoint);
    (state.markers || []).forEach((mk) => pts.push(mk.time));
    for (const other of state.clips) {
      if (skip.has(other.id)) continue;
      pts.push(other.start, other.start + other.duration);
    }
    for (const p of pts) {
      const d = Math.abs(val - p);
      if (d < minD) {
        minD = d;
        best = p;
      }
    }
    return Math.max(0, best);
  }

  function computeFitTimelinePxPerSec() {
    const sc = $('timelineScroll');
    const viewW = Math.max(240, (sc ? sc.clientWidth : 800) - 24);
    const dur = Math.max(8, getTotalDuration() + 1);
    return Math.max(2, Math.min(160, viewW / dur));
  }

  // ===== CHUYỂN ĐỘNG NHẸ: chỉ dùng transform và độ mờ, tắt theo cài đặt của Windows, không chạy khi đang kéo =====
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const GLIDE = { duration: 170, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
  const ease = (el, from, opt) => (el && !calm.matches ? el.animate([from, {}], { ...GLIDE, ...opt }) : null);
  const flights = new Map();
  let shownPx = 0;
  // Tách, xóa, dồn, hoàn tác: clip trượt từ chỗ cũ sang chỗ mới thay vì nhảy
  function renderTimeline() {
    Lop.sync();
    if (held()) return;
    const box = $('tracksContainer');
    const still = calm.matches || state.isPlaying || shownPx !== state.pxPerSec || box.classList.contains('is-dragging-clip');
    const was = new Map();
    if (!still) box.querySelectorAll('[data-clip-id]').forEach((el) => was.set(el.dataset.clipId, parseFloat(el.style.left)));
    drawTimeline();
    shownPx = state.pxPerSec;
    const now = performance.now();
    for (const [id, f] of flights) if (still || now - f.at > GLIDE.duration) flights.delete(id);
    if (!was.size) return;
    const fresh = [];
    const els = [...box.querySelectorAll('[data-clip-id]')];
    els.forEach((el) => {
      const id = el.dataset.clipId;
      if (!was.has(id)) return fresh.push(id);
      const dx = was.get(id) - parseFloat(el.style.left);
      if (Math.abs(dx) > 1) flights.set(id, { at: now, from: { transform: `translateX(${dx}px)` } });
    });
    if (fresh.length <= 12) fresh.forEach((id) => flights.set(id, { at: now, from: { opacity: 0 } }));
    if (flights.size > 80) return flights.clear();
    // Một thao tác có thể vẽ lại vài lần: vẽ lại thì chạy tiếp đoạn đang dở
    els.forEach((el) => { const f = flights.get(el.dataset.clipId); if (f) { const a = ease(el, f.from); if (a) a.currentTime = now - f.at; } });
  }

  // Sóng cao thấp theo đúng âm lượng sẽ nghe thấy
  function paintWave(canvas, clip) {
    if (!canvas || !AudioTools) return;
    const m = state.mediaLibrary.find((x) => x.id === clip.mediaId);
    const wave = m ? AudioTools.getWave(m.id, m.filePath, getMediaSrc(m), scheduleTimelineRefresh) : null;
    const muted = (state.trackState[clip.track] || {}).muted || clip.audioBasicEnabled === false;
    const job = clip.audioBypass ? null : fxPeek(clip);
    const wet = job && job.url ? AudioTools.getWave(`fx:${job.path}`, job.path, job.url, () => repaintWave(clip)) : null;
    const lift = wet && wave && wave.peak ? wet.peak / wave.peak : 1;
    const gain = lift * (muted ? 0 : Number(clip.volumeDb) <= -59.5 ? 0 : (clip.volume ?? 100) / 100);
    AudioTools.drawClipWave(canvas, wet || wave, wet ? { ...clip, trimStart: 0 } : clip, clip.duration * state.pxPerSec, (t) => gain * Playback.fadeGain(clip, t) * Dung.volGain(clip, t) * (clip.duck ? Core.duckGain(clip.duck, clip.start + t) : 1),
      clip.type === 'audio' ? '#6fb4ee' : 'rgba(130, 245, 250, 0.72)');
  }
  // Bấm vào đâu trên hàng tính năng cũng bật tắt được, không cần trúng đúng công tắc nhỏ
  document.addEventListener('click', (e) => {
    const row = e.target.closest && e.target.closest('.cc-feature-row');
    if (!row || e.target.closest('label, button, select, input')) return;
    const box = row.querySelector('.cc-switch input');
    if (box && !box.disabled) box.click();
  });
  function repaintWave(clip) {
    const el = $('tracksContainer').querySelector(`[data-clip-id="${CSS.escape(clip.id)}"]`);
    if (el) paintWave(el.querySelector('.tl-wave-canvas, .tl-v-wave'), clip);
  }

  function drawTimeline() {
    ensureLite();
    if (connectBridgeCtrl) connectBridgeCtrl.scheduleStatePublish();
    window.FrameLabAiPanel.paintVersions();
    if (state.timelineFitMode) {
      state.pxPerSec = computeFitTimelinePxPerSec();
    }
    const total = state.timelineFitMode ? Math.max(8, getTotalDuration() + 1) : Math.max(12, getTotalDuration() + 4);
    const scEl = $('timelineScroll');
    const widthPx = state.timelineFitMode
      ? Math.max(scEl.clientWidth, Math.floor(total * state.pxPerSec))
      : Math.max(scEl.clientWidth, Math.ceil(total * state.pxPerSec));
    $('timelineCanvas').style.width = `${widthPx}px`;

    const ruler = $('timeRuler');
    ruler.innerHTML = '';
    const stepSec = state.pxPerSec >= 80 ? 1 : state.pxPerSec >= 40 ? 3 : state.pxPerSec >= 18 ? 5 : state.pxPerSec >= 8 ? 15 : 30;
    for (let s = 0; s <= total; s += stepSec) {
      const tick = document.createElement('div');
      tick.className = 'ruler-tick';
      tick.style.left = `${s * state.pxPerSec}px`;
      tick.textContent = formatMmSs(s);
      ruler.appendChild(tick);
    }
    if (state.inPoint != null && state.outPoint != null && state.outPoint > state.inPoint) {
      const rg = document.createElement('div');
      rg.className = 'tl-inout-range';
      rg.style.left = `${state.inPoint * state.pxPerSec}px`;
      rg.style.width = `${Math.max(4, (state.outPoint - state.inPoint) * state.pxPerSec)}px`;
      ruler.appendChild(rg);
    }
    (state.markers || []).forEach((mk) => {
      const pin = document.createElement('div');
      pin.className = 'tl-beat-marker';
      pin.style.left = `${mk.time * state.pxPerSec}px`;
      pin.title = mk.label || `Nhịp ${formatMmSs(mk.time)}`;
      ruler.appendChild(pin);
    });
    if ($('btnClearInOut')) $('btnClearInOut').style.display = (state.inPoint != null || state.outPoint != null) ? 'inline-flex' : 'none';

    const { tTracks, fTracks, vTracks, aTracks, maxT, maxV, maxA } = getActiveTracks();
    const allTracks = [...tTracks, ...fTracks, ...vTracks, ...aTracks];
    const headersEl = document.querySelector('.track-headers');
    const tracksEl = $('tracksContainer');

    if (headersEl) {
      const eyeSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
      const muteSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
      const makeHeaderRow = (tr) => {
        const fam = getTrackFamily(tr);
        const ts = ensureTrackState(tr);
        const isBase = tr === 'T1' || tr === 'V1' || tr === 'A1';
        const eyeId = tr === 'T1' ? 'id="btnTrackEyeT1"' : (tr === 'V1' ? 'id="btnTrackEyeV1"' : '');
        const muteId = tr === 'V1' ? 'id="btnTrackMuteV1"' : (tr === 'A1' ? 'id="btnTrackMuteA1"' : '');
        const tag = isBase ? '' : `<span class="track-layer-tag">${fam === 'F' ? `✦${getTrackIndex(tr)}` : tr}</span>`;
        const eyeBtn = fam !== 'A' ? `<button class="th-icon-btn ${ts.hidden ? 'muted' : ''}" ${eyeId} data-track-eye="${tr}" title="Ẩn hoặc hiện lớp ${tr}">${eyeSvg}</button>` : '';
        const muteBtn = fam !== 'T' && fam !== 'F' ? `<button class="th-icon-btn ${ts.muted ? 'muted' : ''}" ${muteId} data-track-mute="${tr}" title="Tắt hoặc bật tiếng lớp ${tr}">${muteSvg}</button>` : '';
        const soloBtn = `<button class="th-icon-btn th-solo ${ts.solo ? 'on' : ''}" data-track-solo="${tr}" title="${fam === 'A' ? 'Nghe' : 'Xem'} riêng lớp ${tr}">S</button>`;
        const coverBtn = tr === 'V1' ? `<button class="tl-cover-btn" id="btnTrackCover" title="Thiết kế ảnh bìa"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg><span>Ảnh bìa</span></button>` : '';
        return `<div class="track-header-row track-row-${tr.toLowerCase()}" data-track-family="${fam}" title="Lớp ${tr}"><div class="th-icons">${tag}${eyeBtn}${muteBtn}${soloBtn}</div>${coverBtn}</div>`;
      };
      headersEl.innerHTML =
        `<div class="track-header-spacer"></div>` +
        tTracks.map(makeHeaderRow).join('') +
        fTracks.map(makeHeaderRow).join('') +
        `<div class="track-header-spacer"></div>` +
        vTracks.map(makeHeaderRow).join('') +
        aTracks.map(makeHeaderRow).join('') +
        `<div class="track-header-spacer"></div>`;

      headersEl.querySelectorAll('[data-track-eye]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tr = btn.dataset.trackEye;
          const ts = ensureTrackState(tr);
          ts.hidden = !ts.hidden;
          renderTimeline();
          renderPreview();
          showToast(ts.hidden ? `Đã ẩn lớp ${tr}` : `Đã hiện lớp ${tr}`);
        });
      });
      headersEl.querySelectorAll('[data-track-mute]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tr = btn.dataset.trackMute;
          const ts = ensureTrackState(tr);
          ts.muted = !ts.muted;
          renderTimeline();
          syncPlaybackMedia(state.isPlaying);
          showToast(ts.muted ? `Đã tắt tiếng lớp ${tr}` : `Đã bật tiếng lớp ${tr}`);
        });
      });
      headersEl.querySelectorAll('[data-track-solo]').forEach((btn) => btn.addEventListener('click', () => {
        const ts = ensureTrackState(btn.dataset.trackSolo);
        ts.solo = !ts.solo;
        renderTimeline(); renderPreview(); DungUi.paintMix();
        if (state.isPlaying) syncPlaybackMedia(true);
      }));
      $('btnTrackCover')?.addEventListener('click', openCoverDesigner);
    }

    tracksEl.innerHTML =
      `<div class="track-new-zone" data-new-track="T${maxT + 1}" data-track-family="T">+ Thêm lớp chữ T${maxT + 1}</div>` +
      tTracks.map((tr) => `<div class="track-lane" data-track="${tr}" data-track-family="T"></div>`).join('') +
      fTracks.map((tr) => `<div class="track-lane" data-track="${tr}" data-track-family="F"></div>`).join('') +
      `<div class="track-new-zone" data-new-track="V${maxV + 1}" data-track-family="V">+ Thêm lớp video V${maxV + 1}</div>` +
      vTracks.map((tr) => `<div class="track-lane" data-track="${tr}" data-track-family="V"></div>`).join('') +
      aTracks.map((tr) => `<div class="track-lane" data-track="${tr}" data-track-family="A"></div>`).join('') +
      `<div class="track-new-zone" data-new-track="A${maxA + 1}" data-track-family="A">+ Thêm lớp âm thanh A${maxA + 1}</div>`;

    const bindDropZone = (zone, targetTrack) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        zone.classList.add('drag-target');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('drag-target'));
      zone.addEventListener('drop', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('drag-target');
        const rect = zone.getBoundingClientRect();
        const dropSec = Math.max(0, (e.clientX - rect.left) / (state.pxPerSec || 60));
        if (_dragLook) {
          const look = _dragLook;
          _dragLook = null;
          return dropLook(look, dropSec, targetTrack);
        }
        if (_dragLibraryId) {
          const libId = _dragLibraryId;
          _dragLibraryId = null;
          await addLibraryItem(libId, dropSec, targetTrack);
          return;
        }
        const mid = extractInternalMediaId(e);
        const group = activeInternalDragIds;
        activeInternalDragMediaId = null;
        activeInternalDragIds = [];
        if (mid) {
          addManyMedia(group.length > 1 ? group : [mid], dropSec, targetTrack);
          return;
        }
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          await importDroppedFiles(e.dataTransfer.files, true, dropSec, targetTrack);
        }
      });
    };

    tracksEl.querySelectorAll('.track-new-zone').forEach((z) => bindDropZone(z, z.dataset.newTrack));
    const selectedSet = new Set(getSelectedClips().map((c) => c.id));
    const waveJobs = [];
    const lanes = tracksEl.querySelectorAll('.track-lane');
    lanes.forEach((lane) => {
      lane.innerHTML = '';
      const trackName = lane.dataset.track;
      bindDropZone(lane, trackName);
      const trMeta = ensureTrackState(trackName);
      lane.classList.toggle('track-hidden', Boolean(trMeta.hidden || trackLive(trackName).hidden));

      state.clips.filter((c) => c.track === trackName).forEach((clip) => {
        const el = document.createElement('div');
        const clipW = Math.max(28, Math.round(clip.duration * state.pxPerSec));
        el.className = `tl-clip ${clip.type} ${selectedSet.has(clip.id) ? 'selected' : ''} ${clip.disabled ? 'disabled-clip' : ''} ${lostMedia.has(clip.mediaId) ? 'lost' : ''}`;
        if (lostMedia.has(clip.mediaId)) el.title = 'Không tìm thấy tệp. Chuột phải › Thay thế clip';
        el.dataset.clipId = clip.id;
        el.style.left = `${clip.start * state.pxPerSec}px`;
        el.style.width = `${clipW}px`;

        const prefix = `${clip.reverse ? '↺ ' : ''}${clip.disabled ? '[Tắt] ' : ''}`;
        if (clip.type === 'text') {
          const label = clip.text || clip.name || 'Văn bản mặc định';
          el.innerHTML = `
            <div class="clip-handle left"></div>
            <span class="tl-text-pill">${prefix}${escapeHtml(label)}</span>
            ${clipW >= 90 && textFxName(clip) ? `<span class="tl-fx">✦ ${escapeHtml(textFxName(clip))}</span>` : ''}
            <div class="clip-handle right"></div>
          `;
        } else if (clip.type === 'video' || clip.type === 'image') {
          const mediaItem = state.mediaLibrary.find((m) => m.id === clip.mediaId);
          const mediaEl = state.mediaElements.get(clip.mediaId);
          const srcUrl = getMediaSrc(mediaItem);
          const frames = Pro.getThumbnailStrip(clip.mediaId, mediaItem ? { ...mediaItem, url: srcUrl } : null, mediaEl, () => scheduleTimelineRefresh());
          let stripHtml = '';
          if (frames && frames.length === 1) {
            stripHtml = `<div class="tl-v-strip-bg" style="background-image:url(&quot;${escapeHtml(frames[0])}&quot;);"></div>`;
          } else if (frames && frames.length > 1) {
            const tileCount = Math.max(2, Math.ceil(clipW / 66));
            const tiles = [];
            for (let i = 0; i < tileCount; i++) {
              const srcUrl = frames[Math.floor((i / tileCount) * frames.length) % frames.length];
              tiles.push(`<img class="tl-v-frame" src="${srcUrl}" alt="" draggable="false" />`);
            }
            stripHtml = tiles.join('');
          }
          el.innerHTML = `
            <div class="clip-handle left"></div>
            <div class="tl-v-head">
              <span class="tl-v-name">${prefix}${escapeHtml(clip.name)}</span>
              <span class="tl-v-dur">${formatTimecode(clip.duration, state.project.fps)}</span>
            </div>
            <div class="tl-v-strip">${stripHtml}</div>
            ${clip.type === 'video' && (!mediaItem || mediaItem.hasAudio !== false) ? '<canvas class="tl-v-wave"></canvas>' : ''}
            <div class="clip-handle right"></div>
          `;
          if (clip.type === 'video' && AudioTools && (!mediaItem || mediaItem.hasAudio !== false)) {
            const vWave = el.querySelector('.tl-v-wave');
            waveJobs.push([vWave, clip]);
          }
        } else if (clip.type === 'audio') {
          el.innerHTML = `
            <div class="clip-handle left"></div>
            <div class="tl-a-head">
              <span class="tl-a-name">${prefix}${escapeHtml(clip.name)}</span>
            </div>
            <canvas class="tl-wave-canvas"></canvas>
            <div class="clip-handle right"></div>
          `;
          const waveCanvas = el.querySelector('.tl-wave-canvas');
          waveJobs.push([waveCanvas, clip]);
        } else if (isLook(clip)) {
          el.classList.add(`look-${lookKind(clip)}`);
          el.innerHTML = `<div class="clip-handle left"></div><span class="tl-look">✦ ${prefix}${escapeHtml(lookName(clip))}</span><div class="clip-handle right"></div>`;
        } else {
          el.innerHTML = `
            <div class="clip-handle left"></div>
            <span class="tl-clip-label">${prefix}${escapeHtml(clip.name)}</span>
            <div class="clip-handle right"></div>
          `;
        }

        if (has(clip.transition) && getTrackFamily(clip.track) === 'V') {
          // Dải chuyển tiếp nằm ngay chỗ nối, rộng theo thời gian thật
          const secs = joinSec(clip);
          const w = Math.max(24, secs * state.pxPerSec);
          const mark = document.createElement('div');
          mark.className = `tl-join ${selectedSet.has(clip.id) ? 'on' : ''}`;
          mark.style.left = `${clip.start * state.pxPerSec - (clip.start > 0 ? w / 2 : 0)}px`;
          mark.style.width = `${w}px`;
          mark.innerHTML = `<b><svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M0 1l6 5-6 5zM12 1L6 6l6 5z"/></svg>${clipW >= 130 ? `<span>${escapeHtml(transName(clip.transition))}</span>` : ''}</b>`;
          mark.title = `${transName(clip.transition)} · ${secs.toFixed(1).replace('.', ',')}s`;
          mark.addEventListener('pointerdown', (ev) => {
            ev.stopPropagation();
            setSelection([clip.id]);
            renderTimeline();
            renderInspector();
            setActiveTab('transitions');
            const on = $('mediaBody').querySelector('.preset-card-rich.active');
            if (on) on.scrollIntoView({ block: 'center' });
          });
          lane.appendChild(mark);
        }
        if (['effect', 'filter'].some((k) => has(clip[LOOKS[k][0]])) && !isLook(clip)) {
          const head = el.querySelector('.tl-v-head');
          if (head) head.insertAdjacentHTML('afterbegin', `<span class="tl-fx" title="${escapeHtml(['effect', 'filter'].filter((k) => has(clip[LOOKS[k][0]])).map((k) => nameOfLook(k, clip[LOOKS[k][0]])).join(' · '))}">✦</span>`);
        }
        if (Array.isArray(clip.keyframes) && clip.keyframes.length > 0) {
          clip.keyframes.forEach((kf) => {
            const dot = document.createElement('span');
            dot.className = 'tl-kf-dot';
            dot.style.left = `${Math.max(4, Math.min(clipW - 4, kf.t * state.pxPerSec))}px`;
            dot.title = `Keyframe ${formatMmSs(clip.start + kf.t)}`;
            dot.addEventListener('pointerdown', (ev) => {
              ev.stopPropagation();
              state.selectedClipId = clip.id;
              state.currentTime = clip.start + kf.t;
              updatePlayheadUI(); renderInspector(); renderPreview();
            });
            el.appendChild(dot);
          });
        }
        DungUi.line(el, clip, clipW, selectedSet.has(clip.id));
        el.addEventListener('pointerdown', (e) => { if (e.button === 0) startClipDrag(e, clip, el); });
        el.addEventListener('contextmenu', (e) => openClipContextMenu(e, clip));
        lane.appendChild(el);
      });
    });
    waveJobs.forEach(([cv, clip]) => paintWave(cv, clip));

    $('tlEmptyHint').style.display = state.clips.length === 0 ? 'flex' : 'none';
    updatePlayheadUI();
  }

  function startClipDrag(e, clip, clipEl) {
    e.stopPropagation();
    state.lastFocusZone = 'timeline';
    state.selectedMediaId = null;
    if (state.previewMediaId) exitSourcePreview();
    const before = getSelectedClips().map((c) => c.id);
    if (e.ctrlKey || e.shiftKey || e.metaKey) {
      setSelection(before.includes(clip.id) ? before.filter((id) => id !== clip.id) : [...before, clip.id]);
      paintSelection();
      renderInspector();
      return;
    }
    const onHandle = e.target.classList.contains('clip-handle');
    const inGroup = !onHandle && before.length > 1 && before.includes(clip.id);
    if (inGroup) state.selectedClipId = clip.id;
    else setSelection([clip.id]);
    if (inGroup || before.length !== 1 || before[0] !== clip.id) {
      paintSelection();
      renderInspector();
    }
    // Kéo một clip trong nhóm thì cả nhóm đi theo, giữ nguyên khoảng cách
    const group = inGroup ? getSelectedClips().map((c) => ({ c, start: c.start, el: $('tracksContainer').querySelector(`[data-clip-id="${CSS.escape(c.id)}"]`) })) : [];
    const groupMin = group.reduce((m, g) => Math.min(m, g.start), Infinity);

    const isLeft = e.target.classList.contains('left');
    const isRight = e.target.classList.contains('right');
    const startX = e.clientX;
    const startY = e.clientY;
    const origStart = clip.start;
    const origDur = clip.duration;
    const origTrim = clip.trimStart || 0;
    const origKeys = JSON.parse(JSON.stringify({ duration: clip.duration, ...(clip.keys ? { keys: clip.keys } : {}), ...(clip.keyframes ? { keyframes: clip.keyframes } : {}) }));
    let moved = false;
    let historyPushed = false;
    let dragRaf = null;
    const tracksContainer = $('tracksContainer');
    const lifting = !isLeft && !isRight;
    const moving = inGroup ? group.map((g) => g.c) : [clip];
    const lifted = inGroup ? group.map((g) => g.el).filter(Boolean) : [clipEl];
    const fam = getTrackFamily(clip.track);
    const oneFamily = moving.every((c) => getTrackFamily(c.track) === fam);
    const sc = $('timelineScroll');
    const from = { x: sc.scrollLeft, y: sc.scrollTop };
    const lanes = [...tracksContainer.querySelectorAll(`.track-lane[data-track-family="${fam}"]`)].map((el) => ({ el, n: getTrackIndex(el.dataset.track), top: el.offsetTop, bottom: el.offsetTop + el.offsetHeight }));
    const home = lanes.find((l) => l.el.dataset.track === clip.track);
    const line = document.createElement('div');
    line.className = 'layer-line';
    line.textContent = 'Lớp mới';
    let plan = null;
    let last = null;
    let rollRaf = 0;
    if (lifting) tracksContainer.classList.add('is-dragging-clip');

    // Lớp mà clip đang nhắm tới, tính theo giữa clip chứ không bắt chuột phải nằm đúng dòng
    const aimLayer = (dy) => {
      const cur = getTrackIndex(clip.track);
      let want = cur;
      let dir = 1;
      if (home && oneFamily && Math.abs(dy) > 12) {
        const y = (home.top + home.bottom) / 2 + dy;
        const high = lanes[0];
        const low = lanes[lanes.length - 1];
        const beyond = Math.max(...lanes.map((l) => l.n)) + 1;
        if (y < high.top) want = fam === 'A' ? 1 : beyond;
        else if (y > low.bottom) want = fam === 'A' ? beyond : 1;
        else want = lanes.reduce((a, b) => (Math.abs((a.top + a.bottom) / 2 - y) <= Math.abs((b.top + b.bottom) / 2 - y) ? a : b)).n;
        dir = want < cur ? -1 : 1;
      }
      const lowest = Math.min(...moving.map((c) => getTrackIndex(c.track)));
      plan = oneFamily ? planLayer(moving, want - (cur - lowest), dir) : null;
      lanes.forEach((l) => l.el.classList.toggle('drag-target', Boolean(plan && !plan.insert && l.n === plan.at + cur - lowest && l.n !== cur)));
      const fresh = plan && (plan.insert || plan.at > Math.max(...lanes.map((l) => l.n)));
      if (!fresh) return line.remove();
      const under = lanes.find((l) => l.n === plan.at - 1);
      const base = lanes.find((l) => l.n === 1);
      const y = fam === 'A' ? (under ? under.bottom + 3 : base.top - 3) : (under ? under.top - 3 : base.bottom + 3);
      line.style.top = `${y}px`;
      line.style.left = `${sc.scrollLeft}px`;
      line.style.width = `${sc.clientWidth}px`;
      tracksContainer.appendChild(line);
    };
    // Kéo sát mép thì timeline tự cuộn
    const roll = () => {
      rollRaf = 0;
      if (!last) return;
      const b = sc.getBoundingClientRect();
      const push = (v, a, z) => (v < a + 26 ? -9 : v > z - 26 ? 9 : 0);
      const [px, py] = [push(last.clientX, b.left, b.right), lifting ? push(last.clientY, b.top + 24, b.bottom) : 0];
      const was = [sc.scrollLeft, sc.scrollTop];
      sc.scrollLeft += px;
      sc.scrollTop += py;
      if (sc.scrollLeft !== was[0] || sc.scrollTop !== was[1]) onMove(last);
    };

    const onMove = (ev) => {
      last = ev;
      const dxSec = (ev.clientX - startX + sc.scrollLeft - from.x) / state.pxPerSec;
      const dyPx = ev.clientY - startY + sc.scrollTop - from.y;
      if (Math.abs(dxSec) > 0.015 || (!isLeft && !isRight && Math.abs(dyPx) > 12)) moved = true;
      if (!moved) return;
      if (!historyPushed) { historyPushed = true; pushHistory(isLeft || isRight ? 'Co giãn clip' : 'Di chuyển clip'); }

      if (isRight) {
        const rawEnd = origStart + Math.max(0.3, origDur + dxSec);
        const snappedEnd = snapT(rawEnd, clip.id);
        clip.duration = Math.max(0.3, snappedEnd - clip.start);
      } else if (isLeft) {
        const rawStart = Math.max(0, Math.min(origStart + origDur - 0.3, origStart + dxSec));
        const snappedStart = snapT(rawStart, clip.id);
        const delta = Math.min(origDur - 0.3, snappedStart - origStart);
        clip.start = Math.max(0, origStart + delta);
        clip.duration = Math.max(0.3, origDur - delta);
        clip.trimStart = Math.max(0, origTrim + delta);
        if (delta > 0) Object.assign(clip, Dung.sliceKeys(origKeys, delta, origDur));
        else Object.assign(clip, JSON.parse(JSON.stringify({ ...(origKeys.keys ? { keys: origKeys.keys } : {}), ...(origKeys.keyframes ? { keyframes: origKeys.keyframes } : {}) })));
      } else if (inGroup) {
        const wanted = snapT(Math.max(0, origStart + dxSec), group.map((g) => g.c.id));
        const delta = Math.max(-groupMin, wanted - origStart);
        group.forEach((g) => {
          g.c.start = Math.max(0, g.start + delta);
          if (g.el) g.el.style.left = `${g.c.start * state.pxPerSec}px`;
        });
      } else {
        clip.start = snapT(Math.max(0, origStart + dxSec), clip.id);
      }
      if (lifting) {
        lifted.forEach((el) => { el.classList.add('lifted'); el.style.transform = oneFamily ? `translateY(${dyPx}px)` : ''; });
        aimLayer(dyPx);
      }
      if (!rollRaf) rollRaf = requestAnimationFrame(roll);

      if (clipEl) {
        clipEl.style.left = `${clip.start * state.pxPerSec}px`;
        clipEl.style.width = `${Math.max(28, Math.round(clip.duration * state.pxPerSec))}px`;
        const durEl = clipEl.querySelector('.tl-v-dur');
        if (durEl) durEl.textContent = formatTimecode(clip.duration, state.project.fps);
      }
      if (!dragRaf) {
        dragRaf = requestAnimationFrame(() => {
          dragRaf = null;
          renderPreview();
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (tracksContainer) tracksContainer.classList.remove('is-dragging-clip');
      if (dragRaf) cancelAnimationFrame(dragRaf);
      cancelAnimationFrame(rollRaf);
      last = null;
      line.remove();
      if (moved) {
        const tops = new Map(lifted.map((el) => [el.dataset.clipId, el.getBoundingClientRect().top]));
        if (lifting && plan) {
          // Chỉ chạm mép clip bên cạnh thì áp sát lại, không tách lớp
          if (!inGroup && plan.at !== getTrackIndex(clip.track)) {
            const near = state.clips.filter((c) => c !== clip && c.track === clip.track);
            const stay = Math.abs(tops.get(clip.id) - home.el.getBoundingClientRect().top) < 14;
            const hit = stay ? near.filter((c) => overlapsAny([c], clip)) : [];
            if (hit.length === 1) {
              const at = clip.start < hit[0].start ? hit[0].start - clip.duration : hit[0].start + hit[0].duration;
              if (Math.abs(at - clip.start) <= Math.min(0.5, clip.duration * 0.3) && at >= 0 && !overlapsAny(near, { start: at, duration: clip.duration })) {
                clip.start = at;
                plan = planLayer(moving, getTrackIndex(clip.track));
              }
            }
          }
          seatClips(moving, plan);
        }
        renderTimeline();
        tops.forEach((top, id) => {
          const el = lifting && tracksContainer.querySelector(`[data-clip-id="${CSS.escape(id)}"]`);
          if (el) ease(el, { transform: `translateY(${top - el.getBoundingClientRect().top}px)` });
        });
        renderPreview();
        scheduleAutosave();
      } else if (inGroup) {
        setSelection([clip.id]);
        paintSelection();
        renderInspector();
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  // Chỉ ghi vào giao diện khi chữ thật sự đổi, tránh dựng lại mỗi khung hình
  function paintTimecode(cur, total) {
    const box = $('timecodeDisplay');
    if (!box.querySelector('.tc-tot')) box.innerHTML = '<span class="tc-cur"></span><span class="tc-rest"> / <span class="tc-tot"></span></span>';
    const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    put(box.querySelector('.tc-cur'), formatTimecode(cur, state.project.fps));
    put(box.querySelector('.tc-tot'), formatTimecode(total, state.project.fps));
    if (!document.fullscreenElement) return;
    put($('fsCur'), formatTimecode(cur, state.project.fps));
    put($('fsTot'), formatTimecode(total, state.project.fps));
    const pct = total > 0 ? Math.min(100, (cur / total) * 100) : 0;
    if (!$('fsSeek').matches(':active')) $('fsSeek').value = pct * 10;
    $('fsSeek').style.setProperty('--at', `${pct}%`);
  }

  // Thanh điều khiển khi xem toàn màn hình, tự ẩn khi chuột đứng yên lúc đang phát
  function initFullscreenBar() {
    const stage = $('playerStage');
    const icon = new MutationObserver(() => { $('fsIcon').innerHTML = $('playIcon').innerHTML; });
    icon.observe($('playIcon'), { childList: true });
    let idle = null;
    const wake = () => {
      stage.classList.remove('fs-idle');
      clearTimeout(idle);
      idle = setTimeout(() => { if (state.isPlaying) stage.classList.add('fs-idle'); }, 2200);
    };
    stage.addEventListener('pointermove', wake);
    document.addEventListener('fullscreenchange', () => {
      $('fsIcon').innerHTML = $('playIcon').innerHTML;
      wake();
      updatePlayheadUI();
      renderPreview();
    });
    $('fsPlay').addEventListener('click', () => { togglePlay(); wake(); });
    $('fsExit').addEventListener('click', () => document.exitFullscreen());
    let resume = false;
    $('fsSeek').addEventListener('input', (e) => {
      if (state.isPlaying) { resume = true; togglePlay(); }
      state.currentTime = (Number(e.target.value) / 1000) * getTotalDuration();
      updatePlayheadUI();
      renderPreview();
    });
    $('fsSeek').addEventListener('change', () => { if (resume) togglePlay(); resume = false; $('fsSeek').blur(); });
  }

  function updatePlayheadUI() {
    const x = state.currentTime * state.pxPerSec;
    $('playhead').style.transform = `translate3d(${x}px,0,0)`;
    paintTimecode(state.currentTime, getTotalDuration());
    if (state.isPlaying) {
      const sc = $('timelineScroll');
      if (sc && (x > sc.scrollLeft + sc.clientWidth - 48 || x < sc.scrollLeft)) {
        sc.scrollLeft = Math.max(0, x - 48);
      }
    }
  }

  // ===== PREVIEW CANVAS ENGINE =====
  // Ảnh hỏng hoặc đã mất thì bỏ qua, không để cả khung xem trước dừng vẽ
  function drawFrame(target, el, ...box) {
    if (el instanceof HTMLImageElement && !el.naturalWidth) return;
    target.imageSmoothingQuality = state.isPlaying ? 'low' : 'high';
    target.drawImage(el, ...box);
  }

  // ===== CHỐNG RUNG =====
  // Số đo chuyển động theo tệp và khoảng đã đo; clip chỉ giữ lựa chọn và khoảng đo nên tách clip vẫn liền mạch
  const stabStore = new Map();
  const stabKey = (o, clip) => `${clip.filePath}|${o.from}|${o.to}`;
  function stabRange(clip) {
    const from = Math.max(0, Number(clip.trimStart) || 0);
    const ramp = MotionFx && clip.speedRamp && clip.speedRamp !== 'none';
    const to = from + (ramp ? MotionFx.mapSpeedRampTime(clip.speedRamp, clip.duration, clip.duration) : clip.duration * (Number(clip.speed) || 1));
    const o = Stab.optionsOf(clip);
    if (o.from <= from + 0.01 && o.to >= to - 0.1) return o;
    const media = state.mediaLibrary.find((m) => m.id === clip.mediaId);
    const end = Number(media && media.duration) || to;
    // Đo dư hai đầu để kéo dài clip một chút không phải đo lại
    clip.stab = { mode: o.mode, crop: o.crop, from: Number(Math.max(0, from - 2).toFixed(2)), to: Number(Math.max(to, Math.min(end, to + 2)).toFixed(2)) };
    return clip.stab;
  }
  function stabJob(clip) {
    if (!Stab.isOn(clip) || !window.framelabAPI || !window.framelabAPI.stab) return null;
    const o = stabRange(clip);
    const key = stabKey(o, clip);
    let job = stabStore.get(key);
    if (!job) {
      job = { percent: 0 };
      stabStore.set(key, job);
      window.framelabAPI.stab.analyze({ key, filePath: clip.filePath, from: o.from, to: o.to }).then((r) => {
        if (r.ok) job.data = r.data; else job.error = r.error;
        if (!r.ok && r.error === 'Đã hủy') stabStore.delete(key);
        else if (!r.ok) showToast(`Chưa ổn định được hình ảnh: ${r.error}`);
        showStab();
        renderPreview();
      });
    }
    return job;
  }
  if (window.framelabAPI && window.framelabAPI.stab) window.framelabAPI.stab.onProgress((d) => { const job = stabStore.get(d.key); if (job) { job.percent = d.percent; showStab(); } });
  function showStab() {
    const box = $('stabInfo');
    const clip = getSelectedClip();
    if (!box || !clip) return;
    const job = stabJob(clip);
    box.textContent = !job ? '' : job.error ? 'Không đo được' : job.data ? `Phóng ${Math.round(Stab.plan(job.data, Stab.optionsOf(clip)).zoom * 100)}%` : `Đang đo ${job.percent}%`;
  }
  // Chụp khung đang hiện kèm đúng mốc của nó. Lúc phát, hình có thể sang khung mới ngay giữa lúc vẽ, nên mốc trước và sau phải trùng nhau
  function grabFrame(el, w, h) {
    const mark = () => { const f = new VideoFrame(el); const sec = f.timestamp / 1e6; f.close(); return sec; };
    try {
      const k = Math.min(1, Math.max(w, h) / Math.max(el.videoWidth, el.videoHeight));
      const pad = getScratchCanvas(33, Math.max(2, Math.round(el.videoWidth * k)), Math.max(2, Math.round(el.videoHeight * k)));
      const c = pad.getContext('2d');
      let sec = mark();
      for (let i = 0; i < 4; i++) {
        c.clearRect(0, 0, pad.width, pad.height);
        c.drawImage(el, 0, 0, pad.width, pad.height);
        const after = mark();
        if (after === sec) break;
        sec = after;
      }
      if (Math.abs(sec - el.currentTime) < 0.5) return { img: pad, sec };
    } catch (_) {}
    return { img: el, sec: el.currentTime };
  }
  // Vẽ khung của clip vào ô x, y, w, h; clip chống rung thì dịch, xoay, phóng đúng lượng bù của khung đang hiện
  function drawClipFrame(target, clip, el, x, y, w, h) {
    const job = el instanceof HTMLVideoElement ? stabJob(clip) : null;
    if (!job || !job.data) return drawFrame(target, el, x, y, w, h);
    const { img, sec: shown } = el.paused ? { img: el, sec: el.currentTime } : grabFrame(el, w, h);
    const pic = picPeek(clip);
    const swapped = pic && pic.url && el.src === new URL(pic.url, location.href).href;
    const sec = shown + (swapped ? pic.from : 0);
    target.save();
    target.beginPath();
    target.rect(x, y, w, h);
    target.clip();
    target.translate(x + w / 2, y + h / 2);
    Stab.applyTo(target, (swapped && pic.rate ? Stab.atSmooth : Stab.at)(Stab.plan(job.data, Stab.optionsOf(clip)), sec), w, h);
    drawFrame(target, img, -w / 2, -h / 2, w, h);
    target.restore();
  }

  function applyCanvasAspectRatio() {
    const canvas = $('previewCanvas');
    const [w, h] = Ratios.previewSize(state.project.ratio);
    canvas.width = w;
    canvas.height = h;
  }

  function cssFilterForClip(clip) {
    const parts = [Adjust.css(clip)].filter(Boolean);
    if (clip.filterPreset && clip.filterPreset !== 'none') {
      const f = Catalog.COLOR_FILTERS.find((x) => x.id === clip.filterPreset);
      if (f && f.css) parts.push(f.css);
    }
    if (clip.effect && clip.effect !== 'none') {
      const ef = Catalog.VIDEO_EFFECTS.find((x) => x.id === clip.effect);
      if (ef && ef.css) parts.push(ef.css);
    }
    return parts.join(' ');
  }

  // Dựng từng clip motion graphics đúng cỡ khung xuất; khung đứng yên chỉ vẽ một lần, clip không đổi thì dùng lại
  // Dựng lớp phủ và mặt nạ chuyển tiếp mà dự án dùng tới; tệp đã dựng được giữ lại cho lần sau
  async function renderFxAssets(job, onProgress, aborted) {
    const { width: W, height: H, fps } = job;
    const todo = new Map();
    const usable = (l) => (l || []).filter((c) => c.filePath && !c.disabled);
    const line = usable(job.videoClips);
    job.fxFiles = {};
    for (const c of [...line, ...usable(job.overlayClips), ...(job.adjustmentClips || [])]) {
      const gr = Adjust.grainOf(c);
      [...FxPack.loopsOf(c.effect), ...(gr ? [FxPack.grainLoop(gr)] : [])].forEach((l) => {
        const n = Math.max(1, Math.round(l.secs * fps));
        todo.set(l.key, { n, set: (f) => { job.fxFiles[l.key] = f; }, draw: (x, k) => l.draw(x, W, H, (k * l.secs) / n) });
      });
    }
    const joins = [];
    FxPack.planTransitions(line, fps).forEach((n, i) => {
      const tr = n && FxPack.transitionFx(line[i].transition);
      if (!tr) return;
      if (tr.gl) { joins.push([i, n, tr.gl]); return; }
      const key = `tr:${line[i].transition}:${n}`;
      const files = job.fxFiles[key] || (job.fxFiles[key] = {});
      for (const part of ['mask', 'over']) if (tr[part]) todo.set(`${key}:${part}`, { n, set: (f) => { files[part] = f; }, draw: (x, k) => tr[part](x, W, H, k / n) });
    });
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    let done = 0;
    for (const [key, item] of todo) {
      onProgress(done++, todo.size, 'hiệu ứng');
      const begun = await api.motionBegin({ key: JSON.stringify(['fx', FxPack.RENDER_VERSION, key, W, H, fps]), fps });
      if (begun.cached) { item.set(begun.filePath); continue; }
      try {
        for (let k = 0; k < item.n; k++) {
          if (aborted()) throw new Error('Đã hủy xuất');
          ctx.save();
          ctx.clearRect(0, 0, W, H);
          item.draw(ctx, k);
          ctx.restore();
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
          if (!(await api.motionFrame(begun.id, new Uint8Array(await blob.arrayBuffer()), 1))) throw new Error('Không dựng được hiệu ứng');
        }
        const res = await api.motionEnd(begun.id);
        if (!res.ok) throw new Error(res.error);
        item.set(res.filePath);
      } catch (err) {
        await api.motionEnd(begun.id, true).catch(() => {});
        throw err;
      }
    }
    if (joins.length && Gl.ready()) for (const [k, j] of joins.entries()) {
      if (aborted()) throw new Error('Đã hủy xuất');
      onProgress(k, joins.length, 'chuyển tiếp');
      job.fxFiles[`gl:${j[0]}`] = await renderGlJoin(job, j[0], j[1], j[2], aborted);
    }
  }

  // Chuyển tiếp GL: FFmpeg đưa ra đúng các khung của hai cảnh, WebGL vẽ, ghi lại không mất nét
  async function renderGlJoin(job, i, n, name, aborted) {
    const { width: w, height: h, fps } = job;
    const scene = await api.joinScene({ ...job, motionSource: [], captions: [], fonts: [] }, i, n);
    if (!scene.ok) throw new Error(scene.error);
    const src = await api.tools.framesOpen({ file: scene.filePath, w, h, fps, start: 0, dur: (n + 2) / fps });
    const sink = src.ok && await api.tools.sinkOpen({ pix: 'rgba', w, h, fps });
    try {
      if (!sink || !sink.ok) throw new Error((sink || src).error);
      const old = await api.tools.framesNext(src.id);
      if (!old) throw new Error('Không đọc được cảnh trước chuyển tiếp');
      const A = { w, h, data: old };
      let B = null;
      for (let k = 0; k < n; k++) {
        if (aborted()) throw new Error('Đã hủy xuất');
        const next = await api.tools.framesNext(src.id);
        if (next) B = { w, h, data: next };
        if (!Gl.draw(name, k ? null : A, B || A, w, h, k / n)) throw new Error('Card đồ họa không vẽ được chuyển tiếp này');
        await api.tools.sinkFrame(sink.id, Gl.read(w, h));
      }
      const done = await api.tools.sinkEnd(sink.id);
      if (!done.ok) throw new Error(done.error);
      return done.filePath;
    } catch (err) {
      if (sink && sink.ok) api.tools.close(sink.id);
      throw err;
    } finally {
      api.tools.close(src.id);
      api.tools.drop(scene.filePath);
    }
  }

  async function renderMotionClips(job, onProgress = () => {}, aborted = () => false) {
    await Lop.bakeMasks(job, onProgress, aborted);
    await renderFxAssets(job, onProgress, aborted);
    const list = job.motionSource || [];
    delete job.motionSource;
    if (!list.length) return [];
    await Fonts.loadAll(list.flatMap(Motion.fontsOf));
    await Lop.load(list);
    const { width, height, fps, previewWidth: W, previewHeight: H } = job;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const out = [];
    for (const [n, clip] of list.entries()) {
      onProgress(n, list.length);
      const look = ['text', 'mg', 'fontFamily', 'fontSize', 'color', 'duration', 'wrapWidth', 'posX', 'posY', 'yPos', 'scale', 'rotation', 'opacity', 'blendEnabled', 'caption', 'textCase', 'caseMode'].map((k) => clip[k]);
      const own = Painted.isPainted(clip);
      if (Painted.isStretched(clip)) look.push('gian', ...Painted.stretchOf(clip));
      if (own) look.push('painted', ...['follow', 'wave', 'behind', 'captionAnim', 'karaoke', 'hot', 'hotColor', 'strokeWidth', 'strokeColor', 'strokeEnabled', 'bgColor', 'bgEnabled', 'shadow', 'alignH', 'lineHeight', 'letterSpacing', 'italic'].map((k) => clip[k]));
      if (Lop.has(clip)) look.push(Lop.stamp(clip));
      const words = clip.caption || own ? CaptionAss.getTimedWords(clip).map((w) => Math.round((w.start - clip.start) * 1000)) : [];
      const begun = await api.motionBegin({ key: JSON.stringify([Motion.RENDER_VERSION, width, height, fps, W, H, look, words]), fps });
      if (begun.cached) { out.push({ filePath: begun.filePath, start: clip.start, duration: clip.duration, under: Boolean(clip.behind) }); continue; }
      const total = Math.max(1, Math.ceil(clip.duration * fps - 1e-6));
      let pending = null;
      const flush = async () => {
        if (!pending) return;
        const p = pending;
        pending = null;
        if (!(await api.motionFrame(begun.id, p.bytes, p.repeat))) throw new Error('Không dựng được motion graphics');
      };
      try {
        for (let f = 0; f < total; f++) {
          if (aborted()) throw new Error('Đã hủy xuất');
          const t = f / fps;
          if (pending && pending.still && (own || Motion.isStill(pending.plan, t))) { pending.repeat += 1; continue; }
          await flush();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, width, height);
          ctx.setTransform(width / W, 0, 0, height / H, 0, 0);
          let plan = null;
          if (own) { ctx.capK = width / W; renderAnimatedCaption(ctx, { width: W, height: H }, clip, clip.start + t); ctx.capK = 1; } else plan = Motion.draw(ctx, clip, t, W, H, width / W).plan;
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
          pending = { bytes: new Uint8Array(await blob.arrayBuffer()), repeat: 1, plan, still: own ? (Lop.has(clip) ? !clip.follow && Lop.still(clip, t) : Painted.still(clip)) : Motion.isStill(plan, t) };
        }
        await flush();
        const done = await api.motionEnd(begun.id);
        if (!done.ok) throw new Error(done.error);
        out.push({ filePath: done.filePath, start: clip.start, duration: clip.duration, under: Boolean(clip.behind) });
      } catch (err) {
        await api.motionEnd(begun.id, true).catch(() => {});
        throw err;
      }
    }
    return out;
  }

  // Font đóng gói sẵn đứng trước để xem trước và ASS dùng cùng một tệp chữ
  function getCaptionFont(tc) {
    const fontMeta = Catalog.VIETNAMESE_FONTS.find((f) => f.id === tc.fontFamily);
    return `${tc.italic ? 'italic ' : ''}400 ${Number(tc.fontSize) || 42}px '${CaptionAss.fontInfo(tc.fontFamily).face}', ${fontMeta ? fontMeta.family : 'sans-serif'}`;
  }

  const _fontRequests = new Set();
  function requestCaptionFont(tc) {
    Motion.fontsOf(tc).forEach((id) => {
      const { face } = CaptionAss.fontInfo(id);
      if (_fontRequests.has(face) || !document.fonts) return;
      _fontRequests.add(face);
      // Mất mạng thì báo một lần, 20 giây sau mới thử lại
      Fonts.load(id).then(() => renderPreview()).catch((err) => { showToast(`${err.message}, kiểm tra mạng`); setTimeout(() => _fontRequests.delete(face), 20000); });
    });
  }

  async function ensureCaptionFonts() {
    await Lop.ready();
    if (!document.fonts) return;
    await Fonts.loadAll(getFlatClips().filter((c) => c.type === 'text' && !c.disabled).flatMap(Motion.fontsOf));
  }

  function measureCaption(tc) {
    const canvas = $('previewCanvas');
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.font = getCaptionFont(tc);
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${Number(tc.letterSpacing) || 0}px`;
    const layout = CaptionAss.measureLayout(ctx, tc, canvas.width, Pro.wrapLines);
    ctx.restore();
    return layout;
  }

  // Thứ tự các lớp chữ vẽ sẵn, giống nhau khi xem và khi xuất
  const byPaint = (a, b) => Motion.isMotion(b) - Motion.isMotion(a) || getTrackIndex(a.track) - getTrackIndex(b.track);
  function renderAnimatedCaption(ctx, canvas, tc, t) {
    if (!Painted.isStretched(tc)) return drawCaption(ctx, canvas, tc, t);
    // Kéo giãn quanh điểm neo của chữ, theo trục của chữ khi chữ đang xoay
    const [kx, ky] = Painted.stretchOf(tc);
    const st = CaptionAss.getStaticStyle(Painted.at(tc, t - tc.start, canvas.width, canvas.height), canvas.width, canvas.height);
    const x = Motion.isMotion(tc) || Painted.isWave(tc) ? canvas.width / 2 + (Number(tc.posX) || 0) : st.x;
    const rad = (st.rotation * Math.PI) / 180;
    ctx.save();
    ctx.translate(x, st.y);
    ctx.rotate(rad);
    ctx.scale(kx, ky);
    ctx.rotate(-rad);
    ctx.translate(-x, -st.y);
    const b = drawCaption(ctx, canvas, tc, t);
    ctx.restore();
    return b && { ...b, w: b.w * kx, h: b.h * ky };
  }
  function drawCaption(ctx, canvas, tc, t) {
    requestCaptionFont(tc);
    if (Motion.isMotion(tc)) {
      const b = Motion.draw(ctx, tc, t - tc.start, canvas.width, canvas.height, ctx.capK || 1);
      return { clipId: tc.id, cx: b.cx, cy: b.cy, w: b.w, h: b.h, rotDeg: b.rotDeg };
    }
    if (Painted.isWave(tc)) return Painted.drawWave(ctx, tc, t - tc.start, canvas.width, canvas.height);
    tc = Painted.at(tc, t - tc.start, canvas.width, canvas.height);
    if (Lop.has(tc)) return Lop.draw(ctx, tc, t - tc.start, canvas.width, canvas.height, ctx.capK || 1);
    const K = ctx.capK || 1; // bóng đổ của canvas không tự phóng theo khung xuất
    const st = CaptionAss.getStaticStyle(tc, canvas.width, canvas.height);
    const s = CaptionAss.getAnimState(tc, t - tc.start);
    const { meta, fontSize } = st;
    const box = (w, h) => ({ clipId: tc.id, cx: st.x, cy: st.y, w: w * st.baseScale, h: h * st.baseScale, rotDeg: st.rotation });

    ctx.save();
    ctx.globalAlpha = st.opacity * s.alpha;
    ctx.translate(st.x + s.dx, st.y + s.dy);
    ctx.rotate(((st.rotation + s.rot) * Math.PI) / 180);
    ctx.scale(st.baseScale * s.scale, st.baseScale * s.scale);
    ctx.font = getCaptionFont(tc);
    ctx.textAlign = st.align;
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${s.spacing}px`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = st.strokeW * 2;
    ctx.strokeStyle = st.strokeColor;

    if (CaptionAss.isKaraoke(tc)) {
      const words = CaptionAss.getTimedWords(tc);
      const isBox = meta.mode === 'karaoke' && meta.style === 'box';
      const tone = CaptionAss.karaokeColors(tc);
      const wBox = CaptionAss.wordBox(ctx, fontSize);
      const sizes = words.map((w) => ({ w: ctx.measureText(w.word).width, adv: ctx.measureText(`${w.word} `).width }));
      const rows = CaptionAss.wrapKaraokeWords(sizes, CaptionAss.wrapWidthOf(tc, canvas.width));
      const fullW = Math.max(...rows.map((row) => row.w));
      let rowIdx = 0;
      let cursorX = -rows[0].w / 2;
      const rowY = (n) => (n - (rows.length - 1) / 2) * st.lineStep;
      ctx.textAlign = 'left';
      words.forEach((w, i) => {
        if (i > rows[rowIdx].to) {
          rowIdx += 1;
          cursorX = -rows[rowIdx].w / 2;
        }
        const ly = rowY(rowIdx);
        const ww = sizes[i].adv;
        const last = i === words.length - 1;
        const active = t >= w.start && (t < w.end || last);
        if (isBox && active) {
          ctx.fillStyle = tone.hit;
          ctx.fillRect(cursorX - 4, ly + wBox.top, ww, wBox.h);
        }
        // Chữ nằm trên hộp thì bỏ viền cho rõ nét
        if (st.strokeW > 0 && !(isBox && active)) ctx.strokeText(w.word, cursorX, ly);
        ctx.fillStyle = isBox ? (active ? tone.onBox : st.color) : tone.dim;
        ctx.fillText(w.word, cursorX, ly);
        // Tô dần từ trái sang phải, giống thẻ \kf trong tệp xuất
        const p = isBox ? 0 : Math.max(0, Math.min(1, (t - w.start) / Math.max(0.01, w.end - w.start)));
        if (p > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(cursorX - 2, ly - fontSize * 1.5, (sizes[i].w + 2) * p + (p >= 1 ? 4 : 0), fontSize * 3);
          ctx.clip();
          ctx.fillStyle = tone.hit;
          ctx.fillText(w.word, cursorX, ly);
          ctx.restore();
        }
        cursorX += ww;
      });
      ctx.restore();
      return box(Math.max(60, fullW) + 24, fontSize * 1.4 + (rows.length - 1) * st.lineStep + 16);
    }

    const lines = Pro.wrapLines(ctx, s.text, CaptionAss.wrapWidthOf(tc, canvas.width));
    if (CaptionAss.unitFxOf(tc)) {
      const maxW = Math.max(60, ...lines.map((ln) => ctx.measureText(ln || ' ').width));
      if (st.bgColor) {
        lines.forEach((ln, i) => {
          const w = ctx.measureText(ln).width;
          const h = fontSize + 14;
          ctx.fillStyle = st.bgColor;
          ctx.fillRect(st.align === 'left' ? -14 : (st.align === 'right' ? -w - 14 : -w / 2 - 14), (i - (lines.length - 1) / 2) * st.lineStep - h / 2, w + 28, h);
        });
      }
      if (tc.shadow) {
        const hard = /^[34]px/.test(tc.shadow);
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = /1[24]px/.test(tc.shadow) ? 12 * K : 0;
        ctx.shadowOffsetX = hard ? 3 * K : 0;
        ctx.shadowOffsetY = hard ? 4 * K : 0;
      }
      ctx.fillStyle = st.color;
      CaptionAss.drawUnits(ctx, tc, st, lines, t - tc.start, (text) => {
        if (st.strokeW > 0) ctx.strokeText(text, 0, 0);
        ctx.fillText(text, 0, 0);
      });
      ctx.restore();
      return box(maxW + 24, Math.max(fontSize * 1.3, lines.length * st.lineStep) + 16);
    }
    const startY = -((lines.length - 1) * st.lineStep) / 2;
    let remaining = s.reveal;
    const firsts = s.wordIdx >= 0 ? [s.wordIdx] : CaptionAss.lineStarts(lines);
    lines.forEach((rawLine, i) => {
      let line = rawLine;
      if (remaining === 0) return;
      if (remaining > 0) {
        line = line.slice(0, remaining);
        remaining = Math.max(0, remaining - line.length);
      }
      const ly = startY + i * st.lineStep;
      const width = ctx.measureText(line).width;
      if (st.bgColor) {
        const boxH = fontSize + 14;
        const bx = st.align === 'left' ? -14 : (st.align === 'right' ? -width - 14 : -width / 2 - 14);
        ctx.fillStyle = st.bgColor;
        ctx.fillRect(bx, ly - boxH / 2, width + 28, boxH);
      }
      if (st.glowColor) {
        ctx.shadowColor = st.glowColor;
        ctx.shadowBlur = 18 * K;
      } else if (tc.shadow) {
        const hard = tc.shadow.startsWith('4px') || tc.shadow.startsWith('3px');
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = tc.shadow.includes('12px') || tc.shadow.includes('14px') ? 12 * K : 0;
        ctx.shadowOffsetX = hard ? 3 * K : 0;
        ctx.shadowOffsetY = hard ? 4 * K : 0;
      }
      if (meta.style === 'glitch') {
        ctx.fillStyle = 'rgba(0,255,255,0.75)';
        ctx.fillText(line, -3, ly);
        ctx.fillStyle = 'rgba(255,0,110,0.75)';
        ctx.fillText(line, 3, ly);
      }
      if (st.strokeW > 0) ctx.strokeText(line, 0, ly);
      ctx.fillStyle = st.color;
      ctx.fillText(line, 0, ly);
      CaptionAss.paintHot(ctx, tc, line, firsts[i] || 0, st.align === 'left' ? 0 : (st.align === 'right' ? -width : -width / 2), ly);
    });
    const maxLineW = Math.max(60, ...lines.map((ln) => ctx.measureText(ln || ' ').width));
    ctx.restore();
    return box(maxLineW + 24, Math.max(fontSize * 1.3, lines.length * st.lineStep) + 16);
  }

  function renderSocialPreviewOverlay(ctx, canvas, mode) {
    const w = canvas.width;
    const h = canvas.height;
    const u = Math.min(w, h) / 360;
    const muted = 'rgba(235, 235, 240, 0.68)';
    const soft = 'rgba(235, 235, 240, 0.48)';
    const bright = 'rgba(245, 245, 250, 0.86)';

    const drawRoundRect = (x, y, rw, rh, r) => {
      ctx.beginPath();
      ctx.roundRect(x, y, rw, rh, r);
    };

    const drawStatusBar = () => {
      ctx.fillStyle = muted;
      ctx.font = `600 ${13 * u}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('9:41', 20 * u, 22 * u);

      const bx = w - 74 * u;
      for (let i = 0; i < 4; i++) {
        const bh = (4 + i * 2.3) * u;
        ctx.fillStyle = i < 3 ? muted : soft;
        ctx.fillRect(bx + i * 4.2 * u, 26 * u - bh, 2.6 * u, bh);
      }
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.5 * u;
      const wx = w - 48 * u;
      const wy = 25 * u;
      [4, 7.5].forEach((rad) => {
        ctx.beginPath();
        ctx.arc(wx, wy, rad * u, Math.PI * 1.22, Math.PI * 1.78);
        ctx.stroke();
      });
      ctx.fillStyle = muted;
      ctx.beginPath();
      ctx.arc(wx, wy, 1.4 * u, 0, Math.PI * 2);
      ctx.fill();

      const batX = w - 34 * u;
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.3 * u;
      drawRoundRect(batX, 17 * u, 19 * u, 9.5 * u, 2.2 * u);
      ctx.stroke();
      ctx.fillStyle = muted;
      ctx.fillRect(batX + 2.2 * u, 19.2 * u, 13.5 * u, 5.1 * u);
      ctx.fillRect(batX + 20 * u, 19.8 * u, 1.8 * u, 4 * u);
    };

    const drawSearchIcon = (cx, cy, r, col = muted) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.1 * u;
      ctx.beginPath();
      ctx.arc(cx - 1.5 * u, cy - 1.5 * u, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.55, cy + r * 0.55);
      ctx.lineTo(cx + r * 1.25, cy + r * 1.25);
      ctx.stroke();
    };

    const drawAvatar = (cx, cy, r) => {
      ctx.fillStyle = 'rgba(210, 210, 220, 0.72)';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(25, 25, 32, 0.85)';
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.18, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.58, r * 0.48, Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();
    };

    const drawHeart = (cx, cy, s, filled) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.75);
      ctx.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.85, cy - s * 1.05, cx, cy - s * 0.35);
      ctx.bezierCurveTo(cx + s * 0.85, cy - s * 1.05, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.75);
      if (filled) { ctx.fillStyle = muted; ctx.fill(); }
      else { ctx.strokeStyle = muted; ctx.lineWidth = 1.9 * u; ctx.stroke(); }
    };

    const drawComment = (cx, cy, s, filled) => {
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.08, s * 0.78, Math.PI * 0.18, Math.PI * 1.88);
      ctx.lineTo(cx - s * 0.65, cy + s * 0.82);
      ctx.closePath();
      if (filled) {
        ctx.fillStyle = muted;
        ctx.fill();
        ctx.fillStyle = 'rgba(20, 20, 26, 0.85)';
        [-0.3, 0, 0.3].forEach((dx) => {
          ctx.beginPath();
          ctx.arc(cx + dx * s, cy - s * 0.08, s * 0.1, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.strokeStyle = muted;
        ctx.lineWidth = 1.9 * u;
        ctx.stroke();
      }
    };

    const drawShareArrow = (cx, cy, s, filled) => {
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.85, cy - s * 0.12);
      ctx.lineTo(cx + s * 0.12, cy - s * 0.78);
      ctx.lineTo(cx + s * 0.12, cy - s * 0.35);
      ctx.quadraticCurveTo(cx - s * 0.75, cy - s * 0.35, cx - s * 0.85, cy + s * 0.62);
      ctx.quadraticCurveTo(cx - s * 0.38, cy + s * 0.15, cx + s * 0.12, cy + s * 0.15);
      ctx.lineTo(cx + s * 0.12, cy + s * 0.55);
      ctx.closePath();
      if (filled) { ctx.fillStyle = muted; ctx.fill(); }
      else { ctx.strokeStyle = muted; ctx.lineWidth = 1.8 * u; ctx.stroke(); }
    };

    const drawRailLabel = (x, y, txt) => {
      ctx.fillStyle = muted;
      ctx.font = `600 ${10.5 * u}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(txt, x, y);
    };

    ctx.save();

    if (mode === 'tiktok') {
      drawStatusBar();
      const ny = 68 * u;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${13 * u}px "Segoe UI", sans-serif`;
      ctx.fillStyle = soft;
      ctx.fillText('Explore', w * 0.27, ny);
      ctx.fillText('Following', w * 0.49, ny);
      ctx.font = `700 ${13.5 * u}px "Segoe UI", sans-serif`;
      ctx.fillStyle = bright;
      ctx.fillText('For You', w * 0.71, ny);
      ctx.fillRect(w * 0.71 - 12 * u, ny + 12 * u, 24 * u, 2.2 * u);
      drawSearchIcon(w - 30 * u, ny, 8 * u, muted);

      const rx = w - 30 * u;
      drawAvatar(rx, h * 0.46, 17 * u);
      drawHeart(rx, h * 0.56, 12.5 * u, true);
      drawRailLabel(rx, h * 0.56 + 13 * u, '2.8M');
      drawComment(rx, h * 0.66, 13 * u, true);
      drawRailLabel(rx, h * 0.66 + 14 * u, '2.8M');
      const by = h * 0.76;
      ctx.fillStyle = muted;
      ctx.beginPath();
      ctx.moveTo(rx - 8.5 * u, by - 11 * u);
      ctx.lineTo(rx + 8.5 * u, by - 11 * u);
      ctx.lineTo(rx + 8.5 * u, by + 11 * u);
      ctx.lineTo(rx, by + 4.5 * u);
      ctx.lineTo(rx - 8.5 * u, by + 11 * u);
      ctx.closePath();
      ctx.fill();
      drawRailLabel(rx, by + 14 * u, '2.8M');
      drawShareArrow(rx, h * 0.86, 13 * u, true);
      drawRailLabel(rx, h * 0.86 + 13 * u, '2.8M');
      const dy = h * 0.95;
      ctx.fillStyle = 'rgba(40, 40, 48, 0.82)';
      ctx.beginPath();
      ctx.arc(rx, dy, 15 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = muted;
      ctx.font = `700 ${13 * u}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', rx, dy + 0.5 * u);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = bright;
      ctx.font = `600 ${16 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('Your name', 14 * u, h - 54 * u);
      ctx.fillStyle = muted;
      ctx.font = `400 ${11.5 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('Here are some descriptions about videos', 14 * u, h - 32 * u);
      ctx.fillStyle = soft;
      ctx.font = `400 ${11 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('See original', 14 * u, h - 14 * u);

    } else if (mode === 'youtube') {
      drawStatusBar();
      const ny = 68 * u;
      drawSearchIcon(w - 58 * u, ny, 8.5 * u, muted);
      ctx.fillStyle = muted;
      [-6, 0, 6].forEach((dy) => {
        ctx.beginPath();
        ctx.arc(w - 24 * u, ny + dy * u, 1.8 * u, 0, Math.PI * 2);
        ctx.fill();
      });

      const rx = w - 30 * u;
      const drawThumb = (cx, cy, flip) => {
        ctx.save();
        ctx.translate(cx, cy);
        if (flip) ctx.scale(1, -1);
        ctx.strokeStyle = muted;
        ctx.lineWidth = 1.9 * u;
        drawRoundRect(-10 * u, -3 * u, 5 * u, 12 * u, 1.5 * u);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-5 * u, -2 * u);
        ctx.lineTo(-1 * u, -11 * u);
        ctx.quadraticCurveTo(2.5 * u, -11 * u, 2 * u, -4 * u);
        ctx.lineTo(9 * u, -4 * u);
        ctx.quadraticCurveTo(11 * u, -4 * u, 10 * u, 0);
        ctx.lineTo(8 * u, 7 * u);
        ctx.quadraticCurveTo(7 * u, 9 * u, 4 * u, 9 * u);
        ctx.lineTo(-5 * u, 9 * u);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      };
      drawThumb(rx, h * 0.39, false);
      drawRailLabel(rx, h * 0.39 + 14 * u, '2.8M');
      drawThumb(rx, h * 0.50, true);
      drawRailLabel(rx, h * 0.50 + 14 * u, 'Dislike');
      drawComment(rx, h * 0.62, 12.5 * u, false);
      drawRailLabel(rx, h * 0.62 + 14 * u, '2.8M');
      drawShareArrow(rx, h * 0.73, 12.5 * u, false);
      drawRailLabel(rx, h * 0.73 + 14 * u, '2.8M');
      const remY = h * 0.85;
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.9 * u;
      ctx.beginPath();
      ctx.arc(rx, remY, 9.5 * u, 0.25, Math.PI * 1.65);
      ctx.stroke();
      ctx.fillStyle = muted;
      ctx.font = `700 ${11 * u}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', rx, remY + 0.5 * u);
      drawRailLabel(rx, remY + 13 * u, '2.8M');
      const sqY = h * 0.95;
      ctx.fillStyle = 'rgba(42, 42, 50, 0.85)';
      drawRoundRect(rx - 14 * u, sqY - 14 * u, 28 * u, 28 * u, 6 * u);
      ctx.fill();
      ctx.fillStyle = muted;
      drawRoundRect(rx - 7 * u, sqY - 5 * u, 14 * u, 10 * u, 2.5 * u);
      ctx.fill();
      ctx.fillStyle = '#1a1a20';
      ctx.beginPath();
      ctx.moveTo(rx - 2 * u, sqY - 2.5 * u);
      ctx.lineTo(rx + 3 * u, sqY);
      ctx.lineTo(rx - 2 * u, sqY + 2.5 * u);
      ctx.closePath();
      ctx.fill();

      drawAvatar(28 * u, h - 46 * u, 13 * u);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bright;
      ctx.font = `600 ${12.5 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('@Your name', 48 * u, h - 46 * u);
      ctx.fillStyle = muted;
      ctx.font = `400 ${11.5 * u}px "Segoe UI", sans-serif`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('Here are some descriptions about videos', 14 * u, h - 14 * u);

    } else if (mode === 'instagram') {
      drawStatusBar();
      const ny = 68 * u;
      drawSearchIcon(28 * u, ny, 8.5 * u, muted);
      const camX = w - 28 * u;
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.8 * u;
      drawRoundRect(camX - 10 * u, ny - 6.5 * u, 20 * u, 14 * u, 3 * u);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(camX, ny + 0.5 * u, 3.8 * u, 0, Math.PI * 2);
      ctx.stroke();

      const rx = w - 28 * u;
      drawHeart(rx, h * 0.59, 12 * u, false);
      drawRailLabel(rx, h * 0.59 + 13 * u, '2.8M');
      drawComment(rx, h * 0.70, 12.5 * u, false);
      drawRailLabel(rx, h * 0.70 + 13 * u, '2.8M');
      const py = h * 0.80;
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.8 * u;
      ctx.beginPath();
      ctx.moveTo(rx - 10 * u, py - 6 * u);
      ctx.lineTo(rx + 10 * u, py - 6 * u);
      ctx.lineTo(rx - 1 * u, py + 10 * u);
      ctx.lineTo(rx - 3 * u, py + 1 * u);
      ctx.closePath();
      ctx.stroke();
      drawRailLabel(rx, py + 13 * u, '2.8M');
      ctx.fillStyle = muted;
      [-6, 0, 6].forEach((dx) => {
        ctx.beginPath();
        ctx.arc(rx + dx * u, h * 0.895, 1.8 * u, 0, Math.PI * 2);
        ctx.fill();
      });
      const sqY = h * 0.955;
      ctx.fillStyle = 'rgba(42, 42, 50, 0.85)';
      drawRoundRect(rx - 12 * u, sqY - 12 * u, 24 * u, 24 * u, 6 * u);
      ctx.fill();
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.5 * u;
      drawRoundRect(rx - 5.5 * u, sqY - 5.5 * u, 11 * u, 11 * u, 3 * u);
      ctx.stroke();

      drawAvatar(28 * u, h - 68 * u, 14 * u);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bright;
      ctx.font = `600 ${12.5 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('@Your name', 50 * u, h - 68 * u);
      ctx.fillStyle = muted;
      ctx.font = `400 ${11.5 * u}px "Segoe UI", sans-serif`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('Here are some descriptions about videos', 14 * u, h - 35 * u);
      ctx.fillStyle = soft;
      ctx.beginPath();
      ctx.arc(21 * u, h - 16 * u, 5.5 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `400 ${10.5 * u}px "Segoe UI", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText('Music name', 32 * u, h - 16 * u);

    } else if (mode === 'facebook') {
      const grad = ctx.createLinearGradient(0, h * 0.72, 0, h);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.62)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      const topY = 24 * u;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(24 * u, topY, 15 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = bright;
      ctx.lineWidth = 1.8 * u;
      ctx.beginPath();
      ctx.moveTo(18 * u, topY - 3 * u);
      ctx.lineTo(22 * u, topY - 3 * u);
      ctx.lineTo(26 * u, topY - 6.5 * u);
      ctx.lineTo(26 * u, topY + 6.5 * u);
      ctx.lineTo(22 * u, topY + 3 * u);
      ctx.lineTo(18 * u, topY + 3 * u);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(27 * u, topY, 4.5 * u, -0.7, 0.7);
      ctx.stroke();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(w - 24 * u, topY, 15 * u, 0, Math.PI * 2);
      ctx.fill();
      drawSearchIcon(w - 24 * u, topY, 6.2 * u, bright);

      drawAvatar(28 * u, h - 76 * u, 16 * u);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bright;
      ctx.font = `700 ${13 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('Tên trang của bạn  ·  Theo dõi', 52 * u, h - 76 * u);

      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(245, 245, 250, 0.88)';
      ctx.font = `400 ${11.5 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('Mô tả video Facebook Reels sẽ hiển thị tại đây', 14 * u, h - 44 * u);
      ctx.fillText('giúp bạn tránh bị che phụ đề hoặc nội dung chính.', 14 * u, h - 28 * u);
      ctx.fillStyle = muted;
      ctx.font = `600 ${11 * u}px "Segoe UI", sans-serif`;
      ctx.fillText('... Xem thêm', 14 * u, h - 12 * u);

      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(0, h - 3 * u, w, 3 * u);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(0, h - 3 * u, w * 0.25, 3 * u);
    }

    ctx.restore();
  }

  const _scratch = [];
  function getScratchCanvas(slot, w, h) {
    const c = _scratch[slot] || (_scratch[slot] = document.createElement('canvas'));
    // Cùng cỡ thì chỉ xóa, không xin lại bộ nhớ ở mỗi khung hình
    if (c.width === w && c.height === h) c.getContext('2d').reset(); else { c.width = w; c.height = h; }
    return c;
  }

  // Nạp lại các tệp .cube mà dự án đang dùng
  async function reloadProjectLuts() {
    if (!api || !api.readLut || !ColorVoiceTts) return;
    const paths = [...new Set(getFlatClips().map((c) => c.lutPath).filter((p) => p && !state.lutCache.has(p)))];
    for (const p of paths) {
      const res = await api.readLut(p).catch(() => null);
      if (!res || !res.ok) { showToast(`Không tìm thấy LUT ${p.split(/[\\/]/).pop()}`); continue; }
      try { state.lutCache.set(p, ColorVoiceTts.parseCubeLut(res.content)); } catch (_) {}
    }
    if (paths.length > 0) renderPreview();
  }

  // ===== TIẾNG ĐÃ XỬ LÝ =====
  // Lọc ồn, làm rõ, đổi giọng, chuẩn hóa: dựng thành tệp rồi phát thay tiếng gốc, đúng tệp đó sẽ được xuất
  const fxStore = new Map();
  let _fxTimer = null;
  function fxRange(clip) {
    const ramp = MotionFx && clip.speedRamp && clip.speedRamp !== 'none';
    return { from: Math.max(0, Number(clip.trimStart) || 0), dur: ramp ? MotionFx.mapSpeedRampTime(clip.speedRamp, clip.duration, clip.duration) : clip.duration * Math.max(0.1, Math.min(10, Number(clip.speed) || 1)) };
  }
  function fxJob(clip) {
    if (!AudioFx.needs(clip) || !clip.filePath || !api || !api.audioFx || clip.audioBasicEnabled === false) return null;
    const { from, dur } = fxRange(clip);
    const target = Number(state.settings.targetLoudness) || -16;
    const key = JSON.stringify([clip.filePath, from.toFixed(3), dur.toFixed(3), AudioFx.optionsOf(clip), target]);
    let job = fxStore.get(key);
    if (!job) {
      job = { from };
      fxStore.set(key, job);
      // Đang kéo thanh trượt hoặc mép clip thì đợi dừng tay mới dựng
      job.start = () => {
        job.start = null;
        const o = AudioFx.optionsOf(clip);
        api.audioFx({ clip: { filePath: clip.filePath, ...o, denoise: Boolean(o.denoise), denoiseMode: o.denoise, normalizeLoudness: o.normalize }, from, dur, target }).then((r) => {
          if (r.ok) { job.path = r.filePath; job.url = toFileUrl(r.filePath); getFlatClips().filter((c) => fxPeek(c) === job).forEach(repaintWave); } else { job.error = r.error; showToast(`Chưa xử lý được tiếng: ${r.error}`); }
          showFx();
          if (state.isPlaying) syncPlaybackMedia(true);
        });
      };
      clearTimeout(_fxTimer);
      _fxTimer = setTimeout(() => {
        const live = new Set(getFlatClips().map((c) => fxPeek(c)).filter(Boolean));
        for (const [k, j] of fxStore) if (j.start) { if (live.has(j)) j.start(); else fxStore.delete(k); }
      }, 260);
    }
    return job;
  }
  function fxPeek(clip) {
    if (!AudioFx.needs(clip) || !clip.filePath) return null;
    const { from, dur } = fxRange(clip);
    return fxStore.get(JSON.stringify([clip.filePath, from.toFixed(3), dur.toFixed(3), AudioFx.optionsOf(clip), Number(state.settings.targetLoudness) || -16])) || null;
  }
  function showFx() {
    const box = $('fxInfo');
    const clip = getSelectedClip();
    if (!box || !clip) return;
    const job = fxJob(clip);
    const media = state.mediaLibrary.find((m) => m.id === clip.mediaId);
    box.textContent = clip.hasAudio === false || (media && media.hasAudio === false) ? 'Clip không có tiếng' : !job ? (clip.audioBypass ? 'Chưa bật mục nào để so sánh' : '') : job.error ? 'Không xử lý được' : clip.audioBypass ? 'Đang nghe tiếng gốc' : job.url ? 'Đã áp dụng' : 'Đang xử lý…';
  }
  // ===== HÌNH ĐÃ XỬ LÝ =====
  // Giảm nhiễu và luồng quang học: dựng thành tệp rồi chiếu thay hình gốc, đúng tệp đó sẽ được xuất
  const picStore = new Map();
  let _picTimer = null;
  const picReq = (clip) => (VideoFx.needs(clip) && api && api.videoFx ? VideoFx.request(clip, fxRange(clip), state.project.fps || 30, MotionFx) : null);
  function picPeek(clip) { const req = picReq(clip); return req ? picStore.get(JSON.stringify(req)) || null : null; }
  function picJob(clip) {
    const req = picReq(clip);
    if (!req) return null;
    const key = JSON.stringify(req);
    let job = picStore.get(key);
    if (job) return job;
    job = { percent: 0 };
    picStore.set(key, job);
    job.start = () => {
      job.start = null;
      api.videoFx.bake(key, req).then(async (r) => {
        if (!r.ok) {
          if (r.error === 'Đã hủy') picStore.delete(key); else { job.error = r.error; showToast(`Chưa xử lý được hình: ${r.error}`); }
        } else if (r.skip) job.skip = true;
        else {
          Object.assign(job, { from: r.from, rate: r.rate });
          const url = toFileUrl(r.filePath);
          if (req.type === 'image') { const img = new Image(); img.src = url; await img.decode().catch(() => {}); job.img = img; }
          job.url = url;
        }
        showPic();
        renderPreview();
        if (state.isPlaying) syncPlaybackMedia(true);
      });
    };
    clearTimeout(_picTimer);
    _picTimer = setTimeout(() => {
      const live = new Set(getFlatClips().map(picPeek).filter(Boolean));
      for (const [k, j] of picStore) if (j.start) { if (live.has(j)) j.start(); else picStore.delete(k); }
    }, 350);
    return job;
  }
  if (api && api.videoFx) api.videoFx.onProgress((d) => { const job = picStore.get(d.key); if (job) { job.percent = d.percent; showPic(); } });
  function showPic() {
    const clip = getSelectedClip();
    if (!clip || !$('dnInfo')) return;
    const job = picJob(clip);
    const word = !job ? '' : job.error ? 'Không xử lý được' : job.url ? 'Đã áp dụng' : `Đang xử lý ${job.percent}%`;
    $('dnInfo').textContent = clip.denoiseVideo && word ? word : 'Làm mịn hạt nhiễu khi quay thiếu sáng';
    if (clip.type === 'video') $('flowInfo').textContent = !clip.opticalFlow || !word ? 'Chèn thêm khung để làm chậm vẫn mượt' : job.skip || (job.url && !job.rate) ? 'Hãy giảm tốc độ dưới 1x để thấy' : word;
  }
  // Clip đang tách nền bằng công tắc trong bảng Video
  let _aiRem = '';
  function showAiRem() {
    const box = $('aiRemInfo');
    const clip = getSelectedClip();
    if (!box || !clip) return;
    const s = _aiRem === clip.id ? Tools.status() : null;
    box.textContent = s ? `${s.note}${s.value === null || s.value === undefined ? '…' : ` ${Math.round(s.value * 100)}%`}` : clip.origin ? 'Đã áp dụng' : 'Tách người hoặc vật khỏi nền';
  }
  function playVideo(clip) {
    if (clip.person) return clip.type === 'video' ? { ...clip, fxUrl: toFileUrl(clip.filePath) } : clip;
    const job = clip.type === 'video' && !clip.disabled ? picJob(clip) : null;
    return job && job.url ? { ...clip, fxUrl: job.url, trimStart: Math.max(0, (Number(clip.trimStart) || 0) - job.from), fromPic: true } : clip;
  }

  // Danh sách clip cho bộ phát: clip có tiếng đã xử lý thì tắt tiếng gốc và phát kèm tệp mới
  function playbackClips() {
    return sceneOf(getFlatClips()).flatMap((c) => {
      if (c.person) return [playVideo(c)];
      const job = AudioFx.needs(c) && !c.disabled ? fxJob(c) : null;
      const v = playVideo(c);
      const media = v.fromPic ? state.mediaLibrary.find((m) => m.id === c.mediaId) : null;
      const wet = job && job.url && !c.audioBypass;
      if (!wet && (!v.fromPic || !media || media.hasAudio === false)) return [v];
      const sound = { ...c, id: `${c.id}~tieng`, type: 'audio', ...(wet ? { fxUrl: job.url, trimStart: 0 } : { fxUrl: getMediaSrc(media) }) };
      return c.type === 'audio' ? [sound] : [{ ...v, audioBasicEnabled: false }, sound];
    });
  }

  let playback = null;
  function getPlayback() {
    if (!playback) {
      playback = Playback.createEngine({
        getClips: playbackClips,
        getUrl: (clip) => clip.fxUrl || getMediaSrc(state.mediaLibrary.find((m) => m.id === clip.mediaId)),
        getTrackState: trackLive,
        getMix: (tr) => Dung.mixOf(state.project, tr),
        MotionFx,
        getTail: clipBeforeJoin,
        applyAudioFx: Pro.applyClipAudioFX,
        onFrame: () => { if (!state.isPlaying) renderPreview(); },
        createPlayer: (type) => {
          const el = document.createElement(type === 'audio' ? 'audio' : 'video');
          el.preload = 'auto';
          el.playsInline = true;
          return el;
        }
      });
    }
    return playback;
  }

  // Ảnh dùng chung một phần tử, video mỗi clip một trình phát
  function getClipVisual(clip) {
    if (clip._frame) return clip._frame;
    if (clip.person && clip.type !== 'video') return Lop.img(clip.filePath);
    if (clip.type !== 'video') { const job = clip.type === 'image' ? picJob(clip) : null; return (job && job.img) || state.mediaElements.get(clip.mediaId); }
    return getPlayback().get(clip.id) || getPlayback().ensure(playVideo(clip));
  }

  // Clip V1 có chuyển tiếp thuộc gói mở rộng và nối liền clip trước: trả về clip trước cùng số khung chuyển
  function findJoin(clips, clip) {
    if (!FxPack.transitionFx(clip.transition)) return null;
    const line = clips.filter((c) => c.track === 'V1' && c.type !== 'adjustment' && !c.disabled && c.filePath).sort((a, b) => a.start - b.start);
    const i = line.findIndex((c) => c.id === clip.id);
    const frames = i > 0 ? FxPack.planTransitions(line, state.project.fps)[i] : 0;
    return frames ? { prev: line[i - 1], frames } : null;
  }

  // Khi dừng giữa chuyển tiếp, clip trước phải đứng ở khung cuối của nó
  function clipBeforeJoin(t) {
    const clips = getFlatClips();
    const cur = clips.find((c) => c.track === 'V1' && !c.disabled && t >= c.start && t < c.start + 0.6 && FxPack.transitionFx(c.transition));
    const join = cur && findJoin(clips, cur);
    return join && join.prev.type === 'video' ? join.prev : null;
  }

  function renderPreview() {
    if (held()) return;
    if (!state.previewMediaId) {
      if (!state.isPlaying) getPlayback().syncPaused(state.currentTime);
      if (getPlayback().shouldHold(state.currentTime)) return;
    }
    const canvas = $('previewCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Source Preview mode (image_e55210: Xem trước — Hình ảnh / Video / Âm thanh)
    if (state.previewMediaId) {
      const pm = state.mediaLibrary.find((x) => x.id === state.previewMediaId);
      const pel = pm ? state.mediaElements.get(pm.id) : null;
      if (pm && pel) {
        if (pm.type === 'image' || pm.type === 'video') {
          const sw = pel.videoWidth || pel.naturalWidth || canvas.width;
          const sh = pel.videoHeight || pel.naturalHeight || canvas.height;
          if (sw > 0 && sh > 0) {
            const k = Math.min(canvas.width / sw, canvas.height / sh);
            const dw = sw * k;
            const dh = sh * k;
            drawFrame(ctx, pel, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
          }
        } else if (pm.type === 'audio') {
          ctx.fillStyle = '#121826';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#00c4cc';
          ctx.font = '600 18px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('♪ ' + pm.name, canvas.width / 2, canvas.height / 2 - 14);
          ctx.fillStyle = '#9ca3af';
          ctx.font = '400 13px "Segoe UI", sans-serif';
          ctx.fillText(`Thời lượng: ${formatTimecode(pm.duration || 0, state.project.fps)}`, canvas.width / 2, canvas.height / 2 + 16);
        }
        const curSec = pm.type === 'image' ? 0 : (pel.currentTime || 0);
        const totSec = pm.duration || 5;
        paintTimecode(curSec, totSec);
      }
      return;
    }

    const t = state.currentTime;
    state.renderedLayers = [];
    const flatClips = sceneOf(getFlatClips().filter((c) => !trackLive(c.track).hidden));
    const over = (c) => Lop.Core.level(c, getTrackIndex(c.track));
    const activeVideos = flatClips
      .filter((c) => getTrackFamily(c.track) === 'V' && c.type !== 'adjustment' && !c.disabled && !(state.trackState[c.track] && state.trackState[c.track].hidden) && t >= c.start && t <= c.start + c.duration)
      .sort((a, b) => over(a) - over(b));
    const activeLooks = looksOn(flatClips).filter((c) => t >= c.start && t < c.start + c.duration - 1e-4 && !(state.trackState[c.track] || {}).hidden);

    // Khi phát ở mức 1/2, 1/4 thì hình được dựng trên khung nhỏ rồi phóng lên; dừng lại là về đủ nét
    const q = state.isPlaying ? state.previewQuality : 1;
    const [qW, qH] = [Math.round(canvas.width * q), Math.round(canvas.height * q)];
    const fine = (css) => (q === 1 ? css : css.replace(/blur\(([\d.]+)px\)/g, (_, n) => `blur(${Number(n) * q}px)`));
    const stage = q === 1 ? ctx : getScratchCanvas(30, qW, qH).getContext('2d');
    if (q !== 1) {
      stage.fillStyle = '#000';
      stage.fillRect(0, 0, qW, qH);
      stage.scale(q, q);
    }
    // Phần vẽ theo điểm ảnh của khung thì bỏ tỉ lệ, đưa đúng cỡ khung nhỏ
    const onPixels = (c, draw) => { c.save(); if (q !== 1) c.setTransform(1, 0, 0, 1, 0, 0); draw(qW, qH); c.restore(); };
    const drawLayer = (ctx, activeVideo, localT, quiet = false, alone = false) => {
      // Lớp có mặt nạ vẽ tay và lớp người: vẽ riêng, gọt xong mới đặt lên
      if (!alone && Lop.Core.isCut(activeVideo)) {
        const o = getScratchCanvas(33, qW, qH).getContext('2d');
        if (q !== 1) o.scale(q, q);
        drawLayer(o, { ...activeVideo, blendMode: 'normal' }, localT, quiet, true);
        return onPixels(ctx, () => { if (activeVideo.blendEnabled !== false && activeVideo.blendMode) ctx.globalCompositeOperation = activeVideo.blendMode === 'normal' ? 'source-over' : activeVideo.blendMode; ctx.drawImage(o.canvas, 0, 0); });
      }
      const el = getClipVisual(activeVideo);
      if (!el) return;
      const srcW = el.videoWidth || el.naturalWidth || canvas.width;
      const srcH = el.videoHeight || el.naturalHeight || canvas.height;
      if (srcW > 0 && srcH > 0) {
        const efObj = Catalog.VIDEO_EFFECTS.find((x) => x.id === activeVideo.effect);
        let animScale = 1;
        let animX = 0;
        let animY = 0;
        if (efObj && efObj.anim) {
          if (efObj.anim === 'shake_soft') { animX = Math.sin(localT * 18) * 5; animY = Math.cos(localT * 15) * 4; animScale = 1.03; }
          else if (efObj.anim === 'shake_hard') { animX = Math.sin(localT * 32) * 12; animY = Math.cos(localT * 28) * 9; animScale = 1.07; }
          else if (efObj.anim === 'zoom_in') { animScale = 1 + Math.min(0.25, localT * 0.04); }
          else if (efObj.anim === 'zoom_out') { animScale = Math.max(1, 1.25 - localT * 0.04); }
          else if (efObj.anim === 'pulse') { animScale = 1 + 0.04 * Math.sin(localT * 5); }
        }
        const fx = FxPack.effectFx(activeVideo.effect);
        const mv = fx.mv || {};
        const val = (k, d) => (mv[k] ? FxPack.ev(mv[k], localT) : d);
        animX += val('x', 0) * canvas.width;
        animY += val('y', 0) * canvas.height;
        animScale *= val('s', 1);

        const kfVal = MotionFx ? MotionFx.evaluateKeyframes(activeVideo, localT) : { posX: Number(activeVideo.posX) || 0, posY: Number(activeVideo.posY) || 0, scale: Number(activeVideo.scale) || 100, opacity: activeVideo.opacity ?? 100 };
        const fitScale = Math.min(canvas.width / srcW, canvas.height / srcH) * ((kfVal.scale || 100) / 100) * animScale;
        const [kx, ky] = MotionFx ? MotionFx.stretchOf(activeVideo) : [1, 1];
        const drawW = srcW * fitScale * kx;
        const drawH = srcH * fitScale * ky;
        const cx = canvas.width / 2 + (Number(kfVal.posX) || 0) + animX;
        const cy = canvas.height / 2 + (Number(kfVal.posY) || 0) + animY;
        ctx.save();
        if (activeVideo.blendEnabled !== false) {
          ctx.globalAlpha = Math.max(0, Math.min(1, ((kfVal.opacity ?? 100) / 100)));
          if (activeVideo.blendMode && activeVideo.blendMode !== 'normal') {
            ctx.globalCompositeOperation = activeVideo.blendMode;
          }
        }
        ctx.globalAlpha *= val('o', 1);
        const baseCss = fine(cssFilterForClip(activeVideo));
        ctx.filter = baseCss || 'none';
        ctx.translate(cx, cy);
        ctx.scale(val('sx', 1), val('sy', 1));
        ctx.rotate(((val('r', 0) + (activeVideo.rotation || 0)) * Math.PI) / 180);
        ctx.scale(Boolean(activeVideo.flipH) !== (activeVideo.effect === 'mirror_h') ? -1 : 1, Boolean(activeVideo.flipV) !== (activeVideo.effect === 'flip_v') ? -1 : 1);
        if (activeVideo.transition && activeVideo.transition !== 'none' && localT < 0.6 && !(activeVideo.track === 'V1' && FxPack.transitionFx(activeVideo.transition))) {
          const p = Math.max(0, Math.min(1, localT / 0.6));
          const tr = activeVideo.transition;
          if (tr === 'fade' || tr === 'dissolve' || tr === 'fadeblack' || tr === 'fadewhite') {
            ctx.globalAlpha *= p;
          } else if (tr.includes('left')) {
            ctx.translate((1 - p) * canvas.width * 0.5, 0);
          } else if (tr.includes('right')) {
            ctx.translate(-(1 - p) * canvas.width * 0.5, 0);
          } else if (tr.includes('up')) {
            ctx.translate(0, (1 - p) * canvas.height * 0.5);
          } else if (tr.includes('down')) {
            ctx.translate(0, -(1 - p) * canvas.height * 0.5);
          } else if (tr === 'zoomin' || tr === 'circleopen') {
            const s = 0.55 + 0.45 * p;
            ctx.scale(s, s);
            ctx.globalAlpha *= p;
          } else {
            ctx.globalAlpha *= (0.35 + 0.65 * p);
          }
        }
        const cut = Dung.cutAt(activeVideo, localT);
        if (cut) { ctx.beginPath(); ctx.rect((cut.x - 0.5) * drawW, (cut.y - 0.5) * drawH, cut.w * drawW, cut.h * drawH); ctx.clip(); }
        if (activeVideo.crop) {
          ctx.beginPath();
          ctx.rect((-drawW * activeVideo.crop.w) / 2, (-drawH * activeVideo.crop.h) / 2, drawW * activeVideo.crop.w, drawH * activeVideo.crop.h);
          ctx.clip();
        }
        if (MotionFx && activeVideo.mask && activeVideo.mask.shape && activeVideo.mask.shape !== 'none') {
          ctx.translate(-drawW / 2, -drawH / 2);
          MotionFx.applyCanvasMask(ctx, drawW, drawH, activeVideo.mask);
          ctx.translate(drawW / 2, drawH / 2);
        }
        const keyed = Boolean(MotionFx && activeVideo.chromaKey && activeVideo.chromaKey.enabled);
        const clipLut = ColorVoiceTts && activeVideo.lutPath ? state.lutCache.get(activeVideo.lutPath) : null;
        const detail = Adjust.detailOf(activeVideo).length > 0;
        const hue = Dung.hueLut(activeVideo.adjust);
        if (keyed || clipLut || hue || fx.px || detail) {
          // Cùng thứ tự với bản xuất: tách nền trên ảnh gốc, chỉnh màu, rồi LUT của riêng clip này
          const offW = Math.max(2, Math.round(Math.min(canvas.width * 2, Math.round(drawW)) * q));
          const offH = Math.max(2, Math.round(Math.min(canvas.height * 2, Math.round(drawH)) * q));
          const off = getScratchCanvas(0, offW, offH);
          const octx = off.getContext('2d', { willReadFrequently: true });
          drawClipFrame(octx, activeVideo, el, 0, 0, offW, offH);
          if (keyed) {
            const idata = octx.getImageData(0, 0, offW, offH);
            MotionFx.applyChromaKeyToImageData(idata, activeVideo.chromaKey);
            octx.putImageData(idata, 0, 0);
          }
          let src = off;
          if (detail && !clipLut && !hue) {
            const crisp = getScratchCanvas(1, offW, offH);
            const cctx = crisp.getContext('2d');
            cctx.filter = baseCss || 'none';
            cctx.drawImage(off, 0, 0);
            cctx.filter = 'none';
            Adjust.applyDetail(activeVideo, crisp, drawW, drawH, state.isPlaying);
            ctx.filter = 'none';
            src = crisp;
          }
          if (clipLut || hue) {
            const graded = getScratchCanvas(1, offW, offH);
            const gctx = graded.getContext('2d', { willReadFrequently: true });
            gctx.filter = baseCss || 'none';
            gctx.drawImage(off, 0, 0);
            gctx.filter = 'none';
            if (detail) Adjust.applyDetail(activeVideo, graded, drawW, drawH, state.isPlaying);
            if (hue) DungUi.paintLut(graded, hue);
            if (clipLut) {
              const gdata = gctx.getImageData(0, 0, offW, offH);
              ColorVoiceTts.applyLutToImageData(gdata, clipLut, (activeVideo.lutIntensity ?? 100) / 100);
              gctx.putImageData(gdata, 0, 0);
            }
            ctx.filter = 'none';
            src = graded;
          }
          if (fx.px) {
            const warped = getScratchCanvas(2, offW, offH);
            const wctx = warped.getContext('2d');
            let from = src;
            if (!clipLut && !hue && !detail && baseCss) {
              const tinted = getScratchCanvas(3, offW, offH);
              const tctx = tinted.getContext('2d');
              tctx.filter = baseCss || 'none';
              tctx.drawImage(src, 0, 0);
              tctx.filter = 'none';
              ctx.filter = 'none';
              from = tinted;
            }
            FxPack.drawPx(fx.px, wctx, from, offW, offH, localT);
            src = warped;
          }
          ctx.drawImage(src, -drawW / 2, -drawH / 2, drawW, drawH);
        } else {
          drawClipFrame(ctx, activeVideo, el, -drawW / 2, -drawH / 2, drawW, drawH);
        }
        if (alone) { Lop.cut(ctx, activeVideo, localT, drawW, drawH, canvas.width, canvas.height, q); ctx.globalCompositeOperation = 'source-atop'; }
        { const cw = drawW * (activeVideo.crop ? activeVideo.crop.w : 1); const ch = drawH * (activeVideo.crop ? activeVideo.crop.h : 1); Adjust.drawVignette(activeVideo, ctx, -cw / 2, -ch / 2, cw, ch); }
        ctx.restore();

        if (activeVideo.person) return;
        if (!quiet) state.renderedLayers.push(Lop.hitBox(activeVideo, localT, canvas.width, canvas.height) || {
          clipId: activeVideo.id,
          cx: canvas.width / 2 + (Number(kfVal.posX) || 0),
          cy: canvas.height / 2 + (Number(kfVal.posY) || 0),
          w: drawW * (activeVideo.crop ? activeVideo.crop.w : 1),
          h: drawH * (activeVideo.crop ? activeVideo.crop.h : 1),
          rotDeg: Number(activeVideo.rotation) || 0
        });

        if (fx.ov || fx.gr) onPixels(ctx, (w, h) => FxPack.drawLoops(activeVideo.effect, ctx, w, h, localT));
        const gr = Adjust.grainOf(activeVideo);
        if (gr) onPixels(ctx, (w, h) => FxPack.drawGrain(gr, ctx, w, h, localT));
      }
    };
    const textOn = (c) => getTrackFamily(c.track) === 'T' && !c.disabled && !(state.trackState[c.track] && state.trackState[c.track].hidden) && t >= c.start && t <= c.start + c.duration;
    const backTexts = flatClips.filter((c) => c.behind && textOn(c));
    const drawBack = () => backTexts.splice(0).forEach((tc) => { const box = renderAnimatedCaption(stage, canvas, tc, t); if (box) state.renderedLayers.push(box); });
    activeVideos.forEach((clip) => {
      if (clip.track !== 'V1') drawBack();
      const localT = Math.max(0, t - clip.start) + (clip.t0 || 0);
      const join = clip.track === 'V1' ? findJoin(flatClips, clip) : null;
      const p = join ? Math.floor(localT * state.project.fps + 0.01) / join.frames : 1;
      if (!join || p >= 1) return drawLayer(stage, clip, localT);
      // Chuyển tiếp: vẽ trọn cảnh cũ và cảnh mới ra hai khung riêng rồi ghép như lúc xuất
      const [W, H] = [qW, qH];
      const scene = (slot, c, at, quiet) => {
        const o = getScratchCanvas(slot, W, H).getContext('2d');
        o.fillStyle = '#000';
        o.fillRect(0, 0, W, H);
        if (q !== 1) o.scale(q, q);
        drawLayer(o, c, at, quiet);
        return o.canvas;
      };
      const oldScene = scene(10, join.prev, Math.max(0, join.prev.duration - 1 / state.project.fps), true);
      const newScene = scene(11, clip, localT, false);
      return onPixels(stage, () => FxPack.drawTransition(FxPack.transitionFx(clip.transition), stage, oldScene, newScene, W, H, p, (slot) => getScratchCanvas(12 + slot, W, H)));
    });

    drawBack();

    // Từng lớp hiệu ứng lấy khung đã ghép bên dưới làm nguồn, đúng thứ tự như lúc xuất
    activeLooks.forEach((look) => {
      const k = Math.max(0, Math.min(1, Number(Dung.at(Dung.listOf(look, 'strength'), t - look.start) ?? look.strength ?? 100) / 100));
      if (k < 0.005) return;
      const frame = getScratchCanvas(31, qW, qH);
      frame.getContext('2d').drawImage(stage.canvas, 0, 0);
      const o = getScratchCanvas(32, qW, qH).getContext('2d');
      o.fillStyle = '#000';
      o.fillRect(0, 0, qW, qH);
      if (q !== 1) o.scale(q, q);
      drawLayer(o, { id: look.id, type: 'image', duration: look.duration, effect: look.effect, filterPreset: look.filterPreset, adjust: look.adjust, lutPath: look.lutPath, lutIntensity: look.lutIntensity, _frame: frame }, Math.max(0, t - look.start), true);
      onPixels(stage, () => { stage.globalAlpha = k; stage.drawImage(o.canvas, 0, 0); });
    });

    if (q !== 1) ctx.drawImage(stage.canvas, 0, 0, canvas.width, canvas.height);

    // Split-Screen Before/After Preview comparison
    if (state.splitCompare && activeVideos.length > 0) {
      const splitX = Math.max(16, Math.min(canvas.width - 16, Math.round(canvas.width * (state.splitCompareX || 0.5))));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, canvas.height);
      ctx.clip();
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, splitX, canvas.height);
      activeVideos.forEach((av) => {
        const el = getClipVisual(av);
        if (!el) return;
        const sw = el.videoWidth || el.naturalWidth || canvas.width;
        const sh = el.videoHeight || el.naturalHeight || canvas.height;
        if (sw > 0 && sh > 0) {
          const k = Math.min(canvas.width / sw, canvas.height / sh) * ((Number(av.scale) || 100) / 100);
          const dw = sw * k;
          const dh = sh * k;
          ctx.save();
          ctx.filter = 'none';
          ctx.translate(canvas.width / 2 + (Number(av.posX) || 0), canvas.height / 2 + (Number(av.posY) || 0));
          ctx.rotate(((av.rotation || 0) * Math.PI) / 180);
          ctx.scale(av.flipH ? -1 : 1, av.flipV ? -1 : 1);
          drawFrame(ctx, el, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();
        }
      });
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, canvas.height);
      ctx.stroke();
      ctx.fillStyle = '#00e5ff';
      ctx.beginPath();
      ctx.arc(splitX, canvas.height / 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#061416';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⇄', splitX, canvas.height / 2 + 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(10, 10, 42, 20);
      ctx.fillRect(canvas.width - 52, 10, 42, 20);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 11px sans-serif';
      ctx.fillText('Gốc', 31, 20);
      ctx.fillText('Sau', canvas.width - 31, 20);
      ctx.restore();
    }

    const activeTexts = flatClips
      .filter((c) => !c.behind && textOn(c))
      .sort((a, b) => (Motion.isMotion(b) || Painted.isPainted(b)) - (Motion.isMotion(a) || Painted.isPainted(a)) || byPaint(a, b));
    activeTexts.forEach((tc) => {
      const box = renderAnimatedCaption(ctx, canvas, tc, t);
      if (box) state.renderedLayers.push(box);
    });

    DungUi.frame(canvas);

    // Draw CapCut-style selection bounding box & snap guides on selected layer
    if (!state.isPlaying && state.selectedClipId && !document.fullscreenElement && !state.hideGuides) {
      const selLayer = state.renderedLayers.find((l) => l.clipId === state.selectedClipId);
      if (selLayer) {
        ctx.save();
        if (state.canvasSnapGuide.x) {
          ctx.strokeStyle = 'rgba(0, 217, 224, 0.75)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(canvas.width / 2, 0);
          ctx.lineTo(canvas.width / 2, canvas.height);
          ctx.stroke();
        }
        if (state.canvasSnapGuide.y) {
          ctx.strokeStyle = 'rgba(0, 217, 224, 0.75)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(0, canvas.height / 2);
          ctx.lineTo(canvas.width, canvas.height / 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.translate(selLayer.cx, selLayer.cy);
        ctx.rotate((selLayer.rotDeg * Math.PI) / 180);
        const hw = selLayer.w / 2;
        const hh = selLayer.h / 2;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-hw, -hh, selLayer.w, selLayer.h);
        // 4 corner scale handles
        [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]].forEach(([hx, hy]) => {
          ctx.beginPath();
          ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = '#18181f';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
        // Hai cạnh bên của chữ: kéo để thu hẹp, chữ tự xuống dòng
        if ((getSelectedClip() || {}).type === 'text') {
          [-hw, hw].forEach((hx) => {
            ctx.beginPath();
            ctx.roundRect(hx - 3, -9, 6, 18, 3);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.strokeStyle = '#18181f';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          });
        }
        // Bottom rotation handle
        const rotY = hh + 24;
        ctx.beginPath();
        ctx.moveTo(0, hh);
        ctx.lineTo(0, rotY - 8);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, rotY, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#18181f';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#18181f';
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↻', 0, rotY + 0.5);
        ctx.restore();
      }
    }

    if (state.socialPreviewMode && state.socialPreviewMode !== 'none') {
      renderSocialPreviewOverlay(ctx, canvas, state.socialPreviewMode);
    }

    if (state.showGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 196, 204, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo((canvas.width / 3) * i, 0);
        ctx.lineTo((canvas.width / 3) * i, canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, (canvas.height / 3) * i);
        ctx.lineTo(canvas.width, (canvas.height / 3) * i);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  let rafId = null;
  let lastTick = 0;
  let playTicket = 0;
  let playStop = 0;

  // Chạy thử chỗ nối vừa gắn rồi tự dừng
  function playJoin(c) {
    if (state.previewMediaId) exitSourcePreview();
    if (state.isPlaying) togglePlay();
    state.currentTime = Math.max(0, c.start - 0.4);
    updatePlayheadUI();
    togglePlay();
    playStop = Math.min(c.start + Math.min(0.9, c.duration), getTotalDuration());
  }

  function togglePlay() {
    playStop = 0;
    if (lostMedia.size) state.mediaLibrary.filter((m) => lostMedia.has(m.id)).forEach(checkLost);
    if (state.previewMediaId) {
      const pm = state.mediaLibrary.find((x) => x.id === state.previewMediaId);
      const pel = pm ? state.mediaElements.get(pm.id) : null;
      if (pm && pel && (pm.type === 'video' || pm.type === 'audio')) {
        if (state.isSourcePlaying) {
          stopSourcePreviewPlayback();
        } else {
          state.isSourcePlaying = true;
          $('playIcon').innerHTML = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
          if (pel.currentTime >= (pel.duration || pm.duration || 1) - 0.05) pel.currentTime = 0;
          pel.play().catch(() => {});
          const srcLoop = () => {
            if (!state.isSourcePlaying || !state.previewMediaId) return;
            renderPreview();
            if (pel.ended) {
              stopSourcePreviewPlayback();
              return;
            }
            _srcPreviewRaf = requestAnimationFrame(srcLoop);
          };
          _srcPreviewRaf = requestAnimationFrame(srcLoop);
        }
        return;
      }
      exitSourcePreview();
    }
    const total = getTotalDuration();
    if (total <= 0) return showToast('Hãy thêm clip vào dòng thời gian trước khi phát');
    state.isPlaying = !state.isPlaying;
    $('playIcon').innerHTML = state.isPlaying
      ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
      : '<polygon points="6 4 20 12 6 20 6 4"/>';

    if (state.isPlaying) startPlaybackLoop();
    else {
      cancelAnimationFrame(rafId);
      syncPlaybackMedia(false);
      if (state.previewQuality !== 1) renderPreview();
    }
  }

  // Ảnh sắp tới lượt thì giải mã trước, không để dồn vào đúng khung hình đầu tiên của nó
  let warmAt = 0;
  const warmed = new Map();
  function warmImages() {
    const now = performance.now();
    if (now - warmAt < 250) return;
    warmAt = now;
    for (const c of getFlatClips()) {
      if (c.type !== 'image' || c.disabled || c.start < state.currentTime || c.start > state.currentTime + 1.5) continue;
      const el = state.mediaElements.get(c.mediaId);
      if (!(el instanceof HTMLImageElement) || !el.naturalWidth || now - (warmed.get(c.mediaId) || -9999) < 4000) continue;
      warmed.set(c.mediaId, now);
      el.decode().catch(() => {});
    }
  }

  async function startPlaybackLoop() {
    const total = getTotalDuration();
    if (state.currentTime >= total) state.currentTime = 0;
    const engine = getPlayback();
    const ticket = ++playTicket;
    await engine.prepare(state.currentTime);
    if (!state.isPlaying || ticket !== playTicket) return;
    lastTick = performance.now();
    let cost = 0;
    let skip = false;
    const loop = (now) => {
      if (!state.isPlaying || ticket !== playTicket) return;
      const dt = Math.max(0, (now - lastTick) / 1000);
      lastTick = Math.max(lastTick, now);
      state.currentTime = Playback.advanceClock(state.currentTime, dt, engine.masterDrift(state.currentTime));
      const end = getTotalDuration();
      if (state.currentTime >= end) {
        state.currentTime = end;
        updatePlayheadUI();
        togglePlay();
        return;
      }
      if (state.currentTime > playStop + 0.3) playStop = 0; // người dùng đã tua đi chỗ khác
      if (playStop && state.currentTime >= playStop) {
        state.currentTime = playStop;
        updatePlayheadUI();
        togglePlay();
        renderPreview();
        return;
      }
      engine.syncPlaying(state.currentTime);
      warmImages();
      updatePlayheadUI();
      // Máy yếu thì vẽ cách một nhịp, kim phát và tiếng vẫn chạy đều
      skip = cost > 14 && !skip;
      if (!skip) {
        const t0 = performance.now();
        renderPreview();
        cost = cost * 0.85 + (performance.now() - t0) * 0.15;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  }

  function syncPlaybackMedia(playing) {
    if (playing) getPlayback().syncPlaying(state.currentTime);
    else getPlayback().pauseAll();
  }

  // ===== TIMELINE EDIT ACTIONS =====
  function splitSelectedClip() {
    const t = state.currentTime;
    const picked = getSelectedClips();
    if (picked.length === 0) return showToast('Hãy chọn một clip để tách');
    const targets = picked.filter((c) => t > c.start + 0.1 && t < c.start + c.duration - 0.1);
    if (targets.length === 0) return showToast('Đưa đầu phát vào giữa clip rồi bấm Ctrl+B');
    pushHistory();
    const rights = targets.map((clip) => {
      const leftDur = t - clip.start;
      const right = {
        ...JSON.parse(JSON.stringify(clip)),
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        start: t,
        duration: clip.duration - leftDur,
        trimStart: (clip.trimStart || 0) + leftDur * (clip.speed || 1)
      };
      Dung.splitKeys(clip, right, leftDur, clip.duration);
      clip.duration = leftDur;
      return right;
    });
    state.clips.push(...rights);
    setSelection(rights.map((c) => c.id));
    renderTimeline();
    renderInspector();
    showToast(targets.length > 1 ? `Đã tách ${targets.length} clip` : 'Đã tách clip thành 2 đoạn');
  }

  function trimClipSide(side) {
    const clip = getSelectedClip();
    if (!clip) return showToast('Hãy chọn một clip trước');
    const t = state.currentTime;
    if (t <= clip.start + 0.05 || t >= clip.start + clip.duration - 0.05) {
      return showToast('Đầu phát phải nằm trong phạm vi clip');
    }
    pushHistory();
    if (side === 'left') {
      const cut = t - clip.start;
      clip.trimStart = (clip.trimStart || 0) + cut * (clip.speed || 1);
      Object.assign(clip, Dung.sliceKeys(clip, cut, clip.duration));
      clip.start = t;
      clip.duration -= cut;
    } else {
      Object.assign(clip, Dung.sliceKeys(clip, 0, t - clip.start));
      clip.duration = t - clip.start;
    }
    renderTimeline();
    renderPreview();
  }

  function deleteSelectedClip() {
    const picked = getSelectedClips();
    if (picked.length === 0) return;
    pushHistory();
    const ids = new Set(picked.map((c) => c.id));
    state.clips = state.clips.filter((c) => !ids.has(c.id));
    if (state.ripple) {
      // Dồn từ phải sang trái để mỗi khoảng trống chỉ được bù một lần
      [...picked].sort((a, b) => b.start - a.start).forEach((gone) => {
        state.clips
          .filter((c) => gone.type !== 'adjustment' && c.track === gone.track && c.start > gone.start)
          .forEach((c) => { c.start = Math.max(0, c.start - gone.duration); });
      });
    }
    setSelection([]);
    renderTimeline();
    renderMediaPanel();
    renderInspector();
    renderPreview();
    if (picked.length > 1) showToast(`Đã xóa ${picked.length} clip`);
  }

  // ===== CLIPBOARD, CONTEXT MENU, QUICK TRANSFORM & TIMELINE TTS (v1.3.0) =====
  function copySelectedClip(silent = false) {
    const picked = getSelectedClips();
    if (picked.length === 0) { showToast('Hãy chọn một clip để sao chép'); return 0; }
    state.clipboardClips = JSON.parse(JSON.stringify(picked));
    if (!silent) showToast(picked.length > 1 ? `Đã sao chép ${picked.length} clip` : `Đã sao chép "${picked[0].name}"`);
    return picked.length;
  }

  function cutSelectedClip() {
    if (copySelectedClip(true) > 0) deleteSelectedClip();
  }

  function pasteClipboardClip() {
    const list = state.clipboardClips;
    if (list.length === 0) return showToast('Chưa có clip nào trong bộ nhớ tạm');
    pushHistory();
    const base = Math.min(...list.map((c) => c.start));
    const pasted = JSON.parse(JSON.stringify(list)).map((c) => ({
      ...c,
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      start: Math.max(0, state.currentTime + c.start - base)
    }));
    state.clips.push(...pasted);
    setSelection(pasted.map((c) => c.id));
    renderTimeline();
    renderMediaPanel();
    renderInspector();
    renderPreview();
    showToast(pasted.length > 1 ? `Đã dán ${pasted.length} clip` : `Đã dán "${pasted[0].name}" tại ${formatMmSs(pasted[0].start)}`);
  }

  function copyClipAttributes() {
    const c = getSelectedClip();
    if (!c) return showToast('Hãy chọn clip để sao chép thuộc tính');
    state.clipboardAttrs = JSON.parse(JSON.stringify({
      scale: c.scale, posX: c.posX, posY: c.posY, rotation: c.rotation,
      flipH: c.flipH, flipV: c.flipV, opacity: c.opacity, blendMode: c.blendMode,
      filterPreset: c.filterPreset, effect: c.effect, adjust: c.adjust,
      lutPath: c.lutPath || '', lutName: c.lutName || '', lutIntensity: c.lutIntensity, mask: c.mask, chromaKey: c.chromaKey, blendEnabled: c.blendEnabled,
      uniformScale: c.uniformScale, stretchX: c.stretchX, stretchY: c.stretchY,
      enhance: c.enhance, denoiseVideo: c.denoiseVideo, opticalFlow: c.opticalFlow, stabilize: c.stabilize, stab: c.stab && { mode: c.stab.mode, crop: c.stab.crop },
      volumeDb: c.volumeDb, volume: c.volume, fadeIn: c.fadeIn, fadeOut: c.fadeOut, speed: c.speed, cut: c.cut,
      normalizeLoudness: c.normalizeLoudness, voiceEnhance: c.voiceEnhance, voiceMode: c.voiceMode, voiceAmt: c.voiceAmt, voiceFx: c.voiceFx, denoise: c.denoise, denoiseMode: c.denoiseMode, dnLevel: c.dnLevel, hpFreq: c.hpFreq
    }));
    showToast('Đã sao chép thuộc tính màu, biến đổi và âm thanh');
  }

  function pasteClipAttributes() {
    const c = getSelectedClip();
    if (!c || !state.clipboardAttrs) return showToast('Chưa có thuộc tính đã sao chép để dán');
    pushHistory();
    const attrs = state.clipboardAttrs;
    getSelectedClips().filter((x) => ['video', 'image', 'audio'].includes(x.type)).forEach((x) => {
      // Tốc độ đổi thì thời lượng đổi theo để vẫn giữ đúng đoạn nguồn
      const was = Number(x.speed) || 1;
      const { speed, ...rest } = JSON.parse(JSON.stringify(attrs));
      Object.assign(x, rest);
      if (x.type !== 'image' && speed && speed !== was) { x.duration = Math.max(0.2, Number(((x.duration * was) / speed).toFixed(3))); x.speed = speed; }
    });
    renderTimeline();
    renderInspector();
    renderPreview();
    showToast(`Đã dán thuộc tính cho "${c.name}"`);
  }

  function toggleDisableSelectedClip() {
    const c = getSelectedClip();
    if (!c) return showToast('Hãy chọn một clip trước');
    pushHistory();
    const off = !c.disabled;
    getSelectedClips().forEach((x) => { x.disabled = off; });
    renderTimeline();
    renderInspector();
    renderPreview();
    showToast(c.disabled ? 'Đã vô hiệu hóa clip' : 'Đã bật lại clip');
  }

  async function extractAudioFromSelectedClip() {
    const c = getSelectedClip();
    if (!c || c.type !== 'video' || !c.filePath) {
      return showToast('Hãy chọn một clip video có tệp nguồn để trích xuất âm thanh');
    }
    try {
      if (!api) return showToast('Chức năng trích xuất âm thanh hoạt động trong ứng dụng FrameLab Desktop');
      showToast('Đang trích xuất âm thanh bằng FFmpeg...');
      const srcDur = c.duration * (c.speed || 1);
      const res = await api.extractAudio({ inputPath: c.filePath, startSec: c.trimStart || 0, durationSec: srcDur, keep: true });
      pushHistory();
      addMediaItems([{ name: `${c.name.replace(/\.[^.]+$/, '')} (tiếng).flac`, type: 'audio', filePath: res.audioPath, duration: srcDur }]);
      const added = state.mediaLibrary[state.mediaLibrary.length - 1];
      if (added) {
        const audioClip = {
          id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          mediaId: added.id, name: added.name, filePath: added.filePath, type: 'audio', track: findFreeTrack('A', c.start, c.duration),
          start: c.start, trimStart: 0, duration: c.duration, sourceDuration: srcDur,
          hasAudio: true, audioBasicEnabled: true, volumeDb: c.volumeDb ?? 0, volume: c.volume ?? 100, fadeIn: c.fadeIn || 0, fadeOut: c.fadeOut || 0, speed: c.speed || 1, disabled: false
        };
        // Tiếng gốc im lặng, mọi chỉnh sửa tiếng chuyển sang clip mới
        for (const k of ['denoise', 'denoiseMode', 'dnLevel', 'hpFreq', 'voiceEnhance', 'voiceMode', 'voiceAmt', 'voiceFx', 'normalizeLoudness']) if (c[k] !== undefined) audioClip[k] = c[k];
        c.volumeDb = -60;
        c.volume = 0;
        state.clips.push(audioClip);
        setSelection([audioClip.id]);
      }
      renderTimeline();
      renderInspector();
      showToast('Đã tách tiếng ra lớp âm thanh và tắt tiếng video gốc');
    } catch (err) {
      showToast(`Lỗi trích xuất âm thanh: ${err.message}`);
    }
  }

  async function freezeFrameAtPlayhead() {
    try {
      const dataUrl = captureFrame('image/png');
      const b64 = dataUrl.split(',')[1];
      let filePath = '';
      if (api) {
        const saved = await api.saveMediaBuffer({ filename: `dung_hinh_${Date.now()}.png`, base64: b64 });
        filePath = saved.filePath;
      }
      addMediaItems([{ name: `Dừng hình ${formatMmSs(state.currentTime)}.png`, type: 'image', filePath, objectUrl: dataUrl, duration: 3 }]);
      const added = state.mediaLibrary[state.mediaLibrary.length - 1];
      if (added) addMediaToTimeline(added.id);
      showToast('Đã tạo khung Dừng hình 3 giây tại đầu phát');
    } catch (err) {
      showToast(`Không tạo được khung dừng hình: ${err.message}`);
    }
  }

  async function replaceSelectedClipMedia() {
    const c = getSelectedClip();
    if (!c) return;
    if (!api) return showToast('Thay thế tệp hoạt động trong ứng dụng FrameLab Desktop');
    const files = await api.openMediaDialog();
    if (!files || files.length === 0) return;
    const f = files[0];
    pushHistory();
    const [added] = addMediaItems([f]);
    if (added) {
      // Tệp gốc bị mất thì thay cho mọi clip đang dùng nó
      const all = lostMedia.has(c.mediaId) ? state.clips.filter((x) => x.mediaId === c.mediaId) : [c];
      const len = Number(added.duration) || 0;
      all.forEach((x) => {
        Object.assign(x, { mediaId: added.id, name: added.name, filePath: added.filePath, hasAudio: added.hasAudio });
        // Đổi giữa ảnh và video thì đổi loại clip; tệp mới ngắn hơn thì thu clip lại cho vừa
        if (x.type !== 'audio' && added.type !== 'audio') x.type = added.type;
        if (x.type === 'image' || !len) { x.trimStart = 0; return; }
        const speed = Number(x.speed) || 1;
        if ((Number(x.trimStart) || 0) + x.duration * speed > len) x.trimStart = Math.max(0, len - x.duration * speed);
        x.duration = Math.min(x.duration, len / speed);
        x.sourceDuration = len;
        delete x.stab;
      });
      renderTimeline();
      renderInspector();
      renderPreview();
      showToast(`Đã thay thế clip bằng "${added.name}"`);
    }
  }

  async function runTimelineCaptionTts() {
    const log = $('captionStatusLog');
    const say = (t) => { const el = $('captionStatusLog') || log; if (el) el.textContent = t; };
    const lines = state.clips.filter((c) => c.track === 'T1' && !c.disabled && String(c.text || '').trim()).sort((a, b) => a.start - b.start);
    if (lines.length === 0) return showToast('Chưa có chú thích nào trên lớp T1');
    const jobs = $('captionTtsMode').value === 'merged'
      ? [{ text: lines.map((c) => c.text.trim()).join('. '), start: lines[0].start }]
      : lines.map((c) => ({ text: c.text.trim(), start: c.start }));
    const clips = [];
    try {
      for (const job of jobs) {
        say(`Đang đọc ${clips.length + 1}/${jobs.length}...`);
        const item = await speak(state.captionVoice, job.text);
        if (item) {
          clips.push({
            id: `tts_${Date.now()}_${clips.length}`, mediaId: item.id, name: item.name, filePath: item.filePath,
            type: 'audio', track: 'A1', start: job.start, trimStart: 0,
            duration: item.duration, sourceDuration: item.duration, hasAudio: true,
            audioBasicEnabled: true, volumeDb: 0, volume: 100, fadeIn: 0, fadeOut: 0, speed: 1, disabled: false
          });
        }
      }
      say('');
      showToast(`Đã tạo ${clips.length} đoạn giọng đọc`);
    } catch (err) {
      say(err.message);
      showToast(err.message);
    }
    if (!clips.length) return;
    pushHistory('Giọng đọc chú thích');
    state.clips.push(...clips);
    renderTimeline();
  }


  // ===== FRAMELAB v1.5.0 PRO AI & AUDIO FEATURES =====
  function splitClipAtTime(clip, cutTime) {
    if (!clip || cutTime <= clip.start + 0.08 || cutTime >= clip.start + clip.duration - 0.08) return;
    const leftDur = Number((cutTime - clip.start).toFixed(3));
    const rightDur = Number((clip.duration - leftDur).toFixed(3));
    const rightClip = {
      ...clip,
      id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      start: Number(cutTime.toFixed(3)),
      duration: rightDur,
      trimStart: Number(((clip.trimStart || 0) + leftDur * (clip.speed || 1)).toFixed(3))
    };
    Dung.splitKeys(clip, rightClip, leftDur, clip.duration);
    clip.duration = leftDur;
    state.clips.push(rightClip);
  }

  function cutRangeOnTimeline(startSec, endSec) {
    if (endSec <= startSec + 0.1) return showToast('Khoảng cắt không hợp lệ');
    pushHistory();
    ['V1', 'A1'].forEach((tr) => {
      [endSec, startSec].forEach((pt) => {
        const target = state.clips.find((c) => c.track === tr && c.start < pt && c.start + c.duration > pt);
        if (target) splitClipAtTime(target, pt);
      });
    });
    const hit = state.clips.find((c) => c.track === 'V1' && Math.abs(c.start - startSec) < 0.08);
    if (hit) state.selectedClipId = hit.id;
    state.currentTime = startSec;
    renderTimeline();
    renderInspector();
    renderPreview();
    scheduleAutosave();
    showToast(`Đã cắt đoạn ${formatMmSs(startSec)} - ${formatMmSs(endSec)} trên V1 và A1`);
  }

  async function runSmartCutAi() {
    const t1 = state.clips.filter((c) => c.track === 'T1').sort((a, b) => a.start - b.start);
    if (t1.length === 0) return showToast('Cần có phụ đề hoặc văn bản trên T1 để AI phân tích điểm cắt');
    const log = $('captionStatusLog');
    if (log) log.textContent = 'AI đang phân tích phụ đề để tìm đoạn nổi bật...';
    const transcript = t1.map((c) => `[${c.start.toFixed(1)}s - ${(c.start + c.duration).toFixed(1)}s] ${c.text}`).join('\n');
    const prompt = `Phân tích danh sách phụ đề sau và chọn 3 đến 6 đoạn hay nhất để cắt video ngắn. Trả về DUY NHẤT JSON dạng mảng: [{"start":0,"end":5,"title":"Tiêu đề ngắn","reason":"Lý do ngắn gọn"}].\n\n${transcript}`;
    try {
      const res = await callAi('script', (cfg) => api.generateText({
        ...cfg,
        prompt,
        systemInstruction: 'Chỉ trả về JSON mảng hợp lệ, không kèm markdown.'
      }));
      const raw = String(res.text || '').replace(/```json|```/g, '').trim();
      const match = raw.match(/\[[\s\S]*\]/);
      const parsed = JSON.parse(match ? match[0] : raw);
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Không tìm thấy đoạn nổi bật');
      state.smartCuts = parsed.slice(0, 6).map((x) => ({
        start: Math.max(0, Number(x.start) || 0),
        end: Math.max(0.5, Number(x.end) || 3),
        title: String(x.title || 'Đoạn nổi bật'),
        reason: String(x.reason || '')
      }));
      renderMediaPanel();
      showToast(`AI đã gợi ý ${state.smartCuts.length} đoạn cắt nổi bật`);
    } catch (err) {
      if (log) log.textContent = `Lỗi AI Smart Cut: ${err.message}`;
      showToast(`Lỗi AI Smart Cut: ${err.message}`);
    }
  }

  async function runBatchTranslateCaptions() {
    const t1 = state.clips.filter((c) => c.track === 'T1').sort((a, b) => a.start - b.start);
    if (t1.length === 0) return showToast('Chưa có phụ đề trên T1 để dịch');
    const targetLang = ($('captionTranslateLang')?.value) || 'English';
    const log = $('captionStatusLog');
    if (log) log.textContent = `Đang dịch ${t1.length} dòng phụ đề sang ${targetLang}...`;
    pushHistory();
    try {
      const chunkSize = 40;
      for (let i = 0; i < t1.length; i += chunkSize) {
        const chunk = t1.slice(i, i + chunkSize);
        const linesPayload = chunk.map((c, idx) => `${idx + 1}. ${c.text}`).join('\n');
        const prompt = `Dịch chính xác ${chunk.length} dòng phụ đề sau sang ${targetLang}. Giữ nguyên số thứ tự 1..${chunk.length}, mỗi dòng một câu dịch tự nhiên, chỉ trả về JSON mảng chuỗi ["...", "..."].\n\n${linesPayload}`;
        const res = await callAi('script', (cfg) => api.generateText({
          ...cfg,
          prompt,
          systemInstruction: 'Chỉ trả về JSON mảng chuỗi cùng độ dài với đầu vào.'
        }));
        const raw = String(res.text || '').replace(/```json|```/g, '').trim();
        const match = raw.match(/\[[\s\S]*\]/);
        const arr = JSON.parse(match ? match[0] : raw);
        if (Array.isArray(arr)) {
          chunk.forEach((c, idx) => {
            if (arr[idx]) {
              Motion.setText(c, String(arr[idx]).trim());
              c.name = c.text.slice(0, 28);
            }
          });
        }
      }
      renderTimeline();
      renderMediaPanel();
      renderPreview();
      if (log) log.textContent = `Đã dịch xong ${t1.length} dòng sang ${targetLang}`;
      showToast(`Đã dịch ${t1.length} dòng phụ đề sang ${targetLang}`);
    } catch (err) {
      if (log) log.textContent = `Lỗi dịch phụ đề: ${err.message}`;
      showToast(`Lỗi dịch phụ đề: ${err.message}`);
    }
  }

  function exportTranscript(fmt) {
    const t1 = state.clips.filter((c) => c.track === 'T1').sort((a, b) => a.start - b.start);
    if (t1.length === 0) return showToast('Chưa có phụ đề trên T1 để xuất Transcript');
    const base = (state.project.name || 'FrameLab').replace(/[^a-zA-Z0-9_-]+/g, '_');
    let content = '';
    let mime = 'text/plain;charset=utf-8';
    let ext = 'txt';
    if (fmt === 'json') {
      content = JSON.stringify(t1.map((c) => ({
        start: Number(c.start.toFixed(3)),
        end: Number((c.start + c.duration).toFixed(3)),
        duration: Number(c.duration.toFixed(3)),
        text: c.text || ''
      })), null, 2);
      mime = 'application/json;charset=utf-8';
      ext = 'json';
    } else {
      content = t1.map((c) => `[${formatMmSs(c.start)} -> ${formatMmSs(c.start + c.duration)}] ${c.text || ''}`).join('\n');
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base}-transcript.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Đã lưu Transcript định dạng .${ext.toUpperCase()}`);
  }

  async function runAnalyzeAudioAi(clip) {
    if (!['video', 'audio'].includes(clip.type) || !clip.filePath) return showToast('Hãy chọn clip video hoặc âm thanh để phân tích');
    const btn = $('btnAnalyzeAudioAi');
    if (btn) { btn.disabled = true; btn.textContent = 'Đang phân tích…'; }
    try {
      // Chỉ đo đoạn clip đang dùng, không nạp cả video dài vào bộ nhớ
      const { from, dur } = fxRange(clip);
      const cut = await api.extractAudio({ inputPath: clip.filePath, startSec: from, durationSec: Math.min(300, dur) });
      if (!cut.ok) throw new Error(cut.error);
      const { pcm, sampleRate } = await Pro.decodeUrlToMonoPCM(toFileUrl(cut.audioPath), 16000);
      const stats = Pro.acousticStats(pcm, sampleRate);
      const highNoise = stats.snrDb < 18;
      const quiet = stats.rmsDb < -22;

      pushHistory('Tự chỉnh âm thanh');
      clip.denoise = highNoise || stats.noiseDb > -48;
      clip.dnLevel = highNoise ? 75 : 45;
      clip.hpFreq = stats.noiseDb > -45 ? 110 : 85;
      clip.voiceEnhance = true;
      clip.voiceMode = quiet ? 'podcast' : 'auto';
      clip.voiceAmt = quiet ? 75 : 55;
      clip.audioBypass = false;

const summary = `Giọng ${stats.rmsDb} dB, nền ồn ${stats.noiseDb} dB. ${clip.denoise ? `Đã bật lọc ồn mức ${clip.dnLevel}` : 'Nền sạch, không cần lọc ồn'}, làm rõ giọng ${clip.voiceAmt}.`;
      state.audioDiagnosis[clip.id] = summary;
      scheduleAutosave();
    } catch (err) {
      showToast(`Không thể phân tích âm thanh: ${err.message}`);
    }
    renderInspector();
  }

  // Tách giọng chỉ còn một bộ máy AI, gọi được từ bảng Âm thanh, menu chuột phải và tab Công cụ
  function splitVoiceAi() {
    if (Tools.busy()) return showToast('Đang có một công cụ chạy');
    setActiveTab('tools');
    Tools.run('tach-giong', {});
  }

  // Lọc ồn mức Kỹ cho một clip, dùng cho AI Editor và cầu nối Agent
  async function runSpectralDenoiseClip(clip) {
    if (!clip || !['video', 'audio'].includes(clip.type)) return showToast('Hãy chọn clip video hoặc âm thanh để lọc ồn');
    pushHistory('Giảm tiếng ồn');
    clip.denoise = true;
    clip.denoiseMode = 'deep';
    scheduleAutosave();
    renderInspector();
    showFx();
  }

  let shortcutOf = () => '';
  function closeClipContextMenu() {
    const m = $('clipContextMenu');
    if (m) m.classList.remove('open');
  }

  function openClipContextMenu(e, clip) {
    e.preventDefault();
    e.stopPropagation();
    if (getSelectedClips().some((c) => c.id === clip.id)) state.selectedClipId = clip.id;
    else setSelection([clip.id]);
    renderTimeline();
    renderInspector();

    const menu = $('clipContextMenu');
    const hasAttrs = Boolean(state.clipboardAttrs);
    const media = clip.type === 'video' || clip.type === 'audio';
    const sound = media && Boolean(clip.filePath) && clip.hasAudio !== false;
    const styled = media || clip.type === 'image';
    const key = (id) => shortcutOf(id);
    // Chỉ hiện việc làm được với loại clip này; phím tắt lấy từ Cài đặt nên đổi phím thì menu đổi theo
    const items = [
      { act: 'copy', label: 'Sao chép', kbd: key('copy_clip') },
      { act: 'cut', label: 'Cắt', kbd: key('cut_clip') },
      ...(styled ? [{ act: 'copy-attrs', label: 'Sao chép thuộc tính', kbd: key('copy_attrs') }, { act: 'paste-attrs', label: 'Dán thuộc tính', kbd: key('paste_attrs'), disabled: !hasAttrs }] : []),
      { act: 'delete', label: 'Xóa', kbd: key('delete_clip') },
      { sep: true },
      ...(clip.type === 'video' ? [{ act: 'split-scene', label: 'Tách cảnh tự động' }] : []),
      ...(sound ? [{ act: 'transcribe', label: 'Bản chép lời' }, { act: 'isolate-voice', label: 'Tách giọng và nhạc' }] : []),
      ...(clip.type === 'video' && sound ? [{ act: 'extract-audio', label: 'Trích xuất âm thanh', kbd: key('extract_audio') }] : []),
      ...(media || clip.type === 'image' ? [{ act: 'gen-audio', label: 'Tạo nhạc bằng AI' }, { sep: true }] : []),
      ...(styled && clip.type !== 'audio' ? [{ act: 'export-sel', label: 'Xuất clip đã chọn' }] : []),
      { act: 'disable', label: clip.disabled ? 'Kích hoạt lại clip' : 'Vô hiệu hoá clip', kbd: key('toggle_disable') },
      ...(styled ? [{ act: 'replace', label: 'Thay thế clip' }, { act: 'open-folder', label: 'Mở vị trí tệp', disabled: !clip.filePath }] : [])
    ].filter((x, i, all) => !x.sep || (i > 0 && !all[i - 1].sep && i < all.length - 1));
    menu.innerHTML = items.map((it) => {
      if (it.sep) return '<div class="ctx-sep"></div>';
      const badge = it.badge ? `<span class="ctx-badge">${it.badge}</span>` : '';
      return `<button class="ctx-item ${it.disabled ? 'disabled' : ''}" data-ctx="${it.act}"><span>${it.label}${badge}</span><span class="kbd-hint">${it.kbd || ''}</span></button>`;
    }).join('');

    menu.classList.add('open');
    menu.style.left = `${Math.max(8, Math.min(e.clientX, window.innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(e.clientY, window.innerHeight - menu.offsetHeight - 8))}px`;

    menu.querySelectorAll('[data-ctx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const act = btn.dataset.ctx;
        closeClipContextMenu();
        if (act === 'copy') copySelectedClip();
        else if (act === 'cut') cutSelectedClip();
        else if (act === 'copy-attrs') copyClipAttributes();
        else if (act === 'paste-attrs') pasteClipAttributes();
        else if (act === 'delete') deleteSelectedClip();
        else if (act === 'split-scene') $('btnDetectScenes').click();
        else if (act === 'transcribe') { setActiveTab('captions'); runAutoCaptions(); }
        else if (act === 'gen-audio') { Tools.open('nhac-ai'); setActiveTab('tools'); }
        else if (act === 'isolate-voice') splitVoiceAi();
        else if (act === 'extract-audio') extractAudioFromSelectedClip();
        else if (act === 'compound') { clip.name = `[Ghép] ${clip.name.replace(/^\[Ghép\]\s*/, '')}`; renderTimeline(); showToast('Đã tạo clip ghép dự án con'); }
        else if (act === 'save-preset') {
          state.savedPresets.push({ name: `Kiểu ${state.savedPresets.length + 1}`, adjust: JSON.parse(JSON.stringify(clip.adjust || {})) });
          showToast(`Đã lưu kiểu cài sẵn số ${state.savedPresets.length}`);
        }
        else if (act === 'export-sel') openExportModal(getSelectedClips().map((x) => x.id));
        else if (act === 'disable') toggleDisableSelectedClip();
        else if (act === 'replace') replaceSelectedClipMedia();
        else if (act === 'open-folder' && api && clip.filePath) api.openInExplorer(clip.filePath);
      });
    });
  }

  // ===== IMPORT & VOICE RECORDING =====
  async function handleImportMedia() {
    if (api) {
      const files = await api.openMediaDialog();
      if (files && files.length > 0) {
        addMediaItems(files);
        showToast(`Đã nhập ${files.length} tệp phương tiện`);
      }
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'video/*,audio/*,image/*';
    input.onchange = () => {
      const items = Array.from(input.files || []).map((f) => ({
        name: f.name,
        filePath: f.path || '',
        objectUrl: URL.createObjectURL(f)
      }));
      addMediaItems(items);
    };
    input.click();
  }

  const SUPPORTED_DROP_EXT = /\.(mp4|mov|mkv|webm|avi|m4v|mp3|wav|aac|m4a|ogg|flac|jpg|jpeg|png|webp|gif|bmp)$/i;

  async function importDroppedFiles(fileList, autoAddToTimeline = false, dropSec = null, track = null) {
    const rawFiles = Array.from(fileList || []).filter((f) => {
      if (!f || !f.name) return false;
      return SUPPORTED_DROP_EXT.test(f.name) || /^(video|audio|image)\//i.test(f.type || '');
    });
    if (rawFiles.length === 0) return [];
    const beforeCount = state.mediaLibrary.length;
    const items = [];
    for (const f of rawFiles) {
      const realPath = (api && api.getPathForFile ? api.getPathForFile(f) : '') || f.path || '';
      let probe = null;
      if (api && realPath) probe = await api.probeMedia(realPath).catch(() => null);
      items.push({ name: f.name, filePath: realPath, objectUrl: realPath ? '' : URL.createObjectURL(f), probe });
    }
    const resolvedMedia = addMediaItems(items);
    const newlyAddedCount = state.mediaLibrary.length - beforeCount;
    if (autoAddToTimeline && resolvedMedia.length > 0) {
      let cursor = dropSec !== null ? Math.max(0, dropSec) : null;
      if (track && cursor !== null) addManyMedia(resolvedMedia.map((m) => m.id), cursor, track);
      else resolvedMedia.forEach((m) => {
        addMediaToTimeline(m.id, cursor);
        if (cursor !== null) cursor += Number(m.duration || 5);
      });
      showToast(`Đã đưa ${resolvedMedia.length} tệp lên dòng thời gian`);
    } else if (newlyAddedCount > 0) {
      showToast(`Đã thả ${newlyAddedCount} tệp vào kho phương tiện`);
    } else if (resolvedMedia.length > 0) {
      showToast('Tệp đã có sẵn trong kho phương tiện');
    }
    return resolvedMedia;
  }

  async function handleFileDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget && e.currentTarget.classList) e.currentTarget.classList.remove('dragover');
    if (extractInternalMediaId(e)) {
      activeInternalDragMediaId = null;
      return;
    }
    if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    await importDroppedFiles(e.dataTransfer.files, false);
  }

  function arrayBufferToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  let recTimerId = null;
  let recStartedAt = 0;

  function updateRecordUiState() {
    const btnTl = $('btnRecordVoice');
    if (btnTl) btnTl.classList.toggle('recording', state.isRecording);
    if (state.isRecording) {
      const sec = Math.floor((Date.now() - recStartedAt) / 1000);
      if (btnTl) btnTl.title = `Đang ghi âm ${formatMmSs(sec)} - bấm để dừng`;
    } else if (btnTl) {
      btnTl.title = 'Ghi âm thuyết minh trực tiếp';
    }
  }

  const screenRec = { rec: null, fileId: '', writes: Promise.resolve(), timerId: null, mode: 'screen', sourceId: '', sources: [], isStarting: false };

  function paintScreenSources() {
    const grid = $('screenSourcesGrid');
    document.querySelectorAll('[data-recmode]').forEach((b) => b.classList.toggle('active', b.dataset.recmode === screenRec.mode));
    if (screenRec.mode === 'region') {
      grid.innerHTML = '<div class="rec-region-hint">Bấm Bắt đầu rồi kéo chuột chọn vùng cần ghi</div>';
      return;
    }
    const list = screenRec.sources.filter((s) => s.isScreen === (screenRec.mode === 'screen'));
    if (!list.some((s) => s.id === screenRec.sourceId)) screenRec.sourceId = list[0] ? list[0].id : '';
    grid.innerHTML = list.length === 0
      ? '<div class="rec-region-hint">Không có cửa sổ nào đang mở</div>'
      : list.map((s) => `
        <button type="button" class="screen-source-card ${s.id === screenRec.sourceId ? 'active' : ''}" data-screen-src="${escapeHtml(s.id)}">
          <img class="screen-source-thumb" src="${escapeHtml(s.thumbnail)}" alt="" />
          <div class="screen-source-name">${escapeHtml(s.name)}</div>
        </button>`).join('');
    grid.querySelectorAll('[data-screen-src]').forEach((btn) => btn.addEventListener('click', () => { screenRec.sourceId = btn.dataset.screenSrc; paintScreenSources(); }));
  }

  async function loadScreenSources() {
    screenRec.sources = (api && await api.listScreenSources().catch(() => [])) || [];
    paintScreenSources();
  }

  async function openScreenRecModal() {
    const s = state.settings;
    $('chkScreenMic').checked = s.screenRecMic !== false;
    $('chkScreenSystem').checked = s.screenRecSystem !== false;
    $('chkScreenCam').checked = s.screenRecCam === true;
    $('chkScreenMinOnRec').checked = s.screenRecMinOnRec !== false;
    const resTxt = s.screenRecRes === 'source' ? 'Nguyên bản' : `${s.screenRecRes || '1080'}P`;
    $('screenRecSpecSummary').textContent = `${resTxt} · ${Number(s.screenRecFps) || 30}fps`;
    openModal('screenRecModal');
    await loadScreenSources();
  }

  function pushRecState(text = null) {
    const { rec } = screenRec;
    if (!rec) return;
    api.recPushState({ text: text || formatMmSs(rec.elapsed()), paused: screenRec.paused, webcam: rec.hasWebcam() });
  }

  async function endScreenRec(restore = true) {
    clearInterval(screenRec.timerId);
    screenRec.rec = null;
    screenRec.isStarting = false;
    state.isScreenRecording = false;
    await api.recHideBar(restore).catch(() => {});
    renderMediaPanel();
  }

  async function startScreenRecording() {
    if (!api || state.isScreenRecording || screenRec.isStarting) return;
    const s = state.settings;
    const opts = { mic: $('chkScreenMic').checked, system: $('chkScreenSystem').checked, webcam: $('chkScreenCam').checked };
    const minimize = $('chkScreenMinOnRec').checked;
    Object.assign(s, { screenRecMic: opts.mic, screenRecSystem: opts.system, screenRecCam: opts.webcam, screenRecMinOnRec: minimize });
    api.saveConfig({ settings: s }).catch(() => {});
    if (screenRec.mode !== 'region' && !screenRec.sourceId) return showToast('Chọn một màn hình hoặc cửa sổ');
    screenRec.isStarting = true;
    closeModal('screenRecModal');
    try {
      await api.recKeepAwake();
      if (minimize) { api.minimize(); await new Promise((r) => setTimeout(r, 350)); }
      let target = { sourceId: screenRec.sourceId, crop: null };
      if (screenRec.mode === 'region') {
        target = await api.recPickRegion();
        if (!target) return await endScreenRec();
      }
      const firstScreen = screenRec.sources.find((x) => x.isScreen);
      const maxH = { 720: 720, 1080: 1080, 1440: 1440 }[s.screenRecRes || '1080'] || 0;
      screenRec.paused = false;
      screenRec.writes = Promise.resolve();
      screenRec.fileId = await api.recFileOpen();
      const fileId = screenRec.fileId;
      screenRec.rec = window.FrameLabRecorder.createRecorder({
        fps: Number(s.screenRecFps) || 30,
        maxH,
        bitrate: Number(s.screenRecBitrate) || 4500000,
        // Ghi dần xuống đĩa nên quay lâu không đầy bộ nhớ
        onChunk: (blob) => { screenRec.writes = screenRec.writes.then(async () => api.recFileAppend(fileId, new Uint8Array(await blob.arrayBuffer()))); },
        onWarn: showToast,
        onSourceEnded: () => showToast('Cửa sổ đang ghi đã đóng')
      });
      await api.recShowBar();
      for (let sec = Math.max(0, Number(s.screenRecCountdown ?? 3)); sec >= 1; sec--) {
        pushRecState(`Bắt đầu sau ${sec}`);
        await new Promise((r) => setTimeout(r, 1000));
      }
      await screenRec.rec.start({ ...target, screenId: firstScreen && firstScreen.id, ...opts });
      state.isScreenRecording = true;
      screenRec.isStarting = false;
      screenRec.timerId = setInterval(() => pushRecState(), 250);
      renderMediaPanel();
    } catch (err) {
      if (screenRec.fileId) api.recFileClose(screenRec.fileId, '').catch(() => {});
      await endScreenRec();
      showToast(`Không thể ghi màn hình: ${err.message}`);
    }
  }

  async function onRecControl(msg) {
    const { rec } = screenRec;
    if (!rec || !state.isScreenRecording) return;
    if (msg.act === 'stop') return stopScreenRecording();
    if (msg.act === 'pause') screenRec.paused = rec.togglePause();
    else if (msg.act === 'cam') await rec.setWebcam(!rec.hasWebcam());
    else if (msg.act === 'switch') await rec.switchSource(msg.sourceId, msg.crop).catch(() => showToast('Không mở được nguồn này'));
    pushRecState();
  }

  async function stopScreenRecording() {
    const { rec, fileId } = screenRec;
    if (!rec || !state.isScreenRecording) return;
    state.isScreenRecording = false;
    const durSec = await rec.stop();
    await endScreenRec();
    showToast('Đang lưu tệp ghi màn hình...');
    await screenRec.writes.catch(() => {});
    const filename = `GhiManHinh_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.webm`;
    const saved = await api.recFileClose(fileId, filename).catch(() => null);
    if (!saved || !saved.ok) return showToast('Không lưu được bản ghi');
    const [added] = addMediaItems([{ name: filename, filePath: saved.filePath, type: 'video', duration: saved.probe ? 0 : durSec, probe: saved.probe }]);
    if (added && state.settings.screenRecAutoTimeline !== false) addMediaToTimeline(added.id);
    setActiveTab('media');
    saveCurrentProjectSilently().catch(() => {});
    showToast('Đã lưu bản ghi màn hình');
  }

  async function toggleVoiceRecording() {
    if (state.isRecording && state.recorder) {
      try { state.recorder.stop(); } catch (_) {}
      state.isRecording = false;
      if (recTimerId) { clearInterval(recTimerId); recTimerId = null; }
      updateRecordUiState();
      renderMediaPanel();
      return;
    }
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return showToast('Thiết bị không hỗ trợ ghi âm micro');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      let mime = '';
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mime = 'audio/webm;codecs=opus';
        else if (MediaRecorder.isTypeSupported('audio/webm')) mime = 'audio/webm';
      }
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recStartedAt = Date.now();
      rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const recDur = Math.max(0.5, (Date.now() - recStartedAt) / 1000);
        const blob = new Blob(chunks, { type: mime || 'audio/webm' });
        let filePath = '';
        let probe = null;
        if (api && api.saveMediaBuffer) {
          try {
            const buf = await blob.arrayBuffer();
            const b64 = arrayBufferToBase64(buf);
            const saved = await api.saveMediaBuffer({ filename: `ghi_am_${Date.now()}.webm`, base64: b64 });
            filePath = saved.filePath || '';
            probe = saved.probe || null;
          } catch (saveErr) {
            showToast(`Lỗi lưu tệp ghi âm: ${saveErr.message}`);
          }
        }
        const stamp = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/:/g, '-');
        addMediaItems([{ name: `Ghi âm ${stamp}.webm`, type: 'audio', filePath, objectUrl: filePath ? '' : URL.createObjectURL(blob), duration: (probe && probe.duration) || recDur, probe }]);
        const added = state.mediaLibrary[state.mediaLibrary.length - 1];
        if (added) addMediaToTimeline(added.id, state.currentTime);
        showToast('Đã lưu bản ghi âm và đưa lên track A1');
      };
      state.recorder = rec;
      state.isRecording = true;
      rec.start(250);
      recTimerId = setInterval(updateRecordUiState, 500);
      updateRecordUiState();
      renderMediaPanel();
      showToast('Đang ghi âm micro... bấm lại nút Ghi để dừng');
    } catch (err) {
      state.isRecording = false;
      updateRecordUiState();
      showToast(`Không mở được micro: ${err.message}`);
    }
  }

  // ===== AI SETTINGS: FREE ONLY + DAILY USAGE COUNTER =====
  function updateAiStatusPill() {
    if (aiEditorCtrl) aiEditorCtrl.refreshModelPill();
    const gCount = (state.aiConfig.discoveredModels.gemini || []).length;
    const qCount = (state.aiConfig.discoveredModels.groq || []).length;
    const totals = getProviderTotalsToday();
    const dot = $('aiGlobalDot');
    const lbl = $('aiStatusLabel');

    if ($('geminiTodayTotal')) $('geminiTodayTotal').textContent = `${totals.gemini} lượt`;
    if ($('groqTodayTotal')) $('groqTodayTotal').textContent = `${totals.groq} lượt`;

    if (gCount > 0 || qCount > 0) {
      dot.className = 'status-dot ok';
      const modeTag = state.aiConfig.freeOnly ? 'AI Miễn phí' : 'AI Tất cả';
      lbl.textContent = `${modeTag} · Hôm nay: ${totals.total} lượt`;
    } else if (state.aiConfig.claudeKey && (state.aiConfig.discoveredModels.claude || []).length) {
      dot.className = 'status-dot ok';
      lbl.textContent = 'AI: Claude';
    } else if (state.aiConfig.geminiKey || state.aiConfig.groqKey || state.aiConfig.claudeKey) {
      dot.className = 'status-dot warn';
      lbl.textContent = 'AI: Cần kiểm tra';
    } else {
      dot.className = 'status-dot';
      lbl.textContent = 'AI: Chưa gắn key';
    }
    if ($('homeAiDot')) $('homeAiDot').className = dot.className;
    if ($('homeAiLabel')) $('homeAiLabel').textContent = lbl.textContent;
  }

  function renderAiAssignmentTable() {
    ensureFreshUsageCycle();
    const tbody = $('aiAssignTbody');
    const allModels = [
      ...(state.aiConfig.discoveredModels.gemini || []).map((m) => ({ ...m, provider: 'gemini' })),
      ...(state.aiConfig.discoveredModels.groq || []).map((m) => ({ ...m, provider: 'groq' })),
      ...(state.aiConfig.claudeKey ? state.aiConfig.discoveredModels.claude || [] : []).map((m) => ({ ...m, provider: 'claude' }))
    ];

    tbody.innerHTML = Router.FEATURE_DEFS.map((feat) => {
      const assign = state.aiConfig.assignments[feat.id] || {};
      const candidates = Router.getCandidatesForFeature(feat.id, allModels, {
        freeOnly: state.aiConfig.freeOnly,
        usageMap: state.aiConfig.dailyUsage.counts
      });
      const currentVal = assign.provider && assign.model ? `${assign.provider}::${assign.model}` : '';

      const optionsHtml = candidates.length > 0
        ? candidates.map((c) => {
            const val = `${c.provider}::${c.id}`;
            const limitTag = c.rpd === null ? 'Không giới hạn' : `${c.rpd}/ngày`;
            const tierTag = c.isFree ? 'Miễn phí' : 'Trả phí';
            return `<option value="${escapeHtml(val)}" ${val === currentVal ? 'selected' : ''}>[${c.provider.toUpperCase()} · ${tierTag}] ${escapeHtml(c.id)} · ${limitTag}</option>`;
          }).join('')
        : '<option value="">Chưa có model phù hợp</option>';

      const used = Number(assign.usedToday) || 0;
      const limit = assign.rpd;
      const pct = (limit && limit > 0) ? Math.min(100, Math.round((used / limit) * 100)) : 0;
      const levelClass = (limit && used >= limit) ? 'full' : (limit && pct >= 80 ? 'warn' : '');
      const quotaText = assign.model ? Router.formatQuotaLabel(used, limit) : '--';
      const tierBadge = assign.model
        ? `<span class="tier-chip ${assign.isFree ? 'free' : 'paid'}">${assign.isFree ? 'Miễn phí' : 'Trả phí'}</span>`
        : '';

      return `
        <tr>
          <td>
            <div style="font-weight:500;">${feat.name}</div>
            <div style="font-size:10.5px;color:var(--text-muted);">${feat.desc}</div>
          </td>
          <td>
            <select class="select-input ai-feat-select" data-feat="${feat.id}">${optionsHtml}</select>
          </td>
          <td>
            <div class="quota-cell">
              <span class="quota-text ${levelClass}">${quotaText}</span>
              ${limit ? `<div class="quota-mini-bar"><div class="quota-mini-fill ${levelClass}" style="width:${pct}%;"></div></div>` : ''}
            </div>
          </td>
          <td style="font-size:11px;">
            ${tierBadge}
            <div style="margin-top:3px;color:${assign.exhausted ? 'var(--red)' : (assign.model ? 'var(--green)' : 'var(--text-muted)')};">
              ${assign.exhausted ? 'Hết lượt ngày' : (assign.model ? (assign.auto ? 'Tự động' : 'Thủ công') : 'Chưa sẵn sàng')}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.ai-feat-select').forEach((sel) => {
      sel.addEventListener('change', () => {
        const featId = sel.dataset.feat;
        const [provider, model] = sel.value.split('::');
        if (provider && model) {
          const q = Router.getModelQuotaInfo(provider, model);
          const rec = state.aiConfig.dailyUsage.counts[Router.usageKey(provider, model)] || {};
          const used = Number(rec.used) || 0;
          const limit = rec.limit !== undefined ? rec.limit : q.rpd;
          state.aiConfig.assignments[featId] = {
            provider,
            model,
            auto: false,
            isFree: q.isFree,
            rpd: limit,
            usedToday: used,
            exhausted: limit !== null && limit !== undefined && used >= limit
          };
          renderAiAssignmentTable();
          renderMediaPanel();
        }
      });
    });
  }

  async function testProvider(provider) {
    const key = $(`${provider}KeyInput`).value.trim();
    const statusEl = $(`${provider}ConnStatus`);
    if (!key) {
      statusEl.style.color = 'var(--amber)';
      statusEl.textContent = 'Vui lòng nhập API Key';
      return;
    }
    statusEl.style.color = 'var(--cyan)';
    statusEl.textContent = 'Đang kiểm tra kết nối và quét model...';

    try {
      if (!api) throw new Error('Cần chạy trong ứng dụng FrameLab Electron để gọi API trực tiếp.');
      const res = provider === 'gemini' ? await api.testGemini(key) : (provider === 'claude' ? await api.testClaude(key) : await api.testGroq(key));

      if (!res.ok) {
        statusEl.style.color = 'var(--red)';
        statusEl.textContent = `Lỗi: ${res.error}`;
        return;
      }

      if (provider === 'gemini') {
        state.aiConfig.geminiKey = key;
        state.aiConfig.discoveredModels.gemini = res.models;
      } else {
        state.aiConfig[`${provider}Key`] = key;
        state.aiConfig.discoveredModels[provider] = res.models;
      }

      const freeCount = res.models.filter((m) => Router.getModelQuotaInfo(provider, m.id).isFree).length;
      recomputeAiAssignments();

      statusEl.style.color = 'var(--green)';
      statusEl.textContent = provider === 'claude' ? `Kết nối thành công · ${res.count} model · ${res.latencyMs}ms` : `Kết nối thành công · ${freeCount} miễn phí / ${res.count} tổng · ${res.latencyMs}ms`;
      updateAiStatusPill();
      renderAiAssignmentTable();
      renderMediaPanel();
      showToast(provider === 'claude' ? 'Đã kết nối Claude, dùng cho Xưởng cảnh và dựng cả video' : `Đã quét ${res.count} model từ ${provider.toUpperCase()} và tự gán bản miễn phí tối ưu`);
    } catch (err) {
      statusEl.style.color = 'var(--red)';
      statusEl.textContent = `Lỗi: ${err.message}`;
    }
  }

  function getAiCandidates(featureId, waitable = false) {
    recomputeAiAssignments();
    const allModels = ['gemini', 'groq', 'claude'].flatMap((provider) => (state.aiConfig[`${provider}Key`]
      ? (state.aiConfig.discoveredModels[provider] || []).map((m) => ({ ...m, provider }))
      : []));
    const list = Router.getCandidatesForFeature(featureId, allModels, {
      freeOnly: state.aiConfig.freeOnly,
      usageMap: state.aiConfig.dailyUsage.counts
    });
    const assign = state.aiConfig.assignments[featureId] || {};
    const first = list.filter((c) => c.provider === assign.provider && c.id === assign.model);
    if (waitable) return [...first, ...list.filter((c) => !first.includes(c))].filter((c) => !c.spent).sort((a, b) => Number(a.exhausted) - Number(b.exhausted));
    const rest = list.filter((c) => !first.includes(c) && !c.exhausted);
    return [...first.filter((c) => !c.exhausted), ...rest, ...first.filter((c) => c.exhausted)];
  }

  async function markAiBlocked(provider, model, err) {
    Router.markModelBlocked(state.aiConfig.dailyUsage.counts, provider, model, err);
    if (api) await api.saveConfig({ dailyUsage: state.aiConfig.dailyUsage }).catch(() => {});
  }

  // Gọi AI cho một tính năng; chỉ lỗi 429 và 503 mới đánh dấu model và xoay sang model kế tiếp
  const aiPacer = Router.createPacer();
  async function callAi(featureId, call, { tokens = 1000, onWait, halted } = {}) {
    const queue = getAiCandidates(featureId);
    // Whisper trên máy: dùng khi người dùng chọn, hoặc khi chưa gắn key nào
    if (featureId === 'stt' && ExtPanel && ExtPanel.whisperReady() && (state.settings.sttLocal || !queue.length)) {
      const res = await call({ provider: 'whisper', model: 'trên máy' });
      if (res && res.ok) return { ...res, usedModel: 'Whisper' };
      throw new Error((res && res.error) || 'Whisper không nghe được đoạn này');
    }
    if (queue.length === 0) {
      openModal('aiModal');
      throw new Error('Chưa có model AI phù hợp. Hãy gắn Gemini hoặc Groq API Key và bấm Kiểm tra kết nối.');
    }
    // Model đang nghỉ ngắn vẫn giữ trong danh sách để chờ, chỉ bỏ model hết lượt cả ngày
    const pool = getAiCandidates(featureId, true);
    const { res, used } = await aiPacer.run(pool.length ? pool : queue, async (cand) => {
      const got = await call({ provider: cand.provider, model: cand.id, apiKey: state.aiConfig[`${cand.provider}Key`] });
      if (got && got.ok) await recordAiUsage(cand.provider, cand.id, got.rateLimit || null);
      return got;
    }, { cost: () => tokens, onWait, halted, onBusy: (cand, err) => markAiBlocked(cand.provider, cand.id, err) });
    return { ...res, usedModel: used.id };
  }

  const captionSize = () => CaptionSplit.get(state.settings.captionSize);

  // Tính điểm ngắt cho từng câu: AI ngắt theo nghĩa nếu máy có key, câu nào AI trả sai thì dùng cách ngắt có sẵn
  async function planCaptionSplit(texts, size) {
    const plan = texts.map((t) => CaptionSplit.sizesOf(t.trim().split(/\s+/), size));
    const long = plan.map((p, i) => i).filter((i) => plan[i].length > 1);
    if (!getAiCandidates('script').length) return plan;
    try {
      for (let i = 0; i < long.length; i += 60) {
        const part = long.slice(i, i + 60);
        const ask = part.map((k) => texts[k].trim());
        const res = await callAi('script', (cfg) => api.generateText({ ...cfg, ...CaptionSplit.buildAiPrompt(ask, size) }));
        CaptionSplit.parseAiReply(res.text, ask, size).forEach((p, k) => { if (p) plan[part[k]] = p; });
      }
    } catch (_) { /* AI lỗi hoặc hết lượt thì giữ cách ngắt có sẵn */ }
    return plan;
  }

  const newCaptionId = () => `cap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Chọn nhiều câu thì tách các câu đó; bật đồng bộ hoặc chưa chọn gì thì tách cả lớp chú thích
  async function splitCaptions() {
    if (state.captionSplitting) return;
    const size = captionSize();
    const cur = getSelectedClip();
    const pool = cur && cur.type === 'text' ? getTextTargets(cur) : state.clips.filter((c) => c.type === 'text' && c.caption);
    const targets = pool.filter((c) => !cur || !cur.caption || c.caption).filter((c) => c.text.trim().split(/\s+/).length > size.max);
    if (!targets.length) return showToast('Không có câu nào dài hơn mức đã chọn');
    const texts = targets.map((c) => c.text);
    state.captionSplitting = true;
    renderMediaPanel();
    const plan = await planCaptionSplit(texts, size);
    state.captionSplitting = false;
    // Trong lúc chờ AI người dùng có thể đã sửa hoặc xóa câu
    const ready = targets.map((c, i) => [state.clips.find((x) => x.id === c.id), plan[i], texts[i]]).filter(([c, , t]) => c && c.text === t);
    if (ready.length) pushHistory('Tách câu');
    let made = 0;
    ready.forEach(([c, sizes]) => {
      const parts = CaptionSplit.splitClip(c, sizes, newCaptionId);
      state.clips.splice(state.clips.indexOf(c), 1, ...parts);
      made += parts.length;
    });
    scheduleAutosave();
    renderTimeline();
    renderMediaPanel();
    renderInspector();
    renderPreview();
    showToast(`Đã tách ${ready.length} câu thành ${made} câu ngắn`);
  }

  // Đưa lời nhận được của một clip thành các dòng chú thích
  async function placeCaptions(clip, segments) {
    const size = captionSize();
    const plan = size.max ? await planCaptionSplit(segments.map((s) => s.text), size) : [];
    const rate = clip.speed || 1;
    let made = 0;

    pushHistory();
    setSyncText(true);
    segments.forEach((seg, i) => {
      const line = {
        id: newCaptionId(),
        type: 'text',
        track: 'T1',
        name: seg.text.slice(0, 26),
        text: seg.text,
        start: clip.start + seg.start / (clip.speed || 1),
        duration: seg.duration / (clip.speed || 1),
        ...plainTextStyle(),
        caption: true,
        fontSize: 36,
        wrapWidth: 90,
        yPos: 78
      };
      if (seg.words) line.words = seg.words.map((w) => ({ word: w.word, start: clip.start + w.start / rate, end: clip.start + w.end / rate }));
      const parts = plan[i] ? CaptionSplit.splitClip(line, plan[i], newCaptionId) : [line];
      state.clips.push(...parts);
      made += parts.length;
    });
    return made;
  }

  // ===== AI FEATURE RUNNERS =====
  // Agent gọi thì bảng Chú thích có thể chưa mở nên các ô của bảng không có
  async function runAutoCaptions({ agent = false } = {}) {
    const log = $('captionStatusLog') || {};
    try {
      const clip = getSelectedClip() || state.clips.find((c) => c.type === 'video' || c.type === 'audio');
      if (!clip || !clip.filePath) {
        throw new Error('Hãy chọn một clip video hoặc âm thanh trên dòng thời gian');
      }
      log.textContent = 'Đang tách âm thanh bằng FFmpeg...';
      const extracted = await api.extractAudio({
        inputPath: clip.filePath,
        startSec: clip.trimStart || 0,
        durationSec: clip.duration * (clip.speed || 1)
      });

      const lang = $('sttLangSelect') ? $('sttLangSelect').value : (state.settings.sttLang || 'vi');
      const res = await callAi('stt', (cfg) => {
        log.textContent = `Đang chép lời bằng ${cfg.provider.toUpperCase()} / ${cfg.model}...`;
        return api.transcribeAudio({ ...cfg, audioPath: extracted.audioPath, language: lang });
      });

      if (captionSize().max) log.textContent = 'Đang tách câu...';
      const made = await placeCaptions(clip, res.segments || []);
      renderTimeline();
      renderPreview();
      log.textContent = `Hoàn tất: đã thêm ${made} dòng phụ đề vào track T1.`;
      showToast(`Đã tạo ${made} dòng phụ đề tự động`);
      return made;
    } catch (err) {
      if (agent) throw err;
      log.textContent = `Lỗi: ${err.message}`;
      showToast(err.message);
    }
  }

  // Trong lúc chờ AI người dùng có thể đã sang tab khác
  const scriptOut = (t) => { const o = $('aiScriptOutput'); if (o) o.value = t; };
  async function runScriptAi() {
    const prompt = $('aiScriptPrompt').value.trim();
    if (!prompt) return showToast('Hãy nhập yêu cầu nội dung');
    try {
      scriptOut('Đang gọi AI...');
      const res = await callAi('script', (cfg) => api.generateText({
        ...cfg,
        systemPrompt: 'Bạn là biên tập viên video ngắn chuyên nghiệp. Trả lời ngắn gọn bằng tiếng Việt, chia từng dòng rõ ràng để làm phụ đề hoặc tiêu đề video.',
        prompt
      }));
      scriptOut(res.text || '');
    } catch (err) {
      scriptOut(`Lỗi: ${err.message}`);
    }
  }

  async function runFrameAnalysisAi() {
    try {
      const dataUrl = captureFrame('image/jpeg', 0.85);
      showToast('Đang phân tích khung hình...');
      const res = await callAi('vision', (cfg) => api.analyzeFrame({
        ...cfg,
        imageBase64: dataUrl,
        prompt: 'Phân tích ngắn gọn khung hình video này bằng tiếng Việt và gợi ý 1 tiêu đề thu hút để đặt lên video.'
      }));
      setActiveTab('text');
      scriptOut(res.text || '');
      showToast('Đã phân tích xong khung hình hiện tại');
    } catch (err) {
      showToast(err.message);
    }
  }

  // Giọng người dùng tự thu, đọc bằng Mimvox trên máy
  const ownVoices = () => { const m = ExtPanel && ExtPanel.status().mimvox; return (m && m.ready && m.voices) || []; };
  // Một cửa cho mọi giọng đọc: "free:<giọng>", "api:<giọng>" hoặc "mimvox:<giọng>"
  const Voice = window.FrameLabVoice;
  const voiceStyle = () => Voice.norm(state.settings.voiceStyle);
  let toldEdge = false;
  // style: kiểu đọc { kind, speed, gap, mood }, bỏ trống thì theo bảng Giọng đọc; fit: số giây phải vừa, most: nhanh tối đa khi ép vừa
  async function speak(source, text, style) {
    const [kind, voice] = [source.slice(0, source.indexOf(':')), source.slice(source.indexOf(':') + 1)];
    const st = style ? Voice.norm(style) : voiceStyle();
    const mood = Voice.moodOf(st.mood);
    const rate = st.speed / 100;
    let res;
    let left = rate; // phần tốc độ giọng chưa tự đọc được, chỉnh sau
    if (kind === 'api') {
      res = await callAi('tts', (cfg) => api.textToSpeech({ ...cfg, text, geminiVoice: voice, style: [mood.ask, rate > 1.12 ? 'nhịp nhanh, nghỉ rất ngắn' : rate < 0.95 ? 'chậm rãi' : ''].filter(Boolean).join(', ') }));
    } else if (kind === 'mimvox') {
      const own = Math.max(0.8, Math.min(1.3, rate));
      res = await api.ext.mimvoxSpeak({ text, voice, rate: own });
      if (!res || !res.ok) throw new Error((res && res.error) || 'Không tạo được giọng đọc');
      left = rate / own;
    } else {
      res = await api.freeTextToSpeech({ text, voice, rate, pitch: mood.pitch, volume: mood.volume });
      if (!res || !res.ok) throw new Error((res && res.error) || 'Không tạo được giọng đọc');
      if (res.rated) left = 1;
      if (res.instead && !toldEdge) { toldEdge = true; showToast('Chưa có giọng Edge nên đọc bằng giọng Google. Tải Giọng Edge trong Mở rộng'); }
    }
    const mimeType = res.mimeType || 'audio/mpeg';
    let saved;
    if (!Voice.isPlain(st) || (style && style.fit)) {
      saved = await api.finishSpeech({ base64: res.base64, gap: st.gap < Voice.KEEP ? st.gap / 1000 : null, tempo: left, fit: style && style.fit, most: style && style.most, clear: ['review', 'ban', 'tin'].includes(st.kind), level: Boolean(style && style.fit) });
      if (!saved || !saved.ok) throw new Error((saved && saved.error) || 'Không hoàn thiện được giọng đọc');
      return addMediaItems([{ name: saved.filePath.split(/[\\/]/).pop(), type: 'audio', filePath: saved.filePath, probe: saved.probe }])[0];
    }
    const name = `GiongDoc_${Date.now()}.${/wav/i.test(mimeType) ? 'wav' : 'mp3'}`;
    saved = await api.saveMediaBuffer({ filename: name, base64: res.base64 });
    const [item] = addMediaItems([{ name, type: 'audio', filePath: saved.filePath, objectUrl: `data:${mimeType};base64,${res.base64}`, probe: saved.probe }]);
    return item;
  }

  async function runTts(source) {
    const text = $('ttsTextInput').value.trim();
    if (!text) return showToast('Hãy nhập lời thoại cần đọc');
    if (!api) return;
    try {
      showToast('Đang tạo giọng đọc...');
      const item = await speak(source, text);
      if (item) addMediaToTimeline(item.id, state.currentTime, 'A1');
      showToast('Đã tạo giọng đọc');
    } catch (err) {
      showToast(err.message);
    }
  }
  const runFreeTts = () => runTts(`free:${state.freeTtsVoice}`);
  const runTtsAi = () => runTts(`api:${state.apiTtsVoice}`);

  const openCoverDesigner = () => window.FrameLabCover.open();

  // ===== EXPORT VIDEO (2-COLUMN CAPCUT STYLE) =====
  function getExportDimensions() {
    return Ratios.exportSize(state.project.ratio, $('exportResSelect')?.value);
  }

  // Ẩn các dòng không dùng tới của kiểu xuất đang chọn
  function onExportKind() {
    const kind = $('exportFormatSelect').value;
    const row = (id, on) => { $(id).closest('.cc-row').hidden = !on; };
    const sound = SOUND_KINDS.includes(kind);
    const video = ['mp4', 'mov'].includes(kind);
    row('exportResSelect', !sound); row('exportFpsSelect', !sound); row('exportBitrateSelect', video); row('exportCodecSelect', video);
    $('expBaseRow').hidden = !CLEAR_KINDS.includes(kind);
    if (kind === 'gif' && Number($('exportResSelect').value) > 480) $('exportResSelect').value = '480';
    refreshExportTarget(); updateExportEstimate();
  }

  function updateExportEstimate() {
    const dur = Math.max(0, withExportOnly(getTotalDuration));
    const min = Math.floor(dur / 60);
    const sec = Math.round(dur % 60);
    const resP = Number($('exportResSelect')?.value) || 1080;
    const brMode = $('exportBitrateSelect')?.value || 'recommended';
    const baseMbps = resP >= 2160 ? 24 : (resP >= 1440 ? 14 : (resP >= 1080 ? 8 : (resP >= 720 ? 4.5 : 2.2)));
    const mult = brMode === 'high' ? 1.5 : (brMode === 'low' ? 0.6 : 1.0);
    const kind = $('exportFormatSelect').value;
    const [ew, eh] = getExportDimensions();
    const mbps = { mp3: 0.32, wav: 1.54, gif: (ew * eh * 20) / 1.6e6, 'mov-trong': (ew * eh * 30) / 7e5, 'webm-trong': 4 }[kind] || baseMbps * mult;
    const estMb = Math.max(1, Math.round((mbps / 8) * dur));
    const timeStr = min > 0 ? `${min} phút ${sec} giây` : `${sec} giây`;
    if ($('exportEstimateText')) {
      $('exportEstimateText').textContent = `Khoảng thời gian: ${timeStr} | Kích thước: khoảng ${estMb} MB`;
    }
  }

  // Chụp khung xem trước, không kèm khung chọn và đường gióng
  function captureFrame(type, quality) {
    state.hideGuides = true;
    renderPreview();
    const url = $('previewCanvas').toDataURL(type, quality);
    state.hideGuides = false;
    renderPreview();
    return url;
  }

  function captureExportCover() {
    try {
      const dataUrl = state.coverThumbDataUrl || captureFrame('image/jpeg', 0.88);
      if ($('exportCoverImg')) $('exportCoverImg').src = dataUrl;
    } catch (_) {}
  }

  function refreshExportPreflightUI() {
    const hasValidInOut = !exportOnly && state.inPoint != null && state.outPoint != null && state.outPoint > state.inPoint + 0.05;
    const chk = $('chkExportInOut');
    const lbl = $('expInOutRangeLabel');
    if (chk) {
      chk.disabled = !hasValidInOut;
      if (!hasValidInOut) chk.checked = false;
    }
    if (lbl) {
      lbl.textContent = hasValidInOut
        ? `Vùng In–Out · ${formatMmSs(state.inPoint)} – ${formatMmSs(state.outPoint)}`
        : 'Toàn bộ';
    }
    if (PreflightMod && $('expPreflightBox')) {
      const rep = PreflightMod.runPreflight(state, {
        useInOut: Boolean(chk && chk.checked),
        inPoint: state.inPoint,
        outPoint: state.outPoint
      });
      PreflightMod.renderStrip($('expPreflightBox'), rep, (t, cid) => {
        closeModal('exportModal');
        state.currentTime = Math.max(0, Number(t) || 0);
        if (cid) state.selectedClipId = cid;
        updatePlayheadUI();
        renderTimeline();
        renderInspector();
        renderPreview();
      });
    }
  }

  // ===== KHO CHUNG =====
  // Gộp tệp trong thư mục kho chung với phông và motion, kể cả thứ còn nằm trên kho GitHub riêng
  let sharedBulk = null;
  function sharedItems() {
    const files = state.sharedAssets.map((a) => ({ ...a, key: a.filePath }));
    const fonts = Fonts.shown().filter((f) => f.cat === MINE).map((f) => ({ key: `font:${f.id}`, name: f.id, category: 'font', type: 'font', fontId: f.id, face: f.face || '', far: Boolean(f.remote), remote: f.remote }));
    const motions = localMotions.map((m) => ({ key: `motion:${m.id}`, name: m.name, category: 'motion', type: 'video', motionId: m.id, poster: m.thumb, preview: m.preview }));
    const far = remoteMotions.filter((x) => !localMotions.some((m) => m.id === x.id)).map((x) => ({ key: `motion:${x.id}`, name: x.name, category: 'motion', type: 'video', motionId: x.id, thumb: x.thumb, far: true }));
    const songs = SharedAssetsMod.farSongs(LibraryPanel.mine.items, state.sharedAssets).map((x) => ({ key: x.id, name: x.name, folder: x.by, category: 'audio', type: 'audio', song: x, far: true }));
    return [...files, ...songs, ...fonts, ...motions, ...far];
  }
  function renderSharedAssets() {
    const box = $('sharedAssetsMount');
    if (!box) return;
    SharedAssetsMod.renderSharedPanel(box, {
      assets: sharedItems(),
      activeCat: state.sharedAssetCat,
      bulk: sharedBulk,
      // Bấm vào bài còn trên kho: tải về; bấm nút nghe thì tải xong phát luôn
      onFarSong: async (a, play) => {
        const file = await takeSong(a.song);
        if (file && play) LibraryPanel.togglePreview(file, SharedAssetsMod.fileUrl(file), renderSharedAssets);
      },
      busy: (key) => (key.startsWith('nhac:') ? (remoteBusy.has(key) ? '...' : '') : remoteBusy.has(key.slice(7)) ? `${remoteBusy.get(key.slice(7))}%` : ''),
      playing: LibraryPanel.playingId,
      onPlay: (key, url) => LibraryPanel.togglePreview(key, url, renderSharedAssets),
      onFonts: (el) => el.querySelectorAll('[data-lazy-font]').forEach((x) => lazyFonts.observe(x)),
      onSelectCat: (cat) => { state.sharedAssetCat = cat; renderMediaPanel(); },
      onOpenDir: () => api && api.openSharedAssetsDir(),
      onImportAsset: useSharedAsset,
      onRemove: async (a) => {
        if (a.fontId) Fonts.setMine(await api.removeFont(a.face));
        else if (a.motionId) localMotions = await api.localMotion.remove(a.motionId);
        else { const r = await api.removeSharedAsset(a.filePath); if (!r.ok) return showToast('Không xóa được tệp này'); }
        refreshSharedAssetsList();
      },
      onSaveNewAsset: async (cat) => {
        if (!api) return;
        if (cat === 'motion') { await importLocalMotions(); return refreshSharedAssetsList(); }
        const res = cat === 'font' ? await api.importFonts(Object.keys(CaptionAss.FONTS)) : await api.saveToSharedAssets({ category: cat });
        if (!res || !res.ok) { if (res && res.error) showToast(res.error); return; }
        if (res.fonts) Fonts.setMine(res.fonts);
        await refreshSharedAssetsList();
        const n = (res.saved || res.added).length;
        showToast(`Đã thêm ${n} tệp vào kho chung${res.failed && res.failed.length ? `, bỏ qua ${res.failed.length}` : ''}`);
      },
      onBulk: async (cat) => {
        if (sharedBulk) { sharedBulk.stop = true; return; }
        const list = sharedItems().filter((a) => a.far && a.category === cat);
        const job = { done: 0, total: list.length, stop: false };
        sharedBulk = job;
        let bad = '';
        for (const a of list) {
          renderSharedAssets();
          if (job.stop) break;
          const res = await (a.song ? api.music.get(a.song.rel) : a.fontId ? api.privateKho.font(a.remote) : api.privateKho.motion(a.motionId)).catch((err) => ({ ok: false, error: err.message }));
          if (res.ok) { if (a.song) await refreshSharedAssetsList(); else if (a.fontId) Fonts.setMine(res.fonts); else localMotions = res.items; job.done += 1; } else { bad = res.error; if (!navigator.onLine || /Mã truy cập|kết nối/.test(bad)) break; }
        }
        sharedBulk = null;
        renderMediaPanel();
        showToast(bad ? `Đã tải ${job.done}/${job.total}. ${bad}` : `Đã lưu ${job.done} mục vào kho chung`);
      }
    });
  }

  // Tải một bài từ kho GitHub về Kho chung, bấm dồn dập cũng chỉ tải một lần
  async function takeSong(song) {
    if (remoteBusy.has(song.id)) return '';
    remoteBusy.set(song.id, 0);
    renderSharedAssets();
    try { return await mineFile(song); } finally { remoteBusy.delete(song.id); await refreshSharedAssetsList(); }
  }
  async function useSharedAsset(a) {
    if (a.song) { const filePath = await takeSong(a.song); if (filePath) await useSharedAsset({ name: filePath.split(/[\\/]/).pop(), filePath, type: 'audio', category: 'audio' }); return; }
    if (a.fontId) return pickFont(a.fontId, document.querySelector(`[data-shared="${CSS.escape(a.key)}"]`));
    if (a.motionId) return a.far ? takeRemoteMotion(a.motionId) : placeLocalMotion(a.motionId);
    if (a.type === 'font') {
      const res = await api.importFonts(Object.keys(CaptionAss.FONTS), a.filePath).catch(() => null);
      if (!res || !res.ok || !res.added.length) return showToast(`Không dùng được phông này${res && res.failed && res.failed[0] ? `: ${res.failed[0].why}` : ''}`);
      Fonts.setMine(res.fonts);
      renderMediaPanel();
      return pickFont(res.added[0].name, null);
    }
    if (a.type === 'lut') {
      const clip = getSelectedClip();
      if (!clip || !['video', 'image', 'adjustment'].includes(clip.type)) return showToast('Chọn một clip video, ảnh hoặc lớp màu trước');
      const res = await api.readLut(a.filePath);
      if (!res || !res.ok) return showToast('Không đọc được tệp màu này');
      try { state.lutCache.set(a.filePath, ColorVoiceTts.parseCubeLut(res.content)); } catch (err) { return showToast(`Lỗi đọc LUT: ${err.message}`); }
      pushHistory('Gắn bộ lọc');
      Object.assign(clip, { lutPath: a.filePath, lutName: SharedAssetsMod.titleOf(a.name), lutIntensity: 100 });
      renderTimeline();
      renderInspector();
      return renderPreview();
    }
    const probe = a.type === 'image' ? null : await api.probeMedia(a.filePath).catch(() => null);
    if (a.type !== 'image' && !probe) return showToast('Không đọc được tệp này');
    const [m] = addMediaItems([{ name: a.name, filePath: a.filePath, type: a.type, probe }]);
    if (!m) return;
    if (a.type === 'audio' || a.category === 'bg') return addMediaToTimeline(m.id, state.currentTime);
    // Chuyển tiếp dạng video: đặt giữa đúng chỗ cắt gần kim phát nhất
    let at = state.currentTime;
    if (a.category === 'transition') {
      const cuts = state.clips.filter((c) => c.track === 'V1' && c.start > 0.05).map((c) => c.start);
      if (cuts.length) at = Math.max(0, cuts.reduce((p, c) => (Math.abs(c - state.currentTime) < Math.abs(p - state.currentTime) ? c : p)) - m.duration / 2);
    }
    addMediaToTimeline(m.id, at, freeOverlayTrack(at, m.duration));
    const clip = getSelectedClip();
    if (!clip) return;
    if (a.category === 'sticker') clip.scale = 30;
    if (a.category === 'meme') clip.scale = 60;
    // Hiệu ứng nền đen (hạt phim, lóe sáng) phải hòa kiểu Screen mới thấy video bên dưới
    if (['effect', 'transition'].includes(a.category) && a.type === 'video') {
      if (!probe.hasAlpha) Object.assign(clip, { blendEnabled: true, blendMode: 'screen' });
      if (m.width && m.height) clip.scale = coverScaleFor(m, $('previewCanvas').width, $('previewCanvas').height);
    }
    renderInspector();
    renderPreview();
  }

  async function refreshSharedAssetsList() {
    if (!api || !api.listSharedAssets) return;
    const res = await api.listSharedAssets().catch(() => ({ ok: false, items: [] }));
    state.sharedAssets = (res && res.items) || [];
    if (state.activeTab === 'media' && state.mediaSubTab === 'shared') renderMediaPanel();
    if (connectBridgeCtrl) connectBridgeCtrl.publishAssets();
  }

  // Đang xuất riêng clip đã chọn: tạm coi timeline chỉ có các clip đó, bắt đầu từ giây 0
  let exportOnly = null;
  function withExportOnly(fn) {
    if (!exportOnly) return fn();
    const all = state.clips;
    const list = all.filter((c) => exportOnly.includes(c.id));
    const t0 = Math.min(...list.map((c) => c.start));
    const low = Math.min(...list.filter((c) => getTrackFamily(c.track) === 'V' && c.type !== 'adjustment').map((c) => getTrackIndex(c.track)));
    const lift = (c) => (getTrackFamily(c.track) === 'V' && Number.isFinite(low) ? { track: `V${Math.max(1, getTrackIndex(c.track) - low + 1)}` } : {});
    const states = state.trackState;
    try {
      state.trackState = {};
      state.clips = list.map((c) => { const s = states[c.track] || {}; return { ...c, start: c.start - t0, ...lift(c), disabled: false, ...(s.muted ? { volumeDb: -60, volume: 0 } : {}) }; });
      return fn();
    } finally {
      state.clips = all;
      state.trackState = states;
    }
  }

  async function openExportModal(only) {
    openModal('exportModal');
    if (exportRun.active) return;
    exportOnly = Array.isArray(only) && only.length ? only : null;
    $('exportProgressBox').dataset.state = '';
    if ($('exportModalTitle')) $('exportModalTitle').textContent = exportOnly ? `Xuất ${exportOnly.length} clip đã chọn` : `Xuất - ${state.project.name || 'FrameLab'}`;
    if ($('exportNameInput')) $('exportNameInput').value = `${state.project.name || 'FrameLab'}${exportOnly ? ' clip' : ''}`;
    const hasValidInOut = !exportOnly && state.inPoint != null && state.outPoint != null && state.outPoint > state.inPoint + 0.05;
    if ($('chkExportInOut')) $('chkExportInOut').checked = hasValidInOut;
    if ([...$('exportFpsSelect').options].some((o) => Number(o.value) === Number(state.project.fps))) $('exportFpsSelect').value = String(state.project.fps);
    refreshExportTarget();
    refreshExportPreflightUI();
    captureExportCover();
    updateExportEstimate();

    if (api) {
      const env = await api.checkFfmpeg();
      state.ffmpegEnv = env;
      $('exportFfmpegStatus').textContent = env.available
        ? `FFmpeg sẵn sàng · ${env.version.slice(0, 36)}`
        : 'Chưa tìm thấy FFmpeg cục bộ';

      const codecSel = $('exportCodecSelect');
      codecSel.innerHTML = `<option value="libx264">H.264 ổn định - libx264</option><option value="libx265">HEVC gọn nhẹ - libx265</option>`;
      const hwFound = [];
      (env.hwEncoders || []).forEach((enc) => {
        if (enc === 'h264_amf') { codecSel.innerHTML += `<option value="h264_amf">H.264 GPU AMD AMF - h264_amf</option>`; hwFound.push('h264_amf'); }
        if (enc === 'h264_nvenc') { codecSel.innerHTML += `<option value="h264_nvenc">H.264 GPU NVIDIA - h264_nvenc</option>`; hwFound.push('h264_nvenc'); }
        if (enc === 'h264_qsv') { codecSel.innerHTML += `<option value="h264_qsv">H.264 GPU Intel QSV - h264_qsv</option>`; hwFound.push('h264_qsv'); }
      });
      const prefEnc = state.settings.gpuEncoder || 'auto';
      if (prefEnc !== 'auto' && [...codecSel.options].some((o) => o.value === prefEnc)) {
        codecSel.value = prefEnc;
      } else if (state.settings.hwEncode && hwFound.length > 0) {
        codecSel.value = hwFound[0];
      }
    }
  }

  // ===== TIẾN ĐỘ XUẤT: chạy tiếp cả khi đóng hộp thoại, nút Xuất trên thanh tiêu đề hiện % =====
  const exportRun = { active: false, startedAt: 0, percent: 0, timer: null, outputPath: '' };
  const exportTopIdle = $('btnExportTop').innerHTML;

  function paintExportRun() {
    const spent = (Date.now() - exportRun.startedAt) / 1000;
    const left = exportRun.percent >= 3 ? (spent * (100 - exportRun.percent)) / exportRun.percent : -1;
    $('exportProgressLabel').textContent = exportRun.note || `Đã chạy ${formatMmSs(spent)}${left >= 0 ? ` · Còn ${formatMmSs(left + 0.9)}` : ''}`;
    $('exportProgressPct').textContent = `${exportRun.percent}%`;
    $('exportProgressFill').style.width = `${exportRun.percent}%`;
    $('btnExportTop').textContent = `Xuất ${exportRun.percent}%`;
  }

  function beginExportRun() {
    Object.assign(exportRun, { active: true, startedAt: Date.now(), percent: 0, outputPath: '', note: '', abort: false });
    $('exportProgressBox').dataset.state = 'run';
    $('exportIdeas').innerHTML = '';
    $('btnStartExport').disabled = true;
    clearInterval(exportRun.timer);
    exportRun.timer = setInterval(paintExportRun, 500);
    paintExportRun();
  }

  function endExportRun(stateName) {
    exportRun.active = false;
    clearInterval(exportRun.timer);
    $('btnStartExport').disabled = false;
    $('btnExportTop').innerHTML = exportTopIdle;
    $('exportProgressBox').dataset.state = stateName;
  }

  function finishExportRun(outputPath) {
    const spent = (Date.now() - exportRun.startedAt) / 1000;
    endExportRun('done');
    exportRun.outputPath = outputPath;
    leaveEdits();
    $('exportProgressLabel').textContent = `Đã xuất xong · ${formatMmSs(spent)}`;
    $('exportProgressPct').textContent = '100%';
    $('exportProgressFill').style.width = '100%';
    if (state.settings.exportBeep !== false) playExportDoneBeep();
    showToast('Đã xuất xong');
    openModal('exportModal');
    window.FrameLabAiPanel.afterExport().catch(() => {});
  }

  function showExportError(message, logPath = '') {
    if (/Đã hủy xuất/.test(message)) {
      endExportRun('');
      return showToast('Đã hủy xuất');
    }
    endExportRun('error');
    $('exportProgressLabel').textContent = message;
    $('exportProgressPct').textContent = '';
    const btn = $('btnExportLog');
    btn.hidden = !logPath;
    btn.onclick = () => api.openInExplorer(logPath);
    showToast(`Lỗi xuất: ${message}`);
  }

  // Tên tệp xuất nằm trong thư mục mặc định, tự thêm số nếu đã có tệp trùng tên
  async function refreshExportTarget() {
    if (!api) return '';
    const name = $('exportNameInput').value.trim() || state.project.name || 'FrameLab';
    const res = await api.exportTarget({ name, ext: $('exportFormatSelect').value || 'mp4' }).catch(() => null);
    $('exportPathInput').value = (res && res.path) || '';
    $('exportPathInput').title = $('exportPathInput').value;
    return (res && res.path) || '';
  }

  const SOUND_KINDS = ['mp3', 'wav'];
  const CLEAR_KINDS = ['mov-trong', 'webm-trong'];
  // Gom thiết lập trong hộp xuất thành một việc; báo lỗi bằng lời và trả null nếu chưa xuất được
  async function buildExportJob() {
    const kind = $('exportFormatSelect').value;
    const sound = SOUND_KINDS.includes(kind);
    const noBase = CLEAR_KINDS.includes(kind) && $('chkExportNoBase').checked;
    if (!sound) try { await ensureCaptionFonts(); } catch (err) { showToast(err.lop ? err.message : `${err.message}, kiểm tra mạng`); return null; }
    const [clips, total] = withExportOnly(() => [collectExportClips(), getTotalDuration()]);
    const above = clips.overlayClips.length + (clips.captions || []).length + (clips.motionSource || []).length;
    if (noBase) { if (!above) { showToast('Chưa có chữ hay lớp nào nằm trên lớp chính'); return null; } clips.videoClips = []; } else if (sound ? !(clips.videoClips.length || clips.audioClips.length) : !(clips.videoClips.length || above)) { showToast(sound ? 'Chưa có tiếng nào để xuất' : exportOnly ? 'Hãy chọn ít nhất một video hoặc ảnh' : 'Chưa có gì để xuất'); return null; }
    const outputPath = await refreshExportTarget();
    if (!outputPath) { showToast('Không mở được thư mục xuất'); return null; }
    const [width, height] = getExportDimensions();
    const brMode = $('exportBitrateSelect')?.value || 'recommended';
    const useInOut = Boolean($('chkExportInOut')?.checked && state.inPoint != null && state.outPoint != null && state.outPoint > state.inPoint + 0.05);
    return {
      outputPath, width, height,
      kind: ['mp4', 'mov'].includes(kind) ? '' : kind,
      noBase: noBase || sound,
      fps: Number($('exportFpsSelect').value) || 30,
      codec: $('exportCodecSelect').value || 'libx264',
      crf: brMode === 'high' ? 18 : (brMode === 'low' ? 24 : 20),
      targetLoudness: Number(state.settings.targetLoudness) || -16,
      totalDuration: useInOut ? (state.outPoint - state.inPoint) : total,
      inPoint: useInOut ? state.inPoint : null,
      outPoint: useInOut ? state.outPoint : null,
      ...clips
    };
  }
  // Dựng sẵn chữ, mặt nạ, hiệu ứng thành tệp; chỉ xuất tiếng thì khỏi
  const bakeJob = async (job, onStep, aborted) => { if (SOUND_KINDS.includes(job.kind)) { delete job.motionSource; job.motionClips = []; } else job.motionClips = await renderMotionClips(job, onStep, aborted); return job; };

  function paintQueue(d) {
    const box = $('exportQueue');
    const items = (d && d.items) || [];
    exportRun.queue = Boolean(d && d.running);
    $('btnRunBatchQueue').hidden = !items.length || exportRun.queue;
    $('btnRunBatchQueue').textContent = `Chạy hàng đợi (${items.length})`;
    box.innerHTML = items.map((x) => `<div class="${x.status}" title="${escapeHtml(x.error || x.path)}"><span>${escapeHtml(x.name)}</span><small>${x.status === 'run' ? 'Đang xuất' : x.status === 'error' ? escapeHtml(x.error.slice(0, 60)) : formatMmSs(x.secs || 0)}</small>${x.status === 'run' ? '' : `<button type="button" class="tool-x" data-queue-del="${escapeHtml(x.id)}" title="Bỏ khỏi hàng đợi"><em class="ic ic-x"></em></button>`}</div>`).join('');
    box.querySelectorAll('[data-queue-del]').forEach((b) => b.addEventListener('click', () => api.batch.remove(b.dataset.queueDel)));
  }

  async function startExportJob() {
    if (!api) return showToast('Chức năng xuất FFmpeg hoạt động trong ứng dụng FrameLab Desktop');
    const job = await buildExportJob();
    if (!job || exportRun.active) return;

    beginExportRun();
    try {
      await bakeJob(job, (i, n, what = 'Motion Graphics') => { exportRun.note = `Dựng ${what} ${i + 1}/${n}`; paintExportRun(); }, () => exportRun.abort);
      if (exportRun.abort) throw new Error('Đã hủy xuất');
      Object.assign(exportRun, { note: '', startedAt: Date.now() });
      const res = await api.exportTimeline(job);
      if (res.ok) {
        finishExportRun(res.outputPath);
      } else {
        showExportError(res.error, res.logPath);
      }
    } catch (err) {
      showExportError(err.message);
    }
  }

  function openModal(id) { $(id).classList.add('open'); }
  function closeModal(id) { $(id).classList.remove('open'); }

  function openProjectModal() {
    $('pmName').value = state.project.name;
    $('pmRatio').value = state.project.ratio;
    $('pmFps').value = String(state.project.fps);
    openModal('projectModal');
  }

  let _tabBeforeAdjust = '';
  function setActiveTab(tab) {
    const swap = state.activeTab !== tab;
    if (swap && ExtPanel) ExtPanel.leave();
    state.activeTab = tab;
    $('mainToolTabs').querySelectorAll('.tool-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    renderMediaPanel();
    if (swap && tab === 'adjust' && state.inspectorTab !== 'adjust' && !isLook(getSelectedClip())) { _tabBeforeAdjust = state.inspectorTab; state.inspectorTab = 'adjust'; renderInspector(); }
    else if (swap && _tabBeforeAdjust) { if (state.inspectorTab === 'adjust') { state.inspectorTab = _tabBeforeAdjust; renderInspector(); } _tabBeforeAdjust = ''; }
    if (swap) ease($('mediaBody'), { opacity: 0, transform: 'translateY(6px)' }, { duration: 150 });
  }

  function initSplitters() {
    const splitter = $('playerSplitter');
    const playerCol = $('playerColumn');
    splitter.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = playerCol.getBoundingClientRect().width;
      const onMove = (ev) => {
        const nextW = Math.min(540, Math.max(280, startW - (ev.clientX - startX)));
        playerCol.style.width = `${nextW}px`;
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  // ===== HOME HUB & 4-TAB SETTINGS (v1.4.0) =====
  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b >= 1024 * 1024 * 1024) return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
    if (b >= 1024) return `${Math.round(b / 1024)} KB`;
    return `${b} B`;
  }

  function playExportDoneBeep() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (_) {}
  }

  // Mỗi lần mở dự án có một thẻ riêng: lượt lưu về muộn không gán nhầm tệp của dự án trước cho dự án đang mở
  let projectPass = {};
  let saving = Promise.resolve();
  let saveWarned = false;
  function saveCurrentProjectSilently() {
    if (!api) return Promise.resolve();
    clearTimeout(_autosaveTimer);
    const pass = projectPass;
    const known = state.currentProjectFilePath;
    let coverDataUrl = '';
    try { coverDataUrl = captureFrame('image/jpeg', 0.65); } catch (_) {}
    const cleanMedia = state.mediaLibrary.map((m) => ({
      ...m,
      objectUrl: m.objectUrl && String(m.objectUrl).startsWith('blob:') ? '' : (m.objectUrl || '')
    }));
    const body = { project: state.project, clips: state.clips, mediaLibrary: cleanMedia, coverDataUrl };
    // Lưu lần lượt: lượt sau dùng đúng tệp lượt trước vừa tạo
    const turn = saving.then(async () => {
      const res = await api.saveProject(body, known || pass.file || undefined).catch((err) => ({ ok: false, error: err.message }));
      if (res && res.ok && res.filePath) {
        pass.file = res.filePath;
        if (res.name && body.project.name !== res.name) { body.project.name = res.name; if (pass === projectPass) $('projectTitleInput').value = res.name; }
        if (pass === projectPass) state.currentProjectFilePath = res.filePath;
        saveWarned = false;
      } else if (!saveWarned) {
        saveWarned = true;
        showToast(`Chưa lưu được dự án: ${(res && res.error) || 'thử lại'}`);
      }
      return res;
    });
    saving = turn.catch(() => {});
    return turn;
  }

  function formatCompactSize(bytes) {
    const b = Number(bytes) || 0;
    if (b >= 1024 * 1024 * 1024) return `${(b / (1024 * 1024 * 1024)).toFixed(1)}G`;
    if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)}M`;
    if (b >= 1024) return `${(b / 1024).toFixed(1)}K`;
    return `${b.toFixed(1)}B`;
  }

  function formatShortDur(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  async function renderHomeProjects() {
    const grid = $('homeProjectsGrid');
    const countEl = $('homeProjectCount');
    const titleEl = $('homeSecTitle');
    const trashBar = $('homeTrashBar');
    const trashBadge = $('homeTrashCount');
    if (!grid) return;

    let activeList = [];
    let trashList = [];
    if (api && api.listRecentProjects) {
      activeList = await api.listRecentProjects().catch(() => []);
    }
    if (api && api.listTrashProjects) {
      trashList = await api.listTrashProjects().catch(() => []);
    }
    if (trashBadge) {
      trashBadge.textContent = String(trashList.length);
      trashBadge.style.display = trashList.length > 0 ? 'inline-block' : 'none';
    }
    if (titleEl) titleEl.textContent = state.homeTrashView ? 'Thùng rác' : 'Dự án';
    if (trashBar) trashBar.style.display = state.homeTrashView ? 'flex' : 'none';
    $('btnHomeTrash')?.classList.toggle('active', state.homeTrashView);
    grid.classList.toggle('list-view', state.homeViewMode === 'list');

    const rawList = state.homeTrashView ? trashList : activeList;
    const q = (state.homeSearch || '').trim().toLowerCase();
    const list = q ? rawList.filter((pr) => String(pr.name || '').toLowerCase().includes(q)) : rawList;

    if (countEl) countEl.textContent = String(list.length);

    if (list.length === 0) {
      grid.innerHTML = state.homeTrashView
        ? `<div class="home-empty-box">Thùng rác đang trống.</div>`
        : `<div class="home-empty-box">${q ? 'Không tìm thấy dự án phù hợp.' : 'Chưa có dự án nào. Bấm <strong>Tạo dự án</strong> phía trên để bắt đầu.'}</div>`;
      return;
    }

    grid.innerHTML = list.map((raw) => {
      const pr = { ...raw };
      ['name', 'previewText', 'coverDataUrl', 'filePath', 'dirPath'].forEach((k) => { pr[k] = escapeHtml(pr[k]); });
      const sizeText = formatCompactSize(pr.sizeBytes || 0);
      const durText = formatShortDur(pr.durationSec || 0);
      const thumbInner = pr.coverDataUrl
        ? `<img src="${pr.coverDataUrl}" alt="${pr.name}" />`
        : (pr.previewText ? `<div class="home-proj-text-preview">${pr.previewText}</div>` : '');
      const actionsHtml = state.homeTrashView
        ? `<button class="home-proj-act" data-restore-proj="${pr.dirPath}" title="Khôi phục dự án"><em class="ic ic-reset"></em></button><button class="home-proj-act del" data-perm-del="${pr.dirPath}" title="Xóa vĩnh viễn"><em class="ic ic-x"></em></button>`
        : `<button class="home-proj-act del" data-trash-proj="${pr.dirPath}" title="Chuyển vào thùng rác"><em class="ic ic-trash"></em></button>`;
      return `
        <div class="home-proj-card" ${state.homeTrashView ? '' : `data-open-proj="${pr.filePath}"`}>
          <div class="home-proj-thumb">
            ${thumbInner}
            <div class="home-proj-actions">${actionsHtml}</div>
          </div>
          <div class="home-proj-info">
            <div class="home-proj-name" title="${pr.name}">${pr.name}</div>
            <div class="home-proj-meta">${sizeText} | ${durText}</div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-open-proj]').forEach((card) => {
      card.addEventListener('click', async () => {
        if (!api) return;
        const opened = await api.openProjectByPath(card.dataset.openProj);
        if (opened && opened.data) loadProjectIntoEditor(opened.data, opened.filePath, opened);
      });
    });

    grid.querySelectorAll('[data-trash-proj]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!api || !api.trashProject) return;
        await api.trashProject(btn.dataset.trashProj);
        renderHomeProjects();
        showToast('Đã chuyển dự án vào thùng rác');
      });
    });

    grid.querySelectorAll('[data-restore-proj]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!api || !api.restoreProject) return;
        await api.restoreProject(btn.dataset.restoreProj);
        renderHomeProjects();
        showToast('Đã khôi phục dự án');
      });
    });

    grid.querySelectorAll('[data-perm-del]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!api) return;
        await api.deleteProject(btn.dataset.permDel);
        renderHomeProjects();
        showToast('Đã xóa vĩnh viễn dự án');
      });
    });
  }

  // Tới điểm dừng: so chỗ người dùng đã sửa sau AI để rút kinh nghiệm
  const leaveEdits = () => { if (window.FrameLabLab) window.FrameLabLab.settle(); };
  // Dự án khác thì AI Editor bắt đầu hội thoại mới
  const freshChat = () => { const c = window.FrameLabLab && window.FrameLabLab.context(); if (c && c.room) c.room.closeCrew(); if (aiEditorCtrl && aiEditorCtrl.reset) aiEditorCtrl.reset(); };
  function loadProjectIntoEditor(data, filePath = '', more = null) {
    if (more && more.fonts) Fonts.setMine(more.fonts);
    leaveEdits();
    freshChat();
    ProjectTools.reset();
    lostMedia.clear();
    exitSourcePreview(true);
    state.smartCuts = [];
    state.audioDiagnosis = {};
    const clean = sanitizeProjectData(data);
    state.project = clean.project || state.project;
    releaseMediaElements();
    state.mediaLibrary = clean.mediaLibrary;
    state.mediaLibrary.forEach(refreshOldProxy);
    state.mediaLibrary.forEach(createMediaElement);
    state.clips = clean.clips;
    liftOldLooks();
    state.selectedClipId = null;
    state.currentTime = 0;
    state.currentProjectFilePath = filePath;
    $('projectTitleInput').value = state.project.name || 'FrameLab';
    $('ratioSelect').value = state.project.ratio || '9:16';
    applyCanvasAspectRatio();
    resetProjectSession();
    $('homeScreen').classList.remove('open');
    if (aiEditorCtrl) aiEditorCtrl.minimizeToFab();
    renderMediaPanel();
    renderInspector();
    renderTimeline();
    renderPreview();
    showToast(`Đã mở dự án "${state.project.name}"`);
    reloadProjectLuts();
    ProjectTools.check();
  }

  function createNewProjectAndEnter(ratio = null) {
    leaveEdits();
    freshChat();
    exitSourcePreview(true);
    ProjectTools.reset();
    state.smartCuts = [];
    state.audioDiagnosis = {};
    const now = new Date();
    const two = (v) => String(v).padStart(2, '0');
    const name = `${two(now.getMonth() + 1)}${two(now.getDate())}_${two(now.getHours())}${two(now.getMinutes())}`;
    state.project = {
      name,
      path: `${state.settings.draftDir || 'D:\\FrameLab'}\\Du-an\\${name}`,
      ratio: Ratios.valid(ratio || state.homeRatio),
      fps: Number(state.settings.defaultFps) || 30,
      proxy: Boolean(state.settings.proxyEnabled),
      layered: state.settings.autoLayer !== false
    };
    releaseMediaElements();
    state.mediaLibrary = [];
    state.clips = [];
    state.selectedClipId = null;
    state.currentTime = 0;
    state.currentProjectFilePath = '';
    $('projectTitleInput').value = state.project.name;
    $('ratioSelect').value = state.project.ratio;
    applyCanvasAspectRatio();
    resetProjectSession();
    $('homeScreen').classList.remove('open');
    if (aiEditorCtrl) aiEditorCtrl.minimizeToFab();
    renderMediaPanel();
    renderInspector();
    renderTimeline();
    renderPreview();
  }

  async function goToHomeScreen() {
    activeInternalDragMediaId = null;
    if (state.isScreenRecording) stopScreenRecording();
    if (state.isPlaying) togglePlay();
    if (state.clips.length > 0 || state.mediaLibrary.length > 0) {
      // Chưa lưu được thì ở lại để không mất bài; bấm lần nữa mới về
      const stuck = saveWarned;
      saveWarned = false;
      const res = await saveCurrentProjectSilently();
      if (res && !res.ok && !stuck) return;
    }
    leaveEdits();
    $('homeScreen').classList.add('open');
    if (aiEditorCtrl) aiEditorCtrl.hideAll();
    if (connectBridgeCtrl) connectBridgeCtrl.scheduleStatePublish(100);
    await renderHomeProjects();
  }

  // ===== CẬP NHẬT ỨNG DỤNG =====
  const appUpdate = { phase: 'idle', info: null, percent: 0 };

  function paintUpdateButtons() {
    const label = {
      available: () => `Cập nhật v${appUpdate.info.latestVersion}`,
      downloading: () => `Đang tải ${appUpdate.percent}%`,
      ready: () => 'Mở lại để cập nhật'
    }[appUpdate.phase];
    document.querySelectorAll('[data-update-btn]').forEach((b) => {
      b.hidden = !label;
      b.disabled = appUpdate.phase === 'downloading';
      if (label) b.textContent = label();
    });
  }

  async function checkAppUpdate(manual = false) {
    if (!api || !api.checkForUpdates || appUpdate.phase === 'downloading') return;
    const lbl = $('updateStatusLabel');
    if (manual) lbl.textContent = 'Đang kiểm tra...';
    const res = await api.checkForUpdates().catch(() => null);
    lbl.textContent = '';
    if (res && res.hasUpdate) {
      appUpdate.info = res;
      appUpdate.phase = res.ready ? 'ready' : 'available';
    } else {
      if (appUpdate.phase !== 'ready') appUpdate.phase = 'idle';
      if (manual) lbl.textContent = !res || res.offline ? 'Không kiểm tra được' : 'Đang ở bản mới nhất';
    }
    paintUpdateButtons();
  }

  async function runAppUpdate() {
    const info = appUpdate.info;
    if (!info) return;
    if (appUpdate.phase === 'ready') {
      await flushAutosave().catch(() => {});
      const res = await api.installUpdate().catch(() => null);
      if (!res || !res.ok) showToast('Không cài được bản mới');
      return;
    }
    if (info.source === 'local' || !info.canInstall) {
      const target = info.installerPath || info.downloadUrl;
      if (target) await api.openUpdateTarget(target);
      return;
    }
    appUpdate.phase = 'downloading';
    appUpdate.percent = 0;
    paintUpdateButtons();
    const res = await api.downloadUpdate().catch(() => null);
    appUpdate.phase = res && res.ok ? 'ready' : 'available';
    paintUpdateButtons();
    showToast(res && res.ok ? 'Đã tải xong, thoát ra vào lại để dùng bản mới' : 'Tải bản mới không thành công');
  }

  // Gán khi khởi tạo xong phần phím tắt
  let refreshShortcutList = () => {};

  async function openSettingsModal(initialTab = 'draft') {
    const s = state.settings;
    $('setDraftDir').value = s.draftDir || '';
    $('setExportDir').value = s.exportDir || '';
    if (!s.exportDir && api) api.exportTarget({ name: 'FrameLab', ext: 'mp4' }).then((x) => { if (x && x.dir) $('setExportDir').value = x.dir; }).catch(() => {});
    $('setPresetsDir').value = s.presetsDir || '';
    $('radCacheKeep').checked = s.cachePolicy !== 'auto';
    $('radCacheAuto').checked = s.cachePolicy === 'auto';
    $('setCacheDays').value = String(s.cacheDays || 30);
    $('setStepFrames').value = String(s.stepFrames || 10);
    $('setImageDur').value = String(s.defaultImageDuration || 5);
    $('setTargetLoudness').value = String(s.targetLoudness || -16);
    $('setAutoLayer').checked = s.autoLayer !== false;
    $('setDefaultFps').value = String(s.defaultFps || 30);
    $('setTimecodeFmt').value = s.timecodeFormat || 'frames';
    $('setExportBeep').checked = s.exportBeep !== false;
    $('setHwEncode').checked = s.hwEncode !== false;
    if ($('setGpuEncoder')) $('setGpuEncoder').value = s.gpuEncoder || 'auto';
    $('setHwDecode').checked = s.hwDecode !== false;
    $('setGpuUi').checked = s.gpuUi !== false;
    $('setOptimizeMode').value = s.optimizeMode || 'smart';
    $('setProxyEnabled').checked = Boolean(s.proxyEnabled);
    $('setMaxCacheGb').value = String(s.maxCacheGb || 10);
    if ($('setScreenRecRes')) $('setScreenRecRes').value = String(s.screenRecRes || '1080');
    if ($('setScreenRecFps')) $('setScreenRecFps').value = String(s.screenRecFps || 30);
    if ($('setScreenRecBitrate')) $('setScreenRecBitrate').value = String(s.screenRecBitrate || 4500000);
    if ($('setScreenRecCountdown')) $('setScreenRecCountdown').value = String(s.screenRecCountdown ?? 3);
    if ($('setScreenRecMic')) $('setScreenRecMic').checked = s.screenRecMic !== false;
    if ($('setScreenRecMinOnRec')) $('setScreenRecMinOnRec').checked = s.screenRecMinOnRec !== false;
    if ($('setScreenRecAutoTimeline')) $('setScreenRecAutoTimeline').checked = s.screenRecAutoTimeline !== false;
    if ($('setThemeSelect')) $('setThemeSelect').value = s.theme === 'light' ? 'light' : 'dark';
    $('setAutoUpdate').checked = s.autoUpdate !== false;
    $('setFfmpegPath').value = state.ffmpegPath || '';
    if ($('agentBridgePathInput')) {
      const bDir = (connectBridgeCtrl && connectBridgeCtrl.getBridgeDir && connectBridgeCtrl.getBridgeDir()) || `${s.draftDir || 'D:\\FrameLab'}\\connect-bridge`;
      $('agentBridgePathInput').value = bDir;
    }
    refreshShortcutList();

    $('settingsTabsBar').querySelectorAll('.settings-tab').forEach((b) => b.classList.toggle('active', b.dataset.stab === initialTab));
    document.querySelectorAll('.settings-pane').forEach((pEl) => pEl.classList.toggle('active', pEl.dataset.spane === initialTab));
    openModal('settingsModal');

    // Đo bộ nhớ đệm sau khi đã mở, thư mục lớn không làm cửa sổ chậm hiện
    if (api && api.getCacheInfo) {
      const ci = await api.getCacheInfo().catch(() => ({ cacheBytes: 0, proxyBytes: 0 }));
      $('setCacheSizeLabel').textContent = formatBytes(ci.cacheBytes);
      $('setProxySizeLabel').textContent = formatBytes(ci.proxyBytes);
    }
  }

  // ===== CẦU NỐI CHO TAB CÔNG CỤ =====
  function refreshAll() {
    scheduleAutosave();
    renderTimeline();
    renderMediaPanel();
    renderInspector();
    renderPreview();
  }
  // Khung hình của clip trên màn hình tại một thời điểm (px khung xem trước, chưa tính cắt ô)
  function clipRect(clip, t) {
    const cv = $('previewCanvas');
    const m = state.mediaLibrary.find((x) => x.id === clip.mediaId) || {};
    const k = MotionFx.evaluateKeyframes(clip, Math.max(0, t - clip.start));
    const fit = Math.min(cv.width / (m.width || 1080), cv.height / (m.height || 1920)) * ((k.scale || 100) / 100);
    return { cx: cv.width / 2 + (Number(k.posX) || 0), cy: cv.height / 2 + (Number(k.posY) || 0), w: (m.width || 1080) * fit, h: (m.height || 1920) * fit };
  }
  const coverScaleFor = (m, W, H) => (Math.max(W / m.width, H / m.height) / Math.min(W / m.width, H / m.height)) * 100;

  function placeClip(item, start, dur, track, extra = {}) {
    const fam = item.type === 'audio' ? 'A' : 'V';
    const busy = track && track !== 'V1' && state.clips.some((c) => c.track === track && start < c.start + c.duration - 0.02 && start + dur > c.start + 0.02);
    const to = track && !busy ? track : (fam === 'V' && track ? freeOverlayTrack(start, dur) : findFreeTrack(fam, start, dur));
    addMediaToTimeline(item.id, start, to, true);
    const clip = state.clips[state.clips.length - 1];
    Object.assign(clip, extra, { id: clip.id, track: clip.track, start, duration: dur });
    return clip;
  }

  // Đổi mọi clip sang tỉ lệ khác mà vẫn đúng bố cục; hình đang phủ kín thì phủ kín khung mới
  function reframeClips(ratio, mode) {
    const cv = $('previewCanvas');
    const [W1, H1] = [cv.width, cv.height];
    const [W2, H2] = Ratios.previewSize(ratio);
    const side = Math.min(W2, H2) / Math.min(W1, H1);
    return state.clips.map((c) => {
      const pos = { posX: ((Number(c.posX) || 0) * W2) / W1, posY: ((Number(c.posY) || 0) * H2) / H1 };
      if (c.type === 'text') return { ...c, ...pos, fontSize: (Number(c.fontSize) || 36) * side, strokeWidth: (Number(c.strokeWidth) || 0) * side, letterSpacing: (Number(c.letterSpacing) || 0) * side, ...(Number(c.lineHeight) ? { lineHeight: c.lineHeight * side } : {}) };
      if (!['image', 'video'].includes(c.type)) return c;
      const m = state.mediaLibrary.find((x) => x.id === c.mediaId) || {};
      const [w, h] = [m.width || 1080, m.height || 1920];
      const fit1 = Math.min(W1 / w, H1 / h);
      const fit2 = Math.min(W2 / w, H2 / h);
      const base = c.track === 'V1' && !c.crop;
      const scaleOf = (s) => {
        if (!base) return (s * fit1 * side) / fit2;
        const full = Math.max(W1 / w, H1 / h) / fit1;
        const rel = (Number(s) || 100) / 100;
        // Đang phủ kín: giữ tỉ lệ so với mức phủ kín. Đang giữ trọn: theo lựa chọn
        if (mode === 'cover') return (rel >= full * 0.98 ? rel / full : Math.max(1, rel)) * (Math.max(W2 / w, H2 / h) / fit2) * 100;
        return (rel >= full * 0.98 && full > 1.02 ? rel / full : rel) * 100;
      };
      return { ...c, ...pos, scale: scaleOf(Number(c.scale) || 100), ...(Array.isArray(c.keyframes) && c.keyframes.length ? { keyframes: c.keyframes.map((f) => ({ ...f, posX: (f.posX * W2) / W1, posY: (f.posY * H2) / H1, scale: scaleOf(f.scale) })) } : {}) };
    });
  }

  // Xuất một biến thể của dự án (chữ khác, tỉ lệ khác, đoạn khác) mà không đụng tới timeline đang mở
  async function exportVariant({ name, clips, ratio, inOut, dir }, stopped) {
    if (exportRun.active) throw new Error('Đang có một lượt xuất khác');
    const cv = $('previewCanvas');
    const keep = { clips: state.clips, size: [cv.width, cv.height] };
    let job;
    try {
      if (clips) state.clips = clips;
      if (ratio) [cv.width, cv.height] = Ratios.previewSize(ratio);
      await ensureCaptionFonts();
      const parts = collectExportClips();
      if (!hasPicture(parts)) throw new Error('Chưa có gì để xuất');
      const [w, h] = Ratios.exportSize(ratio || state.project.ratio, $('exportResSelect')?.value);
      const total = getTotalDuration();
      job = { width: w, height: h, fps: Number($('exportFpsSelect')?.value) || 30, codec: $('exportCodecSelect')?.value || 'libx264', crf: 20, targetLoudness: Number(state.settings.targetLoudness) || -16, totalDuration: inOut ? inOut[1] - inOut[0] : total, inPoint: inOut ? inOut[0] : null, outPoint: inOut ? inOut[1] : null, ...parts };
    } finally {
      state.clips = keep.clips;
      if (ratio) { [cv.width, cv.height] = keep.size; renderPreview(); }
    }
    const target = dir ? { path: `${dir}/${String(name).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 100) || 'FrameLab'}.mp4` } : await api.exportTarget({ name, ext: 'mp4' });
    if (!target || !target.path) throw new Error('Không mở được thư mục xuất');
    job.outputPath = target.path;
    job.motionClips = await renderMotionClips(job, () => {}, stopped);
    if (stopped()) throw new Error('Đã dừng');
    const res = await api.exportTimeline(job);
    if (!res.ok) throw new Error(res.error);
    return res.outputPath;
  }

  let projectTemplates = [];
  const saveTemplates = () => api && api.saveConfig({ projectTemplates }).catch(() => {});
  const isSlot = (c) => c.track === 'V1' && ['image', 'video'].includes(c.type);
  // Thay tệp vào chỗ trống của mẫu, giữ mốc thời gian; hình luôn phủ kín như bản mẫu
  function fitMedia(c, m) {
    const cv = $('previewCanvas');
    const old = state.mediaLibrary.find((x) => x.id === c.mediaId) || { width: m.width, height: m.height };
    const rel = (Number(c.scale) || 100) / coverScaleFor(old, cv.width, cv.height);
    return { ...c, origin: undefined, mediaId: m.id, filePath: m.filePath, name: m.name, type: m.type, hasAudio: m.hasAudio, trimStart: 0, sourceDuration: m.duration, scale: rel >= 0.98 || old.width === m.width ? rel * coverScaleFor(m, cv.width, cv.height) : 100, speed: m.type === 'video' && m.duration < c.duration ? Math.max(0.25, m.duration / c.duration) : 1 };
  }

  // Chạy lệnh của Agent từ các tab khác; gán khi cầu nối đã sẵn sàng
  let runAgent = async () => { throw new Error('App đang mở, chờ một chút'); };
  ProjectTools.init({
    state, api, toast: showToast, openModal, closeModal, history: () => historyMgr, size: formatCompactSize, clock: formatMmSs,
    save: () => flushAutosave().then(saveCurrentProjectSilently),
    cover: () => { try { return captureFrame('image/jpeg', 0.65); } catch (_) { return ''; } },
    load: loadProjectIntoEditor,
    revive: (items) => items.forEach((m) => { lostMedia.delete(m.id); proxyTried.delete(m.id); if (AudioTools) AudioTools.forgetWave(m.id); createMediaElement(m); if (needsProxy(m)) makeProxy(m); }),
    refresh: () => { if (state.activeTab === 'media') renderMediaPanel(); renderTimeline(); renderPreview(); scheduleAutosave(); reloadProjectLuts(); }
  });
  function initTools() {
    if (!api || !api.tools) return;
    const plainClip = (m) => ({ mediaId: m.id, name: m.name, filePath: m.filePath || '', type: m.type, speed: 1, sourceDuration: m.duration, hasAudio: m.hasAudio !== false, posX: 0, posY: 0, rotation: 0, opacity: 100, blendMode: 'normal', blendEnabled: true, effect: 'none', filterPreset: 'none', transition: 'none', audioBasicEnabled: true, fadeIn: 0, fadeOut: 0, disabled: false });
    DungUi.init({
      state, api, pro: Pro, motionFx: MotionFx, toast: showToast, history: (label) => pushHistory(label, 'user'), save: scheduleAutosave, refresh: refreshAll, clock: formatMmSs,
      renderPreview: () => { if (!state.isPlaying) renderPreview(); }, renderTimeline, renderInspector, wave: repaintWave, sync: () => syncPlaybackMedia(true),
      ensureTrack: ensureTrackState, freeTrack: findFreeTrack, selected: getSelectedClip, media: userMedia, src: getMediaSrc, blank: plainClip,
      thumb: (m) => ((Pro.getThumbnailStrip(m.id, { ...m, url: getMediaSrc(m) }, state.mediaElements.get(m.id), renderMediaPanel) || [])[0] || ''),
      cover: (m) => coverScaleFor(m, $('previewCanvas').width, $('previewCanvas').height),
      seek: (t) => { state.currentTime = Math.max(0, t); updatePlayheadUI(); if (!state.isPlaying) renderPreview(); },
      // Kim phát ở ngoài clip thì đưa vào trong để thấy ngay thay đổi
      look: (c) => { if (state.currentTime >= c.start && state.currentTime < c.start + c.duration) return; state.currentTime = c.start + Math.min(0.7, c.duration / 2); updatePlayheadUI(); },
      cpuLut: (img, lut) => ColorVoiceTts.applyLutToImageData(img, lut, 1),
      levels: () => { const out = {}; const t = state.currentTime; if (state.isPlaying) playbackClips().forEach((c) => { if (t < c.start || t >= c.start + c.duration) return; const v = Pro.levelOf(getPlayback().get(c.id)); if (v > (out[c.track] || 0)) out[c.track] = v; }); return out; }
    });
    Tools.init({
      state, api, batch: batchCtl, repaint: () => { if (!state.isPlaying) renderPreview(); }, renderInspector, batchSave: scheduleAutosave, evalKeys: MotionFx.evaluateKeyframes, textBox: (c) => { const cv = $('previewCanvas'); return renderAnimatedCaption(getScratchCanvas(34, cv.width, cv.height).getContext('2d'), cv, c, c.start + Math.min(0.6, c.duration / 2)); }, onToolProgress: () => { showAiRem(); Lop.showJob(); window.FrameLabAiPanel.paintJobs(); }, callAi, pushHistory, addMediaItems, placeClip, clipRect, isSlot, fitMedia, exportVariant,
      paintDemo: (kind, ...a) => DEMO_PAINT[kind](...a), fontsOfMotion: Motion.fontsOf, loadFonts: Fonts.loadAll,
      toast: showToast,
      modal: (on) => (on ? openModal('coverDesignerModal') : closeModal('coverDesignerModal')),
      setCover: (url) => { state.coverThumbDataUrl = url; if ($('exportCoverImg')) $('exportCoverImg').src = url; },
      refresh: refreshAll,
      rerender: renderMediaPanel,
      fileUrl: toFileUrl,
      selected: getSelectedClip,
      selectedAll: getSelectedClips,
      select: (id) => { state.selectedClipId = id; },
      seek: (t) => { state.currentTime = Math.max(0, t); updatePlayheadUI(); renderPreview(); },
      players: () => getPlayback().size(),
      // Lấy khung hình sạch ở nhiều mốc: fn(canvas, giây, số thứ tự), xong trả kim phát về chỗ cũ
      frames: async (times, fn) => {
        if (state.isPlaying) togglePlay();
        const back = state.currentTime;
        const cv = $('previewCanvas');
        try {
          for (const [i, t] of times.entries()) {
            state.currentTime = Math.max(0, t);
            await getPlayback().prepare(state.currentTime, 2500);
            await new Promise((r) => setTimeout(r, 30));
            state.hideGuides = true;
            renderPreview();
            const copy = document.createElement('canvas');
            copy.width = cv.width; copy.height = cv.height;
            copy.getContext('2d').drawImage(cv, 0, 0);
            state.hideGuides = false;
            await fn(copy, t, i);
          }
        } finally { state.hideGuides = false; state.currentTime = back; updatePlayheadUI(); renderPreview(); }
      },
      total: getTotalDuration,
      clock: formatMmSs,
      hasAi: () => getAiCandidates('script').length > 0,
      aiReady: (f) => getAiCandidates(f).length > 0,
      pause: () => { if (state.isPlaying) togglePlay(); },
      speak,
      voices: () => ColorVoiceTts.FREE_TTS_VOICES,
      ownVoices,
      apiVoices: () => ColorVoiceTts.API_TTS_VOICES,
      agent: (acts, o) => runAgent(acts, o),
      reviewWithUser: (ids, brief) => aiEditorCtrl && aiEditorCtrl.review(ids, brief),
      timedWords: CaptionAss.getTimedWords,
      ensureTrack: ensureTrackState,
      freeOverlay: freeOverlayTrack,
      captionsFrom: async (clip, segments) => { const n = await placeCaptions(clip, segments); refreshAll(); return n; },
      openTab: (tab) => setActiveTab(tab),
      mediaThumb: (m, redo) => (((m.type !== 'audio' && Pro.getThumbnailStrip(m.id, { ...m, url: getMediaSrc(m) }, state.mediaElements.get(m.id), redo)) || [])[0] || ''),
      addAtPlayhead: (m) => { const clip = placeClip(m, state.currentTime, m.duration, m.type === 'audio' ? null : freeOverlayTrack(state.currentTime, m.duration)); state.selectedClipId = clip.id; refreshAll(); },
      setSetting: (k, val) => { state.settings[k] = val; api.saveConfig({ settings: state.settings }).catch(() => {}); },
      showList: (key, view) => { Object.assign(listView[key], view); },
      userMedia,
      pickedMedia: () => state.mediaPicked,
      sourceDuration: (c) => (c.speedRamp && c.speedRamp !== 'none' ? MotionFx.mapSpeedRampTime(c.speedRamp, c.duration, c.duration) : c.duration * (Number(c.speed) || 1)),
      coverScale: (m) => coverScaleFor(m, $('previewCanvas').width, $('previewCanvas').height),
      reframe: reframeClips,
      openPage: (u) => api.openSourcePage(u),
      openKeys: (id) => { openModal('aiModal'); $(id).scrollIntoView({ block: 'center' }); },
      fonts: () => Fonts.all().map((f) => f.id).filter((f) => f !== 'Archivo Black'),
      brand: () => state.settings.brand || {},
      setBrand: (part) => { state.settings.brand = { ...(state.settings.brand || {}), ...part }; api.saveConfig({ settings: state.settings }).catch(() => {}); },
      setLut: (id, file, name, cube) => { const c = state.clips.find((x) => x.id === id); if (!c) return; state.lutCache.set(file, ColorVoiceTts.parseCubeLut(cube)); Object.assign(c, { lutPath: file, lutName: name, lutIntensity: 100 }); },
      addText: (o) => { const track = o.track || findFreeTrack('T', o.start, o.duration); ensureTrackState(track); const clip = { type: 'text', name: String(o.text).slice(0, 26), ...textClipBase(), ...o, id: newCaptionId(), track }; state.clips.push(clip); return clip; },
      libraryMedia: async (id) => {
        const item = LibraryPanel.find(id);
        const res = await (LibraryPanel.isKho(item) ? api.getKhoAsset(item.file) : api.importLibraryAsset(item.file)).catch(() => null);
        if (!res || !res.ok) return null;
        return addMediaItems([{ name: item.name, filePath: res.filePath, probe: res.probe, type: item.file.endsWith('.webm') ? 'video' : 'image', duration: item.duration || 3 }])[0];
      },
      beats: async (c) => { const d = await AudioTools.decodeAudioSamples(c.mediaId, getMediaSrc(state.mediaLibrary.find((m) => m.id === c.mediaId))); return d ? AudioTools.detectBeatsFromSamples(d.samples, d.sampleRate) : []; },
      saveText: (content, ext) => {
        const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(state.project.name || 'FrameLab').replace(/[\\/:*?"<>|]+/g, '_')}.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      templates: () => projectTemplates,
      saveTemplate: () => {
        const clips = state.clips.filter((c) => !c.disabled);
        if (!clips.some(isSlot)) return showToast('Cần có ít nhất một ảnh hoặc video trên V1');
        const media = state.mediaLibrary.filter((m) => m.filePath && clips.some((c) => c.mediaId === m.id)).map(({ objectUrl, ...m }) => m);
        projectTemplates = [{ id: `tpl_${Date.now()}`, name: state.project.name || 'Mẫu mới', ratio: state.project.ratio, duration: getTotalDuration(), clips: JSON.parse(JSON.stringify(clips)), media }, ...projectTemplates].slice(0, 60);
        saveTemplates();
        showToast('Đã lưu mẫu');
      },
      deleteTemplate: (id) => { projectTemplates = projectTemplates.filter((x) => x.id !== id); saveTemplates(); },
      useTemplate: (id, files, texts) => {
        const tpl = projectTemplates.find((x) => x.id === id);
        if (!tpl) return false;
        const slots = tpl.clips.filter(isSlot).sort((a, b) => a.start - b.start);
        if (!files.length) { showToast('Hãy chọn ảnh hoặc video'); return false; }
        pushHistory('Tạo từ mẫu');
        if (tpl.ratio && tpl.ratio !== state.project.ratio) { state.project.ratio = Ratios.valid(tpl.ratio); applyCanvasAspectRatio(); }
        const ids = new Map();
        tpl.media.forEach((m) => { const [x] = addMediaItems([{ ...m, probe: { width: m.width, height: m.height, hasAudio: m.hasAudio, hasVideo: m.type !== 'audio', duration: m.duration } }]); ids.set(m.id, x.id); });
        const mine = addMediaItems(files.map((f) => ({ name: f.name, filePath: f.filePath, probe: f.probe })));
        let ti = 0;
        state.clips = tpl.clips.map((c) => {
          const x = { ...JSON.parse(JSON.stringify(c)), id: `${c.type === 'text' ? 'cap' : 'c'}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, ...(c.mediaId ? { mediaId: ids.get(c.mediaId) || c.mediaId } : {}) };
          if (!c.caption && c.type === 'text') x.id = x.id.replace('cap_', 't_');
          ensureTrackState(x.track);
          if (c.type === 'text' && !c.wave && !(c.art && c.art.kind === 'orbit')) { const t = texts[ti++]; if (t !== undefined && t !== c.text) { x.text = t; x.name = t.slice(0, 26); delete x.words; delete x.hot; } return x; }
          const n = slots.indexOf(c);
          return n >= 0 ? fitMedia(x, mine[n % mine.length]) : x;
        });
        state.selectedClipId = null;
        state.currentTime = 0;
        refreshAll();
        return true;
      }
    });
    Lop.init(Tools.context());
    ExtPanel.init(Tools.context());
    window.FrameLabPoint.init(Tools.context());
    if (api.publishSkill) setTimeout(() => api.publishSkill({ tools: Tools.describe(), forms: window.FrameLabForms.catalog('form', '', 200).items }).catch(() => {}), 2500);
  }

  async function init() {
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${FxPack.svgDefs()}</svg>`);
    applyCanvasAspectRatio();

    if (api) {
      const cfg = await api.getConfig();
      $('appVersionLabel').textContent = `FrameLab v${cfg.appVersion}`;
      state.aiConfig.geminiKey = cfg.geminiKey || '';
      state.aiConfig.groqKey = cfg.groqKey || '';
      state.aiConfig.claudeKey = cfg.claudeKey || '';
      state.aiConfig.freeOnly = cfg.freeOnly !== undefined ? Boolean(cfg.freeOnly) : true;
      state.aiConfig.discoveredModels = { gemini: [], groq: [], claude: [], ...(cfg.discoveredModels || {}) };
      if (cfg.dailyUsage && cfg.dailyUsage.counts) {
        state.aiConfig.dailyUsage = cfg.dailyUsage;
      }
      ensureFreshUsageCycle();
      state.aiConfig.assignments = Router.autoAssignModels(
        state.aiConfig.discoveredModels.gemini,
        state.aiConfig.discoveredModels.groq,
        cfg.aiAssignments || {},
        { freeOnly: state.aiConfig.freeOnly, usageMap: state.aiConfig.dailyUsage.counts, claude: state.aiConfig.claudeKey ? state.aiConfig.discoveredModels.claude : [] }
      );
      if (cfg.settings) state.settings = { ...state.settings, ...cfg.settings };
      if ([0.5, 0.25].includes(state.settings.previewQuality)) state.previewQuality = state.settings.previewQuality;
      $('previewQualSelect').value = String(state.previewQuality);
      document.documentElement.setAttribute('data-theme', state.settings.theme === 'light' ? 'light' : 'dark');
      if (!state.settings.draftDir && cfg.defaultProjectDir) state.settings.draftDir = cfg.defaultProjectDir;
      if (cfg.defaultProjectDir) state.project.path = `${cfg.projectsDir || state.settings.draftDir}/${state.project.name}`;
      if (cfg.homeNote) setTimeout(() => showToast(cfg.homeNote), 1500);
      $('geminiKeyInput').value = state.aiConfig.geminiKey;
      $('groqKeyInput').value = state.aiConfig.groqKey;
      $('claudeKeyInput').value = state.aiConfig.claudeKey;
      $('pixabayKeyInput').value = cfg.pixabayKey || '';
      $('freesoundKeyInput').value = cfg.freesoundKey || '';
      $('khoRepoInput').value = cfg.khoRepo || '';
      $('khoTokenInput').value = cfg.githubToken || '';
      state.khoRieng = Boolean(cfg.khoRepo && cfg.githubToken);
      useOnlineCovers(Boolean(cfg.pixabayKey));
      projectTemplates = Array.isArray(cfg.projectTemplates) ? cfg.projectTemplates : [];
      initTools();
      if (AudioTools && api.tools) AudioTools.setWaveReader(async (file) => { const res = await api.tools.pcm({ file, rate: 8000, ch: 1 }); return res && res.ok ? new Float32Array(res.data.buffer, res.data.byteOffset, res.data.byteLength >> 2) : null; });
      $('chkFreeOnly').checked = state.aiConfig.freeOnly;
      state.ffmpegPath = cfg.customFfmpegPath || '';

      api.onExportProgress((p) => {
        if (!exportRun.active) return;
        // Chạy lô: sang video kế tiếp thì tính lại từ đầu
        if (p.batchFile !== exportRun.batchFile) Object.assign(exportRun, { batchFile: p.batchFile, startedAt: Date.now() });
        exportRun.percent = p.percent;
        paintExportRun();
      });
    }

    if (api && api.listFonts) Fonts.setMine(await api.listFonts().catch(() => []));
    if (api && api.localMotion) {
      localMotions = await api.localMotion.list().catch(() => []);
      api.localMotion.onProgress((p) => { localBusy = p.end ? null : p; if ($('btnMotionMine')) $('btnMotionMine').textContent = localBusy ? `Dừng ${p.done}/${p.total}` : '+ Tệp'; });
    }
    if (api && api.privateKho) {
      await loadPrivateKho(false);
      await loadMyMusic(false);
      if (state.khoRieng) loadPrivateKho(true).then(() => loadMyMusic(true));
      api.music.onProgress((p) => { if (!LibraryPanel.mine.sync) return; const b = document.querySelector('[data-nhac="stop"]'); LibraryPanel.mine.sync = p; if (b) b.textContent = `Đang đưa lên ${p.percent}%`; else if (state.activeTab === 'audio') renderMediaPanel(); });
      api.privateKho.onProgress((p) => { if (!remoteBusy.has(p.id)) return; remoteBusy.set(p.id, p.percent); const el = document.querySelector(`:is([data-far="${p.id}"], [data-shared="motion:${p.id}"]) .far-get`); if (el) el.textContent = `${p.percent}%`; });
    }
    updateAiStatusPill();
    renderAiAssignmentTable();
    renderMediaPanel();
    renderInspector();
    renderTimeline();
    renderPreview();
    initSplitters();
    renderHomeProjects();

    // Bộ xem lại dùng chung cho cầu nối Agent và AI Editor
    let agentCtx = null;
    const agentRoom = window.FrameLabRoom.create({ stamp: window.FrameLabReview.stamp });
    const agentJobs = window.FrameLabJobs.create({ onChange: () => { window.FrameLabAiPanel.paintJobs(); if (connectBridgeCtrl) connectBridgeCtrl.scheduleStatePublish(400); } });
    const lookAt = (imageBase64, prompt) => (getAiCandidates('vision').length ? callAi('vision', (cfg) => api.analyzeFrame({ ...cfg, imageBase64, prompt })) : null);
    // Gửi bản nháp có tiếng cho Gemini; model nào không nhận video thì thử model kế tiếp
    const watchVideo = async (videoPath, prompt) => {
      const list = getAiCandidates('vision').filter((c) => c.provider === 'gemini' && !/gemma/i.test(c.id)).slice(0, 3);
      if (!list.length) throw new Error('Chưa có key Gemini để nghe và xem video');
      const { res } = await aiPacer.run(list, async (c) => { const got = await api.lab.watch({ provider: 'gemini', model: c.id, apiKey: state.aiConfig.geminiKey, videoPath, prompt }); if (got && got.ok) await recordAiUsage('gemini', c.id, null); return got; }, { cost: () => 12000, onBusy: (c, err) => markAiBlocked('gemini', c.id, err) });
      return res;
    };
    const settleAt = async (t) => { await getPlayback().prepare(t, 2500); await new Promise((r) => setTimeout(r, 30)); };
    // Mỗi bản dựng giữ riêng các bước hoàn tác của nó trong lúc mở app
    const pastOf = new Map();
    const swapHistory = (from, to) => {
      const key = (id) => `${state.currentProjectFilePath}|${id}`;
      pastOf.set(key(from), [state.history, state.future]);
      [state.history, state.future] = pastOf.get(key(to)) || [[], []];
      state.geminiDiffBase = null;
      $('geminiDiffBar')?.classList.remove('open');
      if (historyMgr) { historyMgr.clear(state.clips); refreshHistoryPopoverUI(); }
    };
    // Cả lượt nhiều bước của AI Editor: giữ lượt với các AI khác, gom thành một lần hoàn tác
    const aiTurn = (fn) => { agentRoom.sync(state); agentRoom.meet('AI Editor', 'AI Editor'); return agentRoom.enter('AI Editor', async () => { batchCtl.begin('AI Editor'); try { return await fn(); } finally { batchCtl.end(); agentRoom.sync(state); refreshAll(); } }); };
    runAgent = (acts, o = {}) => window.FrameLabConnectBridge.executeBridgeActions({ ...agentCtx, onGeminiDiffReady: undefined }, acts, { agent: 'FrameLab', stepDelayMs: 0, silentToast: true, ...o });
    const agentReview = window.FrameLabReview.create({
      state, api, total: getTotalDuration, draw: renderPreview, canvas: () => $('previewCanvas'),
      stop: () => { if (state.isPlaying) togglePlay(); },
      settle: settleAt,
      pcm: async (file) => { const res = await api.tools.pcm({ file, rate: 8000, ch: 1 }); return res && res.ok ? new Float32Array(res.data.buffer, res.data.byteOffset, res.data.byteLength >> 2) : null; },
      detectBeats: AudioTools.detectBeatsFromSamples
    });
    if (window.FrameLabAIEditor) {
      aiEditorCtrl = window.FrameLabAIEditor.init({
        review: agentReview,
        run: (acts, onStep, more) => window.FrameLabConnectBridge.executeBridgeActions(agentCtx, acts, { agent: 'AI Editor', session: 'AI Editor', stepDelayMs: 0, silentToast: true, onStep, ...more }),
        turn: aiTurn,
        stopJobs: () => { agentJobs.active().filter((j) => j.who === 'AI Editor').forEach((j) => agentJobs.stop(j.id)); if (Tools.busy()) Tools.stop(); },
        listen: (ask) => agentJobs.start('Bản nháp có tiếng', (j) => window.FrameLabLab.draft({ ask }, j), { who: 'AI Editor' }).done,
        look: lookAt,
        openExport: () => $('btnExportTop').click(),
        $,
        state,
        api,
        Router,
        Catalog,
        Pro,
        getMediaSrc,
        getTotalDuration,
        pushHistory,
        recordAiUsage,
        markAiBlocked,
        pacer: aiPacer,
        addTextClip,
        addBgmTrackToTimeline,
        cutRangeOnTimeline,
        runAutoCaptions,
        runBatchTranslateCaptions,
        runSpectralDenoiseClip,
        captureExportCover,
        renderTimeline,
        renderMediaPanel,
        renderInspector,
        renderPreview,
        showToast
      });
      if ($('homeScreen')?.classList.contains('open')) aiEditorCtrl?.hideAll();
      else aiEditorCtrl?.minimizeToFab();
    }

    if (window.FrameLabConnectBridge) {
      const aiBridgeCtx = {
        $, state, api, Router, Catalog, Pro,
        getMediaSrc, getTotalDuration, pushHistory, recordAiUsage,
        addTextClip, addBgmTrackToTimeline, cutRangeOnTimeline,
        runAutoCaptions, runBatchTranslateCaptions, runSpectralDenoiseClip,
        captureExportCover, renderTimeline, renderMediaPanel, renderInspector, renderPreview, showToast, addLook
      };
      const agentAssets = window.FrameLabBridgeAssets.create({
        state, api, Catalog, LibraryPanel, Fonts, Motion, addMediaItems,
        motions: () => ({ local: localMotions, remote: remoteMotions }),
        pics: () => [...pics('pack'), ...pics('meme').map((x) => ({ ...x, cat: `Meme · ${x.cat}` }))].filter((x) => x.far),
        setMotions: (l) => { localMotions = l; },
        refreshShared: refreshSharedAssetsList,
        parseLut: ColorVoiceTts.parseCubeLut
      });
      agentCtx = {
        captureFrame,
        room: agentRoom,
        jobs: agentJobs,
        settle: settleAt,
        callAi,
        hasAi: () => getAiCandidates('script').length > 0,
        look: lookAt,
        watchVideo,
        swapHistory,
        detectBeats: AudioTools.detectBeatsFromSamples,
        redraw: refreshAll,
        setRatio: (r) => { state.project.ratio = Ratios.valid(r); $('ratioSelect').value = state.project.ratio; applyCanvasAspectRatio(); },
        review: agentReview,
        assets: agentAssets,
        batch: batchCtl,
        undo: () => { batchCtl.end(); $('btnUndo').click(); batchCtl.begin('Agent'); },
        freeOverlayTrack,
        findFreeTrack,
        coverScale: (m) => coverScaleFor(m, $('previewCanvas').width, $('previewCanvas').height),
        ...aiBridgeCtx,
        addMediaItems,
        addMediaToTimeline,
        loadProjectIntoEditor,
        createNewProjectAndEnter,
        saveCurrentProjectSilently,
        togglePlay,
        getExportDimensions,
        collectExportClips,
        renderMotionClips,
        ensureCaptionFonts,
        onGeminiDiffReady: (beforeClips, diff, agent) => {
          if (!state.geminiDiffBase) state.geminiDiffBase = beforeClips;
          const bar = $('geminiDiffBar');
          // Nhiều AI cùng sửa thì kể đủ tên và tính từ lần chấp nhận gần nhất
          state.geminiDiffWho = bar && bar.classList.contains('open') ? [...new Set([...(state.geminiDiffWho || []), agent])] : [agent];
          const all = state.geminiDiffWho.length > 1 && AiAuto ? AiAuto.computeTimelineDiff(state.geminiDiffBase, state.clips) : diff;
          if ($('geminiDiffLabel')) $('geminiDiffLabel').textContent = `${state.geminiDiffWho.join(', ')}: ${all.summary || diff.summary}`;
          if (bar) bar.classList.add('open');
        },
        aiEditorExecuteActions: (acts) => window.FrameLabAIEditor && window.FrameLabAIEditor.executeActions
          ? window.FrameLabAIEditor.executeActions(aiBridgeCtx, acts)
          : []
      };
      api.onExportProgress((p) => { if (agentCtx.exporting) agentCtx.exporting.say('Xuất video', p.percent / 100); });
      if (api && api.lab) await window.FrameLabLab.init(agentCtx).catch(() => {});
      window.FrameLabAiPanel.init(agentCtx);
      window.FrameLabLab.onChange(() => { if (connectBridgeCtrl) connectBridgeCtrl.scheduleStatePublish(120); });
      connectBridgeCtrl = window.FrameLabConnectBridge.init(agentCtx);
    }

    $('winMin').addEventListener('click', () => api && api.minimize());
    $('winMax').addEventListener('click', () => api && api.toggleMaximize());
    if (api && api.onFlush) api.onFlush(() => { leaveEdits(); return flushAutosave(); });
    $('winClose').addEventListener('click', async () => { if (!api) return; leaveEdits(); await flushAutosave().catch(() => {}); api.closeWindow(); });

    $('btnMenu').addEventListener('click', (e) => {
      e.stopPropagation();
      $('mainMenu').classList.toggle('open');
    });
    document.addEventListener('click', () => $('mainMenu').classList.remove('open'));

    $('mainMenu').querySelectorAll('[data-action]').forEach((item) => {
      item.addEventListener('click', async () => {
        const act = item.dataset.action;
        if (act === 'import-media') handleImportMedia();
        else if (act === 'open-export') openExportModal();
        else if (act === 'go-home') goToHomeScreen();
        else if (act === 'open-settings') openSettingsModal('draft');
        else if (act === 'open-ai-settings') openModal('aiModal');
        else if (act === 'open-shortcuts') openSettingsModal('shortcuts');
        else if (act === 'quit-app' && api) { await flushAutosave().catch(() => {}); api.closeWindow(); }
        else if (act === 'new-project') {
          await flushAutosave();
          createNewProjectAndEnter(state.project.ratio);
          showToast('Đã tạo dự án mới');
        } else if (act === 'save-project' && api) {
          saveWarned = false;
          const res = await saveCurrentProjectSilently();
          if (res && res.ok) showToast(`Đã lưu dự án tại ${res.filePath}`);
        } else if (act === 'versions') ProjectTools.versions();
        else if (act === 'pack-project') ProjectTools.pack();
        else if (act === 'open-project' && api) {
          const opened = await api.openProject();
          if (opened && opened.data) {
            await flushAutosave();
            loadProjectIntoEditor(opened.data, opened.filePath, opened);
          } else if (opened && opened.error) showToast(opened.stopped ? 'Đã dừng' : opened.error);
        }
      });
    });

    $('projectTitleInput').addEventListener('input', (e) => {
      state.project.name = e.target.value || 'FrameLab';
      renderInspector();
    });

    const applyLayoutMode = (classic, announce = false) => {
      $('workspaceRoot').classList.toggle('classic-layout', classic);
      $('setLayoutSelect').value = classic ? 'classic' : 'vertical';
      try { localStorage.setItem('capcap_layout', classic ? 'classic' : 'vertical'); } catch (_) {}
      requestAnimationFrame(() => {
        applyCanvasAspectRatio();
        renderTimeline();
        renderPreview();
      });
      if (announce) showToast(classic ? 'Đã chuyển sang bố cục ngang' : 'Đã chuyển sang bố cục dọc');
    };
    try {
      if (localStorage.getItem('capcap_layout') === 'classic') applyLayoutMode(true, false);
    } catch (_) {}
    $('setLayoutSelect').addEventListener('change', (e) => applyLayoutMode(e.target.value === 'classic', false));
    $('btnAiSettingsTop').addEventListener('click', () => {
      ensureFreshUsageCycle();
      updateAiStatusPill();
      renderAiAssignmentTable();
      openModal('aiModal');
    });
    $('btnExportTop').addEventListener('click', openExportModal);
    $('btnGoHomeTop')?.addEventListener('click', goToHomeScreen);
    $('btnSettingsTop')?.addEventListener('click', () => openSettingsModal('draft'));

    // Home Screen events
    $('homeWinMin')?.addEventListener('click', () => api && api.minimize());
    $('homeWinMax')?.addEventListener('click', () => api && api.toggleMaximize());
    $('homeWinClose')?.addEventListener('click', () => api && api.closeWindow());
    $('btnHomeSettings')?.addEventListener('click', () => openSettingsModal('draft'));
    $('btnHomeAi')?.addEventListener('click', () => {
      ensureFreshUsageCycle();
      updateAiStatusPill();
      renderAiAssignmentTable();
      openModal('aiModal');
    });
    $('btnCreateNewProject')?.addEventListener('click', () => createNewProjectAndEnter(state.homeRatio));
    $('btnHomeSearch')?.addEventListener('click', () => {
      const wrap = $('homeSearchWrap');
      wrap?.classList.toggle('open');
      if (wrap?.classList.contains('open')) $('homeSearchInput')?.focus();
      else { state.homeSearch = ''; if ($('homeSearchInput')) $('homeSearchInput').value = ''; renderHomeProjects(); }
    });
    $('homeSearchInput')?.addEventListener('input', (e) => {
      state.homeSearch = e.target.value;
      renderHomeProjects();
    });
    $('btnHomeViewMode')?.addEventListener('click', () => {
      state.homeViewMode = state.homeViewMode === 'grid' ? 'list' : 'grid';
      renderHomeProjects();
    });
    $('btnHomeTrash')?.addEventListener('click', () => {
      state.homeTrashView = !state.homeTrashView;
      renderHomeProjects();
    });
    $('btnHomeBackActive')?.addEventListener('click', () => {
      state.homeTrashView = false;
      renderHomeProjects();
    });
    $('btnHomeEmptyTrash')?.addEventListener('click', async () => {
      if (!api || !api.emptyTrash) return;
      await api.emptyTrash();
      renderHomeProjects();
      showToast('Đã dọn sạch thùng rác');
    });
    $('setShortcutSearch')?.addEventListener('input', (e) => {
      renderCustomizableShortcuts(e.target.value.trim().toLowerCase());
    });
    $('btnResetShortcuts')?.addEventListener('click', async () => {
      state.settings.customShortcuts = {};
      showShortcutConflict('');
      renderCustomizableShortcuts($('setShortcutSearch')?.value.trim().toLowerCase() || '');
      if (api) await api.saveConfig({ settings: state.settings });
      showToast('Đã đặt lại toàn bộ phím tắt về mặc định');
    });
    $('btnAgentOpenBridgeDir')?.addEventListener('click', () => {
      const p = $('agentBridgePathInput')?.value.trim();
      if (p && api && api.openInExplorer) api.openInExplorer(p);
    });
    $('btnConnectClaude').addEventListener('click', async () => {
      if (!api) return;
      const res = await api.connectClaude();
      if (!res.ok) return showToast(res.error);
      showToast(res.opened ? 'Bấm Install trong Claude để hoàn tất' : 'Chưa mở được Claude, hãy cài Claude Desktop trước');
    });
    $('btnAgentCopyBridgePath')?.addEventListener('click', async () => {
      const p = $('agentBridgePathInput')?.value.trim();
      if (!p) return;
      try { await navigator.clipboard.writeText(p); showToast('Đã sao chép đường dẫn thư mục cầu nối'); }
      catch (_) { showToast(p); }
    });
    $('setThemeSelect')?.addEventListener('change', (e) => {
      const mode = e.target.value === 'light' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', mode);
    });
    $('btnHomeOpenFile')?.addEventListener('click', async () => {
      if (!api) return showToast('Mở tệp dự án hoạt động trong ứng dụng FrameLab Desktop');
      const opened = await api.openProject();
      if (opened && opened.data) loadProjectIntoEditor(opened.data, opened.filePath, opened);
      else if (opened && opened.error) showToast(opened.stopped ? 'Đã dừng' : opened.error);
    });

    // 4-Tab Settings Modal events
    $('settingsTabsBar')?.querySelectorAll('.settings-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.stab;
        $('settingsTabsBar').querySelectorAll('.settings-tab').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.settings-pane').forEach((pEl) => pEl.classList.toggle('active', pEl.dataset.spane === tab));
      });
    });
    $('btnPickDraftDir')?.addEventListener('click', async () => {
      if (!api) return;
      const dir = await api.pickFolder($('setDraftDir').value);
      if (dir) $('setDraftDir').value = dir;
    });
    $('btnPickExportDir').addEventListener('click', async () => {
      if (!api) return;
      const dir = await api.pickFolder($('setExportDir').value);
      if (dir) $('setExportDir').value = dir;
    });
    $('btnPickPresetsDir')?.addEventListener('click', async () => {
      if (!api) return;
      const dir = await api.pickFolder($('setPresetsDir').value);
      if (dir) $('setPresetsDir').value = dir;
    });
    $('btnClearCache')?.addEventListener('click', async () => {
      if (!api) return;
      const res = await api.clearCache('cache');
      $('setCacheSizeLabel').textContent = '0 B';
      showToast(`Đã xóa ${formatBytes(res.freedBytes)} bộ nhớ đệm`);
    });
    $('btnClearProxy')?.addEventListener('click', async () => {
      if (!api) return;
      liteOf.clear();
      liteTried.clear();
      renderPreview();
      const res = await api.clearCache('proxy');
      $('setProxySizeLabel').textContent = '0 B';
      showToast(`Đã xóa ${formatBytes(res.freedBytes)} bộ nhớ proxy`);
    });
    $('btnSetBrowseFfmpeg')?.addEventListener('click', async () => {
      if (!api) return;
      const pF = await api.pickFfmpegPath();
      if (pF) $('setFfmpegPath').value = pF;
    });
    $('btnSetOpenAiModal')?.addEventListener('click', () => {
      closeModal('settingsModal');
      openModal('aiModal');
    });
    $('btnCheckUpdate')?.addEventListener('click', () => checkAppUpdate(true));
    if (api && api.onUpdateProgress) api.onUpdateProgress((pct) => { appUpdate.percent = pct; paintUpdateButtons(); });
    const autoCheck = () => { if (state.settings.autoUpdate !== false) checkAppUpdate(); };
    setTimeout(autoCheck, 4000);
    setInterval(autoCheck, 3 * 3600 * 1000);
    document.querySelectorAll('[data-update-btn]').forEach((b) => b.addEventListener('click', runAppUpdate));
    $('btnSaveSettings')?.addEventListener('click', async () => {
      state.settings = {
        ...state.settings,
        draftDir: $('setDraftDir').value.trim(),
        exportDir: $('setExportDir').value.trim(),
        presetsDir: $('setPresetsDir').value.trim(),
        cachePolicy: $('radCacheAuto').checked ? 'auto' : 'keep',
        cacheDays: Number($('setCacheDays').value) || 30,
        stepFrames: Math.max(1, Number($('setStepFrames').value) || 10),
        defaultImageDuration: Math.max(0.5, Number($('setImageDur').value) || 5),
        targetLoudness: Number($('setTargetLoudness').value) || -16,
        autoLayer: $('setAutoLayer').checked,
        defaultFps: Number($('setDefaultFps').value) || 30,
        timecodeFormat: $('setTimecodeFmt').value || 'frames',
        exportBeep: $('setExportBeep').checked,
        hwEncode: $('setHwEncode').checked,
        gpuEncoder: $('setGpuEncoder')?.value || 'auto',
        hwDecode: $('setHwDecode').checked,
        gpuUi: $('setGpuUi').checked,
        optimizeMode: $('setOptimizeMode').value || 'smart',
        proxyEnabled: $('setProxyEnabled').checked,
        maxCacheGb: Math.max(1, Number($('setMaxCacheGb').value) || 10),
        screenRecRes: $('setScreenRecRes')?.value || '1080',
        screenRecFps: Number($('setScreenRecFps')?.value) || 30,
        screenRecBitrate: Number($('setScreenRecBitrate')?.value) || 4500000,
        screenRecCountdown: Number($('setScreenRecCountdown')?.value ?? 3),
        screenRecMic: $('setScreenRecMic') ? $('setScreenRecMic').checked : true,
        screenRecMinOnRec: $('setScreenRecMinOnRec') ? $('setScreenRecMinOnRec').checked : true,
        screenRecAutoTimeline: $('setScreenRecAutoTimeline') ? $('setScreenRecAutoTimeline').checked : true,
        theme: $('setThemeSelect')?.value === 'light' ? 'light' : 'dark',
        autoUpdate: $('setAutoUpdate').checked,
        customShortcuts: (state.settings && state.settings.customShortcuts) || {}
      };
      document.documentElement.setAttribute('data-theme', state.settings.theme);
      const ffPath = $('setFfmpegPath').value.trim();
      state.ffmpegPath = ffPath;
      if (api) {
        await api.saveConfig({ settings: state.settings, customFfmpegPath: ffPath });
      }
      updatePlayheadUI();
      closeModal('settingsModal');
      showToast('Đã lưu cài đặt hệ thống FrameLab');
    });

    $('mainToolTabs').querySelectorAll('.tool-tab').forEach((btn) => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    });

    $('btnAddTrack').addEventListener('click', handleImportMedia);
    $('btnSplitClip').addEventListener('click', splitSelectedClip);
    $('btnTrimLeft').addEventListener('click', () => trimClipSide('left'));
    $('btnTrimRight').addEventListener('click', () => trimClipSide('right'));
    $('btnDeleteClip').addEventListener('click', deleteSelectedClip);
    document.addEventListener('click', () => {
      closeClipContextMenu();
      $('quickTransformMenu')?.classList.remove('open');
    });
    $('btnQuickTransform')?.addEventListener('click', (e) => {
      e.stopPropagation();
      $('quickTransformMenu')?.classList.toggle('open');
    });
    $('quickTransformMenu')?.querySelectorAll('[data-qtrans]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.qtrans;
        $('quickTransformMenu')?.classList.remove('open');
        $('aiEdModelPop')?.classList.remove('open');
        $('aiEdPromptDrawer')?.classList.remove('open');
        const c = getSelectedClip();
        if (act === 'freeze') { freezeFrameAtPlayhead(); return; }
        if (!c) return showToast('Hãy chọn một clip trên timeline trước');
        pushHistory();
        if (act === 'reverse') { c.reverse = !c.reverse; renderTimeline(); showToast(c.reverse ? 'Đã bật Đảo ngược clip khi xuất' : 'Đã tắt Đảo ngược clip'); }
        else if (act === 'mirror') { c.flipH = !c.flipH; renderInspector(); renderPreview(); showToast('Đã phản chiếu lật ngang clip'); }
        else if (act === 'rotate90') { c.rotation = ((Number(c.rotation) || 0) + 90) % 360; renderInspector(); renderPreview(); showToast(`Đã xoay clip ${c.rotation}°`); }
      });
    });
    $('btnSplitCompare')?.addEventListener('click', (e) => {
      state.splitCompare = !state.splitCompare;
      e.currentTarget.classList.toggle('active', state.splitCompare);
      renderPreview();
    });
    $('previewCanvas')?.addEventListener('pointerdown', (e) => {
      if (!state.splitCompare) return;
      const canvas = $('previewCanvas');
      const rect = canvas.getBoundingClientRect();
      const ratioX = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (Math.abs(ratioX - state.splitCompareX) > 0.12) return;
      const onMove = (ev) => {
        const r = canvas.getBoundingClientRect();
        state.splitCompareX = Math.max(0.05, Math.min(0.95, (ev.clientX - r.left) / Math.max(1, r.width)));
        renderPreview();
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
    $('previewQualSelect')?.addEventListener('change', (e) => {
      state.previewQuality = Number(e.target.value) || 1;
      state.settings.previewQuality = state.previewQuality;
      api.saveConfig({ settings: state.settings }).catch(() => {});
      ensureLite();
      renderPreview();
      showToast(`Đã chọn chất lượng xem trước ${e.target.options[e.target.selectedIndex].text}`);
    });
    $('btnPreviewZoom')?.addEventListener('click', (e) => {
      state.previewZoomed = !state.previewZoomed;
      e.currentTarget.classList.toggle('active', state.previewZoomed);
      $('previewCanvas').style.transform = state.previewZoomed ? 'scale(1.25)' : 'scale(1)';
    });
    $('btnEditCover')?.addEventListener('click', openCoverDesigner);
    window.FrameLabCover.bind();
    $('btnPickExportDest')?.addEventListener('click', async () => {
      if (!api) return;
      const dir = await api.pickFolder($('exportPathInput').value.replace(/[\\/][^\\/]*$/, ''));
      if (!dir) return;
      state.settings.exportDir = dir;
      await api.saveConfig({ settings: state.settings });
      refreshExportTarget();
    });
    let nameTimer = null;
    $('exportNameInput').addEventListener('input', () => { clearTimeout(nameTimer); nameTimer = setTimeout(refreshExportTarget, 200); });
    $('btnOpenExported').addEventListener('click', () => api.playExported());
    $('btnShowExported').addEventListener('click', () => api.openInExplorer(exportRun.outputPath));
    $('exportResSelect')?.addEventListener('change', updateExportEstimate);
    $('exportBitrateSelect')?.addEventListener('change', updateExportEstimate);
    $('btnAnalyzeFrame').addEventListener('click', runFrameAnalysisAi);
    $('btnDetectBeats')?.addEventListener('click', async () => {
      if (!AudioTools) return;
      const sel = getSelectedClip();
      const target = (sel && (sel.type === 'audio' || sel.type === 'video')) ? sel : state.clips.find((c) => c.type === 'audio' || c.type === 'video');
      if (!target) return showToast('Chưa có clip âm thanh hoặc video');
      const m = state.mediaLibrary.find((x) => x.id === target.mediaId);
      const dec = await AudioTools.decodeAudioSamples(target.mediaId, getMediaSrc(m));
      if (!dec) return showToast('Không thể giải mã sóng âm');
      const beats = AudioTools.detectBeatsFromSamples(dec.samples, dec.sampleRate);
      state.markers = beats.map((t, i) => ({ id: `mk_${i}`, time: Math.round((target.start + t) * 100) / 100, label: `Nhịp ${i + 1}` }));
      renderTimeline();
      state.project.markers = state.markers;
      scheduleAutosave();
      showToast(`Đã cắm ${state.markers.length} mốc nhịp`);
    });
    $('btnDetectScenes')?.addEventListener('click', async () => {
      if (!api || !api.detectScenes) return;
      const sel = getSelectedClip();
      const target = (sel && sel.type === 'video') ? sel : state.clips.find((c) => c.track === 'V1' && c.type === 'video');
      if (!target || !target.filePath) return showToast('Hãy chọn một clip video trên V1');
      showToast('Đang quét chuyển cảnh...');
      const res = await api.detectScenes({ filePath: target.filePath, threshold: 0.35, startSec: target.trimStart || 0, durationSec: target.duration * (target.speed || 1) }).catch(() => null);
      if (res && res.timedOut) showToast('Hết thời gian chờ quét cảnh');
      if (!res || !res.ok || !res.cuts || res.cuts.length === 0) return showToast(res && res.timedOut ? 'Hết thời gian chờ quét cảnh' : 'Không thấy điểm chuyển cảnh rõ rệt');
      const srcSpeed = target.speed || 1;
      const endTrim = (target.trimStart || 0) + target.duration * srcSpeed;
      const validCuts = res.cuts.filter((t) => t > (target.trimStart || 0) + 0.3 && t < endTrim - 0.3);
      if (validCuts.length === 0) return showToast('Không có điểm cắt trong phạm vi clip');
      pushHistory('Tách cảnh tự động', 'user');
      const idx = state.clips.findIndex((c) => c.id === target.id);
      const parts = [];
      let prevTrim = target.trimStart || 0;
      let curStart = target.start;
      [...validCuts, endTrim].forEach((cutT, i) => {
        const dur = Math.max(0.2, Math.round(((cutT - prevTrim) / srcSpeed) * 1000) / 1000);
        parts.push({ ...JSON.parse(JSON.stringify(target)), id: `c_${Date.now()}_${i}`, start: Math.round(curStart * 1000) / 1000, trimStart: Math.round(prevTrim * 100) / 100, duration: dur });
        curStart += dur;
        prevTrim = cutT;
      });
      state.clips.splice(idx, 1, ...parts);
      renderTimeline(); renderInspector(); renderPreview();
      showToast(`Đã tách thành ${parts.length} cảnh${res.timedOut ? ' · hết giờ, chưa quét hết' : ''}`);
    });
    $('btnAudioSync')?.addEventListener('click', async () => {
      if (!AudioTools) return;
      const vClip = state.clips.find((c) => c.track === 'V1' && c.type === 'video');
      const sel = getSelectedClip();
      const aClip = (sel && sel.type === 'audio') ? sel : state.clips.find((c) => c.type === 'audio');
      if (!vClip || !aClip) return showToast('Cần có cả video V1 và âm thanh A1');
      const vm = state.mediaLibrary.find((x) => x.id === vClip.mediaId);
      const am = state.mediaLibrary.find((x) => x.id === aClip.mediaId);
      const [vd, ad] = await Promise.all([
        AudioTools.decodeAudioSamples(vClip.mediaId, getMediaSrc(vm)),
        AudioTools.decodeAudioSamples(aClip.mediaId, getMediaSrc(am))
      ]);
      if (!vd || !ad) return showToast('Không thể đọc sóng âm để khớp');
      const sync = AudioTools.computeAudioSyncOffset(vd.samples, ad.samples, vd.sampleRate, 10);
      pushHistory('Khớp âm thanh', 'user');
      aClip.start = Math.max(0, Math.round((vClip.start + sync.offsetSec) * 100) / 100);
      renderTimeline(); renderPreview();
      showToast(`Đã khớp lệch ${sync.offsetSec}s`);
    });
    $('btnCompoundToggle')?.addEventListener('click', () => {
      if (!MotionFx) return;
      const sel = getSelectedClip();
      if (!sel) return showToast('Hãy chọn một clip trên timeline');
      if (sel.type === 'compound') {
        pushHistory('Tách nhóm clip', 'user');
        const res = MotionFx.ungroupCompoundClip(state.clips, sel.id);
        if (res) {
          state.clips = res.clips;
          state.selectedClipId = res.restored[0] ? res.restored[0].id : null;
          renderTimeline(); renderInspector(); renderPreview();
          showToast(`Đã tách ${res.restored.length} clip`);
        }
      } else {
        const picked = getSelectedClips();
        const overlapping = picked.length > 1 ? picked : state.clips.filter((c) => c.id === sel.id || (c.start < sel.start + sel.duration && c.start + c.duration > sel.start));
        pushHistory('Nhóm Compound Clip', 'user');
        const res = MotionFx.groupClipsToCompound(state.clips, overlapping.map((c) => c.id));
        if (res) {
          state.clips = res.clips;
          state.selectedClipId = res.compound.id;
          renderTimeline(); renderInspector(); renderPreview();
          showToast(`Đã nhóm ${res.compound.subClips.length} clip`);
        }
      }
    });
    $('btnAutoReframe')?.addEventListener('click', () => {
      if (!AiAuto || !MotionFx) return;
      const sel = getSelectedClip();
      const target = (sel && (sel.type === 'video' || sel.type === 'image')) ? sel : state.clips.find((c) => c.track === 'V1' && (c.type === 'video' || c.type === 'image'));
      if (!target) return showToast('Chưa có clip video hoặc ảnh để bám khung');
      const canvas = $('previewCanvas');
      if (!canvas) return;
      renderPreview();
      try {
        const ctx = canvas.getContext('2d');
        const idata = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const det = AiAuto.detectSubjectCenterFromImageData(idata, canvas.width, canvas.height);
        pushHistory('Auto Reframe bám khuôn mặt', 'user');
        const nextScale = Math.max(115, Number(target.scale) || 100);
        target.scale = nextScale;
        const shiftX = AiAuto.computeAutoReframePosX(det.cxNorm, canvas.width * (nextScale / 100), canvas.width);
        target.posX = shiftX;
        const localT = Math.max(0, state.currentTime - target.start);
        MotionFx.addOrUpdateKeyframe(target, localT, { posX: shiftX, posY: Number(target.posY) || 0, scale: nextScale, opacity: target.opacity ?? 100 });
        renderTimeline(); renderInspector(); renderPreview();
        showToast(`Đã bám chủ thể tại X=${shiftX}px`);
      } catch (err) {
        showToast(`Auto Reframe: ${err.message}`);
      }
    });
    $('btnAutoBroll')?.addEventListener('click', async () => {
      if (!AiAuto) return;
      const t1Caps = state.clips.filter((c) => getTrackFamily(c.track) === 'T' && !c.disabled);
      const prompts = AiAuto.extractBrollPromptsFromCaptions(t1Caps, 3);
      if (prompts.length === 0) return showToast('Cần có lời thoại hoặc phụ đề T1 để tự chèn B-Roll');
      const imgPool = userMedia().filter((m) => m.type === 'image');
      let inserted = 0;
      pushHistory('Tự động chèn B-Roll', 'user');
      for (let i = 0; i < prompts.length; i++) {
        const pr = prompts[i];
        let mediaItem = imgPool[i % Math.max(1, imgPool.length)] || null;
        if (!mediaItem && api && api.generateImage) {
          try {
            const res = await callAi('image', (cfg) => api.generateImage({ ...cfg, prompt: pr.prompt }));
            if (res && res.ok && res.base64) {
              const fname = `broll_${Date.now()}_${i}.png`;
              const saved = await api.saveMediaBuffer({ filename: fname, base64: res.base64 });
              const added = addMediaItems([{ name: fname, type: 'image', filePath: saved.filePath, objectUrl: `data:${res.mimeType || 'image/png'};base64,${res.base64}`, probe: saved.probe }]);
              mediaItem = added && added[0];
            }
          } catch (_) {}
        }
        if (mediaItem) {
          addMediaToTimeline(mediaItem.id, pr.start, 'V2');
          const placed = getSelectedClip();
          if (placed && placed.mediaId === mediaItem.id) {
            placed.duration = pr.duration;
            placed.scale = 82;
            placed.effect = 'zoom_in';
            inserted++;
          }
        }
      }
      renderTimeline(); renderPreview();
      showToast(inserted > 0 ? `Đã chèn ${inserted} ảnh B-Roll lên V2` : 'Thêm ảnh vào kho hoặc gắn Gemini API Key để tự tạo B-Roll');
    });
    $('btnMacroRec')?.addEventListener('click', async (e) => {
      if (!macroRecorder) return;
      if (!macroRecorder.isRecording()) {
        macroRecorder.start();
        e.currentTarget.classList.add('recording');
        showToast('Đang ghi Macro cho Gemini...');
      } else {
        const macro = macroRecorder.stop();
        e.currentTarget.classList.remove('recording');
        if (api && api.saveMacro) {
          await api.saveMacro(macro);
        }
        showToast(`Đã lưu Macro ${macro.name} gồm ${macro.stepCount} bước`);
      }
    });
    $('btnDiffAccept')?.addEventListener('click', () => {
      state.geminiDiffBase = null;
      $('geminiDiffBar')?.classList.remove('open');
      if (window.FrameLabLab.context()) window.FrameLabLab.accepted();
      showToast('Đã chấp nhận thay đổi');
    });
    $('btnDiffReject')?.addEventListener('click', () => {
      if (state.geminiDiffBase) {
        pushHistory('Trước khi hoàn tác Gemini');
        state.clips = JSON.parse(JSON.stringify(state.geminiDiffBase));
        state.geminiDiffBase = null;
        if (window.FrameLabLab.context()) window.FrameLabLab.rejected();
        renderTimeline(); renderMediaPanel(); renderInspector(); renderPreview();
      }
      $('geminiDiffBar')?.classList.remove('open');
      showToast('Đã hoàn tác toàn bộ phiên Agent');
    });
    $('btnGenExportMeta')?.addEventListener('click', async () => {
      if (!AiAuto) return;
      const t1Caps = state.clips.filter((c) => getTrackFamily(c.track) === 'T' && !c.disabled);
      const localMeta = AiAuto.buildLocalExportMetadata(state.project.name, t1Caps, state.markers || [], state.clips);
      let textOut = `Tiêu đề: ${localMeta.title}\nMô tả: ${localMeta.description}\nHashtag: ${localMeta.hashtags}\nMốc chương:\n${localMeta.chaptersText}`;
      try {
        if (api && api.generateText && getAiCandidates('script').length > 0) {
          showToast('Đang tạo tiêu đề và mốc chương bằng AI...');
          const res = await callAi('script', (cfg) => api.generateText({
            ...cfg,
            prompt: `Viết ngắn gọn tiếng Việt gồm Tiêu đề, Mô tả 1 câu, 5 Hashtag và Mốc chương từ dữ liệu video:\n${textOut}`
          }));
          if (res && res.ok && res.text) textOut = res.text.trim();
        }
      } catch (_) {}
      const box = $('exportAiMetaBox');
      if (box) { box.value = textOut; box.style.display = 'block'; }
      if ($('btnCopyExportMeta')) $('btnCopyExportMeta').style.display = 'inline-flex';
    });
    $('btnCopyExportMeta')?.addEventListener('click', () => {
      const box = $('exportAiMetaBox');
      if (box && box.value && navigator.clipboard) {
        navigator.clipboard.writeText(box.value).then(() => showToast('Đã sao chép tiêu đề, mô tả và mốc chương'), () => showToast('Chưa sao chép được'));
      }
    });
    $('btnAddBatchQueue').addEventListener('click', async (e) => {
      if (!api) return;
      const b = e.currentTarget;
      b.disabled = true;
      try {
        const job = await buildExportJob();
        if (!job) return;
        await bakeJob(job, (i, n) => { b.textContent = `Đang dựng ${i + 1}/${n}`; });
        const res = await api.enqueueBatchJob(job);
        showToast(res && res.ok ? 'Đã thêm vào hàng đợi' : (res && res.error) || 'Chưa thêm được vào hàng đợi');
        await refreshExportTarget();
      } catch (err) { showToast(err.message); } finally { b.disabled = false; b.textContent = '+ Hàng đợi'; }
    });
    $('btnRunBatchQueue').addEventListener('click', async () => {
      if (!api || exportRun.active) return;
      beginExportRun();
      const res = await api.runBatchQueue().catch((err) => ({ ok: false, error: err.message }));
      const good = ((res && res.results) || []).filter((x) => x.ok);
      if (!res || !res.ok) return showExportError((res && res.error) || 'Không chạy được hàng đợi');
      if (res.stopped) return showExportError('Đã hủy xuất');
      if (!good.length) return showExportError(res.results[0] ? res.results[0].error : 'Hàng đợi đang trống');
      finishExportRun(good[good.length - 1].outputPath);
      $('exportProgressLabel').textContent = `Đã xuất ${good.length}/${res.processed} video`;
    });
    if (api && api.batch) { api.batch.onChange(paintQueue); api.batch.list().then(paintQueue).catch(() => {}); }
    $('exportFormatSelect').addEventListener('change', onExportKind);
    if (api && api.listJsonTemplates) {
      api.listJsonTemplates().then((r) => {
        if (r && r.ok && Array.isArray(r.items)) state.customJsonTemplates = r.items;
      }).catch(() => {});
    }
    $('btnRecordVoice').addEventListener('click', toggleVoiceRecording);
    $('btnMagnet').addEventListener('click', (e) => { state.magnet = !state.magnet; e.currentTarget.classList.toggle('active', state.magnet); });
    $('btnRipple').addEventListener('click', (e) => { state.ripple = !state.ripple; e.currentTarget.classList.toggle('active', state.ripple); });
    $('btnUndo').addEventListener('click', () => {
      if (historyMgr) historyMgr.record(state.clips, 'Hiện tại');
      if (historyMgr && historyMgr.canUndo()) {
        const res = historyMgr.undo();
        if (res) {
          state.clips = res.clips;
          refreshHistoryPopoverUI();
          renderTimeline(); renderMediaPanel(); renderInspector(); renderPreview();
          return;
        }
      }
      if (historyMgr || state.history.length === 0) return;
      state.future.push(snapshot());
      bringBack(state.history.pop());
      renderTimeline();
      renderMediaPanel();
      renderInspector();
      renderPreview();
    });
    $('btnRedo').addEventListener('click', () => {
      if (historyMgr && historyMgr.canRedo()) {
        const res = historyMgr.redo();
        if (res) {
          state.clips = res.clips;
          refreshHistoryPopoverUI();
          renderTimeline(); renderMediaPanel(); renderInspector(); renderPreview();
          return;
        }
      }
      if (historyMgr || state.future.length === 0) return;
      state.history.push(snapshot());
      bringBack(state.future.pop());
      renderTimeline();
      renderMediaPanel();
      renderInspector();
      renderPreview();
    });
    $('btnHistoryPanel')?.addEventListener('click', (e) => {
      e.stopPropagation();
      refreshHistoryPopoverUI();
      $('historyPopover')?.classList.toggle('open');
    });
    $('btnMarkIn')?.addEventListener('click', () => {
      state.inPoint = Math.max(0, state.currentTime);
      if (state.outPoint != null && state.outPoint <= state.inPoint) state.outPoint = null;
      renderTimeline();
      showToast(`Điểm In: ${formatMmSs(state.inPoint)}`);
    });
    $('btnMarkOut')?.addEventListener('click', () => {
      state.outPoint = Math.max(0.1, state.currentTime);
      if (state.inPoint == null || state.inPoint >= state.outPoint) state.inPoint = 0;
      renderTimeline();
      showToast(`Vùng In–Out: ${formatMmSs(state.inPoint)} – ${formatMmSs(state.outPoint)}`);
    });
    $('btnClearInOut')?.addEventListener('click', () => {
      state.inPoint = null;
      state.outPoint = null;
      renderTimeline();
      showToast('Đã xóa vùng In–Out');
    });
    $('chkExportInOut')?.addEventListener('change', refreshExportPreflightUI);
    $('btnBenchGpu')?.addEventListener('click', async () => {
      if (!api || !api.benchmarkGpu) return;
      const resEl = $('gpuBenchResult');
      if (resEl) resEl.textContent = 'Đang đo...';
      const r = await api.benchmarkGpu().catch(() => null);
      if (r && r.ok) {
        if ($('setGpuEncoder')) $('setGpuEncoder').value = r.recommended;
        if (resEl) resEl.textContent = `${r.recommendedLabel} · ${r.speedX}x`;
        showToast(`Đã chọn: ${r.recommendedLabel}`);
      } else if (resEl) {
        resEl.textContent = 'CPU libx264';
      }
    });

    // Dynamic multi-layer drop zones are bound per render inside renderTimeline()

    $('btnTimelineCover')?.addEventListener('click', openCoverDesigner);

    // Sync vertical scroll between track headers and timeline tracks
    $('timelineScroll')?.addEventListener('scroll', () => {
      const hdr = document.querySelector('.track-headers');
      if (hdr) hdr.scrollTop = $('timelineScroll').scrollTop;
    });

    // Timeline mouse wheel: vertical scroll by default, Shift+Wheel horizontal, Ctrl+Wheel zoom
    $('timelineScroll')?.addEventListener('wheel', (e) => {
      const sc = $('timelineScroll');
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = sc.getBoundingClientRect();
        const cursorPx = e.clientX - rect.left + sc.scrollLeft;
        const cursorTime = cursorPx / Math.max(2, state.pxPerSec);
        const fitPps = computeFitTimelinePxPerSec();
        const rawNext = state.pxPerSec * (e.deltaY < 0 ? 1.18 : 0.84);
        if (rawNext <= fitPps * 1.03 && e.deltaY > 0) {
          state.timelineFitMode = true;
          state.pxPerSec = fitPps;
          $('tlZoomSlider').value = 0;
          renderTimeline();
          sc.scrollLeft = 0;
        } else {
          state.timelineFitMode = false;
          const nextPps = Math.max(fitPps, Math.min(160, Math.round(rawNext)));
          state.pxPerSec = nextPps;
          $('tlZoomSlider').value = Math.max(1, Math.min(160, Math.round(nextPps)));
          renderTimeline();
          sc.scrollLeft = Math.max(0, cursorTime * nextPps - (e.clientX - rect.left));
        }
        return;
      }
      if (e.shiftKey) {
        e.preventDefault();
        sc.scrollLeft += e.deltaY;
        return;
      }
      const hdr = document.querySelector('.track-headers');
      if (hdr) hdr.scrollTop = sc.scrollTop;
    }, { passive: false });

    $('tlZoomSlider').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (val <= 0) {
        state.timelineFitMode = true;
        state.pxPerSec = computeFitTimelinePxPerSec();
        renderTimeline();
        $('timelineScroll').scrollLeft = 0;
      } else {
        state.timelineFitMode = false;
        const fitPps = computeFitTimelinePxPerSec();
        state.pxPerSec = Math.max(fitPps, val);
        renderTimeline();
      }
    });
    $('btnZoomOut').addEventListener('click', () => {
      const cur = Number($('tlZoomSlider').value) || 0;
      const next = Math.max(0, cur - 15);
      $('tlZoomSlider').value = next;
      $('tlZoomSlider').dispatchEvent(new Event('input'));
    });
    $('btnZoomIn').addEventListener('click', () => {
      const cur = Number($('tlZoomSlider').value) || 0;
      const next = Math.min(160, cur === 0 ? Math.max(20, Math.round(state.pxPerSec + 15)) : cur + 15);
      $('tlZoomSlider').value = next;
      $('tlZoomSlider').dispatchEvent(new Event('input'));
    });

    $('btnExitSourcePreview')?.addEventListener('click', () => exitSourcePreview());
    const startPlayheadScrub = (e) => {
      if (e.button !== 0) return;
      if (state.previewMediaId) exitSourcePreview();
      const tlCanvas = $('timelineCanvas') || $('timeRuler');
      const tlScroll = $('timelineScroll');
      if (!tlCanvas) return;
      let scrubRaf = null;
      const seek = (clientX) => {
        const rect = tlCanvas.getBoundingClientRect();
        const x = Math.max(0, clientX - rect.left);
        state.currentTime = x / Math.max(1, state.pxPerSec);
        updatePlayheadUI();
        if (!scrubRaf) {
          scrubRaf = requestAnimationFrame(() => {
            scrubRaf = null;
            renderPreview();
          });
        }
      };
      seek(e.clientX);
      renderPreview();
      const onMove = (ev) => {
        if (tlScroll) {
          const sr = tlScroll.getBoundingClientRect();
          if (ev.clientX > sr.right - 24) tlScroll.scrollLeft += 16;
          else if (ev.clientX < sr.left + 24) tlScroll.scrollLeft = Math.max(0, tlScroll.scrollLeft - 16);
        }
        seek(ev.clientX);
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (scrubRaf) { cancelAnimationFrame(scrubRaf); scrubRaf = null; }
        renderPreview();
        syncPlaybackMedia(state.isPlaying);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    $('timeRuler').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      startPlayheadScrub(e);
    });

    $('playhead')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      startPlayheadScrub(e);
    });

    $('timelineScroll')?.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const sc = $('timelineScroll');
      if (e.target === sc && sc) {
        const sr = sc.getBoundingClientRect();
        if (e.clientX >= sr.left + sc.clientWidth || e.clientY >= sr.top + sc.clientHeight) return;
      }
      if (e.target.closest('.tl-clip, .clip-handle, #timeRuler, button, input, select, textarea')) return;
      state.lastFocusZone = 'timeline';
      state.selectedMediaId = null;
      startMarquee(e, (ev) => {
        if (state.previewMediaId) exitSourcePreview();
        const rect = $('timelineCanvas').getBoundingClientRect();
        state.currentTime = Math.max(0, ev.clientX - rect.left) / Math.max(1, state.pxPerSec);
        updatePlayheadUI();
        syncPlaybackMedia(state.isPlaying);
      });
    });

    $('btnPlayPause').addEventListener('click', togglePlay);
    $('btnPlayerGrid').addEventListener('click', () => { state.showGrid = !state.showGrid; renderPreview(); });

    // Direct manipulation on Preview Canvas: click to select, drag to move, corners to scale, bottom handle to rotate
    const previewCanvasEl = $('previewCanvas');
    if (previewCanvasEl) {
      const toCanvasPt = (ev) => {
        const r = previewCanvasEl.getBoundingClientRect();
        if (!r.width || !r.height) return { x: 0, y: 0 };
        return {
          x: ((ev.clientX - r.left) / r.width) * previewCanvasEl.width,
          y: ((ev.clientY - r.top) / r.height) * previewCanvasEl.height
        };
      };
      const toLocalPt = (pt, layer) => {
        const rad = -(layer.rotDeg * Math.PI) / 180;
        const dx = pt.x - layer.cx;
        const dy = pt.y - layer.cy;
        return {
          lx: dx * Math.cos(rad) - dy * Math.sin(rad),
          ly: dx * Math.sin(rad) + dy * Math.cos(rad)
        };
      };
      const hitHandle = (pt, layer) => {
        const { lx, ly } = toLocalPt(pt, layer);
        const hw = layer.w / 2;
        const hh = layer.h / 2;
        if (Math.hypot(lx, ly - (hh + 24)) <= 14) return 'rotate';
        for (const [hx, hy] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) {
          if (Math.hypot(lx - hx, ly - hy) <= 13) return 'scale';
        }
        const own = state.clips.find((c) => c.id === layer.clipId);
        if (own && own.type === 'text' && Math.abs(Math.abs(lx) - hw) <= 8 && Math.abs(ly) <= 14) return 'wrap';
        if (Math.abs(lx) <= hw + 6 && Math.abs(ly) <= hh + 6) return 'move';
        return '';
      };

      previewCanvasEl.addEventListener('pointermove', (ev) => {
        if (document.fullscreenElement) { previewCanvasEl.style.cursor = ''; return; }
        if (ev.buttons !== 0 || state.isPlaying || state.previewMediaId) return;
        const pt = toCanvasPt(ev);
        const sel = state.renderedLayers.find((l) => l.clipId === state.selectedClipId);
        if (sel) {
          const h = hitHandle(pt, sel);
          if (h === 'rotate') { previewCanvasEl.style.cursor = 'grab'; return; }
          if (h === 'scale') { previewCanvasEl.style.cursor = 'nwse-resize'; return; }
          if (h === 'wrap') { previewCanvasEl.style.cursor = 'ew-resize'; return; }
          if (h === 'move') { previewCanvasEl.style.cursor = 'move'; return; }
        }
        const hitAny = [...state.renderedLayers].reverse().find((l) => hitHandle(pt, l) === 'move');
        previewCanvasEl.style.cursor = hitAny ? 'pointer' : 'default';
      });

      previewCanvasEl.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        if (document.fullscreenElement) return togglePlay();
        if (state.previewMediaId) return;
        if (state.isPlaying) togglePlay();
        const pt = toCanvasPt(ev);
        let mode = '';
        let targetLayer = state.renderedLayers.find((l) => l.clipId === state.selectedClipId);
        if (targetLayer) mode = hitHandle(pt, targetLayer);
        if (!mode) {
          targetLayer = [...state.renderedLayers].reverse().find((l) => hitHandle(pt, l) === 'move');
          if (targetLayer) mode = 'move';
        }
        if (!targetLayer || !mode) {
          if (state.selectedClipId) {
            state.selectedClipId = null;
            renderTimeline();
            renderInspector();
            renderPreview();
          }
          return;
        }
        const clip = state.clips.find((c) => c.id === targetLayer.clipId);
        if (!clip) return;
        state.lastFocusZone = 'timeline';
        state.selectedMediaId = null;
        if (state.selectedClipId !== clip.id) {
          state.selectedClipId = clip.id;
          state.lastFocusZone = 'timeline';
          renderTimeline();
          renderInspector();
          renderPreview();
        }
        ev.preventDefault();
        const startPt = pt;
        const keyed = clip.type !== 'text' && (clip.keyframes || []).length ? MotionFx.evaluateKeyframes(clip, Math.max(0, state.currentTime - clip.start)) : clip;
        const origPosX = Number(keyed.posX) || 0;
        const origPosY = Number(keyed.posY) || 0;
        const origScale = Number(keyed.scale ?? 100);
        const startDist = Math.max(12, Math.hypot(startPt.x - targetLayer.cx, startPt.y - targetLayer.cy));
        const startAngle = Math.atan2(startPt.y - targetLayer.cy, startPt.x - targetLayer.cx);
        const origRot = Number(clip.rotation) || 0;
        let changed = false;
        let rafId = null;

        const onMove = (mev) => {
          const curPt = toCanvasPt(mev);
          if (!changed) pushHistory('Biến đổi trên khung hình');
          changed = true;
          if (mode === 'move') {
            let nx = Math.round(origPosX + (curPt.x - startPt.x));
            let ny = Math.round(origPosY + (curPt.y - startPt.y));
            const snapX = Math.abs(nx) <= 6;
            const snapY = Math.abs(ny) <= 6;
            if (snapX) nx = 0;
            if (snapY) ny = 0;
            clip.posX = nx;
            clip.posY = ny;
            state.canvasSnapGuide = { x: snapX, y: snapY };
          } else if (mode === 'scale') {
            const curDist = Math.max(10, Math.hypot(curPt.x - targetLayer.cx, curPt.y - targetLayer.cy));
            clip.scale = Math.max(10, Math.min(500, Math.round(origScale * (curDist / startDist))));
            Lop.holdCentre(clip, targetLayer, origScale, origPosX, origPosY, previewCanvasEl);
          } else if (mode === 'wrap') {
            const k = origScale / 100;
            const pct = Math.round((((Math.abs(toLocalPt(curPt, targetLayer).lx) * 2) / k - 24) / previewCanvasEl.width) * 100);
            const wrapWidth = Math.max(10, Math.min(100, pct));
            getTextTargets(clip).forEach((c) => { c.wrapWidth = wrapWidth; });
          } else if (mode === 'rotate') {
            const curAngle = Math.atan2(curPt.y - targetLayer.cy, curPt.x - targetLayer.cx);
            let deg = Math.round(origRot + ((curAngle - startAngle) * 180) / Math.PI);
            if (Math.abs(deg % 90) <= 3) deg = Math.round(deg / 90) * 90;
            clip.rotation = deg;
          }
          if (mode !== 'wrap') syncPlace(clip);
          if (mode === 'move' || mode === 'scale') DungUi.touch(clip, { posX: clip.posX, posY: clip.posY, ...(mode === 'scale' ? { scale: clip.scale } : {}) });
          if (!rafId) {
            rafId = requestAnimationFrame(() => {
              rafId = null;
              renderPreview();
            });
          }
        };

        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          if (rafId) cancelAnimationFrame(rafId);
          state.canvasSnapGuide = { x: false, y: false };
          if (changed) {
            renderInspector();
            renderPreview();
          }
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    }
    $('btnSocialPreview')?.addEventListener('click', (e) => {
      e.stopPropagation();
      $('socialPreviewMenu')?.classList.toggle('open');
    });
    $('socialPreviewMenu')?.querySelectorAll('[data-social-mode]').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const mode = item.dataset.socialMode || 'none';
        state.socialPreviewMode = mode;
        $('socialPreviewMenu').querySelectorAll('[data-social-mode]').forEach((b) => b.classList.toggle('active', b === item));
        $('btnSocialPreview')?.classList.toggle('active', mode !== 'none');
        $('socialPreviewMenu').classList.remove('open');
        renderPreview();
        const labels = { tiktok: 'TikTok', youtube: 'YouTube Shorts', instagram: 'Instagram Reels', facebook: 'Facebook Reels', none: 'Không có' };
        showToast(mode === 'none' ? 'Đã tắt lớp phủ xem trước mạng xã hội' : `Đang xem trước hiển thị ${labels[mode]}`);
      });
    });
    document.addEventListener('click', (e) => {
      const m = $('socialPreviewMenu');
      if (m && m.classList.contains('open') && !m.contains(e.target) && e.target !== $('btnSocialPreview') && !$('btnSocialPreview')?.contains(e.target)) {
        m.classList.remove('open');
      }
    });
    $('ratioSelect').addEventListener('change', (e) => {
      state.project.ratio = e.target.value;
      applyCanvasAspectRatio();
      renderInspector();
      renderPreview();
    });
    $('btnFullscreenPreview').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else $('playerStage').requestFullscreen().catch(() => {});
    });
    initFullscreenBar();
    // Bắt sao trước khi thẻ nhận cú bấm, để bấm sao không áp luôn hiệu ứng
    for (const id of ['mediaBody', 'inspectorBody']) {
      $(id).addEventListener('click', (e) => {
        const star = e.target.closest('[data-fav]');
        if (!star) return;
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(star.dataset.fav);
      }, true);
    }

    // AI Modal events
    $('chkFreeOnly').addEventListener('change', (e) => {
      state.aiConfig.freeOnly = e.target.checked;
      recomputeAiAssignments(true);
      updateAiStatusPill();
      renderAiAssignmentTable();
      renderMediaPanel();
      showToast(state.aiConfig.freeOnly ? 'Đã bật chế độ Chỉ chọn AI miễn phí' : 'Đã mở toàn bộ model kể cả trả phí');
    });

    $('btnResetDailyUsage').addEventListener('click', async () => {
      state.aiConfig.dailyUsage = {
        geminiDayKey: Router.getGeminiDayKey(),
        groqDayKey: Router.getGroqDayKey(),
        counts: {}
      };
      recomputeAiAssignments();
      if (api) await api.saveConfig({ dailyUsage: state.aiConfig.dailyUsage, aiAssignments: state.aiConfig.assignments });
      updateAiStatusPill();
      renderAiAssignmentTable();
      renderMediaPanel();
      showToast('Đã đặt lại bộ đếm lượt dùng hôm nay về 0');
    });

    const showKey = (b, on) => { $(b.dataset.showKey).type = on ? 'text' : 'password'; b.textContent = on ? 'Ẩn' : 'Hiện'; };
    const keyEyes = [...document.querySelectorAll('[data-show-key]')];
    keyEyes.forEach((b) => b.addEventListener('click', () => showKey(b, $(b.dataset.showKey).type === 'password')));
    // Đóng Cài đặt là che key lại, để lần sau mở hoặc quay màn hình không lộ
    new MutationObserver(() => { if (!$('aiModal').classList.contains('open')) keyEyes.forEach((b) => showKey(b, false)); }).observe($('aiModal'), { attributes: true, attributeFilter: ['class'] });
    document.querySelectorAll('[data-get-key]').forEach((b) => b.addEventListener('click', () => api && api.openSourcePage(b.dataset.getKey)));
    $('btnTestGemini').addEventListener('click', () => testProvider('gemini'));
    $('btnTestGroq').addEventListener('click', () => testProvider('groq'));
    $('btnTestClaude').addEventListener('click', () => testProvider('claude'));
    $('btnTestKhoRieng').addEventListener('click', async () => {
      const box = $('khoRiengStatus');
      box.textContent = 'Đang kết nối...';
      await api.saveConfig({ khoRepo: $('khoRepoInput').value.trim(), githubToken: $('khoTokenInput').value.trim() });
      const res = await loadPrivateKho(true);
      box.textContent = res.ok ? `${res.fonts.length} phông, ${res.motion.length} motion` : res.error;
      await loadMyMusic(true);
      if (LibraryPanel.mine.items.length) box.textContent = `${res.ok ? `${box.textContent}, ` : ''}${LibraryPanel.mine.items.length} bài nhạc`;
    });
    $('btnAutoAssignAll').addEventListener('click', () => {
      recomputeAiAssignments(true);
      renderAiAssignmentTable();
      renderMediaPanel();
      showToast('Đã tự động chọn lại model tối ưu cho từng tính năng');
    });
    $('btnSaveAiConfig').addEventListener('click', async () => {
      state.aiConfig.geminiKey = $('geminiKeyInput').value.trim();
      state.aiConfig.groqKey = $('groqKeyInput').value.trim();
      state.aiConfig.claudeKey = $('claudeKeyInput').value.trim();
      state.aiConfig.freeOnly = $('chkFreeOnly').checked;
      if (api) {
        await api.saveConfig({
          geminiKey: state.aiConfig.geminiKey,
          groqKey: state.aiConfig.groqKey,
          claudeKey: state.aiConfig.claudeKey,
          pixabayKey: $('pixabayKeyInput').value.trim(),
          freesoundKey: $('freesoundKeyInput').value.trim(),
          khoRepo: $('khoRepoInput').value.trim(),
          githubToken: $('khoTokenInput').value.trim(),
          freeOnly: state.aiConfig.freeOnly,
          discoveredModels: state.aiConfig.discoveredModels,
          aiAssignments: state.aiConfig.assignments,
          dailyUsage: state.aiConfig.dailyUsage
        });
      }
      useOnlineCovers(Boolean($('pixabayKeyInput').value.trim()));
      updateAiStatusPill();
      renderMediaPanel();
      closeModal('aiModal');
      showToast('Đã lưu cài đặt');
    });

    $('btnStartExport').addEventListener('click', startExportJob);
    $('btnCancelExport').addEventListener('click', () => { exportRun.abort = true; if (api) { if (exportRun.queue) api.batch.stop(); else api.cancelExport(); } closeModal('exportModal'); });

    $('btnSaveProjectModal').addEventListener('click', async () => {
      state.project.name = $('pmName').value.trim() || 'FrameLab';
      state.project.ratio = $('pmRatio').value;
      state.project.fps = Number($('pmFps').value) || 30;
      $('projectTitleInput').value = state.project.name;
      $('ratioSelect').value = state.project.ratio;
      applyCanvasAspectRatio();
      renderInspector();
      renderPreview();
      closeModal('projectModal');
      showToast('Đã cập nhật thông số dự án');
    });

    $('btnOpenScreenRecSettings')?.addEventListener('click', () => { closeModal('screenRecModal'); openSettingsModal('screenrec'); });
    $('btnRefreshScreenSources')?.addEventListener('click', loadScreenSources);
    $('btnStartScreenRec')?.addEventListener('click', startScreenRecording);
    document.querySelectorAll('[data-recmode]').forEach((b) => b.addEventListener('click', () => { screenRec.mode = b.dataset.recmode; paintScreenSources(); }));
    if (api && api.onRecControl) api.onRecControl(onRecControl);

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    // Global external OS drag-and-drop (Video, Image, Audio) into Media Panel or Timeline
    const hasExternalFiles = (dt) => {
      if (!dt || activeInternalDragMediaId) return false;
      const types = dt.types ? Array.from(dt.types) : [];
      if (types.includes('application/x-framelab-media')) return false;
      if (dt.files && dt.files.length > 0) return true;
      if (types.includes('Files')) return true;
      if (dt.items && Array.from(dt.items).some((it) => it.kind === 'file')) return true;
      return false;
    };
    window.addEventListener('dragend', () => {
      activeInternalDragMediaId = null;
    });
    document.addEventListener('dragenter', (e) => {
      if (hasExternalFiles(e.dataTransfer)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    }, true);
    document.addEventListener('dragover', (e) => {
      if (hasExternalFiles(e.dataTransfer)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    }, true);
    window.addEventListener('drop', async (e) => {
      const internalMid = extractInternalMediaId(e);
      activeInternalDragMediaId = null;
      if (internalMid) {
        if ($('homeScreen')?.classList.contains('open')) return;
        const inTimeline = Boolean(e.target && e.target.closest && e.target.closest('.timeline-panel'));
        if (inTimeline) {
          e.preventDefault();
          addMediaToTimeline(internalMid);
        }
        return;
      }
      if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
      if ($('homeScreen')?.classList.contains('open')) return;
      e.preventDefault();
      const inTimeline = Boolean(e.target && e.target.closest && e.target.closest('.timeline-panel'));
      await importDroppedFiles(e.dataTransfer.files, inTimeline);
    });

    const DEFAULT_SHORTCUTS = [
      { id: 'play_pause', cat: 'Phát lại và điều hướng', label: 'Phát / Tạm dừng video', combo: 'Space', search: 'phat tam dung space' },
      { id: 'split_clip', cat: 'Chỉnh sửa trên Timeline', label: 'Tách clip tại kim phát', combo: 'Ctrl+B', search: 'tach clip cat doi ctrl+b' },
      { id: 'trim_left', cat: 'Chỉnh sửa trên Timeline', label: 'Cắt bỏ phần bên trái', combo: 'Q', search: 'cat ben trai q' },
      { id: 'trim_right', cat: 'Chỉnh sửa trên Timeline', label: 'Cắt bỏ phần bên phải', combo: 'W', search: 'cat ben phai w' },
      { id: 'delete_clip', cat: 'Chỉnh sửa trên Timeline', label: 'Xóa clip hoặc tệp đang chọn', combo: 'D', search: 'xoa clip d delete' },
      { id: 'toggle_disable', cat: 'Chỉnh sửa trên Timeline', label: 'Bật / Vô hiệu hóa clip', combo: 'V', search: 'bat tat vo hieu hoa clip v' },
      { id: 'compound_clip', cat: 'Chỉnh sửa trên Timeline', label: 'Tạo clip ghép', combo: 'Alt+G', search: 'tao clip ghep nhom alt+g' },
      { id: 'extract_audio', cat: 'Chỉnh sửa trên Timeline', label: 'Trích xuất âm thanh', combo: 'Ctrl+Shift+S', search: 'trich xuat am thanh ctrl+shift+s' },
      { id: 'select_all', cat: 'Sao chép và thuộc tính', label: 'Chọn tất cả clip', combo: 'Ctrl+A', search: 'chon tat ca clip ctrl+a' },
      { id: 'copy_clip', cat: 'Sao chép và thuộc tính', label: 'Sao chép clip', combo: 'Ctrl+C', search: 'sao chep ban sao clip ctrl+c' },
      { id: 'cut_clip', cat: 'Sao chép và thuộc tính', label: 'Cắt clip', combo: 'Ctrl+X', search: 'cat clip ctrl+x' },
      { id: 'paste_clip', cat: 'Sao chép và thuộc tính', label: 'Dán clip', combo: 'Ctrl+V', search: 'dan clip ctrl+v' },
      { id: 'copy_attrs', cat: 'Sao chép và thuộc tính', label: 'Sao chép thuộc tính', combo: 'Ctrl+Shift+C', search: 'sao chep thuoc tinh mau toc do ctrl+shift+c' },
      { id: 'paste_attrs', cat: 'Sao chép và thuộc tính', label: 'Dán thuộc tính', combo: 'Ctrl+Shift+V', search: 'dan thuoc tinh ctrl+shift+v' },
      { id: 'undo', cat: 'Tệp và hệ thống', label: 'Hoàn tác', combo: 'Ctrl+Z', search: 'hoan tac undo ctrl+z' },
      { id: 'redo', cat: 'Tệp và hệ thống', label: 'Làm lại', combo: 'Ctrl+Y', search: 'lam lai redo ctrl+y' },
      { id: 'import_media', cat: 'Tệp và hệ thống', label: 'Nhập phương tiện', combo: 'Ctrl+I', search: 'nhap tep media ctrl+i' },
      { id: 'save_project', cat: 'Tệp và hệ thống', label: 'Lưu dự án', combo: 'Ctrl+S', search: 'luu du an ctrl+s' },
      { id: 'export_video', cat: 'Tệp và hệ thống', label: 'Xuất video', combo: 'Ctrl+E', search: 'xuat video export ctrl+e' },
      { id: 'open_settings', cat: 'Tệp và hệ thống', label: 'Mở Cài đặt', combo: 'Ctrl+,', search: 'mo cai dat he thong ctrl+,' }
    ];
    let recordingShortcutId = null;

    function normalizeShortcutEvent(e) {
      const rawKey = e.key || '';
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(rawKey)) return '';
      const parts = [];
      if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      let keyLabel = '';
      if (e.code === 'Space' || rawKey === ' ') keyLabel = 'Space';
      // Bộ gõ tiếng Việt có thể nuốt ký tự hoặc trả về chữ có dấu: khi đó lấy theo phím vật lý
      else if (/^(Process|Unidentified|Dead)$/.test(rawKey) || (rawKey.length === 1 && rawKey > '~')) keyLabel = (e.code || '').replace(/^(Key|Digit)/, '');
      else if (rawKey.length === 1) keyLabel = rawKey.toUpperCase();
      else keyLabel = rawKey;
      parts.push(keyLabel);
      return parts.join('+');
    }

    function getActiveShortcutCombo(id) {
      const custom = (state.settings && state.settings.customShortcuts) || {};
      if (custom[id]) return String(custom[id]);
      const def = DEFAULT_SHORTCUTS.find((s) => s.id === id);
      return def ? def.combo : '';
    }

    function findShortcutConflict(targetId, candidateCombo) {
      const norm = String(candidateCombo || '').trim().toLowerCase();
      if (!norm) return null;
      for (const sc of DEFAULT_SHORTCUTS) {
        if (sc.id === targetId) continue;
        if (getActiveShortcutCombo(sc.id).toLowerCase() === norm) {
          return sc;
        }
      }
      return null;
    }

    function showShortcutConflict(msg) {
      const el = $('shortcutConflictAlert');
      if (!el) return;
      if (!msg) {
        el.textContent = '';
        el.classList.remove('open');
      } else {
        el.textContent = msg;
        el.classList.add('open');
      }
    }

    function renderCustomizableShortcuts(filterQuery = '') {
      const box = $('settingsShortcutsList');
      if (!box) return;
      const q = String(filterQuery || '').trim().toLowerCase();
      let html = '';
      let lastCat = '';
      for (const sc of DEFAULT_SHORTCUTS) {
        const activeCombo = getActiveShortcutCombo(sc.id);
        const hay = `${sc.search} ${sc.label.toLowerCase()} ${activeCombo.toLowerCase()}`;
        if (q && !hay.includes(q)) continue;
        if (sc.cat !== lastCat) {
          html += `<div class="shortcut-cat">${sc.cat}</div>`;
          lastCat = sc.cat;
        }
        const isRec = recordingShortcutId === sc.id;
        html += `<div class="shortcut-row" data-sc="${sc.search}"><span>${sc.label}</span><button type="button" class="kbd-badge editable ${isRec ? 'recording' : ''}" data-sc-edit="${sc.id}" title="Bấm để đổi phím tắt">${isRec ? 'Nhấn phím mới...' : activeCombo}</button></div>`;
      }
      box.innerHTML = html || '<div style="font-size:12px;color:var(--text-muted);padding:12px 4px;">Không tìm thấy phím tắt phù hợp.</div>';
      box.querySelectorAll('[data-sc-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          recordingShortcutId = recordingShortcutId === btn.dataset.scEdit ? null : btn.dataset.scEdit;
          showShortcutConflict('');
          renderCustomizableShortcuts($('setShortcutSearch')?.value.trim().toLowerCase() || '');
        });
      });
    }

    refreshShortcutList = () => renderCustomizableShortcuts();
    shortcutOf = getActiveShortcutCombo;

    window.addEventListener('keydown', async (e) => {
      if (recordingShortcutId) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') {
          recordingShortcutId = null;
          showShortcutConflict('');
          renderCustomizableShortcuts($('setShortcutSearch')?.value.trim().toLowerCase() || '');
          return;
        }
        const combo = normalizeShortcutEvent(e);
        if (!combo) return;
        const conflict = findShortcutConflict(recordingShortcutId, combo);
        if (conflict) {
          showShortcutConflict(`Xung đột phím tắt: "${combo}" đang được gán cho "${conflict.label}". Hãy chọn tổ hợp phím khác.`);
          return;
        }
        if (!state.settings.customShortcuts) state.settings.customShortcuts = {};
        state.settings.customShortcuts[recordingShortcutId] = combo;
        recordingShortcutId = null;
        showShortcutConflict('');
        renderCustomizableShortcuts($('setShortcutSearch')?.value.trim().toLowerCase() || '');
        if (api) await api.saveConfig({ settings: state.settings });
        showToast(`Đã cập nhật phím tắt thành ${combo}`);
        return;
      }

      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
        closeClipContextMenu();
        $('quickTransformMenu')?.classList.remove('open');
        return;
      }
      // Chỉ nhường phím khi đang gõ chữ; thanh trượt và công tắc vừa bấm xong không được chặn phím tắt
      const at = document.activeElement;
      if (at && (at.isContentEditable || at.tagName === 'TEXTAREA' || at.tagName === 'SELECT' || (at.tagName === 'INPUT' && !/^(range|checkbox|radio|color|button)$/.test(at.type)))) return;
      const combo = normalizeShortcutEvent(e);
      if (combo && combo.toLowerCase() === getActiveShortcutCombo('open_settings').toLowerCase()) {
        e.preventDefault();
        openSettingsModal('draft');
        return;
      }
      if ($('homeScreen')?.classList.contains('open')) return;
      if (document.querySelector('.modal-backdrop.open')) return;

      const matchSc = (id) => combo && combo.toLowerCase() === getActiveShortcutCombo(id).toLowerCase();

      if (matchSc('play_pause')) { e.preventDefault(); togglePlay(); }
      else if (matchSc('copy_attrs')) { e.preventDefault(); copyClipAttributes(); }
      else if (matchSc('paste_attrs')) { e.preventDefault(); pasteClipAttributes(); }
      else if (matchSc('extract_audio')) { e.preventDefault(); extractAudioFromSelectedClip(); }
      else if (matchSc('copy_clip')) { e.preventDefault(); copySelectedClip(); }
      else if (matchSc('cut_clip')) { e.preventDefault(); cutSelectedClip(); }
      else if (matchSc('select_all')) {
        e.preventDefault();
        if (state.lastFocusZone === 'media' && state.activeTab === 'media' && !['shared', 'pixabay'].includes(state.mediaSubTab)) pickMedia([...$('mediaBody').querySelectorAll('.media-card')].map((c) => c.dataset.mid));
        else selectAllClips();
      }
      else if (matchSc('paste_clip')) { e.preventDefault(); pasteClipboardClip(); }
      else if (matchSc('split_clip')) { e.preventDefault(); splitSelectedClip(); }
      else if (matchSc('undo')) { e.preventDefault(); $('btnUndo').click(); }
      else if (matchSc('redo')) { e.preventDefault(); $('btnRedo').click(); }
      else if (matchSc('save_project')) { e.preventDefault(); saveWarned = false; saveCurrentProjectSilently().then((r) => { if (r && r.ok) showToast('Đã lưu dự án'); }); }
      else if (matchSc('export_video')) { e.preventDefault(); openExportModal(); }
      else if (matchSc('import_media')) { e.preventDefault(); handleImportMedia(); }
      else if (matchSc('compound_clip')) {
        e.preventDefault();
        $('btnCompoundToggle')?.click();
      }
      else if (matchSc('trim_left')) { e.preventDefault(); trimClipSide('left'); }
      else if (matchSc('trim_right')) { e.preventDefault(); trimClipSide('right'); }
      else if (matchSc('toggle_disable')) { e.preventDefault(); toggleDisableSelectedClip(); }
      else if (matchSc('delete_clip') || e.key === 'Delete') {
        e.preventDefault();
        if ((state.lastFocusZone === 'media' && (state.selectedMediaId || state.previewMediaId)) || (!state.selectedClipId && (state.selectedMediaId || state.previewMediaId))) {
          deletePickedMedia();
        } else {
          deleteSelectedClip();
        }
      }
      else if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'i') { e.preventDefault(); $('btnMarkIn')?.click(); }
      else if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'o') { e.preventDefault(); $('btnMarkOut')?.click(); }
      else if (e.altKey && e.key.toLowerCase() === 'x') { e.preventDefault(); $('btnClearInOut')?.click(); }
      else if (e.shiftKey && e.key === 'ArrowRight') { e.preventDefault(); state.currentTime += (state.settings.stepFrames || 10) / (state.project.fps || 30); updatePlayheadUI(); renderPreview(); }
      else if (e.shiftKey && e.key === 'ArrowLeft') { e.preventDefault(); state.currentTime = Math.max(0, state.currentTime - (state.settings.stepFrames || 10) / (state.project.fps || 30)); updatePlayheadUI(); renderPreview(); }
    });
  }

  // Danh sách tỷ lệ lấy từ một bảng chung
  $('ratioSelect').innerHTML = Ratios.LIST.map((x) => `<option value="${x.id}">${x.id}</option>`).join('');
  $('pmRatio').innerHTML = Ratios.LIST.map((x) => `<option value="${x.id}">${x.id} · ${x.name}</option>`).join('');

  window.addEventListener('DOMContentLoaded', init);
})();
