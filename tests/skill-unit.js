// Skill FrameLab: cài đúng chỗ, không đè skill người dùng tự viết, cập nhật theo bản mới, đọc được qua máy chủ MCP
const assert = require('assert');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Kit = require('../electron/skill-kit');
const zip = require('../electron/zip');

const DATA = { tools: [{ id: 'dung-reel', name: 'Dựng reel', group: 'Dựng nhanh', options: { cut: 'Cắt: true, false' }, actions: ['run (Chạy)', 'x (Y)'] }, { id: 'mimvox', name: 'Giọng', group: 'Mở rộng', options: { voice: 'giong-rieng-cua-toi (Tên thật)' } }], forms: [{ id: 'meo', name: 'Mẹo', group: 'Mạng xã hội', secs: 20, how: 'x', order: ['mo-dau: a', 'mo-dau: b'] }] };
module.exports = async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill Việt '));
  try {
    const files = Kit.build(DATA, { version: '9.9.9', bridge: 'D:\\FrameLab\\connect-bridge' });
    const main = files.get('SKILL.md');
    assert(/^---\nname: framelab\ndescription: .{80,1024}\n---\n/.test(main), 'đầu tệp đúng chuẩn skill');
    assert(main.includes('D:\\FrameLab\\connect-bridge') && main.includes('9.9.9') && main.split('\n').length < 500);
    for (const [n, t] of files) assert(!/\{\{|undefined|\[object/.test(t), n);
    assert(!files.get('references/cong-cu.md').includes('giong-rieng-cua-toi'), 'giọng riêng của người dùng không nằm trong skill');
    const all = { antigravity: true, gemini: true, claude: true };
    assert.deepStrictEqual(Kit.install(home, files, { antigravity: true, gemini: false, claude: true }), ['antigravity', 'claude']);
    assert(fs.existsSync(path.join(home, '.gemini', 'config', 'skills', 'framelab', 'SKILL.md')) && !fs.existsSync(path.join(home, '.gemini', 'skills')));
    // Skill cùng tên do người dùng tự viết thì để yên
    const mine = path.join(home, '.gemini', 'skills', 'framelab', 'SKILL.md');
    fs.mkdirSync(path.dirname(mine), { recursive: true }); fs.writeFileSync(mine, 'của tôi');
    assert.deepStrictEqual(Kit.install(home, files, all), ['antigravity', 'claude']);
    assert.strictEqual(fs.readFileSync(mine, 'utf8'), 'của tôi');
    assert.deepStrictEqual(Kit.refresh(home, Kit.build(DATA, { version: '10.0.0', bridge: 'X' })), ['antigravity', 'claude']);
    assert(fs.readFileSync(path.join(home, '.claude', 'skills', 'framelab', 'SKILL.md'), 'utf8').includes('10.0.0'));

    const root = path.join(home, 'connect-bridge');
    Kit.publish(root, files); Kit.publish(root, files);
    const pack = zip.read(fs.readFileSync(path.join(root, 'skill', 'framelab-skill.zip')));
    assert.strictEqual(pack.get('framelab/SKILL.md').toString(), main);
    assert([...pack.keys()].every((k) => k.startsWith('framelab/')));
    // Cấu hình nối từ trước còn ghi tên thư mục cũ: máy chủ tự tìm sang tên mới
    for (const dir of [root, path.join(home, '_gemini_bridge')]) {
      const c = spawn(process.execPath, [path.join(__dirname, '..', 'electron', 'connect-bridge', 'server.js')], { env: { ...process.env, FRAMELAB_BRIDGE_DIR: dir, NODE_OPTIONS: '' } });
      const got = await new Promise((ok, no) => { let b = ''; const t = setTimeout(() => no(new Error('máy chủ không trả lời')), 8000); c.stdout.on('data', (d) => { b += d; const l = b.split('\n').find((x) => x.includes('"id":2')); if (l) { clearTimeout(t); ok(JSON.parse(l)); } });
        c.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })}\n${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'framelab_guide', arguments: { part: 'cong-thuc' } } })}\n`); });
      c.kill();
      assert(got.result.content[0].text.startsWith('# Công thức dựng trong FrameLab'), JSON.stringify(got).slice(0, 200));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }

  // Lệnh mẫu trong skill phải là JSON đúng và chỉ dùng lệnh app có
  const { ALLOWED } = require('../electron/connect-bridge/actions.js');
  const text = ['SKILL.md', 'cong-thuc.md'].map((n) => fs.readFileSync(path.join(__dirname, '..', 'electron', 'connect-bridge', 'skill-nguon', n), 'utf8')).join('\n');
  for (const m of text.matchAll(/```json\n([\s\S]*?)```/g)) for (const a of JSON.parse(m[1])) assert(ALLOWED.includes(a.type), a.type);
  const known = new Set([...ALLOWED, 'run_tool']);
  for (const m of text.matchAll(/`([a-z]+_[a-z_]+)(?= [{`]| \{|`| [a-z-]+`| [a-z-]+ \{)/g)) assert(known.has(m[1]) || /^framelab_/.test(m[1]), `lệnh lạ trong skill: ${m[1]}`);
  console.log('OK skill FrameLab cho Gemini, Claude, Antigravity');
};
