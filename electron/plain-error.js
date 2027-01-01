'use strict';
// Lỗi của hệ thống đổi thành câu người dùng hiểu được. Câu do app tự viết thì giữ nguyên.
const tail = (s) => { const m = /['"]([^'"]+)['"]\s*$/.exec(s.split('\n')[0]); return m ? m[1].split(/[\\/]/).pop().slice(0, 80) : ''; };
const RULES = [
  [/ENOSPC|No space left|not enough space on the disk/i, () => 'Ổ đĩa đã đầy, dọn bớt rồi thử lại'],
  [/EBUSY|ETXTBSY|being used by another process/i, (s) => `${tail(s) || 'Tệp'} đang mở ở phần mềm khác, đóng lại rồi thử lại`],
  [/\b(EACCES|EPERM|EROFS)\b|: Permission denied\s*$|Access is denied/, (s) => `Windows không cho ghi ${tail(s) || 'vào thư mục này'}, chọn chỗ khác`],
  [/ENAMETOOLONG|E2BIG/i, () => 'Tên tệp quá dài'],
  [/Unsafe file name|moov atom not found|Invalid data found|could not find codec parameters|Error opening input/i, () => 'Tệp hỏng hoặc không đúng định dạng'],
  [/does not contain any stream|matches no streams/i, () => 'Tệp này không có phần hình hoặc tiếng cần lấy'],
  [/ENOENT|ENOTDIR|No such file or directory/i, (s) => (tail(s) && tail(s) !== 'undefined' ? `Không tìm thấy ${tail(s)}` : 'Không tìm thấy tệp')],
  [/ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_NETWORK|ERR_ADDRESS_UNREACHABLE|ENOTFOUND|EAI_AGAIN|ENETUNREACH|^fetch failed$/i, () => 'Không có mạng, kiểm tra kết nối rồi thử lại'],
  [/ERR_(CONNECTION|TIMED_OUT|SSL|CERT|PROXY|TUNNEL|HTTP2|QUIC|EMPTY)|ETIMEDOUT|ECONNRESET|ECONNREFUSED|socket hang up/i, () => 'Kết nối bị ngắt giữa chừng, thử lại'],
  [/ffprobe|Command failed: /i, () => 'Không đọc được tệp này'],
  [/Unexpected (token|end of JSON)|is not valid JSON/i, () => 'Dữ liệu nhận về bị hỏng, thử lại'],
  [/^(TypeError|ReferenceError|RangeError)\b|Cannot (read|set|destructure)|is not a function|is not iterable|argument must be/i, () => 'Thiếu dữ liệu để làm việc này']
];
function plain(msg) {
  const s = String(msg == null ? '' : msg).trim();
  const hit = s && RULES.find(([re]) => re.test(s));
  return hit ? hit[1](s) : s;
}
// Cổng chạy mã của AI và của máy chủ MCP trả nguyên văn để AI đọc mà sửa
const RAW = /^(lab|canh|mcp):|^ext:manim$/;
// Mọi cổng đi qua đây: lỗi gốc ghi vào nhật ký, giao diện chỉ nhận câu dễ hiểu
function guard(ipcMain, log = console.error) {
  const handle = ipcMain.handle.bind(ipcMain);
  const fix = (name, raw) => { const out = plain(raw); if (out !== String(raw).trim()) log(`[${name}]`, String(raw).slice(0, 1500)); return out; };
  ipcMain.handle = (name, fn) => handle(name, RAW.test(name) ? fn : async (e, ...a) => {
    try {
      const r = await fn(e, ...a);
      return r && r.ok === false && typeof r.error === 'string' ? { ...r, error: fix(name, r.error) } : r;
    } catch (err) { throw new Error(fix(name, (err && err.message && err.name !== 'Error' ? `${err.name}: ${err.message}` : err && err.message) || err)); }
  });
}
module.exports = { plain, guard };
