# CapCap Studio — Trình dựng video cục bộ FFmpeg và AI Gemini + Groq

## Tính năng nổi bật
- Giao diện tiếng Việt chuẩn bố cục dọc 9:16 với cột Trình phát cao toàn màn hình bên phải, 11 tab công cụ bên trái, bảng Chi tiết và Inspector ở giữa, Dòng thời gian đa track bên dưới.
- Tích hợp động cơ **FFmpeg** cục bộ, hỗ trợ cắt, tách, ghép, chỉnh tốc độ, lọc ồn, chỉnh màu, gắn phụ đề SRT và xuất H.264, HEVC, tận dụng tăng tốc phần cứng AMD AMF, NVIDIA NVENC hoặc Intel QSV nếu máy hỗ trợ.
- Trung tâm **AI Gemini và Groq**: nhập API Key, kiểm tra kết nối trực tiếp, quét toàn bộ model đang khả dụng trên key và tự động gán model tối ưu cho từng tính năng AI gồm Phụ đề tự động, Kịch bản, Phân tích khung hình, Tạo ảnh AI và Đọc văn bản thành giọng nói.

- Thư viện tích hợp sẵn: 35 bài nhạc nền, 192 hiệu ứng âm thanh, 331 nhãn dán; tìm thêm nhạc miễn phí qua Openverse. Bài có nhãn **Ghi nguồn** cần ghi tên tác giả khi đăng.
- Quay màn hình, cửa sổ hoặc vùng chọn, đổi nguồn ngay khi đang quay, kèm micro, tiếng máy và webcam.
- Điều khiển bằng Gemini Task hoặc Claude Desktop: **Cài đặt › Agent › Kết nối Claude**.
- Video xuất ra mặc định nằm ở `Video-xuat` trong thư mục dự án, đổi được trong **Cài đặt › Bản nháp**.
- **250 mẫu mở rộng:** 50 hiệu ứng, 50 chuyển tiếp, 50 bộ lọc màu, 50 hiệu ứng chữ, 50 Motion Graphics; ô mẫu chạy thật, xuất khớp bản xem trước.
- **Tách câu:** tab Chú thích cắt câu dài thành câu 2–3, 4–6 hoặc 7–9 chữ, giữ đúng nhịp lời.
- **Motion Graphics:** tab Văn bản có mẫu chữ động dựng sẵn; AI chia chữ lớn và dòng phụ theo nội dung, áp cho một chữ hoặc cả lớp.

## Yêu cầu trên Windows để đóng gói .exe
- Cài sẵn **Node.js 18 trở lên** từ trang chủ nodejs.org.

## 1 lệnh PowerShell đóng gói thành file .exe
Mở PowerShell ngay trong thư mục giải nén của CapCap và chạy:

```powershell
powershell -ExecutionPolicy Bypass -File .\build-capcap.ps1
```

Hoặc chạy trực tiếp 1 dòng không cần gọi file script:

```powershell
npm install; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { $env:CSC_IDENTITY_AUTO_DISCOVERY="false"; npx electron-builder --win --x64 }
```

File cài đặt `CapCap-Setup-<phiên bản>.exe` và bản chạy ngay `CapCap.exe` sẽ nằm trong thư mục `dist`.

## Tải bản cài và cập nhật
- Tải bản mới nhất tại [Releases](https://github.com/iamwuyt/capcap-studio/releases/latest).
- Bộ cài chưa có chứng chỉ số nên Windows SmartScreen có thể cảnh báo: bấm **More info**, rồi chọn **Run anyway**.
- Mỗi lần nhánh `main` có thay đổi, GitHub tự kiểm thử, đóng gói `.exe` và phát hành bản mới. Ứng dụng tự báo, bấm **Cập nhật** rồi thoát ra vào lại.
- Từ v1.8.1, ứng dụng chỉ tải gói cập nhật nhẹ (khoảng 50 MB, không có tệp `.exe`). Chỉ khi đổi Electron, FFmpeg hoặc phông chữ mới cần tải lại bộ cài đầy đủ.

## Giới hạn đã biết
- Hiệu ứng phủ như mưa, tuyết hiện chỉ có ở bản xem trước, chưa có trong video xuất ra.
- Tua ngược clip dài tốn nhiều RAM. Nên cắt ngắn clip trước khi tua ngược.
