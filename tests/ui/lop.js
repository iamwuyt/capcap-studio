// Các công cụ quanh người nói: khung xem trước và tệp xuất phải trùng nhau trên cảnh đang chuyển động
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const engine = require('../../electron/ffmpeg-engine');

module.exports = ({ js, cmd, until, sleep, anh, openTab, openProject, makeProject, TMP, MEDIA, click }) => {
  const bin = engine.resolveBinary('ffmpeg');
  const ff = (...a) => execFileSync(bin, ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 28 });
  const [W, H] = [270, 480];
  const nguoi = path.join(MEDIA, 'nguoi.mp4');
  const that = process.env.FRAMELAB_NGUOI;
  // "Người" là khối cam chạy qua lại trên nền xanh có sọc trôi; mặt là ô sáng phía trên
  function footage() {
    if (fs.existsSync(nguoi)) return;
    // Đặt FRAMELAB_NGUOI (video thật) và chép mô hình vào userData/models để thử bằng AI thật
    if (that) fs.copyFileSync(that, nguoi); else
    ff('-f', 'lavfi', '-i', "color=c=0x2050a0:s=360x640:r=30:d=5,drawgrid=w=60:h=60:t=6:c=0x40a0e0,scroll=h=0.004", '-f', 'lavfi', '-i', 'color=c=0xe07020:s=150x330:r=30:d=5', '-f', 'lavfi', '-i', 'color=c=0xffd8b0:s=90x100:r=30:d=5', '-f', 'lavfi', '-i', 'aevalsrc=if(lt(mod(t\\,2)\\,1.3)\\,0.4*sin(2*PI*220*t)\\,0):s=44100:d=5',
      '-filter_complex', "[0][1]overlay=x='105+60*sin(t*2)':y=310:eval=frame[a];[a][2]overlay=x='135+60*sin(t*2)':y=215:eval=frame[v]", '-map', '[v]', '-map', '3:a', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', nguoi);
    ff('-f', 'lavfi', '-i', 'testsrc2=s=600x600', '-frames:v', '1', path.join(MEDIA, 'the.png'));
    ff('-f', 'lavfi', '-i', 'color=c=0x20c050:s=360x640', '-frames:v', '1', path.join(MEDIA, 'broll.png'));
  }
  // Mô hình AI không tải trong kiểm thử: nhận người và mặt theo màu
  const fakeAi = () => that || js(`(() => { const M = FrameLabML; M.need = async () => {};
    const warm = (r, g, b) => r > 165 && r > b + 35;
    M.personMask = async (px, w, h) => { const o = new Uint8ClampedArray(w * h); for (let i = 0; i < o.length; i++) o[i] = warm(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) ? 255 : 0; return o; };
    M.faces = async (src) => { const d = src.getContext('2d').getImageData(0, 0, src.width, src.height).data; let [a, b, c, e] = [1e9, 1e9, -1, -1]; for (let y = 0; y < src.height; y += 2) for (let x = 0; x < src.width; x += 2) { const i = (y * src.width + x) * 4; if (d[i] > 225 && d[i + 1] > 185 && d[i + 2] > 140 && d[i + 2] < 210) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); } } return c - a > src.width * 0.05 ? [{ x: a / src.width, y: b / src.height, w: (c - a) / src.width, h: (e - b) / src.height, p: 0.9 }] : []; };
    return 0; })()`);
  const person = { id: 'v1', mediaId: 'mn', type: 'video', track: 'V1', name: 'nguoi.mp4', filePath: nguoi, start: 0, trimStart: 0.5, duration: 4, sourceDuration: 5, speed: 1, scale: 100, posX: 0, posY: 0, opacity: 100, volume: 100, hasAudio: true, effect: 'none', filterPreset: 'none' };
  const lib = () => [
    { id: 'mn', name: 'nguoi.mp4', type: 'video', filePath: nguoi, duration: 5, width: 360, height: 640, hasAudio: true },
    { id: 'the', name: 'the.png', type: 'image', filePath: path.join(MEDIA, 'the.png'), duration: 5, width: 600, height: 600 },
    { id: 'br', name: 'broll.png', type: 'image', filePath: path.join(MEDIA, 'broll.png'), duration: 5, width: 360, height: 640 }
  ];
  const pic = (id, m, start, duration, extra = {}) => ({ ...person, id, mediaId: m, type: 'image', name: m, filePath: lib().find((x) => x.id === m).filePath, track: 'V2', start, duration, trimStart: 0, hasAudio: false, ...extra });
  const open = async (name, clips) => { footage(); const r = await openProject(makeProject(name, clips, lib())); assert(r.ok, JSON.stringify(r).slice(0, 200)); await fakeAi(); await js(`(() => { const s = FrameLabTools.context().state; s.inspectorTab = 'video'; s.textInspectorTab = 'style'; const e = document.getElementById('exportResSelect'); if (![...e.options].some((o) => o.value === '720')) throw new Error('Không có cỡ 720'); e.value = '720'; })();0`); await sleep(300); };
  const tool = async (id, options = {}, extra = {}) => { const r = await cmd([{ type: 'run_tool', tool: id, options, ...extra }]); assert(r.ok && r.results[0].ok, `${id}: ${JSON.stringify(r.results || r).slice(0, 400)}`); return r.results[0]; };
  const clips = () => js(`JSON.parse(JSON.stringify(FrameLabTools.context().state.clips))`);
  const seen = async (t) => {
    await js(`(() => { const c = FrameLabTools.context(); c.select(null); c.seek(${t + 0.001}); })();0`);
    await sleep(350);
    const b = await js(`new Promise((ok) => { const c = FrameLabTools.context(); c.seek(${t + 0.001}); setTimeout(() => { const o = document.createElement('canvas'); o.width = ${W}; o.height = ${H}; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(document.getElementById('previewCanvas'), 0, 0, ${W}, ${H}); const d = x.getImageData(0, 0, ${W}, ${H}).data; let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode.apply(null, d.subarray(i, i + 8192)); ok(btoa(s)); }, 260); })`);
    return Buffer.from(b, 'base64');
  };
  const frame = (file, t) => ff('-ss', String(Math.max(0, t - 0.01)), '-i', file, '-frames:v', '1', '-vf', `scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-');
  // Xuất rồi so từng mốc: phần điểm ảnh lệch rõ phải rất ít
  async function same(name, times, max = 0.01) {
    const out = await js(`FrameLabTools.context().exportVariant({ name: '${name}' }, () => false)`);
    const bad = [];
    for (const t of times.map((v) => Math.round(v * 30) / 30)) {
      const [a, b] = [await seen(t), frame(out, t)];
      let [off, sum] = [0, 0];
      // Mép hình cho lệch tối đa một điểm ảnh: FFmpeg làm tròn cỡ và chỗ đứng về số chẵn
      const near = (i) => { let best = 255; for (const k of [0, 4, -4, W * 4, -W * 4, W * 4 + 4, W * 4 - 4, -W * 4 + 4, -W * 4 - 4]) { const j = i + k; if (j < 0 || j >= b.length) continue; best = Math.min(best, Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]))); } return best; };
      for (let i = 0; i < a.length; i += 4) { const d = near(i); sum += d; if (d > 48) off++; }
      const part = off / (W * H);
      if (process.env.FRAMELAB_ANH) {
        const raw = [a, b].map((buf, i) => { const f = path.join(TMP, `so_${i}.rgba`); fs.writeFileSync(f, buf); return ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', f]; });
        ff(...raw[0], ...raw[1], '-filter_complex', 'hstack,format=rgb24', '-frames:v', '1', path.join(process.env.FRAMELAB_ANH, `${name}-${t.toFixed(2)}.png`));
      }
      console.log(`    ${name} ${t.toFixed(2)}s: lệch ${(part * 100).toFixed(2)}%, trung bình ${(sum / (W * H)).toFixed(1)}`);
      if (part > max) bad.push(`${t}s lệch ${(part * 100).toFixed(2)}%`);
    }
    assert(!bad.length, `${name}: ${bad.join(', ')}`);
    return out;
  }
  const px = (buf, u, v) => { const i = (Math.floor(v * H) * W + Math.floor(u * W)) * 4; return [buf[i], buf[i + 1], buf[i + 2]]; };

  module.exports.kit = { open, tool, clips, seen, frame, same, px, person, lib, pic, ff };
  return [
    ['Lớp sau người: ảnh và chữ nằm dưới người, xuất đúng như xem trước, dùng lại người đã tách', async () => {
      await open('SauNguoi', [{ ...person, keyframes: [{ t: 0, posX: 0, posY: 0, scale: 100, opacity: 100 }, { t: 3, posX: 40, posY: -30, scale: 130, opacity: 100 }] }, pic('b1', 'br', 0.8, 2.4, { scale: 60 })]);
      const r = await tool('sau-nguoi', {}, { clipId: 'b1' });
      assert(/sau người/.test(r.msg || JSON.stringify(r)), JSON.stringify(r));
      const c = await clips();
      const m = c.find((x) => x.id === 'v1').matte;
      assert(c.find((x) => x.id === 'b1').behindPerson && m.length === 1 && fs.existsSync(m[0].file) && m[0].dur < 3.4, JSON.stringify(m));
      const shot = await seen(1.5);
      const [r0, g0, b0] = px(shot, 0.62, 0.62);
      assert(that || r0 > 170 && b0 < 90, `Người phải nằm trên ảnh: ${[r0, g0, b0]}`);
      await same('lop-sau-nguoi', [1, 2.8]);
      // Tắt đi bật lại không phải tách lần nữa
      const n = fs.statSync(m[0].file).mtimeMs;
      await tool('sau-nguoi', {}, { clipId: 'b1', action: 'off' });
      assert(!(await clips()).find((x) => x.id === 'b1').behindPerson);
      await tool('sau-nguoi', {}, { clipId: 'b1' });
      assert.strictEqual(fs.statSync(m[0].file).mtimeMs, n);
      // Dời lớp ra ngoài phần đã tách rồi xuất: app tự tách nốt
      await cmd([{ type: 'update_clip', clipId: 'b1', start: 0, duration: 4 }]);
      await same('lop-sau-nguoi-keo-dai', [0.3, 3.6]);
      // Đang phát: lớp người và hình gốc là hai trình phát, lệch nhau thì khối cam rộng ra
      if (!that) {
        await js(`(() => { const x = FrameLabTools.context(); x.select(null); x.seek(0.2); document.getElementById('btnPlayPause').click(); })();0`);
        await sleep(900);
        const wide = await js(`(async () => { const k = document.getElementById('previewCanvas'); const out = []; for (let n = 0; n < 12; n++) { await new Promise((r) => setTimeout(r, 90)); const st = FrameLabTools.context().state; const d = k.getContext('2d').getImageData(0, Math.round(k.height * 0.9), k.width, 1).data; let c = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 165 && d[i] > d[i + 2] + 60) c++; const e = FrameLabTools.context().evalKeys(st.clips.find((q) => q.id === 'v1'), st.currentTime); out.push(c - (150 / 360) * k.width * e.scale / 100); } return [FrameLabTools.context().state.isPlaying, out.map((v) => Math.round(v))]; })()`);
        await js(`FrameLabTools.context().pause();0`);
        console.log(`    khi phát: khối người rộng thêm (px trên khung 540): lệch ${wide[1].join(' ')}`);
        assert(wide[0], 'Phải đang phát');
      }
      const cut = (await clips()).find((x) => x.id === 'v1').matte;
      assert(cut.length > 1 && cut.slice(1).reduce((n, q) => n + q.dur, 0) < 3.4, `Chỉ tách phần còn thiếu: ${JSON.stringify(cut)}`);
      await js(`(() => { const c = FrameLabTools.context(); c.select('b1'); c.refresh(); })();0`);
      assert(await js(`document.querySelector('[data-lop="back"]').checked`), 'Công tắc Sau người phải bật');
      await anh('sau-nguoi-chi-tiet');
      await cmd([{ type: 'delete_clip', clipId: 'b1' }]);
      const t = await cmd([{ type: 'add_text', text: 'ĐẰNG SAU', start: 0.5, duration: 3, fontSize: 90, yPos: 62, behindPerson: true, as: 'a' }]);
      assert(t.ok, JSON.stringify(t).slice(0, 200));
      await same('lop-chu-sau-nguoi', [1.4]);
    }],
    ['Ảnh quay quanh người: nửa vòng sau lưng nửa vòng trước mặt, chỉnh được, xuất khớp', async () => {
      await open('AnhQuay', [person]);
      await js(`FrameLabTools.context().seek(0.2);0`);
      await tool('anh-quay', { images: ['the', 'br'], count: 4, size: 24, radius: 34, tilt: 30, secs: 3, len: 3.5, follow: true });
      const c = (await clips()).find((x) => x.art && x.art.kind === 'orbit');
      assert(c && c.art.count === 4 && c.follow && c.follow.path.length > 4, JSON.stringify(c).slice(0, 300));
      await same('lop-anh-quay', [0.9, 1.7]);
      await js(`(() => { const x = FrameLabTools.context(); x.select('${c.id}'); x.refresh(); })();0`);
      await js(`(() => { const e = document.querySelector('[data-lop="radius"]'); e.value = 20; e.dispatchEvent(new Event('input')); })();0`);
      assert.strictEqual((await clips()).find((x) => x.id === c.id).art.radius, 20);
      await anh('anh-quay-chi-tiet');
    }],
    ['Mặt nạ vẽ tay: viền mềm, đảo vùng, bám vật có mốc sửa được, xuất khớp', async () => {
      await open('MatNa', [pic('n', 'br', 0, 4, { track: 'V1' }), { ...person, id: 'v2', track: 'V2', hasAudio: false }]);
      await js(`FrameLabTools.context().seek(1);0`);
      const r = await tool('mat-na-ve', { points: [[0.28, 0.3], [0.5, 0.27], [0.75, 0.32], [0.78, 0.75], [0.5, 0.86], [0.24, 0.72]], feather: 30, chase: true }, { clipId: 'v2', time: 1 });
      const c = (await clips()).find((x) => x.id === 'v2');
      assert(c.cutMask.kf.length >= 3 && c.cutMask.kf.length < 40, `Số mốc ${c.cutMask.kf.length} ${JSON.stringify(r)}`);
      const move = Math.max(...c.cutMask.kf.map((k) => k.x)) - Math.min(...c.cutMask.kf.map((k) => k.x));
      assert(that || move > 0.12, `Mặt nạ phải đi theo vật: ${move}`);
      await same('lop-mat-na', [0.5, 2.5]);
      await cmd([{ type: 'update_clip', clipId: 'v2', cutMask: { invert: true }, posX: 30, scale: 90 }]);
      await same('lop-mat-na-dao', [2]);
      // Bảng Chi tiết và bảng sửa nét
      await js(`(() => { const x = FrameLabTools.context(); x.select('v2'); x.seek(1.5); x.refresh(); document.querySelector('[data-lop-do="edit"]').click(); })();0`);
      await sleep(300);
      assert.strictEqual(await js(`document.querySelectorAll('.lop-board circle').length`), 6);
      await anh('mat-na-sua-net');
      await js(`document.querySelector('.lop-board [data-no]').click();0`);
      assert(await js(`!document.querySelector('.lop-board')`));
    }],
    ['Mặt nạ vẽ bằng chuột trên khung xem trước', async () => {
      await open('MatNaChuot', [person]);
      await js(`(() => { const x = FrameLabTools.context(); x.select('v1'); x.seek(1); x.refresh(); document.querySelector('[data-lop-do="free"]').click(); })();0`);
      await until(() => js(`Boolean(document.querySelector('.lop-board'))`), 'bảng vẽ');
      await js(`(() => { const b = document.querySelector('.lop-board'); b.setPointerCapture = () => {}; const r = b.getBoundingClientRect(); const go = (t, k) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: r.left + r.width * (0.5 + 0.3 * Math.cos(k)), clientY: r.top + r.height * (0.5 + 0.2 * Math.sin(k)) })); go('pointerdown', 0); for (let i = 1; i < 60; i++) go('pointermove', (i / 60) * Math.PI * 2); go('pointerup', 6.28); })();0`);
      await until(() => js(`!FrameLabTools.busy()`), 'xong nét vẽ');
      const m = (await clips())[0].cutMask;
      assert(m.kind === 'path' && m.pts.length >= 6 && m.pts.length < 40, JSON.stringify(m).slice(0, 200));
      const xs = m.pts.map((p) => p.x);
      assert(Math.abs(Math.min(...xs) - 0.2) < 0.03 && Math.abs(Math.max(...xs) - 0.8) < 0.03, xs.join());
      await click('btnUndo');
      assert(!(await clips())[0].cutMask, 'Hoàn tác bỏ mặt nạ');
    }],
    ['Bảng của từng công cụ quanh người mở được, không tràn ngang, tốc độ vẽ còn mượt', async () => {
      await open('BangLop', [{ ...person }, pic('b1', 'br', 0, 4, { scale: 50, behindPerson: true }), { ...person, id: 'v3', track: 'V3', hasAudio: false, scale: 60, cutMask: { kind: 'ellipse', box: { x: 0.2, y: 0.3, w: 0.6, h: 0.4 }, feather: 40, line: { w: 6, color: '#ffffff' } } }, { id: 'k1', type: 'text', caption: true, track: 'T1', name: 'a', text: 'Câu phụ đề đủ dài để xem bảng chọn câu hiển thị ra sao', start: 0, duration: 2, fontFamily: 'Montserrat', fontSize: 34 }]);
      await js(`FrameLabTools.context().setSetting('channels', [{ name: 'Học tiếng Việt', sub: '@a', style: 'goc', color: '#0ea5e9', bar: true }]);0`);
      await openTab('tools');
      await js(`(() => { const b = document.querySelector('[data-do="back"]'); if (b) b.click(); })();0`);
      await anh('cong-cu');
      const set = { 'nguoi-nho': { when: 'cau' }, 'nhan-cau': { pick: 'tay' }, 'goi-chu': { style: 'tra-loi' } };
      for (const id of ['sau-nguoi', 'anh-quay', 'nguoi-nho', 'truoc-sau', 'mat-na-ve', 'tranh-mat', 'goi-chu', 'dung-reel', 'nhan-cau', 'khung-kenh']) {
        await js(`(() => { FrameLabTools.open('${id}'); const c = FrameLabTools.context(); c.rerender(); Object.assign(FrameLabTools.view.values['${id}'], ${JSON.stringify(set[id] || {})}); c.rerender(); })();0`);
        await sleep(250);
        const wide = await js(`(() => { const b = document.getElementById('mediaBody'); return [b.scrollWidth - b.clientWidth, Boolean(b.querySelector('[data-act]'))]; })()`);
        assert(wide[0] <= 1 && wide[1], `${id} tràn ngang ${wide}`);
        await anh(`bang-${id}`);
      }
      await js(`(() => { const c = FrameLabTools.context(); c.select('b1'); c.refresh(); document.querySelector('.lop-wrap').scrollIntoView(); })();0`);
      await anh('lop-chi-tiet');
      // Vẽ một khung có lớp người và mặt nạ mềm không được chậm hẳn so với bình thường
      const ms = await js(`(async () => { const c = FrameLabTools.context(); c.select(null); c.seek(1); await FrameLabLop.ready(); c.refresh(); await new Promise((r) => setTimeout(r, 1500)); const t = performance.now(); for (let i = 0; i < 20; i++) c.repaint(); document.getElementById('previewCanvas').getContext('2d').getImageData(0, 0, 1, 1); return (performance.now() - t) / 20; })()`);
      console.log(`    vẽ một khung: lệch chuẩn ${ms.toFixed(1)} ms`);
      assert(ms < 120, `Vẽ một khung mất ${ms} ms`);
    }],
    ['Trước và sau: hai clip liền nhau thành vạch quét, có nhãn, xuất khớp', async () => {
      await open('TruocSau', [{ ...person, duration: 3 }, pic('n', 'br', 3, 3, { track: 'V1' }), pic('n2', 'the', 6, 2, { track: 'V1' })]);
      await tool('truoc-sau', { clips: ['v1', 'n'], kind: 'quet', dir: 'ngang' });
      const c = await clips();
      const b = c.find((x) => x.id === 'n');
      assert(b.track === 'V2' && b.start === 0 && b.duration === 3 && c.find((x) => x.id === 'n2').start === 3, JSON.stringify(c.map((x) => [x.id, x.track, x.start, x.duration])));
      await same('lop-truoc-sau', [1.2, 1.9]);
      await tool('truoc-sau', { clips: ['v1', 'n'], kind: 'lac', dir: 'doc', labels: ['Cũ', 'Mới'] });
      await same('lop-truoc-sau-doc', [0.6]);
      await js(`(() => { const x = FrameLabTools.context(); x.select('n'); x.seek(1); x.refresh(); })();0`);
      await anh('truoc-sau-chi-tiet');
    }],
    ['Người thu nhỏ trên b-roll: khung tròn, bo góc và cắt nền, tự vào theo câu', async () => {
      const cap = (id, text, start, duration) => ({ id, type: 'text', caption: true, track: 'T1', name: text, text, start, duration, fontFamily: 'Montserrat', fontSize: 36, color: '#ffffff', strokeWidth: 5, yPos: 80, wrapWidth: 90 });
      await open('NguoiNho', [person, cap('k1', 'Mở đầu', 0, 1), cap('k2', 'Câu có hình minh họa', 1, 1.6), cap('k3', 'Kết', 2.8, 1)]);
      await tool('nguoi-nho', { shape: 'tron', at: 'duoi-phai', when: 'cau', lines: [2], media: ['br'] });
      let c = await clips();
      const p = c.find((x) => x.pip);
      const b = c.find((x) => x.mediaId === 'br');
      assert(p && b && Math.abs(p.start - 1) < 0.01 && Math.abs(p.duration - 1.6) < 0.01 && Number(p.track.slice(1)) > Number(b.track.slice(1)) && p.trimStart === 1.5, JSON.stringify([p, b]).slice(0, 400));
      await same('lop-nguoi-nho-tron', [0.6, 2.3]);
      await tool('nguoi-nho', { shape: 'bo', at: 'tren-trai', size: 45, when: 'broll' });
      await same('lop-nguoi-nho-bo', [1.8]);
      await tool('nguoi-nho', { shape: 'nguoi', at: 'duoi-trai', size: 40, when: 'broll' });
      c = await clips();
      assert(c.filter((x) => x.pip).length === 1, 'Chạy lại phải thay khung cũ');
      await same('lop-nguoi-nho-cat', [1.8]);
    }],
    ['Khung kênh: lưu theo kênh, dài bằng video, thanh tiến độ chạy, xuất khớp', async () => {
      await open('KhungKenh', [person]);
      for (const style of ['thanh', 'vien', 'goc', 'tin']) {
        await tool('khung-kenh', { name: 'Học tiếng Việt mỗi ngày', sub: '@hoctiengviet', style, color: '#ff3b5c', logo: 'the', bar: true });
        await same(`lop-khung-${style}`, [style === 'thanh' ? 3 : 2]);
      }
      await tool('khung-kenh', { name: 'Kênh A', sub: 'Mẹo ngắn', style: 'tin', color: '#0ea5e9' }, { action: 'save' });
      await cmd([{ type: 'update_clip', clipId: 'v1', duration: 3 }]);
      await tool('khung-kenh', { kenh: 'Kênh A' });
      const c = (await clips()).filter((x) => x.art && x.art.kind === 'frame');
      assert(c.length === 1 && c[0].text === 'Kênh A' && c[0].duration === 3 && c[0].art.style === 'tin', JSON.stringify(c));
      await js(`FrameLabTools.context().select('${c[0].id}');FrameLabTools.context().refresh();0`);
      await anh('khung-kenh-chi-tiet');
    }],
    ['Nhấn câu: phóng vào mặt, thẻ ảnh bật lên; chữ tránh mặt đứng yên một chỗ', async () => {
      const cap = (id, text, start, duration, yPos = 42) => ({ id, type: 'text', caption: true, track: 'T1', name: text, text, start, duration, fontFamily: 'Montserrat', fontSize: 34, color: '#ffffff', strokeWidth: 5, yPos, wrapWidth: 90 });
      await open('NhanCau', [person, cap('k1', 'Xin chào các bạn', 0, 1), cap('k2', 'Giảm 50% là điều quan trọng nhất', 1, 1.5), cap('k3', 'Hẹn gặp lại', 2.6, 1.2)]);
      await tool('nhan-cau', { count: 1, zoom: 130, images: ['the'] });
      let c = await clips();
      const v = c.find((x) => x.id === 'v1');
      const card = c.find((x) => x.card);
      assert(v.keyframes.length === 4 && Math.abs(v.keyframes[1].scale - 130) < 0.1 && v.keyframes[0].t === 1 && card && card.start === 1, JSON.stringify([v.keyframes, card && card.start]));
      const before = JSON.stringify(v.keyframes);
      await tool('nhan-cau', { lines: [2], zoom: 130, images: ['the'] });
      c = await clips();
      assert(JSON.stringify(c.find((x) => x.id === 'v1').keyframes) === before && c.filter((x) => x.card).length === 1, 'Chạy lại không được phóng chồng');
      await tool('tranh-mat');
      const ys = (await clips()).filter((x) => x.caption).map((x) => x.yPos);
      assert(new Set(ys).size === 1 && ys[0] !== 42, `Chữ phải dời khỏi mặt và đứng một chỗ: ${ys}`);
      const zone = await js(`FrameLabTools.kit.asJob('tranh-mat', async () => { const f = await FrameLabLop.facesOn(0, 4); return f.flatMap((x) => x.faces).map((q) => [q.y, q.y + q.h]); })`);
      assert(zone.length > 5 && zone.every(([a, b]) => ys[0] / 100 < a || ys[0] / 100 > b), JSON.stringify([ys[0], zone.slice(0, 3)]));
      await same('lop-nhan-cau', [1.12, 1.9]);
    }],
    ['Gói chữ: đủ kiểu, dấu tiếng Việt, sửa được, thẻ trả lời bình luận, xuất khớp', async () => {
      await open('GoiChu', [person]);
      const ids = await js(`FrameLabLop.PACKS.map((p) => p.id)`);
      const acts = ids.map((style, i) => ({ type: 'run_tool', tool: 'goi-chu', options: { style, text: style === 'tra-loi' ? 'Người mới nên bắt đầu từ đâu ạ?' : 'Những Mẹo Đỉnh Ổ', start: i * 0.4, duration: 0.4, name: '@lan_anh' } }));
      const r = await cmd(acts);
      assert(r.ok && r.results.every((x) => x.ok), JSON.stringify(r.results).slice(0, 300));
      const c = (await clips()).filter((x) => x.art);
      assert.strictEqual(c.length, ids.length);
      await same('lop-goi-chu', ids.map((_, i) => Math.round((i * 0.4 + 0.3667) * 30) / 30));
      await openTab('text');
      await js(`document.querySelector('[data-textsub="pack"]').click();0`);
      await until(() => js(`document.querySelectorAll('[data-pack]').length === ${ids.length}`), 'gói chữ');
      await sleep(900);
      await js(`(() => { const x = FrameLabTools.context(); x.select('${c[c.length - 1].id}'); x.refresh(); })();0`);
      await anh('goi-chu');
      const n = (await clips()).length;
      await js(`document.querySelector('[data-pack="phat-sang"]').click();0`);
      assert.strictEqual((await clips()).length, n + 1);
      await click('btnUndo');
      assert.strictEqual((await clips()).length, n, 'Một lần hoàn tác');
    }],
    ['Dựng reel từ video nói khi không có AI nghe lời: cắt lặng, phóng, thẻ ảnh, nhạc, khung, một lần hoàn tác, không tự xuất', async () => {
      await open('Reel', [{ ...person, trimStart: 0, duration: 5 }]);
      await js(`(() => { const x = FrameLabTools.context(); x.aiReady = () => false; x.hasAi = () => false; x.setSetting('channels', [{ name: 'Kênh A', sub: '@a', style: 'goc', color: '#0ea5e9', bar: true }]); })();0`);
      const outs = fs.readdirSync(path.join(TMP, 'FrameLab', 'Video-xuat')).length;
      const r = await tool('dung-reel', {});
      const c = await clips();
      const v = c.filter((x) => x.track === 'V1');
      const len = Math.max(...v.map((x) => x.start + x.duration));
      assert(v.length >= 2 && len < 4.7 && c.some((x) => x.type === 'audio' && x.duck) && c.some((x) => x.art && x.art.kind === 'frame') && c.some((x) => x.card) && v.some((x) => (x.keyframes || []).length > 1), JSON.stringify([r, c.map((x) => [x.track, x.type, x.name, x.start, x.duration])]).slice(0, 700));
      assert(/chưa có AI nghe lời/.test(JSON.stringify(r)), JSON.stringify(r));
      assert.strictEqual(fs.readdirSync(path.join(TMP, 'FrameLab', 'Video-xuat')).length, outs, 'Không được tự xuất');
      await same('lop-reel', [0.5, 2, 2.6]);
      await openTab('tools');
      await js(`FrameLabTools.context().select(null);FrameLabTools.context().refresh();0`);
      await anh('reel');
      await click('btnUndo');
      const back = await clips();
      assert(back.length === 1 && back[0].duration === 5, 'Một lần hoàn tác phải về như cũ');
    }],
    ['Dựng reel từ video có phụ đề: câu quan trọng được phóng, chữ tránh mặt', async () => {
      const words = (s, a, b) => { const l = s.split(' '); return l.map((w, i) => ({ word: w, start: a + ((b - a) * i) / l.length, end: a + ((b - a) * (i + 1)) / l.length })); };
      const cap = (id, text, start, end) => ({ id, type: 'text', caption: true, track: 'T1', name: text, text, start, duration: end - start, fontFamily: 'Be Vietnam Pro', fontSize: 36, color: '#ffffff', strokeWidth: 0, yPos: 45, wrapWidth: 90, words: words(text, start, end) });
      await open('ReelChu', [{ ...person, trimStart: 0, duration: 5 }, cap('k1', 'Xin chào ừm các bạn', 0, 1.3), cap('k2', 'Ba lỗi quan trọng nhất cần tránh', 2, 3.3), cap('k3', 'Cảm ơn đã xem', 4, 5)]);
      await tool('dung-reel', { frame: false, music: 'khong', pics: false });
      const c = await clips();
      const caps = c.filter((x) => x.caption);
      assert(caps.length === 3 && caps.every((x) => x.strokeWidth === 6 && x.yPos !== 45) && !/ừm/.test(caps[0].text), JSON.stringify(caps.map((x) => [x.text, x.yPos, x.start])));
      await same('lop-reel-chu', [0.6, 1.6]);
    }],
    ['Trả lại cỡ xuất mặc định', async () => { await js(`document.getElementById('exportResSelect').value = '1080';0`); }]
  ];
};
