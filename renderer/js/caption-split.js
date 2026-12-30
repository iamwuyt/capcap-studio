/* FrameLab Studio - Tách chú thích dài thành câu ngắn theo số chữ, giữ nguyên lời và nhịp từng từ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./caption-ass'));
  else root.FrameLabCaptionSplit = factory(root.FrameLabCaptionAss);
})(typeof self !== 'undefined' ? self : this, function (CaptionAss) {
  const SIZES = [
    { id: 'full', label: 'Nguyên câu' },
    { id: '2-3', label: '2–3 chữ', min: 2, max: 3 },
    { id: '4-6', label: '4–6 chữ', min: 4, max: 6 },
    { id: '7-9', label: '7–9 chữ', min: 7, max: 9 }
  ];
  const get = (id) => SIZES.find((s) => s.id === id) || SIZES[2];
  // Từ luôn gắn với từ đứng sau nên không được đứng cuối câu
  const HOLD = new Set('của và là những các một mỗi mọi trong với cho để mà thì rất không chẳng chưa đừng đã đang sẽ vẫn còn cũng từng hay hoặc như vì nếu khi ở từ đến tới vào ra bị được do bởi cùng về trên dưới giữa rằng cứ hãy the a an of to in on and or is are was my your i you we not'.split(' '));
  const wordsOf = (text) => String(text || '').trim().split(/\s+/).filter(Boolean);
  const bare = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

  // Chọn điểm ngắt có tổng điểm phạt nhỏ nhất: lệch số chữ, ngắt sau từ nối, vắt qua dấu câu
  function sizesOf(words, size) {
    const n = words.length;
    if (!size.max || n <= size.max) return [n];
    const mid = (size.min + size.max) / 2;
    const best = [{ cost: 0, from: 0 }];
    for (let end = 1; end <= n; end++) {
      best[end] = { cost: Infinity, from: 0 };
      for (let from = Math.max(0, end - size.max); from < end; from++) {
        const len = end - from;
        let cost = best[from].cost + 1 + Math.abs(len - mid) * 0.3 + Math.max(0, size.min - len) * 3;
        const last = words[end - 1];
        if (end < n && !/[.,!?;:…]$/.test(last) && HOLD.has(bare(last))) cost += 4;
        for (let i = from; i < end - 1; i++) if (/[.!?;:…]$/.test(words[i])) cost += 6; else if (/,$/.test(words[i])) cost += 3.5;
        if (cost < best[end].cost) best[end] = { cost, from };
      }
    }
    const out = [];
    for (let end = n; end > 0; end = best[end].from) out.unshift(end - best[end].from);
    return out;
  }

  // Cắt một clip theo số chữ từng phần; phần đầu giữ id cũ, các phần nối liền nhau không hở
  function splitClip(clip, sizes, newId) {
    const words = wordsOf(clip.text);
    if (sizes.length < 2) return [clip];
    const timed = CaptionAss.getTimedWords(clip);
    if (timed.length !== words.length) return [clip];
    const end = clip.start + clip.duration;
    let at = 0;
    return sizes.map((len, i) => {
      const from = at;
      at += len;
      const start = i ? timed[from].start : clip.start;
      const stop = at < words.length ? timed[at].start : end;
      const text = words.slice(from, at).join(' ');
      const part = { ...clip, id: i ? newId() : clip.id, text, name: text.slice(0, 26), start, duration: stop - start };
      part.words = timed.slice(from, at).map((w) => ({ ...w }));
      part.words[0].start = start;
      part.words[len - 1].end = stop;
      return part;
    });
  }

  function buildAiPrompt(texts, size) {
    return {
      systemPrompt: `Ngắt chú thích video thành các câu ngắn ${size.min}-${size.max} chữ (tiếng Việt: mỗi tiếng cách nhau bởi dấu cách là 1 chữ). Ngắt theo nghĩa, không tách rời từ ghép, không để từ nối đứng cuối câu. Giữ y nguyên mọi chữ và thứ tự, không thêm bớt.
Chỉ trả về JSON: [["câu ngắn 1","câu ngắn 2"], ...], đúng một mảng con cho mỗi chú thích, theo thứ tự.`,
      prompt: JSON.stringify(texts)
    };
  }

  // Trả về số chữ từng phần cho mỗi chú thích, hoặc null nếu AI đổi lời hay ngắt quá dài
  function parseAiReply(reply, texts, size) {
    let arr = null;
    try { arr = JSON.parse((String(reply || '').match(/\[[\s\S]*\]/) || ['null'])[0]); } catch (_) {}
    return texts.map((text, i) => {
      const parts = Array.isArray(arr) && arr.length === texts.length && Array.isArray(arr[i]) ? arr[i].map(wordsOf).filter((x) => x.length) : [];
      const same = parts.flat().map(bare).join(' ') === wordsOf(text).map(bare).join(' ');
      return parts.length && same && parts.every((x) => x.length <= size.max) ? parts.map((x) => x.length) : null;
    });
  }

  return { SIZES, get, sizesOf, splitClip, buildAiPrompt, parseAiReply };
});
