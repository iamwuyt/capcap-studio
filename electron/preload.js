const { contextBridge, ipcRenderer: ipc, webUtils } = require('electron');
// Bỏ phần "Error invoking remote method" để giao diện chỉ hiện đúng câu lỗi
const ipcRenderer = {
  invoke: (...a) => ipc.invoke(...a).catch((e) => { throw new Error(String((e && e.message) || e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')); }),
  send: (...a) => ipc.send(...a),
  on: (...a) => ipc.on(...a),
  removeListener: (...a) => ipc.removeListener(...a)
};

contextBridge.exposeInMainWorld('framelabAPI', {
  // Window controls
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:maximize-toggle'),
  closeWindow: () => ipcRenderer.send('window:close'),
  onFlush: (cb) => ipcRenderer.on('app:flush', () => Promise.resolve().then(cb).catch(() => {}).then(() => ipcRenderer.send('app:flushed'))),

  // Config & Project
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (partial) => ipcRenderer.invoke('config:save', partial),
  openMediaDialog: () => ipcRenderer.invoke('dialog:open-media'),
  listScreenSources: () => ipcRenderer.invoke('screen:list-sources'),
  importLibraryAsset: (relPath) => ipcRenderer.invoke('library:import', relPath),
  searchFreeAudio: (params) => ipcRenderer.invoke('audio:search-free', params),
  downloadFreeAudio: (item) => ipcRenderer.invoke('audio:download-free', item),

  searchOnline: (params) => ipcRenderer.invoke('online:search', params),
  downloadOnline: (item) => ipcRenderer.invoke('online:download', item),
  onlineCovers: (q) => ipcRenderer.invoke('online:covers', q),
  openSourcePage: (url) => ipcRenderer.invoke('online:open-page', url),
  getKhoAsset: (relPath) => ipcRenderer.invoke('kho:get', relPath),
  localMotion: {
    list: () => ipcRenderer.invoke('mau:list'),
    add: () => ipcRenderer.invoke('mau:import'),
    remove: (id) => ipcRenderer.invoke('mau:remove', id),
    cancel: () => ipcRenderer.invoke('mau:cancel'),
    onProgress: (cb) => ipcRenderer.on('mau:progress', (_e, d) => cb(d))
  },
  privateKho: {
    cached: () => ipcRenderer.invoke('rieng:cached'),
    refresh: () => ipcRenderer.invoke('rieng:refresh'),
    font: (face) => ipcRenderer.invoke('rieng:font', face),
    motion: (id) => ipcRenderer.invoke('rieng:motion', id),
    pic: (id) => ipcRenderer.invoke('rieng:pic', id),
    onProgress: (cb) => ipcRenderer.on('rieng:progress', (_e, d) => cb(d))
  },
  music: {
    cached: () => ipcRenderer.invoke('nhac:cached'),
    list: () => ipcRenderer.invoke('nhac:list'),
    upload: (what) => ipcRenderer.invoke('nhac:upload', String(what || '')),
    left: () => ipcRenderer.invoke('nhac:left'),
    stop: () => ipcRenderer.invoke('nhac:stop'),
    get: (rel) => ipcRenderer.invoke('nhac:get', rel),
    onProgress: (cb) => ipcRenderer.on('nhac:progress', (_e, d) => cb(d))
  },
  listFonts: () => ipcRenderer.invoke('fonts:list'),
  importFonts: (taken, file) => ipcRenderer.invoke('fonts:import', taken, file),
  removeFont: (face) => ipcRenderer.invoke('fonts:remove', face),

  // Tab Công cụ
  pics: {
    get: (name) => ipcRenderer.invoke('anh:get', name),
    set: (name, value) => ipcRenderer.invoke('anh:set', name, value),
    pickDir: (was) => ipcRenderer.invoke('anh:pick-dir', was),
    listDir: (dir) => ipcRenderer.invoke('anh:list-dir', dir)
  },
  tools: {
    framesOpen: (p) => ipcRenderer.invoke('mt:frames-open', p),
    framesNext: (id) => ipcRenderer.invoke('mt:frames-next', id),
    close: (id) => ipcRenderer.invoke('mt:close', id),
    sinkOpen: (p) => ipcRenderer.invoke('mt:sink-open', p),
    sinkFrame: (id, bytes) => ipcRenderer.invoke('mt:sink-frame', id, bytes),
    drop: (file) => ipcRenderer.invoke('mt:drop', file),
    sinkEnd: (id) => ipcRenderer.invoke('mt:sink-end', id),
    pcm: (p) => ipcRenderer.invoke('mt:pcm', p),
    run: (p) => ipcRenderer.invoke('mt:run', p),
    cancel: (token) => ipcRenderer.invoke('mt:cancel', token),
    model: (name) => ipcRenderer.invoke('mt:model', name),
    save: (p) => ipcRenderer.invoke('mt:save', p),
    pick: (kind) => ipcRenderer.invoke('mt:pick', kind),
    keep: (p) => ipcRenderer.invoke('mt:keep', p),
    resolve: (p) => ipcRenderer.invoke('mt:resolve', p),
    onProgress: (cb) => ipcRenderer.on('mt:progress', (_e, d) => cb(d))
  },

  // Mở rộng
  ext: {
    status: () => ipcRenderer.invoke('ext:status'),
    install: (id) => ipcRenderer.invoke('ext:install', id),
    model: (name) => ipcRenderer.invoke('ext:model', name),
    remove: (id, model) => ipcRenderer.invoke('ext:remove', id, model),
    cancel: (id) => ipcRenderer.invoke('ext:cancel', id),
    video: (p) => ipcRenderer.invoke('ext:video', p),
    upscale: (p) => ipcRenderer.invoke('ext:upscale', p),
    manim: (p) => ipcRenderer.invoke('ext:manim', p),
    align: (p) => ipcRenderer.invoke('ext:align', p),
    mimvoxOpen: () => ipcRenderer.invoke('mimvox:open'),
    mimvoxVoices: () => ipcRenderer.invoke('mimvox:voices'),
    mimvoxAdd: (p) => ipcRenderer.invoke('mimvox:add', p),
    mimvoxSpeak: (p) => ipcRenderer.invoke('mimvox:speak', p),
    onProgress: (cb) => ipcRenderer.on('ext:progress', (_e, d) => cb(d))
  },

  // Nền tảng tạo ảnh, video và máy chủ MCP
  gen: {
    run: (p) => ipcRenderer.invoke('gen:run', p),
    cancel: (token) => ipcRenderer.invoke('gen:cancel', token),
    test: (id, key) => ipcRenderer.invoke('gen:test', id, key),
    voices: (id) => ipcRenderer.invoke('gen:voices', id),
    params: (id, model) => ipcRenderer.invoke('gen:params', id, model),
    recipe: (text) => ipcRenderer.invoke('gen:recipe', text),
    look: (url) => ipcRenderer.invoke('gen:look', url),
    lips: (p) => ipcRenderer.invoke('gen:lips', p)
  },
  mcp: {
    list: () => ipcRenderer.invoke('mcp:list'),
    add: (text, key) => ipcRenderer.invoke('mcp:add', text, key),
    remove: (id) => ipcRenderer.invoke('mcp:remove', id),
    connect: (id) => ipcRenderer.invoke('mcp:connect', id),
    close: (id) => ipcRenderer.invoke('mcp:close', id),
    call: (id, tool, args) => ipcRenderer.invoke('mcp:call', id, tool, args),
    prep: (id) => ipcRenderer.invoke('mcp:prep', id),
    uv: () => ipcRenderer.invoke('mcp:uv')
  },

  // Xưởng cảnh
  lottie: { open: () => ipcRenderer.invoke('lottie:open'), save: (p) => ipcRenderer.invoke('lottie:save', p) },
  khoMau: {
    scene: (id) => ipcRenderer.invoke('kho-mau:scene', id),
    style: (id) => ipcRenderer.invoke('kho-mau:style', id),
    prompts: () => ipcRenderer.invoke('kho-mau:prompts'),
    poster: (id, url) => ipcRenderer.invoke('kho-mau:poster', id, url)
  },
  scene: {
    open: (p) => ipcRenderer.invoke('canh:open', p),
    tsx: (p) => ipcRenderer.invoke('canh:tsx', p),
    look: (p) => ipcRenderer.invoke('canh:look', p),
    bake: (p) => ipcRenderer.invoke('canh:bake', p),
    cancel: () => ipcRenderer.invoke('canh:cancel')
  },
  web: { shoot: (p) => ipcRenderer.invoke('web:shoot', p), cancel: () => ipcRenderer.invoke('web:cancel') },
  publishSkill: (data) => ipcRenderer.invoke('skill:publish', data),
  slide: { open: (file) => ipcRenderer.invoke('slide:open', file), save: (p) => ipcRenderer.invoke('slide:save', p), cancel: () => ipcRenderer.invoke('slide:cancel') },

  // Phòng làm việc của AI, xem nghe tư liệu, kho hiểu biết
  lab: {
    ...Object.fromEntries(['list', 'read', 'write', 'remove', 'js', 'ffmpeg', 'take', 'cancel', 'open'].map((k) => [k, (p) => ipcRenderer.invoke(`lab:${k}`, p)])),
    shots: (p) => ipcRenderer.invoke('look:shots', p),
    listen: (p) => ipcRenderer.invoke('look:listen', p),
    lastFrame: (file) => ipcRenderer.invoke('look:last', file),
    draft: (job) => ipcRenderer.invoke('draft:render', job),
    watch: (p) => ipcRenderer.invoke('ai:watch-video', p),
    onProgress: (cb) => ipcRenderer.on('lab:progress', (_e, d) => cb(d))
  },
  know: {
    load: (name) => ipcRenderer.invoke('know:load', name),
    save: (name, list) => ipcRenderer.invoke('know:save', name, list),
    pic: (file) => ipcRenderer.invoke('know:pic', file),
    drop: (files) => ipcRenderer.invoke('know:drop', files),
    skill: (link) => ipcRenderer.invoke('know:skill', link)
  },
  agents: { status: () => ipcRenderer.invoke('agents:status'), connect: () => ipcRenderer.invoke('agents:connect') },

  // Ghi màn hình
  recShowBar: () => ipcRenderer.invoke('rec:show-bar'),
  recHideBar: (restore) => ipcRenderer.invoke('rec:hide-bar', restore),
  recPushState: (s) => ipcRenderer.send('rec:state-push', s),
  recKeepAwake: () => ipcRenderer.invoke('rec:keep-awake'),
  recPickRegion: () => ipcRenderer.invoke('rec:pick-region'),
  recFileOpen: () => ipcRenderer.invoke('rec:file-open'),
  recFileAppend: (id, bytes) => ipcRenderer.invoke('rec:file-append', id, bytes),
  recFileClose: (id, filename) => ipcRenderer.invoke('rec:file-close', id, filename),
  onRecControl: (cb) => ipcRenderer.on('rec:control', (_e, msg) => cb(msg)),
  getPathForFile: (file) => {
    try { return webUtils && webUtils.getPathForFile ? webUtils.getPathForFile(file) : ((file && file.path) || ''); }
    catch (_) { return (file && file.path) || ''; }
  },
  pickFfmpegPath: () => ipcRenderer.invoke('dialog:pick-ffmpeg'),
  connectClaude: () => ipcRenderer.invoke('bridge:connect-claude'),
  motionBegin: (payload) => ipcRenderer.invoke('motion:begin', payload),
  motionFrame: (id, bytes, repeat) => ipcRenderer.invoke('motion:frame', id, bytes, repeat),
  motionEnd: (id, abort) => ipcRenderer.invoke('motion:end', id, abort),
  exportTarget: (payload) => ipcRenderer.invoke('export:target', payload),
  playExported: () => ipcRenderer.invoke('export:play-last'),
  saveProject: (projectData, targetPath) => ipcRenderer.invoke('project:save', projectData, targetPath),
  openProject: () => ipcRenderer.invoke('project:open'),
  kit: {
    pack: (data) => ipcRenderer.invoke('kit:pack', data),
    relink: (data, filePath, ask) => ipcRenderer.invoke('kit:relink', data, filePath, Boolean(ask)),
    versions: (filePath) => ipcRenderer.invoke('kit:versions', filePath),
    restore: (filePath, id) => ipcRenderer.invoke('kit:restore', filePath, id),
    cancel: () => ipcRenderer.invoke('kit:cancel'),
    onProgress: (cb) => ipcRenderer.on('kit:progress', (_e, d) => cb(d))
  },
  openInExplorer: (targetPath) => ipcRenderer.invoke('shell:open-path', targetPath),
  saveMediaBuffer: (payload) => ipcRenderer.invoke('media:save-buffer', payload),
  listRecentProjects: () => ipcRenderer.invoke('project:list-recent'),
  openProjectByPath: (filePath) => ipcRenderer.invoke('project:open-path', filePath),
  deleteProject: (dirPath) => ipcRenderer.invoke('project:delete', dirPath),
  trashProject: (dirPath) => ipcRenderer.invoke('project:trash', dirPath),
  listTrashProjects: () => ipcRenderer.invoke('project:list-trash'),
  restoreProject: (dirPath) => ipcRenderer.invoke('project:restore', dirPath),
  emptyTrash: () => ipcRenderer.invoke('project:empty-trash'),
  pickFolder: (defaultPath) => ipcRenderer.invoke('dialog:pick-folder', defaultPath),
  getCacheInfo: () => ipcRenderer.invoke('app:get-cache-info'),
  clearCache: (target) => ipcRenderer.invoke('app:clear-cache', target),

  // FFmpeg Engine
  checkFfmpeg: () => ipcRenderer.invoke('ffmpeg:check'),
  benchmarkGpu: () => ipcRenderer.invoke('ffmpeg:benchmark-gpu'),
  generateProxy: (payload) => ipcRenderer.invoke('ffmpeg:generate-proxy', payload),
  audioFx: (req) => ipcRenderer.invoke('audio:fx', req),
  videoFx: {
    bake: (key, req) => ipcRenderer.invoke('video:fx', { key, req }),
    cancel: (filePath) => ipcRenderer.invoke('video:fx-cancel', filePath),
    onProgress: (cb) => ipcRenderer.on('video:fx-progress', (_e, d) => cb(d))
  },
  stab: {
    analyze: (req) => ipcRenderer.invoke('stab:analyze', req),
    cancel: (filePath) => ipcRenderer.invoke('stab:cancel', filePath),
    onProgress: (cb) => ipcRenderer.on('stab:progress', (_e, d) => cb(d))
  },
  detectScenes: (payload) => ipcRenderer.invoke('ffmpeg:detect-scenes', payload),
  probeMedia: (filePath) => ipcRenderer.invoke('ffmpeg:probe', filePath),
  camSync: (files) => ipcRenderer.invoke('cam:sync', files),
  extractAudio: (payload) => ipcRenderer.invoke('ffmpeg:extract-audio', payload),
  joinScene: (job, i, n) => ipcRenderer.invoke('ffmpeg:join-scene', job, i, n),
  exportTimeline: (job) => ipcRenderer.invoke('ffmpeg:export', job),
  cancelExport: () => ipcRenderer.invoke('ffmpeg:cancel-export'),
  onExportProgress: (cb) => ipcRenderer.on('ffmpeg:export-progress', (_e, data) => cb(data)),

  // Shared Assets Library (D:\FrameLab\Kho-chung)
  listSharedAssets: () => ipcRenderer.invoke('shared-assets:list'),
  saveToSharedAssets: (payload) => ipcRenderer.invoke('shared-assets:save', payload),
  removeSharedAsset: (filePath) => ipcRenderer.invoke('shared-assets:remove', filePath),
  openSharedAssetsDir: () => ipcRenderer.invoke('shared-assets:open-dir'),

  // AI Services (Gemini & Groq)
  testGemini: (apiKey) => ipcRenderer.invoke('ai:test-gemini', apiKey),
  testClaude: (apiKey) => ipcRenderer.invoke('ai:test-claude', apiKey),
  testGroq: (apiKey) => ipcRenderer.invoke('ai:test-groq', apiKey),
  generateText: (payload) => ipcRenderer.invoke('ai:generate-text', payload),
  transcribeAudio: (payload) => ipcRenderer.invoke('ai:transcribe-audio', payload),
  analyzeFrame: (payload) => ipcRenderer.invoke('ai:analyze-frame', payload),
  generateImage: (payload) => ipcRenderer.invoke('ai:generate-image', payload),
  generateMusic: (payload) => ipcRenderer.invoke('ai:generate-music', payload),
  textToSpeech: (payload) => ipcRenderer.invoke('ai:text-to-speech', payload),
  finishSpeech: (p) => ipcRenderer.invoke('tts:finish', p),
  freeTextToSpeech: (payload) => ipcRenderer.invoke('tts:free-speak', payload),
  openLutDialog: () => ipcRenderer.invoke('dialog:open-lut'),
  readLut: (filePath) => ipcRenderer.invoke('lut:read', filePath),
  saveCoverPng: (payload) => ipcRenderer.invoke('cover:save-png', payload),

  // Gemini Task Folder Bridge (Live Co-Editing)
  bridgeStart: () => ipcRenderer.invoke('bridge:start'),
  bridgeStop: () => ipcRenderer.invoke('bridge:stop'),
  bridgePublishState: (stateObj) => ipcRenderer.invoke('bridge:publish-state', stateObj),
  agentCommands: () => ipcRenderer.invoke('bridge:commands'),
  bridgePublishAssets: (files) => ipcRenderer.invoke('bridge:publish-assets', files),
  bridgeWriteResult: (cmdId, resultObj) => ipcRenderer.invoke('bridge:write-result', { cmdId, resultObj }),
  bridgeSaveSnapshot: (payload) => ipcRenderer.invoke('bridge:save-snapshot', payload),
  bridgeSaveVisionFeedback: (payload) => ipcRenderer.invoke('bridge:save-vision-feedback', payload),
  bridgeProbeFile: (filePath) => ipcRenderer.invoke('bridge:probe-file', filePath),
  onBridgeCommand: (cb) => ipcRenderer.on('bridge:command', (_e, data) => cb(data)),

  // Chặng 5: JSON Templates, Macros & Batch Render Queue
  listJsonTemplates: () => ipcRenderer.invoke('templates:list'),
  saveJsonTemplate: (tplObj) => ipcRenderer.invoke('templates:save', tplObj),
  saveMacro: (macroObj) => ipcRenderer.invoke('macros:save', macroObj),
  enqueueBatchJob: (job) => ipcRenderer.invoke('batch:enqueue', job),
  runBatchQueue: () => ipcRenderer.invoke('batch:run'),
  batch: { list: () => ipcRenderer.invoke('batch:list'), remove: (id) => ipcRenderer.invoke('batch:remove', id), stop: () => ipcRenderer.invoke('batch:stop'), onChange: (cb) => ipcRenderer.on('batch:change', (_e, d) => cb(d)) },

  // Chặng 6: Local & GitHub Releases Auto-Updater
  checkForUpdates: () => ipcRenderer.invoke('app:check-updates'),
  downloadUpdate: () => ipcRenderer.invoke('app:download-update'),
  installUpdate: () => ipcRenderer.invoke('app:install-update'),
  onUpdateProgress: (cb) => ipcRenderer.on('app:update-progress', (_e, pct) => cb(pct)),
  openUpdateTarget: (target) => ipcRenderer.invoke('app:open-update', target)
});
