(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FrameLabAIRouter = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const FEATURE_DEFS = [
    {
      id: 'stt',
      name: 'Phụ đề tự động và Chép lời',
      desc: 'Tách âm thanh từ video và tạo phụ đề có mốc thời gian chính xác'
    },
    {
      id: 'script',
      name: 'Kịch bản, Dịch và Tối ưu phụ đề',
      desc: 'Viết hook, dịch phụ đề, rút gọn câu chữ hiển thị trên video ngắn'
    },
    {
      id: 'scene',
      name: 'Xưởng cảnh và dựng cả video',
      desc: 'Viết cảnh chuyển động, chia phân cảnh và tự sửa sau khi xem lại'
    },
    {
      id: 'vision',
      name: 'Phân tích khung hình và Gợi ý cắt cảnh',
      desc: 'Đọc ảnh chụp khung hình để gợi ý tiêu đề, bố cục và điểm cắt'
    },
    {
      id: 'image',
      name: 'Tạo ảnh đại diện và Nhãn dán AI',
      desc: 'Tạo hình minh họa, nền và sticker đưa thẳng vào kho phương tiện'
    },
    {
      id: 'tts',
      name: 'Đọc văn bản thành giọng nói',
      desc: 'Tạo thuyết minh giọng nói AI cho dòng thời gian'
    }
  ];

  // Bảng hạn mức Free Tier thực tế của Google AI Studio và Groq
  const GEMINI_FREE_RULES = [
    { match: /gemini[-_ ]?4[-_ ]?hydrogen/i, rpm: 5, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?helium/i, rpm: 5, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?3\.8[-_ ]?flash[-_ ]?lite[-_ ]?tts/i, rpm: 3, tpm: '10K', rpd: 10, free: true },
    { match: /gemini[-_ ]?3\.8[-_ ]?flash[-_ ]?tts/i, rpm: 3, tpm: '10K', rpd: 10, free: true },
    { match: /gemini[-_ ]?3\.1[-_ ]?flash[-_ ]?tts/i, rpm: 3, tpm: '10K', rpd: 10, free: true },
    { match: /gemini[-_ ]?2\.5[-_ ]?flash[-_ ]?tts/i, rpm: 3, tpm: '10K', rpd: 10, free: true },
    { match: /lyria[-_ ]?realtime/i, rpm: 15, tpm: 'Không giới hạn', rpd: 1500, free: true },
    { match: /gemini[-_ ]?3\.5[-_ ]?flash[-_ ]?lite/i, rpm: 15, tpm: '250K', rpd: 500, free: true },
    { match: /gemini[-_ ]?3\.1[-_ ]?flash[-_ ]?lite/i, rpm: 15, tpm: '250K', rpd: 500, free: true },
    { match: /gemini[-_ ]?2\.5[-_ ]?flash[-_ ]?lite/i, rpm: 10, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?3\.8[-_ ]?flash(?!.*(live|tts))/i, rpm: 5, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?3\.6[-_ ]?flash/i, rpm: 5, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?3(?:\.0)?[-_ ]?flash(?!.*(live|tts))/i, rpm: 5, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?2\.5[-_ ]?flash[-_ ]?image/i, rpm: 5, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?2\.5[-_ ]?flash(?!.*(pro|tts|native))/i, rpm: 5, tpm: '250K', rpd: 20, free: true },
    { match: /gemini[-_ ]?2\.0[-_ ]?flash/i, rpm: 15, tpm: '250K', rpd: 200, free: true },
    { match: /gemma[-_ ]?4[-_ ]?(31b|26b)/i, rpm: 30, tpm: '16K', rpd: 14400, free: true },
    { match: /gemma/i, rpm: 30, tpm: '15K', rpd: 14400, free: true },
    { match: /gemini[-_ ]?transcribe[-_ ]?live/i, rpm: null, tpm: '50K', rpd: null, free: true },
    { match: /gemini[-_ ]?transcribe[-_ ]?1/i, rpm: 30, tpm: '100K', rpd: 300, free: true },
    { match: /gemini[-_ ]?3\.5[-_ ]?transcribe[-_ ]?live/i, rpm: null, tpm: '20K', rpd: null, free: true },
    { match: /gemini[-_ ]?3\.5[-_ ]?transcribe/i, rpm: 3, tpm: '10K', rpd: 25, free: true },
    { match: /gemini[-_ ]?live[-_ ]?duplex/i, rpm: 5, tpm: '65K', rpd: 5, free: true },
    { match: /gemini[-_ ]?live[-_ ]?1/i, rpm: 5, tpm: '65K', rpd: 20, free: true },
    { match: /gemini[-_ ]?(4|3\.8|3[-_ ]?flash|3\.5)[-_ ]?.*live/i, rpm: null, tpm: '65K', rpd: null, free: true },
    { match: /native[-_ ]?audio[-_ ]?dialog/i, rpm: null, tpm: '1M', rpd: null, free: true },
    { match: /gemini[-_ ]?.*flash[-_ ]?image/i, rpm: 5, tpm: '250K', rpd: 20, free: true }
  ];

  const GEMINI_PAID_PATTERNS = [
    /gemini[-_ ]?.*pro/i,
    /imagen/i,
    /veo/i,
    /ultra/i
  ];

  const GROQ_FREE_RULES = [
    { match: /whisper-large-v3-turbo/i, rpm: 10, tpm: '7.2K giây/ngày', rpd: 100, free: true },
    { match: /whisper-large-v3/i, rpm: 10, tpm: '7.2K giây/ngày', rpd: 100, free: true },
    { match: /whisper/i, rpm: 10, tpm: '7.2K giây/ngày', rpd: 100, free: true },
    { match: /gpt-oss-120b/i, rpm: 10, tpm: '8K', rpd: 100, free: true },
    { match: /gpt-oss-20b/i, rpm: 10, tpm: '8K', rpd: 100, free: true },
    { match: /qwen/i, rpm: 10, tpm: '8K', rpd: 100, free: true },
    { match: /orpheus/i, rpm: 10, tpm: 'TTS', rpd: 100, free: true },
    { match: /playai-tts/i, rpm: 10, tpm: 'TTS', rpd: 100, free: true },
    { match: /llama-4-(scout|maverick)/i, rpm: 10, tpm: '8K', rpd: 100, free: true },
    { match: /llama-3\.3-70b/i, rpm: 10, tpm: '8K', rpd: 100, free: true },
    { match: /llama-3\.1-8b/i, rpm: 10, tpm: '8K', rpd: 100, free: true },
    { match: /gemma/i, rpm: 10, tpm: '8K', rpd: 100, free: true }
  ];

  const GROQ_PAID_PATTERNS = [
    /enterprise/i,
    /batch-only/i
  ];

  function getModelQuotaInfo(provider, modelId) {
    const id = String(modelId || '').trim();
    if (provider === 'gemini') {
      if (GEMINI_PAID_PATTERNS.some((rx) => rx.test(id))) {
        return { isFree: false, rpm: null, tpm: '', rpd: null, tierLabel: 'Trả phí' };
      }
      for (const rule of GEMINI_FREE_RULES) {
        if (rule.match.test(id)) {
          return { isFree: true, rpm: rule.rpm, tpm: rule.tpm, rpd: rule.rpd, tierLabel: 'Miễn phí' };
        }
      }
      if (/flash/i.test(id) && !/pro/i.test(id)) {
        return { isFree: true, rpm: 5, tpm: '250K', rpd: 20, tierLabel: 'Miễn phí' };
      }
      return { isFree: false, rpm: null, tpm: '', rpd: null, tierLabel: 'Trả phí' };
    }

    if (provider === 'groq') {
      if (GROQ_PAID_PATTERNS.some((rx) => rx.test(id))) {
        return { isFree: false, rpm: null, tpm: '', rpd: null, tierLabel: 'Trả phí' };
      }
      for (const rule of GROQ_FREE_RULES) {
        if (rule.match.test(id)) {
          return { isFree: true, rpm: rule.rpm, tpm: rule.tpm, rpd: rule.rpd, tierLabel: 'Miễn phí' };
        }
      }
      return { isFree: true, rpm: 10, tpm: '8K', rpd: 100, tierLabel: 'Miễn phí' };
    }

    if (provider === 'claude') return { isFree: false, own: true, rpm: null, tpm: '', rpd: null, tierLabel: 'Theo key của bạn' };

    return { isFree: false, rpm: null, tpm: '', rpd: null, tierLabel: 'Không rõ' };
  }

  // Hạn mức ngày của Gemini làm mới lúc 0 giờ theo giờ Thái Bình Dương, tự tính cả giờ mùa hè
  function getGeminiDayKey(dateObj = new Date()) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(dateObj);
  }

  // Chỉ 429 (hết hạn mức) và 503 (máy chủ quá tải) mới được xoay sang model khác
  function isRotatableStatus(status) {
    return Number(status) === 429 || Number(status) === 503;
  }

  // Khóa tạm model vừa lỗi: hết lượt ngày thì khóa tới kỳ sau, còn lại nghỉ ngắn
  function markModelBlocked(counts, provider, modelId, err = {}, now = Date.now()) {
    const key = usageKey(provider, modelId);
    const quota = getModelQuotaInfo(provider, modelId);
    const prev = counts[key] || { used: 0, limit: quota.rpd };
    const msg = String(err.message || '').toLowerCase();
    const daily = Number(err.status) === 429 && /per ?day|perday|daily|rpd|tokens per day/.test(msg);
    const waitMs = daily ? 24 * 3600 * 1000 : Math.max(20, Math.min(600, Number(err.retryAfter) || 60)) * 1000;
    counts[key] = { ...prev, exhausted: daily, blockedUntil: now + waitMs, updatedAt: now };
    return counts[key];
  }

  // Groq Free Tier làm mới lúc 00:00 UTC (07:00 giờ Việt Nam)
  function getGroqDayKey(dateObj = new Date()) {
    return dateObj.toISOString().slice(0, 10);
  }

  function usageKey(provider, modelId) {
    return `${provider}::${modelId}`;
  }

  function formatQuotaLabel(used, limit) {
    const u = Math.max(0, Number(used) || 0);
    if (limit === null || limit === undefined) {
      return `${u} / Không giới hạn`;
    }
    return `${u} / ${Number(limit).toLocaleString('vi-VN')}`;
  }

  function scoreStt(m) {
    const id = (m.id || '').toLowerCase();
    if (m.provider === 'groq') {
      if (id.includes('whisper-large-v3-turbo')) return 100;
      if (id.includes('whisper-large-v3')) return 96;
      if (id.includes('whisper')) return 86;
      return 0;
    }
    if (m.provider === 'gemini') {
      if (id.includes('transcribe') && !id.includes('live')) return 92;
      const methods = m.methods || [];
      if (!methods.includes('generateContent')) return 0;
      if (id.includes('embedding') || id.includes('imagen') || id.includes('veo') || id.includes('tts') || id.includes('gemma')) return 0;
      if (id.includes('3.5-flash-lite') || id.includes('3.1-flash-lite')) return 82;
      if (id.includes('flash')) return 75;
      if (id.includes('pro')) return 65;
    }
    return 0;
  }

  function scoreScript(m) {
    const id = (m.id || '').toLowerCase();
    if (m.provider === 'claude') return id.includes('haiku') ? 62 : 60;
    if (m.provider === 'gemini') {
      const methods = m.methods || [];
      if (!methods.includes('generateContent')) return 0;
      if (id.includes('embedding') || id.includes('imagen') || id.includes('veo') || id.includes('image') || id.includes('tts') || id.includes('transcribe') || id.includes('live')) return 0;
      if (id.includes('3.5-flash-lite') || id.includes('3.1-flash-lite')) return 97;
      if (id.includes('4-hydrogen') || id.includes('helium') || id.includes('3.8-flash') || id.includes('3.6-flash') || id.includes('3-flash')) return 95;
      if (id.includes('2.5-flash')) return 92;
      if (id.includes('gemma-4')) return 88;
      if (id.includes('flash')) return 86;
      if (id.includes('pro')) return 84;
      return 0;
    }
    if (m.provider === 'groq') {
      if (id.includes('whisper') || id.includes('tts') || id.includes('orpheus') || id.includes('guard') || id.includes('safeguard')) return 0;
      if (id.includes('gpt-oss-120b')) return 94;
      if (id.includes('qwen')) return 90;
      if (id.includes('gpt-oss-20b')) return 88;
      if (id.includes('llama-3.3-70b')) return 86;
      if (id.includes('llama')) return 80;
      return 65;
    }
    return 0;
  }

  // Viết cảnh cần model mạnh: Claude nếu người dùng đã gắn key, rồi tới các bản Gemini lớn
  function scoreScene(m) {
    const id = (m.id || '').toLowerCase();
    if (m.provider === 'claude') return id.includes('opus') ? 120 : (id.includes('sonnet') ? 118 : (id.includes('fable') ? 116 : (id.includes('haiku') ? 104 : 100)));
    const base = scoreScript(m);
    if (!base) return 0;
    if (m.provider === 'gemini') {
      if (/pro/.test(id) && !/preview-tts/.test(id)) return 99;
      if (/lite/.test(id)) return 84;
      if (/4-hydrogen|helium|3\.8-flash|3\.6-flash|3-flash/.test(id)) return 98;
      if (/2\.5-flash/.test(id)) return 94;
    }
    return Math.min(base, 90);
  }

  function scoreVision(m) {
    const id = (m.id || '').toLowerCase();
    if (m.provider === 'claude') return 60;
    if (m.provider === 'gemini') {
      const methods = m.methods || [];
      if (!methods.includes('generateContent')) return 0;
      if (id.includes('embedding') || id.includes('imagen') || id.includes('veo') || id.includes('tts') || id.includes('transcribe') || id.includes('live') || id.includes('gemma')) return 0;
      if (id.includes('3.5-flash-lite') || id.includes('3.1-flash-lite')) return 96;
      if (id.includes('3.8-flash') || id.includes('3-flash') || id.includes('2.5-flash')) return 95;
      if (id.includes('flash')) return 90;
      if (id.includes('pro')) return 86;
      return 0;
    }
    if (m.provider === 'groq') {
      if (id.includes('qwen3.8-27b') || id.includes('vision') || id.includes('llama-4-scout') || id.includes('llama-4-maverick')) return 85;
      return 0;
    }
    return 0;
  }

  function scoreImage(m) {
    const id = (m.id || '').toLowerCase();
    if (m.provider === 'gemini') {
      if (id.includes('image') && (m.methods || []).includes('generateContent')) {
        if (id.includes('flash-image')) return 96;
        return 90;
      }
      if (id.includes('imagen')) return 75;
    }
    return 0;
  }

  function scoreTts(m) {
    const id = (m.id || '').toLowerCase();
    if (m.provider === 'groq') {
      if (id.includes('orpheus')) return 96;
      if (id.includes('playai-tts')) return 94;
      if (id.includes('tts')) return 85;
    }
    if (m.provider === 'gemini') {
      if (id.includes('flash-tts') || id.includes('flash-lite-tts')) return 92;
      if (id.includes('tts')) return 84;
    }
    return 0;
  }

  const SCORERS = {
    stt: scoreStt,
    script: scoreScript,
    scene: scoreScene,
    vision: scoreVision,
    image: scoreImage,
    tts: scoreTts
  };

  function getCandidatesForFeature(featureId, allModels, options = {}) {
    const scorer = SCORERS[featureId];
    if (!scorer) return [];
    const freeOnly = options.freeOnly !== false;
    const usageMap = options.usageMap || {};

    return (allModels || [])
      .map((m) => {
        const quota = getModelQuotaInfo(m.provider, m.id);
        const rec = usageMap[usageKey(m.provider, m.id)] || {};
        const used = Number(rec.used) || 0;
        const limit = rec.limit !== undefined ? rec.limit : quota.rpd;
        const blocked = Number(rec.blockedUntil) > Date.now();
        const exhausted = blocked || (limit !== null && limit !== undefined && used >= limit);
        const baseScore = scorer(m);
        const effectiveScore = exhausted ? Math.max(1, baseScore - 80) : baseScore;
        return {
          ...m,
          isFree: quota.isFree,
          own: Boolean(quota.own),
          rpm: quota.rpm,
          tpm: quota.tpm,
          rpd: limit,
          usedToday: used,
          exhausted,
          score: baseScore > 0 ? effectiveScore : 0
        };
      })
      .filter((m) => m.score > 0 && (!freeOnly || m.isFree || m.own))
      .sort((a, b) => b.score - a.score);
  }

  function autoAssignModels(geminiModels = [], groqModels = [], existingOverrides = {}, options = {}) {
    const allModels = [
      ...(options.claude || []).map((m) => ({ ...m, provider: 'claude' })),
      ...(geminiModels || []).map((m) => ({ ...m, provider: 'gemini' })),
      ...(groqModels || []).map((m) => ({ ...m, provider: 'groq' }))
    ];
    const freeOnly = options.freeOnly !== false;
    const usageMap = options.usageMap || {};

    const assignments = {};
    for (const feat of FEATURE_DEFS) {
      const candidates = getCandidatesForFeature(feat.id, allModels, { freeOnly, usageMap });
      const prev = existingOverrides && existingOverrides[feat.id];
      const prevStillValid = prev && !prev.auto && candidates.some((c) => c.id === prev.model && c.provider === prev.provider);

      if (prevStillValid) {
        const matched = candidates.find((c) => c.id === prev.model && c.provider === prev.provider);
        assignments[feat.id] = {
          ...prev,
          isFree: matched.isFree,
          rpd: matched.rpd,
          usedToday: matched.usedToday,
          exhausted: matched.exhausted,
          candidatesCount: candidates.length
        };
      } else if (candidates.length > 0) {
        const best = candidates[0];
        assignments[feat.id] = {
          provider: best.provider,
          model: best.id,
          auto: true,
          isFree: best.isFree,
          rpd: best.rpd,
          usedToday: best.usedToday,
          exhausted: best.exhausted,
          score: best.score,
          candidatesCount: candidates.length,
          reason: best.exhausted
            ? 'Đã chạm hạn mức ngày — nên chờ làm mới'
            : (best.provider === 'claude' ? 'Dùng Claude theo key của bạn' : best.provider === 'groq' ? 'Tự chọn Groq miễn phí tối ưu tốc độ' : 'Tự chọn Gemini miễn phí còn hạn mức')
        };
      } else {
        assignments[feat.id] = {
          provider: null,
          model: null,
          auto: true,
          isFree: freeOnly,
          rpd: null,
          usedToday: 0,
          exhausted: false,
          score: 0,
          candidatesCount: 0,
          reason: freeOnly ? 'Chưa có model miễn phí phù hợp trên key hiện tại' : 'Chưa có model phù hợp trên key hiện tại'
        };
      }
    }
    return assignments;
  }

  return {
    FEATURE_DEFS,
    getModelQuotaInfo,
    getGeminiDayKey,
    getGroqDayKey,
    usageKey,
    isRotatableStatus,
    markModelBlocked,
    formatQuotaLabel,
    getCandidatesForFeature,
    autoAssignModels
  };
});
