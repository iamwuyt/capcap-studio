/* FrameLab Studio - Danh sách chuyển tiếp GL. Do scripts/ext/build.js ghi, không sửa tay */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabGlList = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const GROUPS = {"giay":"Giấy và vải","hinh":"Mở hình","lua":"Lửa","luoi":"Lưới ô","may":"Máy quay 3D","meo":"Méo hình","mo":"Mờ và tan","nuoc":"Nước và khói","quet":"Quét","retro":"Nhiễu và retro","sang":"Ánh sáng","vat":"Vật thể","ve":"Vẽ và in"};
  const ROWS = `
Accordion|Gấp xếp đàn|giay
AccretionDisk|Hố đen nuốt hình|sang
AirShow|Phi đội bay qua|vat
Alike|Tan theo mảng màu|mo
Anaglyph|Kính 3D đỏ xanh|retro
Anodize|Ánh titan|mo
ApertureWipe|Khẩu độ máy ảnh|hinh
ArcLeaps|Nét nhảy vòng cung|quet
Arcing|Tia điện nhảy|sang
ArrowWipe|Mũi tên lao tới|hinh
Ascii|Hình thành ký tự|retro
Atom|Hạt nhân nguyên tử|sang
BadBytes|Dữ liệu lỗi dần|retro
BandWipe|Dải quét ngược nhau|quet
BeadUp|Đọng thành giọt|nuoc
BentRays|Tia uốn cong|quet
BillowWipe|Khối màu cuộn tràn|nuoc
Bite|Cắn từng miếng|vat
BlackLight|Đèn cực tím|sang
Bleach|Vết tẩy loang|mo
BlockCover|Ô màu phủ kín|luoi
BlockSlide|Khối trượt ra|luoi
BloomDissolve|Tan trong quầng sáng|sang
Blossom|Nụ hoa bung nở|giay
Blueprint|Bản vẽ kỹ thuật|ve
BokehDissolve|Tan đốm bokeh|sang
BookFlip|Lật trang sách|giay
Bottleneck|Thắt cổ chai|meo
Bounce|Rơi nảy|quet
BowTie|Nơ dọc|hinh
BowTieHorizontal|Nơ ngang|hinh
BoxClose|Nối chấm thành ô|ve
Braid|Tết dải màu|quet
BrickCollapse|Tường gạch đổ|luoi
BrushWipe|Vệt cọ lớn|ve
Buffering|Chấm đang tải|retro
Bullseyes|Bia tròn|hinh
Bumpers|Bi va chạm|vat
BurnThrough|Cháy thủng|lua
ButterflyFlight|Bướm bay đi|vat
ButterflyWaveScrawler|Sóng cánh bướm|meo
CameraShake|Rung máy mạnh|may
Capsules|Viên nhộng chéo|hinh
Captcha|Ô xác minh ảnh|luoi
CardDeal|Chia bài|giay
CardStunt|Xếp hình khán đài|luoi
CardSwipe|Vuốt lá bài|giay
CellDissolve|Tan theo tế bào|mo
Centrifuge|Máy ly tâm|may
Champagne|Phun sâm panh|nuoc
CheckerWave|Cờ ca rô lượn sóng|luoi
Chessboard|Bàn cờ hiện dần|luoi
Choppy|Mặt nước gợn|nuoc
Chrysanthemum|Pháo hoa cúc|lua
CircleBurst|Đĩa màu bung ra|hinh
CircleIris|Tròn khép mở|hinh
CircleOpen|Mở tròn mềm|hinh
CirclePacking|Xếp đầy vòng tròn|hinh
Clapperboard|Bảng dập cảnh|vat
Cleave|Chẻ đôi hình|luoi
ClockWipe|Kim đồng hồ quét|quet
Cloisonne|Tranh khảm chỉ vàng|ve
Clothesline|Phơi ảnh trên dây|giay
CloudBanks|Bốn tầng mây|nuoc
CloudDive|Lao qua mây|may
Coalesce|Mảng tối sáng nhập lại|mo
CodeRain|Mưa mã xanh|retro
CoinSettle|Đồng xu lắng xuống|vat
ColorCoords|Màu đẩy hình|meo
ColorDistance|Tan theo độ gần màu|mo
ColorFields|Bốn mảng màu|mo
ColorPanelWipe|Tấm màu quét qua|quet
ColorPhase|Lệch pha màu|mo
ColorPowder|Bột màu tung|nuoc
ColorWrap|Cuộn kênh màu|retro
Comb|Răng lược|quet
ComicPanels|Khung truyện tranh|ve
Condensation|Hơi nước trên kính|nuoc
CorePunch|Khoan lõi|luoi
CornerPin|Ghim góc|may
Crankshaft|Trục khuỷu|may
Craze|Men rạn|luoi
CrazyParametricFun|Đường cong lượn|meo
CropCircles|Vòng tròn đồng lúa|ve
CrossProcess|Tráng phim chéo|retro
CrossWarp|Kéo giãn chéo|meo
CrossZoom|Phóng nhòe|may
Crosshatch|Gạch chéo bút|ve
Crumple|Vò giấy|giay
CryoJets|Khói lạnh phun|nuoc
Cube|Xoay mặt hộp|may
CubistSplit|Mảnh lập thể|luoi
Curdle|Đông vón|nuoc
CurtainRise|Rèm sân khấu kéo lên|giay
Curtains|Rèm mở đôi|giay
CurvedWipe|Quét cong|quet
CylinderRoll|Trống quay|may
Cymatics|Cát rung hoa văn|sang
DamBreak|Vỡ đập|nuoc
DarkAdapt|Mắt quen bóng tối|mo
DefocusBlur|Mất nét|mo
Deinterleave|Tách dòng quét|retro
Denoise|Hạt nhiễu hiện hình|retro
DiamondWipe|Thoi mở mềm|hinh
DiffuseDissolve|Tan mù sương|mo
Directional|Đẩy theo hướng|quet
DirectionalEased|Đẩy êm|quet
DirectionalScaled|Đẩy kèm thu nhỏ|quet
DirectionalWarp|Quét chéo nhòe|quet
DirectionalWipe|Quét chéo|quet
DiscCascade|Đĩa cắt nối tiếp|hinh
Disintegrate|Tan thành bụi|mo
DitherDissolve|Tan chấm lưới|retro
DominoFall|Domino đổ|luoi
Donut|Cuộn thành bánh vòng|may
DoomMelt|Chảy cột kiểu game cũ|retro
Doorway|Cánh cửa mở|may
DotMatrix|Máy game cầm tay|retro
Downburst|Mưa giông trút|nuoc
Drape|Tấm vải buông|giay
Dreamy|Mơ màng gợn sóng|meo
DreamyZoom|Phóng mơ màng|may
Drench|Tạt xô nước|nuoc
DropHop|Giọt nước nhảy|nuoc
Dunk|Nhúng bánh|vat
DuotoneFade|In hai mực|ve
EchoSlide|Trượt để vệt|quet
EdgeGlow|Viền phát sáng|sang
EmptySlot|Xếp ô trượt|luoi
EqualizerWipe|Cột sóng nhạc|quet
EuclidSquares|Ô vuông Euclid|luoi
EyeBlink|Mí mắt cong|hinh
FacetedGlass|Kính vát cạnh|meo
Fade|Mờ dần chuẩn|mo
FadeColor|Mờ qua màu|mo
FadeGrayscale|Mờ qua đen trắng|mo
Faint|Ngất xỉu|may
FallOver|Ngã ra sau|may
FalseReflection|Bóng nước giả|nuoc
FieldReversal|Kim nam châm đảo|luoi
Filament|Sợi đốt nguội dần|sang
FilmBurn|Lóa cháy phim|lua
FilmDissolve|Chồng mờ kiểu phim|mo
FilmLeader|Đếm ngược phim|retro
FilmStrip|Cuộn phim trượt|retro
Fisheye|Mắt cá phồng|meo
FiveTriangles|Tam giác vỡ dần|luoi
FlameJets|Cột lửa sân khấu|lua
FlameWipe|Tường lửa|lua
FlashFade|Lóe sáng giữa|sang
FlowDissolve|Dòng xoáy|nuoc
FlowerWipe|Bông hoa mở|hinh
Flutter|Tờ giấy rơi|giay
FlyEye|Mắt ruồi|meo
FoilBalloon|Bóng bay bạc|vat
Fold|Mở gập|giay
FoldedInk|Mực gấp đôi|ve
ForceField|Khiên năng lượng|sang
FrostWipe|Băng giá phủ|nuoc
FullHouse|Ô số Sudoku|luoi
Funnel|Hút vào phễu|meo
FurShake|Rũ lông|vat
GalacticYear|Dải ngân hà|sang
Gallery|Tranh trong phòng triển lãm|may
Gape|Khe cao su mở|meo
Gels|Kính màu lướt|sang
GeometricCollage|Ghép áp phích hình học|hinh
Girih|Hoa văn Ba Tư|ve
GlassPills|Thanh kính tròn|meo
GlassRelief|Nổi khối sau kính|meo
Gliders|Tế bào tự chạy|retro
GlintDissolve|Lấp lánh tia sao|sang
GlitchBands|Nhiễu dải ngang|retro
GlitchDisplace|Nhiễu xô khối|retro
GlitchFlicker|Nhiễu nhấp nháy|retro
GlitchMemories|Nhiễu khối ký ức|retro
GlitterDissolve|Kim sa lấp lánh|sang
Globe|Quả địa cầu|may
GlowDissolve|Tan viền nóng sáng|sang
GoldenAngle|Hoa hướng dương|hinh
GoldenHour|Hoàng hôn buông|sang
GoldenSpiral|Xoắn ốc vàng|hinh
GooeyWipe|Giọt dẻo nhập nhau|nuoc
GravityLens|Bẻ cong ánh sáng|meo
GreaseSpots|Vết dầu thấm giấy|ve
GridFlip|Lật lưới thẻ|luoi
Grisaille|Lớp lót nâu|ve
Halftone|Chấm in báo|ve
HandPlane|Bào gỗ|vat
HandPrints|Dấu tay nhiệt|vat
Headlong|Mảng tối lao tới|may
HeartWipe|Trái tim đập mở|hinh
HeatHaze|Hơi nóng rung|meo
HeatShrink|Màng co nhiệt|meo
HerringboneFold|Gấp xương cá|giay
Hexagonalize|Hóa lục giác|luoi
Highlighter|Bút dạ quang|ve
HilbertWipe|Đường Hilbert|luoi
HingedSquares|Ô vuông bản lề|luoi
Hologram|Ảnh ba chiều xanh|sang
HoneyDrip|Mật ong chảy|nuoc
Honeycomb|Tổ ong xoay|luoi
HoneycombFill|Mật đầy tổ|luoi
HorizontalClose|Khép trên dưới|quet
HorizontalHold|Tivi trôi ngang|retro
HorizontalOpen|Mở trên dưới|quet
HsvFade|Mờ qua cầu vồng|mo
HueDepth|Màu có chiều sâu|may
HyperbolicMosaic|Khảm hyperbol|hinh
IceFerns|Dương xỉ băng|nuoc
ImpactFrames|Khung va đập anime|ve
Inchworm|Sâu đo bò đi|vat
InkBleed|Mực loang trong nước|nuoc
InsetWipe|Cửa sổ lớn dần|hinh
InsideCube|Bên trong khối hộp|may
InterlaceWipe|Tải dòng xen kẽ|retro
InvertedPageCurl|Cuộn góc trang|giay
IrisFold|Gấp giấy khép ống|giay
Jackhammer|Búa phá tường|vat
JacobsLadder|Thang điện|sang
JacquardWeave|Dệt chỉ|giay
JetStreams|Luồng gió ngược|quet
Kaleidoscope|Kính vạn hoa|meo
KeyholeWipe|Lỗ khóa|hinh
KickSnare|Hai nhịp trống|may
KineticStripes|Sọc chuyển động|quet
Kite|Cánh diều bay|vat
Knead|Nhào bột|meo
Kolam|Hoa văn bột gạo|ve
Ladle|Múc từng muôi|nuoc
LaserClean|Laser làm sạch|sang
LavaLamp|Đèn dung nham|nuoc
LayoutGrid|Trang tạp chí|giay
LeafWipe|Chiếc lá mở|hinh
LedWall|Màn hình LED|retro
LeftRight|Trái phải ghép|quet
LensFlare|Lóa ống kính|sang
LensPush|Thấu kính đẩy|meo
LensWipe|Thấu kính tròn|meo
Lichen|Địa y lan|ve
LichtenbergBurn|Vân sét cháy|lua
LightRays|Tia nắng xuyên|sang
LightStreaks|Vệt sáng ngang|sang
LightWipe|Dải sáng quét|sang
LightningFlash|Sét đánh|sang
LightningRift|Sét xé hình|sang
LineFeed|In từng dòng|retro
Linkup|Nối chấm cùng màu|luoi
LiquidFill|Chất lỏng dâng|nuoc
LissajousTiles|Ô lượn Lissajous|luoi
LuminanceMelt|Chảy theo sáng tối|meo
Luminol|Phát quang xanh|sang
MarbleRace|Đua bi ve|vat
MarblingDissolve|Vân cẩm thạch|nuoc
MeltedCrayons|Sáp màu chảy|nuoc
Merger|Hai thiên thể nhập một|sang
MicroBrickCascade|Tường ô tí hon|luoi
Minesweeper|Dò mìn|luoi
MoireWipe|Vân moiré|hinh
Morph|Biến hình|meo
Mosaic|Lướt qua tranh khảm|luoi
MotionDrift|Kéo nhòe datamosh|retro
MultiplyBlend|Chồng nhân màu|mo
Multitude|Nhân bản theo nhịp|luoi
NailPolish|Quét sơn bóng|ve
NeonTrails|Vệt đua neon|sang
Neurons|Tế bào thần kinh|sang
Nightfall|Màn đêm phủ|sang
NoiseDissolve|Tan hạt ngẫu nhiên|mo
OffsetPrint|In lệch màu|ve
Orizome|Nhuộm giấy gấp|ve
Oscilloscope|Máy đo sóng|retro
OutlineCrumble|Nứt theo nét|luoi
OutlineFill|Tô từ đường viền|ve
OutlineTear|Rách theo nét|giay
Overexposure|Cháy sáng trắng|sang
PaintBucket|Đổ màu theo vùng|ve
PaintDissolve|Vẽ sơn dầu|ve
PaperFold|Gấp tờ giấy|giay
PaperLayers|Giấy cắt lớp|giay
PaperPlane|Máy bay giấy|giay
PaperTear|Xé đôi tờ giấy|giay
ParallaxPush|Máy lướt qua cột|may
ParallaxSlices|Lát trượt lệch tầng|quet
PenroseWipe|Ô gạch Penrose|hinh
Perforate|Xé theo lỗ tem|giay
PerlinDissolve|Tan mảng mây|mo
PetalGust|Gió cánh hoa|vat
PhotoDevelop|Rửa ảnh lấy liền|retro
Photocopy|Bản photocopy|ve
Physarum|Nấm nhầy lan|ve
PinchLift|Nhúm khăn nhấc lên|giay
Pinwheel|Chong chóng|hinh
PixelStretch|Kéo giãn điểm ảnh|retro
Pixelize|Vỡ ô vuông|retro
PlasmaDissolve|Tan plasma|mo
PlasmaGlobe|Quả cầu plasma|sang
PlusWipe|Dấu cộng mở|hinh
PointCharges|Điện tích|sang
Pointillism|Tranh chấm màu|ve
PolkaDotsCurtain|Rèm chấm bi|hinh
PopIn|Thẻ bật lên|may
PosterPaste|Dán áp phích|giay
Pound|Đấm từng cú|may
PowerKaleido|Vạn hoa xoay mạnh|meo
PrimaryLights|Ba đèn màu gốc|sang
Primitives|Khối hình cơ bản|hinh
Prisms|Lăng trụ quay|may
ProgressiveLoad|Ảnh nét dần|retro
ProjectorThrow|Máy chiếu rọi|sang
Pupil|Trong con ngươi|may
Puzzle|Mảnh xếp hình|luoi
PuzzleCube|Khối Rubik|luoi
QuadTurn|Cụm ô xoay|luoi
QuadtreeBlocks|Khối chia tư|luoi
Quicksilver|Giọt thủy ngân|nuoc
RadarSweep|Radar quét|sang
RadialWipe|Quét vòng|quet
RainPuddle|Vũng mưa|nuoc
RainbowLanes|Làn cầu vồng|quet
RandomSquares|Ô vuông lốm đốm|luoi
Reassemble|Vỡ rồi ghép lại|luoi
Rebound|Bóng nảy phá gạch|vat
Recast|Màu cũ vẽ hình mới|mo
RectangleCover|Khung chữ nhật phủ|hinh
RectangleIris|Chữ nhật khép mở|hinh
ReededGlass|Kính sọc|meo
Reentry|Sao băng vỡ|lua
Reflow|Dòng chữ chảy|luoi
Refraction|Kính lỏng khúc xạ|meo
Resurface|Xe láng băng|vat
Revolve|Xoáy phóng to|may
RibbonTwist|Dải ruy băng xoắn|giay
RingSpin|Vòng đồng tâm xoay|hinh
RingsWipe|Vòng lan nối tiếp|hinh
Ripple|Gợn sóng tròn|nuoc
RodCoils|Thép nóng cuộn|lua
Rolls|Cuộn quanh góc|may
RotateScaleFade|Xoay thu mờ|may
RotateScaleVanish|Xoay nhỏ biến mất|may
RoughToFine|Từ thô đến nét|ve
Runway|Sàn bóng ngã ngửa|may
SandDrift|Tranh cát|nuoc
SandThrough|Chà nhám|vat
Sandblast|Phun cát|nuoc
SawtoothWipe|Răng cưa quét|quet
ScratchOff|Cào thẻ|vat
ScreenPrintWipe|In lụa|ve
ScrollWaves|Sóng tranh Nhật|nuoc
SequinStroke|Vuốt kim sa|vat
ShadowPlay|Bóng ba màu|sang
ShardPush|Mảnh tam giác đẩy|luoi
Shatter|Kính vỡ|luoi
Shoal|Đàn cá bạc|vat
Shockwave|Sóng xung kích|luoi
ShoreWash|Sóng vỗ bờ|nuoc
Shred|Máy hủy giấy|giay
ShutterWipe|Màn trập ngang|quet
Simmer|Sôi sùng sục|nuoc
SimpleFlip|Lật ngang|may
SimpleZoom|Phóng vào|may
SimpleZoomOut|Thu ra|may
SketchDissolve|Phác bút chì|ve
SkiTracks|Vệt trượt tuyết|nuoc
SkyLanterns|Đèn trời|vat
SlashSplit|Nhát chém chéo|luoi
SlideAwayRight|Trượt lộ cảnh mờ|quet
SlideProjector|Máy chiếu phim dương|retro
Slides|Trượt vào ra|quet
SlidingGrid|Lưới đen kéo qua|luoi
Slipstream|Dòng khí màu|quet
SlitScan|Khe quét dọc|quet
SlitStretch|Lưới khe giãn|luoi
SlitThread|Luồn qua khe|giay
SlotReels|Máy quay số|luoi
SmokeDissolve|Khói cuộn|nuoc
SnakeBlockWipe|Ô chạy hình rắn|luoi
Snap|Bẻ gãy tấm ván|luoi
Snapshot|Chụp ảnh in ra|vat
SnowballFight|Ném tuyết|vat
Snowflake|Bông tuyết giấy|hinh
Soak|Nước thấm giấy|nuoc
SoapDrop|Giọt xà phòng|nuoc
SoapFilm|Màng bong bóng|nuoc
Somersault|Ô vuông lộn nhào|may
SourceSink|Trào ra hút vào|meo
SparkCurtain|Thác pháo hoa|lua
Sparkler|Pháo bông viết chữ|lua
SpectralTrails|Vệt quang phổ|sang
Spectrum|Tách bảy màu|sang
SpeedLines|Đường tốc độ truyện tranh|ve
Sphere|Cuộn thành cầu|may
SpinningTop|Con quay|may
SpiralBlockWipe|Ô chạy xoắn ốc|luoi
SpiralLines|Vẽ một nét xoắn|ve
SpiralWipe|Xoắn ốc mở|hinh
SplatterWipe|Vết sơn bắn|nuoc
SplitDiopter|Thấu kính chẻ đôi|meo
SplitFlap|Bảng giờ sân bay|luoi
SplitSlideInHorizontal|Hai nửa trượt vào ngang|quet
SplitSlideInOutHorizontal|Hai nửa đổi chỗ ngang|quet
SplitSlideInOutVertical|Hai nửa đổi chỗ dọc|quet
SplitSlideInVertical|Hai nửa trượt vào dọc|quet
SplitSlideOutHorizontal|Hai nửa trượt ra ngang|quet
SplitSlideOutVertical|Hai nửa trượt ra dọc|quet
SpotlightWipe|Đèn rọi sân khấu|sang
SquaresWipe|Ô vuông chéo|luoi
Squeeze|Ép dẹt tách màu|meo
StarTrails|Vệt sao đêm|sang
StarWipe|Ngôi sao mở|hinh
StaticFade|Mờ qua nhiễu|retro
StaticWipe|Quét nhiễu tivi|retro
Steamroll|Xe lu lăn|vat
StereoViewer|Máy xem ảnh nổi|retro
StickySplit|Kéo dính phô mai|meo
StippleDissolve|Chấm mực|ve
StopMotion|Giấy cắt dừng hình|giay
Stratify|Phân tầng dầu nước|nuoc
Streamgraph|Lớp biểu đồ chảy|quet
StretchSlide|Kéo dài phóng đi|quet
StripDatamoshGlitch|Dải rách datamosh|retro
StrobeToss|Ném thẻ chớp nháy|may
Subdivide|Dao cắt theo nhịp|luoi
SunDisc|Đĩa mặt trời|hinh
Supergraphic|Đồ họa chữ S|quet
Swap|Đổi chỗ trên sàn bóng|may
Swell|Đốm sáng phồng|sang
Swim|Cá bơi đi|vat
Swirl|Xoáy cuộn giữa hình|meo
Tableau|Màn nhung vén góc|giay
TangentMotionBlur|Vung nhòe cong|may
ThreeInks|Ba màu mực|ve
TidalBands|Dải thủy triều|quet
TigerEye|Đá mắt mèo|meo
TileBlast|Ô nổ về phía trước|luoi
TileConveyor|Băng chuyền ô|luoi
TileRings|Ô chạy vòng|luoi
TileShuffle|Tráo ô|luoi
TilesWave|Sóng ô gạch|luoi
Tinsel|Rèm kim tuyến|sang
Toggles|Bấm lật thẻ|luoi
TonalHills|Đồi núi tầng lớp|ve
ToneBurst|Tia phẳng bung ra|sang
TopBottom|Trên dưới ghép|quet
Torsion|Sóng xoắn|meo
Treemap|Ô diện tích|luoi
Trellis|Giàn xếp chéo|luoi
TriangleFlip|Lật tam giác|luoi
TripleMatch|Ghép ba ô|luoi
TruchetWipe|Gạch cung tròn|hinh
Tumble|Ném tấm thẻ|may
Tunnel|Đường hầm|may
TvLostSignal|Mất tín hiệu|retro
TvRoll|Tivi cuộn hình|retro
TvStatic|Nhiễu tuyết toàn màn|retro
TvTurnOff|Tắt tivi cũ|retro
TwinDragons|Hạt nhập đôi|ve
Umbrella|Ô bung nhìn từ trên|vat
Unbox|Mở hộp|vat
Undercover|Ẩn trong hình|may
Undulate|Sóng theo đường nét|meo
UndulatingBurnOut|Cháy viền lượn|lua
Unstack|Rút chồng dải|quet
Unstir|Khuấy ngược|meo
Vaporize|Bốc hơi|nuoc
Venn|Ba vòng giao nhau|hinh
VerticalClose|Khép hai bên|quet
VerticalOpen|Mở hai bên|quet
VhsTracking|Băng VHS lệch|retro
Viewfinder|Khung ngắm máy ảnh|vat
ViscousFingers|Ngón dầu loang|nuoc
Vortex|Lốc xoáy mảnh|luoi
WallFlyby|Bay dọc bức tường|may
WarpSpeed|Tốc độ ánh sáng|sang
WaterDrop|Giọt nước rơi|nuoc
WaterWindow|Nhìn từ dưới nước|nuoc
WatercolorDissolve|Màu nước|ve
WaterfallWipe|Khối đổ từ trên|luoi
WaveTessellate|Gạch lượn sóng|hinh
WaveWipe|Sóng biển ập|nuoc
WedgeWipe|Quạt mở hai phía|quet
WhipPan|Lia máy ngang|may
WhipSpin|Lia máy xoay|may
WhipTilt|Lia máy dọc|may
Whirl|Ô vuông xoáy lồng|hinh
Whirlwind|Vòi rồng|nuoc
Whittle|Gọt từng lát|luoi
Wind|Gió thổi rách|quet
WindowBlinds|Mành sáo|quet
WindowSlices|Khe dọc mở dần|quet
Woodcut|Tranh khắc gỗ|ve
Wormhole|Lỗ sâu không gian|meo
Wrench|Giật ô kẹt|luoi
XorSquares|Ô vuông đan xen|luoi
XorWipe|Đĩa chồng đan xen|hinh
ZoomInCircles|Phóng vòng lệch nhịp|may
ZoomInOut|Phóng nhòe vào ra|may
ZoomWipeLeft|Phóng rồi quét trái|may
ZoomWipeRight|Phóng rồi quét phải|may
`.trim().split('\n').map((l) => l.split('|'));
  return ROWS.map(([gl, name, g]) => ({ id: `gl_${gl}`, name, group: GROUPS[g], tr: { gl } }));
});
