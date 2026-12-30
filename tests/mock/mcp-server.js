// Máy chủ MCP giả chạy bằng lệnh: đủ công cụ trả chữ, ảnh nhúng, đường dẫn tệp, lỗi, tắt ngang và treo
const fs = require('fs');
const [,, dir, how] = process.argv;
const out = (m) => process.stdout.write(`${JSON.stringify(m)}\n`);
if (how === 'chet') { fs.writeSync(2, 'ModuleNotFoundError: No module named bpy\n'); process.exit(3); }
process.stdout.write('Starting server...\n');
const text = (t, more = {}) => ({ content: [{ type: 'text', text: t }], ...more });
const TOOLS = [
  { name: 'render_scene', title: 'Kết xuất cảnh', description: 'Kết xuất cảnh ra tệp', inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'Tên cảnh' }, samples: { type: 'integer', default: 64 }, engine: { type: 'string', enum: ['EEVEE', 'CYCLES'], default: 'EEVEE' }, transparent: { type: 'boolean' }, layers: { type: 'array', items: { type: 'string' } } } } },
  { name: 'get_image', description: 'Ảnh nhúng', inputSchema: { type: 'object', properties: {} } },
  { name: 'boom', description: 'Báo lỗi', inputSchema: { type: 'object', properties: {} } },
  { name: 'die', description: 'Tắt ngang', inputSchema: { type: 'object', properties: {} } },
  { name: 'slow', description: 'Chạy lâu', inputSchema: { type: 'object', properties: {} } },
  { name: 'env', description: 'Xem biến', inputSchema: { type: 'object', properties: {} } }
];
let buf = '';
process.stdin.on('data', (d) => {
  buf += d;
  const l = buf.split('\n'); buf = l.pop();
  for (const x of l) if (x.trim()) on(JSON.parse(x));
});
process.stdin.on('end', () => process.exit(0));
function on(m) {
  if (m.id === undefined) { if (m.method === 'notifications/cancelled') fs.appendFileSync(`${dir}/huy.txt`, 'x'); return; }
  if (!m.method) { fs.writeFileSync(`${dir}/ping.txt`, JSON.stringify(m)); return; }
  const ok = (result) => out({ jsonrpc: '2.0', id: m.id, result });
  if (m.method === 'initialize') { ok({ protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'gia', title: 'Máy chủ giả' } }); out({ jsonrpc: '2.0', id: 900, method: 'ping' }); return; }
  if (m.method === 'tools/list') { ok(m.params.cursor ? { tools: TOOLS.slice(3) } : { tools: TOOLS.slice(0, 3), nextCursor: 'b' }); return; }
  if (m.method !== 'tools/call') { out({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'no' } }); return; }
  const { name, arguments: a, _meta } = m.params;
  if (name === 'render_scene') { out({ jsonrpc: '2.0', method: 'notifications/progress', params: { progressToken: _meta.progressToken, progress: 1, total: 2, message: 'Đang kết xuất' } }); setTimeout(() => ok(text(`Xong ${a.name} ${typeof a.samples} ${JSON.stringify(a.layers || null)}. Saved to ${dir}/ket xuat.png`)), 80); }
  else if (name === 'get_image') ok({ content: [{ type: 'image', data: fs.readFileSync(`${dir}/ket xuat.png`).toString('base64'), mimeType: 'image/png' }] });
  else if (name === 'boom') ok(text('Cannot connect to Blender', { isError: true }));
  else if (name === 'die') process.exit(9);
  else if (name === 'env') ok(text(String(process.env.MA_RIENG || '')));
}
