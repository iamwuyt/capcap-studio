(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FrameLabAiAutomation = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  // ===== 1. WORD-LEVEL KARAOKE TIMING =====
  function tokenizeWordsTimed(text, startSec = 0, durationSec = 2) {
    const rawWords = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (rawWords.length === 0) return [];
    const totalDur = Math.max(0.1, Number(durationSec) || 2);
    const weights = rawWords.map((w) => Math.max(1, w.replace(/[^\p{L}\p{N}]/gu, '').length));
    const sumW = weights.reduce((a, b) => a + b, 0) || rawWords.length;
    let cursor = Math.max(0, Number(startSec) || 0);
    return rawWords.map((word, idx) => {
      const wDur = (weights[idx] / sumW) * totalDur;
      const item = {
        word,
        start: Math.round(cursor * 1000) / 1000,
        end: Math.round((cursor + wDur) * 1000) / 1000
      };
      cursor += wDur;
      return item;
    });
  }

  function getActiveKaraokeWordIndex(words, t) {
    if (!Array.isArray(words) || words.length === 0) return -1;
    for (let i = 0; i < words.length; i++) {
      if (t >= words[i].start && t <= words[i].end) return i;
    }
    if (t < words[0].start) return 0;
    return words.length - 1;
  }

  // ===== 2. REUSABLE JSON TITLE & STICKER TEMPLATES =====
  const BUILTIN_JSON_TEMPLATES = [
    {
      id: 'tpl_title_impact',
      name: 'Hook Đậm',
      kind: 'title',
      props: { text: 'BÍ QUYẾT QUAN TRỌNG', fontFamily: 'Anton', fontSize: 52, color: '#ffd54f', strokeWidth: 7, strokeColor: '#000000', yPos: 26, captionAnim: 'word_pop', duration: 3 }
    },
    {
      id: 'tpl_title_lower',
      name: 'Lower Third',
      kind: 'title',
      props: { text: 'Tên nhân vật · Chức danh', fontFamily: 'Be Vietnam Pro', fontSize: 34, color: '#ffffff', bgColor: 'rgba(0,0,0,0.72)', yPos: 82, alignH: 'left', captionAnim: 'slide_up_fade', duration: 4 }
    },
    {
      id: 'tpl_title_karaoke',
      name: 'Karaoke Vàng',
      kind: 'title',
      props: { text: 'Nhảy chữ theo nhịp từng từ', fontFamily: 'Anton', fontSize: 48, color: '#ffffff', karaoke: true, karaokeColor: '#ffd54f', strokeWidth: 6, strokeColor: '#000000', yPos: 74, captionAnim: 'karaoke', duration: 3.5 }
    },
    {
      id: 'tpl_sticker_new',
      name: 'Nhãn MỚI',
      kind: 'sticker',
      props: { text: '★ MỚI', fontFamily: 'Anton', fontSize: 36, color: '#061416', bgColor: '#00e5ff', yPos: 16, captionAnim: 'bounce', duration: 3 }
    },
    {
      id: 'tpl_sticker_cta',
      name: 'Mũi tên CTA',
      kind: 'sticker',
      props: { text: '⬇ XEM NGAY', fontFamily: 'Anton', fontSize: 38, color: '#ffffff', bgColor: '#ef4444', yPos: 86, captionAnim: 'wave', duration: 3 }
    },
    {
      id: 'tpl_sticker_tip',
      name: 'Khung Mẹo',
      kind: 'sticker',
      props: { text: '💡 MẸO HAY', fontFamily: 'Be Vietnam Pro', fontSize: 32, color: '#ffd54f', bgColor: 'rgba(20,24,36,0.85)', yPos: 20, captionAnim: 'slide_up_fade', duration: 3.5 }
    }
  ];

  function validateJsonTemplate(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (!obj.name || typeof obj.name !== 'string') return false;
    if (!obj.props || typeof obj.props !== 'object') return false;
    return true;
  }

  function exportClipAsJsonTemplate(clip, customName = '') {
    if (!clip) throw new Error('Chưa chọn clip chữ hoặc nhãn dán');
    return {
      format: 'framelab-template-v1',
      id: `tpl_${Date.now()}`,
      name: String(customName || clip.text || 'Mẫu chữ').slice(0, 28),
      kind: clip.kind === 'sticker' ? 'sticker' : 'title',
      createdAt: Date.now(),
      props: {
        text: String(clip.text || 'Tiêu đề'),
        fontFamily: clip.fontFamily || 'Anton',
        fontSize: Number(clip.fontSize) || 44,
        color: clip.color || '#ffffff',
        bgColor: clip.bgColor || '',
        strokeWidth: Number(clip.strokeWidth) || 5,
        strokeColor: clip.strokeColor || '#000000',
        yPos: Number(clip.yPos) || 75,
        alignH: clip.alignH || 'center',
        wrapWidth: clip.wrapWidth || 90,
        captionAnim: clip.captionAnim || 'none',
        karaoke: Boolean(clip.karaoke),
        karaokeColor: clip.karaokeColor || '#ffd54f',
        duration: Math.max(0.5, Number(clip.duration) || 3)
      }
    };
  }

  function instantiateTemplateClip(tpl, startTime = 0, track = 'T1') {
    if (!validateJsonTemplate(tpl)) throw new Error('Mẫu JSON không hợp lệ');
    const p = tpl.props || {};
    const dur = Math.max(0.5, Number(p.duration) || 3);
    const clip = {
      id: `txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      track,
      type: 'text',
      kind: tpl.kind || 'title',
      name: tpl.name,
      text: String(p.text || tpl.name),
      start: Math.max(0, Number(startTime) || 0),
      duration: dur,
      fontFamily: p.fontFamily || 'Anton',
      fontSize: Number(p.fontSize) || 44,
      color: p.color || '#ffffff',
      bgColor: p.bgColor || '',
      strokeWidth: Number(p.strokeWidth ?? 5),
      strokeColor: p.strokeColor || '#000000',
      yPos: Number(p.yPos ?? 75),
      alignH: p.alignH || 'center',
      wrapWidth: p.wrapWidth || 90,
      captionAnim: p.captionAnim || 'none',
      karaoke: Boolean(p.karaoke || p.captionAnim === 'karaoke'),
      karaokeColor: p.karaokeColor || '#ffd54f',
      scale: 100,
      opacity: 100,
      posX: 0,
      posY: 0,
      rotation: 0,
      disabled: false
    };
    if (clip.karaoke) {
      clip.words = tokenizeWordsTimed(clip.text, clip.start, clip.duration);
    }
    return clip;
  }

  // ===== 3. GEMINI PREVIEW / DIFF BRANCH =====
  function computeTimelineDiff(beforeClips = [], afterClips = []) {
    const bMap = new Map((beforeClips || []).map((c) => [c.id, c]));
    const aMap = new Map((afterClips || []).map((c) => [c.id, c]));
    let added = 0;
    let removed = 0;
    let modified = 0;

    aMap.forEach((ac, id) => {
      if (!bMap.has(id)) added++;
      else {
        const bc = bMap.get(id);
        if (JSON.stringify(bc) !== JSON.stringify(ac)) modified++;
      }
    });
    bMap.forEach((_bc, id) => {
      if (!aMap.has(id)) removed++;
    });

    const parts = [];
    if (added > 0) parts.push(`+${added}`);
    if (removed > 0) parts.push(`-${removed}`);
    if (modified > 0) parts.push(`${modified} sửa`);
    return {
      added,
      removed,
      modified,
      changed: added + removed + modified > 0,
      summary: parts.length > 0 ? parts.join(' · ') : 'Không đổi'
    };
  }

  // ===== 4. MACRO RECORDER FOR GEMINI =====
  function createMacroRecorder() {
    let recording = false;
    let steps = [];
    let startedAt = 0;
    return {
      start() {
        recording = true;
        steps = [];
        startedAt = Date.now();
      },
      isRecording() { return recording; },
      record(type, params = {}) {
        if (!recording || !type) return;
        steps.push({
          type: String(type),
          offsetMs: Date.now() - startedAt,
          params: JSON.parse(JSON.stringify(params || {}))
        });
      },
      stop(name = '') {
        recording = false;
        return {
          format: 'framelab-macro-v1',
          id: `macro_${Date.now()}`,
          name: String(name || `Macro_${new Date().toISOString().slice(11, 19).replace(/:/g, '')}`),
          createdAt: Date.now(),
          stepCount: steps.length,
          steps: steps.slice()
        };
      },
      getStepCount() { return steps.length; }
    };
  }

  // ===== 5. AUTO B-ROLL KEYWORD EXTRACTOR =====
  const STOPWORDS = new Set([
    'và', 'là', 'của', 'cho', 'với', 'một', 'những', 'các', 'này', 'đó', 'khi', 'thì', 'mà', 'để', 'trong', 'trên', 'dưới', 'đã', 'đang', 'sẽ', 'rất', 'hơn', 'như', 'bạn', 'mình', 'tôi', 'chúng', 'ta', 'nó', 'họ', 'có', 'không', 'được', 'làm', 'ra', 'vào', 'từ',
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was', 'were', 'you', 'your', 'our', 'but', 'not', 'can', 'will', 'just'
  ]);

  function extractBrollPromptsFromCaptions(captions = [], maxItems = 4) {
    const list = (captions || [])
      .filter((c) => c && !c.disabled && String(c.text || '').trim().length >= 6)
      .slice()
      .sort((a, b) => (Number(a.start) || 0) - (Number(b.start) || 0));
    const results = [];
    let lastEnd = -2;
    for (const cap of list) {
      if (results.length >= maxItems) break;
      const start = Math.max(0, Number(cap.start) || 0);
      if (start < lastEnd + 1.5) continue;
      const words = String(cap.text || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
      if (words.length === 0) continue;
      const keyword = words.slice(0, 3).join(' ');
      const dur = Math.max(1.8, Math.min(3.5, Number(cap.duration) || 2.5));
      results.push({
        start,
        duration: dur,
        keyword,
        prompt: `Cinematic B-roll illustration of ${keyword}, clean modern lighting, sharp focus, no text`
      });
      lastEnd = start + dur;
    }
    return results;
  }

  // ===== 6. AUTO REFRAME SUBJECT / FACE CENTER DETECTOR =====
  function detectSubjectCenterFromImageData(imageData, width, height) {
    if (!imageData || !imageData.data || !width || !height) {
      return { cxNorm: 0.5, cyNorm: 0.4, confidence: 0 };
    }
    const d = imageData.data;
    const step = Math.max(1, Math.floor(Math.min(width, height) / 64));
    let skinW = 0;
    let skinX = 0;
    let skinY = 0;
    let edgeW = 0;
    let edgeX = 0;
    let edgeY = 0;
    const yLimit = Math.floor(height * 0.78);

    for (let y = step; y < yLimit; y += step) {
      for (let x = step; x < width - step; x += step) {
        const idx = (y * width + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];
        // YCbCr skin-tone cluster
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (r > 65 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
          skinW += 1;
          skinX += x;
          skinY += y;
        }
        const idxR = (y * width + (x + step)) * 4;
        const grad = Math.abs(r - d[idxR]) + Math.abs(g - d[idxR + 1]) + Math.abs(b - d[idxR + 2]);
        if (grad > 70) {
          edgeW += grad;
          edgeX += x * grad;
          edgeY += y * grad;
        }
      }
    }

    if (skinW >= 12) {
      return {
        cxNorm: Math.max(0.1, Math.min(0.9, (skinX / skinW) / width)),
        cyNorm: Math.max(0.1, Math.min(0.85, (skinY / skinW) / height)),
        confidence: Math.min(1, skinW / 80)
      };
    }
    if (edgeW > 0) {
      return {
        cxNorm: Math.max(0.1, Math.min(0.9, (edgeX / edgeW) / width)),
        cyNorm: Math.max(0.1, Math.min(0.85, (edgeY / edgeW) / height)),
        confidence: 0.45
      };
    }
    return { cxNorm: 0.5, cyNorm: 0.45, confidence: 0.1 };
  }

  function computeAutoReframePosX(cxNorm, drawWidth, canvasWidth) {
    const maxShift = Math.max(0, (drawWidth - canvasWidth) / 2);
    if (maxShift <= 1) return 0;
    const rawShift = (0.5 - Number(cxNorm || 0.5)) * drawWidth;
    return Math.round(Math.max(-maxShift, Math.min(maxShift, rawShift)));
  }

  // ===== 7. EXPORT METADATA GENERATOR (TITLE, DESC, HASHTAGS, CHAPTERS) =====
  function formatMmSsSimple(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function buildLocalExportMetadata(projectName = 'FrameLab Video', captions = [], markers = [], clips = []) {
    const activeCaps = (captions || []).filter((c) => !c.disabled && String(c.text || '').trim())
      .sort((a, b) => (Number(a.start) || 0) - (Number(b.start) || 0));
    const firstHook = activeCaps[0] ? String(activeCaps[0].text).trim() : String(projectName || 'Video mới');
    const title = firstHook.length > 68 ? `${firstHook.slice(0, 65)}...` : firstHook;

    const summaryText = activeCaps.slice(0, 4).map((c) => String(c.text).trim()).join(' ');
    const description = summaryText
      ? `${summaryText.slice(0, 180)}${summaryText.length > 180 ? '...' : ''}`
      : `Video ${projectName} dựng nhanh bằng FrameLab Studio.`;

    const kwPool = extractBrollPromptsFromCaptions(activeCaps, 5)
      .map((x) => x.keyword.split(/\s+/)[0])
      .filter(Boolean);
    const uniqueTags = Array.from(new Set(['framelab', 'shorts', 'reels', ...kwPool]))
      .slice(0, 7)
      .map((t) => `#${t.replace(/[^a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF]/g, '')}`)
      .filter((t) => t.length > 1);

    const chapters = [{ time: '00:00', label: 'Mở đầu' }];
    if (Array.isArray(markers) && markers.length > 0) {
      markers.slice(0, 8).forEach((mk, idx) => {
        if ((Number(mk.time) || 0) > 1) {
          chapters.push({ time: formatMmSsSimple(mk.time), label: mk.label || `Đoạn ${idx + 1}` });
        }
      });
    } else {
      const vClips = (clips || []).filter((c) => c.track === 'V1' && !c.disabled)
        .sort((a, b) => (Number(a.start) || 0) - (Number(b.start) || 0));
      vClips.slice(1, 7).forEach((vc, idx) => {
        if ((Number(vc.start) || 0) > 1) {
          chapters.push({ time: formatMmSsSimple(vc.start), label: vc.name || `Cảnh ${idx + 2}` });
        }
      });
    }

    return {
      title,
      description,
      hashtags: uniqueTags.join(' '),
      chaptersText: chapters.map((c) => `${c.time} ${c.label}`).join('\n')
    };
  }

  // ===== 8. VISION FEEDBACK LAYOUT ANALYZER =====
  function analyzePreviewLayoutForVision(canvasWidth, canvasHeight, renderedLayers = [], clips = [], currentTime = 0) {
    const warnings = [];
    const safeLeft = canvasWidth * 0.06;
    const safeRight = canvasWidth * 0.82;
    const safeTop = canvasHeight * 0.12;
    const safeBottom = canvasHeight * 0.80;

    const activeClips = (clips || []).filter((c) => !c.disabled && currentTime >= c.start && currentTime <= c.start + (c.duration || 0));
    if (!activeClips.some((c) => c.type === 'video' || c.type === 'image')) {
      warnings.push('NO_VISUAL_AT_PLAYHEAD');
    }

    (renderedLayers || []).forEach((layer) => {
      const x0 = layer.cx - layer.w / 2;
      const x1 = layer.cx + layer.w / 2;
      const y0 = layer.cy - layer.h / 2;
      const y1 = layer.cy + layer.h / 2;
      const clip = (clips || []).find((c) => c.id === layer.clipId);
      if (clip && clip.type === 'text') {
        if (x0 < safeLeft || x1 > safeRight || y0 < safeTop || y1 > safeBottom) {
          warnings.push(`TEXT_OUTSIDE_SAFE_ZONE:${clip.id}`);
        }
      }
    });

    return {
      time: Math.round(currentTime * 1000) / 1000,
      canvas: { width: canvasWidth, height: canvasHeight },
      activeClipIds: activeClips.map((c) => c.id),
      layerCount: (renderedLayers || []).length,
      warnings
    };
  }

  return {
    tokenizeWordsTimed,
    getActiveKaraokeWordIndex,
    BUILTIN_JSON_TEMPLATES,
    validateJsonTemplate,
    exportClipAsJsonTemplate,
    instantiateTemplateClip,
    computeTimelineDiff,
    createMacroRecorder,
    extractBrollPromptsFromCaptions,
    detectSubjectCenterFromImageData,
    computeAutoReframePosX,
    buildLocalExportMetadata,
    analyzePreviewLayoutForVision
  };
});
