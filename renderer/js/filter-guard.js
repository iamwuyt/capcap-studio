/* FrameLab Studio - Kiểm bộ lọc FFmpeg tự nhập: chỉ cho bộ lọc biến đổi hình và tiếng, chặn mọi bộ lọc đọc ghi tệp hay nhận lệnh từ ngoài */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabFilterGuard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const VIDEO = 'eq hue colorbalance colorchannelmixer colortemperature colorcontrast colorcorrect colorize colorlevels curves vibrance negate lutrgb lutyuv lut exposure monochrome selectivecolor grayworld normalize histeq pseudocolor chromashift rgbashift chromahold colorhold elbg gblur boxblur avgblur sab smartblur dblur unsharp cas noise hqdn3d nlmeans atadenoise vaguedenoiser bm3d deband gradfun vignette lenscorrection v360 rotate hflip vflip transpose crop scale pad perspective shear zoompan scroll fps minterpolate setpts tmix tblend lagfun trim reverse loop tpad fade drawbox drawgrid edgedetect sobel prewitt roberts kirsch convolution emboss pixelize shufflepixels mirror fieldorder il interlace tinterlace separatefields weave setfield bwdif yadif w3fdif format setsar setdar null split overlay blend hstack vstack xstack alphamerge alphaextract maskedmerge maskedclamp maskedmin maskedmax geq dilation erosion inflate deflate median amplify random photosensitivity deflicker dejudder framestep select telecine swaprect swapuv shuffleplanes extractplanes mergeplanes premultiply unpremultiply colorkey chromakey despill backgroundkey huesaturation limiter threshold tonemap zscale colorspace oscilloscope waveform vectorscope histogram fftfilt fftdnoiz hqx xbr epx super2xsai freezeframes stereo3d anaglyph field chromanr color nullsrc gradients cellauto life mandelbrot testsrc datascope'.split(' ');
  const AUDIO = 'afftfilt volume aresample aformat equalizer bass treble highpass lowpass bandpass bandreject biquad allpass highshelf lowshelf anequalizer superequalizer firequalizer acompressor alimiter agate compand mcompand dynaudnorm loudnorm speechnorm aecho chorus flanger aphaser vibrato tremolo apulsator acrusher stereotools stereowiden extrastereo haas crossfeed crystalizer aexciter asubboost asubcut asupercut asuperpass asuperstop atempo asetrate asetpts rubberband adelay apad atrim areverse aloop afade afftdn afwtdn anlmdn arnndn adeclick adeclip adeesser deesser dialoguenhance silenceremove pan channelmap channelsplit earwax virtualbass aemphasis acontrast adenorm anull asplit amix amerge compensationdelay dcshift tiltshelf atilt surround afreqshift aphaseshift'.split(' ');
  const BAD = /(^|[:=\s'"])(\w*file\w*|stats|shader|script|cube|clut|model|m|url|cmd|commands?|plot)\s*=/i;
  // Nguồn và phép ghép chỉ dùng trong đồ thị nhiều đường của phòng làm việc AI
  const GRAPH = 'concat xfade acrossfade color sine anullsrc aevalsrc testsrc2 smptebars rgbtestsrc colorspectrum silencedetect blackdetect volumedetect astats ebur128 showwaves showwavespic showspectrum showspectrumpic showfreqs avectorscope settb asettb setparams bitplanenoise'.split(' ');
  const allow = { video: new Set(VIDEO), audio: new Set([...AUDIO].filter((x) => x !== 'arnndn')) };
  allow.graph = new Set([...allow.video, ...allow.audio, ...GRAPH]);
  // Bộ lọc có tùy chọn mở tệp: phải ghi rõ từng tên tùy chọn, vì FFmpeg còn nhận theo thứ tự (curves=none::::::tệp)
  const OPENS = { curves: ['psfile', 'plot'], selectivecolor: ['psfile'], firequalizer: ['dumpfile'], cellauto: ['filename', 'f'], life: ['filename', 'f'] };
  function safeOpts(name, args) {
    const ban = OPENS[name];
    if (!ban || !args) return true;
    if (/\\/.test(args)) return false;
    const parts = [''];
    let q = false;
    for (const c of args.slice(1)) { if (c === "'") q = !q; if (c === ':' && !q) parts.push(''); else parts[parts.length - 1] += c; }
    if (parts.length === 1 && /^\s*[a-z_]+\s*$/i.test(parts[0]) && name === 'curves') return true; // curves=vintage
    return parts.every((x) => { const m = /^\s*(\w+)\s*=/.exec(x); return m && !ban.includes(m[1].toLowerCase()); });
  }
  // Tách theo dấu , ; nằm ngoài nháy. Ngoặc không tính vì FFmpeg cũng không tính
  function names(chain) {
    const out = [];
    let cur = '';
    let quote = false;
    for (let i = 0; i < chain.length; i++) {
      const c = chain[i];
      if (c === '\\' && !quote) { cur += c + (chain[++i] || ''); continue; }
      if (c === "'") quote = !quote;
      if (!quote && (c === ',' || c === ';')) { out.push(cur); cur = ''; } else cur += c;
    }
    if (quote) throw new Error('Bộ lọc thiếu dấu nháy đóng');
    out.push(cur);
    return out.map((x) => x.trim().replace(/^(\[[\w:]+\]\s*)+/, '').replace(/(\s*\[[\w:]+\])+$/, '')).filter(Boolean);
  }
  function check(chain, kind) {
    const s = String(chain || '').trim();
    if (!s) return '';
    if (s.length > (kind === 'graph' ? 12000 : 4000)) throw new Error('Bộ lọc quá dài');
    if (/[\r\n\0`$]/.test(s)) throw new Error('Bộ lọc có ký tự không dùng được');
    for (const one of names(s)) {
      const name = /^[a-z0-9_]+/i.exec(one);
      if (!name || !allow[kind].has(name[0])) throw new Error(`Không dùng được bộ lọc "${(name ? name[0] : one).slice(0, 24)}"`);
      const args = one.slice(name[0].length).replace(/^@\w+/, '');
      // FFmpeg bỏ dấu \\ và nháy trước khi đọc tên tùy chọn, nên soi cả bản đã bỏ; /ten=tệp là cách nạp giá trị từ tệp
      const bare = args.replace(/[\\']/g, '');
      if (BAD.test(args) || BAD.test(bare) || /[:=]\s*\/\s*\w+\s*=/.test(bare) || !safeOpts(name[0].toLowerCase(), args)) throw new Error(`Bộ lọc "${name[0]}" không được đọc hay ghi tệp`);
    }
    return s;
  }
  return { VIDEO, AUDIO, GRAPH, check, clean: (p) => ({ video: check(p.vf, 'video'), audio: check(p.af, 'audio') }) };
});
