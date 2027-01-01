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

## {{COUNT}} dạng video và trình tự

Mã dạng dùng cho `lessons {form}` và `make_video {form}`.

{{FORMS}}
