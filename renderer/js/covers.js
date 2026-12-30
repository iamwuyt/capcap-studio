/* FrameLab Studio - Ảnh bìa thật cho nhạc và âm thanh; có key Pixabay thì mỗi bài lấy một ảnh đúng chủ đề */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabCovers = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const ALL = 'ho,doi-cat,hem-nui,nui-da,rung-suong,hai-cau,bien-dem,chim-nui,nui-hoang-hon,canh-hoa,duong-xi,den-long,bai-bien,canh-thong,ve-tinh,thung-lung,bo-bien,nui-tuyet,dinh-tuyet,cau-tau,hoa-hong,cao-oc,tulip,co-gai,la-co,la-xanh,la-lon,vay-do,ao-hong,cua-so,anh-mat,nha-kinh,nha-da,cua-do,mu-mau,dua-xe,thuyen,hoa-cua-so,pho-co,thuyen-buom,ben-tau,suoi,cheo-thuyen,dao,tuong,hai-dang,may-bay,bo-da,nong-trai,vet,nha-go'.split(',');
  // [ảnh có sẵn, từ khóa Pixabay]
  const MAP = {
    'Quảng cáo': ['cao-oc,pho-co,cua-do,mu-mau,ao-hong', 'city business'],
    'Vui tươi': ['mu-mau,tulip,vet,thuyen,ao-hong,hoa-cua-so', 'happy friends summer'],
    'Cảm hứng': ['nui-hoang-hon,thung-lung,ho,cau-tau,dinh-tuyet', 'sunrise mountain'],
    'Thư giãn': ['bai-bien,bien-dem,dao,canh-hoa,suoi,la-lon', 'calm sea'],
    'Hùng tráng': ['nui-tuyet,dinh-tuyet,nui-da,hem-nui,may-bay', 'epic landscape'],
    'Điện tử': ['ve-tinh,cao-oc,nha-kinh,co-gai,dua-xe', 'neon lights'],
    'Hài hước': ['hai-cau,vet,mu-mau,cheo-thuyen,nong-trai', 'funny animal'],
    'Kịch tính': ['chim-nui,rung-suong,bo-bien,anh-mat,may-bay', 'storm clouds'],
    'Kinh dị': ['rung-suong,anh-mat,chim-nui,duong-xi,den-long', 'dark forest'],
    'Đa dạng': ['nha-go,nong-trai,ben-tau,thuyen-buom,bo-da,doi-cat', 'road travel'],
    'Lãng mạn': ['hoa-hong,hoa-cua-so,cua-so,cau-tau,vay-do,tulip', 'romantic couple'],
    'Nhạc phim': ['thung-lung,hem-nui,doi-cat,hai-dang,co-gai', 'cinematic landscape'],
    'Thế giới': ['pho-co,nha-go,tuong,den-long,thuyen,dao', 'culture travel'],
    'Chuyển cảnh': ['thuyen-buom,may-bay,dua-xe,chim-nui', 'motion blur'],
    'Vút': ['may-bay,thuyen-buom,chim-nui,dua-xe', 'speed motion'],
    'Vút ngược': ['bo-bien,thuyen-buom,hem-nui', 'light trails'],
    'Quẹt': ['canh-hoa,la-xanh,cao-oc', 'brush paint'],
    'Lướt nhanh': ['dua-xe,cheo-thuyen,may-bay', 'racing speed'],
    'Dâng và hạ': ['cau-tau,nui-tuyet,dinh-tuyet', 'rocket launch'],
    'Cú đập điện ảnh': ['cheo-thuyen,bo-bien,nui-da', 'explosion fire'],
    'Va chạm': ['cheo-thuyen,nui-da,bo-da', 'broken glass'],
    'Trầm và nổ': ['bo-bien,nui-da,chim-nui', 'thunder lightning'],
    'Lấp lánh': ['bien-dem,hoa-hong,canh-hoa', 'sparkle glitter'],
    'Kỹ thuật số': ['ve-tinh,cao-oc', 'digital technology'],
    'Công nghệ': ['ve-tinh,cao-oc', 'technology robot'],
    'Số liệu': ['cao-oc,ve-tinh', 'data screen'],
    'Giao diện': ['cao-oc,canh-hoa,cua-do', 'smartphone app'],
    'Hoạt hình': ['vet,mu-mau,hai-cau', 'colorful toys'],
    'Thông báo': ['hai-dang,cua-do,den-long', 'bell'],
    'Đồ vật': ['den-long,cua-so,mu-mau', 'vintage objects'],
    'Đời thường': ['nha-da,cua-so,nha-go,nong-trai', 'home life'],
    'Bụp, pop': ['tulip,canh-hoa,mu-mau', 'balloons'],
    'Nhạc hiệu logo': ['tuong,cao-oc,hai-dang', 'golden light'],
    'Máy móc': ['dua-xe,may-bay,ben-tau', 'gears machine'],
    'Điện thoại': ['cao-oc,co-gai', 'telephone'],
    'Bàn phím': ['cua-do,cao-oc', 'keyboard typing'],
    'Tiền': ['pho-co,cao-oc', 'coins money'],
    'Bán hàng': ['pho-co,cua-do', 'shopping'],
    'Thời gian': ['doi-cat,hai-dang', 'clock'],
    'Viết và vẽ': ['cua-so,canh-hoa', 'pencil drawing'],
    'Ăn mừng': ['tulip,hoa-cua-so,vet', 'celebration confetti'],
    'Chúc mừng': ['tulip,hoa-cua-so', 'party celebration'],
    'Nhấn mạnh': ['cua-do,nui-hoang-hon', 'spotlight stage'],
    'Biến hình': ['hem-nui,la-lon', 'abstract shapes'],
    'Hiện và biến mất': ['rung-suong,cau-tau', 'fog'],
    'Nảy, xoay, zoom': ['dua-xe,mu-mau', 'spinning carousel'],
    'Âm đơn': ['bien-dem,canh-hoa', 'piano music'],
    'Phép thuật': ['bien-dem,rung-suong,hoa-hong', 'magic light'],
    'Giọng nói': ['co-gai,anh-mat,tuong', 'microphone'],
    'Động vật': ['hai-cau,vet,chim-nui', 'animals'],
    'Nước và bùn': ['bo-bien,suoi,ho,bai-bien', 'water splash'],
    'Thiên nhiên': ['rung-suong,canh-thong,suoi,thung-lung', 'nature forest'],
    'Bước chân': ['doi-cat,bai-bien,hem-nui', 'walking shoes'],
    'Cửa và khóa': ['cua-do,cua-so,nha-da', 'door lock'],
    'Giấy và viết': ['cua-so,tulip,la-co', 'paper book'],
    'Bếp và đồ ăn': ['nha-go,nong-trai,hoa-cua-so', 'kitchen'],
    'Dụng cụ': ['ben-tau,nha-go,nong-trai', 'tools workshop'],
    'Kim loại': ['cau-tau,cao-oc,ben-tau', 'metal steel'],
    'Gỗ, đá, vỡ': ['nui-da,bo-da,nha-go', 'wood stone'],
    'Xe và máy': ['dua-xe,may-bay,thuyen', 'car engine'],
    'Khoa học viễn tưởng': ['ve-tinh,bien-dem,nha-kinh', 'space galaxy'],
    'Trò chơi cổ điển': ['mu-mau,dua-xe,vet', 'arcade game'],
    'Súng và laser': ['ve-tinh,chim-nui,nui-da', 'laser light'],
    'Nổ và pháo': ['nui-hoang-hon,den-long,bo-bien', 'fireworks'],
    'Trống và gõ': ['mu-mau,den-long,pho-co', 'drums'],
    'Nhạc cụ': ['cua-so,hoa-hong,pho-co', 'guitar piano'],
    'Vòng lặp nhạc': ['cao-oc,bien-dem,co-gai', 'music studio'],
    'Âm lạ': ['anh-mat,duong-xi,la-lon', 'surreal'],
    'Nhạc nền video': ['thung-lung,ho,cao-oc,bai-bien,pho-co', 'video camera travel']
  };
  const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  const live = new Map();
  let load = null;

  // Trả về địa chỉ ảnh cho một bài. Bài cạnh nhau trong cùng nhóm không trùng ảnh khi nhóm có đủ ảnh
  function urlFor(item, index) {
    const got = live.get(item.cat);
    if (Array.isArray(got) && got.length) return got[index % got.length];
    const own = MAP[item.cat] ? MAP[item.cat][0].split(',') : ALL;
    const pool = own.concat(ALL.filter((x) => !own.includes(x)));
    return `../assets/covers/${pool[index < own.length ? index : (index * 7 + hash(item.cat)) % pool.length]}.webp`;
  }
  // Tải ảnh Pixabay cho nhóm đang xem, mỗi nhóm một lần cho cả phiên
  function request(cat, done) {
    if (!load || live.has(cat) || !MAP[cat]) return;
    live.set(cat, true);
    load(MAP[cat][1]).then((urls) => { live.set(cat, urls); if (urls.length) done(); }).catch(() => live.delete(cat));
  }
  return { urlFor, request, setLoader: (fn) => { load = fn; live.clear(); }, ALL, MAP };
});
