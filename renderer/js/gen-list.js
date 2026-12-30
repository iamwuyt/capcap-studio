/* FrameLab Studio - Danh sách nền tảng tạo ảnh, video, giọng; phần mềm nối thêm; trang ý tưởng. Chỉ là dữ liệu */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabGenList = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const PAID = 'Nền tảng tính tiền theo lượt trên tài khoản của bạn.';
  // models: gợi ý, ô nhập nhận mọi tên khác nên model mới ra dùng được ngay
  const PLATFORMS = [
    {
      id: 'google', name: 'Google Gemini', line: 'Ảnh Nano Banana, video Omni', kinds: ['video', 'image'], keyUrl: 'https://aistudio.google.com/apikey', shared: 'geminiKey',
      desc: 'Tạo video bằng Gemini Omni Flash và ảnh bằng Nano Banana, dùng chung key Gemini trong Cài đặt. Google đã ngừng Veo trên Gemini API từ 22/10/2026 và thay bằng Omni Flash. Ảnh có lượt miễn phí tùy key, video cần bật thanh toán.',
      models: { video: ['gemini-omni-1.1-flash'], image: ['gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image'] }, secs: [3, 10, 8],
      steps: ['Bấm <b>Lấy key</b>, đăng nhập Google, tạo key.', 'Dán vào <b>Cài đặt</b>, phần Google Gemini API Key.', 'Muốn tạo video: trong Google AI Studio bật <b>Billing</b> cho dự án của key.']
    },
    {
      id: 'fal', name: 'fal.ai', line: 'Hơn 1.000 model một key', kinds: ['video', 'image', 'audio'], keyUrl: 'https://fal.ai/dashboard/keys', site: 'https://fal.ai/models', ph: 'key_id:key_secret',
      desc: 'Một key dùng được Seedance, Kling, Wan, Hailuo, Nano Banana, Flux và nhiều model khác. App tự đọc mô tả của từng model để điền đúng ô ảnh, tỉ lệ, độ dài. Chép tên model trên trang fal.ai rồi dán vào ô Model là chạy.',
      models: { video: ['bytedance/seedance-2.6/image-to-video', 'bytedance/seedance-2.5/flash/image-to-video', 'fal-ai/bytedance/seedance/v1/pro/image-to-video'], image: ['fal-ai/nano-banana-2', 'fal-ai/nano-banana', 'fal-ai/flux/schnell'], audio: [] }, secs: [2, 30, 5],
      steps: ['Bấm <b>Lấy key</b>, đăng nhập, nạp tiền ở mục <b>Billing</b>.', 'Bấm <b>Add key</b>, chép cả chuỗi có dấu hai chấm.', 'Dán vào ô trên, bấm <b>Kiểm tra</b>.']
    },
    {
      id: 'replicate', name: 'Replicate', line: 'Kho model mở lớn', kinds: ['video', 'image', 'audio'], keyUrl: 'https://replicate.com/account/api-tokens', site: 'https://replicate.com/explore', ph: 'r8_...',
      desc: 'Chạy model mở và model hãng bằng một mã truy cập. Dán tên dạng nha/ten-model, app tự đọc các ô cần điền của model đó.',
      models: { video: [], image: ['black-forest-labs/flux-schnell'], audio: [] }, secs: [2, 30, 5],
      steps: ['Bấm <b>Lấy key</b>, đăng nhập bằng GitHub hoặc email.', 'Thêm thẻ ở mục <b>Billing</b>.', 'Tạo token, chép, dán vào ô trên.']
    },
    {
      id: 'kling', name: 'Kling AI', line: 'Video tới 30 giây, 4K', kinds: ['video', 'image'], keyUrl: 'https://kling.ai/dev', ph: 'API Key',
      desc: 'Gọi thẳng Kling: chữ thành video, ảnh đầu và ảnh cuối thành video, ảnh từ chữ. Gói mua trên app Kling không dùng chung với API, cần mua gói API riêng.',
      models: { video: ['kling-4.0'], image: ['kling-4.0'] }, secs: [3, 30, 5],
      steps: ['Bấm <b>Lấy key</b>, đăng nhập trang dành cho nhà phát triển.', 'Mua gói tài nguyên API.', 'Bấm <b>Create a new API Key</b>, chép, dán vào ô trên.']
    },
    {
      id: 'runway', name: 'Runway', line: 'Gen-4.5 và Seedance', kinds: ['video', 'image'], keyUrl: 'https://dev.runwayml.com/', ph: 'key_...',
      desc: 'Video từ chữ hoặc từ ảnh, ảnh có ảnh tham khảo. Trang nhà phát triển của Runway dùng credit riêng, tách khỏi gói tháng.',
      models: { video: ['gen4.5', 'seedance2_5'], image: ['gen4_image'] }, secs: [2, 15, 5],
      steps: ['Bấm <b>Lấy key</b>, tạo tổ chức, nạp credit.', 'Vào <b>API Keys</b>, tạo key mới.', 'Dán vào ô trên, bấm <b>Kiểm tra</b> để xem số credit còn lại.']
    },
    {
      id: 'seedance', name: 'Seedance (BytePlus)', line: 'Gọi thẳng ModelArk', kinds: ['video', 'image'], keyUrl: 'https://console.byteplus.com/ark/', ph: 'API Key ModelArk',
      desc: 'Seedance của ByteDance qua BytePlus ModelArk: chữ, ảnh đầu, ảnh cuối thành video có tiếng. Phải kích hoạt model trong trang quản lý trước khi gọi.',
      models: { video: ['dreamina-seedance-2-0-260128'], image: [] }, secs: [2, 15, 5],
      steps: ['Bấm <b>Lấy key</b>, đăng ký BytePlus, mở <b>ModelArk</b>.', 'Mục <b>Model activation</b>: bật model Seedance muốn dùng.', 'Mục <b>API Key</b>: tạo key, dán vào ô trên. Tên model chép ở trang chi tiết model.']
    },
    {
      id: 'higgsfield', name: 'Higgsfield', line: 'Hơn 50 model, máy quay điện ảnh', kinds: ['video', 'image'], keyUrl: 'https://console.higgsfield.ai', site: 'https://docs.higgsfield.ai', ph: 'ID:SECRET',
      desc: 'Seedance, Kling, Wan, MiniMax, PixVerse và model Soul của Higgsfield. Key có hai phần, dán liền nhau bằng dấu hai chấm. Mỗi model có ô riêng, xem tài liệu rồi thêm ở Thông số thêm.',
      models: { video: ['bytedance/seedance-2.0/text-to-video'], image: ['higgsfield-ai/soul/v2/standard'] }, secs: [3, 15, 5],
      steps: ['Bấm <b>Lấy key</b>, đăng nhập Console, nạp tiền.', 'Tạo API key, chép cả <b>ID</b> và <b>Secret</b> (chỉ hiện một lần).', 'Dán theo dạng <b>ID:SECRET</b>.']
    },
    {
      id: 'elevenlabs', name: 'ElevenLabs', line: 'Giọng đọc, tiếng động, nhạc', kinds: ['audio'], keyUrl: 'https://elevenlabs.io/app/settings/api-keys', ph: 'sk_...',
      modes: [['tts', 'Giọng đọc'], ['sfx', 'Tiếng động'], ['music', 'Nhạc']],
      desc: 'Giọng đọc có tiếng Việt, tiếng động theo mô tả và nhạc nền. Có lượt miễn phí mỗi tháng, muốn dùng kiếm tiền cần gói trả phí.',
      models: { audio: ['eleven_v3', 'eleven_multilingual_v2', 'eleven_flash_v2_5'] }, secs: [1, 60, 5],
      steps: ['Bấm <b>Lấy key</b>, đăng nhập.', 'Bấm <b>Create API Key</b>, cho phép Text to Speech, Sound Effects, Music và Voices.', 'Dán vào ô trên, bấm <b>Kiểm tra</b> để tải danh sách giọng.']
    },
    {
      id: 'heygen', name: 'HeyGen', line: 'Người ảo nói theo kịch bản', kinds: ['video'], keyUrl: 'https://app.heygen.com/settings?nav=API', ph: 'API Key',
      modes: [['video', 'Video từ mô tả'], ['avatar', 'Người ảo đọc lời']],
      desc: 'Người ảo đọc kịch bản của bạn hoặc video từ mô tả. Mã nhân vật (avatar_id) lấy trong trang HeyGen. Chỉ dùng nhân vật có sẵn hoặc của chính bạn.',
      models: { video: ['heygen-video-1'] }, secs: [3, 15, 5],
      steps: ['Bấm <b>Lấy key</b>, đăng nhập, mở <b>Settings, API</b>.', 'Nạp tiền cho API, tạo key.', 'Dán vào ô trên, bấm <b>Kiểm tra</b>.']
    }
  ];

  // Phần mềm nối thêm: cmd là lệnh máy chủ MCP, app chạy và gọi công cụ bên trong
  const LINKS = [
    {
      id: 'blender', name: 'Blender MCP', line: 'Dựng 3D bằng Blender', repo: 'ahujasid/blender-mcp', by: 'GPL-3.0', cmd: 'uvx mcp-for-blender', env: { DISABLE_TELEMETRY: 'true' }, prep: 'uvx mcp-for-blender install-addon', miss: ['addons directory', 'Chưa thấy Blender trên máy. Cài Blender, mở lên một lần rồi bấm lại'], site: 'https://www.blender.org/download/',
      desc: 'Điều khiển Blender đang mở: tạo vật thể, ánh sáng, máy quay rồi kết xuất. App, Claude hay Gemini gọi được. AI có thể chạy mã trong Blender nên hãy lưu tệp Blender trước khi dùng.',
      steps: ['Cài Blender từ blender.org, mở lên một lần rồi đóng.', 'Bấm <b>Cài phần bổ trợ</b> ở dưới.', 'Mở Blender: <b>Edit, Preferences, Add-ons</b>, bật <b>MCP for Blender</b>. Bấm phím <b>N</b>, thẻ <b>MCP for Blender</b>; nếu chưa chạy thì bấm <b>Start MCP Server</b>.', 'Quay lại đây bấm <b>Kết nối</b>.']
    },
    {
      id: 'resolve', name: 'DaVinci Resolve MCP', line: 'Đưa bản dựng sang Resolve', repo: 'samuelgursky/davinci-resolve-mcp', by: 'MIT', cmd: 'npx davinci-resolve-mcp server', prep: 'npx -y davinci-resolve-mcp setup --clients manual', miss: ['Resolve API path not detected|scripting API did not load', 'Đã tải máy chủ nhưng chưa thấy DaVinci Resolve Studio. Mở Resolve, làm bước 2 rồi bấm lại'], site: 'https://www.blackmagicdesign.com/products/davinciresolve',
      desc: 'Điều khiển DaVinci Resolve đang mở: nhập tệp, xếp dòng thời gian, chỉnh màu, kết xuất. Cần bản Resolve Studio trả phí: Blackmagic chỉ cho phần mềm khác điều khiển ở bản này.',
      steps: ['Cài Node.js (nodejs.org) và Python 3.10 trở lên (python.org).', 'Mở Resolve Studio, vào <b>Preferences, General</b>, mục <b>External scripting using</b> chọn <b>Local</b>.', 'Bấm <b>Cài phần bổ trợ</b> một lần, mất vài phút.', 'Bấm <b>Kết nối</b> khi Resolve đang mở.']
    },
    {
      id: 'openfilm', name: 'OpenFilm', line: 'Dựng phim bằng AI', repo: 'openfilm/openfilm', by: 'MIT', cmd: 'npx -y openfilm@latest mcp', site: 'https://openfilm.dev/',
      desc: 'Phần mềm dựng video cho AI, có trình sửa riêng. Nối vào để FrameLab và Agent mở dự án OpenFilm, chạy bản dựng rồi lấy video về đây.',
      steps: ['Cài Node.js từ nodejs.org.', 'Bấm <b>Kết nối</b>. Muốn sửa bằng tay thì cài thêm app OpenFilm.']
    },
    {
      id: 'effectcraft', name: 'EffectCraft', line: 'Đồ họa và kỹ xảo nhiều lớp', repo: 'storytold/effectcraft', by: 'MIT, Apache-2.0', cmd: 'effectcraft-cli mcp', site: 'https://getartcraft.com/apps/effectcraft', path: true,
      desc: 'Phần mềm kỹ xảo mã nguồn mở: lớp, khung khóa, 308 hiệu ứng, máy quay 3D. Bản này còn mới, trên Windows có thể gặp lỗi nhỏ.',
      steps: ['Tải và cài EffectCraft cho Windows.', 'Nếu bấm <b>Kết nối</b> báo không tìm thấy, thay phần đầu của lệnh bằng đường dẫn đầy đủ tới tệp <b>effectcraft-cli.exe</b>, đặt trong dấu nháy kép.']
    },
    {
      id: 'scarlet', name: 'Scarlet', line: 'Sửa video qua trò chuyện', repo: 'Forward-Future/scarlet', by: 'MIT', cmd: 'scarlet-engine mcp', site: 'https://github.com/Forward-Future/scarlet/releases/latest', path: true,
      desc: 'Trình sửa video AI cho Windows, Mac, Linux. Nối vào để lấy bản dựng của Scarlet về FrameLab hoặc nhờ Agent dùng cả hai.',
      steps: ['Tải, cài và mở Scarlet.', 'Bấm <b>Kết nối</b>. Tệp <b>scarlet-engine.exe</b> thường nằm trong thư mục Scarlet của AppData, Local.']
    },
    {
      id: 'openscreen', name: 'OpenScreen', line: 'Quay màn hình có phóng to', repo: 'siddharthvaddem/openscreen', by: 'MIT', site: 'https://github.com/siddharthvaddem/openscreen/releases', cmd: '',
      desc: 'Quay màn hình tự phóng to chỗ bấm chuột, nền đẹp, con trỏ mượt. Không có cổng nối: xuất MP4 rồi kéo vào Tệp phương tiện. Quay nhanh không cần phóng to thì dùng nút Ghi có sẵn trong FrameLab.',
      steps: ['Bấm <b>Trang tải</b>, chọn bản .exe mới nhất.', 'Quay, chỉnh, xuất MP4.', 'Kéo tệp MP4 vào <b>Tệp phương tiện</b> của dự án.']
    }
  ];

  const IDEAS = [
    ['Chuyển động', [['Remotion Showcase', 'https://www.remotion.dev/showcase', 'Video dựng bằng mã'], ['Shadertoy', 'https://www.shadertoy.com/', 'Nền và hiệu ứng ánh sáng'], ['three.js examples', 'https://threejs.org/examples/', 'Cảnh 3D'], ['MotionSites', 'https://motionsites.ai/', 'Trang có chuyển động'], ['PromptMotion', 'https://promptmotion.io/', 'Câu lệnh tả chuyển động'], ['Magic UI', 'https://magicui.design/', 'Khối chữ, thẻ động'], ['Aceternity UI', 'https://ui.aceternity.com/', 'Khối động, nền sáng'], ['Meez', 'https://meez.design/', 'Nền động']]],
    ['Thiết kế, phong cách', [['Refero', 'https://refero.design/', 'Mẫu bố cục thật'], ['Mobbin', 'https://mobbin.com/', 'Màn hình ứng dụng'], ['Design Prompts', 'https://designprompts.dev/', 'Tả phong cách cho AI'], ['21st.dev', 'https://21st.dev/', 'Khối giao diện'], ['VibUI', 'https://vibui.dev/', 'Bố cục, nền động'], ['Jiro Design', 'https://www.jiro.design/', 'Minh họa, đồ họa Nhật'], ['Piklab', 'https://piklab.vn/', 'Tài nguyên thiết kế Việt'], ['Oai Design', 'https://oaidesign.com/', 'Bài học, tài nguyên Việt']]]
  ];
  // Trang app được mở ra trình duyệt: đúng từng địa chỉ trong danh sách này
  const PAGES = new Set([...PLATFORMS.flatMap((p) => [p.keyUrl, p.site]), ...LINKS.map((x) => x.site), ...IDEAS.flatMap((g) => g[1].map((x) => x[1])), 'https://nodejs.org/', 'https://docs.astral.sh/uv/'].filter(Boolean));
  return { PLATFORMS, LINKS, IDEAS, PAGES, PAID };
});
