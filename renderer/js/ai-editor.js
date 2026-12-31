// FrameLab AI Editor v1.6.0
// Minimalist floating draggable mini chat with 20 Vietnamese prompt guides,
// automatic free-tier model rotation (Gemini Flash Lite -> Flash -> Groq -> Gemma),
// and direct timeline execution with 1-click Undo.

(function (global) {
  const PROMPT_GUIDES = [
    { cat: 'film', text: 'Dựng video 30 giây giải thích vì sao bầu trời màu xanh, có giọng đọc và nhạc nhẹ' },
    { cat: 'film', text: 'Làm video top 3 món ăn đường phố nên thử, đếm ngược từ 3 về 1, phong cách trẻ trung' },
    { cat: 'film', text: 'Dựng trailer 20 giây từ các video trong dự án, giọng điện ảnh, chữ lớn' },
    { cat: 'film', text: 'Làm video đố vui 3 câu về địa lý, mỗi câu có đồng hồ đếm ngược' },
    { cat: 'film', text: 'Làm video học 5 từ tiếng Anh chủ đề nhà bếp, mỗi từ có phiên âm và câu ví dụ' },
    { cat: 'film', text: 'Tổng kết chuyến đi từ các ảnh trong dự án, thêm tên từng nơi và nhạc vui' },
    { cat: 'film', text: 'Thêm một biểu đồ cột chuyển động vào chỗ kim phát, số liệu tôi sẽ đưa sau' },
    { cat: 'film', text: 'Vẽ một hoạt cảnh hệ mặt trời xoay, nền trong suốt, đặt lên trên video đang có' },
    { cat: 'film', text: 'Thêm thẻ tên người nói vào 4 giây đầu và mũi tên chỉ vào vật ở giữa khung hình' },
    { cat: 'film', text: 'Xem lại cả video, tự sửa chữ đè hình và chỗ nhạc lệch nhịp' },
    { cat: 'cut', text: 'Cắt bỏ toàn bộ khoảng lặng dài hơn 0.4 giây và dồn khít các đoạn trên V1' },
    { cat: 'cut', text: 'Chọn 3 đoạn nói hay nhất rút gọn video thành bản ngắn 30 giây chuẩn TikTok' },
    { cat: 'cut', text: 'Tách đoạn mở đầu 3 giây đầu tiên làm hook giữ chân người xem' },
    { cat: 'cut', text: 'Loại bỏ các đoạn thừa và giữ lại phần nội dung chính súc tích nhất' },
    { cat: 'cut', text: 'Tăng tốc độ toàn bộ clip V1 lên 1.15x cho tiết tấu gọn gàng hơn' },
    { cat: 'text', text: 'Áp dụng kiểu chữ Anton Pop từng từ cho toàn bộ phụ đề trên lớp T1' },
    { cat: 'text', text: 'Thêm tiêu đề mở đầu 3 giây bằng Oswald Trượt lên căn giữa khung hình' },
    { cat: 'text', text: 'Thêm câu kết kêu gọi hành động bằng Oswald Đánh máy ở cuối video' },
    { cat: 'text', text: 'Dịch toàn bộ phụ đề trên T1 sang tiếng Anh và giữ nguyên mốc thời gian' },
    { cat: 'text', text: 'Tạo phụ đề tự động cho video hiện tại trên dòng thời gian' },
    { cat: 'audio', text: 'Thêm nhạc nền sôi động từ kho vào A1 ở mức -18 dB và rõ dần 1 giây' },
    { cat: 'audio', text: 'Bật lọc ồn thời gian thực và cải thiện giọng nói chế độ Podcast cho clip V1' },
    { cat: 'audio', text: 'Giảm âm lượng toàn bộ nhạc nền trên A1 xuống -22 dB để rõ lời thoại' },
    { cat: 'audio', text: 'Bật chuẩn hóa âm lượng -16 LUFS cho toàn bộ clip có tiếng trên dòng thời gian' },
    { cat: 'audio', text: 'Chạy lọc ồn chuyên sâu Spectral AI cho clip đang chọn và tách ra tệp sạch trên A1' },
    { cat: 'fx', text: 'Áp bộ lọc màu điện ảnh ấm áp cho toàn bộ video trên lớp V1' },
    { cat: 'fx', text: 'Chèn hiệu ứng chuyển tiếp mờ dần vào giữa tất cả các clip trên lớp V1' },
    { cat: 'fx', text: 'Thêm hiệu ứng phóng chậm mượt mà cho các ảnh hoặc clip trên lớp V1' },
    { cat: 'fx', text: 'Đặt lại toàn bộ bộ lọc màu và hiệu ứng về nguyên bản cho lớp V1' },
    { cat: 'fx', text: 'Chụp khung hình hiện tại làm ảnh bìa dự án' }
  ];

  function getUsedCount(usageCounts, key) {
    if (!usageCounts || !key) return 0;
    const entry = usageCounts[key];
    if (typeof entry === 'object' && entry !== null) return Number(entry.used || 0);
    return Number(entry || 0);
  }

  // waitable: giữ cả model đang nghỉ ngắn để chờ tới lượt
  function buildRotationQueue(aiConfig, Router, mode = 'auto', waitable = false) {
    const freeOnly = aiConfig.freeOnly !== false;
    const usageCounts = (aiConfig.dailyUsage && aiConfig.dailyUsage.counts) || {};
    const candidates = [];

    const addList = (provider, list) => {
      const key = aiConfig[`${provider}Key`];
      if (!key) return;
      (list || []).forEach((m) => {
        const id = typeof m === 'string' ? m : m.id;
        if (!id) return;
        const low = id.toLowerCase();
        if (low.includes('whisper') || low.includes('tts') || low.includes('orpheus') || low.includes('imagen') || low.includes('veo') || low.includes('embedding') || low.includes('live') || low.includes('transcribe')) {
          return;
        }
        const q = Router.getModelQuotaInfo(provider, id);
        if (freeOnly && !q.isFree && !q.own) return;
        const rec = usageCounts[Router.usageKey(provider, id)] || {};
        const used = getUsedCount(usageCounts, Router.usageKey(provider, id));
        const limit = rec.limit !== undefined ? rec.limit : q.rpd;
        if (limit && used >= limit) return;
        if (Number(rec.blockedUntil) > Date.now() && (!waitable || rec.exhausted)) return;

        let score = 10;
        if (provider === 'gemini') {
          if (/3\.[15]-flash-lite/i.test(id)) score = mode === 'deep' ? 75 : 100;
          else if (/2\.0-flash/i.test(id)) score = 88;
          else if (/3\.[068]-flash|2\.5-flash(?!-lite)/i.test(id)) score = mode === 'deep' ? 105 : 80;
          else if (/flash-lite/i.test(id)) score = 78;
          else if (/gemma/i.test(id)) score = 55;
          else score = 60;
        } else if (provider === 'claude') score = (mode === 'claude' ? 110 : (mode === 'deep' ? 108 : 58)) + (/opus/i.test(id) ? 3 : (/sonnet/i.test(id) ? 2 : 0));
        else if (provider === 'groq') {
          if (/llama-3\.3-70b|qwen|gpt-oss-120b|llama-4/i.test(id)) score = mode === 'groq' ? 105 : 72;
          else score = mode === 'groq' ? 92 : 62;
        }

        candidates.push({
          provider,
          apiKey: key,
          model: id,
          used,
          rpd: q.rpd,
          blockedUntil: Number(rec.blockedUntil) || 0,
          score
        });
      });
    };

    addList('gemini', aiConfig.discoveredModels && aiConfig.discoveredModels.gemini);
    addList('groq', aiConfig.discoveredModels && aiConfig.discoveredModels.groq);
    addList('claude', aiConfig.discoveredModels && aiConfig.discoveredModels.claude);

    // Fallback default models if user has key but hasn't clicked Test yet
    if (candidates.length === 0) {
      if (aiConfig.geminiKey) {
        ['gemini-3.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.5-flash'].forEach((id, idx) => {
          const q = Router.getModelQuotaInfo('gemini', id);
          const used = getUsedCount(usageCounts, Router.usageKey('gemini', id));
          candidates.push({ provider: 'gemini', apiKey: aiConfig.geminiKey, model: id, used, rpd: q.rpd, score: 90 - idx * 5 });
        });
      }
      if (aiConfig.groqKey) {
        const q = Router.getModelQuotaInfo('groq', 'llama-3.3-70b-versatile');
        const used = getUsedCount(usageCounts, Router.usageKey('groq', 'llama-3.3-70b-versatile'));
        candidates.push({ provider: 'groq', apiKey: aiConfig.groqKey, model: 'llama-3.3-70b-versatile', used, rpd: q.rpd, score: mode === 'groq' ? 105 : 70 });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates;
  }

  function isRateLimitError(err) {
    const status = Number(err && err.status);
    return status === 429 || status === 503;
  }

  function shortModelName(modelId) {
    return String(modelId || 'Chưa kết nối')
      .replace(/^models\//i, '')
      .replace(/^gemini-/i, '')
      .replace(/-versatile$/i, '')
      .slice(0, 22);
  }

  function makeDraggable(targetEl, handleEl, onClickWithoutDrag) {
    if (!targetEl || !handleEl) return;
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    handleEl.addEventListener('pointerdown', (e) => {
      const hit = e.target.closest('button, select, input');
      if (hit && hit !== handleEl) return;
      dragging = true;
      moved = false;
      const rect = targetEl.getBoundingClientRect();
      targetEl.style.left = `${rect.left}px`;
      targetEl.style.top = `${rect.top}px`;
      targetEl.style.right = 'auto';
      targetEl.style.bottom = 'auto';
      startX = e.clientX;
      startY = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      try { handleEl.setPointerCapture(e.pointerId); } catch (_) {}
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      const maxLeft = Math.max(8, window.innerWidth - targetEl.offsetWidth - 8);
      const maxTop = Math.max(8, window.innerHeight - targetEl.offsetHeight - 8);
      targetEl.style.left = `${Math.max(8, Math.min(maxLeft, origLeft + dx))}px`;
      targetEl.style.top = `${Math.max(8, Math.min(maxTop, origTop + dy))}px`;
    });

    handleEl.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      try { handleEl.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!moved && typeof onClickWithoutDrag === 'function') {
        onClickWithoutDrag();
      }
    });
  }

  // Deterministic local silence detector & trimmer using ProEngine PCM
  async function trimSilenceOnTimeline(bridge, minSilenceSec = 0.45) {
    const { state, Pro, pushHistory, renderTimeline, renderInspector, renderPreview, showToast } = bridge;
    const vClip = state.clips.find((c) => c.track === 'V1' && c.type === 'video' && !c.disabled)
      || state.clips.find((c) => c.track === 'A1' && !c.disabled);
    if (!vClip) return { ok: false, msg: 'Chưa có clip video hoặc âm thanh trên dòng thời gian để cắt khoảng lặng.' };
    const mediaItem = state.mediaLibrary.find((m) => m.id === vClip.mediaId);
    const srcUrl = bridge.getMediaSrc(mediaItem);
    if (!srcUrl) return { ok: false, msg: 'Không tìm thấy nguồn âm thanh của clip để quét khoảng lặng.' };

    const decoded = await Pro.decodeUrlToMonoPCM(srcUrl, 8000);
    const sampleRate = decoded.sampleRate;
    const clipSpeed = Number(vClip.speed) || 1;
    // Chỉ quét đúng đoạn nguồn mà clip đang dùng
    const srcDur = vClip.duration * clipSpeed;
    const fromIdx = Math.floor((Number(vClip.trimStart) || 0) * sampleRate);
    const pcm = decoded.pcm.subarray(fromIdx, Math.min(decoded.pcm.length, fromIdx + Math.ceil(srcDur * sampleRate)));
    const winSec = 0.05;
    const step = Math.max(64, Math.floor(sampleRate * winSec));
    const rmsArr = [];
    let maxRms = 0.001;
    for (let i = 0; i + step <= pcm.length; i += step) {
      let s = 0;
      for (let j = 0; j < step; j++) s += pcm[i + j] * pcm[i + j];
      const r = Math.sqrt(s / step);
      rmsArr.push(r);
      if (r > maxRms) maxRms = r;
    }
    const thresh = Math.max(0.008, maxRms * 0.09);
    const keepSegments = [];
    let segStart = null;
    let silentCount = 0;
    const minSilentFrames = Math.max(2, Math.ceil(minSilenceSec / winSec));

    for (let i = 0; i < rmsArr.length; i++) {
      if (rmsArr[i] >= thresh) {
        if (segStart === null) segStart = Math.max(0, (i - 1) * winSec);
        silentCount = 0;
      } else if (segStart !== null) {
        silentCount++;
        if (silentCount >= minSilentFrames) {
          const segEnd = Math.min(srcDur, (i - silentCount + 2) * winSec);
          if (segEnd - segStart >= 0.35) keepSegments.push([segStart, segEnd]);
          segStart = null;
          silentCount = 0;
        }
      }
    }
    if (segStart !== null) {
      const segEnd = Math.min(srcDur, rmsArr.length * winSec);
      if (segEnd - segStart >= 0.35) keepSegments.push([segStart, segEnd]);
    }

    if (keepSegments.length === 0 || (keepSegments.length === 1 && keepSegments[0][1] - keepSegments[0][0] >= srcDur - 0.3)) {
      return { ok: true, msg: 'Âm thanh của clip đã gọn, không phát hiện khoảng lặng dài cần cắt.' };
    }

    pushHistory();
    const baseTrim = vClip.trimStart || 0;
    const speed = clipSpeed;
    const oldEnd = vClip.start + vClip.duration;
    state.clips = state.clips.filter((c) => c.id !== vClip.id);
    let cursor = vClip.start;
    keepSegments.forEach(([sSec, eSec], idx) => {
      const dur = Number(((eSec - sSec) / speed).toFixed(3));
      state.clips.push({
        ...vClip,
        id: `clip_ns_${Date.now()}_${idx}`,
        name: `${vClip.name} #${idx + 1}`,
        start: Number(cursor.toFixed(3)),
        duration: Math.max(0.25, dur),
        trimStart: Number((baseTrim + sSec).toFixed(3))
      });
      cursor += Math.max(0.25, dur);
    });
    // Dồn các clip phía sau trên cùng lớp để không để lại khe đen
    const shift = oldEnd - cursor;
    if (shift > 0) {
      state.clips.forEach((c) => {
        if (c.track === vClip.track && c.start >= oldEnd - 0.02) c.start = Math.max(0, Number((c.start - shift).toFixed(3)));
      });
    }
    renderTimeline();
    renderInspector();
    renderPreview();
    showToast(`AI Editor đã cắt khoảng lặng còn ${keepSegments.length} đoạn`);
    return { ok: true, msg: `Đã quét sóng âm và cắt bỏ khoảng lặng, giữ lại ${keepSegments.length} đoạn nói liền mạch trên ${vClip.track}.` };
  }

  async function executeActions(bridge, actions) {
    const {
      state, Catalog, Pro,
      pushHistory, addTextClip, addBgmTrackToTimeline,
      cutRangeOnTimeline, runAutoCaptions, runBatchTranslateCaptions,
      runSpectralDenoiseClip, captureExportCover,
      renderTimeline, renderMediaPanel, renderInspector, renderPreview, showToast
    } = bridge;

    if (!Array.isArray(actions) || actions.length === 0) return [];
    const logs = [];
    let historySaved = false;
    const ensureHistory = () => {
      if (!historySaved) {
        pushHistory();
        historySaved = true;
      }
    };

    for (const act of actions) {
      if (!act || !act.type) continue;
      const t = String(act.type).toLowerCase();

      if (t === 'trim_silence') {
        const res = await trimSilenceOnTimeline(bridge, Number(act.minSilenceSec) || 0.45);
        logs.push(res.msg);
      } else if (t === 'add_text') {
        ensureHistory();
        const presetId = act.preset || '';
        const preset = Pro.QUICK_TEXT_PRESETS.find((p) => p.id === presetId);
        const fontId = act.fontFamily || (preset && preset.fontFamily) || null;
        const dur = Math.max(0.8, Number(act.duration) || (preset && preset.duration) || 3);
        const startSec = act.start !== undefined && act.start !== null ? Math.max(0, Number(act.start)) : state.currentTime;
        addTextClip(String(act.text || 'Văn bản mặc định'), startSec, dur, fontId, act.track ? String(act.track).toUpperCase() : null);
        const added = state.clips.find((c) => c.id === state.selectedClipId);
        if (added) {
          added.captionAnim = act.captionAnim || (preset && preset.captionAnim) || added.captionAnim;
          added.karaoke = added.captionAnim === 'karaoke';
          if (act.fontSize || (preset && preset.fontSize)) added.fontSize = Number(act.fontSize || preset.fontSize);
          if (act.color) added.color = act.color;
          if (act.yPos !== undefined) added.yPos = Number(act.yPos);
          if (preset) {
            added.strokeWidth = preset.strokeWidth;
            added.strokeColor = preset.strokeColor;
          }
        }
        logs.push(`Đã thêm thẻ chữ "${String(act.text || '').slice(0, 24)}" lên ${added ? added.track : 'T1'}`);
      } else if (t === 'style_all_text') {
        const t1 = state.clips.filter((c) => c.track === 'T1');
        if (t1.length === 0) {
          ensureHistory();
          addTextClip('Nội dung nổi bật từng từ', state.currentTime, 3, act.fontFamily || 'Anton');
        }
        ensureHistory();
        const preset = Pro.QUICK_TEXT_PRESETS.find((p) => p.id === act.preset);
        state.clips.filter((c) => c.track === 'T1').forEach((c) => {
          if (act.fontFamily || (preset && preset.fontFamily)) c.fontFamily = act.fontFamily || preset.fontFamily;
          if (act.captionAnim || (preset && preset.captionAnim)) {
            c.captionAnim = act.captionAnim || preset.captionAnim;
            c.karaoke = c.captionAnim === 'karaoke';
          }
          if (act.fontSize || (preset && preset.fontSize)) c.fontSize = Number(act.fontSize || preset.fontSize);
          if (act.color) c.color = act.color;
        });
        logs.push(`Đã áp dụng kiểu chữ cho toàn bộ lớp T1`);
      } else if (t === 'add_bgm') {
        const genre = String(act.genre || '').toLowerCase();
        const matchTrack = Catalog.BGM_TRACKS.find((b) =>
          (act.trackId && b.id === act.trackId) ||
          (genre && b.genre.toLowerCase().includes(genre))
        ) || Catalog.BGM_TRACKS[0];
        await addBgmTrackToTimeline(matchTrack);
        const latestA1 = state.clips.filter((c) => c.track === 'A1').slice(-1)[0];
        if (latestA1) {
          const db = Number(act.volumeDb ?? -18);
          latestA1.volumeDb = Math.max(-60, Math.min(20, db));
          latestA1.volume = db <= -59.5 ? 0 : Math.round(Math.pow(10, db / 20) * 100);
          if (act.fadeIn !== undefined) latestA1.fadeIn = Math.max(0, Number(act.fadeIn));
          if (act.fadeOut !== undefined) latestA1.fadeOut = Math.max(0, Number(act.fadeOut));
        }
        logs.push(`Đã chèn nhạc nền "${matchTrack.name}" lên A1 ở mức ${act.volumeDb ?? -18} dB`);
      } else if (t === 'update_audio') {
        const targetTrack = act.track || 'all';
        const targets = state.clips.filter((c) => (targetTrack === 'all' ? (c.track === 'V1' || c.track === 'A1') : c.track === targetTrack));
        if (targets.length > 0) {
          ensureHistory();
          targets.forEach((c) => {
            if (act.volumeDb !== undefined) {
              const db = Math.max(-60, Math.min(20, Number(act.volumeDb)));
              c.volumeDb = db;
              c.volume = db <= -59.5 ? 0 : Math.round(Math.pow(10, db / 20) * 100);
            }
            if (act.denoise !== undefined) c.denoise = Boolean(act.denoise);
            if (act.voiceEnhance !== undefined) c.voiceEnhance = Boolean(act.voiceEnhance);
            if (act.voiceMode) c.voiceMode = act.voiceMode;
            if (act.normalizeLoudness !== undefined) c.normalizeLoudness = Boolean(act.normalizeLoudness);
            if (act.fadeIn !== undefined) c.fadeIn = Math.max(0, Number(act.fadeIn));
            if (act.fadeOut !== undefined) c.fadeOut = Math.max(0, Number(act.fadeOut));
          });
          logs.push(`Đã cập nhật thông số âm thanh cho ${targets.length} clip`);
        }
      } else if (t === 'apply_filter') {
        const vClips = state.clips.filter((c) => c.track === 'V1');
        if (vClips.length > 0) {
          ensureHistory();
          const fObj = Catalog.COLOR_FILTERS.find((x) => x.id === act.filterId) || (act.filterName && Catalog.COLOR_FILTERS.find((x) => x.name.toLowerCase().includes(String(act.filterName).toLowerCase()))) || Catalog.COLOR_FILTERS[1];
          vClips.forEach((c) => { c.filterPreset = act.filterId === 'none' ? 'none' : fObj.id; });
          logs.push(`Đã áp bộ lọc màu "${act.filterId === 'none' ? 'Không bộ lọc' : fObj.name}" lên V1`);
        }
      } else if (t === 'apply_effect') {
        const vClips = state.clips.filter((c) => c.track === 'V1');
        if (vClips.length > 0) {
          ensureHistory();
          const eObj = Catalog.VIDEO_EFFECTS.find((x) => x.id === act.effectId) || (act.effectName && Catalog.VIDEO_EFFECTS.find((x) => x.name.toLowerCase().includes(String(act.effectName).toLowerCase()))) || Catalog.VIDEO_EFFECTS[7];
          vClips.forEach((c) => { c.effect = act.effectId === 'none' ? 'none' : eObj.id; });
          logs.push(`Đã áp hiệu ứng "${act.effectId === 'none' ? 'Không hiệu ứng' : eObj.name}" lên V1`);
        }
      } else if (t === 'apply_transition') {
        const vClips = state.clips.filter((c) => c.track === 'V1').sort((a, b) => a.start - b.start);
        if (vClips.length > 0) {
          ensureHistory();
          const trId = act.transitionId || 'fade';
          vClips.forEach((c, idx) => { if (idx > 0 || vClips.length === 1) c.transition = trId; });
          logs.push(`Đã gắn hiệu ứng chuyển tiếp "${trId}" cho lớp V1`);
        }
      } else if (t === 'set_speed') {
        const vClips = state.clips.filter((c) => c.track === 'V1');
        const spd = Math.max(0.2, Math.min(5, Number(act.speed) || 1));
        if (vClips.length > 0) {
          ensureHistory();
          let shift = 0;
          vClips.sort((a, b) => a.start - b.start).forEach((c) => {
            const oldDur = c.duration;
            c.duration = Math.max(0.25, Number(((oldDur * (Number(c.speed) || 1)) / spd).toFixed(3)));
            c.speed = Number(spd.toFixed(2));
            c.start = Math.max(0, Number((c.start + shift).toFixed(3)));
            shift += c.duration - oldDur;
          });
          logs.push(`Đã chỉnh tốc độ lớp V1 thành ${spd.toFixed(2)}x`);
        }
      } else if (t === 'cut_range') {
        cutRangeOnTimeline(Number(act.start) || 0, Number(act.end) || 3);
        logs.push(`Đã cắt đoạn ${Number(act.start || 0).toFixed(1)}s - ${Number(act.end || 3).toFixed(1)}s`);
      } else if (t === 'auto_captions') {
        const made = await runAutoCaptions({ agent: true });
        logs.push(`Đã tạo ${made} dòng phụ đề tự động`);
      } else if (t === 'translate_captions') {
        await runBatchTranslateCaptions();
        logs.push('Đã chạy dịch phụ đề hàng loạt trên T1');
      } else if (t === 'spectral_denoise') {
        const target = state.clips.find((c) => c.id === state.selectedClipId) || state.clips.find((c) => c.track === 'V1' || c.track === 'A1');
        if (target) {
          await runSpectralDenoiseClip(target);
          logs.push('Đã lọc ồn chuyên sâu Spectral AI và đưa bản sạch lên A1');
        }
      } else if (t === 'capture_cover') {
        captureExportCover();
        logs.push('Đã chụp khung hình hiện tại làm ảnh bìa dự án');
      } else if (t === 'set_ratio') {
        const nextRatio = global.FrameLabRatios ? global.FrameLabRatios.valid(act.ratio) : '9:16';
        state.project.ratio = nextRatio;
        const sel = typeof document !== 'undefined' ? document.getElementById('ratioSelect') : null;
        if (sel) {
          sel.value = nextRatio;
          sel.dispatchEvent(new Event('change'));
        }
        logs.push(`Đã đổi tỷ lệ khung hình sang ${nextRatio}`);
      }
    }

    renderTimeline();
    renderMediaPanel();
    renderInspector();
    renderPreview();
    if (logs.length > 0) showToast(`AI Editor đã thực thi ${logs.length} thao tác`);
    return logs;
  }

  function inferLocalQuickActions(promptText) {
    const low = String(promptText || '').toLowerCase();
    const ratioMatch = low.match(/(?<![\d.:])(\d{1,2}(?:\.\d+)?:\d{1,2})(?![\d:])/);
    if (ratioMatch && (!global.FrameLabRatios || global.FrameLabRatios.IDS.includes(ratioMatch[1])) && (low.includes('tỷ lệ') || low.includes('ty le') || low.includes('khung') || low.includes('ratio') || low.trim() === ratioMatch[1])) {
      return {
        reply: `Đã đổi tỷ lệ khung hình sang ${ratioMatch[1]}.`,
        actions: [{ type: 'set_ratio', ratio: ratioMatch[1] }]
      };
    }
    if (low.includes('khoảng lặng') || low.includes('cắt lặng')) {
      return { reply: 'Đang quét sóng âm và cắt bỏ khoảng lặng trên dòng thời gian.', actions: [{ type: 'trim_silence', minSilenceSec: 0.45 }] };
    }
    if (low.includes('anton') && (low.includes('phụ đề') || low.includes('chữ') || low.includes('pop'))) {
      return { reply: 'Đã áp dụng kiểu chữ Anton Pop từng từ lên lớp T1.', actions: [{ type: 'style_all_text', preset: 'anton_pop', fontFamily: 'Anton', captionAnim: 'word_pop' }] };
    }
    if (low.includes('oswald') && low.includes('trượt')) {
      return { reply: 'Đã thêm tiêu đề Oswald Trượt lên vào lớp T1.', actions: [{ type: 'add_text', preset: 'oswald_slide', text: 'Tiêu đề nổi bật', duration: 3 }] };
    }
    if (low.includes('oswald') && low.includes('đánh máy')) {
      return { reply: 'Đã thêm chữ kiểu Oswald Đánh máy vào lớp T1.', actions: [{ type: 'add_text', preset: 'oswald_type', text: 'Theo dõi ngay hôm nay', duration: 3 }] };
    }
    if ((low.includes('nhạc') || low.includes('bgm')) && (low.includes('-18') || low.includes('thêm nhạc') || low.includes('sôi động'))) {
      return { reply: 'Đã chèn nhạc nền lên lớp A1 ở mức -18 dB và rõ dần 1 giây.', actions: [{ type: 'add_bgm', genre: 'Quảng cáo', volumeDb: -18, fadeIn: 1, fadeOut: 1.2 }] };
    }
    if (low.includes('spectral')) {
      return { reply: 'Đang chạy lọc ồn chuyên sâu Spectral AI bằng FFT.', actions: [{ type: 'spectral_denoise' }] };
    }
    if (low.includes('ảnh bìa')) {
      return { reply: 'Đã chụp khung hình hiện tại làm ảnh bìa dự án.', actions: [{ type: 'capture_cover' }] };
    }
    if (low.includes('đặt lại') && (low.includes('bộ lọc') || low.includes('hiệu ứng'))) {
      return { reply: 'Đã đặt lại bộ lọc màu và hiệu ứng của lớp V1 về nguyên bản.', actions: [{ type: 'apply_filter', filterId: 'none' }, { type: 'apply_effect', effectId: 'none' }] };
    }
    return null;
  }

  function init(bridge) {
    const { $, state, api, Router, showToast } = bridge;
    const winEl = $('aiEditorFloat');
    if (!winEl) return;

    let selectedMode = 'auto';
    let activePromptCat = 'all';
    let lastUsedModel = null;
    let isBusy = false;
    let pointed = null; // chỗ người dùng vừa chỉ trên khung hình
    let turn = null; // lượt đang chạy: { stop }
    const talk = []; // vài câu gần nhất để hiểu "làm thế nữa", "bỏ cái vừa rồi"
    const Core = global.FrameLabAiCore;
    const lab = () => (global.FrameLabLab && global.FrameLabLab.context() ? global.FrameLabLab : null);
    const inTurn = (fn) => (bridge.turn ? bridge.turn(fn) : fn());
    function setBusy(on) {
      isBusy = on;
      if (!on) muted = false;
      turn = on ? { stop: false } : null;
      const b = $('aiEdForm') && $('aiEdForm').querySelector('.ai-ed-send-btn');
      if (b) { b.classList.toggle('stop', on); b.textContent = on ? '■' : '↑'; b.title = on ? 'Dừng' : 'Gửi lệnh'; b.type = on ? 'button' : 'submit'; }
    }
    function stopTurn() { if (!turn || turn.stop) return; turn.stop = true; if (bridge.stopJobs) bridge.stopJobs(); }
    const halt = () => { if (turn && turn.stop) throw new Error('Đã dừng'); };

    function refreshModelPill() {
      const queue = buildRotationQueue(state.aiConfig, Router, selectedMode);
      const top = lastUsedModel || queue[0] || null;
      const el = $('aiEdModelShort');
      if (!el) return;
      if (!top) {
        el.textContent = 'Chưa gắn API key';
        return;
      }
      const counts = (state.aiConfig.dailyUsage && state.aiConfig.dailyUsage.counts) || {};
      const used = getUsedCount(counts, Router.usageKey(top.provider, top.model)) || top.used || 0;
      const limitStr = top.rpd ? String(top.rpd) : '∞';
      el.textContent = `${shortModelName(top.model)} · ${used}/${limitStr}`;
    }

    const hello = $('aiEdMessages') ? $('aiEdMessages').innerHTML : '';
    let muted = false; // lượt của dự án cũ còn chạy nốt thì không ghi vào hội thoại mới
    let inside = false; // chính AI đang tạo hoặc mở dự án
    function reset() {
      if (inside) return;
      if (isBusy) { stopTurn(); muted = true; }
      talk.length = 0;
      aimAt(null);
      if ($('aiEdMessages')) $('aiEdMessages').innerHTML = hello;
      if ($('aiEdInput')) $('aiEdInput').value = '';
    }

    function appendMessage(role, text, meta = '', allowUndo = false, buttons = []) {
      const box = $('aiEdMessages');
      if (!box || muted) return null;
      const div = document.createElement('div');
      div.className = `ai-ed-msg ${role}`;
      const esc = global.FrameLabHtml.escapeHtml;
      div.innerHTML = `${meta ? `<div class="ai-ed-meta">${esc(meta)}</div>` : ''}<div>${esc(text)}</div>${allowUndo || buttons.length ? `<div class="ai-ed-actions">${buttons.map((b, i) => `<button class="ai-ed-undo-btn ${b.main ? 'main' : ''}" data-ed-btn="${i}">${esc(b.label)}</button>`).join('')}${allowUndo ? '<button class="ai-ed-undo-btn" data-ed-undo="1">Hoàn tác</button>' : ''}</div>` : ''}`;
      div.querySelectorAll('[data-ed-btn]').forEach((b) => b.addEventListener('click', () => { if (!isBusy) buttons[Number(b.dataset.edBtn)].run(); }));
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
      const uBtn = div.querySelector('[data-ed-undo]');
      if (uBtn) {
        uBtn.addEventListener('click', () => {
          const btnUndo = $('btnUndo');
          if (btnUndo) btnUndo.click();
          showToast('Đã hoàn tác thao tác của AI Editor');
        });
      }
      return div;
    }

    // Làm lệnh của AI bằng đúng bộ dựng của Agent, nên dùng được mọi lệnh và mọi kho tài nguyên
    async function runActions(actions) {
      const list = (Array.isArray(actions) ? actions : []).filter((a) => a && a.type);
      // Xuất và xem lại do app giữ, AI không tự gọi được
      const edits = list.filter((a) => !['export_video', 'review_video'].includes(a.type));
      const before = new Map(state.clips.map((c) => [c.id, JSON.stringify(c)]));
      // Việc lâu (vẽ cảnh, dựng cả video, chạy công cụ) thì báo đang làm tới đâu ngay trong đoạn chat
      let wait = null;
      if (edits.some((a) => ['create_scene', 'update_scene', 'make_video', 'run_tool', 'gen_media', 'mcp_call', 'learn_style', 'lab', 'view_media', 'review_draft', 'learn_sample', 'apply_sample', 'apply_recipe', 'compare_variants'].includes(a.type))) wait = appendMessage('ai', 'Đang làm...');
      let logs = [];
      let res = null;
      inside = edits.some((a) => /^(create|open)_project$/.test(a.type));
      try {
        if (edits.length && bridge.run) { res = await bridge.run(edits, wait ? (_i, _n, m) => { if (wait.lastElementChild) wait.lastElementChild.textContent = m; } : undefined, { halted: () => Boolean(turn && turn.stop) }); logs = res.logs; } else if (edits.length) logs = await executeActions(bridge, edits);
      } finally { inside = false; if (wait) wait.remove(); }
      return { logs, results: res ? res.results : [], warnings: res ? res.warnings : [], touched: new Set(state.clips.filter((c) => before.get(c.id) !== JSON.stringify(c)).map((c) => c.id)), changed: state.clips.length !== before.size || state.clips.some((c) => before.get(c.id) !== JSON.stringify(c)), wantExport: edits.length !== list.length };
    }

    const fixOf = (rep, ok = () => true) => rep.issues.filter((x) => x.fix && ok(x.fix)).map((x) => x.fix);
    const mine = (touched) => (f) => { const ids = f.clipIds || (f.clipId ? [f.clipId] : []); return ids.length ? ids.every((id) => touched.has(id)) : false; };

    // Dựng xong thì tự xem lại: sửa lỗi do chính mình gây ra, nhờ AI nhìn ảnh, rồi hỏi người dùng
    async function reviewAndAsk(touched, request = '') {
      if (!bridge.review || !state.clips.some((c) => ['video', 'image'].includes(c.type) && !c.disabled)) return;
      const wait = appendMessage('ai', 'Đang xem lại bản dựng...');
      const say = (t) => { if (wait && wait.lastElementChild) wait.lastElementChild.textContent = t; };
      try {
        const step = (n, all) => say(`Đang xem lại ${n}/${all}`);
        let rep = await bridge.review.run({ onStep: step });
        const own = fixOf(rep, mine(touched));
        let fixed = 0;
        if (own.length && bridge.run) { fixed = own.length; await bridge.run(own); rep = await bridge.review.run({ onStep: step }); }
        let seen = '';
        if (bridge.look) {
          say('AI đang nhìn từng khung hình...');
          const res = await Promise.resolve(bridge.look(rep.dataUrl, `Đây là ảnh ghép các khung hình của một video ngắn, góc trái mỗi ô là mốc giờ. ${request ? `Yêu cầu của người dùng: "${request.slice(0, 300)}". ` : ''}Máy đã đo được: ${rep.issues.map((x) => x.msg).join('; ') || 'không có lỗi'}. Hãy tự nhìn và đánh giá bằng tiếng Việt: chữ có che chủ thể không, chính tả, bố cục, màu sắc, mạch hình. Chỉ nêu tối đa 4 điểm thật sự nhìn thấy, mỗi điểm một dòng ngắn bắt đầu bằng "- " kèm mốc giờ. Không khen xã giao. Nếu ổn thì trả lời đúng một chữ: Ổn`)).catch(() => null);
          seen = res && res.ok !== false && res.text ? String(res.text).replace(/[*#]/g, '').trim().slice(0, 900) : '';
        }
        if (wait) wait.remove();
        const left = fixOf(rep);
        const text = [rep.summary + (fixed ? `. Đã tự sửa ${fixed} điểm` : ''), ...global.FrameLabReview.lines(rep).slice(0, 6), seen && !/^ổn\.?$/i.test(seen) ? `AI nhìn thấy:\n${seen}` : '', 'Bạn xem thử nhé. Xuất luôn hay sửa thêm?'].filter(Boolean).join('\n');
        appendMessage('ai', text, 'Xem lại', false, [
          { label: 'Xuất video', main: true, run: exportNow },
          ...(bridge.listen ? [{ label: 'Nghe thử', run: listenDraft }] : []),
          ...(left.length && bridge.run ? [{ label: `Sửa ${left.length} điểm`, run: async () => { setBusy(true); try { const r = await inTurn(() => runActions(left)); appendMessage('ai', r.logs.join(' · ') || 'Đã sửa', '', true); await reviewAndAsk(r.touched, request); } finally { setBusy(false); } } }] : [])
        ]);
      } catch (err) {
        if (wait) wait.remove();
        appendMessage('ai', `Chưa xem lại được: ${err.message}`);
      }
    }
    // Dựng bản nháp có tiếng rồi kể lại phần nghe; có key Gemini thì Gemini xem và nghe cả đoạn
    async function listenDraft() {
      setBusy(true);
      const wait = appendMessage('ai', 'Đang dựng bản nháp...');
      try {
        const gem = Boolean(state.aiConfig.geminiKey);
        const r = await bridge.listen(gem ? 'Tiếng và hình có khớp không, lời có rõ không, nhạc có át lời không, đoạn nào nhàm hoặc giật? Tối đa 4 điểm.' : '');
        if (wait) wait.remove();
        appendMessage('ai', [r.sound && r.sound.text, r.gemini].filter(Boolean).join('\n'), 'Bản nháp', false, [{ label: 'Xuất video', main: true, run: exportNow }]);
      } catch (err) { if (wait) wait.remove(); appendMessage('ai', /Đã dừng/.test(err.message) ? 'Đã dừng' : `Chưa nghe được bản nháp: ${err.message}`); } finally { setBusy(false); }
    }
    async function exportNow() {
      if (bridge.review && !bridge.review.ready()) { setBusy(true); try { appendMessage('ai', 'Bản dựng đã đổi sau lần xem lại, tôi xem lại trước.'); await reviewAndAsk(new Set()); } finally { setBusy(false); } return; }
      if (bridge.openExport) bridge.openExport();
    }

    function renderPromptGuides() {
      const list = $('aiEdPromptList');
      if (!list) return;
      const items = activePromptCat === 'all' ? PROMPT_GUIDES : PROMPT_GUIDES.filter((p) => p.cat === activePromptCat);
      list.innerHTML = items.map((p) => {
        const num = PROMPT_GUIDES.indexOf(p) + 1;
        return `<button class="ai-ed-prompt-item" data-ed-pidx="${num - 1}"><span class="ai-ed-pnum">${String(num).padStart(2, '0')}</span><span>${p.text}</span></button>`;
      }).join('');
      list.querySelectorAll('[data-ed-pidx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = PROMPT_GUIDES[Number(btn.dataset.edPidx)];
          if (!item) return;
          $('aiEdPromptDrawer')?.classList.remove('open');
          const inp = $('aiEdInput');
          if (inp) {
            inp.value = item.text;
            inp.focus();
          }
        });
      });
    }

    // Mã cảnh mẫu, phong cách, dạng video để AI chọn đúng ngay lần đầu
    const extras = () => {
      const F = global.FrameLabForms;
      if (!F) return '';
      const S = global.FrameLabScenes;
      const media = (state.mediaLibrary || []).filter((m) => m.filePath && !m.cu && m.made !== 'xuong-canh');
      const name = (k, t) => media.filter((m) => m.type === t).slice(0, 12).map((m, i) => `${k}${i + 1} = ${m.name}${t === 'video' ? ` (${Math.round(m.duration)}s)` : ''}`).join('; ');
      return `Cảnh mẫu: ${S.LIST.map((T) => `${T.id} {${T.f.map((x) => x.k + (x.t === 'lines' ? '[]' : '')).join(', ')}}`).join('; ')}.
Phong cách hay dùng: ${F.STYLES.filter((s) => s.from === 'framelab').map((s) => `${s.id} (${s.name})`).join(', ')}.
Tư liệu trong dự án: ${[name('v', 'video'), name('anh', 'image')].filter(Boolean).join('; ') || 'chưa có'}.${outside()}`;
    };
    // Nền tảng đã có key và máy chủ đã nối: chỉ kể thứ dùng được ngay
    const outside = () => {
      if (!global.FrameLabGen) return '';
      const d = global.FrameLabGen.describe();
      const p = d.platforms.filter((x) => x.ready);
      const s = d.servers.filter((x) => x.live);
      return `${p.length ? `\nTạo hình, tiếng mới bằng gen_media (tính tiền, app sẽ hỏi người dùng; chỉ dùng khi họ muốn tạo bằng AI hoặc không còn cách khác): ${p.map((x) => `${x.id} (${x.kinds.join(', ')})`).join('; ')}.` : ''}${s.length ? `\nMáy chủ đã nối, gọi bằng mcp_call: ${s.map((x) => `${x.name}: ${x.tools.slice(0, 40).map((t) => `${t.name}(${Object.keys(t.args).join(', ')})`).join('; ')}`).join('. ')}.` : ''}`;
    };

    // Tối đa bấy nhiêu lần hỏi AI cho một yêu cầu
    const MAX_STEPS = 6;
    async function callWithAutoRotate(promptText, memo = [], step = 1) {
      const queue = buildRotationQueue(state.aiConfig, Router, selectedMode, true);
      if (queue.length === 0) throw new Error('Các model AI đã hết lượt hôm nay. Chờ sang ngày mới hoặc gắn thêm key trong Cài đặt AI');

      const timelineSummary = {
        ratio: state.project.ratio,
        totalDuration: Number(bridge.getTotalDuration().toFixed(2)),
        currentTime: Number(state.currentTime.toFixed(2)),
        clips: state.clips.map((c) => ({
          id: c.id, track: c.track, type: c.type, name: c.name,
          start: Number(c.start.toFixed(2)), duration: Number(c.duration.toFixed(2)),
          text: c.text || undefined, volumeDb: c.volumeDb, speed: c.speed
        }))
      };

      const full = api.agentCommands ? await api.agentCommands().catch(() => '') : '';
      const systemOf = (full) => `Bạn là AI Editor điều khiển trực tiếp dòng thời gian FrameLab. App tự xem lại bản dựng và hỏi người dùng trước khi xuất, nên không dùng review_video và export_video. Trả về DUY NHẤT JSON hợp lệ không markdown theo mẫu:
{"reply":"Câu giải thích ngắn gọn bằng tiếng Việt","actions":[{"type":"..."}],"done":true}
LÀM NHIỀU BƯỚC: việc lớn thì bước đầu thêm "plan":["việc 1","việc 2"] (tối đa 5 dòng ngắn) và "done":false; app chạy actions rồi gửi lại kết quả, lỗi và mô tả hình để bạn nhìn, sửa, làm tiếp. Xong hẳn thì "done":true. Tối đa ${MAX_STEPS} bước, việc nhỏ làm gọn trong một bước. Cần xem tư liệu gốc trước khi cắt thì dùng view_media ở bước đầu.
HỎI LẠI: chỉ khi thiếu thông tin tới mức có thể làm sai cả video thì trả "ask":[{"q":"câu hỏi ngắn","options":["lựa chọn 1","lựa chọn 2"]}] (tối đa 3 câu) và actions rỗng. Đừng hỏi điều đã có trong yêu cầu hoặc gu của kênh.
Các loại action hỗ trợ:
- {"type":"trim_silence","minSilenceSec":0.45}
- {"type":"add_text","text":"...","start":0,"duration":3,"preset":"anton_pop"|"oswald_slide"|"oswald_type","fontFamily":"Anton","captionAnim":"word_pop"}
- {"type":"style_all_text","preset":"anton_pop"|"oswald_slide"|"oswald_type","fontFamily":"Anton","captionAnim":"word_pop"}
- {"type":"add_bgm","genre":"Quảng cáo"|"Điện tử"|"Thư giãn","volumeDb":-18,"fadeIn":1,"fadeOut":1.2}
- {"type":"update_audio","track":"V1"|"A1"|"all","volumeDb":-18,"denoise":true,"voiceEnhance":true,"voiceMode":"podcast"|"bright"|"warm"|"auto","normalizeLoudness":true}
- {"type":"apply_filter","filterId":"none"|"cinematic"|"warm_sun"|...,"filterName":"..."}
- {"type":"apply_effect","effectId":"none"|"zoom_in"|...,"effectName":"..."}
- {"type":"apply_transition","transitionId":"fade"|"wipeleft"|"dissolve"|"zoomin"|"t2_whip"|"t2_slam"|"t2_speed"|"t2_leak"|"t2_jolt"}
- {"type":"set_speed","speed":1.15}
- {"type":"cut_range","start":0,"end":10}
- {"type":"auto_captions"}
- {"type":"translate_captions"}
- {"type":"spectral_denoise"}
- {"type":"capture_cover"}
Dựng được mọi dạng video kể cả khi chưa có cảnh quay. Trong app hãy dùng: create_scene {template, values, style, secs} cho cảnh có mẫu, create_scene {brief, style, secs} cho hình cần vẽ riêng, make_video {scenes: [...], style, voice, music} khi người dùng muốn trọn một video, run_tool {tool, options} cho công cụ, trong đó {tool: "threads", options: {blocks: [{role: "head", text}, {role: "comment", text}, {role: "reply", author: true, text}]}} tạo ảnh bài đăng kiểu Threads và {tool: "anh-tinh-nang", options: {folder, hook, apps: [{name, lines: [2 dòng]}]}} tạo bộ ảnh 3:4. Tự viết chữ cụ thể vào values, không bịa số liệu. Không tự viết html ở đây.
${extras()}${lab() ? lab().brief() : ''}${full ? `\n\nDanh sách lệnh đầy đủ:\n${full}` : ''}`;
      // Model giới hạn token thấp (Groq, Gemma) nhận bản hướng dẫn rút gọn
      const systems = [systemOf(full), systemOf('')];

      let aim = '';
      if (pointed) {
        const { image, ...p } = pointed;
        // Vật trong cảnh quay thì phải nhìn mới biết là gì
        if (image && !p.scene && p.type !== 'text' && bridge.look) {
          const res = await Promise.resolve(bridge.look(image, 'Vật gì nằm trong vòng tròn đỏ, hoặc chiếm phần lớn ảnh này? Trả lời một cụm dưới 15 từ, tiếng Việt.')).catch(() => null);
          if (res && res.text) p.see = String(res.text).trim().slice(0, 120);
        }
        aim = `\n\nNgười dùng đang chỉ vào một chỗ trên khung hình, "chỗ này", "cái này" là nó. Chỉ sửa đúng chỗ đó:\n${JSON.stringify(p)}\nCảnh của Xưởng cảnh (scene: true) sửa bằng update_scene {clipId, values} nếu có template, không thì update_scene {clipId, ask}. region dùng được ngay cho run_tool.`;
      }
      const past = talk.length ? `\n\nTrao đổi gần đây:\n${talk.slice(-6).map((x) => `${x.who}: ${x.text}`).join('\n')}` : '';
      const did = memo.length ? `\n\nĐang ở bước ${step}/${MAX_STEPS}. Các bước đã làm và kết quả:\n${memo.join('\n')}\nNhìn kết quả, sửa chỗ hỏng, làm tiếp phần còn thiếu. Đủ rồi thì trả actions rỗng và "done":true.` : '';
      const fullPrompt = `Trạng thái dòng thời gian hiện tại:\n${JSON.stringify(timelineSummary)}${aim}${past}\n\nYêu cầu của người dùng:\n${promptText}${did}`;

      const small = (c) => c.provider === 'groq' || /gemma/i.test(c.model);
      let note = null;
      const onWait = (sec) => {
        if (!sec) { if (note) note.remove(); note = null; return; }
        if (!note) note = appendMessage('ai', ' ');
        if (note && note.lastElementChild) note.lastElementChild.textContent = `Chờ lượt miễn phí ${sec}s`;
      };
      try {
        const { res, used, tried } = await bridge.pacer.run(queue, async (cand) => {
          const got = await api.generateText({ provider: cand.provider, apiKey: cand.apiKey, model: cand.model, prompt: fullPrompt, systemInstruction: systems[small(cand) ? 1 : 0] });
          if (!got || !got.ok) return got;
          await bridge.recordAiUsage(cand.provider, cand.model, got.rateLimit);
          const raw = String(got.text || '').replace(/```json|```/g, '').trim();
          const match = raw.match(/\{[\s\S]*\}/);
          try { return { ok: true, parsed: JSON.parse(match ? match[0] : raw) }; } catch (_) { return { ok: false, bad: true, error: 'AI trả lời chưa đúng mẫu, gửi lại yêu cầu giúp tôi' }; }
        }, { cost: (c) => Router.guess(fullPrompt, systems[small(c) ? 1 : 0]), onWait, onBusy: (c, err) => bridge.markAiBlocked(c.provider, c.model, err), halted: () => Boolean(turn && turn.stop) });
        const rotated = tried > 1 && used !== queue[0];
        lastUsedModel = used;
        refreshModelPill();
        return { parsed: res.parsed, usedModel: used, rotated };
      } finally { onWait(0); }
    }

    // Thẻ câu hỏi có nút chọn sẵn; bấm Bắt đầu thì gộp lựa chọn vào yêu cầu
    function askCard(list, request, clean) {
      const box = $('aiEdMessages');
      const esc = global.FrameLabHtml.escapeHtml;
      const picks = {};
      if (muted) return;
      const div = document.createElement('div');
      div.className = 'ai-ed-msg ai ai-ed-ask';
      div.innerHTML = `${list.map((a, i) => `<div class="ai-ed-q"><span>${esc(a.q)}</span><div>${a.options.map((o, k) => `<button type="button" data-q="${i}" data-o="${k}">${esc(o)}</button>`).join('')}</div></div>`).join('')}<div class="ai-ed-actions"><button class="ai-ed-undo-btn main" data-go>Bắt đầu</button></div>`;
      div.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
        const a = list[Number(b.dataset.q)];
        const o = a.options[Number(b.dataset.o)];
        picks[a.key] = picks[a.key] === o ? '' : o;
        div.querySelectorAll(`[data-q="${b.dataset.q}"]`).forEach((x) => x.classList.toggle('active', a.options[Number(x.dataset.o)] === picks[a.key]));
      }));
      div.querySelector('[data-go]').addEventListener('click', () => {
        if (isBusy) return;
        const said = Core.answers(list, picks);
        div.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        if (said) appendMessage('user', said);
        work(`${request}${said ? `\n${said}` : '\nNgười dùng để bạn tự chọn những điều còn thiếu, không hỏi lại.'}`, clean, true);
      });
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }
    const cut = (v, n) => { const t = typeof v === 'string' ? v : JSON.stringify(v); return t && t.length > n ? `${t.slice(0, n)}...` : t; };
    // Ghi lại một bước cho AI đọc ở bước sau: làm gì, được không, thấy gì
    async function memoOf(n, r) {
      const rows = r.results.map((x) => { const { type, ok, msg, created, sheet, dataUrl, plan, text, value, items, cuts, sound, words, gemini, media, issues } = x; return cut(`- ${type}: ${ok ? 'được' : 'LỖI'}${msg ? `, ${msg}` : ''}${created ? `, clip ${created.join(', ')}` : ''}${[['media', media], ['plan', plan], ['value', value], ['cuts', cuts], ['sound', sound && sound.text], ['words', words], ['gemini', gemini], ['issues', issues], ['items', items], ['text', text]].filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => ` ${k}=${cut(v, 2500)}`).join('')}`, 5000); });
      const seen = [...r.results].reverse().find((x) => x.sheet);
      const url = seen && ['view_media', 'review_draft', 'lab', 'compare_variants', 'learn_sample'].includes(seen.type) && lab() ? lab().lastSheet() : '';
      if (url && bridge.look) {
        const res = await Promise.resolve(bridge.look(url, 'Ảnh ghép các khung hình, góc trái mỗi ô là mốc giờ hoặc số bản. Tả ngắn từng ô bằng tiếng Việt: có gì trong hình, cỡ cảnh, chuyển động, chất lượng. Mỗi ô một dòng dưới 15 từ, bắt đầu bằng mốc giờ.')).catch(() => null);
        if (res && res.text) rows.push(`- Nhìn hình: ${cut(String(res.text).trim(), 1800)}`);
      }
      if (r.warnings && r.warnings.length) rows.push(`- Cảnh báo: ${r.warnings.slice(0, 8).join('; ')}`);
      return `Bước ${n}:\n${rows.join('\n') || '- không có thao tác'}`;
    }
    // Lên kế hoạch, làm, nhìn, sửa; cả lượt là một lần hoàn tác
    async function steps(request, clean, answered) {
      const memo = [];
      const touched = new Set();
      let changed = false;
      let wantExport = false;
      let n = 0;
      let checked = false;
      for (;;) {
        n += 1;
        halt();
        const out = await callWithAutoRotate(request, memo, n);
        halt();
        if (n === 1) aimAt(null);
        const p = (out && out.parsed) || {};
        const meta = `${shortModelName(out.usedModel.model)}${out.rotated ? ' · Đã tự xoay' : ''}`;
        const ask = (Array.isArray(p.ask) ? p.ask : []).filter((a) => a && a.q && Array.isArray(a.options) && a.options.length).slice(0, 3).map((a, i) => ({ key: `q${i}`, q: String(a.q).slice(0, 90), options: a.options.slice(0, 4).map((o) => String(o).slice(0, 40)) }));
        if (ask.length && n === 1 && !answered) { if (p.reply) appendMessage('ai', p.reply, meta); askCard(ask, request, clean); return { asked: true }; }
        const plan = (Array.isArray(p.plan) ? p.plan : []).map((x) => String(x).slice(0, 90)).slice(0, 5);
        if (plan.length && n === 1) appendMessage('ai', plan.map((x, i) => `${i + 1}. ${x}`).join('\n'), 'Kế hoạch');
        const r = await runActions(p.actions);
        r.touched.forEach((id) => touched.add(id));
        changed = changed || r.changed;
        wantExport = wantExport || r.wantExport;
        const more = p.done === false && n < MAX_STEPS;
        const text = p.reply || (r.logs.length ? r.logs.join(' · ') : 'Đã hoàn tất yêu cầu.');
        appendMessage('ai', text, `${meta}${n > 1 || more ? ` · Bước ${n}` : ''}`, !more && (changed || r.logs.length > 0));
        halt();
        talk.push({ who: 'AI', text: cut(text, 300) });
        if (more) { memo.push(await memoOf(n, r)); continue; }
        // Làm nhiều bước thì tự soi một lần: còn lỗi mà app không tự sửa được thì đưa lại cho AI
        if (memo.length && changed && !checked && n < MAX_STEPS && bridge.review) {
          checked = true;
          const rep = await bridge.review.run({ most: 16 }).catch(() => null);
          const bad = rep ? rep.issues.filter((x) => x.level === 'loi' && !x.fix) : [];
          if (bad.length) { memo.push(await memoOf(n, r), `App soi bản dựng, còn lỗi: ${bad.slice(0, 8).map((x) => x.msg).join('; ')}`); continue; }
        }
        return { touched, changed, wantExport, n };
      }
    }
    async function work(request, clean, answered = false) {
      setBusy(true);
      const before = JSON.stringify(state.clips);
      try {
        // Phần tự sửa sau khi xem lại cũng nằm trong cùng một lần hoàn tác
        await inTurn(async () => { const r = await steps(request, clean, answered); if (!r.asked && (r.changed || r.wantExport)) await reviewAndAsk(r.touched, clean); });
      } catch (err) {
        if (turn && turn.stop) { appendMessage('ai', 'Đã dừng', '', before !== JSON.stringify(state.clips)); return; }
        const fallback = inferLocalQuickActions(clean);
        if (fallback && before === JSON.stringify(state.clips)) {
          const r = await inTurn(() => runActions(fallback.actions));
          appendMessage('ai', r.logs.join(' · ') || fallback.reply, 'Thực thi dự phòng cục bộ', true);
          if (r.changed) await reviewAndAsk(r.touched, clean);
        } else appendMessage('ai', `Không thể xử lý lệnh lúc này: ${err.message}`, '', before !== JSON.stringify(state.clips));
      } finally {
        setBusy(false);
        refreshModelPill();
      }
    }

    async function handleSendPrompt(text) {
      const clean = String(text || '').trim();
      if (!clean || isBusy) return;
      setBusy(true);
      appendMessage('user', clean);
      talk.push({ who: 'Người dùng', text: cut(clean, 300) });
      if (talk.length > 12) talk.splice(0, talk.length - 12);
      try {
        // Người dùng trả lời đồng ý xuất ngay trong đoạn chat
        if (/(^|\s)(xuất|xuat|export|render)(\s|$|[.!])/i.test(clean) && !/xuất hiện|đừng|chưa|không|khoan/i.test(clean) && clean.length < 40) {
          if (bridge.review && !bridge.review.ready()) await reviewAndAsk(new Set());
          else if (bridge.openExport) bridge.openExport();
          return;
        }
        const localPlan = inferLocalQuickActions(clean);
        const queue = buildRotationQueue(state.aiConfig, Router, selectedMode, true);

        // If no API key or exact deterministic quick command, execute locally right away
        if (localPlan && (queue.length === 0 || clean.length <= 28)) {
          const r = await inTurn(() => runActions(localPlan.actions));
          appendMessage('ai', r.logs.join(' · ') || localPlan.reply, 'Thực thi trực tiếp cục bộ', true);
          if (r.changed) await reviewAndAsk(r.touched, clean);
          return;
        }

        if (!api || queue.length === 0) {
          appendMessage('ai', 'Chưa gắn API Key (Gemini, Groq miễn phí hoặc Claude). Bạn mở cài đặt AI để nhập, hoặc dùng các lệnh nhanh cục bộ như Cắt lặng, Phụ đề Anton, Nhạc -18 dB.');
          return;
        }
        const list = Core ? Core.questions(clean, lab() ? Core.knownBy(lab().channel()) : {}) : [];
        if (list.length) { askCard(list, clean, clean); return; }
      } catch (err) {
        appendMessage('ai', `Không thể xử lý lệnh lúc này: ${err.message}`);
        return;
      } finally {
        setBusy(false);
        refreshModelPill();
      }
      await work(clean, clean);
    }

    function aimAt(p, text) {
      pointed = p;
      const box = $('aiEdPointed');
      if (!box) return;
      box.hidden = !p;
      box.querySelector('b').textContent = p ? text : '';
      if (!p && global.FrameLabPoint) global.FrameLabPoint.clear();
      const btn = $('btnAiEdPoint');
      if (btn) btn.classList.toggle('active', Boolean(p));
    }
    function openWindow() {
      winEl.classList.add('open');
      $('btnToggleAiEditor')?.classList.add('active');
      refreshModelPill();
    }
    function minimizeToFab() {
      winEl.classList.remove('open');
      $('btnToggleAiEditor')?.classList.remove('active');
    }
    function hideAll() {
      winEl.classList.remove('open');
      $('btnToggleAiEditor')?.classList.remove('active');
    }

    $('btnToggleAiEditor')?.addEventListener('click', () => {
      if (winEl.classList.contains('open')) minimizeToFab();
      else openWindow();
    });
    $('btnAiEdMin')?.addEventListener('click', minimizeToFab);
    $('btnAiEdResize')?.addEventListener('click', (e) => {
      winEl.classList.toggle('expanded');
      e.currentTarget.classList.toggle('active', winEl.classList.contains('expanded'));
    });
    $('btnAiModelPill')?.addEventListener('click', (e) => {
      e.stopPropagation();
      $('aiEdModelPop')?.classList.toggle('open');
    });
    document.addEventListener('click', (e) => {
      const pop = $('aiEdModelPop');
      if (pop && pop.classList.contains('open') && !e.target.closest('#aiEdModelPop') && !e.target.closest('#btnAiModelPill')) {
        pop.classList.remove('open');
      }
    });
    $('aiEdModelMode')?.addEventListener('change', (e) => {
      selectedMode = e.target.value;
      lastUsedModel = null;
      refreshModelPill();
      $('aiEdModelPop')?.classList.remove('open');
      showToast('Đã cập nhật chế độ xoay model AI Editor');
    });
    $('btnAiEdPrompts')?.addEventListener('click', () => {
      $('aiEdPromptDrawer')?.classList.toggle('open');
      if ($('aiEdPromptDrawer')?.classList.contains('open')) renderPromptGuides();
    });
    $('btnAiEdClosePrompts')?.addEventListener('click', () => {
      $('aiEdPromptDrawer')?.classList.remove('open');
    });
    $('aiEdPromptCats')?.querySelectorAll('[data-ed-pcat]').forEach((b) => {
      b.addEventListener('click', () => {
        activePromptCat = b.dataset.edPcat;
        $('aiEdPromptCats').querySelectorAll('[data-ed-pcat]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        renderPromptGuides();
      });
    });

    winEl.querySelectorAll('[data-ed-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.edQuick;
        if (k === 'silence') handleSendPrompt('Cắt khoảng lặng');
        else if (k === 'caption') handleSendPrompt('Phụ đề Anton Pop');
        else if (k === 'bgm') handleSendPrompt('Thêm nhạc nền -18 dB');
      });
    });

    $('btnAiEdPoint')?.addEventListener('click', () => global.FrameLabPoint.start((p, text) => { aimAt(p, text); $('aiEdInput')?.focus(); }));
    $('aiEdPointed')?.querySelector('button').addEventListener('click', () => aimAt(null));
    // Đang chạy thì nút gửi thành nút dừng; phím Enter trong ô nhập không dừng nhầm
    $('aiEdForm')?.querySelector('.ai-ed-send-btn').addEventListener('click', () => { if (isBusy) stopTurn(); });
    $('aiEdForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('aiEdInput');
      if (!inp) return;
      if (isBusy) return;
      const val = inp.value;
      inp.value = '';
      handleSendPrompt(val);
    });

    makeDraggable(winEl, $('aiEdDragHandle'));

    renderPromptGuides();
    refreshModelPill();

    return {
      openWindow,
      minimizeToFab,
      hideAll,
      refreshModelPill,
      async review(ids, request = '') { if (isBusy) return; setBusy(true); openWindow(); try { await reviewAndAsk(new Set(ids || []), request); } finally { setBusy(false); } },
      send: handleSendPrompt,
      stop: stopTurn,
      reset
    };
  }

  global.FrameLabAIEditor = {
    PROMPT_GUIDES,
    buildRotationQueue,
    isRateLimitError,
    shortModelName,
    inferLocalQuickActions,
    executeActions,
    init
  };
})(typeof window !== 'undefined' ? window : globalThis);
