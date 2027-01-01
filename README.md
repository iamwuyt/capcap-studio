# FrameLab Studio

## Tính năng nổi bật
- Giao diện tiếng Việt chuẩn bố cục dọc 9:16 với cột Trình phát cao toàn màn hình bên phải, 10 tab công cụ bên trái, bảng Chi tiết và Inspector ở giữa, Dòng thời gian đa track bên dưới.
- Tích hợp động cơ **FFmpeg** cục bộ, hỗ trợ cắt, tách, ghép, chỉnh tốc độ, lọc ồn, chỉnh màu, gắn phụ đề SRT và xuất H.264, HEVC, tận dụng tăng tốc phần cứng AMD AMF, NVIDIA NVENC hoặc Intel QSV nếu máy hỗ trợ.
- Trung tâm **AI Gemini và Groq**: nhập API Key, kiểm tra kết nối trực tiếp, quét toàn bộ model đang khả dụng trên key và tự động gán model tối ưu cho từng tính năng AI gồm Phụ đề tự động, Kịch bản, Phân tích khung hình, Tạo ảnh AI và Đọc văn bản thành giọng nói.

- Thư viện tích hợp sẵn: 35 bài nhạc nền, 192 hiệu ứng âm thanh, 331 nhãn dán; **kho trên GitHub thêm 8.615 tệp** (154 bài nhạc, 6.358 âm thanh, 1.357 nhãn dán tĩnh, 537 nhãn dán động, 209 phông), chỉ tải khi dùng tới. Tìm thêm nhạc qua Openverse, ảnh và video qua **Pixabay**, âm thanh qua **Freesound** (hai nơi sau cần gắn key miễn phí). Bài có nhãn **Ghi nguồn** cần ghi tên tác giả khi đăng.
- Quay màn hình, cửa sổ hoặc vùng chọn, đổi nguồn ngay khi đang quay, kèm micro, tiếng máy và webcam.
- Điều khiển bằng Gemini Task, Claude Desktop hoặc Antigravity: **Cài đặt › Agent › Nối AI**.
- Video xuất ra mặc định nằm ở `Video-xuat` trong thư mục dữ liệu, đổi được trong **Cài đặt › Bản nháp**. Thư mục dữ liệu gồm: `Du-an` (dự án), `Video-xuat`, `Kho-chung`, `Tai-nguyen` (tệp app tải về và tạo ra), `He-thong` (xem nhẹ, thùng rác, cập nhật, sao lưu, các bản trước, phòng AI, bản nháp), `connect-bridge`. Bản cũ được xếp lại một lần khi mở app, đường dẫn trong dự án được sửa theo.
- **Đổi tên từ CapCap (v1.34):** thư mục `CapCap` được đổi thành `FrameLab` ở lần mở đầu và để lại lối tắt ở chỗ cũ; dự án `.capcap` vẫn mở và lưu bình thường, dự án mới có đuôi `.framelab`.
- **1.588 mẫu:** 308 hiệu ứng, 300 chuyển tiếp, 300 bộ lọc màu, 300 hiệu ứng chữ, 380 Motion Graphics; tìm theo tên hoặc lọc theo nhóm; rê chuột vào ô mẫu để xem chạy thử, xuất khớp bản xem trước.
- **Màu phim:** mô phỏng Fujifilm, Kodak, CineStill, Agfa, Lomography, Polaroid, Ilford và nhiều loại khác, cùng nhóm điện ảnh và vintage. Đây là màu tự dựng theo đặc tính từng loại, không phải LUT của hãng; tên phim thuộc về chủ sở hữu.
- **Tab Công cụ (43 công cụ):** xóa nền ảnh và video, làm nét ảnh, xóa vật thể, làm mờ mặt, chữ sau người, chữ bám vật, viền quanh người, chia ô, cân màu; tách giọng, hạ nhạc khi có lời, nhạc AI, đổi giọng, tiếng chuyển cảnh, cắt nhạc vừa video, sóng nhạc; SRT, song ngữ, tô từ khóa, emoji theo lời, khớp lời bài hát, sửa video qua lời, bỏ tiếng ừm à; ảnh theo nhịp, mẫu dự án, tạo loạt từ Excel, bộ thương hiệu, clip ngắn, xuất nhiều tỉ lệ.
- **Dựng chuyên sâu:** đường cong giữa hai keyframe (7 kiểu có sẵn hoặc kéo tay), keyframe cho cắt khung, âm lượng, cường độ lớp hiệu ứng; vẽ tay đường tốc độ; đường cong màu RGB, chỉnh riêng 8 màu, biểu đồ sóng, RGB, vectơ; nút hút màu cạnh mọi ô chọn màu.
- **Âm thanh:** kéo đường âm lượng ngay trên clip (Ctrl + bấm để thêm điểm), bàn trộn có cột đo, trái phải, nghe riêng từng lớp (nút S), cắt J và L.
- **Nhiều máy quay (tab Công cụ):** chọn 2 đến 9 video quay cùng lúc, app khớp theo tiếng; bấm hình hoặc phím 1–9 để đổi máy khi đang phát, hoặc tự đổi theo người nói.
- **Quanh người nói (tab Công cụ, Văn bản › Gói chữ, bảng Chi tiết):** đặt mọi lớp sau người, ảnh quay quanh người, người thu nhỏ trên b-roll, vạch trước và sau, mặt nạ vẽ tay bám theo vật, phóng vào mặt và thẻ ảnh ở câu quan trọng, khung kênh lưu lại dùng cho video sau, chữ tự tránh mặt, gói chữ có kiểu sẵn và thẻ trả lời bình luận. **Dựng reel từ video nói** làm trọn các bước này bằng một nút, không có key AI vẫn chạy. Người đã tách và khuôn mặt đã tìm được cất trong thư mục đệm nên lần sau dùng lại ngay.
- **Tab Mở rộng (mã nguồn mở tích hợp):** 499 chuyển tiếp GL Transitions, 244 hiệu ứng PixelFX, chữ và cảnh 3D bằng three.js, cắt khoảng lặng, phân tích nhạc, bộ lọc FFmpeg tự viết hoặc nhờ AI viết. Bấm mới tải: yt-dlp, Whisper, WhisperX, Real-ESRGAN, Manim. Mọi thứ tạo ra nằm ngay trong Tệp phương tiện của dự án.
- **Dựng cả video:** chọn dạng video (40 dạng: tin tức, giảng bài, công thức nấu ăn, du lịch, giới thiệu sản phẩm, lyric, vlog...), phong cách (197 kiểu) và nhập ý tưởng hoặc thả clip, ảnh có sẵn; app chia cảnh, vẽ cảnh, ghép clip, đọc lời, phụ đề, nhạc. Không có key AI vẫn dựng được từ cảnh mẫu.
- **Xưởng cảnh:** 24 cảnh mẫu và cảnh do AI viết bằng HTML (kiểu HyperFrames, GSAP, three.js), chụp từng khung thành clip. AI tự xem lại khung hình và tự sửa tối đa ba lượt; clip cảnh trên timeline mở lại sửa được. Mã cảnh chạy trong khung cách ly, không đọc được tệp trên máy và không ra mạng.
- **Chỉ vào hình để sửa:** trong AI Editor bấm nút ngắm, chạm vào chỗ cần sửa rồi gõ yêu cầu.
- **Claude API:** nhập key Claude trong Cài đặt để AI Editor và Xưởng cảnh dùng Claude. Agent (Gemini Task, Claude Desktop) gọi được toàn bộ Mở rộng: `list_extras`, `run_tool`, `create_scene`, `update_scene`, `review_scene`, `make_video`.
- **Nền tảng tạo ảnh, video, giọng (tab Mở rộng › Nền tảng):** Google Gemini (Omni Flash, Nano Banana), fal.ai, Replicate, Kling, Runway, Seedance (BytePlus), Higgsfield, ElevenLabs, HeyGen; nền tảng khác thì dán lệnh cURL trong tài liệu của họ. Key do bạn tự tạo, mã hóa trên máy, chỉ gửi tới đúng nền tảng đó; nền tảng tính tiền trên tài khoản của bạn.
- **Kết nối (tab Mở rộng › Kết nối):** Blender MCP, DaVinci Resolve MCP (cần bản Studio), OpenFilm, EffectCraft, Scarlet, OpenScreen và máy chủ MCP bất kỳ bằng địa chỉ, lệnh hoặc khối `mcpServers`.
- **Ý tưởng:** 16 trang mẫu thiết kế và chuyển động; dán địa chỉ hoặc chọn ảnh để lấy bảng màu, phông, cách bày thành phong cách riêng.
- Agent gọi được các phần trên bằng `gen_media`, `mcp_call`, `learn_style`; mỗi lần tốn tiền hoặc chạy lệnh máy chủ, app hỏi bạn trước.
- **Nối AI (Cài đặt › Agent › Nối AI):** một nút dò và nối Claude, Gemini, Antigravity. Với Antigravity, app thêm đúng một mục `framelab` vào `~/.gemini/config/mcp_config.json`, cất bản cũ, giữ nguyên máy chủ khác.
- **Phòng AI:** mỗi dự án có thư mục riêng trong `He-thong/Phong-AI` để AI ghi tệp, chạy JavaScript (canvas, three.js, Web Audio) và FFmpeg rồi đưa kết quả vào Tệp phương tiện. Mã chạy trong cửa sổ cách ly, không ra mạng, chỉ đọc được phòng này và ảnh, video, âm thanh của dự án; không có lệnh hệ thống. Lệnh cho Agent: `lab`.
- **Skill cho Gemini, Claude, Antigravity:** quy trình, công thức từng dạng video và mọi công cụ nằm ở [`connect-bridge/skill/framelab`](connect-bridge/skill/framelab/SKILL.md), danh sách lấy từ chính app. App tự ghi một bản vào `connect-bridge/skill` trong thư mục dữ liệu và cài cho phần mềm AI khi bấm **Nối AI**. Ứng dụng Claude đọc qua công cụ `framelab_guide`, hoặc tải `framelab-skill.zip` lên trong phần Skills.
- **AI xem và nghe:** `view_media` (ảnh các mốc, chỗ đổi cảnh, độ to, khoảng lặng, lời nói) và `review_draft` (bản nháp nhỏ có tiếng, báo vỡ tiếng, nhạc đè lời; có key Gemini thì Gemini xem cả đoạn). Bản nháp nằm trong `He-thong/Ban-nhap`, không vào `exports`.
- **AI Editor nhiều bước:** lên kế hoạch, làm, nhìn, sửa, tối đa 6 bước, có nút dừng, cả lượt là một lần hoàn tác; thiếu thông tin thì hỏi trước bằng nút chọn sẵn.
- **Việc chạy nền:** nút số việc trên thanh tiêu đề hiện tiến độ và nút dừng. **Nhiều AI cùng dựng:** mỗi AI một phiên, sửa lần lượt, lệnh dựa trên bản cũ bị trả lại, giữ được lớp hoặc khoảng giây (`reserve`).
- **Nhiều subagent cùng lúc:** Agent điều phối chia bài cho tới 10 subagent (`swarm`), mỗi subagent một con trỏ, một phần riêng, chạy song song. Dùng được với Swarm của Antigravity và subagent của Claude; đoạn chat Claude thường không mở được subagent thì gửi nhiều lệnh song song.
- **Cải thiện khả năng:** app so bản AI dựng với bản bạn đã sửa rồi ghi thành câu ngắn theo từng dạng video; mọi AI đọc lại đúng dạng đang làm trước khi dựng (`lessons`). Xuất video xong AI tự đề xuất điều nên nhớ để bạn chọn giữ; cũng có thể tự nhập.
- **AI Editor giữ nhịp gọi:** tự đếm lượt và token mỗi phút của từng model miễn phí, hết chỗ thì xoay hoặc chờ thay vì báo lỗi. Mỗi dự án một hội thoại riêng.
- **Kho mẫu (Xưởng cảnh › Kho):** 456 cảnh dựng sẵn, bấm mới tải: 3D, bản đồ lịch sử, khoa học, số liệu, chuyển cảnh, giao diện, thẻ tên, logo, người que. Chữ, màu, ảnh sửa ngay bên cạnh; nút **Sang tiếng Việt** nhờ AI đổi chữ mẫu.
- **296 phong cách**, trong đó 99 phong cách phim; **màu và phông theo ngành** (105 ngành, 40 cặp phông); **kho prompt** hơn 700 mẫu có ảnh và tên tác giả.
- **Lottie:** mở `.json`, `.lottie` để sửa màu, chữ rồi chèn; xuất cảnh, nhãn dán thành Lottie. **Remotion:** tải khi bấm (3 MB), dán mã TSX vào Xưởng cảnh; công ty trên 3 người cần giấy phép của Remotion.
- **Mở rộng › Cho AI:** nhân vật và sản phẩm (nhắc `@Tên`), gu của kênh (học khi bấm Chấp nhận), công thức dựng, các bản dựng để so sánh, sổ tay 3D và chuyển động, kỹ năng từ GitHub (chỉ tải tệp `.md`, xem rồi mới bật được, không chạy mã). Dữ liệu chung nằm trong `Kho-chung/AI`.
- **Tạo video bằng AI:** 1 đến 4 bản để chọn, cảnh dài tự nối bằng khung cuối, giá mỗi lượt và hạn mức tháng do bạn nhập; chưa nhập giá thì ghi không rõ.
- **Dựng theo nhịp** (Dựng theo video mẫu): đo nhịp cắt, zoom, chỗ đặt chữ, tiếng, bảng màu của video mẫu rồi xếp tư liệu của bạn theo, không dùng hình của mẫu.
- **Màu xuất đúng như xem trước:** mọi nguồn (ảnh, video SD, HD, HDR) đưa về BT.709 trước khi dựng và ghi nhãn màu vào tệp xuất.
- Các công cụ AI về hình và tách giọng chạy ngay trên máy, không gửi tệp đi đâu. Lần đầu dùng sẽ tải mô hình (13–120 MB mỗi loại). Máy có card đồ họa chạy nhanh hơn nhiều.
- **Tách câu:** tab Chú thích cắt câu dài thành câu 2–3, 4–6 hoặc 7–9 chữ, giữ đúng nhịp lời.
- **284 phông tiếng Việt** đủ dấu; nút **+ Phông** thêm tệp `.ttf`, `.otf`, `.zip` của bạn, phông thiếu dấu bị báo và bỏ qua.
- **Motion của bạn:** nút **+ Tệp** thêm `.mov`, `.webm` nền trong suốt vào danh sách mẫu; tệp chỉ nằm trên máy bạn.
- **Kho riêng trên GitHub:** khai báo repo riêng tư và mã truy cập trong phần gắn key, phông, motion và nhạc của bạn hiện trong **Tệp phương tiện › Kho chung**, mục có dấu ⤓ thì bấm là tải về dùng. Nhạc cũng nằm trong **Âm thanh › Nhạc nền › Kho chung**: nút **+ Tệp**, **+ Thư mục** đưa nhạc lên kho (bỏ bài trùng, tối đa 500 MB mỗi bài, mã truy cập cần quyền **Contents: Read and write**), tệp tự bỏ vào thư mục `nhac/` của repo cũng hiện.
- **Tạo ảnh Threads** và **Ảnh tính năng** (tab Mở rộng): ảnh bài đăng kèm bình luận kiểu Threads, bộ ảnh 3:4 cho TikTok; ảnh ra nằm ngay trong Tệp phương tiện, Agent gọi bằng `run_tool`. Avatar lấy từ thư mục bạn chọn, chỉ nằm trên máy.
- **Dự án:** thiếu tệp thì app tự tìm hoặc bấm **Chọn thư mục** để nối lại hết; **Menu › Đóng gói dự án** gộp dự án và tệp đã dùng thành một tệp `.framelabz` mở được trên máy khác; **Menu › Các bản trước** giữ các bản cũ để khôi phục.
- **Motion Graphics:** tab Văn bản có mẫu chữ động dựng sẵn, sửa được chữ, màu, phông chính và phông phụ; AI chia chữ lớn và dòng phụ theo nội dung, áp cho một chữ hoặc cả lớp.

## Yêu cầu trên Windows để đóng gói .exe
- Cài sẵn **Node.js 18 trở lên** từ trang chủ nodejs.org.

## 1 lệnh PowerShell đóng gói thành file .exe
Mở PowerShell ngay trong thư mục giải nén của FrameLab và chạy:

```powershell
powershell -ExecutionPolicy Bypass -File .\build-framelab.ps1
```

Hoặc chạy trực tiếp 1 dòng không cần gọi file script:

```powershell
npm install; if ($LASTEXITCODE -eq 0) { npm test }; if ($LASTEXITCODE -eq 0) { $env:CSC_IDENTITY_AUTO_DISCOVERY="false"; npx electron-builder --win --x64 }
```

File cài đặt `FrameLab-Setup-<phiên bản>.exe` và bản chạy ngay `FrameLab.exe` sẽ nằm trong thư mục `dist`.

## Tải bản cài và cập nhật
- Tải bản mới nhất tại [Releases](https://github.com/iamwuyt/framelab/releases/latest).
- Bộ cài chưa có chứng chỉ số nên Windows SmartScreen có thể cảnh báo: bấm **More info**, rồi chọn **Run anyway**.
- Mỗi lần nhánh `main` có thay đổi, GitHub tự kiểm thử, đóng gói `.exe` và phát hành bản mới. Ứng dụng tự báo, bấm **Cập nhật** rồi thoát ra vào lại.
- Từ v1.8.1, ứng dụng chỉ tải gói cập nhật nhẹ (khoảng 50 MB, không có tệp `.exe`). Chỉ khi đổi Electron, FFmpeg hoặc phông chữ mới cần tải lại bộ cài đầy đủ.

## Giới hạn đã biết
- Bản chạy ngay (portable) chưa nối được Antigravity, cần bản cài đặt.
- Vị trí chữ và mức zoom đo từ video mẫu là ước lượng.
- Hạn mức tháng chỉ tính những lượt đã nhập giá; lượt gọi chữ của Claude, Gemini, Groq không nằm trong sổ này.
- Xóa vật thể hợp với vật nhỏ trên nền đơn giản; vật lớn hoặc nền phức tạp có thể để lại vệt, trong video có thể hơi nhấp nháy.
- Xóa nền video chỉ nhận ra người. Máy không có card đồ họa mất khoảng 1 giây cho mỗi khung hình.
- Tạo nhạc bằng AI dùng Gemini Lyria, Google tính phí theo lượt.
- Tua ngược clip dài tốn nhiều RAM. Nên cắt ngắn clip trước khi tua ngược.
