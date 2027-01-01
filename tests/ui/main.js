// Chạy FrameLab thật trong Electron với thư mục dữ liệu tạm, thao tác qua giao diện và cầu nối Gemini
const { app, dialog, shell, BrowserWindow, session } = require('electron');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', '..');
const TMP = process.env.FRAMELAB_TEST_DIR;
const DRAFT = path.join(TMP, 'FrameLab');
const MEDIA = path.join(TMP, 'media');
const BRIDGE = path.join(DRAFT, 'connect-bridge');
const userData = path.join(TMP, 'userData');
fs.mkdirSync(userData, { recursive: true });
fs.mkdirSync(DRAFT, { recursive: true });
app.setPath('userData', userData);
fs.writeFileSync(path.join(userData, 'capcap-config.json'), JSON.stringify({
  geminiKey: 'KHOA-GIA-GEMINI',
  groqKey: 'KHOA-GIA-GROQ',
  settings: { draftDir: DRAFT },
  discoveredModels: {
    gemini: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-flash-preview-tts'].map((id) => ({ id, methods: ['generateContent'] })),
    groq: [{ id: 'llama-3.3-70b-versatile' }]
  }
}));
for (const d of ['done', 'results', 'snapshots']) {
  fs.mkdirSync(path.join(BRIDGE, d), { recursive: true });
  for (let i = 0; i < 60; i++) {
    const f = path.join(BRIDGE, d, `cu_${i}.json`);
    fs.writeFileSync(f, '{}');
    fs.utimesSync(f, 1e9 + i, 1e9 + i);
  }
}

// Thư mục của bản cũ, phải được xếp lại ngay khi mở app
fs.mkdirSync(path.join(DRAFT, '_library', 'online'), { recursive: true });
fs.writeFileSync(path.join(DRAFT, '_library', 'online', 'px_cu.png'), fs.readFileSync(path.join(MEDIA, 'blue.png')));
fs.mkdirSync(path.join(DRAFT, '_shared_assets', 'sticker'), { recursive: true });
fs.mkdirSync(path.join(DRAFT, 'DU_AN_CU'), { recursive: true });
fs.writeFileSync(path.join(DRAFT, 'DU_AN_CU', 'project.capcap'), JSON.stringify({ project: { name: 'DU_AN_CU', ratio: '9:16', fps: 30 }, clips: [{ id: 'k1', mediaId: 'k', type: 'image', track: 'V1', name: 'px_cu.png', filePath: path.join(DRAFT, '_library', 'online', 'px_cu.png'), start: 0, duration: 2, scale: 100 }], mediaLibrary: [{ id: 'k', name: 'px_cu.png', type: 'image', filePath: path.join(DRAFT, '_library', 'online', 'px_cu.png'), duration: 3 }] }));

// Chỉ thay lớp gọi mạng, mọi thứ còn lại là mã thật
const ai = require(path.join(APP, 'electron', 'ai-service.js'));
const aiCalls = [];
let aiErrors = [];
let aiReply = null;
ai.generateText = async (p) => {
  aiCalls.push(p.model);
  const status = aiErrors.shift();
  if (status) throw Object.assign(new Error(`Lỗi giả ${status}`), { status });
  return { ok: true, text: aiReply ? aiReply(p) : 'NOI DUNG AI' };
};
const ttsCalls = [];
ai.textToSpeech = async (p) => { ttsCalls.push(p.geminiVoice); return { ok: true, mimeType: 'audio/wav', base64: fs.readFileSync(path.join(MEDIA, 'tone.wav')).toString('base64'), provider: 'gemini' }; };
ai.freeTextToSpeech = async () => ({ ok: true, mimeType: 'audio/wav', base64: fs.readFileSync(path.join(MEDIA, 'tone.wav')).toString('base64'), provider: 'edge' });
let nextOpen = null;
dialog.showOpenDialog = async () => ({ canceled: !nextOpen, filePaths: [nextOpen] });
require(path.join(APP, 'electron', 'main.js'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const domErrors = [];
let win;
let seq = 0;
const js = (code) => win.webContents.executeJavaScript(code, true);
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
// Máy bận thì tệp trạng thái ra trễ: chờ tới khi danh sách clip khớp với app, quá 5 giây thì trả cái đang có
const state = async () => {
  await sleep(500);
  let s = null;
  for (let i = 0; i < 18; i++) {
    try { s = readJson(path.join(BRIDGE, 'state.json')); } catch (_) { /* đang ghi dở */ }
    const live = await js(`(() => { const c = window.FrameLabTools && FrameLabTools.context(); return c ? c.state.clips.map((x) => x.id + x.start + x.duration).join() : null; })()`).catch(() => null);
    if (s && (live === null || (s.clips || []).map((x) => x.id + x.start + x.duration).join() === live)) return s;
    await sleep(250);
  }
  return s || readJson(path.join(BRIDGE, 'state.json'));
};

// Chụp màn hình cả nền tối và nền sáng để xem lại, chỉ khi đặt FRAMELAB_ANH
async function anh(name) {
  if (!process.env.FRAMELAB_ANH) return;
  for (const th of ['light', 'dark']) {
    await js(`document.documentElement.setAttribute('data-theme', '${th}');0`);
    await sleep(450);
    fs.writeFileSync(path.join(process.env.FRAMELAB_ANH, `${name}-${th === 'dark' ? 'toi' : 'sang'}.png`), (await win.webContents.capturePage()).toPNG());
  }
}

async function until(fn, label, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await sleep(120);
  }
  throw new Error(`Hết thời gian chờ: ${label}`);
}

async function cmd(actions) {
  // Xuất qua cầu nối phải xem lại và có lời đồng ý trước
  if (actions.some((a) => a.type === 'export_video')) { const pre = actions.filter((a) => a.type !== 'export_video'); await cmd([...pre, { type: 'review_video' }]); actions = actions.filter((a) => a.type === 'export_video').map((a) => ({ userSaid: 'xuất đi', ...a })); }
  const id = `t${++seq}`;
  const f = path.join(BRIDGE, 'commands', `${id}.json`);
  fs.writeFileSync(`${f}.tmp`, JSON.stringify({ id, actions, stepDelayMs: 0 }));
  fs.renameSync(`${f}.tmp`, f);
  const r = path.join(BRIDGE, 'results', `res_${id}.json`);
  return until(() => { try { return readJson(r); } catch (_) { return null; } }, `lệnh ${JSON.stringify(actions).slice(0, 80)}`, process.env.FRAMELAB_NGUOI ? 600000 : 120000);
}

function makeProject(name, clips, media = [], extra = {}) {
  const p = path.join(DRAFT, name, 'project.framelab');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify({ project: { name, ratio: '9:16', fps: 30, ...extra }, clips, mediaLibrary: media }));
  return p;
}

const menu = (a) => js(`document.querySelector('[data-action="${a}"]').click();0`);
const click = (id) => js(`document.getElementById('${id}').click();0`);
const openTab = async (t) => { await js(`document.querySelector('.tool-tab[data-tab="${t}"]').click();0`); await sleep(120); };
// Ca trước lỗi giữa chừng thì thu lại phần đang giữ, không kéo theo các ca sau
const openProject = async (p) => { await js(`(() => { const c = window.FrameLabLab && FrameLabLab.context(); if (c && c.room) c.room.closeCrew(); return 0; })()`); return cmd([{ type: 'open_project', filePath: p }]); };
const text = (id, t, start = 0) => ({ id, type: 'text', track: 'T1', name: t, text: t, start, duration: 2, fontFamily: 'Anton', fontSize: 40 });
const file = (n) => path.join(MEDIA, n);
const video = { id: 'v1', mediaId: 'mv', type: 'video', track: 'V1', name: 'red.mp4', filePath: file('red.mp4'), start: 0, trimStart: 0, duration: 2, sourceDuration: 3, speed: 1, scale: 100, volume: 100, hasAudio: true, effect: 'none' };
const media = [
  { id: 'mv', name: 'red.mp4', type: 'video', filePath: file('red.mp4'), duration: 3, width: 360, height: 640, hasAudio: true },
  { id: 'mi', name: 'blue.png', type: 'image', filePath: file('blue.png'), duration: 3 }
];

const tests = [
  // Chạy đầu tiên: danh sách nút của vài công cụ đổi theo việc đang mở tệp nào
  ['Skill FrameLab: danh sách đúng với app, bản trên GitHub không bị cũ; AI không xuất vòng qua công cụ', async () => {
    const Kit = require(path.join(APP, 'electron', 'skill-kit.js'));
    const data = await js(`({ tools: FrameLabTools.describe(), forms: FrameLabForms.catalog('form', '', 200).items, tpl: FrameLabScenes.LIST.map((x) => [x.id, x.f.map((f) => f.k)]) })`);
    assert(data.tools.length > 60 && data.forms.length >= 40);
    const files = Kit.build(data, { version: '(bản mới nhất)' });
    const ids = new Set(data.tools.map((t) => t.id));
    for (const n of ['SKILL.md', 'references/cong-thuc.md']) for (const m of files.get(n).matchAll(/run_tool ([a-z0-9-]+)|"tool": "([a-z0-9-]+)"/g)) assert(ids.has(m[1] || m[2]), `skill nhắc công cụ không có: ${m[1] || m[2]}`);
    for (const m of files.get('references/cong-thuc.md').matchAll(/"tpl": "([a-z-]+)", "v": (\{.*?\}), "secs"/g)) { const T = data.tpl.find((x) => x[0] === m[1]); assert(T, m[1]); Object.keys(JSON.parse(m[2])).forEach((k) => assert(T[1].includes(k), `${m[1]} không có ô ${k}`)); }
    const repo = path.join(APP, 'connect-bridge', 'skill', 'framelab');
    if (process.env.FRAMELAB_GHI_SKILL) for (const [n, text2] of files) { fs.mkdirSync(path.dirname(path.join(repo, n)), { recursive: true }); fs.writeFileSync(path.join(repo, n), text2); }
    for (const [n, text2] of files) {
      const was = fs.readFileSync(path.join(repo, n), 'utf8').replace(/\r\n/g, '\n').split('\n'); const now = text2.split('\n'); const i = now.findIndex((l, k) => l !== was[k]);
      assert(i < 0 && was.length === now.length, `${n} đã cũ, chạy lại với FRAMELAB_GHI_SKILL=1. Dòng ${i}: ${was[i]} → ${now[i]}`);
    }
    // Bản trong máy do app tự ghi khi mở
    const live = path.join(BRIDGE, 'skill', 'framelab', 'SKILL.md');
    await until(() => fs.existsSync(live), 'skill trong connect-bridge', 15000);
    assert(fs.readFileSync(live, 'utf8').includes(BRIDGE));
    // Xuất nhiều tỉ lệ cũng phải xem lại và hỏi trước, tệp chỉ vào exports của cầu nối
    await openProject(makeProject('xuatvong', [{ ...video, duration: 1 }], media));
    const go = (more = {}) => js(`FrameLabTools.context().agent([${JSON.stringify({ type: 'run_tool', tool: 'nhieu-ti-le', options: { ratios: ['1:1'] }, ...more })}], { bridgeDir: ${JSON.stringify(BRIDGE)} })`);
    let r = await go();
    assert(!r.results[0].ok && /chưa xem lại/.test(r.results[0].msg), JSON.stringify(r.results));
    await cmd([{ type: 'review_video' }]);
    r = await go();
    assert(!r.results[0].ok && /cần người dùng đồng ý/.test(r.results[0].msg), JSON.stringify(r.results));
    r = await go({ userSaid: 'ok xuất đi' });
    assert(r.results[0].ok, JSON.stringify(r.results));
    assert(fs.readdirSync(path.join(BRIDGE, 'exports')).some((n) => /xuatvong 1x1/.test(n)), 'tệp phải nằm trong exports');
  }],
  ['Kho nhiều video: mở dự án xong không giữ trình phát nào của kho, xem trước vẫn chạy rồi đóng lại, timeline chỉ giữ vài trình phát', async () => {
    const lib = Array.from({ length: 12 }, (_, i) => ({ ...media[0], id: `kv${i}` }));
    const line = lib.map((m, i) => ({ ...video, id: `kc${i}`, mediaId: m.id, start: i * 2 }));
    await openProject(makeProject('RAM', line, lib));
    const open = () => js(`[...FrameLabTools.context().state.mediaElements.values()].filter((e) => e.getAttribute('src')).length`);
    for (let i = 0; i < 40 && await open(); i++) await sleep(250);
    assert.strictEqual(await open(), 0, 'Tệp trong kho phải đóng sau khi thử');
    await js(`document.querySelector('[data-mid="kv3"]').click();0`);
    await sleep(900);
    assert.strictEqual(await open(), 1);
    assert(await js(`FrameLabTools.context().state.mediaElements.get('kv3').readyState >= 2`), 'Xem trước phải có hình');
    await js(`document.getElementById('btnExitSourcePreview').click();0`);
    assert.strictEqual(await open(), 0, 'Thoát xem trước thì đóng');
    for (let i = 0; i < 12; i++) { await js(`FrameLabTools.context().seek(${i * 2 + 0.5});0`); await sleep(120); }
    const n = await js(`FrameLabTools.context().players()`);
    assert(n <= 4, `Đang giữ ${n} trình phát`);
  }],
  ['Thư mục kiểu cũ được xếp lại khi mở app, dự án cũ mở ra đủ tệp, lệnh dùng đường dẫn cũ vẫn chạy', async () => {
    const names = fs.readdirSync(DRAFT);
    for (const n of ['_library', '_shared_assets', '_media_cache', 'DU_AN_CU']) assert(!names.includes(n), `Còn thư mục cũ ${n}`);
    assert(names.includes('connect-bridge') && names.includes('Du-an'), names.join());
    const recent = await js(`window.framelabAPI.listRecentProjects ? window.framelabAPI.listRecentProjects().then((l) => l.map((x) => x.name)) : ['DU_AN_CU']`);
    assert(recent.includes('DU_AN_CU'), recent.join());
    const r = await openProject(path.join(DRAFT, 'DU_AN_CU', 'project.capcap'));
    assert(r.ok, JSON.stringify(r).slice(0, 200));
    const c = (await state()).clips.find((x) => x.id === 'k1');
    const f = await js(`FrameLabTools.context().state.clips[0].filePath`);
    assert(c && f === path.join(DRAFT, 'Tai-nguyen', 'Tai-ve', 'px_cu.png') && fs.existsSync(f), f);
  }],
  ['Mở dự án khác không ghi đè dự án cũ', async () => {
    const a = makeProject('A', [text('a1', 'CLIP CUA A')]);
    const b = makeProject('B', [text('b1', 'CLIP CUA B')]);
    await openProject(a);
    nextOpen = b;
    await menu('open-project');
    await sleep(500);
    await menu('go-home');
    await sleep(800);
    assert.deepStrictEqual(readJson(a).clips.map((c) => c.text), ['CLIP CUA A']);
    assert.deepStrictEqual(readJson(b).clips.map((c) => c.text), ['CLIP CUA B']);
    await openProject(b);
    await openProject(a);
    await click('btnUndo');
    assert.deepStrictEqual((await state()).clips.map((c) => c.id), ['a1'], 'Hoàn tác không được kéo clip của dự án trước sang');
  }],
  ['Dự án mới không xóa trắng dự án đang mở', async () => {
    const c = makeProject('C', [text('c1', 'CLIP CUA C')], [media[1]]);
    await openProject(c);
    await menu('new-project');
    await sleep(300);
    await menu('go-home');
    await sleep(800);
    assert.strictEqual(readJson(c).clips.length, 1);
  }],
  ['Undo và Redo không mất bước cuối', async () => {
    await openProject(makeProject('D', [text('d0', 'goc')]));
    for (const [i, t] of ['B', 'C', 'D'].entries()) await cmd([{ type: 'add_text', text: t, start: 3 + i * 3 }]);
    const names = async () => (await state()).clips.map((x) => x.name).join('+');
    assert.strictEqual(await names(), 'goc+B+C+D');
    await click('btnUndo');
    assert.strictEqual(await names(), 'goc+B+C');
    await click('btnUndo');
    assert.strictEqual(await names(), 'goc+B');
    await click('btnRedo');
    await click('btnRedo');
    assert.strictEqual(await names(), 'goc+B+C+D');
  }],
  ['Auto B-Roll không làm hỏng clip cũ', async () => {
    await openProject(makeProject('E', [text('e1', 'Bí quyết quay video đẹp nhất'), video], media));
    await click('btnAutoBroll');
    const s = await until(async () => { const x = await state(); return x.clips.some((c) => c.track === 'V2') && x; }, 'B-Roll lên V2');
    const v1 = s.clips.find((c) => c.id === 'v1');
    assert.strictEqual(v1.track, 'V1');
    assert.strictEqual(v1.start, 0);
    assert.strictEqual(v1.duration, 2);
    assert(!v1.effect || v1.effect === 'none', `Clip cũ bị gắn hiệu ứng ${v1.effect}`);
  }],
  ['AI chỉ xoay model khi gặp 429 hoặc 503 và đánh dấu model hết lượt', async () => {
    await openTab('text');
    await js(`document.querySelector('[data-textsub="ai"]').click();0`);
    const run = async (errors) => {
      aiErrors = errors;
      aiCalls.length = 0;
      await js(`document.getElementById('aiScriptPrompt').value='xe điện';document.getElementById('aiScriptOutput').value='';document.getElementById('btnGenScriptAi').click();0`);
      return until(() => js(`(()=>{const v=document.getElementById('aiScriptOutput').value;return v&&!v.startsWith('Đang')?v:''})()`), 'AI trả lời');
    };
    assert.strictEqual(await run([429, 503]), 'NOI DUNG AI');
    assert.strictEqual(new Set(aiCalls).size, 3, `Phải qua 3 model khác nhau, ra ${aiCalls}`);
    const good = aiCalls[2];
    assert.strictEqual(await run([]), 'NOI DUNG AI');
    assert.deepStrictEqual(aiCalls, [good], 'Model vừa lỗi phải bị bỏ qua ở lần gọi sau');
    assert.match(await run([400]), /^Lỗi/);
    assert.strictEqual(aiCalls.length, 1, 'Lỗi 400 không được xoay model');
  }],
  ['Dữ liệu dự án độc hại không chạy được mã', async () => {
    const x = '"><img src=x onerror="window.__xss=1">';
    const p = makeProject('F', [{ ...video, id: `v${x}`, name: x, lutName: x, color: x }, { ...text('f1', x), id: `t${x}`, color: x, fontFamily: x }],
      [{ ...media[1], id: `m${x}`, name: x, filePath: `/x/${x}.png` }, { ...media[0], name: x }], { name: x, ratio: x });
    await openProject(p);
    for (const t of await js(`[...document.querySelectorAll('.tool-tab')].map((b)=>b.dataset.tab)`)) await openTab(t);
    const n = await js(`document.querySelectorAll('[data-clip-id]').length`);
    assert(n >= 2, 'Clip phải hiện trên timeline');
    for (let i = 0; i < n; i++) {
      await js(`(()=>{const e=document.querySelectorAll('[data-clip-id]')[${i}];const r=e.getBoundingClientRect();for(const t of ['pointerdown','pointerup'])e.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:r.left+5,clientY:r.top+5}))})()`);
      await sleep(150);
    }
    await menu('go-home');
    await sleep(900);
    assert.strictEqual(await js(`window.__xss||0`), 0);
    assert.strictEqual(await js(`document.querySelectorAll('img[src="x"]').length`), 0);
  }],
  ['Xuất clip nhóm, ẩn lớp và nút tắt tiếng', async () => {
    await openProject(makeProject('G', [
      { id: 'g1', type: 'compound', track: 'V1', name: 'Nhom', start: 0, duration: 4, subClips: [
        { ...video, id: 's1' },
        { ...video, id: 's2', type: 'image', mediaId: 'mi', name: 'blue.png', filePath: file('blue.png'), hasAudio: false, start: 2 }
      ] }
    ], media));
    const r = await cmd([{ type: 'export_video', filename: 'nhom.mp4', width: 180, height: 320 }]);
    const out = path.join(BRIDGE, 'exports', 'nhom.mp4');
    assert(fs.existsSync(out), JSON.stringify(r));
    fs.copyFileSync(out, path.join(TMP, 'nhom.mp4'));
    const on = () => js(`document.getElementById('btnTrackMuteV1').className`);
    const before = await on();
    await click('btnTrackMuteV1');
    assert.notStrictEqual(await on(), before, 'Bấm một lần phải đổi trạng thái đúng một lần');
    await click('btnTrackMuteV1');
    assert.strictEqual(await on(), before);
  }],
  ['Cắt khoảng lặng đúng đoạn nguồn của clip', async () => {
    const c = { ...video, id: 'l1', mediaId: 'ml', name: 'lang.mp4', filePath: file('lang.mp4'), trimStart: 1, duration: 5, sourceDuration: 6 };
    await openProject(makeProject('L', [c, { ...video, id: 'sau', start: 5 }], [...media, { id: 'ml', name: 'lang.mp4', type: 'video', filePath: file('lang.mp4'), duration: 6, hasAudio: true }]));
    await cmd([{ type: 'trim_silence' }]);
    const v = (await state()).clips.filter((x) => x.track === 'V1').sort((x, y) => x.start - y.start);
    const parts = v.filter((x) => x.id !== 'sau');
    const log = JSON.stringify(v.map((x) => [x.id, x.start, x.trimStart, x.duration]));
    assert.strictEqual(parts.length, 2, log);
    assert(Math.abs(parts[0].trimStart - 1) < 0.05 && parts[0].trimStart + parts[0].duration < 2.6, log);
    assert(parts[1].trimStart > 3.4 && parts[1].trimStart < 4.05 && Math.abs(parts[1].trimStart + parts[1].duration - 6) < 0.15, log);
    const next = v.find((x) => x.id === 'sau');
    assert(Math.abs(next.start - (parts[1].start + parts[1].duration)) < 0.05, log);
  }],
  ['Xuất qua cầu nối không ghi ra ngoài thư mục exports', async () => {
    const victim = path.join(TMP, 'quan_trong.mp4');
    fs.writeFileSync(victim, 'GIU NGUYEN');
    await cmd([{ type: 'export_video', filename: '../../../quan_trong.mp4', outputPath: victim, width: 180, height: 320 }]);
    assert.strictEqual(fs.readFileSync(victim, 'utf8'), 'GIU NGUYEN');
  }],
  ['Cầu nối: chờ tệp ghi dở, báo lỗi tệp hỏng, chỉ giữ 50 tệp', async () => {
    const f = path.join(BRIDGE, 'commands', 'dodang.json');
    fs.writeFileSync(f, '{"id":"dodang","actions":[{"type":"pi');
    await sleep(1500);
    assert(fs.existsSync(f), 'Tệp ghi dở phải được để yên');
    fs.writeFileSync(f, '{"id":"dodang","actions":[{"type":"ping"}]}');
    await until(() => fs.existsSync(path.join(BRIDGE, 'results', 'res_dodang.json')), 'lệnh ghi xong được chạy');
    fs.writeFileSync(path.join(BRIDGE, 'commands', 'hong.json'), '{hong');
    await until(() => !fs.existsSync(path.join(BRIDGE, 'commands', 'hong.json')), 'tệp hỏng được dọn');
    for (const d of ['done', 'results', 'snapshots']) assert(fs.readdirSync(path.join(BRIDGE, d)).length <= 52, `${d} chưa được dọn`);
  }],
  ['Khóa API được mã hóa trên đĩa khi máy hỗ trợ', async () => {
    assert.strictEqual(await js(`framelabAPI.getConfig().then((c)=>c.geminiKey)`), 'KHOA-GIA-GEMINI');
    const raw = fs.readFileSync(path.join(userData, 'capcap-config.json'), 'utf8');
    if (require('electron').safeStorage.isEncryptionAvailable()) assert(!raw.includes('KHOA-GIA'), 'Khóa còn nằm dạng chữ');
  }],
  ['CSP không chặn video, ảnh, phông chữ cục bộ', async () => {
    await openProject(makeProject('H', [video, text('h1', 'Chữ')], media));
    await cmd([{ type: 'seek', time: 1 }]);
    await sleep(900);
    const px = await js(`[...document.getElementById('previewCanvas').getContext('2d').getImageData(60,60,1,1).data].join()`);
    assert(/^2[45]\d,/.test(px), `Khung xem trước phải có màu đỏ, ra ${px}`);
    assert.strictEqual(await js(`document.fonts.load("20px 'CapSub 01'",'Aắ').then((f)=>f.length)`), 1, 'Phông phụ đề phải nạp được');
  }],
  ['Cài đặt mở được từ Trang chủ và trình dựng', async () => {
    const press = async (id) => {
      const p = await js(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return{x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
      for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, ...p, button: 'left', clickCount: 1 });
      await sleep(500);
    };
    const open = () => js(`document.getElementById('settingsModal').classList.contains('open')`);
    for (const [id, home] of [['btnSettingsTop', false], ['btnHomeSettings', true]]) {
      if (home) { await menu('go-home'); await sleep(600); }
      await press(id);
      assert.strictEqual(await open(), true, `${id} không mở được Cài đặt`);
      assert(await js(`document.querySelectorAll('#settingsShortcutsList .shortcut-row').length`) > 5, 'Danh sách phím tắt trống');
      assert.match(await js(`document.getElementById('appVersionLabel').textContent`), /^FrameLab v\d+\.\d+\.\d+$/);
      await js(`document.querySelector('[data-close-modal="settingsModal"]').click();0`);
    }
  }],
  ['Thanh trình phát không chồng lên nhau ở mọi cỡ cửa sổ', async () => {
    await openProject(makeProject('K', [video], media));
    await js(`document.querySelectorAll('[data-update-btn]').forEach((b)=>{b.hidden=false;b.textContent='Mở lại để cập nhật'})`);
    for (const w of [1120, 1280, 1440, 1900]) {
      win.setSize(w, 760);
      await sleep(400);
      const bad = await js(`(()=>{const out=[];const col=document.getElementById('playerColumn').getBoundingClientRect();for(const sel of ['.player-footer','.player-column .panel-header','.topbar']){const els=[...document.querySelectorAll(sel+' button,'+sel+' select,'+sel+' .timecode,'+sel+' #playerHeaderTitle')].filter((e)=>e.offsetParent&&!e.closest('.social-preview-menu,.dropdown-menu'));const rs=els.map((e)=>[e.id||e.className,e.getBoundingClientRect()]);for(let i=0;i<rs.length;i++){if(rs[i][1].right>(sel==='.topbar'?innerWidth:col.right)+1||(sel!=='.topbar'&&rs[i][1].left<col.left-1))out.push(rs[i][0]+' tràn');for(let j=i+1;j<rs.length;j++){const a=rs[i][1],b=rs[j][1];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)out.push(rs[i][0]+' đè '+rs[j][0])}}}return out})()`);
      assert.deepStrictEqual(bad, [], `Rộng ${w}`);
    }
    await js(`document.querySelectorAll('[data-update-btn]').forEach((b)=>{b.hidden=true})`);
  }],
  ['Kéo chuột quét chọn nhiều clip, dời cả nhóm, xóa và hoàn tác', async () => {
    await openProject(makeProject('Q', [text('q1', 'MOT', 0), text('q2', 'HAI', 3), { ...video, id: 'q3', start: 0 }, { ...video, id: 'q4', start: 2 }], media));
    const sel = () => js(`[...document.querySelectorAll('.tl-clip.selected')].map((n)=>n.dataset.clipId).sort().join()`);
    const boxOf = (id) => js(`(()=>{const r=document.querySelector('[data-clip-id="${id}"]').getBoundingClientRect();return{x:r.left,y:r.top,r:r.right,b:r.bottom}})()`);
    const mouse = (type, x, y, modifiers = []) => win.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, modifiers });
    const drag = async (x1, y1, x2, y2) => {
      mouse('mouseMove', x1, y1); mouse('mouseDown', x1, y1);
      for (let i = 1; i <= 8; i++) { mouse('mouseMove', x1 + ((x2 - x1) * i) / 8, y1 + ((y2 - y1) * i) / 8, ['leftButtonDown']); await sleep(25); }
      mouse('mouseUp', x2, y2); await sleep(250);
    };
    const a = await boxOf('q2');
    const v = await boxOf('q3');
    await drag(a.r + 60, a.y - 4, v.x + 6, v.y + 12);
    assert.strictEqual(await sel(), 'q1,q2,q3,q4', 'Quét qua cả hai lớp phải chọn đủ 4 clip');
    await drag(a.r + 60, a.y - 4, a.x + 5, a.y + 14);
    assert.strictEqual(await sel(), 'q2', 'Quét một clip chỉ chọn clip đó');
    await js(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'a',code:'KeyA',ctrlKey:true,bubbles:true}));0`);
    assert.strictEqual(await sel(), 'q1,q2,q3,q4', 'Ctrl+A phải chọn tất cả');
    const m = await boxOf('q4');
    await drag(m.x + 40, m.y + 8, m.x + 160, m.y + 8);
    const st = Object.fromEntries((await state()).clips.map((c) => [c.id, c.start]));
    assert(st.q1 > 0.5, `Nhóm phải dời đi, ra ${JSON.stringify(st)}`);
    for (const [id, off] of [['q2', 3], ['q3', 0], ['q4', 2]]) assert(Math.abs(st[id] - st.q1 - off) < 0.02, `Khoảng cách trong nhóm phải giữ nguyên ${JSON.stringify(st)}`);
    await js(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',code:'Delete',bubbles:true}));0`);
    assert.strictEqual((await state()).clips.length, 0, 'Delete phải xóa cả nhóm');
    await click('btnUndo');
    assert.strictEqual((await state()).clips.length, 4, 'Một lần hoàn tác phải trả lại đủ');
  }],
  ['Đổi phông, cỡ, hiệu ứng đồng bộ cả lớp chữ', async () => {
    const p = makeProject('S', [text('s1', 'MOT', 0), text('s2', 'HAI', 3), { ...text('s3', 'BA', 0), track: 'T2' }]);
    await openProject(p);
    const pick = (id) => js(`(()=>{const e=document.querySelector('[data-clip-id="${id}"]');const r=e.getBoundingClientRect();for(const t of ['pointerdown','pointerup'])e.dispatchEvent(new PointerEvent(t,{bubbles:true,button:0,clientX:r.left+12,clientY:r.top+8}))})()`);
    const set = (id, v, ev) => js(`(()=>{const e=document.getElementById('${id}');e.value='${v}';e.dispatchEvent(new Event('${ev}'))})()`);
    const read = async () => { await menu('go-home'); await sleep(700); const d = readJson(p); await openProject(p); return Object.fromEntries(d.clips.map((c) => [c.id, c])); };
    await pick('s1');
    await set('inspTextFont', 'Lobster', 'change');
    await set('inspFontSize', '77', 'input');
    let c = await read();
    assert.deepStrictEqual([c.s1, c.s2, c.s3].map((x) => `${x.fontFamily}${x.fontSize}`), ['Lobster77', 'Lobster77', 'Anton40'], 'Chỉ lớp T1 đổi theo');
    assert.strictEqual(c.s2.text, 'HAI', 'Nội dung chữ không được đổi');
    await pick('s1');
    await js(`document.getElementById('chkSyncText').click();0`);
    await set('inspFontSize', '50', 'input');
    c = await read();
    assert.deepStrictEqual([c.s1.fontSize, c.s2.fontSize], [50, 77], 'Tắt đồng bộ thì chỉ đổi một chữ');
    await pick('s1');
    await js(`document.getElementById('chkSyncText').click();0`);
    await js(`document.querySelector('[data-ttab="effects"]').click();0`);
    await js(`document.querySelector('#inspectorBody [data-capanim="typewriter"]').click();0`);
    c = await read();
    assert.deepStrictEqual([c.s1.captionAnim, c.s2.captionAnim], ['typewriter', 'typewriter']);
    await openTab('captions');
    assert.strictEqual(await js(`document.querySelectorAll('#mediaBody [data-capanim]').length`), 0, 'Hiệu ứng chữ không còn nằm trong Chú thích');
  }],
  ['Chữ mới và chú thích là văn bản thuần, kéo hẹp thì xuống dòng', async () => {
    const p = makeProject('PT', [{ ...video, duration: 6 }], media);
    await openProject(p);
    await openTab('text');
    await js(`document.querySelector('[data-textsub="fonts"]').click();0`);
    assert.strictEqual(await js(`document.querySelectorAll('#mediaBody [data-json-tpl]').length`), 0, 'Hàng mẫu Hook Đậm đã bỏ');
    await js(`document.querySelector('[data-pick-font="Lobster"]').click();0`);
    await openTab('captions');
    await click('btnAddManualCaption');
    await js(`document.querySelector('[data-ttab="style"]').click();0`);
    await js(`(()=>{const e=document.getElementById('inspTextContent');e.value='Văn bản dài để thử xuống dòng';e.dispatchEvent(new Event('input'));const w=document.getElementById('inspWrapWidth');w.value=30;w.dispatchEvent(new Event('input'))})()`);
    await sleep(300);
    await menu('go-home');
    await sleep(700);
    const made = readJson(p).clips.filter((c) => c.type === 'text');
    assert.strictEqual(made.length, 2);
    for (const c of made) assert.deepStrictEqual([c.captionAnim, c.karaoke, c.strokeWidth, c.bgColor, c.shadow], ['none', false, 0, '', ''], JSON.stringify(c));
    assert(made.some((c) => c.wrapWidth === 30));
  }],
  ['Xuất từ giao diện: thư mục mặc định, thanh %, báo xong, không ghi đè', async () => {
    await openProject(makeProject('X', [{ ...video, duration: 2 }], media));
    const seen = [];
    for (const want of ['Thu/xuat.mp4', 'Thu/xuat (1).mp4']) {
      await click('btnExportTop');
      await sleep(900);
      await js(`(()=>{const n=document.getElementById('exportNameInput');n.value='Thu/xuat';n.dispatchEvent(new Event('input'))})()`);
      await sleep(600);
      const file = path.join(DRAFT, 'Video-xuat', want.replace('/', '_'));
      assert.strictEqual(await js(`document.getElementById('exportPathInput').value`), file);
      await click('btnStartExport');
      const run = () => js(`(()=>{const b=document.getElementById('exportProgressBox');return {s:b.dataset.state,h:b.offsetHeight,l:document.getElementById('exportProgressLabel').textContent,p:document.getElementById('exportProgressPct').textContent,t:document.getElementById('btnExportTop').textContent.trim()}})()`);
      const done = await until(async () => { const r = await run(); seen.push(r); return r.s === 'done' ? r : null; }, 'xuất xong', 90000);
      assert(/^Đã xuất xong/.test(done.l) && done.t === 'Xuất', JSON.stringify(done));
      assert(fs.statSync(file).size > 1000);
      await js(`document.querySelector('[data-close-modal="exportModal"]').click();0`);
    }
    const running = seen.filter((r) => r.s === 'run');
    assert(running.length > 0 && running.every((r) => r.h > 20 && /^Đã chạy \d\d:\d\d/.test(r.l) && /%$/.test(r.p) && /^Xuất \d+%$/.test(r.t)), JSON.stringify(running.slice(0, 3)));
  }],
  ['Thêm nhạc, hiệu ứng âm thanh, nhãn dán có sẵn rồi xuất video', async () => {
    await openProject(makeProject('T', [{ ...video, hasAudio: true }], media));
    await openTab('audio');
    await js(`document.querySelector('#mediaBody [data-add]').click();0`);
    await until(async () => (await state()).clips.length === 2, 'thêm nhạc');
    await js(`document.querySelector('[data-audiosub="sfx"]').click();0`);
    await js(`document.querySelector('#mediaBody [data-add]').click();0`);
    await until(async () => (await state()).clips.length === 3, 'thêm hiệu ứng âm thanh');
    await openTab('stickers');
    await js(`document.querySelector('.sticker-cell[data-row="e_1f525"]').click();0`);
    const s = await until(async () => { const x = await state(); return x.clips.length === 4 && x; }, 'thêm nhãn dán');
    assert.deepStrictEqual(s.clips.map((x) => x.track).sort(), ['A1', 'A2', 'V1', 'V2']);
    const r = await cmd([{ type: 'export_video', filename: 'thuvien.mp4', width: 180, height: 320 }]);
    assert(fs.existsSync(path.join(BRIDGE, 'exports', 'thuvien.mp4')), JSON.stringify(r).slice(0, 300));
    fs.copyFileSync(path.join(BRIDGE, 'exports', 'thuvien.mp4'), path.join(TMP, 'thuvien.mp4'));
  }],
  ['Phát qua nhiều clip cùng nguồn không tua lại, không chớp đen', async () => {
    const parts = [0, 1, 2, 3].map((i) => ({ ...video, id: `p${i}`, start: i, duration: 1, trimStart: [0, 1.5, 0.5, 1][i] }));
    await openProject(makeProject('U', parts, media));
    await cmd([{ type: 'seek', time: 0 }]);
    await sleep(700);
    const r = await js(`new Promise((done)=>{
      const d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime');let seeks=0,black=0,frames=0,back=0,last=0;const t0=performance.now();
      Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{get(){return d.get.call(this)},set(v){if(!this.paused)seeks++;d.set.call(this,v)},configurable:true});
      const cv=document.getElementById('previewCanvas');const cx=cv.getContext('2d');
      const tick=()=>{const p=cx.getImageData(cv.width/2,cv.height/2,1,1).data;frames++;if(p[0]<100)black++;
        const x=new DOMMatrix(getComputedStyle(document.getElementById('playhead')).transform).e;if(x<last-0.5)back++;last=x;
        if(performance.now()-t0<3400)requestAnimationFrame(tick);else{Object.defineProperty(HTMLMediaElement.prototype,'currentTime',d);document.getElementById('btnPlayPause').click();done({seeks,black,frames,back})}};
      document.getElementById('btnPlayPause').click();requestAnimationFrame(tick)})`);
    console.log(`UI_INFO phát: ${JSON.stringify(r)}`);
    assert.strictEqual(r.black, 0, `Có ${r.black} khung đen khi qua clip`);
    assert.strictEqual(r.back, 0, 'Kim phát không được chạy lùi');
    assert(r.seeks <= 1, `Đang phát mà vẫn tua ${r.seeks} lần`);
  }],
  ['Ghi màn hình: đổi nguồn, tạm dừng, thanh điều khiển nổi', async () => {
    await openProject(makeProject('W', []));
    await openTab('media');
    await click('qcScreenRec');
    await until(() => js(`document.querySelectorAll('[data-screen-src]').length`), 'danh sách màn hình');
    for (const id of ['chkScreenMic', 'chkScreenSystem', 'chkScreenCam', 'chkScreenMinOnRec']) await js(`document.getElementById('${id}').checked=${id === 'chkScreenMinOnRec'};0`);
    await click('btnStartScreenRec');
    const bar = await until(() => BrowserWindow.getAllWindows().find((w) => /rec-bar/.test(w.webContents.getURL())), 'thanh điều khiển');
    const barJs = (c) => bar.webContents.executeJavaScript(c, true);
    const clock = () => barJs(`document.getElementById('time').textContent`);
    await until(async () => /^00:0[1-9]/.test(await clock()), 'đồng hồ chạy');
    await barJs(`document.getElementById('swap').click();0`);
    await until(() => barJs(`document.querySelectorAll('#list img').length`), 'danh sách nguồn trong thanh nổi');
    await barJs(`document.querySelector('#list img').parentElement.click();0`);
    await sleep(900);
    await barJs(`document.getElementById('pause').click();0`);
    await sleep(500);
    const t1 = await clock();
    await sleep(1500);
    assert.strictEqual(await clock(), t1, 'Tạm dừng thì đồng hồ phải đứng');
    await barJs(`document.getElementById('pause').click();0`);
    await sleep(1200);
    await barJs(`document.getElementById('stop').click();0`);
    const s = await until(async () => { const x = await state(); return x.clips.length === 1 && x; }, 'bản ghi vào Timeline', 30000);
    assert(s.clips[0].duration > 2 && s.clips[0].duration < 12, `Thời lượng bản ghi ${s.clips[0].duration}`);
    assert.strictEqual(BrowserWindow.getAllWindows().length, 1, 'Thanh nổi phải đóng lại');
    assert.strictEqual(win.isMinimized(), false, 'FrameLab phải hiện lại');
  }],
  ['Toàn màn hình có thanh phát, tua được và thoát được', async () => {
    await openProject(makeProject('FS', [{ ...video, duration: 4 }], media));
    const on = () => js(`Boolean(document.fullscreenElement)`);
    await js(`document.getElementById('btnFullscreenPreview').click();0`);
    await until(on, 'vào toàn màn hình', 8000);
    await sleep(400);
    await js(`(()=>{const f=document.getElementById('fsSeek');f.value=500;f.dispatchEvent(new Event('input'));f.dispatchEvent(new Event('change'))})()`);
    const r = await js(`(()=>{const b=document.querySelector('.fs-bar').getBoundingClientRect(),c=document.getElementById('previewCanvas').getBoundingClientRect();return{bar:b.width>300&&b.height>40,full:Math.abs(c.height-innerHeight)<2,t:document.getElementById('fsCur').textContent}})()`);
    if (process.env.FRAMELAB_SHOT) fs.writeFileSync(process.env.FRAMELAB_SHOT, (await win.webContents.capturePage()).toPNG());
    assert.deepStrictEqual(r, { bar: true, full: true, t: '00:00:02:00' });
    await js(`document.getElementById('fsExit').click();0`);
    await until(async () => !(await on()), 'thoát toàn màn hình', 8000);
  }],
  ['Lọc phương tiện theo Ảnh, Video, Âm thanh', async () => {
    const one = (id, type) => ({ ...media[0], id, type, name: `${id}.x` });
    await openProject(makeProject('L', [], [one('v1', 'video'), one('v2', 'video'), one('i1', 'image'), one('a1', 'audio')]));
    await openTab('media');
    const shown = async (t) => { await js(`(()=>{const e=document.getElementById('mediaTypeFilter');e.value='${t}';e.dispatchEvent(new Event('change'))})()`); return js(`[...document.querySelectorAll('#mediaBody .media-card')].map((c) => c.dataset.mid).join()`); };
    assert.deepStrictEqual([await shown('image'), await shown('video'), await shown('audio'), await shown('all')], ['i1', 'v1,v2', 'a1', 'v1,v2,i1,a1']);
  }],
  ['Chọn nhiều tệp bằng Shift, quét chuột rồi kéo cả nhóm vào timeline', async () => {
    const one = (id, type) => ({ ...media[0], id, type, name: `${id}.x`, duration: 1 });
    const p = makeProject('M', [], [...Array.from({ length: 30 }, (_, i) => one(`k${i}`, 'image')), one('au', 'audio')]);
    await openProject(p);
    await openTab('media');
    const sel = () => js(`[...document.querySelectorAll('#mediaBody .media-card.selected')].map((c) => c.dataset.mid).join()`);
    const click = (id, extra) => js(`document.querySelector('[data-mid="${id}"]').dispatchEvent(new MouseEvent('click',{bubbles:true,${extra || ''}}));0`);
    await click('k0');
    await click('k3', 'shiftKey:true');
    await click('k5', 'shiftKey:true');
    assert.strictEqual(await sel(), 'k0,k3,k5');
    await click('k3', 'shiftKey:true');
    assert.strictEqual(await sel(), 'k0,k5', 'Shift bấm lại thì bỏ chọn');
    // Quét chuột thật từ lề trái qua hai hàng đầu
    const g = await js(`(()=>{const a=document.querySelector('.media-content').getBoundingClientRect(),q=(i)=>document.querySelector('[data-mid="k'+i+'"]').getBoundingClientRect();return{x:a.left+4,y:q(0).top+4,r:q(1).left+10,b:q(1).bottom-5}})()`);
    const mouse = (type, x, y, m = []) => win.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, modifiers: m });
    mouse('mouseMove', g.x, g.y); mouse('mouseDown', g.x, g.y);
    for (let i = 1; i <= 6; i++) { mouse('mouseMove', g.x + ((g.r - g.x) * i) / 6, g.y + ((g.b - g.y) * i) / 6, ['leftButtonDown']); await sleep(25); }
    mouse('mouseUp', g.r, g.b);
    await sleep(200);
    assert.strictEqual(await sel(), 'k0,k1', 'Quét chuột chọn đúng tệp chạm khung');
    await click('au', 'ctrlKey:true');
    await js(`(()=>{const dt=new DataTransfer();document.querySelector('[data-mid="k1"]').dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));const l=document.querySelector('.track-lane[data-track="V1"]'),b=l.getBoundingClientRect();l.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:b.left,clientY:b.top+5}))})()`);
    const st = (await state()).clips.map((c) => [c.mediaId, c.track, c.start]);
    assert.deepStrictEqual(st, [['k0', 'V1', 0], ['k1', 'V1', 1], ['au', 'A1', 0]]);
  }],
  ['Bấm chọn trong mọi bảng không làm nhảy vị trí cuộn', async () => {
    const one = (id) => ({ ...media[0], id, type: 'image', name: `${id}.x`, duration: 1 });
    await openProject(makeProject('SC', [{ ...video, duration: 4 }, text('t1', 'MOT', 0), text('t2', 'HAI', 2)], [...media, ...Array.from({ length: 60 }, (_, i) => one(`z${i}`))]));
    win.setSize(1200, 700);
    await sleep(300);
    const pick = (id) => js(`(()=>{const e=document.querySelector('[data-clip-id="${id}"]');const r=e.getBoundingClientRect();for(const t of ['pointerdown','pointerup'])e.dispatchEvent(new PointerEvent(t,{bubbles:true,button:0,clientX:r.left+12,clientY:r.top+8}))})()`);
    const probe = (root, target) => js(`(async()=>{const root=document.querySelector('${root}');const sc=[root,...root.querySelectorAll('*')].filter((e)=>e.scrollHeight>e.clientHeight+30&&/auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];if(!sc)return'khong cuon';sc.scrollTop=9999;const at=sc.scrollTop;const list=[...root.querySelectorAll('${target}')];if(!list.length)return'thieu nut';list[list.length-1].click();await new Promise((r)=>setTimeout(r,500));const now=[root,...root.querySelectorAll('*')].filter((e)=>e.scrollHeight>e.clientHeight+30&&/auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];return Math.abs(now.scrollTop-at)<3?'ok':at+' -> '+now.scrollTop})()`);
    const res = {};
    await openTab('media'); res.media = await probe('#mediaBody', '.media-card');
    await openTab('audio'); await js(`document.querySelector('[data-audiosub="sfx"]').click();0`); res.amThanh = await probe('#mediaBody', '.bgm-play-btn');
    await pick('t1');
    await openTab('text'); await js(`document.querySelector('[data-textsub="fonts"]').click();0`); res.phong = await probe('#mediaBody', '[data-pick-font]');
    await js(`document.querySelector('[data-textsub="effects"]').click();0`); res.hieuUngChu = await probe('#mediaBody', '[data-capanim]');
    await js(`document.querySelector('[data-ttab="style"]').click();0`); res.chiTiet = await probe('#inspectorBody', '[data-tpreset]');
    await pick(video.id);
    await openTab('effects'); res.hieuUng = await probe('#mediaBody', 'button');
    await openTab('transitions'); res.chuyenTiep = await probe('#mediaBody', 'button');
    await openTab('filters'); res.boLoc = await probe('#mediaBody', '[data-filter]');
    await openTab('stickers'); res.nhanDan = await probe('#mediaBody', '.sticker-cell');
    win.setSize(1440, 860);
    assert(Object.values(res).every((v) => v === 'ok' || v === 'khong cuon') && res.media === 'ok', JSON.stringify(res));
    console.log(`UI_INFO cuộn: ${JSON.stringify(res)}`);
  }],
  ['Dấu sao ghim lên đầu, nhãn dán không chui vào kho phương tiện', async () => {
    const p = makeProject('SAO', [{ ...video, duration: 4 }], media);
    await openProject(p);
    const pane = { am: ['audio', '[data-audiosub="music"]', '.bgm-row'], sfx: ['audio', '[data-audiosub="sfx"]', '.bgm-row'], phong: ['text', '[data-textsub="fonts"]', '.font-card'], fx: ['text', '[data-textsub="effects"]', '[data-capanim]'], dan: ['stickers', '', '.sticker-cell'], hu: ['effects', '', '[data-effect]'], ct: ['transitions', '', '[data-trans]'], loc: ['filters', '', '[data-filter]'] };
    for (const [k, [tab, sub, card]] of Object.entries(pane)) {
      await openTab(tab);
      if (sub) await js(`document.querySelector('${sub}').click();0`);
      const top = () => js(`document.querySelector('#mediaBody ${card} [data-fav]').dataset.fav`);
      const first = await top();
      const want = await js(`(()=>{const l=document.querySelectorAll('#mediaBody ${card} [data-fav]');const f=l[4].dataset.fav;l[4].click();return f})()`);
      assert.strictEqual(await top(), want, `${k}: phải lên đầu`);
      assert.strictEqual((await state()).clips.length, 1, `${k}: bấm sao không được chèn hay áp dụng`);
      const saved = readJson(path.join(userData, 'capcap-config.json')).settings.favorites;
      assert(Object.values(saved).flat().includes(want.slice(want.indexOf(':') + 1)), 'Phải lưu lại');
      await js(`document.querySelector('#mediaBody ${card} [data-fav]').click();0`);
      assert.strictEqual(await top(), first, `${k}: bỏ sao thì về chỗ cũ`);
    }
    await openTab('stickers');
    await js(`document.querySelector('.sticker-cell').click();0`);
    await until(async () => (await state()).clips.length === 2, 'chèn nhãn dán');
    await openTab('media');
    assert.strictEqual(await js(`document.querySelectorAll('#mediaBody .media-card').length`), media.length, 'Kho chỉ có tệp của người dùng');
    await menu('go-home'); await sleep(700); await openProject(p); await openTab('media');
    assert.strictEqual(await js(`document.querySelectorAll('#mediaBody .media-card').length`), media.length, 'Mở lại dự án cũng vậy');
  }],
  ['Gói mẫu mở rộng: chuyển tiếp, hiệu ứng, bộ lọc, chữ xuất khớp xem trước', async () => {
    const shot = (i, o) => ({ id: `g${i}`, mediaId: i % 2 ? 'mi' : 'mv', type: i % 2 ? 'image' : 'video', track: 'V1', name: 'g', filePath: file(i % 2 ? 'blue.png' : 'red.mp4'), start: i, trimStart: 0, duration: 1, sourceDuration: 3, speed: 1, scale: 100, volume: 100, hasAudio: !(i % 2), effect: 'none', ...o });
    await openProject(makeProject('GOI', [shot(0, { effect: 'o_confetti' }), shot(1, { transition: 't2_torn', filterPreset: 'x_swap' }), shot(2, { transition: 't2_deck', effect: 'm_jelly' }), shot(3, { transition: 't2_vortex', effect: 'o_viewfinder' }), { ...text('gt', 'Xin chào bạn'), duration: 4, captionAnim: 'ch_popup', color: '#ffffff', yPos: 50 }], media));
    for (const [i, t] of [0.5, 1.2, 2.2, 3.1, 3.7].entries()) await cmd([{ type: 'capture_snapshot', time: t, filename: `goi${i}.jpg` }]);
    const r = await cmd([{ type: 'export_video', filename: 'goi.mp4', width: 360, height: 640 }]);
    assert(r.artifacts.exports.length === 1, JSON.stringify(r).slice(0, 400));
    for (const f of ['goi.mp4', 'goi0.jpg', 'goi1.jpg', 'goi2.jpg', 'goi3.jpg', 'goi4.jpg']) fs.copyFileSync(path.join(BRIDGE, f.endsWith('jpg') ? 'snapshots' : 'exports', f), path.join(TMP, f));
    for (const [tab, n] of [['effects', 309], ['transitions', 800], ['filters', 301]]) {
      await openTab(tab);
      assert.strictEqual(await js(`document.querySelectorAll('.preset-grid-compact .preset-card-rich').length`), n);
    }
    await menu('go-home'); await sleep(500);
  }],
  ['Ô mẫu: có ảnh sẵn, chọn mẫu không dựng lại danh sách, rê chuột chỉ chạy một ô', async () => {
    await openProject(makeProject('OM', [{ ...video, duration: 3 }], media));
    await openTab('text');
    await js(`document.querySelector('[data-textsub="motion"]').click();window._luoi=document.querySelector('.motion-grid');window._luoi.children[9].click();0`);
    await until(() => js(`document.querySelectorAll('.tl-clip.text').length===1`), 'thêm motion');
    await sleep(300);
    assert(await js(`window._luoi.isConnected && document.querySelector('.motion-grid')===window._luoi && window._luoi.querySelectorAll('.active').length===1 && window._luoi.children[9].classList.contains('active')`), 'Danh sách phải được giữ nguyên');
    assert.strictEqual(await js(`[...document.querySelectorAll('.live-thumb')].filter((e) => !e.style.backgroundImage).length`), 0);
    // Hai ô nhập là một nội dung, dòng phụ viết thêm không được mất
    const go = (id, v) => js(`{const e=document.getElementById('${id}');e.focus();e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))}0`);
    const o = () => js(`['inspTextContent','inpMotionLines','inpMotionSub'].map((i)=>document.getElementById(i).value).concat(document.querySelector('.tl-clip.text').textContent.replace(/\\s+/g,' ').trim())`);
    await js(`window._luoi.children[1].click();0`); await sleep(300);
    await go('inpMotionLines', 'CHÚC MỪNG\nNĂM MỚI'); await go('inpMotionSub', 'Hành trình vươn tới');
    let v = await o();
    assert(v[0] === 'CHÚC MỪNG\nNĂM MỚI' && v[3].includes('CHÚC MỪNG NĂM MỚI'), JSON.stringify(v));
    await go('inspTextContent', ''); await go('inspTextContent', 'Xuân sang rực rỡ');
    v = await o();
    assert(v[1] === 'Xuân sang\nrực rỡ' && v[2] === 'Hành trình vươn tới' && v[3].includes('Xuân sang rực rỡ'), JSON.stringify(v));
    await js(`window._luoi.children[2].click();0`); await sleep(300);
    assert.strictEqual((await o())[2], 'Hành trình vươn tới', 'Đổi mẫu phải giữ dòng phụ');
    await js(`for (const i of [4, 7]) window._luoi.children[i].dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));0`);
    await until(() => js(`document.querySelectorAll('.live-thumb canvas').length===1 && window._luoi.children[7].contains(document.querySelector('.live-thumb canvas'))`), 'chạy thử ô đang rê');
    await js(`document.body.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));0`);
    assert.strictEqual(await js(`document.querySelectorAll('.live-thumb canvas').length`), 0);
    await menu('go-home'); await sleep(500);
  }],
  ['Tách chú thích dài thành câu 4–6 chữ, giữ lời, giữ kiểu, nối liền thời gian', async () => {
    const cap = (id, words, start, duration) => ({ ...text(id, words, start), duration, caption: true, color: '#ffcc00', yPos: 60 });
    const long = 'Lời yêu thương chưa từng muốn nói rằng';
    const p = makeProject('TC', [{ ...video, duration: 7 }, cap('cap_1', long, 0, 4), cap('cap_2', 'Đang vô đềm câu ca', 4, 2), { ...text('tieu_de', 'Tiêu đề dài hơn sáu chữ thì vẫn giữ nguyên', 0), track: 'T2' }], media);
    const read = () => readJson(p).clips.filter((c) => c.caption).sort((a, b) => a.start - b.start);
    await openProject(p);
    await openTab('captions');
    // AI đổi lời thì bỏ, dùng cách ngắt có sẵn
    aiReply = () => '[["Lời yêu thương ơi","chưa từng muốn nói"]]';
    await click('btnSplitCaptions');
    await until(() => js(`document.querySelectorAll('.tl-clip.text').length===4`), 'tách câu');
    aiReply = () => '[["Lời yêu thương chưa","từng muốn nói rằng"]]';
    await js(`document.getElementById('btnUndo').click();0`);
    await until(() => js(`document.querySelectorAll('.tl-clip.text').length===3`), 'hoàn tác');
    await click('btnSplitCaptions');
    await until(() => js(`document.querySelectorAll('.tl-clip.text').length===4`), 'tách theo AI');
    aiReply = null;
    await menu('go-home'); await sleep(700);
    const caps = read();
    assert.deepStrictEqual(caps.map((c) => c.text), ['Lời yêu thương chưa', 'từng muốn nói rằng', 'Đang vô đềm câu ca']);
    assert(Math.abs(caps[0].start + caps[0].duration - caps[1].start) < 0.002 && Math.abs(caps[1].start + caps[1].duration - 4) < 0.002, 'Các câu phải nối liền');
    assert(caps.every((c) => c.color === '#ffcc00' && c.yPos === 60) && caps[0].id !== caps[1].id);
  }],
  ['Motion Graphics: áp cả lớp, AI sắp chữ không được đổi lời, xuất khớp xem trước', async () => {
    const cap = (id, words, start) => ({ ...text(id, words, start), duration: 2, color: '#ffffff', yPos: 50 });
    const p = makeProject('MG', [{ ...video, duration: 4 }, cap('cap_1', 'Đang vô đềm câu ca', 0), cap('cap_2', 'Chẳng có ai mong chờ', 2)], media);
    await openProject(p);
    await js(`(()=>{const e=document.querySelector('[data-clip-id="cap_1"]');const r=e.getBoundingClientRect();for(const t of ['pointerdown','pointerup'])e.dispatchEvent(new PointerEvent(t,{bubbles:true,button:0,clientX:r.left+12,clientY:r.top+8}))})()`);
    await openTab('text');
    aiReply = (q) => { assert.strictEqual(JSON.parse(q.prompt).length, 2); return '[{"i":0,"lines":["Đang vô đềm"],"sub":"câu ca"},{"i":1,"lines":["Chẳng ai"],"sub":"chờ mong"}]'; };
    await js(`document.querySelector('[data-textsub="motion"]').click();0`);
    await js(`document.querySelector('[data-motion="drop_shadow"]').click();0`);
    await until(() => js(`document.getElementById('btnMotionAi')&&!document.getElementById('btnMotionAi').disabled&&document.getElementById('inpMotionLines').value==='Đang vô đềm'`), 'AI sắp chữ');
    aiReply = null;
    await cmd([{ type: 'capture_snapshot', time: 1.2, filename: 'mg.jpg' }]);
    const r = await cmd([{ type: 'export_video', filename: 'mg.mp4', width: 540, height: 960 }]);
    assert(r.artifacts.exports.length === 1, JSON.stringify(r).slice(0, 400));
    for (const f of ['mg.mp4', 'mg.jpg']) fs.copyFileSync(path.join(BRIDGE, f.endsWith('jpg') ? 'snapshots' : 'exports', f), path.join(TMP, f));
    const built = () => fs.readdirSync(path.join(DRAFT, 'Tai-nguyen', 'Giong-ghi-am')).filter((f) => /^motion_/.test(f)).length;
    const before = built();
    await cmd([{ type: 'export_video', filename: 'mg2.mp4', width: 540, height: 960 }]);
    assert.strictEqual(built(), before, 'Xuất lại phải dùng tệp đã dựng');
    await menu('go-home'); await sleep(700);
    const c = Object.fromEntries(readJson(p).clips.map((x) => [x.id, x]));
    assert.deepStrictEqual([c.cap_1.mg.lines, c.cap_1.mg.sub], [['Đang vô đềm'], 'câu ca']);
    assert.strictEqual(`${c.cap_2.mg.lines.join(' ')} ${c.cap_2.mg.sub}`, 'Chẳng có ai mong chờ', 'AI đổi lời thì phải bỏ, giữ nguyên câu gốc');
    await openProject(p);
    assert.strictEqual((await js(`document.querySelectorAll('.tl-clip.text').length`)), 2);
  }],
  ['Phông và motion của người dùng, mẫu phối phông: chọn, sửa, xuất khớp xem trước', async () => {
    const base = path.join(__dirname, '..', '..', 'assets', 'fonts-them');
    const mov = path.join(TMP, 'piklab-o-do-9x16.mov');
    require('child_process').execFileSync(require('../../electron/ffmpeg-engine').resolveBinary('ffmpeg'), ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=black@0:s=360x640:d=2:r=30,format=rgba,drawbox=x=0:y=0:w=180:h=640:color=blue@1:replace=1:t=fill', '-c:v', 'png', mov]);
    const p = makeProject('PH', [{ ...video, duration: 4 }], media);
    await openProject(p);
    await openTab('text');
    await js(`document.querySelector('[data-textsub="fonts"]').click();0`);
    assert(await js(`document.querySelectorAll('.font-card').length`) >= 284, 'Phải hiện đủ phông');
    nextOpen = path.join(base, fs.readdirSync(base).find((f) => /ttf$/.test(f)));
    await js(`document.getElementById('btnAddFonts').click();0`);
    await until(() => js(`document.querySelectorAll('[data-font-del]').length === 1`), 'thêm phông của người dùng');
    await js(`document.querySelector('[data-pick-font]').click();0`);
    await until(() => js(`document.querySelectorAll('.tl-clip.text').length === 1`), 'thêm chữ bằng phông mới');
    await js(`document.querySelector('[data-textsub="motion"]').click();0`);
    await sleep(300);
    await js(`document.querySelector('[data-motion="duo_vang_kim_luot_sang"]').click();0`);
    await until(() => js(`Boolean(document.getElementById('inpMotionText') && document.getElementById('selMotionFont2'))`), 'ô sửa chữ và phông phụ');
    await js(`(() => { const t = document.getElementById('inpMotionText'); t.value = 'Dòng dẫn\\nChữ chính'; t.dispatchEvent(new Event('input')); const f = document.getElementById('selMotionFont2'); f.value = 'Pacifico'; f.dispatchEvent(new Event('change')); })();0`);
    nextOpen = mov;
    await js(`document.getElementById('btnMotionMine').click();0`);
    await until(() => js(`document.querySelectorAll('[data-mine]').length === 1`), 'thêm motion của người dùng', 30000);
    await js(`document.querySelector('[data-mine]').click();0`);
    nextOpen = '';
    await sleep(900);
    await cmd([{ type: 'capture_snapshot', time: 1, filename: 'ph.jpg' }]);
    const r = await cmd([{ type: 'export_video', filename: 'ph.mp4', width: 540, height: 960 }]);
    assert(r.artifacts.exports.length === 1, JSON.stringify(r).slice(0, 400));
    for (const f of ['ph.mp4', 'ph.jpg']) fs.copyFileSync(path.join(BRIDGE, f.endsWith('jpg') ? 'snapshots' : 'exports', f), path.join(TMP, f));
    await menu('go-home'); await sleep(700);
    const t = readJson(p).clips.find((c) => c.type === 'text');
    assert(t.text === 'Dòng dẫn\nChữ chính' && t.mg.font2 === 'Pacifico' && t.mg.tpl === 'duo_vang_kim_luot_sang', JSON.stringify(t.mg));
  }],
  ['Chú thích di chuyển cùng nhau khi bật đồng bộ, tách riêng khi tắt', async () => {
    const cap = (id, start, o = {}) => ({ ...text(id, id, start), yPos: 78, posX: 0, posY: 0, ...o });
    const p = makeProject('DB', [{ ...video, duration: 6 }, cap('cap_1', 0), cap('cap_2', 2), cap('cap_3', 4), cap('le', 0, { track: 'T2', yPos: 20 })], media);
    await openProject(p);
    await openTab('captions');
    assert.strictEqual(await js(`document.getElementById('chkSyncCaption').checked`), true);
    const drag = async (dy) => {
      const b = await js(`(()=>{const r=document.getElementById('previewCanvas').getBoundingClientRect();return{x:r.left+r.width/2,t:r.top,h:r.height}})()`);
      const c = readJson(p).clips.find((x) => x.id === 'cap_1');
      const y = b.t + b.h * 0.78 + ((Number(c.posY) || 0) / 960) * b.h;
      const m = (type, yy, mod = []) => win.webContents.sendInputEvent({ type, x: Math.round(b.x), y: Math.round(yy), button: 'left', clickCount: 1, modifiers: mod });
      m('mouseMove', y); m('mouseDown', y);
      for (let i = 1; i <= 6; i++) { m('mouseMove', y + (dy * i) / 6, ['leftButtonDown']); await sleep(30); }
      m('mouseUp', y + dy);
      await sleep(300);
      await menu('go-home'); await sleep(700);
      const d = Object.fromEntries(readJson(p).clips.map((x) => [x.id, x.posY]));
      await openProject(p);
      return d;
    };
    let d = await drag(-60);
    assert(d.cap_1 < -20 && d.cap_2 === d.cap_1 && d.cap_3 === d.cap_1 && !d.le, `Bật đồng bộ: ${JSON.stringify(d)}`);
    await openTab('captions');
    await js(`document.getElementById('chkSyncCaption').click();0`);
    const before = d.cap_2;
    d = await drag(-60);
    assert(d.cap_1 < before - 20 && d.cap_2 === before && d.cap_3 === before, `Tắt đồng bộ: ${JSON.stringify(d)}`);
    await openTab('captions');
    await js(`document.getElementById('chkSyncCaption').click();0`);
  }],
  ['Tỷ lệ khung hình mới dùng được từ xem trước tới tệp xuất', async () => {
    const p = makeProject('TL', [{ ...video, duration: 1 }], media);
    await openProject(p);
    const n = await js(`document.getElementById('ratioSelect').options.length`);
    assert(n >= 15 && !(await js(`Boolean(document.getElementById('btnSafeZone'))`)));
    assert(await js(`document.getElementById('ratioSelect').closest('.player-footer')&&document.getElementById('previewQualSelect').closest('.player-footer')?1:0`));
    await js(`(()=>{const e=document.getElementById('ratioSelect');e.value='21:9';e.dispatchEvent(new Event('change'))})()`);
    assert.deepStrictEqual(await js(`[document.getElementById('previewCanvas').width,document.getElementById('previewCanvas').height]`), [1120, 480]);
    await js(`document.getElementById('exportResSelect').value='480';0`);
    await cmd([{ type: 'export_video', filename: 'rong.mp4' }]);
    const info = await require(path.join(APP, 'electron', 'ffmpeg-engine.js')).probeMedia(path.join(BRIDGE, 'exports', 'rong.mp4'));
    assert.deepStrictEqual([info.width, info.height], [1120, 480]);
    await js(`document.getElementById('exportResSelect').value='1080';0`);
    await menu('go-home'); await sleep(700);
    assert.strictEqual(readJson(p).project.ratio, '21:9', 'Lưu rồi mở lại phải giữ tỷ lệ');
  }],
  ['Giọng đọc: miễn phí và API Key nằm cùng chỗ, đặt vào A1', async () => {
    await openProject(makeProject('TT', [text('cap_a', 'Xin chào', 1)], []));
    await openTab('audio');
    await js(`document.querySelector('[data-audiosub="voice"]').click();0`);
    assert(await js(`document.getElementById('btnRunTts').getBoundingClientRect().top>document.getElementById('btnRunFreeTts').getBoundingClientRect().top`), 'API Key nằm dưới miễn phí');
    await js(`(()=>{const t=document.getElementById('ttsTextInput');t.value='Xin chào';t.dispatchEvent(new Event('input'));const v=document.getElementById('selApiTtsVoice');v.value='Puck';v.dispatchEvent(new Event('change'))})()`);
    await js(`document.getElementById('btnRunFreeTts').click();0`);
    await until(async () => (await state()).clips.filter((c) => c.track === 'A1').length === 1, 'giọng miễn phí');
    await openTab('captions');
    await js(`(()=>{const v=document.getElementById('captionVoice');v.value='api:Puck';v.dispatchEvent(new Event('change'));document.getElementById('btnCaptionTimelineTts').click()})()`);
    await until(async () => (await state()).clips.filter((c) => c.type === 'audio').length === 2 || js(`document.getElementById('captionStatusLog').textContent`).then((t) => { if (t && !/Đang/.test(t)) throw new Error(t); return false; }), 'giọng API');
    assert.deepStrictEqual(ttsCalls, ['Puck']);
  }],
  ['Cầu nối Claude Desktop: đóng gói, xem, chỉnh, chụp hình, chặn lệnh lạ', async () => {
    await openProject(makeProject('CL', [{ ...video, duration: 4 }], media));
    const opened = [];
    shell.openPath = async (f) => { opened.push(f); return ''; };
    await js(`document.getElementById('btnConnectClaude').click();0`);
    await until(() => opened.length, 'mở tệp mcpb');
    assert.strictEqual(opened[0], path.join(BRIDGE, 'FrameLab-Claude.mcpb'));
    assert.strictEqual(fs.readFileSync(opened[0]).subarray(0, 4).toString('latin1'), 'PK\x03\x04');
    const child = require('child_process').spawn(process.execPath, [path.join(APP, 'electron', 'connect-bridge', 'server.js')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', FRAMELAB_BRIDGE_DIR: BRIDGE }, stdio: ['pipe', 'pipe', 'inherit'] });
    const got = new Map();
    let buf = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (d) => { buf += d; const parts = buf.split('\n'); buf = parts.pop(); for (const l of parts) { const m = JSON.parse(l); got.set(m.id, m); } });
    let id = 0;
    const rpc = async (method, params) => { const n = ++id; child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`); return until(() => got.get(n), method, 60000); };
    const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;
    try {
      const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
      assert.strictEqual(init.result.protocolVersion, '2025-06-18');
      assert.strictEqual((await rpc('tools/list')).result.tools.length, 13);
      await sleep(600);
      assert(JSON.parse((await call('framelab_state', {})).content[0].text).clips.length === 1);
      const edit = await call('framelab_edit', { actions: [{ type: 'add_text', text: 'Chào từ Claude', start: 1, duration: 2 }] });
      const clip = JSON.parse(edit.content[0].text).clips.find((c) => c.text === 'Chào từ Claude');
      assert(clip && clip.start === 1 && clip.captionAnim === 'none', edit.content[0].text.slice(0, 300));
      const st = JSON.parse((await call('framelab_state', {})).content[0].text);
      assert(st.guide.chuyenTiep.includes('t2_whip') && st.agentNote, 'Trạng thái phải kèm hướng dẫn cho Claude');
      assert((await call('framelab_catalog', { kind: 'transition', query: 'lia' })).content[0].text.includes('t2_whip'));
      assert((await call('framelab_catalog', { kind: 'effect' })).content[0].text.split('\n').length > 290);
      const look = JSON.parse((await call('framelab_edit', { actions: [{ type: 'update_clip', track: 'V1', index: 0, transition: 'vẩy máy', filter: 'fj_10' }, { type: 'apply_transition', transitionId: 'xyz khong co' }] })).content[0].text);
      const v0 = look.clips.find((c) => c.track === 'V1');
      assert(v0.transition === 't2_whip' && v0.filter === 'fj_10', `Tên phải đổi đúng thành mã: ${v0.transition} ${v0.filter}`);
      assert(look.results.some((l) => l.ok === false && l.msg.includes('Kiểu gần nhất')), 'Kiểu lạ phải được gợi ý, không áp bừa');
      assert((await call('framelab_search', { query: 'lửa', kind: 'sticker', limit: 3 })).content[0].text.includes('Lửa'), 'framelab_search');
      const shot = await call('framelab_snapshot', { time: 1.5 });
      assert.strictEqual(Buffer.from(shot.content[0].data, 'base64').subarray(0, 2).toString('hex'), 'ffd8');
      assert.strictEqual((await call('framelab_edit', { actions: [{ type: 'xoa_het' }] })).isError, true);
      assert.strictEqual((await rpc('khong/co')).error.code, -32601);
    } finally {
      child.kill();
    }
  }],
  ['Giao diện sáng và tối đều đủ tương phản ở mọi tab', async () => {
    const scan = () => js(`(() => {
      const px = (c) => { const n = (c.match(/[\\d.]+/g) || [0, 0, 0, 0]).map(Number); return n.length < 4 ? [...n, 1] : n; };
      const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const bad = [];
      for (const el of document.querySelectorAll('body *')) {
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || el.disabled || el.closest('.tl-clip, .player-stage, .preset-swatch, .preset-thumb-img-wrap, .aa-preset-btn, .toast, option, [hidden]')) continue;
        const stack = [];
        let skip = false;
        for (let e = el; e; e = e.parentElement) {
          const s = getComputedStyle(e);
          if (s.visibility === 'hidden' || Number(s.opacity) < 0.9 || s.backgroundImage !== 'none') { skip = true; break; }
          const c = px(s.backgroundColor);
          stack.push(c);
          if (c[3] === 1) break;
        }
        if (skip) continue;
        let bg = [255, 255, 255];
        for (const c of stack.reverse()) bg = bg.map((v, i) => v * (1 - c[3]) + c[i] * c[3]);
        const f = px(getComputedStyle(el).color);
        if (!f[3]) continue;
        const fg = bg.map((v, i) => v * (1 - f[3]) + f[i] * f[3]);
        const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
        const ratio = (a + 0.05) / (b + 0.05);
        if (ratio < 3) bad.push(el.className + '|' + el.textContent.trim().slice(0, 24) + '|' + ratio.toFixed(1));
      }
      return [...new Set(bad)];
    })()`);
    const bad = {};
    for (const theme of ['light', 'dark']) {
      await js(`document.documentElement.setAttribute('data-theme', '${theme}')`);
      for (const tab of await js(`[...document.querySelectorAll('.tool-tab')].map((t) => t.dataset.tab)`)) {
        await js(`document.querySelector('.tool-tab[data-tab="${tab}"]').click()`);
        await sleep(250);
        const b = await scan();
        if (b.length) bad[`${theme}/${tab}`] = b;
      }
      const n = await js(`document.getElementById('settingsModal').classList.add('open'), document.querySelectorAll('#settingsModal .settings-tab').length`);
      for (let i = 0; i < n; i++) {
        await js(`document.querySelectorAll('#settingsModal .settings-tab')[${i}].click()`);
        await sleep(250);
        const b = await scan();
        if (b.length) bad[`${theme}/cai-dat-${i}`] = b;
      }
      await js(`document.getElementById('settingsModal').classList.remove('open')`);
    }
    await js(`document.documentElement.setAttribute('data-theme', 'dark')`);
    assert(!Object.keys(bad).length, JSON.stringify(bad));
  }],
  ['Tab Công cụ: đủ thẻ, chia ô và tô từ khóa xuất ra đúng như xem trước', async () => {
    const clips = [{ ...video, duration: 1 }, { ...video, id: 'v2', mediaId: 'mi', type: 'image', name: 'blue.png', filePath: file('blue.png'), start: 1, duration: 1, hasAudio: false }, { ...text('k1', 'Giảm 50% hôm nay'), caption: true, track: 'T1', yPos: 80, color: '#ffffff' }];
    await openProject(makeProject('CongCu', clips, media));
    await openTab('tools');
    assert(await js(`(() => { const n = document.querySelectorAll('[data-tool]').length; return n >= 39 && n === FrameLabTools.TOOLS.filter((t) => t.g !== 9).length; })()`), 'Thiếu thẻ công cụ');
    for (const id of await js(`FrameLabTools.TOOLS.filter((t) => t.g !== 9).map((t) => t.id)`)) {
      await js(`document.querySelector('[data-tool="${id}"]').click();0`);
      assert(await js(`Boolean(document.querySelector('.tool-head'))`), `Bảng ${id} không mở`);
      await js(`document.querySelector('[data-do="back"]').click();0`);
    }
    await js(`FrameLabTools.run('chia-o', { grid: 'doc2', gap: 0 })`);
    await js(`FrameLabTools.run('tu-khoa', { color: '#00ff00' })`);
    await js(`FrameLabTools.run('chu-sau-nguoi', {})`);
    const s = await state();
    const [a, b] = ['v1', 'v2'].map((id) => s.clips.find((c) => c.id === id));
    assert(a.track === 'V1' && b.track === 'V2' && b.start === 0, `Chia ô sai lớp ${a.track} ${b.track} ${b.start}`);
    const out = await js(`FrameLabTools.context().exportVariant({ name: 'congcu' }, () => false)`);
    const shot = await js(`(() => { const c = FrameLabTools.context(); c.seek(0.5); return new Promise((r) => setTimeout(() => { c.select(null); c.seek(0.5); const k = document.getElementById('previewCanvas'); const x = k.getContext('2d'); r([[0.5, 0.2], [0.5, 0.6]].map(([u, v]) => [...x.getImageData(k.width * u, k.height * v, 1, 1).data].slice(0, 3))); }, 900)); })()`);
    assert(shot[0][0] > 200 && shot[1][2] > 200, `Ô trên phải đỏ, ô dưới phải xanh: ${JSON.stringify(shot)}`);
    fs.copyFileSync(out, path.join(TMP, 'congcu.mp4'));
    await click('btnUndo');
  }],
  ['Kho GitHub, Pixabay, Freesound: danh sách, tìm kiếm và đòi khóa', async () => {
    await openTab('audio');
    await js(`document.querySelector('[data-audiosub="sfx"]').click();0`);
    const n = await js(`document.querySelectorAll('.bgm-row').length`);
    assert(n > 300 && n < 900, `Tất cả nhóm chỉ hiện vài mục mỗi nhóm, đang có ${n}`);
    await js(`document.querySelector('[data-lib-more="Giọng nói"]').click();0`);
    assert(await js(`document.querySelectorAll('.bgm-row').length`) > 400, 'Mở một nhóm phải hiện hết');
    await js(`(() => { const e = document.querySelector('[data-lib-cat]'); e.value = 'Tất cả'; e.dispatchEvent(new Event('change')); })();0`);
    assert(await js(`[...document.querySelectorAll('.bgm-row img')].every((i) => i.getAttribute('src').startsWith('../assets/covers/'))`), 'Mỗi âm thanh phải có ảnh bìa thật');
    await js(`(() => { const i = document.querySelector('[data-lib-q]'); i.value = 'tiền'; i.dispatchEvent(new Event('input')); })();0`);
    await sleep(450);
    const m = await js(`document.querySelectorAll('.bgm-row').length`);
    assert(m > 0 && m < 60, `Tìm "tiền" ra ${m}`);
    await js(`(() => { const i = document.querySelector('[data-lib-q]'); i.value = ''; i.dispatchEvent(new Event('input')); })();0`);
    await sleep(300);
    await openTab('media');
    await js(`document.querySelector('[data-msub="pixabay"]').click();document.getElementById('pixabayQuery').value='biển';document.getElementById('btnPixabay').click();0`);
    await until(() => js(`document.getElementById('aiModal').classList.contains('open')`), 'mở chỗ gắn key Pixabay', 5000);
    // Hết lượt Pixabay: đếm ngược rồi tự tìm lại
    const Online = require(path.join(APP, 'electron', 'online-assets.js'));
    const realPx = Online.searchPixabay;
    let asks = 0;
    let lastAsk; Online.searchPixabay = async (q) => ((lastAsk = q), ++asks === 1 ? { ok: false, status: 429, wait: 2 } : { ok: true, more: false, items: [{ id: 'px_i1', type: 'image', title: 'bien', creator: 'a', page: 'https://pixabay.com/', thumb: 'https://cdn.pixabay.com/x_640.jpg', url: 'https://cdn.pixabay.com/x.jpg', ext: 'jpg' }] });
    try {
      await js(`FrameLabTools.context();document.querySelectorAll('.modal-overlay.open,.modal.open').forEach((m) => m.classList.remove('open'));document.getElementById('aiModal').classList.remove('open');document.getElementById('pixabayQuery').value='núi';document.getElementById('btnPixabay').click();0`);
      await until(() => js(`/tự tìm lại sau \\d+ giây/.test((document.querySelector('[data-px-note]') || {}).textContent || '')`), 'đếm ngược', 5000);
      await until(() => js(`document.querySelectorAll('[data-px]').length === 1`), 'tự tìm lại', 6000);
      assert.strictEqual(asks, 2);
      await js(`(() => { const r = document.getElementById('pixabayRatio'); r.value = '9:16'; r.dispatchEvent(new Event('change')); })();0`);
      await until(async () => asks === 3, 'đổi tỉ lệ thì tìm lại');
      assert.deepStrictEqual([lastAsk.ratio, lastAsk.q, lastAsk.page], ['9:16', 'núi', 1]);
      await until(() => js(`document.querySelectorAll('[data-px]').length === 1`), 'có kết quả');
      assert.strictEqual(await js(`document.getElementById('pixabayRatio').value`), '9:16');
      await anh('pixabay');
    } finally { Online.searchPixabay = realPx; }
    await js(`document.querySelector('[data-close-modal="aiModal"]').click();document.querySelector('[data-msub="project"]').click();0`);
  }],
  ['Chưa chọn clip vẫn gắn được chuyển tiếp, hiệu ứng, bộ lọc', async () => {
    const pic = (id, start) => ({ ...video, id, type: 'image', mediaId: 'mi', name: 'blue.png', filePath: file('blue.png'), hasAudio: false, start, duration: 2, transition: 'none', effect: 'none', filterPreset: 'none' });
    await js(`(() => { const c = FrameLabTools.context(); window.keepClips = c.state.clips; c.state.clips = ${JSON.stringify([pic('g1', 0), pic('g2', 2.08)])}; c.select(null); c.seek(1.5); })();0`);
    const now = () => js(`(() => { const s = FrameLabTools.context().state; return JSON.stringify({ sel: s.selectedClipId, clips: s.clips, on: document.querySelectorAll('#mediaBody .preset-card-rich.active').length, toast: document.querySelector('.toast').textContent }); })()`).then(JSON.parse);
    const pick = (attr, id) => js(`document.querySelector('[data-${attr}="${id}"]').click();0`);
    const free = async () => { await js(`document.getElementById('btnDeselectClip').click();0`); await sleep(150); };
    await openTab('transitions');
    await pick('trans', 't2_star');
    let s = await now();
    assert(s.sel === 'g2' && s.clips[1].transition === 't2_star' && s.on === 1, `Phải gắn vào chỗ nối: ${s.sel} ${s.clips[1].transition} ${s.on}`);
    assert(Math.abs(s.clips[0].duration - 2.08) < 0.001, 'Khe hở nhỏ phải được khép lại');
    assert(s.toast.includes('cùng một ảnh'), `Hai ảnh giống nhau phải báo, đang là "${s.toast}"`);
    await sleep(2600);
    assert(!(await js(`FrameLabTools.context().state.isPlaying`)), 'Chạy thử chỗ nối phải tự dừng');
    await js(`FrameLabTools.context().state.clips.forEach((c) => { c.scale = 50; });0`);
    await pick('trans', 't2_x_m_revealup');
    s = await now();
    assert(s.toast.includes('Kéo rèm lên'), `Kiểu có chuyển động phải báo đã gắn: "${s.toast}"`);
    await free();
    assert.strictEqual((await now()).on, 0, 'Bỏ chọn clip thì không ô nào còn sáng');
    await openTab('effects');
    await js(`FrameLabTools.context().seek(0.5);0`);
    await pick('effect', 'k2_negblue');
    s = await now();
    let lop = s.clips.find((c) => c.effect === 'k2_negblue');
    assert(lop && lop.type === 'adjustment' && lop.track === 'F1' && s.sel === lop.id && lop.start === 0 && s.clips[0].effect === 'none', 'Hiệu ứng phải thành lớp riêng phủ clip tại kim phát');
    await free();
    await openTab('filters');
    await js(`FrameLabTools.context().seek(3);0`);
    await pick('filter', 'fj_10');
    s = await now();
    lop = s.clips.find((c) => c.filterPreset === 'fj_10');
    assert(lop && s.sel === lop.id && Math.abs(lop.start - 2.08) < 0.01, 'Bộ lọc phải thành lớp riêng phủ clip tại kim phát');
    await js(`(() => { const c = FrameLabTools.context(); c.state.clips = window.keepClips; c.select(null); c.seek(0); })();0`);
  }],
  ['Dự án cũ bỏ bản xem nhẹ 720p, thẻ ghi đúng độ phân giải gốc, ảnh thu nhỏ không đen', async () => {
    await openProject(makeProject('cu720', [], [{ ...media[0], width: 1080, height: 1920, proxyPath: 'D:/x/red_1_720p.mp4' }]));
    await openTab('media');
    await until(() => js(`!!document.querySelector('.media-card .media-thumb img')`), 'ảnh thu nhỏ', 12000);
    const r = await js(`(async () => { const s = FrameLabTools.context().state; const i = document.querySelector('.media-card .media-thumb img'); await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 1, 1); return JSON.stringify({ px: s.mediaLibrary[0].proxyPath, tag: document.querySelector('.media-proxy-badge').textContent, red: x.getImageData(0, 0, 1, 1).data[0] }); })()`).then(JSON.parse);
    assert.strictEqual(r.px, '', 'Phải dùng lại tệp gốc');
    assert.strictEqual(r.tag, '1080P');
    assert(await js(`document.querySelector('.media-card .media-thumb img').naturalWidth`) >= 384, 'Ảnh thu nhỏ phải đủ nét');
    assert(r.red > 150, `Ảnh thu nhỏ phải đỏ, ra ${r.red}`);
  }],
  ['Chất lượng xem trước 1/2 và 1/4 dựng khung nhỏ khi phát, dừng lại thì đủ nét', async () => {
    const pick = (v) => js(`(() => { const s = document.getElementById('previewQualSelect'); s.value = '${v}'; s.dispatchEvent(new Event('change')); })();0`);
    const play = () => js(`document.getElementById('btnPlayPause').click();0`);
    // Đếm số màu khác nhau quanh mép: khung nhỏ phóng lên sẽ có dải chuyển màu rộng hơn
    const edge = () => js(`(() => { const k = document.getElementById('previewCanvas'); const d = k.getContext('2d').getImageData(0, Math.round(k.height / 2), k.width, 1).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 12 && d[i] < 225) n++; const S = FrameLabTools.context().state; return JSON.stringify([n, k.width, [d[0], d[(k.width / 2) * 4], S.isPlaying, S.previewQuality, S.currentTime, S.clips.length, (S.clips[0] || {}).scale].join()]); })()`).then(JSON.parse);
    await openProject(makeProject('chatluong', [{ ...video, duration: 3, scale: 50 }], media));
    await sleep(900);
    const sharp = await edge();
    await pick('0.25');
    await play();
    await sleep(900);
    const low = await edge();
    await play();
    await sleep(500);
    const back = await edge();
    await pick('1');
    assert.strictEqual(low[1], sharp[1], 'Tọa độ khung xem trước không được đổi');
    assert(low[0] > sharp[0] + 1, `Mức 1/4 phải dựng khung nhỏ khi phát: ${JSON.stringify([sharp, low, back])}`);
    assert(back[0] <= sharp[0] + 1, `Dừng lại phải đủ nét: ${sharp[0]} -> ${back[0]}`);
  }],
  ['Ảnh thu nhỏ của video có cờ xoay kiểu iPhone phải phủ kín khung', async () => {
    const land = path.join(TMP, 'nam.mp4');
    const rot = path.join(TMP, 'xoay.mov');
    const ff = require(path.join(APP, 'electron', 'ffmpeg-engine.js'));
    const run = (args) => require('child_process').execFileSync(ff.resolveBinary('ffmpeg'), ['-v', 'error', '-y', ...args], { windowsHide: true });
    run(['-f', 'lavfi', '-i', 'color=c=red:s=1920x1080:d=1:r=30', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', land]);
    run(['-display_rotation', '270', '-i', land, '-c', 'copy', rot]);
    const p = await ff.probeMedia(rot);
    assert(p.width === 1080 && p.height === 1920, `Tệp thử phải là dọc: ${p.width}x${p.height}`);
    await openProject(makeProject('xoay', [], [{ id: 'mx', name: 'xoay.mov', type: 'video', filePath: rot, duration: 1, width: 1080, height: 1920, hasAudio: false }]));
    await openTab('media');
    await until(() => js(`!!document.querySelector('.media-card .media-thumb img')`), 'ảnh thu nhỏ', 12000);
    const r = JSON.parse(await js(`(async () => { const i = document.querySelector('.media-card .media-thumb img'); await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return JSON.stringify([[4, 4], [c.width - 5, 4], [4, c.height - 5], [c.width - 5, c.height - 5]].map(([a, b]) => x.getImageData(a, b, 1, 1).data[0])); })()`));
    assert(r.every((v) => v > 200), `Bốn góc phải có hình, ra ${r}`);
  }],
  ['Chuyển động nhẹ: clip trượt khi hoàn tác, không chạy khi chọn; hướng dẫn key đủ bốn dịch vụ', async () => {
    const calm = await js(`matchMedia('(prefers-reduced-motion: reduce)').matches`);
    await openProject(makeProject('muot', [{ ...video, id: 'm1', start: 0, duration: 1 }, { ...video, id: 'm2', start: 1, duration: 1 }, { ...video, id: 'm3', start: 2, duration: 1 }], media));
    await sleep(500);
    const moving = () => js(`document.getElementById('tracksContainer').getAnimations({ subtree: true }).filter((a) => a.effect.getKeyframes().some((k) => 'transform' in k && k.transform !== 'none')).length`);
    await js(`FrameLabTools.context().select('m1');0`);
    assert.strictEqual(await moving(), 0, 'Chọn clip không được làm clip khác chạy');
    await js(`document.getElementById('btnDeleteClip').click();0`);
    if (!calm) assert(await moving() >= 2, 'Xóa clip thì các clip sau phải trượt tới');
    await sleep(400);
    assert.strictEqual(await moving(), 0, 'Chuyển động phải kết thúc');
    assert.deepStrictEqual((await state()).clips.map((c) => c.start), [0, 1]);
    await menu('open-ai-settings');
    await sleep(250);
    assert.strictEqual(await js(`getComputedStyle(document.getElementById('aiModal')).opacity`), '1');
    assert.deepStrictEqual(await js(`['geminiKeyInput', 'groqKeyInput', 'pixabayKeyInput', 'freesoundKeyInput'].map((i) => { const r = document.getElementById(i).parentElement; return Boolean(r.querySelector('[data-get-key]') && r.nextElementSibling.matches('.kho-guide')); })`), [true, true, true, true]);
    await js(`document.querySelector('#aiModal [data-close-modal]').click();0`);
    await sleep(300);
    assert.strictEqual(await js(`getComputedStyle(document.getElementById('aiModal')).display`), 'none', 'Đóng hộp phải ẩn hẳn');
  }],
  ['Kéo clip lên xuống là sang lớp, chen lớp mới khi vướng, tự dồn lớp trống', async () => {
    const pic = (id, track, start, duration = 2) => ({ ...video, id, type: 'image', mediaId: 'mi', name: 'blue.png', filePath: file('blue.png'), hasAudio: false, track, start, duration });
    const load = async (clips) => { await openProject(makeProject(`lop${Date.now()}`, clips, media)); await sleep(350); };
    const drag = (id, sec, dy, up = true) => js(`(async () => {
      const el = document.querySelector('[data-clip-id="${id}"]'); const r = el.getBoundingClientRect(); const px = r.width / FrameLabTools.context().state.clips.find((c) => c.id === '${id}').duration;
      const [x, y] = [r.left + Math.min(20, r.width / 2), r.top + r.height / 2]; const go = (t, on, a, b) => on.dispatchEvent(new PointerEvent(t, { bubbles: true, button: 0, clientX: a, clientY: b }));
      go('pointerdown', el, x, y); for (let i = 1; i <= 6; i++) go('pointermove', window, x + ${sec} * px * i / 6, y + ${dy} * i / 6);
      const seen = { line: Boolean(document.querySelector('.layer-line')), lane: (document.querySelector('.track-lane.drag-target') || { dataset: {} }).dataset.track || '', follow: el.style.transform };
      if (${up}) go('pointerup', window, x, y); await new Promise((r) => setTimeout(r, 260)); return JSON.stringify(seen); })()`).then(JSON.parse);
    const at = async () => Object.fromEntries((await state()).clips.map((c) => [c.id, c.track]));
    await load([pic('a', 'V1', 0), pic('b', 'V1', 2)]);
    const fit = () => js(`(() => { const bad = []; document.querySelectorAll('.track-lane').forEach((l) => { const r = l.getBoundingClientRect(); l.querySelectorAll('.tl-clip').forEach((c) => { const q = c.getBoundingClientRect(); if (q.top < r.top - 1 || q.bottom > r.bottom + 1) bad.push(c.dataset.clipId); }); }); const h = [...document.querySelectorAll('.track-header-row')], l = [...document.querySelectorAll('.track-lane')]; h.forEach((x, i) => { if (Math.abs(x.getBoundingClientRect().top - l[i].getBoundingClientRect().top) > 2) bad.push('hang ' + i); }); return bad; })()`);
    let seen = await drag('b', -1, -45);
    assert(seen.line && seen.follow.includes('-45px'), `Clip phải đi theo chuột và hiện vạch lớp mới: ${JSON.stringify(seen)}`);
    assert.deepStrictEqual(await at(), { a: 'V1', b: 'V2' }, 'Kéo lên phải thành lớp trên');
    seen = await drag('b', 1, 62);
    assert.strictEqual(seen.lane, 'V1', 'Phải sáng lớp sắp thả vào');
    assert.deepStrictEqual(await at(), { a: 'V1', b: 'V1' }, 'Kéo xuống chỗ trống thì về lớp dưới');
    await load([pic('a', 'V1', 0, 4), pic('b', 'V2', 0), pic('c', 'V3', 0), pic('d', 'V1', 4)]);
    await drag('d', -4, -62);
    assert.deepStrictEqual(await at(), { a: 'V1', b: 'V2', d: 'V3', c: 'V4' }, 'Thả vào lớp đã có clip thì chen lớp mới ngay trên');
    assert.deepStrictEqual(await fit(), [], 'Clip không được tràn sang lớp khác, nút lớp phải thẳng hàng');
    await drag('b', 0, -400);
    assert.deepStrictEqual(await at(), { a: 'V1', d: 'V2', c: 'V3', b: 'V4' }, 'Kéo lên trên cùng, lớp trống phải dồn lại');
    await load([pic('a', 'V1', 0), pic('b', 'V1', 2)]);
    await drag('b', -1.2, 0);
    assert.deepStrictEqual(await at(), { a: 'V1', b: 'V2' }, 'Kéo ngang đè lên clip khác thì tự lên lớp, không đè cùng lớp');
    await load([pic('a', 'V1', 0), pic('b', 'V1', 3)]);
    await drag('b', -1.2, 0);
    let s = await state();
    assert(s.clips[1].track === 'V1' && Math.abs(s.clips[1].start - 2) < 0.02, `Chạm nhẹ mép thì áp sát: ${s.clips[1].track} ${s.clips[1].start}`);
    await load([pic('a', 'V1', 0, 6), text('t1', 'MOT', 0), text('t2', 'HAI', 0.5)].map((c, i) => (i === 2 ? { ...c, track: 'T2' } : c)));
    await drag('t2', 0, 40);
    assert.deepStrictEqual(await at(), { a: 'V1', t1: 'T2', t2: 'T1' }, 'Chữ kéo xuống dưới thì đổi thứ tự lớp');
    await js(`document.getElementById('btnUndo').click();0`);
    assert.deepStrictEqual(await at(), { a: 'V1', t1: 'T1', t2: 'T2' }, 'Hoàn tác phải về đúng lớp cũ');
    const snd = (id, track) => ({ ...video, id, type: 'audio', mediaId: 'ma', name: 'x.wav', track, start: 0, duration: 2 });
    await load([pic('a', 'V1', 0, 6), snd('m1', 'A1'), snd('m2', 'A2')]);
    await drag('m1', 0, 200);
    assert.deepStrictEqual(await at(), { a: 'V1', m1: 'A2', m2: 'A1' }, 'Âm thanh kéo xuống dưới cùng');
  }],
  ['Xuất đúng clip đã chọn; các mục trùng đã gộp', async () => {
    await openProject(makeProject('chon', [{ ...video, id: 'x1', duration: 2 }, { ...video, id: 'x2', start: 2, duration: 1 }, { ...video, id: 'x3', track: 'V2', start: 4, duration: 1 }], media));
    await sleep(300);
    const context = async (id, act) => { await js(`document.querySelector('[data-clip-id="${id}"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: 500 }));0`); await js(`document.querySelector('[data-ctx="${act}"]').click();0`); await sleep(300); };
    await context('x3', 'export-sel');
    assert((await js(`document.getElementById('exportModalTitle').textContent`)).includes('1 clip'));
    await js(`document.getElementById('exportResSelect').value='480';document.getElementById('btnStartExport').click();0`);
    const out = await until(async () => (await js(`document.getElementById('exportProgressBox').dataset.state`)) === 'done' && js(`document.getElementById('exportPathInput').value`), 'xuất clip chọn', 60000);
    const info = await require(path.join(APP, 'electron', 'ffmpeg-engine.js')).probeMedia(out);
    assert(Math.abs(info.duration - 1) < 0.2, `Phải dài 1 giây, ra ${info.duration}`);
    assert.deepStrictEqual((await state()).clips.map((c) => `${c.track}@${c.start}`), ['V1@0', 'V1@2', 'V2@4'], 'Dự án không được đổi');
    await js(`document.getElementById('exportResSelect').value='1080';document.querySelector('#exportModal [data-close-modal]').click();0`);
    await js(`FrameLabTools.context().select('x1');document.querySelector('[data-clip-id="x1"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));window.dispatchEvent(new PointerEvent('pointerup'));0`);
    await js(`document.querySelector('[data-itab="audio"]').click();0`);
    assert.deepStrictEqual(await js(`['btnVideoTranslate', 'btnSpectralDenoiseAi', 'selVoiceIsolate', 'chkRemoveWatermark', 'pmFfmpegPath'].filter((i) => document.getElementById(i))`), []);
    await js(`(() => { const s = document.getElementById('selDenoise'); s.value = 'fast'; s.dispatchEvent(new Event('change')); })();0`);
    assert.strictEqual(await js(`FrameLabTools.context().state.clips[0].denoise`), true);
    await js(`document.getElementById('btnTrackCover').click();0`);
    assert(await js(`document.getElementById('coverDesignerModal').classList.contains('open')`), 'Ảnh bìa phải mở trình thiết kế');
    await js(`document.querySelector('#coverDesignerModal [data-close-modal]').click();0`);
    await openTab('adjust');
    assert.strictEqual(await js(`document.querySelector('[data-itab="adjust"]').classList.contains('active') && !document.getElementById('adjBright')`), true);
  }],
  ['Âm thanh: sóng thật đổi theo âm lượng, tệp khó đọc tự chuyển để nghe, mất tệp thì báo', async () => {
    const ff = require(path.join(APP, 'electron', 'ffmpeg-engine.js')).resolveBinary('ffmpeg');
    const { execFileSync } = require('child_process');
    const good = file('nhac_that.wav');
    const odd = file('ac3_gia_mp3.mp3');
    execFileSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=440:d=4', '-af', "volume='if(lt(t,2),1,0.1)':eval=frame", good]);
    execFileSync(ff, ['-v', 'error', '-y', '-i', good, '-c:a', 'ac3', '-f', 'ac3', odd]);
    const one = (id, f, track, extra = {}) => [{ id: `c${id}`, mediaId: id, name: path.basename(f), filePath: f, type: 'audio', track, start: 0, trimStart: 0, duration: 4, sourceDuration: 4, speed: 1, volume: 100, volumeDb: 0, ...extra }, { id, name: path.basename(f), filePath: f, type: 'audio', duration: 4 }];
    const list = [one('g', good, 'A1'), one('o', odd, 'A2'), one('x', file('khong_ton_tai.mp3'), 'A3')];
    await openProject(makeProject('tieng', list.map((x) => x[0]), [...media, ...list.map((x) => x[1])]));
    const high = (id, from, to) => js(`(() => { const c = document.querySelector('[data-clip-id="${id}"] canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let top = 0; for (let x = Math.round(c.width * ${from}); x < c.width * ${to}; x++) for (let y = 0; y < c.height - 2; y++) if (d[(y * c.width + x) * 4 + 3] > 200) { top = Math.max(top, (c.height - y) / c.height); break; } return top; })()`);
    await until(async () => await high('cg', 0, 0.4) > 0.5 && await high('co', 0, 0.4) > 0.5, 'sóng thật', 15000);
    assert(await high('cg', 0.6, 0.95) < 0.2, 'Đoạn nhỏ tiếng phải có sóng thấp');
    await until(() => js(`document.querySelector('[data-clip-id="cx"]').classList.contains('lost')`), 'báo mất tệp', 8000);
    await until(() => js(`(() => { const s = FrameLabTools.context().state; const p = s.mediaLibrary.find((m) => m.id === 'o').proxyPath || ''; if (!/_nghe\\.m4a$/.test(p)) return false; const e = window.thuNghe || (window.thuNghe = new Audio('file://' + p)); e.load && !e.src && e.load(); return e.readyState >= 1 && !e.error; })()`), 'chuyển tệp AC3 để nghe', 15000);
    const before = await high('cg', 0, 0.4);
    await js(`(() => { const e = document.querySelector('[data-clip-id="cg"]'); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); window.dispatchEvent(new PointerEvent('pointerup')); const v = document.getElementById('inspVolDb'); v.value = '-12'; v.dispatchEvent(new Event('input')); })();0`);
    const after = await high('cg', 0, 0.4);
    assert(after < before * 0.45 && after > 0.05, `Giảm 12 dB sóng phải thấp hẳn: ${before} -> ${after}`);
    await js(`document.querySelector('[data-track-mute="A1"]').click();0`);
    assert(await high('cg', 0, 0.4) < 0.1, 'Tắt tiếng lớp thì sóng phẳng');
    await js(`document.querySelector('[data-track-mute="A1"]').click();0`);
  }],
  ['Lớp hiệu ứng, bộ lọc chồng nhau; bấm video thấy đang áp dụng gì; chuyển tiếp ghi tên trên timeline', async () => {
    const pic = (id, start, tr) => ({ ...video, id, type: 'image', mediaId: 'mi', name: 'blue.png', filePath: file('blue.png'), hasAudio: false, start, duration: 3, transition: tr, effect: 'none', filterPreset: 'none' });
    await js(`(() => { const c = FrameLabTools.context(); window.keepClips = c.state.clips; c.state.clips = ${JSON.stringify([pic('p1', 0, 'none'), pic('p2', 3, 't2_star'), { id: 'tx', type: 'text', text: 'Chữ', name: 'Chữ', track: 'T1', start: 0.5, duration: 2, captionAnim: 'typewriter', fontFamily: 'Anton', fontSize: 36, color: '#ffffff', yPos: 80 }])}; c.select('p1'); c.seek(1); })();0`);
    const clips = () => js(`JSON.stringify(FrameLabTools.context().state.clips)`).then(JSON.parse);
    const tap = (id) => js(`(() => { const x = document.querySelector('[data-clip-id="${id}"]'); x.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); window.dispatchEvent(new PointerEvent('pointerup')); })();0`);
    const px = () => js(`(() => { const k = document.getElementById('previewCanvas'); return [...k.getContext('2d').getImageData(k.width / 2, k.height / 2, 1, 1).data].slice(0, 3).join(); })()`);
    await sleep(500);
    const goc = await px();
    await openTab('effects');
    await js(`document.querySelector('[data-effect="k2_negblue"] [data-look-add]').click();0`);
    await sleep(200);
    const mot = await px();
    assert.notStrictEqual(mot, goc, 'Lớp hiệu ứng phải đổi hình');
    await js(`document.querySelector('[data-effect="blur_soft"] [data-look-add]').click();0`);
    await openTab('filters');
    await js(`document.querySelector('[data-filter="bw_noir"]').click();0`);
    let looks = (await clips()).filter((c) => c.type === 'adjustment');
    assert.deepStrictEqual(looks.map((c) => c.track), ['F1', 'F2', 'F3'], 'Mỗi lần thêm là một lớp mới');
    assert(looks.every((c) => c.start === 0 && c.duration === 3), 'Lớp phải phủ đúng clip đang chọn');
    await sleep(200);
    assert.notStrictEqual(await px(), mot, 'Bộ lọc phải chồng tiếp lên hiệu ứng');
    await js(`document.querySelector('[data-filter="fj_10"]').click();0`);
    assert.strictEqual((await clips()).filter((c) => c.type === 'adjustment').length, 3, 'Bấm ô khác khi đang chọn lớp cùng loại thì đổi kiểu, không đẻ thêm lớp');
    assert(await js(`document.querySelector('.tl-join b').textContent.length > 2`), 'Chuyển tiếp phải ghi tên trên timeline');
    await tap('p1');
    await sleep(200);
    const info = await js(`document.querySelector('.applied').textContent`);
    for (const t of ['Chuyển tiếp ra', 'Lớp hiệu ứng', 'Lớp bộ lọc', 'Hiệu ứng chữ']) assert(info.includes(t), `Thiếu "${t}": ${info}`);
    await js(`[...document.querySelectorAll('.ap-row')].find((r) => r.textContent.includes('Lớp bộ lọc')).querySelector('.ap-x').click();0`);
    looks = (await clips()).filter((c) => c.type === 'adjustment');
    assert.strictEqual(looks.length, 2, 'Nút bỏ phải xóa đúng lớp');
    await js(`(() => { const c = FrameLabTools.context(); c.state.clips = window.keepClips; c.select(null); c.seek(0); })();0`);
  }],
  ['Số nhảy: nhập Từ, Đến, đơn vị; tự chấm hàng nghìn; đảo chiều được. Bộ lọc dùng ảnh minh họa riêng', async () => {
    await js(`(() => { const c = FrameLabTools.context(); window.keepClips = c.state.clips; c.state.clips = []; c.select(null); c.seek(0); })();0`);
    await openTab('text');
    await js(`document.querySelector('[data-textsub="motion"]').click();0`);
    await until(() => js(`!!document.querySelector('[data-list-cat="motion"]')`), 'danh sách motion');
    await js(`(() => { const s = document.querySelector('[data-list-cat="motion"]'); s.value = 'Số nhảy'; s.dispatchEvent(new Event('change')); })();0`);
    await until(() => js(`!!document.querySelector('[data-motion="sc_countup"]')`), 'nhóm Số nhảy');
    assert.strictEqual(await js(`document.querySelectorAll('[data-motion^="sc_"]').length`), 6, 'Nhóm Số nhảy có sáu mẫu');
    await js(`document.querySelector('[data-motion="sc_countup"]').click();0`);
    await until(() => js(`!!document.querySelector('[data-count="to"]')`), 'ô nhập số');
    const text = () => js(`FrameLabTools.context().state.clips[0].text`);
    assert.strictEqual(await js(`FrameLabTools.context().state.clips[0].duration`), 4, 'Mẫu dài 4 giây');
    const put = (k, v) => js(`(() => { const x = document.querySelector('[data-count="${k}"]'); x.value = ${JSON.stringify(v)}; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); return x.value; })()`);
    await put('from', '150');
    assert.strictEqual(await put('to', '9876543'), '9.876.543', 'Phải tự chấm hàng nghìn');
    await put('unit', ' km');
    await put('sub', 'Quãng đường');
    assert.strictEqual(await text(), '150 → 9.876.543 km\nQuãng đường');
    await js(`document.getElementById('btnCountSwap').click();0`);
    assert.strictEqual(await text(), '9.876.543 → 150 km\nQuãng đường');
    await openTab('filters');
    assert(await js(`document.querySelector('[data-filter="fj_10"] img').src.includes('sample-color')`), 'Bộ lọc không dùng chung ảnh với hiệu ứng');
    await js(`(() => { const c = FrameLabTools.context(); c.state.clips = window.keepClips; c.select(null); c.seek(0); })();0`);
  }],
  ['Ổn định hình ảnh: bật thì tự đo rồi bù, đổi độ mượt, cắt viền, hiện trong Đang áp dụng', async () => {
    await js(`(() => { const c = FrameLabTools.context(); window.keepClips = c.state.clips; c.state.clips = [${JSON.stringify({ ...video, id: 'od', start: 0, trimStart: 0, duration: 1.5, transition: 'none', effect: 'none', filterPreset: 'none' })}]; c.select(null); c.seek(0.5); document.getElementById('btnZoomIn').click(); })();0`);
    const tap = () => js(`(() => { document.querySelector('[data-clip-id="od"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); window.dispatchEvent(new PointerEvent('pointerup')); })();0`);
    await tap();
    await js(`document.getElementById('chkVidStab').click();0`);
    await until(() => js(`/^Phóng 1\\d\\d%$/.test(document.getElementById('stabInfo').textContent)`), 'đo xong chuyển động');
    await js(`document.querySelector('[data-stab="strong"]').click();0`);
    await js(`(() => { const x = document.getElementById('stabCrop'); x.value = 22; x.dispatchEvent(new Event('input')); })();0`);
    const c = JSON.parse(await js(`JSON.stringify(FrameLabTools.context().state.clips[0])`));
    assert(c.stabilize && c.stab.mode === 'strong' && c.stab.crop === 22 && c.stab.to >= 1.5, JSON.stringify(c.stab));
    assert(await js(`document.querySelector('.applied').textContent.includes('Ổn định hình ảnh')`), 'Phải hiện trong Đang áp dụng');
    await js(`document.getElementById('chkVidStab').click();0`);
    assert(!(await js(`Boolean(document.getElementById('stabCrop'))`)), 'Tắt thì ẩn phần chỉnh');
    await js(`(() => { const c = FrameLabTools.context(); c.state.clips = window.keepClips; c.select(null); c.seek(0); })();0`);
  }],
  ['Đổi bố cục ngang dọc nhiều lần: trình phát còn đủ, nhãn tab không đè nhau', async () => {
    for (let i = 0; i < 4; i++) {
      await js(`(()=>{const s=document.getElementById('setLayoutSelect');s.value=s.value==='classic'?'vertical':'classic';s.dispatchEvent(new Event('change'))})();0`);
      await sleep(350);
      const r = JSON.parse(await js(`JSON.stringify({ cao: [...document.getElementById('playerColumn').children].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.getBoundingClientRect().height), de: [...document.querySelectorAll('.tool-tab')].filter((e, k, a) => k && a[k - 1].getBoundingClientRect().right > e.getBoundingClientRect().left + 1).length })`));
      assert(r.cao.length >= 3 && r.cao.every((h) => h > 20) && r.de === 0, `lần ${i + 1}: ${JSON.stringify(r)}`);
    }
  }],
  ['Menu chuột phải và phím tắt: từng mục đều làm đúng việc', async () => {
    await js(`(() => { window.keepClips = FrameLabTools.context().state.clips; })();0`);
    const key = async (k, ...modifiers) => { for (const type of ['keyDown', 'keyUp']) win.webContents.sendInputEvent({ type, keyCode: k, modifiers }); await sleep(180); };
    const reset = async () => {
      await js(`(() => { const c = FrameLabTools.context(); c.state.clips = [${JSON.stringify({ ...video, id: 'mn', start: 0, trimStart: 0, duration: 1.5, speed: 1, transition: 'none', disabled: false })}]; c.select(null); c.seek(0.6); document.getElementById('btnZoomIn').click(); })();0`);
      await js(`(() => { document.querySelector('[data-clip-id="mn"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); window.dispatchEvent(new PointerEvent('pointerup')); })();0`);
      await sleep(120);
    };
    const clips = async () => JSON.parse(await js(`JSON.stringify(FrameLabTools.context().state.clips)`));
    const menu = async (act) => {
      await js(`document.querySelector('[data-clip-id="mn"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: innerHeight - 20 }));0`);
      const m = JSON.parse(await js(`(() => { const x = document.getElementById('clipContextMenu'); const r = x.getBoundingClientRect(); return JSON.stringify({ vua: r.top >= 0 && r.bottom <= innerHeight, chu: x.innerText }); })()`));
      assert(m.vua, 'Menu không được tràn khỏi cửa sổ');
      if (act) await js(`document.querySelector('[data-ctx="${act}"]').click();0`); else await js(`document.body.click();0`);
      await sleep(180);
      return m.chu;
    };
    await reset();
    assert(/Ctrl\+C[\s\S]*Ctrl\+X[\s\S]*Ctrl\+Shift\+C/.test(await menu()), 'Menu phải ghi đúng phím tắt');
    await js(`document.getElementById('inspScale').focus();0`);
    await key('V');
    assert((await clips())[0].disabled === true, 'V phải chạy cả khi vừa chạm thanh trượt');
    await reset(); await key('C', 'control'); await key('V', 'control');
    assert.strictEqual((await clips()).length, 2, 'Ctrl+C, Ctrl+V');
    await reset(); await key('X', 'control'); assert.strictEqual((await clips()).length, 0, 'Ctrl+X');
    await reset(); await key('D'); assert.strictEqual((await clips()).length, 0, 'D');
    await reset(); await key('B', 'control'); assert.strictEqual((await clips()).length, 2, 'Ctrl+B');
    await reset(); await menu('disable'); assert((await clips())[0].disabled, 'Vô hiệu hoá');
    await reset(); await js(`Object.assign(FrameLabTools.context().state.clips[0], { speed: 2, voiceEnhance: true });0`);
    await key('C', 'control', 'shift'); await reset(); await menu('paste-attrs');
    const p = (await clips())[0];
    assert(p.speed === 2 && Math.abs(p.duration - 0.75) < 0.01 && p.voiceEnhance, `Dán thuộc tính: ${p.speed} ${p.duration} ${p.voiceEnhance}`);
    await js(`(() => { const c = FrameLabTools.context(); c.state.clips = window.keepClips; c.select(null); c.seek(0); })();0`);
  }],
  ['Kho chung: đủ mục, quét thư mục con, thêm và dùng được từng loại, thứ tải từ kho riêng lưu vào đây', async () => {
    const { dialog, shell } = require('electron');
    const Kho = require('../../electron/private-kho');
    const keep = { ...Kho };
    const ff = require('../../electron/ffmpeg-engine').resolveBinary('ffmpeg');
    const src = path.join(TMP, 'khochung');
    fs.mkdirSync(src, { recursive: true });
    const mk = (name, ...a) => { const f = path.join(src, name); require('child_process').execFileSync(ff, ['-v', 'error', '-y', ...a, f]); return f; };
    const hat = mk('Hạt phim.mp4', '-f', 'lavfi', '-i', 'color=black:s=320x180:d=1', '-pix_fmt', 'yuv420p');
    const nhan = mk('sao.png', '-f', 'lavfi', '-i', 'color=red:s=64x64', '-frames:v', '1');
    const nhac = mk('Đón xuân #1.wav', '-f', 'lavfi', '-i', 'sine=440:d=1');
    const mau = path.join(src, 'Phim ấm.cube');
    fs.writeFileSync(mau, 'LUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n');
    await openProject(makeProject('KC', [{ ...video, duration: 3 }], media));
    await openTab('media');
    await js(`document.querySelector('[data-msub="shared"]').click();0`);
    await until(() => js(`document.querySelectorAll('[data-scat]').length === 12`), 'đủ mục kho chung');
    const cat = async (id) => { await js(`document.querySelector('[data-scat="${id}"]').click();0`); await sleep(120); };
    const openWas = dialog.showOpenDialog;
    const trashWas = shell.trashItem;
    const st = async () => JSON.parse(await js(`JSON.stringify(FrameLabTools.context().state.clips)`));
    try {
      const add = async (id, f) => { await cat(id); dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); await js(`document.getElementById('btnSharedAddFile').click();0`); await until(() => js(`document.querySelectorAll('[data-shared]').length === 1`), `thêm vào mục ${id}`); };
      await add('effect', hat); await add('sticker', nhan); await add('filter', mau); await add('audio', nhac);
      const rootDir = (await js(`framelabAPI.listSharedAssets()`)).rootDir;
      fs.mkdirSync(path.join(rootDir, 'audio', 'Du lịch', 'Dân gian'), { recursive: true });
      fs.copyFileSync(nhac, path.join(rootDir, 'audio', 'Du lịch', 'Dân gian', 'Indonesia.wav'));
      await js(`document.querySelector('[data-msub="shared"]').click();0`);
      await until(() => js(`document.querySelectorAll('.bgm-row').length === 2 && document.getElementById('sharedAssetsMount').innerText.includes('Du lịch · Dân gian')`), 'quét thư mục con');
      await js(`document.querySelector('[data-shared-use]').click();0`);
      await until(async () => (await st()).some((c) => c.type === 'audio'), 'thêm nhạc');
      await cat('effect'); await js(`document.querySelector('[data-shared]').click();0`);
      const e = await until(async () => (await st()).find((c) => c.name.normalize('NFC').startsWith('Hạt phim')), 'thêm hiệu ứng');
      assert(e.blendMode === 'screen' && e.track !== 'V1' && e.scale > 200, JSON.stringify([e.blendMode, e.track, e.scale]));
      await cat('sticker'); await js(`document.querySelector('[data-shared]').click();0`);
      await until(async () => (await st()).some((c) => c.name.startsWith('sao') && c.scale === 30), 'thêm nhãn dán');
      await cat('filter'); await js(`document.querySelector('[data-shared]').click();0`);
      await until(async () => (await st()).some((c) => c.lutName === 'Phim ấm' && c.lutPath), 'gắn bộ lọc');
      // Kho GitHub riêng (giả): tải xong phải nằm trong thư mục kho chung
      const webm = mk('m.webm', '-f', 'lavfi', '-i', 'color=red:s=64x64:d=1', '-c:v', 'libvpx-vp9');
      const item = { id: 'abcdef012345', ext: 'webm', name: 'Mẫu GitHub', duration: 1, width: 64, height: 64, hasAlpha: false, hasAudio: false, size: 9, thumb: 'data:image/webp;base64,AAAAAAAAAAAAAAAAAAAAAAAA' };
      Kho.refresh = async () => ({ fonts: [], motion: [item] });
      Kho.cached = () => ({ fonts: [], motion: [item] });
      Kho.getMotion = async (_a, it, dir) => { fs.mkdirSync(path.join(dir, 'goc'), { recursive: true }); const to = path.join(dir, 'goc', `${it.id}.webm`); [to, path.join(dir, `${it.id}.webm`)].forEach((f) => fs.copyFileSync(webm, f)); fs.copyFileSync(nhan, path.join(dir, `${it.id}.webp`)); const { thumb: _t, ext: _e, size: _s, ...r } = it; return { ...r, src: to }; };
      await js(`document.getElementById('btnTestKhoRieng').click();0`); await sleep(500);
      await js(`document.querySelectorAll('.modal-backdrop.open').forEach((x) => x.classList.remove('open'));0`);
      await cat('motion');
      await until(() => js(`Boolean(document.getElementById('btnSharedBulk'))`), 'nút tải hết');
      await js(`document.getElementById('btnSharedBulk').click();0`);
      await until(() => js(`!document.getElementById('btnSharedBulk') && document.querySelector('[data-shared="motion:abcdef012345"]:not(.far)') !== null`), 'tải về kho chung');
      assert(fs.existsSync(path.join(rootDir, 'motion', 'goc', 'abcdef012345.webm')), 'Tệp tải về phải nằm trong kho chung');
      await js(`document.querySelector('[data-shared="motion:abcdef012345"]').click();0`);
      await until(async () => (await st()).some((c) => c.name === 'Mẫu GitHub'), 'đặt motion lên timeline');
      const bin = [];
      shell.trashItem = async (f) => { bin.push(f); fs.unlinkSync(f); };
      await cat('sticker'); await js(`document.querySelector('[data-shared-del]').click();0`);
      await until(() => js(`document.querySelectorAll('[data-shared]').length === 0`), 'xóa khỏi kho chung');
      assert(bin.length === 1 && (await js(`framelabAPI.removeSharedAsset(${JSON.stringify(nhac)})`)).ok === false, 'Chỉ xóa trong kho chung');
      await cat('all');
      fs.writeFileSync(path.join(TMP, 'khochung.png'), (await win.webContents.capturePage()).toPNG());
    } finally { dialog.showOpenDialog = openWas; shell.trashItem = trashWas; Object.assign(Kho, keep); }
    assert(!(await js(`Boolean(document.querySelector('[data-audiosub="mine"]'))`)), 'Đã bỏ mục Của tôi');
  }],
  ['Agent dựng cả video trong một lệnh: tên clip, tài nguyên mọi kho, một lần hoàn tác, nhanh', async () => {
    await openProject(makeProject('AG', [], media));
    await sleep(300);
    const send = async (o) => { const id = `ag${++seq}`; const f = path.join(BRIDGE, 'commands', `${id}.json`); fs.writeFileSync(`${f}.tmp`, JSON.stringify({ id, ...o })); fs.renameSync(`${f}.tmp`, f); return until(() => { try { return readJson(path.join(BRIDGE, 'results', `res_${id}.json`)); } catch (_) { return null; } }, id, 60000); };
    const name = media.find((m) => m.type === 'video' || !m.type).name;
    const text = Array.from({ length: 40 }, (_, i) => ({ type: 'add_text', text: `Dòng ${i + 1}`, start: i * 0.1, duration: 0.5, yPos: 40 }));
    const at = Date.now();
    const r = await send({ actions: [
      { type: 'add_clip', mediaName: name, as: 'a', start: 0, trimStart: 0, duration: 1.2, fit: 'cover' },
      { type: 'add_clip', mediaName: name, as: 'b', after: '$a', trimStart: 0.5, duration: 1, speed: 1, transition: 'lia máy mờ', keyframes: [{ t: 0, scale: 100 }, { t: 1, scale: 130 }] },
      { type: 'duplicate_clip', clipId: '$b', as: 'c', after: '$b', flipH: true, blendMode: 'screen' },
      { type: 'add_clip', asset: 'e_1f525', start: 0.2, duration: 1, rotation: 15, as: 'lua' },
      { type: 'add_clip', asset: 'gr_fine', start: 0, end: 'video', strength: 60 },
      { type: 'add_clip', asset: 'vui tươi', kind: 'music', start: 0, end: 'video', volumeDb: -12, fadeOut: 0.5, as: 'nhac' },
      { type: 'add_text', text: 'Mở đầu', as: 'chu', start: 0, end: 1.1, fontFamily: 'Pacifico', bold: true, letterSpacing: 2, captionAnim: 'karaoke' },
      { type: 'update_clip', clipId: '$chu', color: '#ffcc00', xyz: 1 },
      { type: 'split_clip', clipId: '$a', time: 0.6 },
      { type: 'update_clip', clipId: 'khong-co', scale: 50 },
      ...text
    ] });
    const took = Date.now() - at;
    const st = await state();
    const id = r.refs;
    const c = (k) => st.clips.find((x) => x.id === id[k]);
    const raw = JSON.parse(await js(`JSON.stringify(FrameLabTools.context().state.clips)`));
    const full = (k) => raw.find((x) => x.id === id[k]);
    assert(r.ok && r.failed === 1 && r.results[9].ok === false, `Chỉ lệnh sai clip được báo lỗi: ${JSON.stringify(r.results.filter((x) => !x.ok))}`);
    assert(c('b').start === 1.2 && c('c').start === 2.2 && full('c').flipH && full('c').blendMode === 'screen' && c('b').transition !== 'none', JSON.stringify([c('b'), c('c')]));
    assert(full('b').keyframes.length === 2 && full('a').duration === 0.6 && full('lua').scale === 30 && full('lua').rotation === 15 && /^V[2-9]/.test(c('lua').track), JSON.stringify([full('a').duration, full('lua').scale, c('lua').track]));
    assert(Math.abs(c('nhac').start + c('nhac').duration - 3.2) < 0.05 && c('nhac').volumeDb === -12 && c('nhac').track === 'A1', JSON.stringify(c('nhac')));
    assert(full('chu').fontFamily === 'Pacifico' && full('chu').color === '#ffcc00' && full('chu').letterSpacing === 2 && full('chu').duration === 1.1 && full('chu').captionAnim === 'karaoke', JSON.stringify(full('chu')));
    assert(r.logs.some((l) => l.includes('"xyz"')), 'Thuộc tính lạ phải được báo');
    assert(st.clips.some((x) => x.track === 'F1' && x.strength === 60 && x.effect), 'Lớp hiệu ứng');
    assert(took < 8000, `Lệnh 50 thao tác mất ${took} ms`);
    console.log(`  50 thao tác: ${took} ms`);
    assert(await js(`document.querySelectorAll('[data-clip-id]').length`) === st.clips.length, 'Timeline phải vẽ đủ sau khi xong');
    // Thông báo không được đè lên thanh Chấp nhận / Hoàn tác
    await js(`document.getElementById('btnZoomIn').click();document.getElementById('toastEl').textContent = 'Thông báo thử';document.getElementById('toastEl').classList.add('show');0`); await sleep(300);
    const gap = JSON.parse(await js(`(() => { const b = document.getElementById('geminiDiffBar').getBoundingClientRect(); const t = document.getElementById('toastEl').getBoundingClientRect(); return JSON.stringify([b.height, b.top - t.bottom]); })()`));
    assert(gap[0] > 10 && gap[1] >= 4, `Thông báo đè lên thanh Agent: ${gap}`);
    fs.writeFileSync(path.join(TMP, 'thanh.png'), (await win.webContents.capturePage()).toPNG());
    await js(`document.getElementById('btnUndo').click();0`); await sleep(400);
    assert.strictEqual((await state()).clips.length, 0, 'Một lần hoàn tác phải trả lại cả loạt');
    // Tìm, sắp xếp, thay nguồn, bỏ đoạn, khôi phục khi lỗi
    const s1 = await send({ stepDelayMs: 0, actions: [{ type: 'search_assets', query: 'vụt', kind: 'sfx', limit: 5 }, { type: 'search_assets', query: 'Pacifico' }, { type: 'search_assets', query: 'lửa', kind: 'sticker' },
      { type: 'add_clip', mediaName: name, as: 'x', start: 0, duration: 1 }, { type: 'add_clip', mediaName: name, as: 'y', start: 3, duration: 1 }] });
    assert(s1.results[0].items.length === 5 && s1.results[1].items[0].kind === 'font' && s1.results[2].items.length > 0, JSON.stringify(s1.results.slice(0, 3)).slice(0, 400));
    assert(s1.warnings.some((w) => w.includes('hở')), JSON.stringify(s1.warnings));
    const s2 = await send({ stepDelayMs: 0, actions: [{ type: 'arrange', track: 'V1', order: [s1.refs.y, s1.refs.x] }, { type: 'remove_range', start: 0.5, end: 1.5 }] });
    const v = s2.stateSummary.clips.filter((x) => x.track === 'V1').sort((p, q) => p.start - q.start);
    assert(v.length === 2 && v[0].id === s1.refs.y && v[0].duration === 0.5 && v[1].start === 0.5 && !s2.warnings.length, JSON.stringify([v, s2.warnings]));
    const s3 = await send({ stepDelayMs: 0, atomic: true, actions: [{ type: 'delete_clip', where: { track: 'V' } }, { type: 'add_clip', asset: 'zzqqxx', kind: 'music' }] });
    assert(s3.failed === 1 && s3.stateSummary.clips.length === 2, JSON.stringify(s3).slice(0, 300));
    assert(fs.readFileSync(path.join(BRIDGE, 'HUONG-DAN.md'), 'utf8').includes('search_assets'), 'Phải có hướng dẫn cho Gemini');
    await until(() => fs.existsSync(path.join(BRIDGE, 'kho', 'sfx.txt')) && fs.readFileSync(path.join(BRIDGE, 'kho', 'sfx.txt'), 'utf8').split('\n').length > 1000, 'danh mục tài nguyên');
  }],
  ['Agent và AI Editor phải xem lại, hỏi người dùng rồi mới được xuất', async () => {
    const dir = path.join(TMP, 'xemlai');
    fs.mkdirSync(dir, { recursive: true });
    const ff = require('../../electron/ffmpeg-engine').resolveBinary('ffmpeg');
    const nhac = path.join(dir, 'nhip.wav');
    require('child_process').execFileSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='0.7*exp(-18*mod(t,0.5))*sin(2*PI*90*t)+0.01*sin(2*PI*440*t)':s=44100:d=20", nhac]);
    await openProject(makeProject('RV', [], media));
    const name = media.find((m) => m.type === 'video' || !m.type).name;
    const send = async (actions) => { const id = `rv${++seq}`; const f = path.join(BRIDGE, 'commands', `${id}.json`); fs.writeFileSync(`${f}.tmp`, JSON.stringify({ id, actions, stepDelayMs: 0 })); fs.renameSync(`${f}.tmp`, f); return until(() => { try { return readJson(path.join(BRIDGE, 'results', `res_${id}.json`)); } catch (_) { return null; } }, id, 60000); };
    const r = await send([
      ...[0, 1, 2, 3].map((i) => ({ type: 'add_clip', mediaName: name, start: i * 0.75, trimStart: 0, duration: 0.75, fit: 'cover' })),
      { type: 'import_media', filePath: nhac, track: 'A1', start: 0, duration: 6, as: 'nhac' },
      { type: 'add_text', text: 'Chữ thứ nhất dài', start: 0, duration: 2.8, yPos: 50, as: 'mot' }, { type: 'add_text', text: 'Chữ thứ hai dài', start: 0, duration: 2.8, yPos: 51 },
      { type: 'review_video' }, { type: 'export_video', filename: 'cam.mp4', userSaid: 'ok' }]);
    const rep = r.results.find((x) => x.type === 'review_video');
    const kinds = rep.issues.map((x) => x.kind);
    assert(kinds.includes('chu_de_chu') && kinds.includes('nhac_dai') && kinds.includes('lech_nhip') && kinds.includes('lap_canh'), JSON.stringify(rep.issues));
    assert(rep.music.cuts === 3 && fs.statSync(rep.sheet).size > 5000, JSON.stringify(rep.music));
    fs.copyFileSync(rep.sheet, path.join(TMP, 'xemlai.jpg'));
    const last = r.results[r.results.length - 1];
    assert(last.ok === false && /cùng một lệnh/.test(last.msg) && !fs.existsSync(path.join(BRIDGE, 'exports', 'cam.mp4')), last.msg);
    // Gửi lại đúng các lệnh sửa app gợi ý rồi xem lại
    const r2 = await send([...rep.issues.filter((x) => x.fix).map((x) => x.fix), { type: 'review_video' }]);
    const again = r2.results[r2.results.length - 1];
    assert(!again.issues.some((x) => x.level === 'loi') && again.music.hit === 3, JSON.stringify([again.issues, again.music]));
    assert(/đồng ý/.test((await send([{ type: 'export_video', filename: 'cam.mp4' }])).results[0].msg), 'Thiếu lời đồng ý thì chưa xuất');
    await send([{ type: 'update_clip', clipId: r.refs.mot, fontSize: 30 }]);
    assert(/đã đổi/.test((await send([{ type: 'export_video', filename: 'cam.mp4', userSaid: 'xuất đi' }])).results[0].msg), 'Sửa sau khi xem lại thì phải xem lại');
    await send([{ type: 'review_video' }]);
    const ok = await send([{ type: 'export_video', filename: 'duoc.mp4', width: 180, height: 320, userSaid: 'ok xuất đi' }]);
    assert(ok.results[0].ok && fs.existsSync(path.join(BRIDGE, 'exports', 'duoc.mp4')), JSON.stringify(ok.results));
    assert((await js(`FrameLabTools.context().state.clips.filter((c) => c.type === 'text' && c.disabled).length`)) === 0, 'Chữ phải hiện lại sau khi xem');
    // AI Editor trong app
    await js(`document.getElementById('btnToggleAiEditor').click(); document.getElementById('aiEdInput').value = 'Thêm nhạc -18'; document.getElementById('aiEdForm').requestSubmit();0`);
    const box = `document.getElementById('aiEdMessages')`;
    await until(() => js(`/Xuất luôn hay sửa thêm/.test(${box}.innerText)`), 'AI Editor hỏi lại', 60000);
    assert(await js(`[...${box}.querySelectorAll('[data-ed-btn]')].some((b) => b.textContent === 'Xuất video')`), 'Phải có nút xuất');
    assert(!(await js(`document.getElementById('exportModal').classList.contains('open')`)), 'Chưa đồng ý thì chưa mở xuất');
    await js(`document.getElementById('aiEdInput').value = 'ok xuất đi'; document.getElementById('aiEdForm').requestSubmit();0`);
    await until(() => js(`document.getElementById('exportModal').classList.contains('open')`), 'mở xuất sau khi đồng ý');
    await js(`document.querySelector('[data-close-modal="exportModal"]').click(); document.getElementById('btnToggleAiEditor').click();0`);
  }],
  ['Bảng Điều chỉnh: thanh nào cũng đổi hình, hoàn tác được, kim phát ngoài clip vẫn thấy', async () => {
    fs.copyFileSync(path.join(__dirname, '../../assets/sample-portrait.jpg'), file('chan-dung.jpg'));
    await js(`(() => { const C = FrameLabTools.context(); const S = C.state; S.clips = [];
      const m = C.addMediaItems([{ name: 'chan-dung.jpg', filePath: ${JSON.stringify(file('chan-dung.jpg'))}, type: 'image', duration: 3 }])[0];
      S.clips.push({ id: 'dc', mediaId: m.id, name: m.name, filePath: m.filePath, type: 'image', track: 'V1', start: 0, trimStart: 0, duration: 3, speed: 1, scale: 200, opacity: 100, adjust: {}, transition: 'none', srcWidth: 500, srcHeight: 334 });
      C.select(null); C.seek(1); document.getElementById('btnZoomIn').click(); })();0`);
    await sleep(800);
    await js(`document.querySelector('[data-clip-id="dc"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); window.dispatchEvent(new PointerEvent('pointerup'));0`);
    await js(`document.querySelector('[data-itab="adjust"]').click();0`);
    const res = JSON.parse(await js(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const c = document.getElementById('previewCanvas');
      const grab = () => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return n / a.length; };
      const base = grab(); const seen = {}; const out = {};
      for (const inp of document.querySelectorAll('[data-adj-range]')) {
        inp.value = inp.max; inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(60);
        const now = grab(); const k = inp.dataset.adjRange;
        out[k] = [diff(now, base), Math.min(...Object.values(seen).map((o) => diff(now, o)), 99)]; seen[k] = now;
        inp.value = 0; inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(30);
      }
      return JSON.stringify(out);
    })()`));
    assert.strictEqual(Object.keys(res).length, 16, Object.keys(res).join());
    for (const [k, [moved, other]] of Object.entries(res)) assert(moved > 0.2 && other > 0.2, `${k}: đổi ${moved}, khác thanh khác ${other}`);
    const temp = `document.querySelector('[data-adj-range="temp"]')`;
    await js(`${temp}.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ${temp}.value = 40; ${temp}.dispatchEvent(new Event('input', { bubbles: true })); ${temp}.dispatchEvent(new Event('change', { bubbles: true }));0`);
    assert.strictEqual(await js(`FrameLabTools.context().state.clips[0].adjust.temp`), 40);
    await js(`document.getElementById('btnUndo').click();0`);
    assert.strictEqual(await js(`FrameLabTools.context().state.clips[0].adjust.temp || 0`), 0, 'Hoàn tác phải trả lại màu cũ');
  }],
  ['Nút Nâng cao của Video và Âm thanh: bấm là có tác dụng, xem trước đổi theo', async () => {
    const src = file('nhieu.mp4');
    require('child_process').execFileSync(require('../../electron/ffmpeg-engine').resolveBinary('ffmpeg'), ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=25:d=2', '-f', 'lavfi', '-i', 'sine=300:d=2', '-vf', 'noise=alls=30:allf=t', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', '-c:a', 'aac', src]);
    await js(`(() => { const C = FrameLabTools.context(); const S = C.state; S.clips = [];
      const m = C.addMediaItems([{ name: 'nhieu.mp4', filePath: ${JSON.stringify(src)}, type: 'video', duration: 2, probe: { width: 320, height: 240, hasAudio: true, hasVideo: true, duration: 2, type: 'video' } }])[0];
      S.clips.push({ id: 'nc', mediaId: m.id, name: m.name, filePath: m.filePath, type: 'video', track: 'V1', start: 0, trimStart: 0, duration: 2, speed: 0.5, scale: 100, opacity: 100, adjust: {}, transition: 'none', hasAudio: true, srcWidth: 320, srcHeight: 240 });
      C.select(null); C.seek(1); document.getElementById('btnZoomIn').click(); })();0`);
    await sleep(900);
    await js(`document.querySelector('[data-clip-id="nc"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); window.dispatchEvent(new PointerEvent('pointerup'));0`);
    await js(`document.querySelector('[data-itab="video"]').click();0`);
    const grab = `(() => { const c = document.getElementById('previewCanvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; })()`;
    const diff = () => js(`(() => { const d = ${grab}; let n = 0; for (let i = 0; i < d.length; i++) n += Math.abs(d[i] - window._goc[i]); return n / d.length; })()`);
    const again = async () => { await js('FrameLabTools.context().seek(1);0'); await sleep(500); };
    await again(); await js(`window._goc = ${grab};0`);
    await js(`document.getElementById('chkVidDenoise').closest('.cc-feature-row').querySelector('.cc-feature-title').click();0`); // bấm vào chữ cũng được
    await until(() => js(`document.getElementById('dnInfo').textContent === 'Đã áp dụng'`), 'giảm nhiễu', 60000);
    await again(); assert(await diff() > 0.4, `Giảm nhiễu phải thấy ở xem trước: ${await diff()}`);
    await js(`document.getElementById('chkVidOptFlow').click();0`);
    await until(() => js(`document.getElementById('flowInfo').textContent === 'Đã áp dụng'`), 'luồng quang học', 60000);
    await js(`document.getElementById('chkVidOptFlow').click(); document.getElementById('chkVidDenoise').click();0`);
    await again();
    await js(`document.getElementById('chkVidEnh').click();0`);
    await again(); assert(await diff() > 0.5, 'Cải thiện chất lượng phải thấy rõ');
    await js(`document.getElementById('chkVidEnh').click(); document.getElementById('inspUniformScale').click();0`);
    await js(`(() => { const x = document.querySelector('input[type=range][data-stretch="stretchX"]'); x.value = 50; x.dispatchEvent(new Event('input', { bubbles: true })); })();0`);
    await again(); assert(await diff() > 3, 'Tắt thu phóng đồng nhất phải kéo giãn được');
    await js(`document.querySelector('[data-itab="audio"]').click();0`);
    const wave = `(() => { const c = document.querySelector('[data-clip-id="nc"] .tl-v-wave'); return c ? c.toDataURL() : ''; })()`;
    await until(() => js(`${wave}.length > 400`), 'sóng âm'); await sleep(600);
    const before = await js(wave);
    await js(`document.getElementById('chkNormLoud').click();0`);
    await until(() => js(`document.getElementById('fxInfo').textContent === 'Đã áp dụng'`), 'chuẩn hóa', 30000);
    await until(async () => (await js(wave)) !== before, 'sóng âm đổi theo tiếng mới');
    await js(`document.getElementById('chkAudioBypass').click();0`);
    await until(async () => (await js(wave)) === before, 'nghe gốc thì sóng về như cũ');
  }],
  ['Chữ: tắt Thu phóng đồng nhất thì giãn riêng rộng và cao, hoàn tác được', async () => {
    await openProject(makeProject('GIAN', [text('gian', 'KÉO GIÃN')]));
    await js(`(() => { const C = FrameLabTools.context(); C.seek(1); })();0`);
    await until(() => js(`Boolean(document.querySelector('[data-clip-id="gian"]'))`), 'clip chữ');
    await js(`document.querySelector('[data-clip-id="gian"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); window.dispatchEvent(new PointerEvent('pointerup'));0`);
    await sleep(400);
    const size = () => js(`(() => { const c = document.getElementById('previewCanvas'); const S = FrameLabTools.context(); S.seek(1); const l = S.state.renderedLayers.find((x) => x.clipId === 'gian'); return [Math.round(l.w), Math.round(l.h)]; })()`);
    const before = await size();
    await js(`document.getElementById('inspTextUniform').click();0`);
    for (const [k, v] of [['stretchX', 50], ['stretchY', 200]]) await js(`(() => { const x = document.querySelector('input[type=range][data-tstretch="${k}"]'); x.value = ${v}; x.dispatchEvent(new Event('input', { bubbles: true })); })();0`);
    const after = await size();
    assert(Math.abs(after[0] - before[0] / 2) <= 2 && Math.abs(after[1] - before[1] * 2) <= 2, JSON.stringify([before, after]));
    await js(`document.getElementById('inspTextUniform').click();0`);
    assert.deepStrictEqual(await size(), before);
  }],
  ['Mở rộng: đứng cạnh Công cụ, thẻ nào cũng có mô tả, hai nút tiêu đề đã vào Cài đặt', async () => {
    const tabs = await js(`[...document.querySelectorAll('.tool-tab')].map((b) => b.dataset.tab)`);
    assert.strictEqual(tabs.indexOf('ext'), tabs.indexOf('tools') + 1);
    assert(!(await js(`Boolean(document.querySelector('#btnToggleLayout, #btnShortcutsTop'))`)), 'Thanh tiêu đề còn nút cũ');
    assert(await js(`Boolean(document.querySelector('[data-spane="general"] #setLayoutSelect')) && Boolean(document.querySelector('[data-stab="shortcuts"]'))`));
    await openProject(makeProject('MR', [video], media));
    await openTab('ext');
    const ids = await js(`[...document.querySelectorAll('[data-ext]')].map((b) => b.dataset.ext)`);
    assert(ids.length >= 14, String(ids.length));
    for (const id of ids) {
      await js(`document.querySelector('[data-ext="${id}"]').click();0`);
      const r = await js(`({ mota: document.querySelector('.ext-desc').textContent.length, nut: document.querySelectorAll('[data-go], [data-get], [data-act], .ext-form [data-page], .ext-form [data-copy], .ext-form [data-form]').length, link: (document.querySelector('[data-repo]') || {}).title })`);
      if (/^(film|xuong|remotion|phong-cach|may-chu|threads|anh-tinh-nang|kinh-nghiem|nhan-vat|kenh|cong-thuc|ban-dung|phong-ai|so-tay|ky-nang|long-tieng|khop-moi|web-video|slide-video|xuat-slide|tro-ly-viet|anh-bia|minh-hoa|gen-.+)$/.test(id)) r.link = 'https://github.com/iamwuyt/framelab'; // mục do FrameLab viết hoặc nền tảng, không phải kho mã
      if (id === 'kho-prompt') r.nut = 1; // danh sách tải từ mạng
      assert(r.mota > 60 && r.nut > 0 && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(r.link), `${id}: ${JSON.stringify(r)}`);
      await js(`document.querySelector('[data-back]').click();0`);
    }
    await js(`(()=>{const q=document.querySelector('[data-ext-q]');q.value='lam net bang card';q.dispatchEvent(new Event('input'))})();0`);
    await until(() => js(`document.querySelectorAll('[data-ext]').length === 1`), 'tìm không dấu');
    await js(`(()=>{const q=document.querySelector('[data-ext-q]');q.value='';q.dispatchEvent(new Event('input'))})();0`);
    await sleep(300);
  }],
  ['Mở rộng: thứ vừa tạo nằm ngay trong Tệp phương tiện, còn nguyên khi mở lại dự án', async () => {
    const before = await js(`FrameLabTools.context().state.mediaLibrary.length`);
    await js(`FrameLabTools.run('px', { px: 'ui/exclamation', group: 'Tất cả', hue: 0, flip: false }).then(() => 0)`);
    const made = await js(`(() => { const s = FrameLabTools.context().state; const m = s.mediaLibrary.at(-1); return { n: s.mediaLibrary.length, made: m.made, type: m.type, clip: s.clips.some((c) => c.mediaId === m.id && c.track !== 'V1'), id: m.id }; })()`);
    assert(made.n === before + 1 && made.made === 'px' && made.type === 'video' && made.clip, JSON.stringify(made));
    await openTab('media');
    assert(await js(`Boolean(document.querySelector('.media-card[data-mid="${made.id}"]'))`), 'Không thấy trong Tệp phương tiện');
    await js(`(()=>{const s=document.getElementById('mediaTypeFilter');s.value='made';s.dispatchEvent(new Event('change'))})();0`);
    assert.strictEqual(await js(`document.querySelectorAll('.media-card').length`), 1);
    await js(`(()=>{const s=document.getElementById('mediaTypeFilter');s.value='all';s.dispatchEvent(new Event('change'))})();0`);
    await js(`document.querySelector('[data-add-mid="${made.id}"]').click();0`);
    assert.strictEqual(await js(`FrameLabTools.context().state.clips.filter((c) => c.mediaId === '${made.id}').length`), 2, 'Bấm cộng phải chèn thêm');
    await menu('save-project');
    await sleep(900);
    const saved = (readJson(path.join(DRAFT, 'MR', 'project.framelab')).mediaLibrary || []).some((m) => m.id === made.id && m.made === 'px');
    assert(saved, 'Tệp dự án phải giữ mục vừa tạo');
  }],
  ['Quay trang web: cuộn, dừng đúng chữ, ẩn bảng cookie, chụp cả trang, báo lỗi dễ hiểu', async () => {
    const http = require('http');
    const srv = http.createServer((q, r) => { if (q.url === '/chan') { r.writeHead(403); return r.end('no'); } r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(`<title>Trang <b>thử</b></title><style>body{margin:0;font:40px sans-serif}section{height:900px;padding:30px}</style><div class="cookie-banner" style="position:fixed;bottom:0;left:0;right:0;height:240px;background:#f00">cookie</div>${['#fcc', '#cfc', '#ccf', '#ffc'].map((c, i) => `<section style="background:${c}"><h2>Mục số ${i + 1}</h2></section>`).join('')}`); });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    const url = `http://127.0.0.1:${srv.address().port}`;
    try {
      await openProject(makeProject('web', [], media));
      await js(`FrameLabExt.open('web-video');0`);
      await openTab('ext');
      assert.strictEqual(await js(`document.querySelectorAll('.ext-form .tool-check').length`), 1, 'Chưa ghi chỗ dừng thì chưa hiện ô khoanh');
      await js(`(() => { const [a, b] = document.querySelectorAll('.ext-form textarea'); a.value = ${JSON.stringify(url)}; a.dispatchEvent(new Event('input')); b.value = 'mục số 3'; b.dispatchEvent(new Event('input')); b.dispatchEvent(new Event('change')); const r = document.querySelector('[data-set="secs"]'); r.value = 3; r.dispatchEvent(new Event('input')); })();0`);
      await anh('web-video');
      await js(`document.querySelector('.ext-form [data-act="run"]').click();0`);
      await until(() => js(`FrameLabTools.context().state.clips.some((c) => c.track === 'V1' && c.type === 'video')`), 'cảnh quay web', 60000);
      const m = await js(`(() => { const m = FrameLabTools.context().state.mediaLibrary.find((x) => x.made === 'web-video'); return { f: m.filePath, w: m.width, h: m.height, d: m.duration, n: m.name }; })()`);
      assert(m.w === 1080 && m.h === 1920 && Math.abs(m.d - 3) < 0.1, JSON.stringify(m));
      // Cuối video đứng ở mục 3 (nền #ccf bị tối đi quanh khung), không còn màu đỏ của bảng cookie
      const px = require('child_process').execFileSync(require(path.join(APP, 'electron', 'ffmpeg-engine.js')).resolveBinary('ffmpeg'), ['-v', 'error', '-ss', '2.4', '-i', m.f, '-frames:v', '1', '-vf', 'crop=60:60:900:1700,scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
      assert(px[2] > px[0] + 10 && px[0] < 180, `mục 3 phải ở giữa khung: ${[...px]}`);
      assert(/Trang chặn/.test(await js(`FrameLabTools.call('web-video', { url: ${JSON.stringify(`${url}/chan`)} }).then(() => '', (e) => e.message)`)));
      assert(/chưa đúng/.test(await js(`FrameLabTools.call('web-video', { url: 'file:///C:/a.txt' }).then(() => '', (e) => e.message)`)));
      await js(`FrameLabTools.call('web-video', { url: ${JSON.stringify(url)} }, 'anh')`);
      assert(await js(`(() => { const m = FrameLabTools.context().state.mediaLibrary.filter((x) => x.made === 'web-video' && x.type === 'image'); return m.length === 1 && m[0].height > m[0].width * 3; })()`), 'ảnh chụp cả trang');
      assert(/web-video/.test(await js(`JSON.stringify(FrameLabTools.describe('trang web'))`)));
    } finally { srv.close(); }
  }],
  ['PowerPoint, PDF thành video rồi xuất phân cảnh ra PowerPoint', async () => {
    const pdf = file('bai.pdf');
    const w2 = new BrowserWindow({ show: false });
    await w2.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent('<style>@page{size:12in 6.75in;margin:0}body{margin:0;font:60px sans-serif}div{height:6.7in;padding:40px;box-sizing:border-box;page-break-after:always}div:last-child{page-break-after:auto}</style><div style="background:#fdd">Trang một: doanh thu 20%</div><div style="background:#dfd">Trang hai &lt;b&gt;</div><div style="background:#ddf">Trang ba</div>')}`);
    fs.writeFileSync(pdf, await w2.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true }));
    w2.destroy();
    await openProject(makeProject('slide', [], media));
    await js(`FrameLabExt.open('slide-video');0`);
    await openTab('ext');
    await anh('slide-trong');
    nextOpen = pdf;
    await js(`document.querySelector('.ext-form [data-act="mo"]').click();0`);
    await until(() => js(`document.querySelectorAll('.sl-list section').length === 3`), 'ba trang', 30000);
    await until(() => js(`!FrameLabTools.busy()`), 'đọc xong');
    assert(/doanh thu 20%/.test(await js(`document.querySelector('.sl-list section em').textContent`)));
    assert(await js(`FrameLabSlides.P.pages[1].text.includes('<b>') && !document.querySelector('.sl-list em b')`), 'chữ trong tệp không được thành thẻ');
    await js(`document.querySelectorAll('.sl-list header')[0].click();0`);
    await js(`(() => { const t = document.querySelector('[data-page-say]'); t.value = 'Lời trang một'; t.dispatchEvent(new Event('input')); document.querySelectorAll('[data-page-on]')[2].click(); })();0`);
    await anh('slide-trang');
    await js(`document.querySelector('.ext-form [data-act="dung"]').click();0`);
    await until(() => js(`FrameLabTools.context().state.clips.filter((c) => c.track === 'V1').length === 2`), 'hai trang lên dòng thời gian', 30000);
    await until(() => js(`!FrameLabTools.busy()`), 'dựng xong');
    const c = await js(`FrameLabTools.context().state.clips.filter((c) => c.track === 'V1').map((c) => ({ k: (c.keyframes || []).length, d: c.duration, t: c.transition, s: c.start }))`);
    assert(c.every((x) => !x.k && Math.abs(x.d - 5) < 0.01) && c[1].t === 'fade', JSON.stringify(c));
    assert.deepStrictEqual(await js(`[FrameLabSlides.noteFor([{ note: 'a' }, { note: 'b', hidden: true }, { note: 'c' }], 2), FrameLabSlides.noteFor([{ note: 'a' }, { note: 'b', hidden: true }], 2), FrameLabSlides.noteFor([{ note: 'a' }], 5)]`), [['a', 'c'], ['a', 'b'], []]);
    // Agent: cho đường dẫn và lời từng trang
    await js(`FrameLabTools.context().agent([{ type: 'run_tool', tool: 'slide-video', options: { file: ${JSON.stringify(pdf)}, say: ['A', 'B', 'C'], secs: 3 } }])`).then((r) => assert(r.results[0].ok, JSON.stringify(r.results)));
    assert.strictEqual(await js(`FrameLabTools.context().state.clips.filter((c) => c.track === 'V1').length`), 5);
    // Xuất ra PowerPoint: đủ cảnh, chữ và lời đúng cảnh
    await js(`(() => { const x = FrameLabTools.context(); x.addText({ text: 'GIẢM & 50%', start: 0.5, duration: 2 }); x.addText({ text: 'lời một', caption: true, start: 5.2, duration: 2 }); x.refresh(); })();0`);
    const at = await js(`FrameLabTools.context().state.currentTime`);
    const made = await js(`FrameLabTools.call('xuat-slide', { mode: 'bang' })`);
    assert(/5 cảnh/.test(made), made);
    assert.strictEqual(await js(`FrameLabTools.context().state.currentTime`), at, 'kim phát phải về chỗ cũ');
    const pptx = made.slice(made.indexOf(' vào ') + 5);
    const parts = require(path.join(APP, 'electron', 'zip.js')).read(fs.readFileSync(pptx));
    assert(/GIẢM &amp; 50%/.test(parts.get('ppt/slides/slide1.xml').toString()) && /lời một/.test(parts.get('ppt/notesSlides/notesSlide2.xml').toString()));
    assert(parts.get('ppt/media/canh3.jpg').length > 3000 && parts.has('ppt/slides/slide5.xml'));
    await js(`FrameLabExt.open('xuat-slide');0`);
    await openTab('ext');
    await anh('xuat-slide');
  }],
  ['Xuất: chỉ tiếng, GIF, nền trong suốt, hàng đợi chạy lần lượt, việc lỗi ở lại để xem', async () => {
    const FFm = require(path.join(APP, 'electron', 'ffmpeg-engine.js'));
    const awake = [];
    const P = require('electron').powerSaveBlocker;
    const startWas = P.start;
    P.start = (k) => { awake.push(k); return startWas.call(P, k); };
    const set = (id, v) => js(`(() => { const x = document.getElementById('${id}'); if (x.type === 'checkbox') x.checked = ${JSON.stringify(v)}; else x.value = ${JSON.stringify(v)}; x.dispatchEvent(new Event('change')); })();0`);
    const shown = (id) => js(`!document.getElementById('${id}').closest('.cc-row').hidden`);
    try {
      await openProject(makeProject('kieuxuat', [{ ...video, duration: 2 }, { ...text('t1', 'Chữ'), duration: 2 }], media));
      await js(`document.getElementById('btnExportTop').click();0`);
      await until(() => js(`document.getElementById('exportPathInput').value.length > 5`), 'đường dẫn');
      await set('exportResSelect', '480');
      await set('exportFormatSelect', 'mp3');
      assert(!await shown('exportResSelect') && !await shown('exportCodecSelect'));
      await until(() => js(`/\\.mp3$/.test(document.getElementById('exportPathInput').value)`), 'đuôi mp3');
      await anh('xuat-tieng');
      const run = async () => { await js(`document.getElementById('btnStartExport').click();0`); await until(() => js(`['done', 'error'].includes(document.getElementById('exportProgressBox').dataset.state)`), 'xuất xong', 40000); const r = await js(`({ s: document.getElementById('exportProgressBox').dataset.state, t: document.getElementById('exportProgressLabel').textContent })`); assert.strictEqual(r.s, 'done', r.t); };
      const at = () => js(`document.getElementById('exportPathInput').value`);
      let f = await at();
      await run();
      let p = await FFm.probeMedia(f);
      assert(p.hasAudio && !p.hasVideo && Math.abs(p.duration - 2) < 0.1, JSON.stringify(p));
      await set('exportFormatSelect', 'gif'); await sleep(150); f = await at();
      await js(`document.getElementById('exportProgressBox').dataset.state = '';0`);
      await run();
      assert(/^GIF89a/.test(fs.readFileSync(f).subarray(0, 6).toString()));
      await set('exportFormatSelect', 'mov-trong'); await sleep(150); f = await at();
      assert(await js(`!document.getElementById('expBaseRow').hidden`));
      await anh('xuat-trong-suot');
      await js(`document.getElementById('exportProgressBox').dataset.state = '';0`);
      await run();
      p = await FFm.probeMedia(f);
      assert(p.hasAlpha, JSON.stringify(p));
      assert(awake.length >= 3 && awake.every((k) => k === 'prevent-app-suspension'));
      // Hàng đợi: ba việc, việc giữa mất tệp nguồn
      await set('exportFormatSelect', 'mp4'); await sleep(150);
      const q = () => js(`[...document.querySelectorAll('#exportQueue > div')].map((d) => [d.className, d.querySelector('span').textContent])`);
      const add = async (n) => { await js(`document.getElementById('exportNameInput').value = 'hang ${n}'; document.getElementById('btnAddBatchQueue').click();0`); await until(async () => (await q()).length === n, `việc ${n}`, 20000); await until(() => js(`!document.getElementById('btnAddBatchQueue').disabled`), 'nút'); };
      await add(1); await add(2); await add(3);
      const dir = path.join(userData, 'hang-doi');
      const second = fs.readdirSync(dir).sort()[1];
      const j = JSON.parse(fs.readFileSync(path.join(dir, second), 'utf8')); j.job.videoClips[0].filePath = file('khong-co.mp4'); fs.writeFileSync(path.join(dir, second), JSON.stringify(j));
      await anh('hang-doi');
      await js(`document.getElementById('exportProgressBox').dataset.state = ''; document.getElementById('btnRunBatchQueue').click();0`);
      await until(() => js(`document.getElementById('exportProgressBox').dataset.state === 'done'`), 'hàng đợi xong', 60000);
      assert(/2\/3/.test(await js(`document.getElementById('exportProgressLabel').textContent`)));
      const left = await q();
      assert(left.length === 1 && left[0][0] === 'error', JSON.stringify(left));
      assert(/Không tìm thấy tệp nguồn/.test(await js(`document.querySelector('#exportQueue > div').title`)));
      await js(`document.querySelector('[data-queue-del]').click();0`);
      await until(async () => (await q()).length === 0, 'bỏ việc lỗi');
      // Hủy giữa chừng: việc còn nguyên trong hàng
      await add(1);
      const one = fs.readdirSync(dir)[0];
      const k = JSON.parse(fs.readFileSync(path.join(dir, one), 'utf8')); Object.assign(k.job, { width: 2160, height: 3840, preset: 'veryslow' }); fs.writeFileSync(path.join(dir, one), JSON.stringify(k));
      await js(`document.getElementById('exportProgressBox').dataset.state = ''; document.getElementById('btnRunBatchQueue').click();0`);
      await until(async () => ((await q())[0] || [])[0] === 'run', 'đang chạy');
      await sleep(400);
      await js(`document.getElementById('btnCancelExport').click();0`);
      await until(() => js(`!document.getElementById('btnStartExport').disabled`), 'dừng', 15000);
      assert.deepStrictEqual((await q()).map((x) => x[0]), ['pending']);
      await js(`document.querySelector('[data-queue-del]').click();0`);
    } finally { P.start = startWas; await set('exportFormatSelect', 'mp4'); await js(`document.querySelector('#exportModal [data-close-modal]').click();0`); }
  }],
  ['Kiểu đọc review nhanh và lồng tiếng: dịch, khớp thời gian, đổi phụ đề, lỗi thì không mất tiếng gốc', async () => {
    const Ai = require(path.join(APP, 'electron', 'ai-service.js'));
    const was = Ai.freeTextToSpeech;
    const sound = file('doc_gia.mp3');
    require('child_process').execFileSync(require(path.join(APP, 'electron', 'ffmpeg-engine.js')).resolveBinary('ffmpeg'), ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=300:d=1', '-f', 'lavfi', '-i', 'anullsrc=d=1', '-f', 'lavfi', '-i', 'sine=300:d=1', '-filter_complex', '[0][1][2]concat=n=3:v=0:a=1', sound]);
    const asked = [];
    let broken = 99;
    Ai.freeTextToSpeech = async (p) => { asked.push(p); if (asked.length > broken) throw new Error('Mất mạng'); return { ok: true, mimeType: 'audio/mpeg', base64: fs.readFileSync(sound).toString('base64'), rated: false }; };
    try {
      await openProject(makeProject('longtieng', [{ ...video, duration: 3 }, { ...text('t1', 'Xin chào các bạn.'), duration: 1.4, caption: true }, { ...text('t2', 'Đây là xe 500 kg.', 1.5), duration: 1.4, caption: true }], media));
      await openTab('audio');
      await js(`document.querySelector('[data-audiosub="voice"]').click();0`);
      await js(`document.querySelector('[data-vk="review"]').click();0`);
      assert.strictEqual(await js(`document.getElementById('rngVoiceSpeed').value`), '125');
      await anh('kieu-doc');
      await js(`(() => { const t = document.getElementById('ttsTextInput'); t.value = 'Xe này chạy khỏe'; t.dispatchEvent(new Event('input')); document.getElementById('btnRunFreeTts').click(); })();0`);
      await until(() => js(`FrameLabTools.context().state.clips.some((c) => c.type === 'audio')`), 'giọng đọc', 15000);
      const d = await js(`FrameLabTools.context().state.clips.find((c) => c.type === 'audio').duration`);
      assert(Math.abs(d - 2.11 / 1.25) < 0.2, `quãng nghỉ 1 giây phải bị cắt, tốc độ 125%: ${d}`);
      assert(asked[0].pitch === 12 && asked[0].rate === 1.25);
      await js(`document.querySelector('[data-vk="thuong"]').click(); FrameLabTools.context().state.clips = FrameLabTools.context().state.clips.filter((c) => c.type !== 'audio');0`);
      await js(`(() => { const x = FrameLabTools.context(); window.__ai = x.callAi; x.callAi = async (f, call) => ({ ok: true, text: window.__say }); window.__say = '["Hello everyone.","This carries 500 kg."]'; })();0`);
      await js(`FrameLabExt.open('long-tieng');0`);
      await openTab('ext');
      assert(/en-US-AriaNeural/.test(await js(`document.querySelector('[data-dub-voice]').innerHTML`)));
      await anh('long-tieng');
      const run = (o) => js(`FrameLabTools.call('long-tieng', ${JSON.stringify(o)}).then((m) => m, (e) => 'LOI ' + e.message)`);
      // Lỗi giữa chừng: tiếng gốc còn nguyên
      broken = asked.length + 1;
      assert(/^LOI Mới đọc được 1\/2/.test(await run({ lang: 'en', bg: 'tat' })));
      assert.strictEqual(await js(`FrameLabTools.context().state.clips.find((c) => c.id === 'v1').volumeDb ?? 0`), 0);
      broken = 999;
      const msg = await run({ lang: 'ja', bg: 'nho', subs: 'thay' });
      assert(/Đã lồng 2 câu/.test(msg), msg);
      assert(asked[asked.length - 1].voice === 'ja-JP-NanamiNeural' && asked[asked.length - 1].text === 'This carries 500 kg.');
      const c = await js(`FrameLabTools.context().state.clips.map((c) => ({ id: c.id, t: c.type, s: c.start, d: c.duration, v: c.volumeDb, off: c.disabled, x: c.text, dub: c.dub }))`);
      assert(c.find((x) => x.id === 'v1').v === -20 && c.find((x) => x.id === 't1').off && c.find((x) => x.id === 't2').off, JSON.stringify(c));
      const dub = c.filter((x) => x.dub);
      assert(dub.length === 2 && dub[0].s === 0 && dub[1].s === 1.5 && dub[0].d <= dub[1].s + 0.6, JSON.stringify(dub));
      assert(c.some((x) => /Hello/.test(x.x || '') && !x.off));
      await js(`document.getElementById('btnUndo').click();0`);
      assert.strictEqual(await js(`FrameLabTools.context().state.clips.filter((c) => c.dub).length`), 0, 'một lần hoàn tác là về như cũ');
      assert(/doc-loi/.test(await js(`JSON.stringify(FrameLabTools.describe('review nhanh'))`)));
    } finally { Ai.freeTextToSpeech = was; await js(`(() => { FrameLabTools.context().callAi = window.__ai || FrameLabTools.context().callAi; FrameLabTools.context().state.settings.voiceStyle = null; })();0`); }
  }],
  ['Khớp môi: gửi đúng đoạn hình và đúng giọng, key không đi theo tệp, thay hình tại chỗ', async () => {
    const hub = require(path.join(APP, 'electron', 'gen-hub.js'));
    const FFm = require(path.join(APP, 'electron', 'ffmpeg-engine.js'));
    const ff = FFm.resolveBinary('ffmpeg');
    const out = file('moi_ra.mp4');
    require('child_process').execFileSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=green:s=360x640:r=30:d=2', '-pix_fmt', 'yuv420p', out]);
    const sent = [];
    const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
    hub.setup({ fast: 5, fetch: async (url, o = {}) => {
      const u = new URL(url);
      sent.push({ url, method: o.method || 'GET', auth: (o.headers || {}).Authorization, body: o.body });
      if (u.hostname === 'rest.fal.ai') return json({ upload_url: `https://up.fal.media/x${sent.length}?sig=1`, file_url: `https://v3.fal.media/f${sent.length}` });
      if (u.hostname === 'up.fal.media') return new Response('', { status: 200 });
      if (u.hostname === 'fal.ai') return json({ paths: { '/x': { post: { requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['video_url', 'audio_url'], properties: { video_url: { type: 'string' }, audio_url: { type: 'string' } } } } } } } } } });
      if (u.hostname === 'queue.fal.run') { const b = 'https://queue.fal.run/fal-ai/sync-lipsync/requests/r1'; if (o.method === 'POST') return json({ request_id: 'r1', status_url: `${b}/status`, response_url: b, cancel_url: `${b}/cancel` }); return json(/status$/.test(url) ? { status: 'COMPLETED' } : { video: { url: 'https://v3.fal.media/ra.mp4', content_type: 'video/mp4' } }); }
      return new Response(fs.readFileSync(out), { status: 200, headers: { 'content-type': 'video/mp4' } });
    } });
    try {
      await openProject(makeProject('khopmoi', [{ ...video, trimStart: 1, duration: 2 }], media));
      await js(`(async () => { const x = FrameLabTools.context(); const a = x.addMediaItems([{ name: 'giong.wav', type: 'audio', filePath: ${JSON.stringify(file('tone.wav'))}, probe: { duration: 1, hasAudio: true } }])[0]; x.placeClip(a, 0.5, 1, null, { dub: true }); x.refresh(); })()`);
      assert(/Chưa gắn key/.test(await js(`FrameLabTools.call('khop-moi', { platform: 'fal' }).then(() => '', (e) => e.message)`)));
      await js(`FrameLabExt.open('gen-fal');0`);
      await openTab('ext');
      await js(`(() => { const k = document.querySelector('[data-key]'); k.value = 'GOODid:khoa-moi'; k.dispatchEvent(new Event('change')); })();0`);
      await until(() => js(`FrameLabGen.has('fal')`), 'gắn key');
      await js(`FrameLabExt.open('khop-moi');0`);
      await openTab('ext');
      await anh('khop-moi');
      await js(`FrameLabTools.context().select('v1'); document.querySelector('.ext-form [data-act="run"]').click();0`);
      await until(() => js(`FrameLabTools.context().state.clips.find((c) => c.id === 'v1').name.includes('khớp môi')`), 'thay hình', 30000);
      const puts = sent.filter((x) => x.method === 'PUT');
      assert(puts.length === 2 && puts.every((x) => !x.auth), 'địa chỉ đã ký không được kèm key');
      const [v, a] = [file('gui.mp4'), file('gui.wav')];
      fs.writeFileSync(v, puts[0].body); fs.writeFileSync(a, puts[1].body);
      const [pv, pa] = [await FFm.probeMedia(v), await FFm.probeMedia(a)];
      assert(Math.abs(pv.duration - 2) < 0.1 && !pv.hasAudio && Math.abs(pa.duration - 2) < 0.05, JSON.stringify([pv, pa]));
      const post = sent.find((x) => x.method === 'POST' && /queue/.test(x.url));
      const body = JSON.parse(post.body);
      assert(/^https:\/\/v3/.test(body.video_url) && /^https:\/\/v3/.test(body.audio_url) && body.video_url !== body.audio_url && body.prompt === undefined, post.body);
      const c = await js(`(() => { const c = FrameLabTools.context().state.clips.find((x) => x.id === 'v1'); return { t: c.trimStart, d: c.duration, v: c.volumeDb, s: c.start }; })()`);
      assert(c.t === 0 && Math.abs(c.d - 2) < 0.1 && c.v === -60 && c.s === 0, JSON.stringify(c));
    } finally {
      hub.setup({ fast: 0, fetch: (u, o) => require('electron').net.fetch(u, o) });
      await js(`FrameLabExt.open('gen-fal');0`);
      await openTab('ext');
      await js(`(() => { const k = document.querySelector('[data-key]'); k.value = ''; k.dispatchEvent(new Event('change')); })();0`);
      await until(() => js(`!FrameLabGen.has('fal')`), 'bỏ key');
    }
  }],
  ['Xuất khi chỉ có chữ hoặc lớp nổi, và dự án có số hỏng', async () => {
    const ok = async (clips, name) => { await openProject(makeProject(name, clips, media)); const r = await cmd([{ type: 'export_video', filename: `${name}.mp4`, width: 180, height: 320 }]); assert.ok(!r.errors || !r.errors.length, JSON.stringify(r.errors)); return js(`framelabAPI.probeMedia(${JSON.stringify(path.join(BRIDGE, 'exports', `${name}.mp4`))})`); };
    const only = await ok([{ ...text('t1', 'CHỈ CHỮ'), duration: 1.5, yPos: 0 }], 'chi-chu');
    assert.ok(Math.abs(only.duration - 1.5) < 0.15, `dài ${only.duration}`);
    await ok([{ ...video, id: 'v2', track: 'V2', start: 0, duration: 1 }], 'chi-noi');
    await ok([{ ...video, duration: 1, volume: 'abc', scale: null, opacity: 'x', speed: '' }], 'so-hong');
    await openProject(makeProject('rong', [{ ...video, disabled: true }], media));
    const r = await cmd([{ type: 'export_video', filename: 'rong.mp4', width: 180, height: 320 }]);
    assert.ok(/Chưa có gì để xuất/.test(JSON.stringify(r)), JSON.stringify(r).slice(0, 300));
  }],
  ['Nút sao chép chép được thật', async () => {
    await openProject(makeProject('chep', [video], media)); win.show(); win.focus(); win.webContents.focus(); await sleep(300);
    await js(`(() => { const b = document.createElement('button'); b.id = 'thuChep'; b.style = 'position:fixed;left:300px;top:300px;width:90px;height:40px;z-index:999999'; b.textContent = 'x'; b.onclick = () => navigator.clipboard.writeText('đã chép').then(() => { window.__c = 'OK'; }, (e) => { window.__c = e.name + ': ' + e.message; }); document.body.appendChild(b); })(); 0`);
    for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x: 340, y: 320, button: 'left', clickCount: 1 });
    await sleep(600);
    assert.strictEqual(await js(`document.getElementById('thuChep').remove(), window.__c`), 'OK');
    assert.strictEqual(require('electron').clipboard.readText(), 'đã chép');
  }],
  ['Lưu dự án: không đè nhau, lưu hỏng thì báo, mốc nhịp còn khi mở lại, đóng app vẫn kịp lưu', async () => {
    const loi = [];
    const thu = async (ten, fn) => { try { await fn(); } catch (e) { loi.push(`${ten}: ${e.message.split('\n')[0]}`); } };
    const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
    const saved = () => js(`FrameLabLab.context().saveCurrentProjectSilently()`);
    const fresh = async (t) => { await js(`document.getElementById('homeScreen').classList.add('open'); document.getElementById('btnCreateNewProject').click(); 0`); await sleep(250); await js(`(() => { const s = FrameLabTools.context().state; s.project.name = '0101_0900'; s.clips = [${JSON.stringify(text('x', 'THAY', 0))}]; s.clips[0].text = '${t}'; })(); 0`); };
    await thu('hai dự án cùng tên', async () => {
      await fresh('Một'); const a = await saved();
      await fresh('Hai'); const b = await saved();
      assert.notStrictEqual(a.filePath, b.filePath);
      assert.strictEqual(read(a.filePath).clips[0].text, 'Một');
      const again = await saved();
      assert.strictEqual(again.filePath, b.filePath, 'lưu lần hai vẫn vào đúng tệp cũ');
    });
    await thu('lưu dồn dập', async () => {
      await fresh('Ba');
      const all = await js(`(async () => { const c = FrameLabLab.context(); return Promise.all([1, 2, 3, 4].map(() => c.saveCurrentProjectSilently())); })()`);
      assert.strictEqual(new Set(all.map((r) => r.filePath)).size, 1);
    });
    await thu('lưu dở rồi sang dự án mới', async () => {
      await fresh('Bốn');
      await js(`FrameLabLab.context().saveCurrentProjectSilently(); document.getElementById('homeScreen').classList.add('open'); document.getElementById('btnCreateNewProject').click(); 0`);
      await sleep(500);
      assert.strictEqual(await js(`FrameLabTools.context().state.currentProjectFilePath`), '', 'dự án mới không nhận nhầm tệp của dự án cũ');
    });
    await thu('lưu hỏng', async () => {
      await fresh('Năm');
      const wall = path.join(DRAFT, 'chan.txt'); fs.writeFileSync(wall, 'x'); // tệp đứng chỗ thư mục nên máy nào cũng không ghi được
      await js(`FrameLabTools.context().state.currentProjectFilePath = ${JSON.stringify(path.join(wall, 'khong', 'co.framelab'))}; document.querySelectorAll('.toast').forEach((t) => { t.textContent = ''; }); window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true })); 0`);
      await sleep(500);
      const t = await js(`[...document.querySelectorAll('.toast')].map((x) => x.textContent).join('|')`);
      assert.ok(/Chưa lưu được/.test(t) && !/Đã lưu dự án/.test(t), t || 'không báo gì');
    });
    await thu('mốc nhịp', async () => {
      const p = makeProject('moc', [video], media); const raw = read(p); raw.project.markers = [{ id: 'mk_0', time: 1.2, label: 'Nhịp 1' }, { time: 'hỏng' }]; fs.writeFileSync(p, JSON.stringify(raw));
      await openProject(p);
      assert.deepStrictEqual(JSON.parse(await js(`JSON.stringify(FrameLabTools.context().state.markers)`)), [{ id: 'mk_0', time: 1.2, label: 'Nhịp 1' }]);
    });
    await thu('đóng app', async () => {
      await fresh('Sáu'); await saved();
      await js(`FrameLabTools.context().state.clips[0].text = 'Sửa phút chót'; 0`);
      assert.ok(await js(`Boolean(framelabAPI.onFlush)`), 'không có chỗ nhận lệnh lưu khi đóng');
      const file = await js(`FrameLabTools.context().state.currentProjectFilePath`);
      win.webContents.send('app:flush');
      await until(async () => read(file).clips[0].text === 'Sửa phút chót', 'lưu khi đóng');
    });
    await thu('hàng đợi xuất', async () => {
      for (const bad of ['{}', 'null', `{ outputPath: 5, videoClips: [] }`]) assert.strictEqual((await js(`framelabAPI.enqueueBatchJob(${bad})`)).ok, false, bad);
      const dir = path.join(require('electron').app.getPath('userData'), 'hang-doi'); fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'job_1_hong.json'), JSON.stringify({ id: 'job_1_hong', status: 'pending', job: {} }));
      assert.deepStrictEqual((await js(`framelabAPI.batch.list()`)).items, []);
      fs.rmSync(path.join(dir, 'job_1_hong.json'));
    });
    await thu('lời lỗi', async () => {
      for (const c of [`framelabAPI.extractAudio({ inputPath: '/khong/co.mp4' })`, `framelabAPI.probeMedia('/khong/co.mp4')`, `framelabAPI.audioFx(null)`, `framelabAPI.videoFx.bake({ key: 'k', req: { filePath: '/khong/co.mp4' } })`]) {
        const m = await js(`(async () => { try { const r = await ${c}; return r.error || 'không lỗi'; } catch (e) { return e.message; } })()`);
        assert.ok(!/Error|ENOENT|libav|Cannot|remote method|undefined/.test(m) && m.length < 90, `${c} → ${m.slice(0, 120)}`);
      }
    });
    assert.deepStrictEqual(loi, []);
  }],
  ['Ảnh bìa: tự chọn khung nét, 8 bố cục, AI gợi ý chữ, đặt và xuất; Agent tạo được', async () => {
    await openProject(makeProject('bia', [{ ...video, duration: 3 }, { ...text('t1', 'Chữ trên video'), duration: 3, caption: true }], media));
    await js(`(() => { const x = FrameLabTools.context(); window.__ai = x.callAi; window.__ready = x.aiReady; window.__hasAi = x.hasAi; x.hasAi = () => true; x.aiReady = () => true; x.callAi = async (f) => (f === 'image' ? { ok: true, base64: (() => { const c = document.createElement('canvas'); c.width = 90; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#00ff00'; g.fillRect(0, 0, 90, 160); return c.toDataURL('image/png').split(',')[1]; })(), mimeType: 'image/png' } : { ok: true, text: window.__say }); })();0`);
    try {
      await js(`document.getElementById('btnTrackCover').click();0`);
      await until(() => js(`document.getElementById('coverDesignerModal').classList.contains('open') && FrameLabCover.B.src && document.querySelectorAll('#coverShots img').length >= 2 && !document.getElementById('coverNote').textContent`), 'khung gợi ý', 20000);
      // Nền bìa lấy từ tệp gốc nên không dính chữ của video
      assert(await js(`(() => { const d = FrameLabCover.B.src.getContext('2d').getImageData(0, 0, FrameLabCover.B.src.width, FrameLabCover.B.src.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] > 60) return false; return true; })()`), 'khung phải sạch');
      assert.strictEqual(await js(`document.getElementById('coverRatioSelect').value`), '9:16');
      await js(`window.__say = JSON.stringify([{ title: '5 mẹo <b>hay</b>', sub: 'Xem hết nhé' }, { title: 'Đừng bỏ lỡ', sub: '' }]); document.querySelector('[data-cover-ai="chu"]').click();0`);
      await until(() => js(`document.querySelectorAll('#coverIdeas button').length === 2`), 'gợi ý chữ');
      assert(!await js(`Boolean(document.querySelector('#coverIdeas b b'))`));
      await js(`document.querySelector('[data-idea="0"]').click();0`);
      assert.strictEqual(await js(`document.getElementById('coverTitleInput').value`), '5 mẹo <b>hay</b>');
      await js(`(() => { const t = document.getElementById('coverTitleInput'); t.value = '5 sai lầm khi mua xe điện'; t.dispatchEvent(new Event('input')); })();0`);
      await sleep(300);
      // Mỗi bố cục ra một hình khác nhau, chữ không tràn mép
      const seen = await js(`(async () => { const out = []; for (const [id] of FrameLabCover.LAYOUTS) for (const ratio of Object.keys(FrameLabCover.SIZES)) { const cv = FrameLabCover.paint(document.createElement('canvas'), null, { ratio, layout: id, title: 'Những điều nhất định phải biết trước khi mua xe điện chở hàng', sub: 'Nghiêng nghiêng quyển sổ', color: '#ffd54f', font: 'Anton', scale: 0.5 }); const g = cv.getContext('2d'); let edge = 0; if (!['nghieng'].includes(id)) for (const x of [0, 1, cv.width - 2, cv.width - 1]) { const d = g.getImageData(x, 0, 1, cv.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 120) edge++; } out.push([id, ratio, edge, cv.toDataURL().length]); } return out; })()`);
      assert(seen.every((x) => x[2] === 0), JSON.stringify(seen.filter((x) => x[2])));
      assert.strictEqual(new Set(seen.filter((x) => x[1] === '9:16').map((x) => x[3])).size, 7, 'bố cục số lớn không có số thì về bố cục dưới, còn lại khác nhau');
      await js(`document.querySelector('[data-layout-pick="so"]').click();0`);
      await anh('anh-bia');
      await js(`document.querySelector('[data-cover-ai="ve"]').click();0`);
      await until(() => js(`FrameLabCover.B.src.width === 90`), 'nền AI vẽ');
      await js(`document.getElementById('btnApplyCoverProject').click();0`);
      assert(!await js(`document.getElementById('coverDesignerModal').classList.contains('open')`));
      const url = await js(`document.getElementById('exportCoverImg').src`);
      assert(url.startsWith('data:image/jpeg'));
      await js(`document.getElementById('btnExportTop').click();0`);
      await sleep(300);
      assert.strictEqual(await js(`document.getElementById('exportCoverImg').src`), url, 'mở hộp xuất không được thay ảnh bìa đã đặt');
      await js(`document.querySelector('#exportModal [data-close-modal]').click();0`);
      const r = await js(`FrameLabTools.context().agent([{ type: 'run_tool', tool: 'anh-bia', options: { title: 'Thử xem', layout: 'khoi', ratio: '16:9' } }])`);
      assert(r.results[0].ok && r.results[0].media && r.results[0].media[0].type === 'image', JSON.stringify(r.results));
      assert(await js(`FrameLabTools.context().state.mediaLibrary.some((m) => m.made === 'anh-bia' && m.width === 1920 && m.height === 1080)`));
      // Hình minh họa theo lời
      await js(`window.__say = JSON.stringify(['a red truck on a hill']); FrameLabTools.run('minh-hoa', { n: 3 })`);
      assert(await js(`FrameLabTools.context().state.clips.some((c) => c.type === 'image' && c.start === 0 && Math.abs(c.duration - 3) < 0.01 && c.track !== 'V1')`), 'hình minh họa trên lớp phủ');
    } finally { await js(`(() => { const x = FrameLabTools.context(); x.callAi = window.__ai; x.aiReady = window.__ready; x.hasAi = window.__hasAi; })();0`); }
  }],
  ['Kịch bản, caption: đúng giới hạn từng nơi, báo số lạ, đưa kịch bản sang Dựng cả video', async () => {
    await openProject(makeProject('viet', [{ ...video, duration: 3 }, { ...text('t1', 'Xe chở được 500 kg, giá 25 triệu, bảo hành 12 tháng, giao tận nơi trong ngày hôm nay'), duration: 3, caption: true }], media));
    await js(`(() => { const x = FrameLabTools.context(); window.__ai = x.callAi; window.__hasAi = x.hasAi; x.hasAi = () => true; window.__asked = []; x.callAi = async (f, call) => { await call({ }).catch(() => {}); return { ok: true, text: window.__say }; }; })();0`);
    try {
      await js(`FrameLabExt.open('tro-ly-viet');0`);
      await openTab('ext');
      await js(`window.__say = JSON.stringify({ tiktok: { text: 'Chở 500 kg, giảm 30% <img src=x onerror=1> #xe', tags: ['xe điện', 'chở hàng', 'a', 'b', 'c', 'd'] }, facebook: { text: 'x '.repeat(4000), tags: ['một', 'hai', 'ba', 'bốn'] } }); document.querySelector('.ext-form [data-act="run"]').click();0`);
      await until(() => js(`document.querySelectorAll('.vt-card').length === 2`), 'hai caption');
      await until(() => js(`!FrameLabTools.busy()`), 'xong');
      const got = await js(`FrameLabWriter.R.caption`);
      assert(got.tiktok.text.endsWith('#xeđiện #chởhàng #a #b #c') && !/#xe\b(?!đ)/.test(got.tiktok.text), got.tiktok.text);
      assert(got.facebook.text.length <= 5000 && (got.facebook.text.match(/#/g) || []).length === 3);
      assert.deepStrictEqual(got.tiktok.odd, ['30'], 'số không có trong video phải được báo');
      assert(!await js(`Boolean(document.querySelector('.vt-card img'))`));
      await anh('caption');
      await js(`[...document.querySelectorAll('.ext-form [data-opt="mode"]')].find((b) => b.dataset.val === 'kich-ban').click();0`);
      await js(`(() => { const t = document.querySelector('.ext-form textarea'); t.value = 'Xe ba gác điện 500 kg'; t.dispatchEvent(new Event('input')); window.__say = JSON.stringify({ hooks: ['Xe này chở được bao nhiêu?', 'Đừng mua vội', 'Một ngày ở xưởng'], scenes: [{ secs: 3, show: 'Xe lên dốc', say: 'Xe chở 500 kg', text: '500 kg' }, { secs: 4, show: 'Cận bánh', say: 'Bánh to', text: '' }], cta: 'Gọi ngay', cover: ['Xe 500 kg', 'Lên dốc'] }); document.querySelector('.ext-form [data-act="run"]').click(); })();0`);
      await until(() => js(`document.querySelectorAll('.vt-table tr').length === 2 && !FrameLabTools.busy()`), 'bảng cảnh');
      await js(`document.querySelectorAll('[data-vt-hook]')[1].click();0`);
      await js(`document.querySelector('.ext-form').scrollIntoView();0`);
      await anh('kich-ban');
      const said = await js(`FrameLabTools.context().agent([{ type: 'run_tool', tool: 'tro-ly-viet', options: { mode: 'kich-ban', brief: 'Xe 500 kg' } }])`);
      assert(said.results[0].ok && /hooks/.test(JSON.stringify(said)), JSON.stringify(said).slice(0, 400));
      await js(`document.querySelector('.ext-form [data-act="dua"]').click();0`);
      await until(() => js(`Boolean(document.querySelector('[data-f-brief]'))`), 'bảng Dựng cả video');
      assert(/Mở đầu: Đừng mua vội/.test(await js(`document.querySelector('[data-f-brief]').value`)));
    } finally { await js(`(() => { const x = FrameLabTools.context(); x.callAi = window.__ai; x.hasAi = window.__hasAi; FrameLabScenePanel.setFilm({ brief: '', plan: null }); })();0`); }
  }],
  ['Mimvox: chưa cài thì mời cài, cài rồi thì đọc bằng giọng của mình ở cả ba nơi, thêm giọng phải tự đánh dấu', async () => {
    const Ext = require(path.join(APP, 'electron', 'ext-tools.js'));
    const http = require('http');
    const dir = path.join(userData, 'mimvox-gia');
    fs.mkdirSync(dir, { recursive: true });
    const sound = file('mimvox_ra.mp3');
    require('child_process').execFileSync(require(path.join(APP, 'electron', 'ffmpeg-engine.js')).resolveBinary('ffmpeg'), ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=300:d=2', sound]);
    const asked = [];
    const srv = http.createServer((q, r) => { const b = []; q.on('data', (c) => b.push(c)).on('end', () => {
      if (q.url === '/v1/audio/speech') { asked.push(JSON.parse(Buffer.concat(b))); return r.end(fs.readFileSync(sound)); }
      return r.end(JSON.stringify(q.url === '/health' ? { api_version: 1 } : { voices: [{ id: 'cua-toi', name: 'Giọng <b>tôi</b>', language: 'vi' }] }));
    }); });
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    Ext.mimvox.setup({ dir, data: dir, port: srv.address().port });
    try {
      await openProject(makeProject('mimvox', [], media));
      await js(`FrameLabExt.sync()`);
      await js(`FrameLabExt.open('mimvox');0`);
      await openTab('ext');
      assert(await js(`Boolean(document.querySelector('[data-get="main"]')) && !document.querySelector('.ext-form')`), 'Chưa cài thì chỉ có nút tải');
      await anh('mimvox-chua-cai');
      fs.writeFileSync(path.join(dir, process.platform === 'win32' ? 'mimvox-server.exe' : 'mimvox-server'), '');
      fs.writeFileSync(path.join(dir, 'runtime.toml'), '');
      await js(`FrameLabExt.sync()`);
      await js(`document.querySelector('[data-mim="list"]').click();0`);
      await until(() => js(`Boolean([...document.querySelectorAll('[data-mim-voice] option')].find((o) => o.value === 'cua-toi'))`), 'danh sách giọng');
      assert.strictEqual(await js(`document.querySelector('[data-mim-voice]').textContent.trim()`), 'Giọng <b>tôi</b>');
      await js(`(() => { const t = document.querySelector('.ext-form textarea'); t.value = 'Xin chào cả nhà'; t.dispatchEvent(new Event('input')); })();0`);
      await anh('mimvox-doc');
      await js(`document.querySelector('.ext-form [data-act="run"]').click();0`);
      await until(() => js(`FrameLabTools.context().state.clips.some((c) => c.type === 'audio')`), 'clip giọng đọc', 15000);
      assert(asked[0].voice === 'cua-toi' && asked[0].input === 'Xin chào cả nhà');
      // Agent không tự nhân bản giọng được
      assert(/người dùng tự bấm/.test(await js(`FrameLabTools.call('mimvox', { mode: 'them', own: true, name: 'x' }).then(() => '', (e) => e.message)`)));
      assert(/cua-toi/.test(await js(`JSON.stringify(FrameLabTools.describe('mimvox'))`)));
      await js(`[...document.querySelectorAll('.ext-form [data-opt="mode"]')].find((b) => b.dataset.val === 'them').click();0`);
      await anh('mimvox-them');
      // Có mặt ở Giọng đọc và Chú thích
      await openTab('audio');
      await js(`document.querySelector('[data-audiosub="voice"]').click();0`);
      assert(await js(`Boolean(document.querySelector('#selOwnVoice option[value="cua-toi"]'))`));
      await anh('mimvox-giong-doc');
      await js(`(() => { const t = document.getElementById('ttsTextInput'); t.value = 'Câu thứ hai'; t.dispatchEvent(new Event('input')); document.getElementById('btnRunOwnVoice').click(); })();0`);
      await until(() => js(`FrameLabTools.context().state.clips.filter((c) => c.type === 'audio').length === 2`), 'clip thứ hai', 15000);
      await openTab('captions');
      assert(await js(`Boolean(document.querySelector('#captionVoice option[value="mimvox:cua-toi"]'))`));
    } finally {
      srv.close(); srv.closeAllConnections();
      fs.rmSync(dir, { recursive: true, force: true });
      Ext.mimvox.setup({ dir: '', data: '', port: 8765 });
      await js(`FrameLabExt.open('');FrameLabExt.sync()`);
    }
  }],
  ['Mở rộng: tải hỏng, mất mạng, bấm dừng đều quay về như cũ, không để tệp rác', async () => {
    const Ext = require(path.join(APP, 'electron', 'ext-tools.js'));
    const root = path.join(userData, 'mo-rong');
    const go = async (fetchFn, press) => {
      Ext.setup({ fetch: fetchFn });
      await js(`FrameLabExt.open('ytdlp');0`);
      await openTab('ext');
      await js(`document.querySelector('[data-get="main"]').click();0`);
      if (press) { await until(() => js(`Boolean(document.querySelector('[data-halt]'))`), 'thanh tải'); await sleep(300); await js(`document.querySelector('[data-halt]').click();0`); }
      await until(() => js(`Boolean(document.querySelector('[data-get="main"]'))`), 'nút Tải trở lại', 25000);
      return js(`document.getElementById('toast') ? document.getElementById('toast').textContent : (document.querySelector('.toast') || {}).textContent || ''`);
    };
    await go(async () => { throw new TypeError('fetch failed'); });
    assert.strictEqual(Ext.status().ytdlp.busy, false);
    await go(async () => new Response(Buffer.alloc(Ext.TOOLS.ytdlp.files.win32[0].size), { status: 200, headers: { 'content-length': String(Ext.TOOLS.ytdlp.files.win32[0].size) } }));
    assert(!fs.existsSync(path.join(root, 'ytdlp', 'cai.json')) && !fs.readdirSync(path.join(root, 'ytdlp')).some((f) => /yt-dlp/.test(f) && !/tai$/.test(f) && process.platform === 'win32'), 'Tệp sai mã kiểm không được dùng');
    await go(async (_u, o) => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(1000)); o.signal.addEventListener('abort', () => c.error(Object.assign(new Error('aborted'), { name: 'AbortError' }))); } }), { status: 200 }), true);
    assert.strictEqual(Ext.status().ytdlp.ready, false);
    await js(`FrameLabExt.open('');FrameLabTools.context().rerender();0`);
  }],
  ['Mở rộng: cắt khoảng lặng, bộ lọc tự gõ bị chặn khi đọc tệp, chuyển tiếp GL xuất được', async () => {
    await openProject(makeProject('GL', [video, { ...video, id: 'v2', start: video.duration, transition: 'gl_PaperTear' }], media));
    const toast = (v) => js(`(async () => { const C = FrameLabTools.context(); const k = C.toast; const got = []; C.toast = (m) => { got.push(m); k(m); }; C.select('${video.id}'); try { await FrameLabTools.run('ffmpeg-tu-do', ${JSON.stringify(v)}); } finally { C.toast = k; } return got.join('|'); })()`);
    assert.match(await toast({ vf: 'movie=c:/x.mp4', af: '' }), /Không dùng được bộ lọc "movie"/);
    assert.match(await toast({ vf: 'eq=contrast=abc', af: '' }), /viết sai/);
    const out = await js(`FrameLabTools.context().exportVariant({ name: 'gl_thu' }, () => false)`);
    assert(fs.existsSync(out) && fs.statSync(out).size > 5000);
    await until(() => !fs.readdirSync(path.join(userData, 'tool-tmp')).some((f) => f.startsWith('ct_')), 'dọn tệp tạm sau khi xuất', 4000);
  }],
  ['Cài đặt: ô key nào cũng có nút Hiện, đóng hộp thì key được che lại', async () => {
    const ids = await js(`(() => { document.getElementById('aiModal').classList.add('open'); return [...document.querySelectorAll('#aiModal input[type="password"]')].map((x) => x.id); })()`);
    assert.deepStrictEqual(ids, ['geminiKeyInput', 'groqKeyInput', 'claudeKeyInput', 'pixabayKeyInput', 'freesoundKeyInput', 'khoTokenInput']);
    const look = () => js(`[...document.querySelectorAll('[data-show-key]')].map((b) => document.getElementById(b.dataset.showKey).type + ':' + b.textContent)`);
    await js(`document.querySelectorAll('[data-show-key]').forEach((b) => b.click());0`);
    assert.deepStrictEqual(await look(), ids.map(() => 'text:Ẩn'));
    await js(`document.querySelector('[data-show-key="khoTokenInput"]').click();0`);
    assert.strictEqual(await js(`document.getElementById('khoTokenInput').type`), 'password');
    await js(`document.getElementById('aiModal').classList.remove('open');0`);
    await sleep(80);
    assert.deepStrictEqual(await look(), ids.map(() => 'password:Hiện'));
  }],
  ['Nền tảng: gắn key, che key, tạo video vào thẳng dự án, sai key và bấm dừng đều báo gọn', async () => {
    const hub = require(path.join(APP, 'electron', 'gen-hub.js'));
    const pic = (f) => fs.readFileSync(path.join(MEDIA, f));
    const mock = require(path.join(APP, 'tests', 'mock', 'platforms.js'))({ mp4: pic('red.mp4'), png: pic('blue.png'), mp3: pic('tone.wav') });
    hub.setup({ fetch: mock.fetch, fast: 60 });
    global.nenTang = mock;
    await openProject(makeProject('NT', [video], media));
    await openTab('ext');
    const at = (id) => js(`FrameLabExt.view.open = '${id}'; FrameLabTools.context().rerender(); 0`);
    const press = () => js(`document.querySelector('.ext-form [data-act]').click(); 0`);
    const toast = (re, what) => until(() => js(`[...document.querySelectorAll('.toast')].map((x) => x.textContent).join('|')`).then((t) => re.test(t) && t), what);
    await at('gen-fal');
    await press();
    await toast(/Chưa có key fal\.ai/, 'báo thiếu key');
    assert.strictEqual(mock.log.length, 0);
    const setKey = (v) => js(`(() => { const k = document.querySelector('[data-key]'); k.value = '${v}'; k.dispatchEvent(new Event('change')); document.querySelector('[data-test]').click(); })(); 0`);
    await setKey('sai-khoa-bi-mat');
    await until(() => js(`document.querySelector('[data-note]').textContent`).then((t) => /key không đúng/.test(t) && !/sai-khoa/.test(t)), 'báo sai key mà không nhắc lại key');
    await setKey('GOODid:khoa-bi-mat');
    await until(() => js(`document.querySelector('[data-note]').textContent`).then((t) => t === 'Key dùng được'), 'key đúng');
    assert.deepStrictEqual(await js(`(() => { const k = document.querySelector('[data-key]'); const a = k.type; document.querySelector('[data-eye]').click(); return [a, k.type]; })()`), ['password', 'text']);
    if (require('electron').safeStorage.isEncryptionAvailable()) assert(!fs.readFileSync(path.join(userData, 'capcap-config.json'), 'utf8').includes('khoa-bi-mat'), 'Key nền tảng còn nằm dạng chữ');
    await js(`(() => { const p = document.querySelector('[data-i="prompt"]'); p.value = 'Xe chạy qua cầu'; p.dispatchEvent(new Event('input')); document.querySelectorAll('[data-pic]')[1].click(); })(); 0`);
    await press();
    const made = await until(() => js(`FrameLabTools.context().state.mediaLibrary.find((m) => m.made === 'gen-fal')`), 'video về dự án');
    assert(made.type === 'video' && made.filePath.includes('Mo-rong') && fs.existsSync(made.filePath), JSON.stringify(made));
    const body = mock.log.find((x) => x.method === 'POST').body;
    assert(body.prompt === 'Xe chạy qua cầu' && /^data:image\/png/.test(body.image_url) && body.aspect_ratio === '9:16', JSON.stringify(body).slice(0, 200));
    await until(() => js(`!FrameLabTools.busy() && FrameLabTools.context().state.clips.some((c) => c.mediaId === '${made.id}')`), 'đặt lên dòng thời gian');
    assert(await js(`Boolean(document.querySelector('[data-made="${made.id}"]'))`), 'Thẻ phải liệt kê thứ vừa tạo');
    // Bấm dừng giữa chừng
    mock.reset(); mock.S.slow = 1e9;
    await press();
    await until(() => mock.log.some((x) => /status/.test(x.path)), 'đang chờ');
    assert(await js(`(() => { const j = document.querySelector('.ext-form .tool-job'); return !j.hidden && j.getBoundingClientRect().height > 10; })()`), 'Phải thấy tiến độ');
    await js(`document.querySelector('.ext-form [data-do="stop"]').click(); 0`);
    await until(() => js(`!FrameLabTools.busy()`), 'dừng');
    await until(() => mock.log.some((x) => x.method === 'PUT'), 'báo nền tảng hủy');
    mock.S.slow = 2; mock.reset();
    // Nền tảng tự thêm bằng cURL
    await at('gen-khac');
    await js(`(() => { const put = (k, v) => { const x = document.querySelector('[data-n="' + k + '"]'); x.value = v; x.dispatchEvent(new Event('input')); }; put('name', 'Nhà mới <b>'); put('key', 'GOOD-khoa-rieng'); put('curl', ${JSON.stringify('curl https://api.nha-moi.example/v1/videos -H "Authorization: Bearer sk-cu" -d \'{"prompt": "a cat", "duration": 5}\'')}); })(); 0`);
    await press();
    await until(() => js(`document.querySelector('.gen-rows [data-c]') && !document.querySelector('.gen-rows b')`), 'có nền tảng mới, tên lạ không thành thẻ HTML');
    await js(`(() => { const p = document.querySelector('[data-i="prompt"]'); p.value = 'Một con mèo'; p.dispatchEvent(new Event('input')); })(); 0`);
    await press();
    await until(() => js(`FrameLabTools.context().state.mediaLibrary.some((m) => m.made === 'gen-khac')`), 'tạo bằng nền tảng tự thêm');
    const cfg = fs.readFileSync(path.join(userData, 'capcap-config.json'), 'utf8');
    assert(!cfg.includes('sk-cu'), 'Key trong lệnh dán không được lưu');
    // Trang lạ không mở được từ app
    assert.deepStrictEqual(await js(`Promise.all(['https://fal.ai/dashboard/keys.evil.com', 'file:///c:/', 'https://fal.ai/dashboard/keys?x=1'].map((u) => framelabAPI.openSourcePage(u).then((r) => Boolean(r && r.ok !== false && r), () => false)))`), [false, false, false]);
  }],
  ['Máy chủ MCP: thêm, kết nối, điền bảng, chạy ra tệp, máy chủ chết giữa chừng, xóa', async () => {
    const dir = path.join(TMP, 'may chu');
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(MEDIA, 'blue.png'), path.join(dir, 'ket xuat.png'));
    const conf = { mcpServers: { 'Dựng 3D': { command: process.execPath, args: [path.join(APP, 'tests', 'mock', 'mcp-server.js'), dir], env: { ELECTRON_RUN_AS_NODE: '1' } } } };
    await js(`FrameLabExt.view.open = 'may-chu'; FrameLabTools.context().rerender(); 0`);
    const act = (a) => js(`document.querySelector('.ext-form [data-act="${a}"]').click(); 0`);
    const idle = (what) => until(() => js(`!FrameLabTools.busy()`), what);
    await js(`(() => { const x = document.querySelector('[data-m="text"]'); x.value = ${JSON.stringify(JSON.stringify(conf))}; x.dispatchEvent(new Event('input')); })(); 0`);
    await act('them');
    await until(() => js(`document.querySelector('.ext-form [data-act="noi"]')`).catch(() => false).then(() => js(`Boolean(document.querySelector('.ext-form [data-act="noi"]'))`)), 'thêm xong');
    await act('noi');
    await until(() => js(`Boolean(document.querySelector('[data-mt]'))`), 'kết nối, thấy công cụ');
    assert.strictEqual(await js(`document.querySelectorAll('[data-mt] option').length`), 6);
    await act('chay');
    await idle('thiếu ô bắt buộc');
    assert(await js(`[...document.querySelectorAll('.toast')].some((x) => /Còn thiếu: name/.test(x.textContent))`));
    await js(`(() => { const x = document.querySelector('[data-a="name"]'); x.value = 'nhà'; x.dispatchEvent(new Event('input')); const y = document.querySelector('[data-a="samples"]'); y.value = '16'; y.dispatchEvent(new Event('input')); })(); 0`);
    await act('chay');
    await until(() => js(`FrameLabTools.context().state.mediaLibrary.some((m) => m.made === 'may-chu' && m.type === 'image')`), 'ảnh về dự án');
    await idle('chạy xong');
    assert(/Xong nhà number/.test(await js(`document.querySelector('.gen-out').textContent`)));
    await js(`(() => { const x = document.querySelector('[data-mt]'); x.value = 'die'; x.dispatchEvent(new Event('change')); })(); 0`);
    await act('chay');
    await idle('máy chủ chết');
    assert(await js(`[...document.querySelectorAll('.toast')].some((x) => /đã dừng/.test(x.textContent))`), 'Máy chủ chết phải báo');
    await js(`FrameLabGen.sync().then(() => { FrameLabTools.context().rerender(); return 0; })`);
    assert(await js(`Boolean(document.querySelector('.ext-form [data-act="noi"]'))`), 'Chết rồi thì cho kết nối lại');
    await act('noi');
    await until(() => js(`Boolean(document.querySelector('[data-mt]'))`), 'kết nối lại');
  }],
  ['Agent dùng nền tảng và máy chủ: thiếu key báo ngay, tốn tiền phải được người dùng cho phép', async () => {
    const mock = global.nenTang;
    mock.reset();
    await openProject(makeProject('AG_NT', [video], media));
    const one = async (a) => (await cmd([a])).results[0];
    const no = await one({ type: 'gen_media', platform: 'kling', prompt: 'x' });
    assert(!no.ok && /Chưa có key Kling/.test(no.msg) && /Không hỏi key/.test(no.msg), JSON.stringify(no));
    assert(!(await one({ type: 'run_tool', tool: 'gen-fal' })).ok, 'Không chạy vòng qua run_tool để khỏi hỏi');
    assert(!(await one({ type: 'run_tool', tool: 'may-chu', action: 'them' })).ok);
    const ask = async (yes, keep) => { await until(() => js(`Boolean(document.querySelector('.gen-ask'))`), 'hỏi người dùng'); const t = await js(`document.querySelector('.gen-ask').textContent`); await js(`${keep ? `document.querySelector('.gen-ask input').checked = true;` : ''}document.querySelector('.gen-ask [data-${yes ? 'yes' : 'no'}]').click(); 0`); return t; };
    const act = { type: 'gen_media', platform: 'fal', kind: 'video', prompt: 'Thuyền trên sông <img src=x onerror=1>', images: ['anh1'], start: 1.5, name: 'Thuyền' };
    let wait = one(act);
    const said = await ask(false);
    assert(/fal\.ai/.test(said) && /Thuyền trên sông <img/.test(said) && /tài khoản của bạn/.test(said), said);
    assert(!(await wait).ok && !mock.log.some((x) => x.method === 'POST'), 'Từ chối thì không gửi gì đi');
    wait = one(act);
    await ask(true, true);
    const r = await wait;
    assert(r.ok && r.media.length === 1, JSON.stringify(r));
    const c = (await state()).clips.find((x) => x.name === 'Thuyền');
    assert(c && c.start === 1.5 && c.track !== 'V1', JSON.stringify(c));
    const again = await one({ ...act, addToTimeline: false });
    assert(again.ok && again.mediaId && !(await js(`Boolean(document.querySelector('.gen-ask'))`)), 'Đã chọn không hỏi lại thì chạy luôn');
    const list = await one({ type: 'list_extras', kind: 'platform' });
    assert(list.items.find((x) => x.id === 'fal').ready && !list.items.find((x) => x.id === 'kling').ready && list.items.some((x) => x.server === 'Dựng 3D' && x.tools.length === 6), JSON.stringify(list).slice(0, 300));
    wait = one({ type: 'mcp_call', server: 'Dựng 3D', tool: 'render_scene', args: { name: 'cầu' }, start: 0 });
    await ask(true);
    const m = await wait;
    assert(m.ok && /Xong cầu/.test(m.text) && m.media.length === 1, JSON.stringify(m));
    assert(/không có máy chủ/i.test((await one({ type: 'mcp_call', server: 'lạ', tool: 'x' })).msg));
    for (const f of fs.readdirSync(path.join(BRIDGE, 'results'))) assert(!/bi-mat|khoa-rieng/.test(fs.readFileSync(path.join(BRIDGE, 'results', f), 'utf8')), 'Key lọt ra cầu nối');
    assert(!/bi-mat|khoa-rieng/.test(fs.readFileSync(path.join(BRIDGE, 'state.json'), 'utf8')));
    await js(`FrameLabExt.view.open = 'may-chu'; FrameLabTools.context().openTab('ext'); FrameLabTools.context().rerender(); document.querySelector('[data-sdel]').click(); 0`);
    await until(() => js(`!document.querySelector('[data-sdel]') && Boolean(document.querySelector('[data-m="text"]'))`), 'xóa máy chủ');
  }],
  ['Ý tưởng: lấy phong cách từ trang web và ảnh, dùng được ngay cho cảnh, trang lạ không chạm được app', async () => {
    const hits = [];
    const web = require('http').createServer((q, s) => { hits.push(q.url); s.setHeader('content-type', 'text/html; charset=utf-8'); s.setHeader('set-cookie', 'a=1'); if (q.url === '/hong') s.statusCode = 403; s.end('<title>Studio Xanh | Trang chủ</title><style>body{margin:0;background:#102a43;color:#f0f4f8;font-family:"Be Vietnam Pro"}h1{font-family:"Playfair Display";font-size:90px}div{width:600px;height:300px;background:#f7b32b}</style><h1>Tiêu đề</h1><div></div><p>Chữ</p><script>window.open("https://a.example");alert(1);document.title+=typeof require+typeof framelabAPI</script>'); });
    await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
    const at = `http://127.0.0.1:${web.address().port}`;
    try {
      await js(`FrameLabExt.view.open = 'phong-cach'; FrameLabTools.context().openTab('ext'); FrameLabTools.context().rerender(); 0`);
      const wins = BrowserWindow.getAllWindows().length;
      await js(`(() => { const x = document.querySelector('[data-l="url"]'); x.value = '${at}/'; x.dispatchEvent(new Event('input')); document.querySelector('.ext-form [data-act]').click(); })(); 0`);
      const st = await until(() => js(`(FrameLabTools.context().state.settings.myStyles || [])[0]`), 'phong cách mới');
      const near = (h, t) => [1, 3, 5].every((i) => Math.abs(parseInt(h.slice(i, i + 2), 16) - parseInt(t.slice(i, i + 2), 16)) < 14);
      assert(near(st.pal[0], '#102a43') && near(st.pal[1], '#f7b32b') && /Playfair Display/.test(st.fonts) && st.name === 'Studio Xanh', JSON.stringify(st));
      await until(() => BrowserWindow.getAllWindows().length === wins, 'đóng cửa sổ chụp trang');
      const made = await cmd([{ type: 'create_scene', template: 'mo-dau', values: {}, style: st.id, secs: 1 }]);
      assert(made.ok && made.results[0].ok, JSON.stringify(made.results));
      const two = await cmd([{ type: 'learn_style', mediaId: 'mi', name: 'Từ ảnh' }]);
      assert(two.results[0].ok && two.results[0].pal.length >= 1, JSON.stringify(two.results));
      const bad = await cmd([{ type: 'learn_style', url: `${at}/hong` }]);
      assert(!bad.results[0].ok && /chặn app mở/.test(bad.results[0].msg), JSON.stringify(bad.results));
      assert(!(await cmd([{ type: 'learn_style', url: 'file:///etc/passwd' }])).results[0].ok);
      assert.strictEqual(readJson(path.join(userData, 'capcap-config.json')).settings.myStyles.length, 2);
      await js(`FrameLabExt.view.open = 'phong-cach'; FrameLabTools.context().rerender(); document.querySelector('[data-sx]').click(); 0`);
      assert.strictEqual(await js(`document.querySelectorAll('[data-sx]').length`), 1);
    } finally { web.close(); web.closeAllConnections(); }
  }],
  ['Xưởng cảnh: Agent vẽ cảnh, sửa lại, hoàn tác, mở lại dự án vẫn sửa được mã nguồn', async () => {
    const p = makeProject('CANH', [video], media);
    await openProject(p);
    const r = await cmd([{ type: 'create_scene', template: 'so-lon', values: { so: '42 km', nhan: 'Quãng đường' }, secs: 1, start: 0, as: 'a' }]);
    assert(r.results[0].ok, JSON.stringify(r.results[0]).slice(0, 300));
    const one = async () => (await state()).clips.find((c) => c.id !== 'v1');
    const first = await one();
    const srcOf = () => js(`(() => { const C = FrameLabTools.context(); const c = C.state.clips.find((x) => x.id === '${first.id}'); const m = C.state.mediaLibrary.find((x) => x.id === c.mediaId); return JSON.stringify({ file: c.filePath, v: m.canh && m.canh.v, html: Boolean(m.canh && m.canh.html), made: m.made }); })()`).then(JSON.parse);
    const a = await srcOf();
    assert(fs.existsSync(a.file) && a.html && a.v.so === '42 km' && a.made === 'xuong-canh');
    const up = await cmd([{ type: 'update_scene', clipId: first.id, values: { so: '50 km' } }]);
    assert(up.results[0].ok, JSON.stringify(up.results[0]).slice(0, 300));
    const b = await srcOf();
    assert(b.file !== a.file && b.v.so === '50 km' && b.v.nhan === 'Quãng đường', 'Sửa một ô không được mất ô khác');
    await click('btnUndo');
    assert.strictEqual((await srcOf()).file, a.file);
    await click('btnRedo');
    await menu('save-project');
    await openProject(makeProject('CANH2', [], []));
    await openProject(p);
    assert.strictEqual((await srcOf()).v.so, '50 km');
    for (const bad of [{ type: 'create_scene', template: 'khong-co', values: {} }, { type: 'create_scene', html: '   ' }, { type: 'update_scene', clipId: 'v1', values: { so: '1' } }, { type: 'update_scene', clipId: 'ma-la' }]) {
      const x = await cmd([bad]);
      assert(x.results[0].ok === false && !/undefined|\[object|is not/.test(x.results[0].msg), JSON.stringify(x.results[0]).slice(0, 200));
    }
  }],
  ['Xưởng cảnh: mã độc không ra khỏi khung, mã treo tự thoát, cảnh sau vẫn chạy', async () => {
    const secret = path.join(TMP, 'bi-mat.txt');
    fs.writeFileSync(secret, 'MAT');
    const look = (html, more = {}) => js(`window.framelabAPI.scene.look(${JSON.stringify({ html, w: 360, h: 640, secs: 1, times: [0.5], ...more })}).then((r) => JSON.stringify({ ...r, shots: (r.shots || []).length }))`).then(JSON.parse);
    const spy = await look(`<p id="o">a</p><script>
      const say = []; const add = (k, v) => { say.push(k + '=' + v); };
      window.hop = Promise.allSettled([
        fetch('file:///${secret.replace(/\\/g, '/')}').then(() => add('tep', 1)),
        fetch('https://example.com/').then(() => add('mang', 1)),
        import('https://example.com/a.js').then(() => add('ma', 1))
      ]).then(() => { if (typeof require !== 'undefined' || typeof process !== 'undefined' || window.framelabAPI) add('app', 1); try { window.open('https://example.com'); location.href = 'https://example.com'; } catch (e) {} if (say.length) throw new Error('RO RI ' + say.join()); });
      gsap.to('#o', { x: 100, duration: 1 });</script>`);
    assert(!/RO RI/.test(JSON.stringify(spy)), JSON.stringify(spy).slice(0, 300));
    const broken = await look('<p>a</p><script>khong.co.gi()</script>');
    assert(broken.ok && broken.errors.length > 0, 'Mã lỗi phải được báo để AI sửa');
    const hang = await look('<p>a</p><script>for (;;) {}</script>');
    assert(hang.ok === false && /quá lâu|vô tận/.test(hang.error), JSON.stringify(hang).slice(0, 200));
    const good = await look('<p id="k" style="color:#fff;font-size:40px">Chào</p><script>gsap.from("#k",{opacity:0,duration:.4})</script>');
    assert(good.ok && good.shots === 1 && good.errors.length === 0, `Cảnh sau phải chạy lại được: ${JSON.stringify(good).slice(0, 200)}`);
  }],
  ['Dựng cả video từ danh sách cảnh: một lần hoàn tác, cảnh sai vẫn ra bản dựng, công cụ báo lỗi dễ hiểu', async () => {
    await openProject(makeProject('PHIM', [text('cu', 'CU')], media));
    const r = await cmd([{ type: 'make_video', style: 'neon', music: 'khong', voice: 'khong', scenes: [
      { kind: 'canh', tpl: 'mo-dau', v: { chinh: 'Vì sao trời xanh?' }, secs: 1.2 },
      { kind: 'clip', media: 'red.mp4', secs: 1.2 },
      { kind: 'canh', tpl: 'mau-khong-co', v: { chinh: 'Vẫn phải ra cảnh' }, secs: 1.2 }
    ] }]);
    assert(r.results[0].ok, JSON.stringify(r.results[0]).slice(0, 300));
    const clips = (await state()).clips;
    const line = clips.filter((c) => c.track === 'V1').sort((x, y) => x.start - y.start);
    assert(line.length >= 2, `V1: ${JSON.stringify(line.map((c) => c.name))}`);
    line.forEach((c, i) => { if (i) assert(Math.abs(c.start - line[i - 1].start - line[i - 1].duration) < 0.06, 'Cảnh phải nối liền'); });
    await click('btnUndo');
    assert.deepStrictEqual((await state()).clips.map((c) => c.id), ['cu'], 'Một lần hoàn tác là về như cũ');
    const list = await cmd([{ type: 'list_extras', kind: 'tool' }, { type: 'list_extras', kind: 'form' }, { type: 'list_extras', kind: 'la' }]);
    assert(list.results[0].items.length > 10 && list.results[1].items.length > 10 && list.results[2].ok === false, JSON.stringify(list.results).slice(0, 300));
    for (const bad of [{ type: 'run_tool', tool: 'khong-co' }, { type: 'run_tool', tool: 'xoa-vat' }, { type: 'make_video', scenes: [] }]) {
      const x = await cmd([bad]);
      assert(x.results[0].ok === false && !/undefined|\[object|is not a/.test(x.results[0].msg), JSON.stringify(x.results[0]).slice(0, 200));
    }
  }],
  ['Màu bản xuất trùng khung xem trước: ảnh, bộ lọc gốc, dải đen', async () => {
    const { spawnSync } = require('child_process');
    const ff = require(path.join(APP, 'electron', 'ffmpeg-engine.js')).resolveBinary('ffmpeg');
    const still = { id: 'i1', mediaId: 'mi', type: 'image', track: 'V1', name: 'blue.png', filePath: file('blue.png'), start: 0, duration: 1, scale: 400, volume: 100, effect: 'none', filterPreset: 'none' };
    for (const [n, look] of [['goc', {}], ['vintage', { filterPreset: 'vintage' }], ['dai', { effect: 'cinema_bars' }]]) {
      await openProject(makeProject(`MAU_${n}`, [{ ...still, ...look }], media));
      await js(`FrameLabTools.context().seek(0.5);0`);
      await sleep(700);
      const seen = JSON.parse(await js(`(() => { const c = document.getElementById('previewCanvas'); const g = c.getContext('2d'); return JSON.stringify([[0.5, 0.5], [0.5, 0.03]].map(([x, y]) => [...g.getImageData(Math.floor(c.width * x), Math.floor(c.height * y), 1, 1).data].slice(0, 3))); })()`));
      const out = await js(`FrameLabTools.context().exportVariant({ name: 'mau_${n}' }, () => false)`);
      const px = spawnSync(ff, ['-v', 'error', '-ss', '0.5', '-i', out, '-frames:v', '1', '-vf', 'scale=100:100:in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24', '-f', 'rawvideo', '-']).stdout;
      [[50, 50], [50, 3]].forEach(([x, y], i) => { const k = (y * 100 + x) * 3; for (let c = 0; c < 3; c++) assert(Math.abs(px[k + c] - seen[i][c]) <= 10, `${n} điểm ${i}: xuất ${[...px.subarray(k, k + 3)]} xem ${seen[i]}`); });
    }
  }],
  ['Dự án .capcap cũ vẫn mở, lưu, liệt kê, bỏ vào thùng rác và khôi phục được', async () => {
    const dir = path.join(DRAFT, 'Du-an', 'KIEU_CU');
    fs.mkdirSync(dir, { recursive: true });
    const old = path.join(dir, 'project.capcap');
    fs.writeFileSync(old, JSON.stringify({ project: { name: 'KIEU_CU', ratio: '9:16', fps: 30 }, clips: [text('t1', 'CHU CU')], mediaLibrary: [] }));
    assert((await openProject(old)).ok);
    assert((await cmd([{ type: 'add_text', text: 'CHU MOI', start: 3, duration: 1 }, { type: 'save_project' }])).ok);
    assert(readJson(old).clips.length === 2 && !fs.existsSync(path.join(dir, 'project.framelab')), 'Dự án cũ phải lưu lại đúng tệp cũ');
    const seen = await js(`framelabAPI.listRecentProjects().then((l) => l.filter((x) => x.name === 'KIEU_CU').map((x) => x.filePath))`);
    assert.deepStrictEqual(seen, [old]);
    const bin = await js(`framelabAPI.trashProject(${JSON.stringify(dir)})`);
    assert(bin.ok && !fs.existsSync(dir));
    const back = await js(`framelabAPI.restoreProject(${JSON.stringify(bin.trashPath)})`);
    assert(back.ok && fs.existsSync(old));
    const made = await js(`framelabAPI.saveProject({ project: { name: 'TEN_MOI' }, clips: [] }, '')`);
    assert(made.ok && made.filePath.endsWith('project.framelab'), 'Dự án mới lưu bằng tên mới');
  }],
  ['Nhạc của bạn: hiện trong Nhạc nền, bấm mới tải về Kho chung, đưa lên có tiến độ, Agent tìm và dùng được', async () => {
    const Cloud = require(path.join(APP, 'electron', 'music-cloud.js'));
    const keep = { ...Cloud };
    const row = (rel) => ({ rel, duration: 2, size: 9, sha: 'a'.repeat(40), asset: 1, off: 0 });
    let songs = [row('Tết/Xuân về bản làng.mp3'), row('Lofi/Mưa đêm.mp3')];
    let sent = [];
    let gets = 0;
    Cloud.list = async () => songs;
    Cloud.cached = () => songs;
    Cloud.get = async (_a, s, dir) => { gets++; const f = path.join(dir, ...s.rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(file('tone.wav'), f); return f; };
    let runs = 0;
    Cloud.sync = async (_a, items, _d, tell, stopped, probe) => {
      sent = items; tell({ percent: 40 });
      for (const it of items) it.duration = await probe(it.filePath);
      if (++runs === 1) { while (!stopped()) await sleep(50); return { songs, added: 0, skipped: 0, big: 0, stopped: true, percent: 40 }; }
      await sleep(900); songs = [...songs, ...items.map((x) => row(x.rel))]; return { songs, added: items.length, skipped: 1, big: 0, stopped: false, percent: 99 };
    };
    try {
      await openProject(makeProject('NHAC', [], media));
      await js(`document.getElementById('khoRepoInput').value = 'a/b'; document.getElementById('khoTokenInput').value = 't'; document.getElementById('btnTestKhoRieng').click();0`);
      await until(() => js(`FrameLabLibraryPanel.mine.items.length === 2`), 'danh sách nhạc');
      await openTab('audio');
      await js(`FrameLabLibraryPanel.view.audioTab = 'music'; document.querySelector('[data-audiosub="music"]').click();0`);
      await until(() => js(`[...document.querySelectorAll('.lib-group h4')].some((h) => h.textContent === 'Kho chung')`), 'nhóm Kho chung');
      await anh('nhac-cua-ban');
      const r = await cmd([{ type: 'search_assets', query: 'xuan ve', kind: 'music' }, { type: 'add_clip', asset: 'Xuân về bản làng', kind: 'music', start: 0 }]);
      assert(r.ok && r.results[0].items[0].id === 'nhac:Tết/Xuân về bản làng.mp3' && r.results[1].ok, JSON.stringify(r.results).slice(0, 400));
      const c = (await js(`FrameLabTools.context().state.clips`))[0];
      assert(c.type === 'audio' && c.filePath === path.join(DRAFT, 'Kho-chung', 'audio', 'Tết', 'Xuân về bản làng.mp3') && gets === 1, JSON.stringify(c));
      await js(`document.querySelector('[data-add="nhac:Lofi/Mưa đêm.mp3"]').click();0`);
      await until(() => js(`FrameLabTools.context().state.clips.length === 2`), 'bấm thêm bài');
      // Tệp phương tiện > Kho chung: bài chưa tải có dấu tải về, tải rồi chỉ hiện một lần
      songs = [...songs, row('Lofi/Nắng sớm.mp3')];
      await js(`document.getElementById('btnTestKhoRieng').click();0`);
      await until(() => js(`FrameLabLibraryPanel.mine.items.length === 3`), 'thêm bài trên kho');
      await openTab('media');
      await js(`document.querySelector('[data-msub="shared"]').click();0`);
      await until(() => js(`Boolean(document.querySelector('[data-scat="audio"]'))`), 'mở Kho chung');
      await js(`document.querySelector('[data-scat="audio"]').click();0`);
      const list = () => js(`[...document.querySelectorAll('.shared-list .bgm-row')].map((x) => [x.querySelector('.bgm-title').textContent, Boolean(x.querySelector('.far-get'))])`);
      const seen = await until(async () => { const l = await list(); return l.some((x) => x[1]) && l; }, 'bài còn trên kho');
      assert.deepStrictEqual(seen.filter((x) => /Nắng sớm|Mưa đêm|Xuân về/.test(x[0])).map((x) => x.join()).sort(), ['Mưa đêm,false', 'Nắng sớm,true', 'Xuân về bản làng,false'], JSON.stringify(seen));
      await anh('kho-chung-nhac');
      await js(`document.querySelector('.shared-list .far-get').click();0`);
      await until(async () => { const l = (await list()).filter((x) => x[0] === 'Nắng sớm'); return l.length === 1 && !l[0][1]; }, 'tải xong chỉ hiện một lần');
      assert(gets === 3 && await js(`FrameLabTools.context().state.clips.length === 2`), 'Bấm dấu tải chỉ tải về');
      await js(`document.querySelector('[data-scat="all"]').click(); document.querySelector('[data-msub="project"]').click();0`);
      await openTab('audio');
      nextOpen = path.join(TMP, 'Nhac moi');
      fs.mkdirSync(nextOpen, { recursive: true });
      fs.copyFileSync(file('tone.wav'), path.join(nextOpen, 'tone.wav'));
      await js(`document.querySelector('[data-nhac="folder"]').click();0`);
      await until(() => js(`(document.querySelector('[data-nhac="stop"]') || {}).textContent === 'Đang đưa lên 40%'`), 'tiến độ');
      await anh('nhac-dang-dua-len');
      // Dừng thì hiện Tiếp tục đúng phần trăm; bấm là chạy nốt, không phải chọn lại thư mục
      await js(`document.querySelector('[data-nhac="stop"]').click();0`);
      await until(() => js(`(document.querySelector('[data-nhac="tiep"]') || {}).textContent === 'Tiếp tục 40%'`), 'nút Tiếp tục');
      await anh('nhac-tiep-tuc');
      nextOpen = null;
      await js(`document.querySelector('[data-nhac="tiep"]').click();0`);
      await until(() => js(`document.querySelector('.mine-dir span').textContent === 'Kho chung · 4 bài'`), 'đưa xong');
      assert(sent.length === 1 && sent[0].rel === 'Nhac moi/tone.wav' && sent[0].duration > 0.9 && runs === 2, JSON.stringify(sent));
      assert(await js(`!document.querySelector('[data-nhac="tiep"]')`), 'Xong thì không còn nút Tiếp tục');
    } finally { Object.assign(Cloud, keep); nextOpen = null; await js(`framelabAPI.saveConfig({ khoRepo: '', githubToken: '' }); FrameLabLibraryPanel.setMine([]);0`); }
  }],
  ['Tệp thiếu: tự tìm trong thư mục của app, chọn một thư mục nối lại hết, hoàn tác vẫn đúng tệp', async () => {
    const far = path.join(TMP, 'o-khac');
    const at = (n) => `D:\\May cu\\${n}`;
    fs.mkdirSync(path.join(far, 'con'), { recursive: true });
    fs.copyFileSync(file('red.mp4'), path.join(far, 'con', 'canh do.mp4'));
    fs.copyFileSync(file('tone.wav'), path.join(far, 'tieng.wav'));
    fs.mkdirSync(path.join(DRAFT, 'Tai-nguyen', 'Tai-ve'), { recursive: true });
    fs.copyFileSync(file('blue.png'), path.join(DRAFT, 'Tai-nguyen', 'Tai-ve', 'nen xanh.png'));
    const lib = [{ ...media[0], id: 'x1', name: 'canh do.mp4', filePath: at('canh do.mp4'), size: fs.statSync(file('red.mp4')).size }, { id: 'x2', name: 'tieng.wav', type: 'audio', filePath: at('tieng.wav'), duration: 1 }, { ...media[1], id: 'x3', name: 'nen xanh.png', width: 360, height: 640, filePath: at('nen xanh.png') }];
    const p = makeProject('THIEU', [{ ...video, id: 'a', mediaId: 'x1', name: 'canh do.mp4', filePath: at('canh do.mp4') }, { ...video, id: 'b', mediaId: 'x1', start: 2, filePath: at('canh do.mp4') }, { id: 'c', mediaId: 'x3', type: 'image', track: 'V2', name: 'nen xanh.png', filePath: at('nen xanh.png'), start: 0, duration: 1, scale: 30 }], lib);
    await openProject(p);
    await openTab('media');
    await until(() => js(`(document.querySelector('.missing-bar span') || {}).textContent === 'Thiếu 2 tệp'`), 'báo thiếu tệp');
    assert.strictEqual(await js(`FrameLabTools.context().state.clips.find((c) => c.id === 'c').filePath`), path.join(DRAFT, 'Tai-nguyen', 'Tai-ve', 'nen xanh.png'), 'Tệp có trong thư mục của app phải tự nối');
    await sleep(2600); // qua thông báo mở dự án
    await anh('tep-thieu');
    nextOpen = MEDIA;
    await js(`document.querySelector('[data-relink]').click();0`);
    await sleep(700);
    assert(await js(`document.querySelector('.missing-bar span').textContent === 'Thiếu 2 tệp'`), 'Thư mục không có tệp thì giữ nguyên');
    nextOpen = far;
    await js(`document.querySelector('[data-relink]').click();0`);
    await until(() => js(`!document.querySelector('.missing-bar')`), 'nối lại xong');
    nextOpen = null;
    const want = path.join(far, 'con', 'canh do.mp4');
    assert.deepStrictEqual(await js(`FrameLabTools.context().state.clips.filter((c) => c.mediaId === 'x1').map((c) => c.filePath)`), [want, want]);
    await cmd([{ type: 'delete_clip', clipId: 'b' }]);
    await click('btnUndo');
    assert.deepStrictEqual(await js(`FrameLabTools.context().state.clips.filter((c) => c.mediaId === 'x1').map((c) => c.filePath)`), [want, want], 'Hoàn tác không được kéo đường dẫn cũ về');
    await js(`FrameLabTools.context().seek(1);0`);
    await until(() => js(`(() => { const c = document.getElementById('previewCanvas'); const d = c.getContext('2d').getImageData(4, 4, 1, 1).data; return d[0] > 180 && d[2] < 80; })()`), 'xem trước hiện lại hình');
    await cmd([{ type: 'save_project' }]);
    assert(readJson(p).mediaLibrary.every((m) => fs.existsSync(m.filePath) && m.size > 0));
  }],
  ['Đóng gói dự án thành một tệp rồi mở lại như trên máy khác; các bản trước khôi phục được', async () => {
    const src = path.join(TMP, 'nguon-goi');
    fs.mkdirSync(src, { recursive: true });
    fs.copyFileSync(file('red.mp4'), path.join(src, 'do.mp4'));
    const p = makeProject('GOI_DU_AN', [{ ...video, filePath: path.join(src, 'do.mp4') }, text('t', 'CHU TRONG GOI')], [{ ...media[0], filePath: path.join(src, 'do.mp4') }]);
    await openProject(p);
    const out = path.join(TMP, 'goi thu.framelabz');
    const ask = dialog.showSaveDialog;
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: out });
    await menu('pack-project');
    await until(() => js(`Boolean(document.querySelector('.kit-done'))`), 'đóng gói xong', 8000).catch(async (e) => { throw new Error(`${e.message} ${await js(`document.getElementById('kitModal').outerHTML.replace(/\\n/g, '') + (document.querySelector('.toast') || {}).textContent`)} ${fs.existsSync(out)}`); });
    dialog.showSaveDialog = ask;
    assert(fs.existsSync(out));
    await anh('dong-goi-xong');
    await js(`document.querySelector('[data-close-modal="kitModal"]').click();0`);
    // Windows giữ tệp đang phát: rời dự án rồi mới xóa được nguồn
    await openProject(makeProject('TRONG', [text('z', 'z')]));
    await until(() => { try { fs.rmSync(src, { recursive: true, force: true }); return !fs.existsSync(src); } catch (_) { return false; } }, 'xóa nguồn');
    nextOpen = out;
    await menu('open-project');
    await until(async () => (await js(`FrameLabTools.context().state.currentProjectFilePath`)).includes('GOI_DU_AN'), 'mở gói');
    nextOpen = null;
    const now = await js(`(() => { const s = FrameLabTools.context().state; return { file: s.currentProjectFilePath, clips: s.clips.map((c) => c.filePath || c.text) }; })()`);
    assert(now.file.startsWith(path.join(DRAFT, 'Du-an')) && now.clips[0].startsWith(path.dirname(now.file)) && fs.existsSync(now.clips[0]) && now.clips[1] === 'CHU TRONG GOI', JSON.stringify(now));
    assert(!(await js(`document.getElementById('kitModal').classList.contains('open')`)), 'Hộp tiến độ phải tự đóng');
    // Các bản trước: sửa, lưu, khôi phục
    await cmd([{ type: 'delete_clip', clipId: 't' }, { type: 'save_project' }]);
    await menu('versions');
    await until(() => js(`document.querySelectorAll('.kit-row').length === 1`), 'danh sách bản trước');
    await anh('cac-ban-truoc');
    await js(`document.querySelector('[data-version]').click();0`);
    await until(() => js(`FrameLabTools.context().state.clips.length === 2 && !document.getElementById('kitModal').classList.contains('open')`), 'khôi phục');
    await sleep(300);
    assert.strictEqual(readJson(now.file).clips.length, 2);
    await menu('versions');
    await until(() => js(`document.querySelectorAll('.kit-row').length === 2`), 'bản vừa rồi vẫn còn');
    await js(`document.querySelector('[data-close-modal="kitModal"]').click();0`);
    // Tệp giả mạo: báo lỗi, không đổi dự án đang mở
    fs.writeFileSync(path.join(TMP, 'la.framelabz'), 'khong phai goi');
    nextOpen = path.join(TMP, 'la.framelabz');
    await menu('open-project');
    await until(() => js(`/không phải dự án đóng gói/.test(document.body.innerText)`), 'báo tệp lạ');
    nextOpen = null;
    assert.strictEqual(await js(`FrameLabTools.context().state.currentProjectFilePath`), now.file);
  }],
  ['Tạo ảnh Threads: đọc lại thư mục avatar mỗi lần mở, sửa khối, xuất nguyên và tách, AI và Agent đều dùng được', async () => {
    const dir = path.join(TMP, 'Avatar');
    const { spawnSync } = require('child_process');
    const ff = require('ffmpeg-static');
    const face = (n, color) => { const f = path.join(dir, n); fs.mkdirSync(path.dirname(f), { recursive: true }); assert.strictEqual(spawnSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=${color}:s=200x120`, '-frames:v', '1', f]).status, 0); };
    face('1.png', 'red'); face('2.jpg', 'lime'); face('con/3.webp', 'blue'); face('lộ mặt/4.png', 'white');
    fs.writeFileSync(path.join(dir, 'ghi chu.txt'), 'x');
    await openProject(makeProject('THREADS', [], media));
    await openTab('ext');
    const open = async () => { await js(`FrameLabExt.view.open = ''; FrameLabTools.context().rerender();0`); await js(`document.querySelector('[data-ext="threads"]').click();0`); };
    const count = () => js(`document.querySelector('[data-an-count]').textContent`);
    await open();
    assert.strictEqual(await count(), 'Avatar tự vẽ');
    nextOpen = dir;
    await js(`document.querySelector('[data-act="avdir"]').click();0`);
    await until(async () => await count() === '3 avatar' && await js(`!FrameLabTools.busy()`), 'nạp avatar');
    nextOpen = null;
    const used = await js(`new Set(FrameLabAnh.T.blocks.map((b) => b.avatar)).size`);
    assert.strictEqual(used, 3, 'Ba người khác nhau phải có ba avatar khác nhau');
    // Thêm ảnh vào thư mục rồi mở lại bảng
    face('5.png', 'yellow');
    await open();
    await until(async () => await count() === '4 avatar', 'đọc lại thư mục');
    assert.strictEqual(readJson(path.join(userData, 'capcap-config.json')).settings.avatarDir, dir);
    // Hết thư mục thì vẫn dùng được bản cất, không báo lỗi
    const move = (a, b) => until(() => { try { fs.renameSync(a, b); return true; } catch (_) { return false; } }, 'đổi tên thư mục');
    await move(dir, `${dir} doi`);
    await js(`FrameLabAnh.pool.cache = null;0`);
    await openTab('media'); await openTab('ext');
    await sleep(500);
    assert.strictEqual(await count(), '4 avatar');
    await move(`${dir} doi`, dir);
    // Sửa trong bảng
    await js(`(() => { const t = document.querySelector('.an-block.on textarea'); t.value = 'Sáng nay trời mưa ☔\\n\\nai cũng trễ làm'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-do2="add"]').click(); })();0`);
    assert.strictEqual(await js(`FrameLabAnh.T.blocks.length`), 5);
    await js(`document.querySelector('.an-block.on [data-b="reply"]').click();0`);
    assert.deepStrictEqual(await js(`(({ reply, author, name }) => [reply, author, name === FrameLabAnh.T.blocks[0].name])(FrameLabAnh.T.blocks[5])`), [true, true, true]);
    await sleep(500);
    await anh('threads');
    if (process.env.FRAMELAB_ANH) { await js(`document.querySelector('.an-blocks').scrollIntoView();0`); await sleep(200); await anh('threads-khoi'); }
    // AI viết (máy chủ giả)
    aiReply = (p) => (/Threads/.test(p.prompt) ? '```json\n{"blocks":[{"role":"head","name":"meo.lazy","text":"Có ai học tiếng Anh mỗi tối không"},{"role":"comment","name":"bun_07","text":"Có tui nè","likes":12},{"role":"reply","author":true,"text":"Cố lên bạn ơi"}]}\n```' : '{}');
    await js(`(() => { const t = document.querySelector('[data-t="topic"]'); t.value = 'học tiếng Anh'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-act="viet"]').click(); })();0`);
    await until(() => js(`FrameLabAnh.T.blocks.length === 3 && !FrameLabTools.busy()`), 'AI viết');
    aiReply = null;
    await js(`document.querySelector('[data-do2="undo"]').click();0`);
    assert.strictEqual(await js(`FrameLabAnh.T.blocks.length`), 6, 'Hoàn tác về bài trước');
    await js(`document.querySelector('[data-do2="undo"]').click(); document.querySelector('[data-mode="cu"]').click();0`);
    await until(() => js(`document.querySelectorAll('.an-hist [data-hopen]').length === 1`), 'lịch sử');
    await anh('threads-lich-su');
    // Xuất: nguyên một ảnh, tách từng khối
    const n0 = await js(`FrameLabTools.context().state.mediaLibrary.length`);
    await js(`document.querySelector('[data-act="run"]').click();0`);
    await until(async () => await js(`FrameLabTools.context().state.mediaLibrary.length`) === n0 + 1 && await js(`!FrameLabTools.busy()`), 'xuất nguyên');
    await js(`document.querySelector('[data-act="tach"]').click();0`);
    await until(async () => await js(`FrameLabTools.context().state.mediaLibrary.length`) === n0 + 4 && await js(`!FrameLabTools.busy()`), 'xuất tách');
    const made = await js(`FrameLabTools.context().state.mediaLibrary.slice(-4).map((m) => [m.made, m.type, m.width, m.height, m.filePath])`);
    assert(made.every((m) => m[0] === 'threads' && m[1] === 'image' && m[2] === 1800 && fs.existsSync(m[4])) && made[0][3] > made[1][3], JSON.stringify(made));
    if (process.env.FRAMELAB_ANH) fs.copyFileSync(made[0][4], path.join(process.env.FRAMELAB_ANH, 'threads-ket-qua.png'));
    // Agent gửi nội dung, avatar lấy từ kho; ảnh dùng được ngay
    const r = await cmd([{ type: 'run_tool', tool: 'threads', options: { theme: 'light', scale: 2, blocks: [{ role: 'head', name: 'agent', text: 'Bài của Agent', image: 'blue.png' }, { role: 'comment', text: 'Hay quá', name: '<img src=x onerror=alert(1)>' }] } }]);
    assert(r.ok && r.results[0].ok && r.results[0].media.length === 1, JSON.stringify(r).slice(0, 400));
    const put = await cmd([{ type: 'add_clip', mediaId: r.results[0].media[0].id, start: 0, duration: 2 }]);
    assert(put.ok && put.results[0].ok, JSON.stringify(put).slice(0, 300));
    const pool = await js(`FrameLabAnh.pool.bag.items().map((x) => x.t)`);
    const got = await js(`FrameLabAnh.T.blocks.map((b) => [b.avatar, b.text, b.image.slice(0, 11)])`);
    assert(got.length === 2 && got.every((b) => pool.includes(b[0])) && got[0][0] !== got[1][0] && got[0][2] === 'data:image/', 'Agent phải dùng avatar trong kho');
    assert.strictEqual(await js(`document.querySelectorAll('.an-block img[onerror]').length`), 0);
    const bad = await cmd([{ type: 'run_tool', tool: 'threads', options: { blocks: [{ role: 'head', text: 'x', image: 'khong-co.png' }] } }]);
    assert(!bad.results[0].ok && /Không thấy ảnh/.test(bad.results[0].msg || ''), JSON.stringify(bad.results));
    // Bảng không giữ lại nội dung Agent gửi làm tùy chọn ngầm
    assert.strictEqual(await js(`FrameLabTools.view.values.threads.blocks`), null);
    const ed = await js(`FrameLabTools.describe('threads').map((t) => [t.id, Object.keys(t.options).length])`);
    assert(ed.some((x) => x[0] === 'threads' && x[1] > 8), JSON.stringify(ed));
    await cmd([{ type: 'save_project' }]);
    assert.strictEqual(readJson(path.join(DRAFT, 'THREADS', 'project.framelab')).mediaLibrary.filter((m) => m.made === 'threads').length, 5);
  }],
  ['Ảnh tính năng: thư mục app và tour ảnh chụp, đủ khổ 1080x1440, nạp icon và nền riêng, Agent dùng được', async () => {
    await openProject(makeProject('SLIDE', [], media));
    await openTab('ext');
    await js(`FrameLabExt.view.open = ''; FrameLabTools.context().rerender(); document.querySelector('[data-ext="anh-tinh-nang"]').click();0`);
    await until(() => js(`document.querySelectorAll('.an-strip canvas').length === 5`), 'dải xem trước');
    await js(`document.querySelector('[data-w="b3"]').click();0`);
    await sleep(900);
    await anh('anh-tinh-nang');
    // Icon trùng tên app thì tự khớp
    const icon = path.join(TMP, 'spotify.png');
    fs.copyFileSync(file('blue.png'), icon);
    nextOpen = icon;
    await js(`document.querySelector('[data-s="pack"]').click();0`);
    await until(() => js(`/background-image/.test(document.querySelectorAll('.an-list .an-ico')[1].getAttribute('style'))`), 'khớp icon');
    nextOpen = file('blue.png');
    await js(`document.querySelector('[data-s="wall"]').click();0`);
    await until(() => js(`FrameLabAnh.S.wall === 'u0'`), 'nền riêng');
    nextOpen = null;
    await js(`document.querySelector('[data-s="add"]').click();0`);
    await sleep(300);
    if (process.env.FRAMELAB_ANH) { await js(`document.querySelector('.an-walls').scrollIntoView();0`); await anh('anh-tinh-nang-chinh'); await js(`document.querySelector('.an-pick').scrollIntoView();0`); await anh('anh-tinh-nang-them-app'); }
    await js(`document.querySelector('[data-add="Notion"]').click();0`);
    assert.strictEqual(await js(`document.querySelectorAll('.an-strip canvas').length`), 6);
    aiReply = () => '{"folder":"Tự học","hook":"Bộ app cứu mùa thi","apps":[{"name":"Babbel","lines":["AI viết dòng một","AI viết dòng hai"]}]}';
    await js(`document.querySelector('[data-act="viet"]').click();0`);
    await until(() => js(`FrameLabAnh.S.folder === 'Tự học' && FrameLabAnh.S.apps[0].lines[0] === 'AI viết dòng một' && !FrameLabTools.busy()`), 'AI viết chữ');
    aiReply = null;
    const n0 = await js(`FrameLabTools.context().state.mediaLibrary.length`);
    await js(`document.querySelector('[data-act="mot-1"]').click();0`);
    await until(async () => await js(`FrameLabTools.context().state.mediaLibrary.length`) === n0 + 1 && await js(`!FrameLabTools.busy()`), 'lấy riêng một ảnh');
    await js(`document.querySelector('[data-act="run"]').click();0`);
    await until(async () => await js(`FrameLabTools.context().state.mediaLibrary.length`) === n0 + 7 && await js(`!FrameLabTools.busy()`), 'cả bộ');
    const made = await js(`FrameLabTools.context().state.mediaLibrary.slice(-6).map((m) => [m.name, m.width, m.height, m.filePath])`);
    assert(made.every((m) => m[1] === 1080 && m[2] === 1440) && made[0][0] === 'Tự học 01', JSON.stringify(made));
    if (process.env.FRAMELAB_ANH) { fs.copyFileSync(made[0][3], path.join(process.env.FRAMELAB_ANH, 'anh-tinh-nang-bia.png')); fs.copyFileSync(made[1][3], path.join(process.env.FRAMELAB_ANH, 'anh-tinh-nang-app.png')); }
    const r = await cmd([{ type: 'run_tool', tool: 'anh-tinh-nang', options: { slides: [{ image: 'blue.png', label: 'Mở app là thấy' }, { image: 'mi', label: 'Chọn bài' }], label: 'box' } }]);
    assert(r.ok && r.results[0].ok && r.results[0].media.length === 2, JSON.stringify(r.results));
    await sleep(500);
    await anh('anh-tinh-nang-tour');
    // Mở lại app vẫn còn icon, nền và chữ đang làm
    await sleep(700);
    const kv = (n) => readJson(path.join(userData, 'cong-cu-anh', `${n}.json`));
    assert(kv('icon').spotify && kv('nen').length === 1 && kv('slide').folder === 'Tự học');
  }],
  // Phòng AI, nhiều AI cùng dựng, việc nền, AI Editor nhiều bước... nằm ở tệp riêng
  ...require('./ai-tests')({ js, cmd, until, sleep, state, openProject, makeProject, video, media, file, text, readJson, anh, click, openTab, fs, path, assert, APP, TMP, BRIDGE, DRAFT, MEDIA, userData, setReply: (f) => { aiReply = f; }, setOpen: (f) => { nextOpen = f; }, win: () => win, shell, BrowserWindow }),
  ...require('./lop')({ js, cmd, until, sleep, anh, openTab, openProject, makeProject, TMP, MEDIA, click }),
  ...require('./dung')({ js, cmd, until, sleep, anh, openTab, openProject, makeProject, state, readJson, TMP, MEDIA, DRAFT, click, win: () => win }),
  ['Không có lỗi DOM hay lỗi script', async () => {
    assert.deepStrictEqual(domErrors, []);
  }],
  ['Cửa sổ dừng đột ngột thì tự mở lại, bài vẫn còn', async () => {
    await openProject(makeProject('sap', [text('a', 'CÒN ĐÂY')]));
    win.webContents.forcefullyCrashRenderer();
    await sleep(1500);
    await until(() => js(`Boolean(window.framelabAPI && document.getElementById('homeScreen'))`).catch(() => false), 'mở lại');
    await until(() => js(`[...document.querySelectorAll('.toast')].map((x) => x.textContent).join('|')`).then((t) => /dừng đột ngột/.test(t)).catch(() => false), 'báo cho người dùng');
    await openProject(path.join(DRAFT, 'sap', 'project.framelab'));
    assert.strictEqual(await js(`FrameLabTools.context().state.clips[0].text`), 'CÒN ĐÂY');
  }],
];

app.whenReady().then(async () => {
  let failed = 0;
  try {
    win = await until(() => BrowserWindow.getAllWindows()[0], 'cửa sổ');
    win.webContents.on('console-message', (_e, level, msg) => {
      if (level >= 3 && /Uncaught|TypeError|ReferenceError|SyntaxError|Content Security Policy/.test(msg) && !/fonts\.g(oogleapis|static)/.test(msg)) domErrors.push(msg.slice(0, 200));
    });
    // Không cần mạng để kiểm thử
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['https://*/*', 'http://*/*'] }, (_d, cb) => cb({ cancel: true }));
    await until(() => fs.existsSync(path.join(BRIDGE, 'state.json')), 'cầu nối tự bật khi khởi động');
    const only = process.env.FRAMELAB_ONLY;
    for (const [name, fn] of tests) {
      if (only && !only.split('|').some((x) => name.startsWith(x))) continue;
      try {
        await fn();
        console.log(`UI_OK ${name}`);
      } catch (err) {
        failed++;
        console.log(`UI_LOI ${name}: ${String(err.message).replace(/\s+/g, ' ').slice(0, 400)}`);
      }
    }
  } catch (err) {
    failed++;
    console.log(`UI_LOI khởi động: ${err.message}`);
  }
  console.log(`UI_XONG ${tests.length - failed}/${tests.length}`);
  app.exit(failed ? 1 : 0);
});
