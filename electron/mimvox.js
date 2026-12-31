// Mimvox: phần mềm giọng nói chạy trên máy. App cài giúp, mở giúp, rồi đọc qua cổng nội bộ của nó (127.0.0.1).
const { spawn, execFile, execFileSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const WIN = process.platform === 'win32';
const EXE = (n) => (WIN ? `${n}.exe` : n);
const IDLE = 10 * 60000; // không đọc trong 10 phút thì tắt phần chạy ngầm, trả RAM cho máy
const MAX = 3500; // cổng của Mimvox nhận tối đa 4096 ký tự một lần
const STOPPED = 'Đã dừng';
const SETUP = 'Mở Mimvox, bấm Run setup để tải giọng (khoảng 13 GB), xong rồi thử lại';
const BUSY = 'Mimvox đang mở: đóng nó lại, hoặc vào Settings, API, bật Turn on API';

let deps = { root: '', ffmpeg: () => '', port: 8765, dir: '', data: '', wait: 180000 };
const setup = (d) => { deps = { ...deps, ...d }; };

// ===== Tìm nơi đã cài: người dùng có thể tự cài vào ổ khác =====
let found = '';
function home() {
  if (deps.dir) return fs.existsSync(path.join(deps.dir, EXE('mimvox-server'))) ? deps.dir : '';
  if (!WIN) return '';
  const ok = (d) => Boolean(d) && fs.existsSync(path.join(d, 'mimvox.exe'));
  if (ok(found)) return found;
  found = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Mimvox');
  if (ok(found)) return found;
  found = '';
  return '';
}
// Đọc sổ đăng ký một lần lúc mở app, không hỏi lại mỗi lần vẽ bảng
function search() {
  if (!WIN || deps.dir || home()) return;
  try {
    const out = String(execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Mimvox_is1', '/v', 'InstallLocation'], { windowsHide: true, timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] }));
    found = ((/REG_SZ\s+(.+)/.exec(out) || [])[1] || '').trim().replace(/[\\/]+$/, '');
  } catch (_) { /* chưa cài */ }
}
// Thư mục dữ liệu: nơi Mimvox đặt mô hình, giọng và khóa của cổng
function dataDir() {
  if (deps.data) return deps.data;
  const e = process.env;
  if (e.MIMVOX_DATA) return e.MIMVOX_DATA;
  try {
    const m = /^\s*data_dir\s*=\s*(?:'([^']*)'|("(?:[^"\\]|\\.)*"))/m.exec(fs.readFileSync(path.join(e.APPDATA || path.join(os.homedir(), '.config'), 'mimvox', 'location.toml'), 'utf8'));
    if (m) return m[1] || JSON.parse(m[2]);
  } catch (_) { /* để nơi mặc định */ }
  return WIN ? path.join(e.LOCALAPPDATA || '', 'mimvox') : path.join(os.homedir(), '.local', 'share', 'mimvox');
}
const isSetUp = () => fs.existsSync(path.join(dataDir(), 'runtime.toml'));
const listFile = () => path.join(deps.root, 'mimvox-giong.json');
const known = () => { try { return JSON.parse(fs.readFileSync(listFile(), 'utf8')); } catch (_) { return []; } };
const status = () => ({ setUp: isSetUp(), voices: home() ? known() : [] });

// ===== Gọi cổng nội bộ =====
let token = '';
function send(method, url, body, { signal, timeout = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const req = http.request({ host: '127.0.0.1', port: deps.port, method, path: url, agent: false, signal, headers: { ...(data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(parts) }));
    });
    if (timeout) req.setTimeout(timeout, () => req.destroy(Object.assign(new Error('Mimvox không trả lời'), { code: 'CHAM' })));
    req.on('error', reject);
    req.end(data);
  });
}
const jsonOf = (r) => { try { return JSON.parse(r.body.toString('utf8')); } catch (_) { return null; } };
async function call(method, url, body, opts) {
  const ask = () => send(method, url, body, opts).catch((err) => { throw opts && opts.signal && opts.signal.aborted ? new Error(STOPPED) : Object.assign(new Error('Mimvox dừng giữa chừng, thử lại'), { said: true }); });
  let r = await ask();
  if (r.status === 401) {
    try { token = fs.readFileSync(path.join(dataDir(), 'api', 'token'), 'utf8').trim(); } catch (_) { token = ''; }
    if (token) r = await ask();
  }
  if (r.status < 300) return r;
  const j = jsonOf(r) || {};
  const e = j.error || j;
  throw Object.assign(new Error(explain(e.code, e.message, r.status)), { status: r.status });
}
function explain(code, message, st) {
  if (st === 401) return 'Mimvox đòi mã, tắt Require token trong Settings, API';
  if (code === 'no_memory') return 'Máy không đủ RAM hoặc bộ nhớ card, đóng bớt phần mềm rồi thử lại';
  if (code === 'busy') return 'Mimvox đang làm việc khác, chờ xong rồi thử lại';
  if (code === 'not_ready') return 'Mimvox chưa sẵn sàng, chờ một chút rồi thử lại';
  if (code === 'not_found') return 'Không còn giọng này, bấm Cập nhật giọng';
  return `Mimvox báo lỗi: ${String(message || st).slice(0, 200)}`;
}
// yes: chạy được · wait: đang mở máy · no: không có ai ở cổng
async function health(signal) {
  try {
    const r = await send('GET', '/health', null, { signal, timeout: 12000 });
    if (r.status === 401) return 'yes';
    const j = jsonOf(r);
    if (!j || !('api_version' in j || 'engine' in j || 'code' in j)) return 'other';
    return r.status === 200 ? 'yes' : 'wait';
  } catch (err) {
    if (signal && signal.aborted) throw new Error(STOPPED);
    return err.code === 'ECONNREFUSED' ? 'no' : (err.code === 'CHAM' ? 'wait' : 'other');
  }
}

// ===== Phần chạy ngầm =====
let server = null; // { proc, log, dead }
let idle = null;
function kill() {
  clearTimeout(idle);
  const s = server;
  server = null;
  if (!s || s.dead) return Promise.resolve();
  const gone = new Promise((r) => { s.proc.once('close', r); setTimeout(r, 5000).unref(); });
  if (WIN) execFile('taskkill', ['/PID', String(s.proc.pid), '/T', '/F'], () => {});
  else { try { process.kill(-s.proc.pid, 'SIGTERM'); } catch (_) { s.proc.kill('SIGTERM'); } }
  return gone;
}
const rest = () => { clearTimeout(idle); if (server) { idle = setTimeout(kill, deps.idle || IDLE); idle.unref(); } };
const appOpen = () => new Promise((resolve) => {
  if (!WIN) return resolve(Boolean(deps.appOpen));
  execFile('tasklist', ['/FI', 'IMAGENAME eq mimvox.exe', '/NH', '/FO', 'CSV'], { windowsHide: true, timeout: 5000 }, (_e, out) => resolve(/mimvox\.exe/i.test(String(out))));
});
const nap = (ms, signal) => new Promise((r, no) => { const t = setTimeout(r, ms); if (signal) signal.addEventListener('abort', () => { clearTimeout(t); no(new Error(STOPPED)); }, { once: true }); });
function why(log) {
  if (/runtime\.toml|setup script/i.test(log)) return SETUP;
  if (/already running|engine\.lock/i.test(log)) return BUSY;
  if (/cannot listen/i.test(log)) return `Cổng ${deps.port} đang bị phần mềm khác dùng`;
  if (/Commercial/i.test(log)) return 'Mimvox không mở được chế độ thương mại, mở Mimvox để kiểm tra giấy phép';
  return 'Mimvox không khởi động được, mở Mimvox để xem lỗi';
}
let opening = null;
async function wake(job) {
  clearTimeout(idle);
  const signal = job && job.ctrl.signal;
  const dir = home();
  let h = await health(signal);
  if (h === 'yes') return;
  if (h === 'other') throw new Error(`Cổng ${deps.port} đang bị phần mềm khác dùng`);
  if (h === 'no' && !(server && !server.dead)) {
    if (!dir) throw new Error('Cần cài Mimvox trước');
    if (await appOpen()) throw new Error(isSetUp() ? BUSY : SETUP);
    if (!isSetUp()) throw new Error(SETUP);
    const s = { log: '', dead: false };
    s.proc = spawn(path.join(dir, EXE('mimvox-server')), ['--bind', `127.0.0.1:${deps.port}`], { windowsHide: true, detached: !WIN, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...(deps.env || {}) } });
    const feed = (d) => { s.log = (s.log + d).slice(-8000); };
    s.proc.stdout.on('data', feed);
    s.proc.stderr.on('data', feed);
    s.proc.on('error', (err) => { s.dead = true; feed(err.message); });
    s.proc.on('close', () => { s.dead = true; });
    server = s;
  }
  const until = Date.now() + deps.wait;
  const own = server;
  while (Date.now() < until) {
    if (job) job.say('Đang mở Mimvox');
    if (own && own.dead) { if (server === own) server = null; throw new Error(why(own.log)); }
    h = await health(signal);
    if (h === 'yes') return;
    await nap(700, signal);
  }
  kill();
  throw new Error('Mimvox mở quá lâu, thử lại sau');
}
// Hai việc gọi cùng lúc chỉ mở một phần chạy ngầm
const ready = (job) => { if (!opening) opening = wake(job).finally(() => { opening = null; rest(); }); return opening; };

// ===== Giọng =====
async function voices(job) {
  await ready(job);
  try {
    const j = jsonOf(await call('GET', '/v1/audio/voices', null, { signal: job.ctrl.signal, timeout: 30000 }));
    const list = ((j && j.voices) || []).filter((v) => v && v.id && !v.book).map((v) => ({ id: String(v.id), name: String(v.name || v.id).slice(0, 80), lang: String(v.language || ''), trained: Boolean(v.trained) }));
    fs.mkdirSync(deps.root, { recursive: true });
    fs.writeFileSync(listFile(), JSON.stringify(list));
    return list;
  } finally { rest(); }
}
// Thêm giọng từ một đoạn thu: cắt tối đa 30 giây, bỏ lặng hai đầu
async function addVoice(p, job, exec) {
  const name = String(p.name || '').trim().slice(0, 80);
  if (!p.own) throw new Error('Đánh dấu giọng này là của bạn hoặc đã được đồng ý');
  if (!name) throw new Error('Đặt tên cho giọng');
  if (!(Number(p.dur) >= 5)) throw new Error('Đoạn thu cần ít nhất 5 giây, rõ nhất là 15 đến 30 giây');
  await ready(job);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'giong-'));
  try {
    job.say('Đang lấy đoạn thu');
    const wav = path.join(tmp, 'mau.wav');
    await exec(deps.ffmpeg(), ['-y', '-v', 'error', '-ss', String(Math.max(0, Number(p.start) || 0)), '-t', String(Math.min(30, Number(p.dur))), '-i', p.filePath, '-vn', '-ac', '1', '-ar', '44100', '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-20:TP=-2', '-c:a', 'pcm_s16le', wav], { job });
    if (fs.statSync(wav).size < 44100 * 2 * 3) throw new Error('Đoạn này gần như không có tiếng nói');
    job.say('Đang thêm giọng');
    const j = jsonOf(await call('POST', '/rpc', { method: 'voices.import', params: { name, reference_path: wav, language: /^[a-z]{2}$/.test(p.lang || '') ? p.lang : 'vi' } }, { signal: job.ctrl.signal }));
    const list = await voices(job);
    return { ok: true, id: j && j.voice && j.voice.id, voices: list };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); rest(); }
}
// Chia bài dài theo câu
function split(text, max = MAX) {
  const out = [];
  let cur = '';
  for (const s of String(text).replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*\s*/g) || []) {
    let rest2 = s;
    while (rest2.length > max) {
      if (cur) { out.push(cur.trim()); cur = ''; }
      const at = rest2.lastIndexOf(' ', max);
      out.push(rest2.slice(0, at > 0 ? at : max).trim());
      rest2 = rest2.slice(at > 0 ? at : max);
    }
    if ((cur + rest2).length > max) { out.push(cur.trim()); cur = ''; }
    cur += rest2;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
const VI = /[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/;
async function speak(p, job, exec) {
  const parts = split(p.text);
  if (!parts.length) throw new Error('Hãy nhập lời thoại cần đọc');
  if (!p.voice) throw new Error('Chưa có giọng nào, thêm giọng trước');
  await ready(job);
  const speed = Math.max(0.8, Math.min(1.3, Number(p.rate) || 1));
  const tmp = parts.length > 1 ? fs.mkdtempSync(path.join(os.tmpdir(), 'doc-')) : '';
  try {
    const files = [];
    for (const [i, input] of parts.entries()) {
      job.say(parts.length > 1 ? `Đang đọc ${i + 1}/${parts.length}` : 'Mimvox đang đọc', parts.length > 1 ? i / parts.length : null);
      const r = await call('POST', '/v1/audio/speech', { model: 'mimvox', voice: p.voice, input, speed, response_format: tmp ? 'wav' : 'mp3', ...(VI.test(p.text) ? { language: 'vi' } : {}) }, { signal: job.ctrl.signal });
      if (r.body.length < 200) throw new Error('Mimvox trả về đoạn tiếng rỗng');
      if (!tmp) return { ok: true, mimeType: 'audio/mpeg', base64: r.body.toString('base64') };
      files.push(path.join(tmp, `${i}.wav`));
      fs.writeFileSync(files[i], r.body);
    }
    const out = path.join(tmp, 'ra.mp3');
    await exec(deps.ffmpeg(), ['-y', '-v', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `${files.map((_, i) => `[${i}:a]aresample=44100,aformat=channel_layouts=mono[a${i}]`).join(';')};${files.map((_, i) => `[a${i}]`).join('')}concat=n=${files.length}:v=0:a=1[o]`, '-map', '[o]', '-b:a', '192k', out], { job });
    return { ok: true, mimeType: 'audio/mpeg', base64: fs.readFileSync(out).toString('base64') };
  } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); rest(); }
}

// ===== Mở và gỡ =====
async function open() {
  const dir = home();
  if (!dir) throw new Error('Cần cài Mimvox trước');
  await kill(); // hai bên không dùng chung được một lúc
  spawn(path.join(dir, EXE('mimvox')), [], { detached: true, stdio: 'ignore', cwd: dir }).on('error', () => {}).unref();
  return { ok: true };
}
// Trình gỡ của Mimvox tự hỏi giữ hay xóa giọng và mô hình
async function uninstall() {
  const dir = home();
  if (!dir) return { ok: true };
  await kill();
  const file = path.join(dir, 'unins000.exe');
  if (!fs.existsSync(file)) throw new Error('Gỡ Mimvox trong Cài đặt của Windows');
  await new Promise((resolve, reject) => { const p = spawn(file, [], { stdio: 'ignore' }); p.on('error', reject); p.on('close', resolve); });
  for (let i = 0; i < 600 && home(); i++) await nap(500); // cửa sổ gỡ chạy ở tiến trình khác
  if (!home()) fs.rmSync(listFile(), { force: true });
  return { ok: true };
}
module.exports = { setup, search, home, status, voices, addVoice, speak, open, uninstall, kill, _test: { split, why, dataDir, health, running: () => Boolean(server && !server.dead) } };
