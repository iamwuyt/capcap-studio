// Kiểm thử quay trang web, đọc và ghi PowerPoint
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zip = require('../electron/zip');
const S = require('../electron/slide-io');
const { scrollPlan, shoot } = require('../electron/web-shot');

module.exports = async () => {
  // Cuộn: đứng yên lúc đầu, không giật, dừng đúng chỗ, cuối vẫn ở chỗ dừng
  for (const secs of [2, 3, 8, 40]) for (const stops of [[], [500], [900, 200, 3000], Array.from({ length: 12 }, (_, i) => i * 400)]) {
    const at = scrollPlan({ from: 0, to: 4000, stops, secs });
    const ys = Array.from({ length: secs * 30 }, (_, i) => at(i / 30));
    assert.strictEqual(ys[0].y, 0);
    assert(ys.every((p) => Number.isFinite(p.y) && p.y >= -0.01 && p.y <= 4400.01 && p.glow >= 0 && p.glow <= 1));
    assert(Math.abs(ys[ys.length - 1].y - (stops.length ? stops[stops.length - 1] : 4000)) < 2, `${secs} ${stops}`);
    if (stops.length) assert.strictEqual(new Set(ys.map((p) => p.stop).filter((x) => x >= 0)).size, stops.length, `mỗi chỗ dừng phải có thật: ${secs}s ${stops.length}`);
  }
  for (const url of ['file:///etc/passwd', 'http://127.0.0.1:8765/', 'http://192.168.1.1', 'http://localhost', 'javascript:alert(1)', '']) await assert.rejects(shoot({}, { url, allowLocal: false }, { ffmpeg: '' }), /Chỉ mở được|chưa đúng/, url);

  // Zip: đọc lại đúng, tệp hỏng báo lỗi
  const z = zip.write([['a.xml', 'xin chào'], ['ảnh/b.png', Buffer.from([1, 2, 3])]]);
  const back = zip.read(z);
  assert.strictEqual(back.get('a.xml').toString(), 'xin chào');
  assert.deepStrictEqual([...back.get('ảnh/b.png')], [1, 2, 3]);
  assert.strictEqual(zip.crc(Buffer.from('123456789')), 0xcbf43926);
  assert.throws(() => zip.read(Buffer.from('không phải zip, chỉ là chữ thường')), /hỏng/);

  // PowerPoint: ký tự đặc biệt, ghi chú đọc lại nguyên vẹn, trang ẩn
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const say = 'Giá <b>25%</b> & "rẻ"\u0007\nDòng hai';
  const buf = S.build({ mode: 'bang', title: 'A & B', w: 1080, h: 1920, scenes: [{ png, say, text: 'X' }, { png, say: '', text: '' }] });
  const notes = S.notes(buf);
  assert.deepStrictEqual(notes.map((x) => x.note), ['Giá <b>25%</b> & "rẻ"\nDòng hai', '']);
  const parts = zip.read(buf);
  for (const [n, v] of parts) if (/xml|rels$/.test(n)) assert(!/undefined|NaN/.test(v.toString()), n);
  // Mọi liên kết trong tệp phải trỏ tới phần có thật, thiếu một cái là PowerPoint đòi sửa tệp
  for (const [n, v] of parts) if (n.endsWith('.rels')) for (const m of v.toString().matchAll(/Target="([^"]+)"/g)) { const base = path.posix.dirname(path.posix.dirname(n)); assert(parts.has(path.posix.join(base, m[1])), `${n} → ${m[1]}`); }
  for (const m of parts.get('[Content_Types].xml').toString().matchAll(/PartName="\/([^"]+)"/g)) assert(parts.has(m[1]), m[1]);
  assert.throws(() => S.build({ scenes: [] }), /Chưa có cảnh/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slide-'));
  try {
    await assert.rejects(S.open(path.join(dir, 'x.exe')), /Chọn tệp/);
    await assert.rejects(S.open(path.join(dir, 'thieu.pdf')), /Không thấy/);
    fs.writeFileSync(path.join(dir, 'hong.pptx'), 'hỏng');
    await assert.rejects(S.open(path.join(dir, 'hong.pptx')), /PDF/);
    if (process.platform !== 'win32' && fs.existsSync('/usr/bin/soffice')) {
      fs.writeFileSync(path.join(dir, 'bài & giảng.pptx'), buf);
      const r = await S.open(path.join(dir, 'bài & giảng.pptx'));
      assert(Buffer.from(r.bytes).subarray(0, 4).toString() === '%PDF' && r.notes.length === 2 && r.name === 'bài & giảng');
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('OK quay web, PowerPoint, PDF');
};
