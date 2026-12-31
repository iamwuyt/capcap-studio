// Kiểm Xưởng cảnh: cảnh mẫu, phong cách, bản dựng AI trả về, khung cách ly, lọc câu nói vấp, Claude API, màu BT.709
const assert = require('assert');
const fs = require('fs');
const https = require('https');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const { spawnSync } = require('child_process');
const Scenes = require('../renderer/js/scene-templates');
const Forms = require('../renderer/js/scene-forms');
const Speech = require('../renderer/js/speech-clean');
const Studio = require('../electron/scene-studio');
const color = require('../electron/color709');
const Catalog = require('../renderer/js/catalog');

// Giả https cho Claude: trả lần lượt các câu trả lời, ghi lại những gì app đã gửi
async function withHttps(replies, run) {
  const real = https.request;
  const sent = [];
  https.request = (opts, cb) => {
    const req = new EventEmitter();
    const body = [];
    req.write = (d) => body.push(Buffer.from(d));
    req.setTimeout = () => req;
    req.destroy = () => {};
    req.end = (d) => {
      if (d) body.push(Buffer.from(d));
      sent.push({ url: `https://${opts.hostname}${opts.path}`, headers: opts.headers || {}, body: Buffer.concat(body).toString() });
      const [status, json] = replies.shift() || [500, {}];
      const res = new EventEmitter();
      res.statusCode = status; res.headers = { 'content-type': 'application/json' };
      setImmediate(() => { cb(res); res.emit('data', Buffer.from(JSON.stringify(json))); res.emit('end'); });
    };
    return req;
  };
  try { return { out: await run(), sent }; } finally { https.request = real; }
}

module.exports = async function run() {
  // ----- Cảnh mẫu -----
  assert(Scenes.LIST.length >= 24 && new Set(Scenes.LIST.map((x) => x.id)).size === Scenes.LIST.length);
  const bad = '<img src=x onerror=alert(1)>"\'`</style><script>x()</script>';
  for (const T of Scenes.LIST) {
    for (const [w, h] of [[1080, 1920], [1920, 1080], [1080, 1080]]) {
      const html = Scenes.build(T.id, undefined, { w, h, secs: T.secs, style: Forms.STYLES[0], images: ['anh1'] });
      assert(!/\bNaN\b|\bundefined\b|\[object /.test(html), `${T.id} ${w}x${h} có giá trị hỏng`);
    }
    const values = Object.fromEntries(T.f.map((x) => [x.k, bad]));
    const html = Scenes.build(T.id, values, { w: 1080, h: 1920, secs: 4, style: Forms.STYLES[3] });
    assert(!html.includes('<img src=x') && !html.includes('<script>x()'), `${T.id} không thoát HTML`);
  }
  assert.throws(() => Scenes.build('khong-co', {}, { w: 100, h: 100 }), /Không có cảnh mẫu/);
  assert(!/xe điện|vishiko/i.test(JSON.stringify(Scenes.LIST.map((T) => Scenes.defaults(T)))), 'Chữ mẫu phải là chủ đề chung');
  for (const [s, want] of [['1.250.000đ', 1250000], ['98,5%', 98.5], ['12,000+', 12000], ['-3.5', -3.5]]) assert.strictEqual(Scenes.num(s).n, want, s);
  assert.strictEqual(Scenes.num('không có số'), null);

  // ----- Phong cách: chữ luôn đọc được trên nền -----
  assert(Forms.STYLES.length >= 190 && Forms.SHOTS.length >= 60 && Forms.FORMS.length >= 40);
  assert.strictEqual(new Set(Forms.STYLES.map((x) => x.id)).size, Forms.STYLES.length);
  for (const s of Forms.STYLES) { const r = Scenes.roles(s.pal); assert(Scenes.contrast(r.fg, r.bg) >= 4.4, `${s.id} chữ mờ`); assert(s.name && s.group && s.look, s.id); }
  for (const p of [[], null, ['xanh'], ['#fff'], ['#fff', '#fff', '#fff']]) { const r = Scenes.roles(p); assert(Scenes.contrast(r.fg, r.bg) >= 4.5); }
  assert.strictEqual(Forms.findStyle(Forms.STYLES[5].id), Forms.STYLES[5]);
  assert.strictEqual(Forms.findStyle(Forms.STYLES[5].name).id, Forms.STYLES[5].id);
  assert(!Forms.findStyle(''));
  for (const k of ['template', 'style', 'shot', 'form']) { const r = Forms.catalog(k, '', 5); assert(r.total >= 24 && r.items.length === 5, k); }
  assert.strictEqual(Forms.catalog('la'), null);

  // ----- Bản dựng AI trả về đủ kiểu sai -----
  const ctx = { secs: 20, videos: [{ duration: 6 }], images: ['a', 'b'] };
  for (const raw of [null, undefined, {}, [], 'chữ', [null, 3, 'x'], { scenes: 'x' }]) assert.deepStrictEqual((Forms.tidyPlan(raw, ctx) || {}).scenes || [], [], JSON.stringify(raw));
  const plan = Forms.tidyPlan({ scenes: [{ kind: 'clip', media: 'v9', secs: 999 }, { tpl: 'khong-co', secs: 'abc' }, { kind: 'canh', tpl: 'so-lieu', values: { so: '5' }, secs: 3 }, { kind: 'clip', media: '../../x', secs: -4 }] }, ctx);
  for (const s of plan.scenes) { assert(s.secs >= 1.2 && s.secs <= 15); if (s.kind === 'clip') assert(/^(v1|anh[12])$/.test(s.media), s.media); if (s.tpl) assert(Scenes.byId.get(s.tpl), s.tpl); }
  for (const f of Forms.FORMS) {
    for (const o of [{ secs: 20, videos: [], images: [] }, ctx, { secs: 60, videos: [], images: ['a'] }]) {
      const p = Forms.blankPlan(f, o);
      assert(p.scenes.length >= 1, `${f.id} không có cảnh nào`);
      for (const s of p.scenes) { assert(s.secs > 0 && Number.isFinite(s.secs), f.id); if (s.kind === 'clip') assert(o.videos.length + o.images.length > 0, f.id); }
    }
  }
  assert.deepStrictEqual(Forms.parseJson('Đây là bản dựng:\n```json\n{"a":1}\n```\nXong').a, 1);
  assert(Forms.parseHtml('Xin lỗi, tôi không làm được').why);
  assert(Forms.parseHtml('```html\n<div>a</div><script>let a=1').why, 'Mã cụt phải báo');
  assert.strictEqual(Forms.parseHtml('Của bạn:\n```html\n<div>a</div>\n```\nChúc vui').html, '<div>a</div>');
  assert(Forms.isOk('OK') && !Forms.isOk('Title overlaps the picture'));
  assert(Forms.problems({ errors: ['x'], moves: 0, blank: [1], still: true, issues: [] }).length === 4);

  // ----- Khung cách ly -----
  const { tidy, compose, clean, serve, files, CSP } = Studio._test;
  const t = tidy('<!doctype html><html><head><meta http-equiv="refresh" content="0;url=http://x"><base href="http://x"><link rel="stylesheet" href="http://x/a.css"><script src="https://cdn.x/gsap.min.js"></script><script src="https://x.y/la.js"></script></head><body><p>A</p></body></html>');
  assert(!/http|<meta|<base|<link/i.test(t.html) && t.html.includes('<p>A</p>') && t.notes.length === 2, t.html);
  assert(/default-src 'none'/.test(CSP) && !/https?:/.test(CSP) && !/file:/.test(CSP));
  assert.throws(() => clean({ html: '  ' }), /nội dung/);
  assert.throws(() => clean({ html: 'x'.repeat(900001) }), /quá lớn/);
  const c = clean({ html: '<p>', w: 1e9, h: -5, secs: 'a', fps: 1e9 });
  assert(c.w <= 4096 && c.h >= 64 && c.secs === 5 && c.fps === 60);
  const secret = path.join(os.tmpdir(), `canh-${process.pid}.txt`);
  fs.writeFileSync(secret, 'mat');
  try {
    for (const u of [`canh://xuong/anh/${encodeURIComponent(secret)}`, 'canh://xuong/lib/../../package.json', 'canh://la/lib/motion.js', 'canh://xuong/canh/khongco', 'canh://xuong/']) assert.strictEqual((await serve({ url: u })).status, 404, u);
    const doc = compose({ html: '<img src="anh1"><img src="C:\\\\bi-mat.png">', w: 100, h: 100, secs: 1, fps: 30, images: [{ filePath: secret, name: 'anh1' }, { filePath: '/khong/co.png' }] }).doc;
    const url = /canh:\/\/xuong\/anh\/(f\w+\.txt)/.exec(doc);
    assert(url && files.get(url[1]) === secret, 'Chỉ tệp được giao mới có địa chỉ');
    assert.strictEqual((await serve({ url: url[0] })).status, 200);
  } finally { fs.rmSync(secret, { force: true }); }

  // ----- Kho mẫu -----
  {
    const Kho = require('../renderer/js/kho-canh');
    const L = require('../renderer/js/kho-canh-list');
    assert(L.LIST.length >= 60 && L.byId.size === L.LIST.length);
    for (const x of L.LIST) assert(/^[a-z0-9-]+$/.test(x.id) && x.name && L.GROUPS[x.g] && x.w > 0 && x.h > 0 && x.secs > 0 && /MIT|Apache/.test(x.by), x.id);
    const [A, B] = [Kho.A, Kho.B];
    const p = { id: 'a', w: 100, h: 100, secs: 1, f: [{ k: 'c0', d: 'x', as: 'js' }, { k: 'c1', d: 'y', as: 'html' }, { k: 'm', t: 'mau', d: '#fff000' }], html: `<b>${A}c1${B}</b><script>const s="${A}c0${B}"</script>` };
    const h = Kho.build(p, { c0: '"</script><script>alert(1)', c1: '<img onerror=1>', m: '</script>' });
    assert(!/alert\(1\)<\/script>|<img onerror/.test(h) && (h.match(/<\/script>/g) || []).length === 2, h);
    const net = require('../electron/kho-net');
    net.setup(os.tmpdir());
    for (const id of ['../a', 'A', 'a/b', '', 'a.json']) await assert.rejects(net.scene(id));
    for (const u of ['http://media.skillry.dev/a.webp', 'https://x.y/a.webp', 'https://media.skillry.dev/a.exe', 'file:///a.webp']) await assert.rejects(net.poster('a', u));
    const N = require('vm').runInNewContext(`${fs.readFileSync(path.join(__dirname, '..', 'renderer', 'js', 'nganh.js'), 'utf8')};globalThis.FrameLabNganh`, {});
    const own = new Set([...Object.keys(require('../renderer/js/caption-ass').FONTS), ...require('../renderer/js/font-catalog').FONTS.map((f) => f.name)]);
    assert(N.COLORS.length >= 100 && N.FILMS.length === 99);
    for (const c of N.COLORS) assert(c.length === 6 && c.slice(1).every((x) => /^#[0-9A-F]{6}$/i.test(x)), c[0]);
    for (const f of N.FONTS) assert(own.has(f[1]) && own.has(f[2]), f.join());
    // Remotion: gói tải về phải khớp mã băm, tệp nén hỏng bị từ chối
    const K = require('../electron/remotion-kit');
    assert(K.PACKS.every(([n, v, h2]) => n && v && /^sha512-[\w+/]{86}==$/.test(h2)));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rem-'));
    await assert.rejects(K.install(tmp, async (_u, f) => fs.writeFileSync(f, 'gia'), () => {}), /không khớp/);
    fs.rmSync(tmp, { recursive: true, force: true });
    const code = K.scene("import {AbsoluteFill} from 'remotion'; export const A: React.FC<{a: string}> = () => <AbsoluteFill>{'</script>'}</AbsoluteFill>;", { w: 100, h: 100, secs: 1, fps: 30, props: { a: '</script>' } });
    assert.strictEqual((code.match(/<\/script>/g) || []).length, 1, 'Mã người dùng không đóng được thẻ script');
  }

  // ----- Câu nói vấp -----
  const say = (s) => { let at = 0; return s.split(' ').map((word) => { const w = { word, start: at, end: at + 0.25 }; at += /[.!?]$/.test(word) ? 1.2 : 0.3; return w; }); };
  assert.deepStrictEqual(Speech.find([]), []);
  assert.deepStrictEqual(Speech.find([{ word: 'a', start: 'x', end: null }]), []);
  assert.strictEqual(Speech.find(say('Cứ từ từ rồi mọi thứ sẽ ổn.')).filter((x) => x.on).length, 0, 'Từ láy không phải vấp');
  const redo = Speech.find(say('Hôm nay mình hướng dẫn pha cà phê ngon. Hôm nay mình hướng dẫn pha cà phê thật ngon.'));
  assert(redo.some((x) => x.kind === 'noi-lai' && x.on && x.from === 0), 'Câu nói lại: bỏ lần đầu');
  for (const x of redo) assert(x.to > x.from);

  // ----- Claude API: thành công, sai key, hết tiền, quá tải, trả cụt -----
  const ai = require('../electron/ai-service');
  const ask = (reply) => withHttps([reply], () => ai.generateText({ provider: 'claude', apiKey: ' khoa-thu ', model: 'm', prompt: 'Chào', systemPrompt: 'S' }).catch((e) => ({ error: e.message, status: e.status })));
  const good = await ask([200, { content: [{ type: 'text', text: 'xin chào' }], stop_reason: 'end_turn' }]);
  assert.strictEqual(good.out.text, 'xin chào'); assert.strictEqual(good.out.cut, false);
  assert(/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(good.sent[0].url) && good.sent[0].headers['x-api-key'] === 'khoa-thu' && good.sent[0].headers['anthropic-version']);
  assert(!good.sent[0].url.includes('khoa-thu') && !good.sent[0].body.includes('khoa-thu'));
  assert.strictEqual((await ask([200, { content: [{ text: 'dở' }], stop_reason: 'max_tokens' }])).out.cut, true);
  assert(/không đúng/.test((await ask([401, { error: { message: 'invalid x-api-key' } }])).out.error));
  assert(/hết tiền/.test((await ask([400, { error: { message: 'Your credit balance is too low' } }])).out.error));
  assert.strictEqual((await ask([529, { error: { message: 'Overloaded' } }])).out.status, 503);
  const list = await withHttps([[200, { data: [{ id: 'claude-a', display_name: 'A' }] }], [401, {}]], async () => [await ai.testAndListClaudeModels('k'), await ai.testAndListClaudeModels('k'), await ai.testAndListClaudeModels('')]);
  assert(list.out[0].ok && list.out[0].models[0].provider === 'claude' && !list.out[1].ok && !list.out[2].ok);

  // Có key Claude thì việc vẽ cảnh ưu tiên Claude dù đang chọn "chỉ dùng miễn phí"; không có thì về Gemini
  const Router = require('../renderer/js/ai-router');
  const gem = [{ id: 'gemini-2.5-flash', displayName: 'G', methods: ['generateContent'] }];
  const pick = (claude) => { const r = Router.autoAssignModels(gem, [], {}, { claude, freeOnly: true }).scene; return r && (r.provider || (r.model && r.model.provider)); };
  assert.strictEqual(pick([{ id: 'claude-opus-5-6', displayName: 'O' }]), 'claude');
  assert.strictEqual(pick([]), 'gemini');

  // ----- Màu -----
  const g = color.graph("[0:v]scale=10:20,crop=1:2[a];[a]drawtext=text='x, scale=9; [b]'[b];color=c=red:s=10x10[c];color=c=black:s=9x9[d];[b]pad=20:20:0:0:color=white[e]");
  assert(g.startsWith('sws_flags=') && g.includes('scale=10:20:in_color_matrix=auto:out_color_matrix=bt709,crop'));
  assert(g.includes("text='x, scale=9; [b]'"), 'Không được đụng vào chữ trong nháy');
  assert(g.includes('color=c=red:s=10x10,format=rgba,setparams=colorspace=gbr[c]') && g.includes('color=c=black:s=9x9[d]') && g.includes('[b]pad='));
  assert.strictEqual(color.graph(g), g, 'Chạy hai lần không đổi');
  const tag = color.graph('[0:v]format=yuv420p,format=gbrp,format=gray[a];[a][b]overlay=0:0:format=rgb[c];[c][d]overlay=1:1[e]');
  assert(/format=yuv420p,setparams=colorspace=bt709,format=gbrp,setparams=colorspace=gbr,format=gray\[a\]/.test(tag) && /format=rgb,setparams=colorspace=gbr\[c\]/.test(tag) && /overlay=1:1,setparams=colorspace=bt709\[e\]/.test(tag), tag);
  const k = (s, img) => color.kindOf({ pix_fmt: 'yuv420p', width: 1920, height: 1080, codec_name: 'h264', ...s }, img);
  assert.strictEqual(k({}), '709'); assert.strictEqual(k({ width: 640, height: 360 }), '601'); assert.strictEqual(k({ width: 540, height: 960 }), '709'); assert.strictEqual(k({ width: 1280, height: 718 }), '601');
  assert.strictEqual(k({ height: 360, codec_name: 'vp9', color_space: 'bt709' }), '709'); assert.strictEqual(k({ height: 360, color_space: 'bt709' }), '601');
  assert.strictEqual(k({ width: 640, height: 360, color_space: 'bt709', color_primaries: 'bt709', color_transfer: 'bt709' }), '709');
  assert.strictEqual(k({ pix_fmt: 'yuv420p10le', color_transfer: 'arib-std-b67' }), 'hlg'); assert.strictEqual(k({ color_transfer: 'smpte2084' }), 'pq');
  assert.strictEqual(k({ pix_fmt: 'yuvj420p' }), 'j601'); assert.strictEqual(k({ pix_fmt: 'yuvj444p', codec_name: 'mjpeg' }, true), 'j601'); assert.strictEqual(k({ codec_name: 'webp' }, true), '601'); assert.strictEqual(k({ pix_fmt: 'rgba' }, true), 'rgb');
  // Mỗi mẫu màu gốc đều có chuỗi xuất suy từ chính CSS của nó
  for (const x of [...Catalog.COLOR_FILTERS, ...Catalog.VIDEO_EFFECTS]) if (x.css) assert(x.ffmpeg, x.id);

  // Đo thật bằng FFmpeg: ảnh màu đi qua máy xuất phải giữ đúng màu
  let ff = '';
  try { ff = require('ffmpeg-static'); } catch (_) { /* máy không có */ }
  if (ff && fs.existsSync(ff)) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mau-'));
    try {
      const colors = [[230, 40, 40], [30, 200, 60], [40, 60, 230], [240, 200, 180]];
      const raw = Buffer.concat(Array.from({ length: 64 }, () => Buffer.concat(colors.map((q) => Buffer.concat(Array.from({ length: 16 }, () => Buffer.from(q)))))));
      const ex = (args, input) => { const r = spawnSync(ff, ['-y', '-v', 'error', ...args], { input, maxBuffer: 1 << 26 }); assert.strictEqual(r.status, 0, String(r.stderr)); return r.stdout; };
      ex(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '64x64', '-i', '-', path.join(dir, 'a.png')], raw);
      ex(['-i', path.join(dir, 'a.png'), '-q:v', '1', '-pix_fmt', 'yuvj444p', path.join(dir, 'a.jpg')]);
      const engine = require('../electron/ffmpeg-engine');
      // Phóng to ảnh rồi qua bộ lọc: màu bão hòa không được lệch
      ex(['-f', 'lavfi', '-i', 'color=c=blue:s=36x64,format=rgb24', '-frames:v', '1', path.join(dir, 'x.png')]);
      const big = ex(['-i', path.join(dir, 'x.png'), '-vf', color.line('rgb', `scale=90:160,${Catalog.COLOR_FILTERS.find((x) => x.id === 'vintage').ffmpeg},scale=60:60,format=rgb24`), '-frames:v', '1', '-f', 'rawvideo', '-']);
      [18, 15, 128].forEach((v, i) => assert(Math.abs(big[(30 * 60 + 30) * 3 + i] - v) <= 5, `Phóng to rồi lọc: ${[...big.subarray(5490, 5493)]}`));
      // HDR của điện thoại: trắng chuẩn phải ra gần trắng, xám không bị tối
      for (const [kind, trc, list] of [['hlg', 'arib-std-b67', [[0.75, 244], [0.38, 108]]], ['pq', 'smpte2084', [[0.58, 244], [0.4, 118]]]]) for (const [level, want] of list) {
        const px = ex(['-f', 'lavfi', '-i', `color=c=black:s=64x64:d=0.1,format=yuv420p10le,geq=lum=${Math.round(64 + level * 876)}:cb=512:cr=512,setparams=range=tv:colorspace=bt2020nc:color_primaries=bt2020:color_trc=${trc}`, '-frames:v', '1', '-vf', color.line(kind, 'format=rgb24'), '-f', 'rawvideo', '-']);
        assert(Math.abs(px[3000] - want) <= 8, `${kind} mức ${level}: ra ${px[3000]}, cần ${want}`);
      }
      for (const name of ['a.png', 'a.jpg']) for (const look of [{}, { filterPreset: 'vintage' }]) {
        const file = path.join(dir, name);
        const info = await engine.probeMedia(file);
        const out = path.join(dir, 'o.mp4');
        const args = engine.buildExportCommand({ width: 64, height: 64, previewWidth: 64, previewHeight: 64, fps: 10, crf: 1, codec: 'libx264', totalDuration: 0.5, outputPath: out, audioClips: [], videoClips: [{ id: 'a', type: 'image', filePath: file, start: 0, duration: 0.5, scale: 100, srcWidth: 64, srcHeight: 64, color: info.color, ...look }] });
        ex(args);
        const px = ex(['-i', out, '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24', '-f', 'rawvideo', '-']);
        colors.forEach((q, i) => {
          let want = q;
          if (look.filterPreset) { const f = 0.45; const m = [[0.393 + 0.607 * f, 0.769 * 0.55, 0.189 * 0.55], [0.349 * 0.55, 0.686 + 0.314 * f, 0.168 * 0.55], [0.272 * 0.55, 0.534 * 0.55, 0.131 + 0.869 * f]]; want = m.map((r) => Math.min(255, Math.max(0, (Math.min(255, r[0] * q[0] + r[1] * q[1] + r[2] * q[2]) - 127.5) * 1.08 + 127.5)) * 0.96); }
          const at = (32 * 64 + i * 16 + 8) * 3;
          for (let ch = 0; ch < 3; ch++) assert(Math.abs(px[at + ch] - want[ch]) <= 9, `${name} ${look.filterPreset || ''} ô ${i} kênh ${ch}: ${px[at + ch]} thay vì ${Math.round(want[ch])}`);
        });
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  console.log('  OK Xuong canh: mau, phong cach, ban dung AI, khung cach ly, cau vap, Claude API, mau BT.709');
};
if (require.main === module) module.exports().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
