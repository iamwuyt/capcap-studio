# Công thức dựng trong FrameLab

Mỗi khối là một hoặc nhiều lượt gửi `actions`. Thay mã tệp, chữ, số giây theo dự án thật.

## Video nói thành reel

```json
[{"type": "set_ratio", "ratio": "9:16"},
 {"type": "add_clip", "mediaId": "<video nói>", "track": "V1", "start": 0, "fit": "cover", "as": "noi"},
 {"type": "run_tool", "tool": "dung-reel", "options": {"cut": true, "subs": true, "zoom": true, "pics": true}}]
```
Sau đó: `nhan-cau` cho 2 đến 4 câu hay nhất, `goi-chu` cho tiêu đề mở đầu, `tranh-mat`, rồi xem lại.

## Sản phẩm, xe, đồ ăn: nhiều cảnh quay, không lời

1. `view_media` từng clip, ghi đoạn đẹp.
2. Cảnh mạnh nhất đặt đầu. Gửi một loạt:
```json
[{"type": "add_clip", "mediaId": "<a>", "track": "V1", "start": 0, "trimStart": 2.1, "duration": 1.6, "fit": "cover", "as": "a"},
 {"type": "add_clip", "mediaId": "<b>", "track": "V1", "after": "$a", "trimStart": 0.4, "duration": 2, "fit": "cover", "as": "b"},
 {"type": "add_clip", "asset": "năng động", "kind": "music", "start": 0, "end": "video", "volumeDb": -8, "fadeOut": 1.5, "as": "nhac"},
 {"type": "snap_to_beat"}]
```
3. Chữ thông số ngắn theo từng cảnh (chỉ dùng số người dùng cho), cảnh cuối là tên và liên hệ.

## Không có tư liệu: giải thích, mẹo, tin tức, học tập

```json
[{"type": "list_extras", "kind": "form", "query": "mẹo"},
 {"type": "list_extras", "kind": "template"}]
```
Rồi `make_video` với phân cảnh tự viết, mỗi cảnh một ý, lời đọc nằm trong `say`:
```json
[{"type": "make_video", "style": "bento", "voice": "vi-VN-HoaiMyNeural", "subs": true, "music": "nhẹ nhàng", "scenes": [
  {"kind": "canh", "tpl": "mo-dau", "v": {"chinh": "3 lỗi làm pin nhanh chai"}, "secs": 3, "say": "Ba lỗi này làm pin xe của bạn nhanh chai."},
  {"kind": "canh", "tpl": "danh-sach", "v": {"chinh": "Ba lỗi hay gặp", "y": ["Sạc qua đêm", "Để cạn pin", "Sạc khi còn nóng"]}, "secs": 6, "say": "Một, sạc qua đêm. Hai, để cạn hẳn. Ba, sạc ngay khi pin còn nóng."}]}]
```
Cần hình riêng: tìm `list_extras {kind: "kho", query}` trước, không có thì `create_scene {html}`.

## Review nhanh bằng giọng đọc

1. Viết lời: câu mở đầu dưới 12 từ, mỗi ý một câu ngắn.
2. `run_tool doc-loi {text, kind: "review", voice}` từng đoạn, đặt `time` nối nhau. Kiểu `review` đọc nhanh và cắt quãng nghỉ.
3. Đặt cảnh theo độ dài từng đoạn lời, `auto_captions` cho lớp giọng, nhạc nhỏ dưới -20 dB.

## Lồng tiếng sang thứ tiếng khác

```json
[{"type": "run_tool", "tool": "long-tieng", "options": {"lang": "en", "bg": "nhac", "subs": "thay", "kind": "thuong"}}]
```
Nghe lại bằng `review_draft {words: true}`. Mặt người chiếm khung lớn thì hỏi người dùng có muốn `khop-moi` không (tốn tiền).

## PowerPoint, PDF thành video

`run_tool slide-video {file, say: ["lời trang 1", "lời trang 2"], voice, back: "mo"}`. Tự viết `say` theo nội dung trang, không đọc y nguyên gạch đầu dòng.

## Giới thiệu trang web, phần mềm

`run_tool web-video {url, device, secs, stops: "chữ 1\nchữ 2"}` cho từng ý. Thêm tiêu đề trước mỗi cảnh, lời đọc nói lợi ích. Trang cần đăng nhập thì nhờ người dùng quay màn hình.

## Podcast, hội thảo dài

1. `auto_captions`, `run_tool cau-vap`, `trim_silence`.
2. `run_tool clip-ngan {len: "30"}` action `find`, chọn đoạn trọn ý, xem lại, hỏi người dùng, rồi action `run` kèm `userSaid` để xuất từng clip.
3. Nhiều góc máy: `run_tool nhieu-may {videos}` rồi action `auto`.

## So sánh trước và sau

`run_tool truoc-sau {clips: [trước, sau], kind: "quet", names: true}`. Giữ cùng góc, cùng cỡ.

## Top danh sách, xếp hạng

Mẫu `xep-hang` đếm ngược, số 1 giữ lâu nhất. Ảnh bìa bố cục `so` để con số thật lớn.

## Song ngữ, học ngoại ngữ

`auto_captions`, `run_tool song-ngu`, tô từ khóa bằng `tu-khoa`. Câu mẫu đọc hai lần, lần hai chậm hơn (`doc-loi {speed: 80}`).

## Theo video mẫu

`learn_sample {mediaId}` → xem `plan` → `apply_sample {plan, media: [...]}`. Chỉ học nhịp và cách dựng, không lấy hình, chữ, nhạc của mẫu.

## Xuất kiểu khác

Chữ và lớp trên nền trong suốt: `export_video {format: "mov-trong"}`. Ảnh động: `"gif"`. Chỉ tiếng: `"mp3"`. Nhiều tỉ lệ: `run_tool nhieu-ti-le` kèm `userSaid`. Kiểu nào cũng phải xem lại và hỏi trước.

## Người dùng nói gì thì sửa gì

| Họ nói | Lệnh |
|---|---|
| Nhạc to quá, lấn lời | `update_clip` lớp nhạc `volumeDb: -20`, hoặc `run_tool ha-nhac` |
| Chữ khó đọc | tăng `fontSize`, `strokeWidth: 4`, hoặc `bgColor`; giảm số chữ |
| Chữ che mặt | `run_tool tranh-mat`, hoặc đổi `yPos` |
| Chậm, chán | rút `duration` từng cảnh, `trim_silence`, bỏ cảnh trùng ý |
| Nhanh quá, rối | tăng `duration`, bỏ bớt hiệu ứng, chuyển cảnh |
| Lệch nhạc | `snap_to_beat {}` |
| Màu xấu, tối | `adjust {exposure, contrast, temp}`, `run_tool can-mau`, `apply_filter` |
| Rung | `update_clip {stabilize: true}` hoặc nhắc bật Ổn định hình ảnh |
| Tiếng ồn | `update_audio {denoise: true, voiceEnhance: true}`, nặng thì `run_tool tach-giong` |
| Bỏ đoạn từ giây A tới B | `remove_range {start, end, ripple: true}` |
| Đổi nhạc | `replace_media` lớp nhạc với `asset` mới, giữ âm lượng |
| Thêm tên, chức danh | mẫu cảnh thẻ tên trong kho, `transparent: true` |
| Làm vài phương án | `variant {op: "new"}` mỗi hướng một bản, `compare_variants` |
| Bỏ hết đi, làm lại | `variant {op: "new"}` rồi dựng trên bản mới, bản cũ còn nguyên |

## 40 dạng video và trình tự

Mã dạng dùng cho `lessons {form}` và `make_video {form}`.

**Mạng xã hội**

- `meo` Mẹo nhanh, khoảng 20 giây. One promise, three to four quick tips, one line each, end with a question. Mẫu cảnh: `mo-dau`, `danh-sach`, `trich-dan`, `ket`
- `xep-hang` Xếp hạng, top list, khoảng 30 giây. Count down from the last to number one, one surprising fact per item, hold number one longest. Mẫu cảnh: `mo-dau`, `xep-hang`, `ket`
- `do-vui` Đố vui, khoảng 20 giây. Question, three or four options, visible countdown, clear answer with one line of why. Mẫu cảnh: `do-vui`, `ket`
- `chu-nhip` Chữ theo nhịp, khoảng 12 giây. Pure kinetic type: short phrases, a new picture on every beat, no filler words. Mẫu cảnh: `chu-lon`, `ket`
- `tin-nhan` Kể chuyện bằng tin nhắn, khoảng 25 giây. A story told only through chat bubbles, one twist near the end. Mẫu cảnh: `chu-lon`, `tin-nhan`, `ket`
- `truoc-sau` Trước và sau, khoảng 15 giây. Show the result for one blink, go back to the start, then reveal slowly. Mẫu cảnh: `mo-dau`, `truoc-sau`, `danh-sach`, `ket`
- `thu-thach` Thử thách, khoảng 30 giây. State the rule and the stake, show progress by day or attempt, end on the honest result. Mẫu cảnh: `mo-dau`, `clip`, `so-lon`
- `vlog` Một ngày của tôi, khoảng 40 giây. Real clips in time order, short handwritten labels with the hour, warm and personal. Mẫu cảnh: `clip`, `trich-dan`
- `meme` Hài, meme, khoảng 12 giây. Set up in one line, reaction lands on or just after the punchline, never before. Mẫu cảnh: `chu-lon`, `clip`

**Bán hàng**

- `san-pham` Giới thiệu sản phẩm, khoảng 25 giây. Problem first, product as the answer, three facts that can be checked, one action. Mẫu cảnh: `mo-dau`, `san-pham`, `thong-so`, `ket`
- `khuyen-mai` Khuyến mãi, khoảng 15 giây. Offer in the first second, old and new price, real deadline and conditions. Mẫu cảnh: `chu-lon`, `san-pham`, `gia`, `ket`
- `danh-gia` Đánh giá, so sánh, khoảng 35 giây. Same criteria for both sides, say who each one suits, name one weakness. Mẫu cảnh: `mo-dau`, `so-sanh`, `clip`, `danh-sach`, `ket`
- `khach-hang` Lời khách hàng, khoảng 20 giây. Only words the customer really said, their name and context, a photo or clip of them. Mẫu cảnh: `trich-dan`, `clip`, `so-lon`, `ket`
- `ra-mat` Nhá hàng, ra mắt, khoảng 15 giây. Hide the full product until the last third, three tiny shots, black beat, name and date. Mẫu cảnh: `chu-lon`, `anh-noi`, `san-pham`, `ket`
- `mon-an` Món ăn, quán xá, khoảng 20 giây. Texture and sound first, name the dish, price and address must be readable. Mẫu cảnh: `clip`, `mo-dau`, `anh-noi`, `ket`
- `nha-dat` Nhà đất, phòng thuê, khoảng 30 giây. Walk through in the order a visitor would, size and price on screen, no exaggeration. Mẫu cảnh: `mo-dau`, `clip`, `thong-so`, `ket`

**Kiến thức**

- `giai-thich` Giải thích khái niệm, khoảng 45 giây. Start from a question a beginner has, one idea per scene, one concrete everyday comparison, recap. Mẫu cảnh: `mo-dau`, `ve`, `quy-trinh`, `so-sanh`, `trich-dan`
- `huong-dan` Hướng dẫn từng bước, khoảng 40 giây. Show the finished result first, number every step, one action per step. Mẫu cảnh: `mo-dau`, `quy-trinh`, `clip`, `danh-sach`, `ket`
- `tu-vung` Học từ vựng, ngoại ngữ, khoảng 30 giây. One word per card with sound, meaning and a natural sentence, quick test at the end. Mẫu cảnh: `mo-dau`, `tu-vung`, `do-vui`
- `so-lieu` Kể chuyện bằng số liệu, khoảng 30 giây. One finding per chart, headline says the finding, always name the source. Mẫu cảnh: `mo-dau`, `bieu-do`, `so-lon`, `trich-dan`
- `lich-su` Lịch sử, dòng thời gian, khoảng 40 giây. Move year by year, one picture per year, end with why it matters today. Mẫu cảnh: `mo-dau`, `thoi-gian`, `anh-noi`, `trich-dan`
- `sach` Tóm tắt sách, phim, khoảng 35 giây. Who it is for, three ideas, one short quote with the author name, an honest opinion. Mẫu cảnh: `mo-dau`, `danh-sach`, `trich-dan`, `ket`
- `khoa-hoc` Khoa học trực quan, khoảng 45 giây. Build the picture part by part, label what moves, scale comparisons people can feel. Mẫu cảnh: `mo-dau`, `ve`, `so-lon`, `trich-dan`
- `suc-khoe` Sức khỏe, thói quen, khoảng 25 giây. Only general advice with a named source, no promises of cure, tell when to see a doctor. Mẫu cảnh: `mo-dau`, `danh-sach`, `so-lon`, `ket`

**Tin tức, giải trí**

- `tin-nhanh` Tin nhanh, khoảng 25 giây. Who, what, where, when in the first two sentences, neutral words, source on screen. Mẫu cảnh: `mo-dau`, `clip`, `danh-sach`, `ket`
- `the-thao` Thể thao, kết quả, khoảng 20 giây. Score first, key moment twice (normal and slow), one deciding number. Mẫu cảnh: `so-lon`, `clip`, `so-sanh`, `ket`
- `trailer` Trailer phim, khoảng 30 giây. Three acts: calm world, threat, rush of cuts, title after a black beat. Mẫu cảnh: `chu-lon`, `clip`, `anh-noi`, `mo-dau`
- `loi-hat` Lời bài hát, khoảng 30 giây. Words arrive exactly when sung, chorus bigger than verse, one visual motif. Mẫu cảnh: `mo-dau`, `loi-hat`
- `podcast` Cắt podcast, phỏng vấn, khoảng 40 giây. Open on the strongest sentence, then show who speaks, big captions. Mẫu cảnh: `trich-dan`, `song-giong`, `clip`, `ket`
- `game` Khoảnh khắc game, khoảng 20 giây. Best play first, slow the decisive half second, counters and hit marks. Mẫu cảnh: `clip`, `so-lon`, `ket`
- `kinh-di` Kể chuyện ma, bí ẩn, khoảng 45 giây. Slow start, details that do not fit, silence before the turn, open ending. Mẫu cảnh: `chu-lon`, `ve`, `ket`

**Công việc**

- `cong-ty` Giới thiệu công ty, khoảng 45 giây. What we do in one sentence, proof with numbers, people at work, how to reach us. Mẫu cảnh: `mo-dau`, `clip`, `thoi-gian`, `so-lon`, `ket`
- `su-kien` Tổng kết sự kiện, khoảng 40 giây. Energy of the crowd, three highlights, thanks, invitation to the next one. Mẫu cảnh: `mo-dau`, `anh-noi`, `clip`, `so-lon`, `ket`
- `tuyen-dung` Tuyển dụng, khoảng 25 giây. Role, place and pay range first, what a day looks like, how to apply. Mẫu cảnh: `mo-dau`, `danh-sach`, `clip`, `ket`
- `bao-cao` Báo cáo, slide động, khoảng 60 giây. Conclusion first, one chart per slide, next steps with owner and date. Mẫu cảnh: `mo-dau`, `bieu-do`, `so-sanh`, `quy-trinh`, `ket`
- `ung-dung` Demo ứng dụng, web, khoảng 30 giây. The job to be done, three clicks, the result, no feature that does not exist. Mẫu cảnh: `mo-dau`, `clip`, `quy-trinh`, `ket`

**Cá nhân**

- `du-lich` Du lịch, khoảng 35 giây. Place name big, best view early, cost and best time to go. Mẫu cảnh: `mo-dau`, `clip`, `anh-noi`, `danh-sach`, `ket`
- `ky-niem` Kỷ niệm, sinh nhật, cưới, khoảng 40 giây. Slow, few words, photos breathe for two seconds or more, a wish at the end. Mẫu cảnh: `mo-dau`, `anh-noi`, `trich-dan`
- `ho-so` Hồ sơ cá nhân, khoảng 30 giây. Who I am in one line, three works with results, how to contact. Mẫu cảnh: `mo-dau`, `anh-noi`, `danh-sach`, `ket`
- `cau-hay` Câu nói hay, khoảng 10 giây. One sentence, one picture, silence around it. Mẫu cảnh: `trich-dan`
