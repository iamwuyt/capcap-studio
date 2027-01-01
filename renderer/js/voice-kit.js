/* FrameLab Studio - Kiểu đọc và danh sách giọng nhiều thứ tiếng, dùng chung cho Giọng đọc, Lồng tiếng, AI */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabVoice = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const KEEP = 600; // quãng nghỉ từ mức này trở lên là giữ nguyên
  const KINDS = [
    { id: 'thuong', name: 'Bình thường', speed: 100, gap: KEEP, mood: '' },
    { id: 'review', name: 'Review nhanh', speed: 125, gap: 110, mood: 'hao-hung' },
    { id: 'ban', name: 'Bán hàng', speed: 115, gap: 170, mood: 'vui' },
    { id: 'tin', name: 'Tin tức', speed: 108, gap: 280, mood: 'nghiem' },
    { id: 'ke', name: 'Kể chuyện', speed: 92, gap: KEEP, mood: 'am' }
  ];
  const MOODS = [
    { id: '', name: 'Tự nhiên', pitch: 0, volume: 0, ask: '' },
    { id: 'hao-hung', name: 'Hào hứng', pitch: 12, volume: 8, ask: 'Đọc hào hứng, nhiều năng lượng, nhấn vào từ khóa, như người đang review sản phẩm' },
    { id: 'vui', name: 'Vui tươi', pitch: 8, volume: 4, ask: 'Đọc vui tươi, như đang mỉm cười nói chuyện với khách' },
    { id: 'am', name: 'Ấm áp', pitch: -6, volume: 0, ask: 'Đọc ấm áp, gần gũi, như đang kể chuyện cho một người nghe' },
    { id: 'nghiem', name: 'Nghiêm túc', pitch: -4, volume: 2, ask: 'Đọc rõ ràng, dứt khoát, như phát thanh viên bản tin' },
    { id: 'bi-an', name: 'Hồi hộp', pitch: -12, volume: -4, ask: 'Đọc trầm, hơi thì thầm, tạo cảm giác hồi hộp' }
  ];
  // cps: số ký tự đọc thoải mái trong một giây, dùng để giữ câu dịch vừa thời gian
  const LANGS = [
    { id: 'en', name: 'Tiếng Anh', en: 'English', cps: 15, voices: [['en-US-AriaNeural', 'Nữ Mỹ'], ['en-US-GuyNeural', 'Nam Mỹ'], ['en-GB-SoniaNeural', 'Nữ Anh'], ['en-GB-RyanNeural', 'Nam Anh']] },
    { id: 'vi', name: 'Tiếng Việt', en: 'Vietnamese', cps: 15, voices: [['vi-VN-HoaiMyNeural', 'Nữ'], ['vi-VN-NamMinhNeural', 'Nam']] },
    { id: 'zh', name: 'Tiếng Trung', en: 'Simplified Chinese', cps: 4.8, voices: [['zh-CN-XiaoxiaoNeural', 'Nữ'], ['zh-CN-YunxiNeural', 'Nam']] },
    { id: 'ja', name: 'Tiếng Nhật', en: 'Japanese', cps: 7, voices: [['ja-JP-NanamiNeural', 'Nữ'], ['ja-JP-KeitaNeural', 'Nam']] },
    { id: 'ko', name: 'Tiếng Hàn', en: 'Korean', cps: 7, voices: [['ko-KR-SunHiNeural', 'Nữ'], ['ko-KR-InJoonNeural', 'Nam']] },
    { id: 'th', name: 'Tiếng Thái', en: 'Thai', cps: 13, voices: [['th-TH-PremwadeeNeural', 'Nữ'], ['th-TH-NiwatNeural', 'Nam']] },
    { id: 'id', name: 'Tiếng Indonesia', en: 'Indonesian', cps: 15, voices: [['id-ID-GadisNeural', 'Nữ'], ['id-ID-ArdiNeural', 'Nam']] },
    { id: 'hi', name: 'Tiếng Hindi', en: 'Hindi', cps: 13, voices: [['hi-IN-SwaraNeural', 'Nữ'], ['hi-IN-MadhurNeural', 'Nam']] },
    { id: 'fr', name: 'Tiếng Pháp', en: 'French', cps: 15, voices: [['fr-FR-DeniseNeural', 'Nữ'], ['fr-FR-HenriNeural', 'Nam']] },
    { id: 'es', name: 'Tiếng Tây Ban Nha', en: 'Spanish', cps: 16, voices: [['es-ES-ElviraNeural', 'Nữ'], ['es-ES-AlvaroNeural', 'Nam']] },
    { id: 'pt', name: 'Tiếng Bồ Đào Nha', en: 'Brazilian Portuguese', cps: 15, voices: [['pt-BR-FranciscaNeural', 'Nữ'], ['pt-BR-AntonioNeural', 'Nam']] },
    { id: 'de', name: 'Tiếng Đức', en: 'German', cps: 15, voices: [['de-DE-KatjaNeural', 'Nữ'], ['de-DE-ConradNeural', 'Nam']] },
    { id: 'ru', name: 'Tiếng Nga', en: 'Russian', cps: 14, voices: [['ru-RU-SvetlanaNeural', 'Nữ'], ['ru-RU-DmitryNeural', 'Nam']] }
  ];
  const langOf = (id) => LANGS.find((x) => x.id === id) || LANGS[0];
  const moodOf = (id) => MOODS.find((x) => x.id === id) || MOODS[0];
  const lim = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.max(a, Math.min(b, Number(v))) : d);
  function norm(s) {
    const o = typeof s === 'string' ? { kind: s } : s || {};
    const k = KINDS.find((x) => x.id === o.kind) || KINDS[0];
    return { kind: k.id, speed: lim(o.speed, 60, 180, k.speed), gap: lim(o.gap, 30, KEEP, k.gap), mood: MOODS.some((m) => m.id === o.mood) ? o.mood : k.mood };
  }
  const isPlain = (s) => s.speed === 100 && s.gap >= KEEP && !s.mood;
  // Câu dịch dài hơn thời gian thì đọc nhanh lên tới mức còn nghe rõ, quá nữa thì lấn sang quãng lặng sau nó
  function fitLines(list, total) {
    return list.map((x, i) => { const next = list[i + 1] ? list[i + 1].start : total; return { ...x, room: Math.max(0.4, next - x.start - 0.06) }; });
  }
  // Gom chú thích ngắn thành câu trọn ý để dịch và đọc liền mạch
  function sentences(caps, most = 9) {
    const out = [];
    for (const c of caps) {
      const a = out[out.length - 1];
      const end = c.start + c.duration;
      if (a && c.start - a.end < 0.45 && end - a.start <= most && !/[.!?…。！？]["')\]]?\s*$/.test(a.text)) { a.text = `${a.text} ${c.text}`.replace(/\s+/g, ' ').trim(); a.end = end; } else out.push({ start: c.start, end, text: String(c.text).replace(/\s+/g, ' ').trim() });
    }
    return out.filter((x) => x.text);
  }
  return { KEEP, KINDS, MOODS, LANGS, langOf, moodOf, norm, isPlain, fitLines, sentences };
});
