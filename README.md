# Kho tài nguyên CapCap Studio

Nhánh này chỉ chứa tệp, ứng dụng tải từng tệp khi dùng tới.

| Thư mục | Nội dung | Nguồn | Giấy phép |
|---|---|---|---|
| `nhac/` | Nhạc nền | [FreePD](https://github.com/0lhi/FreePD), [free-sfx-library](https://github.com/Robj1925/free-sfx-library) | CC0 1.0 |
| `am-thanh/` | Hiệu ứng âm thanh | [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit), [free-sfx-library](https://github.com/Robj1925/free-sfx-library) (13 nguồn: soundkit, plinkfx, Kenney, lavender CC0, stargate, barty...) | CC0 1.0, Unlicense |
| `phong/` | 254 phông tiếng Việt | [Google Fonts](https://github.com/google/fonts), danh sách ở `giay-phep/phong-chu.md` | SIL OFL 1.1 |
| `nhan-dan/`, `nhan-dan-dong/` | Nhãn dán 3D tĩnh và động | [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) của Microsoft, bản đóng gói `@lobehub/fluent-emoji-*` | MIT |
| `mo-hinh/isnet.onnx` | Xóa nền ảnh | [DIS / IS-Net](https://github.com/xuebinqin/DIS), bản ONNX từ [rembg](https://github.com/danielgatis/rembg) | Apache 2.0, MIT |
| `mo-hinh/modnet.onnx` | Xóa nền video người | [MODNet](https://github.com/ZHKKKe/MODNet) | Apache 2.0 |
| `mo-hinh/upscale.onnx` | Làm nét ảnh | [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | BSD 3-Clause |
| `mo-hinh/migan.onnx` | Xóa vật thể | [MI-GAN](https://github.com/Picsart-AI-Research/MI-GAN) | MIT |
| `mo-hinh/yunet.onnx` | Tìm khuôn mặt | [YuNet](https://github.com/opencv/opencv_zoo) | MIT |
| `mo-hinh/vocals.onnx`, `accompaniment.onnx` | Tách giọng | [Spleeter](https://github.com/deezer/spleeter), bản ONNX từ [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | MIT, Apache 2.0 |
| `mo-hinh/ort.wasm` | Bộ chạy mô hình | [ONNX Runtime](https://github.com/microsoft/onnxruntime) | MIT |

Nhạc và âm thanh đã được chuyển sang OGG, cân âm lượng, cắt còn tối đa 2 phút 30 giây. Trọng số mô hình lưu dạng 16 bit cho nhẹ.
