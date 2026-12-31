// Dựng chuyên sâu trong app thật: thao tác bằng chuột, xem trước và tệp xuất trùng nhau
const assert = require('assert');
const fs = require('fs');
const path = require('path');

module.exports = ({ js, cmd, until, sleep, anh, openTab, state, TMP, MEDIA, win }) => {
  const { open, tool, clips, seen, same, px, person, pic, ff } = require('./lop').kit;
  const S = 'FrameLabTools.context().state';
  const one = async (a) => { const r = (await cmd([a])).results[0]; assert(r.ok, JSON.stringify(r).slice(0, 400)); return r; };
  const pick = (id, tab, at) => js(`(() => { const x = FrameLabTools.context(); x.select('${id}'); ${S}.selectedClipIds = ['${id}']; ${S}.inspectorTab = '${tab}'; x.seek(${at}); x.refresh(); return 0; })()`);
  const at = (sel) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('Không có ${sel.replace(/['"\\]/g, '')}'); e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width, b.height]; })()`);
  const mouse = (type, x, y, o = {}) => win().webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, ...o });
  const drag = async (from, to, mod = []) => { mouse('mouseMove', ...from); mouse('mouseDown', ...from, { modifiers: [...mod, 'leftButtonDown'] }); for (let i = 1; i <= 4; i++) { mouse('mouseMove', from[0] + ((to[0] - from[0]) * i) / 4, from[1] + ((to[1] - from[1]) * i) / 4, { modifiers: [...mod, 'leftButtonDown'] }); await sleep(20); } mouse('mouseUp', ...to); await sleep(120); };
  const press = (sel) => js(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) throw new Error('Không có nút'); b.click(); return 0; })()`);
  const slide = (sel, v) => js(`(() => { const x = document.querySelector(${JSON.stringify(sel)}); x.value = ${v}; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); return 0; })()`);
  const get = async (id) => (await clips()).find((c) => c.id === id);

  return [
    ['Dựng sâu: đường cong keyframe, cắt khung chạy, tốc độ tự vẽ, xuất khớp', async () => {
      await open('DS1', [{ ...person, keyframes: [{ t: 0, posX: -60, posY: 0, scale: 60, opacity: 100 }, { t: 2, posX: 60, posY: 0, scale: 100, opacity: 100 }] }]);
      await pick('v1', 'video', 0.5);
      await press('.dg-main [data-ease="nay"]');
      assert.strictEqual((await get('v1')).keyframes[0].e, 'nay');
      const [x, y] = await at('.dg-ease .dg-dots i');
      await drag([x, y], [x + 40, y + 20]);
      assert(Array.isArray((await get('v1')).keyframes[0].e), 'Kéo tay cầm ra đường cong riêng');
      await press('.dg-main [data-ease="nay"]');
      // Cắt khung: đặt hai mốc
      await press('[data-key="cut"]');
      await js(`FrameLabTools.context().seek(2.5); FrameLabTools.context().renderInspector(); 0`);
      await slide('#dungVideo [data-r="0"]', 40); await slide('#dungVideo [data-r="3"]', 25);
      const c = await get('v1');
      assert.strictEqual(c.keys.cut.length, 2); assert.deepStrictEqual(c.keys.cut[1].v, [40, 0, 0, 25]);
      await anh('dung-video');
      await same('cat-khung-chay', [0.6, 1.5, 2.4, 3.5], 0.012);
      // Đổi vị trí khi đã có keyframe là đổi mốc tại kim phát
      await pick('v1', 'video', 3);
      await slide('#inspPosX', -100);
      assert((await get('v1')).keyframes.some((k) => Math.abs(k.t - 3) < 0.02 && k.posX === -100));
      // Tách giữa chừng thì hình không nhảy
      const before = await seen(1.2);
      await one({ type: 'split_clip', clipId: 'v1', time: 1.05 });
      const after = await seen(1.2);
      let off = 0; for (let i = 0; i < before.length; i += 4) if (Math.abs(before[i] - after[i]) > 40) off += 1;
      assert(off < before.length / 4 * 0.02, `Tách làm lệch ${off}`);
      // Tốc độ tự vẽ
      await open('DS2', [person]);
      await pick('v1', 'video', 0.5);
      await js(`(() => { const s = document.getElementById('inspSpeedRamp'); s.value = 've'; s.dispatchEvent(new Event('change')); return 0; })()`);
      const [rx, ry, rw, rh] = await at('#dungRamp .dg-board');
      await drag([rx - rw * 0.2, ry], [rx - rw * 0.2, ry + rh * 0.3]);
      const r = (await get('v1')).speedRamp;
      assert(r.startsWith('c:') && r.split(';').length === 4 && /0\.[23]\d*,0\.[2-4]/.test(r), r);
      await anh('dung-toc-do');
      await same('toc-do-tu-ve', [0.7, 2, 3.4], 0.02);
    }],
    ['Dựng sâu: đường cong màu, từng màu, độ mạnh lớp chạy, biểu đồ, hút màu, xuất khớp', async () => {
      await open('DS3', [person, { id: 'lop', type: 'adjustment', track: 'F1', name: 'Màu', start: 1, duration: 3, strength: 100, adjust: { saturation: -100 } }]);
      await pick('v1', 'adjust', 0.5);
      const [x, y, w, h] = await at('.dg-curve .dg-board');
      await drag([x, y], [x, y - h * 0.2]);
      const m = (await get('v1')).adjust.curves.m;
      assert(m.length === 3 && m[1][1] > 0.62, JSON.stringify(m));
      await press('[data-ch="b"]');
      await drag([x + w * 0.2, y - h * 0.2], [x + w * 0.2, y + h * 0.1]);
      await press('[data-band="cam"]');
      await slide('#dgHsl [data-r="0"]', 90); await slide('#dgHsl [data-r="1"]', 40);
      await press('[data-band="lam"]'); await slide('#dgHsl [data-r="1"]', -80);
      assert.deepStrictEqual((await get('v1')).adjust.hsl, { cam: [90, 40, 0], lam: [0, -80, 0] });
      await anh('dung-mau');
      await pick('lop', 'adjust', 1);
      await press('[data-key="strength"]');
      await js(`FrameLabTools.context().seek(1.05); FrameLabTools.context().renderInspector(); 0`);
      await slide('#lookStrength', 0);
      await js(`FrameLabTools.context().seek(3); FrameLabTools.context().renderInspector(); 0`);
      await slide('#lookStrength', 100);
      assert.strictEqual((await get('lop')).keys.strength.length, 2, JSON.stringify((await get('lop')).keys));
      await same('mau-tung-kenh', [0.5, 2, 3.5], 0.012);
      await press('#btnScope');
      for (const k of ['song', 'rgb', 'vec', 'bieu']) { await press(`#scopePanel [data-k="${k}"]`); await sleep(260); const lit = await js(`(() => { const c = document.querySelector('#scopePanel canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n += 1; return n; })()`); assert(lit > 150, `${k} trống: ${lit}`); }
      await press('#scopePanel [data-k="rgb"]');
      await anh('bieu-do-mau');
      await press('#btnScope');
      // Nút hút màu đứng cạnh ô màu, chọn xong là áp ngay
      await pick('v1', 'video', 0.5);
      await js(`window.EyeDropper = class { async open() { return { sRGBHex: '#12AB34' }; } }; document.getElementById('chkChromaKey').click(); 0`);
      await until(() => js(`Boolean(document.querySelector('#inspChromaColor + .dg-pipe'))`), 'nút hút màu');
      await press('#inspChromaColor + .dg-pipe');
      await until(async () => ((await get('v1')).chromaKey || {}).color === '#12ab34', 'áp màu hút được');
    }],
    ['Dựng sâu: kéo điểm âm lượng trên clip, bàn trộn, cắt J, nghe riêng một lớp', async () => {
      await open('DS4', [person, { ...person, id: 'nhac', type: 'audio', track: 'A1', start: 0, duration: 4, volumeDb: 0 }]);
      await pick('nhac', 'audio', 1);
      const line = await at('[data-clip-id="nhac"] .tl-vol');
      const [l, t] = [line[0] - line[2] / 2, line[1] - line[3] / 2];
      const y0 = t + line[3] * 0.36;
      await drag([l + line[2] * 0.25, y0], [l + line[2] * 0.25, y0], ['control']);
      await drag([l + line[2] * 0.75, y0], [l + line[2] * 0.75, t + line[3] * 0.8], ['control']);
      let c = await get('nhac');
      assert(c.keys && c.keys.vol.length === 2 && Math.abs(c.keys.vol[0].v) < 1 && c.keys.vol[1].v < -15, JSON.stringify(c.keys));
      await anh('duong-am-luong');
      // Kéo khi chưa có điểm: đổi cả clip
      await pick('v1', 'audio', 1);
      const v = await at('[data-clip-id="v1"] .tl-vol');
      const vy = v[1] - v[3] / 2 + v[3] * 0.36;
      await drag([v[0], vy], [v[0], vy + v[3] * 0.4]);
      c = await get('v1');
      assert(c.volumeDb < -8 && !c.keys, JSON.stringify([c.volumeDb, c.keys]));
      // Bàn trộn
      await press('#btnMixer');
      await slide('.mix-strip[data-tr="A1"] .mix-db', -6); await slide('.mix-strip[data-tr="A1"] .mix-pan', 50); await slide('.mix-strip[data-tr="master"] .mix-db', 3);
      const mix = await js(`${S}.project.mix`);
      assert.deepStrictEqual(mix, { tracks: { A1: { db: -6, pan: 50 } }, db: 3 });
      await js(`document.getElementById('btnPlayPause').click(); 0`);
      await until(() => js(`[...document.querySelectorAll('.mix-strip[data-tr="A1"] .mix-meter i')].some((i) => Number(/scaleY\\(([\\d.]+)/.exec(i.style.transform)[1]) > 0.1)`), 'cột đo nhảy theo tiếng', 8000);
      await anh('ban-tron');
      await js(`FrameLabTools.context().pause(); 0`);
      await press('.mix-strip[data-tr="A1"] [data-s]');
      assert(await js(`document.querySelector('[data-track-solo="A1"]').classList.contains('on') && ${S}.trackState.A1.solo`));
      await press('[data-track-solo="A1"]');
      await press('#mixPanel [data-x]');
      // Xem riêng lớp hình trên
      await one({ type: 'add_text', text: 'CHỮ', start: 0, duration: 2, fontSize: 120, yPos: 50 });
      const full = px(await seen(0.5), 0.5, 0.95);
      await press('[data-track-solo="T1"]');
      const solo = px(await seen(0.5), 0.5, 0.95);
      assert(full.some((q) => q > 40) && solo.every((q) => q < 12), `${full} ${solo}`);
      await press('[data-track-solo="T1"]');
      // Cắt J: tiếng vào trước hình, không quá phần nguồn còn lại
      await js(`${S}.clips.find((c) => c.id === 'v1').start = 1; ${S}.clips.find((c) => c.id === 'v1').volumeDb = 0; ${S}.clips.find((c) => c.id === 'v1').volume = 100; 0`);
      await tool('cat-jl', { sec: 0.4 }, { clipId: 'v1', action: 'j' });
      c = await get('v1');
      const s = (await clips()).find((q) => q.id === c.soundId);
      assert(s && s.start === 0.6 && Math.abs(s.trimStart - 0.1) < 0.001 && s.duration === 4.4 && c.volumeDb === -60 && s.track !== 'A1', JSON.stringify(s));
      await tool('cat-jl', { sec: 0.3 }, { clipId: 'v1', action: 'l' });
      assert.strictEqual((await get(s.id)).duration, 4.7);
      assert(/không còn tiếng/.test(JSON.stringify(await cmd([{ type: 'run_tool', tool: 'cat-jl', options: { sec: 5 }, clipId: 'v1', action: 'j' }]).then(() => cmd([{ type: 'run_tool', tool: 'cat-jl', options: { sec: 5 }, clipId: 'v1', action: 'j' }])))));
      // Agent chỉnh bàn trộn
      await tool('ban-tron', { tracks: { A1: { db: -12, pan: 0 }, master: { db: 0 } } });
      assert.deepStrictEqual(await js(`${S}.project.mix`), { tracks: { A1: { db: -12, pan: 0 } }, db: 0 });
    }],
    ['Nhiều máy quay: khớp tiếng, bấm phím đổi máy, tự đổi theo người nói, xuất được', async () => {
      // Hai máy lệch nhau 1,5 giây; mỗi máy to hơn khi "người" của mình nói
      const gate = (who) => `if(eq(mod(floor((t)/3),2),${who}),0.8,0.12)*if(gt(random(0)*0+sin(floor((t)*7)*12.9898)*sin(floor((t)*7)*78.233),0),1,0.05)*sin(t*2*PI*(300+80*sin(floor((t)*7))))`;
      const made = [['may1', 0, '0x2050a0', 0], ['may2', 1.5, '0xa05020', 1]].map(([n, late, col, who], i) => {
        const f = path.join(MEDIA, `${n}.mp4`);
        ff('-f', 'lavfi', '-i', `color=c=${col}:s=360x640:r=30:d=12`, '-f', 'lavfi', '-i', `aevalsrc='${gate(who)}':s=48000:d=14`, '-filter_complex', `[1:a]atrim=start=${late}:duration=12,asetpts=N/SR/TB[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', f);
        return { id: `cam${i}`, name: `${n}.mp4`, type: 'video', filePath: f, duration: 12, width: 360, height: 640, hasAudio: true };
      });
      await open('DS5', []);
      await js(`(() => { const x = FrameLabTools.context(); x.addMediaItems(${JSON.stringify(made)}); return 0; })()`);
      const ids = await js(`${S}.mediaLibrary.filter((m) => /^may/.test(m.name)).map((m) => m.id)`);
      const r = await tool('nhieu-may', { videos: ids });
      assert(/khớp 2 máy/.test(JSON.stringify(r)), JSON.stringify(r));
      const cam = await js(`${S}.project.cam`);
      assert(Math.abs(cam.angles[0].at - cam.angles[1].at - 1.5) < 0.05, JSON.stringify(cam));
      await openTab('tools');
      await js(`FrameLabTools.open('nhieu-may'); FrameLabTools.context().rerender(); FrameLabTools.context().seek(4); 0`);
      await until(() => js(`document.querySelectorAll('.cam-grid [data-cam] video').length === 2`), 'khung các máy');
      await until(() => js(`[...document.querySelectorAll('.cam-grid video')].every((v) => v.readyState >= 2)`), 'hình các máy');
      win().webContents.sendInputEvent({ type: 'keyDown', keyCode: '2' }); await sleep(200);
      let l = (await clips()).filter((c) => c.cam !== undefined);
      assert.deepStrictEqual(l.map((c) => [c.cam, c.start]).sort((a, b) => a[1] - b[1]), [[0, 0], [1, 4]]);
      const [a, b] = [px(await seen(3), 0.5, 0.5), px(await seen(5), 0.5, 0.5)];
      assert(a[2] > a[0] + 50 && b[0] > b[2] + 50, `${a} ${b}`);
      await anh('nhieu-may');
      await tool('nhieu-may', { cuts: [[6, 1]] });
      assert.strictEqual((await clips()).filter((c) => c.cam !== undefined).length, 3);
      const auto = await tool('nhieu-may', {}, { action: 'auto' });
      l = (await clips()).filter((c) => c.cam !== undefined).sort((p, q) => p.start - q.start);
      assert(l.length >= 3 && l.every((c, i) => !i || c.cam !== l[i - 1].cam) && Math.abs(l[l.length - 1].start + l[l.length - 1].duration - (cam.to - cam.from)) < 0.05, JSON.stringify([auto, l.map((c) => [c.cam, c.start])]));
      const wantFirst = Math.floor(cam.angles[0].at / 3) % 2 === 0 ? 0 : 1;
      assert.strictEqual(l[0].cam, wantFirst, JSON.stringify([cam, l.map((c) => [c.cam, c.start])]));
      await same('nhieu-may', [1, l[1].start + 0.5], 0.01);
      // Hoàn tác, làm lại vẫn đúng máy và bàn trộn
      await press('#btnUndo');
      assert.strictEqual((await clips()).filter((c) => c.cam !== undefined).length, 3);
      await press('#btnRedo');
      assert.strictEqual((await clips()).filter((c) => c.cam !== undefined).length, l.length);
      await tool('nhieu-may', {}, { action: 'off' });
      assert(!(await clips()).length && !(await js(`Boolean(${S}.project.cam)`)));
    }]
  ];
};
