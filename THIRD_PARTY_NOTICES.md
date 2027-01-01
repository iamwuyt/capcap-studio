# Thành phần bên thứ ba

Mã nguồn FrameLab Studio dùng giấy phép MIT (xem `LICENSE`). Các thành phần dưới đây giữ giấy phép riêng của tác giả.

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
| GL Transitions trong `renderer/vendor/gl-shaders.js` | bản tháng 12/2026 | MIT, hai mẫu BSD | https://github.com/gl-transitions/gl-transitions, tác giả từng mẫu ở cuối tệp này |
| PixelFX trong `renderer/vendor/pixelfx.js` | bản tháng 12/2026 | MIT, © 2026 Patch và Hugo Duprez | https://github.com/patch-gg/pixelfx |
| three.js trong `renderer/vendor/three.js` | 0.188.0 | MIT, © 2010-2026 three.js authors | https://github.com/mrdoob/three.js |
| opentype.js (gói trong `three.js`, đọc phông cho chữ 3D) | 1.3.4 | MIT, © Frederik De Bleser | https://github.com/opentypejs/opentype.js |
| Phong cách hình `ev-*` trong `renderer/js/style-list.js` (tên và mô tả đã viết lại) | bản tháng 12/2026 | MIT, © 2026 Crazy Mei | https://github.com/doorlessai/explainer-video |
| Phong cách hình `cv-*` trong `renderer/js/style-list.js` | bản tháng 12/2026 | MIT, © 2026 NiklasMVP | https://github.com/NiklasMVP/claude-video-skills |
| Phong cách mỹ thuật `mt-*` trong `renderer/js/style-list.js` | bản tháng 12/2026 | MIT, © 2026 alchaincyf (花叔 · 花生) | https://github.com/alchaincyf/huashu-art-motion |
| Danh sách cú máy trong `renderer/js/shot-list.js` (rút gọn, dịch sang tiếng Việt) | bản tháng 12/2026 | Apache-2.0, © 2026 Wei Yihao | https://github.com/Vincentwei1021/video-shotcraft |
| ONNX Runtime Web trong `renderer/vendor` | 1.31.1 | MIT, © Microsoft Corporation | https://github.com/microsoft/onnxruntime |

## Kho mẫu trong Xưởng cảnh

Tệp mẫu nằm ở nhánh `kho-tai-nguyen`, thư mục `canh`, app chỉ tải khi người dùng bấm. Mỗi mẫu ghi nguồn và tác giả. FrameLab đổi chữ, màu, ảnh thành ô sửa được, đặt tên tiếng Việt, bỏ logo và nhãn hiệu.

| Nguồn | Giấy phép | Địa chỉ |
|---|---|---|
| explainer-video | MIT, © doorlessai và các tác giả ghi trong từng mẫu | https://github.com/doorlessai/explainer-video |
| HyperFrames registry | Apache-2.0, © HeyGen | https://github.com/heygen-com/hyperframes |
| claude-animation-skills (cảnh 3D, khung xương người que) | MIT, © Artem Novitckii | https://github.com/artemnovitckii/claude-animation-skills |
| lottie-web 5.13.0 trong `renderer/vendor/lottie.js` | MIT, © Bodymovin, Airbnb | https://github.com/airbnb/lottie-web |
| PDF.js 4.10.38 trong `renderer/vendor/pdf.js`, `pdf.worker.js` | Apache-2.0, © Mozilla Foundation | https://github.com/mozilla/pdf.js |
| edge-tts 7.4.3, tải khi người dùng bấm | LGPL-3.0, © rany2 | https://github.com/rany2/edge-tts |
| Sucrase 3.35.1 trong `electron/vendor/sucrase.js` | MIT | https://github.com/alangpierce/sucrase |
| ui-ux-pro-max (bảng màu, cặp phông theo ngành) | MIT, © Next Level Builder | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill |

App không đóng gói các phần dưới đây, chỉ tải từ nơi phát hành khi người dùng bấm:

| Phần | Giấy phép | Địa chỉ |
|---|---|---|
| Remotion 4.0.553 | Giấy phép Remotion: miễn phí cho cá nhân, phi lợi nhuận, công ty tới 3 người; công ty lớn hơn phải mua | https://github.com/remotion-dev/remotion |
| Lemo-Opuscar, bản mô tả 99 phong cách phim | CC BY-NC 4.0, chỉ dùng phi thương mại; bảng màu gợi ý trong app rút từ ảnh bìa CC BY 4.0 | https://github.com/lemomo-ai/lemo-opuscar |
| awesome-opus5-5-videos, danh sách prompt | MIT cho phần tổng hợp; từng prompt thuộc về tác giả ghi kèm | https://github.com/yihui-dev/awesome-opus5-5-videos |

Bộ chạy cảnh `renderer/canh/motion.js` do FrameLab Studio viết, hiểu cách viết của HyperFrames (Apache-2.0, https://github.com/heygen-com/hyperframes) và các lệnh hay dùng của GSAP; không chứa mã của hai thư viện này. Quy tắc chuyển động và cách tìm chỗ nói vấp tham khảo từ Claude Motion Design (howseen-ai), Ghost Editor (kurbaitaev), Herk Edit Kit (nateherkai) và MotionClone (blixvip), đều giấy phép MIT.

Kho tài nguyên và mô hình AI nằm ở nhánh `kho-tai-nguyen`, chỉ tải về máy khi dùng tới. Nguồn và giấy phép của từng phần ghi trong [README của nhánh đó](https://github.com/iamwuyt/framelab/blob/kho-tai-nguyen/README.md): nhạc và âm thanh CC0, nhãn dán MIT, mô hình IS-Net, MODNet, Real-ESRGAN, MI-GAN, YuNet, Spleeter theo Apache 2.0, MIT hoặc BSD.

Ảnh và video Pixabay, âm thanh Freesound tìm bằng khóa riêng của người dùng, theo điều khoản của hai trang này. API Freesound miễn phí cho mục đích phi thương mại.

Nhạc tìm online qua Openverse không đi kèm ứng dụng; mỗi bài giữ giấy phép riêng (CC0, phạm vi công cộng hoặc CC BY).

## Fluent Emoji (MIT)

MIT License. Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## FFmpeg và FFprobe (GPL-3.0)

FrameLab Studio gọi `ffmpeg` và `ffprobe` như hai chương trình riêng qua dòng lệnh, không liên kết thư viện của chúng vào ứng dụng. Hai tệp chạy này được biên dịch với `--enable-gpl --enable-version3`, vì vậy khi phát hành bộ cài có kèm chúng, người phát hành phải:

1. Gửi kèm tệp thông báo này và toàn văn GPL-3.0. Toàn văn nằm trong `node_modules/ffmpeg-static/LICENSE` của bộ cài và tại https://www.gnu.org/licenses/gpl-3.0.txt.
2. Cho người nhận biết nơi lấy mã nguồn tương ứng của đúng phiên bản, theo các liên kết ở bảng trên.
3. Không đặt thêm hạn chế nào lên quyền sao chép, sửa đổi và phân phối lại hai tệp đó.

FFmpeg là nhãn hiệu của Fabrice Bellard. FrameLab Studio không liên kết với dự án FFmpeg.

## Công cụ tải về trong mục Mở rộng

Các chương trình dưới đây không nằm trong bộ cài. App chỉ tải về từ trang phát hành gốc khi người dùng bấm Tải, chạy chúng như chương trình riêng và giữ nguyên giấy phép của tác giả.

| Công cụ | Phiên bản | Giấy phép | Nguồn |
|---|---|---|---|
| yt-dlp | 2026.12.12 | Unlicense (bản .exe kèm thành phần GPL-3.0) | https://github.com/yt-dlp/yt-dlp |
| whisper.cpp và mô hình Whisper | 1.8.4 | MIT | https://github.com/ggml-org/whisper.cpp |
| Real-ESRGAN ncnn Vulkan | 0.2.5.0 | BSD-3-Clause, MIT | https://github.com/xinntao/Real-ESRGAN |
| uv | 0.14.0 | MIT hoặc Apache-2.0 | https://github.com/astral-sh/uv |
| Manim Community và các gói Python trong `electron/ext/manim.txt` | 0.22.1 | MIT, từng gói theo giấy phép riêng | https://github.com/ManimCommunity/manim |
| WhisperX và các gói Python trong `electron/ext/whisperx.txt` | 3.8.6 | BSD-2-Clause, từng gói theo giấy phép riêng | https://github.com/m-bain/whisperX |

Tính năng cắt khoảng lặng, phân tích nhạc, cắt clip ngắn và sửa video qua lời thoại được viết lại cho FrameLab theo ý tưởng của Auto-Editor, Librosa, OpenShorts và Video-use, không chép mã của các dự án này.

## Phần mềm và nền tảng kết nối ngoài

App không chứa và không phân phối lại các phần mềm dưới đây. Mục Kết nối chỉ chạy máy chủ MCP mà người dùng tự cài hoặc cho phép tải, và giữ nguyên giấy phép của tác giả.

| Phần mềm | Giấy phép | Nguồn |
|---|---|---|
| Blender MCP | GPL-3.0 | https://github.com/ahujasid/blender-mcp |
| DaVinci Resolve MCP | MIT | https://github.com/samuelgursky/davinci-resolve-mcp |
| OpenFilm | MIT | https://github.com/openfilm/openfilm |
| EffectCraft | MIT, Apache-2.0 | https://github.com/storytold/effectcraft |
| Scarlet | MIT | https://github.com/Forward-Future/scarlet |
| OpenScreen | MIT | https://github.com/siddharthvaddem/openscreen |

Tên Google Gemini, fal.ai, Replicate, Kling, Runway, Seedance, BytePlus, Higgsfield, ElevenLabs, HeyGen, Blender và DaVinci Resolve thuộc về chủ sở hữu. FrameLab Studio gọi API công khai của họ bằng key của người dùng, không liên kết và không được họ bảo trợ.

## Tác giả các mẫu GL Transitions

Accordion (gre), AccretionDisk (gre), AirShow (gre), Alike (gre), Anaglyph (gre), Anodize (gre), ApertureWipe (gre), ArcLeaps (gre), Arcing (gre), ArrowWipe (gre), Ascii (gre), Atom (gre), BadBytes (gre), BandWipe (gre), BeadUp (gre), BentRays (gre), BillowWipe (gre), Bite (gre), BlackLight (gre), Bleach (gre), BlockCover (gre), BlockSlide (gre), BloomDissolve (gre), Blossom (gre), Blueprint (gre), BokehDissolve (gre), BookFlip (hong), Bottleneck (gre), Bounce (Adrian Purser), BowTie (KMojek), BowTieHorizontal (huynx), BoxClose (gre), Braid (gre), BrickCollapse (gre), BrushWipe (gre), Buffering (gre), Bullseyes (gre), Bumpers (gre), BurnThrough (liubailin2020@gmail.com), ButterflyFlight (gre), ButterflyWaveScrawler (mandubian), CameraShake (gre), Capsules (gre), Captcha (gre), CardDeal (gre), CardStunt (gre), CardSwipe (gre), CellDissolve (gre), Centrifuge (gre), Champagne (gre), CheckerWave (gre), Chessboard (lql), Choppy (gre), Chrysanthemum (gre), CircleBurst (gre), CircleIris (Fernando Kuteken), CircleOpen (gre), CirclePacking (gre), Clapperboard (gre), Cleave (gre), ClockWipe (Fernando Kuteken), Cloisonne (gre), Clothesline (gre), CloudBanks (gre), CloudDive (gre), Coalesce (gre), CodeRain (gre), CoinSettle (gre), ColorCoords (haiyoucuv), ColorDistance (P-Seebauer), ColorFields (gre), ColorPanelWipe (gre), ColorPhase (gre), ColorPowder (gre), ColorWrap (Yoni Maltsman @friendlyspinach), Comb (gre), ComicPanels (gre), Condensation (gre), CorePunch (gre), CornerPin (gre), Crankshaft (gre), Craze (gre), CrazyParametricFun (mandubian), CropCircles (gre), CrossProcess (gre), CrossWarp (Eke Péter <peterekepeter@gmail.com>), CrossZoom (rectalogic), Crosshatch (pthrasher), Crumple (gre), CryoJets (gre), Cube (gre), CubistSplit (gre), Curdle (gre), CurtainRise (gre), Curtains (gre), CurvedWipe (gre), CylinderRoll (gre), Cymatics (gre), DamBreak (gre), DarkAdapt (gre), DefocusBlur (Sergey Kosarevsky), Deinterleave (gre), Denoise (gre), DiamondWipe (gre), DiffuseDissolve (gre), Directional (Gaëtan Renaudeau), DirectionalEased (Max Plotnikov), DirectionalScaled (Thibaut Foussard), DirectionalWarp (pschroen), DirectionalWipe (gre), DiscCascade (gre), Disintegrate (gre), DitherDissolve (gre), DominoFall (gre), Donut (gre), DoomMelt (Zeh Fernando), Doorway (gre), DotMatrix (gre), Downburst (gre), Drape (gre), Dreamy (mikolalysenko), DreamyZoom (Zeh Fernando), Drench (gre), DropHop (gre), Dunk (gre), DuotoneFade (gre), EchoSlide (gre), EdgeGlow (Woohyun Kim), EmptySlot (gre), EqualizerWipe (gre), EuclidSquares (gre), EyeBlink (gre), FacetedGlass (gre), Fade (gre), FadeColor (gre), FadeGrayscale (gre), Faint (gre), FallOver (gre), FalseReflection (gre), FieldReversal (gre), Filament (gre), FilmBurn (Anastasia Dunbar), FilmDissolve (gre), FilmLeader (gre), FilmStrip (gre), Fisheye (gre), FiveTriangles (gre), FlameJets (gre), FlameWipe (gre), FlashFade (gre), FlowDissolve (gre), FlowerWipe (Fernando Kuteken), Flutter (gre), FlyEye (gre), FoilBalloon (gre), Fold (nwoeanhinnogaehr), FoldedInk (gre), ForceField (gre), FrostWipe (gre), FullHouse (gre), Funnel (gre), FurShake (gre), GalacticYear (gre), Gallery (gre), Gape (gre), Gels (gre), GeometricCollage (gre), Girih (gre), GlassPills (gre), GlassRelief (gre), Gliders (gre), GlintDissolve (gre), GlitchBands (Yoni Maltsman @friendlyspinach), GlitchDisplace (Matt DesLauriers), GlitchFlicker (bread), GlitchMemories (Gunnar Roth), GlitterDissolve (gre), Globe (gre), GlowDissolve (hjm1fb), GoldenAngle (gre), GoldenHour (gre), GoldenSpiral (gre), GooeyWipe (gre), GravityLens (gre), GreaseSpots (gre), GridFlip (TimDonselaar), Grisaille (gre), Halftone (gre), HandPlane (gre), HandPrints (gre), Headlong (gre), HeartWipe (gre), HeatHaze (gre), HeatShrink (gre), HerringboneFold (gre), Hexagonalize (Fernando Kuteken), Highlighter (gre), HilbertWipe (gre), HingedSquares (gre), Hologram (gre), HoneyDrip (gre), Honeycomb (gre), HoneycombFill (gre), HorizontalClose (martiniti), HorizontalHold (gre), HorizontalOpen (martiniti), HsvFade (nwoeanhinnogaehr), HueDepth (gre), HyperbolicMosaic (gre), IceFerns (gre), ImpactFrames (gre), Inchworm (gre), InkBleed (gre), InsetWipe (gre), InsideCube (gre), InterlaceWipe (gre), InvertedPageCurl (Hewlett-Packard, BSD 3 Clause), IrisFold (gre), Jackhammer (gre), JacobsLadder (gre), JacquardWeave (gre), JetStreams (gre), Kaleidoscope (nwoeanhinnogaehr), KeyholeWipe (gre), KickSnare (gre), KineticStripes (gre), Kite (gre), Knead (gre), Kolam (gre), Ladle (gre), LaserClean (gre), LavaLamp (gre), LayoutGrid (gre), LeafWipe (@Flexi23), LedWall (gre), LeftRight (zhmy), LensFlare (gre), LensPush (gre), LensWipe (gre), Lichen (gre), LichtenbergBurn (gre), LightRays (gre), LightStreaks (gre), LightWipe (gre), LightningFlash (gre), LightningRift (gre), LineFeed (gre), Linkup (gre), LiquidFill (gre), LissajousTiles (Boundless <info@boundless-beta.com>), LuminanceMelt (0gust1), Luminol (gre), MarbleRace (gre), MarblingDissolve (gre), MeltedCrayons (gre), Merger (gre), MicroBrickCascade (Gilad Levi), Minesweeper (gre), MoireWipe (gre), Morph (paniq), Mosaic (Xaychru), MotionDrift (gre), MultiplyBlend (Fernando Kuteken), Multitude (gre), NailPolish (gre), NeonTrails (gre), Neurons (gre), Nightfall (gre), NoiseDissolve (towrabbit), OffsetPrint (gre), Orizome (gre), Oscilloscope (gre), OutlineCrumble (gre), OutlineFill (gre), OutlineTear (gre), Overexposure (Ben Zhang), PaintBucket (gre), PaintDissolve (gre), PaperFold (gre), PaperLayers (gre), PaperPlane (gre), PaperTear (gre), ParallaxPush (gre), ParallaxSlices (gre), PenroseWipe (gre), Perforate (gre), PerlinDissolve (Rich Harris), PetalGust (gre), PhotoDevelop (gre), Photocopy (gre), Physarum (gre), PinchLift (gre), Pinwheel (Mr Speaker), PixelStretch (gre), Pixelize (gre), PlasmaDissolve (gre), PlasmaGlobe (gre), PlusWipe (gre), PointCharges (gre), Pointillism (gre), PolkaDotsCurtain (bobylito), PopIn (gre), PosterPaste (gre), Pound (gre), PowerKaleido (Boundless), PrimaryLights (gre), Primitives (gre), Prisms (gre), ProgressiveLoad (gre), ProjectorThrow (gre), Pupil (gre), Puzzle (gre), PuzzleCube (gre), QuadTurn (gre), QuadtreeBlocks (gre), Quicksilver (gre), RadarSweep (gre), RadialWipe (Xaychru), RainPuddle (gre), RainbowLanes (gre), RandomSquares (gre), Reassemble (gre), Rebound (gre), Recast (gre), RectangleCover (martiniti), RectangleIris (martiniti), ReededGlass (gre), Reentry (gre), Reflow (gre), Refraction (gre), Resurface (gre), Revolve (bread), RibbonTwist (gre), RingSpin (gre), RingsWipe (gre), Ripple (gre), RodCoils (gre), Rolls (Mark Craig), RotateScaleFade (Fernando Kuteken), RotateScaleVanish (Mark Craig), RoughToFine (gre), Runway (gre), SandDrift (gre), SandThrough (gre), Sandblast (gre), SawtoothWipe (gre), ScratchOff (gre), ScreenPrintWipe (gre), ScrollWaves (gre), SequinStroke (gre), ShadowPlay (gre), ShardPush (gre), Shatter (lbl), Shoal (gre), Shockwave (Gilad Levi, github @Giladx), ShoreWash (gre), Shred (gre), ShutterWipe (gre), Simmer (gre), SimpleFlip (nwoeanhinnogaehr), SimpleZoom (0gust1), SimpleZoomOut (Tianshuo), SketchDissolve (gre), SkiTracks (gre), SkyLanterns (gre), SlashSplit (gre), SlideAwayRight (lizhongjian), SlideProjector (gre), Slides (Mark Craig), SlidingGrid (gre), Slipstream (gre), SlitScan (gre), SlitStretch (gre), SlitThread (gre), SlotReels (gre), SmokeDissolve (gre), SnakeBlockWipe (gre), Snap (gre), Snapshot (gre), SnowballFight (gre), Snowflake (gre), Soak (gre), SoapDrop (gre), SoapFilm (gre), Somersault (gre), SourceSink (gre), SparkCurtain (gre), Sparkler (gre), SpectralTrails (gre), Spectrum (gre), SpeedLines (gre), Sphere (gre), SpinningTop (gre), SpiralBlockWipe (gre), SpiralLines (gre), SpiralWipe (gre), SplatterWipe (gre), SplitDiopter (gre), SplitFlap (gre), SplitSlideInHorizontal (OllyOllyOlly), SplitSlideInOutHorizontal (OllyOllyOlly), SplitSlideInOutVertical (OllyOllyOlly), SplitSlideInVertical (OllyOllyOlly), SplitSlideOutHorizontal (OllyOllyOlly), SplitSlideOutVertical (OllyOllyOlly), SpotlightWipe (gre), SquaresWipe (gre), Squeeze (gre), StarTrails (gre), StarWipe (Ben Lucas), StaticFade (Ben Lucas), StaticWipe (Ben Lucas), Steamroll (gre), StereoViewer (Ted Schundler, BSD 2 Clause), StickySplit (gre), StippleDissolve (gre), StopMotion (gre), Stratify (gre), Streamgraph (gre), StretchSlide (gre), StripDatamoshGlitch (bread), StrobeToss (gre), Subdivide (gre), SunDisc (gre), Supergraphic (gre), Swap (gre), Swell (gre), Swim (gre), Swirl (Sergey Kosarevsky), Tableau (gre), TangentMotionBlur (chenkai), ThreeInks (gre), TidalBands (gre), TigerEye (gre), TileBlast (gre), TileConveyor (gre), TileRings (gre), TileShuffle (gre), TilesWave (numb3r23), Tinsel (gre), Toggles (gre), TonalHills (gre), ToneBurst (gre), TopBottom (zhmy), Torsion (gre), Treemap (gre), Trellis (gre), TriangleFlip (gre), TripleMatch (gre), TruchetWipe (gre), Tumble (gre), Tunnel (gre), TvLostSignal (mernking (gitlab.com/Godswork)), TvRoll (gre), TvStatic (Brandon Anzaldi), TvTurnOff (gre), TwinDragons (gre), Umbrella (gre), Unbox (gre), Undercover (gre), Undulate (gre), UndulatingBurnOut (pthrasher), Unstack (gre), Unstir (gre), Vaporize (gre), Venn (gre), VerticalClose (martiniti), VerticalOpen (martiniti), VhsTracking (gre), Viewfinder (gre), ViscousFingers (gre), Vortex (gre), WallFlyby (gre), WarpSpeed (gre), WaterDrop (Paweł Płóciennik), WaterWindow (gre), WatercolorDissolve (gre), WaterfallWipe (gre), WaveTessellate (gre), WaveWipe (gre), WedgeWipe (gre), WhipPan (gre), WhipSpin (gre), WhipTilt (gre), Whirl (gre), Whirlwind (gre), Whittle (gre), Wind (gre), WindowBlinds (Fabien Benetou), WindowSlices (gre), Woodcut (gre), Wormhole (gre), Wrench (gre), XorSquares (gre), XorWipe (gre), ZoomInCircles (dycm8009), ZoomInOut (OllyOllyOlly), ZoomWipeLeft (Handk), ZoomWipeRight (Handk)
