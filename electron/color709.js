// Màu đúng như xem trước: khung xem trước và mọi trình phát đọc video HD theo chuẩn BT.709,
// còn FFmpeg tự đổi RGB sang YUV theo BT.601 nếu không dặn. Tệp này dặn FFmpeg ở mọi chỗ đổi màu.
// Mọi khung YUV trong đồ thị được dán nhãn BT.709, khung RGB dán nhãn gbr, vì bộ đổi màu đọc nhãn để chọn bảng.
// Đã đối chiếu từng điểm ảnh giữa FFmpeg 6.1.1 (bản Windows) và 7.0.2
const BOTH = 'in_color_matrix=auto:out_color_matrix=bt709';
const HEAD = `sws_flags=bicubic+accurate_rnd:${BOTH};`; // áp cho các bộ đổi màu FFmpeg tự chèn
const HD = 'setparams=colorspace=bt709';
const RGB = 'setparams=colorspace=gbr';
const famOf = (fmt) => (/^(gbr|rgb|bgr|argb|abgr)/.test(fmt) ? 'rgb' : /^yuv/.test(fmt) ? 'yuv' : '');
const TAG = { rgb: `,${RGB}`, yuv: `,${HD}` };
const MARK = 'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709';
const TAGS = ['-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const gray = (v) => /^(black|white|gray|grey|none|transparent)\b/i.test(v) || /^(0x|#)?([0-9a-f]{2})\2\2/i.test(v);

// Đi qua từng bộ lọc trong chuỗi, tôn trọng dấu nháy và dấu gạch chéo ngược; nhớ mỗi nhãn đang là RGB hay YUV
function graph(g) {
  if (!g || g.startsWith('sws_flags=')) return g;
  let out = '';
  let i = 0;
  const n = g.length;
  const fam = new Map();
  let now = 'yuv';
  let fresh = true; // đang ở đầu chuỗi: nhãn gặp lúc này là đầu vào
  while (i < n) {
    const c = g[i];
    if (c === '[') {
      const j = g.indexOf(']', i);
      const label = g.slice(i + 1, j);
      if (fresh) { if (fresh === true) now = fam.get(label) || 'yuv'; fresh = 1; } else fam.set(label, now);
      out += g.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (c === ';') { fresh = true; now = 'yuv'; out += c; i++; continue; }
    if (c === ',' || /\s/.test(c)) { out += c; i++; continue; }
    fresh = false;
    // Một bộ lọc: tên, rồi tham số tới dấu , ; [ ngoài dấu nháy
    let j = i;
    let q = false;
    for (; j < n; j++) {
      const x = g[j];
      if (q) { if (x === "'") q = false; continue; }
      if (x === '\\') { j++; continue; }
      if (x === "'") { q = true; continue; }
      if (x === ',' || x === ';' || x === '[') break;
    }
    const one = g.slice(i, j);
    const name = (/^[a-z0-9_]+/i.exec(one) || [''])[0];
    const args = one.slice(name.length).replace(/^(@\w+)?=?/, '');
    if (name === 'scale' && !/color_matrix/.test(args)) {
      // RGB thu phóng xong phải còn là RGB: để bộ thu phóng tự đổi sang YUV thì nó dùng BT.601
      out += now === 'rgb' ? `${one},format=gbrp|gbrap|rgb24|rgba|bgra|argb,${RGB}` : `scale=${args ? `${args}:` : ''}${BOTH}`;
    } else if (name === 'color') {
      // Nguồn một màu tự tô theo BT.601: cho nó tô bằng RGB rồi đổi sau
      const col = /(?:^|:)c(?:olor)?=([^:]+)/.exec(args);
      const tint = col && !gray(col[1]);
      if (tint) now = 'rgb';
      out += tint ? `${one},format=rgba,${RGB}` : one;
    } else if (name === 'pad') {
      const col = /(?:^|:)color=([^:]+)/.exec(args);
      const tint = col && !gray(col[1]) && now !== 'rgb';
      if (tint) now = 'rgb';
      out += tint ? `format=rgba,${RGB},${one}` : one;
    } else if (name === 'format') {
      const f = famOf(args.replace(/^pix_fmts=/, ''));
      now = f || 'yuv';
      out += one + (TAG[f] || '');
    } else if (name === 'overlay') {
      const f = /(?:^|:)format=(\w+)/.exec(args);
      now = f ? famOf(f[1]) || now : 'yuv';
      out += one + (f && !famOf(f[1]) ? '' : TAG[now]);
    } else {
      if (name === 'alphaextract') now = 'yuv';
      out += one;
    }
    i = j;
  }
  return HEAD + out;
}

// Cách trình duyệt đoán màu của tệp không ghi đủ nhãn: cao từ 720 điểm ảnh là BT.709 (đã đo từng cỡ)
// Ảnh luôn theo BT.601 như trình duyệt đọc.
function kindOf(s, image = false) {
  if (!s) return image ? '601' : '709';
  const full = /^yuvj/.test(s.pix_fmt || '');
  const has = (v) => v && !/unknown|unspecified|reserved/.test(v);
  if (/^(gbr|rgb|bgr|argb|abgr|pal8|gray|ya)/.test(s.pix_fmt || '')) return 'rgb';
  if (image && !/av1|hevc/.test(s.codec_name || '')) return full ? 'j601' : '601';
  if (s.color_transfer === 'smpte2084') return 'pq';
  if (s.color_transfer === 'arib-std-b67') return 'hlg';
  if (has(s.color_space) && has(s.color_primaries) && has(s.color_transfer)) return /bt2020/.test(s.color_space) ? '2020' : (s.color_space === 'bt709' ? '709' : (/smpte170m|bt470bg|fcc|smpte240m/.test(s.color_space) ? (full ? 'j601' : '601') : '709'));
  if (full) return 'j601'; // dải màu đủ mà không có nhãn thì trình duyệt coi như ảnh JPG
  if (image) return '601';
  // VP9, AV1 ghi bảng màu ngay trong hình nên trình duyệt đọc được dù thiếu nhãn còn lại
  if (/vp9|av1/.test(s.codec_name || '') && has(s.color_space)) return /bt2020/.test(s.color_space) ? '2020' : s.color_space === 'bt709' ? '709' : '601';
  return Number(s.height) >= 720 ? '709' : '601';
}
const isImage = (file) => /\.(jpe?g|png|webp|gif|bmp|tiff?|avif|heic)$/i.test(String(file));
// Bộ lọc đưa nguồn về BT.709 trước khi dựng. HDR của điện thoại: trắng chuẩn 203 nit thành gần trắng, phần chói hơn nén dần
function fix(kind) {
  if (kind === 'rgb') return `scale=out_color_matrix=bt709:out_range=tv,format=yuv444p|yuva444p,${HD}`;
  if (kind === '601') return `scale=in_color_matrix=bt601:out_color_matrix=bt709,${HD}`;
  // Bộ đổi màu của FFmpeg bỏ qua bảng màu nếu vào ra cùng kiểu, nên ép ra kiểu khác
  if (kind === 'j601') return 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv444p,setparams=colorspace=bt709';
  if (kind === '2020') return `scale=in_color_matrix=bt2020:out_color_matrix=bt709,${HD}`;
  if (kind === 'pq' || kind === 'hlg') return `zscale=tin=${kind === 'pq' ? 'smpte2084' : 'arib-std-b67'}:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:param=0.8:peak=5:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p`;
  return HD;
}
// Đổi nguồn về BT.709 (nếu cần) rồi mới chạy chuỗi lọc, kết quả ghi rõ nhãn
const line = (kind, vf) => graph([fix(kind), vf].filter(Boolean).join(','));
// Chuỗi -vf cho nguồn RGB (khung vẽ sẵn, ảnh PNG) thành YUV đúng màu
const FROM_RGB = 'scale=out_color_matrix=bt709:out_range=tv';

module.exports = { graph, line, kindOf, isImage, fix, MARK, TAGS, FROM_RGB, BOTH };
