/* FrameLab Studio - Tỷ lệ khung hình: một bảng dùng chung cho giao diện, xem trước và xuất video */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabRatios = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // size: khung xem trước, luôn đúng tỷ lệ
  const LIST = [
    { id: '9:16', name: 'Dọc', size: [540, 960] },
    { id: '16:9', name: 'Ngang', size: [960, 540] },
    { id: '1:1', name: 'Vuông', size: [720, 720] },
    { id: '4:5', name: 'Dọc ngắn', size: [640, 800] },
    { id: '5:4', name: 'Ngang ngắn', size: [800, 640] },
    { id: '3:4', name: 'Ảnh dọc', size: [660, 880] },
    { id: '4:3', name: 'Ảnh ngang', size: [880, 660] },
    { id: '2:3', name: 'Poster dọc', size: [600, 900] },
    { id: '3:2', name: 'Máy ảnh', size: [900, 600] },
    { id: '1:2', name: 'Dọc dài', size: [500, 1000] },
    { id: '2:1', name: 'Ngang dài', size: [1000, 500] },
    { id: '9:21', name: 'Dọc siêu dài', size: [480, 1120] },
    { id: '21:9', name: 'Siêu rộng', size: [1120, 480] },
    { id: '1.85:1', name: 'Điện ảnh', size: [1110, 600] },
    { id: '2.35:1', name: 'Điện ảnh rộng', size: [1128, 480] }
  ];
  const IDS = LIST.map((r) => r.id);
  const valid = (id) => (IDS.includes(id) ? id : '9:16');
  const previewSize = (id) => LIST[IDS.indexOf(valid(id))].size.slice();

  // Cạnh ngắn bằng độ phân giải đã chọn, hai cạnh đều chẵn để FFmpeg nhận
  function exportSize(id, shortSide) {
    const [w, h] = previewSize(id);
    const k = (Number(shortSide) || 1080) / Math.min(w, h);
    const even = (v) => Math.round((v * k) / 2) * 2;
    return [even(w), even(h)];
  }

  return { LIST, IDS, valid, previewSize, exportSize };
});
