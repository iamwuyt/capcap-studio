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
| Phông chữ trong `assets/fonts-them` | bản rút gọn, đã đổi tên | SIL Open Font License 1.1 | Google Fonts, danh sách trong `assets/fonts-them/GIAY-PHEP.md` |
| Nhạc nền trong `assets/library/music` | FreePD | CC0 1.0 | https://freepd.com (Kevin MacLeod, Alexander Nakarada, Bryan Teoh, Rafael Krux và các tác giả khác) |
| Hiệu ứng âm thanh trong `assets/library/sfx` | gói npm `media-cut-workbench-sounds-sfx` 0.1.0 | CC0 1.0 | Kenney, Ben Burnes, The Motion Monkey, Wyzowl, code4fukui và các tác giả khác |
| Nhãn cảm xúc trong `assets/library/stickers` | Fluent Emoji 3D | MIT, © Microsoft Corporation | https://github.com/microsoft/fluentui-emoji |
| Ảnh bìa trong `assets/covers`, ảnh minh họa `assets/sample-*.jpg` | ảnh chụp thật, đã thu nhỏ | CC0 1.0, giấy phép Unsplash, giấy phép Pexels | Ivan Fonin (CC0); Ashim D'Silva, Luca Bravo, Nattu Adnan, Rob Bye, Tj Holowaychuk, Carmine De Fazio, Jay Ruzesky, Jonas Nilsson Lee, Julia Craice, Martin Adams, Mr. Lee, Pablo García Saldaña, Ryan Schroeder, SpaceX, Viktor Forgacs, Leigh Kendell và các tác giả khác qua bộ hình nền của elementary OS; bộ ảnh thử Kodak Photo CD (dùng tự do) |
| ONNX Runtime Web trong `renderer/vendor` | 1.31.1 | MIT, © Microsoft Corporation | https://github.com/microsoft/onnxruntime |

Kho tài nguyên và mô hình AI nằm ở nhánh `kho-tai-nguyen`, chỉ tải về máy khi dùng tới. Nguồn và giấy phép của từng phần ghi trong [README của nhánh đó](https://github.com/iamwuyt/capcap-studio/blob/kho-tai-nguyen/README.md): nhạc và âm thanh CC0, nhãn dán MIT, mô hình IS-Net, MODNet, Real-ESRGAN, MI-GAN, YuNet, Spleeter theo Apache 2.0, MIT hoặc BSD.

Ảnh và video Pixabay, âm thanh Freesound tìm bằng khóa riêng của người dùng, theo điều khoản của hai trang này. API Freesound miễn phí cho mục đích phi thương mại.

Nhạc tìm online qua Openverse không đi kèm ứng dụng; mỗi bài giữ giấy phép riêng (CC0, phạm vi công cộng hoặc CC BY).

## Fluent Emoji (MIT)

MIT License. Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## FFmpeg và FFprobe (GPL-3.0)

CapCap Studio gọi `ffmpeg` và `ffprobe` như hai chương trình riêng qua dòng lệnh, không liên kết thư viện của chúng vào ứng dụng. Hai tệp chạy này được biên dịch với `--enable-gpl --enable-version3`, vì vậy khi phát hành bộ cài có kèm chúng, người phát hành phải:

1. Gửi kèm tệp thông báo này và toàn văn GPL-3.0. Toàn văn nằm trong `node_modules/ffmpeg-static/LICENSE` của bộ cài và tại https://www.gnu.org/licenses/gpl-3.0.txt.
2. Cho người nhận biết nơi lấy mã nguồn tương ứng của đúng phiên bản, theo các liên kết ở bảng trên.
3. Không đặt thêm hạn chế nào lên quyền sao chép, sửa đổi và phân phối lại hai tệp đó.

FFmpeg là nhãn hiệu của Fabrice Bellard. CapCap Studio không liên kết với dự án FFmpeg.
