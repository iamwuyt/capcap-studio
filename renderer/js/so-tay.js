/* FrameLab Studio - Sổ tay cho AI: cảnh 3D, máy quay, nhịp chuyển động, chữ, dựng theo nhạc. Viết riêng cho FrameLab, AI đọc qua cầu nối và AI Editor */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FrameLabSoTay = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const LIST = [
    { id: '3d-nen-tang', name: 'Dựng cảnh 3D', text: `# Dựng cảnh 3D bằng three.js trong FrameLab
Two places run three.js: create_scene {html} (THREE is a global, the app seeks time for you) and lab {op: "js", libs: ["three"]} (you render every frame yourself and write files).

## Skeleton for lab js
const [W, H, FPS, SECS] = [1080, 1920, 30, 4];
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace;
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 100);
for (let i = 0; i < SECS * FPS; i++) { const t = i / FPS; pose(t); r.render(scene, cam);
  await files.write('khung/' + String(i + 1).padStart(4, '0') + '.png', r.domElement); progress(i / (SECS * FPS), 'Vẽ khung'); }
Then: lab ffmpeg "-framerate 30 -i khung/%04d.png -c:v libx264 -crf 16 -pix_fmt yuv420p canh.mp4". For a transparent layer use "-c:v libvpx-vp9 -pix_fmt yuva420p -crf 18 -b:v 0 canh.webm".

## Rules
- Pose is a pure function of t. Never use Date.now, requestAnimationFrame or Math.random without a seed: frames are rendered out of real time.
- Focal length: fov 25-35 looks like product photography, 45-55 feels like being there, above 60 distorts faces and boxes.
- Fit an object: distance = (size / 2) / tan(fov / 2) * 1.25. In portrait video the width is the limit, so divide by the aspect ratio.
- Keep real proportions: 1 unit = 10 cm for products, 1 unit = 1 m for rooms.
- Round every edge (bevel or RoundedBox by extruding a rounded Shape with bevelSize 0.02-0.05). Sharp edges catch no light and look cheap.
- Budget: under 300k triangles, shadow map 2048, one shadow-casting light. A 1080x1920 frame should render under 150 ms.
- Dispose nothing during the loop; reuse geometry with InstancedMesh for more than 50 copies.` },
    { id: '3d-anh-sang', name: 'Ánh sáng và chất liệu', text: `# Ánh sáng và chất liệu 3D
## Three light setups that work
1. Product: key RectArea or Directional at 45 degrees left and above (intensity 3), fill from the right at 25 percent, rim behind at 150 percent and slightly cool. Dark backdrop two stops under the key.
2. Soft daylight: HemisphereLight (sky #dfefff, ground #b8a88a, 1.1) plus one warm Directional (#fff1dc, 2.2) with soft shadows, radius 6.
3. Night neon: ambient 0.15, two coloured PointLights on opposite sides (one brand colour, one complement), black floor with roughness 0.25 for reflections.

## No environment map available offline
Build one: render a small scene of 4-6 white and tinted planes with PMREMGenerator.fromScene(room, 0.04).texture and set scene.environment. Metals without an environment are black.

## Material recipes (MeshPhysicalMaterial)
- Painted metal: metalness 0.6, roughness 0.35, clearcoat 1, clearcoatRoughness 0.08
- Matte plastic: metalness 0, roughness 0.55
- Glass: transmission 1, thickness 0.4, roughness 0.04, ior 1.45, on a background that has detail
- Brushed steel: metalness 1, roughness 0.3, anisotropy 0.6
- Paper, clay: roughness 0.95, sheen 0.3; add a faint noise bump so it does not look like plastic
- Screen: MeshBasicMaterial with the image, toneMapped false, so interface colours stay exact

## Ground the object
A contact shadow sells weight. Either a real shadow on a ShadowMaterial plane (opacity 0.25) or a blurred dark ellipse exactly under the object. An object that floats needs a smaller, softer shadow that shrinks as it rises.` },
    { id: 'may-quay', name: 'Máy quay', text: `# Máy quay ảo
## One move per shot
Pick one: push in, pull back, orbit, slide, crane, follow. Two at once only when one of them is under 20 percent of the other.
| Need | Move | Amount over 3 s |
| Focus, tension | push in | distance x 0.82 |
| Reveal context | pull back | distance x 1.35, start on a detail |
| Show form | orbit | 25-40 degrees, never a full turn |
| Compare items | slide | one item width |
| Arrival, scale | crane down | 30 degrees of pitch |

## Make it feel operated
- Ease both ends (cubic in-out) but keep the middle at constant speed: s = t < 0.2 ? 3.125 * t * t : t > 0.8 ? 1 - 3.125 * (1 - t) ** 2 : 0.125 + (t - 0.2) * 1.25. Clamp t to 0..1.
- Look-at target moves with half the camera easing delay (about 4 frames later); a rigid target feels robotic.
- Handheld: add sin(t * 1.7) * 0.004 + sin(t * 4.1 + 2) * 0.002 to position, never to rotation above 0.15 degrees.
- Cut on motion: end one move and begin the next in the same screen direction and near the same speed.
- Depth of field is a statement: blur the background only when there is one clear subject.

## Real footage
The same amounts apply to keyframes on clips: scale 100 to 108 over 3 s is a calm push, 100 to 118 in 0.3 s is a punch-in and belongs on a stressed word or a beat.` },
    { id: 'nhip-chuyen-dong', name: 'Nhịp chuyển động', text: `# Nhịp và gia tốc
## Durations at 30 fps
- Small element (icon, tag) in: 8-12 frames. Title in: 14-20 frames. Full-screen panel: 18-26 frames.
- Exit takes 60-70 percent of the entrance.
- Stagger: 2-4 frames between letters, 4-6 between lines, total stagger under 0.5 s.
- Hold: every readable thing stays fully still for at least 40 percent of its life.

## Which curve
| Meaning | Curve |
| Something arrives | ease-out: power3.out, expo.out for bigger distance |
| Something leaves | ease-in: power2.in |
| Moves between two places on screen | power2.inOut |
| Playful, physical | back.out(1.4), never above 1.8 for text |
| Heavy object lands | power4.in to contact, then 3-frame squash of 4 percent, then settle |
| Machine, counter, progress | linear |

## Things that separate good from template
- Offset properties: opacity finishes at 40 percent of the move, scale at 100 percent. Same end time for everything looks flat.
- Overlap scenes: the next element starts before the last one has fully settled (about 30 percent early).
- One hero motion per scene. While it moves, everything else is still or under 10 percent of its speed.
- Anticipation: move 3-6 percent the opposite way for 3-4 frames before a fast move.
- Motion blur substitute: on moves above 40 percent of frame width in 6 frames, stretch 8 percent along the direction.
- Never fade text while it slides more than 60 px; pick one.` },
    { id: 'chu-dong', name: 'Chữ trong video', text: `# Chữ trong video
## Cỡ và chỗ đặt
- Khung dọc 1080x1920: chữ chính 72-120 px, phụ đề 52-68 px, nhỏ nhất 38 px. Khung ngang lấy 70 phần trăm các số này.
- Vùng an toàn TikTok, Reels: chừa 220 px trên, 380 px dưới, 120 px bên phải.
- Một dòng tối đa 22 ký tự với khung dọc, tối đa hai dòng. Ngắt dòng theo cụm nghĩa, không để một chữ lẻ ở dòng dưới.
- Tiếng Việt có dấu chồng (Ế, Ộ, Ữ) nên giãn dòng 1.2 trở lên, chữ in hoa 1.3.

## Thời gian đọc
- Giây tối thiểu = 0.4 + số ký tự / 15. Tiêu đề nên giữ thêm 0.5 giây sau khi đọc xong.
- Phụ đề hiện sớm hơn lời 2 khung hình, tắt đúng lúc hết câu.

## Thứ bậc
- Hai cỡ chữ, hai độ đậm, một màu nhấn. Màu nhấn chỉ dùng cho một từ trong mỗi câu.
- Chữ trên hình có chi tiết: thêm viền 4-6 px hoặc nền mờ 60 phần trăm; đừng vừa viền vừa bóng vừa nền.
- Số liệu: số to gấp 2.5 lần nhãn, đếm chạy 0.8-1.2 giây rồi đứng yên.

## Chuyển động
- Từng từ bật theo lời hợp video nói nhanh; cả cụm hiện một lần hợp video chậm, sang trọng.
- Mỗi video một kiểu vào, một kiểu ra. Đổi kiểu chỉ ở câu chốt.` },
    { id: 'dung-theo-nhac', name: 'Dựng theo nhạc và lời', text: `# Dựng theo nhạc và lời
## Mạch
- 1.5 giây đầu phải có chuyển động và một câu hứa hẹn rõ ràng. Không mở bằng logo.
- Đổi hình mỗi 2-4 giây với video ngắn, 4-7 giây với video giải thích. Cảnh quan trọng được dài gấp đôi cảnh quanh nó.
- Xen toàn, trung, cận; không để hai cảnh liền nhau cùng cỡ và cùng góc.

## Cắt
- Cắt vào phách mạnh, nhưng chỉ khoảng 60-80 phần trăm chỗ cắt trúng phách; trúng hết nghe như máy.
- Cắt theo lời: chỗ cắt nằm sau từ cuối 2-4 khung hình, tiếng câu sau có thể vào trước hình 6-10 khung hình.
- Cắt khi vật đang chuyển động, không cắt sau khi nó đã đứng yên.

## Tiếng
- Cả bản khoảng -14 LUFS, đỉnh dưới -1 dBFS. Lời to hơn nhạc ít nhất 10 dB; có lời thì nhạc tự hạ.
- Tiếng chuyển cảnh bắt đầu trước chỗ cắt 4-8 khung hình, nhỏ hơn nhạc.
- Trước câu chốt bỏ nhạc 0.3-0.6 giây; khoảng lặng ngắn mạnh hơn thêm hiệu ứng.
- Kết: nhạc hết câu nhạc rồi mới tắt, mờ dần 0.8-1.5 giây.

## Tự kiểm
Tắt tiếng xem còn hiểu không. Nhắm mắt nghe có chỗ giật không. Xem lại bằng review_draft trước khi hỏi người dùng.` },
    { id: 'canh-mau-3d', name: 'Công thức cảnh 3D', text: `# Công thức cảnh 3D ngắn
Each recipe is a complete shot. Times are seconds; adapt the length, keep the ratios.

1. Product turntable, 4 s. Object at the origin on a ShadowMaterial floor. Orbit from -20 to +15 degrees, camera height falls 0.3 units. Rim light sweeps: its x goes from -4 to 4 between 0.8 and 2.2 s. Label text enters at 2.4 s when the turn slows.
2. Floating screens, 5 s. Three planes (16:10) with images, z = 0, -1.2, -2.4, rotated y by -18 degrees. Camera slides 1.4 units right while pushing in 10 percent. Each plane bobs sin(t * 1.2 + i) * 0.04.
3. Exploded view, 4 s. Parts share one centre. offset(part) = direction * ease(t) * distance, distance 0.6-1.4 by size, outer parts leave first by 0.08 s. Hold open for 1.5 s with thin callout lines, then close in 0.6 s.
4. Bar chart, 5 s. Boxes with scale.y from 0.001 to value, translate geometry by +0.5 so they grow from the floor. Stagger 0.12 s, back.out 1.2. Camera cranes from 10 to 28 degrees. The tallest bar takes the accent colour, the rest are one neutral.
5. Text in space, 3 s. Draw the text on a canvas at 2x, use it as an alpha map on planes stacked 14 times at 0.015 spacing: cheap extrusion with full Vietnamese accents. Front layer bright, back layers 35 percent darker.
6. Particle gather, 4 s. InstancedMesh of 2000 small boxes. start = random point on a sphere of radius 6 (seeded), end = sampled pixels of a logo canvas. p = ease(clamp((t - delay) / 1.4)), delay = distance * 0.12.
7. Map flight, 5 s. A plane with the map image tilted -55 degrees; a TubeGeometry along a CatmullRomCurve3, drawRange grows with t; the camera follows 0.12 behind the head of the line at height 1.1.

Seeded random: let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;` }
  ];
  return { LIST, byId: (id) => LIST.find((x) => x.id === id) };
});
