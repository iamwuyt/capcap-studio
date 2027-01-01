#!/usr/bin/env node
// FrameLab cho Claude Desktop: máy chủ MCP qua stdio, không cần thư viện ngoài.
// Dùng chung thư mục cầu nối với Gemini: ghi lệnh vào commands, đọc kết quả ở results.
const fs = require('fs');
const path = require('path');

// Cấu hình nối từ trước còn ghi tên thư mục cũ thì tự tìm sang tên mới
const given = process.env.FRAMELAB_BRIDGE_DIR || process.env.CAPCAP_BRIDGE_DIR || '';
const moved = /[\\/]_gemini_bridge[\\/]?$/.test(given) ? given.replace(/_gemini_bridge[\\/]?$/, 'connect-bridge') : '';
const ROOT = moved && fs.existsSync(moved) ? moved : given;
const VERSION = process.env.FRAMELAB_VERSION || process.env.CAPCAP_VERSION || '1.0.0';
const WAIT_MS = Number(process.env.FRAMELAB_WAIT_MS) || 50000;
const SESSION_ID = `${process.pid.toString(36)}${Date.now().toString(36).slice(-4)}`;
let agent = process.env.FRAMELAB_AGENT || 'Claude';
const revs = new Map(); // bản dựng mà AI này, hoặc từng subagent, đã xem gần nhất
const WORKER = { worker: { type: 'string', description: 'Chỉ dành cho subagent: tên phần việc do swarm chia, để có con trỏ và làn riêng' } };
const nick = (v) => String(v || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 24);
const session = () => `${agent}-${SESSION_ID}`;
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
    inputSchema: { type: 'object', properties: { ...WORKER } },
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
        atomic: { type: 'boolean', description: 'true: có thao tác lỗi thì trả lại như trước' },
        ...WORKER,
        background: { type: 'boolean', description: 'true: chạy nền, trả mã việc ngay; dùng cho lab, view_media, review_draft, gen_media lâu. Lấy kết quả bằng framelab_result' }
      },
      required: ['actions']
    }
  },
  {
    name: 'framelab_snapshot',
    description: 'Chụp khung hình xem trước tại một mốc thời gian (giây) để kiểm tra bố cục.',
    inputSchema: { type: 'object', properties: { ...WORKER, time: { type: 'number' } } },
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
    inputSchema: { type: 'object', properties: { ...WORKER, query: { type: 'string', description: 'Từ khóa tiếng Việt hoặc tiếng Anh' }, kind: { type: 'string', enum: ['media', 'music', 'sfx', 'sticker', 'font', 'motion', 'text_motion', 'text_effect', 'effect', 'transition', 'filter', 'overlay', 'bg', 'photo', 'video'] }, limit: { type: 'number' }, maxDuration: { type: 'number' }, minDuration: { type: 'number' }, online: { type: 'boolean' }, ratio: { type: 'string', enum: ['doc', 'ngang', '9:16', '16:9', '1:1', '4:5', '4:3'], description: 'Tỉ lệ khung khi tìm photo, video trên mạng' } }, required: ['query'] },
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
    description: 'Tra tab Mở rộng của FrameLab trước khi dựng: template (cảnh mẫu và ô chữ), style (phong cách), shot (cú máy), form (40 dạng video), tool (mọi công cụ chạy được bằng run_tool), pixel (hiệu ứng pixel), platform (nền tảng tạo ảnh, video, giọng và máy chủ MCP đã nối), guide (cách tự viết html cho create_scene), handbook (sổ tay 3D, chuyển động, chữ, máy quay; query là mã bài), skill (kỹ năng người dùng đã bật), channel (gu của kênh), character (nhân vật, sản phẩm), recipe (công thức dựng đã lưu), cost (chi phí tạo bằng AI tháng này). Đọc guide trước khi viết cảnh html lần đầu.',
    inputSchema: { type: 'object', properties: { ...WORKER, kind: { type: 'string', enum: ['template', 'kho', 'trade', 'style', 'shot', 'form', 'tool', 'pixel', 'platform', 'guide', 'handbook', 'skill', 'channel', 'character', 'recipe', 'cost'] }, query: { type: 'string' }, limit: { type: 'number' }, id: { type: 'string', description: 'mã một mẫu trong kho để xem các ô' } }, required: ['kind'] },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_guide',
    description: 'Đọc cẩm nang FrameLab trước khi dựng: quy trình, yêu cầu nào dùng công cụ nào (SKILL), công thức từng dạng video và bảng "người dùng nói gì thì sửa gì" (cong-thuc), mọi lệnh (lenh), mọi công cụ run_tool (cong-cu).',
    inputSchema: { type: 'object', properties: { ...WORKER, part: { type: 'string', enum: ['SKILL', 'cong-thuc', 'lenh', 'cong-cu'], description: 'Mặc định SKILL' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_scene_look',
    description: 'Xem thử một cảnh chuyển động trước khi đặt hoặc cảnh đã đặt: trả ảnh ghép các mốc và lỗi (chữ tràn, chữ đè, khung trống, mã lỗi). Dùng clipId cho cảnh đã có trên dòng thời gian, hoặc gửi html / template kèm values, style, secs.',
    inputSchema: { type: 'object', properties: { ...WORKER, clipId: { type: 'string' }, html: { type: 'string' }, template: { type: 'string' }, values: { type: 'object' }, style: { type: 'string' }, secs: { type: 'number' }, transparent: { type: 'boolean' }, times: { type: 'array', items: { type: 'number' }, maxItems: 12 } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_code',
    description: 'Phòng làm việc riêng của bạn trong dự án: ghi và đọc tệp, chạy JavaScript (canvas, WebGL, three.js, Web Audio) và FFmpeg để làm hình, tiếng, số liệu mà FrameLab chưa có sẵn, rồi đưa kết quả vào Tệp phương tiện. op: list | write {file, text} | read {file} | remove {file} | js {code, libs: ["three","motion"], params, secs} | ffmpeg {args} | import {file, addToTimeline, start}. Trong js có files (list, text, json, blob, write, wav, url), media (list, image, video, seek, audio), params, progress(0..1, chữ); trả về bằng return. args là lệnh ffmpeg như bình thường, tệp trong phòng ghi tên, tệp của dự án ghi media:<mediaId>. Không có mạng, không có lệnh hệ thống.',
    inputSchema: { type: 'object', properties: { ...WORKER, op: { type: 'string', enum: ['list', 'write', 'read', 'remove', 'js', 'ffmpeg', 'import'] }, file: { type: 'string' }, text: { type: 'string' }, append: { type: 'boolean' }, from: { type: 'number' }, code: { type: 'string' }, libs: { type: 'array', items: { type: 'string', enum: ['three', 'motion'] } }, params: { type: 'object' }, args: { type: ['string', 'array'], items: { type: 'string' } }, secs: { type: 'number', description: 'Giới hạn thời gian chạy' }, name: { type: 'string' }, addToTimeline: { type: 'boolean' }, start: { type: 'number' }, background: { type: 'boolean' } }, required: ['op'] }
  },
  {
    name: 'framelab_footage',
    description: 'Xem và nghe tư liệu gốc trước khi cắt: ảnh ghép các mốc (times, hoặc count đều nhau trong from-to), chỗ đổi cảnh, độ to theo thời gian, khoảng lặng, chỗ vỡ tiếng, lời nói (words: true, cần key hoặc Whisper).',
    inputSchema: { type: 'object', properties: { ...WORKER, mediaId: { type: 'string' }, mediaName: { type: 'string' }, times: { type: 'array', items: { type: 'number' }, maxItems: 40 }, count: { type: 'number' }, from: { type: 'number' }, to: { type: 'number' }, words: { type: 'boolean' }, background: { type: 'boolean' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_draft',
    description: 'Dựng bản nháp nhỏ có tiếng rồi trả ảnh các mốc và phần nghe: độ to theo thời gian, khoảng lặng, vỡ tiếng, chỗ nhạc đè lời, lời nói nếu có. Không ghi vào exports. Dùng để kiểm tiếng và chuyển động trước khi hỏi người dùng.',
    inputSchema: { type: 'object', properties: { ...WORKER, from: { type: 'number' }, to: { type: 'number' }, words: { type: 'boolean' }, ask: { type: 'string', description: 'Câu muốn Gemini xem video và trả lời, nếu app có key Gemini' }, background: { type: 'boolean' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'framelab_result',
    description: 'Lấy kết quả của lệnh chạy lâu theo id đã trả về; chưa xong thì trả phần trăm. stop: true để dừng việc đó.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, stop: { type: 'boolean' } }, required: ['id'] }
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
  const id = `${agent.toLowerCase().replace(/[^a-z0-9]/g, '') || 'ai'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const file = path.join(ROOT, 'commands', `${id}.json`);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify({ id, agent, session: session(), ...(more.worker ? { worker: more.worker } : {}), rev: revs.get(more.worker || ''), label: String(label || '').slice(0, 80), actions, ...more }));
  fs.renameSync(`${file}.tmp`, file);
  return id;
}

async function waitResult(id, ms) {
  const end = Date.now() + (ms || 0);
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
    const job = (st.jobs || []).find((j) => j.id === id);
    if (job) return text({ id, name: job.name, note: job.note, percent: job.percent, secs: job.secs, next: 'Gọi lại framelab_result với id này; dừng bằng stop: true' });
    return text(`Lệnh ${id} vẫn đang chạy.${paused} Gọi framelab_result với id này để lấy kết quả.`);
  }
  const s = r.stateSummary || {};
  if (s.rev !== undefined && (r.stale || r.ok)) revs.set(r.worker || '', s.rev);
  if (r.stale) { return text({ error: r.error, rev: s.rev, totalDuration: s.totalDuration, clips: s.clips }, true); }
  if (!r.ok) return text(r.error || 'FrameLab báo lỗi', true);
  if (r.look) return look(r);
  return text({ failed: r.failed, results: (r.results || []).map((x) => ({ ...x, ok: x.ok ? undefined : false })), logs: r.results ? undefined : r.logs, refs: r.refs, warnings: r.warnings, exports: (r.artifacts || {}).exports, totalDuration: s.totalDuration, clips: s.clips });
}

// Kết quả có ảnh: chữ trước, ảnh sau
function look(r) {
  const rep = (r.results || [])[0] || {};
  if (!rep.ok) return text(rep.msg || 'Không xem được', true);
  const { sheet, sheets, type, ok, ...rest } = rep;
  const out = [{ type: 'text', text: JSON.stringify(rest) }];
  for (const f of sheets || (sheet ? [sheet] : [])) try { const n = path.basename(String(f).replace(/\\/g, '/')); out.push({ type: 'image', data: fs.readFileSync(path.join(ROOT, 'snapshots', n)).toString('base64'), mimeType: /\.png$/i.test(n) ? 'image/png' : 'image/jpeg' }); } catch (_) { /* vẫn còn phần chữ */ }
  return { content: out };
}
// Báo cho app biết AI này đang nối: tệp nhỏ kèm mã tiến trình, app tự dọn khi tiến trình tắt
function present() {
  if (!ROOT) return;
  try { fs.mkdirSync(path.join(ROOT, 'agents'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'agents', `${SESSION_ID}.json`), JSON.stringify({ session: session(), agent, pid: process.pid, at: Date.now() })); } catch (_) { /* thư mục chưa có */ }
}
process.on('exit', () => { try { fs.unlinkSync(path.join(ROOT, 'agents', `${SESSION_ID}.json`)); } catch (_) { /* đã dọn */ } });

async function callTool(name, given = {}) {
  const { worker: w, ...args } = given || {};
  const worker = nick(w);
  const post = (actions, label, more = {}) => send(actions, label, { ...more, ...(worker ? { worker } : {}) });
  name = String(name || '').replace(/^capcap_/, 'framelab_'); // tên công cụ trước v1.34
  if (!ROOT) throw new Error('Thiếu thư mục cầu nối. Bấm lại Kết nối Claude trong FrameLab.');
  if (name === 'framelab_state') {
    needApp();
    const st = readJson('state.json');
    if (st) revs.set(worker, st.rev);
    return text(st || 'Chưa có dự án nào đang mở');
  }
  if (name === 'framelab_edit') {
    const actions = Array.isArray(args.actions) ? args.actions : [];
    if (!actions.length) throw new Error('Thiếu actions');
    const { allowed } = commands();
    const bad = actions.find((a) => !a || !allowed.includes(String(a.type)));
    if (bad) throw new Error(`Không có thao tác "${bad && bad.type}"`);
    const id = post(actions, args.label, { ...(args.atomic ? { atomic: true } : {}), ...(args.background ? { background: true } : {}) });
    return describe(id, await waitResult(id, args.background ? 1500 : WAIT_MS));
  }
  const VIEW = { framelab_code: ['lab', 'làm trong phòng riêng'], framelab_footage: ['view_media', 'xem tư liệu'], framelab_draft: ['review_draft', 'xem bản nháp'] }[name];
  if (VIEW) {
    const { background, ...rest } = args;
    const id = post([{ ...rest, type: VIEW[0] }], `${agent} đang ${VIEW[1]}`, { stepDelayMs: 0, look: true, ...(args.op === 'import' ? {} : { background: true }) });
    return describe(id, await waitResult(id, background ? 1500 : WAIT_MS));
  }
  if (name === 'framelab_snapshot') {
    const id = post([{ type: 'capture_snapshot', ...(Number.isFinite(args.time) ? { time: args.time } : {}), filename: `claude_${Date.now()}.jpg` }], `${agent} đang xem khung hình`);
    const r = await waitResult(id, WAIT_MS);
    const shot = r && r.ok && r.artifacts && r.artifacts.snapshots[0];
    if (!shot) return describe(id, r);
    const file = path.join(ROOT, 'snapshots', path.basename(String(shot).replace(/\\/g, '/')));
    return { content: [{ type: 'image', data: fs.readFileSync(file).toString('base64'), mimeType: 'image/jpeg' }] };
  }
  if (name === 'framelab_review') {
    const id = post([{ type: 'review_video' }], `${agent} đang xem lại bản dựng`, { stepDelayMs: 0 });
    const r = await waitResult(id, WAIT_MS);
    const rep = r && r.ok && r.results && r.results[0];
    if (!rep || !rep.ok) return describe(id, r);
    const out = [{ type: 'text', text: JSON.stringify({ summary: rep.summary, issues: rep.issues, music: rep.music, next: rep.next }) }];
    try { out.push({ type: 'image', data: fs.readFileSync(path.join(ROOT, 'snapshots', path.basename(String(rep.sheet).replace(/\\/g, '/')))).toString('base64'), mimeType: 'image/jpeg' }); } catch (_) { /* vẫn còn phần chữ */ }
    return { content: out };
  }
  if (name === 'framelab_search') {
    const id = post([{ type: 'search_assets', ...args }], `${agent} đang tìm tài nguyên`, { stepDelayMs: 0 });
    const r = await waitResult(id, WAIT_MS);
    const hit = r && r.ok && r.results && r.results[0];
    if (!hit) return describe(id, r);
    if (!hit.ok) return text(hit.msg || 'Không tìm được', true);
    return text(hit.items.length ? `${hit.total} mục\n${hit.items.map((x) => [x.id, x.name, x.group, x.duration ? `${x.duration}s` : '', x.from].filter(Boolean).join(' | ')).join('\n')}` : `Không có mục nào khớp. Các nhóm: ${(hit.groups || []).join(', ')}`);
  }
  if (name === 'framelab_guide') {
    const part = ['cong-thuc', 'lenh', 'cong-cu'].includes(args.part) ? `references/${args.part}.md` : 'SKILL.md';
    try { return text(fs.readFileSync(path.join(ROOT, 'skill', 'framelab', ...part.split('/')), 'utf8')); } catch (_) { return text('Chưa có cẩm nang, mở FrameLab bản mới rồi thử lại', true); }
  }
  if (name === 'framelab_extras') {
    const id = post([{ type: 'list_extras', ...args }], `${agent} đang tra tab Mở rộng`, { stepDelayMs: 0 });
    const r = await waitResult(id, WAIT_MS);
    const hit = r && r.ok && r.results && r.results[0];
    if (!hit) return describe(id, r);
    if (!hit.ok) return text(hit.msg || 'Không tra được', true);
    return text(hit.text || `${hit.total} mục\n${(hit.items || []).map((x) => JSON.stringify(x)).join('\n')}`);
  }
  if (name === 'framelab_scene_look') {
    const id = post([{ type: 'review_scene', ...args }], `${agent} đang xem thử cảnh`, { stepDelayMs: 0 });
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
    if (args.stop) { const k = post([{ type: 'job', op: 'stop', id }], `${agent} dừng một việc`, { stepDelayMs: 0 }); const r = await waitResult(k, 8000); return text((r && r.results && r.results[0] && r.results[0].msg) || 'Đã gửi yêu cầu dừng'); }
    return describe(id, await waitResult(id, WAIT_MS));
  }
  throw Object.assign(new Error(`Không có công cụ ${name}`), { rpc: -32602 });
}

async function handle(msg) {
  const { method, params = {} } = msg;
  if (method === 'initialize') {
    const who = String((params.clientInfo && (params.clientInfo.title || params.clientInfo.name)) || '');
    if (!process.env.FRAMELAB_AGENT) agent = /claude/i.test(who) || !who ? 'Claude' : /antigravity/i.test(who) ? 'Antigravity' : /gemini/i.test(who) ? 'Gemini' : who.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 24) || 'Agent';
    present();
    return {
      protocolVersion: PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[1],
      capabilities: { tools: {} },
      serverInfo: { name: 'framelab', title: 'FrameLab', version: VERSION },
      instructions: 'Điều khiển trình dựng video FrameLab đang mở trên máy. Khi người dùng muốn dựng hay sửa video thì làm trong FrameLab, chỉ dựng ngoài khi họ yêu cầu. Lần đầu trong đoạn chat thì đọc framelab_guide. Xem framelab_state trước (có agentNote và guide), tìm tài nguyên bằng framelab_search, chỉnh bằng framelab_edit (gộp nhiều thao tác vào một lần gọi), xem một khung bằng framelab_snapshot. Dựng được mọi dạng video, kể cả khi không có cảnh quay: tra framelab_extras (dạng video, cảnh mẫu, phong cách, công cụ, guide), tạo cảnh chuyển động bằng create_scene với template hoặc html tự viết, xem thử bằng framelab_scene_look, dựng trọn video bằng make_video, chạy mọi công cụ của app bằng run_tool. Có tư liệu thì xem và nghe bằng framelab_footage trước khi cắt. Cần thứ app chưa có thì tự viết mã trong framelab_code. Yêu cầu còn thiếu nơi đăng, độ dài, giọng điệu, phụ đề hoặc nhạc thì hỏi người dùng một lần, tối đa 3 câu ngắn kèm lựa chọn, rồi mới dựng; đọc framelab_extras {kind: "channel"} trước vì gu của kênh có thể đã trả lời sẵn. Lệnh báo bản dựng đã đổi thì đọc clips mới rồi gửi lại. Dựng xong nghe thử bằng framelab_draft và bắt buộc framelab_review, tự nhìn ảnh, sửa lỗi, rồi kể kết quả và hỏi người dùng trong đoạn chat; họ đồng ý mới gửi export_video kèm userSaid là nguyên văn câu đồng ý.'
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
