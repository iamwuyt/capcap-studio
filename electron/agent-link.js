// Nối FrameLab với Claude, Gemini, Antigravity trên máy: dò phần mềm đã cài, ghi cấu hình MCP mà không đụng tới máy chủ khác
const fs = require('fs');
const path = require('path');

const NAME = 'framelab';
const has = (f) => { try { return Boolean(f) && fs.existsSync(f); } catch (_) { return false; } };
const kids = (d, re) => { try { return fs.readdirSync(d).some((n) => re.test(n)); } catch (_) { return false; } };
// env: { home, appData, localAppData, programFiles, platform }
function find(env) {
  const { home, appData, localAppData, programFiles, platform } = env;
  const J = (b, ...r) => (b ? path.join(b, ...r) : '');
  const win = platform === 'win32';
  const mac = platform === 'darwin';
  return {
    claude: [J(appData, 'Claude'), win && J(localAppData, 'AnthropicClaude'), mac && '/Applications/Claude.app'].some(has) || (win && kids(J(localAppData, 'Packages'), /^Claude_/i)),
    gemini: [win && J(localAppData, 'Google', 'Gemini'), win && J(localAppData, 'Programs', 'Gemini'), win && J(programFiles, 'Google', 'Gemini'), mac && '/Applications/Gemini.app', J(home, '.gemini', 'settings.json')].some(has) || (win && kids(J(localAppData, 'Packages'), /gemini/i)),
    antigravity: [win && J(localAppData, 'Programs', 'Antigravity'), win && J(programFiles, 'Antigravity'), mac && '/Applications/Antigravity.app', J(appData, 'Antigravity'), J(home, '.gemini', 'config'), J(home, '.gemini', 'antigravity'), J(home, '.antigravity')].some(has)
  };
}
const configOf = (home) => path.join(home, '.gemini', 'config', 'mcp_config.json');
const readCfg = (file) => {
  if (!has(file)) return {};
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim();
  if (!raw) return {};
  let v;
  try { v = JSON.parse(raw); } catch (_) { throw new Error(`Tệp ${path.basename(file)} đang hỏng nên app không sửa vào`); }
  if (!v || typeof v !== 'object' || Array.isArray(v) || (v.mcpServers !== undefined && (!v.mcpServers || typeof v.mcpServers !== 'object' || Array.isArray(v.mcpServers)))) throw new Error(`Tệp ${path.basename(file)} có dạng lạ nên app không sửa vào`);
  return v;
};
// Thêm hoặc cập nhật đúng một mục framelab; cất bản cũ trước khi ghi, giữ nguyên mọi mục khác
function join(file, server) {
  const cfg = readCfg(file);
  const old = (cfg.mcpServers || {})[NAME];
  const next = { ...(old && typeof old === 'object' ? old : {}), ...server };
  if (JSON.stringify(old) === JSON.stringify(next)) return { changed: false };
  let backup = '';
  if (has(file)) {
    backup = `${file}.framelab-luu`;
    if (has(backup)) backup = `${file}.${Date.now()}.framelab-luu`;
    fs.copyFileSync(file, backup);
    const dir = path.dirname(file);
    fs.readdirSync(dir).filter((n) => n.startsWith(path.basename(file)) && /\.\d+\.framelab-luu$/.test(n)).sort().slice(0, -3).forEach((n) => fs.rmSync(path.join(dir, n), { force: true }));
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify({ ...cfg, mcpServers: { ...(cfg.mcpServers || {}), [NAME]: next } }, null, 2)}\n`);
  try { fs.renameSync(tmp, file); } catch (_) { fs.copyFileSync(tmp, file); fs.rmSync(tmp, { force: true }); }
  return { changed: true, backup };
}
const joined = (file) => { try { return Boolean((readCfg(file).mcpServers || {})[NAME]); } catch (_) { return false; } };
// Máy chủ MCP đặt ở thư mục cầu nối nên app cập nhật hay dời chỗ vẫn chạy đúng
function install(bridgeDir) {
  const dir = path.join(bridgeDir, 'mcp');
  fs.mkdirSync(dir, { recursive: true });
  for (const n of ['server.js', 'actions.js']) {
    const to = path.join(dir, n);
    const now = fs.readFileSync(path.join(__dirname, 'connect-bridge', n));
    if (!has(to) || !fs.readFileSync(to).equals(now)) fs.writeFileSync(to, now);
  }
  return path.join(dir, 'server.js');
}
// Chạy máy chủ bằng chính FrameLab ở chế độ Node nên máy không cần cài Node
const serverOf = ({ exec, script, bridgeDir, agent }) => ({ command: exec, args: [script], env: { ELECTRON_RUN_AS_NODE: '1', FRAMELAB_BRIDGE_DIR: bridgeDir, FRAMELAB_AGENT: agent } });
// Agent nào đang mở: máy chủ MCP ghi tệp nhỏ kèm mã tiến trình trong agents/
function online(bridgeDir) {
  const dir = path.join(bridgeDir, 'agents');
  const out = [];
  let names = [];
  try { names = fs.readdirSync(dir); } catch (_) { return out; }
  for (const n of names.filter((x) => /\.json$/.test(x))) {
    const f = path.join(dir, n);
    try {
      const a = JSON.parse(fs.readFileSync(f, 'utf8'));
      let alive = true;
      try { process.kill(a.pid, 0); } catch (e) { alive = e.code === 'EPERM'; }
      if (alive) out.push({ session: String(a.session), agent: String(a.agent) }); else fs.rmSync(f, { force: true });
    } catch (_) { /* đang ghi dở */ }
  }
  return out;
}
module.exports = { find, join, joined, install, serverOf, online, configOf, NAME };
