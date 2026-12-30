/* FrameLab Studio - Vẽ chuyển tiếp GL Transitions bằng WebGL, dùng chung cho khung xem trước và lúc xuất */
(function (root) {
  const Shaders = root.FrameLabGlShaders;
  const VERT = 'attribute vec2 _p;varying vec2 _uv;void main(){gl_Position=vec4(_p,0.,1.);_uv=(_p+1.)*.5;}';
  const frag = (src) => `precision highp float;varying vec2 _uv;uniform sampler2D from,to;uniform float progress,ratio;vec4 getFromColor(vec2 uv){return texture2D(from,uv);}vec4 getToColor(vec2 uv){return texture2D(to,uv);}\n${src}\nvoid main(){vec4 c=transition(_uv);gl_FragColor=vec4(c.rgb,1.);}`;
  let env = null;
  let dead = false;

  function open() {
    if (env && !env.gl.isContextLost()) return env;
    env = null;
    if (dead) return null;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) { dead = true; return null; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const tex = [0, 1].map((unit) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    });
    env = { canvas, gl, tex, programs: new Map() };
    return env;
  }

  function program(e, name) {
    if (e.programs.has(name)) return e.programs.get(name);
    const { gl } = e;
    let out = null;
    const src = Shaders[name];
    if (src) {
      const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
      const p = gl.createProgram();
      const parts = [make(gl.VERTEX_SHADER, VERT), make(gl.FRAGMENT_SHADER, frag(src))];
      parts.forEach((s) => gl.attachShader(p, s));
      gl.bindAttribLocation(p, 0, '_p');
      gl.linkProgram(p);
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.useProgram(p);
        gl.uniform1i(gl.getUniformLocation(p, 'from'), 0);
        gl.uniform1i(gl.getUniformLocation(p, 'to'), 1);
        out = { p, progress: gl.getUniformLocation(p, 'progress'), ratio: gl.getUniformLocation(p, 'ratio') };
      } else console.warn('GL', name, gl.getShaderInfoLog(parts[1]) || gl.getProgramInfoLog(p));
      parts.forEach((s) => gl.deleteShader(s));
    }
    // Chỉ giữ vài chục chương trình để không đầy bộ nhớ card
    if (e.programs.size > 40) { const [k, v] = e.programs.entries().next().value; if (v) gl.deleteProgram(v.p); e.programs.delete(k); }
    e.programs.set(name, out);
    return out;
  }

  // A, B: canvas hoặc { w, h, data } RGBA từ trên xuống
  function put(gl, unit, img) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (img.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, img.w, img.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, img.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  }
  // Trả về canvas đã vẽ, hoặc null khi máy không chạy được WebGL hay mẫu lỗi
  function draw(name, A, B, W, H, p) {
    const e = open();
    const pr = e && program(e, name);
    if (!pr) return null;
    const { gl, canvas } = e;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.useProgram(pr.p);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (A) put(gl, 0, A);
    if (B) put(gl, 1, B);
    gl.uniform1f(pr.progress, Math.max(0, Math.min(1, p)));
    gl.uniform1f(pr.ratio, W / H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return gl.isContextLost() ? null : canvas;
  }
  // Đọc khung vừa vẽ thành RGBA từ trên xuống
  function read(W, H) {
    const { gl } = env;
    const raw = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const out = new Uint8Array(raw.length);
    const row = W * 4;
    for (let y = 0; y < H; y++) out.set(raw.subarray((H - 1 - y) * row, (H - y) * row), y * row);
    return out;
  }
  root.FrameLabGl = { draw, read, ready: () => Boolean(open()), names: () => Object.keys(Shaders) };
  if (root.FrameLabFxPack) root.FrameLabFxPack.useGl(draw);
})(self);
