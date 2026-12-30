/* FrameLab Studio - Kiểm bộ lọc FFmpeg tự nhập: chỉ cho bộ lọc biến đổi hình và tiếng, chặn mọi bộ lọc đọc ghi tệp hay nhận lệnh từ ngoài */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabFilterGuard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const VIDEO = 'eq hue colorbalance colorchannelmixer colortemperature colorcontrast colorcorrect colorize colorlevels curves vibrance negate lutrgb lutyuv lut exposure monochrome selectivecolor grayworld normalize histeq pseudocolor chromashift rgbashift chromahold colorhold elbg gblur boxblur avgblur sab smartblur dblur unsharp cas noise hqdn3d nlmeans atadenoise vaguedenoiser bm3d deband gradfun vignette lenscorrection v360 rotate hflip vflip transpose crop scale pad perspective shear zoompan scroll fps minterpolate setpts tmix tblend lagfun trim reverse loop tpad fade drawbox drawgrid edgedetect sobel prewitt roberts kirsch convolution emboss pixelize shufflepixels mirror fieldorder il interlace tinterlace separatefields weave setfield bwdif yadif w3fdif format setsar setdar null split overlay blend hstack vstack xstack alphamerge alphaextract maskedmerge maskedclamp maskedmin maskedmax geq dilation erosion inflate deflate median amplify random photosensitivity deflicker dejudder framestep select telecine swaprect swapuv shuffleplanes extractplanes mergeplanes premultiply unpremultiply colorkey chromakey despill backgroundkey huesaturation limiter threshold tonemap zscale colorspace oscilloscope waveform vectorscope histogram fftfilt fftdnoiz hqx xbr epx super2xsai freezeframes stereo3d anaglyph field chromanr color nullsrc gradients cellauto life mandelbrot testsrc datascope'.split(' ');
  const AUDIO = 'afftfilt volume aresample aformat equalizer bass treble highpass lowpass bandpass bandreject biquad allpass highshelf lowshelf anequalizer superequalizer firequalizer acompressor alimiter agate compand mcompand dynaudnorm loudnorm speechnorm aecho chorus flanger aphaser vibrato tremolo apulsator acrusher stereotools stereowiden extrastereo haas crossfeed crystalizer aexciter asubboost asubcut asupercut asuperpass asuperstop atempo asetrate asetpts rubberband adelay apad atrim areverse aloop afade afftdn afwtdn anlmdn arnndn adeclick adeclip adeesser deesser dialoguenhance silenceremove pan channelmap channelsplit earwax virtualbass aemphasis acontrast adenorm anull asplit amix amerge compensationdelay dcshift tiltshelf atilt surround afreqshift aphaseshift'.split(' ');
  const BAD = /(^|[:=\s'"])(\w*file\w*|stats|shader|script|cube|clut|model|m|url|cmd|commands?|plot)\s*=/i;
  const allow = { video: new Set(VIDEO), audio: new Set([...AUDIO].filter((x) => x !== 'arnndn')) };
  // Tách theo dấu , ; nằm ngoài nháy và ngoặc
  function names(chain) {
    const out = [];
    let cur = '';
    let quote = false;
    let depth = 0;
    for (let i = 0; i < chain.length; i++) {
      const c = chain[i];
      if (c === '\\' && !quote) { cur += c + (chain[++i] || ''); continue; }
      if (c === "'") quote = !quote;
      if (!quote && c === '(') depth++;
      if (!quote && c === ')') depth--;
      if (!quote && depth <= 0 && (c === ',' || c === ';')) { out.push(cur); cur = ''; } else cur += c;
    }
    if (quote) throw new Error('Bộ lọc thiếu dấu nháy đóng');
    out.push(cur);
    return out.map((x) => x.trim().replace(/^(\[[\w:]+\]\s*)+/, '').replace(/(\s*\[[\w:]+\])+$/, '')).filter(Boolean);
  }
  function check(chain, kind) {
    const s = String(chain || '').trim();
    if (!s) return '';
    if (s.length > 4000) throw new Error('Bộ lọc quá dài');
    if (/[\r\n\0`$]/.test(s)) throw new Error('Bộ lọc có ký tự không dùng được');
    for (const one of names(s)) {
      const name = /^[a-z0-9_]+/i.exec(one);
      if (!name || !allow[kind].has(name[0])) throw new Error(`Không dùng được bộ lọc "${(name ? name[0] : one).slice(0, 24)}"`);
      if (BAD.test(one.slice(name[0].length))) throw new Error(`Bộ lọc "${name[0]}" không được đọc hay ghi tệp`);
    }
    return s;
  }
  return { VIDEO, AUDIO, check, clean: (p) => ({ video: check(p.vf, 'video'), audio: check(p.af, 'audio') }) };
});
