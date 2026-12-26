// Chạy CapCap thật trong Electron với thư mục dữ liệu tạm, thao tác qua giao diện và cầu nối Gemini
const { app, dialog, BrowserWindow, session } = require('electron');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', '..');
const TMP = process.env.CAPCAP_TEST_DIR;
const DRAFT = path.join(TMP, 'CapCap');
const MEDIA = path.join(TMP, 'media');
const BRIDGE = path.join(DRAFT, '_gemini_bridge');
const userData = path.join(TMP, 'userData');
fs.mkdirSync(userData, { recursive: true });
fs.mkdirSync(DRAFT, { recursive: true });
app.setPath('userData', userData);
fs.writeFileSync(path.join(userData, 'capcap-config.json'), JSON.stringify({
  geminiKey: 'KHOA-GIA-GEMINI',
  groqKey: 'KHOA-GIA-GROQ',
  settings: { draftDir: DRAFT },
  discoveredModels: {
    gemini: ['gemini-2.5-flash', 'gemini-2.5-flash-lite'].map((id) => ({ id, methods: ['generateContent'] })),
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

// Chỉ thay lớp gọi mạng, mọi thứ còn lại là mã thật
const ai = require(path.join(APP, 'electron', 'ai-service.js'));
const aiCalls = [];
let aiErrors = [];
ai.generateText = async (p) => {
  aiCalls.push(p.model);
  const status = aiErrors.shift();
  if (status) throw Object.assign(new Error(`Lỗi giả ${status}`), { status });
  return { ok: true, text: 'NOI DUNG AI' };
};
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
const state = async () => { await sleep(500); return readJson(path.join(BRIDGE, 'state.json')); };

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
  const id = `t${++seq}`;
  const f = path.join(BRIDGE, 'commands', `${id}.json`);
  fs.writeFileSync(`${f}.tmp`, JSON.stringify({ id, actions, stepDelayMs: 0 }));
  fs.renameSync(`${f}.tmp`, f);
  const r = path.join(BRIDGE, 'results', `res_${id}.json`);
  return until(() => { try { return readJson(r); } catch (_) { return null; } }, `lệnh ${JSON.stringify(actions).slice(0, 80)}`, 120000);
}

function makeProject(name, clips, media = [], extra = {}) {
  const p = path.join(DRAFT, name, 'project.capcap');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify({ project: { name, ratio: '9:16', fps: 30, ...extra }, clips, mediaLibrary: media }));
  return p;
}

const menu = (a) => js(`document.querySelector('[data-action="${a}"]').click();0`);
const click = (id) => js(`document.getElementById('${id}').click();0`);
const openTab = async (t) => { await js(`document.querySelector('.tool-tab[data-tab="${t}"]').click();0`); await sleep(120); };
const openProject = (p) => cmd([{ type: 'open_project', filePath: p }]);
const text = (id, t, start = 0) => ({ id, type: 'text', track: 'T1', name: t, text: t, start, duration: 2, fontFamily: 'Anton', fontSize: 40 });
const file = (n) => path.join(MEDIA, n);
const video = { id: 'v1', mediaId: 'mv', type: 'video', track: 'V1', name: 'red.mp4', filePath: file('red.mp4'), start: 0, trimStart: 0, duration: 2, sourceDuration: 3, speed: 1, scale: 100, volume: 100, hasAudio: true, effect: 'none' };
const media = [
  { id: 'mv', name: 'red.mp4', type: 'video', filePath: file('red.mp4'), duration: 3, width: 360, height: 640, hasAudio: true },
  { id: 'mi', name: 'blue.png', type: 'image', filePath: file('blue.png'), duration: 3 }
];

const tests = [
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
    assert.strictEqual(await js(`capcapAPI.getConfig().then((c)=>c.geminiKey)`), 'KHOA-GIA-GEMINI');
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
    for (const [id, home] of [['btnSettingsTop', false], ['btnShortcutsTop', false], ['btnHomeSettings', true]]) {
      if (home) { await menu('go-home'); await sleep(600); }
      await press(id);
      assert.strictEqual(await open(), true, `${id} không mở được Cài đặt`);
      assert(await js(`document.querySelectorAll('#settingsShortcutsList .shortcut-row').length`) > 5, 'Danh sách phím tắt trống');
      assert.match(await js(`document.getElementById('appVersionLabel').textContent`), /^CapCap v\d+\.\d+\.\d+$/);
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
  ['Không có lỗi DOM hay lỗi script', async () => {
    assert.deepStrictEqual(domErrors, []);
  }]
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
    for (const [name, fn] of tests) {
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
