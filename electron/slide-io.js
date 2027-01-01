// PowerPoint, PDF vào FrameLab và phân cảnh ra PowerPoint
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const zip = require('./zip');

const WIN = process.platform === 'win32';
const unXml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
// eslint-disable-next-line no-control-regex
const toXml = (s) => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ===== ĐỌC GHI CHÚ CỦA DIỄN GIẢ =====
function rels(parts, name) {
  const b = parts.get(`${path.posix.dirname(name)}/_rels/${path.posix.basename(name)}.rels`);
  const out = {};
  for (const m of (b ? b.toString('utf8') : '').matchAll(/<Relationship\b[^>]*>/g)) {
    const at = (k) => (new RegExp(`\\b${k}="([^"]*)"`).exec(m[0]) || [])[1] || '';
    const to = unXml(at('Target'));
    out[at('Id')] = { type: at('Type').split('/').pop(), file: to.startsWith('/') ? to.slice(1) : path.posix.join(path.posix.dirname(name), to) };
  }
  return out;
}
const paras = (xml) => [...xml.matchAll(/<a:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/a:p>)/g)].map((p) => [...(p[1] || '').matchAll(/<a:t>([\s\S]*?)<\/a:t>|<a:br\b/g)].map((t) => (t[1] === undefined ? ' ' : unXml(t[1]))).join('')).join('\n').trim();
// Trả về [{ note, hidden }] đúng thứ tự trang
function notes(buf) {
  const parts = zip.read(buf, /^ppt\/(presentation\.xml|slides\/|notesSlides\/|_rels\/).*(xml|rels)$|^ppt\/presentation\.xml$/);
  const main = parts.get('ppt/presentation.xml');
  if (!main) throw new Error('Tệp PowerPoint không đúng định dạng');
  const r = rels(parts, 'ppt/presentation.xml');
  const list = [...main.toString('utf8').matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)].map((m) => r[m[1]]).filter(Boolean);
  return list.map(({ file }) => {
    const xml = (parts.get(file) || Buffer.alloc(0)).toString('utf8');
    const n = Object.values(rels(parts, file)).find((x) => x.type === 'notesSlide');
    const body = n && parts.get(n.file) ? [...parts.get(n.file).toString('utf8').matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]).find((s) => /<p:ph\b[^>]*type="body"/.test(s)) : '';
    return { note: body ? paras(body) : '', hidden: /<p:sld\b[^>]*\bshow="(0|false)"/.test(xml) };
  });
}

// ===== POWERPOINT RA PDF BẰNG PHẦN MỀM CÓ SẴN TRÊN MÁY =====
const PS = `$ErrorActionPreference='Stop'
$app=$null
foreach($id in 'PowerPoint.Application','KWPP.Application','WPP.Application'){try{$app=New-Object -ComObject $id;break}catch{}}
if(-not $app){exit 3}
$was=$app.Presentations.Count
try{$app.AutomationSecurity=3}catch{}
$p=$null
try{$p=$app.Presentations.Open($env:FL_VAO,-1,0,0);$p.SaveAs($env:FL_RA,32)}finally{if($p){$p.Close()};if($was -eq 0 -and $app.Presentations.Count -eq 0){$app.Quit()}}`;
let live = null;
const cancel = () => { if (live) live(); };
function run(bin, args, env, ms) {
  return new Promise((resolve, reject) => {
    const c = spawn(bin, args, { env: { ...process.env, ...env }, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let log = '';
    let why = '';
    const kill = (w) => { why = w; if (WIN) spawn('taskkill', ['/PID', String(c.pid), '/T', '/F'], { windowsHide: true }); else c.kill('SIGKILL'); };
    const t = setTimeout(() => kill('Đổi tệp quá lâu. Mở tệp trong PowerPoint, lưu thành PDF rồi chọn tệp PDF'), ms);
    live = () => kill('Đã dừng');
    const end = (fn, v) => { clearTimeout(t); live = null; fn(v); };
    c.stderr.on('data', (d) => { log = (log + d).slice(-3000); });
    c.on('error', (e) => end(reject, e));
    c.on('close', (code) => (why ? end(reject, new Error(why)) : end(resolve, { code, log })));
  });
}
function office() {
  const list = WIN ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map((d) => path.join(d, 'LibreOffice', 'program', 'soffice.exe')) : ['/usr/bin/soffice', '/usr/bin/libreoffice', '/Applications/LibreOffice.app/Contents/MacOS/soffice'];
  return list.find((f) => fs.existsSync(f)) || '';
}
async function toPdf(file) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab-slide-'));
  try {
    // Làm trên bản sao: tệp gốc đang mở cũng không bị khóa hay đổi
    const src = path.join(tmp, `trang${path.extname(file).toLowerCase()}`);
    const out = path.join(tmp, 'trang.pdf');
    fs.copyFileSync(file, src);
    let log = '';
    if (WIN) {
      const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS], { FL_VAO: src, FL_RA: out }, 180000);
      log = r.log;
    }
    if (!fs.existsSync(out) && office()) {
      const r = await run(office(), ['--headless', '--norestore', `-env:UserInstallation=${pathToFileURL(path.join(tmp, 'ho-so')).href}`, '--convert-to', 'pdf', '--outdir', tmp, src], {}, 180000);
      log = r.log;
    }
    if (!fs.existsSync(out)) throw new Error(log && !/^\s*$/.test(log) && office() ? 'Không mở được tệp này. Lưu tệp thành PDF rồi chọn tệp PDF' : 'Máy chưa có PowerPoint, WPS hay LibreOffice. Lưu tệp thành PDF rồi chọn tệp PDF');
    return fs.readFileSync(out);
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* phần mềm còn giữ tệp, Windows tự dọn sau */ } }
}
async function open(file) {
  const f = path.resolve(String(file || ''));
  const ext = path.extname(f).toLowerCase();
  if (!['.pdf', '.pptx', '.ppt', '.ppsx', '.odp'].includes(ext)) throw new Error('Chọn tệp PowerPoint hoặc PDF');
  if (!fs.existsSync(f)) throw new Error('Không thấy tệp này');
  if (fs.statSync(f).size > 300 * 1024 * 1024) throw new Error('Tệp quá lớn');
  const name = path.basename(f, path.extname(f));
  if (ext === '.pdf') return { ok: true, name, bytes: new Uint8Array(fs.readFileSync(f)), notes: [] };
  let list = [];
  if (['.pptx', '.ppsx'].includes(ext)) { try { list = notes(fs.readFileSync(f)); } catch (err) { if (/mật khẩu/.test(err.message)) throw new Error('Tệp có mật khẩu hoặc bị hỏng. Lưu thành PDF rồi chọn tệp PDF'); } }
  return { ok: true, name, bytes: new Uint8Array(await toPdf(f)), notes: list };
}
// ===== GHI POWERPOINT =====
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const MAP = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const links = (list) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([type, to], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${type}" Target="${to}"/>`).join('')}</Relationships>`;
const theme = () => {
  const c = (n, v) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`;
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = `<a:ln w="9525">${fill}</a:ln>`;
  const font = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
  return `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="FrameLab"><a:themeElements><a:clrScheme name="FrameLab">${c('dk1', '111827')}${c('lt1', 'FFFFFF')}${c('dk2', '374151')}${c('lt2', 'F3F4F6')}${c('accent1', '2563EB')}${c('accent2', '059669')}${c('accent3', 'D97706')}${c('accent4', 'DC2626')}${c('accent5', '7C3AED')}${c('accent6', '0891B2')}${c('hlink', '2563EB')}${c('folHlink', '7C3AED')}</a:clrScheme><a:fontScheme name="FrameLab"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="FrameLab"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${line.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
};
const body = (text, o = {}) => String(text || '').split(/\n/).map((l) => `<a:p><a:pPr${o.center ? ' algn="ctr"' : ''}/>${l.trim() ? `<a:r><a:rPr lang="vi-VN" sz="${o.sz || 1400}"${o.bold ? ' b="1"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${o.color || '111827'}"/></a:solidFill></a:rPr><a:t>${toXml(l)}</a:t></a:r>` : ''}</a:p>`).join('');
const box = (id, name, [x, y, w, h], text, o = {}) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0"${o.mid ? ' anchor="ctr"' : ''}><a:normAutofit/></a:bodyPr><a:lstStyle/>${body(text, o)}</p:txBody></p:sp>`;
const picture = (id, [x, y, w, h], alt) => `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Hình" descr="${toXml(alt).slice(0, 200)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
const sizeOf = (text, w, h) => { let s = 1800; while (s > 900) { const per = Math.max(1, w / (s * 127 * 0.52)); const n = String(text).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / per)), 0); if (n * s * 127 * 1.25 <= h) break; s -= 100; } return s; };

// p: { mode: 'day' | 'bang', title, w, h, scenes: [{ png, no, time, secs, name, say, text }] }
function build(p) {
  const list = (p.scenes || []).slice(0, 300);
  if (!list.length) throw new Error('Chưa có cảnh nào');
  const table = p.mode === 'bang';
  const k = Math.max(0.3, Math.min(3.5, (Number(p.w) || 16) / (Number(p.h) || 9)));
  const [W, H] = table ? [12192000, 6858000] : (k >= 1 ? [12192000, Math.round(12192000 / k)] : [Math.round(12192000 * k), 12192000]);
  const files = [];
  const over = [];
  const add = (name, v, type) => { files.push([name, v]); if (type) over.push(`<Override PartName="/${name}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`); };
  const slide = (s) => {
    if (!table) return picture(2, [0, 0, W, H], s.text || s.say || `Cảnh ${s.no}`);
    const pad = 500000;
    const [bw, bh] = [W * 0.5 - pad, H - pad * 2];
    const z = Math.min(bw / k, bh);
    const [iw, ih] = [z * k, z];
    const x = pad + iw + 450000;
    const w = W - x - pad;
    let out = picture(2, [pad, pad, iw, ih], s.text || s.say || `Cảnh ${s.no}`);
    out += box(3, 'Số cảnh', [x, pad, w, 520000], `Cảnh ${s.no}`, { sz: 2800, bold: true });
    out += box(4, 'Thời gian', [x, pad + 540000, w, 300000], [s.time, s.name].filter(Boolean).join(' · '), { sz: 1200, color: '6B7280' });
    const rows = [['Lời', s.say], ['Chữ trên hình', s.text]].filter(([, t]) => String(t || '').trim());
    const top = pad + 1050000;
    const each = (H - top - pad) / Math.max(1, rows.length);
    rows.forEach(([n, t], i) => { const y = top + each * i; const h = each - 480000; out += box(5 + i * 2, n, [x, y, w, 260000], n, { sz: 1200, bold: true, color: '2563EB' }); out += box(6 + i * 2, `${n} nội dung`, [x, y + 290000, w, h], t, { sz: sizeOf(t, w, h) }); });
    return out;
  };
  add('ppt/theme/theme1.xml', theme(), 'theme');
  add('ppt/theme/theme2.xml', theme(), 'theme');
  add('ppt/slideMasters/slideMaster1.xml', `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${TREE}</p:spTree></p:cSld>${MAP}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`, 'presentationml.slideMaster');
  add('ppt/slideMasters/_rels/slideMaster1.xml.rels', links([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml']]));
  add('ppt/slideLayouts/slideLayout1.xml', `${HEAD}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Trống"><p:spTree>${TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`, 'presentationml.slideLayout');
  add('ppt/slideLayouts/_rels/slideLayout1.xml.rels', links([['slideMaster', '../slideMasters/slideMaster1.xml']]));
  const nb = '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Ghi chú"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr>';
  const ni = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Trang"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr>';
  const at = (x, y, w, h) => `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>`;
  add('ppt/notesMasters/notesMaster1.xml', `${HEAD}<p:notesMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${TREE}${ni}${at(685800, 1143000, 5486400, 3086100)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>${nb}${at(685800, 4400550, 5486400, 3600450)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="vi-VN"/></a:p></p:txBody></p:sp></p:spTree></p:cSld>${MAP}</p:notesMaster>`, 'presentationml.notesMaster');
  add('ppt/notesMasters/_rels/notesMaster1.xml.rels', links([['theme', '../theme/theme2.xml']]));
  list.forEach((s, i) => {
    const n = i + 1;
    const jpg = s.png[0] === 0xff;
    const note = [s.say, table ? '' : s.text].map((x) => String(x || '').trim()).filter(Boolean).join('\n\n');
    add(`ppt/media/canh${n}.${jpg ? 'jpg' : 'png'}`, Buffer.from(s.png));
    add(`ppt/slides/slide${n}.xml`, `${HEAD}<p:sld ${NS}><p:cSld><p:spTree>${TREE}${slide({ ...s, no: s.no || n })}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`, 'presentationml.slide');
    add(`ppt/slides/_rels/slide${n}.xml.rels`, links([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['image', `../media/canh${n}.${jpg ? 'jpg' : 'png'}`], ['notesSlide', `../notesSlides/notesSlide${n}.xml`]]));
    add(`ppt/notesSlides/notesSlide${n}.xml`, `${HEAD}<p:notes ${NS}><p:cSld><p:spTree>${TREE}${ni}</p:spPr></p:sp>${nb}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${String(note).split('\n').map((l) => `<a:p>${l ? `<a:r><a:rPr lang="vi-VN" dirty="0"/><a:t>${toXml(l)}</a:t></a:r>` : ''}</a:p>`).join('')}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`.replace(/<p:spPr><\/p:spPr>/g, '<p:spPr/>'), 'presentationml.notesSlide');
    add(`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`, links([['notesMaster', '../notesMasters/notesMaster1.xml'], ['slide', `../slides/slide${n}.xml`]]));
  });
  add('ppt/presentation.xml', `${HEAD}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst><p:sldIdLst>${list.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 4}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`, 'presentationml.presentation.main');
  add('ppt/_rels/presentation.xml.rels', links([['slideMaster', 'slideMasters/slideMaster1.xml'], ['notesMaster', 'notesMasters/notesMaster1.xml'], ['theme', 'theme/theme1.xml'], ...list.map((_, i) => ['slide', `slides/slide${i + 1}.xml`])]));
  const core = `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${toXml(p.title || 'Phân cảnh')}</dc:title></cp:coreProperties>`;
  const types = `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${over.join('')}</Types>`;
  const root = `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
  return zip.write([['[Content_Types].xml', types], ['_rels/.rels', root], ['docProps/core.xml', core], ...files]);
}
module.exports = { open, notes, toPdf, build, cancel };
