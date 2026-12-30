/* FrameLab Studio - 200 hiệu ứng video bổ sung. Mỗi kiểu biến đổi hình là một cặp canvas và FFmpeg cho cùng kết quả */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fx-pack'), require('./fx-shapes'));
  else factory(root.FrameLabFxPack, root.FrameLabFxShapes);
})(typeof self !== 'undefined' ? self : this, function (X, Shapes) {
  const { clamp01, num, TAU, smooth, grade, toneMap, colorSvg, colorFf, loop, glow, star } = X.kit;
  const { ev } = X;
  // Mỗi lớp phủ có một bộ số ngẫu nhiên riêng để hạt không rơi trùng chỗ giữa các mẫu
  let seed = 0;
  const rnd = (i, k = 0) => X.kit.rnd(i + seed, k);
  function particles(c, W, H, t, n, fn, up) {
    for (let i = 0; i < n; i++) {
      const q = loop(t, 1 + Math.floor(rnd(i, 3) * 2), rnd(i, 1));
      // Chia đều theo cột rồi mới lệch ngẫu nhiên, tránh dồn cục
      const x = ((i * 0.618 + rnd(i, 2) * 0.12) % 1 + 0.05 * Math.sin(TAU * (loop(t, 1 + (i % 2)) + rnd(i, 4)))) * W;
      c.save(); c.translate(x, (up ? 1.1 - q * 1.2 : -0.1 + q * 1.2) * H); fn(i, q); c.restore();
    }
  }
  const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));

  // ===== KIỂU BIẾN ĐỔI HÌNH =====
  const blurFull = (c, src, w, h, sig) => { const m = w * sig * 2; c.save(); c.filter = `blur(${w * sig}px)`; c.drawImage(src, -m, -m, w + m * 2, h + m * 2); c.restore(); };
  const px = {
    // Ghép nhiều ô: b = [nguồn x y w h, đích x y w h, lật 'h' 'v', viền, màu viền], số đo theo phần của khung
    box: {
      draw(k, c, src, w, h) {
        const bg = k.bg || '#000000';
        if (bg === 'blur') blurFull(c, src, w, h, 0.03);
        else if (bg[0] === '#') { c.fillStyle = bg; c.fillRect(0, 0, w, h); } else { c.drawImage(src, 0, 0, w, h); if (bg === 'dim') { c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 0, w, h); } }
        for (const [sx, sy, sw, sh, dx, dy, dw, dh, flip = '', bd = 0, col = '#ffffff'] of k.b) {
          const b = bd * w;
          if (b) { c.fillStyle = col; c.fillRect(dx * w - b, dy * h - b, dw * w + b * 2, dh * h + b * 2); }
          c.save();
          c.translate((dx + dw / 2) * w, (dy + dh / 2) * h);
          c.scale(flip.includes('h') ? -1 : 1, flip.includes('v') ? -1 : 1);
          c.drawImage(src, sx * w, sy * h, sw * w, sh * h, (-dw / 2) * w, (-dh / 2) * h, dw * w, dh * h);
          c.restore();
        }
      },
      ff(k, parts, inp, end, q, w, h) {
        const n = k.b.length;
        const bg = k.bg || '#000000';
        const m = Math.round(w * 0.06);
        const base = bg === 'blur' ? `scale=${w + m * 2}:${h + m * 2},gblur=sigma=${num(w * 0.03, 2)},crop=${w}:${h}` : (bg === 'full' ? 'null' : (bg === 'dim' ? 'lutrgb=r=val*0.4:g=val*0.4:b=val*0.4' : `lutrgb=r=${rgb(bg)[0]}:g=${rgb(bg)[1]}:b=${rgb(bg)[2]}`));
        parts.push(`[${inp}]format=gbrp,split=${n + 1}[${q}z]${k.b.map((_, i) => `[${q}a${i}]`).join('')}`, `[${q}z]${base}[${q}r0]`);
        k.b.forEach(([sx, sy, sw, sh, dx, dy, dw, dh, flip = '', bd = 0, col = '#ffffff'], i) => {
          const b = bd ? Math.max(1, Math.round(bd * w)) : 0;
          const x0 = Math.round(dx * w); const y0 = Math.round(dy * h);
          const f = [`crop=${Math.max(1, Math.round(sw * w))}:${Math.max(1, Math.round(sh * h))}:${Math.round(sx * w)}:${Math.round(sy * h)}`, `scale=${Math.round((dx + dw) * w) - x0}:${Math.round((dy + dh) * h) - y0}`];
          if (flip.includes('h')) f.push('hflip');
          if (flip.includes('v')) f.push('vflip');
          if (b) f.push(`pad=iw+${b * 2}:ih+${b * 2}:${b}:${b}:color=0x${col.slice(1)}`);
          parts.push(`[${q}a${i}]${f.join(',')}[${q}b${i}]`, `[${q}r${i}][${q}b${i}]overlay=${x0 - b}:${y0 - b}:format=gbrp${i === n - 1 ? end : `[${q}r${i + 1}]`}`);
        });
      }
    },
    // Cắt n dải ngang (dir x) hoặc dọc (dir y), mỗi dải trượt theo công thức off(i) tính bằng phần của khung, tối đa a
    strip: {
      draw(k, c, src, w, h, t) {
        const z = 1 + 2 * k.a;
        for (let i = 0; i < k.n; i++) {
          const o = (k.a + Math.max(-k.a, Math.min(k.a, ev(k.off(i, k.n), t)))) / z;
          if (k.dir === 'x') { const y0 = Math.round((i * h) / k.n); const y1 = Math.round(((i + 1) * h) / k.n); c.drawImage(src, o * w, y0, w / z, y1 - y0, 0, y0, w, y1 - y0); } else { const x0 = Math.round((i * w) / k.n); const x1 = Math.round(((i + 1) * w) / k.n); c.drawImage(src, x0, o * h, x1 - x0, h / z, x0, 0, x1 - x0, h); }
        }
      },
      ff(k, parts, inp, end, q, w, h) {
        const W = Math.round(w * (1 + 2 * k.a));
        const H = Math.round(h * (1 + 2 * k.a));
        const hor = k.dir === 'x';
        const ids = Array.from({ length: k.n }, (_, i) => i);
        parts.push(`[${inp}]format=gbrp,scale=${hor ? `${W}:${h}` : `${w}:${H}`},split=${k.n}${ids.map((i) => `[${q}a${i}]`).join('')}`);
        ids.forEach((i) => {
          const o = `'${num(k.a * (hor ? w : h), 2)}+${hor ? w : h}*(${k.off(i, k.n)})'`;
          const s0 = Math.round((i * (hor ? h : w)) / k.n); const s1 = Math.round(((i + 1) * (hor ? h : w)) / k.n);
          parts.push(`[${q}a${i}]crop=${hor ? `${w}:${s1 - s0}:${o}:${s0}` : `${s1 - s0}:${h}:${s0}:${o}`}[${q}b${i}]`);
        });
        parts.push(`${ids.map((i) => `[${q}b${i}]`).join('')}${hor ? 'vstack' : 'hstack'}=inputs=${k.n}${end}`);
      }
    },
    // Chồng bản sao lên hình gốc: s phóng (từ 1 trở lên), x y độ dời theo t, flip lật ngang, blur, mode hòa trộn, a độ đậm
    lay: {
      draw(k, c, src, w, h, t) {
        c.drawImage(src, 0, 0, w, h);
        for (const l of k.l) {
          const s = l.s || 1;
          const lim = (v, m) => Math.max(-m, Math.min(m, v));
          const x = lim(ev(l.x || '0', t) * w, (w * s - w) / 2);
          const y = lim(ev(l.y || '0', t) * h, (h * s - h) / 2);
          c.save();
          c.globalAlpha = l.a ?? 1;
          c.globalCompositeOperation = { add: 'lighter', normal: 'source-over' }[l.mode] || l.mode;
          if (l.blur) c.filter = `blur(${l.blur * w}px)`;
          c.translate(w / 2 + x, h / 2 + y);
          c.scale(l.flip === 'h' ? -1 : 1, l.flip === 'v' ? -1 : 1);
          c.drawImage(src, (-w * s) / 2, (-h * s) / 2, w * s, h * s);
          c.restore();
        }
      },
      ff(k, parts, inp, end, q, w, h) {
        const n = k.l.length;
        parts.push(`[${inp}]format=gbrp,split=${n + 1}[${q}r0]${k.l.map((_, i) => `[${q}a${i}]`).join('')}`);
        k.l.forEach((l, i) => {
          const s = l.s || 1;
          const W = Math.round((w * s) / 2) * 2; const H = Math.round((h * s) / 2) * 2;
          const f = [`scale=${W}:${H}`];
          if (l.blur) f.push(`gblur=sigma=${num(l.blur * w, 2)}`);
          if (l.flip) f.push(l.flip === 'h' ? 'hflip' : 'vflip');
          f.push(`crop=${w}:${h}:'(iw-ow)/2-${w}*(${l.x || 0})':'(ih-oh)/2-${h}*(${l.y || 0})'`);
          const mode = { add: 'addition' }[l.mode] || l.mode;
          parts.push(`[${q}a${i}]${f.join(',')}[${q}b${i}]`, `${mode === 'normal' ? `[${q}b${i}][${q}r${i}]` : `[${q}r${i}][${q}b${i}]`}blend=all_mode=${mode}:all_opacity=${l.a ?? 1}${i === n - 1 ? end : `[${q}r${i + 1}]`}`);
        });
      }
    },
    // Tìm nét ở cỡ làm việc cố định để xem trước và bản xuất có nét dày như nhau, rồi tô màu và trộn lại với hình gốc
    conv: {
      draw(k, c, src, w, h) {
        const gw = k.w || 400;
        const gh = Math.max(2, Math.round((gw * h) / w));
        const mk = () => { const o = document.createElement('canvas'); o.width = gw; o.height = gh; return o.getContext('2d'); };
        const [a, b] = k._s && k._s[0].canvas.height === gh ? k._s : (k._s = [mk(), mk()]);
        a.imageSmoothingQuality = 'high';
        a.filter = `url(#pre-${k.id})`; a.drawImage(src, 0, 0, gw, gh); a.filter = 'none';
        b.filter = `url(#cv-${k.id}) url(#post-${k.id})`; b.drawImage(a.canvas, 0, 0); b.filter = 'none';
        if (k.mix) c.drawImage(src, 0, 0, w, h);
        c.save();
        if (k.mix) c.globalCompositeOperation = k.mix === 'add' ? 'lighter' : k.mix;
        c.imageSmoothingQuality = 'high';
        c.drawImage(b.canvas, 0, 0, w, h);
        c.restore();
      },
      ff(k, parts, inp, end, q, w, h) {
        const gw = k.w || 400;
        const gh = Math.max(2, Math.round((gw * h) / w));
        const m = k.k.join(' ');
        const d = 1 / (k.div || 1);
        const core = `scale=${gw}:${gh}:flags=area,${gb(colorFf(k.pre))},convolution='${m}:${m}:${m}:${m}:${d}:${d}:${d}:${d}',${gb(colorFf(k.post))},scale=${w}:${h}`;
        if (!k.mix) { parts.push(`[${inp}]format=gbrp,${core}${end}`); return; }
        parts.push(`[${inp}]format=gbrp,split=2[${q}1][${q}2]`, `[${q}2]${core}[${q}3]`, `[${q}1][${q}3]blend=all_mode=${k.mix === 'add' ? 'addition' : k.mix}${end}`);
      }
    }
  };
  // Giữ RGB đầy đủ giữa các bước, không qua yuv420p làm nhòe nét màu
  const gb = (s) => s.replace(/,format=yuv420p$/, ',format=gbrp');

  // ===== CÁC MẪU =====
  const E = [];
  const defs = [];
  const add = (group, pre, rows) => rows.forEach(([id, name, fx]) => {
    if (fx.px && fx.px.t === 'conv') {
      const k = fx.px;
      k.id = `${pre}_${id}`;
      k.pre = k.pre || grade({ sat: 0 });
      k.post = k.post || grade({});
      // feConvolveMatrix lật ma trận 180 độ so với FFmpeg
      defs.push(colorSvg(`pre-${k.id}`, k.pre), colorSvg(`post-${k.id}`, k.post), `<filter id="cv-${k.id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feConvolveMatrix order="3" kernelMatrix="${[...k.k].reverse().join(' ')}" divisor="${k.div || 1}" edgeMode="duplicate" preserveAlpha="true"/></filter>`);
    }
    E.push([`${pre}_${id}`, name, fx, group]);
  });

  const mv = (o) => ({ mv: o });
  const beat = (n, k) => `exp(-${k}*mod(t,${n}))`;
  add('Chuyển động', 'm2', [
    ['eight', 'Lượn số tám', mv({ x: '0.06*sin(t*1.6)', y: '0.035*sin(t*3.2)', s: '1.14' })],
    ['leaf', 'Lá rơi', mv({ x: '0.05*sin(t*2)', y: '0.03*cos(t)', r: '5*sin(t*2+1)', s: '1.2' })],
    ['train', 'Tàu lắc', mv({ y: '0.012*abs(sin(t*9))', r: '0.6*sin(t*4.5)', s: '1.06' })],
    ['boat', 'Thuyền trên sóng', mv({ r: '3*sin(t*1.2)', y: '0.04*sin(t*1.2+1.5)', s: '1.17' })],
    ['breath', 'Thở sâu', mv({ s: '1.09+0.09*sin(t*1.1)' })],
    ['suck', 'Hút vào theo nhịp', mv({ s: `1.28-0.28*${beat(0.8, 6)}` })],
    ['twobeat', 'Zoom hai phách', mv({ s: '1+0.2*exp(-9*mod(t,1))+0.13*exp(-9*mod(t+0.78,1))' })],
    ['triangle', 'Zoom qua lại đều', mv({ s: '1+0.3*(1-abs(mod(t/1.2,2)-1))' })],
    ['pushhold', 'Phóng rồi giữ', mv({ s: '1+0.35*(1-exp(-4*t))' })],
    ['faraway', 'Lùi xa dần', mv({ s: 'max(0.5,1-0.13*t)' })],
    ['quarter', 'Xoay từng góc vuông', mv({ r: '90*(floor(t)+pow(min(1,mod(t,1)*3),2))' })],
    ['headshake', 'Lắc đầu', mv({ r: '9*sin(mod(t,1.4)*14)*exp(-2.6*mod(t,1.4))', s: '1.2' })],
    ['nod', 'Gật đầu', mv({ y: '0.07*sin(mod(t,1.4)*13)*exp(-3*mod(t,1.4))', s: '1.15' })],
    ['skip', 'Nhảy dây', mv({ y: '0-0.15*abs(sin(t*6.5))', x: '0.04*sin(t*3.25)' })],
    ['dropin', 'Rơi vào khung', mv({ y: '0-1.1*pow(max(0,1-t*1.8),2)' })],
    ['risein', 'Trồi vào khung', mv({ y: '1.1*exp(-5*t)' })],
    ['leftin', 'Lướt vào từ trái', mv({ x: '0-1.1*exp(-5*t)' })],
    ['rightbounce', 'Vào từ phải rồi nảy', mv({ x: '1.1*exp(-3.6*t)*cos(t*9)' })],
    ['spinin', 'Xoáy vào khung', mv({ r: '360*exp(-4*t)', s: 'max(0.02,1-exp(-4*t))' })],
    ['popin', 'Bật vào khung', mv({ s: 'max(0.02,1-exp(-5*t)*cos(t*12))' })],
    ['openx', 'Mở ngang từ giữa', mv({ sx: 'max(0.01,1-exp(-5*t))' })],
    ['openy', 'Mở dọc từ giữa', mv({ sy: 'max(0.01,1-exp(-5*t))' })],
    ['four', 'Nhịp bốn phách', mv({ s: '1+if(lt(mod(t,2),0.5),0.26,0.08)*exp(-8*mod(t,0.5))' })],
    ['trap', 'Nhịp trap', mv({ s: '1+0.16*exp(-10*mod(t,1.5))+0.11*exp(-14*mod(t+1.25,1.5))+0.11*exp(-14*mod(t+1.1,1.5))' })],
    ['tiltfour', 'Nghiêng bốn hướng', mv({ r: '7*sin(floor(t*2)*1.5708+0.4)', x: '0.03*cos(floor(t*2)*1.5708)', s: '1.22' })],
    ['corners', 'Nhảy bốn góc', mv({ x: 'if(lt(mod(t,2),1),0-0.07,0.07)', y: 'if(lt(mod(t+0.5,2),1),0-0.07,0.07)', s: '1.2' })],
    ['jog', 'Chạy bộ', mv({ y: '0.032*abs(sin(t*8))', x: '0.018*sin(t*8)', r: '1.2*sin(t*8)', s: '1.13' })],
    ['dizzy', 'Say xe', mv({ r: '6*sin(t*1.7)', sx: '1+0.07*sin(t*2.3)', sy: '1+0.07*cos(t*2.9)', s: '1.28' })],
    ['gumx', 'Co dãn ngang', mv({ sx: '1.12+0.12*sin(t*4)' })],
    ['spring', 'Lò xo nén', mv({ sy: '1-0.35*exp(-5*mod(t,1))*cos(mod(t,1)*14)' })],
    ['fadebeat', 'Sáng theo nhịp', mv({ o: `0.3+0.7*${beat(0.8, 3)}` })],
    ['badlamp', 'Đèn chập chờn', mv({ o: 'if(lt(abs(sin(t*23)*sin(t*7)),0.12),0.15,1)' })],
    ['fadein', 'Hiện dần từ tối', mv({ o: 'min(1,t/1.2)' })],
    ['triplein', 'Chớp ba lần mở đầu', mv({ o: 'if(gte(t,0.6),1,if(lt(mod(t,0.2),0.1),1,0))' })],
    ['cardy', 'Xoay thẻ dọc', mv({ sy: 'max(0.03,abs(cos(t*1.7)))' })],
    ['flipbeat', 'Lật nhanh theo nhịp', mv({ sx: 'max(0.03,abs(cos(PI*min(1,mod(t,1.2)/0.35))))' })],
    ['hammer', 'Búa bổ', mv({ s: `1+0.5*${beat(1, 12)}`, y: `0.03*${beat(1, 5)}*sin(t*50)` })],
    ['toss', 'Hất lên', mv({ y: `0-0.34*${beat(1.2, 8)}`, sy: `1+0.3*${beat(1.2, 8)}` })],
    ['diagonal', 'Trôi chéo', mv({ x: '0.07*sin(t*0.9)', y: '0.07*sin(t*0.9)', s: '1.18' })],
    ['buzz', 'Rung mịn', mv({ x: '0.007*sin(t*95)', y: '0.006*cos(t*83)', s: '1.03' })],
    ['rush', 'Lao tới rồi về', mv({ s: '1+0.9*pow(mod(t,2)/2,4)' })],
    ['snapback', 'Bật lùi', mv({ s: '1.8-0.8*pow(min(1,mod(t,2)*2.6),0.4)' })],
    ['warp', 'Méo như thạch', mv({ r: '2.5*sin(t*5)', sx: '1.13+0.06*sin(t*7)', sy: '1.13+0.06*sin(t*7+1.57)' })],
    ['pend', 'Treo con lắc', mv({ r: '13*sin(t*2.6)', x: '0.1*sin(t*2.6)', s: '0.8' })]
  ]);

  const tone = (c, steps) => ({ g: toneMap(c, steps) });
  const curves = (list) => ({ g: { ...grade({}), curves: list } });
  add('Màu', 'k2', [
    ['silk', 'In lụa ba màu', tone(['#1d2b64', '#e63e6d', '#ffe8c2'], true)],
    ['heatmap', 'Bản đồ nhiệt', tone(['#00007a', '#0060ff', '#00e0c0', '#a8f000', '#ffd000', '#ff4a00', '#8a0000'])],
    ['handheld8', 'Máy chơi game xanh', { ...tone(['#0f380f', '#306230', '#8bac0f', '#c8de6a'], true), px: 'mosaic' }],
    ['redink', 'Mực đỏ đen', tone(['#0d0d0d', '#c1121f', '#fdf0d5'], true)],
    ['negwarm', 'Âm bản phim màu', curves([[1, 0.86, 0.7, 0.55, 0.42], [0.82, 0.62, 0.45, 0.3, 0.17], [0.6, 0.42, 0.27, 0.15, 0.04]])],
    ['negblue', 'Âm bản xanh', tone(['#f2fbff', '#8fc7ff', '#3466c9', '#0a1a55', '#02040f'])],
    ['aurora', 'Sắc cực quang', tone(['#050b24', '#0b4d5e', '#17b890', '#a6f0a0', '#f3d9ff'])],
    ['lava', 'Dung nham', tone(['#060000', '#5a0a00', '#e03500', '#ffb000', '#fffbd0'])],
    ['jellybean', 'Kẹo dẻo', tone(['#3a0ca3', '#f72585', '#ff9e00', '#fff75e'], true)],
    ['toxic', 'Chất độc', tone(['#07060d', '#24480f', '#79c914', '#ecff6a'])],
    ['swapgreen', 'Đảo kênh lục', { g: grade({ m: [1, 0, 0, 0, 0, 1, 0, 1, 0], sat: 1.15 }) }],
    ['uvlight', 'Đèn soi tiền', { g: grade({ m: [0.3, 0, 0.2, 0, 0.3, 0.3, 0.3, 0.4, 0.9], con: 1.35, bri: -0.06, sh: [0.1, -0.02, 0.3] }) }],
    ['twotone', 'Tối đỏ sáng lam', curves([[0.35, 0.5, 0.55, 0.45, 0.6], [0.02, 0.08, 0.3, 0.6, 0.95], [0.1, 0.12, 0.35, 0.8, 1]])],
    ['zebra', 'Gợn sáng tối', curves([0, 1, 2].map(() => [0, 0.9, 0.1, 0.95, 0.15, 1, 0.2, 1]))]
  ]);

  const LAP = [-1, -1, -1, -1, 8, -1, -1, -1, -1];
  const EMB = [-2, -1, 0, -1, 0, 1, 0, 1, 2];
  const inv = (dark, light, con = 1) => ({ ...grade({ sat: 0 }), curves: rgb(dark).map((d, i) => [0, 0.25, 0.5, 0.75, 1].map((x) => { const y = clamp01(x * con); return Number(((rgb(light)[i] * (1 - y) + d * y) / 255).toFixed(4)); })) });
  const conv = (o) => ({ px: { t: 'conv', k: LAP, ...o } });
  add('Nét vẽ', 's2', [
    ['pencil', 'Phác bút chì', conv({ w: 260, post: inv('#2b2b2f', '#fbfaf5', 3.4) })],
    ['ink', 'Phác mực đen', conv({ w: 200, post: inv('#000000', '#ffffff', 7) })],
    ['blueprint', 'Bản vẽ kỹ thuật', conv({ w: 260, post: inv('#eaf4ff', '#0d3b82', 4) })],
    ['chalk', 'Phấn trên bảng', conv({ w: 220, post: inv('#f4f7ee', '#1f3d33', 3.6) })],
    ['neon', 'Viền neon màu', conv({ w: 220, pre: grade({ sat: 1.8 }), post: grade({ sat: 1.5, gam: 1.4 }), div: 0.5 })],
    ['neonpink', 'Viền neon hồng', conv({ w: 220, post: inv('#ff6fe0', '#12051f', 5) })],
    ['neonover', 'Viền sáng lên hình', conv({ w: 240, post: inv('#8be9ff', '#000000', 3), mix: 'screen' })],
    ['cartoon', 'Hoạt hình viền đen', { ...{ g: { ...grade({ sat: 1.5 }), steps: true, curves: [0, 1, 2].map(() => [0.06, 0.3, 0.52, 0.74, 0.98]) } }, ...conv({ w: 320, post: inv('#000000', '#ffffff', 2.2), mix: 'multiply' }) }],
    ['line', 'Kẻ nét lên hình', conv({ w: 240, post: inv('#101010', '#ffffff', 4), mix: 'multiply' })],
    ['emboss', 'Chạm nổi đá', conv({ k: [-2, -1, 0, -1, 1, 1, 0, 1, 2], pre: grade({ sat: 0, con: 0.8 }) })],
    ['embosscolor', 'Chạm nổi màu', conv({ k: [-2, -1, 0, -1, 1, 1, 0, 1, 2], pre: grade({ sat: 1.2 }) })],
    ['coin', 'Dập đồng xu', conv({ k: [-3, -1, 0, -1, 1, 1, 0, 1, 3], pre: grade({ sat: 0, con: 0.75 }), post: toneMap(['#1c0f04', '#8a5a14', '#e2b04a', '#fff3c4']) })],
    ['scan', 'Quét laser xanh', { ...conv({ w: 280, k: EMB, post: toneMap(['#001a0e', '#00d47e', '#c8ffe6']) }), ov: 'crt' }]
  ]);

  const F = [0, 0, 1, 1];
  const g4 = (z = 0.5) => [(1 - z) / 2, (1 - z) / 2, z, z];
  const box = (b, bg) => ({ px: { t: 'box', b, bg } });
  add('Ghép khung', 'g2', [
    ['duo_h', 'Hai nửa trên dưới', box([[0, 0.25, 1, 0.5, 0, 0, 1, 0.5], [0, 0.25, 1, 0.5, 0, 0.5, 1, 0.5]])],
    ['duo_v', 'Hai nửa trái phải', box([[0.25, 0, 0.5, 1, 0, 0, 0.5, 1], [0.25, 0, 0.5, 1, 0.5, 0, 0.5, 1]])],
    ['duo_flip', 'Hai nửa soi gương', box([[0, 0.25, 1, 0.5, 0, 0, 1, 0.5], [0, 0.25, 1, 0.5, 0, 0.5, 1, 0.5, 'v']])],
    ['quad_mirror', 'Bốn ô soi gương', box([[...F, 0, 0, 0.5, 0.5], [...F, 0.5, 0, 0.5, 0.5, 'h'], [...F, 0, 0.5, 0.5, 0.5, 'v'], [...F, 0.5, 0.5, 0.5, 0.5, 'hv']])],
    ['quad_zoom', 'Bốn ô phóng dần', box([[...F, 0, 0, 0.5, 0.5], [...g4(0.75), 0.5, 0, 0.5, 0.5], [...g4(0.5), 0, 0.5, 0.5, 0.5], [...g4(0.32), 0.5, 0.5, 0.5, 0.5]])],
    ['split_quarters', 'Xẻ bốn đảo vị trí', box([[0.5, 0.5, 0.5, 0.5, 0, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5, 0.5, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0.5], [0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]])],
    ['five', 'Năm khung hoa mai', box([[...F, 0, 0, 0.5, 0.5], [...F, 0.5, 0, 0.5, 0.5], [...F, 0, 0.5, 0.5, 0.5], [...F, 0.5, 0.5, 0.5, 0.5], [...g4(0.6), 0.25, 0.25, 0.5, 0.5, '', 0.012]])],
    ['five_mirror', 'Trung tâm và bốn góc lật', box([[0, 0, 0.5, 0.5, 0, 0, 0.5, 0.5, 'hv'], [0.5, 0, 0.5, 0.5, 0.5, 0, 0.5, 0.5, 'hv'], [0, 0.5, 0.5, 0.5, 0, 0.5, 0.5, 0.5, 'hv'], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 'hv'], [...F, 0.2, 0.2, 0.6, 0.6, '', 0.01, '#111111']])],
    ['tunnel', 'Đường hầm khung', box([[...F, 0.1, 0.1, 0.8, 0.8, '', 0.006], [...F, 0.2, 0.2, 0.6, 0.6, '', 0.006], [...F, 0.3, 0.3, 0.4, 0.4, '', 0.006], [...F, 0.4, 0.4, 0.2, 0.2, '', 0.006]], 'full')],
    ['tunnel_dark', 'Khung lồng tối dần', box([[...g4(0.8), 0.12, 0.12, 0.76, 0.76, '', 0.01, '#000000'], [...g4(0.55), 0.27, 0.27, 0.46, 0.46, '', 0.01, '#000000']], 'dim')],
    ['pip_tl', 'Khung nhỏ góc trên', box([[...F, 0.06, 0.05, 0.34, 0.34, '', 0.01]], 'full')],
    ['pip_two', 'Hai khung nhỏ chéo góc', box([[...g4(0.6), 0.05, 0.04, 0.33, 0.33, '', 0.01], [...g4(0.6), 0.62, 0.63, 0.33, 0.33, 'h', 0.01]], 'full')],
    ['wide', 'Khung rộng nền mờ', box([[0, 0.22, 1, 0.56, 0, 0.22, 1, 0.56]], 'blur')],
    ['tall', 'Khung dọc nền mờ', box([[0.22, 0, 0.56, 1, 0.22, 0, 0.56, 1]], 'blur')],
    ['card', 'Thẻ ảnh nền mờ', box([[...F, 0.12, 0.12, 0.76, 0.76, '', 0.016]], 'blur')],
    ['cards3', 'Ba thẻ nền mờ', box([[0, 0.33, 1, 0.34, 0.1, 0.05, 0.8, 0.27, '', 0.01], [0, 0.33, 1, 0.34, 0.1, 0.365, 0.8, 0.27, '', 0.01], [0, 0.33, 1, 0.34, 0.1, 0.68, 0.8, 0.27, '', 0.01]], 'blur')],
    ['contact', 'Tấm in thử chín ảnh', box([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const z = [1, 0.8, 0.6, 0.7, 0.45, 0.9, 0.55, 1, 0.65][i]; return [...g4(z), 0.05 + (i % 3) * 0.31, 0.04 + Math.floor(i / 3) * 0.31, 0.28, 0.28]; }), '#f3f0e8')],
    ['strip4', 'Dải ảnh photobooth', box([0, 1, 2, 3].map((i) => [...g4([1, 0.7, 0.85, 0.55][i]), 0.28, 0.035 + i * 0.237, 0.44, 0.22, i % 2 ? 'h' : '']), '#ffffff')],
    ['focus3', 'Ba cỡ cảnh', box([[0, 0.3, 1, 0.4, 0, 0, 1, 0.4], [0.25, 0.42, 0.5, 0.15, 0, 0.41, 1, 0.295], [0.38, 0.46, 0.24, 0.07, 0, 0.715, 1, 0.285]], '#000000')],
    ['triptych', 'Tranh bộ ba tấm', box([[0.03, 0, 0.3, 1, 0.03, 0.08, 0.29, 0.84], [0.35, 0, 0.3, 1, 0.355, 0.03, 0.29, 0.94], [0.67, 0, 0.3, 1, 0.68, 0.08, 0.29, 0.84]], '#f5f3ee')],
    ['window', 'Cửa sổ bốn ô kính', box([[0.02, 0.02, 0.46, 0.46, 0.02, 0.02, 0.46, 0.46], [0.52, 0.02, 0.46, 0.46, 0.52, 0.02, 0.46, 0.46], [0.02, 0.52, 0.46, 0.46, 0.02, 0.52, 0.46, 0.46], [0.52, 0.52, 0.46, 0.46, 0.52, 0.52, 0.46, 0.46]], '#2a1c12')],
    ['stairs', 'Bậc thang ảnh', box([0, 1, 2, 3].map((i) => [...g4(0.9 - i * 0.12), 0.04 + i * 0.16, 0.03 + i * 0.2, 0.44, 0.34, '', 0.008]), 'dim')],
    ['bigsmall', 'Một lớn hai nhỏ', box([[0, 0.17, 1, 0.66, 0, 0, 1, 0.655], [...g4(0.6), 0, 0.665, 0.495, 0.335], [...g4(0.35), 0.505, 0.665, 0.495, 0.335]], '#ffffff')],
    ['side3', 'Một lớn ba nhỏ bên', box([[0.17, 0, 0.66, 1, 0, 0, 0.655, 1], [...g4(0.8), 0.665, 0, 0.335, 0.327], [...g4(0.55), 0.665, 0.337, 0.335, 0.327], [...g4(0.35), 0.665, 0.673, 0.335, 0.327]], '#ffffff')],
    ['mosaic16', 'Mười sáu ô xáo trộn', box(Array.from({ length: 16 }, (_, i) => { const j = (i * 7 + 3) % 16; return [(j % 4) / 4, Math.floor(j / 4) / 4, 0.25, 0.25, (i % 4) / 4, Math.floor(i / 4) / 4, 0.25, 0.25]; }))],
    ['checkflip', 'Ô cờ lật ngược', box([0, 2, 5, 7, 8, 10, 13, 15].map((i) => [(i % 4) / 4, Math.floor(i / 4) / 4, 0.25, 0.25, (i % 4) / 4, Math.floor(i / 4) / 4, 0.25, 0.25, 'v']), 'full')],
    ['wings', 'Hai cánh soi gương', box([[0.5, 0, 0.25, 1, 0, 0, 0.25, 1, 'h'], [0.25, 0, 0.5, 1, 0.25, 0, 0.5, 1], [0.25, 0, 0.25, 1, 0.75, 0, 0.25, 1, 'h']])],
    ['lake', 'Mặt hồ phản chiếu', box([[0, 0, 1, 0.64, 0, 0, 1, 0.64], [0, 0.1, 1, 0.54, 0, 0.64, 1, 0.36, 'v']])]
  ]);

  const strip = (dir, n, a, off) => ({ px: { t: 'strip', dir, n, a, off } });
  add('Lát cắt', 'l2', [
    ['wave', 'Sóng ngang', strip('x', 24, 0.06, (i) => `0.05*sin(t*3+${num(i * 0.42)})`)],
    ['wavey', 'Sóng dọc', strip('y', 20, 0.05, (i) => `0.04*sin(t*3+${num(i * 0.5)})`)],
    ['heat', 'Hơi nóng bốc', strip('x', 24, 0.02, (i) => `0.012*sin(t*9-${num(i * 1.1)})+0.006*sin(t*5+${num(i * 2.3)})`)],
    ['weave', 'Đan sợi ngang', strip('x', 12, 0.08, (i) => `${i % 2 ? '' : '0-'}0.07*sin(t*1.8)`)],
    ['piano', 'Phím đàn', strip('y', 10, 0.08, (i) => `0.07*pow(max(0,sin(t*4-${num(i * 0.7)})),3)`)],
    ['tear', 'Rách sóng', strip('x', 16, 0.14, (i) => `if(lt(mod(t+${num(rnd(i, 3) * 0.9)},0.9),0.12),${num((rnd(i, 1) - 0.5) * 0.26)},0)`)],
    ['tapeslip', 'Trượt băng từ', strip('x', 20, 0.1, (i, n) => `0.09*exp(-40*pow(mod(t/2,1)-${num(i / n)},2))`)],
    ['shuffle', 'Xáo dải theo nhịp', strip('x', 8, 0.14, (i) => `${num((rnd(i, 7) - 0.5) * 0.28)}*exp(-5*mod(t,1))`)],
    ['shear', 'Đổ xiên', strip('x', 24, 0.1, (i, n) => `${num((i / (n - 1) - 0.5) * 0.19)}*sin(t*2.4)`)],
    ['bow', 'Uốn cung', strip('x', 24, 0.08, (i, n) => `${num(0.075 * Math.sin((i / (n - 1)) * Math.PI))}*sin(t*2)`)],
    ['steps', 'Bậc cầu thang lệch', strip('y', 8, 0.1, (i, n) => `${num((i / (n - 1) - 0.5) * 0.18)}*(0.6+0.4*sin(t*1.5))`)],
    ['teeth', 'Răng cưa so le', strip('y', 14, 0.05, (i) => `${i % 2 ? '' : '0-'}0.045*abs(sin(t*3))`)],
    ['beatwave', 'Sóng dội theo nhịp', strip('x', 24, 0.1, (i) => `0.09*exp(-4*mod(t,1))*sin(${num(i * 0.6)}-t*16)`)]
  ]);

  const lay = (...l) => ({ px: { t: 'lay', l } });
  add('Chồng lớp', 'y2', [
    ['bloom', 'Bừng sáng mềm', lay({ s: 1.16, blur: 0.03, mode: 'screen', a: 0.75 })],
    ['doublemirror', 'Phơi sáng kép lật', lay({ s: 1, flip: 'h', mode: 'screen', a: 0.8 })],
    ['doublezoom', 'Phơi sáng kép cận cảnh', lay({ s: 1.9, mode: 'screen', a: 0.75, y: '0.06*sin(t)' })],
    ['darkdouble', 'Chồng tối', lay({ s: 1.5, mode: 'multiply', a: 0.85, x: '0.08*sin(t*1.2)' })],
    ['diffuse', 'Quầng sương tối', lay({ s: 1.16, blur: 0.035, mode: 'multiply', a: 0.7 })],
    ['zoomecho', 'Dư ảnh phóng', lay({ s: 1.12, mode: 'normal', a: 0.45 }, { s: 1.26, mode: 'normal', a: 0.32 }, { s: 1.42, mode: 'normal', a: 0.22 })],
    ['drunk', 'Nhìn đôi', lay({ s: 1.12, mode: 'normal', a: 0.5, x: '0.05*sin(t*1.8)', y: '0.03*cos(t*1.4)' })],
    ['triple', 'Nhìn ba', lay({ s: 1.24, mode: 'lighten', a: 0.8, x: '0.11' }, { s: 1.24, mode: 'lighten', a: 0.8, x: '0-0.11' })],
    ['diffmove', 'Vệt chuyển động âm', lay({ s: 1.06, mode: 'difference', a: 1, x: '0.012*sin(t*6)' })],
    ['glowbeat', 'Sáng nhòe trôi', lay({ s: 1.4, blur: 0.012, mode: 'add', a: 0.35, x: '0.12*sin(t*2.2)' })],
    ['orton', 'Tranh mộng', lay({ s: 1.16, blur: 0.025, mode: 'screen', a: 0.9 }, { s: 1.16, blur: 0.025, mode: 'multiply', a: 0.7 })]
  ]);

  // ===== LỚP PHỦ =====
  const O = {};
  const ov = (group, rows) => rows.forEach(([id, name, draw, more]) => { const k = 101 + E.length * 13; O[`v2_${id}`] = (...a) => { seed = k; draw(...a); seed = 0; }; O[`v2_${id}`].own = /destination-out/.test(String(draw)); E.push([`v2_${id}`, name, { ov: `v2_${id}`, ...more }, group]); });
  const icon = (n, names, cols, size, o = {}) => (c, W, H, t, u) => particles(c, W, H, t, n, (i, q) => {
    c.globalAlpha = Math.min(1, (o.up ? 1 - q : 1) * 4);
    c.rotate(o.spin ? TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5)) : (o.tilt || 0.3) * Math.sin(TAU * loop(t, 1 + (i % 2), rnd(i, 5))));
    if (o.flip) c.scale(Math.cos(TAU * loop(t, 1 + (i % 3), rnd(i, 6))), 1);
    c.fillStyle = cols[i % cols.length];
    Shapes.fill(c, names[i % names.length], (size + rnd(i, 7) * size) * u);
  }, o.up);
  const petals = (c, n, r, w, col, mid) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.save(); c.rotate((i * TAU) / n); c.beginPath(); c.ellipse(0, -r * 0.58, r * w, r * 0.5, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = mid; c.beginPath(); c.arc(0, 0, r * 0.24, 0, TAU); c.fill(); };
  const flake = (c, r) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; const p = (d, b) => [d * Math.cos(a) - b * Math.sin(a), d * Math.sin(a) + b * Math.cos(a)]; c.moveTo(0, 0); c.lineTo(...p(r, 0)); for (const d of [0.45, 0.72]) { c.moveTo(...p(r * (d + 0.2), r * 0.2)); c.lineTo(...p(r * d, 0)); c.lineTo(...p(r * (d + 0.2), -r * 0.2)); } } c.stroke(); };

  ov('Hạt bay', [
    ['flakes', 'Bông tuyết sáu cánh', (c, W, H, t, u) => particles(c, W, H, t, 34, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineCap = 'round'; const r = (7 + rnd(i, 7) * 12) * u; c.lineWidth = r * 0.13; flake(c, r); })],
    ['rose', 'Cánh hồng đỏ', (c, W, H, t, u) => particles(c, W, H, t, 32, (i) => { c.rotate(TAU * loop(t, 1, rnd(i, 5))); c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(TAU * loop(t, 1, rnd(i, 6))))); const s = (9 + rnd(i, 7) * 9) * u; const g = c.createRadialGradient(0, s * 0.4, 0, 0, 0, s * 1.2); g.addColorStop(0, '#7a0012'); g.addColorStop(1, i % 3 ? '#d6122f' : '#ff4d63'); c.fillStyle = g; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s * 1.3, s * 0.3, -s, -s, 0, -s * 0.75); c.bezierCurveTo(s, -s, s * 1.3, s * 0.3, 0, s); c.fill(); })],
    ['mai', 'Hoa mai vàng', (c, W, H, t, u) => particles(c, W, H, t, 26, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); petals(c, 5, (9 + rnd(i, 7) * 8) * u, 0.36, i % 3 ? '#ffd21f' : '#ffe566', '#c9680a'); })],
    ['dao', 'Hoa đào ngày Tết', (c, W, H, t, u) => particles(c, W, H, t, 28, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); petals(c, 5, (8 + rnd(i, 7) * 8) * u, 0.4, i % 3 ? '#ff7fa8' : '#ffb5cb', '#c21c55'); })],
    ['daisy', 'Cúc họa mi', (c, W, H, t, u) => particles(c, W, H, t, 24, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); petals(c, 11, (9 + rnd(i, 7) * 8) * u, 0.16, '#ffffff', '#ffc400'); })],
    ['bamboo', 'Lá trúc', (c, W, H, t, u) => particles(c, W, H, t, 30, (i) => { c.rotate(TAU * loop(t, 1, rnd(i, 5))); c.fillStyle = ['#4c9a3f', '#7fc15a', '#2f7a35'][i % 3]; const s = (12 + rnd(i, 7) * 10) * u; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * 0.3, 0, 0, s); c.quadraticCurveTo(-s * 0.3, 0, 0, -s); c.fill(); })],
    ['coins', 'Mưa xu vàng', (c, W, H, t, u) => particles(c, W, H, t, 34, (i) => { const f = Math.cos(TAU * loop(t, 2 + (i % 3), rnd(i, 6))); const r = (9 + rnd(i, 7) * 7) * u; c.fillStyle = '#a86a08'; c.beginPath(); c.ellipse(r * 0.12, 0, Math.max(0.12, Math.abs(f)) * r, r, 0, 0, TAU); c.fill(); c.fillStyle = '#ffd34d'; c.beginPath(); c.ellipse(0, 0, Math.max(0.08, Math.abs(f)) * r, r, 0, 0, TAU); c.fill(); c.strokeStyle = '#d99a1a'; c.lineWidth = r * 0.14; c.beginPath(); c.ellipse(0, 0, Math.max(0.05, Math.abs(f)) * r * 0.68, r * 0.68, 0, 0, TAU); c.stroke(); })],
    ['cash', 'Tiền giấy bay', (c, W, H, t, u) => particles(c, W, H, t, 26, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); c.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(TAU * loop(t, 1 + (i % 2), rnd(i, 6))))); const s = (13 + rnd(i, 7) * 6) * u; c.fillStyle = i % 2 ? '#8fc79a' : '#6fae7d'; c.fillRect(-s, -s * 0.5, s * 2, s); c.strokeStyle = '#eaf7ea'; c.lineWidth = s * 0.08; c.strokeRect(-s * 0.88, -s * 0.38, s * 1.76, s * 0.76); c.fillStyle = '#eaf7ea'; c.beginPath(); c.arc(0, 0, s * 0.26, 0, TAU); c.fill(); })],
    ['stars', 'Sao giấy', (c, W, H, t, u) => particles(c, W, H, t, 32, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); c.fillStyle = ['#ffd23f', '#ff6b9a', '#6bd6ff', '#ffffff'][i % 4]; const r = (6 + rnd(i, 7) * 8) * u; star(c, 5, r, r * 0.45); c.lineJoin = 'round'; c.strokeStyle = c.fillStyle; c.lineWidth = r * 0.3; c.stroke(); c.fill(); })],
    ['dandelion', 'Bồ công anh', (c, W, H, t, u) => particles(c, W, H, t, 22, (i) => { c.rotate(0.6 * Math.sin(TAU * loop(t, 1, rnd(i, 5)))); const s = (9 + rnd(i, 7) * 8) * u; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 0.9 * u; c.beginPath(); c.moveTo(0, s * 1.3); c.lineTo(0, 0); for (let j = 0; j < 9; j++) { const a = Math.PI + (j / 8) * Math.PI; c.moveTo(0, 0); c.lineTo(Math.cos(a) * s, Math.sin(a) * s); } c.stroke(); c.fillStyle = '#8a6a48'; c.beginPath(); c.ellipse(0, s * 1.4, s * 0.09, s * 0.24, 0, 0, TAU); c.fill(); }, true)],
    ['balloon', 'Bóng bay màu', (c, W, H, t, u) => particles(c, W, H, t, 16, (i) => { c.rotate(0.12 * Math.sin(TAU * loop(t, 1, rnd(i, 5)))); const r = (15 + rnd(i, 7) * 14) * u; const h = (i * 67) % 360; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = u; c.beginPath(); c.moveTo(0, r * 1.15); c.quadraticCurveTo(r * 0.3, r * 1.8, 0, r * 2.6); c.stroke(); const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.2); g.addColorStop(0, `hsl(${h} 100% 88%)`); g.addColorStop(0.35, `hsl(${h} 88% 60%)`); g.addColorStop(1, `hsl(${h} 80% 38%)`); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r * 0.88, r * 1.08, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-r * 0.14, r * 1.2); c.lineTo(r * 0.14, r * 1.2); c.lineTo(0, r); c.fill(); }, true)],
    ['smile', 'Mặt cười', (c, W, H, t, u) => particles(c, W, H, t, 18, (i) => { c.rotate(0.4 * Math.sin(TAU * loop(t, 1 + (i % 2), rnd(i, 5)))); const r = (10 + rnd(i, 7) * 9) * u; c.fillStyle = '#ffd43b'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = c.strokeStyle = '#4a2c00'; c.beginPath(); c.ellipse(-r * 0.35, -r * 0.22, r * 0.11, r * 0.17, 0, 0, TAU); c.ellipse(r * 0.35, -r * 0.22, r * 0.11, r * 0.17, 0, 0, TAU); c.fill(); c.lineWidth = r * 0.13; c.lineCap = 'round'; c.beginPath(); c.arc(0, r * 0.05, r * 0.52, 0.25, Math.PI - 0.25); c.stroke(); }, true)],
    ['candy', 'Kẹo ngọt', (c, W, H, t, u) => particles(c, W, H, t, 24, (i) => { c.rotate(TAU * loop(t, i % 2 ? 1 : -1, rnd(i, 5))); const r = (6 + rnd(i, 7) * 6) * u; const col = ['#ff5d8f', '#4cc9f0', '#ffb703', '#80ed99', '#b388ff'][i % 5]; c.fillStyle = col; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * r * 0.8, 0); c.lineTo(d * r * 2, -r * 0.75); c.lineTo(d * r * 2, r * 0.75); c.fill(); } c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = r * 0.25; c.beginPath(); c.moveTo(-r * 0.6, -r * 0.6); c.lineTo(r * 0.6, r * 0.6); c.stroke(); })],
    ['ribbon', 'Ruy băng xoắn', (c, W, H, t, u) => particles(c, W, H, t, 22, (i) => { c.rotate(TAU * loop(t, 1, rnd(i, 5))); c.strokeStyle = ['#ff3860', '#ffdd57', '#23d160', '#209cee', '#ffffff'][i % 5]; c.lineWidth = (2.4 + rnd(i, 3) * 2) * u; c.lineCap = 'round'; const s = (20 + rnd(i, 7) * 16) * u; const f = TAU * loop(t, 2, rnd(i, 4)); c.beginPath(); for (let j = 0; j <= 14; j++) c.lineTo((j / 14 - 0.5) * s, Math.sin(j * 0.95 + f) * s * 0.16); c.stroke(); })],
    ['gems', 'Kim cương rơi', (c, W, H, t, u) => particles(c, W, H, t, 22, (i) => { c.rotate(0.5 * Math.sin(TAU * loop(t, 1, rnd(i, 5)))); const r = (8 + rnd(i, 7) * 9) * u; const col = [['#e8fbff', '#7ed6ff', '#2d8fd6'], ['#ffeaf6', '#ff9ad0', '#cf3f93'], ['#f0ffe9', '#9af0a4', '#2fa35a']][i % 3]; const P = [[-0.55, -0.7], [0.55, -0.7], [1, -0.2], [0, 1], [-1, -0.2]]; const f = (l, x) => { c.fillStyle = x; c.beginPath(); l.forEach(([a, b]) => c.lineTo(a * r, b * r)); c.fill(); }; f(P, col[1]); f([[-0.55, -0.7], [0.55, -0.7], [0.35, -0.2], [-0.35, -0.2]], col[0]); f([[0.35, -0.2], [1, -0.2], [0, 1]], col[2]); })],
    ['ash', 'Tro bay', (c, W, H, t, u) => particles(c, W, H, t, 90, (i) => { c.rotate(TAU * loop(t, 1 + (i % 2), rnd(i, 5))); c.fillStyle = `rgba(${i % 3 ? '205,200,195' : '95,90,88'},${(0.4 + rnd(i, 8) * 0.5).toFixed(2)})`; const s = (2.6 + rnd(i, 7) * 5) * u; c.beginPath(); c.moveTo(-s, 0); c.lineTo(0, -s * 0.7); c.lineTo(s, s * 0.2); c.lineTo(-s * 0.1, s * 0.6); c.fill(); })],
    ['dust', 'Bụi trong nắng', (c, W, H, t, u) => { for (let i = 0; i < 90; i++) { const x = (rnd(i, 1) + 0.04 * Math.sin(TAU * loop(t, 1, rnd(i, 2)))) * W; const y = (rnd(i, 3) + 0.03 * Math.cos(TAU * loop(t, 1, rnd(i, 4)))) * H; c.globalAlpha = (0.2 + 0.7 * rnd(i, 5)) * (0.55 + 0.45 * Math.sin(TAU * loop(t, 1 + (i % 2), rnd(i, 6)))); glow(c, x, y, (3 + rnd(i, 7) * 6) * u, ['#ffffff', 'rgba(255,236,180,0.8)', 'rgba(255,225,150,0)']); } }],
    ['glitter', 'Kim tuyến bạc', (c, W, H, t, u) => particles(c, W, H, t, 110, (i) => { c.rotate(TAU * loop(t, 1, rnd(i, 5))); const k = Math.pow(Math.abs(Math.sin(TAU * loop(t, 3 + (i % 4), rnd(i, 6)))), 3); c.fillStyle = `rgba(${i % 4 ? '225,232,245' : '255,255,255'},${(0.15 + 0.85 * k).toFixed(3)})`; const s = (1.6 + rnd(i, 7) * 2.6) * u; c.fillRect(-s, -s, s * 2, s * 2); })],
    ['birds', 'Đàn chim bay', (c, W, H, t, u) => { for (let i = 0; i < 16; i++) { const q = loop(t, 1, rnd(i, 1) * 0.3); const x = (-0.2 + q * 1.4) * W + (rnd(i, 2) - 0.5) * W * 0.3; const y = (0.12 + rnd(i, 3) * 0.35 - 0.05 * q) * H; const s = (13 + rnd(i, 4) * 13) * u; const f = Math.sin(TAU * loop(t, 9 + (i % 3), rnd(i, 5))); c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = s * 0.17; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - s, y - f * s * 0.6); c.quadraticCurveTo(x - s * 0.4, y - s * 0.35, x, y); c.quadraticCurveTo(x + s * 0.4, y - s * 0.35, x + s, y - f * s * 0.6); c.stroke(); } }],
    ['fish', 'Đàn cá bơi', (c, W, H, t, u) => { for (let i = 0; i < 18; i++) { const d = i % 3 ? 1 : -1; const q = loop(t, 1, rnd(i, 1)); const x = (d > 0 ? -0.15 + q * 1.3 : 1.15 - q * 1.3) * W; const y = (0.08 + rnd(i, 3) * 0.84 + 0.02 * Math.sin(TAU * loop(t, 2, rnd(i, 4)))) * H; c.save(); c.translate(x, y); c.scale(-d, 1 + 0.12 * Math.sin(TAU * loop(t, 6, rnd(i, 5)))); c.fillStyle = ['#ff9f1c', '#2ec4b6', '#ffd166', '#ef476f'][i % 4]; Shapes.fill(c, 'fish', (9 + rnd(i, 7) * 9) * u); c.restore(); } }],
    ['likes', 'Lượt thích nổi', (c, W, H, t, u) => { for (let i = 0; i < 16; i++) { const q = loop(t, 1 + (i % 2), rnd(i, 1)); const x = (0.84 + 0.07 * Math.sin(q * 9 + i)) * W; const y = (0.95 - q * 0.75) * H; const r = (10 + rnd(i, 7) * 5) * u * Math.min(1, q * 8); c.save(); c.globalAlpha = Math.min(1, (1 - q) * 2.5); c.translate(x, y); c.fillStyle = i % 2 ? '#1877f2' : '#ff3b5c'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = '#fff'; if (i % 2) Shapes.fill(c, 'thumb', r * 0.62); else { X.kit.heart(c, r * 0.5); c.fill(); } c.restore(); } }],
    ['paws', 'Dấu chân mèo', icon(18, ['paw', 'cat'], ['#ffffff', '#ffb3c6', '#ffd6a5', '#bde0fe'], 9, { up: true })],
    ['moons', 'Trăng sao ru ngủ', icon(24, ['moon', 'cloud'], ['#ffe9a8', '#ffffff', '#cdd9ff'], 8, { tilt: 0.5 })],
    ['crowns', 'Vương miện rơi', icon(18, ['crown'], ['#ffc83d', '#ffe08a', '#ff9f1c'], 9, { tilt: 0.6 })],
    ['ghosts', 'Hồn ma Halloween', icon(16, ['ghost', 'bird'], ['#ffffff', '#1b1224', '#ff8c1a'], 11, { up: true })],
    ['bells', 'Chuông Giáng sinh', icon(20, ['bell', 'pine'], ['#ffcf40', '#1f8a4c', '#d62839'], 9, { tilt: 0.55 })]
  ]);

  const beam = (c, x, y, a, w, L, col, o) => { const g = c.createRadialGradient(x, y, 0, x, y, L); g.addColorStop(0, `rgba(${col},${o})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, L, a - w, a + w); c.fill(); };
  ov('Ánh sáng', [
    ['bokeh', 'Bokeh nhiều màu', (c, W, H, t, u) => { for (let i = 0; i < 26; i++) { const x = (rnd(i, 1) + 0.05 * Math.sin(TAU * loop(t, 1, rnd(i, 2)))) * W; const y = (rnd(i, 3) + 0.04 * Math.cos(TAU * loop(t, 1, rnd(i, 4)))) * H; const r = (14 + rnd(i, 5) * 34) * u; c.globalAlpha = 0.12 + 0.3 * (0.5 + 0.5 * Math.sin(TAU * loop(t, 1, rnd(i, 6)))); c.fillStyle = `hsl(${(i * 47) % 360} 95% 68%)`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.5 * u; c.stroke(); } }],
    ['bokehhex', 'Bokeh lục giác', (c, W, H, t, u) => { for (let i = 0; i < 22; i++) { c.save(); c.translate((rnd(i, 1) + 0.05 * Math.sin(TAU * loop(t, 1, rnd(i, 2)))) * W, rnd(i, 3) * H); c.globalAlpha = 0.15 + 0.35 * (0.5 + 0.5 * Math.sin(TAU * loop(t, 1 + (i % 2), rnd(i, 6)))); c.fillStyle = ['#ffd9a0', '#ffb36b', '#fff1cf', '#ff8f70'][i % 4]; const r = (12 + rnd(i, 5) * 26) * u; star(c, 3, r, r, 0.3); c.fill(); c.restore(); } }],
    ['anamorphic', 'Vệt sáng ngang điện ảnh', (c, W, H, t, u) => { const x = W * (0.5 + 0.42 * Math.sin(TAU * loop(t, 1))); const y = H * 0.3; for (const [w, h, col, o] of [[1.6, 0.05, '60,140,255', 0.45], [1.2, 0.012, '170,215,255', 0.95]]) { const g = c.createLinearGradient(x - W * w, 0, x + W * w, 0); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.5, `rgba(${col},${o})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, W * w, H * h * 0.5, 0, 0, TAU); c.fill(); } glow(c, x, y, 60 * u, ['#ffffff', 'rgba(150,200,255,0.5)', 'rgba(80,150,255,0)']); [0.35, 0.7, 1.25].forEach((k, i) => glow(c, W / 2 + (W / 2 - x) * k, H / 2 + (H / 2 - y) * k, (16 + i * 14) * u, ['rgba(110,180,255,0.35)', 'rgba(90,140,255,0.2)', 'rgba(90,140,255,0)'])); }],
    ['lighthouse', 'Đèn pha quét', (c, W, H, t) => { const a = TAU * loop(t, 1); for (const d of [0, Math.PI]) beam(c, W / 2, H * 0.42, a + d, 0.24, Math.hypot(W, H), '255,250,215', 0.8); glow(c, W / 2, H * 0.42, W * 0.16, ['#ffffff', 'rgba(255,245,200,0)']); }],
    ['curtainlight', 'Màn sáng dọc', (c, W, H, t) => { for (let i = 0; i < 14; i++) { const x = ((i + 0.5) / 14 + 0.03 * Math.sin(TAU * loop(t, 1, rnd(i, 1)))) * W; const w = W * (0.02 + 0.05 * rnd(i, 2)); const g = c.createLinearGradient(x - w, 0, x + w, 0); const o = 0.08 + 0.35 * Math.pow(Math.sin(Math.PI * loop(t, 1, rnd(i, 3))), 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,250,235,${o.toFixed(3)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - w, 0, w * 2, H); } }],
    ['caustics', 'Ánh nước lung linh', (c, W, H, t, u) => { c.strokeStyle = 'rgba(210,250,255,0.4)'; c.lineJoin = 'round'; const s = 58 * u; const pt = (x, y) => { const i = x * 31 + y * 17; return [(x + 0.5 + 0.38 * Math.sin(TAU * loop(t, 1, rnd(i, 1)))) * s, (y + 0.5 + 0.38 * Math.cos(TAU * loop(t, 1, rnd(i, 2)))) * s]; }; const nx = Math.ceil(W / s) + 1; const ny = Math.ceil(H / s) + 1; for (const [w, o] of [[9, 0.22], [3, 0.65]]) { c.globalAlpha = o; c.lineWidth = w * u; c.beginPath(); for (let y = -1; y < ny; y++) for (let x = -1; x < nx; x++) { const a = pt(x, y); for (const b of [pt(x + 1, y), pt(x, y + 1)]) { c.moveTo(...a); c.quadraticCurveTo((a[0] + b[0]) / 2 + 12 * u, (a[1] + b[1]) / 2 - 12 * u, ...b); } } c.stroke(); } }],
    ['aurora', 'Dải cực quang', (c, W, H, t) => { const n = 60; for (const [k, col, y0] of [[0, '80,255,170', 0.24], [1, '90,170,255', 0.32], [2, '200,110,255', 0.18]]) for (let i = 0; i < n; i++) { const p = i / n; const y = H * (y0 + 0.07 * Math.sin(p * 6 + TAU * loop(t, 1) + k * 2) + 0.03 * Math.sin(p * 13 - TAU * loop(t, 1))); const l = H * (0.2 + 0.12 * Math.sin(p * 9 + TAU * loop(t, 1) + k)); const g = c.createLinearGradient(0, y - l, 0, y + l * 0.3); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.8, `rgba(${col},0.32)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; const x0 = Math.floor(p * W); c.fillRect(x0, y - l, Math.floor(((i + 1) / n) * W) - x0, l * 1.3); } }],
    ['police', 'Đèn cảnh sát', (c, W, H, t) => { const a = Math.max(0, Math.sin(TAU * loop(t, 6))); const b = Math.max(0, -Math.sin(TAU * loop(t, 6))); const D = Math.max(W, H); glow(c, 0, H * 0.4, D * 0.85, [`rgba(255,20,40,${(a * 0.85).toFixed(3)})`, `rgba(255,20,40,${(a * 0.35).toFixed(3)})`, 'rgba(255,20,40,0)']); glow(c, W, H * 0.4, D * 0.85, [`rgba(30,80,255,${(b * 0.85).toFixed(3)})`, `rgba(30,80,255,${(b * 0.35).toFixed(3)})`, 'rgba(30,80,255,0)']); }],
    ['leafshade', 'Bóng lá trên tường', (c, W, H, t, u) => { c.fillStyle = 'rgba(12,20,14,0.42)'; for (let i = 0; i < 26; i++) { c.save(); c.translate(rnd(i, 1) * W * 1.1, rnd(i, 2) * H * 0.95); c.rotate(rnd(i, 3) * TAU + 0.12 * Math.sin(TAU * loop(t, 1, rnd(i, 4)))); Shapes.fill(c, 'leaf', (22 + rnd(i, 5) * 30) * u); c.restore(); } }],
    ['windowshade', 'Nắng qua cửa sổ', (c, W, H, t) => { const o = 0.46 + 0.05 * Math.sin(TAU * loop(t, 1)); c.fillStyle = `rgba(8,10,24,${o.toFixed(3)})`; c.beginPath(); c.rect(0, 0, W, H); const dx = W * 0.03 * Math.sin(TAU * loop(t, 1)); for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) { const x0 = W * (0.2 + x * 0.32) + dx; const y0 = H * (0.12 + y * 0.24); const k = W * 0.1; c.moveTo(x0 + k, y0); c.lineTo(x0, y0 + H * 0.2); c.lineTo(x0 + W * 0.27, y0 + H * 0.2 + H * 0.03); c.lineTo(x0 + W * 0.27 + k, y0 + H * 0.03); c.closePath(); } c.fill('evenodd'); c.fillStyle = 'rgba(255,205,120,0.13)'; c.fillRect(0, 0, W, H); }],
    ['blinds', 'Bóng rèm lá', (c, W, H, t) => { c.fillStyle = 'rgba(6,8,16,0.5)'; const n = 11; const h = H / n; const w = 0.45 + 0.12 * Math.sin(TAU * loop(t, 1)); c.save(); c.rotate(-0.12); for (let i = -1; i < n + 4; i++) c.fillRect(-W * 0.3, i * h, W * 1.7, h * w); c.restore(); }],
    ['startrail', 'Sao xoay vòng', (c, W, H, t, u) => { const a0 = (TAU * loop(t, 1)) / 6; c.lineCap = 'round'; for (let k = 0; k < 6; k++) for (let i = 0; i < 22; i++) { const r = (0.05 + rnd(i, 1) * 0.95) * Math.hypot(W, H) * 0.6; const a = rnd(i, 2) * (TAU / 6) + (k * TAU) / 6 + a0; c.strokeStyle = `rgba(${i % 3 ? '255,255,255' : '180,205,255'},${(0.35 + rnd(i, 3) * 0.5).toFixed(2)})`; c.lineWidth = (0.8 + rnd(i, 4) * 1.3) * u; c.beginPath(); c.arc(W / 2, H * 0.35, r, a, a + 0.24); c.stroke(); } }],
    ['prism', 'Cầu vồng lăng kính', (c, W, H, t) => { c.save(); c.translate(W * (0.5 + 0.12 * Math.sin(TAU * loop(t, 1))), H / 2); c.rotate(-0.55); const w = W * 0.62; const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); ['255,0,60', '255,140,0', '255,240,0', '40,230,90', '0,170,255', '130,60,255'].forEach((x, i) => g.addColorStop(0.08 + i * 0.168, `rgba(${x},0.36)`)); g.addColorStop(0, 'rgba(255,0,60,0)'); g.addColorStop(1, 'rgba(130,60,255,0)'); c.fillStyle = g; c.fillRect(-w / 2, -H * 1.2, w, H * 2.4); c.restore(); }],
    ['spot', 'Đèn rọi tâm điểm', (c, W, H, t) => { const x = W * (0.5 + 0.1 * Math.sin(TAU * loop(t, 1))); const y = H * (0.45 + 0.05 * Math.cos(TAU * loop(t, 1))); const g = c.createRadialGradient(x, y, W * 0.24, x, y, W * 0.44); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.88)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }],
    ['fairy', 'Dây đèn nhấp nháy', (c, W, H, t, u) => { for (let r = 0; r < 3; r++) { const y0 = H * (0.03 + r * 0.075); c.strokeStyle = 'rgba(20,20,20,0.7)'; c.lineWidth = 1.4 * u; c.beginPath(); const at = (p) => [p * W, y0 + H * 0.055 * Math.abs(Math.sin(p * Math.PI * 2 + r * 0.8))]; for (let i = 0; i <= 50; i++) c.lineTo(...at(i / 50)); c.stroke(); for (let i = 0; i < 13; i++) { const [x, y] = at((i + 0.5) / 13); const k = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * loop(t, 2, rnd(i, r))), 2); c.globalAlpha = k; glow(c, x, y + 5 * u, 15 * u, ['#fffbe0', 'rgba(255,190,80,0.6)', 'rgba(255,150,40,0)']); c.globalAlpha = 1; } } }]
  ]);

  const bandW = (W, H) => Math.min(W, H);
  const ring = (c, W, H, m, r, col) => { c.fillStyle = col; c.beginPath(); c.rect(0, 0, W, H); c.roundRect(m, m, W - m * 2, H - m * 2, r); c.fill('evenodd'); };
  ov('Khung viền', [
    ['stamp', 'Khung tem thư', (c, W, H, t, u) => { const m = 22 * u; const r = 7 * u; ring(c, W, H, m, 0, '#fbf7ec'); c.globalCompositeOperation = 'destination-out'; const nx = Math.round(W / (r * 3)); const ny = Math.round(H / (r * 3)); for (let i = 0; i <= nx; i++) for (const y of [0, H]) { c.beginPath(); c.arc((i * W) / nx, y, r, 0, TAU); c.fill(); } for (let i = 0; i <= ny; i++) for (const x of [0, W]) { c.beginPath(); c.arc(x, (i * H) / ny, r, 0, TAU); c.fill(); } }],
    ['comic', 'Khung truyện tranh', (c, W, H, t, u) => { const m = 13 * u; c.fillStyle = '#ffffff'; c.beginPath(); c.rect(0, 0, W, H); c.moveTo(m * 1.6, m); c.lineTo(W - m, m * 1.9); c.lineTo(W - m * 1.9, H - m); c.lineTo(m, H - m * 1.7); c.closePath(); c.fill('evenodd'); c.strokeStyle = '#111'; c.lineWidth = 5 * u; c.beginPath(); c.moveTo(m * 1.6, m); c.lineTo(W - m, m * 1.9); c.lineTo(W - m * 1.9, H - m); c.lineTo(m, H - m * 1.7); c.closePath(); c.stroke(); }],
    ['tornpaper', 'Viền giấy xé', (c, W, H, t, u) => { c.fillStyle = '#f4efe3'; c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 8 * u; const e = (n, k) => Array.from({ length: n + 1 }, (_, i) => (13 + 9 * rnd(i, k) + 5 * Math.sin(i * 0.7 + k)) * u); c.beginPath(); c.rect(-20 * u, -20 * u, W + 40 * u, H + 40 * u); const n = 46; const [a, b, d, f] = [1, 2, 3, 4].map((k) => e(n, k)); for (let i = 0; i <= n; i++) c[i ? 'lineTo' : 'moveTo']((i / n) * (W - 40 * u) + 20 * u, a[i]); for (let i = 1; i < n; i++) c.lineTo(W - b[i], (i / n) * H); for (let i = n; i >= 0; i--) c.lineTo((i / n) * (W - 40 * u) + 20 * u, H - d[i]); for (let i = n - 1; i > 0; i--) c.lineTo(f[i], (i / n) * H); c.closePath(); c.fill('evenodd'); }],
    ['goldframe', 'Khung vàng cổ', (c, W, H, t, u) => { for (const [m, col] of [[0, '#6b4310'], [3, '#d9a441'], [8, '#8a5a18'], [11, '#f3d27a'], [20, '#b9832c'], [23, '#5a370c']]) { c.strokeStyle = col; c.lineWidth = 5 * u; c.strokeRect(m * u, m * u, W - m * 2 * u, H - m * 2 * u); } for (const [x, y, a] of [[0, 0, 0], [W, 0, 1], [W, H, 2], [0, H, 3]]) { c.save(); c.translate(x, y); c.rotate((a * Math.PI) / 2); c.fillStyle = '#d9a441'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc((14 + i * 12) * u, (14 + (3 - i) * 12) * u, (11 - Math.abs(i - 1.5) * 2) * u, 0, TAU); c.fill(); } c.fillStyle = '#f8e09a'; c.beginPath(); c.arc(20 * u, 20 * u, 9 * u, 0, TAU); c.fill(); c.restore(); } }],
    ['marquee', 'Khung bóng đèn rạp', (c, W, H, t, u) => { const m = 24 * u; ring(c, W, H, m, 4 * u, '#8e0f1f'); c.strokeStyle = '#ffcf5a'; c.lineWidth = 2 * u; c.strokeRect(m, m, W - m * 2, H - m * 2); const k = m / 2; const per = 2 * (W + H - 4 * k); const n = Math.round(per / (22 * u) / 3) * 3; const f = Math.floor(loop(t, 1) * 12 + 1e-6); for (let i = 0; i < n; i++) { let d = (i / n) * per; let x; let y; if (d < W - 2 * k) [x, y] = [k + d, k]; else if ((d -= W - 2 * k) < H - 2 * k) [x, y] = [W - k, k + d]; else if ((d -= H - 2 * k) < W - 2 * k) [x, y] = [W - k - d, H - k]; else [x, y] = [k, H - k - (d - (W - 2 * k))]; const on = (i + f) % 3 === 0; if (on) glow(c, x, y, 15 * u, ['#fffbe0', 'rgba(255,200,80,0.6)', 'rgba(255,170,40,0)']); c.fillStyle = on ? '#fffdf0' : '#b98a3a'; c.beginPath(); c.arc(x, y, 5 * u, 0, TAU); c.fill(); } }],
    ['jungle', 'Khung lá nhiệt đới', (c, W, H, t, u) => { const n = 34; for (let i = 0; i < n; i++) { const s = Math.floor(rnd(i, 1) * 4); const p = rnd(i, 2); const [x, y, a] = [[p * W, 0, Math.PI], [W, p * H, -Math.PI / 2], [p * W, H, 0], [0, p * H, Math.PI / 2]][s]; c.save(); c.translate(x, y); c.rotate(a + (rnd(i, 3) - 0.5) * 1.3 + 0.06 * Math.sin(TAU * loop(t, 1, rnd(i, 4)))); c.translate(0, -26 * u); c.scale(0.55, 1); c.fillStyle = ['#0f5a34', '#1f8a4c', '#3fae5f', '#0b3d2a'][i % 4]; Shapes.fill(c, 'leaf', (34 + rnd(i, 5) * 22) * u); c.strokeStyle = 'rgba(220,255,220,0.35)'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(0, -30 * u); c.lineTo(0, 34 * u); c.stroke(); c.restore(); } }],
    ['heartframe', 'Khung trái tim', (c, W, H) => { c.fillStyle = '#ff86a8'; c.beginPath(); c.rect(0, 0, W, H); c.fill(); c.globalCompositeOperation = 'destination-out'; c.translate(W / 2, H * 0.5); X.kit.heart(c, bandW(W, H) * 0.42); c.fill(); }],
    ['cloudframe', 'Khung mây trắng', (c, W, H, t, u) => { const n = 30; c.fillStyle = 'rgba(255,255,255,0.96)'; for (let i = 0; i < n; i++) for (const [x, y] of [[(i / n) * W, 0], [(i / n) * W, H], [0, (i / n) * H], [W, (i / n) * H]]) { const r = (15 + 13 * rnd(i, Math.round(x + y) % 9) + 3 * Math.sin(TAU * loop(t, 1, rnd(i, 3)))) * u; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } }],
    ['filmroll', 'Cuộn phim ngang', (c, W, H, t, u) => { const b = 40 * u; c.fillStyle = '#0b0a09'; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b); const n = Math.max(6, Math.round(W / (30 * u))); const s = W / n; c.fillStyle = '#f0e8d6'; for (let i = -1; i <= n; i++) for (const y of [b * 0.26, H - b * 0.74]) { c.beginPath(); c.roundRect((i + loop(t, 4)) * s + s * 0.2, y, s * 0.55, b * 0.48, 3 * u); c.fill(); } }],
    ['phone', 'Khung điện thoại', (c, W, H, t, u) => { ring(c, W, H, 12 * u, 34 * u, '#0c0d10'); c.strokeStyle = '#4a4f5a'; c.lineWidth = 2 * u; c.beginPath(); c.roundRect(3 * u, 3 * u, W - 6 * u, H - 6 * u, 40 * u); c.stroke(); c.fillStyle = '#0c0d10'; c.beginPath(); c.roundRect(W / 2 - 40 * u, 19 * u, 80 * u, 21 * u, 11 * u); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.roundRect(W / 2 - 46 * u, H - 24 * u, 92 * u, 4 * u, 2 * u); c.fill(); }],
    ['pulseglow', 'Viền sáng thở', (c, W, H, t, u) => { const k = 0.5 + 0.5 * Math.sin(TAU * loop(t, 2)); const b = (46 + 26 * k) * u; for (const [x0, y0, x1, y1, r] of [[0, 0, 0, b, [0, 0, W, b]], [0, H, 0, H - b, [0, H - b, W, b]], [0, 0, b, 0, [0, 0, b, H]], [W, 0, W - b, 0, [W - b, 0, b, H]]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(120,200,255,${(0.45 + 0.4 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(120,200,255,0)'); c.fillStyle = g; c.fillRect(...r); } }],
    ['danger', 'Cảnh báo đỏ', (c, W, H, t) => { const k = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * loop(t, 4)), 2); const g = c.createRadialGradient(W / 2, H / 2, bandW(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.54); g.addColorStop(0, 'rgba(255,0,20,0)'); g.addColorStop(1, `rgba(220,0,20,${(k * 0.9).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }],
    ['album', 'Góc dán album', (c, W, H, t, u) => { const m = 16 * u; ring(c, W, H, m, 0, '#3a2a20'); c.strokeStyle = '#efe6d2'; c.lineWidth = 6 * u; c.strokeRect(m, m, W - m * 2, H - m * 2); const l = 48 * u; c.fillStyle = '#1b130d'; for (const [x, y, a, b] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { c.beginPath(); c.moveTo(x - a * 5 * u, y - b * 5 * u); c.lineTo(x + a * l, y - b * 5 * u); c.lineTo(x - a * 5 * u, y + b * l); c.fill(); } }],
    ['pixelframe', 'Khung điểm ảnh', (c, W, H, t, u) => { const s = 11 * u; const nx = Math.ceil(W / s); const ny = Math.ceil(H / s); const f = Math.floor(loop(t, 1) * 8 + 1e-6); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const d = Math.min(x, y, nx - 1 - x, ny - 1 - y); if (d > 2 || (d === 2 && rnd(x * 7 + y * 13, 1) > 0.45)) continue; c.fillStyle = ['#5a189a', '#7b2cbf', '#c77dff', '#ff9e00'][(x + y + d + f) % 4]; c.fillRect(x * s, y * s, s + 0.5, s + 0.5); } }],
    ['washi', 'Băng dán giấy', (c, W, H, t, u) => { const m = 18 * u; ring(c, W, H, m, 0, '#fffdf8'); const tape = (x, y, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = 0.88; c.fillStyle = col; c.fillRect(-46 * u, -12 * u, 92 * u, 24 * u); c.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = -4; i < 5; i++) { c.beginPath(); c.arc(i * 10 * u, (i % 2 ? 4 : -4) * u, 3 * u, 0, TAU); c.fill(); } c.restore(); }; tape(m * 1.5, m * 1.5, -0.75, '#ffafcc'); tape(W - m * 1.5, m * 1.5, 0.75, '#a2d2ff'); tape(m * 1.5, H - m * 1.5, 0.75, '#ffd670'); tape(W - m * 1.5, H - m * 1.5, -0.75, '#b9fbc0'); }],
    ['firering', 'Viền lửa', (c, W, H, t, u) => { const n = 70; for (let i = 0; i < n; i++) for (const s of [0, 1]) { const q = loop(t, 2, rnd(i, s)); const side = i % 3; const x = side === 0 ? (i / n) * W * 1.02 : (s ? W : 0); const y = side === 0 ? H : H * (1 - (i / n) * 0.95); const r = (12 + 18 * rnd(i, 4)) * u * (1 - q * 0.7); c.globalAlpha = Math.sin(Math.PI * q) * 0.8; glow(c, x + (side ? (s ? -1 : 1) * 6 * u : 0), y - q * 46 * u, r, ['#fff3b0', 'rgba(255,140,20,0.75)', 'rgba(230,30,0,0)']); } }]
  ]);

  const mono = (c, s, u, w = 700) => { c.font = `${w} ${s * u}px Consolas, "Courier New", monospace`; };
  ov('Màn hình', [
    ['static', 'Nhiễu sóng TV', (c, W, H, t, u) => { const f = Math.floor(t * 15 + 1e-6); const s = 4 * u; const nx = Math.ceil(W / s); const ny = Math.ceil(H / s); let r = (f * 7919 + 13) % 2147483647 || 1; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { r = (r * 16807) % 2147483647; if (r % 100 < 34) { c.fillStyle = r % 3 ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.45)'; c.fillRect(x * s, y * s, s, s); } } }],
    ['vcr', 'Đầu băng PLAY', (c, W, H, t, u) => { mono(c, 22, u); c.fillStyle = '#ffffff'; c.shadowColor = '#2a6bff'; c.shadowOffsetX = 2 * u; c.fillText('PLAY', 22 * u, 44 * u); c.beginPath(); c.moveTo(82 * u, 27 * u); c.lineTo(98 * u, 36.5 * u); c.lineTo(82 * u, 46 * u); c.fill(); const s = Math.floor(t + 1e-6); c.fillText(`0:00:0${s}`, 22 * u, H - 28 * u); c.shadowOffsetX = 0; const y = loop(t, 1) * H; for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${(0.2 + 0.5 * rnd(i, 1)).toFixed(2)})`; c.fillRect(rnd(i, 2) * W * 0.95, y + (rnd(i, 3) - 0.5) * 16 * u, (10 + rnd(i, 4) * 50) * u, 1.6 * u); } }],
    ['sniper', 'Ống ngắm', (c, W, H, t, u) => { const r = bandW(W, H) * 0.44; const x = W / 2 + 8 * u * Math.sin(TAU * loop(t, 1)); const y = H / 2 + 6 * u * Math.sin(TAU * loop(t, 2)); c.fillStyle = 'rgba(0,0,0,0.94)'; c.beginPath(); c.rect(0, 0, W, H); c.arc(x, y, r, 0, TAU); c.fill('evenodd'); c.strokeStyle = 'rgba(10,10,10,0.95)'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); for (let i = -6; i <= 6; i++) { c.moveTo(x + i * r * 0.13, y - 5 * u); c.lineTo(x + i * r * 0.13, y + 5 * u); c.moveTo(x - 5 * u, y + i * r * 0.13); c.lineTo(x + 5 * u, y + i * r * 0.13); } c.stroke(); c.fillStyle = '#ff2020'; c.beginPath(); c.arc(x, y, 2.6 * u, 0, TAU); c.fill(); }],
    ['binocular', 'Ống nhòm', (c, W, H, t) => { const r = bandW(W, H) * 0.34; const y = H / 2 + r * 0.05 * Math.sin(TAU * loop(t, 1)); c.fillStyle = 'rgba(0,0,0,0.95)'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'destination-out'; for (const d of [-1, 1]) { c.beginPath(); c.arc(W / 2 + d * r * 0.62, y, r, 0, TAU); c.fill(); } }],
    ['radar', 'Radar quét', (c, W, H, t, u) => { const r = bandW(W, H) * 0.42; c.translate(W / 2, H / 2); c.strokeStyle = 'rgba(80,255,140,0.6)'; c.lineWidth = 1.4 * u; for (const k of [1, 0.66, 0.33]) { c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.stroke(); } c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke(); const a = TAU * loop(t, 1); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(80,255,140,${(0.4 * (1 - i / 26)).toFixed(3)})`; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, a - (i + 1) * 0.045, a - i * 0.045); c.fill(); } for (let i = 0; i < 5; i++) { const b = rnd(i, 1) * TAU; const d = ((a - b) % TAU + TAU) % TAU; c.globalAlpha = Math.max(0, 1 - d / 4); glow(c, Math.cos(b) * r * (0.3 + rnd(i, 2) * 0.6), Math.sin(b) * r * (0.3 + rnd(i, 2) * 0.6), 11 * u, ['#eaffef', 'rgba(80,255,140,0.7)', 'rgba(80,255,140,0)']); } }],
    ['cracked', 'Kính nứt', (c, W, H, t, u) => { const x = W * 0.62; const y = H * 0.36; const R = Math.hypot(W, H); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1.3 * u; const n = 15; const at = (i, k) => { const a = (i / n) * TAU + (rnd(i, 1) - 0.5) * 0.3 + (rnd(i, Math.round(k * 9)) - 0.5) * 0.12; return [x + Math.cos(a) * R * k, y + Math.sin(a) * R * k]; }; c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(x, y); for (const k of [0.05, 0.11, 0.2, 0.34, 0.6, 1]) c.lineTo(...at(i, k)); } for (const k of [0.05, 0.11, 0.2, 0.34]) for (let i = 0; i < n; i++) if (rnd(i, k * 100) > 0.22) { c.moveTo(...at(i, k)); c.lineTo(...at((i + 1) % n, k)); } c.stroke(); c.globalAlpha = 0.12; c.fillStyle = '#fff'; for (let i = 0; i < n; i += 3) { c.beginPath(); c.moveTo(...at(i, 0.05)); c.lineTo(...at(i, 0.34)); c.lineTo(...at((i + 1) % n, 0.34)); c.lineTo(...at((i + 1) % n, 0.05)); c.fill(); } c.globalAlpha = 1; glow(c, x, y, 20 * u, ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']); }],
    ['matrix', 'Mưa số', (c, W, H, t, u) => { const s = 15 * u; const n = Math.ceil(W / s); mono(c, 14, u); c.textAlign = 'center'; const L = 20; const rows = Math.ceil(H / s) + L; for (let x = 0; x < n; x++) { const head = Math.floor(loop(t, 1 + (x % 2), rnd(x, 1)) * rows); for (let k = 0; k < L; k++) { const y = head - k; if (y < 0) continue; c.fillStyle = k ? `rgba(60,255,110,${(0.9 * (1 - k / L)).toFixed(3)})` : '#e8ffee'; c.fillText('0123456789AEFKX#$+'[Math.floor(rnd(x * 31 + y, 2) * 18)], (x + 0.5) * s, y * s); } } }],
    ['equal', 'Sóng nhạc đáy khung', (c, W, H, t, u) => { const n = 30; const w = W / n; for (let i = 0; i < n; i++) { const k = 0.25 + 0.75 * Math.abs(Math.sin(TAU * loop(t, 2 + (i % 5), rnd(i, 1))) * Math.cos(TAU * loop(t, 3 + (i % 3), rnd(i, 2)))); const h = H * 0.2 * k * (0.5 + 0.5 * Math.sin((i / (n - 1)) * Math.PI)); const g = c.createLinearGradient(0, H, 0, H - H * 0.2); g.addColorStop(0, '#ff2d78'); g.addColorStop(0.5, '#a855f7'); g.addColorStop(1, '#22d3ee'); c.fillStyle = g; c.beginPath(); c.roundRect(i * w + w * 0.18, H - h - 10 * u, w * 0.64, h, w * 0.3); c.fill(); } }],
    ['grid3', 'Lưới một phần ba', (c, W, H, t, u) => { c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2 * u; c.beginPath(); for (const k of [1 / 3, 2 / 3]) { c.moveTo(W * k, 0); c.lineTo(W * k, H); c.moveTo(0, H * k); c.lineTo(W, H * k); } c.stroke(); const f = Math.floor(loop(t, 1) * 4 + 1e-6); const x = W * ((f === 1 || f === 2 ? 2 : 1) / 3); const y = H * ((f > 1 ? 2 : 1) / 3); c.strokeStyle = '#ffd400'; c.lineWidth = 2.2 * u; const s = 24 * u; c.strokeRect(x - s, y - s, s * 2, s * 2); }],
    ['hud', 'Giao diện robot', (c, W, H, t, u) => { c.strokeStyle = c.fillStyle = 'rgba(90,225,255,0.85)'; c.lineWidth = 1.6 * u; const R = bandW(W, H) * 0.3; c.save(); c.translate(W / 2, H / 2); for (const [k, a, d, s] of [[1, 1, [20, 10], 1], [0.86, 5, [90, 40], -1], [0.7, 1.4, [4, 8], 1]]) { c.save(); c.rotate(s * TAU * loop(t, 1)); c.setLineDash(d.map((v) => (v * R * k * TAU) / 360 / 1)); c.lineWidth = a * u; c.beginPath(); c.arc(0, 0, R * k, 0, TAU); c.stroke(); c.restore(); } c.restore(); mono(c, 11, u, 600); for (let i = 0; i < 7; i++) c.fillText(`${['SYS', 'PWR', 'NAV', 'TGT', 'TMP', 'SIG', 'MEM'][i]} ${String(Math.floor(rnd(i, Math.floor(loop(t, 1) * 8)) * 999)).padStart(3, '0')}`, 16 * u, (30 + i * 16) * u); for (let i = 0; i < 9; i++) c.fillRect(W - 60 * u, (22 + i * 9) * u, (10 + 36 * Math.abs(Math.sin(TAU * loop(t, 1 + (i % 3), rnd(i, 4))))) * u, 5 * u); }],
    ['halftone', 'Chấm in truyện', (c, W, H, t, u) => { const s = 9 * u; c.fillStyle = 'rgba(20,16,40,0.5)'; const nx = Math.ceil(W / s) + 1; const ny = Math.ceil(H / s) + 1; c.beginPath(); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const px0 = (x + (y % 2) / 2) * s; const d = Math.hypot(px0 / W - 0.5, (y * s) / H - 0.5) / 0.7; const r = s * 0.62 * smooth(0.35, 1.05, d + 0.06 * Math.sin(TAU * loop(t, 1))); if (r > 0.2) { c.moveTo(px0 + r, y * s); c.arc(px0, y * s, r, 0, TAU); } } c.fill(); }]
  ]);

  const lines = (n, seed) => Array.from({ length: n }, (_, i) => rnd(i, seed));
  ov('Thời tiết và tốc độ', [
    ['storm', 'Mưa xối xả', (c, W, H, t, u) => { c.fillStyle = 'rgba(20,28,45,0.3)'; c.fillRect(0, 0, W, H); c.lineCap = 'round'; for (let i = 0; i < 190; i++) { const q = loop(t, 7 + (i % 4), rnd(i, 1)); const l = (26 + rnd(i, 3) * 26) * u; const x = (rnd(i, 2) * 1.5 - 0.1 - q * 0.35) * W; const y = (-0.1 + q * 1.2) * H; c.strokeStyle = `rgba(215,232,255,${(0.22 + rnd(i, 4) * 0.4).toFixed(2)})`; c.lineWidth = (0.8 + rnd(i, 5) * 1.3) * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.42, y + l); c.stroke(); } }],
    ['blizzard', 'Bão tuyết', (c, W, H, t, u) => { c.fillStyle = 'rgba(225,235,248,0.2)'; c.fillRect(0, 0, W, H); for (let i = 0; i < 170; i++) { const q = loop(t, 3 + (i % 3), rnd(i, 1)); const x = (1.1 - q * 1.25) * W; const y = (rnd(i, 2) * 1.2 - 0.15 + q * 0.22) * H; const r = (1.4 + rnd(i, 3) * 3.6) * u; c.fillStyle = `rgba(255,255,255,${(0.5 + 0.5 * rnd(i, 4)).toFixed(2)})`; c.beginPath(); c.ellipse(x, y, r * 2.4, r, -0.25, 0, TAU); c.fill(); } }],
    ['sandwind', 'Gió cuốn cát', (c, W, H, t, u) => { c.fillStyle = 'rgba(196,140,70,0.24)'; c.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { const q = loop(t, 2 + (i % 3), rnd(i, 1)); const x = (-0.3 + q * 1.6) * W; const y = (rnd(i, 2) + 0.03 * Math.sin(q * 9 + i)) * H; const l = (30 + rnd(i, 3) * 90) * u; const g = c.createLinearGradient(x, 0, x + l, 0); g.addColorStop(0, 'rgba(240,205,140,0)'); g.addColorStop(1, `rgba(240,205,140,${(0.2 + 0.4 * rnd(i, 4)).toFixed(2)})`); c.fillStyle = g; c.fillRect(x, y, l, (1 + rnd(i, 5) * 2) * u); } }],
    ['cloudpass', 'Mây trôi ngang', (c, W, H, t, u) => { for (let i = 0; i < 8; i++) { const q = loop(t, 1, rnd(i, 1)); const x = (-0.4 + q * 1.8) * W; const y = (0.04 + rnd(i, 2) * 0.4) * H; const s = (34 + rnd(i, 3) * 40) * u; c.save(); c.translate(x, y); c.globalAlpha = 0.6 + 0.35 * rnd(i, 4); c.fillStyle = '#ffffff'; c.shadowColor = 'rgba(255,255,255,0.8)'; c.shadowBlur = 14 * u; c.scale(1.5, 1); Shapes.fill(c, 'cloud', s); c.restore(); } }],
    ['smoke', 'Khói bốc lên', (c, W, H, t, u) => { for (let i = 0; i < 30; i++) { const q = loop(t, 1, rnd(i, 1)); const x = (0.1 + rnd(i, 2) * 0.8 + 0.07 * Math.sin(q * 5 + i)) * W; const y = (1.08 - q * 0.8) * H; c.globalAlpha = Math.sin(Math.PI * q) * 0.42; const v = 150 + Math.floor(rnd(i, 5) * 80); glow(c, x, y, (50 + 90 * q + 30 * rnd(i, 3)) * u, [`rgba(${v},${v},${v + 6},0.8)`, `rgba(${v},${v},${v + 6},0.4)`, `rgba(${v},${v},${v},0)`]); } }],
    ['focuslines', 'Nét hút tập trung', (c, W, H, t) => { const f = Math.floor(loop(t, 1) * 32 + 1e-6); const R = Math.hypot(W, H) * 0.6; c.translate(W / 2, H / 2); c.fillStyle = 'rgba(10,10,12,0.9)'; for (let i = 0; i < 80; i++) { const a = ((i + rnd(i, f % 4)) / 80) * TAU; const w = 0.006 + 0.02 * rnd(i, f % 4 + 5); const r = R * (0.34 + 0.34 * rnd(i, f % 4 + 9)); c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a - w) * R, Math.sin(a - w) * R); c.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R); c.fill(); } }],
    ['speedlines', 'Vệt lao ngang', (c, W, H, t, u) => { for (let i = 0; i < 46; i++) { const q = loop(t, 4 + (i % 4), rnd(i, 1)); const l = (0.25 + 0.5 * rnd(i, 2)) * W; const x = (1.1 - q * 2) * W; const y = Math.round(rnd(i, 3) * 60) / 60 * H; const g = c.createLinearGradient(x, 0, x + l, 0); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, y, l, (1 + 3 * rnd(i, 4)) * u); } }],
    ['shock', 'Sóng xung kích', (c, W, H, t, u) => { c.translate(W / 2, H / 2); for (let i = 0; i < 4; i++) { const q = loop(t, 1, i / 4); c.globalAlpha = Math.pow(1 - q, 1.5); c.strokeStyle = '#ffffff'; c.lineWidth = (2 + 16 * (1 - q)) * u; c.beginPath(); c.arc(0, 0, Math.hypot(W, H) * 0.55 * Math.pow(q, 0.7), 0, TAU); c.stroke(); } }],
    ['hyperspace', 'Bay vào vũ trụ', (c, W, H, t, u) => { c.translate(W / 2, H / 2); const R = Math.hypot(W, H) * 0.6; c.lineCap = 'round'; for (const [i, k] of lines(120, 1).entries()) { const a = k * TAU; const q = loop(t, 2 + (i % 3), rnd(i, 2)); const r0 = R * Math.pow(q, 2.2); const r1 = r0 + R * 0.16 * q; c.strokeStyle = `rgba(${i % 3 ? '255,255,255' : '150,200,255'},${Math.min(1, q * 2.4).toFixed(3)})`; c.lineWidth = (0.6 + 2.4 * q) * u; c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.stroke(); } }]
  ]);

  X.add({ effects: E, overlays: O, px, defs });
  return X;
});
