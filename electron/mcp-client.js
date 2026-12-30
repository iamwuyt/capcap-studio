// Kết nối máy chủ MCP: địa chỉ mạng hoặc lệnh chạy trên máy (Blender, DaVinci Resolve, OpenFilm...). Chỉ người dùng thêm được máy chủ.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const hub = require('./gen-hub');

const WIN = process.platform === 'win32';
const VERSION = '2025-06-18';
let deps = { fetch: (u, o) => fetch(u, o), uv: () => '', app: '1.0' };
const setup = (d) => { deps = { ...deps, ...d }; };
const live = new Map(); // mã -> phiên đang mở

// ===== Hiểu thứ người dùng dán: địa chỉ, lệnh, hoặc khối JSON mcpServers =====
function words(line) {
  const out = [];
  for (const m of String(line).matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g)) out.push(m[1] !== undefined ? m[1].replace(/\\"/g, '"') : m[2] !== undefined ? m[2] : m[3]);
  return out;
}
function parse(text) {
  const s = String(text || '').trim();
  if (!s) throw new Error('Dán địa chỉ, lệnh hoặc khối cấu hình của máy chủ MCP');
  if (s.startsWith('{') || /^"[\w-]+"\s*:/.test(s)) {
    let j;
    try { j = JSON.parse(s.startsWith('{') ? s : `{${s.replace(/,\s*$/, '')}}`); } catch (_) { throw new Error('Khối cấu hình không đúng dạng JSON, chép lại cho đủ dấu ngoặc'); }
    const list = j.mcpServers || j.servers || j.mcp || (j.command || j.url ? { '': j } : j);
    const found = Object.entries(list).filter(([, v]) => v && typeof v === 'object' && (v.command || v.url || v.serverUrl));
    if (!found.length) throw new Error('Không thấy máy chủ nào trong khối cấu hình');
    return found.slice(0, 8).map(([name, v]) => (v.command
      ? { name, command: String(Array.isArray(v.command) ? v.command[0] : v.command), args: [...(Array.isArray(v.command) ? v.command.slice(1) : []), ...(v.args || [])].map(String), env: Object.fromEntries(Object.entries(v.env || {}).map(([a, b]) => [a, String(b)])) }
      : { name, url: String(v.url || v.serverUrl), headers: Object.fromEntries(Object.entries(v.headers || {}).map(([a, b]) => [a, String(b)])) })).map(check);
  }
  if (/^https?:\/\//i.test(s)) return [check({ name: '', url: s.split(/\s/)[0] })];
  const add = /^(?:claude|codex|gemini)\s+mcp\s+add\s+([\s\S]+)$/i.exec(s);
  const w = words(add ? add[1] : s);
  let name = '';
  if (add) {
    // "claude mcp add ten -- lệnh" hoặc "claude mcp add --transport http ten địa-chỉ"
    const rest = [];
    for (let i = 0; i < w.length; i++) { if (/^(-t|--transport|-s|--scope)$/.test(w[i])) i++; else if (w[i] !== '--') rest.push(w[i]); }
    name = rest.shift() || '';
    if (/^https?:\/\//i.test(rest[0] || '')) return [check({ name, url: rest[0] })];
    w.splice(0, w.length, ...rest);
  }
  return [check({ name, command: w[0], args: w.slice(1), env: {} })];
}
function check(c) {
  if (c.url) {
    let u;
    try { u = new URL(c.url); } catch (_) { throw new Error('Địa chỉ máy chủ chưa đúng'); }
    if (u.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) throw new Error('Máy chủ trên mạng phải dùng https://');
    return { name: String(c.name || u.hostname.replace(/^(mcp|api|www)\./, '')).slice(0, 40), url: u.href, headers: c.headers || {} };
  }
  if (!c.command || /[\r\n\0]/.test([c.command, ...(c.args || [])].join(''))) throw new Error('Lệnh chưa đúng');
  const guess = (c.args || []).find((a) => /^@?[\w.-]+(\/[\w.-]+)?(@[\w.-]+)?$/.test(a) && !a.startsWith('-') && !/^(run|tool|mcp|server|cmd|-y)$/.test(a)) || path.win32.basename(c.command);
  return { name: String(c.name || guess.replace(/^@/, '').replace(/@[\w.-]+$/, '').split('/').pop()).slice(0, 40), command: c.command, args: c.args || [], env: c.env || {} };
}

// ===== Tìm chương trình trên máy =====
function which(cmd, env = process.env) {
  const exts = WIN ? ['.exe', '.cmd', '.bat', ''] : [''];
  const has = (f) => { try { return fs.statSync(f).isFile(); } catch (_) { return false; } };
  if (path.isAbsolute(cmd) || /[\\/]/.test(cmd)) return exts.map((e) => cmd + e).find(has) || '';
  const home = env.USERPROFILE || env.HOME || '';
  // App mở từ biểu tượng thường thiếu các thư mục này trong PATH
  const more = [path.join(home, '.local', 'bin'), path.join(env.APPDATA || home, 'npm'), path.join(env.ProgramFiles || '/usr/local', 'nodejs'), path.join(env.LOCALAPPDATA || home, 'Programs', 'nodejs'), path.join(env.LOCALAPPDATA || home, 'Scarlet'), '/usr/local/bin', '/opt/homebrew/bin'];
  for (const d of [...String(env.PATH || env.Path || '').split(path.delimiter), ...more]) if (d) for (const e of exts) { const f = path.join(d, cmd + e); if (has(f)) return f; }
  return '';
}
function plan(c) {
  let args = c.args.slice();
  const base = path.win32.basename(c.command).replace(/\.(exe|cmd|bat)$/i, '').toLowerCase();
  // "cmd /c npx ..." là cách viết vòng cho Windows, bỏ lớp ngoài
  if (base === 'cmd' && /^\/c$/i.test(args[0] || '')) return plan({ ...c, command: args[1] || '', args: args.slice(2) });
  let file = which(c.command);
  if (!file && (base === 'uvx' || base === 'uv')) {
    const uv = which('uv') || deps.uv();
    if (!uv) throw Object.assign(new Error('Cần uv để chạy máy chủ này'), { need: 'uv' });
    file = uv;
    if (base === 'uvx') args = ['tool', 'run', ...args];
  }
  if (!file && /^(npx|node|npm|pnpm|bunx)$/.test(base)) throw Object.assign(new Error('Cần Node.js để chạy máy chủ này. Cài tại nodejs.org rồi mở lại app'), { need: 'node' });
  if (!file) throw new Error(`Không tìm thấy chương trình ${c.command} trên máy`);
  if (base === 'npx' && !args.some((a) => a === '-y' || a === '--yes')) args.unshift('-y');
  if (/\.(cmd|bat)$/i.test(file)) {
    // Tệp .cmd phải chạy qua cmd.exe: không nhận ký tự mà cmd.exe hiểu thành lệnh khác
    if ([file, ...args].some((a) => /[&|<>^%!"\r\n]/.test(a))) throw new Error('Lệnh có ký tự không an toàn cho Windows');
    const q = (a) => (/[\s()=;,]/.test(a) ? `"${a}"` : a);
    return { file: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `"${[file, ...args].map(q).join(' ')}"`], verbatim: true };
  }
  return { file, args, verbatim: false };
}

// ===== Đường truyền =====
function viaCmd(c, onMsg, onEnd) {
  const p = plan(c);
  const child = spawn(p.file, p.args, { windowsHide: true, windowsVerbatimArguments: p.verbatim, stdio: ['pipe', 'pipe', 'pipe'], detached: !WIN, env: { ...process.env, ...c.env, ...(c.key && c.keyEnv ? { [c.keyEnv]: c.key } : {}) } });
  let buf = '';
  let log = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (d) => {
    buf += d;
    if (buf.length > 6e7) { buf = ''; return; }
    const parts = buf.split('\n');
    buf = parts.pop();
    for (const l of parts) { const t = l.trim(); if (!t) continue; try { [].concat(JSON.parse(t)).forEach(onMsg); } catch (_) { log = `${log}${t}\n`.slice(-3000); } }
  });
  child.stderr.on('data', (d) => { log = (log + d).slice(-3000); });
  child.stdin.on('error', () => {});
  child.on('error', (e) => onEnd(e.code === 'ENOENT' ? 'Không tìm thấy chương trình trên máy' : e.message));
  child.on('close', (code) => onEnd(`Máy chủ đã dừng${code ? ` (mã ${code})` : ''}${log.trim() ? `: ${log.trim().split('\n').pop().slice(0, 200)}` : ''}`));
  return {
    send: async (m) => { if (!child.stdin.writable) throw new Error('Máy chủ đã dừng'); child.stdin.write(`${JSON.stringify(m)}\n`); },
    log: () => log,
    close() {
      child.removeAllListeners('close');
      try { child.stdin.end(); } catch (_) { /* đã đóng */ }
      try { if (WIN) spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}); else process.kill(-child.pid, 'SIGTERM'); } catch (_) { /* đã thoát */ }
    }
  };
}
function viaHttp(c, onMsg) {
  let session = '';
  let version = '';
  const stop = new AbortController();
  const head = () => ({ 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(c.headers || {}), ...(c.key ? { [c.keyHeader || 'Authorization']: c.keyHeader ? c.key : `Bearer ${c.key}` } : {}), ...(session ? { 'Mcp-Session-Id': session } : {}), ...(version ? { 'MCP-Protocol-Version': version } : {}) });
  async function read(res) {
    const type = res.headers.get('content-type') || '';
    if (/event-stream/.test(type)) {
      const dec = new TextDecoder();
      let buf = '';
      for await (const chunk of res.body) {
        buf += dec.decode(chunk, { stream: true }).replace(/\r\n?/g, '\n');
        for (let i = buf.indexOf('\n\n'); i >= 0; i = buf.indexOf('\n\n')) {
          const data = buf.slice(0, i).split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
          buf = buf.slice(i + 2);
          if (data) try { [].concat(JSON.parse(data)).forEach(onMsg); } catch (_) { /* dòng lạ */ }
        }
      }
      return;
    }
    const t = await res.text();
    if (t.trim()) try { [].concat(JSON.parse(t)).forEach(onMsg); } catch (_) { throw new Error('Địa chỉ này không phải máy chủ MCP'); }
  }
  return {
    setVersion: (v) => { version = v; },
    async send(m) {
      let res;
      try { res = await deps.fetch(c.url, { method: 'POST', headers: head(), body: JSON.stringify(m), signal: stop.signal }); } catch (e) { throw new Error(e.name === 'AbortError' ? 'Đã ngắt kết nối' : 'Không kết nối được máy chủ, kiểm tra mạng và địa chỉ'); }
      const sid = res.headers.get('mcp-session-id');
      if (sid) session = sid;
      if (!res.ok) {
        const t = (await res.text().catch(() => '')).slice(0, 300);
        if (res.status === 401 || res.status === 403) throw Object.assign(new Error(c.key ? 'Khóa không đúng hoặc không có quyền' : 'Máy chủ cần khóa hoặc đăng nhập'), { need: 'login' });
        if (res.status === 404 && session) throw new Error('Phiên đã hết hạn, bấm Kết nối lại');
        throw new Error(res.status === 404 || res.status === 405 ? 'Địa chỉ này không phải máy chủ MCP' : `Máy chủ lỗi ${res.status}${/<html/i.test(t) || !t ? '' : `: ${t.replace(/\s+/g, ' ').slice(0, 160)}`}`);
      }
      if (m.id === undefined) { if (res.body) await res.body.cancel().catch(() => {}); return; }
      await read(res);
    },
    log: () => '',
    close() { if (session) deps.fetch(c.url, { method: 'DELETE', headers: head() }).catch(() => {}); stop.abort(); }
  };
}

// ===== Phiên =====
async function connect(id, c, { onProgress = () => {} } = {}) {
  close(id);
  const wait = new Map();
  let seq = 0;
  const s = { id, cfg: c, tools: [], info: {}, dead: '', busy: 0 };
  const onMsg = (m) => {
    if (!m || typeof m !== 'object') return;
    if (m.method && m.id !== undefined) {
      // Máy chủ hỏi ngược lại app
      const reply = m.method === 'ping' ? { result: {} } : m.method === 'roots/list' ? { result: { roots: [] } } : { error: { code: -32601, message: 'Method not found' } };
      wire.send({ jsonrpc: '2.0', id: m.id, ...reply }).catch(() => {});
      return;
    }
    if (m.method === 'notifications/progress') {
      const w = wait.get(Number(String((m.params || {}).progressToken).replace('p', '')));
      if (w) { w.touch(); if (w.note) w.note(String(m.params.message || 'Đang chạy').slice(0, 80), m.params.total ? m.params.progress / m.params.total : null); }
      return;
    }
    if (m.method === 'notifications/tools/list_changed') { list().catch(() => {}); return; }
    const w = wait.get(m.id);
    if (!w) return;
    wait.delete(m.id);
    if (m.error) w.no(new Error(String(m.error.message || 'Máy chủ báo lỗi').slice(0, 300))); else w.ok(m.result || {});
  };
  const onEnd = (why) => { s.dead = why; for (const w of wait.values()) w.no(new Error(why)); wait.clear(); if (live.get(id) === s) live.delete(id); };
  const wire = c.url ? viaHttp(c, onMsg) : viaCmd(c, onMsg, onEnd);
  s.close = () => { onEnd('Đã ngắt kết nối'); wire.close(); };
  const ask = (method, params = {}, ms = 60000, note = null) => new Promise((resolve, reject) => {
    if (s.dead) { reject(new Error(s.dead)); return; }
    const n = ++seq;
    let t;
    const over = () => { if (!wait.delete(n)) return; wire.send({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: n, reason: 'timeout' } }).catch(() => {}); reject(new Error('Máy chủ không trả lời')); };
    const touch = () => { clearTimeout(t); t = setTimeout(over, ms); };
    wait.set(n, { ok: (v) => { clearTimeout(t); resolve(v); }, no: (e) => { clearTimeout(t); reject(e); }, touch, note });
    touch();
    wire.send({ jsonrpc: '2.0', id: n, method, params: note ? { ...params, _meta: { progressToken: `p${n}` } } : params })
      .then(() => { if (c.url && wait.has(n)) setTimeout(() => { const w = wait.get(n); if (w) { wait.delete(n); w.no(new Error('Máy chủ đóng kết nối giữa chừng')); } }, 1500); })
      .catch((e) => { const w = wait.get(n); if (w) { wait.delete(n); w.no(e); } });
    s.last = n;
  });
  const list = async () => {
    const all = [];
    let cursor;
    for (let k = 0; k < 20; k++) {
      const r = await ask('tools/list', cursor ? { cursor } : {});
      all.push(...(r.tools || []));
      cursor = r.nextCursor;
      if (!cursor) break;
    }
    s.tools = all.filter((t) => t && t.name).slice(0, 400).map((t) => ({ name: String(t.name), title: String(t.title || (t.annotations || {}).title || t.name), note: String(t.description || '').slice(0, 1500), schema: t.inputSchema && typeof t.inputSchema === 'object' ? t.inputSchema : { type: 'object', properties: {} }, readOnly: Boolean((t.annotations || {}).readOnlyHint) }));
  };
  try {
    onProgress(c.url ? 'Đang kết nối' : 'Đang mở máy chủ, lần đầu có thể mất vài phút', null);
    const hi = await ask('initialize', { protocolVersion: VERSION, capabilities: {}, clientInfo: { name: 'FrameLab Studio', version: deps.app } }, c.url ? 30000 : 300000);
    s.info = hi.serverInfo || {};
    if (wire.setVersion) wire.setVersion(hi.protocolVersion || VERSION);
    await wire.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    if (!hi.capabilities || hi.capabilities.tools !== undefined) await list();
  } catch (e) { s.close(); throw e; }
  s.ask = ask;
  s.stop = () => { const w = wait.get(s.running); if (!w) return; wait.delete(s.running); wire.send({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: s.running, reason: 'user' } }).catch(() => {}); w.no(new Error('Đã dừng')); };
  live.set(id, s);
  return { ok: true, name: s.info.title || s.info.name || c.name, tools: s.tools };
}
// Chạy một lần rồi thôi: cài phần bổ trợ vào Blender, cài gói cho Resolve
let once = null;
function prep(line, { onProgress = () => {}, limit = 15 * 60000 } = {}) {
  const p = plan(parse(line)[0]);
  onProgress('Đang cài, có thể mất vài phút', null);
  return new Promise((resolve, reject) => {
    const child = spawn(p.file, p.args, { windowsHide: true, windowsVerbatimArguments: p.verbatim, detached: !WIN, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1', PYTHONIOENCODING: 'utf-8' } });
    let log = '';
    let why = '';
    const kill = (msg) => { why = msg; try { if (WIN) spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}); else process.kill(-child.pid, 'SIGTERM'); } catch (_) { /* đã thoát */ } };
    const t = setTimeout(() => kill('Cài quá lâu, thử lại sau'), limit);
    once = () => kill('Đã dừng');
    const add = (d) => { log = (log + d).slice(-6000); };
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', add); child.stderr.on('data', add);
    const end = (err) => { clearTimeout(t); once = null; if (err) reject(err); else resolve({ ok: true, text: tail(log) }); };
    child.on('error', (e) => end(e));
    child.on('close', (code) => end(why ? new Error(why) : code ? Object.assign(new Error(tail(log, 3) || `Cài chưa xong (mã ${code})`), { log }) : null));
  });
}
const tail = (log, n = 12) => log.replace(/\x1b\[[\d;]*m/g, '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^(warning|npm (warn|notice))/i.test(l)).slice(-n).join('\n').slice(-900);
function close(id) { const s = live.get(id); if (s) { live.delete(id); s.close(); } }
const stop = () => { if (once) once(); live.forEach((s) => s.stop && s.stop()); };
const closeAll = () => { if (once) once(); [...live.keys()].forEach(close); };

// Đổi kết quả thành chữ và tệp: ảnh nhúng, địa chỉ tải, hoặc đường dẫn tệp mà phần mềm trên máy vừa xuất
const LOCAL = /(?:(?<![A-Za-z])[A-Za-z]:[\\/][^\r\n"'<>|?*]+?|\/(?:Users|home|tmp|var|mnt|Volumes)\/[^\r\n"'<>|]+?)\.(?:mp4|mov|webm|png|jpe?g|webp|gif|mp3|wav|m4a)\b/gi;
async function collect(res, { dir, name, local, onProgress = () => {} }) {
  const texts = [];
  const files = [];
  const urls = [];
  const seen = new Set();
  for (const c of [].concat(res.content || [])) {
    if (!c) continue;
    if (c.type === 'text') texts.push(String(c.text || ''));
    else if ((c.type === 'image' || c.type === 'audio') && c.data) files.push(hub._test.saveBytes(Buffer.from(c.data, 'base64'), dir, name, c.mimeType));
    else if (c.type === 'resource' && c.resource) { if (c.resource.blob) { try { files.push(hub._test.saveBytes(Buffer.from(c.resource.blob, 'base64'), dir, name, c.resource.mimeType)); } catch (_) { /* tệp không phải hình, tiếng */ } } else if (c.resource.text) texts.push(String(c.resource.text)); } else if (c.type === 'resource_link' && /^https:/.test(c.uri || '') && /^(image|video|audio)\//.test(c.mimeType || '')) urls.push(c.uri);
  }
  const text = texts.join('\n').trim();
  if (!res.isError) {
    const from = [res.structuredContent];
    for (const t of texts) { try { from.push(JSON.parse(t)); } catch (_) { from.push(t.match(/https:\/\/[^\s"'<>)\]]+\.(?:mp4|webm|mov|png|jpe?g|webp|gif|mp3|wav|m4a)(?:\?[^\s"'<>)\]]*)?/gi) || []); } }
    for (const j of from) for (const k of ['video', 'image', 'audio']) { const l = hub._test.findMedia(j, k).filter((u) => /^https:/.test(u)); if (l.length) { urls.push(...l); break; } }
    for (const u of [...new Set(urls)].slice(0, 6)) { try { files.push(await hub._test.grab('Máy chủ', u, dir, name, { onValue: (v) => onProgress('Đang tải về', v) })); } catch (_) { /* không tải được thì vẫn còn chữ */ } }
    if (local && !files.length) for (const m of `${text}\n${JSON.stringify(res.structuredContent || '').replace(/\\\\/g, '\\')}`.matchAll(LOCAL)) {
      const f = path.resolve(m[0]);
      if (seen.has(f) || seen.size > 5) continue;
      seen.add(f);
      try { if (fs.statSync(f).size > 200) { fs.mkdirSync(dir, { recursive: true }); const to = path.join(dir, `${path.basename(f, path.extname(f)).replace(/[^\p{L}\p{N} _-]/gu, '_').slice(0, 40)}_${Date.now()}${path.extname(f).toLowerCase()}`); fs.copyFileSync(f, to); files.push({ filePath: to, kind: /\.(mp4|mov|webm)$/i.test(to) ? 'video' : /\.(mp3|wav|m4a)$/i.test(to) ? 'audio' : 'image' }); } } catch (_) { /* tệp không còn */ }
    }
  }
  return { text: text.slice(0, 20000), files };
}
async function call(id, tool, args, { dir, onProgress = () => {} }) {
  const s = live.get(id);
  if (!s) throw new Error('Chưa kết nối máy chủ này');
  const t = s.tools.find((x) => x.name === tool);
  if (!t) throw new Error(`Máy chủ không có công cụ ${tool}`);
  const miss = (t.schema.required || []).filter((k) => (args || {})[k] === undefined || (args || {})[k] === '');
  if (miss.length) throw new Error(`Còn thiếu: ${miss.join(', ')}`);
  const p = s.ask('tools/call', { name: tool, arguments: args || {} }, 30 * 60000, onProgress);
  s.running = s.last;
  const res = await p.finally(() => { s.running = 0; });
  const out = await collect(res, { dir, name: t.title, local: !s.cfg.url, onProgress });
  if (res.isError) throw new Error(out.text.replace(/\s+/g, ' ').slice(0, 300) || 'Công cụ báo lỗi');
  return { ok: true, ...out };
}
const status = () => Object.fromEntries([...live].map(([id, s]) => [id, { name: s.info.title || s.info.name || s.cfg.name, tools: s.tools }]));

module.exports = { setup, parse, connect, call, prep, stop, close, closeAll, status, _test: { plan, which, collect, words, live } };
