const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.join(__dirname, '..');
const aiRouter = require('../renderer/js/ai-router');
const aiService = require('../electron/ai-service');
const ffmpegEngine = require('../electron/ffmpeg-engine');
const catalog = require('../renderer/js/catalog');
const bgmSynth = require('../renderer/js/bgm-synth');
require('../renderer/js/pro-engine');
require('../renderer/js/ai-editor');
globalThis.FrameLabBridgeEdit = require('../renderer/js/bridge-edit');
require('../renderer/js/connect-bridge');
const Pro = globalThis.FrameLabProEngine;
const AiEd = globalThis.FrameLabAIEditor;
const ConnectBridge = globalThis.FrameLabConnectBridge;

console.log('--- 1. Kiem tra cu phap tat ca tep JS ---');
const jsFiles = [
  'electron/main.js',
  'electron/preload.js',
  'electron/ffmpeg-engine.js',
  'electron/ai-service.js',
  'electron/updater-service.js',
  'electron/light-update.js',
  'electron/connect-bridge/server.js',
  'electron/connect-bridge/pack.js',
  'electron/boot.js',
  'renderer/js/ratios.js',
  'renderer/js/fx-pack.js',
  'renderer/js/filter-guard.js',
  'renderer/js/px-list.js',
  'renderer/js/scene3d.js',
  'renderer/js/ext-features.js',
  'renderer/js/speech-clean.js',
  'renderer/js/style-list.js',
  'renderer/js/shot-list.js',
  'renderer/js/scene-templates.js',
  'renderer/js/scene-forms.js',
  'renderer/js/scene-ai.js',
  'renderer/js/scene-panel.js',
  'renderer/js/point-edit.js',
  'renderer/js/bridge-scene.js',
  'renderer/canh/motion.js',
  'electron/scene-studio.js',
  'electron/color709.js',
  'electron/data-home.js',
  'electron/project-kit.js',
  'electron/music-cloud.js',
  'renderer/js/project-tools.js',
  'renderer/js/anh-core.js',
  'renderer/js/anh-tools.js',
  'electron/gen-hub.js',
  'electron/mcp-client.js',
  'renderer/js/gen-panel.js',
  'renderer/js/ext-panel.js',
  'electron/ext-tools.js',
  'renderer/js/gl-list.js',
  'renderer/js/gl-transitions.js',
  'renderer/vendor/gl-shaders.js',
  'renderer/vendor/pixelfx.js',
  'renderer/vendor/three.js',
  'renderer/js/text-fx.js',
  'renderer/js/text-fx-more.js',
  'renderer/js/posters.js',
  'scripts/make-posters.js',
  'renderer/js/fx-shapes.js',
  'renderer/js/fx-filters.js',
  'renderer/js/fx-effects.js',
  'renderer/js/fx-film.js',
  'renderer/js/stabilize.js',
  'electron/stabilizer.js',
  'renderer/js/audio-fx.js',
  'electron/audio-fx.js',
  'renderer/js/motion-count.js',
  'renderer/js/fx-transitions.js',
  'renderer/js/motion-pack.js',
  'renderer/js/motion-graphics.js',
  'renderer/js/motion-scenes.js',
  'renderer/js/motion-scenes-more.js',
  'renderer/js/motion-duo.js',
  'renderer/js/font-catalog.js',
  'renderer/js/fonts.js',
  'electron/font-tools.js',
  'electron/motion-local.js',
  'electron/private-kho.js',
  'renderer/js/caption-split.js',
  'electron/motion-cache.js',
  'renderer/js/html-safe.js',
  'renderer/js/catalog.js',
  'renderer/js/caption-ass.js',
  'renderer/js/library-catalog.js',
  'renderer/js/library-panel.js',
  'renderer/js/playback-engine.js',
  'renderer/js/tools-core.js',
  'renderer/js/painted.js',
  'renderer/js/tools-panel.js',
  'renderer/js/ml.js',
  'renderer/js/ml-worker.js',
  'renderer/js/kho-catalog.js',
  'renderer/js/covers.js',
  'electron/online-assets.js',
  'electron/media-tools.js',
  'electron/models.js',
  'renderer/js/screen-recorder.js',
  'renderer/js/bgm-synth.js',
  'renderer/js/ai-router.js',
  'renderer/js/pro-engine.js',
  'renderer/js/history-panel.js',
  'renderer/js/preflight-check.js',
  'renderer/js/shared-assets.js',
  'renderer/js/audio-timeline-tools.js',
  'renderer/js/media-organizer.js',
  'renderer/js/motion-fx-engine.js',
  'renderer/js/color-voice-tts.js',
  'renderer/js/ai-automation-engine.js',
  'renderer/js/ai-editor.js',
  'renderer/js/connect-bridge.js',
  'renderer/js/bridge-edit.js',
  'renderer/js/bridge-assets.js',
  'renderer/js/review.js',
  'renderer/js/adjust.js',
  'renderer/js/video-fx.js',
  'electron/video-fx.js',
  'electron/connect-bridge/actions.js',
  'electron/ai-lab.js',
  'electron/ai-lab-page.js',
  'electron/footage.js',
  'electron/know.js',
  'electron/agent-link.js',
  'renderer/js/ai-core.js',
  'renderer/js/agent-room.js',
  'renderer/js/lab-bridge.js',
  'renderer/js/ai-kho.js',
  'renderer/js/so-tay.js',
  'renderer/js/app.js'
];
for (const rel of jsFiles) {
  const full = path.join(rootDir, rel);
  assert(fs.existsSync(full), `Thieu tep ${rel}`);
  execFileSync(process.execPath, ['--check', full]);
  console.log(`  OK syntax: ${rel}`);
}

console.log('--- 2. Kiem tra thuong hieu FrameLab, FrameLab.exe, anh mau va don sach text prompt ---');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
assert(/^\d+\.\d+\.\d+$/.test(pkg.version));
assert.strictEqual(pkg.build.productName, 'FrameLab');
assert.strictEqual(pkg.build.portable.artifactName, 'FrameLab.exe', 'Ban Portable phai ten la FrameLab.exe');
assert.strictEqual(pkg.build.win.artifactName, undefined, 'Khong duoc dung macro ${target}');
assert(fs.existsSync(path.join(rootDir, 'assets/framelab.png')));
assert(fs.existsSync(path.join(rootDir, 'assets/icon.ico')));
assert(fs.existsSync(path.join(rootDir, 'assets/sample-scene-a.jpg')));
assert(fs.existsSync(path.join(rootDir, 'assets/sample-scene-b.jpg')));

const html = fs.readFileSync(path.join(rootDir, 'renderer/index.html'), 'utf8');
const css = fs.readFileSync(path.join(rootDir, 'renderer/css/framelab.css'), 'utf8');
const appJs = fs.readFileSync(path.join(rootDir, 'renderer/js/app.js'), 'utf8');
const proJs = fs.readFileSync(path.join(rootDir, 'renderer/js/pro-engine.js'), 'utf8');
const aiEdJs = fs.readFileSync(path.join(rootDir, 'renderer/js/ai-editor.js'), 'utf8');
const connectBridgeJs = fs.readFileSync(path.join(rootDir, 'renderer/js/connect-bridge.js'), 'utf8');
const catJs = fs.readFileSync(path.join(rootDir, 'renderer/js/catalog.js'), 'utf8');
const mainJs = fs.readFileSync(path.join(rootDir, 'electron/main.js'), 'utf8');

assert(html.includes('id="appVersionLabel"') && !/v\d+\.\d+\.\d+<\/span>/.test(html), 'So phien ban phai lay tu ung dung, khong ghi cung');
assert(html.includes('js/pro-engine.js') && html.indexOf('js/pro-engine.js') < html.indexOf('js/ai-editor.js') && html.indexOf('js/ai-editor.js') < html.indexOf('js/app.js'));
assert(html.includes('homeScreen') && html.includes('settingsModal') && html.includes('data-stab="shortcuts"') && html.includes('btnHomeTrash'));
assert(html.includes('btnTrackEyeT1') && html.includes('btnTrackEyeV1') && html.includes('btnTrackMuteV1') && html.includes('btnTrackMuteA1') && html.includes('btnTimelineCover'));
assert(html.includes('playerHeaderTitle') && html.includes('btnExitSourcePreview'));
assert(html.indexOf('data-track="T1"') < html.indexOf('data-track="V1"') && html.indexOf('data-track="V1"') < html.indexOf('data-track="A1"'), 'Thu tu track phai la T1 -> V1 -> A1');

assert(!html.includes('data-tab="templates"'), 'Phai xoa tab Mau thua');
assert(!html.includes('data-tab="ai-avatar"') && !appJs.includes('qcAvatarAi'), 'Phai xoa hoan toan phan Anh dai dien AI');
assert(!html.includes('shortcutsModal') && !html.includes('btnToolSelect'), 'Khong con modal thua hoac nut chua noi');
assert(!/phổ biến/i.test(html) && !/phổ biến/i.test(appJs) && !/phổ biến/i.test(catJs), 'Khong duoc sot text prompt "pho bien"');
assert(!/giống video mẫu/i.test(html) && !/giống video mẫu/i.test(appJs) && !/giống video mẫu/i.test(proJs), 'Khong duoc sot text "(giong video mau)"');
assert(!/editpilot/i.test(html) && !/editpilot/i.test(css) && !/editpilot/i.test(appJs) && !/editpilot/i.test(aiEdJs));
assert(!/openquiz/i.test(html) && !/openquiz/i.test(appJs) && !/openquiz/i.test(aiEdJs));
assert(!appJs.includes('String.fromCharCode(...'), 'Khong duoc dung spread String.fromCharCode gay tran stack');
assert(appJs.includes('sample-scene-a.jpg') && appJs.includes('sample-scene-b.jpg'), 'Hieu ung, Bo loc va Chuyen tiep phai dung anh minh hoa that');
assert(appJs.includes('application/x-framelab-media') && appJs.includes('draggable="true"') && appJs.includes("querySelectorAll('.track-lane')"), 'Phai ho tro keo tha kho du an vao timeline');
assert(mainJs.includes('setPermissionRequestHandler') && appJs.includes('arrayBufferToBase64'), 'Ghi am phai cap quyen micro va ma hoa base64 an toan');
console.log('  OK Branding v1.7.1 + T1/V1/A1 + DragDrop + Mic + Zero prompt/EditPilot text');

console.log('--- 3. Kiem tra Pro Engine v1.7.1 (Easing, FFT, Spectral Denoise, Acoustic Stats, WAV, Presets) ---');
assert(Pro, 'FrameLabProEngine phai ton tai');
assert.strictEqual(Pro.QUICK_TEXT_PRESETS.length, 3);
assert.strictEqual(Pro.QUICK_TEXT_PRESETS[0].label, 'Anton · Pop từng từ');
assert.strictEqual(Pro.QUICK_TEXT_PRESETS[1].label, 'Oswald · Trượt lên');
assert.strictEqual(Pro.QUICK_TEXT_PRESETS[2].label, 'Oswald · Đánh máy');

assert(Math.abs(Pro.easeBack(0)) < 1e-6 && Math.abs(Pro.easeBack(1) - 1) < 1e-6 && Pro.easeBack(0.6) > 1.0);
assert(Math.abs(Pro.easeOut(0)) < 1e-6 && Math.abs(Pro.easeOut(1) - 1) < 1e-6);

// FFT roundtrip accuracy test
const N = 1024;
const re = new Float32Array(N);
const im = new Float32Array(N);
const orig = new Float32Array(N);
for (let i = 0; i < N; i++) {
  orig[i] = Math.sin(2 * Math.PI * 12 * i / N) + 0.5 * Math.cos(2 * Math.PI * 37 * i / N);
  re[i] = orig[i];
}
Pro.fftRadix2(re, im, false);
Pro.fftRadix2(re, im, true);
let maxErr = 0;
for (let i = 0; i < N; i++) maxErr = Math.max(maxErr, Math.abs(re[i] - orig[i]));
assert(maxErr < 1e-4, `FFT roundtrip sai so qua lon: ${maxErr}`);

// Spectral Denoise + Acoustic Stats + WAV encode test
const sr = 16000;
const testPcm = new Float32Array(sr);
for (let i = 0; i < sr; i++) {
  const speech = i > sr * 0.3 && i < sr * 0.8 ? 0.45 * Math.sin(2 * Math.PI * 440 * i / sr) : 0;
  const noise = 0.03 * Math.sin(2 * Math.PI * 1234 * i / sr);
  testPcm[i] = speech + noise;
}
const stats = Pro.acousticStats(testPcm, sr);
assert(Number.isFinite(stats.peakDb) && Number.isFinite(stats.snrDb) && stats.snrDb > 5);
const cleaned = Pro.spectralDenoisePCM(testPcm, 0.7);
assert.strictEqual(cleaned.length, testPcm.length);
for (let i = 0; i < cleaned.length; i++) {
  assert(Number.isFinite(cleaned[i]) && cleaned[i] >= -1 && cleaned[i] <= 1);
}
const wavBuf = Pro.encodeWavFromFloat32(cleaned, sr);
assert.strictEqual(wavBuf.byteLength, 44 + cleaned.length * 2);
const wavView = new Uint8Array(wavBuf);
assert.strictEqual(String.fromCharCode(wavView[0], wavView[1], wavView[2], wavView[3]), 'RIFF');
console.log(`  OK Pro Engine: 3 presets + easeBack/easeOut + FFT err=${maxErr.toExponential(2)} + Spectral Denoise + WAV`);

console.log('--- 4. Kiem tra tinh nang v1.7.1 trong app.js (Source Preview, Smart Cut, Dich T1, Transcript, GPU Playhead) ---');
for (const sym of [
  'enterSourcePreview',
  'exitSourcePreview',
  'getMediaSrc',
  'snapT',
  'cutRangeOnTimeline',
  'runSmartCutAi',
  'runBatchTranslateCaptions',
  'exportTranscript',
  'runAnalyzeAudioAi',
  'runSpectralDenoiseClip',
  'translateX(',
  'media-added-badge',
  'Xem trước —'
]) {
  assert(appJs.includes(sym), `Thieu tinh nang/ham trong app.js: ${sym}`);
}
console.log('  OK Source Preview + Smart Cut + Batch Translate + Transcript + GPU Playhead + SnapT');

console.log('--- 4b. Kiem tra AI Editor v1.7.1 (30 mau lenh, xoay model mien phi, local actions) ---');
assert(AiEd, 'FrameLabAIEditor phai ton tai');
assert.strictEqual(AiEd.PROMPT_GUIDES.length, 30, 'Phai co dung 30 mau lenh AI Editor');
assert.strictEqual(new Set(AiEd.PROMPT_GUIDES.map((x) => x.text)).size, 30, '30 mau lenh khong duoc trung nhau');
for (const cat of ['cut', 'text', 'audio', 'fx']) {
  assert.strictEqual(AiEd.PROMPT_GUIDES.filter((x) => x.cat === cat).length, 5, `Nhom ${cat} phai co 5 mau lenh`);
}

const mockAiCfg = {
  geminiKey: 'AIzaTestKey',
  groqKey: 'gsk_TestKey',
  freeOnly: true,
  discoveredModels: {
    gemini: [
      { id: 'gemini-2.5-pro' },
      { id: 'gemini-3.5-flash-lite' },
      { id: 'gemini-2.0-flash' },
      { id: 'gemini-2.5-flash' },
      { id: 'gemma-4-31b-it' }
    ],
    groq: [
      { id: 'llama-3.3-70b-versatile' },
      { id: 'whisper-large-v3-turbo' }
    ]
  },
  dailyUsage: {
    counts: {
      'gemini::gemini-3.5-flash-lite': { used: 12, limit: 500 },
      'gemini::gemini-2.0-flash': { used: 200, limit: 200 }
    }
  }
};
const qAuto = AiEd.buildRotationQueue(mockAiCfg, aiRouter, 'auto');
assert(!qAuto.some((x) => x.model === 'gemini-2.5-pro'), 'Che do mien phi phai loai gemini-2.5-pro');
assert(!qAuto.some((x) => x.model === 'gemini-2.0-flash'), 'Model het han muc 200/200 phai bi bo qua');
assert(!qAuto.some((x) => x.model === 'whisper-large-v3-turbo'), 'Model Whisper STT khong duoc vao hang doi chat');
assert.strictEqual(qAuto[0].model, 'gemini-3.5-flash-lite', 'Che do auto phai uu tien Flash Lite');
assert.strictEqual(qAuto[0].used, 12, 'Phai doc dung so luot dung tu object {used, limit}');

const qDeep = AiEd.buildRotationQueue(mockAiCfg, aiRouter, 'deep');
assert.strictEqual(qDeep[0].model, 'gemini-2.5-flash', 'Che do deep phai uu tien Gemini Flash');

// Giữ nhịp gọi AI: không vượt giới hạn mỗi phút, hết chỗ thì xoay hoặc chờ
const pacerTest = (async () => {
  let t = 0;
  const slept = [];
  const mk = () => aiRouter.createPacer({ now: () => t, sleep: async (ms) => { slept.push(ms); t += ms; } });
  const lite = { provider: 'gemini', model: 'gemini-3.1-flash-lite-preview' };
  const flash = { provider: 'gemini', model: 'gemini-2.5-flash' };
  const at = [];
  const p = mk();
  for (let i = 0; i < 40; i++) await p.run([lite], async () => { at.push(t); t += 200; return { ok: true }; });
  for (const x of at) assert(at.filter((y) => y >= x && y < x + 60000).length <= 15, 'Vượt 15 lượt một phút');
  assert(slept.length > 0, 'Phải chờ chứ không bắn dồn');
  // Model đầu báo 429 thì xoay sang model sau, không báo lỗi
  const q = mk();
  const r = await q.run([lite, flash], async (c) => (c === lite ? { ok: false, status: 429, retryAfter: 30, error: 'quota' } : { ok: true, text: 'a' }));
  assert(r.used === flash && r.res.text === 'a');
  // Chỉ có một model: chờ đúng retryAfter rồi gọi lại
  const s = mk(); let n = 0; const from = t;
  assert((await s.run([lite], async () => (++n === 1 ? { ok: false, status: 429, retryAfter: 12, error: 'quota' } : { ok: true }))).res.ok);
  assert(n === 2 && t - from >= 12000 && t - from < 16000, `${n} ${t - from}`);
  // Hết lượt cả ngày thì báo ngay, sai key thì không thử lại
  let k = 0; const day = await s.run([flash], async () => { k++; return { ok: false, status: 429, error: 'limit per day' }; }).catch((e) => e);
  assert(day.status === 429 && k === 1);
  k = 0; const bad = await mk().run([lite, flash], async () => { k++; return { ok: false, status: 400, error: 'API key not valid' }; }).catch((e) => e);
  assert(/API key/.test(bad.message) && k === 1);
  // Lời nhắc dài hơn giới hạn token của Groq thì bỏ qua model đó
  const g = { provider: 'groq', model: 'llama-3.3-70b-versatile' };
  assert.strictEqual(mk().delay(g, 9000), Infinity); assert.strictEqual(mk().delay(g, 3000), 0);
  // Trả lời sai mẫu thì xin lại một lần
  k = 0; assert((await mk().run([lite], async () => (++k === 1 ? { ok: false, bad: true, error: 'x' } : { ok: true }))).res.ok);
})();
pacerTest.catch((e) => { console.error(e); process.exit(1); });
const qGroq = AiEd.buildRotationQueue(mockAiCfg, aiRouter, 'groq');
assert.strictEqual(qGroq[0].model, 'llama-3.3-70b-versatile', 'Che do groq phai uu tien Groq Llama 3.3');

assert.strictEqual(AiEd.isRateLimitError(Object.assign(new Error('x'), { status: 429 })), true);
assert.strictEqual(AiEd.isRateLimitError(Object.assign(new Error('x'), { status: 503 })), true);
assert.strictEqual(AiEd.isRateLimitError(Object.assign(new Error('429 quota'), { status: 400 })), false);
assert.strictEqual(AiEd.inferLocalQuickActions('Cắt khoảng lặng').actions[0].type, 'trim_silence');
assert.strictEqual(AiEd.inferLocalQuickActions('Phụ đề Anton Pop').actions[0].type, 'style_all_text');
assert.strictEqual(AiEd.inferLocalQuickActions('Thêm nhạc nền -18 dB').actions[0].type, 'add_bgm');
assert.strictEqual(AiEd.inferLocalQuickActions('Chạy Spectral AI').actions[0].type, 'spectral_denoise');
assert.strictEqual(AiEd.inferLocalQuickActions('Chụp ảnh bìa').actions[0].type, 'capture_cover');
assert(!html.includes('id="aiEditorFab"'), 'Khong hien thi bong bong AI Editor o goc duoi');
assert(html.includes('id="btnToggleAiEditor"'), 'Phai giu nut AI Editor tren thanh tren');
assert(!html.includes('Chào bạn, kéo khung này'), 'Phai xoa text chao prompt trong AI Editor');
assert(appJs.includes('data-pick-tcolor') && appJs.includes('state.selectedTextColor'), 'Phai tach rieng bang chon mau chu');
const preloadJs = fs.readFileSync(path.join(rootDir, 'electron/preload.js'), 'utf8');
assert(preloadJs.includes('webUtils') && preloadJs.includes('getPathForFile'), 'Preload phai dung webUtils.getPathForFile cho Electron 32');
assert(appJs.includes('importDroppedFiles') && appJs.includes("window.addEventListener('drop'"), 'Phai ho tro keo tha tep tu ngoai vao kho va timeline');
assert(mainJs.includes('desktopCapturer') && mainJs.includes('screen:list-sources') && preloadJs.includes('listScreenSources'), 'Phai ho tro ghi man hinh desktopCapturer');
assert(html.includes('screenRecModal') && html.includes('data-stab="screenrec"') && html.includes('setScreenRecRes') && appJs.includes('qcScreenRec') && appJs.includes('startScreenRecording') && !appJs.includes('Tạo chữ AI'), 'Phai co cai dat thong so Ghi man hinh va tu luu vao du an');
console.log('  OK AI Editor: 20 prompts + auto/deep/groq rotation + quota skip + local quick actions');

console.log('--- 5. Kiem tra 30 nhac nen >= 2 phut khac biet, 30 phong chu khong trung, 30x4 kho hieu ung ---');
assert.strictEqual(catalog.BGM_TRACKS.length, 30);
for (const tr of catalog.BGM_TRACKS) {
  assert(tr.duration >= 120, `Bai ${tr.id} phai dai >= 120 giay (2 phut)`);
}
const sigs = [];
for (let idx = 0; idx < 6; idx++) {
  const buf = bgmSynth.renderTrackBuffer({ ...catalog.BGM_TRACKS[idx * 5], duration: 2 }, 16000, 40);
  let sum = 0;
  for (let i = 0; i < buf.left.length; i += 17) sum += Math.abs(buf.left[i]);
  sigs.push(Math.round(sum * 1000));
}
assert.strictEqual(new Set(sigs).size, sigs.length, 'Cac bai nhac nen phai co song am khac nhau hoan toan');

const t0 = Date.now();
const fullWav = bgmSynth.generateTrackWav(catalog.BGM_TRACKS[0]);
const ms = Date.now() - t0;
assert.strictEqual(String.fromCharCode(...fullWav.bytes.slice(0, 4)), 'RIFF');
assert(fullWav.duration >= 120);
console.log(`  OK 30 bai nhac nen khac biet >= 2 phut (render 1 bai 128s mat ${ms}ms)`);

assert.strictEqual(catalog.VIETNAMESE_FONTS.length, 30);
assert(catalog.VIETNAMESE_FONTS.some((f) => f.id === 'Anton'));
for (const f of catalog.VIETNAMESE_FONTS) {
  assert(!f.family.includes('"'), `Phong ${f.id} khong duoc chua nhay kep lam vo HTML style`);
  assert(f.sample && f.sample.length > 0);
}
assert.strictEqual(new Set(catalog.VIETNAMESE_FONTS.map((f) => f.sample)).size, 30, '30 mau van ban phai khac nhau');
assert.strictEqual(catalog.VIDEO_EFFECTS.length, 309);
assert.strictEqual(catalog.VIDEO_TRANSITIONS.length, 800);
assert.strictEqual(catalog.COLOR_FILTERS.length, 301);
assert.strictEqual(catalog.CAPTION_ANIMATIONS.length, 312);
for (const ca of catalog.CAPTION_ANIMATIONS) {
  assert(ca.mode && ca.style, `Hieu ung chu thich ${ca.id} thieu mode hoac style`);
}
assert(css.includes('.font-preview-strip') && css.includes('flex-shrink: 0'), 'Kho 30 phong chu khong duoc bi co hep mat chieu cao');
assert(appJs.includes("['effects', 'Hiệu ứng chữ']") && appJs.includes('bindTextEffects(body)') && appJs.includes('bindTextEffects(bodyEl, '), 'Hieu ung chu phai co tab rieng trong Van ban va trong bang Chi tiet');
console.log('  OK 30 phong chu + 30x4 kho hieu ung/bo loc/chuyen tiep/chu thich');

console.log('--- 6. Kiem tra che do Chi chon AI mien phi, han muc ngay va FFmpeg ---');
const mockGemini = [
  { id: 'gemini-2.5-pro', methods: ['generateContent'] },
  { id: 'gemini-3.5-flash-lite', methods: ['generateContent'] },
  { id: 'gemini-3.8-flash-tts', methods: ['generateContent'] }
];
const mockGroq = [
  { id: 'whisper-large-v3-turbo' },
  { id: 'canopylabs/orpheus-v1-english' }
];
const freeAssign = aiRouter.autoAssignModels(mockGemini, mockGroq, {}, { freeOnly: true, usageMap: {} });
assert.strictEqual(freeAssign.stt.model, 'whisper-large-v3-turbo');
assert.strictEqual(freeAssign.script.model, 'gemini-3.5-flash-lite');
const rl = aiService.extractGroqRateLimit({ 'x-ratelimit-limit-requests': '100', 'x-ratelimit-remaining-requests': '87' });
assert.strictEqual(rl.used, 13);

const vFilter = ffmpegEngine.buildVideoFilterForClip({
  type: 'video',
  speed: 1.5,
  rotation: 90,
  reverse: true,
  adjust: { temp: 20, tint: -10, saturation: 15, exposure: 12, contrast: 10, highlights: 5, shadows: 8, whites: 4, blacks: -4, brilliance: 6, sharpen: 25, clarity: 15, grain: 10, fade: 5, vignette: 20 }
}, 1080, 1920, 30);
assert(vFilter.includes('transpose=1') && vFilter.includes('colorchannelmixer=') && vFilter.includes('gblur=') && vFilter.includes('mix=inputs=2') && vFilter.includes('vignette=') && vFilter.includes('reverse'));

// Bộ sticker và meme riêng: danh mục từ mạng phải qua kiểm, tên không thoát được khỏi thư mục Kho chung
{
  const kho = require('../electron/private-kho');
  const ok = { id: 'a'.repeat(12), kind: 'sticker', ext: 'png', name: 'Thỏ vui', cat: 'Buồn & khóc', drive: '1BfaLAgC-lWnC1cj2EFWcGaFUTQf-dgJf' };
  const { pics } = kho.normalize({ pics: [ok, { ...ok, ext: 'exe' }, { ...ok, id: '../x' }, { ...ok, drive: 'a/../b' }, { ...ok, name: '../../thoat', cat: '..' }, { ...ok, kind: 'meme', ext: 'mp4', thumb: 'javascript:1' }] });
  assert.strictEqual(pics.length, 3);
  assert(pics[2].type === 'video' && !pics[2].thumb);
  pics.forEach((p) => { const rel = path.relative(path.resolve('/kho', p.kind), path.resolve(kho.picPath(p, (k) => path.resolve('/kho', k)))); assert(rel && !rel.startsWith('..') && !path.isAbsolute(rel), rel); });
}

// Giảm nhiễu, luồng quang học: dựng ra tệp riêng rồi thay phần hình, tiếng vẫn lấy từ tệp gốc
{
  const VideoFx = require('../renderer/js/video-fx');
  const { flowRate } = require('../electron/video-fx');
  const mfx = require('../renderer/js/motion-fx-engine');
  const c = { type: 'video', filePath: 'a.mp4', opticalFlow: true, speed: 0.5, trimStart: 3.2, duration: 2 };
  assert(VideoFx.needs(c) && !VideoFx.needs({ ...c, opticalFlow: false }) && !VideoFx.needs({ type: 'image', filePath: 'a', opticalFlow: true }));
  const q = VideoFx.request(c, { from: 3.2, dur: 1 }, 30, mfx);
  assert(q.rate === 60 && q.from <= 2.95 && q.to >= 4.45);
  assert(flowRate({ rate: 60 }, { fps: 30 }) === 60 && flowRate({ rate: 30 }, { fps: 30 }) === 0 && flowRate({ rate: 300 }, { fps: 30 }) === 240);
  assert.deepStrictEqual(mfx.stretchOf({ uniformScale: false, stretchX: 50 }), [0.5, 1]);
  assert.deepStrictEqual(mfx.stretchOf({ stretchX: 50 }), [1, 1]);
  const cmd = ffmpegEngine.buildExportCommand({ width: 1080, height: 1920, fps: 30, codec: 'libx264', outputPath: 'o.mp4', audioClips: [], videoClips: [{ ...c, start: 0, hasAudio: true, fxVideo: { filePath: 'moi.mp4', trimStart: 0.2, rate: 60 } }] });
  const [pic, raw] = [cmd.indexOf('moi.mp4'), cmd.indexOf('a.mp4')];
  assert(pic > 0 && raw > pic && cmd[cmd.indexOf('-filter_complex') + 1].includes('[1:a]') && !cmd[cmd.indexOf('-filter_complex') + 1].includes('[0:a]'));
}

// Bảng Điều chỉnh: mỗi thanh tác động đúng vùng sáng tối của nó, hạt đi bằng lớp dựng sẵn
{
  const adjust = require('../renderer/js/adjust');
  const pack = require('../renderer/js/fx-pack');
  const at = (adj, x) => pack.colorAt(adjust.gradeOf({ adjust: adj }), Array.isArray(x) ? x : [x, x, x]);
  const move = (k, v) => [0.12, 0.3, 0.7, 0.95].map((x) => at({ [k]: v }, x)[1] - x);
  const [hl, sh, wh, bl] = ['highlights', 'shadows', 'whites', 'blacks'].map((k) => move(k, 50));
  assert(hl[2] > 0.08 && Math.abs(hl[0]) < 0.01 && Math.abs(hl[1]) < 0.02, 'Vùng sáng không được kéo vùng tối');
  assert(sh[1] > 0.08 && Math.abs(sh[2]) < 0.01 && Math.abs(sh[3]) < 0.01, 'Bóng không được kéo vùng sáng');
  assert(wh[2] > 0.01 && Math.abs(wh[0]) < 0.01 && bl[0] > 0.08 && Math.abs(bl[2]) < 0.01);
  const warm = at({ temp: 50 }, 0.5); const cold = at({ temp: -50 }, 0.5); const pink = at({ tint: 50 }, 0.5);
  assert(warm[0] > warm[2] + 0.1 && cold[2] > cold[0] + 0.1 && pink[0] > pink[1] + 0.05);
  for (const [k, [lo, hi]] of Object.entries(adjust.LIMIT)) for (const v of [lo, hi]) {
    const g = adjust.gradeOf({ adjust: { [k]: v } });
    if (g) g.curves.forEach((c) => c.forEach((y, i) => assert(Number.isFinite(y) && y >= 0 && y <= 1 && (!i || y >= c[i - 1]), k)));
  }
  assert.strictEqual(adjust.gradeOf({ adjust: { temp: 0 } }), null);
  assert.strictEqual(adjust.grainOf({ adjust: {} }), null);
  assert(adjust.grainOf({ adjust: { grain: 40 } }).a > 5);
  assert(adjust.vignetteFf({ adjust: { vignette: -20 } }).includes('mode=backward'));
  const plain = ffmpegEngine.buildVideoFilterForClip({ type: 'video', adjust: { temp: 0, sharpen: 0, vignette: 0 } }, 1080, 1920, 30);
  assert(!/lutrgb|gblur|vignette/.test(plain), 'Bảng Điều chỉnh ở mức 0 không được thêm bộ lọc');
}

const cmdXfade = ffmpegEngine.buildExportCommand({
  width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 'out.mp4',
  videoClips: [
    { filePath: 'a.mp4', type: 'video', trimStart: 0, duration: 4, speed: 1, disabled: false },
    { filePath: 'b.mp4', type: 'video', trimStart: 0, duration: 4, speed: 1, transition: 'wipeleft', disabled: false },
    { filePath: 'c.mp4', type: 'video', trimStart: 0, duration: 4, speed: 1, disabled: true }
  ],
  audioClips: []
});
const fcStr = cmdXfade[cmdXfade.indexOf('-filter_complex') + 1];
assert(fcStr.includes('xfade=transition=wipeleft') && fcStr.includes('acrossfade='), 'Phai xuat xfade khi co chuyen tiep');
assert(!cmdXfade.includes('c.mp4'), 'Clip vo hieu hoa khong duoc dua vao FFmpeg');
console.log('  OK Free-Only AI + FFmpeg 15-slider + rotation + xfade + disabled skip');

console.log('--- 7. Kiem tra tinh (DOM ID trung lap, nut bam chua noi, z-index) ---');
const idMatches = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const dupIds = idMatches.filter((id, i) => idMatches.indexOf(id) !== i);
assert.strictEqual(dupIds.length, 0, `Trung lap HTML ID: ${dupIds.join(', ')}`);

const htmlBtnIds = [...html.matchAll(/<button[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
const combinedJs = [appJs, aiEdJs, connectBridgeJs, ...['ai-kho', 'dung-ui', 'cover-panel'].map((n) => fs.readFileSync(path.join(rootDir, 'renderer', 'js', `${n}.js`), 'utf8'))].join('\n');
const unwiredBtns = htmlBtnIds.filter((id) => !combinedJs.includes(`'${id}'`) && !combinedJs.includes(`"${id}"`));
assert.strictEqual(unwiredBtns.length, 0, `Nut bam tinh chua duoc noi su kien: ${unwiredBtns.join(', ')}`);

const htmlIdSet = new Set(idMatches);
const refIds = [...combinedJs.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
const dynamicAllowed = new Set(['btnStartRecVoice', 'btnStopRecVoice', 'recStatusLabel', 'recWaveCanvas', 'qcAutoCaption', 'qcSmartCut', 'qcTranslateT1', 'qcExportTxt', 'qcExportJson', 'qcAudioAnalyze', 'qcSpectralDenoise']);
const missingDomRefs = [...new Set(refIds)].filter((id) => !htmlIdSet.has(id) && !dynamicAllowed.has(id) && !combinedJs.includes(`id="${id}"`) && !combinedJs.includes(`id='${id}'`));
assert.strictEqual(missingDomRefs.length, 0, `ID tham chieu trong JS nhung khong co trong HTML: ${missingDomRefs.join(', ')}`);

const zHome = Number((css.match(/\.home-screen\s*\{[^}]*z-index:\s*(\d+)/) || [])[1] || 0);
const zAiFloat = Number((css.match(/\.ai-editor-float\s*\{[^}]*z-index:\s*(\d+)/) || [])[1] || 0);
const zAiFab = Number((css.match(/\.ai-editor-fab\s*\{[^}]*z-index:\s*(\d+)/) || [])[1] || 0);
const zModal = Number((css.match(/\.modal-backdrop\s*\{[^}]*z-index:\s*(\d+)/) || [])[1] || 0);
const zCtx = Number((css.match(/\.context-menu\s*\{[^}]*z-index:\s*(\d+)/) || [])[1] || 0);
const zToast = Number((css.match(/\.toast\s*\{[^}]*z-index:\s*(\d+)/) || [])[1] || 0);
assert(zHome > 0 && zHome < zAiFloat && zAiFloat < zAiFab && zAiFab < zModal && zModal < zCtx && zCtx < zToast, `Thu tu z-index sai: home=${zHome} aiFloat=${zAiFloat} aiFab=${zAiFab} modal=${zModal} ctx=${zCtx} toast=${zToast}`);
console.log(`  OK Static Audit: 0 duplicate IDs, 0 missing DOM refs (${new Set(refIds).size} checked), 0 unwired buttons, z-index=${zHome}<${zAiFloat}<${zAiFab}<${zModal}<${zCtx}<${zToast}`);

console.log('--- 8. Kiem thu tinh huong ngoai le & mo phong doi khang (v1.7.1) ---');
// 8A. Kiem tra ma nguon bao ve keo the noi bo & chong nhan ban download.jpg
assert(appJs.includes('<img draggable="false" src="${escapeHtml(cachedFrames[0])}" />'), 'Anh thumbnail phai co draggable="false"');
assert(appJs.includes('function extractInternalMediaId(e)'), 'Phai co ham extractInternalMediaId(e)');
assert(appJs.includes('function normalizeMediaPath(fp)'), 'Phai co ham normalizeMediaPath(fp)');

const laneDropIdx = appJs.indexOf("zone.addEventListener('drop'");
const laneDropBlock = appJs.slice(laneDropIdx, laneDropIdx + 1600);
assert(
  laneDropBlock.indexOf('extractInternalMediaId(e)') > 0 &&
  laneDropBlock.indexOf('extractInternalMediaId(e)') < laneDropBlock.indexOf('importDroppedFiles('),
  'lane drop PHAI kiem tra the noi bo TRUOC dataTransfer.files'
);

const winDropIdx = appJs.indexOf("window.addEventListener('drop'");
const winDropBlock = appJs.slice(winDropIdx, winDropIdx + 900);
assert(
  winDropBlock.indexOf('extractInternalMediaId(e)') > 0 &&
  winDropBlock.indexOf('extractInternalMediaId(e)') < winDropBlock.indexOf('importDroppedFiles('),
  'window drop PHAI kiem tra the noi bo TRUOC dataTransfer.files'
);

const delClipIdx = appJs.indexOf('function deleteSelectedClip()');
const delClipBlock = appJs.slice(delClipIdx, delClipIdx + 1100);
assert(delClipBlock.includes('renderMediaPanel()'), 'deleteSelectedClip phai goi renderMediaPanel() de cap nhat nhan Da them');

const undoIdx = appJs.indexOf("$('btnUndo').addEventListener('click'");
const undoBlock = appJs.slice(undoIdx, undoIdx + 650);
assert(
  undoBlock.split('renderMediaPanel()').length >= 3,
  'Ca btnUndo va btnRedo phai goi renderMediaPanel() de dong bo nhan Da them'
);

const srStartIdx = appJs.indexOf('async function startScreenRecording()');
const srStartBlock = appJs.slice(srStartIdx, srStartIdx + 500);
assert(
  srStartBlock.includes('screenRec.isStarting') && appJs.includes('screenRec.isStarting = false;'),
  'startScreenRecording phai co khoa chong bam dup trong luc dem nguoc'
);

const goHomeIdx = appJs.indexOf('async function goToHomeScreen()');
const goHomeBlock = appJs.slice(goHomeIdx, goHomeIdx + 350);
assert(
  goHomeBlock.includes('activeInternalDragMediaId = null') && goHomeBlock.includes('stopScreenRecording()'),
  'goToHomeScreen phai don dep trang thai keo tha va dung ghi man hinh neu dang ghi'
);

// 8B. Mo phong doi khang thuc te: Keo the video noi bo khi Chromium chen them file ao download.jpg
(() => {
  const simState = {
    mediaLibrary: [
      { id: 'm_vid1', name: 'Broom_sweeping.mp4', filePath: 'C:\\Videos\\Broom_sweeping.mp4', type: 'video', duration: 8 }
    ],
    clips: [],
    history: [],
    future: []
  };
  let simActiveDrag = 'm_vid1';
  const norm = (fp) => String(fp || '').trim().replace(/\\/g, '/').toLowerCase();
  const extract = (e) => {
    if (simActiveDrag && simState.mediaLibrary.some((m) => m.id === simActiveDrag)) return simActiveDrag;
    const d = e.dataTransfer.getData('application/x-framelab-media');
    if (d && simState.mediaLibrary.some((m) => m.id === d)) return d;
    return '';
  };
  const addItems = (items) => {
    const res = [];
    for (const raw of items) {
      const np = norm(raw.filePath);
      const ex = np ? simState.mediaLibrary.find((m) => norm(m.filePath) === np) : null;
      if (ex) { res.push(ex); continue; }
      const item = { id: `m_${simState.mediaLibrary.length + 1}`, ...raw };
      simState.mediaLibrary.push(item);
      res.push(item);
    }
    return res;
  };
  const fakeEvent = {
    dataTransfer: {
      types: ['Files', 'application/x-framelab-media', 'text/plain'],
      files: [{ name: 'download.jpg', type: 'image/jpeg' }],
      getData: (k) => (k === 'application/x-framelab-media' ? 'm_vid1' : '')
    }
  };
  // Tinh huong 1: Tha the noi bo kem file ao download.jpg -> KHONG duoc nhan ban
  const mid = extract(fakeEvent);
  simActiveDrag = null;
  assert.strictEqual(mid, 'm_vid1', 'Phai nhan dien dung the video noi bo');
  if (mid) {
    simState.history.push(JSON.stringify(simState.clips));
    simState.clips.push({ id: 'c_1', mediaId: mid, duration: 8, track: 'V1' });
  } else {
    addItems(fakeEvent.dataTransfer.files);
  }
  assert.strictEqual(simState.mediaLibrary.length, 1, 'Khong duoc nhan ban download.jpg vao kho phuong tien');
  assert.strictEqual(simState.clips[0].duration, 8, 'Clip tren timeline phai la video 8s that');
  assert.strictEqual(simState.clips.some((c) => c.mediaId === 'm_vid1'), true, 'Nhan Da them phai bat sau khi tha');

  // Tinh huong 2: Nhap trung duong dan khac chu hoa/thuong va dau gach cheo Windows
  const dupRes = addItems([
    { name: 'Broom_sweeping.mp4', filePath: 'c:/videos/broom_sweeping.mp4', type: 'video', duration: 8 },
    { name: 'Clip2.mp4', filePath: 'C:\\Videos\\Clip2.mp4', type: 'video', duration: 12 }
  ]);
  assert.strictEqual(simState.mediaLibrary.length, 2, 'Trung filePath khong duoc tao ban sao trong kho');
  assert.strictEqual(dupRes[0].id, 'm_vid1', 'File trung phai tra ve dung mediaId goc');

  // Tinh huong 3: Vong doi nhan Da them qua Xoa -> Undo -> Redo
  simState.history.push(JSON.stringify(simState.clips));
  simState.clips.splice(0, 1);
  assert.strictEqual(simState.clips.some((c) => c.mediaId === 'm_vid1'), false, 'Sau khi xoa clip, nhan Da them phai tat');
  simState.future.push(JSON.stringify(simState.clips));
  simState.clips = JSON.parse(simState.history.pop());
  assert.strictEqual(simState.clips.some((c) => c.mediaId === 'm_vid1'), true, 'Sau Undo, nhan Da them phai bat lai');
  simState.history.push(JSON.stringify(simState.clips));
  simState.clips = JSON.parse(simState.future.pop());
  assert.strictEqual(simState.clips.some((c) => c.mediaId === 'm_vid1'), false, 'Sau Redo, nhan Da them phai tat lai');
})();

// 8C. Kiem thu bien toan hoc Pro Engine, AI Editor tren timeline rong & han muc AI can kiet
assert(Math.abs(Pro.easeBack(0)) < 1e-6 && Math.abs(Pro.easeBack(1) - 1) < 1e-6, 'easeBack(0/1) phai chinh xac');
assert(Pro.easeBack(0.7) > 1.0, 'easeBack(0.7) phai co do nay > 1.0');
assert(Math.abs(Pro.easeOut(0)) < 1e-6 && Math.abs(Pro.easeOut(1) - 1) < 1e-6, 'easeOut(0/1) phai chinh xac');

// Kiem thu tinh huong AI Editor nhan lenh khi timeline rong (0 clip) -> khong bao loi
const aiEdMod = global.window && global.window.FrameLabAiEditor;
if (aiEdMod && typeof aiEdMod.tryLocalQuickPlan === 'function') {
  const pEmpty = aiEdMod.tryLocalQuickPlan('cắt khoảng lặng', { clips: [] });
  assert(pEmpty === null || Array.isArray(pEmpty.actions), 'AI Editor xu ly an toan khi timeline rong');
}

const exhaustedAssign = aiRouter.autoAssignModels(mockGemini, mockGroq, {}, {
  freeOnly: true,
  usageMap: {
    'gemini:gemini-2.5-pro': { used: 9999, limit: 100 },
    'gemini:gemini-3.5-flash-lite': { used: 9999, limit: 1000 }
  }
});
assert(exhaustedAssign && typeof exhaustedAssign === 'object', 'Khi can han muc Gemini van phai phan bo an toan khong loi');

const singleImgCmd = ffmpegEngine.buildExportCommand({
  width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 'single_img.mp4',
  videoClips: [
    { filePath: 'cover.png', type: 'image', trimStart: 0, duration: 5, speed: 1, disabled: false }
  ],
  audioClips: []
});
assert(Array.isArray(singleImgCmd) && singleImgCmd.includes('cover.png'), 'Xuat 1 anh tinh don le phai tao lenh FFmpeg hop le');
console.log('  OK 8A-8C: Chong nhan ban keo tha, dedupe filePath, dong bo Da them, khoa ghi man hinh, bien toan hoc & FFmpeg');

assert(css.includes('grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr)') && css.includes('white-space: nowrap'), 'Thanh dieu khien trinh phat phai dung luoi 3 cot va timecode khong xuong dong');
assert(!html.includes('>🔍<') && !html.includes('>♪<'), 'Thanh dieu khien trinh phat phai dung icon SVG toi gian thay vi emoji');
assert(html.includes('id="btnSocialPreview"') && html.includes('id="socialPreviewMenu"'), 'Phai co nut va menu xem truoc hien thi mang xa hoi');
['tiktok', 'youtube', 'instagram', 'facebook', 'none'].forEach((m) => {
  assert(html.includes(`data-social-mode="${m}"`), `Thieu che do xem truoc ${m} trong HTML`);
});
assert(appJs.includes('function renderSocialPreviewOverlay(ctx, canvas, mode)'), 'Phai co ham ve lop phu xem truoc mang xa hoi');
assert(css.includes('"media player inspector"') && css.includes('"timeline timeline timeline"'), 'Bo cuc ngang phai gom 3 cot tren (media - player - inspector) va timeline tran ngang ben duoi');
assert(css.includes('display: contents;'), 'Bo cuc ngang phai dung display: contents de sap xep dung 4 khung khong vo DOM');
assert(vFilter.includes('format=yuv420p'), 'FFmpeg video filter phai chuan hoa format=yuv420p de tranh loi xfade/concat giua anh va video');
const aFilterTest = ffmpegEngine.buildAudioFilterForClip({ volumeDb: -6 }, 5, -16);
assert(aFilterTest.includes('channel_layouts=stereo'), 'FFmpeg audio filter phai chuan hoa stereo de tranh loi tron mono va stereo');
const srtEdge = ffmpegEngine.buildSrtContent([{ start: 1.9999, duration: 2.0001, text: 'Test bien ms' }]);
assert(!srtEdge.includes(',1000'), 'SRT timestamp khong bao gio duoc chua ,1000');
assert(appJs.includes('function getActiveTracks()') && appJs.includes('function findFreeTrack('), 'Phai co he thong da lop dong V1..Vn, T1..Tn, A1..An');
assert(appJs.includes('m.bgmTrackId === track.id'), 'Them nhac BGM phai tai su dung tep goc khong nhan ban');
assert(appJs.includes('state.renderedLayers') && appJs.includes('previewCanvasEl.addEventListener(\'pointerdown\''), 'Phai ho tro keo tha, thu phong va xoay layer truc tiep tren trinh phat');
const ovCmd = ffmpegEngine.buildExportCommand({
  width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 'ov.mp4',
  videoClips: [{ filePath: 'v1.mp4', type: 'video', trimStart: 0, duration: 5, speed: 1, disabled: false }],
  overlayClips: [{ filePath: 'v2.png', type: 'image', start: 1, duration: 3, scale: 50, posX: 20, posY: -30, disabled: false }],
  audioClips: []
});
assert(ovCmd[ovCmd.indexOf('-filter_complex') + 1].includes('overlay='), 'FFmpeg phai ho tro xuat nhieu lop video overlay V2+');

console.log('--- 9. Kiem tra Gemini Task Live Folder Bridge ---');
assert(ConnectBridge && typeof ConnectBridge.executeBridgeActions === 'function', 'FrameLabConnectBridge phai ton tai');
assert(mainJs.includes('bridge:start') && mainJs.includes('bridge:publish-state') && mainJs.includes('bridge:write-result') && mainJs.includes('bridge:save-snapshot'), 'main.js phai dang ky du kenh IPC Gemini Bridge');
assert(preloadJs.includes('onBridgeCommand') && preloadJs.includes('bridgePublishState'), 'preload.js phai expose API Gemini Bridge');
assert(html.includes('id="btnConnectBridgeTop"') && html.includes('js/connect-bridge.js'), 'index.html phai co nut Gemini Live va script connect-bridge.js');
(async () => {
  let historyCalls = 0;
  const mockState = {
    project: { name: 'DemoBridge', ratio: '9:16', fps: 30 },
    currentTime: 0,
    isPlaying: false,
    selectedClipId: null,
    mediaLibrary: [],
    clips: []
  };
  const mockCtx = {
    state: mockState,
    Pro,
    pushHistory: () => { historyCalls += 1; },
    getTotalDuration: () => mockState.clips.reduce((m, c) => Math.max(m, c.start + c.duration), 0),
    addTextClip: (text, start, duration, fontFamily) => {
      const c = { id: `t_${mockState.clips.length + 1}`, track: 'T1', type: 'text', text, start, duration, fontFamily };
      mockState.clips.push(c);
      mockState.selectedClipId = c.id;
    },
    renderTimeline: () => {},
    renderMediaPanel: () => {},
    renderInspector: () => {},
    renderPreview: () => {}
  };
  const res = await ConnectBridge.executeBridgeActions(mockCtx, [
    { type: 'ping' },
    { type: 'batch_captions', captions: [{ text: 'Cau 1', start: 0, duration: 2 }, { text: 'Cau 2', start: 2, duration: 2.5 }] },
    { type: 'update_clip', track: 'T1', index: 0, text: 'Cau 1 da sua', fontSize: 56 },
    { type: 'seek', time: 2.2 },
    { type: 'delete_clip', clipId: 't_2' }
  ], { stepDelayMs: 0, silentToast: true });
  assert(res.logs.length === 5, 'Phai thuc thi du 5 lenh bridge');
  assert.strictEqual(historyCalls, 1, 'Ca loat lenh phai gom thanh 1 moc Undo');
  assert.strictEqual(mockState.clips.length, 1, 'Sau khi xoa t_2 phai con 1 clip T1');
  assert.strictEqual(mockState.clips[0].text, 'Cau 1 da sua');
  assert.strictEqual(mockState.clips[0].fontSize, 56);
  assert.strictEqual(mockState.currentTime, 2.2);
  const snap = ConnectBridge.buildStateSnapshot(mockCtx);
  assert.strictEqual(snap.clipCount, 1);
  assert.strictEqual(snap.project.name, 'DemoBridge');

  // Kiem tra may trang thai 3 mau cham Agent (xam -> xanh la -> do -> tu tiep tuc)
  const ctrl = ConnectBridge.createAgentController({ timelineResumeMs: 80 });
  assert.strictEqual(ctrl.getVisualState(), 'idle', 'Mac dinh Agent phai la cham xam');
  ctrl.setEditing(true);
  assert.strictEqual(ctrl.getVisualState(), 'editing', 'Khi Gemini Task edit phai la cham xanh la');
  ctrl.pauseByTimelineActivity(() => true);
  assert.strictEqual(ctrl.getVisualState(), 'paused', 'Khi nguoi dung cham timeline phai chuyen cham do');
  assert.strictEqual(ctrl.isPaused(), true);
  await new Promise((r) => setTimeout(r, 120));
  assert.strictEqual(ctrl.getVisualState(), 'editing', 'Sau thoi gian cho khong thao tac, Agent phai tu tiep tuc');
  ctrl.toggleManual(() => true);
  assert.strictEqual(ctrl.getStatus(), 'paused_manual', 'Bam nut Agent phai dung thu cong');
  ctrl.toggleManual(() => false);
  assert.strictEqual(ctrl.getVisualState(), 'idle', 'Bam lai khi het viec phai ve cham xam');
  ctrl.dispose();
  assert(html.includes('>Agent<') && css.includes('.connect-bridge-pill.state-paused'), 'HTML va CSS phai co o Agent 3 trang thai mau');
  assert(html.includes('data-stab="agent"') && html.includes('data-spane="agent"') && html.includes('id="btnAgentOpenBridgeDir"'), 'Phai co tab huong dan dung Agent trong Cai dat');
  assert(!html.includes('Chỉ chọn AI miễn phí và Bộ đếm lượt ngày'), 'Phai xoa project prompt thua o tieu de modal AI');
  assert(html.includes('id="tlZoomSlider" class="tl-zoom-slider" min="0"'), 'Thanh zoom timeline phai keo ve 0 de thu gon vua khit chieu ngang');
  assert(appJs.includes('function computeFitTimelinePxPerSec()') && appJs.includes('function findShortcutConflict(') && appJs.includes('function renderCustomizableShortcuts('), 'Phai co thu gon timeline fit-to-view va bo tuy chinh/kiem tra xung dot phim tat');
  assert(connectBridgeJs.includes('geminiVirtualCursor') && css.includes('.gemini-virtual-cursor'), 'Phai co con chuot ao hien thi thao tac Gemini Task');
  assert(!appJs.includes('th-cover-btn') && appJs.includes('class="tl-cover-btn"'), 'Nut Anh bia phai dung dung class tl-cover-btn');
  assert(mainJs.includes("'D:\\\\FrameLab'"), 'Thu muc du an mac dinh phai la D:\\FrameLab');
  assert(html.includes('id="setThemeSelect"') && css.includes('[data-theme="light"]'), 'Phai ho tro cai dat giao dien Sang Toi');
  console.log('  OK Gemini Task Live Folder Bridge: Agent 3-state dot + 10s auto-resume + Virtual Cursor + Fit Zoom + Custom Shortcuts + Light/Dark + D:\\FrameLab');

  console.log('--- 10. Kiem thu chi tiet Chang 1 (Module, History, Pre-Flight, In-Out, Shared Assets, GPU Bench) ---');
  const HistoryMod = require('../renderer/js/history-panel');
  const PreflightMod = require('../renderer/js/preflight-check');
  const SharedMod = require('../renderer/js/shared-assets');

  const hm = HistoryMod.createHistoryManager(15);
  hm.record([{ id: 'c1' }], 'Them clip 1', 'user');
  hm.record([{ id: 'c1' }], 'Trung khong ghi', 'user');
  assert.strictEqual(hm.getEntries().length, 1, 'History phai bo qua ban sao trung lap');
  hm.record([{ id: 'c1' }, { id: 'c2' }], 'Agent cat clip', 'agent');
  hm.record([{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }], 'Them chu', 'user');
  assert.strictEqual(hm.getEntries().length, 3);
  assert.strictEqual(hm.getEntries()[1].source, 'agent');
  const u1 = hm.undo();
  assert.strictEqual(u1.clips.length, 2, 'Undo phai ve dung moc 2 clip');
  const j0 = hm.jumpTo(0);
  assert.strictEqual(j0.clips.length, 1, 'jumpTo(0) phai nhay thang ve moc dau tien');
  const r1 = hm.redo();
  assert.strictEqual(r1.clips.length, 2, 'Redo sau jumpTo phai tien dung 1 buoc');

  const pfBad = PreflightMod.runPreflight({
    project: { ratio: '9:16' },
    mediaLibrary: [{ id: 'm1', filePath: 'a.mp4' }],
    clips: [
      { id: 'v1', track: 'V1', type: 'video', mediaId: 'm1', filePath: 'a.mp4', start: 0.5, duration: 2, volume: 8 },
      { id: 'v2', track: 'V1', type: 'video', mediaId: 'm_miss', start: 3.0, duration: 2, volume: 100 },
      { id: 't1', track: 'T1', type: 'text', text: 'Dong chu qua dai vuot muc 46 ky tu tren khung hinh doc 9:16', start: 0, duration: 2 }
    ]
  }, { useInOut: true, inPoint: 5, outPoint: 2 });
  const codes = pfBad.items.map((x) => x.code);
  assert(codes.includes('BLACK_GAP'), 'Pre-Flight phai bat duoc khe den tren V1');
  assert(codes.includes('MISSING_SOURCE'), 'Pre-Flight phai bat duoc clip mat nguon');
  assert(codes.includes('LOW_VOLUME'), 'Pre-Flight phai bat duoc clip am luong qua nho');
  assert(codes.includes('TEXT_OVERFLOW'), 'Pre-Flight phai bat duoc chu qua dai');
  assert(codes.includes('INVALID_IN_OUT'), 'Pre-Flight phai bat duoc vung In-Out loi');
  assert.strictEqual(pfBad.ok, false);

  const pfClean = PreflightMod.runPreflight({
    project: { ratio: '9:16' },
    mediaLibrary: [{ id: 'm1', filePath: 'a.mp4' }],
    clips: [{ id: 'v1', track: 'V1', type: 'video', mediaId: 'm1', filePath: 'a.mp4', start: 0, duration: 4, volume: 100 }]
  }, { useInOut: true, inPoint: 0.5, outPoint: 3.5 });
  assert.strictEqual(pfClean.clean, true, 'Timeline sach phai dat Pre-Flight clean=true');

  assert.strictEqual(SharedMod.classifyAsset('bgm.mp3'), 'audio');
  assert.strictEqual(SharedMod.classifyAsset('logo.png'), 'overlay');
  assert.deepStrictEqual(['a.cube', 'a.ttf', 'a.mov', 'a.mp4'].map((x) => SharedMod.classifyAsset(x)), ['filter', 'font', 'motion', 'bg']);
  assert(['font', 'motion', 'effect', 'transition', 'filter', 'sticker'].every((k) => SharedMod.CATEGORIES.some((c) => c.id === k)), 'Kho chung phai du muc');
  {
    const l = ['Đón xuân.m4a', 'Indonesia.m4a', 'Don gian.m4a'].map((name) => ({ name: name.normalize('NFD') }));
    const n = (q) => SharedMod.searchAssets(l, q).map((x) => x.name.normalize('NFC'));
    assert.deepStrictEqual([n('đón'), n('don xuan'), n('don')], [['Đón xuân.m4a'], ['Đón xuân.m4a'], ['Don gian.m4a']]);
    assert.strictEqual(SharedMod.titleOf('Baby-剪辑版-剪辑版.m4a'), 'Baby (bản cắt)');
  }
  assert.strictEqual(SharedMod.filterAssets([{ category: 'sfx' }, { category: 'bg' }], 'sfx').length, 1);

  const ioCmd = ffmpegEngine.buildExportCommand({
    width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 'inout.mp4',
    inPoint: 1.5, outPoint: 4.5,
    videoClips: [{ filePath: 'v1.mp4', type: 'video', trimStart: 0, duration: 8, speed: 1, disabled: false }],
    audioClips: []
  });
  const ioFilter = ioCmd[ioCmd.indexOf('-filter_complex') + 1];
  assert(ioFilter.includes('trim=start=1.500:end=4.500') && ioFilter.includes('atrim=start=1.500:end=4.500'), 'Xuat In-Out phai chen dung trim va atrim');

  const gpuRes = await ffmpegEngine.benchmarkHardwareEncoders();
  assert.strictEqual(gpuRes.ok, true, 'benchmarkHardwareEncoders phai tra ve ok=true');
  assert(typeof gpuRes.recommended === 'string' && gpuRes.recommended.length > 0, 'Phai chon duoc bo ma hoa khuyen nghi');
  assert(Array.isArray(gpuRes.results) && gpuRes.results.length === 4, 'Phai kiem tra du 4 bo ma hoa GPU/CPU');

  ['btnHistoryPanel', 'btnMarkIn', 'btnMarkOut', 'btnClearInOut', 'chkExportInOut', 'expPreflightBox', 'setGpuEncoder', 'btnBenchGpu'].forEach((id) => {
    assert(html.includes(`id="${id}"`), `index.html thieu id=${id}`);
  });
  assert(mainJs.includes('ffmpeg:benchmark-gpu') && mainJs.includes('shared-assets:list') && preloadJs.includes('benchmarkGpu') && preloadJs.includes('listSharedAssets'), 'main.js va preload.js phai noi du IPC GPU va Shared Assets');
  console.log(`  OK Chang 1 (10A-10F): History + Pre-Flight + In-Out + Shared Assets + GPU Bench (${gpuRes.recommendedLabel} ${gpuRes.speedX}x)`);

  console.log('--- 11. Kiem thu chi tiet Chang 2 (Proxy 720p, Waveform, Beat, Audio Sync, Scene Detection, Media Tags) ---');
  const os = require('os');
  const AudioTools = require('../renderer/js/audio-timeline-tools');
  const MediaOrg = require('../renderer/js/media-organizer');

  const sr = 8000;
  const wfBuf = new Float32Array(sr * 2);
  for (let i = sr; i < sr + 400; i++) wfBuf[i] = Math.sin(i * 0.2);
  const peaks = AudioTools.extractWaveformPeaks(wfBuf, 40);
  assert.strictEqual(peaks.length, 40, 'Waveform phai tra dung 40 cot');
  assert(Math.max(...peaks) >= 0.99 && Math.min(...peaks) >= 0.05, 'Waveform phai chuan hoa 0.05..1');

  const beatBuf = new Float32Array(sr * 4);
  [0.5, 1.5, 2.5, 3.5].forEach((bt) => {
    const startIdx = Math.floor(bt * sr);
    for (let k = 0; k < 240; k++) beatBuf[startIdx + k] = 0.95 * Math.exp(-k / 70) * Math.sin(k * 0.4);
  });
  const beats = AudioTools.detectBeatsFromSamples(beatBuf, sr);
  assert(beats.length >= 4, `Beat detection phai bat duoc it nhat 4 nhip (bat duoc ${beats.length})`);
  assert(Math.abs(beats[0] - 0.5) < 0.08 && Math.abs(beats[1] - 1.5) < 0.08, 'Moc nhip phai chinh xac quanh 0.5s va 1.5s');

  const refSig = new Float32Array(sr * 4);
  const tgtSig = new Float32Array(sr * 4);
  [0.4, 1.2, 2.1, 2.6].forEach((p) => {
    const idxR = Math.floor((p + 0.75) * sr);
    const idxT = Math.floor(p * sr);
    for (let k = 0; k < 400; k++) {
      const val = 0.9 * Math.sin(k * 0.15) * Math.exp(-k / 120);
      if (idxR + k < refSig.length) refSig[idxR + k] = val;
      if (idxT + k < tgtSig.length) tgtSig[idxT + k] = val;
    }
  });
  const syncRes = AudioTools.computeAudioSyncOffset(refSig, tgtSig, sr, 3);
  assert(Math.abs(syncRes.offsetSec - 0.75) < 0.06, `Audio Sync phai tinh ra lech ~0.75s (ra ${syncRes.offsetSec}s)`);
  assert(syncRes.confidence > 0.7, `Do tin cay Audio Sync phai > 0.7 (ra ${syncRes.confidence})`);

  const sn = AudioTools.snapTimeMagnetic(1.52, [0.5, 1.5, 2.5], 0.12);
  assert.strictEqual(sn.snapped, true);
  assert.strictEqual(sn.time, 1.5);

  assert.strictEqual(MediaOrg.cycleColorTag('none'), 'red');
  const mockMedia = [
    { id: '1', name: 'Intro_4K.mp4', type: 'video', colorTag: 'red' },
    { id: '2', name: 'Bgm_Chill.mp3', type: 'audio', colorTag: 'cyan' },
    { id: '3', name: 'Logo.png', type: 'image', colorTag: 'red' }
  ];
  assert.strictEqual(MediaOrg.filterMediaLibrary(mockMedia, { query: 'intro', type: 'video', color: 'red' }).length, 1);
  assert.strictEqual(MediaOrg.filterMediaLibrary(mockMedia, { color: 'red' }).length, 2);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab_s2_'));
  const sceneVid = path.join(tmpDir, 'two_scenes.mp4');
  const proxyOutDir = path.join(tmpDir, '_proxy');
  try {
    const ffBin = ffmpegEngine.resolveBinary('ffmpeg');
    execFileSync(ffBin, [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'color=c=red:s=640x360:d=1',
      '-f', 'lavfi', '-i', 'color=c=cyan:s=640x360:d=1',
      '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0[v]',
      '-map', '[v]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', sceneVid
    ], { timeout: 15000, windowsHide: true });
    const scRes = await ffmpegEngine.detectScenes(sceneVid, 0.3);
    assert.strictEqual(scRes.ok, true, 'detectScenes phai thanh cong');
    assert(scRes.cuts.length >= 1 && Math.abs(scRes.cuts[0] - 1.0) < 0.25, `Scene detection phai bat diem cat quanh 1.0s (ra ${JSON.stringify(scRes.cuts)})`);

    const pxRes = await ffmpegEngine.generateProxyVideo(sceneVid, proxyOutDir, { force: true });
    assert.strictEqual(pxRes.ok, true, 'generateProxyVideo phai thanh cong');
    assert.strictEqual(pxRes.created, true, 'Proxy phai duoc tao');
    assert(fs.existsSync(pxRes.proxyPath), 'Tep proxy phai ton tai tren dia');
    const pxProbe = await ffmpegEngine.probeMedia(pxRes.proxyPath);
    assert.strictEqual(pxProbe.height, 360, `Proxy khong duoc phong to tep nho (ra ${pxProbe.height})`);
    for (const [size, made] of [['1080x1920', false], ['1920x1080', false], ['2160x3840', true], ['3840x2160', true]]) {
      const src = path.join(tmpDir, `v_${size}.mp4`);
      execFileSync(ffBin, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=red:s=${size}:d=0.2:r=10`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', src], { timeout: 30000, windowsHide: true });
      const r = await ffmpegEngine.generateProxyVideo(src, proxyOutDir);
      assert.strictEqual(r.created, made, `Proxy cho ${size} phai la ${made}`);
      if (made) { const q = await ffmpegEngine.probeMedia(r.proxyPath); assert.strictEqual(Math.min(q.width, q.height), 1080, `Proxy ${size} phai con 1080p, ra ${q.width}x${q.height}`); }
    }
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
  }

  ['btnDetectBeats', 'btnDetectScenes', 'btnAudioSync'].forEach((id) => {
    assert(html.includes(`id="${id}"`), `index.html thieu id=${id}`);
  });
  assert(mainJs.includes('ffmpeg:generate-proxy') && mainJs.includes('ffmpeg:detect-scenes') && preloadJs.includes('generateProxy') && preloadJs.includes('detectScenes'), 'main.js va preload.js phai noi du IPC Proxy va Scene Detection');
  console.log(`  OK Chang 2 (11A-11G): Proxy 720p + Waveform + Beat (${beats.length} nhip) + Audio Sync (${syncRes.offsetSec}s) + Scene Cut + Media Tags`);

  console.log('--- 12. Kiem thu chi tiet Chang 3 (Keyframe, Compound Clip, Speed Ramp, Mask, Chroma Key, Reverse) ---');
  const MotionFx = require('../renderer/js/motion-fx-engine');

  // 12A. Keyframe interpolation & CRUD
  const kfClip = { id: 'c_kf', posX: 0, posY: 0, scale: 100, opacity: 100, keyframes: [] };
  MotionFx.addOrUpdateKeyframe(kfClip, 0, { posX: 0, posY: 0, scale: 100, opacity: 100 });
  MotionFx.addOrUpdateKeyframe(kfClip, 2, { posX: 100, posY: -50, scale: 150, opacity: 50 });
  const midKf = MotionFx.evaluateKeyframes(kfClip, 1);
  assert(Math.abs(midKf.posX - 50) < 0.1 && Math.abs(midKf.scale - 125) < 0.1 && Math.abs(midKf.opacity - 75) < 0.1, 'Noi suy Keyframe tai trung diem phai chinh xac');
  assert.strictEqual(MotionFx.removeKeyframeAt(kfClip, 2, 0.08), true, 'Xoa Keyframe tai t=2 phai thanh cong');
  assert.strictEqual(kfClip.keyframes.length, 1);

  // 12B. Compound Clip lossless group -> move -> ungroup
  const rawClips = [
    { id: 'v1', track: 'V1', type: 'video', start: 2, duration: 5, name: 'Clip A' },
    { id: 't1', track: 'T1', type: 'text', start: 3.5, duration: 2, text: 'Hello' },
    { id: 'v2', track: 'V1', type: 'video', start: 10, duration: 3, name: 'Clip B' }
  ];
  const grp = MotionFx.groupClipsToCompound(rawClips, ['v1', 't1']);
  assert.strictEqual(grp.clips.length, 2, 'Sau khi nhom 2 clip phai con 2 muc tren timeline');
  assert.strictEqual(grp.compound.type, 'compound');
  assert.strictEqual(grp.compound.subClips.length, 2);
  grp.compound.start = 5;
  const ungrp = MotionFx.ungroupCompoundClip(grp.clips, grp.compound.id);
  assert.strictEqual(ungrp.clips.length, 3, 'Sau khi tach phai khoi phuc du 3 clip');
  const restoredT1 = ungrp.restored.find((c) => c.id === 't1');
  assert.strictEqual(restoredT1.start, 6.5, 'Tach Compound Clip phai giu nguyen do lech tuong doi (+1.5s)');

  // 12C. Speed Ramp presets & FFmpeg expression
  assert(MotionFx.SPEED_RAMP_PRESETS.length >= 7);
  assert(MotionFx.getSpeedAtProgress('hero', 0.5) < 0.5, 'Hero speed ramp giua doan phai cham < 0.5x');
  assert(MotionFx.buildSpeedRampFfmpegExpr('montage', 4).startsWith('setpts='), 'Speed Ramp phai sinh bo loc setpts cho FFmpeg');

  // 12D. Mask & Chroma Key (Canvas pixel + FFmpeg)
  assert(MotionFx.buildMaskFfmpegFilter({ shape: 'circle', scale: 80 }).includes('geq='), 'Mask tron phai sinh bo loc geq cho FFmpeg');
  assert.strictEqual(MotionFx.buildChromaKeyFfmpegFilter({ enabled: true, color: '#00ff00', similarity: 0.25, blend: 0.1 }), 'colorkey=0x00ff00:0.25:0.10');
  const mockPixels = { data: new Uint8ClampedArray([0, 255, 0, 255, 255, 0, 0, 255]) };
  MotionFx.applyChromaKeyToImageData(mockPixels, { enabled: true, color: '#00ff00', similarity: 0.25, blend: 0.1 });
  assert.strictEqual(mockPixels.data[3], 0, 'Pixel xanh la phai bi tach trong suot alpha=0');
  assert.strictEqual(mockPixels.data[7], 255, 'Pixel do phai giu nguyen alpha=255');

  // 12E. FFmpeg Video Filter pipeline integration (Chroma Key + Mask + Speed Ramp + Reverse)
  const fxFilter = ffmpegEngine.buildVideoFilterForClip({
    type: 'video', duration: 4, reverse: true, speedRamp: 'montage',
    mask: { shape: 'circle', scale: 75 },
    chromaKey: { enabled: true, color: '#00ff00', similarity: 0.25, blend: 0.1 }
  }, 1080, 1920, 30);
  assert(fxFilter.includes('colorkey=0x00ff00') && fxFilter.includes('geq=') && fxFilter.includes('setpts=') && fxFilter.includes('reverse'), 'FFmpeg pipeline phai ket hop du Chroma Key, Mask, Speed Ramp va Reverse');

  // 12F. UI wiring Stage 3
  assert(html.includes('id="btnCompoundToggle"') && html.includes('js/motion-fx-engine.js'), 'index.html phai co nut Compound Clip va nap motion-fx-engine.js');
  assert(appJs.includes('btnToggleKeyframe') && appJs.includes('inspSpeedRamp') && appJs.includes('inspMaskShape') && appJs.includes('chkChromaKey') && appJs.includes('freezeFrameAtPlayhead'), 'app.js phai noi du Keyframe, Speed Ramp, Mask, Chroma Key va Freeze Frame');
  console.log('  OK Chang 3 (12A-12F): Keyframe + Compound Clip + Speed Ramp + Mask + Chroma Key + Freeze/Reverse');

  console.log('--- 13. Kiem thu chi tiet Chang 4 (Adjustment Layer, LUT .cube, Split Compare, Voice FX, Free TTS, Cover Designer) ---');
  const ColorVoiceTts = require('../renderer/js/color-voice-tts');

  // 13A. Parser 3D LUT .cube & pixel trilinear application
  const sampleCube = [
    'TITLE "Invert 2x2x2"',
    'LUT_3D_SIZE 2',
    '1.0 1.0 1.0',
    '0.0 1.0 1.0',
    '1.0 0.0 1.0',
    '0.0 0.0 1.0',
    '1.0 1.0 0.0',
    '0.0 1.0 0.0',
    '1.0 0.0 0.0',
    '0.0 0.0 0.0'
  ].join('\n');
  const parsedLut = ColorVoiceTts.parseCubeLut(sampleCube);
  assert.strictEqual(parsedLut.size, 2, 'LUT size phai bang 2');
  assert.strictEqual(parsedLut.data.length, 24, 'LUT 2x2x2 phai co dung 24 gia tri RGB');
  const lutPx = { data: new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]) };
  ColorVoiceTts.applyLutToImageData(lutPx, parsedLut, 1.0);
  assert.strictEqual(lutPx.data[0], 255, 'Pixel den qua LUT dao nguoc phai thanh trang');
  assert.strictEqual(lutPx.data[4], 0, 'Pixel trang qua LUT dao nguoc phai thanh den');

  // 13B. Adjustment Layer & FFmpeg filter integration
  const adjLayer = ColorVoiceTts.createAdjustmentClip(1, 4, 'V2');
  adjLayer.adjust.brightness = 15;
  adjLayer.adjust.contrast = 20;
  adjLayer.adjust.temp = 18;
  adjLayer.lutPath = 'C:/luts/cine.cube';
  assert.strictEqual(ColorVoiceTts.getActiveAdjustmentsAt([adjLayer], 2.5).length, 1);
  assert.strictEqual(ColorVoiceTts.getActiveAdjustmentsAt([adjLayer], 6.0).length, 0);
  const adjFilters = ColorVoiceTts.buildAdjustmentFfmpegFilters([adjLayer]);
  assert(adjFilters.some((f) => f.includes('eq=brightness=0.15') && f.includes("enable='between(t,1.000,5.000)'")), 'Adjustment Layer phai sinh eq theo khoang thoi gian');
  assert(adjFilters.some((f) => f.includes('lut3d=file=') && f.includes('cine.cube')), 'Adjustment Layer phai sinh lut3d cho tep .cube');

  // 13C. Voice FX presets & FFmpeg audio pipeline
  assert(ColorVoiceTts.VOICE_FX_PRESETS.length >= 7, 'Phai co it nhat 7 preset Voice FX');
  const vfxAudio = ffmpegEngine.buildAudioFilterForClip({ voiceFx: 'podcast', volume: 100 }, 5, -16);
  assert(vfxAudio.includes('equalizer=') && vfxAudio.includes('acompressor='), 'Voice FX podcast phai noi vao FFmpeg audio filter');
  const deepAudio = ffmpegEngine.buildAudioFilterForClip({ voiceFx: 'deep', volume: 100 }, 5, -16);
  assert(deepAudio.includes('asetrate=48000*0.80'), 'Voice FX deep phai noi asetrate ha tong giong');

  // 13D. Export command with Adjustment Layer + LUT + Voice FX
  const s4Cmd = ffmpegEngine.buildExportCommand({
    width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 's4.mp4',
    videoClips: [{ filePath: 'v1.mp4', type: 'video', trimStart: 0, duration: 5, speed: 1, voiceFx: 'radio', disabled: false }],
    adjustmentClips: [adjLayer],
    audioClips: []
  });
  const s4Filter = s4Cmd[s4Cmd.indexOf('-filter_complex') + 1];
  assert(s4Filter.includes('[j0x]') && s4Filter.includes('lut3d=') && s4Filter.includes('highpass=f=350'), 'FFmpeg export phai ket hop Adjustment Layer, LUT va Voice FX');

  const lopCmd = ffmpegEngine.buildExportCommand({ width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 'lop.mp4', audioClips: [],
    videoClips: [{ filePath: 'v1.mp4', type: 'video', trimStart: 0, start: 0, duration: 5, speed: 1 }],
    adjustmentClips: [{ type: 'adjustment', start: 1, duration: 2, filterPreset: 'fj_10', strength: 50 }, { type: 'adjustment', start: 0, duration: 5, adjust: { brightness: 20 } }, { type: 'adjustment', start: 0, duration: 5, effect: 'blur', disabled: true }] });
  const lopLoc = lopCmd[lopCmd.indexOf('-filter_complex') + 1];
  assert(lopLoc.includes('trim=start_frame=30:end_frame=90') && lopLoc.includes('concat=n=3') && lopLoc.includes('all_opacity=0.5'), 'Lop hieu ung phai cat dung doan va tron dung cuong do');
  assert(lopLoc.includes('[j1x]') && !lopLoc.includes('[j2x]') && lopLoc.includes('lutrgb=r='), 'Cac lop phai chong tiep len nhau, lop tat bi bo qua, do sang phai nhan nhu xem truoc');

  // Hat phim: tron overlay dung thu tu truoc lop bui, co ca khi hieu ung nam tren lop rieng
  const hatCmd = ffmpegEngine.buildExportCommand({ width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 'hat.mp4', audioClips: [], fxFiles: { 'gr:gr_color400': 'g.mov', 'ov:film_dust': 'd.mov' },
    videoClips: [{ filePath: 'v1.mp4', type: 'video', trimStart: 0, start: 0, duration: 5, speed: 1, effect: 'gr_color400' }], adjustmentClips: [{ type: 'adjustment', start: 1, duration: 2, effect: 'gr_color400' }] });
  const hatLoc = hatCmd[hatCmd.indexOf('-filter_complex') + 1];
  assert(hatLoc.split('blend=all_mode=overlay').length === 3 && hatLoc.split('blend=all_mode=screen').length === 3 && hatCmd.filter((a) => a === 'g.mov').length === 2, 'Hat phim phai co o ca clip va lop hieu ung');

  // On dinh hinh anh: rung that phai giam manh sau khi xuat, bu dung khung ca khi cat giua clip va qua ranh gioi doan
  {
    const Rung = require('../electron/stabilizer');
    const osx = require('os'); const fsx = require('fs'); const px = require('path');
    const { execFileSync } = require('child_process');
    const dir = fsx.mkdtempSync(px.join(osx.tmpdir(), 'framelab_thu_rung_'));
    const ff = ffmpegEngine.resolveBinary('ffmpeg');
    const nguon = px.join(dir, 'rung có dấu.mp4');
    execFileSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'mandelbrot=s=1000x800:r=30:start_scale=0.9:end_scale=0.9,trim=duration=9', '-vf', "crop=640:360:x='(iw-640)/2+12*sin(t*17)+8*sin(t*29+2)':y='(ih-360)/2+10*sin(t*21+1)'", '-t', '8.5', '-pix_fmt', 'yuv420p', '-crf', '14', nguon]);
    const cache = px.join(dir, 'dem');
    const rungCua = (d) => Math.sqrt(d.m.slice(2).reduce((s, m, i, a) => (i ? s + ((m[0] - a[i - 1][0]) * 640) ** 2 + ((m[1] - a[i - 1][1]) * 360) ** 2 : 0), 0) / d.m.length);
    const goc = rungCua(await Rung.analyze(ff, { filePath: nguon, from: 0, to: 8.5 }, cache, ffmpegEngine.probeMedia));
    const ra = px.join(dir, 'ra.mp4');
    const kq = await ffmpegEngine.exportTimeline({ width: 640, height: 360, fps: 30, codec: 'libx264', crf: 14, outputPath: ra, totalDuration: 7.4, stabDir: cache, audioClips: [], videoClips: [{ id: 'r1', filePath: nguon, type: 'video', trimStart: 1.0333, start: 0, duration: 7.4, speed: 1, stabilize: true, stab: { mode: 'mid', crop: 25 } }] });
    assert(kq.ok);
    const sau = rungCua(await Rung.analyze(ff, { filePath: ra, from: 0, to: 7.4 }, cache, ffmpegEngine.probeMedia));
    assert(goc > 4 && sau < goc / 8, `Do rung phai giam it nhat 8 lan: ${goc.toFixed(2)} -> ${sau.toFixed(2)}`);
    fsx.rmSync(dir, { recursive: true, force: true });
    console.log(`  OK On dinh hinh anh: rung ${goc.toFixed(2)} -> ${sau.toFixed(2)} diem anh`);
  }

  // Xu ly tieng: loc on phai giam nen that, keo manh hon thi giam nhieu hon, chuan hoa khong nuot nut am luong, don kenh khong nho di
  {
    const osx = require('os'); const fsx = require('fs'); const px = require('path');
    const { execFileSync, spawnSync } = require('child_process');
    const dir = fsx.mkdtempSync(px.join(osx.tmpdir(), 'framelab_thu_tieng_'));
    const ff = ffmpegEngine.resolveBinary('ffmpeg');
    const nguon = px.join(dir, 'giọng.wav');
    // Giay chan co tieng noi gia, giay le chi co nen on
    execFileSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='0.25*lt(mod(t,2),1)*(sin(2*PI*220*t)+0.5*sin(2*PI*660*t)+0.3*sin(2*PI*1320*t))+0.012*(random(0)*2-1)':s=48000:d=6", '-ac', '1', nguon]);
    const muc = (f, ss, t) => Number(spawnSync(ff, ['-ss', String(ss), '-t', String(t), '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/mean_volume: (\S+)/)[1]);
    const den = px.join(dir, 'den.mp4');
    execFileSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=30:d=6', '-pix_fmt', 'yuv420p', den]);
    let n = 0;
    const xuat = async (them) => {
      const ra = px.join(dir, `ra${n++}.wav`);
      const kq = await ffmpegEngine.exportTimeline({ width: 320, height: 180, fps: 30, codec: 'libx264', crf: 23, outputPath: ra.replace('.wav', '.mp4'), totalDuration: 6, targetLoudness: -16, audioFxDir: px.join(dir, 'dem'), videoClips: [{ id: 'v', filePath: den, type: 'video', trimStart: 0, start: 0, duration: 6, speed: 1 }], audioClips: [{ id: 'a', filePath: nguon, type: 'audio', trimStart: 0, start: 0, duration: 6, speed: 1, volume: 100, volumeDb: 0, ...them }] });
      assert(kq.ok);
      return ra.replace('.wav', '.mp4');
    };
    const goc = await xuat({});
    assert(Math.abs(muc(goc, 0.2, 0.6) - muc(nguon, 0.2, 0.6)) < 0.7, 'Tep don kenh xuat ra phai to bang ban goc');
    const nhe = await xuat({ denoise: true, dnLevel: 10 });
    const manh = await xuat({ denoise: true, dnLevel: 100 });
    const nen = [goc, nhe, manh].map((f) => muc(f, 1.3, 0.5));
    assert(nen[0] - nen[1] > 2 && nen[1] - nen[2] > 2, `Loc on phai giam dan theo muc: ${nen}`);
    assert(Math.abs(muc(manh, 0.2, 0.6) - muc(goc, 0.2, 0.6)) < 2, 'Loc on khong duoc lam nho giong');
    const chuan = await xuat({ normalizeLoudness: true });
    const nho = await xuat({ normalizeLoudness: true, volumeDb: -10 });
    assert(Math.abs(muc(chuan, 0.2, 0.6) - muc(nho, 0.2, 0.6) - 10) < 1, 'Chuan hoa roi van chinh duoc am luong');
    fsx.rmSync(dir, { recursive: true, force: true });
    console.log(`  OK Xu ly tieng: nen on ${nen.join(' / ')} dB`);
  }

  // Xem lai ban dung: do nhip, doi cho cat, khoa xuat
  {
    const Rv = require('../renderer/js/review');
    const nhip = Array.from({ length: 20 }, (_, i) => i * 0.5);
    assert.deepStrictEqual(Rv.sync([1.02, 2.3, 3.5], nhip).hit, 2);
    const st = { project: { ratio: '9:16' }, mediaLibrary: [{ id: 'm', duration: 20, width: 1080, height: 1920 }], clips: [0, 1, 2, 3].map((i) => ({ id: `c${i}`, mediaId: 'm', name: 'a', type: 'video', track: 'V1', start: i * 1.2, duration: 1.2, trimStart: i * 4, speed: 1 })) };
    const s0 = Rv.stamp(st);
    assert(Rv.snapCuts(st, nhip) >= 2);
    const v = st.clips;
    assert(v.every((c, i) => !i || Math.abs(c.start - v[i - 1].start - v[i - 1].duration) < 0.01) && Math.abs(v[3].start + v[3].duration - 4.8) < 0.01, 'Khop nhip khong duoc tao khe ho hoac doi do dai');
    assert.notStrictEqual(Rv.stamp(st), s0);
    let anh = 0;
    const kho = Rv.create({ state: st, api: null });
    assert(/chưa xem lại/.test(kho.why({ userSaid: 'ok' }, 'j1')));
    Object.assign(kho.gate, { stamp: Rv.stamp(st), job: 'j1' });
    assert(/cùng một lệnh/.test(kho.why({ userSaid: 'ok' }, 'j1')) && /người dùng đồng ý/.test(kho.why({}, 'j2')) && kho.why({ userSaid: 'xuất đi' }, 'j2') === '');
    st.clips[0].scale = 120; anh += 1;
    assert(/đã đổi/.test(kho.why({ userSaid: 'ok' }, 'j2')) && anh === 1);
    console.log('  OK Xem lai ban dung va khoa xuat');
  }

  // 13E. Free TTS catalog & chunk splitter
  assert(ColorVoiceTts.FREE_TTS_VOICES.length >= 6, 'Phai co danh sach giong Free TTS tieng Viet va tieng Anh');
  const FxPack = require('../renderer/js/fx-pack');
  const TextFx = require('../renderer/js/text-fx');
  const Ass = require('../renderer/js/caption-ass');
  require('../renderer/js/motion-pack');
  const MotionLib = require('../renderer/js/motion-graphics');
  const MotionList = MotionLib.TEMPLATES.filter((t) => !t.group);
  const Scenes = require('../renderer/js/motion-scenes').TEMPLATES;
  const More = require('../renderer/js/motion-scenes-more').TEMPLATES;
  const Duo = require('../renderer/js/motion-duo').TEMPLATES;
  assert.strictEqual(Scenes.length + More.length + Duo.length, 274, 'Phai du 274 mau Motion moi');
  const Dem = require('../renderer/js/motion-count');
  assert.strictEqual(new Set(MotionLib.TEMPLATES.map((t) => t.id)).size, 380);
  assert.strictEqual(new Set(MotionLib.TEMPLATES.map((t) => t.name.toLowerCase())).size, 380, 'Ten mau Motion khong duoc trung');
  assert.strictEqual(new Set(Duo.map((t) => JSON.stringify([t.spec.lay, t.spec.fill, t.spec.in]))).size, Duo.length, 'Moi mau chu phoi phai co cach ghep rieng');
  const uniq = (list, key) => new Set(list.map((x) => String(typeof key === 'function' ? key(x) : x[key]).toLowerCase())).size === list.length;
  for (const [ten, list] of Object.entries({ hieuUng: catalog.VIDEO_EFFECTS, chuyenTiep: catalog.VIDEO_TRANSITIONS, boLoc: catalog.COLOR_FILTERS, chu: catalog.TEXT_EFFECTS, motion: MotionList })) assert(uniq(list, 'id') && uniq(list, 'name'), `${ten} khong duoc trung ma hoac ten`);
  for (const list of [catalog.VIDEO_TRANSITIONS.filter((x) => !(x.tr && x.tr.gl)), catalog.COLOR_FILTERS, catalog.TEXT_EFFECTS]) assert.strictEqual(list.length, 301, 'Moi loai du 300 mau, chua ke muc Khong');
  for (const [k, list] of [['filter', catalog.COLOR_FILTERS], ['effect', catalog.VIDEO_EFFECTS], ['transition', catalog.VIDEO_TRANSITIONS], ['textfx', catalog.TEXT_EFFECTS]]) assert(list.slice(1).every((x) => catalog.GROUPS[k].includes(x.group)), `${k}: mau nao cung phai thuoc mot nhom`);
  // So nhay: luon di mot chieu, khong bao gio la so tron chuc, dung lai dung so dich
  for (const [chu, giam] of [['0 → 1.258.370đ', 0], ['2.490.000 → 0đ', 1], ['0 → 100%', 0], ['0 → 99,5%', 0], ['1,000,000 → 250', 1], ['0 → 7', 0], ['5000', 0], ['-20 → 340', 0]]) {
    const p = Dem.parse(chu, giam); const m = 10 ** p.d; const n = 96; let cu = p.from;
    assert.strictEqual(Dem.valueAt(p, -1, n), p.from); assert.strictEqual(Dem.valueAt(p, n, n), p.to);
    for (let k = 0; k < n; k++) { const v = Dem.valueAt(p, k, n); assert((v - cu) * Math.sign(p.to - p.from) >= 0 && (p.to - v) * Math.sign(p.to - p.from) >= 0, `${chu}: lui buoc ${cu} -> ${v}`); assert(Math.round(v * m) % 10 !== 0 || v === p.from, `${chu}: so tron ${v}`); cu = v; }
  }
  assert.deepStrictEqual(['0 → 1.258.370đ', '0 → 1,000,000', '0 → 99,5%', '1.250'].map((s) => { const p = Dem.parse(s, false); return Dem.format(p.to, p.d, p.sep); }), ['1.258.370', '1,000,000', '99,5', '1.250']);
  // Hieu ung chu: hai mau bat ky phai chuyen dong khac nhau
  const vet = TextFx.LIST.map(({ def }) => { const v = []; for (let t = 0; t < 3; t += 1 / 30) for (let i = 0; i < 9; i++) { const w = Math.floor(i / 3); const [j, n, x] = def.u === 'c' ? [i, 9, (i - 4) * 0.6] : (def.u === 'w' ? [w, 3, (w - 1) * 1.9] : [0, 1, 0]); const s = TextFx.stateOf(def, j, n, x, t, 3, { start: w * 0.7, end: w * 0.7 + 0.7 }); v.push(s.x * s.a, s.y * s.a, s.s * s.sx * s.a, s.s * s.sy * s.a, s.a, s.k, s.r / 40); } assert(v.every(Number.isFinite)); return v; });
  vet.forEach((a, i) => vet.slice(0, i).forEach((b, j) => { let d = 0; for (let k = 0; k < a.length; k++) d = Math.max(d, Math.abs(a[k] - b[k])); assert(d > 0.05, `Hieu ung chu ${TextFx.LIST[i].name} giong ${TextFx.LIST[j].name}: ${d.toFixed(3)}`); }));
  // Mau nao cung phai co anh tinh; them mau moi thi chay lai scripts/make-posters.js
  const Posters = require('../renderer/js/posters');
  for (const [k, ids] of Object.entries({ effect: FxPack.VIDEO_EFFECTS, trans: FxPack.VIDEO_TRANSITIONS, textfx: TextFx.LIST, motion: MotionLib.TEMPLATES })) ids.forEach(({ id }) => { const p = Posters.at(k, id); assert(p && fs.existsSync(path.join(__dirname, '..', 'assets', 'mau', p.file)), `Thieu anh mau ${k}:${id}, chay scripts/make-posters.js`); });
  // Bieu thuc chuyen dong phai tinh duoc o moi thoi diem
  for (const e of FxPack.VIDEO_EFFECTS) for (const f of Object.values(e.fx.mv || {})) for (const t of [0, 0.37, 1.9, 7.3]) assert(Number.isFinite(FxPack.ev(f, t)), `${e.name}: ${f}`);
  for (const x of FxPack.VIDEO_TRANSITIONS) for (const f of [...Object.values(x.tr.a || {}), ...Object.values(x.tr.b || {})]) for (const p of [0, 0.3, 0.5, 0.77, 1]) assert(Number.isFinite(FxPack.ev(f, p)), `${x.name}: ${f}`);
  assert.strictEqual(MotionList.length, 100);
  const KhoPhong = require('../renderer/js/font-catalog').FONTS;
  const coPhong = new Set([...Object.keys(Ass.FONTS), ...KhoPhong.map((f) => f.name)]);
  MotionLib.TEMPLATES.forEach((t) => [t.font, t.font2, ...(t.fonts || [])].filter(Boolean).forEach((f) => assert(coPhong.has(f), `${t.name} dung phong khong co: ${f}`)));
  Duo.forEach((t) => [t.font, t.font2].forEach((f) => { const k = KhoPhong.find((x) => x.name === f); assert(!k || k.them, `${f} phai di kem app de mau chay khi mat mang`); }));
  assert(uniq(FxPack.VIDEO_EFFECTS, (e) => JSON.stringify(e.fx, (k, v) => (typeof v === 'function' ? String(v) : v))) && uniq(MotionList.slice(1), (m) => JSON.stringify([m.spec.back, m.spec.front])), 'Moi mau phai co cach ve rieng');
  // Hai bo loc bat ky phai cho mau khac nhau ro tren cung mot bang mau
  const bang = [0.05, 0.3, 0.55, 0.85].flatMap((r) => [0.1, 0.45, 0.9].flatMap((g) => [0.05, 0.5, 0.9].map((b) => [r, g, b])));
  const ra = FxPack.COLOR_FILTERS.map((f) => bang.flatMap((c) => FxPack.colorAt(f.g, c)));
  ra.forEach((a, i) => ra.slice(0, i).forEach((b, j) => {
    const lech = (a.reduce((n, v, k) => n + Math.abs(v - b[k]), 0) / a.length) * 255;
    assert(lech > 5, `Bo loc ${FxPack.COLOR_FILTERS[i].name} qua giong ${FxPack.COLOR_FILTERS[j].name}: ${lech.toFixed(1)}`);
  }));
  for (const f of TextFx.LIST) assert(!/NaN|undefined/.test(Ass.buildCaptionAss([{ type: 'text', track: 'T1', text: 'Xin chào các bạn', start: 0.5, duration: 1.2, captionAnim: f.id, fontSize: 40 }])), `Hieu ung chu ${f.id} sinh so loi`);
  const CaptionSplit = require('../renderer/js/caption-split');
  const loi = 'Tình ta muốn ké mộng mơ muốn trao về em trong một chiều mưa'.split(' ');
  const phan = CaptionSplit.sizesOf(loi, CaptionSplit.get('4-6'));
  assert(phan.reduce((x, y) => x + y, 0) === loi.length && phan.every((n) => n >= 3 && n <= 6), 'Tach cau phai giu du chu va khong qua 6 chu');
  const nghe = aiService.attachWordTimes([{ start: 0, duration: 2, text: 'Xin chào, bạn.' }, { start: 2, duration: 1, text: 'lạ quá' }], [['Xin', 0.1, 0.4], ['chào', 0.5, 0.9], ['bạn', 1, 1.7], ['la', 2, 2.4], ['quá', 2.5, 2.9]].map(([word, start, end]) => ({ word, start, end })));
  assert(nghe[0].words[1].start === 0.5 && nghe[0].words[2].end === 2 && !nghe[1].words, 'Moc gio tung tu phai khop dung cau');
  const ttsChunks = aiService.splitTtsChunks('Cau mot rat ngan. Cau hai dai hon mot chut de kiem tra tach doan tu dong cho API TTS mien phi khong bi vuot gioi han ky tu.', 60);
  assert(ttsChunks.length >= 2 && ttsChunks.every((c) => c.length <= 60), 'splitTtsChunks phai tach sach doan <= maxLen');

  // 13F. UI & IPC wiring Stage 4
  ['btnSplitCompare', 'coverDesignerModal', 'coverDesignerCanvas', 'coverTitleInput', 'btnApplyCoverProject', 'btnExportCoverPng'].forEach((id) => {
    assert(html.includes(`id="${id}"`), `index.html thieu id=${id}`);
  });
  assert(html.includes('js/color-voice-tts.js'), 'index.html phai nap color-voice-tts.js');
  assert(mainJs.includes('dialog:open-lut') && mainJs.includes('tts:free-speak') && mainJs.includes('cover:save-png'), 'main.js phai co du 3 IPC Chang 4');
  assert(preloadJs.includes('openLutDialog') && preloadJs.includes('freeTextToSpeech') && preloadJs.includes('saveCoverPng'), 'preload.js phai noi du 3 IPC Chang 4');
  assert(appJs.includes('btnAddAdjLayer') && appJs.includes('btnImportLut') && appJs.includes('selVoiceFx') && appJs.includes('btnRunFreeTts') && appJs.includes('openCoverDesigner'), 'app.js phai noi du giao dien Chang 4');
  console.log('  OK Chang 4 (13A-13F): Adjustment Layer + LUT .cube + Split Compare + Voice FX + Free TTS + Cover Designer');

  console.log('--- 14. Kiem thu chi tiet Chang 5 (Karaoke ASS, JSON Templates, Diff Branch, Batch Queue, Vision Feedback, Macro, B-Roll, Auto Reframe, Export Meta) ---');
  const AiAuto = require('../renderer/js/ai-automation-engine');

  // 14A. Word-level Karaoke & ASS export
  const kWords = AiAuto.tokenizeWordsTimed('Hoc tieng Anh cuc nhanh', 1.0, 2.5);
  assert.strictEqual(kWords.length, 5, 'Phai tach dung 5 tu co moc thoi gian');
  assert.strictEqual(AiAuto.getActiveKaraokeWordIndex(kWords, 1.05), 0);
  const assText = require('../renderer/js/caption-ass').buildCaptionAss([{ text: 'Xin chao FrameLab', start: 0, duration: 2, karaoke: true, karaokeColor: '#ffd54f' }]);
  assert(assText.includes('[V4+ Styles]') && assText.includes('\\kf'), 'File ASS Karaoke phai co V4+ Styles va the \\kf');
  const tmpAss = path.join(os.tmpdir(), `framelab_test_karaoke_${Date.now()}.ass`);
  fs.writeFileSync(tmpAss, assText, 'utf8');
  try {
    const assCmd = ffmpegEngine.buildExportCommand({
      width: 1080, height: 1920, fps: 30, codec: 'libx264', crf: 20, outputPath: 'k.mp4',
      videoClips: [{ filePath: 'v1.mp4', type: 'video', trimStart: 0, duration: 3, speed: 1, disabled: false }],
      audioClips: []
    }, tmpAss);
    const assFilter = assCmd[assCmd.indexOf('-filter_complex') + 1];
    assert(assFilter.includes('ass='), 'FFmpeg phai dung bo loc ass= khi xuat phu de Karaoke .ass');
  } finally {
    try { fs.unlinkSync(tmpAss); } catch (_) {}
  }

  // 14B. Reusable JSON Templates
  assert(AiAuto.BUILTIN_JSON_TEMPLATES.length >= 6, 'Phai co it nhat 6 mau JSON san dung');
  const tplClip = AiAuto.instantiateTemplateClip(AiAuto.BUILTIN_JSON_TEMPLATES[2], 2.0, 'T1');
  assert.strictEqual(tplClip.karaoke, true);
  const exportedTpl = AiAuto.exportClipAsJsonTemplate(tplClip, 'Mau cua toi');
  assert.strictEqual(AiAuto.validateJsonTemplate(exportedTpl), true);

  // 14C. Gemini Preview / Diff Branch
  const diff = AiAuto.computeTimelineDiff([{ id: '1', start: 0 }, { id: '2', start: 2 }], [{ id: '1', start: 0.5 }, { id: '3', start: 4 }]);
  assert.strictEqual(diff.added, 1);
  assert.strictEqual(diff.removed, 1);
  assert.strictEqual(diff.modified, 1);
  assert.strictEqual(diff.changed, true);

  // 14D. Macro Recorder for Gemini
  const mRec = AiAuto.createMacroRecorder();
  mRec.start();
  mRec.record('cut', { at: 1.5 });
  mRec.record('add_text', { text: 'Hook' });
  const macroOut = mRec.stop('PhongCach1');
  assert.strictEqual(macroOut.stepCount, 2);
  assert.strictEqual(macroOut.format, 'framelab-macro-v1');

  // 14E. Auto B-Roll & Auto Reframe
  const brolls = AiAuto.extractBrollPromptsFromCaptions([
    { text: 'Bi quyet quay video dien thoai cuc net', start: 0, duration: 3 },
    { text: 'Chinh mau dien anh trong nam giay', start: 5, duration: 3 }
  ], 3);
  assert.strictEqual(brolls.length, 2, 'Auto B-Roll phai trich duoc 2 diem chen');
  const mockW = 64, mockH = 64;
  const skinBuf = new Uint8ClampedArray(mockW * mockH * 4);
  for (let y = 10; y < 30; y++) {
    for (let x = 44; x < 58; x++) {
      const idx = (y * mockW + x) * 4;
      skinBuf[idx] = 220; skinBuf[idx + 1] = 165; skinBuf[idx + 2] = 135; skinBuf[idx + 3] = 255;
    }
  }
  const subj = AiAuto.detectSubjectCenterFromImageData({ data: skinBuf }, mockW, mockH);
  assert(subj.cxNorm > 0.65, `Auto Reframe phai phat hien chu the lech phai (ra ${subj.cxNorm})`);
  const shiftX = AiAuto.computeAutoReframePosX(subj.cxNorm, 960, 540);
  assert(shiftX < -100, `Dich khung hinh phai keo sang trai de dua chu the vao giua (ra ${shiftX})`);

  // 14F. Export Metadata & Vision Feedback
  const meta = AiAuto.buildLocalExportMetadata('Video Test', [{ text: 'Cach dung video sieu nhanh', start: 0, duration: 3 }], [{ time: 12, label: 'Chinh mau' }], []);
  assert(meta.title.length > 0 && meta.hashtags.includes('#') && meta.chaptersText.includes('00:12 Chinh mau'));
  const vf = AiAuto.analyzePreviewLayoutForVision(540, 960, [{ clipId: 't1', cx: 520, cy: 920, w: 200, h: 60 }], [{ id: 't1', type: 'text', start: 0, duration: 3 }], 1);
  assert(vf.warnings.includes('NO_VISUAL_AT_PLAYHEAD') && vf.warnings.includes('TEXT_OUTSIDE_SAFE_ZONE:t1'));

  // 14G. UI, Bridge & IPC wiring Stage 5
  ['btnAutoReframe', 'btnAutoBroll', 'btnMacroRec', 'geminiDiffBar', 'btnDiffAccept', 'btnDiffReject', 'btnGenExportMeta', 'btnAddBatchQueue', 'btnRunBatchQueue'].forEach((id) => {
    assert(html.includes(`id="${id}"`), `index.html thieu id=${id}`);
  });
  assert(html.includes('js/ai-automation-engine.js'), 'index.html phai nap ai-automation-engine.js');
  assert(mainJs.includes('templates:save') && mainJs.includes('macros:save') && mainJs.includes('batch:run') && mainJs.includes('bridge:save-vision-feedback'), 'main.js phai co du IPC Chang 5');
  assert(preloadJs.includes('saveJsonTemplate') && preloadJs.includes('saveMacro') && preloadJs.includes('runBatchQueue') && preloadJs.includes('bridgeSaveVisionFeedback'), 'preload.js phai noi du IPC Chang 5');
  console.log('  OK Chang 5 (14A-14G): Karaoke ASS + JSON Templates + Diff Branch + Batch Queue + Vision Feedback + Macro + B-Roll + Auto Reframe + Export Meta');

  console.log('--- 15. Kiem thu chi tiet Chang 6 (.gitignore, Updater cuc bo & GitHub Releases, dong goi .exe) ---');
  const updater = require('../electron/updater-service');
  const gitignorePath = path.join(rootDir, '.gitignore');
  assert(fs.existsSync(gitignorePath), 'Phai co tep .gitignore bao mat');
  const giText = fs.readFileSync(gitignorePath, 'utf8');
  ['node_modules/', 'dist/', '.env', 'capcap-config.json', 'connect-bridge/'].forEach((rule) => {
    assert(giText.includes(rule), `.gitignore phai chan ${rule}`);
  });

  assert.strictEqual(updater.compareSemver('1.8.0', '1.7.1'), 1);
  assert.strictEqual(updater.compareSemver('1.7.1', '1.7.1'), 0);
  assert.strictEqual(updater.compareSemver('1.6.9', '1.7.1'), -1);
  const ymlParsed = updater.parseLatestYml('version: 1.8.0\npath: FrameLab-Setup-1.8.0.exe\n');
  assert.strictEqual(ymlParsed.version, '1.8.0');
  assert.strictEqual(ymlParsed.fileName, 'FrameLab-Setup-1.8.0.exe');

  const tmpUpd = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab_upd_'));
  try {
    fs.writeFileSync(path.join(tmpUpd, 'latest.yml'), 'version: 1.8.0\npath: FrameLab-Setup-1.8.0.exe\n', 'utf8');
    fs.writeFileSync(path.join(tmpUpd, 'FrameLab-Setup-1.8.0.exe'), 'dummy', 'utf8');
    const updRes = await updater.checkForUpdates({ currentVersion: '1.7.1', localUpdatesDir: tmpUpd });
    assert.strictEqual(updRes.ok, true);
    assert.strictEqual(updRes.hasUpdate, true, 'Phai phat hien ban cap nhat cuc bo 1.8.0');
    assert.strictEqual(updRes.source, 'local');
    assert(updRes.installerPath.endsWith('FrameLab-Setup-1.8.0.exe'));
  } finally {
    try { fs.rmSync(tmpUpd, { recursive: true, force: true }); } catch (_) {}
  }

  const pkg6 = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert(pkg6.build && Array.isArray(pkg6.build.publish) && pkg6.build.publish[0].provider === 'github', 'package.json phai co cau hinh publish GitHub Releases');
  assert(html.includes('id="btnCheckUpdate"') && mainJs.includes('app:check-updates') && preloadJs.includes('checkForUpdates'), 'UI va IPC cap nhat phai duoc noi day du');
  console.log('  OK Chang 6 (15A-15D): .gitignore + Local/GitHub Auto-Updater + package.json GitHub Releases');
  await require('./tools-unit')();
  await require('./ext-unit')();
  await require('./scene-unit')();
  await require('./home-unit')();
  await require('./nhac-unit')();
  await require('./du-an-unit')();
  await require('./anh-unit')();
  await require('./lop-unit')();
  await require('./gen-unit')();
  await require('./dung-unit')();
  await require('./ram-unit')();
  await require('./mimvox-unit')();
  await require('./slide-unit')();
  await require('./voice-unit')();
  await require('./skill-unit')();
  await require('./loi-unit')();
  await require('./ai-unit')();
  await require('./regression')({ rootDir, ffmpegEngine, aiService, aiRouter, updater });
  console.log('=== TAT CA KIEM THU FRAMELAB DAT 100% ===');
})().catch((err) => {
  console.error('LOI KIEM THU:', err);
  process.exit(1);
});
