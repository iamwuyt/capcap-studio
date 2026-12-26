# Thành phần bên thứ ba

Mã nguồn CapCap Studio dùng giấy phép MIT (xem `LICENSE`). Các thành phần dưới đây giữ giấy phép riêng của tác giả.

| Thành phần | Phiên bản | Giấy phép | Mã nguồn |
|---|---|---|---|
| ffmpeg-static (gói npm) | 5.3.0 | GPL-3.0-or-later | https://github.com/eugeneware/ffmpeg-static |
| FFmpeg (tệp `ffmpeg.exe` đi kèm) | bản phát hành `b6.1.1` | GPL-3.0-or-later | https://ffmpeg.org/download.html, https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1 |
| ffprobe-static (gói npm) | 3.1.0 | MIT (phần vỏ JavaScript) | https://github.com/joshwnj/ffprobe-static |
| FFprobe (tệp `ffprobe.exe` đi kèm) | 4.0.2 | GPL-3.0-or-later | https://ffmpeg.org/releases/ffmpeg-4.0.2.tar.xz |
| Electron | 32.x | MIT | https://github.com/electron/electron |
| Phông chữ phụ đề trong `assets/fonts` | bản rút gọn, đã đổi tên | SIL Open Font License 1.1 | Danh sách tác giả và nguồn trong `assets/fonts/OFL.txt` |

## FFmpeg và FFprobe (GPL-3.0)

CapCap Studio gọi `ffmpeg` và `ffprobe` như hai chương trình riêng qua dòng lệnh, không liên kết thư viện của chúng vào ứng dụng. Hai tệp chạy này được biên dịch với `--enable-gpl --enable-version3`, vì vậy khi phát hành bộ cài có kèm chúng, người phát hành phải:

1. Gửi kèm tệp thông báo này và toàn văn GPL-3.0. Toàn văn nằm trong `node_modules/ffmpeg-static/LICENSE` của bộ cài và tại https://www.gnu.org/licenses/gpl-3.0.txt.
2. Cho người nhận biết nơi lấy mã nguồn tương ứng của đúng phiên bản, theo các liên kết ở bảng trên.
3. Không đặt thêm hạn chế nào lên quyền sao chép, sửa đổi và phân phối lại hai tệp đó.

FFmpeg là nhãn hiệu của Fabrice Bellard. CapCap Studio không liên kết với dự án FFmpeg.
