#!/usr/bin/env node
// CapCap cho Claude Desktop: máy chủ MCP qua stdio, không cần thư viện ngoài.
// Dùng chung thư mục cầu nối với Gemini: ghi lệnh vào commands, đọc kết quả ở results.
const fs = require('fs');
const path = require('path');

const ROOT = process.env.CAPCAP_BRIDGE_DIR || '';
const VERSION = process.env.CAPCAP_VERSION || '1.0.0';
const WAIT_MS = Number(process.env.CAPCAP_WAIT_MS) || 50000;
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

const ACTIONS = `Mỗi action là {"type": "...", ...}. Thời gian tính bằng giây. Track: V1 (video chính), V2+ (video/ảnh chồng), T1+ (chữ), A1+ (âm thanh).
create_project {name, ratio, fps} · set_ratio {ratio} (9:16, 16:9, 1:1, 4:5, 5:4, 3:4, 4:3, 2:3, 3:2, 1:2, 2:1, 9:21, 21:9, 1.85:1, 2.35:1) · open_project {name | filePath} · save_project
import_media {filePath, addToTimeline, track, start, duration, speed, volumeDb}: filePath là đường dẫn đầy đủ trên máy người dùng
add_clip {mediaId | mediaName, track, start, duration, trimStart, speed, volumeDb}
add_clip {effect | filter, start, duration, strength (0-100)}: thêm một lớp hiệu ứng hoặc bộ lọc riêng phủ lên mọi hình bên dưới; thêm nhiều lớp để kết hợp
update_clip {clipId | track, index, start, duration, trimStart, text, fontFamily, fontSize, color, strokeWidth, strokeColor, wrapWidth (10-100, % bề ngang), captionAnim, motion ("drop_shadow", "mg_headline", "mg_neon", "mg_quote"... hoặc "none"), yPos (0-100), posX, posY, scale, opacity, speed, volumeDb, fadeIn, fadeOut, denoise, voiceEnhance, stabilize ("light", "mid", "strong", "lock" hoặc false: chống rung điện tử cho clip video), filter, effect, transition, disabled}
delete_clip {clipId | clearTrack} · cut_range {start, end} · trim_silence {minSilenceSec} · set_speed {speed}
add_text {text, start, duration, fontFamily, fontSize, color, yPos, captionAnim} · batch_captions {captions: [{text, start, duration}], fontFamily, fontSize, color, yPos, captionAnim, clearExisting}
captionAnim: none (mặc định, văn bản thuần), karaoke, word_glow_box, word_pop, two_word_punch, bounce_up, tilt_swing, shake_hype, rainbow_shift, typewriter, slide_up_fade, slide_left_snap, blur_focus_in, bounce_elastic, wave_flow, cinematic_wide, neon_pink_glow, gradient_fire, glitch_neon
auto_captions · translate_captions
add_bgm {genre: "Quảng cáo"|"Điện tử"|"Thư giãn", volumeDb, fadeIn, fadeOut} · update_audio {track: "V1"|"A1"|"all", volumeDb, denoise, voiceEnhance, normalizeLoudness} · spectral_denoise
apply_filter {filterId} · apply_effect {effectId} · apply_transition {transitionId}: áp cho cả V1. Muốn khác nhau từng chỗ nối thì update_clip {clipId của clip đứng sau, transition}
CapCap có 300 chuyển tiếp, 300 hiệu ứng, 300 bộ lọc màu. filter/effect/transition nhận mã, tên tiếng Việt hoặc từ khóa ("lia máy mờ", "zoom hai nấc", "rò sáng", "Fuji"); "none" để bỏ. Xem danh sách bằng capcap_catalog
seek {time} · play · pause · select_clip {clipId}
export_video {filename, width, height, fps}: tệp luôn nằm trong thư mục exports của cầu nối`;

const ALLOWED = new Set(['create_project', 'set_ratio', 'open_project', 'save_project', 'import_media', 'add_clip', 'update_clip', 'delete_clip', 'cut_range', 'trim_silence',
  'set_speed', 'add_text', 'batch_captions', 'auto_captions', 'translate_captions', 'add_bgm', 'update_audio', 'spectral_denoise', 'apply_filter', 'apply_effect',
  'apply_transition', 'seek', 'play', 'pause', 'select_clip', 'export_video']);

const TOOLS = [
  {
    name: 'capcap_state',
    description: 'Xem dự án đang mở trong CapCap: các clip trên dòng thời gian, kho phương tiện, thời lượng, vị trí đầu phát. Gọi trước khi chỉnh sửa để biết clipId.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'capcap_edit',
    description: `Dựng, sửa và xuất video ngay trong CapCap bằng một chuỗi thao tác, người dùng thấy từng bước và hoàn tác được. Dùng công cụ này cho mọi yêu cầu dựng video khi CapCap đang mở, thay vì tự dựng bằng ffmpeg.\n${ACTIONS}`,
    inputSchema: {
      type: 'object',
      properties: {
        actions: { type: 'array', minItems: 1, maxItems: 60, items: { type: 'object', properties: { type: { type: 'string' } }, required: ['type'] } },
        label: { type: 'string', description: 'Câu ngắn hiện cho người dùng thấy đang làm gì' }
      },
      required: ['actions']
    }
  },
  {
    name: 'capcap_snapshot',
    description: 'Chụp khung hình xem trước tại một mốc thời gian (giây) để kiểm tra bố cục.',
    inputSchema: { type: 'object', properties: { time: { type: 'number' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'capcap_catalog',
    description: 'Tìm chuyển tiếp, hiệu ứng hoặc bộ lọc màu có trong CapCap. Gọi trước khi nói rằng CapCap không có một kiểu nào đó.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['transition', 'effect', 'filter'] }, query: { type: 'string', description: 'Từ khóa trong tên hoặc nhóm; bỏ trống để lấy hết' } }, required: ['kind'] },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'capcap_result',
    description: 'Lấy kết quả của lệnh chạy lâu (ví dụ xuất video) theo id mà capcap_edit đã trả về.',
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
const needApp = () => { if (!appRunning()) throw new Error('CapCap chưa mở. Nhờ người dùng mở CapCap rồi thử lại.'); };

function send(actions, label) {
  needApp();
  const id = `claude_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const file = path.join(ROOT, 'commands', `${id}.json`);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify({ id, agent: 'Claude', label: String(label || '').slice(0, 80), actions }));
  fs.renameSync(`${file}.tmp`, file);
  return id;
}

async function waitResult(id, ms) {
  const end = Date.now() + ms;
  for (;;) {
    const r = readJson(path.join('results', `res_${id}.json`));
    if (r || Date.now() > end) return r;
    await sleep(150);
  }
}

function describe(id, r) {
  if (!r) {
    const st = readJson('state.json') || {};
    const paused = st.agentVisual === 'paused' ? ' Người dùng đã dừng Agent; lệnh đã xếp hàng và tự chạy khi họ bấm lại ô Agent. Nhắc họ bấm, không dựng ngoài CapCap.' : '';
    return text(`Lệnh ${id} vẫn đang chạy.${paused} Gọi capcap_result với id này để lấy kết quả.`);
  }
  if (!r.ok) return text(r.error || 'CapCap báo lỗi', true);
  const s = r.stateSummary || {};
  return text({ logs: r.logs, exports: (r.artifacts || {}).exports, totalDuration: s.totalDuration, clips: s.clips });
}

async function callTool(name, args = {}) {
  if (!ROOT) throw new Error('Thiếu thư mục cầu nối. Bấm lại Kết nối Claude trong CapCap.');
  if (name === 'capcap_state') {
    needApp();
    return text(readJson('state.json') || 'Chưa có dự án nào đang mở');
  }
  if (name === 'capcap_edit') {
    const actions = Array.isArray(args.actions) ? args.actions : [];
    if (!actions.length) throw new Error('Thiếu actions');
    const bad = actions.find((a) => !a || !ALLOWED.has(String(a.type)));
    if (bad) throw new Error(`Không có thao tác "${bad && bad.type}"`);
    const id = send(actions, args.label);
    return describe(id, await waitResult(id, WAIT_MS));
  }
  if (name === 'capcap_snapshot') {
    const id = send([{ type: 'capture_snapshot', ...(Number.isFinite(args.time) ? { time: args.time } : {}), filename: `claude_${Date.now()}.jpg` }], 'Claude đang xem khung hình');
    const r = await waitResult(id, WAIT_MS);
    const shot = r && r.ok && r.artifacts && r.artifacts.snapshots[0];
    if (!shot) return describe(id, r);
    const file = path.join(ROOT, 'snapshots', path.basename(String(shot).replace(/\\/g, '/')));
    return { content: [{ type: 'image', data: fs.readFileSync(file).toString('base64'), mimeType: 'image/jpeg' }] };
  }
  if (name === 'capcap_catalog') {
    const cat = readJson('catalog.json');
    if (!cat) throw new Error('Chưa có danh mục. Nhờ người dùng cập nhật rồi mở lại CapCap.');
    const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
    const words = plain(args.query).split(/\s+/).filter(Boolean);
    const list = cat[args.kind];
    if (!list) throw new Error('kind phải là transition, effect hoặc filter');
    const hit = list.filter(([id, title, group]) => { const hay = plain(`${id} ${title} ${group}`); return words.every((w) => hay.includes(w)); });
    return text(hit.length ? hit.map(([id, title, group]) => `${id} = ${title} [${group}]`).join('\n') : `Không có tên nào chứa "${args.query}". Các nhóm: ${[...new Set(list.map((x) => x[2]))].join(', ')}`);
  }
  if (name === 'capcap_result') {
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
      serverInfo: { name: 'capcap', title: 'CapCap', version: VERSION },
      instructions: 'Điều khiển trình dựng video CapCap đang mở trên máy. Khi người dùng muốn dựng hay sửa video thì làm trong CapCap, chỉ dựng ngoài khi họ yêu cầu. Xem capcap_state trước (có agentNote và guide), chỉnh bằng capcap_edit, kiểm tra bằng capcap_snapshot. Chỉ xuất video khi người dùng yêu cầu.'
    };
  }
  if (method === 'ping') return {};
  if (method === 'tools/list') return { tools: TOOLS };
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
