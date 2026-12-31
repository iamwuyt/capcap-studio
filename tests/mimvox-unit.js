// Mimvox: cài, nối cổng nội bộ, đọc bài dài, thêm giọng, báo lỗi dễ hiểu, không để tiến trình sót lại
const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const Ext = require('../electron/ext-tools');
const M = require('../electron/mimvox');
const FF = require('../electron/ffmpeg-engine').resolveBinary('ffmpeg');
const WIN = process.platform === 'win32';

module.exports = async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'mim vọc '));
  const dir = path.join(T, 'app');
  const data = path.join(T, 'du lieu');
  fs.mkdirSync(dir); fs.mkdirSync(path.join(data, 'api'), { recursive: true });
  const tone = path.join(T, 'giong.wav');
  assert.strictEqual(spawnSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=300:d=9', tone]).status, 0);
  const bytes = { wav: path.join(T, 'r.wav'), mp3: path.join(T, 'r.mp3') };
  spawnSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=500:d=1', bytes.wav]);
  spawnSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=500:d=1', bytes.mp3]);
  const got = [];
  const st = { voices: [{ id: 'v1', name: 'Giọng tôi', language: 'vi', trained: false }, { id: 'b', name: 'Sách', book: 'x' }], need: '', fail: null, hang: false };
  const srv = http.createServer((q, r) => {
    const parts = [];
    q.on('data', (c) => parts.push(c)).on('end', () => {
      const body = parts.length ? JSON.parse(Buffer.concat(parts)) : null;
      const out = (code, o) => { r.writeHead(code, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
      if (st.need && q.headers.authorization !== `Bearer ${st.need}`) return out(401, { code: 'unauthorized' });
      if (q.url === '/health') return out(200, { status: 'ok', api_version: 1, engine: {} });
      got.push([q.url, body]);
      if (q.url === '/v1/audio/voices') return out(200, { voices: st.voices });
      if (q.url === '/rpc') { assert(fs.existsSync(body.params.reference_path)); st.wav = fs.statSync(body.params.reference_path).size; st.voices.push({ id: 'v2', name: body.params.name, language: 'vi' }); return out(200, { voice: { id: 'v2' } }); }
      if (st.hang) return undefined;
      if (st.fail) return out(st.fail[0], { error: { code: st.fail[1], message: 'boom' } });
      r.writeHead(200); return r.end(fs.readFileSync(bytes[body.response_format]));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  Ext.setup({ root: path.join(T, 'mo-rong'), ffmpeg: () => FF });
  M.setup({ dir, data, port, wait: 8000 });
  try {
    // Chưa cài
    assert.strictEqual(Ext.status().mimvox.ready, false);
    assert.strictEqual(M._test.split('Một câu. Hai câu! Ba?').length, 1);
    const long = 'Đây là một câu khá dài để thử. '.repeat(300);
    const cut = M._test.split(long);
    assert(cut.length >= 3 && cut.every((x) => x.length <= 3500 && x.endsWith('.')) && cut.join(' ').length === long.trim().length, 'Chia theo câu, không mất chữ');
    assert(M._test.split('a'.repeat(9000)).every((x) => x.length <= 3500));
    fs.writeFileSync(path.join(dir, WIN ? 'mimvox-server.exe' : 'mimvox-server'), '');
    assert.strictEqual(Ext.status().mimvox.ready, true);
    // Lấy giọng: bỏ giọng của sách, nhớ lại cho lần mở sau
    assert.deepStrictEqual((await Ext.voiceList()).voices.map((x) => x.id), ['v1']);
    assert.strictEqual(Ext.status().mimvox.voices[0].name, 'Giọng tôi');
    // Đọc ngắn, đọc dài ghép lại, tốc độ bị chặn trong khoảng cho phép
    const a = await Ext.voiceSpeak({ text: 'Xin chào các bạn', voice: 'v1', rate: 5 });
    const last = got[got.length - 1][1];
    assert(a.ok && Buffer.from(a.base64, 'base64').equals(fs.readFileSync(bytes.mp3)) && last.speed === 1.3 && last.language === 'vi' && last.voice === 'v1');
    await Ext.voiceSpeak({ text: 'Hello there', voice: 'v1' });
    assert.strictEqual(got[got.length - 1][1].language, undefined, 'Lời tiếng Anh để Mimvox tự chọn');
    const notes = [];
    const b = await Ext.voiceSpeak({ text: long, voice: 'v1' }, (d) => notes.push(d.note));
    fs.writeFileSync(path.join(T, 'dai.mp3'), Buffer.from(b.base64, 'base64'));
    const sec = /Duration: 00:00:0(\d)/.exec(String(spawnSync(FF, ['-i', path.join(T, 'dai.mp3')]).stderr));
    assert.strictEqual(Number(sec[1]), cut.length, 'Ghép đủ các phần');
    assert(notes.some((n) => n === `Đang đọc 2/${cut.length}`));
    // Lỗi nói bằng tiếng Việt
    await assert.rejects(Ext.voiceSpeak({ text: '  ', voice: 'v1' }), /nhập lời thoại/);
    await assert.rejects(Ext.voiceSpeak({ text: 'a' }), /thêm giọng trước/);
    st.fail = [503, 'no_memory']; await assert.rejects(Ext.voiceSpeak({ text: 'a', voice: 'v1' }), /không đủ RAM/);
    st.fail = [404, 'not_found']; await assert.rejects(Ext.voiceSpeak({ text: 'a', voice: 'v1' }), /Cập nhật giọng/);
    st.fail = null;
    // Bấm dừng giữa lúc đọc
    st.hang = true;
    const stop = assert.rejects(Ext.voiceSpeak({ text: 'a', voice: 'v1' }), /Đã dừng/);
    await new Promise((r) => setTimeout(r, 400)); Ext.cancel('mimvox'); await stop;
    st.hang = false;
    // Đòi mã thì tự đọc mã trong thư mục dữ liệu
    st.need = 'abc'; fs.writeFileSync(path.join(data, 'api', 'token'), 'abc\n');
    assert.strictEqual((await Ext.voiceList()).voices.length, 1);
    st.need = '';
    // Thêm giọng: phải đánh dấu đồng ý, đủ dài, có tiếng, đặt tên
    const add = { name: 'Mới', own: true, filePath: tone, start: 0, dur: 9 };
    await assert.rejects(Ext.voiceAdd({ ...add, own: false }), /đã được đồng ý/);
    await assert.rejects(Ext.voiceAdd({ ...add, name: ' ' }), /Đặt tên/);
    await assert.rejects(Ext.voiceAdd({ ...add, dur: 2 }), /ít nhất 5 giây/);
    const quiet = path.join(T, 'lang.wav'); spawnSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc', '-t', '8', quiet]);
    await assert.rejects(Ext.voiceAdd({ ...add, filePath: quiet }), /không có tiếng nói/);
    const n = await Ext.voiceAdd(add);
    assert(n.id === 'v2' && n.voices.length === 2 && st.wav > 44100 * 2 * 7);
    // Lời báo khi phần chạy ngầm không lên
    assert(/Run setup/.test(M._test.why('cannot read C:\\x\\runtime.toml (run the setup script first')));
    assert(/đang mở/.test(M._test.why('another Mimvox engine (pid 3) is already running')));
    await new Promise((r) => { srv.close(r); srv.closeAllConnections(); });
    await assert.rejects(Ext.voiceList(), /Run setup/, 'Chưa tải giọng thì chỉ đường');
    M.setup({ appOpen: true }); fs.writeFileSync(path.join(data, 'runtime.toml'), '');
    if (!WIN) {
      await assert.rejects(Ext.voiceList(), /Turn on API/);
      M.setup({ appOpen: false });
      const fake = (code) => fs.writeFileSync(path.join(dir, 'mimvox-server'), `#!${process.execPath}\n${code}`, { mode: 0o755 });
      fs.chmodSync(path.join(dir, 'mimvox-server'), 0o755);
      fake("console.error('error: cannot listen on 127.0.0.1');process.exit(1)");
      await assert.rejects(Ext.voiceList(), /phần mềm khác dùng/);
      // Khởi động chậm vẫn chờ được, rảnh thì tự tắt
      fake(`const p=Number(process.argv[3].split(':')[1]);const t=Date.now();require('http').createServer((q,r)=>{const ok=Date.now()-t>1500;r.writeHead(ok?200:503);r.end(JSON.stringify(q.url==='/health'?{api_version:1,code:'not_ready'}:{voices:[{id:'z',name:'Z'}]}))}).listen(p,'127.0.0.1')`);
      M.setup({ idle: 600 });
      assert.strictEqual((await Ext.voiceList()).voices[0].id, 'z');
      assert(M._test.running());
      await new Promise((r) => setTimeout(r, 1800));
      assert(!M._test.running() && await M._test.health() === 'no', 'Rảnh thì tắt hẳn');
      // Bấm dừng lúc đang mở máy
      fake('setTimeout(()=>{},60000)');
      const s2 = assert.rejects(Ext.voiceList(), /Đã dừng/);
      await new Promise((r) => setTimeout(r, 900)); Ext.cancel('mimvox'); await s2;
      await M.kill();
      assert(!M._test.running());
    }
    // Trình cài phải ghim đúng tệp của tác giả
    const f = Ext.TOOLS.mimvox.files.win32[0];
    assert(f.url.startsWith('https://github.com/tarpetos/mimvox/releases/download/') && /^[0-9a-f]{64}$/.test(f.sha256) && f.size > 4e7);
    if (!WIN) await assert.rejects(Ext.install('mimvox'), /chỉ chạy trên Windows/);
    assert(!fs.readdirSync(os.tmpdir()).some((x) => /^(doc|giong)-/.test(x)), 'Không để lại tệp tạm');
    console.log('Mimvox: đọc, thêm giọng, báo lỗi, tự tắt đều đúng');
  } finally { await M.kill(); srv.close(); M.setup({ dir: '', data: '', port: 8765, wait: 180000, idle: 0, appOpen: false }); fs.rmSync(T, { recursive: true, force: true, maxRetries: 4 }); }
};
if (require.main === module) module.exports().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
