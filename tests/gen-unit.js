// Kiểm nền tảng tạo ảnh, video, giọng và máy chủ MCP bằng máy chủ giả: chạy đúng, sai key, hết tiền, sai model, mất mạng, tải dở, bấm dừng...
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');
const hub = require('../electron/gen-hub');
const mcp = require('../electron/mcp-client');
const list = require('../renderer/js/gen-list');
const { publicUrl } = require('../electron/page-look');
const ffmpeg = require('ffmpeg-static');

const KEY = 'GOOD-secret-0123456789';
const PAIR = 'GOODid:secret0123456789';
module.exports = async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nen tang thử '));
  const media = path.join(dir, 'ra');
  const make = (name, args) => { const f = path.join(dir, name); execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', ...args, f]); return fs.readFileSync(f); };
  const mp4 = make('m.mp4', ['-i', 'testsrc=s=128x72:d=0.4:r=10', '-pix_fmt', 'yuv420p']);
  const png = make('ket xuat.png', ['-i', 'testsrc=s=64x64:d=0.1:r=10', '-frames:v', '1']);
  const mp3 = make('a.mp3', ['-i', 'sine=d=0.4']);
  const pic = path.join(dir, 'ket xuat.png');
  const mock = require('./mock/platforms')({ mp4, png, mp3 });
  hub.setup({ fetch: mock.fetch, fast: 3 });
  const go = (p, key = KEY, custom = null, onProgress = () => {}) => hub.run({ prompt: 'Một con mèo', ratio: '9:16', secs: 5, ...p }, { key, custom, dir: media, onProgress });
  const no = async (fn, re, msg) => { let e; try { await fn(); } catch (x) { e = x; } assert(e, `Phải báo lỗi: ${msg || re}`); assert(re.test(e.message), `${msg || ''} -> ${e.message}`); assert(!e.message.includes('secret'), `Lộ key: ${e.message}`); return e; };
  const post = (host) => mock.log.filter((x) => x.method === 'POST' && (!host || x.host === host));
  try {
    // ===== Mọi nền tảng chạy trọn một lượt =====
    const RUNS = [
      ['google', { kind: 'image', model: 'gemini-3.1-flash-image', images: [pic] }, 'png', (b) => b.generationConfig.imageConfig.aspectRatio === '9:16' && b.contents[0].parts[1].inlineData.mimeType === 'image/png'],
      ['google', { kind: 'video', model: 'gemini-omni-1.1-flash', images: [pic] }, 'mp4', (b) => b.input[0].type === 'image' && /FIRST_FRAME/.test(b.input[1].text) && b.response_format.aspect_ratio === '9:16'],
      ['fal', { kind: 'video', model: 'https://fal.ai/models/bytedance/seedance-2.6/image-to-video/api', images: [pic, pic], extra: '{"seed": 7}' }, 'mp4', (b) => b.duration === '4' && b.aspect_ratio === '9:16' && b.seed === 7 && /^data:image\/png/.test(b.image_url) && b.end_image_url],
      ['replicate', { kind: 'image', model: 'black-forest-labs/flux-schnell', secs: 30 }, 'png', (b) => b.input.aspect_ratio === '9:16' && b.input.duration === 8 && !b.input.image],
      ['kling', { kind: 'video', model: 'kling-4.0' }, 'mp4', (b) => b.settings.duration === 5 && b.settings.aspect_ratio === '9:16'],
      ['kling', { kind: 'video', model: 'kling-4.0', images: [pic, pic] }, 'mp4', (b) => b.contents[1].type === 'first_frame' && b.contents[2].type === 'last_frame' && !/^data:/.test(b.contents[1].url)],
      ['runway', { kind: 'video', model: 'gen4.5', images: [pic] }, 'mp4', (b) => b.ratio === '720:1280' && /^data:/.test(b.promptImage) && b.duration === 5],
      ['seedance', { kind: 'video', model: 'dreamina-seedance-2-0-260128' }, 'mp4', (b) => b.ratio === '9:16' && b.watermark === false && b.content[0].text],
      ['seedance', { kind: 'image', model: 'seedream-5' }, 'png', (b) => b.response_format === 'url'],
      ['higgsfield', { kind: 'video', model: 'bytedance/seedance-2.0/text-to-video' }, 'mp4', (b) => b.prompt && b.duration === 5],
      ['elevenlabs', { kind: 'audio', mode: 'tts', voice: 'v1', model: 'eleven_v3' }, 'mp3', (b) => b.text === 'Một con mèo' && b.model_id === 'eleven_v3'],
      ['elevenlabs', { kind: 'audio', mode: 'sfx' }, 'mp3', (b) => b.duration_seconds === 5],
      ['elevenlabs', { kind: 'audio', mode: 'music', secs: 40 }, 'mp3', (b) => b.music_length_ms === 40000],
      ['heygen', { kind: 'video', mode: 'video', model: 'heygen-video-1' }, 'mp4', (b) => b.mode === 'text_to_video' && b.duration === 5],
      ['heygen', { kind: 'video', mode: 'avatar', voice: 'av_1' }, 'mp4', (b) => b.avatar_id === 'av_1' && b.script]
    ];
    const keyOf = (id) => (id === 'higgsfield' ? PAIR : KEY);
    for (const [id, p, ext, okBody] of RUNS) {
      mock.reset();
      const notes = [];
      const r = await go({ provider: id, ...p }, keyOf(id), null, (n) => notes.push(n));
      assert(r.ok && r.files.length === 1 && r.files[0].filePath.endsWith(`.${ext}`) && fs.statSync(r.files[0].filePath).size > 300, `${id} ${JSON.stringify(r)}`);
      assert(okBody(post()[0].body), `${id} gửi sai: ${JSON.stringify(post()[0].body).slice(0, 400)}`);
      assert.strictEqual(post().length, 1, `${id}: lệnh tạo chỉ gửi một lần, gửi hai là mất tiền hai lần`);
      assert(notes[0] === 'Đang gửi yêu cầu', id);
      // Key không đi theo tới nơi chứa tệp
      mock.log.filter((x) => /media|cdn|\.example/.test(x.host)).forEach((x) => assert(!JSON.stringify([x.headers, x.path]).includes('GOOD'), `${id} gửi key tới ${x.host}`));
    }
    assert(list.PLATFORMS.every((p) => hub.PROVIDERS[p.id] && p.kinds.length && p.steps.length && p.keyUrl.startsWith('https://')), 'Danh sách nền tảng khớp bộ máy');
    for (const p of list.PLATFORMS) { mock.reset(); assert((await hub.test(p.id, keyOf(p.id))).ok, p.id); await no(() => hub.test(p.id, p.id === 'higgsfield' ? 'sai:secret' : 'sai-secret'), /key không đúng/, p.id); await no(() => hub.test(p.id, ''), /Chưa nhập key/); }
    assert((await hub.voices('elevenlabs', KEY)).voices[0].name === 'Lan, vi, female');
    assert((await hub.params('fal', 'x/y', KEY)).params.find((x) => x.key === 'duration').enum.length === 3);

    // ===== Tình huống xấu, mỗi nền tảng một lượt =====
    const BAD = [['money', /hết tiền/], ['locked', /hết tiền|chưa bật thanh toán/], ['model', /không có model/], ['422', /chưa hợp lệ: duration/], ['429', /quá nhanh|hạn mức/], ['500', /đang lỗi \(mã 502\)/], ['net', /Không kết nối được/]];
    for (const [id, p] of [RUNS[0], RUNS[2], RUNS[3], RUNS[4], RUNS[6], RUNS[7], RUNS[9], RUNS[10], RUNS[13]]) {
      for (const [mode, re] of BAD) { mock.reset(mode); hub._test.schemas.clear(); await no(() => go({ provider: id, ...p }, keyOf(id)), id === 'replicate' && mode === 'model' ? /không có model/ : re, `${id} ${mode}`); assert(post().length <= (id === 'replicate' && mode === 'model' ? 2 : 1), `${id} ${mode} gửi lại lệnh tạo`); }
      mock.reset(); await no(() => go({ provider: id, ...p }, id === 'higgsfield' ? 'sai:secret' : 'sai-secret'), /key không đúng/, id);
      mock.reset(); await no(() => go({ provider: id, ...p }, ''), /Chưa có key/, id);
      mock.reset(); await no(() => go({ provider: id, ...p }, 'dán nhầm secret'), /ký tự lạ/, id);
    }
    for (const [id, p] of [RUNS[1], RUNS[2], RUNS[3], RUNS[4], RUNS[6], RUNS[7], RUNS[9], RUNS[13]]) { mock.reset('fail'); await no(() => go({ provider: id, ...p }, keyOf(id)), /không tạo được|flagged|NSFW|Risk|SAFETY|Sensitive|chặn|Bad avatar/, `${id} báo hỏng`); mock.reset('poll500'); assert((await go({ provider: id, ...p }, keyOf(id))).ok, `${id}: hỏi trạng thái lỗi một lần vẫn chờ tiếp`); }
    const fal = { provider: 'fal', kind: 'video', model: 'bytedance/seedance-2.6/image-to-video', images: [pic] };
    mock.reset('html'); await no(() => go(fal), /không phải ảnh, video/, 'Tệp kết quả là trang web');
    mock.reset('half1'); assert.strictEqual(fs.statSync((await go(fal)).files[0].filePath).size, mp4.length, 'Tải dở thì tải lại cho đủ');
    mock.reset('empty'); await no(() => go(fal), /không có tệp nào/);
    mock.reset('evil'); await no(() => go(fal), /địa chỉ lạ/, 'Không gửi key tới địa chỉ lạ'); assert(!mock.log.some((x) => /evil/.test(x.host)));
    mock.reset('block'); await no(() => go({ provider: 'google', kind: 'image', model: 'gemini-3.1-flash-image' }), /bị chặn/); await no(() => go({ provider: 'google', kind: 'video', model: 'gemini-omni-1.1-flash' }), /bị chặn/);
    mock.reset();
    await no(() => go({ ...fal, images: [] }), /cần một ảnh đầu vào/); await no(() => go({ ...fal, extra: '{"sed": 1}' }), /không có thông số sed.*seed/); await no(() => go({ ...fal, extra: '{sai' }), /phải là JSON/);
    await no(() => go({ ...fal, prompt: '  ' }), /Ghi mô tả/); await no(() => go({ ...fal, model: '../../etc' }), /chưa đúng/); await no(() => go({ ...fal, images: [path.join(dir, 'm.mp4')] }), /PNG, JPG/); await no(() => go({ ...fal, images: [path.join(dir, 'mat.png')] }), /Không tìm thấy ảnh/);
    await no(() => go({ provider: 'heygen', kind: 'video', mode: 'avatar' }), /mã nhân vật/); await no(() => go({ provider: 'higgsfield', model: 'a/b' }, KEY), /ID:SECRET/); await no(() => go({ provider: 'la' }), /Không có nền tảng/);
    assert.strictEqual(post().length, 0, 'Nhập sai thì chưa gửi gì đi');
    // Bấm dừng: báo nền tảng hủy và trả lời ngay
    mock.reset(); mock.S.slow = 1e9;
    const run1 = go({ ...fal, token: 'a1' }); run1.catch(() => {});
    for (let i = 0; i < 200 && !mock.log.some((x) => /status$/.test(x.path)); i++) await new Promise((r) => setTimeout(r, 5));
    hub.cancel('a1'); await no(() => run1, /Đã dừng/); await new Promise((r) => setTimeout(r, 20)); assert(mock.log.some((x) => x.method === 'PUT' && /cancel/.test(x.path))); assert.strictEqual(hub._test.jobs.size, 0);
    mock.reset('hang'); const run2 = go({ provider: 'kling', kind: 'video', model: 'kling-4.0' }); run2.catch(() => {}); await new Promise((r) => setTimeout(r, 20)); hub.cancel(); await no(() => run2, /Đã dừng/);
    mock.S.slow = 2; mock.reset();
    assert(!fs.readdirSync(media).some((f) => f.endsWith('.tai')), 'Không để lại tệp tải dở');

    // ===== Nền tảng tự thêm bằng cURL =====
    const curl = `curl -X POST 'https://api.nha-moi.example/v1/videos' \\\n  -H 'Authorization: Bearer sk-that-cua-ho' \\\n  -H "Content-Type: application/json" \\\n  -d '{"model": "x-2", "prompt": "It\\u0027s a cat", "image_url": "https://a.b/c.png", "aspect_ratio": "16:9", "duration": 8, "opts": {"hd": true}}'`;
    const c = { ...hub.recipe(curl), id: 'k1', name: 'Nhà mới' };
    assert.deepStrictEqual([c.headers.Authorization, c.body.prompt, c.body.image_url, c.body.aspect_ratio, c.body.duration, c.body.model, c.hasKey], ['Bearer {{key}}', '{{prompt}}', '{{image}}', '{{ratio}}', '{{secs}}', 'x-2', true]);
    assert(!JSON.stringify(c).includes('sk-that'), 'Key trong lệnh dán không được lưu lại');
    const got = await go({ provider: 'k1', kind: 'video', prompt: 'Nói "xin chào" $1' }, KEY, c);
    assert(got.files[0].kind === 'video'); assert.deepStrictEqual(post()[0].body, { model: 'x-2', prompt: 'Nói "xin chào" $1', aspect_ratio: '9:16', duration: 5, opts: { hd: true } });
    assert(!mock.log.filter((x) => /cdn/.test(x.host)).some((x) => JSON.stringify(x.headers).includes('GOOD')), 'Key không gửi sang tên miền khác');
    mock.reset(); assert((await go({ provider: 'k1', kind: 'image' }, KEY, { ...c, url: 'https://api.nha-moi.example/sync', kind: 'image' })).files[0].kind === 'image');
    mock.reset('fail'); await no(() => go({ provider: 'k1' }, KEY, c), /Nhà mới: Too long/); mock.reset(); await no(() => go({ provider: 'k1' }, 'sai-secret', c), /key không đúng/);
    for (const [t, re] of [['wget x', /bắt đầu bằng chữ curl/], ["curl https://a.b -d '{\"x\": 1}'", /chỗ điền mô tả/], ["curl https://a.b -d '{x'", /không phải JSON/], ["curl https://a.b -d '{", /thiếu dấu nháy/], ['curl -F file=@a https://a.b', /dạng form/], ['curl -H "a: b"', /Không thấy địa chỉ/]]) assert.throws(() => hub.recipe(t), re, t);
    assert(/key=\{\{key\}\}/.test(hub.recipe(`curl "https://a.b/v1?key=abc" -d '{"prompt":"x"}'`).url)); assert.strictEqual(hub.recipe(`curl https://a.b -H 'X-Secret-Token: abc' --json '{"input":{"prompt":"x"}}'`).headers['X-Secret-Token'], '{{key}}');
    await no(() => hub._test.call('X', 'http://a.b/c'), /https/, 'Không gửi key qua http');

    // ===== Máy chủ MCP =====
    const node = process.execPath;
    const srv = path.join(__dirname, 'mock', 'mcp-server.js');
    assert.strictEqual(mcp.parse('uvx mcp-for-blender')[0].name, 'mcp-for-blender'); assert.strictEqual(mcp.parse('claude mcp add --transport http kling https://mcp.kling.ai/mcp')[0].name, 'kling');
    assert.deepStrictEqual(mcp.parse('"C:\\\\Program Files\\\\a b.exe" mcp "x y"')[0].args, ['mcp', 'x y']); assert.strictEqual(mcp.parse('{"mcpServers":{"a":{"command":"npx","args":["-y","b"]},"c":{"url":"https://c.d/mcp"}}}').length, 2);
    for (const [t, re] of [['', /Dán địa chỉ/], ['{"mcpServers": {', /không đúng dạng JSON/], ['http://xa.com/mcp', /https/], ['{"a": 1}', /Không thấy máy chủ/]]) assert.throws(() => mcp.parse(t), re, t);
    const notes = [];
    const r = await mcp.connect('m1', { name: 'giả', command: node, args: [srv, dir], env: { MA_RIENG: 'xyz' } }, { onProgress: (n) => notes.push(n) });
    assert(r.name === 'Máy chủ giả' && r.tools.length === 6, 'Đọc đủ công cụ qua nhiều trang');
    await new Promise((x) => setTimeout(x, 60)); assert(fs.existsSync(path.join(dir, 'ping.txt')), 'Trả lời ping của máy chủ');
    const kit = { dir: media, onProgress: (n) => notes.push(n) };
    const a = await mcp.call('m1', 'render_scene', { name: 'nhà', samples: 8, layers: ['a'] }, kit);
    assert(/Xong nhà number \["a"\]/.test(a.text) && a.files.length === 1 && a.files[0].kind === 'image' && a.files[0].filePath.startsWith(media), JSON.stringify(a)); assert(notes.includes('Đang kết xuất'));
    assert.strictEqual((await mcp.call('m1', 'get_image', {}, kit)).files.length, 1); assert.strictEqual((await mcp.call('m1', 'env', {}, kit)).text, 'xyz');
    await no(() => mcp.call('m1', 'render_scene', {}, kit), /Còn thiếu: name/); await no(() => mcp.call('m1', 'boom', {}, kit), /Cannot connect to Blender/); await no(() => mcp.call('m1', 'khong-co', {}, kit), /không có công cụ/);
    const slow = mcp.call('m1', 'slow', {}, kit); slow.catch(() => {}); await new Promise((x) => setTimeout(x, 40)); mcp.stop(); await no(() => slow, /Đã dừng/); await new Promise((x) => setTimeout(x, 60)); assert(fs.existsSync(path.join(dir, 'huy.txt')));
    await no(() => mcp.call('m1', 'die', {}, kit), /đã dừng \(mã 9\)/); assert(!mcp.status().m1); await no(() => mcp.call('m1', 'env', {}, kit), /Chưa kết nối/);
    await no(() => mcp.connect('m2', { name: 'x', command: node, args: [srv, dir, 'chet'] }), /No module named bpy/); await no(() => mcp.connect('m3', { name: 'x', command: 'khong-co-lenh-nay', args: [] }), /Không tìm thấy chương trình/);
    // Qua mạng: có phiên, trả SSE, cần khóa, địa chỉ sai
    let seen = [];
    const web = http.createServer((q, s) => {
      let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => {
        const m = b ? JSON.parse(b) : {}; seen.push([q.method, m.method, q.headers['mcp-session-id'], q.headers['mcp-protocol-version']]);
        if (q.url === '/trang') { s.setHeader('content-type', 'text/html'); s.end('<html>'); return; }
        if (q.url === '/khoa' && q.headers.authorization !== `Bearer ${KEY}`) { s.statusCode = 401; s.end(); return; }
        if (m.id === undefined) { s.statusCode = 202; s.end(); return; }
        const res = m.method === 'initialize' ? { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'web' } } : m.method === 'tools/list' ? { tools: [{ name: 'tao', inputSchema: { type: 'object', properties: { prompt: { type: 'string' } } } }] } : { content: [{ type: 'text', text: JSON.stringify({ status: 'done', video: { url: 'https://cdn.web.example/out.mp4' } }) }] };
        s.setHeader('Mcp-Session-Id', 'p9'); s.setHeader('content-type', 'text/event-stream');
        s.write(': giữ kết nối\r\n\r\n'); const t = `event: message\r\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: res })}\r\n\r\n`; s.write(t.slice(0, 40)); setTimeout(() => s.end(t.slice(40)), 10);
      });
    });
    await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
    const at = `http://127.0.0.1:${web.address().port}`;
    assert.strictEqual((await mcp.connect('w1', { name: 'web', url: `${at}/mcp`, headers: {} })).tools.length, 1);
    const w = await mcp.call('w1', 'tao', { prompt: 'x' }, kit); assert(w.files.length === 1 && w.files[0].kind === 'video', 'Tải video máy chủ trả về'); assert(seen.some((x) => x[1] === 'tools/call' && x[2] === 'p9' && x[3] === '2025-06-18'));
    const e = await no(() => mcp.connect('w2', { name: 'k', url: `${at}/khoa`, headers: {} }), /cần khóa/); assert.strictEqual(e.need, 'login'); assert.strictEqual((await mcp.connect('w2', { name: 'k', url: `${at}/khoa`, headers: {}, key: KEY })).tools.length, 1);
    await no(() => mcp.connect('w3', { name: 't', url: `${at}/trang`, headers: {} }), /không phải máy chủ MCP/); mcp.closeAll(); web.close(); web.closeAllConnections();
    await no(() => mcp.connect('w4', { name: 't', url: `${at}/mcp`, headers: {} }), /Không kết nối được/);
    // Cài phần bổ trợ một lần: xong, hỏng, dừng giữa chừng
    const js1 = path.join(dir, 'cai.js'); fs.writeFileSync(js1, 'const k=process.argv[2];console.log("npm notice bỏ dòng này\\nĐã chép vào Blender");if(k==="hong"){require("fs").writeSync(2,"No addons directory\\n");process.exit(2)}if(k==="lau")setTimeout(()=>{},60000)');
    const run3 = (k) => mcp.prep(`"${node}" "${js1}" ${k}`);
    assert.strictEqual((await run3('ok')).text, 'Đã chép vào Blender'); assert(/addons directory/.test((await no(() => run3('hong'), /No addons directory/)).log));
    const lau = run3('lau'); lau.catch(() => {}); await new Promise((x) => setTimeout(x, 400)); mcp.stop(); await no(() => lau, /Đã dừng/);
    for (const x of list.LINKS) { if (x.prep) { assert(mcp.parse(x.prep)[0].command && new RegExp(x.miss[0])); } if (x.cmd) assert(mcp.parse(x.cmd)[0].command); }
    // Tham số có ký tự mà cmd.exe hiểu thành lệnh khác bị từ chối trên Windows
    if (process.platform === 'win32') { fs.writeFileSync(path.join(dir, 'x.cmd'), '@echo off'); assert.throws(() => mcp._test.plan({ command: path.join(dir, 'x.cmd'), args: ['a&calc'], env: {} }), /không an toàn/); }

    // Lấy phong cách: chỉ mở trang công khai
    assert.strictEqual(publicUrl('https://refero.design'), 'https://refero.design/');
    for (const u of ['http://localhost:3000', 'https://192.168.1.1', 'https://10.1.2.3', 'https://169.254.169.254/latest', 'file:///c:/a', 'https://[::1]', 'https://router', 'https://a:b@c.com', 'javascript:1', 'https://2130706433/']) assert.throws(() => publicUrl(u), /công khai|chưa đúng/, u);
    for (const u of list.PAGES) assert.strictEqual(new URL(u).protocol, 'https:');
    console.log('Nen tang tao anh, video, giong va may chu MCP: dat');
  } finally { mcp.closeAll(); hub.setup({ fetch: (u, o) => fetch(u, o), fast: 0 }); fs.rmSync(dir, { recursive: true, force: true }); }
};
if (require.main === module) module.exports().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
