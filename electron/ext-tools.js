// Công cụ mã nguồn mở tải về khi cần: yt-dlp, Whisper, Real-ESRGAN, Manim, WhisperX.
// Mỗi tệp ghim phiên bản và mã kiểm; tải dở thì lần sau tải tiếp; không gọi gì khi người dùng chưa bấm.
const { spawn, execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const color709 = require('./color709');
const mimvox = require('./mimvox');
const path = require('path');
const zlib = require('zlib');
const { Readable } = require('stream');

const MB = 1024 * 1024;
const WIN = process.platform === 'win32';
const GH = 'https://github.com/';
const HF = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/';
const STOPPED = 'Đã dừng';

const UV = { win32: { url: `${GH}astral-sh/uv/releases/download/0.14.0/uv-x86_64-pc-windows-msvc.zip`, size: 15809813, sha256: '4599e5fcab7f4eb1c1524c2ead0a95f825971b5d32015cdc22477193b4b7e27f', unzip: true } };
const TOOLS = {
  ytdlp: { version: '2026.12.12', bin: WIN ? 'yt-dlp.exe' : 'yt-dlp_linux', files: { win32: [{ url: `${GH}yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp.exe`, size: 23676803, sha256: '4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6' }], linux: [{ url: `${GH}yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_linux`, size: 41443808 }] } },
  whisper: {
    version: '1.8.4', bin: WIN ? 'whisper-cli.exe' : 'whisper-cli',
    files: { win32: [{ url: `${GH}ggml-org/whisper.cpp/releases/download/v1.8.4/whisper-blas-bin-x64.zip`, size: 16645654, sha256: 'd85e60bdba2dcb35cf42fd07c0cd1481ef6ca631f81872c1f2204ea8cdb7d001', unzip: true, keep: /(whisper-cli\.exe|ggml[\w-]*\.dll|whisper\.dll|libopenblas\.dll)$/i }], linux: [] },
    models: {
      tiny: { mb: 75, sha1: 'bd577a113a864445d4c299885e0cb97d4ba92b5f' },
      base: { mb: 142, sha1: '465707469ff3a37a2b9b8d8f89f2f99de7299dac' },
      small: { mb: 466, sha1: '55356645c2b361a969dfd0ef2c5a50d530afd8d5' },
      'large-v3-turbo-q5_0': { mb: 547, sha1: 'e050f7970618a659205450ad97eb95a18d69c9ee' },
      medium: { mb: 1536, sha1: 'fd9727b6e1217c2f614f9b698455c4ffd82463b4' }
    }
  },
  esrgan: { version: '0.2.5.0', bin: WIN ? 'realesrgan-ncnn-vulkan.exe' : 'realesrgan-ncnn-vulkan', files: { win32: [{ url: `${GH}xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-windows.zip`, size: 45474481, sha256: 'abc02804e17982a3be33675e4d471e91ea374e65b70167abc09e31acb412802d', unzip: true, keep: /(^|\/)(realesrgan-ncnn-vulkan\.exe|vcomp140\.dll|models\/[\w-]+\.(bin|param))$/i }], linux: [{ url: `${GH}xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-ubuntu.zip`, size: 46931474, sha256: 'e5aa6eb131234b87c0c51f82b89390f5e3e642b7b70f2b9bbe95b6a285a40c96', unzip: true, keep: /(^|\/)(realesrgan-ncnn-vulkan|models\/[\w-]+\.(bin|param))$/i }] } },
  manim: { version: '0.22.1', python: 'manim.txt', bin: WIN ? 'env/Scripts/python.exe' : 'env/bin/python', files: { win32: [UV.win32], linux: [] }, mb: 145, disk: 404, diskMb: 900 },
  edge: { version: '7.4.3', python: 'edge.txt', bin: WIN ? 'env/Scripts/python.exe' : 'env/bin/python', files: { win32: [UV.win32], linux: [] }, mb: 50, disk: 190, diskMb: 400 },
  remotion: { version: '4.0.553', kit: true, bin: 'remotion.js', files: { win32: [], linux: [] }, mb: 3, disk: 3, diskMb: 30 },
  // Trình cài chính thức, vào thư mục riêng của người dùng nên không cần quyền quản trị
  mimvox: { version: '0.14.1', setup: true, bin: 'mimvox.exe', files: { win32: [{ url: `${GH}tarpetos/mimvox/releases/download/v0.14.1/mimvox_0.14.1_x64-setup.exe`, size: 52737589, sha256: 'fd481654969c1d59ea76b2ce93ee4a1e8ddaf7523de849e089d01f221f23375a' }] }, disk: 13000, diskMb: 500 },
  whisperx: { version: '3.8.6', python: 'whisperx.txt', bin: WIN ? 'env/Scripts/python.exe' : 'env/bin/python', files: { win32: [UV.win32], linux: [] }, mb: 495, disk: 1990, diskMb: 3500 }
};

let deps = { root: '', ffmpeg: () => '', fetch: (...a) => fetch(...a), node: '' };
const setup = (d) => { deps = { ...deps, ...d }; mimvox.setup({ root: deps.root, ffmpeg: () => deps.ffmpeg() }); };
const dirOf = (id) => path.join(deps.root, id);
const known = (id) => { const t = TOOLS[id]; if (!t) throw new Error('Không có công cụ này'); return t; };
const binOf = (id) => path.join(dirOf(id), known(id).bin);
const has = (f) => { try { return fs.statSync(f).size > 0; } catch (_) { return false; } };
const readMark = (id) => { try { return JSON.parse(fs.readFileSync(path.join(dirOf(id), 'cai.json'), 'utf8')); } catch (_) { return null; } };
const isReady = (id) => { if (TOOLS[id] && TOOLS[id].setup) return Boolean(mimvox.home()); const m = readMark(id); return Boolean(m && m.version === known(id).version && has(binOf(id))); };
const need = (id, name) => { if (!isReady(id)) throw new Error(`Cần tải ${name} trước`); return binOf(id); };
const modelFile = (m) => path.join(dirOf('whisper'), 'models', `ggml-${m}.bin`);

function folderSize(dir) {
  let n = 0;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return 0; }
  for (const e of list) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) n += folderSize(f);
    else if (e.isFile()) { try { n += fs.statSync(f).size; } catch (_) { /* vừa bị xóa */ } }
  }
  return n;
}
const jobs = new Map(); // id -> { ctrl, proc, note, value }
function status() {
  const out = {};
  for (const id of Object.keys(TOOLS)) {
    const j = jobs.get(id);
    const m = readMark(id);
    const ready = isReady(id);
    out[id] = { ready, busy: Boolean(j), note: j ? j.note : '', value: j ? j.value : null, version: TOOLS[id].version, disk: TOOLS[id].disk || 0, old: Boolean(m && !ready), mb: ready && m ? Math.round((m.bytes || 0) / MB) : (TOOLS[id].mb || Math.round(TOOLS[id].files.win32.reduce((s, f) => s + f.size, 0) / MB)) };
    if (id === 'mimvox') Object.assign(out[id], mimvox.status());
    if (id === 'whisper') out[id].models = Object.fromEntries(Object.entries(TOOLS.whisper.models).map(([k, v]) => [k, { mb: v.mb, ready: has(modelFile(k)) }]));
  }
  return out;
}

// ===== Tải tệp =====
const explain = (err) => {
  const s = `${err && err.code || ''} ${err && err.cause && err.cause.code || ''} ${err && err.message || ''}`;
  if (/AbortError|aborted|Đã dừng/i.test(s) || (err && err.name === 'AbortError')) return STOPPED;
  if (/ENOSPC/.test(s)) return 'Ổ đĩa đã đầy';
  if (/EACCES|EPERM|EBUSY/.test(s)) return 'Không ghi được tệp, có thể phần mềm diệt virus đang chặn';
  if (/ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT|ENETUNREACH|fetch failed|ERR_INTERNET|ERR_NAME|ERR_CONNECTION|ERR_NETWORK|ERR_TIMED_OUT|terminated|UND_ERR/i.test(s)) return 'Không kết nối được mạng, kiểm tra mạng rồi thử lại';
  return err.message;
};
const hashOf = (file, algo) => new Promise((resolve, reject) => {
  const h = crypto.createHash(algo);
  fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
});
async function roomFor(dir, bytes) {
  const s = await fs.promises.statfs(dir).catch(() => null);
  if (s && s.bavail * s.bsize < bytes) throw new Error(`Ổ đĩa còn ${Math.floor((s.bavail * s.bsize) / MB)} MB, cần ${Math.ceil(bytes / MB)} MB`);
}
async function download(file, target, { signal, onBytes = () => {} } = {}) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const part = `${target}.tai`;
  for (let turn = 0; ; turn++) {
    let at = 0;
    try { at = fs.statSync(part).size; } catch (_) { /* chưa tải */ }
    if (file.size && at > file.size) { fs.rmSync(part, { force: true }); at = 0; }
    try {
      if (!file.size || at < file.size) {
        const res = await deps.fetch(file.url, { signal, redirect: 'follow', headers: { 'User-Agent': 'FrameLab-Studio', ...(at ? { Range: `bytes=${at}-` } : {}) } });
        if (res.status === 416) { fs.rmSync(part, { force: true }); throw Object.assign(new Error('Tải lại từ đầu'), { again: true }); }
        if (!res.ok) throw Object.assign(new Error(res.status === 404 ? 'Tệp không còn trên máy chủ' : `Máy chủ trả lỗi ${res.status}`), { again: res.status >= 500 || res.status === 429 });
        if (at && res.status !== 206) { at = 0; }
        if (!at) await roomFor(path.dirname(target), (Number(res.headers.get('content-length')) || file.size || 0) * 1.1);
        const out = fs.createWriteStream(part, { flags: at ? 'a' : 'w' });
        const failed = new Promise((_, reject) => out.on('error', reject));
        failed.catch(() => {});
        try {
          for await (const c of Readable.fromWeb(res.body)) {
            if (signal && signal.aborted) throw new Error(STOPPED);
            at += c.length;
            if (!out.write(c)) await Promise.race([new Promise((r) => out.once('drain', r)), failed]);
            onBytes(at);
          }
        } finally { await Promise.race([new Promise((r) => out.end(r)), failed.catch(() => {})]); }
        if (file.size && at < file.size) throw Object.assign(new Error('Mạng ngắt giữa chừng'), { again: true });
      }
      const algo = file.sha256 ? 'sha256' : (file.sha1 ? 'sha1' : '');
      if (algo && await hashOf(part, algo) !== file[algo]) { fs.rmSync(part, { force: true }); throw Object.assign(new Error('Tệp tải về bị hỏng, thử lại'), { again: true }); }
      fs.rmSync(target, { force: true });
      fs.renameSync(part, target);
      return target;
    } catch (err) {
      const msg = explain(err);
      if (msg === STOPPED || (signal && signal.aborted)) throw new Error(STOPPED);
      if (turn >= 2 || !(err.again || /mạng/.test(msg))) throw new Error(msg);
      await new Promise((r) => setTimeout(r, 800 * (turn + 1)));
    }
  }
}

// ===== Giải nén zip, bỏ thư mục bọc ngoài và chặn đường dẫn thoát ra ngoài =====
function unzip(zipFile, dir, keep) {
  const b = fs.readFileSync(zipFile);
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Tệp nén bị hỏng, thử lại');
  let p = b.readUInt32LE(e + 16);
  let n = 0;
  for (let i = b.readUInt16LE(e + 10); i > 0; i--) {
    const method = b.readUInt16LE(p + 10);
    const size = b.readUInt32LE(p + 20);
    const name = b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28)).replace(/\\/g, '/');
    const at = b.readUInt32LE(p + 42);
    p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    if (name.endsWith('/') || (keep && !keep.test(name))) continue;
    const clean = name.replace(/^Release\//, '');
    const out = path.resolve(dir, clean);
    if (!out.startsWith(path.resolve(dir) + path.sep)) throw new Error('Tệp nén không an toàn');
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    const raw = b.subarray(from, from + size);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, method === 8 ? zlib.inflateRawSync(raw) : raw, { mode: 0o755 });
    n++;
  }
  if (!n) throw new Error('Tệp nén không có nội dung cần dùng');
}

// ===== Chạy chương trình =====
const strip = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
function killTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  if (WIN) execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], () => {});
  else { try { process.kill(-proc.pid, 'SIGKILL'); } catch (_) { proc.kill('SIGKILL'); } }
}
function exec(bin, args, { job, onLine = () => {}, env = {}, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true, detached: !WIN, cwd, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', ...env } });
    if (job) job.proc = proc;
    let log = '';
    let out = '';
    const feed = (chunk, err) => {
      const s = strip(chunk.toString('utf8'));
      if (!err) out += s;
      log = (log + s).slice(-30000);
      s.split(/[\r\n]+/).forEach((l) => l.trim() && onLine(l.trim()));
    };
    proc.stdout.on('data', (d) => feed(d, false));
    proc.stderr.on('data', (d) => feed(d, true));
    proc.on('error', (err) => reject(new Error(err.code === 'ENOENT' ? 'Không thấy tệp chạy, hãy gỡ rồi tải lại' : (WIN && /EACCES|EPERM|UNKNOWN/.test(err.code || '') ? 'Windows đang chặn tệp chạy này' : err.message))));
    proc.on('close', (code) => {
      if (job && job.ctrl.signal.aborted) return reject(new Error(STOPPED));
      if (code === 0) return resolve({ out, log });
      // 0xC0000135: thiếu thư viện hệ thống
      if (code === 3221225781) return reject(new Error('Máy thiếu Visual C++ Redistributable 2015–2022, cài rồi thử lại'));
      reject(Object.assign(new Error(log.trim().split('\n').pop() || `Dừng với mã ${code}`), { log, code }));
    });
  });
}

// Mỗi công cụ một việc cùng lúc
async function withJob(id, onProgress, fn) {
  if (jobs.has(id)) throw new Error('Công cụ này đang chạy');
  const job = { ctrl: new AbortController(), proc: null, note: '', value: null };
  job.say = (note, value = null) => { job.note = note; job.value = value; onProgress({ id, note, value }); };
  jobs.set(id, job);
  try { return await fn(job); } catch (err) {
    throw job.ctrl.signal.aborted ? new Error(STOPPED) : Object.assign(new Error(err.said ? err.message : explain(err)), { log: err.log });
  } finally { jobs.delete(id); onProgress({ id, note: '', value: null, done: true }); }
}
function cancel(id) {
  const job = jobs.get(id);
  if (!job) return;
  job.ctrl.abort();
  killTree(job.proc);
}

const uvEnv = (dir) => ({ UV_PYTHON_INSTALL_DIR: path.join(dir, 'python'), UV_CACHE_DIR: path.join(dir, 'cache'), UV_TOOL_DIR: path.join(dir, 'tools'), UV_NO_CONFIG: '1', UV_NO_PROGRESS: '1', UV_LINK_MODE: 'copy', VIRTUAL_ENV: '', CONDA_PREFIX: '', PYTHONHOME: '', PYTHONPATH: '' });
const uvBin = (dir) => deps.uv || path.join(dir, WIN ? 'uv.exe' : 'uv');

const install = (id, onProgress = () => {}) => withJob(id, onProgress, async (job) => {
  const t = known(id);
  const files = t.files[process.platform];
  if (t.setup) return installApp(id, t, files, job);
  if (!files) throw new Error('Công cụ này chỉ chạy trên Windows');
  const dir = dirOf(id);
  fs.mkdirSync(dir, { recursive: true });
  fs.rmSync(path.join(dir, 'cai.json'), { force: true });
  const total = files.reduce((s, f) => s + f.size, 0) || 1;
  await roomFor(dir, t.diskMb ? t.diskMb * MB : total * 2.5);
  let done = 0;
  job.say('Đang tải', 0);
  for (const f of files) {
    const target = path.join(dir, path.basename(new URL(f.url).pathname));
    await download(f, target, { signal: job.ctrl.signal, onBytes: (n) => job.say('Đang tải', Math.min(1, (done + n) / total) * (t.python ? 0.1 : 1)) });
    done += f.size;
    if (f.unzip) { job.say('Đang giải nén'); unzip(target, dir, f.keep); fs.rmSync(target, { force: true }); }
    else fs.chmodSync(target, 0o755);
  }
  if (t.kit) await require('./remotion-kit').install(dir, (url, f) => download({ url }, f, { signal: job.ctrl.signal }), job.say);
  if (t.python) {
    const opts = { job, env: uvEnv(dir), cwd: dir };
    job.say('Đang tải Python');
    fs.rmSync(path.join(dir, 'env'), { recursive: true, force: true });
    await exec(uvBin(dir), ['venv', '--python', '3.12', '--managed-python', path.join(dir, 'env')], opts);
    job.say('Đang tải thư viện', 0.2);
    let got = 0;
    const lock = path.join(dir, t.python);
    fs.writeFileSync(lock, deps.lock ? deps.lock(t.python) : fs.readFileSync(path.join(__dirname, 'ext', t.python)));
    const count = (fs.readFileSync(lock, 'utf8').match(/^[\w.-]+==/gm) || []).length || 1;
    await exec(uvBin(dir), ['pip', 'install', '--python', path.join(dir, t.bin), '--require-hashes', '--only-binary', ':all:', '--no-binary', 'srt', '-r', lock], { ...opts, onLine: (l) => { if (/^(Downloading|Building|Downloaded|Prepared|Installed)/.test(l)) { got += 1; job.say('Đang tải thư viện', Math.min(0.97, 0.2 + (0.75 * got) / (count * 0.8))); } } });
    fs.rmSync(path.join(dir, 'cache'), { recursive: true, force: true });
  }
  if (!has(binOf(id))) throw new Error('Thiếu tệp chạy sau khi tải, có thể phần mềm diệt virus đã xóa');
  job.say('Đang kiểm tra');
  await check(id, job);
  fs.writeFileSync(path.join(dir, 'cai.json'), JSON.stringify({ version: t.version, bytes: folderSize(dir), at: Date.now() }));
  return { ok: true };
});
// Phần mềm có trình cài riêng: tải, kiểm mã, chạy im lặng rồi mở lên để người dùng chọn giọng cần tải
async function installApp(id, t, files, job) {
  if (!files) throw new Error('Công cụ này chỉ chạy trên Windows');
  const dir = dirOf(id);
  fs.mkdirSync(dir, { recursive: true });
  await roomFor(dir, t.diskMb * MB);
  const file = path.join(dir, path.basename(new URL(files[0].url).pathname));
  await download(files[0], file, { signal: job.ctrl.signal, onBytes: (n) => job.say('Đang tải', Math.min(1, n / files[0].size)) });
  try {
    job.say('Đang cài');
    await exec(file, ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'], { job });
    mimvox.search();
    if (!mimvox.home()) throw new Error('Cài chưa xong, có thể phần mềm diệt virus đang chặn');
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 }); }
  await mimvox.open();
  return { ok: true };
}
// Chạy thử một lần để chắc chắn tệp vừa tải dùng được trên máy này
async function check(id, job) {
  const bin = binOf(id);
  if (id === 'ytdlp') await exec(bin, ['--ignore-config', '--version'], { job });
  else if (id === 'whisper') await exec(bin, ['--help'], { job, cwd: dirOf(id) });
  else if (id === 'esrgan') await exec(bin, ['-h'], { job, cwd: dirOf(id) }).catch((err) => { if (err.message === STOPPED || !/Usage|usage/.test(err.log || '')) throw err; });
  else if (id === 'edge') await exec(bin, ['-m', 'edge_tts', '--version'], { job, cwd: dirOf(id) });
  else if (id === 'manim') await exec(bin, ['-c', 'import manim'], { job, cwd: dirOf(id) });
  else if (id === 'whisperx') await exec(bin, ['-c', 'import faster_whisper, whisperx'], { job, cwd: dirOf(id) });
}
const installModel = (name, onProgress = () => {}) => withJob('whisper', onProgress, async (job) => {
  const m = TOOLS.whisper.models[name];
  if (!m) throw new Error('Không có mô hình này');
  const dir = path.join(dirOf('whisper'), 'models');
  fs.mkdirSync(dir, { recursive: true });
  job.say('Đang tải mô hình', 0);
  await download({ url: `${HF}ggml-${name}.bin`, sha1: m.sha1 }, modelFile(name), { signal: job.ctrl.signal, onBytes: (n) => job.say('Đang tải mô hình', Math.min(1, n / (m.mb * MB))) });
  return { ok: true };
});
async function remove(id, model) {
  known(id);
  if (jobs.has(id)) throw new Error('Công cụ này đang chạy');
  if (TOOLS[id].setup) return mimvox.uninstall();
  const target = model ? modelFile(model) : dirOf(id);
  if (model && !TOOLS.whisper.models[model]) throw new Error('Không có mô hình này');
  await fs.promises.rm(target, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 });
  return { ok: true };
}

// ===== Giọng Edge =====
const signed = (v) => `${v >= 0 ? '+' : ''}${Math.round(v)}`;
// Trả về { ok, buffer }; chưa tải hoặc lỗi mạng thì ok: false để nơi gọi dùng giọng khác. Nhiều câu đọc cùng lúc được nên không giữ khóa như các công cụ khác
async function edgeSpeak(text, voice, rate = 1, { pitch = 0, volume = 0 } = {}) {
  if (!isReady('edge')) return { ok: false, missing: true };
  if (!/^[a-z]{2,3}-[A-Z]{2}-\w+Neural$/.test(voice)) return { ok: false };
  const tmp = fs.mkdtempSync(path.join(deps.tmp || os.tmpdir(), 'giong-'));
  const [src, out] = [path.join(tmp, 'loi.txt'), path.join(tmp, 'giong.mp3')];
  try {
    fs.writeFileSync(src, text, 'utf8');
    await new Promise((ok, no) => execFile(binOf('edge'), ['-m', 'edge_tts', '--no-progress', '-f', src, '-v', voice, `--rate=${signed((rate - 1) * 100)}%`, `--pitch=${signed(pitch)}Hz`, `--volume=${signed(volume)}%`, '--write-media', out], { timeout: 90000, windowsHide: true, cwd: dirOf('edge'), env: { ...process.env, PYTHONUTF8: '1', PYTHONHOME: '', PYTHONPATH: '' } }, (err) => (err ? no(err) : ok())));
    const buffer = fs.readFileSync(out);
    return buffer.length > 200 ? { ok: true, buffer } : { ok: false };
  } catch (_) { return { ok: false }; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ===== Mimvox =====
const voiceList = (_p, onProgress = () => {}) => withJob('mimvox', onProgress, async (job) => ({ ok: true, voices: await mimvox.voices(job) }));
const voiceAdd = (p, onProgress = () => {}) => withJob('mimvox', onProgress, (job) => mimvox.addVoice(p, job, exec));
const voiceSpeak = (p, onProgress = () => {}) => withJob('mimvox', onProgress, (job) => mimvox.speak(p, job, exec));

// ===== yt-dlp =====
const cleanUrl = (url) => {
  let u;
  try { u = new URL(String(url || '').trim()); } catch (_) { throw new Error('Dán đường dẫn video vào ô trên'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Đường dẫn phải bắt đầu bằng http hoặc https');
  return u.href;
};
function ytError(err) {
  const s = err.log || err.message;
  if (/Sign in to confirm|not a bot|login required|cookies/i.test(s)) return 'Trang này bắt đăng nhập mới xem được, app không tải được';
  if (/Private video|private/i.test(s)) return 'Video đang để riêng tư';
  if (/Video unavailable|has been removed|not available/i.test(s)) return 'Video không còn hoặc bị chặn ở Việt Nam';
  if (/Unsupported URL/i.test(s)) return 'Trang này chưa hỗ trợ';
  if (/HTTP Error 404/i.test(s)) return 'Không tìm thấy video ở đường dẫn này';
  if (/HTTP Error 403/i.test(s)) return 'Trang chặn tải, thử lại sau hoặc cập nhật app';
  if (/No space left/i.test(s)) return 'Ổ đĩa đã đầy';
  if (/getaddrinfo|Failed to resolve|timed out|Connection|urlopen error/i.test(s)) return 'Không kết nối được mạng, kiểm tra mạng rồi thử lại';
  return (/ERROR:\s*(.+)/.exec(s) || [0, err.message])[1].slice(0, 160);
}
function ytArgs({ url, quality, dir }) {
  const h = [2160, 1440, 1080, 720, 480].includes(Number(quality)) ? Number(quality) : 1080;
  const pick = quality === 'tieng'
    ? ['-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '0']
    : ['-f', `bv*[height<=${h}][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=${h}]+ba/b[height<=${h}]/b`, '--merge-output-format', 'mp4', '--remux-video', 'mp4'];
  return ['--ignore-config', '--no-playlist', '--no-mtime', '--no-colors', '--newline', '--no-simulate', '--windows-filenames',
    '--ffmpeg-location', path.dirname(deps.ffmpeg()), ...(deps.node ? ['--js-runtimes', `node:${deps.node}`] : []),
    '--progress-template', 'download:CC|%(progress._percent_str)s|%(progress._speed_str)s', 
    ...pick, '-o', path.join(dir, '%(title).80B [%(id)s].%(ext)s'), '--', cleanUrl(url)];
}
const downloadVideo = (p, onProgress = () => {}) => withJob('ytdlp', onProgress, async (job) => {
  const bin = need('ytdlp', 'yt-dlp');
  // Tải vào thư mục riêng rồi mới chuyển ra: tên tệp có dấu không phụ thuộc bảng mã của Windows, dừng giữa chừng không để lại rác
  const tmp = path.join(p.dir, `tai-${Date.now()}`);
  const args = ytArgs({ ...p, dir: tmp });
  job.say('Đang đọc đường dẫn');
  fs.mkdirSync(tmp, { recursive: true });
  try {
    await exec(bin, args, { job, env: { ELECTRON_RUN_AS_NODE: '1' }, onLine: (l) => {
      const m = /^CC\|\s*([\d.]+)%\|\s*(.*)$/.exec(l);
      if (m) job.say(`Đang tải ${/Unknown|N\/A/.test(m[2]) ? '' : m[2]}`.trim(), Number(m[1]) / 100);
      else if (/^\[(Merger|VideoRemuxer|ExtractAudio)\]/.test(l)) job.say('Đang ghép tệp');
    } });
    const name = fs.readdirSync(tmp).filter((f) => !/\.(part|ytdl|temp)$/.test(f)).sort((a, b) => fs.statSync(path.join(tmp, b)).size - fs.statSync(path.join(tmp, a)).size)[0];
    if (!name) throw new Error('Không thấy tệp sau khi tải');
    let file = path.join(p.dir, name);
    if (fs.existsSync(file)) file = path.join(p.dir, `${path.parse(name).name} ${Date.now()}${path.extname(name)}`);
    fs.renameSync(path.join(tmp, name), file);
    return { ok: true, filePath: file };
  } catch (err) { throw err.message === STOPPED ? err : new Error(ytError(err)); } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 }); }
});

// ===== Whisper trên máy =====
const LANG = /^(auto|[a-z]{2})$/;
// Từng từ một dòng: gộp lại thành câu theo dấu câu, khoảng nghỉ và độ dài
function groupWords(rows) {
  const words = [];
  for (const r of rows) {
    const raw = String(r.text || '');
    const text = raw.trim();
    if (!text || /^[[(♪*].*[\])♪*]$/.test(text)) continue;
    const start = r.offsets.from / 1000;
    const end = Math.max(start + 0.02, r.offsets.to / 1000);
    const last = words[words.length - 1];
    // Mảnh không có dấu cách đứng trước là phần đuôi của từ trước đó
    if (last && !/^\s/.test(raw) && (/^[.,!?…:;"'”’)\-]/.test(text) || start - last.end < 0.02)) { last.word += text; last.end = end; } else words.push({ word: text, start, end });
  }
  const out = [];
  let cur = [];
  const close = () => { if (cur.length) out.push({ text: cur.map((w) => w.word).join(' '), start: cur[0].start, duration: Math.max(0.2, cur[cur.length - 1].end - cur[0].start), words: cur }); cur = []; };
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (/[.!?…]$/.test(w.word) || !next || next.start - w.end > 0.7 || cur.length >= 24 || (cur.length >= 10 && /[,;:]$/.test(w.word))) close();
  });
  return out;
}
// Mức to nhất trong một đoạn của tệp wav 16 kHz một kênh, so với ngưỡng gần như im lặng
function levelOf(wav) {
  const b = fs.readFileSync(wav);
  const at = b.indexOf('data', 12) + 8;
  const pcm = new Int16Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + ((b.length - at) & ~1)));
  return (from, to) => {
    const [i, j] = [Math.max(0, Math.floor((from - 0.15) * 16000)), Math.min(pcm.length, Math.ceil((to + 0.15) * 16000))];
    for (let k = i; k < j; k++) if (pcm[k] > 160 || pcm[k] < -160) return true;
    return false;
  };
}
const bestModel = (want) => {
  if (want && has(modelFile(want))) return want;
  return ['large-v3-turbo-q5_0', 'medium', 'small', 'base', 'tiny'].find((m) => has(modelFile(m))) || '';
};
const transcribe = (p, onProgress = () => {}) => withJob('whisper', onProgress, async (job) => {
  const bin = need('whisper', 'Whisper');
  const model = bestModel(p.model);
  if (!model) throw new Error('Cần tải một mô hình Whisper trước');
  // Làm việc ngay trong thư mục công cụ với đường dẫn tương đối: bản Windows của Whisper không đọc được đường dẫn có dấu
  const tmp = fs.mkdtempSync(path.join(dirOf('whisper'), 'tam-'));
  try {
    job.say('Tách âm thanh');
    await exec(deps.ffmpeg(), ['-y', '-v', 'error', '-i', p.audioPath, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', path.join(tmp, 'a.wav')], { job });
    job.say('Whisper đang nghe', 0);
    const lang = LANG.test(p.language || '') ? p.language : 'auto';
    await exec(bin, ['-m', `../models/ggml-${model}.bin`, '-f', 'a.wav', '-l', lang, '-ml', '1', '-sow', '-oj', '-of', 'ra', '-pp', '-t', String(Math.max(2, Math.min(8, os.cpus().length - 1)))], { job, cwd: tmp, onLine: (l) => { const m = /progress\s*=\s*(\d+)%/.exec(l); if (m) job.say('Whisper đang nghe', Number(m[1]) / 100); } });
    const data = JSON.parse(fs.readFileSync(path.join(tmp, 'ra.json'), 'utf8'));
    // Whisper hay bịa câu ở đoạn im lặng: bỏ những từ rơi vào chỗ không có tiếng
    const loud = levelOf(path.join(tmp, 'a.wav'));
    const segments = groupWords((data.transcription || []).filter((r) => loud(r.offsets.from / 1000, r.offsets.to / 1000)));
    if (!segments.length) throw new Error('Không nghe thấy lời nói');
    return { ok: true, segments, language: data.result && data.result.language, model, provider: 'whisper' };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// ===== WhisperX: khớp từng từ chính xác hơn =====
const WX = `import sys, json, whisperx
audio, lang, size, out = sys.argv[1:5]
a = whisperx.load_audio(audio)
print("BUOC|1", flush=True)
m = whisperx.load_model(size, "cpu", compute_type="int8", language=None if lang == "auto" else lang)
r = m.transcribe(a, batch_size=4)
lang = r["language"]
print("BUOC|2", flush=True)
try:
    am, meta = whisperx.load_align_model(language_code=lang, device="cpu")
    r = whisperx.align(r["segments"], am, meta, a, "cpu", return_char_alignments=False)
except Exception as e:
    print("KHONG_KHOP|" + str(e)[:200], flush=True)
json.dump({"language": lang, "segments": r["segments"]}, open(out, "w", encoding="utf-8"), ensure_ascii=False)
`;
function fromWhisperX(data) {
  return (data.segments || []).map((s) => {
    const words = [];
    for (const w of s.words || []) {
      const prev = words[words.length - 1];
      const start = Number.isFinite(w.start) ? w.start : (prev ? prev.end : s.start);
      words.push({ word: String(w.word).trim(), start, end: Number.isFinite(w.end) ? w.end : start + 0.15 });
    }
    return { text: String(s.text || '').trim(), start: s.start, duration: Math.max(0.2, s.end - s.start), words };
  }).filter((s) => s.text);
}
const alignX = (p, onProgress = () => {}) => withJob('whisperx', onProgress, async (job) => {
  const bin = need('whisperx', 'WhisperX');
  const dir = dirOf('whisperx');
  const tmp = fs.mkdtempSync(path.join(deps.tmp || os.tmpdir(), 'wx-'));
  try {
    job.say('Tách âm thanh');
    const wav = path.join(tmp, 'a.wav');
    await exec(deps.ffmpeg(), ['-y', '-v', 'error', '-i', p.audioPath, '-vn', '-ac', '1', '-ar', '16000', wav], { job });
    fs.writeFileSync(path.join(tmp, 'chay.py'), WX);
    job.say('Đang mở mô hình');
    const size = ['tiny', 'base', 'small', 'medium', 'large-v3-turbo'].includes(p.model) ? p.model : 'small';
    await exec(bin, [path.join(tmp, 'chay.py'), wav, LANG.test(p.language || '') ? p.language : 'auto', size, path.join(tmp, 'ra.json')], { job, cwd: tmp, env: { HF_HOME: path.join(dir, 'mo-hinh'), TORCH_HOME: path.join(dir, 'mo-hinh'), NLTK_DATA: path.join(dir, 'mo-hinh', 'nltk'), HF_HUB_DISABLE_SYMLINKS_WARNING: '1', PATH: `${path.dirname(deps.ffmpeg())}${path.delimiter}${process.env.PATH || ''}` }, onLine: (l) => { if (l === 'BUOC|1') job.say('Đang nghe lời'); if (l === 'BUOC|2') job.say('Đang khớp từng từ'); } });
    const segments = fromWhisperX(JSON.parse(fs.readFileSync(path.join(tmp, 'ra.json'), 'utf8')));
    if (!segments.length) throw new Error('Không nghe thấy lời nói');
    return { ok: true, segments, provider: 'whisperx' };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// ===== Real-ESRGAN =====
const gpuError = (err) => (/invalid gpu|vkCreateInstance|vkEnumerate|no vulkan|vulkan|gpu device|failed to load/i.test(err.log || err.message) || /^\[?\d* ?\]?$/.test(err.message) ? 'Máy không có card đồ họa hỗ trợ Vulkan, hoặc cần cập nhật driver card' : err.message);
const upscale = (p, onProgress = () => {}) => withJob('esrgan', onProgress, async (job) => {
  const bin = need('esrgan', 'Real-ESRGAN');
  const ff = deps.ffmpeg();
  const color = deps.colorOf ? await deps.colorOf(p.filePath) : '';
  const tmp = fs.mkdtempSync(path.join(deps.tmp || os.tmpdir(), 'esr-'));
  const video = p.type === 'video';
  const x = [2, 3, 4].includes(Number(p.scale)) ? Number(p.scale) : 2;
  // Mô hình ảnh thật chỉ chạy ở 4 lần, sau đó thu về cỡ cần
  const model = p.model === 'hoat-hinh' || video ? `realesr-animevideov3-x${x}` : 'realesrgan-x4plus';
  const own = model === 'realesrgan-x4plus' ? 4 : x;
  const out = path.join(p.dir, `${String(p.name || 'net').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40).trim() || 'net'}_${Date.now()}.${video ? 'mp4' : 'png'}`);
  const [ina, outa] = [path.join(tmp, 'vao'), path.join(tmp, 'ra')];
  try {
    fs.mkdirSync(p.dir, { recursive: true });
    fs.mkdirSync(ina); fs.mkdirSync(outa);
    const fps = Math.max(1, Math.min(60, Number(p.fps) || 30));
    const range = video ? ['-ss', String(Math.max(0, Number(p.start) || 0)), '-t', String(Math.max(0.05, Number(p.dur) || 1))] : [];
    const total = video ? Math.max(1, Math.round((Number(p.dur) || 1) * fps)) : 1;
    if (video) await roomFor(tmp, total * (Number(p.w) || 1080) * (Number(p.h) || 1920) * (1 + x * x) * 0.5);
    job.say('Tách khung hình');
    await exec(ff, ['-y', '-v', 'error', ...range, '-i', p.filePath, ...(video ? ['-vf', color709.line(color, `fps=${fps},format=gbrp,scale=out_color_matrix=bt601:out_range=pc,format=yuvj420p`), '-qscale:v', '2'] : ['-frames:v', '1']), path.join(ina, video ? '%06d.jpg' : '000001.png')], { job });
    job.say('Đang làm nét', 0);
    const timer = video ? setInterval(() => { try { job.say('Đang làm nét', Math.min(1, fs.readdirSync(outa).length / total)); } catch (_) { /* đang ghi */ } }, 700) : null;
    try {
      await exec(bin, ['-i', video ? ina : path.join(ina, '000001.png'), '-o', video ? outa : path.join(outa, '000001.png'), '-n', model, '-s', String(own), '-f', video ? 'jpg' : 'png'], { job, cwd: dirOf('esrgan'), onLine: (l) => { const m = /^([\d.]+)%$/.exec(l); if (m && !video) job.say('Đang làm nét', Number(m[1]) / 100); } });
    } catch (err) { throw err.message === STOPPED ? err : new Error(gpuError(err)); } finally { clearInterval(timer); }
    const made = fs.readdirSync(outa).length;
    if (!made) throw new Error('Máy không có card đồ họa hỗ trợ Vulkan, hoặc cần cập nhật driver card');
    job.say('Ghép lại');
    if (video) await exec(ff, ['-y', '-v', 'error', '-framerate', String(fps), '-i', path.join(outa, '%06d.jpg'), ...range, '-i', p.filePath, '-map', '0:v', '-map', '1:a:0?', '-vf', color709.line('j601', `scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p,${color709.MARK}`), ...color709.TAGS, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { job });
    else await exec(ff, ['-y', '-v', 'error', '-i', path.join(outa, '000001.png'), ...(own !== x ? ['-vf', `scale=iw*${x}/${own}:-1:flags=lanczos`] : []), '-frames:v', '1', out], { job });
    return { ok: true, filePath: out };
  } catch (err) { fs.rmSync(out, { force: true }); throw err; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// ===== Manim =====
// Chỉ cho phép mã vẽ hình: không đọc ghi tệp, không gọi hệ thống, không nạp thư viện khác
const GUARD = `import ast, sys
OK = {"manim", "math", "numpy", "random"}
BAD = {"open", "exec", "eval", "compile", "__import__", "input", "globals", "locals", "vars", "getattr", "setattr", "delattr", "breakpoint", "memoryview", "help"}
BADATTR = {"save", "savetxt", "tofile", "load", "loadtxt", "fromfile", "genfromtxt", "memmap", "savez", "system", "popen", "ctypeslib", "f2py", "lib", "testing", "os", "sys", "subprocess", "shutil"}
def check(src):
    tree = ast.parse(src)
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            for a in n.names:
                if a.name.split(".")[0] not in OK: raise SystemExit("CHAN|" + a.name)
        elif isinstance(n, ast.ImportFrom):
            if n.level or (n.module or "").split(".")[0] not in OK: raise SystemExit("CHAN|" + str(n.module))
        elif isinstance(n, ast.Name) and (n.id in BAD or n.id.startswith("__")): raise SystemExit("CHAN|" + n.id)
        elif isinstance(n, ast.Attribute) and (n.attr.startswith("_") and n.attr != "__init__" or n.attr in BADATTR): raise SystemExit("CHAN|" + n.attr)
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in ("ImageMobject", "SVGMobject", "add_sound", "Code"): raise SystemExit("CHAN|" + n.func.id)
        elif isinstance(n, ast.Constant) and isinstance(n.value, str) and "__" in n.value: raise SystemExit("CHAN|chuoi")
    names = [c.name for c in tree.body if isinstance(c, ast.ClassDef)]
    if not names: raise SystemExit("CHAN|khong co Scene")
    return names[-1]
if __name__ == "__main__":
    src = open(sys.argv[1], encoding="utf-8").read()
    try: name = check(src)
    except SyntaxError as e: raise SystemExit("CU_PHAP|dong " + str(e.lineno) + ": " + str(e.msg))
    if len(sys.argv) < 4: print("DUOC|" + name); raise SystemExit(0)
    w, h, fps, dur, out = int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5]), sys.argv[6]
    from manim import config, tempconfig
    import manim
    fh = 8.0 if w >= h else 8.0 * h / w
    with tempconfig({"pixel_width": w, "pixel_height": h, "frame_rate": fps, "frame_height": fh, "frame_width": fh * w / h, "transparent": True, "format": "mov", "media_dir": out, "output_file": "canh", "disable_caching": True, "verbosity": "ERROR", "progress_bar": "none", "write_to_movie": True}):
        space = {"__name__": "canh"}
        exec(compile(src, "canh.py", "exec"), space)
        s = space[name]()
        s.render()
        print("TEP|" + str(s.renderer.file_writer.movie_file_path), flush=True)
`;
function manimError(err) {
  const s = err.log || err.message;
  const g = /CHAN\|(.+)/.exec(s);
  if (g) return `Mã dùng lệnh không cho phép: ${g[1].trim()}`;
  const c = /CU_PHAP\|(.+)/.exec(s);
  if (c) return `Mã viết sai: ${c[1].trim()}`;
  if (/latex|dvisvgm|\.tex\b/i.test(s)) return 'Mã dùng công thức LaTeX, máy chưa có LaTeX. Hãy dùng Text thay cho MathTex';
  const last = s.trim().split('\n').map((l) => l.replace(/[│╭╰─╮╯]/g, '').trim()).filter((l) => /Error|Exception/.test(l)).pop();
  return `Manim lỗi: ${(last || err.message).slice(0, 180)}`;
}
const manimScene = (p, onProgress = () => {}) => withJob('manim', onProgress, async (job) => {
  const bin = need('manim', 'Manim');
  const tmp = fs.mkdtempSync(path.join(deps.tmp || os.tmpdir(), 'manim-'));
  const even = (v, d) => Math.max(64, Math.round((Number(v) || d) / 2) * 2);
  try {
    fs.writeFileSync(path.join(tmp, 'chay.py'), GUARD);
    fs.writeFileSync(path.join(tmp, 'ma.py'), String(p.code || ''), 'utf8');
    job.say('Manim đang vẽ');
    let file = '';
    const timer = setInterval(() => job.say(`Manim đang vẽ ${Math.round((Date.now() - t0) / 1000)}s`), 1000);
    const t0 = Date.now();
    const limit = setTimeout(() => { job.late = true; killTree(job.proc); }, (Number(p.limit) || 600) * 1000);
    try {
      await exec(bin, [path.join(tmp, 'chay.py'), path.join(tmp, 'ma.py'), String(even(p.w, 1080)), String(even(p.h, 1920)), String(Math.max(12, Math.min(60, Number(p.fps) || 30))), '0', path.join(tmp, 'ra')], { job, cwd: tmp, onLine: (l) => { if (l.startsWith('TEP|')) file = l.slice(4); } });
    } catch (err) { if (err.message === STOPPED) throw err; throw Object.assign(new Error(job.late ? 'Manim vẽ quá lâu, hãy đơn giản cảnh lại' : manimError(err)), { log: err.log, said: true }); } finally { clearInterval(timer); clearTimeout(limit); }
    if (!has(file)) throw new Error('Manim không tạo ra video, cảnh cần có ít nhất một chuyển động');
    job.say('Đang đóng gói');
    fs.mkdirSync(p.dir, { recursive: true });
    const out = path.join(p.dir, `Manim_${Date.now()}.webm`);
    await exec(deps.ffmpeg(), ['-y', '-v', 'error', '-i', file, '-an', '-vf', `${color709.FROM_RGB},format=yuva420p,${color709.MARK}`, ...color709.TAGS, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '20', '-deadline', 'realtime', '-cpu-used', '5', '-row-mt', '1', out], { job });
    return { ok: true, filePath: out };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// ===== uv: chạy các máy chủ MCP viết bằng Python (Blender...) =====
const uvPath = () => [path.join(deps.root, 'uv', WIN ? 'uv.exe' : 'uv'), uvBin(dirOf('manim')), uvBin(dirOf('whisperx'))].find(has) || '';
const installUv = (onProgress = () => {}) => withJob('uv', onProgress, async (job) => {
  const f = UV[process.platform];
  if (!f) throw new Error('Cài uv theo hướng dẫn tại docs.astral.sh/uv');
  const dir = path.join(deps.root, 'uv');
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, 'uv.zip');
  await download(f, target, { signal: job.ctrl.signal, onBytes: (n) => job.say('Đang tải uv', Math.min(1, n / f.size)) });
  unzip(target, dir);
  fs.rmSync(target, { force: true });
  if (!uvPath()) throw new Error('Thiếu tệp chạy sau khi tải, có thể phần mềm diệt virus đã xóa');
  return { ok: true };
});

module.exports = { edgeSpeak, voiceList, voiceAdd, voiceSpeak, mimvox, TOOLS, unzip, setup, status, uvPath, installUv, install, installModel, remove, cancel, isReady, bestModel, downloadVideo, transcribe, alignX, upscale, manimScene, _test: { levelOf, download, unzip, groupWords, fromWhisperX, ytArgs, ytError, cleanUrl, explain, manimError, GUARD, exec, folderSize } };
