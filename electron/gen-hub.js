// Nền tảng tạo ảnh, video, giọng: gửi yêu cầu, chờ, tải kết quả về máy. Key của người dùng chỉ đi tới đúng nền tảng đó.
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

let deps = { fetch: (u, o) => fetch(u, o), log: () => {} };
const setup = (d) => { deps = { ...deps, ...d }; };
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  if (signal && signal.aborted) { reject(new Error('Đã dừng')); return; }
  const off = () => { clearTimeout(t); reject(new Error('Đã dừng')); };
  const t = setTimeout(() => { if (signal) signal.removeEventListener('abort', off); resolve(); }, ms);
  if (signal) signal.addEventListener('abort', off, { once: true });
});
const num = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.max(a, Math.min(b, Number(v))) : d);
const EXT = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/flac': 'flac' };
const KIND_OF = { mp4: 'video', webm: 'video', mov: 'video', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image', mp3: 'audio', wav: 'audio', ogg: 'audio', m4a: 'audio', aac: 'audio', flac: 'audio' };

// ===== Gọi mạng: mọi lỗi thành câu tiếng Việt, không bao giờ kèm key =====
const pickMsg = (j) => {
  if (!j || typeof j !== 'object') return '';
  const d = j.detail;
  const list = [j.error && (j.error.message || (typeof j.error === 'string' ? j.error : '')), typeof d === 'string' ? d : Array.isArray(d) ? d.map((x) => `${(x.loc || []).slice(1).join('.')}: ${x.msg || ''}`).join('; ') : d && (d.message || d.msg), j.message, j.msg, j.title, j.failure, j.failure_message];
  return String(list.find((x) => typeof x === 'string' && x.trim()) || '').replace(/\s+/g, ' ').slice(0, 260);
};
function fail(status, json, who) {
  const more = pickMsg(json);
  const add = more ? `: ${more}` : '';
  let text;
  if (status === 401 || status === 403) text = /balance|credit|quota|exhaust|locked|billing|payment/i.test(more) ? `${who}: tài khoản hết tiền hoặc chưa bật thanh toán${add}` : `${who}: key không đúng hoặc không có quyền${add}`;
  else if (status === 402) text = `${who}: tài khoản hết tiền, nạp thêm rồi thử lại${add}`;
  else if (status === 404) text = `${who}: không có model này, xem lại tên model${add}`;
  else if (status === 413) text = `${who}: ảnh hoặc tệp gửi lên quá nặng`;
  else if (status === 422 || status === 400) text = `${who}: yêu cầu chưa hợp lệ${add}`;
  else if (status === 429) text = `${who}: gửi quá nhanh hoặc hết hạn mức, chờ một lát${add}`;
  else if (status >= 500) text = `${who} đang lỗi (mã ${status}), thử lại sau${add}`;
  else text = `${who}: lỗi ${status}${add}`;
  return Object.assign(new Error(text), { status });
}
async function call(who, url, { method = 'GET', headers = {}, body, signal, timeout = 120000, raw = false, tries = 1 } = {}) {
  const u = new URL(url);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))) throw new Error('Địa chỉ phải bắt đầu bằng https://');
  for (let k = 1; ; k++) {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), timeout);
    const off = () => stop.abort();
    if (signal) { if (signal.aborted) throw new Error('Đã dừng'); signal.addEventListener('abort', off, { once: true }); }
    try {
      const send = body === undefined ? undefined : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
      const res = await deps.fetch(url, { method, headers: { ...(send !== undefined && !Object.keys(headers).some((h) => /^content-type$/i.test(h)) ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: send, signal: stop.signal });
      if (raw && res.ok) return res;
      const text = await res.text();
      let json = null;
      try { json = text ? JSON.parse(text) : {}; } catch (_) { /* không phải JSON */ }
      if (!res.ok) throw fail(res.status, json || { message: /<html/i.test(text) ? '' : text.slice(0, 200) }, who);
      if (!json) throw new Error(`${who} trả về dữ liệu lạ, xem lại địa chỉ`);
      return json;
    } catch (err) {
      if (signal && signal.aborted) throw new Error('Đã dừng');
      const net = !err.status && (err.name === 'AbortError' || /fetch|network|ERR_|ECONN|ENOTFOUND|socket|terminated/i.test(err.message));
      // Hỏi lại trạng thái thì mạng chập chờn vẫn thử tiếp; lệnh tạo thì không gửi lại để khỏi tốn tiền hai lần
      if (k < tries && (net || err.status >= 500 || err.status === 429)) { await sleep(Math.min(20000, 1500 * 2 ** k), signal); continue; }
      if (err.name === 'AbortError') throw new Error(`${who} không trả lời, thử lại sau`);
      if (net) throw new Error(`Không kết nối được ${who}, kiểm tra mạng`);
      throw err;
    } finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', off); }
  }
}

// ===== Tải kết quả =====
const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} _-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'AI';
const sniff = (b) => {
  const s = b.subarray(0, 16).toString('latin1');
  if (s.slice(4, 8) === 'ftyp') return /qt/.test(s.slice(8, 10)) ? 'mov' : /avif|heic/.test(s) ? '' : /M4A/.test(s) ? 'm4a' : 'mp4';
  if (b[0] === 0x1a && b[1] === 0x45) return 'webm';
  if (s.startsWith('\x89PNG')) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (s.startsWith('RIFF')) return s.slice(8, 12) === 'WEBP' ? 'webp' : 'wav';
  if (s.startsWith('GIF8')) return 'gif';
  if (s.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3';
  if (s.startsWith('OggS')) return 'ogg';
  if (s.startsWith('fLaC')) return 'flac';
  return '';
};
let seq = 0;
const fileFor = (dir, name, ext) => { fs.mkdirSync(dir, { recursive: true }); return path.join(dir, `${cleanName(name)}_${Date.now()}${(++seq) % 100}.${ext}`); };
function saveBytes(buf, dir, name, mime = '') {
  const ext = sniff(buf) || EXT[String(mime).split(';')[0].toLowerCase()] || '';
  if (!ext || buf.length < 64) throw new Error('Kết quả trả về không phải ảnh, video hay âm thanh');
  const file = fileFor(dir, name, ext);
  fs.writeFileSync(file, buf);
  return { filePath: file, kind: KIND_OF[ext] };
}
const MAX = 2e9;
async function grab(who, url, dir, name, { headers = {}, signal, onValue = () => {} } = {}) {
  if (/^data:/i.test(url)) { const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/i.exec(url); if (!m) throw new Error('Kết quả trả về bị hỏng'); return saveBytes(m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3])), dir, name, m[1]); }
  let last;
  for (let k = 0; k < 3; k++) {
    const part = fileFor(dir, name, 'tai');
    try {
      const res = await call(who, url, { headers, signal, timeout: 1200000, raw: true });
      const total = Number(res.headers.get('content-length')) || 0;
      if (total > MAX) throw new Error('Tệp kết quả quá nặng');
      const type = res.headers.get('content-type') || '';
      const out = fs.createWriteStream(part);
      let got = 0;
      let head = Buffer.alloc(0);
      try {
        for await (const c of Readable.fromWeb(res.body)) {
          if (signal && signal.aborted) throw new Error('Đã dừng');
          const b = Buffer.from(c);
          if (head.length < 16) head = Buffer.concat([head, b]).subarray(0, 64);
          got += b.length;
          if (got > MAX) throw new Error('Tệp kết quả quá nặng');
          if (!out.write(b)) await new Promise((r, j) => { out.once('drain', r); out.once('error', j); });
          if (total) onValue(got / total);
        }
      } finally { await new Promise((r) => { out.once('error', r); out.end(r); }); }
      if (total && got < total) throw new Error('Tải dở');
      const ext = sniff(head) || EXT[type.split(';')[0].toLowerCase()] || '';
      if (!ext || got < 64) throw Object.assign(new Error('Kết quả trả về không phải ảnh, video hay âm thanh'), { stop: true });
      const file = part.replace(/\.tai$/, `.${ext}`);
      fs.renameSync(part, file);
      return { filePath: file, kind: KIND_OF[ext] };
    } catch (err) {
      fs.rmSync(part, { force: true });
      if ((signal && signal.aborted) || err.stop || (err.status && err.status < 500)) throw err;
      if (/ENOSPC/.test(`${err.code} ${err.message}`)) throw new Error('Ổ đĩa đã đầy');
      last = err;
      await sleep(1200 * (k + 1), signal);
    }
  }
  throw new Error(`Chưa tải được kết quả về máy: ${last ? last.message : ''}`);
}

// Lục trong câu trả lời lấy địa chỉ tệp kết quả, ưu tiên đúng loại cần tìm
function findMedia(json, kind) {
  const hits = [];
  const walk = (v, key, depth, type) => {
    if (depth > 8 || v === null || v === undefined) return;
    if (typeof v === 'string') {
      if (/^data:(image|video|audio)\//i.test(v)) { hits.push({ url: v, kind: v.slice(5, 10).toLowerCase(), w: 3 }); return; }
      if (!/^https?:\/\//i.test(v)) return;
      const ext = (/\.(\w{2,5})(?:[?#]|$)/.exec(v) || [])[1];
      const k = KIND_OF[String(ext || '').toLowerCase()] || (/^(video|image|audio)\//.exec(type || '') || [])[1] || (/video/i.test(key) ? 'video' : /image|img|picture/i.test(key) ? 'image' : /audio|sound|music/i.test(key) ? 'audio' : '');
      if (/status|cancel|response_url|webhook|callback|request|input|thumb|cover|preview|poster|watermark|avatar|logo|docs?_|stream|web$|get$/i.test(key) && !(k && ext)) return;
      hits.push({ url: v, kind: k, w: (k === kind ? 4 : k ? 0 : 1) + (/^(url|video_url|image_url|audio_url|output)$/i.test(key) ? 1 : 0) - (/thumb|cover|preview|poster|watermark|input|last_frame/i.test(key) ? 3 : 0) });
      return;
    }
    if (Array.isArray(v)) { v.forEach((x) => walk(x, key, depth + 1, type)); return; }
    if (typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (/^(input|request|metrics|logs|usage|billing)$/i.test(k)) continue; walk(x, k === 'url' ? (key === 'output' || key === 'outputs' ? 'output' : key || 'url') : k, depth + 1, v.content_type || v.mime_type || (typeof v.type === 'string' && /^(video|image|audio)$/.test(v.type) ? `${v.type}/` : '')); }
  };
  walk(json, '', 0, '');
  const best = Math.max(-9, ...hits.map((h) => h.w));
  return [...new Set(hits.filter((h) => h.w === best && best > 0).map((h) => h.url))];
}

// ===== Ghép yêu cầu theo bản mô tả của model (fal, Replicate): model mới ra vẫn dùng được =====
const resolve = (doc, s) => { let k = 0; while (s && s.$ref && k++ < 9) s = s.$ref.replace(/^#\//, '').split('/').reduce((o, p) => (o || {})[p], doc); return s || {}; };
function fieldsOf(doc, root) {
  const top = resolve(doc, root);
  const props = {};
  for (const [k, v] of Object.entries(top.properties || {})) {
    let s = resolve(doc, v);
    if (s.allOf && s.allOf.length === 1) s = { ...resolve(doc, s.allOf[0]), default: s.default };
    const any = (s.anyOf || s.oneOf || []).map((x) => resolve(doc, x)).filter((x) => x.type !== 'null');
    const list = any.flatMap((x) => x.enum || []);
    const main = any[0] || s;
    props[k] = { type: main.type || s.type || (s.enum ? 'string' : ''), enum: s.enum || (list.length ? list : undefined), min: main.minimum ?? s.minimum, max: main.maximum ?? s.maximum, format: main.format || s.format, title: s.title || k, note: String(s.description || '').slice(0, 200), def: s.default, items: main.type === 'array' };
  }
  return { props, required: top.required || [] };
}
const near = (list, want) => list.map((x) => [x, Math.abs(parseFloat(String(x).replace(/[^\d.]/g, '')) - want)]).filter((x) => Number.isFinite(x[1])).sort((a, b) => a[1] - b[1])[0];
const cast = (f, v) => (f.type === 'integer' ? Math.round(v) : f.type === 'number' ? v : String(v));
// Ảnh vào đầu cảnh, ảnh tham khảo, tỉ lệ, độ dài: mỗi model đặt tên một kiểu
const FIRST = ['image_url', 'start_image_url', 'first_frame_url', 'first_frame_image', 'first_frame', 'start_image', 'image', 'input_image', 'img_url', 'init_image', 'promptImage'];
const REFS = ['image_urls', 'reference_image_urls', 'reference_images', 'image_input', 'input_images', 'images', 'input_reference'];
function fill(schema, r) {
  const { props, required } = schema;
  const has = (k) => Object.prototype.hasOwnProperty.call(props, k);
  const out = {};
  const text = ['prompt', 'text_prompt', 'text', 'input', 'script', 'gen_text'].find(has);
  if (text) out[text] = r.prompt;
  if (r.images.length) {
    const one = FIRST.find(has);
    const many = REFS.find(has);
    if (one && !props[one].items) out[one] = r.images[0];
    else if (one) out[one] = r.images;
    else if (many) out[many] = r.images;
    else throw new Error('Model này không nhận ảnh. Chọn model có chữ "image-to-video" hoặc bỏ ảnh');
    if (one && r.images[1]) { const end = ['end_image_url', 'tail_image_url', 'last_frame_url', 'last_frame', 'end_image', 'last_image'].find(has); if (end) out[end] = r.images[1]; }
  } else {
    const need = [...FIRST, ...REFS].find((k) => required.includes(k));
    if (need) throw new Error('Model này cần một ảnh đầu vào, hãy chọn ảnh');
  }
  const ar = ['aspect_ratio', 'ratio', 'image_size', 'size', 'video_size'].find(has);
  if (ar && r.ratio) {
    const f = props[ar];
    const words = { '9:16': ['9:16', 'portrait_16_9', '720:1280', '1080x1920', '720x1280', '1024x1536', '1024x1792'], '16:9': ['16:9', 'landscape_16_9', '1280:720', '1920x1080', '1280x720', '1536x1024', '1792x1024'], '1:1': ['1:1', 'square_hd', 'square', '960:960', '1024x1024'], '4:5': ['4:5', '3:4', 'portrait_4_3', '1024x1536'] }[r.ratio] || [r.ratio];
    if (!f.enum) { if (ar !== 'image_size') out[ar] = r.ratio; } else { const hit = words.find((x) => f.enum.map(String).includes(x)); if (hit) out[ar] = hit; }
  }
  const du = ['duration', 'duration_seconds', 'seconds', 'video_length', 'length'].find(has);
  if (du && r.secs) {
    const f = props[du];
    if (f.enum) { const hit = near(f.enum, r.secs); if (hit) out[du] = hit[0]; } else if (f.type) out[du] = cast(f, Math.max(f.min ?? 1, Math.min(f.max ?? 60, r.secs)));
  }
  const more = r.extra || {};
  const odd = Object.keys(more).filter((k) => !has(k));
  if (odd.length) throw new Error(`Model này không có thông số ${odd.join(', ')}. Có: ${Object.keys(props).slice(0, 24).join(', ')}`);
  Object.assign(out, more);
  const miss = required.filter((k) => out[k] === undefined && props[k] && props[k].def === undefined);
  if (miss.length) throw new Error(`Model này cần thêm ${miss.map((k) => `${k}${props[k].enum ? ` (${props[k].enum.slice(0, 6).join(', ')})` : ''}`).join('; ')}. Điền ở ô Thông số thêm`);
  return out;
}
const plainFill = (r, img = 'image_url') => ({ prompt: r.prompt, ...(r.images[0] ? { [img]: r.images[0] } : {}), ...(r.ratio ? { aspect_ratio: r.ratio } : {}), ...(r.secs ? { duration: r.secs } : {}), ...(r.extra || {}) });

const schemas = new Map();
async function schemaOf(id, model, key, signal) {
  const k = `${id}|${model}`;
  if (schemas.has(k)) return schemas.get(k);
  let s = null;
  if (id === 'fal') {
    const doc = await call('fal.ai', `https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=${encodeURIComponent(model)}`, { signal, timeout: 30000, tries: 2 });
    const post = Object.values(doc.paths || {}).map((p) => p.post).find((p) => p && p.requestBody);
    if (post) s = fieldsOf(doc, Object.values(post.requestBody.content)[0].schema);
  } else if (id === 'replicate') {
    const m = await call('Replicate', `https://api.replicate.com/v1/models/${model.split(':')[0]}`, { headers: { Authorization: `Bearer ${key}` }, signal, timeout: 30000, tries: 2 });
    const v = m.latest_version || {};
    const doc = v.openapi_schema || {};
    if (doc.components && doc.components.schemas && doc.components.schemas.Input) s = { ...fieldsOf(doc, { $ref: '#/components/schemas/Input' }), version: v.id };
  }
  if (s && Object.keys(s.props).length) schemas.set(k, s);
  return s;
}

// Chờ tới khi xong: hỏi thưa dần, tối đa 25 phút
async function wait(ask, { signal, onProgress, limit = 25 * 60000, first = 2500 }) {
  const begun = Date.now();
  let gap = first;
  for (;;) {
    await sleep(deps.fast || gap, signal);
    const r = await ask();
    if (r.done) return r.done;
    if (r.error) throw new Error(r.error);
    onProgress(r.note || 'Đang tạo', null);
    if (Date.now() - begun > limit) throw new Error('Chờ quá lâu chưa có kết quả, xem trong trang quản lý của nền tảng');
    gap = Math.min(10000, gap * 1.25);
  }
}
const modelPath = (m, who) => { const s = String(m || '').trim().replace(/^https?:\/\/(www\.)?(fal\.ai\/models|replicate\.com|queue\.fal\.run|fal\.run|api\.higgsfield\.ai)\//i, '').replace(/\/(api|playground|examples|readme|versions)\/?$/i, '').replace(/^\/+|\/+$/g, ''); if (!/^[\w.-]+(\/[\w.:-]+)+$/.test(s) || s.includes('..')) throw new Error(`Tên model ${who} chưa đúng, ví dụ "nha/ten-model"`); return s; };
const modelId = (m) => { const s = String(m || '').trim(); if (!/^[\w.:-]{2,80}$/.test(s) || s.includes('..')) throw new Error('Tên model chưa đúng'); return s; };
const splitUri = (u) => { const m = /^data:([^;]+);base64,(.*)$/s.exec(u); return m ? { mime: m[1], data: m[2] } : null; };

const PROVIDERS = {
  google: {
    name: 'Google', keyName: 'geminiKey',
    async run(r, { key, signal, onProgress, dir }) {
      const head = { 'x-goog-api-key': key };
      const base = 'https://generativelanguage.googleapis.com/v1beta';
      if (r.kind === 'image') {
        const parts = [{ text: r.prompt }, ...r.images.map((u) => { const x = splitUri(u); return { inlineData: { mimeType: x.mime, data: x.data } }; })];
        const res = await call('Google', `${base}/models/${modelId(r.model)}:generateContent`, { method: 'POST', headers: head, signal, timeout: 300000, body: { contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], ...(r.ratio ? { imageConfig: { aspectRatio: r.ratio } } : {}), ...(r.extra || {}) } } });
        const got = ((res.candidates || [])[0] || {}).content || {};
        const files = (got.parts || []).filter((p) => p.inlineData && p.inlineData.data).map((p) => saveBytes(Buffer.from(p.inlineData.data, 'base64'), dir, r.name, p.inlineData.mimeType));
        if (!files.length) throw new Error(`Google không trả về ảnh${(res.promptFeedback || {}).blockReason ? ', mô tả bị chặn' : ''}. Đổi mô tả hoặc model`);
        return files;
      }
      const input = [...r.images.slice(0, 2).map((u) => { const x = splitUri(u); return { type: 'image', data: x.data, mime_type: x.mime }; }), { type: 'text', text: `${r.images.length ? '<FIRST_FRAME> ' : ''}${r.prompt}${r.secs ? ` Duration: about ${r.secs} seconds.` : ''}` }];
      const res = await call('Google', `${base}/interactions`, { method: 'POST', headers: head, signal, timeout: 900000, body: { model: modelId(r.model), input, response_format: { type: 'video', delivery: 'uri', aspect_ratio: r.ratio === '16:9' ? '16:9' : '9:16', ...(r.extra || {}) } } });
      const items = [];
      (function walk(v, d) { if (!v || d > 7) return; if (Array.isArray(v)) v.forEach((x) => walk(x, d + 1)); else if (typeof v === 'object') { if (v.type === 'video' && (v.data || v.uri)) items.push(v); else Object.values(v).forEach((x) => walk(x, d + 1)); } }(res.steps || res.outputs || res.output, 0));
      const v = items[items.length - 1];
      if (!v) throw new Error(res.status === 'failed' || res.error ? `Google: ${pickMsg(res) || 'không tạo được video'}` : 'Google không trả về video, có thể mô tả bị chặn. Đổi mô tả rồi thử lại');
      if (v.data) return [saveBytes(Buffer.from(v.data, 'base64'), dir, r.name, v.mime_type)];
      const id = (/files\/([\w-]+)/.exec(v.uri) || [])[1];
      if (!id) return [await grab('Google', v.uri, dir, r.name, { headers: /googleapis\.com/.test(new URL(v.uri).hostname) ? head : {}, signal })];
      await wait(async () => { const f = await call('Google', `${base}/files/${id}`, { headers: head, signal, tries: 4 }); return f.state === 'ACTIVE' ? { done: true } : f.state === 'FAILED' ? { error: 'Google không tạo được video' } : { note: 'Đang xử lý' }; }, { signal, onProgress });
      return [await grab('Google', `${base}/files/${id}:download?alt=media`, dir, r.name, { headers: head, signal, onValue: (x) => onProgress('Đang tải về', x) })];
    },
    test: async (key) => { await call('Google', 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { headers: { 'x-goog-api-key': key }, timeout: 20000 }); return 'Key dùng được'; }
  },
  fal: {
    name: 'fal.ai', keyName: 'fal',
    async run(r, { key, signal, onProgress, dir }) {
      const model = modelPath(r.model, 'fal.ai');
      const head = { Authorization: `Key ${key}` };
      const s = await schemaOf('fal', model, key, signal).catch((e) => { if (e.status === 404) throw e; return null; });
      const body = s ? fill(s, r) : plainFill(r);
      const q = await call('fal.ai', `https://queue.fal.run/${model}`, { method: 'POST', headers: head, body, signal });
      const own = (u) => { if (!/^https:\/\/([\w-]+\.)*fal\.(run|ai)\//.test(String(u))) throw new Error('fal.ai trả về địa chỉ lạ'); return u; };
      const short = model.split('/').slice(0, 2).join('/');
      const [st, re, ca] = [q.status_url || `https://queue.fal.run/${short}/requests/${q.request_id}/status`, q.response_url || `https://queue.fal.run/${short}/requests/${q.request_id}`, q.cancel_url || `https://queue.fal.run/${short}/requests/${q.request_id}/cancel`].map(own);
      r.onCancel = () => call('fal.ai', ca, { method: 'PUT', headers: head, timeout: 8000 }).catch(() => {});
      await wait(async () => {
        const x = await call('fal.ai', st, { headers: head, signal, tries: 4 });
        if (x.status === 'COMPLETED') return x.error ? { error: `fal.ai: ${String(x.error).slice(0, 200)}` } : { done: true };
        return { note: x.status === 'IN_QUEUE' ? `Đang xếp hàng${x.queue_position ? ` (${x.queue_position})` : ''}` : 'Đang tạo' };
      }, { signal, onProgress });
      const out = await call('fal.ai', re, { headers: head, signal, tries: 3 });
      return pull('fal.ai', out, r, { dir, signal, onProgress });
    },
    test: async (key) => { try { await call('fal.ai', 'https://queue.fal.run/fal-ai/flux/requests/00000000-0000-0000-0000-000000000000/status', { headers: { Authorization: `Key ${key}` }, timeout: 20000 }); } catch (e) { if (e.status === 401 || e.status === 403 || !e.status) throw e; } return 'Key dùng được'; }
  },
  replicate: {
    name: 'Replicate', keyName: 'replicate',
    async run(r, { key, signal, onProgress, dir }) {
      const model = modelPath(r.model, 'Replicate');
      const head = { Authorization: `Bearer ${key}` };
      const s = await schemaOf('replicate', model, key, signal).catch((e) => { if ([401, 403, 404].includes(e.status)) throw e; return null; });
      const input = s ? fill(s, r) : plainFill(r, 'image');
      const [name, ver] = model.split(':');
      let q;
      try {
        if (ver) throw Object.assign(new Error('phiên bản'), { status: 404 });
        q = await call('Replicate', `https://api.replicate.com/v1/models/${name}/predictions`, { method: 'POST', headers: head, body: { input }, signal });
      } catch (e) {
        if (e.status !== 404 || !(ver || (s && s.version))) throw e;
        q = await call('Replicate', 'https://api.replicate.com/v1/predictions', { method: 'POST', headers: head, body: { version: ver || s.version, input }, signal });
      }
      if (!/^\w+$/.test(q.id || '')) throw new Error('Replicate trả về dữ liệu lạ');
      const at = `https://api.replicate.com/v1/predictions/${q.id}`;
      r.onCancel = () => call('Replicate', `${at}/cancel`, { method: 'POST', headers: head, timeout: 8000 }).catch(() => {});
      const done = q.status === 'succeeded' ? q : await wait(async () => {
        const x = await call('Replicate', at, { headers: head, signal, tries: 4 });
        if (x.status === 'succeeded') return { done: x };
        if (x.status === 'failed' || x.status === 'canceled' || x.status === 'aborted') return { error: `Replicate: ${String(x.error || 'không tạo được').slice(0, 200)}` };
        return { note: x.status === 'starting' ? 'Đang khởi động model' : 'Đang tạo' };
      }, { signal, onProgress });
      return pull('Replicate', { output: done.output }, r, { dir, signal, onProgress, headers: (u) => (/(^|\.)replicate\.(delivery|com)$/.test(new URL(u).hostname) ? head : {}) });
    },
    test: async (key) => { const a = await call('Replicate', 'https://api.replicate.com/v1/account', { headers: { Authorization: `Bearer ${key}` }, timeout: 20000 }); return `Key dùng được${a.username ? ` (${a.username})` : ''}`; }
  },
  kling: {
    name: 'Kling', keyName: 'kling',
    async run(r, { key, signal, onProgress, dir }) {
      const base = 'https://api-singapore.klingai.com';
      const head = { Authorization: `Bearer ${key}` };
      const m = modelId(r.model);
      const imgs = r.images.map((u) => splitUri(u).data);
      const ratio = ['21:9', '16:9', '9:16', '1:1', '4:3', '3:4'].includes(r.ratio) ? r.ratio : r.ratio === '4:5' ? '3:4' : '9:16';
      const secs = Math.round(num(r.secs, 3, 30, 5));
      const [way, body] = r.kind === 'image'
        ? [`image-generation/${m}`, { contents: [{ type: 'prompt', text: r.prompt }, ...imgs.map((url) => ({ type: 'refer_image', url }))], settings: { aspect_ratio: ratio, ...(r.extra || {}) } }]
        : imgs.length
          ? [`image-to-video/${m}`, { contents: [{ type: 'prompt', text: r.prompt }, { type: 'first_frame', url: imgs[0] }, ...(imgs[1] ? [{ type: 'last_frame', url: imgs[1] }] : [])], settings: { duration: secs, ...(r.extra || {}) } }]
          : [`text-to-video/${m}`, { prompt: r.prompt, settings: { duration: secs, aspect_ratio: ratio, ...(r.extra || {}) } }];
      const ok = (x) => { if (x.code) throw new Error(`Kling: ${x.message || `lỗi ${x.code}`}`); return x.data; };
      const d = ok(await call('Kling', `${base}/${way}`, { method: 'POST', headers: head, body, signal }));
      const done = await wait(async () => {
        const list = ok(await call('Kling', `${base}/tasks?task_ids=${encodeURIComponent(d.id)}`, { headers: head, signal, tries: 4 }));
        const x = (Array.isArray(list) ? list : [list])[0] || {};
        if (x.status === 'succeeded') return { done: x };
        if (x.status === 'failed') return { error: `Kling: ${x.message || 'không tạo được'}` };
        return { note: x.status === 'submitted' ? 'Đang xếp hàng' : 'Đang tạo' };
      }, { signal, onProgress });
      return pull('Kling', { outputs: (done.outputs || []).map((x) => ({ type: x.type, url: x.url })) }, r, { dir, signal, onProgress });
    },
    test: async (key) => { const x = await call('Kling', 'https://api-singapore.klingai.com/tasks?task_ids=0', { headers: { Authorization: `Bearer ${key}` }, timeout: 20000 }).catch((e) => { if (e.status === 401 || e.status === 403 || !e.status) throw e; return {}; }); if (x.code >= 1000 && x.code < 1100) throw new Error('Kling: key không đúng'); return 'Key dùng được'; }
  },
  runway: {
    name: 'Runway', keyName: 'runway',
    async run(r, { key, signal, onProgress, dir }) {
      const base = 'https://api.dev.runwayml.com/v1';
      const head = { Authorization: `Bearer ${key}`, 'X-Runway-Version': '2024-11-06' };
      const tall = r.ratio !== '16:9';
      const ratio = r.kind === 'image' ? ({ '16:9': '1920:1080', '1:1': '1080:1080', '4:5': '1080:1440' }[r.ratio] || '1080:1920') : r.ratio === '1:1' ? '960:960' : tall ? '720:1280' : '1280:720';
      const body = r.kind === 'image'
        ? { model: modelId(r.model), promptText: r.prompt, ratio, ...(r.images.length ? { referenceImages: r.images.slice(0, 3).map((uri, i) => ({ uri, tag: `anh${i + 1}` })) } : {}), ...(r.extra || {}) }
        : { model: modelId(r.model), promptText: r.prompt, ratio, duration: Math.round(num(r.secs, 2, 15, 5)), ...(r.images.length ? { promptImage: r.images.length > 1 ? [{ uri: r.images[0], position: 'first' }, { uri: r.images[1], position: 'last' }] : r.images[0] } : {}), ...(r.extra || {}) };
      const q = await call('Runway', `${base}/${r.kind === 'image' ? 'text_to_image' : r.images.length ? 'image_to_video' : 'text_to_video'}`, { method: 'POST', headers: head, body, signal });
      if (!/^[\w-]+$/.test(q.id || '')) throw new Error('Runway trả về dữ liệu lạ');
      r.onCancel = () => call('Runway', `${base}/tasks/${q.id}`, { method: 'DELETE', headers: head, timeout: 8000, raw: true }).catch(() => {});
      const done = await wait(async () => {
        const x = await call('Runway', `${base}/tasks/${q.id}`, { headers: head, signal, tries: 4 });
        if (x.status === 'SUCCEEDED') return { done: x };
        if (x.status === 'FAILED' || x.status === 'CANCELLED') return { error: `Runway: ${x.failure || 'không tạo được'}` };
        return { note: x.status === 'RUNNING' ? 'Đang tạo' : 'Đang xếp hàng' };
      }, { signal, onProgress, first: 5000 });
      return pull('Runway', { output: done.output }, r, { dir, signal, onProgress });
    },
    test: async (key) => { const o = await call('Runway', 'https://api.dev.runwayml.com/v1/organization', { headers: { Authorization: `Bearer ${key}`, 'X-Runway-Version': '2024-11-06' }, timeout: 20000 }); return `Key dùng được${o.creditBalance !== undefined ? `, còn ${o.creditBalance} credit` : ''}`; }
  },
  seedance: {
    name: 'Seedance (BytePlus)', keyName: 'seedance',
    async run(r, { key, signal, onProgress, dir }) {
      const base = 'https://ark.ap-southeast.bytepluses.com/api/v3';
      const head = { Authorization: `Bearer ${key}` };
      if (r.kind === 'image') {
        const x = await call('BytePlus', `${base}/images/generations`, { method: 'POST', headers: head, signal, timeout: 300000, body: { model: modelId(r.model), prompt: r.prompt, response_format: 'url', watermark: false, ...(r.images.length ? { image: r.images.length > 1 ? r.images : r.images[0] } : {}), ...(r.extra || {}) } });
        return pull('BytePlus', { output: (x.data || []).map((y) => y.url || (y.b64_json ? `data:image/png;base64,${y.b64_json}` : null)) }, r, { dir, signal, onProgress });
      }
      const content = [{ type: 'text', text: r.prompt }, ...(r.images[0] ? [{ type: 'image_url', image_url: { url: r.images[0] }, role: 'first_frame' }] : []), ...(r.images[1] ? [{ type: 'image_url', image_url: { url: r.images[1] }, role: 'last_frame' }] : [])];
      const q = await call('BytePlus', `${base}/contents/generations/tasks`, { method: 'POST', headers: head, signal, body: { model: modelId(r.model), content, ratio: r.images.length ? 'adaptive' : ({ '4:5': '3:4' }[r.ratio] || r.ratio || '9:16'), duration: Math.round(num(r.secs, 2, 15, 5)), watermark: false, ...(r.extra || {}) } });
      if (!/^[\w-]+$/.test(q.id || '')) throw new Error('BytePlus trả về dữ liệu lạ');
      r.onCancel = () => call('BytePlus', `${base}/contents/generations/tasks/${q.id}`, { method: 'DELETE', headers: head, timeout: 8000 }).catch(() => {});
      const done = await wait(async () => {
        const x = await call('BytePlus', `${base}/contents/generations/tasks/${q.id}`, { headers: head, signal, tries: 4 });
        if (x.status === 'succeeded') return { done: x };
        if (['failed', 'expired', 'cancelled'].includes(x.status)) return { error: `BytePlus: ${pickMsg(x) || 'không tạo được'}` };
        return { note: x.status === 'queued' ? 'Đang xếp hàng' : 'Đang tạo' };
      }, { signal, onProgress, first: 5000 });
      return pull('BytePlus', { video_url: (done.content || {}).video_url }, r, { dir, signal, onProgress });
    },
    test: async (key) => { await call('BytePlus', 'https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks?page_num=1&page_size=1', { headers: { Authorization: `Bearer ${key}` }, timeout: 20000 }); return 'Key dùng được'; }
  },
  higgsfield: {
    name: 'Higgsfield', keyName: 'higgsfield',
    async run(r, { key, signal, onProgress, dir }) {
      if (!/^[^:\s]+:[^:\s]+$/.test(key)) throw new Error('Key Higgsfield gồm hai phần, dán theo dạng ID:SECRET');
      const head = { Authorization: `Key ${key}` };
      const q = await call('Higgsfield', `https://api.higgsfield.ai/${modelPath(r.model, 'Higgsfield')}`, { method: 'POST', headers: { ...head, 'Idempotency-Key': `framelab-${Date.now()}-${Math.random().toString(36).slice(2)}` }, body: plainFill(r), signal });
      if (!/^[\w-]+$/.test(q.request_id || '')) throw new Error('Higgsfield trả về dữ liệu lạ');
      const at = `https://api.higgsfield.ai/requests/${q.request_id}`;
      r.onCancel = () => call('Higgsfield', `${at}/cancel`, { method: 'POST', headers: head, timeout: 8000 }).catch(() => {});
      const done = await wait(async () => {
        const x = await call('Higgsfield', `${at}/status`, { headers: head, signal, tries: 4 });
        if (x.status === 'completed') return { done: x };
        if (x.status === 'nsfw') return { error: 'Higgsfield chặn nội dung này, đổi mô tả' };
        if (x.status === 'failed' || x.status === 'canceled') return { error: `Higgsfield: ${pickMsg(x) || 'không tạo được'}` };
        return { note: x.status === 'queued' ? 'Đang xếp hàng' : 'Đang tạo' };
      }, { signal, onProgress });
      return pull('Higgsfield', { images: done.images, video: done.video, videos: done.videos, audio: done.audio, output: done.output }, r, { dir, signal, onProgress });
    },
    test: async (key) => { if (!/^[^:\s]+:[^:\s]+$/.test(key)) throw new Error('Dán theo dạng ID:SECRET'); try { await call('Higgsfield', 'https://api.higgsfield.ai/requests/00000000-0000-0000-0000-000000000000/status', { headers: { Authorization: `Key ${key}` }, timeout: 20000 }); } catch (e) { if (e.status === 401 || e.status === 403 || !e.status) throw e; } return 'Key dùng được'; }
  },
  elevenlabs: {
    name: 'ElevenLabs', keyName: 'elevenlabs',
    async run(r, { key, signal, dir }) {
      const base = 'https://api.elevenlabs.io/v1';
      const head = { 'xi-api-key': key };
      const [way, body] = r.mode === 'sfx' ? ['sound-generation', { text: r.prompt, ...(r.secs ? { duration_seconds: num(r.secs, 0.5, 30, 5) } : {}), ...(r.extra || {}) }]
        : r.mode === 'music' ? ['music', { prompt: r.prompt, music_length_ms: Math.round(num(r.secs, 3, 300, 30) * 1000), ...(r.extra || {}) }]
          : [`text-to-speech/${modelId(r.voice)}`, { text: r.prompt, model_id: modelId(r.model || 'eleven_v3'), ...(r.extra || {}) }];
      const res = await call('ElevenLabs', `${base}/${way}?output_format=mp3_44100_128`, { method: 'POST', headers: head, body, signal, timeout: 300000, raw: true });
      return [saveBytes(Buffer.from(await res.arrayBuffer()), dir, r.name, res.headers.get('content-type') || 'audio/mpeg')];
    },
    test: async (key) => { const v = await PROVIDERS.elevenlabs.voices(key); return `Key dùng được, ${v.length} giọng`; },
    voices: async (key) => ((await call('ElevenLabs', 'https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': key }, timeout: 20000 })).voices || []).map((v) => ({ id: v.voice_id, name: [v.name, (v.labels || {}).language, (v.labels || {}).gender].filter(Boolean).join(', ') }))
  },
  heygen: {
    name: 'HeyGen', keyName: 'heygen',
    async run(r, { key, signal, onProgress, dir }) {
      const base = 'https://api.heygen.com/v3';
      const head = { 'X-Api-Key': key };
      const talk = r.mode === 'avatar';
      if (talk && !r.voice) throw new Error('Dán mã nhân vật (avatar_id) lấy trong HeyGen');
      const ratio = ['16:9', '9:16', '1:1', '4:5'].includes(r.ratio) ? r.ratio : '9:16';
      const q = await call('HeyGen', talk ? `${base}/videos` : `${base}/models/videos`, { method: 'POST', headers: head, signal, body: talk ? { type: 'avatar', avatar_id: String(r.voice).trim(), script: r.prompt, aspect_ratio: ratio, resolution: '1080p', ...(r.extra || {}) } : { model: modelId(r.model || 'heygen-video-1'), mode: 'text_to_video', prompt: r.prompt, duration: Math.round(num(r.secs, 3, 15, 5)), aspect_ratio: ratio, ...(r.extra || {}) } });
      const id = (q.data || {}).video_id;
      if (!/^[\w-]+$/.test(id || '')) throw new Error('HeyGen trả về dữ liệu lạ');
      const done = await wait(async () => {
        const x = (await call('HeyGen', `${base}/${talk ? 'videos' : 'models/videos'}/${id}`, { headers: head, signal, tries: 4 })).data || {};
        if (x.status === 'completed') return { done: x };
        if (x.status === 'failed' || x.status === 'cancelled') return { error: `HeyGen: ${x.failure_message || 'không tạo được'}` };
        return { note: x.status === 'waiting' || x.status === 'pending' ? 'Đang xếp hàng' : 'Đang tạo' };
      }, { signal, onProgress, first: 5000 });
      return pull('HeyGen', { video_url: done.video_url }, r, { dir, signal, onProgress });
    },
    test: async (key) => { await call('HeyGen', 'https://api.heygen.com/v3/users/me', { headers: { 'X-Api-Key': key }, timeout: 20000 }); return 'Key dùng được'; }
  }
};
async function pull(who, json, r, { dir, signal, onProgress, headers = () => ({}) }) {
  const urls = findMedia(json, r.kind).slice(0, 8);
  if (!urls.length) throw new Error(`${who} báo xong nhưng không có tệp nào, xem lại model và mô tả`);
  const files = [];
  for (const [i, u] of urls.entries()) files.push(await grab(who, u, dir, r.name, { headers: headers(u), signal, onValue: (x) => onProgress('Đang tải về', (i + x) / urls.length) }));
  return files;
}

// ===== Nền tảng tự thêm: dán lệnh cURL trong tài liệu, app tự hiểu =====
function parseCurl(text) {
  const src = String(text || '').replace(/\\\r?\n/g, ' ').replace(/\^\r?\n/g, ' ').replace(/`\r?\n/g, ' ').trim();
  if (!/^\s*curl(\.exe)?\s/i.test(src)) throw new Error('Dán nguyên lệnh bắt đầu bằng chữ curl');
  const tk = [];
  let cur = '';
  let on = false;
  let q = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === q) { q = ''; continue; }
      if (c === '\\' && q === '"' && /["\\$`]/.test(src[i + 1] || '')) { cur += src[++i]; continue; }
      cur += c;
    } else if (c === "'" || c === '"') { q = c; on = true; } else if (c === '\\' && src[i + 1]) { cur += src[++i]; on = true; } else if (/\s/.test(c)) { if (on || cur) tk.push(cur); cur = ''; on = false; } else cur += c;
  }
  if (q) throw new Error('Lệnh bị thiếu dấu nháy, chép lại cho đủ');
  if (on || cur) tk.push(cur);
  const o = { url: '', method: '', headers: {}, body: '' };
  for (let i = 1; i < tk.length; i++) {
    const t = tk[i];
    const eq = /^(--[\w-]+)=([\s\S]*)$/.exec(t);
    const flag = eq ? eq[1] : t;
    const val = () => (eq ? eq[2] : tk[++i] || '');
    if (flag === '-X' || flag === '--request') o.method = val().toUpperCase();
    else if (/^-X\w+/.test(t)) o.method = t.slice(2).toUpperCase();
    else if (flag === '-H' || flag === '--header') { const h = val(); const k = h.indexOf(':'); if (k > 0) o.headers[h.slice(0, k).trim()] = h.slice(k + 1).trim(); } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--json'].includes(flag)) { o.body += val(); if (flag === '--json') o.headers['Content-Type'] = 'application/json'; } else if (flag === '--url') o.url = val();
    else if (flag === '-F' || flag === '--form') throw new Error('Nền tảng này gửi tệp dạng form, app chưa hỗ trợ. Tìm ví dụ gửi JSON');
    else if (['-o', '--output', '-u', '--user', '--max-time', '-m', '-A', '--user-agent'].includes(flag)) val();
    else if (/^https?:\/\//i.test(t)) o.url = t;
  }
  if (!/^https?:\/\//i.test(o.url)) throw new Error('Không thấy địa chỉ trong lệnh');
  o.method = o.method || (o.body ? 'POST' : 'GET');
  return o;
}
const SLOT = /^(prompt|prompttext|text_prompt|text|input_text|description|promptText)$/i;
const IMG = /^(image|image_url|imageurl|img|img_url|input_image|first_frame|first_frame_image|first_frame_url|start_image|start_image_url|init_image|promptimage|image_urls|images|reference_images|refer_image)$/i;
// Đổi lệnh mẫu thành khuôn: chỗ key, mô tả, ảnh, tỉ lệ, độ dài thành ô trống để app điền
function recipe(text) {
  const c = parseCurl(text);
  const headers = {};
  let keyAt = '';
  for (const [k, v] of Object.entries(c.headers)) {
    if (/^(content-length|host|cookie|accept-encoding)$/i.test(k)) continue;
    if (/authorization|key|token|secret/i.test(k) && !/idempotency/i.test(k)) {
      const m = /^(Bearer|Key|Token|Basic)\s+/i.exec(v);
      headers[k] = `${m ? m[0] : ''}{{key}}`; keyAt = k;
    } else headers[k] = v;
  }
  let body = null;
  if (c.body) {
    try { body = JSON.parse(c.body); } catch (_) { throw new Error('Phần dữ liệu trong lệnh không phải JSON đúng. Chép lại từ tài liệu'); }
  }
  const found = { prompt: false, image: false };
  const walk = (v, key, parent) => {
    if (Array.isArray(v)) return v.length && v.every((x) => typeof x === 'string') && IMG.test(key) ? (found.image = true, ['{{image}}']) : v.map((x) => walk(x, key, parent));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k, v)]));
    if (typeof v === 'string') {
      if (SLOT.test(key) && !found.prompt) { found.prompt = true; return '{{prompt}}'; }
      if (IMG.test(key) || (key === 'url' && parent && /image/i.test(JSON.stringify(parent.type || '')))) { found.image = true; return '{{image}}'; }
      if (/^(aspect_ratio|ratio|aspectratio)$/i.test(key) && /^\d+:\d+$/.test(v) && v.length < 6) return '{{ratio}}';
    }
    if (/^(duration|seconds|duration_seconds)$/i.test(key) && /^\d+(\.\d+)?$/.test(String(v))) return typeof v === 'number' ? '{{secs}}' : '{{secs:text}}';
    return v;
  };
  if (body) body = walk(body, '', null);
  if (!found.prompt) throw new Error('Không thấy chỗ điền mô tả (prompt) trong lệnh. Tìm ví dụ tạo ảnh hoặc tạo video');
  if (/\{\{key\}\}/.test(c.url) === false && !keyAt) { const u = new URL(c.url); for (const k of [...u.searchParams.keys()]) if (/key|token/i.test(k)) { u.searchParams.set(k, '{{key}}'); keyAt = k; } c.url = decodeURI(u.href).replace(/%7B%7Bkey%7D%7D/gi, '{{key}}'); }
  return { url: c.url, method: c.method, headers, body, poll: '', needsImage: found.image, hasKey: Boolean(keyAt) };
}
const DONE = /^(completed?|succeeded|success|finished|done|ready|complete)$/i;
const BAD = /^(failed|failure|error|canceled|cancelled|rejected|expired|nsfw|aborted)$/i;
const get = (o, names, depth = 0) => { if (!o || typeof o !== 'object' || depth > 3) return undefined; for (const n of names) if (o[n] !== undefined && o[n] !== null && typeof o[n] !== 'object') return o[n]; for (const v of Object.values(o)) { if (v && typeof v === 'object') { const x = get(Array.isArray(v) ? v[0] : v, names, depth + 1); if (x !== undefined) return x; } } return undefined; };
async function runCustom(c, r, { key, signal, onProgress, dir }) {
  const who = String(c.name || 'Nền tảng').slice(0, 40);
  if (/\{\{key\}\}/.test(JSON.stringify([c.url, c.headers])) && !key) throw new Error(`Chưa có key ${who}`);
  const put = (v) => {
    if (typeof v === 'string') {
      if (v === '{{secs}}') return Math.round(num(r.secs, 1, 60, 5));
      if (v === '{{secs:text}}') return String(Math.round(num(r.secs, 1, 60, 5)));
      return v.replace('{{prompt}}', () => r.prompt).replace('{{image}}', () => r.images[0] || '').replace('{{ratio}}', r.ratio || '9:16').replace('{{key}}', () => key);
    }
    if (Array.isArray(v)) return v.map(put);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => !(x === '{{image}}' && !r.images[0]) && !(Array.isArray(x) && x[0] === '{{image}}' && !r.images[0])).map(([k, x]) => [k, put(x)]));
    return v;
  };
  const headers = Object.fromEntries(Object.entries(c.headers || {}).map(([k, v]) => [k, String(v).replace('{{key}}', () => key)]));
  const url = String(c.url).replace('{{key}}', () => encodeURIComponent(key || ''));
  const host = new URL(url).hostname;
  const root = host.split('.').slice(-2).join('.');
  const mine = (u) => { try { const h = new URL(u).hostname; return h === host || h.endsWith(`.${root}`) || h === root; } catch (_) { return false; } };
  const res = await call(who, url, { method: c.method || 'POST', headers, body: c.body ? { ...put(c.body), ...(r.extra || {}) } : undefined, signal, timeout: 600000, raw: true });
  const type = res.headers.get('content-type') || '';
  if (/^(image|video|audio)\/|octet-stream/.test(type)) return [saveBytes(Buffer.from(await res.arrayBuffer()), dir, r.name, type)];
  let x;
  try { x = JSON.parse(await res.text()); } catch (_) { throw new Error(`${who} trả về dữ liệu lạ`); }
  const state = (j) => String(get(j, ['status', 'state', 'task_status']) || '');
  const b64 = get(x, ['b64_json', 'image_base64', 'base64', 'audio_base64']);
  if (b64) return [saveBytes(Buffer.from(String(b64).replace(/^data:[^,]+,/, ''), 'base64'), dir, r.name)];
  if (findMedia(x, r.kind).length && !/queue|pending|process|submit|start/i.test(state(x))) return pull(who, x, r, { dir, signal, onProgress });
  if (BAD.test(state(x))) throw new Error(`${who}: ${pickMsg(x) || 'không tạo được'}`);
  const id = get(x, ['request_id', 'task_id', 'taskId', 'id', 'generation_id', 'job_id', 'prediction_id', 'video_id', 'name']);
  const links = [];
  (function walk(v, k, d) { if (d > 4 || !v) return; if (typeof v === 'string') { if (/^https:\/\//.test(v) && /^(status_url|polling_url|poll_url|get|self|task_url|response_url|result_url)$/i.test(k)) links.push([k, v]); } else if (typeof v === 'object') Object.entries(v).forEach(([a, b]) => walk(b, a, d + 1)); }(x, '', 0));
  const statusUrl = (links.find(([k]) => /status|poll|get|task|self/i.test(k)) || links[0] || [])[1] || (c.poll && id ? String(c.poll).replace(/\{\{?id\}?\}/g, encodeURIComponent(id)).replace('{{key}}', () => encodeURIComponent(key || '')) : id ? `${url.split('?')[0].replace(/\/+$/, '')}/${encodeURIComponent(id)}` : '');
  const resultUrl = (links.find(([k]) => /response|result/i.test(k)) || [])[1];
  if (!statusUrl) throw new Error(`${who} chưa trả về tệp và không có địa chỉ để hỏi lại. Điền ô "Địa chỉ hỏi kết quả" theo tài liệu`);
  // Key chỉ gửi tới đúng tên miền đã khai báo
  const ask = (u) => call(who, u, { headers: mine(u) ? Object.fromEntries(Object.entries(headers).filter(([k]) => !/^content-type$/i.test(k))) : {}, signal, tries: 4 });
  const done = await wait(async () => {
    const y = await ask(statusUrl);
    const s = state(y);
    if (BAD.test(s)) return { error: `${who}: ${pickMsg(y) || 'không tạo được'}` };
    if (findMedia(y, r.kind).length && !/queue|pending|process|running|submit|start/i.test(s)) return { done: y };
    if (DONE.test(s)) return { done: resultUrl && resultUrl !== statusUrl ? await ask(resultUrl) : y };
    return { note: /queue|pending|submit/i.test(s) ? 'Đang xếp hàng' : 'Đang tạo' };
  }, { signal, onProgress });
  return pull(who, done, r, { dir, signal, onProgress });
}

// ===== Cửa chung =====
const jobs = new Map();
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
function uri(file) {
  const mime = MIME[path.extname(String(file)).toLowerCase()];
  if (!mime) throw new Error('Ảnh gửi đi phải là PNG, JPG hoặc WebP');
  const st = fs.statSync(file, { throwIfNoEntry: false });
  if (!st) throw new Error('Không tìm thấy ảnh đã chọn');
  if (st.size > 20e6) throw new Error('Ảnh nặng quá 20 MB, chọn ảnh nhẹ hơn');
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}
// Có nền tảng nhắc lại key trong câu báo lỗi: che đi trước khi hiện ra
const hide = (err, secret) => { for (const k of [secret, ...secret.split(':')]) if (k.length > 5 && err.message.includes(k)) err.message = err.message.split(k).join('***'); return err; };
const kept = (key, fn) => { const secret = String(key || '').trim(); return fn(secret).catch((err) => { throw hide(err, secret); }); };
async function run(p, { key = '', custom = null, dir, onProgress = () => {} }) {
  const prov = custom ? null : PROVIDERS[p.provider];
  if (!prov && !custom) throw new Error('Không có nền tảng này');
  const who = custom ? custom.name : prov.name;
  const secret = String(key || '').trim();
  if (!secret && (!custom || custom.hasKey)) throw new Error(`Chưa có key ${who}`);
  if (/[^\x21-\x7e]/.test(secret)) throw new Error(`Key ${who} có dấu cách hoặc ký tự lạ, chép lại`);
  const prompt = String(p.prompt || '').trim();
  if (!prompt) throw new Error('Ghi mô tả trước đã');
  let extra = p.extra;
  if (typeof extra === 'string') { extra = extra.trim(); if (extra) { try { extra = JSON.parse(extra); } catch (_) { throw new Error('Thông số thêm phải là JSON, ví dụ {"seed": 7}'); } } else extra = null; }
  if (extra && (typeof extra !== 'object' || Array.isArray(extra))) throw new Error('Thông số thêm phải là JSON, ví dụ {"seed": 7}');
  const r = { kind: ['image', 'video', 'audio'].includes(p.kind) ? p.kind : 'video', model: String(p.model || '').trim(), prompt, images: (p.images || []).filter(Boolean).slice(0, 6).map(uri), ratio: /^\d+:\d+$/.test(p.ratio || '') ? p.ratio : '', secs: p.secs ? num(p.secs, 0.5, 300, 5) : 0, extra, mode: p.mode || '', voice: p.voice || '', name: p.name || prompt.split(/\s+/).slice(0, 5).join(' ') };
  const token = String(p.token || `t${Date.now()}`);
  const stop = new AbortController();
  jobs.set(token, { stop, r });
  try {
    onProgress('Đang gửi yêu cầu', null);
    const kit = { key: secret, signal: stop.signal, onProgress, dir };
    const files = custom ? await runCustom(custom, r, kit) : await prov.run(r, kit);
    return { ok: true, files };
  } catch (err) {
    throw hide(err, secret);
  } finally { jobs.delete(token); }
}
// ===== Khớp môi: gửi video và giọng mới lên nền tảng, nhận video miệng khớp lời =====
async function sendFile(id, file, type, { key, signal }) {
  const bytes = fs.readFileSync(file);
  const name = `framelab${path.extname(file)}`;
  if (id === 'fal') {
    const q = await call('fal.ai', 'https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3', { method: 'POST', headers: { Authorization: `Key ${key}` }, body: { content_type: type, file_name: name }, signal });
    for (const u of [q.upload_url, q.file_url]) if (!/^https:\/\//.test(String(u))) throw new Error('fal.ai không nhận tệp, thử lại sau');
    // Địa chỉ tải lên đã ký sẵn, không gửi kèm key
    await call('fal.ai', q.upload_url, { method: 'PUT', headers: { 'Content-Type': type }, body: bytes, signal, timeout: 900000, raw: true });
    return q.file_url;
  }
  const mark = `----framelab${Date.now()}`;
  const body = Buffer.concat([Buffer.from(`--${mark}\r\nContent-Disposition: form-data; name="content"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`), bytes, Buffer.from(`\r\n--${mark}--\r\n`)]);
  const r = await call('Replicate', 'https://api.replicate.com/v1/files', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': `multipart/form-data; boundary=${mark}` }, body, signal, timeout: 900000 });
  if (!r.urls || !/^https:\/\//.test(String(r.urls.get))) throw new Error('Replicate không nhận tệp, thử lại sau');
  return r.urls.get;
}
const LIPS = { fal: ['video_url', 'audio_url'], replicate: ['video', 'audio'] };
async function lipSync(p, { key = '', dir, onProgress = () => {} }) {
  const names = LIPS[p.provider];
  if (!names) throw new Error('Khớp môi dùng fal.ai hoặc Replicate');
  const who = PROVIDERS[p.provider].name;
  const secret = String(key || '').trim();
  if (!secret) throw new Error(`Chưa có key ${who}`);
  const stop = new AbortController();
  const r = { kind: 'video', model: String(p.model || '').trim(), prompt: '', images: [], ratio: '', secs: 0, name: p.name || 'Khớp môi', extra: {} };
  jobs.set(String(p.token || `m${Date.now()}`), { stop, r });
  try {
    const kit = { key: secret, signal: stop.signal, onProgress, dir };
    onProgress('Đang gửi video', null);
    r.extra[names[0]] = await sendFile(p.provider, p.video, 'video/mp4', kit);
    onProgress('Đang gửi giọng', null);
    r.extra[names[1]] = await sendFile(p.provider, p.audio, 'audio/wav', kit);
    const files = await PROVIDERS[p.provider].run(r, kit);
    const v = files.find((f) => f.kind === 'video');
    if (!v) throw new Error(`${who} không trả về video`);
    return { ok: true, filePath: v.filePath };
  } catch (err) { throw hide(err, secret); } finally { for (const [k, j] of jobs) if (j.r === r) jobs.delete(k); }
}
function cancel(token) {
  const j = token ? jobs.get(String(token)) : null;
  for (const x of j ? [j] : token ? [] : jobs.values()) { if (x.r.onCancel) x.r.onCancel(); x.stop.abort(); }
}
async function test(id, key) {
  const secret = String(key || '').trim();
  if (!PROVIDERS[id]) throw new Error('Không có nền tảng này');
  if (!secret) throw new Error('Chưa nhập key');
  if (/[^\x21-\x7e]/.test(secret)) throw new Error('Key có dấu cách hoặc ký tự lạ, chép lại');
  return { ok: true, note: await kept(secret, (k) => PROVIDERS[id].test(k)) };
}
const voices = async (id, key) => ({ ok: true, voices: await kept(key, (k) => PROVIDERS[id].voices(k)) });
const params = async (id, model, key) => { const s = await kept(key, (k) => schemaOf(id, modelPath(model, PROVIDERS[id].name), k)); return { ok: true, params: s ? Object.entries(s.props).map(([k, f]) => ({ key: k, type: f.type, enum: f.enum, min: f.min, max: f.max, def: f.def, note: f.note, need: s.required.includes(k) })) : [] }; };

module.exports = { lipSync, setup, run, cancel, test, voices, params, recipe, PROVIDERS, _test: { call, findMedia, fill, fieldsOf, parseCurl, grab, saveBytes, sniff, modelPath, schemas, runCustom, jobs } };
