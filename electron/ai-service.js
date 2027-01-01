const https = require('https');
const fs = require('fs');
const path = require('path');

function httpsRequest(urlStr, options = {}, bodyBuffer = null) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(urlStr);
    const reqOpts = {
      hostname: urlObj.hostname,
      port: urlObj.port || 443,
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: options.headers || {},
      timeout: options.timeout || 60000
    };

    const req = https.request(reqOpts, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks);
        const contentType = res.headers['content-type'] || '';
        let parsed = null;
        if (contentType.includes('application/json') || raw.toString('utf8').trim().startsWith('{')) {
          try { parsed = JSON.parse(raw.toString('utf8')); } catch (_) {}
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          raw,
          json: parsed,
          text: raw.toString('utf8')
        });
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error('Hết thời gian chờ kết nối API'));
    });
    req.on('error', reject);
    if (bodyBuffer) req.write(bodyBuffer);
    req.end();
  });
}

// Lỗi API luôn mang mã HTTP để nơi gọi quyết định xoay model, không đoán theo câu chữ
function apiError(res, label) {
  const detail = res.json && res.json.error;
  const err = new Error((detail && detail.message) || `${label} HTTP ${res.status}`);
  err.status = Number(res.status) || 0;
  const info = JSON.stringify((detail && detail.details) || '');
  const delay = /"retryDelay":"(\d+)/.exec(info);
  err.retryAfter = Number((res.headers || {})['retry-after']) || (delay ? Number(delay[1]) : 0);
  if (/PerDay/i.test(info)) err.message += ' (per day)';
  return err;
}

// Kết quả chuẩn qua IPC: Electron làm rơi thuộc tính của Error nên trả lỗi dưới dạng dữ liệu
async function toResult(fn) {
  try {
    return await fn();
  } catch (err) {
    return { ok: false, status: Number(err && err.status) || 0, retryAfter: Number(err && err.retryAfter) || 0, error: String((err && err.message) || err) };
  }
}

function extractGroqRateLimit(headers = {}) {
  const limitReq = headers['x-ratelimit-limit-requests'];
  const remReq = headers['x-ratelimit-remaining-requests'];
  const resetReq = headers['x-ratelimit-reset-requests'];
  if (limitReq === undefined && remReq === undefined) return null;
  const limit = Number(limitReq);
  const remaining = Number(remReq);
  return {
    limit: Number.isFinite(limit) ? limit : null,
    remaining: Number.isFinite(remaining) ? remaining : null,
    used: (Number.isFinite(limit) && Number.isFinite(remaining)) ? Math.max(0, limit - remaining) : null,
    reset: resetReq || ''
  };
}

async function testAndListGeminiModels(apiKey) {
  if (!apiKey || !apiKey.trim()) {
    return { ok: false, error: 'Chưa nhập Gemini API Key', models: [] };
  }
  const start = Date.now();
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models`;
    const res = await httpsRequest(url, { method: 'GET', timeout: 15000, headers: { 'x-goog-api-key': apiKey.trim() } });
    const latencyMs = Date.now() - start;

    if (res.status !== 200 || !res.json || !Array.isArray(res.json.models)) {
      const errMsg = res.json?.error?.message || `HTTP ${res.status}`;
      return { ok: false, error: errMsg, latencyMs, models: [] };
    }

    const models = res.json.models.map((m) => ({
      id: (m.name || '').replace(/^models\//, ''),
      displayName: m.displayName || m.name,
      provider: 'gemini',
      methods: m.supportedGenerationMethods || [],
      inputTokenLimit: m.inputTokenLimit || 0,
      outputTokenLimit: m.outputTokenLimit || 0
    }));

    return { ok: true, latencyMs, count: models.length, models };
  } catch (err) {
    return { ok: false, error: err.message, latencyMs: Date.now() - start, models: [] };
  }
}

async function testAndListGroqModels(apiKey) {
  if (!apiKey || !apiKey.trim()) {
    return { ok: false, error: 'Chưa nhập Groq API Key', models: [] };
  }
  const start = Date.now();
  try {
    const url = 'https://api.groq.com/openai/v1/models';
    const res = await httpsRequest(url, {
      method: 'GET',
      timeout: 15000,
      headers: { Authorization: `Bearer ${apiKey.trim()}` }
    });
    const latencyMs = Date.now() - start;

    if (res.status !== 200 || !res.json || !Array.isArray(res.json.data)) {
      const errMsg = res.json?.error?.message || `HTTP ${res.status}`;
      return { ok: false, error: errMsg, latencyMs, models: [] };
    }

    const models = res.json.data
      .filter((m) => m.active !== false)
      .map((m) => ({
        id: m.id,
        displayName: m.id,
        provider: 'groq',
        ownedBy: m.owned_by || '',
        contextWindow: m.context_window || 0
      }));

    return { ok: true, latencyMs, count: models.length, models, rateLimit: extractGroqRateLimit(res.headers) };
  } catch (err) {
    return { ok: false, error: err.message, latencyMs: Date.now() - start, models: [] };
  }
}

// ===== Claude (Anthropic API), dùng key riêng của người dùng =====
const CLAUDE = 'https://api.anthropic.com/v1/';
const claudeHead = (key, more = {}) => ({ 'x-api-key': key.trim(), 'anthropic-version': '2023-06-01', ...more });
async function callClaude({ apiKey, model, content, system = '', maxTokens = 16000 }) {
  const body = Buffer.from(JSON.stringify({ model, max_tokens: maxTokens, ...(system ? { system } : {}), messages: [{ role: 'user', content }] }), 'utf8');
  const res = await httpsRequest(`${CLAUDE}messages`, { method: 'POST', timeout: 300000, headers: claudeHead(apiKey, { 'Content-Type': 'application/json', 'Content-Length': body.length }) }, body);
  if (res.status !== 200) {
    const err = apiError(res, 'Claude');
    if (err.status === 529) err.status = 503;
    if (/credit balance/i.test(err.message)) err.message = 'Tài khoản Claude API hết tiền, nạp thêm rồi thử lại';
    if (err.status === 401) err.message = 'Claude API Key không đúng';
    throw err;
  }
  const text = (res.json?.content || []).map((p) => p.text || '').join('\n').trim();
  return { ok: true, text, provider: 'claude', model, cut: res.json?.stop_reason === 'max_tokens' };
}
async function testAndListClaudeModels(apiKey) {
  if (!apiKey || !apiKey.trim()) return { ok: false, error: 'Chưa nhập Claude API Key', models: [] };
  const start = Date.now();
  try {
    const res = await httpsRequest(`${CLAUDE}models?limit=100`, { method: 'GET', timeout: 15000, headers: claudeHead(apiKey) });
    const latencyMs = Date.now() - start;
    if (res.status !== 200 || !res.json || !Array.isArray(res.json.data)) return { ok: false, error: res.status === 401 ? 'Key không đúng' : (res.json?.error?.message || `HTTP ${res.status}`), latencyMs, models: [] };
    const models = res.json.data.map((m) => ({ id: m.id, displayName: m.display_name || m.id, provider: 'claude' }));
    return { ok: true, latencyMs, count: models.length, models };
  } catch (err) {
    return { ok: false, error: err.message, latencyMs: Date.now() - start, models: [] };
  }
}

async function generateText({ provider, apiKey, model, prompt, systemPrompt = '', systemInstruction = '' }) {
  systemPrompt = systemPrompt || systemInstruction;
  if (!apiKey) throw new Error('Thiếu API Key cho tính năng văn bản AI.');
  if (provider === 'claude') return callClaude({ apiKey, model, content: prompt, system: systemPrompt });
  if (provider === 'groq') {
    const messages = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    messages.push({ role: 'user', content: prompt });

    const body = Buffer.from(JSON.stringify({
      model,
      messages,
      temperature: 0.6
    }), 'utf8');

    const res = await httpsRequest('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
        'Content-Length': body.length
      }
    }, body);

    if (res.status !== 200) {
      throw apiError(res, 'Groq');
    }
    return {
      ok: true,
      text: res.json?.choices?.[0]?.message?.content || '',
      provider: 'groq',
      model,
      rateLimit: extractGroqRateLimit(res.headers)
    };
  }

  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.6 }
  };
  if (systemPrompt) {
    payload.systemInstruction = { parts: [{ text: systemPrompt }] };
  }
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await httpsRequest(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': body.length,
      'x-goog-api-key': apiKey.trim()
    }
  }, body);

  if (res.status !== 200) {
    throw apiError(res, 'Gemini');
  }
  const parts = res.json?.candidates?.[0]?.content?.parts || [];
  const text = parts.map((p) => p.text || '').join('\n').trim();
  return { ok: true, text, provider: 'gemini', model };
}

function buildMultipartBody(fields, fileField) {
  const boundary = `----FrameLabBoundary${Date.now()}`;
  const chunks = [];
  for (const [key, val] of Object.entries(fields)) {
    if (val === undefined || val === null || val === '') continue;
    [].concat(val).forEach((v) => chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${v}\r\n`)));
  }
  if (fileField) {
    chunks.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fileField.name}"; filename="${fileField.filename}"\r\nContent-Type: ${fileField.contentType}\r\n\r\n`
    ));
    chunks.push(fileField.buffer);
    chunks.push(Buffer.from('\r\n'));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { boundary, buffer: Buffer.concat(chunks) };
}

// Gắn mốc giờ từng từ của Whisper vào đúng câu; câu nào không khớp chữ thì bỏ qua, app tự chia nhịp
function attachWordTimes(segments, words) {
  const bare = (w) => String(w || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const heard = (Array.isArray(words) ? words : []).filter((w) => bare(w.word));
  let at = 0;
  return segments.map((seg) => {
    const list = seg.text.split(/\s+/).filter(Boolean);
    const from = heard.findIndex((_, i) => i >= at && i < at + 6 && list.every((w, k) => heard[i + k] && bare(heard[i + k].word) === bare(w)));
    if (from < 0) {
      while (at < heard.length && Number(heard[at].start) < seg.start + seg.duration - 0.05) at += 1;
      return seg;
    }
    at = from + list.length;
    const timed = list.map((word, k) => ({ word, start: Number(heard[from + k].start) || 0, end: Number(heard[from + k].end) || 0 }));
    timed[0].start = seg.start;
    timed[timed.length - 1].end = seg.start + seg.duration;
    return timed.every((w, k) => w.end >= w.start && (!k || w.start >= timed[k - 1].start)) ? { ...seg, words: timed } : seg;
  });
}

async function transcribeAudio({ provider, apiKey, model, audioPath, language = 'vi' }) {
  if (!apiKey) throw new Error('Thiếu API Key cho tính năng phụ đề tự động.');
  if (!audioPath || !fs.existsSync(audioPath)) throw new Error('Không tìm thấy tệp âm thanh để nhận diện.');
  const audioBuf = fs.readFileSync(audioPath);

  if (provider === 'groq') {
    const fields = {
      model,
      response_format: 'verbose_json',
      'timestamp_granularities[]': ['word', 'segment']
    };
    if (language && language !== 'auto') fields.language = language;
    const { boundary, buffer } = buildMultipartBody(fields, {
      name: 'file',
      filename: path.basename(audioPath),
      contentType: 'audio/mpeg',
      buffer: audioBuf
    });

    const res = await httpsRequest('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      timeout: 120000,
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': buffer.length
      }
    }, buffer);

    if (res.status !== 200) {
      throw apiError(res, 'Groq Whisper');
    }
    const segments = attachWordTimes((res.json?.segments || []).map((s) => ({
      start: Number(s.start) || 0,
      duration: Math.max(0.4, (Number(s.end) || 0) - (Number(s.start) || 0)),
      text: String(s.text || '').trim()
    })).filter((s) => s.text), res.json?.words);

    return {
      ok: true,
      segments,
      fullText: res.json?.text || '',
      provider: 'groq',
      model,
      rateLimit: extractGroqRateLimit(res.headers)
    };
  }

  const b64 = audioBuf.toString('base64');
  const prompt = `Hãy chép lời chính xác đoạn âm thanh này${language && language !== 'auto' ? ` bằng ngôn ngữ ${language}` : ''} và trả về JSON thuần dạng mảng [{"start": 0.0, "end": 2.5, "text": "..."}]. Không kèm giải thích hay markdown.`;
  const body = Buffer.from(JSON.stringify({
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'audio/mp3', data: b64 } },
        { text: prompt }
      ]
    }],
    generationConfig: { temperature: 0.1 }
  }), 'utf8');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await httpsRequest(url, {
    method: 'POST',
    timeout: 120000,
    headers: { 'Content-Type': 'application/json', 'Content-Length': body.length, 'x-goog-api-key': apiKey.trim() }
  }, body);

  if (res.status !== 200) {
    throw apiError(res, 'Gemini Audio');
  }
  const rawText = (res.json?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n');
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  let segments = [];
  if (jsonMatch) {
    try {
      const arr = JSON.parse(jsonMatch[0]);
      segments = arr.map((item) => ({
        start: Number(item.start) || 0,
        duration: Math.max(0.5, (Number(item.end) || (Number(item.start) + 2)) - (Number(item.start) || 0)),
        text: String(item.text || '').trim()
      })).filter((s) => s.text);
    } catch (_) {}
  }
  if (segments.length === 0 && rawText.trim()) {
    segments = [{ start: 0, duration: 4, text: rawText.trim() }];
  }
  return { ok: true, segments, fullText: segments.map((s) => s.text).join(' '), provider: 'gemini', model };
}

// more: các ảnh JPEG tiếp theo, đọc cùng một lượt
async function analyzeFrame({ provider, apiKey, model, imageBase64, prompt, more = [] }) {
  if (!apiKey) throw new Error('Thiếu API Key cho tính năng phân tích khung hình.');
  const cleanB64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
  const rest = more.map((x) => String(x).replace(/^data:image\/\w+;base64,/, ''));
  if (provider === 'claude') return callClaude({ apiKey, model, maxTokens: 4000, content: [{ type: 'image', source: { type: 'base64', media_type: /^data:image\/png/.test(imageBase64) ? 'image/png' : 'image/jpeg', data: cleanB64 } }, ...rest.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })), { type: 'text', text: prompt }] });

  if (provider === 'groq') {
    const body = Buffer.from(JSON.stringify({
      model,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          ...[cleanB64, ...rest].map((b) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b}` } }))
        ]
      }]
    }), 'utf8');
    const res = await httpsRequest('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
        'Content-Length': body.length
      }
    }, body);
    if (res.status !== 200) throw apiError(res, 'Groq Vision');
    return {
      ok: true,
      text: res.json?.choices?.[0]?.message?.content || '',
      provider: 'groq',
      model,
      rateLimit: extractGroqRateLimit(res.headers)
    };
  }

  const body = Buffer.from(JSON.stringify({
    contents: [{
      role: 'user',
      parts: [
        ...[cleanB64, ...rest].map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } })),
        { text: prompt }
      ]
    }]
  }), 'utf8');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await httpsRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': body.length, 'x-goog-api-key': apiKey.trim() }
  }, body);
  if (res.status !== 200) throw apiError(res, 'Gemini Vision');
  const text = (res.json?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('\n').trim();
  return { ok: true, text, provider: 'gemini', model };
}

// Gửi cả đoạn video kèm tiếng cho Gemini xem và nghe; bản nháp nhỏ nên gửi thẳng trong một lần gọi
async function watchVideo({ provider, apiKey, model, videoPath, prompt }) {
  if (provider !== 'gemini' || !apiKey) throw new Error('Chỉ Gemini xem được video có tiếng');
  if (fs.statSync(videoPath).size > 14 * 1024 * 1024) throw new Error('Bản nháp quá lớn để gửi');
  const body = Buffer.from(JSON.stringify({ contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'video/mp4', data: fs.readFileSync(videoPath).toString('base64') } }, { text: prompt }] }] }), 'utf8');
  const res = await httpsRequest(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': body.length, 'x-goog-api-key': apiKey.trim() } }, body);
  if (res.status !== 200) throw apiError(res, 'Gemini');
  const text = (res.json?.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('\n').trim();
  if (!text) throw new Error('Gemini không trả lời về đoạn video');
  return { ok: true, text, provider, model };
}

async function generateImage({ apiKey, model, prompt }) {
  if (!apiKey) throw new Error('Thiếu Gemini API Key cho tính năng tạo ảnh AI.');
  const body = Buffer.from(JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
  }), 'utf8');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await httpsRequest(url, {
    method: 'POST',
    timeout: 90000,
    headers: { 'Content-Type': 'application/json', 'Content-Length': body.length, 'x-goog-api-key': apiKey.trim() }
  }, body);
  if (res.status !== 200) throw apiError(res, 'Gemini Image');
  const parts = res.json?.candidates?.[0]?.content?.parts || [];
  const imgPart = parts.find((p) => p.inlineData && p.inlineData.data);
  if (!imgPart) throw new Error('Model không trả về dữ liệu ảnh. Hãy chọn model hỗ trợ tạo ảnh Gemini.');
  return {
    ok: true,
    mimeType: imgPart.inlineData.mimeType || 'image/png',
    base64: imgPart.inlineData.data,
    model
  };
}

// Nhạc AI (Lyria): Google tính phí mỗi lượt, không có hạn mức miễn phí
async function generateMusic({ apiKey, model, prompt }) {
  if (!apiKey) throw new Error('Thiếu Gemini API Key.');
  if (!/^lyria-[\w.-]+$/.test(model || '')) throw new Error('Model tạo nhạc không hợp lệ.');
  const body = Buffer.from(JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: String(prompt || '').slice(0, 2000) }] }],
    generationConfig: { responseModalities: ['AUDIO', 'TEXT'] }
  }), 'utf8');
  const res = await httpsRequest(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    timeout: 300000,
    headers: { 'Content-Type': 'application/json', 'Content-Length': body.length, 'x-goog-api-key': apiKey.trim() }
  }, body);
  if (res.status !== 200) throw apiError(res, 'Lyria');
  const part = (res.json?.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData && /^audio\//.test(p.inlineData.mimeType || ''));
  if (!part) throw new Error('AI không trả về nhạc, hãy đổi mô tả.');
  return { ok: true, mimeType: part.inlineData.mimeType, base64: part.inlineData.data, model };
}

// Gemini TTS trả PCM 16-bit không có tiêu đề WAV
function pcm16ToWavBase64(b64, rate) {
  const pcm = Buffer.from(b64, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]).toString('base64');
}

async function textToSpeech({ provider, apiKey, model, text, voice = 'autumn', geminiVoice = '', style = '' }) {
  if (!apiKey) throw new Error('Thiếu API Key cho tính năng đọc văn bản thành giọng nói.');
  if (provider === 'groq') {
    const selectedVoice = model.toLowerCase().includes('playai') ? 'Fritz-PlayAI' : voice;
    const body = Buffer.from(JSON.stringify({
      model,
      voice: selectedVoice,
      input: text,
      response_format: 'wav'
    }), 'utf8');
    const res = await httpsRequest('https://api.groq.com/openai/v1/audio/speech', {
      method: 'POST',
      timeout: 60000,
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        'Content-Type': 'application/json',
        'Content-Length': body.length
      }
    }, body);
    if (res.status !== 200) throw apiError(res, 'Groq TTS');
    return {
      ok: true,
      mimeType: 'audio/wav',
      base64: res.raw.toString('base64'),
      provider: 'groq',
      model,
      rateLimit: extractGroqRateLimit(res.headers)
    };
  }

  // Gemini TTS models
  const body = Buffer.from(JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: style ? `${style}:\n${text}` : text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      ...(geminiVoice ? { speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: geminiVoice } } } } : {})
    }
  }), 'utf8');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await httpsRequest(url, {
    method: 'POST',
    timeout: 60000,
    headers: { 'Content-Type': 'application/json', 'Content-Length': body.length, 'x-goog-api-key': apiKey.trim() }
  }, body);
  if (res.status !== 200) throw apiError(res, 'Gemini TTS');
  const parts = res.json?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find((p) => p.inlineData && p.inlineData.data);
  if (!audioPart) throw new Error('Model Gemini TTS không trả về âm thanh.');
  const rawMime = audioPart.inlineData.mimeType || 'audio/wav';
  const isPcm = /L16|pcm/i.test(rawMime);
  return {
    ok: true,
    mimeType: isPcm ? 'audio/wav' : rawMime,
    base64: isPcm ? pcm16ToWavBase64(audioPart.inlineData.data, Number((rawMime.match(/rate=(\d+)/) || [])[1]) || 24000) : audioPart.inlineData.data,
    provider: 'gemini',
    model
  };
}

function splitTtsChunks(text, maxLen = 180) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?;,\n])\s+/);
  const chunks = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + ' ' + s).trim().length <= maxLen) {
      cur = (cur + ' ' + s).trim();
    } else {
      if (cur) chunks.push(cur);
      if (s.length <= maxLen) {
        cur = s;
      } else {
        for (let i = 0; i < s.length; i += maxLen) {
          chunks.push(s.slice(i, i + maxLen));
        }
        cur = '';
      }
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

function tryEdgeTtsCli(text, voice, rate) {
  return new Promise((resolve) => {
    const { execFile } = require('child_process');
    const os = require('os');
    const fs = require('fs');
    const path = require('path');
    const tmpOut = path.join(os.tmpdir(), `framelab_etts_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.mp3`);
    const rateNum = Number(rate) || 1;
    const pct = Math.round((rateNum - 1) * 100);
    const rateStr = `${pct >= 0 ? '+' : ''}${pct}%`;
    const args = ['--voice', voice, `--rate=${rateStr}`, `--text=${text}`, '--write-media', tmpOut];
    execFile('edge-tts', args, { timeout: 30000, windowsHide: true }, (err) => {
      if (!err && fs.existsSync(tmpOut)) {
        try {
          const buf = fs.readFileSync(tmpOut);
          fs.unlinkSync(tmpOut);
          if (buf.length > 200) return resolve({ ok: true, buffer: buf, provider: 'edge-tts' });
        } catch (_) {}
      }
      try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch (_) {}
      resolve({ ok: false });
    });
  });
}

async function fetchGoogleFreeTts(text, lang = 'vi') {
  const chunks = splitTtsChunks(text, 180);
  if (chunks.length === 0) throw new Error('Nội dung văn bản trống');
  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(lang)}&q=${encodeURIComponent(chunk)}`;
    const res = await httpsRequest(url, {
      method: 'GET',
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    if (res.status !== 200 || !res.raw || res.raw.length < 100) {
      throw apiError({ ...res, json: null }, 'Google Free TTS');
    }
    buffers.push(res.raw);
  }
  return Buffer.concat(buffers);
}

async function freeTextToSpeech({ text, voice = 'vi-VN-HoaiMyNeural', rate = 1.0, pitch = 0, volume = 0 }, { edge = tryEdgeTtsCli, google = fetchGoogleFreeTts } = {}) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Hãy nhập văn bản cần đọc');
  const isEdgeVoice = /Neural$/i.test(voice);
  const lang = voice.startsWith('zh') ? 'zh-CN' : (/^gtts-(\w+)/.exec(voice) || /^([a-z]{2,3})-/.exec(voice) || [0, 'vi'])[1];
  if (isEdgeVoice) {
    const r = await edge(clean, voice, rate, { pitch, volume });
    if (r.ok && r.buffer) return { ok: true, mimeType: 'audio/mpeg', base64: r.buffer.toString('base64'), provider: 'edge-tts', voice, rated: true };
  }
  // Giọng Google không đổi được tốc độ: rated = false để nơi gọi tự chỉnh sau
  const gBuf = await google(clean, lang);
  return { ok: true, mimeType: 'audio/mpeg', base64: gBuf.toString('base64'), provider: 'google-free-tts', voice, rated: false, instead: isEdgeVoice };
}

module.exports = {
  apiError,
  toResult,
  testAndListGeminiModels,
  testAndListGroqModels,
  testAndListClaudeModels,
  generateText,
  transcribeAudio,
  attachWordTimes,
  analyzeFrame,
  watchVideo,
  generateImage,
  generateMusic,
  textToSpeech,
  freeTextToSpeech,
  splitTtsChunks,
  extractGroqRateLimit
};
