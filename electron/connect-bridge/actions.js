// Danh sách lệnh dùng chung: Claude Desktop đọc làm mô tả công cụ, Gemini đọc trong HUONG-DAN.md
const ASK = `HỎI TRƯỚC RỒI DỰNG: khi người dùng muốn dựng cả video mà lời yêu cầu và gu của kênh còn thiếu nơi đăng, độ dài, giọng điệu, có phụ đề không, nhạc kiểu gì thì hỏi một lần trong đoạn chat, tối đa 3 câu ngắn, mỗi câu 2-4 lựa chọn. Việc sửa nhỏ thì làm luôn, không hỏi.`;

const REVIEW = `XEM LẠI RỒI MỚI XUẤT (bắt buộc, app chặn nếu làm thiếu):
1. review_video {}: app tự lướt qua các mốc, trả issues (chữ đè hình, chữ đè chữ, chữ ra ngoài khung, khó đọc, không kịp đọc, khung đen, hở, lặp cảnh, nhạc lệch nhịp, nhạc dài hơn hình, nhạc át tiếng...), music (số chỗ cắt khớp nhịp) và sheet (ảnh ghép các khung hình có mốc giờ)
2. Tự mở ảnh sheet để xem: chữ có che chủ thể không, đúng chính tả và nội dung không, bố cục, màu, mở đầu có thu hút không. Số đo của app không thay được mắt nhìn.
3. Sửa lỗi level "loi" trước, "luu_y" thì cân nhắc. Trường fix là lệnh gửi lại được ngay. Sửa xong gọi review_video lại, tối đa 3 vòng.
4. Trong đoạn chat: kể ngắn gọn đã xem gì, đã sửa gì, còn điểm nào chưa ưng, rồi HỎI người dùng có xuất không. Dừng lại chờ trả lời.
5. Người dùng đồng ý thì mới gửi export_video {userSaid: "nguyên văn câu họ đồng ý", filename, width, height, fps}. Không tự viết userSaid thay họ. Sửa timeline sau khi xem lại thì phải xem lại và hỏi lại. Tệp luôn nằm trong thư mục exports của cầu nối.`;

const ACTIONS = `Mỗi action là {"type": "...", ...}. Thời gian tính bằng giây. Track: V1 (video chính), V2+ (hình chồng), F1+ (lớp hiệu ứng, bộ lọc), T1+ (chữ), A1+ (âm thanh).

GỘP LỆNH: gửi cả loạt thao tác trong một lần, app tải tài nguyên song song rồi dựng liền mạch, một lần Ctrl+Z hoàn tác cả loạt.
- as: "ten" đặt tên cho clip vừa tạo, thao tác sau trong cùng loạt gọi lại bằng "$ten" ("$last" = clip vừa tạo) ở clipId, clipIds, after, before, order
- after: "$a" (ngay sau clip a), before: "$a", gap: giây cách ra, end: giây kết thúc hoặc "video" (tới hết phần hình)

TÀI NGUYÊN: tìm chung trong dự án, kho có sẵn (nhạc, âm thanh, nhãn dán), Kho chung của người dùng, kho GitHub riêng, phông, motion; thiếu trên máy thì tự tải.
search_assets {query, kind, limit, offset, minDuration, maxDuration}: kind là media, music, sfx, sticker, font, motion, text_motion, text_effect, effect, transition, filter, overlay, bg; gõ tiếng Việt có dấu hoặc không dấu, hay tiếng Anh. Thêm online: true để tìm trên mạng với kind music, sfx, photo, video. photo và video nhận thêm ratio: doc, ngang, 9:16, 16:9, 1:1, 4:5, 4:3; chọn theo khung của dự án
add_clip {asset: "mã, tên hoặc từ khóa", kind, pick (lấy kết quả thứ mấy), start | after, duration | end, track, + mọi thuộc tính bên dưới}: tự chọn lớp trống; nhãn dán tự thu nhỏ, hiệu ứng dạng video tự phủ kín và lọc nền đen
add_clip {mediaId | mediaName, ...} · add_clip {effect | filter, start, duration, strength}: một lớp hiệu ứng hoặc bộ lọc phủ lên mọi hình bên dưới, thêm nhiều lớp để kết hợp
import_media {filePath: đường dẫn đầy đủ trên máy người dùng, addToTimeline, + thuộc tính}

CHỌN CLIP cho update_clip, delete_clip, split_clip, duplicate_clip, replace_media: clipId | clipIds: [] | track + index (số, mảng, âm là đếm từ cuối) | where {track ("V1", hoặc "T" cho mọi lớp chữ), type, name, text, from, to, index}
update_clip {chọn clip, + thuộc tính, toTrack}
split_clip {chọn clip, time | times: [] | every} (mốc theo dòng thời gian) · duplicate_clip {chọn clip, start | after, + thuộc tính} · replace_media {chọn clip, asset | mediaId | filePath, trimStart}: giữ nguyên vị trí và chỉnh sửa
delete_clip {chọn clip | clearTrack, ripple: true để dồn phần sau} · remove_range {start, end, track, ripple}: bỏ một đoạn trên mọi lớp rồi dồn lên · arrange {track, order: [clipId...], gap}: xếp sát nhau, có order thì đổi thứ tự · undo

THUỘC TÍNH (dùng ngay lúc tạo hoặc khi sửa):
thời gian: start, duration, end, trimStart, speed (0.1-10, tự đổi độ dài nếu không ghi duration), speedRamp (montage, hero, bullet, jump_cut, flash_in, flash_out), reverse
hình: scale (100 = vừa khung), fit ("cover" phủ kín, "contain"), posX, posY (điểm ảnh khung xem trước), rotation, opacity, flipH, flipV, blendMode (normal, screen, multiply, overlay), mask (circle, rect, split_h, split_v, heart), crop {w, h từ 0 đến 1}, cut {left, top, right, bottom: phần trăm cắt ở mỗi mép}, keyframes [{t tính từ đầu clip, scale, posX, posY, opacity, e}] với e là đường cong tới mốc sau ("deu", "vao", "ra", "nay" quá đà, "lay" lấy đà, "giu", hoặc [x1, y1, x2, y2] như cubic-bezier; bỏ trống là mềm hai đầu), strength, disabled
đổi theo thời gian: keys {vol: [[giây, dB cộng thêm], ...], cut: [[giây, {left, top, right, bottom}, e], ...], strength: [[giây, 0-100, e], ...] (lớp hiệu ứng, bộ lọc, màu)}, speedRamp: "montage" | "hero" | "bullet" | "jump_cut" | "flash_in" | "flash_out" | [[phần của clip 0-1, tốc độ 0.1-10], ...]
màu: filter, effect, transition (gắn ở clip đứng sau chỗ nối), lut (bộ màu .cube trong Kho chung), lutIntensity, adjust {temp (dương là ấm), tint (dương là hồng), brightness, exposure, contrast, highlights, shadows, whites, blacks, brilliance, vignette: -50 đến 50; saturation: -100 đến 100; sharpen, clarity, grain, fade: 0 đến 100; curves {m, r, g, b: [[vào, ra], ...] từ 0 đến 1}; hsl {do, cam, vang, luc, ngoc, lam, tim, hong: [sắc, đậm nhạt, sáng tối] -100 đến 100}}, stabilize ("light", "mid", "strong", "lock", false), enhance, denoiseVideo, opticalFlow (làm chậm mượt, dùng khi speed dưới 1): true hoặc false
chữ: text, fontFamily, fontSize, color, strokeWidth, strokeColor, bgColor, bold, italic, underline, letterSpacing, wrapWidth (10-100), yPos (0-100), captionAnim (hiệu ứng chữ), motion (mẫu chữ chuyển động, "none" để bỏ)
tiếng: volumeDb, fadeIn, fadeOut, denoise (true, "deep"), dnLevel, voiceEnhance, voiceFx, normalizeLoudness
filter, effect, transition, captionAnim, motion, fontFamily đều nhận mã, tên tiếng Việt hoặc từ khóa

CHỮ: add_text {text, start, duration, + thuộc tính} · batch_captions {captions: [{text, start, duration, + thuộc tính}], + thuộc tính chung, clearExisting} · auto_captions · translate_captions
CẢ LỚP: apply_filter {filterId} · apply_effect {effectId} · apply_transition {transitionId} (cả V1) · set_speed {speed} · trim_silence {minSilenceSec} · update_audio {track: "V1"|"A1"|"all", volumeDb, denoise, voiceEnhance, normalizeLoudness} · cut_range {start, end} (chỉ tách ở hai mốc) · add_bgm {genre, volumeDb, fadeIn, fadeOut} · spectral_denoise
CẢNH CHUYỂN ĐỘNG, DỰNG CẢ VIDEO (tab Mở rộng): dùng cho mọi dạng video, từ giải thích, tin tức, trailer, học tập, podcast, game, ẩm thực, du lịch tới quảng cáo, báo cáo.
list_extras {kind, query, limit}: template (24 cảnh mẫu và các ô chữ), kho (456 mẫu dựng sẵn: 3D, bản đồ, số liệu, chuyển cảnh, giao diện, thẻ tên, người que; thêm id để xem các ô của một mẫu), trade (màu, cặp phông theo ngành), style (296 phong cách), shot (69 cú máy), form (40 dạng video kèm trình tự), tool (mọi công cụ trong tab Công cụ và Mở rộng), pixel (244 hiệu ứng pixel), platform (nền tảng tạo ảnh, video, giọng đã có key và máy chủ MCP đã nối), guide (cách viết html cho cảnh)
create_scene {template, values: {ô: chữ}, style, secs, transparent, images: [mediaId], start | after, track, as}: cảnh mẫu, điền chữ là xong
create_scene {html, secs, transparent, start | after, as}: cảnh do bạn tự viết bằng HTML, CSS, GSAP, SVG, canvas, Three.js; app quay từng khung nên hình sắc nét, chạy đúng mốc. Dùng khi cần hình riêng: hoạt cảnh, bản đồ, sơ đồ, nhân vật, chữ động, 3D. Đọc guide trước lần viết đầu tiên
create_scene {template: "kho:<id>", values, secs, start | after}: mẫu trong kho, app tự tải; thay hết chữ mẫu tiếng Anh bằng nội dung của video. Trước khi tự viết html hãy tìm trong kho
create_scene {html: "mã TSX của Remotion"}: dùng được khi người dùng đã tải Remotion trong Mở rộng, export một component hoặc Root có Composition
create_scene {brief, shot, style, secs}: để AI trong app tự vẽ (cần key trong app)
update_scene {clipId, values | html | ask, style, secs}: sửa cảnh đã đặt, giữ nguyên vị trí · review_scene {clipId | html | template, times: []}: xem thử, trả ảnh sheet và lỗi, không đổi timeline
make_video {scenes: [{kind: "canh", tpl, v: {ô: chữ}, secs, say} | {kind: "clip", media: "v1" (video thứ mấy trong dự án) hoặc "anh1", from, secs, say, over: {tpl, v}}], style, voice: "vi-VN-HoaiMyNeural" | "mimvox:<mã giọng>" | true, music: "không khí nhạc", subs}: dựng trọn video từ phân cảnh bạn viết, kèm giọng đọc, phụ đề, nhạc
make_video {form, brief, style, secs, voice}: để AI trong app lập phân cảnh
run_tool {tool, options, action, clipId, region: {x, y, w, h từ 0 đến 1}}: chạy một công cụ như xóa nền, làm nét, tách giọng, cảnh 3D, hiệu ứng pixel, Manim, bộ lọc FFmpeg, tải video. Xem list_extras {kind: "tool"} để biết mã và tùy chọn. Hai công cụ ra ảnh từ nội dung bạn viết: threads {blocks} (ảnh bài đăng, bình luận kiểu Threads; action "tach" ra từng khối; avatar tự lấy từ kho của người dùng) và anh-tinh-nang {apps, folder, hook} hoặc {slides} (bộ ảnh 3:4). Ảnh vào thẳng Tệp phương tiện, trả mediaId để add_clip. Công cụ báo chưa tải thì nhờ người dùng tải trong tab Mở rộng
ÂM THANH VÀ NHIỀU MÁY, gọi bằng run_tool:
- mimvox {text, voice, speed: 80-130}: đọc lời bằng giọng của người dùng, chạy trên máy họ. Mã giọng xem list_extras {kind: "tool", query: "mimvox"}. Chỉ người dùng mới thêm được giọng mới
- ban-tron {tracks: {"A1": {db, pan: -100 trái đến 100 phải}, "master": {db}}}: âm lượng, trái phải của cả lớp
- cat-jl {sec} (kèm clipId; action "j" tiếng vào trước hình, "l" tiếng ra sau hình): nối hai cảnh nói cho mượt
- nhieu-may {videos: [mediaId của 2-9 video quay cùng lúc]}: khớp tiếng rồi đặt lên V1; action "auto" {least: giây mỗi cảnh} tự đổi máy theo người nói; {cuts: [[giây, số máy từ 1], ...]} đổi máy theo ý bạn; action "off" để bỏ
WEB, SLIDE, BÌA, CAPTION, gọi bằng run_tool:
- web-video {url, device: "dien-thoai" | "may-tinh", secs, stops: "mỗi dòng một cụm chữ cần dừng", to: 10-100, glow}: quay trang web công khai thành cảnh cuộn mượt, nối vào cuối V1; action "anh" chụp cả trang. Không mở được trang cần đăng nhập
- slide-video {file: "đường dẫn .pptx hoặc .pdf", say: [lời từng trang], voice: "free:vi-VN-HoaiMyNeural" | "mimvox:<mã>", secs, back: "mo" | "den" | "trang", turn: "fade" | "slideleft" | "", subs, music}: thành video; bỏ say thì đọc ghi chú trong tệp
- xuat-slide {mode: "bang" | "day"}: phân cảnh trên V1 ra PowerPoint, trả đường dẫn tệp
- anh-bia {title, sub, layout: "duoi" | "tren" | "giua" | "khoi" | "nghieng" | "trai" | "the" | "so", ratio, color, font, time}: ảnh bìa, bỏ time thì app tự chọn khung nét
- tro-ly-viet {mode: "caption", sites: ["tiktok", "facebook", "instagram", "threads", "youtube"], info, tone} hoặc {mode: "kich-ban", brief, form, secs}: AI trong app viết, trả JSON. Bạn tự viết được thì không cần gọi
GIỌNG ĐỌC, LỒNG TIẾNG, KHỚP MÔI, gọi bằng run_tool:
- doc-loi {text, lang, voice: "free:vi-VN-NamMinhNeural" | "mimvox:<mã>", kind: "review" (đọc nhanh, cắt quãng nghỉ) | "ban" | "tin" | "ke" | "thuong", speed: 60-180, gap: 30-600 ms, mood}: đọc lời, đặt ở kim phát (time)
- long-tieng {lang: "en" | "zh" | "ja" | "ko" | "th" | ... | "" giữ nguyên lời, voice, kind, bg: "nhac" giữ nhạc nền | "nho" | "tat", subs: "" | "thay" | "them"} (kèm clipId nếu chỉ một clip): dịch, đọc lại khớp thời gian
- khop-moi {platform: "fal" | "replicate", model} (kèm clipId có mặt người, đã lồng tiếng): tốn tiền, app hỏi người dùng trước
XUẤT KIỂU KHÁC: export_video {format: "gif" | "mp3" | "wav" | "mov-trong" | "webm-trong", onlyLayers: false để giữ cả lớp chính}; hai kiểu sau có nền trong suốt
QUANH NGƯỜI NÓI, đều gọi bằng run_tool (lần đầu app tải mô hình nhỏ; phần nặng được cất lại nên chạy lại rất nhanh):
- dung-reel {cut, subs, fill, zoom, pics, frame, dodge: true | false, music: nhóm nhạc | "khong"}: biến một video nói thô trên V1 thành reel (cắt lặng và ừm à, phụ đề, phóng vào mặt, thẻ ảnh, b-roll từ tệp trong dự án, nhạc tự nhỏ, khung kênh, chữ tránh mặt). Kết quả là clip thường, sửa tiếp được, một lần hoàn tác. Không tự xuất: vẫn phải review_video rồi hỏi người dùng
- nhan-cau {lines: [số thứ tự câu] hoặc count, zoom: 100-160, images: [mediaId]}: phóng vào mặt và bật thẻ ảnh ở câu quan trọng
- nguoi-nho {shape: "tron" | "bo" | "nguoi", at: "duoi-phai"..., size, when: "broll" | "cau", lines, media: [mediaId b-roll]}: người nói thu nhỏ trên b-roll
- sau-nguoi (kèm clipId của chữ, ảnh, video, cảnh, nhãn dán; action "off" để bỏ), hoặc thuộc tính behindPerson: true trong update_clip, add_clip, add_text: lớp nằm sau người ở V1
- anh-quay {images: [mediaId], count, size, secs, radius, tilt, dir, follow}: ảnh quay quanh người, nửa vòng ra sau lưng
- truoc-sau {clips: [mã trước, mã sau], kind: "quet" | "lac" | "giua", dir: "ngang" | "doc", names, labels}: vạch chia trước và sau
- mat-na-ve {points: [[x, y], ...] hoặc mode "ellipse" | "rect" kèm region, feather, invert, chase: true để bám vật} (kèm clipId, time): mặt nạ vẽ tay. Sửa bằng update_clip {cutMask: {feather, invert, kf: [{t, x, y, s, r}]}}, cutMask: false để bỏ
- khung-kenh {kenh: tên đã lưu} hoặc {name, sub, style: "thanh" | "vien" | "goc" | "tin", color, logo: mediaId, bar}, action "save" để lưu kênh: khung cố định cả video
- tranh-mat: dời chữ khỏi khuôn mặt, chạy sau khi đã phóng, đặt khung và chọn cỡ chữ
- goi-chu {style: "nhan-dan" | "hai-vien" | "khoi" | "bang-giay" | "vien-thuoc" | "bong-thoai" | "phat-sang" | "hao-quang" | "chuyen-mau" | "tra-loi", text, name, start, duration, color, color2}: chữ có kiểu sẵn, tra-loi là thẻ trả lời bình luận. Sửa bằng update_clip {text, color, art: {style, color2}}
gen_media {platform, kind: "video" | "image" | "audio", prompt, model, images: [mediaId | "khung"], ratio, secs, mode, voice, extra: {}, name, start | after, addToTimeline}: tạo bằng nền tảng người dùng đã gắn key (Gemini, fal.ai, Kling, Runway, Seedance, Higgsfield, ElevenLabs, HeyGen, nền tảng tự thêm). Tốn tiền của họ nên app hỏi họ trước mỗi lần; ưu tiên cảnh quay thật, kho và create_scene, chỉ tạo khi thật cần. Không hỏi hay nhận key trong đoạn chat
mcp_call {server, tool, args, addToTimeline}: gọi công cụ của máy chủ MCP người dùng đã nối (Blender, DaVinci Resolve, OpenFilm, nền tảng khác). Tra công cụ bằng list_extras {kind: "platform"}. Không thêm được máy chủ mới
learn_style {url | mediaId, name}: rút bảng màu, phông, cách bày từ trang web hoặc ảnh thành phong cách mới, trả mã style. Chỉ học màu và bố cục, không chép hình, chữ, logo

PHÒNG LÀM VIỆC (tự do như viết mã trên máy tính, nhưng chỉ trong thư mục riêng của dự án):
lab {op: "write", file, text} · {op: "read", file, from} · {op: "list"} · {op: "remove", file}
lab {op: "js", code, libs: ["three", "motion"], params, secs}: chạy JavaScript trong trang cách ly có canvas, WebGL, Web Audio. Có sẵn files (await files.list(), text(tên), json(tên), blob(tên), write(tên, chữ | canvas | Blob | mảng byte), wav(tên, [Float32Array trái, phải], 44100)), media (list, await image(mediaId), await video(mediaId), await seek(video, giây), await audio(mediaId)), params, progress(0..1, "chữ"), THREE. Trả về bằng return. Làm video: ghi khung/0001.png, 0002.png... rồi ghép bằng ffmpeg
lab {op: "ffmpeg", args: "-framerate 30 -i khung/%04d.png -i media:<mediaId> -filter_complex \"...\" -map ... -c:v libx264 -pix_fmt yuv420p ra.mp4"}: tệp trong phòng ghi tên, tệp của dự án ghi media:<mediaId>, một tệp ra. Bộ lọc mở tệp khác (movie, subtitles, drawtext...) không dùng được; chữ thì dùng add_text hoặc create_scene
lab {op: "import", file, name, addToTimeline, start | after, + thuộc tính}: đưa ảnh, video, âm thanh vào Tệp phương tiện. Không có mạng, không có lệnh hệ thống
view_media {mediaId | mediaName, times: [] | count, from, to, words}: xem và nghe tư liệu gốc, trả sheet (ảnh ghép có mốc giờ), cuts (chỗ đổi cảnh), sound (độ to, khoảng lặng, vỡ tiếng), words (lời nói theo mốc). Làm trước khi cắt clip lạ
review_draft {from, to, words, ask}: dựng bản nháp nhỏ có tiếng, trả sheet và sound (độ to theo thời gian, lặng, vỡ tiếng, nhạc đè lời, lời nói); ask là câu hỏi để Gemini xem video trả lời. Không ghi vào exports, không thay cho review_video

VIỆC LÂU: thêm "background": true cạnh actions thì chạy nền (chỉ cho lab, view_media, review_draft, gen_media, learn_sample đứng một mình), người dùng và Agent khác vẫn dựng tiếp. Xem tiến độ ở jobs trong state.json; dừng: job {op: "stop", id}; kết quả vẫn nằm ở results/res_<id>.json

NHIỀU AI CÙNG DỰNG: ghi "agent" (tên), "session" (mã phiên cố định) và "rev" (số rev trong state.json lúc đọc) cạnh actions. App chạy lần lượt; rev cũ thì trả stale: true kèm clips mới để làm lại. reserve {tracks: ["T1"] | from, to, minutes}: giữ lớp hoặc khoảng giây cho mình, AI khác sửa vào sẽ bị trả lại; release {} để thôi giữ


NHIỀU SUBAGENT (tới 10 con trỏ chạy cùng lúc): dùng khi video dài, nhiều phần độc lập, hoặc người dùng yêu cầu làm nhanh. Việc nhỏ thì làm một mình, đỡ tốn lượt
1. Agent điều phối dựng khung chung trước (tỷ lệ, lời đọc, thứ tự cảnh), rồi swarm {op: "open", parts: [{worker: "Phụ đề", tracks: ["T1"], task: "..."}, {worker: "Đoạn 1", tracks: ["V1", "V2", "F1"], from: 0, to: 8, task: "..."}, ...], minutes}. Các phần không được chung cả lớp lẫn khoảng giây; app trả workers kèm brief viết sẵn
2. Giao mỗi brief cho một subagent chạy song song (Swarm, subagent hoặc agent manager của Antigravity; subagent của Claude). Mỗi subagent ghi "worker": tên phần cạnh actions, có con trỏ và làn riêng, tự tìm tệp, tải, quay cảnh cùng lúc; app ghi vào dòng thời gian không giẫm nhau. Không mở được subagent thì một AI gửi nhiều lệnh song song, mỗi lệnh một worker
3. Subagent xong thì swarm {op: "done", note}. Agent điều phối xem swarm {}, đủ hết thì swarm {op: "close"}, review_video, sửa chỗ nối, hỏi người dùng. Chỉ Agent điều phối được xuất, đổi dự án, undo, make_video

KINH NGHIỆM: lessons {form: "mã dạng video"}: đọc trước khi dựng, trả những điều người dùng từng sửa ở đúng dạng đó (mã xem list_extras {kind: "form"}, hoặc "chung"). lessons {form, note: "một câu"}: ghi khi người dùng chê, sửa ý hoặc tự chỉnh lại. App cũng tự so bản bạn dựng với bản họ sửa. state.json có userUndid thì họ vừa bỏ cả loạt sửa, hỏi vì sao rồi ghi lại. Xuất video xong thì lessons {form, propose: ["2-4 câu ngắn, làm được ngay"]}: người dùng chọn giữ ở Mở rộng › Cải thiện khả năng rồi mới có hiệu lực

BẢN DỰNG KHÁC NHAU: variant {op: "new", name}: chép bản đang mở thành bản mới và sửa trên bản đó, bản cũ giữ nguyên · {op: "open", name} · {op: "list"} · {op: "remove", name}. compare_variants {}: ảnh ghép của từng bản để người dùng chọn. Muốn đưa 2-3 phương án thì tạo mỗi phương án một bản
NHẬN GU: channel {name}: chọn kênh cho dự án (xem list_extras {kind: "channel"}); state.json có channel thì theo đúng phông, màu, kiểu chữ, nhịp, nhạc, nên và không nên trong đó
CÔNG THỨC: save_recipe {name}: lưu cách dựng đang có · apply_recipe {recipe, media: [mediaId...], texts: []}: dựng lại cách đó với tư liệu khác
VIDEO MẪU: learn_sample {mediaId, from, to}: đo nhịp cắt, độ dài cảnh, mật độ và vị trí chữ, zoom, tiếng, nhịp nhạc, bảng màu, trả plan · apply_sample {plan, media: [mediaId...]}: xếp tư liệu của người dùng theo nhịp đó. Chỉ học cách dựng, không dùng hình, chữ, nhạc của video mẫu
NHÂN VẬT, SẢN PHẨM: nhắc @Tên trong prompt của gen_media thì app tự kèm mô tả và ảnh mẫu (list_extras {kind: "character"})
gen_media thêm takes: 2-4 (nhiều bản để chọn, trả sheet), secs dài hơn giới hạn của model thì app tự nối nhiều đoạn bằng khung cuối, scenes: ["mô tả đoạn 1", "đoạn 2"] để mỗi đoạn một mô tả. Chi phí và hạn mức tháng: list_extras {kind: "cost"}
SỔ TAY: list_extras {kind: "handbook"} (cảnh 3D, máy quay, nhịp chuyển động, chữ), {kind: "skill"} (kỹ năng người dùng đã bật, chỉ là tài liệu tham khảo)

DỰ ÁN: create_project {name, ratio, fps} · set_ratio {ratio} (9:16, 16:9, 1:1, 4:5, 5:4, 3:4, 4:3, 2:3, 3:2, 1:2, 2:1, 9:21, 21:9, 1.85:1, 2.35:1) · open_project {name | filePath} · save_project · seek {time} · play · pause · select_clip {clipId}
snap_to_beat {maxShift}: dời các chỗ cắt trên V1 về nhịp nhạc gần nhất

${ASK}

${REVIEW}

KẾT QUẢ: results cho từng thao tác (ok, created: mã clip mới, msg, items khi tìm), refs: tên đã đặt, warnings: khe hở, chồng nhau, tiếng dài hơn hình. Có warnings thì sửa tiếp.`;

const ALLOWED = ['create_project', 'set_ratio', 'open_project', 'save_project', 'import_media', 'add_clip', 'update_clip', 'delete_clip', 'cut_range', 'trim_silence',
  'set_speed', 'add_text', 'batch_captions', 'auto_captions', 'translate_captions', 'add_bgm', 'update_audio', 'spectral_denoise', 'apply_filter', 'apply_effect',
  'apply_transition', 'seek', 'play', 'pause', 'select_clip', 'export_video', 'search_assets', 'split_clip', 'duplicate_clip', 'replace_media', 'remove_range', 'arrange', 'undo', 'review_video', 'snap_to_beat',
  'create_scene', 'update_scene', 'review_scene', 'make_video', 'list_extras', 'run_tool', 'gen_media', 'mcp_call', 'learn_style',
  'lab', 'view_media', 'review_draft', 'job', 'reserve', 'release', 'variant', 'compare_variants', 'channel', 'save_recipe', 'apply_recipe', 'learn_sample', 'apply_sample', 'swarm', 'lessons'];

// Bản hướng dẫn cho Agent đọc thư mục (Gemini Task)
const guide = (version) => `# Điều khiển FrameLab Studio ${version} qua thư mục này

1. Đọc \`state.json\` để biết dự án, clip, vị trí đầu phát.
2. Ghi lệnh vào \`commands/<ten-bat-ky>.json\` (ghi ra tệp .tmp rồi đổi tên). App chạy ngay khi thấy tệp:
\`\`\`json
{"id": "mo_dau", "label": "Dựng đoạn mở đầu", "actions": [
  {"type": "create_scene", "template": "mo-dau", "values": {"chinh": "Vì sao bầu trời màu xanh?"}, "style": "cuc-quang", "secs": 3, "start": 0, "as": "a"},
  {"type": "add_clip", "mediaName": "bau troi", "as": "b", "after": "$a", "duration": 2, "fit": "cover", "transition": "lia máy mờ"},
  {"type": "add_clip", "asset": "whoosh", "kind": "sfx", "before": "$b", "duration": 0.4},
  {"type": "add_clip", "asset": "vui tươi", "kind": "music", "start": 0, "end": "video", "volumeDb": -14, "fadeOut": 1.5},
  {"type": "add_text", "text": "Tất cả nằm ở ánh sáng", "start": 3.2, "end": 5, "fontFamily": "Bebas", "yPos": 30, "captionAnim": "nảy"}
]}
\`\`\`
3. Đọc \`results/res_<id>.json\` khi tệp xuất hiện.
4. Dựng xong thì gửi \`review_video\`, xem ảnh, sửa, rồi hỏi người dùng trong đoạn chat trước khi xuất (xem mục XEM LẠI RỒI MỚI XUẤT).
Tùy chọn cạnh actions: \`"atomic": true\` trả lại như cũ nếu có thao tác lỗi; \`"stepDelayMs": 0\` chạy nhanh nhất, không có con trỏ.

Cẩm nang và công thức từng dạng video nằm trong \`skill/framelab/SKILL.md\`, đọc trước khi dựng. Cách viết html cho cảnh nằm trong \`XUONG-CANH.md\`.
Danh mục tài nguyên nằm trong thư mục \`kho/\`, mỗi loại một tệp chữ, mỗi dòng một mục (Mã | Tên | Nhóm | Thời lượng). Tìm trong tệp hoặc dùng search_assets.
Gộp nhiều thao tác vào một lệnh, đừng gửi từng thao tác. Không dựng thay bằng ffmpeg ở ngoài app; cần ffmpeg thì dùng lab.

## Các lệnh

${ACTIONS}
`;

module.exports = { ACTIONS, ALLOWED, ASK, guide };
