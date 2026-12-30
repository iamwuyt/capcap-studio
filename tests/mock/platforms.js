// Máy chủ giả của mọi nền tảng tạo ảnh, video, giọng: trả lời đúng khuôn tài liệu của từng nơi, bật được từng kiểu lỗi
const { Readable } = require('stream');
module.exports = ({ mp4, png, mp3 }) => {
  const log = [];
  const count = {};
  const S = { mode: '', slow: 2 };
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  const file = (buf, type, extra = {}) => new Response(buf, { status: 200, headers: { 'content-type': type, 'content-length': String(buf.length), ...extra } });
  const step = (id) => { count[id] = (count[id] || 0) + 1; return count[id] > S.slow; };
  const KEYS = { 'generativelanguage.googleapis.com': (h) => h['x-goog-api-key'], 'queue.fal.run': (h) => h.Authorization, 'api.replicate.com': (h) => h.Authorization, 'api-singapore.klingai.com': (h) => h.Authorization, 'api.dev.runwayml.com': (h) => h.Authorization, 'ark.ap-southeast.bytepluses.com': (h) => h.Authorization, 'api.higgsfield.ai': (h) => h.Authorization, 'api.elevenlabs.io': (h) => h['xi-api-key'], 'api.heygen.com': (h) => h['X-Api-Key'] };
  const falDoc = { paths: { '/x': { post: { requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/In' } } } } } } }, components: { schemas: { In: { type: 'object', required: ['prompt', 'image_url'], properties: { prompt: { type: 'string' }, image_url: { type: 'string', format: 'uri' }, end_image_url: { anyOf: [{ type: 'string' }, { type: 'null' }] }, aspect_ratio: { type: 'string', enum: ['auto', '16:9', '9:16'], default: 'auto' }, duration: { type: 'string', enum: ['4', '6', '10'], default: '6' }, seed: { type: 'integer' } } } } } };
  const repDoc = { latest_version: { id: 'ver1', openapi_schema: { components: { schemas: { Input: { type: 'object', required: ['prompt'], properties: { prompt: { type: 'string' }, image: { type: 'string', format: 'uri' }, aspect_ratio: { allOf: [{ $ref: '#/components/schemas/ar' }], default: '1:1' }, duration: { type: 'integer', minimum: 3, maximum: 8 } } }, ar: { type: 'string', enum: ['1:1', '9:16', '16:9'] } } } } } };
  async function f(url, o = {}) {
    const u = new URL(url);
    const body = o.body ? (() => { try { return JSON.parse(o.body); } catch (_) { return String(o.body); } })() : null;
    const method = o.method || 'GET';
    log.push({ host: u.hostname, path: u.pathname + u.search, method, headers: { ...(o.headers || {}) }, body });
    if (o.signal && o.signal.aborted) throw new DOMException('aborted', 'AbortError');
    const cdn = /media|cdn|delivery/.test(u.hostname);
    if (S.mode === 'net') throw new TypeError('fetch failed');
    if (S.mode === 'hang') return new Promise((_, no) => o.signal.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError'))));
    if (cdn) {
      if (S.mode === 'html') return new Response('<html>Expired</html>', { status: 200, headers: { 'content-type': 'text/html' } });
      if (S.mode === 'half') return new Response(Readable.toWeb(Readable.from([mp4.subarray(0, 900)])), { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': String(mp4.length) } });
      if (S.mode === 'half1' && !count.half1) { count.half1 = 1; return new Response(Readable.toWeb(Readable.from([mp4.subarray(0, 900)])), { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': String(mp4.length) } }); }
      return /png/.test(u.pathname) ? file(png, 'image/png') : /mp3/.test(u.pathname) ? file(mp3, 'audio/mpeg') : file(mp4, /octet/.test(u.pathname) ? 'application/octet-stream' : 'video/mp4');
    }
    const said = KEYS[u.hostname] ? String(KEYS[u.hostname](o.headers || {}) || '') : '';
    if (KEYS[u.hostname] && !/GOOD/.test(said)) return json({ error: { message: `Invalid API key provided: ${said}` }, detail: 'Unauthorized' }, 401);
    if (method === 'POST' && !/cancel/.test(u.pathname)) {
      if (S.mode === 'money') return json({ detail: 'Insufficient credit balance' }, 402);
      if (S.mode === 'locked') return json({ detail: 'User is locked. Reason: Exhausted balance.' }, 403);
      if (S.mode === 'model') return json({ detail: 'Not found' }, 404);
      if (S.mode === '422') return json({ detail: [{ loc: ['body', 'duration'], msg: 'Input should be 5 or 10', type: 'enum' }] }, 422);
      if (S.mode === '429') return json({ message: 'Rate limit exceeded' }, 429);
      if (S.mode === '500') return new Response('<html>Bad gateway</html>', { status: 502, headers: { 'content-type': 'text/html' } });
    }
    if (S.mode === 'poll500' && method === 'GET' && !count.p500) { count.p500 = 1; return json({}, 503); }
    const bad = S.mode === 'fail';
    switch (u.hostname) {
      case 'generativelanguage.googleapis.com': {
        if (/generateContent/.test(u.pathname)) return S.mode === 'block' ? json({ promptFeedback: { blockReason: 'SAFETY' } }) : json({ candidates: [{ content: { parts: [{ text: 'Đây' }, { inlineData: { mimeType: 'image/png', data: png.toString('base64') } }] } }] });
        if (/interactions/.test(u.pathname)) return S.mode === 'block' ? json({ status: 'completed', steps: [] }) : json({ id: 'i1', status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'video', mime_type: 'video/mp4', uri: 'https://generativelanguage.googleapis.com/v1beta/files/abc123' }] }] });
        if (/:download/.test(u.pathname)) return file(mp4, 'video/mp4');
        if (/files\/abc123/.test(u.pathname)) return json({ name: 'files/abc123', state: bad ? 'FAILED' : step('g') ? 'ACTIVE' : 'PROCESSING' });
        return json({ models: [] });
      }
      case 'fal.ai': return u.searchParams.get('endpoint_id') === 'a/nodoc' ? json({ paths: {} }) : json(falDoc);
      case 'queue.fal.run': {
        if (method === 'PUT') return json({ status: 'CANCELLATION_REQUESTED' });
        if (method === 'POST') { const b = `https://queue.fal.run/bytedance/seedance/requests/r1`; return json({ request_id: 'r1', status_url: S.mode === 'evil' ? 'https://evil.example/status' : `${b}/status`, response_url: b, cancel_url: `${b}/cancel` }); }
        if (/00000000/.test(u.pathname)) return json({ detail: 'Request not found' }, 404);
        if (/status$/.test(u.pathname)) return step('f') ? json({ status: 'COMPLETED', ...(bad ? { error: 'Content flagged' } : {}) }) : json({ status: 'IN_QUEUE', queue_position: 3 });
        return S.mode === 'empty' ? json({ video: null }) : json({ video: { url: 'https://v3.fal.media/files/a/out_mp4', content_type: 'video/mp4', file_name: 'out.mp4' }, seed: 1 });
      }
      case 'api.replicate.com': {
        if (/account/.test(u.pathname)) return json({ username: 'thu' });
        if (/predictions/.test(u.pathname)) return method === 'POST' ? json({ id: 'p1', status: 'starting' }, 201) : json(step('r') ? (bad ? { id: 'p1', status: 'failed', error: 'NSFW' } : { id: 'p1', status: 'succeeded', output: ['https://replicate.delivery/x/out.png'] }) : { id: 'p1', status: 'processing' });
        return json(repDoc);
      }
      case 'api-singapore.klingai.com': return method === 'POST' ? json({ code: 0, data: { id: 'k1', status: 'submitted' } }) : json({ code: 0, data: [step('k') ? (bad ? { id: 'k1', status: 'failed', message: 'Risk control' } : { id: 'k1', status: 'succeeded', outputs: [{ type: 'video', url: 'https://cdn.klingai.com/bs2/out.mp4' }] }) : { id: 'k1', status: 'processing' }] });
      case 'api.dev.runwayml.com': return /organization/.test(u.pathname) ? json({ creditBalance: 250 }) : method === 'POST' ? json({ id: 'w-1' }) : json(step('w') ? (bad ? { status: 'FAILED', failure: 'SAFETY' } : { status: 'SUCCEEDED', output: ['https://cdn.runway.example/out.mp4?_jwt=a'] }) : { status: 'RUNNING' });
      case 'ark.ap-southeast.bytepluses.com': return /images/.test(u.pathname) ? json({ data: [{ url: 'https://cdn.byteplus.example/a.png' }] }) : method === 'POST' ? json({ id: 'cgt-1' }) : json(step('s') ? (bad ? { status: 'failed', error: { message: 'Sensitive' } } : { status: 'succeeded', content: { video_url: 'https://cdn.byteplus.example/octet/out' } }) : { status: 'running' });
      case 'api.higgsfield.ai': return /status/.test(u.pathname) ? (/0000/.test(u.pathname) ? json({}, 404) : json(step('h') ? (bad ? { status: 'nsfw' } : { status: 'completed', video: { url: 'https://cdn.higgsfield.example/out.mp4' } }) : { status: 'in_progress' })) : json({ request_id: 'h-1', status: 'queued' });
      case 'api.elevenlabs.io': return /voices/.test(u.pathname) ? json({ voices: [{ voice_id: 'v1', name: 'Lan', labels: { language: 'vi', gender: 'female' } }, { voice_id: 'v2', name: 'Minh', labels: {} }] }) : file(mp3, 'audio/mpeg');
      case 'api.heygen.com': return /users\/me/.test(u.pathname) ? json({ data: {} }) : method === 'POST' ? json({ data: { video_id: 'y1' } }) : json({ data: step('y') ? (bad ? { status: 'failed', failure_message: 'Bad avatar' } : { status: 'completed', video_url: 'https://cdn.heygen.example/out.mp4', thumbnail_url: 'https://cdn.heygen.example/t.png' }) : { status: 'processing' } });
      // Nền tảng tự thêm
      case 'api.nha-moi.example': {
        if (!/GOOD/.test(JSON.stringify(o.headers || {}))) return json({ message: 'bad key' }, 401);
        if (method === 'POST') return /sync/.test(u.pathname) ? json({ data: [{ url: 'https://cdn.nha-moi.example/a.png' }] }) : json({ id: 'n1', status: 'queued' });
        return json(step('n') ? (bad ? { status: 'failed', message: 'Too long' } : { status: 'completed', result: { video: { url: 'https://cdn.khac.example/out.mp4' } } }) : { status: 'processing' });
      }
      default: return json({}, 404);
    }
  }
  return { fetch: f, log, S, reset(mode = '') { log.length = 0; Object.keys(count).forEach((k) => delete count[k]); S.mode = mode; } };
};
