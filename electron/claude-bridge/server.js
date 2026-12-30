#!/usr/bin/env node
// FrameLab cho Claude Desktop: máy chủ MCP qua stdio, không cần thư viện ngoài.
// Dùng chung thư mục cầu nối với Gemini: ghi lệnh vào commands, đọc kết quả ở results.
const fs = require('fs');
const path = require('path');

const ROOT = process.env.FRAMELAB_BRIDGE_DIR || process.env.CAPCAP_BRIDGE_DIR || '';
const VERSION = process.env.FRAMELAB_VERSION || process.env.CAPCAP_VERSION || '1.0.0';
const WAIT_MS = Number(process.env.FRAMELAB_WAIT_MS) || 50000;
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

// Lấy danh sách lệnh của đúng bản FrameLab đang chạy, nên app cập nhật thì không phải cài lại tiện ích
const own = require('./actions.js');
function commands() {
  try { const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'lenh.json'), 'utf8')); if (c.text && Array.isArray(c.allowed)) return c; } catch (_) { /* app bản cũ hoặc chưa mở */ }
  return { text: own.ACTIONS, allowed: own.ALLOWED };
}

const tools = () => [
  {
    name: 'framelab_state',
    description: 'Xem dự án đang mở trong FrameLab: các clip trên dòng thời gian, kho phương tiện, thời lượng, vị trí đầu phát. Gọi trước khi chỉnh sửa để biết clipId.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_edit',
    description: `Dựng, sửa và xuất video ngay trong FrameLab bằng một chuỗi thao tác, người dùng thấy từng bước và hoàn tác được. Dùng công cụ này cho mọi yêu cầu dựng video khi FrameLab đang mở, thay vì tự dựng bằng ffmpeg.\n${commands().text}`,
    inputSchema: {
      type: 'object',
      properties: {
        actions: { type: 'array', minItems: 1, maxItems: 300, items: { type: 'object', properties: { type: { type: 'string' } }, required: ['type'] } },
        label: { type: 'string', description: 'Câu ngắn hiện cho người dùng thấy đang làm gì' },
        atomic: { type: 'boolean', description: 'true: có thao tác lỗi thì trả lại như trước' }
      },
      required: ['actions']
    }
  },
  {
    name: 'framelab_snapshot',
    description: 'Chụp khung hình xem trước tại một mốc thời gian (giây) để kiểm tra bố cục.',
    inputSchema: { type: 'object', properties: { time: { type: 'number' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_review',
    description: 'Xem lại cả bản dựng: trả ảnh ghép các mốc và danh sách lỗi (chữ đè hình, chữ đè chữ, khó đọc, khung đen, nhạc lệch nhịp, nhạc dài hơn hình...). BẮT BUỘC gọi sau khi dựng xong. Tự nhìn ảnh, sửa lỗi, xem lại, rồi hỏi người dùng trong đoạn chat trước khi xuất.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_search',
    description: 'Tìm tài nguyên dùng được ngay: nhạc, âm thanh, nhãn dán, phông, motion, hiệu ứng chữ, hiệu ứng, chuyển tiếp, bộ lọc, Kho chung của người dùng. Trả về mã để đưa vào add_clip {asset} hoặc thuộc tính tương ứng.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Từ khóa tiếng Việt hoặc tiếng Anh' }, kind: { type: 'string', enum: ['media', 'music', 'sfx', 'sticker', 'font', 'motion', 'text_motion', 'text_effect', 'effect', 'transition', 'filter', 'overlay', 'bg', 'photo', 'video'] }, limit: { type: 'number' }, maxDuration: { type: 'number' }, minDuration: { type: 'number' }, online: { type: 'boolean' } }, required: ['query'] },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_catalog',
    description: 'Tìm chuyển tiếp, hiệu ứng hoặc bộ lọc màu có trong FrameLab. Gọi trước khi nói rằng FrameLab không có một kiểu nào đó.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['transition', 'effect', 'filter'] }, query: { type: 'string', description: 'Từ khóa trong tên hoặc nhóm; bỏ trống để lấy hết' } }, required: ['kind'] },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_extras',
    description: 'Tra tab Mở rộng của FrameLab trước khi dựng: template (cảnh mẫu và ô chữ), style (phong cách), shot (cú máy), form (40 dạng video), tool (mọi công cụ chạy được bằng run_tool), pixel (hiệu ứng pixel), platform (nền tảng tạo ảnh, video, giọng và máy chủ MCP đã nối), guide (cách tự viết html cho create_scene). Đọc guide trước khi viết cảnh html lần đầu.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['template', 'style', 'shot', 'form', 'tool', 'pixel', 'platform', 'guide'] }, query: { type: 'string' }, limit: { type: 'number' } }, required: ['kind'] },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_scene_look',
    description: 'Xem thử một cảnh chuyển động trước khi đặt hoặc cảnh đã đặt: trả ảnh ghép các mốc và lỗi (chữ tràn, chữ đè, khung trống, mã lỗi). Dùng clipId cho cảnh đã có trên dòng thời gian, hoặc gửi html / template kèm values, style, secs.',
    inputSchema: { type: 'object', properties: { clipId: { type: 'string' }, html: { type: 'string' }, template: { type: 'string' }, values: { type: 'object' }, style: { type: 'string' }, secs: { type: 'number' }, transparent: { type: 'boolean' }, times: { type: 'array', items: { type: 'number' }, maxItems: 12 } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_result',
    description: 'Lấy kết quả của lệnh chạy lâu (ví dụ xuất video) theo id mà framelab_edit đã trả về.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    annotations: { readOnlyHint: true }
  }
];

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (_) { return null; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (t, isError = false) => ({ content: [{ type: 'text', text: typeof t === 'string' ? t : JSON.stringify(t) }], ...(isError ? { isError: true } : {}) });

function appRunning() {
  const info = readJson('bridge-info.json');
  if (!info || !info.active) return false;
  try { process.kill(info.pid, 0); return true; } catch (err) { return err.code === 'EPERM'; }
}
const needApp = () => { if (!appRunning()) throw new Error('FrameLab chưa mở. Nhờ người dùng mở FrameLab rồi thử lại.'); };

function send(actions, label, more = {}) {
  needApp();
  const id = `claude_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const file = path.join(ROOT, 'commands', `${id}.json`);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify({ id, agent: 'Claude', label: String(label || '').slice(0, 80), actions, ...more }));
  fs.renameSync(`${file}.tmp`, file);
  return id;
}

async function waitResult(id, ms) {
  const end = Date.now() + ms;
  for (;;) {
    const r = readJson(path.join('results', `res_${id}.json`));
    if (r || Date.now() > end) return r;
    await sleep(50);
  }
}

function describe(id, r) {
  if (!r) {
    const st = readJson('state.json') || {};
    const paused = st.agentVisual === 'paused' ? ' Người dùng đã dừng Agent; lệnh đã xếp hàng và tự chạy khi họ bấm lại ô Agent. Nhắc họ bấm, không dựng ngoài FrameLab.' : '';
    return text(`Lệnh ${id} vẫn đang chạy.${paused} Gọi framelab_result với id này để lấy kết quả.`);
  }
  if (!r.ok) return text(r.error || 'FrameLab báo lỗi', true);
  const s = r.stateSummary || {};
  return text({ failed: r.failed, results: (r.results || []).map((x) => ({ ...x, ok: x.ok ? undefined : false })), logs: r.results ? undefined : r.logs, refs: r.refs, warnings: r.warnings, exports: (r.artifacts || {}).exports, totalDuration: s.totalDuration, clips: s.clips });
}

async function callTool(name, args = {}) {
  name = String(name || '').replace(/^capcap_/, 'framelab_'); // tên công cụ trước v1.34
  if (!ROOT) throw new Error('Thiếu thư mục cầu nối. Bấm lại Kết nối Claude trong FrameLab.');
  if (name === 'framelab_state') {
    needApp();
    return text(readJson('state.json') || 'Chưa có dự án nào đang mở');
  }
  if (name === 'framelab_edit') {
    const actions = Array.isArray(args.actions) ? args.actions : [];
    if (!actions.length) throw new Error('Thiếu actions');
    const { allowed } = commands();
    const bad = actions.find((a) => !a || !allowed.includes(String(a.type)));
    if (bad) throw new Error(`Không có thao tác "${bad && bad.type}"`);
    const id = send(actions, args.label, args.atomic ? { atomic: true } : {});
    return describe(id, await waitResult(id, WAIT_MS));
  }
  if (name === 'framelab_snapshot') {
    const id = send([{ type: 'capture_snapshot', ...(Number.isFinite(args.time) ? { time: args.time } : {}), filename: `claude_${Date.now()}.jpg` }], 'Claude đang xem khung hình');
    const r = await waitResult(id, WAIT_MS);
    const shot = r && r.ok && r.artifacts && r.artifacts.snapshots[0];
    if (!shot) return describe(id, r);
    const file = path.join(ROOT, 'snapshots', path.basename(String(shot).replace(/\\/g, '/')));
    return { content: [{ type: 'image', data: fs.readFileSync(file).toString('base64'), mimeType: 'image/jpeg' }] };
  }
  if (name === 'framelab_review') {
    const id = send([{ type: 'review_video' }], 'Claude đang xem lại bản dựng', { stepDelayMs: 0 });
    const r = await waitResult(id, WAIT_MS);
    const rep = r && r.ok && r.results && r.results[0];
    if (!rep || !rep.ok) return describe(id, r);
    const out = [{ type: 'text', text: JSON.stringify({ summary: rep.summary, issues: rep.issues, music: rep.music, next: rep.next }) }];
    try { out.push({ type: 'image', data: fs.readFileSync(path.join(ROOT, 'snapshots', path.basename(String(rep.sheet).replace(/\\/g, '/')))).toString('base64'), mimeType: 'image/jpeg' }); } catch (_) { /* vẫn còn phần chữ */ }
    return { content: out };
  }
  if (name === 'framelab_search') {
    const id = send([{ type: 'search_assets', ...args }], 'Claude đang tìm tài nguyên', { stepDelayMs: 0 });
    const r = await waitResult(id, WAIT_MS);
    const hit = r && r.ok && r.results && r.results[0];
    if (!hit) return describe(id, r);
    if (!hit.ok) return text(hit.msg || 'Không tìm được', true);
    return text(hit.items.length ? `${hit.total} mục\n${hit.items.map((x) => [x.id, x.name, x.group, x.duration ? `${x.duration}s` : '', x.from].filter(Boolean).join(' | ')).join('\n')}` : `Không có mục nào khớp. Các nhóm: ${(hit.groups || []).join(', ')}`);
  }
  if (name === 'framelab_extras') {
    const id = send([{ type: 'list_extras', ...args }], 'Claude đang tra tab Mở rộng', { stepDelayMs: 0 });
    const r = await waitResult(id, WAIT_MS);
    const hit = r && r.ok && r.results && r.results[0];
    if (!hit) return describe(id, r);
    if (!hit.ok) return text(hit.msg || 'Không tra được', true);
    return text(hit.text || `${hit.total} mục\n${(hit.items || []).map((x) => JSON.stringify(x)).join('\n')}`);
  }
  if (name === 'framelab_scene_look') {
    const id = send([{ type: 'review_scene', ...args }], 'Claude đang xem thử cảnh', { stepDelayMs: 0 });
    const r = await waitResult(id, WAIT_MS);
    const rep = r && r.ok && r.results && r.results[0];
    if (!rep || !rep.ok) return rep ? text(rep.msg || 'Không xem được cảnh', true) : describe(id, r);
    const out = [{ type: 'text', text: JSON.stringify({ issues: rep.issues || [], notes: rep.notes, msg: rep.msg }) }];
    try { out.push({ type: 'image', data: fs.readFileSync(path.join(ROOT, 'snapshots', path.basename(String(rep.sheet).replace(/\\/g, '/')))).toString('base64'), mimeType: 'image/jpeg' }); } catch (_) { /* vẫn còn phần chữ */ }
    return { content: out };
  }
  if (name === 'framelab_catalog') {
    const cat = readJson('catalog.json');
    if (!cat) throw new Error('Chưa có danh mục. Nhờ người dùng cập nhật rồi mở lại FrameLab.');
    const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
    const words = plain(args.query).split(/\s+/).filter(Boolean);
    const list = cat[args.kind];
    if (!list) throw new Error('kind phải là transition, effect hoặc filter');
    const hit = list.filter(([id, title, group]) => { const hay = plain(`${id} ${title} ${group}`); return words.every((w) => hay.includes(w)); });
    return text(hit.length ? hit.map(([id, title, group]) => `${id} = ${title} [${group}]`).join('\n') : `Không có tên nào chứa "${args.query}". Các nhóm: ${[...new Set(list.map((x) => x[2]))].join(', ')}`);
  }
  if (name === 'framelab_result') {
    const id = String(args.id || '').replace(/[^\w-]/g, '');
    return describe(id, await waitResult(id, WAIT_MS));
  }
  throw Object.assign(new Error(`Không có công cụ ${name}`), { rpc: -32602 });
}

async function handle(msg) {
  const { method, params = {} } = msg;
  if (method === 'initialize') {
    return {
      protocolVersion: PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[1],
      capabilities: { tools: {} },
      serverInfo: { name: 'framelab', title: 'FrameLab', version: VERSION },
      instructions: 'Điều khiển trình dựng video FrameLab đang mở trên máy. Khi người dùng muốn dựng hay sửa video thì làm trong FrameLab, chỉ dựng ngoài khi họ yêu cầu. Xem framelab_state trước (có agentNote và guide), tìm tài nguyên bằng framelab_search, chỉnh bằng framelab_edit (gộp nhiều thao tác vào một lần gọi), xem một khung bằng framelab_snapshot. Dựng được mọi dạng video, kể cả khi không có cảnh quay: tra framelab_extras (dạng video, cảnh mẫu, phong cách, công cụ, guide), tạo cảnh chuyển động bằng create_scene với template hoặc html tự viết, xem thử bằng framelab_scene_look, dựng trọn video bằng make_video, chạy mọi công cụ của app bằng run_tool. Dựng xong bắt buộc framelab_review, tự nhìn ảnh, sửa lỗi, rồi kể kết quả và hỏi người dùng trong đoạn chat; họ đồng ý mới gửi export_video kèm userSaid là nguyên văn câu đồng ý.'
    };
  }
  if (method === 'ping') return {};
  if (method === 'tools/list') return { tools: tools() };
  if (method === 'tools/call') {
    try {
      return await callTool(params.name, params.arguments);
    } catch (err) {
      if (err.rpc) throw err;
      return text(err.message, true);
    }
  }
  throw Object.assign(new Error(`Không hỗ trợ ${method}`), { rpc: -32601 });
}

const reply = (obj) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...obj })}\n`);
let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch (_) { reply({ id: null, error: { code: -32700, message: 'JSON không hợp lệ' } }); continue; }
    if (msg.id === undefined || !msg.method) continue;
    handle(msg).then((result) => reply({ id: msg.id, result }), (err) => reply({ id: msg.id, error: { code: err.rpc || -32603, message: err.message } }));
  }
});
process.stdin.on('end', () => process.exit(0));
