/* FrameLab Studio - Tab Mở rộng: thẻ các dự án mã nguồn mở, mô tả, tải về, gỡ và mở tính năng */
(function (root) {
  const Tools = root.FrameLabTools;
  const { esc, icon } = Tools.kit;
  const GROUPS = [['', 'Tất cả'], ['dung', 'Dựng video'], ['san', 'Chạy sẵn'], ['tai', 'Tải về'], ['nen', 'Nền tảng'], ['noi', 'Kết nối'], ['ai', 'Cho AI']];
  const Panel = root.FrameLabScenePanel;
  const goTo = (id, scene) => () => { if (scene) Panel.set({ open: '', ...scene }); view.open = id; ctx.rerender(); };
  const GH = 'https://github.com/';
  // go: việc của nút mở; tool: bảng tùy chọn đặt ngay trong trang mô tả; dl: phần tải về
  const LIST = [
    { id: 'film', name: 'Dựng cả video', g: 'dung', line: '40 dạng, AI lập phân cảnh', ic: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M16 5v14M3 10h5M3 14h5M16 10h5M16 14h5"/>', desc: 'Chọn dạng video, ghi chủ đề, AI chia phân cảnh từ ảnh, video của bạn và cảnh vẽ, thêm giọng đọc, nhạc rồi tự xem lại. Chưa gắn AI thì dùng khung mẫu và tự điền chữ.', tool: 'dung-video' },
    { id: 'xuong', name: 'Xưởng cảnh', g: 'dung', line: '24 cảnh mẫu, AI vẽ, dán mã', ic: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3M4 4h6M4 8h3"/>', desc: 'Làm từng cảnh chuyển động: điền chữ vào cảnh mẫu, tả cho AI vẽ, hoặc dán mã HTML. Bấm vào hình để chỉ chỗ cần sửa. Cảnh chạy trong khung cách ly, không đọc được tệp trên máy và không ra mạng.', tool: 'xuong-canh' },
    { id: 'threads', name: 'Tạo ảnh Threads', g: 'dung', line: 'Bài đăng và bình luận', ic: '<path d="M16.500 11.200c-.4-2.900-2-4.400-4.500-4.400-2.200 0-3.700 1-4.400 2.700"/><path d="M19.500 8.500C18.400 5 15.800 3 12 3c-5 0-7.500 3.500-7.500 9s2.500 9 7.500 9c4 0 7-2.200 7-5.300 0-3-2.800-4.200-6.300-4.200-2.700 0-4.200 1.100-4.200 2.800 0 1.600 1.300 2.700 3.200 2.700 2.800 0 4.300-1.900 4.300-5"/>', desc: 'Dựng ảnh bài đăng kèm bình luận kiểu Threads, xuất PNG nguyên bài hoặc tách từng khối.', tool: 'threads' },
    { id: 'anh-tinh-nang', name: 'Ảnh tính năng', g: 'dung', line: 'Bộ ảnh 3:4 cho TikTok', ic: '<rect x="3" y="5" width="11" height="15" rx="2"/><path d="M17 6.500l4 1-3 12"/><rect x="6" y="9" width="2.500" height="2.500" rx=".6"/><rect x="9.500" y="9" width="2.500" height="2.500" rx=".6"/><path d="M6 15h6"/>', desc: 'Bộ ảnh 1080×1440: thư mục app kèm nhận xét viết tay, hoặc tour ảnh chụp màn hình có nhãn.', tool: 'anh-tinh-nang' },
    { id: 'hyper', name: 'HyperFrames', g: 'dung', line: 'Cảnh bằng mã HTML', repo: 'heygen-com/hyperframes', by: 'Apache-2.0', ic: '<path d="M8 6l-5 6 5 6M16 6l5 6-5 6M13.500 5l-3 14"/>', desc: 'Dán cảnh HTML theo kiểu HyperFrames hoặc GSAP, app chạy từng khung và quay thành video nền trong suốt. Mã do Claude hay Gemini viết ở nơi khác cũng dán vào đây được. App dùng bộ chạy tự viết đọc cùng cú pháp.', go: ['Dán mã cảnh', goTo('xuong', { mode: 'ma' })] },
    { id: 'explainer', name: 'Explainer Video', g: 'dung', line: '133 phong cách', repo: 'doorlessai/explainer-video', by: 'MIT', ic: '<circle cx="8" cy="8" r="3.500"/><circle cx="16" cy="8" r="3.500"/><circle cx="8" cy="16" r="3.500"/><circle cx="16" cy="16" r="3.500"/>', desc: 'Bảng màu, chất liệu và nhịp chuyển động của 133 kiểu video giải thích: tài liệu, kinh tế, bản đồ, khoa học, ra mắt sản phẩm. Cảnh mẫu lấy màu và dáng, AI vẽ dùng trọn phong cách.', go: ['Chọn phong cách', goTo('xuong', { mode: 'ai', open: 'canh', grp: 'explainer', q: '' })] },
    { id: 'cvs', name: 'Claude Video Skills', g: 'dung', line: '18 phong cách kể chuyện', repo: 'NiklasMVP/claude-video-skills', by: 'MIT', ic: '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 8.500l4.500 2.500-4.500 2.500z"/>', desc: 'Các kiểu kể chuyện bằng hình: giấy, đất nung, khối vuông, bóng trăng, chữ khổng lồ, lời bài hát. Mỗi câu nói một hình mạnh.', go: ['Chọn phong cách', goTo('xuong', { mode: 'ai', open: 'canh', grp: 'Bộ kỹ năng video', q: '' })] },
    { id: 'huashu', name: 'Huashu Art Motion', g: 'dung', line: '22 phong cách mỹ thuật', repo: 'alchaincyf/huashu-art-motion', by: 'MIT', ic: '<path d="M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2.200-.6-1.500.3-2.800 2-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10z"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.500" r="1"/><circle cx="16" cy="10" r="1"/>', desc: 'Vẽ cảnh theo các trường phái mỹ thuật: hang động, khảm đá, thủy mặc, khắc gỗ, Bauhaus, giấy cắt, pixel. App chỉ lấy trường phái đã thuộc về công chúng.', go: ['Chọn phong cách', goTo('xuong', { mode: 'ai', open: 'canh', grp: 'Mỹ thuật', q: '' })] },
    { id: 'shotcraft', name: 'Video ShotCraft', g: 'dung', line: '69 cú máy, cách vào cảnh', repo: 'Vincentwei1021/video-shotcraft', by: 'Apache-2.0', ic: '<rect x="3" y="7" width="12" height="11" rx="2"/><path d="M15 11l6-3v9l-6-3"/><circle cx="7" cy="4" r="1.500"/><circle cx="12" cy="4" r="1.500"/>', desc: 'Công thức máy quay cho cảnh vẽ: zoom giật, bay giữa các thẻ, lật nền, đèn rọi, tan hạt, ghép mảnh. Chọn một cú rồi tả nội dung, AI vẽ theo.', go: ['Chọn cú máy', goTo('xuong', { mode: 'ai' })] },
    { id: 'motion', name: 'Motion Skills', g: 'dung', line: 'Quy tắc và vòng tự sửa', repo: 'howseen-ai/claude-motion-design', by: 'MIT', ic: '<path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><circle cx="4" cy="18" r="1.500"/><circle cx="20" cy="18" r="1.500"/>', desc: 'Quy tắc của người làm chuyển động đã nằm sẵn trong lời dặn AI: một ý mỗi cảnh, không khung chết, chữ đủ to. Vẽ xong AI tự xem từng khung, sửa tối đa ba lần.', go: ['AI vẽ cảnh', goTo('xuong', { mode: 'ai' })] },
    { id: 'clone', name: 'MotionClone', g: 'dung', line: 'Dựng theo video mẫu', repo: 'blixvip/MotionClone', by: 'MIT', ic: '<rect x="3" y="6" width="11" height="12" rx="1.500"/><path d="M10 6V4h11v12h-3"/><path d="M7 10l3 2-3 2z"/>', desc: 'AI xem một đoạn video mẫu, rút ra nhịp và cách chuyển động rồi vẽ lại với nội dung của bạn. Chỉ học chuyển động, không chép chữ, logo hay hình.', tool: 'theo-mau' },
    { id: 'montage', name: 'OpenMontage', g: 'dung', line: 'Từ ý tưởng tới bản dựng', repo: 'calesthio/OpenMontage', by: 'AGPL-3.0', ic: '<path d="M3 6h6v5H3zM15 4h6v5h-6zM9 14h6v6H9z"/><path d="M9 8.500h6M12 11v3"/>', desc: 'Dự án dùng AI đi trọn các bước: kịch bản, tư liệu, dựng, kiểm tra. Giấy phép AGPL nên app không chép mã, phần Dựng cả video của FrameLab tự viết theo cùng trình tự.', go: ['Dựng cả video', goTo('film')] },
    { id: 'ghost', name: 'Ghost Editor', g: 'san', line: 'Bỏ câu nói vấp', repo: 'kurbaitaev/ghost-editor', by: 'MIT', ic: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9l3 3M11 9l-3 3M14 10.500h3"/>', desc: 'Tìm chỗ vấp, câu nói lại và câu bỏ dở trong video nói trước máy quay, giữ lần nói tốt nhất. Xem danh sách rồi mới cắt. Kết hợp ý tưởng của Herk Edit Kit.', tool: 'cau-vap' },
    { id: 'gl', name: 'GL Transitions', g: 'san', line: '499 chuyển tiếp', repo: 'gl-transitions/gl-transitions', by: 'MIT, BSD', ic: '<rect x="3" y="5" width="11" height="14" rx="1.500"/><path d="M10 5l8 0a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8M9 12h6m-2-2l2 2-2 2"/>', desc: 'Bộ chuyển tiếp chạy bằng card đồ họa: giấy xé, sóng nước, kính vỡ, máy quay 3D, cháy phim. Tất cả nằm trong tab Chuyển tiếp, xuất ra giống hệt lúc xem.', go: ['Mở chuyển tiếp', () => { ctx.showList('transition', { q: '', cat: 'Máy quay 3D' }); ctx.openTab('transitions'); }] },
    { id: 'pixelfx', name: 'PixelFX', g: 'san', line: '244 hiệu ứng pixel', repo: 'patch-gg/pixelfx', by: 'MIT', ic: '<path d="M10 3h4v4h4v4h3v4h-4v3h-3v3h-4v-3H7v-3H3v-4h3V7h4z"/>', desc: 'Lửa, nổ, sét, phép thuật, thời tiết, sinh vật vẽ theo từng điểm ảnh. Chọn mẫu, đổi màu rồi chèn thành lớp nền trong suốt ở chỗ kim phát.', tool: 'px' },
    { id: 'three', name: 'Three.js', g: 'san', line: 'Chữ và cảnh 3D', repo: 'mrdoob/three.js', by: 'MIT', ic: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M12 12l8-4.500M12 12v9M12 12L4 7.500"/>', desc: 'Dựng chữ 3D, thẻ ảnh nổi, điện thoại, khối hộp, cột số liệu và mô hình .glb. Ảnh lấy từ clip trên timeline. Nền trong suốt nên đặt được lên video.', tool: 'canh3d' },
    { id: 'auto', name: 'Auto-Editor', g: 'san', line: 'Cắt đoạn lặng', repo: 'WyattBlue/auto-editor', by: 'Unlicense', ic: '<path d="M3 12h3l1.500-5 3 10 2-7 1.500 2H15"/><path d="M18 8v8M21 8v8" stroke-dasharray="2 2"/>', desc: 'Tự tìm chỗ im lặng hoặc hình đứng yên rồi cắt dồn lại, chừa một chút hai đầu cho tự nhiên. Cách làm theo Auto-Editor, viết lại để chạy thẳng trên timeline.', tool: 'cat-lang' },
    { id: 'librosa', name: 'Librosa', g: 'san', line: 'Nhịp, giọng, đoạn nhạc', repo: 'librosa/librosa', by: 'ISC', ic: '<path d="M4 20V10M8 20V4M12 20v-8M16 20V7M20 20v-5"/>', desc: 'Đo nhịp độ, giọng và chia bài nhạc thành mở đầu, cao trào, lắng. Dùng để cắm mốc hoặc cắt hình theo nhịp. Cách tính theo Librosa, viết lại cho app.', tool: 'phan-tich-nhac' },
    { id: 'ffmpeg', name: 'FFmpeg Skill', g: 'san', line: 'Bộ lọc tự viết', repo: 'FFmpeg/FFmpeg', by: 'GPL-3.0', ic: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="M17 11l4 4-4 4"/>', desc: 'Tả hiệu ứng bằng lời, AI viết bộ lọc FFmpeg rồi áp lên clip đang chọn. Cũng có mẫu sẵn và ô tự gõ. Bộ lọc đọc hoặc ghi tệp bị chặn.', tool: 'ffmpeg-tu-do' },
    { id: 'rembg', name: 'RemBG', g: 'san', line: 'Xóa nền ảnh, video', repo: 'danielgatis/rembg', by: 'MIT', ic: '<circle cx="12" cy="9" r="4"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6" /><path d="M3 3l3 3M21 3l-3 3" stroke-dasharray="2 2"/>', desc: 'Tách người hoặc vật khỏi nền. App dùng mô hình IS-Net và MODNet, cùng loại với RemBG, chạy trên máy nên ảnh không gửi đi đâu.', go: ['Mở Xóa nền', () => openTool('xoa-nen')] },
    { id: 'shorts', name: 'OpenShorts', g: 'san', line: 'Video dài thành ngắn', repo: 'mutonby/openshorts', by: 'MIT', ic: '<rect x="3" y="6" width="9" height="12" rx="1.500"/><rect x="15" y="4" width="6" height="7" rx="1.200"/><rect x="15" y="13" width="6" height="7" rx="1.200"/>', desc: 'AI đọc lời thoại, chọn đoạn đáng xem nhất rồi xuất thành nhiều clip ngắn. Cùng ý tưởng với OpenShorts và Long into Shorts.', go: ['Mở Cắt clip ngắn', () => openTool('clip-ngan')] },
    { id: 'videouse', name: 'Video-use', g: 'san', line: 'Sửa video qua lời', repo: 'browser-use/video-use', by: 'MIT', ic: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>', desc: 'Gạch chữ nào trong lời thoại là đoạn hình đó bị cắt theo, giống sửa văn bản. Kèm công cụ bỏ tiếng ừ à.', go: ['Mở Sửa qua lời thoại', () => openTool('sua-loi-thoai')] },
    { id: 'ytdlp', name: 'yt-dlp', g: 'tai', line: 'Tải video từ link', repo: 'yt-dlp/yt-dlp', by: 'Unlicense', ic: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', desc: 'Dán link YouTube, TikTok, Facebook và nhiều trang khác để tải thẳng vào thư viện. Chỉ tải video của bạn hoặc video được phép dùng lại.', dl: 'ytdlp', tool: 'tai-video' },
    { id: 'edge', name: 'Giọng Edge', g: 'tai', line: '13 thứ tiếng, miễn phí', repo: 'rany2/edge-tts', by: 'LGPL-3.0', ic: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>', desc: 'Giọng đọc của Microsoft, nghe tự nhiên hơn giọng Google, có nam và nữ. Cần mạng khi đọc.', dl: 'edge', tool: 'doc-loi' },
    { id: 'whisper', name: 'Whisper', g: 'tai', line: 'Chú thích không cần mạng', repo: 'ggml-org/whisper.cpp', by: 'MIT', ic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', desc: 'Nghe lời và tạo chú thích ngay trên máy, không cần key, không gửi âm thanh đi. Mô hình càng lớn càng đúng nhưng chậm hơn; tiếng Việt nên dùng từ mức Vừa.', dl: 'whisper', tool: 'whisper' },
    { id: 'mimvox', name: 'Mimvox', g: 'tai', line: 'Nhân bản giọng của bạn', repo: 'tarpetos/mimvox', by: 'PolyForm Noncommercial, miễn phí khi dùng cá nhân', ic: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3"/>', desc: 'Đọc lời bằng giọng của bạn, chạy trên máy. Cài xong bấm Run setup trong Mimvox để tải khoảng 13 GB. Nên có card đồ họa 8 GB. Video kiếm tiền cần mua giấy phép của tác giả.', dl: 'mimvox', tool: 'mimvox' },
    { id: 'whisperx', name: 'WhisperX', g: 'tai', line: 'Khớp chữ từng từ', repo: 'm-bain/whisperX', by: 'BSD-2', ic: '<path d="M3 7h4v4H3zM10 7h4v4h-4zM17 7h4v4h-4z"/><path d="M4 16h3M11 16h2M18 16h3"/>', desc: 'Như Whisper nhưng khớp lại mốc của từng từ, hợp để làm chữ chạy theo lời. Gói nặng vì kèm Python và PyTorch riêng; lần chạy đầu tải thêm mô hình.', dl: 'whisperx', tool: 'whisperx' },
    { id: 'esrgan', name: 'Real-ESRGAN', g: 'tai', line: 'Làm nét bằng card', repo: 'xinntao/Real-ESRGAN', by: 'BSD-3', ic: '<path d="M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7"/>', desc: 'Phóng to và làm nét ảnh hoặc video bằng card đồ họa, nhanh hơn nhiều so với công cụ Làm nét ảnh. Máy cần card hỗ trợ Vulkan.', dl: 'esrgan', tool: 'esrgan' },
    { id: 'manim', name: 'Manim', g: 'tai', line: 'Hoạt hình toán, giải thích', repo: 'ManimCommunity/manim', by: 'MIT', ic: '<path d="M3 19L9 5l5 11 3-7 4 10"/><circle cx="9" cy="5" r="1.500"/>', desc: 'Vẽ đồ thị, biến hình, sơ đồ nét mảnh kiểu video giải thích. Có cảnh mẫu, hoặc tả bằng lời để AI viết cảnh. Mã AI viết chỉ được vẽ hình, không đụng tới tệp hay mạng.', dl: 'manim', tool: 'manim' }
  ];
  // Nền tảng tạo ảnh, video, giọng và phần mềm nối thêm lấy từ danh sách chung
  const Gen = root.FrameLabGen;
  const Lists = root.FrameLabGenList;
  const IC = {
    google: '<path d="M12 3c.8 5 3.200 7.500 9 9-5.800 1.500-8.200 4-9 9-.8-5-3.200-7.500-9-9 5.800-1.500 8.200-4 9-9z"/>', fal: '<path d="M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/><circle cx="12" cy="12" r="1.500"/>', replicate: '<path d="M5 20V5h14M9 20V9h10M13 20v-7h6"/>',
    kling: '<circle cx="12" cy="12" r="8"/><path d="M8 15c3 1 6-1 8-6M8 9l3 2"/>', runway: '<path d="M4 19c4-9 8-13 16-14-1 8-5 12-14 16z"/><path d="M9 15l5-5"/>', seedance: '<path d="M5 19V9M10 19V5M15 19v-8M20 19V7"/>', higgsfield: '<path d="M4 17c5 0 5-10 8-10s3 10 8 10"/><circle cx="12" cy="7" r="1.600"/>',
    elevenlabs: '<path d="M9 5v14M15 5v14"/>', heygen: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/><path d="M18 3l3 1.500L18 6z"/>',
    blender: '<circle cx="14" cy="14" r="6"/><circle cx="14" cy="14" r="2"/><path d="M4 11h9M8 5l7 5"/>', resolve: '<circle cx="12" cy="7.500" r="3.500"/><circle cx="7.500" cy="15" r="3.500"/><circle cx="16.500" cy="15" r="3.500"/>', openfilm: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
    effectcraft: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>', scarlet: '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 8l5 2.500-5 2.500z"/>', openscreen: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><circle cx="12" cy="10.500" r="2.500"/>'
  };
  Lists.PLATFORMS.forEach((p) => LIST.push({ id: `gen-${p.id}`, name: p.name, g: 'nen', line: p.line, desc: p.desc, ic: IC[p.id], tool: `gen-${p.id}`, on: () => Gen.has(p.id) }));
  LIST.push({ id: 'gen-khac', name: 'Nền tảng khác', g: 'nen', line: 'Dán lệnh cURL là dùng', ic: '<rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 2.500"/><path d="M12 8v8M8 12h8"/>', desc: 'Thêm bất kỳ nền tảng tạo ảnh, video, âm thanh nào có API: Luma, MiniMax, Pika, Ideogram, Vidu, PixVerse... Chép ví dụ cURL trong tài liệu của họ, app tự hiểu và dựng bảng nhập.', tool: 'gen-khac', on: () => Gen.customs().length > 0 });
  LIST.push({ id: 'may-chu', name: 'Máy chủ MCP', g: 'noi', line: 'Nối nền tảng, phần mềm qua MCP', ic: '<path d="M8 4v5M16 4v5M6 9h12v3a6 6 0 0 1-12 0zM12 18v3"/>', desc: 'MCP là cổng nối chung cho AI. Dán địa chỉ, lệnh hoặc khối cấu hình của máy chủ, app đọc danh sách công cụ và cho chạy từng cái. Claude, Gemini cũng dùng được các máy chủ đã nối.', tool: 'may-chu', on: () => Gen.servers().some((s) => s.live) });
  Lists.LINKS.forEach((x) => LIST.push({ id: `noi-${x.id}`, name: x.name, g: 'noi', line: x.line, repo: x.repo, by: x.by, desc: x.desc, ic: IC[x.id], tool: `noi-${x.id}`, on: () => Gen.servers().some((s) => s.live && s.name === x.name) }));
  // Phần dành cho AI: bảng ở ai-kho.js
  [
    ['kinh-nghiem', 'Cải thiện khả năng', 'AI nhớ chỗ bạn sửa', '<path d="M4 12a8 8 0 1 1 2.500 5.800"/><path d="M4 20v-4h4"/><path d="M12 8v4l3 2"/>', 'Bạn sửa bản AI dựng, app ghi lại theo dạng video. Xuất xong AI đề xuất thêm, bạn chọn giữ hoặc tự nhập. Mọi AI dùng chung.'],
    ['nhan-vat', 'Nhân vật, sản phẩm', 'Giữ đúng ngoại hình', '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c.6-4 3-6 6-6s5.400 2 6 6"/><path d="M15.500 6.500h5.500v5.500h-5.500z"/>', 'Đặt tên, tả ngắn, chọn ảnh mẫu rồi nhắc @Tên khi tạo ảnh, video.'],
    ['kenh', 'Gu của kênh', 'Phông, màu, nhịp, nhạc', '<path d="M4 7h16M4 12h10M4 17h13"/><circle cx="18" cy="12" r="2"/>', 'Mỗi kênh một gu. App học từ các bản bạn bấm Chấp nhận, AI dựng theo.'],
    ['cong-thuc', 'Công thức dựng', 'Lưu cách dựng, thay tư liệu', '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3"/>', 'Lưu bản đang dựng thành công thức rồi dựng lại với ảnh, video khác.'],
    ['ban-dung', 'Các bản dựng', 'Thử nhiều phương án', '<rect x="3" y="7" width="12" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-4"/>', 'Tạo thêm bản dựng để thử hướng khác rồi so sánh, bản đang có giữ nguyên.'],
    ['phong-ai', 'Phòng AI', 'Tệp AI đang làm', '<path d="M4 5h16v14H4z"/><path d="M8 10l2.500 2L8 14M13 14h3"/>', 'Mã của AI chạy cách ly, không ra mạng, không đụng tệp khác trên máy.'],
    ['so-tay', 'Sổ tay', '3D, máy quay, nhịp, chữ', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>', 'AI tự đọc khi dựng trong app. Dùng AI khác thì sao chép từng bài.'],
    ['ky-nang', 'Kỹ năng', 'Lấy từ GitHub', '<path d="M12 3l2.500 5.500L20 9.500l-4 4 1 6-5-3-5 3 1-6-4-4 5.500-1z"/>', 'Chỉ tải tệp chữ .md, không chạy mã. Xem nội dung rồi mới bật được.']
  ].forEach(([id, name, line, ic, desc]) => LIST.push({ id, name, g: 'ai', line, ic, desc, tool: id }));
  LIST.splice(2, 0, { id: 'phong-cach', name: 'Ý tưởng', g: 'dung', line: 'Lấy phong cách từ web, ảnh', ic: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6.500 6.500 0 0 0-4 11.600c.7.6 1 1.400 1 2.400h6c0-1 .3-1.800 1-2.400A6.500 6.500 0 0 0 12 3z"/>', desc: 'Các trang mẫu thiết kế và chuyển động để tìm ý. Thấy trang hoặc ảnh ưng ý thì dán vào đây, app rút ra bảng màu, phông và cách bày thành một phong cách dùng cho cảnh và video của bạn.', tool: 'lay-phong-cach' });
  LIST.splice(3, 0,
    { id: 'kho-prompt', name: 'Kho prompt', g: 'dung', line: 'Hơn 700 prompt có ảnh mẫu', ic: '<path d="M5 4h14v12H9l-4 4z"/><path d="M9 8h6M9 12h4"/>', desc: 'Prompt do các tác giả đăng trên X. Bấm vào ảnh để xem, sao chép hoặc vẽ thử.', repo: 'yihui-dev/awesome-opus5-5-videos', by: 'MIT', tool: 'kho-prompt' },
    { id: 'mau-nganh', name: 'Màu, phông theo ngành', g: 'dung', line: '105 ngành, 40 cặp phông', ic: '<circle cx="12" cy="12" r="8.500"/><circle cx="9" cy="9" r="1.200"/><circle cx="15" cy="9" r="1.200"/><circle cx="8.500" cy="14" r="1.200"/>', desc: 'Chọn ngành để lấy bảng màu và cặp phông hợp nhau. Áp ngay cho chữ hoặc lưu thành phong cách cho AI dựng.', repo: 'nextlevelbuilder/ui-ux-pro-max-skill', by: 'MIT', tool: 'mau-nganh' },
    { id: 'remotion', name: 'Remotion', g: 'dung', line: 'Dựng cảnh bằng React', ic: '<path d="M7 4l12 8-12 8z"/><path d="M7 9l6 3-6 3"/>', desc: 'Dán mã TSX của Remotion vào Xưởng cảnh, mục Dán mã. Miễn phí cho cá nhân và công ty tới 3 người, công ty lớn hơn cần mua giấy phép của Remotion.', repo: 'remotion-dev/remotion', dl: 'remotion', go: ['Mở Dán mã', () => { root.FrameLabScenePanel.set({ mode: 'ma', edit: '', open: '' }); view.open = 'xuong'; ctx.rerender(); }] },
    { id: 'lottie', name: 'Lottie', g: 'dung', line: 'Mở và xuất .json, .lottie', ic: '<path d="M4 20c8 0 6-16 16-16"/><circle cx="4" cy="20" r="1.500"/><circle cx="20" cy="4" r="1.500"/>', desc: 'Mở hoạt hình Lottie để sửa màu, chữ rồi chèn. Xuất cảnh, nhãn dán thành Lottie cho web.', repo: 'airbnb/lottie-web', by: 'MIT', tool: 'lottie' });
  LIST.splice(2, 0,
    { id: 'long-tieng', name: 'Lồng tiếng', g: 'dung', line: 'Dịch, đổi giọng, giữ nhạc nền', ic: '<path d="M4 5h10v8H8l-4 3z"/><path d="M17 9h3v8l-3-2.500h-6V16"/>', desc: 'AI dịch lời, đọc bằng giọng khác và khớp lại thời gian. Có thể tách bỏ giọng gốc mà vẫn giữ nhạc nền.', tool: 'long-tieng' },
    { id: 'khop-moi', name: 'Khớp môi', g: 'dung', line: 'Miệng khớp với giọng mới', ic: '<path d="M3 12c3-4 6-5 9-3 3-2 6-1 9 3-3 5-6 6-9 6s-6-1-9-6z"/><path d="M3 12c4 1.500 14 1.500 18 0"/>', desc: 'Dùng sau khi lồng tiếng: miệng người nói được vẽ lại cho khớp lời mới. Chạy trên fal.ai hoặc Replicate bằng key của bạn.', tool: 'khop-moi' },
    { id: 'web-video', name: 'Quay trang web', g: 'dung', line: 'Cuộn mượt, dừng đúng chỗ', desc: 'Dán địa chỉ, app mở trang rồi quay cảnh cuộn mượt, dừng ở chỗ bạn ghi. Chỉ quay được trang công khai, không cần đăng nhập.', ic: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8.500h18M6 6.300h.01M8.500 6.300h.01M12 11.500v5.500M9.500 14.500l2.500 2.500 2.500-2.500"/>', tool: 'web-video' },
    { id: 'slide-video', name: 'PowerPoint, PDF', g: 'dung', line: 'Thành video có giọng đọc', desc: 'Mỗi trang thành một cảnh. Lời đọc lấy từ ghi chú trong tệp, bạn tự viết hoặc để AI viết.', ic: '<rect x="3" y="4" width="18" height="12" rx="1.500"/><path d="M12 16v4M8 20h8M10.500 7.500l4 2.500-4 2.500z"/>', tool: 'slide-video' },
    { id: 'tro-ly-viet', name: 'Kịch bản, caption', g: 'dung', line: 'Viết theo đúng nội dung video', desc: 'AI đọc lời và chữ trong video để viết caption, hoặc viết kịch bản từ chủ đề. Số nào không có trong video sẽ được nhắc kiểm lại.', ic: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M4 6h8M4 10h5M14 20h6"/>', tool: 'tro-ly-viet' },
    { id: 'anh-bia', name: 'Ảnh bìa', g: 'dung', line: 'Tự chọn khung đẹp, 8 bố cục', desc: 'App chọn sẵn các khung nét nhất trong video, bạn chọn bố cục và chữ.', ic: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M7 14h10M7 17.500h6"/><circle cx="12" cy="8.500" r="2.500"/>', go: ['Mở', () => root.FrameLabCover.open()] },
    { id: 'minh-hoa', name: 'Hình minh họa', g: 'dung', line: 'AI vẽ theo lời đọc', desc: 'AI đọc chú thích, vẽ hình cho từng đoạn và đặt đúng chỗ. Mỗi hình tốn một lượt vẽ ảnh.', ic: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M3 13l5-4 4 3 3-2 6 4"/><path d="M6 20h12"/>', tool: 'minh-hoa' },
    { id: 'xuat-slide', name: 'Xuất ra slide', g: 'dung', line: 'Phân cảnh thành PowerPoint', desc: 'Mỗi cảnh trên lớp chính thành một trang slide, kèm thời gian, lời và chữ trên hình. Mở bằng PowerPoint để sửa tiếp.', ic: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M6 8h6v8H6zM15 8.500h3M15 12h3M15 15.500h3"/>', tool: 'xuat-slide' });
  const byId = new Map(LIST.map((x) => [x.id, x]));
  const MODELS = { tiny: 'Rất nhẹ', base: 'Nhẹ', small: 'Vừa', 'large-v3-turbo-q5_0': 'Lớn, nhanh', medium: 'Lớn' };
  const view = { open: '', q: '', g: '' };
  let ctx = null;
  let state = {};
  const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const size = (mb) => (mb >= 1000 ? `${(mb / 1000).toFixed(1).replace('.', ',')} GB` : `${mb} MB`);
  const openTool = (id) => { Tools.open(id); ctx.openTab('tools'); };
  const refresh = () => { if (ctx.state.activeTab === 'ext') ctx.rerender(); };
  async function sync() { try { state = await ctx.api.ext.status(); } catch (_) { state = {}; } refresh(); }

  const mark = (x) => {
    if (x.on) return x.on() ? '<i class="ext-dot on"></i>' : '';
    const s = x.dl && state[x.dl];
    if (!s) return '';
    return s.busy ? '<i class="ext-dot busy"></i>' : (s.ready ? '<i class="ext-dot on"></i>' : `<small>${size(s.mb)}</small>`);
  };
  function cards(box) {
    const words = plain(view.q).split(/\s+/);
    const list = LIST.filter((x) => (!view.g || x.g === view.g) && words.every((w) => plain(`${x.name} ${x.line} ${x.desc}`).includes(w)));
    box.innerHTML = `<div class="lib-bar"><input type="text" class="text-input" data-ext-q placeholder="Tìm..." value="${esc(view.q)}" /></div>
      <div class="tool-seg">${GROUPS.map(([id, n]) => `<button type="button" data-ext-g="${id}" class="${id === view.g ? 'active' : ''}">${n}</button>`).join('')}</div>
      <div class="ext-grid">${list.map((x) => `<button type="button" data-ext="${x.id}">${icon(x.ic)}<span><b>${esc(x.name)}</b><em>${esc(x.line)}</em></span>${mark(x)}</button>`).join('') || '<div class="lib-empty">Không tìm thấy</div>'}</div>`;
    box.querySelectorAll('[data-ext]').forEach((b) => b.addEventListener('click', () => { view.open = b.dataset.ext; ctx.rerender(); }));
    box.querySelectorAll('[data-ext-g]').forEach((b) => b.addEventListener('click', () => { view.g = b.dataset.extG; ctx.rerender(); }));
    const q = box.querySelector('[data-ext-q]');
    q.addEventListener('input', () => { view.q = q.value; clearTimeout(view.wait); view.wait = setTimeout(() => { refresh(); const n = document.querySelector('[data-ext-q]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 160); });
  }
  const row = (label, act, on, extra = '') => `<div class="ext-row"><span>${label}</span>${extra}${on ? `<button type="button" class="btn-secondary" data-drop="${act}">Gỡ</button>` : `<button type="button" class="btn-primary" data-get="${act}">Tải</button>`}</div>`;
  function download(x) {
    const s = state[x.dl];
    if (!s) return '';
    if (s.busy) return `<div class="tool-job" id="extJob"><div><span></span><b></b><button type="button" class="btn-secondary" data-halt>Dừng</button></div><p><i></i></p></div>`;
    const main = row(s.ready ? (x.dl === 'mimvox' ? (s.setUp ? 'Đã cài' : 'Đã cài, còn thiếu giọng: bấm Run setup trong Mimvox') : `Đã tải · ${size(s.mb)}`) : `${s.old ? 'Có bản mới' : 'Chưa tải'} · ${size(s.mb)}${s.disk ? `, chiếm ${size(s.disk)}` : ''}`, 'main', s.ready);
    if (x.dl !== 'whisper' || !s.ready) return main;
    return `${main}<div class="ext-models">${Object.entries(s.models).map(([id, m]) => row(`${MODELS[id]} · ${size(m.mb)}`, id, m.ready)).join('')}</div>
      <label class="tool-check"><input type="checkbox" data-stt ${ctx.state.settings.sttLocal ? 'checked' : ''} />Dùng cho mọi tính năng nghe lời</label>`;
  }
  const usable = (x) => !x.dl || (state[x.dl] && state[x.dl].ready && (x.dl !== 'whisper' || Object.values(state.whisper.models).some((m) => m.ready)));
  // Tệp đã tạo bằng mục này nằm sẵn trong Tệp phương tiện của dự án; ở đây bấm là chèn lại
  const madeBy = (x) => (x.tool ? ctx.state.mediaLibrary.filter((m) => m.made === x.tool).reverse() : []);
  function madeHtml(x) {
    const list = madeBy(x);
    if (!list.length) return '';
    return `<div class="ext-made"><h4>Đã tạo trong dự án</h4><div>${list.slice(0, 24).map((m) => { const src = ctx.mediaThumb(m, refresh); return `<button type="button" data-made="${esc(m.id)}" title="Thêm vào dòng thời gian">${src ? `<img src="${esc(src)}" alt="" />` : '<i></i>'}<span>${esc(m.name)}</span></button>`; }).join('')}</div></div>`;
  }
  function detail(box, x) {
    box.innerHTML = `<header class="tool-head"><button type="button" data-back title="Quay lại"><em class="ic ic-back"></em></button><strong>${esc(x.name)}</strong>${x.repo ? `<button type="button" class="btn-secondary" data-repo title="${esc(GH + x.repo)}">GitHub</button>` : ''}</header>
      ${x.desc ? `<p class="ext-desc">${esc(x.desc)}</p>` : ''}${x.by ? `<div class="tool-hint">Giấy phép ${esc(x.by)}</div>` : ''}
      ${x.dl ? download(x) : ''}
      ${x.go ? `<div class="tool-go"><button type="button" class="btn-primary" data-go>${esc(x.go[0])}</button></div>` : ''}
      ${x.tool && usable(x) ? '<div class="ext-form"></div>' : ''}${madeHtml(x)}`;
    const on = (q, fn) => box.querySelectorAll(q).forEach((b) => b.addEventListener('click', () => fn(b)));
    on('[data-back]', () => { view.open = ''; ctx.rerender(); });
    on('[data-repo]', () => ctx.api.openSourcePage(GH + x.repo));
    on('[data-go]', () => x.go[1]());
    on('[data-made]', (b) => { const m = ctx.state.mediaLibrary.find((q) => q.id === b.dataset.made); if (m) { ctx.pushHistory('Thêm clip'); ctx.addAtPlayhead(m); } });
    on('[data-halt]', () => ctx.api.ext.cancel(x.dl));
    on('[data-get]', (b) => get(x, b.dataset.get));
    on('[data-drop]', async (b) => { const r = await ctx.api.ext.remove(x.dl, b.dataset.drop === 'main' ? '' : b.dataset.drop); if (!r.ok) ctx.toast(r.error); await sync(); });
    const stt = box.querySelector('[data-stt]');
    if (stt) stt.addEventListener('change', () => ctx.setSetting('sttLocal', stt.checked));
    const form = box.querySelector('.ext-form');
    if (form) Tools.renderForm(form, x.tool);
    if (x.dl) paint(state[x.dl]);
  }
  async function get(x, what) {
    const s = state[x.dl];
    Object.assign(s, { busy: true, note: 'Đang tải', value: 0 });
    ctx.rerender();
    const r = await (what === 'main' ? ctx.api.ext.install(x.dl) : ctx.api.ext.model(what));
    if (!r.ok) ctx.toast(r.error); else ctx.toast(`Đã tải ${what === 'main' ? x.name : `mô hình ${MODELS[what]}`}`);
    await sync();
  }
  function paint(s) {
    const el = document.getElementById('extJob');
    if (!el || !s) return;
    const wait = s.value === null || s.value === undefined;
    el.querySelector('span').textContent = s.note || '';
    el.querySelector('b').textContent = wait ? '' : `${Math.round(s.value * 100)}%`;
    el.querySelector('i').style.width = wait ? '100%' : `${Math.round(s.value * 100)}%`;
    el.classList.toggle('wait', wait);
  }
  root.FrameLabExt = {
    init(c) {
      ctx = c;
      if (!c.api.ext) return;
      c.api.ext.onProgress((d) => {
        Tools.onExt(d);
        const s = state[d.id];
        if (!s || d.done) return;
        Object.assign(s, { note: d.note, value: d.value });
        const x = byId.get(view.open);
        if (x && x.dl === d.id) paint(s);
      });
      sync();
      Gen.sync().then(refresh).catch(() => {});
    },
    // Báo cho bảng biết vừa được mở, kể cả khi quay lại từ tab khác
    leave: () => { view.seen = ''; },
    render(box) { const x = byId.get(view.open); if (view.seen !== view.open) { view.seen = view.open; if (x && x.tool) root.FrameLabAnh.enter(x.tool); } if (x) detail(box, x); else cards(box); },
    open: (id) => { view.open = id; },
    whisperReady: () => Boolean(state.whisper && state.whisper.ready && Object.values(state.whisper.models).some((m) => m.ready)),
    LIST, view, sync, status: () => state
  };
})(window);
