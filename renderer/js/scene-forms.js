/* FrameLab Studio - Dạng video, lời dặn cho AI viết cảnh và lập phân cảnh. Không chạm giao diện, chạy được trong Node để kiểm thử.
   Quy tắc chuyển động đúc kết từ Claude Motion Design, Explainer Video, Video ShotCraft, Ghost Editor, viết lại cho bộ chạy cảnh của app */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./scene-templates'), require('./style-list'), require('./shot-list'));
  else root.FrameLabForms = factory(root.FrameLabScenes, root.FrameLabStyles, root.FrameLabShots);
})(typeof self !== 'undefined' ? self : this, function (Scenes, STYLES, SHOTS) {
  const GROUPS = ['Mạng xã hội', 'Bán hàng', 'Kiến thức', 'Tin tức, giải trí', 'Công việc', 'Cá nhân'];
  // beats: [mẫu cảnh, vai trò trong video, tỉ lệ thời lượng]; 'clip' là đoạn video hoặc ảnh thật của người dùng
  const F = (g, id, name, secs, style, how, beats) => ({ id, name, g, secs, style, how, beats });
  const FORMS = [
    F(0, 'meo', 'Mẹo nhanh', 20, 'tiktok-chu', 'One promise, three to four quick tips, one line each, end with a question', [['mo-dau', 'hook: the promise', 1], ['danh-sach', 'the tips', 2.4], ['trich-dan', 'the one to remember', 1.2], ['ket', 'ask to follow or comment', 0.9]]),
    F(0, 'xep-hang', 'Xếp hạng, top list', 30, 'nhay-mau', 'Count down from the last to number one, one surprising fact per item, hold number one longest', [['mo-dau', 'hook: what is ranked', 0.8], ['xep-hang', 'number 3', 1], ['xep-hang', 'number 2', 1], ['xep-hang', 'number 1', 1.5], ['ket', 'ask which one they pick', 0.8]]),
    F(0, 'do-vui', 'Đố vui', 20, 'neon', 'Question, three or four options, visible countdown, clear answer with one line of why', [['do-vui', 'question one, easy', 1.4], ['do-vui', 'question two, harder', 1.5], ['ket', 'ask for their score', 0.6]]),
    F(0, 'chu-nhip', 'Chữ theo nhịp', 12, 'tho-moc', 'Pure kinetic type: short phrases, a new picture on every beat, no filler words', [['chu-lon', 'the whole message in five to eight tiny lines', 2.4], ['ket', 'closing line', 0.6]]),
    F(0, 'tin-nhan', 'Kể chuyện bằng tin nhắn', 25, 'kinh-mo', 'A story told only through chat bubbles, one twist near the end', [['chu-lon', 'one teasing line', 0.5], ['tin-nhan', 'set up', 1.6], ['tin-nhan', 'twist', 1.6], ['ket', 'ask what they would answer', 0.5]]),
    F(0, 'truoc-sau', 'Trước và sau', 15, 'bento', 'Show the result for one blink, go back to the start, then reveal slowly', [['mo-dau', 'hook on the change', 0.7], ['truoc-sau', 'the reveal', 1.6], ['danh-sach', 'what was done', 1.2], ['ket', 'call to action', 0.6]]),
    F(0, 'thu-thach', 'Thử thách', 30, 'nhay-mau', 'State the rule and the stake, show progress by day or attempt, end on the honest result', [['mo-dau', 'the challenge', 0.8], ['clip', 'attempt', 1.2], ['so-lon', 'progress number', 0.8], ['clip', 'hardest moment', 1.2], ['so-lon', 'final result', 0.9]]),
    F(0, 'vlog', 'Một ngày của tôi', 40, 'cat-dan', 'Real clips in time order, short handwritten labels with the hour, warm and personal', [['clip', 'morning', 1], ['clip', 'main activity', 1.4], ['clip', 'small detail', 0.8], ['clip', 'evening', 1], ['trich-dan', 'one thought of the day', 0.8]]),
    F(0, 'meme', 'Hài, meme', 12, 'tiktok-chu', 'Set up in one line, reaction lands on or just after the punchline, never before', [['chu-lon', 'set up', 1], ['clip', 'reaction', 1], ['chu-lon', 'punchline', 0.7]]),

    F(1, 'san-pham', 'Giới thiệu sản phẩm', 25, 'bento', 'Problem first, product as the answer, three facts that can be checked, one action', [['mo-dau', 'the problem in the customer words', 0.8], ['san-pham', 'the product', 1.3], ['thong-so', 'numbers that matter', 1.3], ['ket', 'one action', 0.8]]),
    F(1, 'khuyen-mai', 'Khuyến mãi', 15, 'tho-moc', 'Offer in the first second, old and new price, real deadline and conditions', [['chu-lon', 'the offer', 0.7], ['san-pham', 'the item', 1], ['gia', 'price drop', 1.1], ['ket', 'how to buy', 0.8]]),
    F(1, 'danh-gia', 'Đánh giá, so sánh', 35, 'so-lieu', 'Same criteria for both sides, say who each one suits, name one weakness', [['mo-dau', 'the question', 0.7], ['so-sanh', 'the table', 1.6], ['clip', 'in real use', 1], ['danh-sach', 'pros and cons', 1.2], ['ket', 'the verdict', 0.8]]),
    F(1, 'khach-hang', 'Lời khách hàng', 20, 'tap-chi', 'Only words the customer really said, their name and context, a photo or clip of them', [['trich-dan', 'the strongest sentence', 1.3], ['clip', 'the customer', 1.2], ['so-lon', 'their result', 0.9], ['ket', 'soft call to action', 0.7]]),
    F(1, 'ra-mat', 'Nhá hàng, ra mắt', 15, 'phim-an-do', 'Hide the full product until the last third, three tiny shots, black beat, name and date', [['chu-lon', 'three teasing words', 0.8], ['anh-noi', 'details flying by', 1], ['san-pham', 'full reveal', 1.2], ['ket', 'date and place', 0.8]]),
    F(1, 'mon-an', 'Món ăn, quán xá', 20, 'nong-san', 'Texture and sound first, name the dish, price and address must be readable', [['clip', 'closest most tempting shot', 0.8], ['mo-dau', 'name of the dish or place', 0.8], ['anh-noi', 'the menu', 1.2], ['ket', 'address and opening hours', 1]]),
    F(1, 'nha-dat', 'Nhà đất, phòng thuê', 30, 'thuy-si', 'Walk through in the order a visitor would, size and price on screen, no exaggeration', [['mo-dau', 'location and price', 0.8], ['clip', 'entrance to living room', 1.2], ['clip', 'bedrooms and view', 1.2], ['thong-so', 'area, rooms, legal papers', 1.2], ['ket', 'book a visit', 0.7]]),

    F(2, 'giai-thich', 'Giải thích khái niệm', 45, 'so-do', 'Start from a question a beginner has, one idea per scene, one concrete everyday comparison, recap', [['mo-dau', 'the question', 0.7], ['ve', 'picture of the idea as a drawn metaphor', 1.4], ['quy-trinh', 'how it works', 1.5], ['so-sanh', 'what it is not', 1], ['trich-dan', 'recap in one sentence', 0.8]]),
    F(2, 'huong-dan', 'Hướng dẫn từng bước', 40, 'bento', 'Show the finished result first, number every step, one action per step', [['mo-dau', 'the finished result', 0.7], ['quy-trinh', 'overview of the steps', 1.2], ['clip', 'step in action', 1.2], ['danh-sach', 'common mistakes', 1.1], ['ket', 'save for later', 0.6]]),
    F(2, 'tu-vung', 'Học từ vựng, ngoại ngữ', 30, 'nong-san', 'One word per card with sound, meaning and a natural sentence, quick test at the end', [['mo-dau', 'the topic', 0.6], ['tu-vung', 'word one', 1.1], ['tu-vung', 'word two', 1.1], ['tu-vung', 'word three', 1.1], ['do-vui', 'quick test', 1.3]]),
    F(2, 'so-lieu', 'Kể chuyện bằng số liệu', 30, 'so-lieu', 'One finding per chart, headline says the finding, always name the source', [['mo-dau', 'the surprising finding', 0.7], ['bieu-do', 'main chart', 1.4], ['so-lon', 'the number to remember', 1], ['bieu-do', 'second angle', 1.2], ['trich-dan', 'what it means', 0.8]]),
    F(2, 'lich-su', 'Lịch sử, dòng thời gian', 40, 'tap-chi', 'Move year by year, one picture per year, end with why it matters today', [['mo-dau', 'the question', 0.7], ['thoi-gian', 'the milestones', 2], ['anh-noi', 'photographs', 1.1], ['trich-dan', 'why it matters', 0.8]]),
    F(2, 'sach', 'Tóm tắt sách, phim', 35, 'tap-chi', 'Who it is for, three ideas, one short quote with the author name, an honest opinion', [['mo-dau', 'title and author', 0.8], ['danh-sach', 'three ideas', 1.5], ['trich-dan', 'a line worth keeping', 1], ['ket', 'who should read it', 0.7]]),
    F(2, 'khoa-hoc', 'Khoa học trực quan', 45, 'cuc-quang', 'Build the picture part by part, label what moves, scale comparisons people can feel', [['mo-dau', 'the question', 0.6], ['ve', 'the phenomenon as an animated diagram', 1.8], ['ve', 'zoom into the cause', 1.6], ['so-lon', 'the scale', 0.9], ['trich-dan', 'recap', 0.7]]),
    F(2, 'suc-khoe', 'Sức khỏe, thói quen', 25, 'nong-san', 'Only general advice with a named source, no promises of cure, tell when to see a doctor', [['mo-dau', 'the habit', 0.8], ['danh-sach', 'what to do', 1.4], ['so-lon', 'one sourced number', 0.9], ['ket', 'gentle reminder', 0.7]]),

    F(3, 'tin-nhanh', 'Tin nhanh', 25, 'ban-tin', 'Who, what, where, when in the first two sentences, neutral words, source on screen', [['mo-dau', 'the headline', 0.8], ['clip', 'footage with the headline strip', 1.4], ['danh-sach', 'three facts', 1.3], ['ket', 'source and time', 0.6]]),
    F(3, 'the-thao', 'Thể thao, kết quả', 20, 'cong-nghiep', 'Score first, key moment twice (normal and slow), one deciding number', [['so-lon', 'the score', 0.8], ['clip', 'key moment', 1.4], ['so-sanh', 'the two sides', 1.2], ['ket', 'next match', 0.6]]),
    F(3, 'trailer', 'Trailer phim', 30, 'phim-an-do', 'Three acts: calm world, threat, rush of cuts, title after a black beat', [['chu-lon', 'first line', 0.8], ['clip', 'the world', 1.2], ['clip', 'the threat', 1.2], ['anh-noi', 'rush of images', 1], ['mo-dau', 'title and date', 0.9]]),
    F(3, 'loi-hat', 'Lời bài hát', 30, 'cuc-quang', 'Words arrive exactly when sung, chorus bigger than verse, one visual motif', [['mo-dau', 'song and artist', 0.5], ['loi-hat', 'verse', 1.6], ['loi-hat', 'chorus', 1.6]]),
    F(3, 'podcast', 'Cắt podcast, phỏng vấn', 40, 'phim-den', 'Open on the strongest sentence, then show who speaks, big captions', [['trich-dan', 'the strongest sentence', 0.8], ['song-giong', 'the episode', 1.2], ['clip', 'the speaker', 1.6], ['ket', 'where to listen', 0.5]]),
    F(3, 'game', 'Khoảnh khắc game', 20, 'neon', 'Best play first, slow the decisive half second, counters and hit marks', [['clip', 'the play', 1.4], ['so-lon', 'score or streak', 0.8], ['clip', 'replay in slow motion', 1.2], ['ket', 'channel', 0.5]]),
    F(3, 'kinh-di', 'Kể chuyện ma, bí ẩn', 45, 'phim-den', 'Slow start, details that do not fit, silence before the turn, open ending', [['chu-lon', 'the warning line', 0.6], ['ve', 'the place, very dark, one light', 1.4], ['ve', 'the detail that does not fit', 1.4], ['chu-lon', 'the turn', 0.7], ['ket', 'open ending', 0.5]]),

    F(4, 'cong-ty', 'Giới thiệu công ty', 45, 'thuy-si', 'What we do in one sentence, proof with numbers, people at work, how to reach us', [['mo-dau', 'one sentence', 0.8], ['clip', 'people at work', 1.2], ['thoi-gian', 'milestones', 1.4], ['so-lon', 'proof', 0.9], ['ket', 'contact', 0.8]]),
    F(4, 'su-kien', 'Tổng kết sự kiện', 40, 'nhay-mau', 'Energy of the crowd, three highlights, thanks, invitation to the next one', [['mo-dau', 'event name and date', 0.7], ['anh-noi', 'photos', 1.4], ['clip', 'the highlight', 1.2], ['so-lon', 'people who came', 0.8], ['ket', 'thanks', 0.7]]),
    F(4, 'tuyen-dung', 'Tuyển dụng', 25, 'kinh-mo', 'Role, place and pay range first, what a day looks like, how to apply', [['mo-dau', 'role and place', 0.8], ['danh-sach', 'what you get', 1.3], ['clip', 'the team', 1], ['ket', 'how to apply and deadline', 0.9]]),
    F(4, 'bao-cao', 'Báo cáo, slide động', 60, 'so-lieu', 'Conclusion first, one chart per slide, next steps with owner and date', [['mo-dau', 'the conclusion', 0.8], ['bieu-do', 'main result', 1.3], ['so-sanh', 'plan against actual', 1.2], ['quy-trinh', 'next steps', 1.2], ['ket', 'the decision needed', 0.7]]),
    F(4, 'ung-dung', 'Demo ứng dụng, web', 30, 'kinh-mo', 'The job to be done, three clicks, the result, no feature that does not exist', [['mo-dau', 'the job', 0.7], ['clip', 'screen recording', 1.5], ['quy-trinh', 'the three clicks', 1.2], ['ket', 'where to try it', 0.7]]),

    F(5, 'du-lich', 'Du lịch', 35, 'cat-dan', 'Place name big, best view early, cost and best time to go', [['mo-dau', 'the place', 0.7], ['clip', 'best view', 1.1], ['anh-noi', 'moments', 1.3], ['danh-sach', 'cost and tips', 1.2], ['ket', 'save the plan', 0.6]]),
    F(5, 'ky-niem', 'Kỷ niệm, sinh nhật, cưới', 40, 'tap-chi', 'Slow, few words, photos breathe for two seconds or more, a wish at the end', [['mo-dau', 'names and date', 0.9], ['anh-noi', 'photos', 1.8], ['trich-dan', 'a wish', 1.1]]),
    F(5, 'ho-so', 'Hồ sơ cá nhân', 30, 'thuy-si', 'Who I am in one line, three works with results, how to contact', [['mo-dau', 'name and role', 0.8], ['anh-noi', 'selected work', 1.4], ['danh-sach', 'what I do', 1.1], ['ket', 'contact', 0.7]]),
    F(5, 'cau-hay', 'Câu nói hay', 10, 'den-vang', 'One sentence, one picture, silence around it', [['trich-dan', 'the sentence', 1]])
  ];
  const formById = new Map(FORMS.map((f) => [f.id, f]));
  const styleById = new Map(STYLES.map((s) => [s.id, s]));
  const shotById = new Map(SHOTS.map((s) => [s.id, s]));
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  // Tìm phong cách theo mã, tên hoặc từ khóa; không thấy thì trả null
  function findStyle(q) {
    if (!q) return null;
    if (typeof q === 'object') return q;
    if (styleById.has(q)) return styleById.get(q);
    const k = plain(q).trim();
    return STYLES.find((s) => plain(s.name) === k) || STYLES.map((s) => { const hay = plain(`${s.name} ${s.group} ${s.look}`); return [k.split(/\s+/).filter((w) => w.length > 1 && hay.includes(w)).length, s]; }).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0]).map((x) => x[1])[0] || null;
  }

  // ===== LỜI DẶN =====
  const RUNTIME = `SCENE FORMAT
Return ONE HTML fragment: <style>, markup, <script>. The stage is exactly {W}x{H} px, lasts {D} seconds, and is captured frame by frame. Time is virtual: every frame must be computable from t alone.
- Animate with gsap.timeline()/to/from/fromTo/set (positions like "<.2" and "+=.1", stagger, keyframes, repeat, yoyo; eases power1-4, expo, circ, sine, back.out(1.7), elastic.out(1,.4), bounce.out, steps(n), spring(1,.5)), with CSS @keyframes, or with CANH.frame((t, p) => {...}) for canvas and WebGL (t seconds, p 0 to 1).
- Extras: drawSVG "0%" to "100%", motionPath {path:'#p'}, textContent counting with snap, new SplitText(el,{type:'words,chars'}), CANH.split(sel,'words').words, CANH.count(sel, from, to, {start,duration,decimals,prefix,suffix}), CANH.prog(t,a,b,ease), CANH.noise(x,seed), CANH.rand(seed)(), CANH.W, CANH.H, CANH.D. Put data-fit on a headline with a fixed box and it shrinks to fit.
- THREE is a ready global (r188, with RoundedBoxGeometry, RoomEnvironment, TextGeometry, GLTFLoader). Render inside CANH.frame, size {W}x{H}, setPixelRatio(1), alpha true.
- Pictures: <img src="anh1">, "anh2"... only those listed below. No network, no libraries, no fonts from the web, no video, no audio, no fetch, no localStorage.
- Fonts with full Vietnamese support: Montserrat, Be Vietnam Pro, Inter, Plus Jakarta Sans, Lexend, Anton, Oswald, Barlow Condensed, Roboto Condensed, Playfair Display, Lora, Merriweather, Cormorant, Yeseva One, Dancing Script, Pacifico, Patrick Hand, Sedgwick Ave Display, Quicksand, Nunito, Coiny, Bangers, Bungee, Chakra Petch, Tektur, Unbounded, Space Grotesk, JetBrains Mono, VT323, Alfa Slab One, Big Shoulders, Tilt Neon.`;
  const CRAFT = `MOTION CRAFT
1. One idea per scene. The viewer must know where to look at every moment; move one main thing at a time.
2. Something always moves: after the entrance keep a slow camera drift or a living detail until the end. No frozen frame, no linear movement except scrolling and rotation loops.
3. Entrance within the first 0.3 s, main message readable by 40 percent of the duration, then hold it still enough to read: at least 0.35 s per word.
4. Text is large: headline at least {BIG} px, any text at least {SMALL} px. At most {WORDS} words on screen at once. Never put text over text. Keep text inside the safe area: {SAFE}.
5. One accent colour. Contrast of text against its background must be strong. Put a dark gradient under text on photos.
6. Depth: foreground, subject, background moving at different speeds. Prefer real drawn things (SVG, canvas, 3D) over empty rectangles, never placeholder boxes.
7. Transitions are transformations: the shape on screen becomes the next one, not a fade.
8. Do not invent facts, prices, numbers, names or quotes that the brief does not give. If a number is needed for illustration write "ví dụ" next to it.
9. No emoji, no lorem ipsum, no logos or characters owned by others.`;
  const LANG = 'On-screen text and narration are in Vietnamese with full diacritics unless the brief asks for another language.';
  const fill = (s, o) => {
    const tall = o.h > o.w * 1.15;
    const u = Math.min(o.w, o.h) / 100;
    return s.replace(/\{W\}/g, o.w).replace(/\{H\}/g, o.h).replace(/\{D\}/g, o.secs).replace(/\{BIG\}/g, Math.round(u * (tall ? 9 : 7.5))).replace(/\{SMALL\}/g, Math.round(u * 3.4)).replace(/\{WORDS\}/g, tall ? 14 : 18)
      .replace(/\{SAFE\}/g, tall ? `x ${Math.round(o.w * 0.06)} to ${Math.round(o.w * 0.94)}, y ${Math.round(o.h * 0.1)} to ${Math.round(o.h * 0.82)}` : `x ${Math.round(o.w * 0.06)} to ${Math.round(o.w * 0.94)}, y ${Math.round(o.h * 0.07)} to ${Math.round(o.h * 0.93)}`);
  };
  const styleText = (st) => (st ? `STYLE "${st.name}": ${st.look}. Movement: ${st.move}. Palette (background first): ${st.pal.join(' ')}.${st.fonts ? ` Fonts: ${st.fonts}.` : ''}${st.notes ? `\nART DIRECTION NOTES for this style, follow the look and the motion, ignore file names, tools, sound and anything outside the scene format:\n${st.notes.slice(0, 7000)}` : ''}` : 'STYLE: choose one clear art direction that fits the subject and keep to it.');
  const imageText = (list) => (list && list.length ? `PICTURES: ${list.map((x, i) => `anh${i + 1} = ${x.name || 'ảnh'}${x.width ? ` (${x.width}x${x.height})` : ''}${x.desc ? `, ${x.desc}` : ''}`).join('; ')}. Use them, object-fit cover, never stretched.` : 'PICTURES: none. Draw what you need.');

  // o: { brief, style, secs, w, h, images, clear, shot, prev }
  function scenePrompt(o) {
    const shot = shotById.get(o.shot);
    return {
      system: `You are a senior motion designer who writes scenes as code.\n${fill(RUNTIME, o)}\n\n${fill(CRAFT, o)}\n\n${LANG}\nAnswer with the HTML only, inside one \`\`\`html block. No explanation.`,
      prompt: [`BRIEF: ${o.brief}`, styleText(o.style), shot ? `CAMERA MOVE to use: ${shot.how}.` : '', imageText(o.images), o.clear ? 'BACKGROUND: fully transparent. This scene is laid over footage, so draw only the elements, keep the centre free unless asked, and animate them out during the last 0.4 s.' : 'BACKGROUND: opaque, fill the whole stage.', o.prev ? `The previous scene ended like this, continue its visual world: ${o.prev}` : ''].filter(Boolean).join('\n')
    };
  }
  const ISSUE = { tran_khung: 'text leaves the frame', chu_nho: 'text too small for a phone', chu_bi_cat: 'text is cut by its container', chu_de_chu: 'two texts overlap' };
  // rep: kết quả soi của máy; see: lời nhận xét khi nhìn ảnh
  function problems(rep, see = '') {
    const out = [];
    (rep.errors || []).forEach((e) => out.push(`Script error: ${e}`));
    if (!rep.moves) out.push('Nothing is animated.');
    if (rep.blank && rep.blank.length) out.push(`The frame is empty at ${rep.blank.map((t) => `${t}s`).join(', ')}.`);
    if (rep.still) out.push('The picture does not change between the sampled moments, add movement.');
    (rep.issues || []).forEach((x) => out.push(`${ISSUE[x.code] || x.code}: ${x.at} "${x.text}" at ${x.times.join(', ')}s. ${x.msg}`));
    String(see || '').split('\n').map((x) => x.replace(/^[-*\d.\s]+/, '').trim()).filter((x) => x.length > 6).slice(0, 5).forEach((x) => out.push(x));
    return out;
  }
  const fixPrompt = (o, html, list) => ({
    system: scenePrompt(o).system,
    prompt: `BRIEF: ${o.brief}\n${styleText(o.style)}\n${imageText(o.images)}\n\nCURRENT SCENE:\n\`\`\`html\n${html}\n\`\`\`\n\nPROBLEMS SEEN IN THE RENDERED FRAMES:\n${list.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nFix every problem without losing what already works. Return the complete scene.`
  });
  const editPrompt = (o, html, ask) => ({
    system: scenePrompt(o).system,
    prompt: `${styleText(o.style)}\n${imageText(o.images)}\n\nCURRENT SCENE:\n\`\`\`html\n${html}\n\`\`\`\n\nCHANGE REQUESTED BY THE USER: ${ask}\n\nChange only what is asked, keep the rest as it is. Return the complete scene.`
  });
  const seePrompt = (o) => `These are frames of one ${o.secs}-second scene in time order, the time is written on each frame. Brief: "${String(o.brief || '').slice(0, 500)}". You are a strict art director. Check: is the main message readable at phone size, is anything covered, cut, misaligned or empty, does it look designed rather than default, does it match the brief, any spelling mistake in Vietnamese. List at most 4 concrete problems, one per line, each with the time and what to change. If the scene is good answer only: OK`;
  const isOk = (see) => /^\W*ok\b/i.test(String(see || '').trim()) || /^\W*ổn\b/i.test(String(see || '').trim());

  // ===== LẬP PHÂN CẢNH =====
  const tplText = () => Scenes.LIST.map((T) => `${T.id}${T.clear ? ' [overlay]' : ''}: ${T.use}. Fields: ${T.f.map((x) => `${x.k}${x.t === 'lines' ? '[]' : x.t === 'img' ? '(anhN)' : ''} = ${x.label}`).join('; ')}`).join('\n');
  // o: { brief, form, style, secs, w, h, images, videos: [{ name, duration, desc }], voice, draw }
  function planPrompt(o) {
    const f = o.form;
    const vids = (o.videos || []).map((v, i) => `v${i + 1} = "${v.name}", ${Math.round(v.duration * 10) / 10}s${v.desc ? `, best parts: ${v.desc}` : ''}`).join('\n');
    return {
      system: `You are a director and editor. You turn a brief into a shot list for a ${o.w > o.h ? 'landscape' : o.w === o.h ? 'square' : 'vertical'} video. ${LANG}\nAnswer with JSON only.`,
      prompt: `BRIEF: ${o.brief}
FORM: ${f ? `${f.name}. ${f.how}. Suggested order: ${f.beats.map((b) => `${b[0]} (${b[1]})`).join(' > ')}. Change the order when the brief needs it.` : 'choose the best structure yourself.'}
TOTAL LENGTH: about ${o.secs} seconds, ${Math.max(2, Math.round(o.secs / 6))} to ${Math.max(3, Math.round(o.secs / 3))} scenes.
${styleText(o.style)}
${imageText(o.images)}
${vids ? `FOOTAGE (use it, real footage beats graphics):\n${vids}` : 'FOOTAGE: none, do not use kind "clip" with v numbers.'}
${o.voice ? 'NARRATION: write "say" for each scene, natural spoken sentences, about 3 words per second of the scene.' : 'NARRATION: none, leave "say" empty.'}

SCENE TEMPLATES (kind "canh"):
${tplText()}
${o.draw ? '\nCUSTOM DRAWN SCENE (kind "ve"): describe in "brief" what is drawn and how it moves, for ideas no template can show. Use one or two at most.' : '\nKind "ve" is not available now.'}

RULES
- First scene is the hook: the most surprising or useful thing, readable in 2 seconds.
- Use different templates in a row, never the same one more than twice.
- Fill every field you use with final text, short lines, no markdown. Lines fields are arrays of strings, columns separated by " | ".
- Facts, numbers, prices, names only from the brief. Leave a field out instead of inventing.
- secs per scene 2 to 8. Give text at least 0.35 s per word.

JSON SHAPE
{"title":"...","music":"two or three words for the mood of the music","scenes":[{"kind":"canh","tpl":"mo-dau","v":{"chinh":"..."},"secs":3,"say":""},{"kind":"clip","media":"v1","from":2.5,"secs":3,"say":"","over":{"tpl":"ten-nguoi","v":{"ten":"..."}}},{"kind":"clip","media":"anh1","secs":3},{"kind":"ve","brief":"...","secs":4}]}`
    };
  }
  const clamp = (v, a, b, d) => (Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Number(v))) : d);
  const words = (v) => Object.values(v || {}).map((x) => (Array.isArray(x) ? x.join(' ') : String(x || ''))).filter((x) => !/^anh\d+$/.test(x)).join(' ').split(/\s+/).filter(Boolean).length;
  // Chỉnh phân cảnh AI trả về cho dựng được: bỏ mẫu lạ, giữ giây trong khoảng, media phải có thật
  function tidyPlan(raw, o) {
    const list = Array.isArray(raw) ? raw : (raw && (raw.scenes || raw.canh)) || [];
    const nv = (o.videos || []).length;
    const ni = (o.images || []).length;
    const scenes = [];
    for (const s of list) {
      if (!s || typeof s !== 'object') continue;
      const x = { secs: clamp(s.secs, 1.2, 15, 3), say: String(s.say || '').trim() };
      let kind = s.kind || (s.media ? 'clip' : s.tpl ? 'canh' : s.brief ? 've' : '');
      if (kind === 'clip') {
        const m = /^(v|anh)(\d+)$/.exec(String(s.media || '').trim());
        const n = m ? Number(m[2]) : 0;
        if (!m || n < 1 || n > (m[1] === 'v' ? nv : ni)) { if (nv) s.media = 'v1'; else if (ni) s.media = `anh${1 + (scenes.length % ni)}`; else kind = s.over ? 'canh' : ''; }
        if (kind === 'clip') {
          Object.assign(x, { kind, media: String(s.media).trim() });
          if (x.media[0] === 'v') { const v = o.videos[Number(x.media.slice(1)) - 1]; x.secs = Math.min(x.secs, Math.max(0.5, v.duration)); x.from = clamp(s.from, 0, Math.max(0, v.duration - x.secs), 0); }
          const T = s.over && Scenes.byId.get(s.over.tpl);
          if (T) x.over = { tpl: T.id, v: s.over.v || {} };
        } else if (kind === 'canh') { s.tpl = s.over.tpl; s.v = s.over.v; }
      }
      if (kind === 've') { if (!String(s.brief || '').trim() || o.draw === false) continue; Object.assign(x, { kind, brief: String(s.brief).trim() }); }
      if (kind === 'canh') {
        const T = Scenes.byId.get(s.tpl);
        if (!T || !s.v || !words(s.v)) { if (!T || T.id !== 'anh-noi' || !ni) continue; }
        const v = {};
        T.f.forEach((q) => { if (s.v && s.v[q.k] !== undefined) v[q.k] = s.v[q.k]; });
        Object.assign(x, { kind, tpl: T.id, v });
        x.secs = Math.max(x.secs, Math.min(9, 1 + words(v) * 0.24));
      }
      if (!x.kind) continue;
      x.secs = Math.round(x.secs * 10) / 10;
      scenes.push(x);
    }
    return { title: String((raw && raw.title) || o.brief || 'Video').slice(0, 60), music: String((raw && raw.music) || '').slice(0, 60), scenes: scenes.slice(0, 40) };
  }
  // Phân cảnh khi chưa có AI: theo khung của dạng video, chữ mẫu để người dùng sửa
  function blankPlan(form, o) {
    const sum = form.beats.reduce((a, b) => a + b[2], 0);
    const nv = (o.videos || []).length;
    const ni = (o.images || []).length;
    let k = 0;
    const scenes = form.beats.map(([tpl, , w]) => {
      const T0 = Scenes.byId.get(tpl);
      const secs = Math.round(Math.max(2, Math.min(T0 ? T0.secs * 1.5 : 6, (o.secs * w) / sum)) * 10) / 10;
      if (tpl === 'clip') {
        if (!nv && !ni) return null;
        const i = k++;
        const media = nv ? `v${(i % nv) + 1}` : `anh${(i % ni) + 1}`;
        const v = nv ? o.videos[i % nv] : null;
        return { kind: 'clip', media, secs: v ? Math.min(secs, v.duration) : secs, from: v ? Math.max(0, Math.min(v.duration - secs, Math.floor(i / nv) * secs)) : undefined, say: '' };
      }
      const T = Scenes.byId.get(tpl === 've' ? 'danh-sach' : tpl);
      const v = Scenes.defaults(T);
      if (ni) T.f.filter((x) => x.t === 'img').forEach((x) => { v[x.k] = `anh${(k++ % ni) + 1}`; });
      return { kind: 'canh', tpl: T.id, v, secs, say: '' };
    }).filter(Boolean);
    return { title: form.name, music: '', scenes };
  }
  const parseJson = (text) => { const m = /[[{][\s\S]*[\]}]/.exec(String(text || '').replace(/```json|```/g, '')); return JSON.parse(m ? m[0] : text); };
  // Lấy đúng phần mã cảnh; bị cắt giữa chừng thì báo để viết lại
  function parseHtml(text) {
    const s = String(text || '');
    const m = /```(?:html)?\s*\n?([\s\S]*?)```/i.exec(s);
    const body = (m ? m[1] : s.replace(/^[\s\S]*?(?=<(?:!doctype|html|style|div|section|svg|canvas|main|h1|body))/i, '')).trim();
    if (!/<\w+[\s>]/.test(body)) return { html: '', why: 'AI không trả về mã cảnh' };
    const open = (body.match(/<script\b/gi) || []).length;
    const close = (body.match(/<\/script>/gi) || []).length;
    if ((!m && /```/.test(s)) || open > close) return { html: body, why: 'Mã cảnh bị cắt giữa chừng' };
    return { html: body, why: '' };
  }
  // Danh mục cho Agent
  function catalog(kind, query = '', limit = 60) {
    const w = plain(query).split(/\s+/).filter(Boolean);
    const hit = (s) => { const h = plain(s); return w.every((x) => h.includes(x)); };
    const src = {
      template: () => Scenes.LIST.map((T) => ({ id: T.id, name: T.name, use: T.use, secs: T.secs, overlay: Boolean(T.clear), fields: Object.fromEntries(T.f.map((x) => [x.k, x.label + (x.t === 'lines' ? ' (mảng dòng)' : x.t === 'img' ? ' (anh1, anh2...)' : '')])) })),
      style: () => STYLES.map((s) => ({ id: s.id, name: s.name, group: s.group, pal: s.pal.join(' '), look: s.look })),
      shot: () => SHOTS.map((s) => ({ id: s.id, name: s.name, how: s.how })),
      form: () => FORMS.map((f) => ({ id: f.id, name: f.name, group: GROUPS[f.g], secs: f.secs, how: f.how, order: f.beats.map((b) => `${b[0]}: ${b[1]}`) }))
    }[kind];
    if (!src) return null;
    const all = src().filter((x) => !w.length || hit(Object.values(x).map((y) => (typeof y === 'object' ? JSON.stringify(y) : y)).join(' ')));
    return { total: all.length, items: all.slice(0, limit) };
  }
  return { GROUPS, FORMS, formById, styleById, shotById, STYLES, SHOTS, findStyle, scenePrompt, fixPrompt, editPrompt, seePrompt, isOk, problems, planPrompt, tidyPlan, blankPlan, parseJson, parseHtml, catalog, RUNTIME, CRAFT, plain, words };
});
