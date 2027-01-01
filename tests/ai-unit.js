// Kiểm phần dành cho AI: phòng làm việc không thoát ra ngoài được, FFmpeg chỉ nhận lệnh trong danh sách, nối AI không đụng cấu hình khác,
// kỹ năng chỉ lấy chữ từ GitHub, nhiều AI không đè nhau, chi phí, gu, công thức, video mẫu
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const ffmpeg = require('ffmpeg-static');
const lab = require('../electron/ai-lab');
const guard = require('../renderer/js/filter-guard');
const know = require('../electron/know');
const link = require('../electron/agent-link');
const footage = require('../electron/footage');
const kit = require('../electron/project-kit');
const Core = require('../renderer/js/ai-core');
const { FrameLabRoom, FrameLabJobs } = require('../renderer/js/agent-room');
const Book = require('../renderer/js/so-tay');
const { ACTIONS, ALLOWED, guide } = require('../electron/connect-bridge/actions');

const no = (fn, re, msg) => { let e; try { fn(); } catch (x) { e = x; } assert(e, `Phải chặn: ${msg || re}`); if (re) assert(re.test(e.message), `${msg || ''} -> ${e.message}`); };
const nay = async (fn, re, msg) => { let e; try { await fn(); } catch (x) { e = x; } assert(e, `Phải chặn: ${msg || re}`); if (re) assert(re.test(e.message), `${msg || ''} -> ${e.message}`); };

module.exports = async function run() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'phòng thử '));
  const dir = path.join(tmp, 'phòng');
  const secret = path.join(tmp, 'mat-khau.txt');
  fs.writeFileSync(secret, 'MAT-KHAU-BI-MAT');
  try {
    // ===== Tên tệp =====
    for (const x of ['../a.txt', '..\\a.txt', '/etc/passwd', '\\\\may\\chia\\a.txt', 'C:\\x.txt', 'c:x.txt', 'a/../../b.txt', 'a/./b.txt', 'con.txt', 'NUL', 'com1.json', 'a.txt:an', '..', '.', '', '.env', 'a/.git/b.txt', 'x.txt.', 'x.txt ', 'a\0b.txt', 'a//b.txt', 'a/b/c/d/e/f.txt', 'file:///x.txt', '%2e%2e/a.txt', '~/a.txt', 'a*.txt', 'a|b.txt', null, undefined]) no(() => lab.pathOf(dir, x), null, `tên ${x}`);
    for (const x of ['a.exe', 'a.bat', 'a.cmd', 'a.ps1', 'a.lnk', 'a.vbs', 'a.dll', 'a', 'a.m3u8', 'a.ffconcat', 'a.hta']) no(() => lab.write(dir, x, 'x'), /loại tệp/, x);
    assert.strictEqual(lab.write(dir, 'ghi chú/ý tưởng.md', 'Chào').name, 'ghi chú/ý tưởng.md');
    assert.strictEqual(lab.read(dir, 'ghi chú/ý tưởng.md').text, 'Chào');
    lab.write(dir, 'dai.txt', 'x'.repeat(50000));
    assert.strictEqual(lab.read(dir, 'dai.txt').more, 30000);
    assert.strictEqual(lab.read(dir, 'dai.txt', { from: 30000 }).text.length, 20000);
    no(() => lab.write(dir, 'to.txt', 'x'.repeat(lab.LIMIT.text + 1)), /quá lớn/);
    no(() => lab.remove(dir, 'khong-co.txt'), /Không có tệp/);
    assert.notStrictEqual(lab.roomName('A', '/x/A/p'), lab.roomName('A', '/y/A/p'), 'Hai dự án trùng tên không chung phòng');
    assert(!/[\\/:*?"<>|]|\.\./.test(lab.roomName('../..\\a:b*?', 'x')));
    // Lối tắt đặt sẵn trong phòng không dẫn ra ngoài (Windows cần quyền riêng nên bỏ qua khi không tạo được)
    let linked = false;
    try { fs.symlinkSync(tmp, path.join(dir, 'ra-ngoai'), 'junction'); linked = true; } catch (_) { /* không có quyền */ }
    if (linked) {
      no(() => lab.read(dir, 'ra-ngoai/mat-khau.txt'), /ngoài phòng/);
      no(() => lab.write(dir, 'ra-ngoai/moi.txt', 'x'), /ngoài phòng/);
      assert(!lab.list(dir).some((f) => f.name.includes('mat-khau')), 'Danh sách không đi theo lối tắt');
      fs.rmSync(path.join(dir, 'ra-ngoai'), { force: true, recursive: false });
    }
    // Agent nhập tệp lạ vào dự án cũng không đọc được chữ của nó
    const vid = path.join(tmp, 'nguon.mp4');
    execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=160x90:d=2:r=10', '-f', 'lavfi', '-i', 'sine=d=2', '-pix_fmt', 'yuv420p', '-shortest', vid]);
    const media = lab.mediaMap([{ id: 'v', filePath: vid, name: 'Nguồn' }, { id: 's', filePath: secret }, { id: 'x', filePath: path.join(tmp, 'mat.mp4') }]);
    assert.deepStrictEqual([...media.keys()], ['v']);

    // ===== Bộ lọc FFmpeg =====
    for (const f of ["curves=ps\\file=/x", "curves=p'sf'ile=/x", "curves='none':'0/0 1/1':'':'':'':'':'/x':'/y'", "curves=none::::::/x", 'curves=master=0/0:psfile=/x', 'curves=plot=/x', 'selectivecolor=::::::::::/x', 'cellauto=/etc/passwd', 'cellauto=f=/x', 'life=/x', "firequalizer=dump\\file=/x", 'eq=/contrast=/etc/passwd', 'eq=1(,movie=/x', 'crop=w=(iw,movie=/x,null', 'movie=/x', 'amovie=/x', 'mov\\ie=/x', 'subtitles=/x', 'ass=/x', 'drawtext=text=a', 'lut3d=/x', 'haldclut', 'sendcmd=f=/x', 'zmq', 'arnndn=m=/x', 'metadata=print:file=/x', 'null[a];movie=/x[b]', 'curves@a=psfile=/x', 'frei0r=x', 'ladspa=x', 'libplacebo=custom_shader_path=/x', "geq=lum='1',movie=/x"]) {
      for (const k of ['video', 'graph']) no(() => guard.check(f, k), null, `bộ lọc ${f}`);
    }
    for (const f of ['curves=vintage', "curves=master='0/0 0.5/0.6 1/1'", 'curves=r=0/0 1/1:b=0/0.1 1/0.9', "zoompan=z='min(zoom+0.002,1.3)':d=1:s=360x640", 'cellauto=rule=110', "geq=lum='p(X,Y)':cb=128:cr=128", 'eq=contrast=1.2:saturation=1.1,vignette', "crop=w='min(iw,ih)':h='min(iw,ih)'"]) guard.check(f, 'video');
    guard.check('[0:v][1:v]xfade=transition=fade:duration=0.5:offset=1[v];[0:a][1:a]acrossfade=d=0.5[a]', 'graph');

    // ===== Lệnh FFmpeg =====
    lab.setup({ ffmpeg: () => ffmpeg });
    const ok = (args) => lab.plan(dir, args, media);
    assert(ok('-i media:v -vf hflip ra.mp4').args.includes('-format_whitelist'));
    ok(['-i', 'media:Nguồn', '-t', '1', 'ra.mp4']);
    for (const a of [`-i ${secret} ra.mp4`, '-i http://a.b/c.mp4 ra.mp4', '-i concat:a.mp4|b.mp4 ra.mp4', '-i file:/etc/passwd ra.mp4', '-i media:s ra.mp4', '-i ../nguon.mp4 ra.mp4', '-f concat -safe 0 -i ds.txt ra.mp4', '-f concat -i dai.txt ra.mp4', '-i dai.txt ra.mp4', '-i media:v -f tee ra.mp4', '-i media:v /tmp/ra.mp4', '-i media:v ../ra.mp4', '-i media:v C:\\ra.mp4', '-i media:v ra.exe', '-i media:v ra.m3u8', '-i media:v a.mp4 b.mp4', '-i media:v pipe:1', '-i media:v -', '-i media:v -vf movie=x ra.mp4', '-i media:v -filter_script x ra.mp4', '-i media:v -/filter_complex x ra.mp4', '-i media:v -filter_complex_script x ra.mp4', '-i media:v -progress http://a ra.mp4', '-report -i media:v ra.mp4', '-i media:v -vstats_file x ra.mp4', '-i media:v -passlogfile x ra.mp4', '-i media:v -x264-params stats=/tmp/x ra.mp4', '-i media:v -x264opts stats=/tmp/x ra.mp4', '-i media:v -attach /etc/passwd ra.mkv', '-i media:v -dump_attachment:t x ra.mp4', '-protocol_whitelist file,http -i media:v ra.mp4', '-i media:v -c:v h264_nvenc;calc ra.mp4', '-init_hw_device vulkan -i media:v ra.mp4', '-i media:v -map 0:v -f hls ra.mp4', '-f lavfi -i movie=/etc/passwd ra.mp4', '-f lavfi -i amovie=x ra.mp4', '-f dshow -i video=x ra.mp4', '-f gdigrab -i desktop ra.mp4', '-i khung/%d%d.png ra.mp4', '-i media:v %04d.mp4', '-i media:v -metadata title=x ra.mp4', '-i media:v -c:v rawvideo ra.mkv', 'ra.mp4', '-i media:v', '']) no(() => ok(a), null, `lệnh ${a}`);
    // Tệp giả đuôi: danh sách phát mang đuôi mp4 không kéo được tệp khác vào
    fs.writeFileSync(path.join(dir, 'gia.mp4'), `#EXTM3U\n#EXTINF:1,\nfile://${vid.replace(/\\/g, '/')}\n#EXT-X-ENDLIST\n`);
    fs.writeFileSync(path.join(dir, 'gia2.mp4'), `ffconcat version 1.0\nfile '${vid.replace(/\\/g, '/')}'\n`);
    for (const f of ['gia.mp4', 'gia2.mp4']) await nay(() => lab.ffmpeg({ dir, args: `-i ${f} lot.mp4` }), /FFmpeg lỗi/, f);
    assert(!fs.existsSync(path.join(dir, 'lot.mp4')));
    let told = '';
    try { await lab.ffmpeg({ dir, args: '-i gia.mp4 lot.mp4' }); } catch (e) { told = e.message; }
    assert(!told.includes(tmp) && !told.includes(os.tmpdir()), `Lỗi không được lộ đường dẫn: ${told}`);
    const made = await lab.ffmpeg({ dir, args: '-i media:v -f lavfi -i "sine=frequency=300:duration=2" -filter_complex "[0:v]hflip,scale=80:-2[v];[1:a]volume=0.5[a]" -map [v] -map [a] -c:v libx264 -pix_fmt yuv420p -c:a aac kết/ra.mp4', media: [{ id: 'v', filePath: vid }] });
    assert(made.name === 'kết/ra.mp4' && made.size > 1000);
    const seq = await lab.ffmpeg({ dir, args: '-i media:v -vf fps=5 khung/%03d.png', media: [{ id: 'v', filePath: vid }] });
    assert.strictEqual(seq.name, 'khung');
    assert(lab.list(dir).filter((f) => /^khung\/\d+\.png$/.test(f.name)).length >= 9);
    assert((await lab.ffmpeg({ dir, args: '-framerate 5 -i khung/%03d.png -c:v libx264 -pix_fmt yuv420p ghep.mp4' })).size > 500);
    const long = lab.ffmpeg({ dir, token: 'dung', args: '-f lavfi -i testsrc=s=1920x1080:d=600 -c:v libx264 -preset veryslow lau.mp4' });
    setTimeout(() => lab.cancel('dung'), 500);
    await nay(() => long, /Đã dừng/);
    assert(!fs.existsSync(path.join(dir, 'lau.mp4')), 'Dừng thì không để lại tệp dở');
    const out = lab.take(dir, 'kết/ra.mp4', path.join(tmp, 'ra'));
    assert(fs.existsSync(out) && path.dirname(out) === path.join(tmp, 'ra'));
    no(() => lab.take(dir, 'dai.txt', tmp), /Chỉ đưa được/);
    assert(/default-src 'none'/.test(lab._test.CSP) && !/https?:|\*/.test(lab._test.CSP));

    // ===== Xem nghe tư liệu =====
    const talk = path.join(tmp, 'tieng.wav');
    execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='if(between(t,2,4),0,1.0*sin(440*2*PI*t))':d=6:s=44100", talk]);
    const h = await footage.listen(ffmpeg, { file: talk });
    assert(h.silences.length === 1 && Math.abs(h.silences[0][0] - 2) < 0.2 && Math.abs(h.silences[0][1] - 4) < 0.2, JSON.stringify(h.silences));
    assert(h.lufs > -12 && h.peak > -1 && h.line.length >= 10 && h.clips.length >= 1, JSON.stringify([h.lufs, h.peak, h.clips]));
    const part = await footage.listen(ffmpeg, { file: talk, from: 1, secs: 4 });
    assert(Math.abs(part.silences[0][0] - 2) < 0.2, 'Mốc giờ tính theo tệp gốc kể cả khi nghe một đoạn');
    assert.strictEqual((await footage.listen(ffmpeg, { file: path.join(dir, 'ghep.mp4') })).silent, true, 'Tệp không tiếng không phải lỗi');
    const sh = await footage.shots(ffmpeg, { file: vid, times: [0.1, 1, 99, NaN] });
    assert(sh.length === 2 && Buffer.from(sh[0].jpg, 'base64').subarray(0, 2).toString('hex') === 'ffd8');
    const last = await footage.lastFrame(ffmpeg, vid, path.join(tmp, 'cuoi.png'));
    assert(fs.statSync(last).size > 100);

    // ===== Nối AI =====
    const home = path.join(tmp, 'nha');
    const cfg = link.configOf(home);
    const sv = link.serverOf({ exec: 'C:\\FrameLab\\FrameLab.exe', script: 'D:\\x\\server.js', bridgeDir: 'D:\\x', agent: 'Antigravity' });
    assert(link.join(cfg, sv).changed && link.joined(cfg));
    assert.deepStrictEqual(Object.keys(JSON.parse(fs.readFileSync(cfg, 'utf8'))), ['mcpServers']);
    fs.writeFileSync(cfg, `\uFEFF${JSON.stringify({ khac: 1, mcpServers: { git: { command: 'git-mcp', env: { K: 'v' } }, framelab: { command: 'cu', disabled: true } } })}`);
    const j1 = link.join(cfg, sv);
    const now = JSON.parse(fs.readFileSync(cfg, 'utf8'));
    assert(now.khac === 1 && now.mcpServers.git.env.K === 'v' && now.mcpServers.framelab.command === sv.command && now.mcpServers.framelab.disabled === true, 'Giữ máy chủ khác và lựa chọn của người dùng');
    assert(JSON.parse(fs.readFileSync(j1.backup, 'utf8').replace(/^\uFEFF/, '')).mcpServers.framelab.command === 'cu', 'Có bản lưu trước khi sửa');
    assert.strictEqual(link.join(cfg, sv).changed, false, 'Bấm lần nữa không ghi lại');
    for (const bad of ['{hong', '[1]', '{"mcpServers": []}', '{"mcpServers": "x"}']) { fs.writeFileSync(cfg, bad); no(() => link.join(cfg, sv), /không sửa vào/); assert.strictEqual(fs.readFileSync(cfg, 'utf8'), bad, 'Tệp hỏng phải để nguyên'); }
    fs.writeFileSync(cfg, '');
    assert(link.join(cfg, sv).changed);
    const env = { home, appData: path.join(tmp, 'ad'), localAppData: path.join(tmp, 'la'), programFiles: path.join(tmp, 'pf'), platform: 'win32' };
    assert.deepStrictEqual(link.find({ ...env, home: path.join(tmp, 'trong') }), { claude: false, gemini: false, antigravity: false });
    fs.mkdirSync(path.join(tmp, 'la', 'Packages', 'Claude_abc'), { recursive: true });
    assert(link.find(env).claude && link.find(env).antigravity);

    // ===== Máy chủ MCP: báo mặt, tên AI, bản cũ, việc nền =====
    const bridge = path.join(tmp, 'cau');
    ['commands', 'results', 'snapshots'].forEach((d) => fs.mkdirSync(path.join(bridge, d), { recursive: true }));
    const script = link.install(bridge);
    fs.writeFileSync(path.join(bridge, 'bridge-info.json'), JSON.stringify({ active: true, pid: process.pid }));
    fs.writeFileSync(path.join(bridge, 'state.json'), JSON.stringify({ rev: 7, clips: [], jobs: [] }));
    fs.writeFileSync(path.join(bridge, 'snapshots', 'a.jpg'), Buffer.from('ffd8ff', 'hex'));
    const child = spawn(process.execPath, [script], { env: { ...process.env, FRAMELAB_BRIDGE_DIR: bridge, FRAMELAB_WAIT_MS: '6000' }, stdio: ['pipe', 'pipe', 'inherit'] });
    try {
      const got = new Map();
      let buf = '';
      child.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); l.forEach((x) => { const m = JSON.parse(x); got.set(m.id, m); }); });
      const wait = async (fn, what) => { for (let i = 0; i < 400; i++) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 25)); } throw new Error(`Hết giờ chờ ${what}`); };
      let id = 0;
      const rpc = (method, params) => { const n = ++id; child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`); return wait(() => got.get(n), method); };
      const seen = new Set();
      const next = () => wait(() => { const f = fs.readdirSync(path.join(bridge, 'commands')).find((x) => x.endsWith('.json') && !seen.has(x)); if (!f) return null; seen.add(f); return JSON.parse(fs.readFileSync(path.join(bridge, 'commands', f), 'utf8')); }, 'lệnh');
      const answer = (c, r) => { const f = path.join(bridge, 'results', `res_${c.id}.json`); fs.writeFileSync(`${f}.t`, JSON.stringify(r)); fs.renameSync(`${f}.t`, f); };
      await rpc('initialize', { clientInfo: { name: 'antigravity-client', version: '1' } });
      assert.deepStrictEqual(link.online(bridge).map((a) => a.agent), ['Antigravity']);
      await rpc('tools/call', { name: 'framelab_state', arguments: {} });
      let p = rpc('tools/call', { name: 'framelab_edit', arguments: { actions: [{ type: 'add_text', text: 'a' }] } });
      let c = await next();
      assert(c.agent === 'Antigravity' && /^Antigravity-/.test(c.session) && c.rev === 7, JSON.stringify(c));
      answer(c, { ok: false, stale: true, error: 'Bản dựng đã đổi', stateSummary: { rev: 9, clips: [{ id: 'z' }] } });
      const st = (await p).result;
      assert(st.isError && /"z"/.test(st.content[0].text));
      p = rpc('tools/call', { name: 'framelab_footage', arguments: { mediaId: 'v', background: true } });
      c = await next();
      assert(c.background && c.look && c.rev === 9 && c.actions[0].type === 'view_media' && c.actions[0].background === undefined, JSON.stringify(c));
      fs.writeFileSync(path.join(bridge, 'state.json'), JSON.stringify({ rev: 9, jobs: [{ id: c.id, name: 'Xem tư liệu', note: 'Nghe', percent: 40 }] }));
      const pend = JSON.parse((await p).result.content[0].text);
      assert(pend.id === c.id && pend.percent === 40);
      answer(c, { ok: true, look: true, results: [{ type: 'view_media', ok: true, sheet: 'D:\\x\\a.jpg', cuts: [1] }] });
      const done = (await rpc('tools/call', { name: 'framelab_result', arguments: { id: c.id } })).result.content;
      assert(done[0].text.includes('"cuts":[1]') && done[1].type === 'image' && !done[0].text.includes('D:\\'), JSON.stringify(done).slice(0, 200));
      p = rpc('tools/call', { name: 'framelab_result', arguments: { id: c.id, stop: true } });
      const stop = await next();
      assert(stop.actions[0].type === 'job' && stop.actions[0].op === 'stop' && stop.actions[0].id === c.id);
      answer(stop, { ok: true, results: [{ ok: true, msg: 'Đã dừng' }] });
      assert.strictEqual((await p).result.content[0].text, 'Đã dừng');
    } finally { child.kill(); }
    await new Promise((r) => setTimeout(r, 200));
    assert.deepStrictEqual(link.online(bridge), [], 'AI tắt thì hết báo đang nối');

    // ===== Kỹ năng từ GitHub =====
    assert.deepStrictEqual(know.parseLink('https://github.com/a/b/tree/main/skills/x'), { owner: 'a', repo: 'b', ref: 'main', at: ['skills', 'x'] });
    for (const u of ['http://github.com/a/b', 'https://github.com.evil.com/a/b', 'https://evil.com/a/b', 'https://user@github.com/a/b', 'https://github.com:444/a/b', 'https://github.com/a', 'file:///c:/x', 'https://raw.githubusercontent.com.evil/a/b', 'https://github.com/a/b/tree/main/%2e%2e%2fx', 'https://github.com/a/b/issues', 'javascript:alert(1)', '']) no(() => know.parseLink(u), null, u);
    const calls = [];
    const web = (map) => async (u, o) => { calls.push([u, o]); const v = map[Object.keys(map).find((k) => u.endsWith(k))]; return v === undefined ? new Response('', { status: 404 }) : new Response(v, { status: 200 }); };
    const sk = await know.skill(web({ '/a/b/HEAD/SKILL.md': '---\nname: Cắt nhanh\n---\n# Tiêu đề\nnội dung\u202eẩn\u200b' }), 'https://github.com/a/b');
    assert(sk.skill.name === 'Cắt nhanh' && !/[\u202e\u200b]/.test(sk.skill.text), JSON.stringify(sk));
    assert(calls.every(([u, o]) => /^https:\/\/(raw\.githubusercontent|api\.github)\.com\//.test(u) && o.redirect === 'error' && o.credentials === 'omit'));
    const many = await know.skill(web({ '/git/trees/HEAD?recursive=1': JSON.stringify({ tree: [{ type: 'blob', path: 's/mot/SKILL.md', size: 9 }, { type: 'blob', path: 's/hai/SKILL.md', size: 9 }, { type: 'blob', path: 's/hai/chay.sh', size: 9 }] }) }), 'https://github.com/a/b');
    assert.deepStrictEqual(many.choose.map((x) => x.name), ['mot', 'hai']);
    await nay(() => know.skill(web({}), 'https://github.com/a/b/blob/main/chay.sh'), /\.md/);
    await nay(() => know.skill(web({ 'SKILL.md': Buffer.from([0, 1, 2]) }), 'https://github.com/a/b'), /không phải chữ/);
    await nay(() => know.skill(web({ 'SKILL.md': 'x'.repeat(300001) }), 'https://github.com/a/b'), /quá lớn/);
    await nay(() => know.skill(web({}), 'https://github.com/a/b'), /Không thấy/);
    const kd = path.join(tmp, 'kho');
    know.save(kd, 'kenh', [{ id: 1 }]);
    assert.strictEqual(know.load(kd, 'kenh').length, 1);
    no(() => know.save(kd, '../x', []), /Không có mục/);
    fs.writeFileSync(path.join(tmp, 'p.png'), 'x');
    const kept = know.keepPic(kd, path.join(tmp, 'p.png'));
    know.dropPics(kd, [secret, path.join(tmp, 'p.png'), kept]);
    assert(fs.existsSync(secret) && fs.existsSync(path.join(tmp, 'p.png')) && !fs.existsSync(kept), 'Chỉ xóa ảnh trong kho');
    no(() => know.keepPic(kd, secret), /Ảnh mẫu/);

    // ===== Nhiều AI cùng dựng =====
    const S = { clips: [{ id: 'a', track: 'T1', start: 0, duration: 2 }, { id: 'b', track: 'V1', start: 0, duration: 5 }] };
    let clock = 0;
    const room = FrameLabRoom.create({ stamp: (s) => JSON.stringify(s.clips), now: () => clock });
    const r0 = room.sync(S);
    room.meet('c1', 'Claude'); room.meet('g1', 'Gemini');
    const edit = [{ type: 'update_clip' }];
    await room.enter('c1', async () => { S.clips[0].start = 1; room.sync(S); });
    assert.strictEqual(room.refuse(S, { session: 'c1', rev: r0, actions: edit }), '', 'Chính mình sửa thì không tính là cũ');
    assert(/Claude vừa sửa/.test(room.refuse(S, { session: 'g1', rev: r0, actions: edit })));
    assert.strictEqual(room.refuse(S, { session: 'g1', rev: r0, actions: [{ type: 'view_media' }] }), '', 'Chỉ xem thì không cần bản mới');
    assert.strictEqual(room.refuse(S, { session: 'g1', actions: edit }), '', 'Không gửi rev thì như trước');
    assert.strictEqual(room.refuse(S, { session: 'g1', rev: room.rev(), actions: edit }), '');
    S.clips[1].duration = 4;
    assert(/người dùng vừa sửa/.test(room.refuse(S, { session: 'c1', rev: room.rev(), actions: edit })) || /người dùng/.test(room.refuse(S, { session: 'c1', rev: r0 + 1, actions: edit })), 'Người dùng sửa cũng phải báo');
    room.reserve('c1', { tracks: ['T'], minutes: 10 });
    no(() => room.reserve('g1', { tracks: ['T1'] }), /Claude đang giữ/);
    no(() => room.reserve('g1', {}), /Cần tracks/);
    const after = JSON.parse(JSON.stringify(S.clips));
    after[0].start = 3;
    assert.strictEqual(room.touching(S.clips, after, 'g1').agent, 'Claude');
    assert.strictEqual(room.touching(S.clips, after, 'c1'), null);
    const vOnly = JSON.parse(JSON.stringify(S.clips)); vOnly[1].duration = 3;
    assert.strictEqual(room.touching(S.clips, vOnly, 'g1'), null, 'Lớp khác thì sửa được');
    assert(/đang giữ/.test(room.refuse(S, { session: 'g1', actions: [{ type: 'open_project' }] })));
    clock = 11 * 60000;
    assert.strictEqual(room.touching(S.clips, after, 'g1'), null, 'Hết giờ thì tự thôi giữ');
    const order = [];
    await Promise.all([room.enter('c1', async () => { order.push(1); await new Promise((r) => setTimeout(r, 30)); order.push(2); }), room.enter('g1', async () => { order.push(3); throw new Error('hỏng'); }).catch(() => {}), room.enter('c1', async () => order.push(4))]);
    assert.deepStrictEqual(order, [1, 2, 3, 4], 'Lần lượt, lượt hỏng không chặn lượt sau');

    const jobs = FrameLabJobs.create();
    let halted = false;
    const jb = jobs.start('Lâu', async (j) => { j.onStop(() => { halted = true; }); j.say('Nửa', 0.5); await new Promise((r) => setTimeout(r, 40)); j.check(); return 1; }, { id: 'x' });
    await new Promise((r) => setTimeout(r, 5));
    assert.strictEqual(jobs.active()[0].percent, 50);
    assert(jobs.stop('x') && halted && !jobs.stop('khong'));
    await nay(() => jb.done, /Đã dừng/);
    assert.strictEqual(jobs.list()[0].state, 'dung');
    assert.strictEqual(await jobs.start('Nhanh', async () => 7).done, 7);

    // ===== Hỏi trước =====
    assert.deepStrictEqual(Core.questions('Làm video về cà phê').map((x) => x.key), ['noi', 'dai', 'giong']);
    assert.deepStrictEqual(Core.questions('Dựng video 30 giây cho TikTok về cà phê').map((x) => x.key), ['giong', 'chu', 'nhac']);
    for (const t of ['Dựng video 30 giây giải thích vì sao bầu trời màu xanh, có giọng đọc và nhạc nhẹ', 'Cắt khoảng lặng', 'Áp bộ lọc màu cho toàn bộ video', 'Thêm nhạc nền', 'Xem lại cả video, tự sửa chữ đè hình']) assert.strictEqual(Core.questions(t).length, 0, t);
    assert.strictEqual(Core.questions('Làm video về cà phê', { noi: '9:16', dai: 30, giong: 'vui' }).length, 0, 'Gu của kênh trả lời thay');

    // ===== Chi phí =====
    const t0 = new Date(2026, 5, 15).getTime();
    const purse = { prices: { 'kling:video': 0.5, 'fal:video': 0 }, cap: 2, ledger: [{ t: t0, c: 1.2, n: 1 }, { t: t0, c: null, n: 2 }, { t: new Date(2026, 4, 30).getTime(), c: 99, n: 1 }] };
    const c1 = Core.costOf(purse, 'kling', 'video', 1, t0);
    assert(c1.total === 1.2 && c1.unknown === 2 && !c1.over && Core.costOf(purse, 'kling', 'video', 2, t0).over);
    const c2 = Core.costOf(purse, 'runway', 'video', 3, t0);
    assert(c2.add === null && !c2.over && Core.costLine(c2) === 'không rõ (3 lượt)', 'Chưa có giá thì ghi không rõ, không bịa số');
    assert.strictEqual(Core.costOf(purse, 'fal', 'video', 1, t0).add, 0);
    assert(Core.costOf({ ...purse, cap: 1 }, 'runway', 'video', 1, t0).over, 'Đã chạm hạn mức thì lượt không rõ giá cũng bị chặn');
    assert(/lượt không rõ giá/.test(Core.monthLine(c1)));

    // ===== Gu, công thức, video mẫu =====
    const V = (i, d, x = {}) => ({ id: `v${i}`, type: 'video', track: 'V1', start: i * d, duration: d, mediaId: 'm', transition: i ? 'fade' : 'none', ...x });
    const st1 = { project: { ratio: '9:16', name: 'X' }, mediaLibrary: [{ id: 'm', filePath: '/m.mp4' }, { id: 'n', filePath: '/n.mp3' }], clips: [V(0, 2), V(1, 2), V(2, 2, { keyframes: [{ t: 0, scale: 100 }] }), { id: 't', type: 'text', track: 'T1', text: 'Một hai ba', fontFamily: 'Anton', color: '#FFD400', captionAnim: 'word_pop', fontSize: 60, yPos: 80, start: 0, duration: 2 }, { id: 'c', type: 'text', caption: true, track: 'T2', text: 'lời', fontFamily: 'Anton', color: '#ffffff', start: 0, duration: 1 }, { id: 'n', type: 'audio', track: 'A1', name: 'Vui', mediaId: 'n', start: 0, duration: 6, volumeDb: -14 }] };
    let ch = Core.learnTaste({ id: 'k', name: 'Kênh' }, st1);
    const g1 = Core.tasteOf(ch);
    assert(g1.fonts[0] === 'Anton' && g1.colors[0] === '#ffd400' && g1.secondsPerShot === 2 && g1.musicDb === -14 && g1.ratio === '9:16' && g1.transitions[0] === 'fade', JSON.stringify(g1));
    for (let i = 0; i < 6; i++) ch = Core.learnTaste(ch, { ...st1, clips: st1.clips.map((c) => (c.type === 'text' ? { ...c, fontFamily: 'Oswald' } : c)) });
    assert.strictEqual(Core.tasteOf(ch).fonts[0], 'Oswald', 'Gu mới dần thay gu cũ');
    assert.deepStrictEqual(Core.tasteOf({ ...ch, set: { font: 'Bebas Neue', donts: 'Không dùng emoji\nKhông chữ đỏ' } }).khongNen, ['Không dùng emoji', 'Không chữ đỏ']);
    assert.strictEqual(Core.learnTaste(ch, { clips: [] }), ch);
    const rc = Core.recipeOf(st1, 'Nhanh');
    assert(rc.slots.length === 3 && rc.others.length === 2 && rc.captionStyle.fontFamily === 'Anton' && rc.media.length === 1 && rc.media[0].id === 'n');
    const u = Core.useRecipe(rc, [{ id: 'a', type: 'video', duration: 3 }, { id: 'b', type: 'video', duration: 10 }], ['Chữ mới']);
    assert(u.placed.length === 3 && u.others.find((c) => c.type === 'text').text === 'Chữ mới' && u.placed[2].look.keyframes.length === 1);
    const spans = u.placed.map((p) => [p.mediaId, p.trimStart, p.trimStart + p.duration]);
    spans.forEach((p, i) => spans.slice(0, i).forEach((q) => assert(p[0] !== q[0] || p[1] >= q[2] - 0.01 || p[2] <= q[1] + 0.01, `Không lặp lại đoạn đã dùng ${JSON.stringify(spans)}`)));
    u.placed.forEach((p, i) => assert(!i || Math.abs(p.start - (u.placed[i - 1].start + u.placed[i - 1].duration)) < 0.002, 'Các cảnh liền nhau'));
    const short = Core.fill([{ duration: 4 }], [{ id: 'a', type: 'video', duration: 1.5 }]);
    assert(short[0].duration === 1.5 && short[0].trimStart === 0, 'Nguồn ngắn thì rút ô, không lấy quá nguồn');
    no(() => Core.fill([{ duration: 1 }], []), /ít nhất một/);
    const [w, hh] = [72, 128];
    const pic = (k) => { const a = new Uint8Array(w * hh); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const [p, q] = [(x - w / 2) / k, (y - hh / 2) / k]; a[y * w + x] = 128 + 90 * Math.sin(p / 4) * Math.cos(q / 5); } return a; };
    assert(Math.abs(Core.zoomOf(pic(1), pic(1.1), w, hh) - 1.1) < 0.04, String(Core.zoomOf(pic(1), pic(1.1), w, hh)));
    assert.strictEqual(Core.zoomOf(pic(1), pic(1), w, hh), 1);
    const withText = Array.from({ length: 6 }, (_, k) => { const a = new Uint8Array(w * hh).fill(60); for (let y = 100; y < 108; y++) for (let x = 10; x < 60; x++) a[y * w + x] = (x + k) % 3 ? 20 : 240; return a; });
    const band = Core.textBand(withText, w, hh);
    assert(band && Math.abs(band.y - 81) < 6, JSON.stringify(band));
    assert.strictEqual(Core.textBand(withText.map(() => new Uint8Array(w * hh).fill(90)), w, hh), null);
    const plan = Core.planOf({ cuts: [1, 2.5, 4], from: 0, to: 6, beats: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5], zooms: [1, 1.1, 1, 1] });
    assert(plan.shots.length === 4 && plan.average === 1.5 && plan.cutsOnBeat === 1 && plan.cutsPerMinute === 30, JSON.stringify(plan));
    const lay = Core.usePlan(plan, [{ id: 'a', type: 'video', duration: 20 }]);
    assert(lay.length === 4 && lay[1].zoom === 1.1 && lay[3].start === 4);
    no(() => Core.usePlan({ shots: ['x'] }, [{ id: 'a', type: 'image' }]), /không có shots/);
    const ov = Core.overlap([{ start: 1, duration: 3, db: [-20, -20, -20, -20, -20, -20] }], [{ start: 0, duration: 6, db: Array(12).fill(-22) }]);
    assert(ov.length === 1 && ov[0].from === 1 && ov[0].to === 4 && ov[0].gap === 2, JSON.stringify(ov));
    assert.strictEqual(Core.overlap([{ start: 0, duration: 3, db: Array(6).fill(-18) }], [{ start: 0, duration: 3, db: Array(6).fill(-35) }]).length, 0);
    const cast = [{ name: 'Lan', desc: 'tóc ngắn' }, { name: 'Lan Anh', desc: 'áo đỏ' }, { name: 'Xe X1' }];
    assert.deepStrictEqual(Core.castIn('@Lan Anh lái xe x1', cast).map((c) => c.name), ['Lan Anh', 'Xe X1']);
    assert.deepStrictEqual(Core.castIn('Phong lan nở', cast).map((c) => c.name), ['Lan']);
    assert(/áo đỏ/.test(Core.castPrompt('@Lan Anh cười', [cast[1]])) && !/@/.test(Core.castPrompt('@Lan Anh cười', [cast[1]])));

    // ===== Đóng gói giữ cả các bản dựng khác =====
    const pv = path.join(tmp, 'p.png');
    const packed = path.join(tmp, 'goi.framelabz');
    await kit.pack({ out: packed, data: { project: { name: 'P', variant: 'goc', variants: [{ id: 'goc', name: 'Bản 1', clips: [] }, { id: 'b2', name: 'Bản 2', clips: [{ id: 'q', mediaId: 'mq', filePath: pv }] }] }, clips: [{ id: 'a', mediaId: 'ma', filePath: vid }], mediaLibrary: [{ id: 'ma', name: 'nguon', filePath: vid }, { id: 'mq', name: 'p', filePath: pv }] } });
    const un = await kit.unpack({ file: packed, projects: path.join(tmp, 'mo') });
    const all = fs.readFileSync(un.filePath, 'utf8');
    const again = JSON.parse(all).project.variants[1].clips[0].filePath;
    assert(fs.existsSync(again) && again !== pv, `Tệp của bản khác cũng phải đi theo: ${again}`);

    // ===== Chia việc cho subagent, rút kinh nghiệm =====
    {
      const r = FrameLabRoom.create({ stamp: (x) => JSON.stringify(x) });
      const st = { n: 1 };
      r.sync(st);
      r.openCrew('A', 'A', [{ worker: 'Phụ đề', tracks: ['T1'] }, { worker: 'Nhạc', tracks: ['A1', 'A2'] }, { worker: 'Đoạn 2', tracks: ['V1'], from: 5, to: 10 }]);
      const id = FrameLabRoom.crewId('phu de');
      assert.strictEqual(id, FrameLabRoom.crewId('Phụ đề'));
      assert.strictEqual(r.dress(id, [{ type: 'add_text' }])[0].track, 'T1');
      assert.strictEqual(r.dress(FrameLabRoom.crewId('Nhạc'), [{ type: 'add_clip', kind: 'sfx', track: 'A2' }])[0].track, 'A2');
      assert.deepStrictEqual(r.dress(FrameLabRoom.crewId('Đoạn 2'), [{ type: 'add_clip' }])[0], { type: 'add_clip', track: 'V1', start: 5, inLane: true });
      no(() => r.openCrew('A', 'A', [{ worker: 'a', tracks: ['T1'] }, { worker: 'b', tracks: ['T'] }]), /cùng chạm/);
      no(() => r.openCrew('A', 'A', [{ worker: 'a', tracks: ['T1'] }, { worker: 'A', tracks: ['V1'] }]), /tên khác/);
      no(() => r.openCrew('A', 'A', [{ worker: 'a', tracks: ['T1'] }]), /từ 2 phần/);
      assert.strictEqual(r.crewList().length, 3, 'Chia sai thì giữ nguyên cách chia cũ');
      const base = r.rev();
      st.n = 2; r.sync(st, 'to:nhac');
      assert.strictEqual(r.refuse(st, { session: id, rev: base, actions: [{ type: 'add_text' }] }), '', 'Phần khác đổi thì không phải làm lại');
      st.n = 3; r.sync(st, 'user');
      assert(/người dùng vừa sửa/.test(r.refuse(st, { session: id, rev: base, actions: [{ type: 'add_text' }] })));
      assert.strictEqual(r.closeCrew(), 3); assert.strictEqual(r.held().length, 0);

      const L = require('../renderer/js/ai-learn');
      const T = (i, o) => ({ id: i, type: 'text', caption: true, track: 'T1', start: 0, duration: 2, text: 'Xin chào.', fontSize: 30, captionAnim: 'pop', ...o });
      const kept = { id: 'cu', type: 'text', track: 'T1', start: 9, duration: 1, text: 'x', fontSize: 20 };
      const made = L.mark([kept], [kept, T('a'), T('b')]);
      assert.strictEqual(made.size, 2, 'Chỉ nhớ clip AI đụng tới');
      assert.deepStrictEqual(L.diff(made, [kept, ...made.values()]), []);
      const d = L.diff(made, [T('a', { fontSize: 44, text: 'XIN CHÀO' }), T('b', { fontSize: 46, captionAnim: 'none', text: 'XIN CHÀO' })]);
      let l = L.merge(L.merge([], 'mon-an', d), 'mon-an', d);
      assert(l.every((x) => x.n === 2 && x.form === 'mon-an') && l.some((x) => /cỡ chữ 30 sửa thành 46/.test(x.text)) && l.some((x) => /viết hoa toàn bộ/.test(x.text)));
      assert.deepStrictEqual(L.pick(l, 'game'), [], 'Dạng khác không nạp nhầm');
      l = L.note(l, 'chung', 'Đừng dùng nhãn dán khi bán hàng'); l = L.note(l, 'chung', 'Đừng dùng nhãn dán khi bán hàng nhé');
      assert.strictEqual(l.filter((x) => x.own).length, 1, 'Ghi chú trùng thì gộp');
      for (const x of ['ngắn', 'xem https://a.b/c nhé', 'api key của tôi là 123']) no(() => L.note(l, 'chung', x));
      { // Đề xuất sau khi xuất: chờ duyệt, bỏ rồi thì thôi
        let q = L.propose([], 'game', ['Mở đầu bằng cảnh hay nhất', 'Mở đầu bằng cảnh hay nhất nhé', 'x', { text: 'Phụ đề cỡ 52 ở giữa' }, 'xem https://a.b'], 'AI', 5);
        assert.strictEqual(q.length, 2); assert.deepStrictEqual(L.pick(q, 'game'), [], 'Chưa duyệt thì chưa dùng');
        q = L.decide(L.decide(q, q[0].id, true, 9), q[1].id, false, 9);
        assert.deepStrictEqual(L.pick(q, 'game'), ['Mở đầu bằng cảnh hay nhất']);
        assert.strictEqual(L.propose(q, 'game', ['Phụ đề cỡ 52 ở giữa']).length, 2, 'Đã bỏ thì không đề xuất lại');
        assert.strictEqual(L.note(q, 'game', 'Phụ đề cỡ 52 ở giữa').filter((x) => !x.is).length, 2, 'Tự nhập thì vẫn được');
        const f = L.facts([0, 1, 2].flatMap((i) => [{ type: 'video', track: 'V1', start: i * 2, duration: 2 }, T(`c${i}`, { start: i * 2, fontFamily: 'Anton', yPos: 70 })]));
        assert(f.shots === 3 && f.seconds === 6 && f.captions.size === 30 && L.ideas(f).length === 2, JSON.stringify(f));
        assert.deepStrictEqual(L.readIdeas('```json\n["a b c", {"text":"d e f"}]\n```'), ['a b c', 'd e f']); assert.deepStrictEqual(L.readIdeas('hỏng'), []);
        assert(L.askPrompt(f, 'Game', q, 'game').prompt.includes('Người dùng không muốn: ["Phụ đề cỡ 52 ở giữa"]'));
      }
      for (let i = 0; i < 90; i++) l = L.note(l, 'game', `Điều số ${i} riêng biệt ${'abcdefghij'[i % 10]}${i * 7} ${i * 13}`);
      assert(l.filter((x) => x.form === 'game').length <= 40 && L.pick(l, 'game').length <= 12);
    }

    // ===== Hướng dẫn cho AI =====
    ALLOWED.filter((a) => !['capture_snapshot', 'open_project'].includes(a)).forEach((a) => assert(ACTIONS.includes(a), `Hướng dẫn thiếu lệnh ${a}`));
    assert(guide('1').includes('HỎI TRƯỚC RỒI DỰNG') && ACTIONS.includes('rev cũ'));
    assert(Book.LIST.length >= 6 && Book.LIST.every((x) => x.id && x.name && x.text.length > 900 && !/https?:/.test(x.text)));
    const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
    ['ai-core', 'agent-room', 'ai-learn', 'so-tay', 'lab-bridge', 'ai-kho'].forEach((f) => assert(html.includes(`js/${f}.js`), f));
    ['btnJobs', 'btnLinkAll', 'variantBar', 'btnConnectClaude', 'agentBridgePathInput'].forEach((i) => assert(html.includes(`id="${i}"`), i));
  } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  console.log('  OK Phòng AI, nối AI, nhiều AI, việc nền, chi phí, gu, công thức, video mẫu, kỹ năng');
};
if (require.main === module) module.exports().catch((e) => { console.error(e); process.exit(1); });
