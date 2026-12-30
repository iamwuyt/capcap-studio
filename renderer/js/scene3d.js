/* FrameLab Studio - Cảnh 3D dựng bằng three.js, nền trong suốt, vẽ theo đúng giây nên xem trước và xuất giống nhau */
(function (root) {
  const LIST = [
    ['chu', 'Chữ 3D'], ['the', 'Thẻ ảnh nổi'], ['dt', 'Điện thoại'], ['hop', 'Khối hộp ảnh'], ['cau', 'Quả cầu điểm'],
    ['song', 'Sóng lưới'], ['sao', 'Bay qua sao'], ['uon', 'Khối uốn'], ['cot', 'Cột số liệu'], ['glb', 'Mô hình .glb']
  ];
  const NEED = { chu: ['text', 'font'], the: ['img'], dt: ['img'], hop: ['img'], cot: ['nums'], glb: ['glb'] };
  let lib = null;
  function load() {
    if (!lib) {
      lib = new Promise((resolve, reject) => {
        if (root.THREE) return resolve(root.THREE);
        const s = document.createElement('script');
        s.src = 'vendor/three.js';
        s.onload = () => resolve(root.THREE);
        s.onerror = () => { lib = null; reject(new Error('Không mở được phần 3D')); };
        document.head.append(s);
      });
    }
    return lib;
  }
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (v) => 1 - (1 - clamp(v)) ** 3;
  const back = (v) => { const x = clamp(v) - 1; return 1 + 2.2 * x ** 3 + 1.2 * x ** 2; };
  const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const fontCache = new Map();
  async function fontOf(T, url) {
    if (!fontCache.has(url)) fontCache.set(url, fetch(url).then((r) => r.arrayBuffer()).then((b) => new T.Font(new T.TTFLoader().parse(b))));
    return fontCache.get(url).catch((err) => { fontCache.delete(url); throw new Error(`Không đọc được phông: ${err.message}`); });
  }

  // o: { kind, text, fontUrl, c1, c2, mat, images:[canvas], nums, glb:ArrayBuffer, secs, move }
  async function make(o, W, H) {
    const T = await load();
    let renderer;
    try { renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (_) { throw new Error('Máy không chạy được đồ họa 3D (WebGL)'); }
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = false;
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(35, W / H, 0.1, 200);
    const tall = H > W;
    const pmrem = new T.PMREMGenerator(renderer);
    const room = new T.RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = o.mat === 'kim' || o.mat === 'kinh' ? 1.1 : 0.55;
    const c1 = new T.Color(o.c1 || '#ffffff');
    const c2 = new T.Color(o.c2 || '#22d3ee');
    const key = new T.DirectionalLight(0xffffff, 1.7); key.position.set(4, 6, 5); scene.add(key);
    const rim = new T.DirectionalLight(c2, 1.6); rim.position.set(-5, 2, -4); scene.add(rim);
    const mat = (color, more = {}) => ({
      nhua: () => new T.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.2, ...more }),
      kim: () => new T.MeshStandardMaterial({ color, roughness: 0.18, metalness: 1, ...more }),
      kinh: () => new T.MeshPhysicalMaterial({ color, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.55, clearcoat: 1, iridescence: 0.8, ...more }),
      sang: () => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, roughness: 0.5, ...more })
    }[o.mat] || (() => new T.MeshStandardMaterial({ color, roughness: 0.4, ...more })))();
    const texOf = (cv) => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
    const D = Math.max(0.5, Number(o.secs) || 4);
    const turn = (t) => (o.move === 'vong' ? (t / D) * Math.PI * 2 : o.move === 'yen' ? 0 : Math.sin((t / D) * Math.PI * 2) * 0.45);
    const box = new T.Group();
    scene.add(box);
    // Lùi máy quay vừa đủ để vật rộng w cao h nằm gọn trong khung
    const fit = (w, h, k = 1.18) => { const f = Math.tan((cam.fov * Math.PI) / 360); cam.position.set(0, 0, Math.max((h * k) / 2 / f, (w * k) / 2 / f / cam.aspect)); cam.lookAt(0, 0, 0); };
    const imgs = (o.images || []).filter(Boolean);
    if ((NEED[o.kind] || []).includes('img') && !imgs.length) throw new Error('Chọn một ảnh hoặc video trên timeline');
    let step = () => {};

    if (o.kind === 'chu') {
      const text = String(o.text || '').normalize('NFC').trim();
      if (!text) throw new Error('Nhập chữ cần dựng');
      const font = await fontOf(T, o.fontUrl);
      const lines = text.split('\n').slice(0, 5);
      const letters = [];
      let wide = 0;
      const [front, side] = [mat(c1), mat(c2)];
      lines.forEach((line, li) => {
        const row = new T.Group();
        let x = 0;
        for (const ch of [...line]) {
          if (ch === ' ') { x += 0.32; continue; }
          const g = new T.TextGeometry(ch, { font, size: 1, depth: 0.32, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.022, bevelSegments: 3 });
          g.computeBoundingBox();
          const b = g.boundingBox;
          const w = Number.isFinite(b.max.x) ? b.max.x - Math.min(0, b.min.x) : 0.5;
          g.translate(-w / 2, 0, -0.16);
          const m = new T.Mesh(g, [front, side]);
          m.position.x = x + w / 2;
          x += w + 0.075;
          row.add(m);
          letters.push(m);
        }
        row.children.forEach((m) => { m.position.x -= x / 2; });
        row.position.y = ((lines.length - 1) / 2 - li) * 1.5 - 0.36;
        wide = Math.max(wide, x);
        box.add(row);
      });
      fit(wide, lines.length * 1.5, 1.25);
      step = (t) => {
        letters.forEach((m, i) => {
          const p = (t - i * 0.05) / 0.6;
          m.scale.setScalar(Math.max(0.0001, back(p)));
          m.rotation.y = (1 - ease(p)) * -2.4;
          m.position.z = (1 - ease(p)) * -2;
        });
        box.rotation.set(Math.sin((t / D) * Math.PI * 2) * 0.08, turn(t), 0);
      };
    } else if (o.kind === 'the') {
      const n = Math.min(5, imgs.length);
      imgs.slice(0, 5).forEach((cv, i) => {
        const r = cv.width / cv.height;
        const [w, h] = r > 1 ? [2.4, 2.4 / r] : [2.4 * r, 2.4];
        const card = new T.Group();
        const body = new T.Mesh(new T.RoundedBoxGeometry(w + 0.1, h + 0.1, 0.07, 4, 0.035), mat(c1));
        const pic = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texOf(cv), toneMapped: false }));
        pic.position.z = 0.0361;
        card.add(body, pic);
        card.userData = { x: (i - (n - 1) / 2) * (tall ? 0.35 : 1.5), y: tall ? ((n - 1) / 2 - i) * 1.35 : 0, z: -Math.abs(i - (n - 1) / 2) * 0.5, i };
        box.add(card);
      });
      fit(tall ? 2.9 : 2.6 + (n - 1) * 1.5, tall ? 2.7 + (n - 1) * 1.35 : 2.7, 1.2);
      step = (t) => box.children.forEach((c) => {
        const { x, y, z, i } = c.userData;
        const p = ease((t - i * 0.14) / 0.9);
        c.position.set(x, y + (1 - p) * -3 + Math.sin(t * 1.3 + i * 1.7) * 0.06, z);
        c.rotation.set(0.05 + Math.sin(t + i) * 0.04 + (1 - p) * 0.9, turn(t) * 0.8 + (n > 1 ? (i - (n - 1) / 2) * -0.16 : 0) + (1 - p) * 0.8, Math.sin(t * 0.8 + i * 2) * 0.025);
      });
    } else if (o.kind === 'dt') {
      const cv = imgs[0];
      const [w, h] = [1.5, 3.1];
      box.add(new T.Mesh(new T.RoundedBoxGeometry(w, h, 0.17, 8, 0.08), mat(c1)));
      const scr = document.createElement('canvas');
      scr.width = 700; scr.height = 1480;
      const x = scr.getContext('2d');
      x.beginPath(); x.roundRect(0, 0, 700, 1480, 84); x.clip();
      x.fillStyle = '#000'; x.fillRect(0, 0, 700, 1480);
      const k = Math.max(700 / cv.width, 1480 / cv.height);
      x.drawImage(cv, 350 - (cv.width * k) / 2, 740 - (cv.height * k) / 2, cv.width * k, cv.height * k);
      x.fillStyle = '#000'; x.beginPath(); x.roundRect(260, 26, 180, 46, 23); x.fill();
      const glass = new T.Mesh(new T.PlaneGeometry(w - 0.1, h - 0.1), new T.MeshBasicMaterial({ map: texOf(scr), transparent: true, toneMapped: false }));
      glass.position.z = 0.0861;
      box.add(glass);
      const cams = new T.Group();
      [[-0.42, 1.2], [-0.42, 0.8], [-0.05, 1]].forEach(([a, b]) => { const m = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.08, 40), new T.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.1, metalness: 0.6 })); m.rotation.x = Math.PI / 2; m.position.set(-a, b, -0.1); cams.add(m); });
      box.add(cams);
      fit(w + 0.7, h, 1.25);
      step = (t) => { const p = ease(t / 1.2); box.position.y = (1 - p) * -4 + Math.sin(t * 1.4) * 0.05; box.rotation.set(0.06 + (1 - p) * 0.5, -0.35 * Math.cos((t / D) * Math.PI * 2) + (1 - p) * -Math.PI * 1.6 + (o.move === 'vong' ? (t / D) * Math.PI * 2 : 0), 0.03); };
    } else if (o.kind === 'hop') {
      const mats = Array.from({ length: 6 }, (_, i) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 900;
        const x = cv.getContext('2d');
        x.fillStyle = o.c1 || '#fff'; x.fillRect(0, 0, 900, 900);
        const im = imgs[i % imgs.length];
        const s = Math.min(im.width, im.height);
        x.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 26, 26, 848, 848);
        return new T.MeshBasicMaterial({ map: texOf(cv), toneMapped: false });
      });
      box.add(new T.Mesh(new T.BoxGeometry(2, 2, 2), mats));
      fit(3.3, 3.3, 1.12);
      step = (t) => { const p = back(t / 0.9); box.scale.setScalar(Math.max(0.0001, p)); box.rotation.set(0.42 + Math.sin((t / D) * Math.PI * 2) * 0.12, (t / D) * Math.PI * 2 + (1 - ease(t / 0.9)) * -2, 0); };
    } else if (o.kind === 'cau') {
      const N = 1600;
      const mesh = new T.InstancedMesh(new T.SphereGeometry(0.022, 8, 6), new T.MeshBasicMaterial({ toneMapped: false }), N);
      const m4 = new T.Matrix4();
      const pts = Array.from({ length: N }, (_, i) => { const y = 1 - (2 * i + 1) / N; const r = Math.sqrt(1 - y * y); const a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
      const col = new T.Color();
      pts.forEach((p, i) => mesh.setColorAt(i, col.copy(c1).lerp(c2, (p[1] + 1) / 2)));
      box.add(mesh);
      const ring = new T.Mesh(new T.TorusGeometry(2.05, 0.012, 8, 160), new T.MeshBasicMaterial({ color: c2, toneMapped: false }));
      ring.rotation.x = 1.25;
      scene.add(ring);
      fit(4.3, 4.3, 1.06);
      step = (t) => {
        const p = ease(t / 1.1);
        pts.forEach(([x, y, z], i) => { const r = 1.55 * (1 + 0.07 * Math.sin(t * 2 + y * 6 + x * 3)) * (0.2 + 0.8 * p); m4.makeTranslation(x * r, y * r, z * r); m4.scale(new T.Vector3(1, 1, 1).multiplyScalar(0.5 + 0.9 * p)); mesh.setMatrixAt(i, m4); });
        mesh.instanceMatrix.needsUpdate = true;
        box.rotation.set(0.25, (t / D) * Math.PI * 2, 0);
        ring.rotation.z = t * 0.6; ring.scale.setScalar(Math.max(0.0001, p));
      };
    } else if (o.kind === 'song') {
      const [nx, nz] = [60, 60];
      const mesh = new T.InstancedMesh(new T.SphereGeometry(0.05, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), nx * nz);
      const m4 = new T.Matrix4();
      const col = new T.Color();
      box.add(mesh);
      const step0 = tall ? 0.16 : 0.24;
      cam.position.set(0, 2.6, 6.4); cam.lookAt(0, tall ? 0.9 : 0.3, 0);
      step = (t) => {
        const w = (t / D) * Math.PI * 2;
        const up = ease(t / 0.8);
        for (let i = 0, k = 0; i < nx; i++) for (let j = 0; j < nz; j++, k++) {
          const [x, z] = [(i - nx / 2) * step0, (j - nz / 2) * 0.2 - 1.6];
          const h = (Math.sin(x * 1.1 + w * 2) * 0.24 + Math.cos(z * 1.3 - w) * 0.26 + Math.sin((x + z) * 0.7 + w) * 0.2) * up;
          const q = clamp((h + 0.6) / 1.2);
          m4.makeScale(0.45 + q, 0.45 + q, 0.45 + q); m4.setPosition(x, h, z);
          mesh.setMatrixAt(k, m4);
          mesh.setColorAt(k, col.copy(c1).lerp(c2, q));
        }
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
        box.rotation.y = Math.sin(w) * 0.1;
      };
    } else if (o.kind === 'sao') {
      const N = 900;
      const r = rnd(7);
      const pos = Array.from({ length: N }, () => { const a = r() * 6.283; const d = 0.5 + r() * 7; return [Math.cos(a) * d, Math.sin(a) * d, r() * 40]; });
      const mesh = new T.InstancedMesh(new T.BoxGeometry(0.018, 0.018, 0.7), new T.MeshBasicMaterial({ toneMapped: false }), N);
      const m4 = new T.Matrix4();
      const col = new T.Color();
      pos.forEach((_, i) => mesh.setColorAt(i, col.copy(i % 3 ? c1 : c2)));
      scene.add(mesh);
      cam.fov = 70; cam.updateProjectionMatrix(); cam.position.set(0, 0, 0); cam.lookAt(0, 0, -1);
      // Đi hết đúng một vòng 40 đơn vị để nối đầu cuối liền mạch
      const laps = Math.max(1, Math.round(D / 2.5));
      step = (t) => { pos.forEach(([x, y, z], i) => { const d = (((z - (t / D) * 40 * laps) % 40) + 40) % 40; m4.makeScale(1, 1, 1 + laps * 0.5); m4.setPosition(x, y, -d); mesh.setMatrixAt(i, m4); }); mesh.instanceMatrix.needsUpdate = true; mesh.rotation.z = (t / D) * 0.35; };
    } else if (o.kind === 'uon') {
      const knot = new T.Mesh(new T.TorusKnotGeometry(1, 0.34, 260, 36, 2, 3), mat(c1));
      box.add(knot);
      const r = rnd(3);
      const orbs = Array.from({ length: 9 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(0.07 + r() * 0.12, 32, 20), mat(i % 2 ? c2 : c1)); m.userData = { a: r() * 6.28, d: 1.8 + r() * 0.5, y: (r() - 0.5) * 2.2, v: 1 + Math.floor(r() * 2) }; scene.add(m); return m; });
      fit(4.6, 4.2, 1.02);
      step = (t) => { const w = (t / D) * Math.PI * 2; knot.rotation.set(w, w * 0 + Math.sin(w) * 0.6, 0); knot.scale.setScalar(Math.max(0.0001, back(t / 0.8))); orbs.forEach((m) => { const u = m.userData; const a = u.a + w * u.v; m.position.set(Math.cos(a) * u.d, u.y + Math.sin(a * 2) * 0.15, Math.sin(a) * u.d); m.scale.setScalar(ease(t / 1)); }); };
    } else if (o.kind === 'cot') {
      const rows = String(o.nums || '').split(/[\n;]+/).map((l) => { const m = /^(.*?)[\s:=]*(-?[\d.,]+)\s*(%?)\s*$/.exec(l.trim()); return m ? { name: m[1].trim(), v: Math.max(0, Number(m[2].replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'))), raw: m[2] + m[3] } : null; }).filter((x) => x && Number.isFinite(x.v)).slice(0, 8);
      if (rows.length < 2) throw new Error('Nhập ít nhất hai dòng, ví dụ: Tháng 1 120');
      const max = Math.max(...rows.map((x) => x.v)) || 1;
      const gap = 1.15;
      const label = (txt, size, color) => {
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
        const x = cv.getContext('2d');
        x.font = `700 ${size}px '${o.face || 'sans-serif'}', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = 'rgba(0,0,0,.55)'; x.strokeText(txt, 256, 80, 500); x.fillStyle = color; x.fillText(txt, 256, 80, 500);
        const s = new T.Sprite(new T.SpriteMaterial({ map: texOf(cv), transparent: true, depthTest: false, toneMapped: false }));
        s.scale.set(1.5, 0.47, 1); return s;
      };
      const bars = rows.map((row, i) => {
        const big = row.v === max;
        const m = new T.Mesh(new T.RoundedBoxGeometry(0.72, 1, 0.72, 3, 0.06), mat(big ? c2 : c1));
        const [a, b] = [label(row.raw, 84, '#fff'), label(row.name, 64, '#fff')];
        const x = (i - (rows.length - 1) / 2) * gap;
        m.position.x = a.position.x = b.position.x = x; b.position.set(x, -0.28, 0.6);
        box.add(m, a, b);
        return { m, a, h: 0.12 + (row.v / max) * 2.9 };
      });
      box.position.y = -1.3;
      const f = Math.tan((cam.fov * Math.PI) / 360);
      const z = Math.max(5 / 2 / f, ((rows.length * gap + 0.9) / 2 / f) / cam.aspect) * 1.12;
      cam.position.set(0, 1.5, z); cam.lookAt(0, 0.1, 0);
      step = (t) => { bars.forEach(({ m, a, h }, i) => { const p = Math.max(0.001, back((t - 0.1 - i * 0.12) / 0.8)); m.scale.y = h * p; m.position.y = (h * p) / 2; a.position.y = h * p + 0.3; a.material.opacity = clamp((t - 0.3 - i * 0.12) / 0.4); }); box.rotation.y = -0.3 + turn(t) * 0.5; };
    } else if (o.kind === 'glb') {
      if (!o.glb) throw new Error('Chọn tệp .glb');
      const model = await new Promise((resolve, reject) => new T.GLTFLoader().parse(o.glb.slice(0), '', resolve, () => reject(new Error('Không đọc được mô hình, cần tệp .glb đầy đủ'))));
      const obj = model.scene;
      const bb = new T.Box3().setFromObject(obj);
      const size = bb.getSize(new T.Vector3());
      const mid = bb.getCenter(new T.Vector3());
      const k = 2.4 / Math.max(size.x, size.y, size.z, 1e-6);
      obj.position.copy(mid.multiplyScalar(-1));
      const holder = new T.Group();
      holder.scale.setScalar(k); holder.add(obj); box.add(holder);
      const wide = Math.hypot(size.x, size.z) * k;
      fit(wide, size.y * k, 1.25);
      const mixer = model.animations.length ? new T.AnimationMixer(obj) : null;
      if (mixer) mixer.clipAction(model.animations[0]).play();
      step = (t) => { if (mixer) mixer.setTime(t); box.rotation.set(0.12, turn(t), 0); };
    } else throw new Error('Không có cảnh này');

    return {
      canvas: renderer.domElement,
      frame(t) { step(t); renderer.render(scene, cam); if (renderer.getContext().isContextLost()) throw new Error('Card đồ họa bị ngắt, thử lại'); },
      dispose() {
        scene.traverse((m) => { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach((x) => { if (x.map) x.map.dispose(); x.dispose(); }); });
        env.dispose(); pmrem.dispose(); room.dispose && room.dispose(); renderer.dispose(); renderer.forceContextLoss();
      }
    };
  }
  root.FrameLabScene3D = { LIST, NEED, make, load };
})(self);
