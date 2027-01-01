// Skill FrameLab cho Gemini, Claude, Antigravity: ghép phần viết sẵn với danh sách lấy từ chính app đang chạy
const fs = require('fs');
const path = require('path');
const zip = require('./zip');

const NAME = 'framelab';
const MARK = '.framelab-skill'; // thư mục có tệp này là do app tạo, được phép ghi đè
const SRC = path.join(__dirname, 'connect-bridge', 'skill-nguon');
const read = (n) => fs.readFileSync(path.join(SRC, n), 'utf8').replace(/\r\n/g, '\n');
const line = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/\|/g, '/').trim();

function toolsDoc(tools) {
  const groups = [...new Set(tools.map((t) => t.group))];
  return `# Công cụ của run_tool\n\nGọi: \`{"type": "run_tool", "tool": "<mã>", "options": {...}, "action": "<nếu có>", "clipId": "<clip>"}\`. Công cụ cần khoanh vùng thì thêm \`region: {x, y, w, h}\` theo phần của khung hình, 0 đến 1.\n\n${groups.map((g) => `## ${g}\n\n${tools.filter((t) => t.group === g).map((t) => {
    const rows = Object.entries(t.options || {}).filter(([k]) => k !== 'undefined').map(([k, v]) => `  - \`${k}\`: ${line(t.id === 'mimvox' && k === 'voice' ? 'mã giọng, xem list_extras {kind: "tool", query: "mimvox"}' : v).slice(0, 420)}`);
    return `- **${t.id}** ${line(t.name)}${t.region ? ' (cần region)' : ''}${t.note ? `. ${line(t.note)}` : ''}${t.actions && t.actions.length > 1 ? `\n  - action: ${t.actions.map(line).join(', ')}` : ''}${rows.length ? `\n${rows.join('\n')}` : ''}`;
  }).join('\n')}`).join('\n\n')}\n`;
}
const formsDoc = (forms) => [...new Set(forms.map((f) => f.group))].map((g) => `**${line(g)}**\n\n${forms.filter((f) => f.group === g).map((f) => `- \`${f.id}\` ${line(f.name)}, khoảng ${f.secs} giây. ${line(f.how)}. Mẫu cảnh: ${f.order.map((o) => `\`${o.split(':')[0]}\``).filter((x, i, a) => a.indexOf(x) === i).join(', ')}`).join('\n')}`).join('\n\n');

// data: { tools, forms } từ giao diện; bridge: đường dẫn thật trên máy, bản trên GitHub ghi tên chung
function build(data, { version, bridge = 'connect-bridge (trong thư mục dữ liệu FrameLab)' }) {
  const { ACTIONS } = require('./connect-bridge/actions.js');
  const fill = (t) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => ({ VERSION: version, BRIDGE: bridge, TOOLS: data.tools.length, COUNT: data.forms.length, FORMS: formsDoc(data.forms) }[k] ?? ''));
  return new Map([
    ['SKILL.md', fill(read('SKILL.md'))],
    ['references/cong-thuc.md', fill(read('cong-thuc.md'))],
    ['references/lenh.md', `# Mọi lệnh của FrameLab\n\n${ACTIONS}\n`],
    ['references/cong-cu.md', toolsDoc(data.tools)]
  ]);
}
function put(dir, files) {
  for (const [n, text] of files) {
    const f = path.join(dir, ...n.split('/'));
    let old = null;
    try { old = fs.readFileSync(f, 'utf8'); } catch (_) { /* chưa có */ }
    if (old === text) continue;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text, 'utf8');
  }
  fs.writeFileSync(path.join(dir, MARK), 'FrameLab tự cập nhật thư mục này\n');
}
// Chỗ từng phần mềm đọc skill chung cho mọi dự án
const homes = (home) => ({ antigravity: path.join(home, '.gemini', 'config', 'skills', NAME), gemini: path.join(home, '.gemini', 'skills', NAME), claude: path.join(home, '.claude', 'skills', NAME) });
const has = (f) => { try { return fs.existsSync(f); } catch (_) { return false; } };
// Người dùng đã tự đặt skill cùng tên thì để yên
const ours = (dir) => !has(dir) || has(path.join(dir, MARK));

// Bản trong thư mục cầu nối, kèm tệp zip để tải lên ứng dụng Claude
function publish(root, files) {
  const dir = path.join(root, 'skill', NAME);
  put(dir, files);
  const pack = zip.write([...files].map(([n, t]) => [`${NAME}/${n}`, t]));
  const file = path.join(root, 'skill', `${NAME}-skill.zip`);
  if (!has(file) || !fs.readFileSync(file).equals(pack)) fs.writeFileSync(file, pack);
  return dir;
}
// found: phần mềm có trên máy. Trả tên các nơi đã cài
function install(home, files, found) {
  const done = [];
  for (const [id, dir] of Object.entries(homes(home))) {
    if (!found[id] || !ours(dir)) continue;
    try { put(dir, files); done.push(id); } catch (_) { /* thư mục bị khóa thì bỏ qua, bản trong connect-bridge vẫn dùng được */ }
  }
  return done;
}
// Đã cài từ trước thì cập nhật theo bản app mới
const refresh = (home, files) => { const on = Object.fromEntries(Object.entries(homes(home)).map(([id, dir]) => [id, has(path.join(dir, MARK))])); return install(home, files, on); };
module.exports = { build, publish, install, refresh, homes, NAME, MARK };
