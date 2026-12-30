(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory([require('./fx-filters'), require('./fx-effects'), require('./fx-transitions'), require('./fx-film')][0], require('./text-fx-more'), require('./gl-list'));
  } else {
    root.CapCapCatalog = factory(root.CapCapFxPack, root.CapCapTextFx, root.CapCapGlList);
  }
})(typeof self !== 'undefined' ? self : this, function (FxPack, TextFx, GlList) {
  if (!FxPack.transitionFx(GlList[0].id)) FxPack.add({ transitions: GlList });
  // 30 phông chữ tiếng Việt kèm kiểu hiển thị riêng biệt (dùng nháy đơn để không vỡ HTML style)
  const VIETNAMESE_FONTS = [
    { id: 'Anton', name: 'Anton', family: "'Anton', Impact, sans-serif", category: 'Tiêu đề', sample: 'TIÊU ĐỀ BÙNG NỔ', color: '#fde047', stroke: '#111111', bg: '', upper: true, weight: 700 },
    { id: 'Be Vietnam Pro', name: 'Be Vietnam Pro', family: "'Be Vietnam Pro', 'Segoe UI', sans-serif", category: 'Hiện đại', sample: 'Hiện đại sắc nét', color: '#ffffff', stroke: '', bg: '#1e293b', weight: 700 },
    { id: 'Montserrat', name: 'Montserrat', family: "'Montserrat', sans-serif", category: 'Hiện đại', sample: 'PHONG CÁCH MỚI', color: '#38bdf8', stroke: '#0c4a6e', bg: '', upper: true, weight: 800 },
    { id: 'Oswald', name: 'Oswald', family: "'Oswald', sans-serif", category: 'Tiêu đề', sample: 'TIN NÓNG 24H', color: '#ffffff', stroke: '', bg: '#dc2626', upper: true, weight: 700 },
    { id: 'Roboto', name: 'Roboto', family: "'Roboto', sans-serif", category: 'Cơ bản', sample: 'Phụ đề gọn gàng', color: '#f4f4f5', stroke: '#000000', bg: '', weight: 700 },
    { id: 'Roboto Condensed', name: 'Roboto Condensed', family: "'Roboto Condensed', sans-serif", category: 'Gọn chữ', sample: 'Gọn gàng súc tích', color: '#a7f3d0', stroke: '#064e3b', bg: '', weight: 700 },
    { id: 'Plus Jakarta Sans', name: 'Plus Jakarta Sans', family: "'Plus Jakarta Sans', sans-serif", category: 'Hiện đại', sample: 'Sáng tạo mỗi ngày', color: '#0f172a', stroke: '', bg: '#f8fafc', weight: 700 },
    { id: 'Inter', name: 'Inter', family: "'Inter', sans-serif", category: 'Cơ bản', sample: 'Rõ ràng dễ đọc', color: '#e2e8f0', stroke: '', bg: 'rgba(15,23,42,0.85)', weight: 600 },
    { id: 'Lexend', name: 'Lexend', family: "'Lexend', sans-serif", category: 'Dễ đọc', sample: 'Học nhanh nhớ lâu', color: '#fef08a', stroke: '', bg: '#3f3f46', weight: 700 },
    { id: 'Barlow Condensed', name: 'Barlow Condensed', family: "'Barlow Condensed', sans-serif", category: 'Thể thao', sample: 'TỐC ĐỘ ĐỈNH CAO', color: '#fb923c', stroke: '#431407', bg: '', upper: true, weight: 700 },
    { id: 'Archivo Black', name: 'Archivo Black', family: "'Archivo Black', sans-serif", category: 'Nổi bật', sample: 'SIÊU SALE 50%', color: '#ffffff', stroke: '#7c3aed', bg: '', upper: true, weight: 900 },
    { id: 'Bungee', name: 'Bungee', family: "'Bungee', sans-serif", category: 'Bắt mắt', sample: 'GAME ON!', color: '#22d3ee', stroke: '#083344', bg: '', upper: true, weight: 700 },
    { id: 'Paytone One', name: 'Paytone One', family: "'Paytone One', sans-serif", category: 'Bắt mắt', sample: 'Vlog Du Lịch', color: '#f9a8d4', stroke: '#831843', bg: '', weight: 700 },
    { id: 'Chakra Petch', name: 'Chakra Petch', family: "'Chakra Petch', sans-serif", category: 'Công nghệ', sample: 'CYBER TECH 2026', color: '#34d399', stroke: '', bg: '#052e16', upper: true, weight: 700 },
    { id: 'Playfair Display', name: 'Playfair Display', family: "'Playfair Display', Georgia, serif", category: 'Sang trọng', sample: 'Đẳng cấp tinh tế', color: '#fcd34d', stroke: '', bg: '', italic: true, weight: 700 },
    { id: 'Merriweather', name: 'Merriweather', family: "'Merriweather', Georgia, serif", category: 'Báo chí', sample: 'Câu chuyện cuộc sống', color: '#f5f5f4', stroke: '#1c1917', bg: '', weight: 700 },
    { id: 'Lora', name: 'Lora', family: "'Lora', Georgia, serif", category: 'Nghệ thuật', sample: 'Nhật ký mùa thu', color: '#fed7aa', stroke: '', bg: '', italic: true, weight: 600 },
    { id: 'Dancing Script', name: 'Dancing Script', family: "'Dancing Script', cursive", category: 'Viết tay', sample: 'Thư gửi thanh xuân', color: '#fbcfe8', stroke: '', bg: '', weight: 700 },
    { id: 'Pacifico', name: 'Pacifico', family: "'Pacifico', cursive", category: 'Viết tay', sample: 'Mùa hè rực rỡ', color: '#fde68a', stroke: '#92400e', bg: '', weight: 400 },
    { id: 'Lobster', name: 'Lobster', family: "'Lobster', cursive", category: 'Cổ điển', sample: 'Ẩm thực đường phố', color: '#fca5a5', stroke: '#7f1d1d', bg: '', weight: 400 },
    { id: 'Comfortaa', name: 'Comfortaa', family: "'Comfortaa', sans-serif", category: 'Mềm mại', sample: 'Nhẹ nhàng thư giãn', color: '#c4b5fd', stroke: '', bg: '#2e1065', weight: 700 },
    { id: 'Quicksand', name: 'Quicksand', family: "'Quicksand', sans-serif", category: 'Mềm mại', sample: 'Mẹo vặt hay ho', color: '#111827', stroke: '', bg: '#86efac', weight: 700 },
    { id: 'Nunito', name: 'Nunito', family: "'Nunito', sans-serif", category: 'Thân thiện', sample: 'Chia sẻ kinh nghiệm', color: '#ffffff', stroke: '', bg: '#0284c7', weight: 700 },
    { id: 'Mulish', name: 'Mulish', family: "'Mulish', sans-serif", category: 'Tối giản', sample: 'Tối giản thanh lịch', color: '#e5e7eb', stroke: '', bg: '', weight: 700 },
    { id: 'Space Grotesk', name: 'Space Grotesk', family: "'Space Grotesk', sans-serif", category: 'Công nghệ', sample: 'Review Công Nghệ', color: '#67e8f9', stroke: '', bg: '#164e63', weight: 700 },
    { id: 'Saira Condensed', name: 'Saira Condensed', family: "'Saira Condensed', sans-serif", category: 'Thể thao', sample: 'THỬ THÁCH 7 NGÀY', color: '#bef264', stroke: '#1a2e05', bg: '', upper: true, weight: 700 },
    { id: 'Rowdies', name: 'Rowdies', family: "'Rowdies', sans-serif", category: 'Vui nhộn', sample: 'Cười Xỉu Luôn!', color: '#facc15', stroke: '#b91c1c', bg: '', weight: 700 },
    { id: 'Sigmar One', name: 'Sigmar One', family: "'Sigmar One', sans-serif", category: 'Bắt mắt', sample: 'HOT TREND!', color: '#fb7185', stroke: '#ffffff', bg: '', upper: true, weight: 400 },
    { id: 'Bangers', name: 'Bangers', family: "'Bangers', sans-serif", category: 'Truyện tranh', sample: 'BÙM! SIÊU CHẤT!', color: '#fde047', stroke: '#000000', bg: '', upper: true, weight: 400 },
    { id: 'JetBrains Mono', name: 'JetBrains Mono', family: "'JetBrains Mono', Consolas, monospace", category: 'Lập trình', sample: '01:24 // CODE', color: '#4ade80', stroke: '', bg: '#09090b', weight: 700 }
  ];

  // Kiểu chữ mặc định (Aa presets)
  const TEXT_STYLE_PRESETS = [
    { id: 'none', label: '⊘', color: '#ffffff', stroke: '', strokeW: 0, bg: '', shadow: '' },
    { id: 'white_black', label: 'Aa', color: '#ffffff', stroke: '#000000', strokeW: 5, bg: '', shadow: '' },
    { id: 'black_white', label: 'Aa', color: '#111111', stroke: '#ffffff', strokeW: 5, bg: '', shadow: '' },
    { id: 'white_shadow', label: 'Aa', color: '#ffffff', stroke: '', strokeW: 0, bg: '', shadow: '4px 4px 0 #000000' },
    { id: 'white_glow', label: 'Aa', color: '#ffffff', stroke: '#000000', strokeW: 2, bg: '', shadow: '0 0 12px #000000' },
    { id: 'yellow_black', label: 'Aa', color: '#ffe600', stroke: '#000000', strokeW: 5, bg: '', shadow: '' },
    { id: 'red_white', label: 'Aa', color: '#ef4444', stroke: '#ffffff', strokeW: 5, bg: '', shadow: '' },
    { id: 'orange_white', label: 'Aa', color: '#f97316', stroke: '#ffffff', strokeW: 5, bg: '', shadow: '' },
    { id: 'blue_white', label: 'Aa', color: '#3b82f6', stroke: '#ffffff', strokeW: 5, bg: '', shadow: '' },
    { id: 'green_black', label: 'Aa', color: '#22c55e', stroke: '#000000', strokeW: 5, bg: '', shadow: '' },
    { id: 'box_yellow', label: 'Aa', color: '#111111', stroke: '', strokeW: 0, bg: '#facc15', shadow: '' },
    { id: 'box_purple', label: 'Aa', color: '#ffffff', stroke: '', strokeW: 0, bg: '#7c3aed', shadow: '' },
    { id: 'box_white', label: 'Aa', color: '#111111', stroke: '', strokeW: 0, bg: '#f4f4f5', shadow: '' },
    { id: 'box_dark', label: 'Aa', color: '#ffffff', stroke: '', strokeW: 0, bg: 'rgba(0,0,0,0.75)', shadow: '' },
    { id: 'box_cyan', label: 'Aa', color: '#091314', stroke: '', strokeW: 0, bg: '#00c4cc', shadow: '' },
    { id: 'neon_cyan', label: 'Aa', color: '#67e8f9', stroke: '#083344', strokeW: 3, bg: '', shadow: '0 0 14px #06b6d4' },
    { id: 'neon_pink', label: 'Aa', color: '#f472b6', stroke: '#500724', strokeW: 3, bg: '', shadow: '0 0 14px #ec4899' },
    { id: 'tiktok_anton', label: 'Aa', color: '#fde047', stroke: '#18181b', strokeW: 6, bg: '', shadow: '3px 4px 0 #000000' }
  ];

  // 30 bài nhạc nền khác biệt hoàn toàn, độ dài 2:00 đến 2:30 (120-150 giây)
  const BGM_TRACKS = [
    { id: 'bgm_01', name: 'Năng lượng khởi đầu', genre: 'Quảng cáo', bpm: 122, duration: 128, root: 261.63, scale: [0, 2, 4, 7, 9, 12], chords: [0, 7, 9, 5], melody: [0, -1, 2, 4, 5, -1, 4, 2, 3, -1, 2, 1, 0, -1, 2, -1], drumStyle: 'four_on_floor', leadStyle: 'pluck', bassStyle: 'warm_sine', energy: 0.82 },
    { id: 'bgm_02', name: 'Ra mắt sản phẩm', genre: 'Quảng cáo', bpm: 118, duration: 132, root: 293.66, scale: [0, 2, 4, 7, 9, 12], chords: [0, 5, 9, 7], melody: [2, 4, -1, 5, 4, -1, 2, 0, 1, 2, -1, 4, 2, -1, 0, -1], drumStyle: 'acoustic_shaker', leadStyle: 'marimba', bassStyle: 'slap_pluck', energy: 0.74 },
    { id: 'bgm_03', name: 'Nhịp sống hiện đại', genre: 'Quảng cáo', bpm: 114, duration: 126, root: 246.94, scale: [0, 3, 5, 7, 10, 12], chords: [0, 3, 7, 5], melody: [0, 2, -1, 3, -1, 5, 3, 2, 0, -1, 2, 3, 4, -1, 2, 0], drumStyle: 'funk_groove', leadStyle: 'electric_piano', bassStyle: 'slap_pluck', energy: 0.76 },
    { id: 'bgm_04', name: 'Sáng bừng không gian', genre: 'Quảng cáo', bpm: 110, duration: 135, root: 329.63, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 2, 7, 4], melody: [4, -1, 2, 0, -1, 2, 4, 6, 5, -1, 4, 2, -1, 1, 0, -1], drumStyle: 'acoustic_shaker', leadStyle: 'bell_fm', bassStyle: 'warm_sine', energy: 0.65 },
    { id: 'bgm_05', name: 'Siêu tốc Flash Sale', genre: 'Quảng cáo', bpm: 132, duration: 122, root: 220.00, scale: [0, 3, 5, 7, 10, 12], chords: [0, 10, 8, 7], melody: [5, 5, -1, 3, 5, -1, 4, 3, 2, 2, -1, 0, 2, 3, 5, -1], drumStyle: 'four_on_floor', leadStyle: 'supersaw', bassStyle: 'octave_disco', energy: 0.92 },
    { id: 'bgm_06', name: 'Nắng sớm cuối tuần', genre: 'Quảng cáo', bpm: 104, duration: 140, root: 261.63, scale: [0, 2, 4, 7, 9], chords: [0, 9, 5, 7], melody: [0, -1, 1, 2, -1, 4, 2, -1, 3, 2, 1, -1, 0, -1, -1, 2], drumStyle: 'lofi_swing', leadStyle: 'marimba', bassStyle: 'warm_sine', energy: 0.58 },
    { id: 'bgm_07', name: 'Công nghệ đột phá', genre: 'Quảng cáo', bpm: 124, duration: 130, root: 293.66, scale: [0, 2, 3, 7, 9, 12], chords: [0, 7, 5, 10], melody: [0, 3, 5, -1, 3, 2, 0, -1, 1, 3, 4, -1, 5, 3, 2, -1], drumStyle: 'minimal_tech', leadStyle: 'pluck', bassStyle: 'acid_arp', energy: 0.8 },
    { id: 'bgm_08', name: 'Sàn diễn thời trang', genre: 'Quảng cáo', bpm: 126, duration: 124, root: 233.08, scale: [0, 3, 5, 6, 7, 10], chords: [0, 0, 3, 5], melody: [0, -1, 0, 3, -1, 4, 3, -1, 5, -1, 3, 2, 0, -1, 2, 3], drumStyle: 'four_on_floor', leadStyle: 'acid_303', bassStyle: 'octave_disco', energy: 0.88 },
    { id: 'bgm_09', name: 'Khởi nghiệp vươn xa', genre: 'Quảng cáo', bpm: 116, duration: 138, root: 349.23, scale: [0, 2, 4, 7, 9, 12], chords: [0, 5, 7, 9], melody: [0, 1, 2, -1, 4, -1, 2, 1, 0, -1, 2, 3, 4, 5, -1, 4], drumStyle: 'breakbeat', leadStyle: 'electric_piano', bassStyle: 'warm_sine', energy: 0.72 },
    { id: 'bgm_10', name: 'Trưng bày cao cấp', genre: 'Quảng cáo', bpm: 98, duration: 144, root: 207.65, scale: [0, 2, 3, 7, 8, 11], chords: [0, 8, 3, 7], melody: [2, -1, -1, 4, 3, -1, 2, -1, 0, -1, 2, 3, -1, 5, 4, -1], drumStyle: 'ambient_pulse', leadStyle: 'bell_fm', bassStyle: 'sub_808', energy: 0.56 },
    { id: 'bgm_11', name: 'Tương lai Neon', genre: 'Điện tử', bpm: 138, duration: 125, root: 261.63, scale: [0, 3, 5, 7, 10, 12], chords: [0, 8, 3, 10], melody: [5, -1, 3, 2, -1, 0, 2, 3, 5, -1, 4, 2, 3, -1, 5, -1], drumStyle: 'trap_808', leadStyle: 'supersaw', bassStyle: 'sub_808', energy: 0.9 },
    { id: 'bgm_12', name: 'Hoài niệm Synthwave', genre: 'Điện tử', bpm: 108, duration: 142, root: 220.00, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 8, 5, 7], melody: [0, 2, 4, 2, 5, 4, 2, 0, 3, 4, 5, 4, 2, 3, 4, 2], drumStyle: 'synthwave_tom', leadStyle: 'supersaw', bassStyle: 'acid_arp', energy: 0.84 },
    { id: 'bgm_13', name: 'Deep House về đêm', genre: 'Điện tử', bpm: 122, duration: 136, root: 196.00, scale: [0, 3, 5, 7, 10], chords: [0, 5, 3, 7], melody: [0, -1, -1, 2, -1, 3, -1, 2, 0, -1, 4, -1, 3, 2, -1, -1], drumStyle: 'four_on_floor', leadStyle: 'electric_piano', bassStyle: 'sub_808', energy: 0.8 },
    { id: 'bgm_14', name: 'Sóng điện tử bùng nổ', genre: 'Điện tử', bpm: 128, duration: 128, root: 246.94, scale: [0, 2, 3, 7, 10, 12], chords: [0, 3, 8, 10], melody: [0, 1, 2, 4, 5, 4, 2, 1, 0, 2, 3, 5, 4, 3, 2, 0], drumStyle: 'four_on_floor', leadStyle: 'supersaw', bassStyle: 'reese', energy: 0.9 },
    { id: 'bgm_15', name: 'Xung nhịp tối giản', genre: 'Điện tử', bpm: 125, duration: 132, root: 293.66, scale: [0, 3, 5, 7, 10], chords: [0, 0, 5, 7], melody: [0, -1, 3, -1, 0, 2, -1, 4, -1, 3, 0, -1, 2, -1, 4, -1], drumStyle: 'minimal_tech', leadStyle: 'acid_303', bassStyle: 'acid_arp', energy: 0.78 },
    { id: 'bgm_16', name: 'Hyperpop cắt nhanh', genre: 'Điện tử', bpm: 144, duration: 120, root: 329.63, scale: [0, 2, 4, 7, 9, 12], chords: [0, 5, 9, 7], melody: [5, 4, 2, 5, 4, 2, 0, 2, 4, 5, 4, 2, 3, 4, 5, -1], drumStyle: 'trap_808', leadStyle: 'retro_square', bassStyle: 'reese', energy: 0.94 },
    { id: 'bgm_17', name: 'Glitch Hop sáng tạo', genre: 'Điện tử', bpm: 106, duration: 134, root: 220.00, scale: [0, 3, 5, 6, 7, 10], chords: [0, 6, 5, 3], melody: [0, -1, 3, 4, -1, 2, 0, -1, 5, 4, 3, -1, 2, -1, 3, 0], drumStyle: 'breakbeat', leadStyle: 'retro_square', bassStyle: 'reese', energy: 0.85 },
    { id: 'bgm_18', name: 'Electro Funk sôi động', genre: 'Điện tử', bpm: 118, duration: 130, root: 261.63, scale: [0, 3, 5, 7, 10, 12], chords: [0, 5, 7, 10], melody: [0, 2, -1, 4, 3, -1, 2, 0, 5, -1, 4, 2, -1, 3, 2, 0], drumStyle: 'funk_groove', leadStyle: 'pluck', bassStyle: 'slap_pluck', energy: 0.84 },
    { id: 'bgm_19', name: 'Đổi mới kỹ thuật số', genre: 'Điện tử', bpm: 120, duration: 136, root: 311.13, scale: [0, 2, 4, 7, 11], chords: [0, 7, 4, 9], melody: [0, 2, 4, -1, 2, 4, 3, -1, 1, 2, 4, -1, 3, 2, 0, -1], drumStyle: 'minimal_tech', leadStyle: 'bell_fm', bassStyle: 'warm_sine', energy: 0.72 },
    { id: 'bgm_20', name: 'Không gian phòng thu', genre: 'Điện tử', bpm: 94, duration: 148, root: 246.94, scale: [0, 2, 4, 7, 9], chords: [0, 4, 7, 2], melody: [0, -1, -1, 2, -1, 4, -1, -1, 3, -1, 2, -1, 1, -1, 0, -1], drumStyle: 'ambient_pulse', leadStyle: 'warm_flute', bassStyle: 'warm_sine', energy: 0.52 },
    { id: 'bgm_21', name: 'Mây trôi nhẹ nhàng', genre: 'Thư giãn', bpm: 88, duration: 150, root: 261.63, scale: [0, 2, 4, 7, 9, 12], chords: [0, 9, 5, 7], melody: [2, -1, 4, -1, 5, -1, 4, 2, 0, -1, 2, -1, 1, -1, 0, -1], drumStyle: 'lofi_swing', leadStyle: 'electric_piano', bassStyle: 'warm_sine', energy: 0.54 },
    { id: 'bgm_22', name: 'Phố đêm mưa rơi', genre: 'Thư giãn', bpm: 84, duration: 146, root: 220.00, scale: [0, 3, 5, 7, 10], chords: [0, 3, 5, 7], melody: [3, -1, 2, 0, -1, -1, 2, 3, 4, -1, 2, -1, 0, -1, -1, 2], drumStyle: 'lofi_swing', leadStyle: 'warm_flute', bassStyle: 'sub_808', energy: 0.5 },
    { id: 'bgm_23', name: 'Hoàng hôn dịu êm', genre: 'Thư giãn', bpm: 96, duration: 140, root: 293.66, scale: [0, 2, 4, 7, 9], chords: [0, 5, 2, 7], melody: [0, -1, 2, 4, -1, 2, 1, -1, 0, 2, -1, 3, 4, -1, 2, -1], drumStyle: 'acoustic_shaker', leadStyle: 'marimba', bassStyle: 'warm_sine', energy: 0.58 },
    { id: 'bgm_24', name: 'Tập trung làm việc', genre: 'Thư giãn', bpm: 102, duration: 144, root: 196.00, scale: [0, 2, 3, 7, 9], chords: [0, 7, 3, 5], melody: [0, 2, -1, 3, 2, -1, 0, 2, 4, -1, 3, 2, -1, 1, 0, -1], drumStyle: 'minimal_tech', leadStyle: 'bell_fm', bassStyle: 'warm_sine', energy: 0.6 },
    { id: 'bgm_25', name: 'Giới thiệu ứng dụng', genre: 'Quảng cáo', bpm: 118, duration: 126, root: 329.63, scale: [0, 2, 4, 7, 9], chords: [0, 4, 5, 7], melody: [0, 2, 4, -1, 4, 2, 0, 2, 3, 4, -1, 2, 1, 2, 0, -1], drumStyle: 'acoustic_shaker', leadStyle: 'pluck', bassStyle: 'slap_pluck', energy: 0.72 },
    { id: 'bgm_26', name: 'Sân khấu sự kiện', genre: 'Quảng cáo', bpm: 124, duration: 132, root: 261.63, scale: [0, 2, 5, 7, 10, 12], chords: [0, 5, 10, 7], melody: [0, -1, 2, 3, 5, -1, 3, 2, 0, 3, -1, 4, 5, -1, 4, 2], drumStyle: 'synthwave_tom', leadStyle: 'supersaw', bassStyle: 'octave_disco', energy: 0.84 },
    { id: 'bgm_27', name: 'Hành động thể thao', genre: 'Điện tử', bpm: 140, duration: 122, root: 196.00, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 1, 3, 7], melody: [0, 0, 3, -1, 4, 3, 1, 0, 5, 4, 3, -1, 2, 1, 0, -1], drumStyle: 'dubstep_half', leadStyle: 'acid_303', bassStyle: 'reese', energy: 0.95 },
    { id: 'bgm_28', name: 'Bắt nhịp video ngắn', genre: 'Điện tử', bpm: 128, duration: 124, root: 246.94, scale: [0, 3, 5, 7, 10, 12], chords: [0, 10, 5, 7], melody: [3, 5, -1, 3, 2, 0, -1, 2, 3, 5, 4, -1, 2, 3, 5, -1], drumStyle: 'trap_808', leadStyle: 'pluck', bassStyle: 'sub_808', energy: 0.88 },
    { id: 'bgm_29', name: 'Hành trình khám phá', genre: 'Thư giãn', bpm: 92, duration: 148, root: 220.00, scale: [0, 2, 4, 7, 9, 12], chords: [0, 7, 5, 9], melody: [0, -1, 2, -1, 4, 5, -1, 4, 2, -1, 1, 2, -1, 4, 2, -1], drumStyle: 'ambient_pulse', leadStyle: 'warm_flute', bassStyle: 'warm_sine', energy: 0.56 },
    { id: 'bgm_30', name: 'Khúc kết rực rỡ', genre: 'Quảng cáo', bpm: 126, duration: 130, root: 261.63, scale: [0, 2, 4, 7, 9, 12], chords: [0, 5, 7, 12], melody: [0, 2, 4, 5, -1, 4, 2, 4, 5, -1, 4, 2, 3, 4, 5, -1], drumStyle: 'four_on_floor', leadStyle: 'bell_fm', bassStyle: 'octave_disco', energy: 0.86 }
  ];

  // 30 hiệu ứng video kèm mô phỏng trực quan trên ảnh mẫu
  const VIDEO_EFFECTS = [
    { id: 'none', name: 'Không hiệu ứng', css: '', ffmpeg: '', anim: '', thumbOverlay: '' },
    { id: 'blur_soft', name: 'Làm mờ nhẹ', css: 'blur(3px)', ffmpeg: 'boxblur=3:1', anim: '' },
    { id: 'blur_strong', name: 'Làm mờ mạnh', css: 'blur(8px)', ffmpeg: 'boxblur=8:2', anim: '' },
    { id: 'sharpen', name: 'Tăng sắc nét', css: 'contrast(1.22) saturate(1.12)', ffmpeg: 'unsharp=5:5:1.2:5:5:0.0', anim: '' },
    { id: 'hd_clarity', name: 'Nét cực đại', css: 'contrast(1.32) brightness(1.06)', ffmpeg: 'unsharp=7:7:1.8:7:7:0.0', anim: '' },
    { id: 'shake_soft', name: 'Rung nhịp beat', css: '', ffmpeg: 'crop=iw*0.95:ih*0.95:(iw-ow)/2+sin(t*18)*8:(ih-oh)/2+cos(t*15)*6,scale=iw/0.95:ih/0.95', anim: 'shake_soft', thumbOverlay: 'shake' },
    { id: 'shake_hard', name: 'Rung chấn động', css: 'contrast(1.12)', ffmpeg: 'crop=iw*0.92:ih*0.92:(iw-ow)/2+sin(t*32)*16:(ih-oh)/2+cos(t*28)*14,scale=iw/0.92:ih/0.92', anim: 'shake_hard', thumbOverlay: 'shake' },
    { id: 'zoom_in', name: 'Phóng chậm', css: '', ffmpeg: 'scale=iw*1.12:ih*1.12,crop=iw/1.12:ih/1.12', anim: 'zoom_in', thumbOverlay: 'zoom_in' },
    { id: 'zoom_out', name: 'Thu nhỏ chậm', css: '', ffmpeg: 'scale=iw*1.08:ih*1.08,crop=iw/1.08:ih/1.08', anim: 'zoom_out', thumbOverlay: 'zoom_out' },
    { id: 'flash_white', name: 'Chớp đèn Flash', css: 'brightness(1.48) contrast(1.08)', ffmpeg: 'eq=brightness=0.14:contrast=1.08', anim: 'flash', overlay: 'flash', thumbOverlay: 'flash' },
    { id: 'neon_glow', name: 'Đèn Neon phát sáng', css: 'saturate(1.9) contrast(1.25) hue-rotate(-14deg)', ffmpeg: 'eq=saturation=1.8:contrast=1.2', anim: '', overlay: 'neon', thumbOverlay: 'neon' },
    { id: 'dreamy_glow', name: 'Hào quang mơ màng', css: 'blur(1.4px) brightness(1.18) saturate(1.2)', ffmpeg: 'gblur=sigma=1.5,eq=brightness=0.08:saturation=1.15', anim: '', thumbOverlay: 'dreamy' },
    { id: 'film_grain', name: 'Nhiễu hạt phim', css: 'contrast(1.12) sepia(0.22)', ffmpeg: 'noise=alls=18:allf=t+u', anim: '', overlay: 'grain', thumbOverlay: 'grain' },
    { id: 'old_tv', name: 'Màn hình TV cũ', css: 'grayscale(0.35) contrast(1.3)', ffmpeg: 'noise=alls=22:allf=t,eq=contrast=1.25', anim: '', overlay: 'scanlines', thumbOverlay: 'scanlines' },
    { id: 'vhs_retro', name: 'Băng từ VHS cổ', css: 'sepia(0.38) contrast(1.2) saturate(1.35)', ffmpeg: 'chromashift=cbh=4:crh=-4,noise=alls=14:allf=t', anim: '', overlay: 'vhs', thumbOverlay: 'vhs' },
    { id: 'glitch_rgb', name: 'Lệch màu Glitch', css: 'contrast(1.25) saturate(1.5) hue-rotate(18deg)', ffmpeg: 'rgbashift=rh=-6:bh=6', anim: 'shake_soft', overlay: 'glitch', thumbOverlay: 'glitch' },
    { id: 'mirror_h', name: 'Gương phản chiếu', css: '', ffmpeg: 'hflip', anim: '', thumbOverlay: 'mirror' },
    { id: 'flip_v', name: 'Lật ngược dọc', css: '', ffmpeg: 'vflip', anim: '', thumbOverlay: 'flip_v' },
    { id: 'vignette_dark', name: 'Viền tối góc', css: 'contrast(1.1)', ffmpeg: 'vignette=PI/4', anim: '', overlay: 'vignette', thumbOverlay: 'vignette' },
    { id: 'cinema_bars', name: 'Dải đen điện ảnh', css: 'contrast(1.14) saturate(0.9)', ffmpeg: 'drawbox=x=0:y=0:w=iw:h=ih*0.1:color=black:t=fill,drawbox=x=0:y=ih*0.9:w=iw:h=ih*0.1:color=black:t=fill', anim: '', overlay: 'cinema', thumbOverlay: 'cinema' },
    { id: 'oil_paint', name: 'Tranh sơn dầu', css: 'saturate(1.55) contrast(1.28) blur(0.6px)', ffmpeg: 'eq=saturation=1.45:contrast=1.2', anim: '' },
    { id: 'comic_ink', name: 'Nét truyện tranh', css: 'contrast(1.85) saturate(1.65)', ffmpeg: 'eq=contrast=1.7:saturation=1.5', anim: '' },
    { id: 'negative', name: 'Âm bản phim', css: 'invert(1)', ffmpeg: 'negate', anim: '' },
    { id: 'thermal', name: 'Nhiệt hồng ngoại', css: 'hue-rotate(175deg) saturate(2.5) contrast(1.4)', ffmpeg: 'hue=h=180:s=2.2,eq=contrast=1.3', anim: '' },
    { id: 'sun_flare', name: 'Ánh nắng lấp lánh', css: 'brightness(1.18) sepia(0.24) saturate(1.25)', ffmpeg: 'eq=brightness=0.1:saturation=1.2', anim: '', overlay: 'sun', thumbOverlay: 'sun' },
    { id: 'rain_drop', name: 'Mưa nhẹ lãng mạn', css: 'brightness(0.86) saturate(0.8) hue-rotate(10deg)', ffmpeg: 'eq=brightness=-0.06:saturation=0.85', anim: '', overlay: 'rain', thumbOverlay: 'rain' },
    { id: 'snow_fall', name: 'Tuyết rơi mùa đông', css: 'brightness(1.1) saturate(0.85) hue-rotate(-8deg)', ffmpeg: 'eq=brightness=0.06:saturation=0.85', anim: '', overlay: 'snow', thumbOverlay: 'snow' },
    { id: 'bokeh_gold', name: 'Hạt bụi vàng', css: 'sepia(0.22) brightness(1.08)', ffmpeg: 'eq=brightness=0.05:saturation=1.12', anim: '', overlay: 'gold', thumbOverlay: 'gold' },
    { id: 'sparkle_star', name: 'Lấp lánh sao đêm', css: 'brightness(1.06) contrast(1.15)', ffmpeg: 'eq=contrast=1.1:brightness=0.04', anim: '', overlay: 'sparkle', thumbOverlay: 'sparkle' },
    { id: 'focus_pulse', name: 'Nhịp thở tiêu cự', css: 'contrast(1.08)', ffmpeg: 'eq=contrast=1.06', anim: 'pulse', thumbOverlay: 'pulse' }
  ];

  // 30 hiệu ứng chuyển tiếp (hoạt động trực tiếp trên Preview và xuất FFmpeg xfade)
  const VIDEO_TRANSITIONS = [
    { id: 'none', name: 'Không chuyển tiếp', xfade: '', kind: 'none' },
    { id: 'fade', name: 'Mờ dần mượt', xfade: 'fade', kind: 'fade' },
    { id: 'fadeblack', name: 'Mờ qua nền đen', xfade: 'fadeblack', kind: 'black' },
    { id: 'fadewhite', name: 'Chớp sáng trắng', xfade: 'fadewhite', kind: 'white' },
    { id: 'dissolve', name: 'Hòa tan hạt', xfade: 'dissolve', kind: 'dissolve' },
    { id: 'wipeleft', name: 'Quét sang trái', xfade: 'wipeleft', kind: 'wipe_l' },
    { id: 'wiperight', name: 'Quét sang phải', xfade: 'wiperight', kind: 'wipe_r' },
    { id: 'wipeup', name: 'Quét lên trên', xfade: 'wipeup', kind: 'wipe_u' },
    { id: 'wipedown', name: 'Quét xuống dưới', xfade: 'wipedown', kind: 'wipe_d' },
    { id: 'slideleft', name: 'Trượt sang trái', xfade: 'slideleft', kind: 'slide_l' },
    { id: 'slideright', name: 'Trượt sang phải', xfade: 'slideright', kind: 'slide_r' },
    { id: 'slideup', name: 'Trượt lên trên', xfade: 'slideup', kind: 'slide_u' },
    { id: 'slidedown', name: 'Trượt xuống dưới', xfade: 'slidedown', kind: 'slide_d' },
    { id: 'smoothleft', name: 'Lướt êm trái', xfade: 'smoothleft', kind: 'wipe_l' },
    { id: 'smoothright', name: 'Lướt êm phải', xfade: 'smoothright', kind: 'wipe_r' },
    { id: 'smoothup', name: 'Lướt êm lên', xfade: 'smoothup', kind: 'wipe_u' },
    { id: 'smoothdown', name: 'Lướt êm xuống', xfade: 'smoothdown', kind: 'wipe_d' },
    { id: 'circleopen', name: 'Mở vòng tròn', xfade: 'circleopen', kind: 'circle' },
    { id: 'circleclose', name: 'Đóng vòng tròn', xfade: 'circleclose', kind: 'circle' },
    { id: 'circlecrop', name: 'Ống kính tròn', xfade: 'circlecrop', kind: 'circle' },
    { id: 'rectcrop', name: 'Khung chữ nhật', xfade: 'rectcrop', kind: 'zoom' },
    { id: 'radial', name: 'Quét đồng hồ', xfade: 'radial', kind: 'radial' },
    { id: 'diagtl', name: 'Chéo trên trái', xfade: 'diagtl', kind: 'diag' },
    { id: 'diagtr', name: 'Chéo trên phải', xfade: 'diagtr', kind: 'diag' },
    { id: 'diagbl', name: 'Chéo dưới trái', xfade: 'diagbl', kind: 'diag' },
    { id: 'diagbr', name: 'Chéo dưới phải', xfade: 'diagbr', kind: 'diag' },
    { id: 'hlslice', name: 'Cắt lát ngang', xfade: 'hlslice', kind: 'slice' },
    { id: 'vdslice', name: 'Cắt lát dọc', xfade: 'vdslice', kind: 'slice' },
    { id: 'pixelize', name: 'Điểm ảnh Pixel', xfade: 'pixelize', kind: 'dissolve' },
    { id: 'zoomin', name: 'Phóng xuyên cảnh', xfade: 'zoomin', kind: 'zoom' }
  ];

  // 30 bộ lọc màu hiển thị trực tiếp trên ảnh mẫu
  const COLOR_FILTERS = [
    { id: 'none', name: 'Gốc tự nhiên', css: '', ffmpeg: '' },
    { id: 'warm', name: 'Ấm áp', css: 'sepia(0.28) saturate(1.25) brightness(1.04)', ffmpeg: 'eq=saturation=1.22:brightness=0.04,colorbalance=rs=0.08:bs=-0.06' },
    { id: 'cold', name: 'Xanh lạnh', css: 'hue-rotate(15deg) saturate(0.95) brightness(1.03)', ffmpeg: 'colorbalance=bs=0.12:rs=-0.05' },
    { id: 'cinematic', name: 'Điện ảnh', css: 'contrast(1.22) saturate(0.86) sepia(0.14)', ffmpeg: 'eq=contrast=1.2:saturation=0.88,colorbalance=rs=0.05:bs=0.06' },
    { id: 'teal_orange', name: 'Teal và Cam', css: 'contrast(1.2) saturate(1.32) hue-rotate(-10deg)', ffmpeg: 'colorbalance=rs=0.12:gs=-0.02:bs=-0.08:rm=-0.04:bm=0.1' },
    { id: 'vintage', name: 'Cổ điển', css: 'sepia(0.55) contrast(1.08) brightness(0.96)', ffmpeg: 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131' },
    { id: 'bw_classic', name: 'Đen trắng', css: 'grayscale(1) contrast(1.15)', ffmpeg: 'hue=s=0,eq=contrast=1.15' },
    { id: 'bw_noir', name: 'Phim Noir', css: 'grayscale(1) contrast(1.52) brightness(0.92)', ffmpeg: 'hue=s=0,eq=contrast=1.45:brightness=-0.06' },
    { id: 'vivid', name: 'Rực rỡ', css: 'saturate(1.58) contrast(1.14)', ffmpeg: 'eq=saturation=1.55:contrast=1.12' },
    { id: 'pastel', name: 'Pastel dịu', css: 'brightness(1.14) contrast(0.88) saturate(0.92)', ffmpeg: 'eq=brightness=0.1:contrast=0.9:saturation=0.92' },
    { id: 'fuji_film', name: 'Phim Fuji', css: 'contrast(1.1) saturate(1.16) hue-rotate(8deg)', ffmpeg: 'eq=contrast=1.08:saturation=1.15,colorbalance=gs=0.06' },
    { id: 'kodak_gold', name: 'Kodak Vàng', css: 'sepia(0.32) saturate(1.32) contrast(1.08)', ffmpeg: 'eq=saturation=1.28:contrast=1.06,colorbalance=rs=0.1:gs=0.04:bs=-0.08' },
    { id: 'moody_dark', name: 'Tối trầm', css: 'brightness(0.84) contrast(1.32) saturate(0.75)', ffmpeg: 'eq=brightness=-0.12:contrast=1.28:saturation=0.75' },
    { id: 'bright_skin', name: 'Sáng da Vlog', css: 'brightness(1.15) contrast(1.05) saturate(1.08)', ffmpeg: 'eq=brightness=0.11:contrast=1.04:saturation=1.08' },
    { id: 'korea_clean', name: 'Hàn Quốc trong trẻo', css: 'brightness(1.1) contrast(0.95) saturate(0.95) hue-rotate(-5deg)', ffmpeg: 'eq=brightness=0.08:contrast=0.96:saturation=0.96' },
    { id: 'japan_fresh', name: 'Nhật Bản mát mắt', css: 'brightness(1.08) saturate(0.9) hue-rotate(12deg)', ffmpeg: 'eq=brightness=0.06:saturation=0.9,colorbalance=bs=0.08:gs=0.04' },
    { id: 'sunset_glow', name: 'Hoàng hôn vàng', css: 'sepia(0.38) saturate(1.55) hue-rotate(-14deg)', ffmpeg: 'eq=saturation=1.45,colorbalance=rs=0.14:gs=0.03:bs=-0.1' },
    { id: 'cyberpunk', name: 'Cyberpunk Neon', css: 'contrast(1.32) saturate(1.85) hue-rotate(-28deg)', ffmpeg: 'eq=contrast=1.28:saturation=1.75,colorbalance=rs=0.1:bs=0.14' },
    { id: 'forest_green', name: 'Rừng xanh sâu', css: 'hue-rotate(24deg) saturate(1.22) contrast(1.12)', ffmpeg: 'eq=saturation=1.18:contrast=1.1,colorbalance=gs=0.1:rs=-0.05' },
    { id: 'food_fresh', name: 'Ẩm thực ngon mắt', css: 'saturate(1.42) contrast(1.14) brightness(1.07)', ffmpeg: 'eq=saturation=1.38:contrast=1.12:brightness=0.05' },
    { id: 'coffee_brown', name: 'Nâu cà phê', css: 'sepia(0.48) contrast(1.15) brightness(0.93)', ffmpeg: 'eq=contrast=1.12:brightness=-0.05,colorbalance=rs=0.09:bs=-0.12' },
    { id: 'cherry_pink', name: 'Hồng anh đào', css: 'brightness(1.1) saturate(1.25) hue-rotate(-20deg)', ffmpeg: 'eq=brightness=0.08:saturation=1.2,colorbalance=rs=0.1:bs=0.05' },
    { id: 'ocean_blue', name: 'Xanh đại dương', css: 'saturate(1.32) hue-rotate(18deg) contrast(1.1)', ffmpeg: 'eq=saturation=1.25:contrast=1.08,colorbalance=bs=0.14:gs=0.05' },
    { id: 'autumn_leaf', name: 'Lá vàng mùa thu', css: 'sepia(0.42) saturate(1.48) contrast(1.12)', ffmpeg: 'eq=saturation=1.4:contrast=1.1,colorbalance=rs=0.13:gs=0.05:bs=-0.11' },
    { id: 'winter_ice', name: 'Băng tuyết lạnh', css: 'brightness(1.12) saturate(0.75) hue-rotate(16deg)', ffmpeg: 'eq=brightness=0.09:saturation=0.78,colorbalance=bs=0.12' },
    { id: 'matte_fade', name: 'Mờ lì thời trang', css: 'contrast(0.84) brightness(1.08) saturate(0.85)', ffmpeg: 'eq=contrast=0.86:brightness=0.06:saturation=0.88' },
    { id: 'hdr_pop', name: 'HDR nổi khối', css: 'contrast(1.38) saturate(1.35) brightness(1.03)', ffmpeg: 'eq=contrast=1.32:saturation=1.3,unsharp=5:5:0.8:5:5:0.0' },
    { id: 'retro_90s', name: 'Thập niên 90', css: 'sepia(0.28) contrast(1.18) saturate(1.22) hue-rotate(-8deg)', ffmpeg: 'eq=contrast=1.15:saturation=1.18,colorbalance=rs=0.06:gs=0.05:bs=-0.06' },
    { id: 'night_neon', name: 'Đêm thành phố', css: 'brightness(0.92) contrast(1.34) saturate(1.55) hue-rotate(-14deg)', ffmpeg: 'eq=brightness=-0.05:contrast=1.3:saturation=1.45,colorbalance=bs=0.12' },
    { id: 'luxury_gold', name: 'Vàng sang trọng', css: 'sepia(0.32) contrast(1.22) brightness(1.04) saturate(1.28)', ffmpeg: 'eq=contrast=1.18:saturation=1.22,colorbalance=rs=0.12:gs=0.07:bs=-0.1' }
  ];

  // 30 hiệu ứng chú thích và TTS động (có đầy đủ mode, style, accent, glow cho renderAnimatedCaption)
  const CAPTION_ANIMATIONS = [
    { id: 'word_pop', name: 'Pop từng từ', desc: 'Từng từ phóng to bật lên theo giọng đọc', badge: 'Nổi bật', mode: 'word', style: 'pop', accent: '#ffffff', glow: '', activeColor: '#ffffff', boxColor: '' },
    { id: 'slide_up_fade', name: 'Trượt lên', desc: 'Chú thích lướt từ dưới lên mượt mà', badge: 'Mượt mà', mode: 'line', style: 'slide_up', accent: '#ffffff', glow: '', activeColor: '#ffffff', boxColor: '' },
    { id: 'typewriter', name: 'Đánh máy', desc: 'Hiện dần từng ký tự mượt theo dòng cố định', badge: 'Cổ điển', mode: 'chars', style: 'typewriter', accent: '#ffffff', glow: '', activeColor: '#ffffff', boxColor: '' },
    { id: 'word_glow_box', name: 'Phát sáng nền vàng', desc: 'Chạy khung màu nổi bật từng từ đang nói', badge: 'Nổi bật', mode: 'karaoke', style: 'box', accent: '#facc15', glow: '', activeColor: '#111111', boxColor: '#facc15' },
    { id: 'karaoke_cyan', name: 'Karaoke xanh ngọc', desc: 'Tô sáng từng từ màu xanh ngọc theo nhịp', badge: 'Karaoke', mode: 'karaoke', style: 'color', accent: '#00f2ea', glow: '#00f2ea', activeColor: '#00f2ea', boxColor: '' },
    { id: 'karaoke_gold', name: 'Karaoke vàng kim', desc: 'Chữ chuyển vàng rực phát sáng theo từng từ', badge: 'Karaoke', mode: 'karaoke', style: 'color', accent: '#fde047', glow: '#facc15', activeColor: '#fde047', boxColor: '' },
    { id: 'box_red_pop', name: 'Hộp đỏ giật tít', desc: 'Nền hộp đỏ nổi bật từng chữ đang đọc', badge: 'Hộp chữ', mode: 'karaoke', style: 'box', accent: '#ef4444', glow: '', activeColor: '#ffffff', boxColor: '#ef4444' },
    { id: 'box_purple_glow', name: 'Hộp tím Neon', desc: 'Khung tím phát sáng hiện đại', badge: 'Hộp chữ', mode: 'karaoke', style: 'box', accent: '#7c3aed', glow: '#7c3aed', activeColor: '#ffffff', boxColor: '#7c3aed' },
    { id: 'box_green_neon', name: 'Hộp xanh lá Neon', desc: 'Khung xanh lá rực chữ đen sắc nét', badge: 'Hộp chữ', mode: 'karaoke', style: 'box', accent: '#4ade80', glow: '', activeColor: '#091314', boxColor: '#4ade80' },
    { id: 'box_cyan_pill', name: 'Viên thuốc xanh ngọc', desc: 'Nền bo tròn xanh ngọc hiện đại', badge: 'Hộp chữ', mode: 'karaoke', style: 'box', accent: '#22d3ee', glow: '', activeColor: '#091314', boxColor: '#22d3ee' },
    { id: 'box_black_glass', name: 'Khung kính tối', desc: 'Nền đen mờ bo góc phong cách tối giản', badge: 'Tối giản', mode: 'line', style: 'fade', accent: '#ffffff', glow: '', activeColor: '#ffffff', boxColor: 'rgba(0,0,0,0.78)' },
    { id: 'box_white_bold', name: 'Khung trắng chữ đen', desc: 'Nền trắng nổi bật chữ đen đậm', badge: 'Tối giản', mode: 'karaoke', style: 'box', accent: '#ffffff', glow: '', activeColor: '#111111', boxColor: '#ffffff' },
    { id: 'bounce_up', name: 'Nảy lên từng từ', desc: 'Mỗi từ nhảy bật lên nhẹ nhàng', badge: 'Chuyển động', mode: 'word', style: 'drop', accent: '#38bdf8', glow: '', activeColor: '#38bdf8', boxColor: '' },
    { id: 'bounce_elastic', name: 'Nảy đàn hồi mạnh', desc: 'Hiệu ứng lò xo co giãn sinh động', badge: 'Chuyển động', mode: 'line', style: 'bounce', accent: '#fb923c', glow: '', activeColor: '#fb923c', boxColor: '' },
    { id: 'wave_flow', name: 'Lượn sóng mềm mại', desc: 'Các từ nhấp nhô theo sóng âm thanh', badge: 'Chuyển động', mode: 'line', style: 'wave', accent: '#a78bfa', glow: '', activeColor: '#a78bfa', boxColor: '' },
    { id: 'word_by_word', name: 'Hiện đơn từng từ', desc: 'Chỉ hiện đúng 1 từ lớn ở giữa màn hình', badge: 'Nhanh', mode: 'word', style: 'pop', accent: '#fde047', glow: '', activeColor: '#fde047', boxColor: '' },
    { id: 'two_word_punch', name: 'Cặp 2 từ đấm mạnh', desc: 'Cắt từng cụm phóng to dứt khoát', badge: 'Nhanh', mode: 'word', style: 'punch', accent: '#ffffff', glow: '', activeColor: '#ffffff', boxColor: '' },
    { id: 'slide_left_snap', name: 'Lướt ngang dứt khoát', desc: 'Chú thích trượt nhanh từ cạnh phải vào', badge: 'Mượt mà', mode: 'line', style: 'slide_left', accent: '#67e8f9', glow: '', activeColor: '#67e8f9', boxColor: '' },
    { id: 'zoom_slam', name: 'Đập cận cảnh', desc: 'Từ hiện tại đập từ xa xuống cực mạnh', badge: 'Mạnh mẽ', mode: 'word', style: 'punch', accent: '#f87171', glow: '', activeColor: '#f87171', boxColor: '' },
    { id: 'shake_hype', name: 'Rung phấn khích', desc: 'Từ nhấn mạnh rung nhẹ theo giọng nói', badge: 'Mạnh mẽ', mode: 'word', style: 'shake', accent: '#facc15', glow: '', activeColor: '#facc15', boxColor: '' },
    { id: 'glitch_neon', name: 'Lệch màu Glitch', desc: 'Tách kênh xanh đỏ công nghệ trên từ nhấn', badge: 'Công nghệ', mode: 'line', style: 'glitch', accent: '#00f2ea', glow: '#00f2ea', activeColor: '#00f2ea', boxColor: '' },
    { id: 'neon_pink_glow', name: 'Phát sáng hồng Neon', desc: 'Hào quang hồng rực rỡ nổi bật ban đêm', badge: 'Phát sáng', mode: 'line', style: 'fade', accent: '#f472b6', glow: '#f472b6', activeColor: '#f472b6', boxColor: '' },
    { id: 'neon_blue_glow', name: 'Phát sáng xanh điện', desc: 'Ánh sáng xanh dương điện tử', badge: 'Phát sáng', mode: 'line', style: 'fade', accent: '#60a5fa', glow: '#60a5fa', activeColor: '#60a5fa', boxColor: '' },
    { id: 'underline_sweep', name: 'Gạch chân chạy sáng', desc: 'Tô sáng chạy nhịp theo từng từ', badge: 'Thanh lịch', mode: 'karaoke', style: 'color', accent: '#fde047', glow: '', activeColor: '#fde047', boxColor: '' },
    { id: 'comic_outline', name: 'Viền truyện tranh', desc: 'Chữ vàng viền đen dày nổi bật', badge: 'Nổi bật', mode: 'word', style: 'viral', accent: '#fde047', glow: '', activeColor: '#fde047', boxColor: '' },
    { id: 'cinematic_wide', name: 'Điện ảnh giãn chữ', desc: 'Chữ in hoa thưa nét hiện mượt sang trọng', badge: 'Điện ảnh', mode: 'line', style: 'expand', accent: '#f8fafc', glow: '', activeColor: '#f8fafc', boxColor: '' },
    { id: 'rainbow_shift', name: 'Đổi màu cầu vồng', desc: 'Mỗi từ luân phiên sắc màu trẻ trung', badge: 'Vui nhộn', mode: 'word', style: 'stretch', accent: '#34d399', glow: '', activeColor: '#34d399', boxColor: '' },
    { id: 'blur_focus_in', name: 'Lấy nét từ mờ', desc: 'Chú thích hiện rõ mượt mà', badge: 'Điện ảnh', mode: 'line', style: 'fade', accent: '#ffffff', glow: '', activeColor: '#ffffff', boxColor: '' },
    { id: 'tilt_swing', name: 'Nghiêng lắc vui mắt', desc: 'Từ đang nói nghiêng nhẹ tạo điểm nhấn', badge: 'Vui nhộn', mode: 'word', style: 'tilt', accent: '#fbbf24', glow: '', activeColor: '#fbbf24', boxColor: '' },
    { id: 'gradient_fire', name: 'Sắc lửa rực cháy', desc: 'Hào quang cam đỏ rực rỡ thu hút ánh nhìn', badge: 'Mạnh mẽ', mode: 'line', style: 'flicker', accent: '#fb923c', glow: '#fb923c', activeColor: '#fb923c', boxColor: '' }
  ];

  // Danh sách hiệu ứng chữ cho giao diện. Màu luôn theo chữ, nên các mẫu chỉ khác nhau về màu được gộp vào "same"
  const TEXT_EFFECTS = [
    { id: 'none', name: 'Không' },
    { id: 'karaoke', name: 'Karaoke', same: ['karaoke_cyan', 'karaoke_gold', 'underline_sweep'] },
    { id: 'word_glow_box', name: 'Hộp theo từ', same: ['box_red_pop', 'box_purple_glow', 'box_green_neon', 'box_cyan_pill', 'box_white_bold'] },
    { id: 'word_pop', name: 'Pop từng từ', same: ['word_by_word', 'comic_outline'] },
    { id: 'two_word_punch', name: 'Đấm mạnh', same: ['zoom_slam'] },
    { id: 'bounce_up', name: 'Rơi từng từ' },
    { id: 'tilt_swing', name: 'Nghiêng lắc' },
    { id: 'shake_hype', name: 'Rung' },
    { id: 'rainbow_shift', name: 'Phồng từng từ' },
    { id: 'typewriter', name: 'Đánh máy' },
    { id: 'slide_up_fade', name: 'Trượt lên' },
    { id: 'slide_left_snap', name: 'Lướt ngang' },
    { id: 'blur_focus_in', name: 'Mờ dần', same: ['box_black_glass'] },
    { id: 'bounce_elastic', name: 'Nảy đàn hồi' },
    { id: 'wave_flow', name: 'Lượn sóng' },
    { id: 'cinematic_wide', name: 'Giãn chữ' },
    { id: 'neon_pink_glow', name: 'Phát sáng', same: ['neon_blue_glow'] },
    { id: 'gradient_fire', name: 'Nhấp nháy' },
    { id: 'glitch_neon', name: 'Glitch' }
  ];

  // Gói mở rộng: 50 mẫu mỗi loại, công thức nằm ở fx-pack.js và text-fx.js
  VIDEO_EFFECTS.push(...FxPack.VIDEO_EFFECTS);
  VIDEO_TRANSITIONS.push(...FxPack.VIDEO_TRANSITIONS);
  COLOR_FILTERS.push(...FxPack.COLOR_FILTERS);
  for (const { id, name } of TextFx.LIST) {
    CAPTION_ANIMATIONS.push({ id, name, desc: name, badge: '', mode: 'units', style: id, accent: '#ffffff', glow: '', activeColor: '#ffffff', boxColor: '' });
    TEXT_EFFECTS.push({ id, name });
  }

  // Nhóm cho ô chọn ở đầu mỗi danh sách; mẫu cũ xếp theo mã
  const groupBy = (list, rules, rest) => list.forEach((x) => { if (x.id !== 'none' && !x.group) x.group = (rules.find(([re]) => re.test(x.id)) || [0, rest])[1]; });
  const groupsOf = (list, order) => order.filter((g) => list.some((x) => x.group === g));
  groupBy(COLOR_FILTERS, [[/^[pn]_/, 'Theo chủ đề'], [/^c_|cinematic|noir|teal|moody|cyberpunk/, 'Điện ảnh'], [/^f_|fuji_film|kodak_gold/, 'Phim màu khác'], [/^b_|bw_/, 'Phim đen trắng'], [/^[tx]_/, 'Sáng tạo'], [/vintage|90/, 'Vintage']], 'Cơ bản');
  groupBy(VIDEO_EFFECTS, [[/^m_|shake|zoom_|pulse/, 'Chuyển động'], [/^c_|negative|thermal|oil|comic|sharpen|clarity/, 'Màu'], [/slats/, 'Lát cắt'], [/focus|ghost|rgbbeat|blur|dreamy|glitch/, 'Chồng lớp'], [/^x_|mirror|flip/, 'Ghép khung'], [/viewfinder|crt|old_tv|vhs|grain|scratch/, 'Màn hình'], [/film35|polaroid|frame|vignette|bars/, 'Khung viền'], [/leak|rays|lightning|disco|laser|paparazzi|flash|neon|flare|sparkle|firework/, 'Ánh sáng'], [/fog|rain|snow|droplets/, 'Thời tiết và tốc độ']], 'Hạt bay');
  groupBy(VIDEO_TRANSITIONS, [[/^t2_(star|heart|diamond|hex|cross|flower|gear|xopen)$|circle|rectcrop/, 'Mở hình'], [/^t2_(checker|tiles|dots|honey|shards|gems|snake|whirl|plus)$|pixelize/, 'Lưới ô'], [/^t2_(torn|wave|zigzag|wiper|fan|spiral|barn|corners|tide|bolt|cloud)$|wipe|smooth|diag(tl|tr|bl|br)|radial/, 'Quét'], [/^t2_(blind|equalizer|streaks|bubbles|scribble|stairs|barcode|rings|brush|ink|digital)|slice/, 'Dải và hạt'], [/^t2_(strips|burst|leak|burn|tv|shutter|curtain|eyelid|ripplecolor|paintpour|triplebeat)$/, 'Lớp che'], [/^t2_|slide|zoomin/, 'Chuyển động']], 'Cơ bản');
  const timedNow = new Set(TextFx.LIST.filter((x) => x.def.now).map((x) => x.id));
  TEXT_EFFECTS.forEach((x) => { const f = TextFx.LIST.find((y) => y.id === x.id); if (f && f.group) x.group = f.group; else if (timedNow.has(x.id)) x.group = 'Theo từ đang đọc'; });
  groupBy(TEXT_EFFECTS, [[/^ch_/, 'Vào theo chữ cái'], [/^w_/, 'Vào theo từ'], [/^l_/, 'Vào cả câu'], [/^p_/, 'Chuyển động liên tục'], [/^io_/, 'Vào và ra']], 'Cơ bản');
  const GROUPS = {
    filter: groupsOf(COLOR_FILTERS, ['Fujifilm', 'Kodak', 'Phim màu khác', 'Phim đen trắng', 'Điện ảnh', 'Vintage', 'Theo chủ đề', 'Sáng tạo', 'Cơ bản']),
    effect: groupsOf(VIDEO_EFFECTS, ['Phim và ảnh xưa', 'Chuyển động', 'Màu', 'Nét vẽ', 'Ghép khung', 'Lát cắt', 'Chồng lớp', 'Hạt bay', 'Ánh sáng', 'Khung viền', 'Màn hình', 'Thời tiết và tốc độ']),
    transition: groupsOf(VIDEO_TRANSITIONS, ['Cơ bản', 'Mở hình', 'Khép hình', 'Lưới ô', 'Quét', 'Dải và hạt', 'Chuyển động', 'Lớp che', 'Máy quay 3D', 'Ánh sáng', 'Lửa', 'Nước và khói', 'Giấy và vải', 'Vật thể', 'Méo hình', 'Mờ và tan', 'Vẽ và in', 'Nhiễu và retro']),
    textfx: groupsOf(TEXT_EFFECTS, ['Cơ bản', 'Vào theo chữ cái', 'Vào theo từ', 'Theo từ đang đọc', 'Vào cả câu', 'Chuyển động liên tục', 'Vào và ra'])
  };

  return {
    GROUPS,
    TEXT_EFFECTS,
    VIETNAMESE_FONTS,
    TEXT_STYLE_PRESETS,
    BGM_TRACKS,
    VIDEO_EFFECTS,
    VIDEO_TRANSITIONS,
    COLOR_FILTERS,
    CAPTION_ANIMATIONS
  };
});
