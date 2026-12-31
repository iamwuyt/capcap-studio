// Remotion: tải về khi bấm, không đi kèm app. Gói lấy từ npm, kiểm mã băm, chạy ngay trong khung cảnh cách ly nên không cần cài Node hay Chrome.
// Giấy phép Remotion: miễn phí cho cá nhân, tổ chức phi lợi nhuận và công ty tới 3 người; công ty lớn hơn cần mua giấy phép
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { transform } = require('./vendor/sucrase');

const VERSION = '4.0.553';
// [gói, bản, mã băm]
const PACKS = [
    ['react', '19.3.1', 'sha512-QNhWdt7nrgVWWQG58QuGsAR3jv3Hbe4mb4vz7w2csnHavciZJgda1CPNaldF6eVxv90ud3jUXpKlHL69gO38yw=='],
    ['react-dom', '19.3.1', 'sha512-Y0bARz53lhEC1NMCASs0/j+faB/zqt3R8hpvg1e8+61ZVJ4UL0UdC4cBbXfZMcIuhrfgeILTLe+ZeBCavQPtKQ=='],
    ['scheduler', '0.28.0', 'sha512-juorfCmIkIw8tT+p5BXSm6PJjQF/ycEYmKyzURCIt/RaZIhL+PulbQ9Yu2z1HdOJDdqDTlxA1+xKBmHXJsczAw=='],
    ['simplex-noise', '4.0.1', 'sha512-zl/+bdSqW7HJOQ0oDbxrNYaF4F5ik0i7M6YOYmEoIJNtg16NpvWaTTM1Y7oV/7T0jFljawLgYPS81Uu2rsfo1A=='],
    ['remotion', '4.0.553', 'sha512-ncq9hu5P53s54UcA8ZfYjlf7zPeXtaE9LUROvay0GPOOrD9tje5ERf6jVv3hOxYSPejERYIhTory2xTF2xPIfQ=='],
    ['@remotion/player', '4.0.553', 'sha512-WubsOUOcEOeSV7SN1e6MZwU17QAm+Ds2b8m5SRjAKowLNcotxdePK5xN6yu8uw1ODP3rPTpOvHCSRMqq+3LJFA=='],
    ['@remotion/shapes', '4.0.553', 'sha512-PbPtGjyZdgWVuaCr7w/wAUrf4JU0ks50g4zVKwSe9pbhhRpKA3yNEcWUBGjxTb8elahEvFUF3rppOuzGslBuqA=='],
    ['@remotion/paths', '4.0.553', 'sha512-mujT13EW5XoT3X7GvbLd6vAJ3eP4lbmw/jh9lcl8WGA1bE3i6DufWnpUUE0JFx6HuA449N9Y4JGd40gILIllDw=='],
    ['@remotion/noise', '4.0.553', 'sha512-h3GjRzDDAo/AKq/q5tUAZ5rvCd2muE46Y3bUVn4Y5muOoxaKbAwKgpcO6VODAGc+yrGxMkgOhAJv1V04o7px0g=='],
    ['@remotion/transitions', '4.0.553', 'sha512-qZeYz/5l8ZjLpMlD3cBiRXiTrdf79BDGRDyu5Fsy+lbC2oTHE9XYqjv2p0kGS5GTaL3yDAKaxbc2dDr1ylTYbw=='],
    ['@remotion/motion-blur', '4.0.553', 'sha512-dVPvvWEd15hJGpcC/7zxOd5adQo5e7d75YWh0aRAZBinODWFLquiQ968OANlcSmnKva40Sq72wQ9Jvm+w6gyBg==']
];
const ROOTS = ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', 'remotion', '@remotion/player', '@remotion/shapes', '@remotion/paths', '@remotion/noise', '@remotion/motion-blur', '@remotion/transitions', '@remotion/transitions/fade', '@remotion/transitions/slide', '@remotion/transitions/wipe', '@remotion/transitions/flip', '@remotion/transitions/clock-wipe', '@remotion/transitions/iris', '@remotion/transitions/none'];
const urlOf = (name, v) => `https://registry.npmjs.org/${name}/-/${name.split('/').pop()}-${v}.tgz`;

function untar(gz) {
  const b = zlib.gunzipSync(gz, { maxOutputLength: 80 * 1024 * 1024 });
  const out = new Map();
  for (let p = 0; p + 512 <= b.length;) {
    const str = (a, n) => b.toString('utf8', p + a, p + a + n).replace(/\0.*$/s, '');
    const name = str(0, 100);
    if (!name) break;
    const size = parseInt(str(124, 12).trim() || '0', 8) || 0;
    const type = str(156, 1);
    const pre = str(345, 155);
    if (type === '0' || type === '') out.set((pre ? `${pre}/${name}` : name).replace(/^[^/]+\//, ''), b.subarray(p + 512, p + 512 + size));
    p += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
// Gom các tệp thật sự dùng tới thành một thư viện chạy trong trang
function bundle(packs) {
  const mods = new Map();
  const has = (n, f) => packs.get(n) && packs.get(n).has(f);
  const file = (n, f) => { const c = path.posix.normalize(f).replace(/^\.\//, ''); return [c, `${c}.js`, `${c}.cjs`, `${c}/index.js`].find((x) => /\.(js|cjs|json)$/.test(x) && has(n, x)); };
  const want = (e) => { while (e && typeof e === 'object') e = e.require || e.node || e.browser || e.default; return e; };
  function find(req, from) {
    if (req.startsWith('.')) { const f = file(from[0], path.posix.join(path.posix.dirname(from[1]), req)); return f && [from[0], f]; }
    const name = req.startsWith('@') ? req.split('/').slice(0, 2).join('/') : req.split('/')[0];
    if (!packs.has(name)) return null;
    const pkg = JSON.parse(packs.get(name).get('package.json').toString('utf8'));
    const sub = `.${req.slice(name.length)}`;
    const to = (pkg.exports && typeof pkg.exports === 'object' && want(pkg.exports[sub])) || (sub === '.' ? pkg.main || 'index.js' : sub);
    const f = file(name, to);
    return f && [name, f];
  }
  const names = {};
  const list = [];
  const walk = (at) => {
    const id = at.join('|');
    if (mods.has(id)) return id;
    const src = packs.get(at[0]).get(at[1]).toString('utf8');
    const map = {};
    mods.set(id, null);
    for (const m of src.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)) { if (/\.development(\.js)?$/.test(m[1])) continue; const t = find(m[1], at); if (t) map[m[1]] = walk(t); }
    mods.set(id, 1);
    list.push(`D(${JSON.stringify(id)},${JSON.stringify(map)},function(module,exports,require,process){${/\.json$/.test(at[1]) ? `module.exports=${src}` : src}\n});`);
    return id;
  };
  for (const r of ROOTS) { const t = find(r, null); if (t) names[r] = walk(t); }
  for (const r of ['react', 'react-dom/client', 'remotion', '@remotion/player']) if (!names[r]) throw new Error(`Gói ${r} thiếu tệp`);
  return `(()=>{const M={},C={},P={env:{NODE_ENV:'production'}};const D=(id,map,fn)=>{M[id]=[map,fn]};const N=${JSON.stringify(names)};const R=(id)=>{if(C[id])return C[id].exports;const m=M[id];if(!m)throw new Error('Thiếu '+id);const o=C[id]={exports:{}};m[1].call(o.exports,o,o.exports,(q)=>{const t=m[0][q];if(!t)throw new Error('Thiếu '+q);return R(t)},P);return o.exports};\n${list.join('\n')}\nwindow.__REMOTION={names:Object.keys(N),load:(n)=>{if(!N[n])throw new Error('Không có gói '+n+'. Dùng được: '+Object.keys(N).join(', '));return R(N[n])}}})();`;
}
// get(url, đích, {signal, onBytes}) do nơi gọi đưa vào
async function install(dir, get, say) {
  fs.mkdirSync(dir, { recursive: true });
  const packs = new Map();
  for (const [i, [name, v, sri]] of PACKS.entries()) {
    say('Đang tải', i / PACKS.length);
    const f = path.join(dir, `goi${i}.tgz`);
    await get(urlOf(name, v), f);
    const b = fs.readFileSync(f);
    fs.rmSync(f, { force: true });
    if (`sha512-${crypto.createHash('sha512').update(b).digest('base64')}` !== sri) throw new Error('Tệp tải về không khớp, thử lại');
    packs.set(name, untar(b));
  }
  say('Đang ghép');
  const lib = bundle(packs);
  fs.writeFileSync(path.join(dir, 'remotion.js'), lib);
  fs.writeFileSync(path.join(dir, 'LICENSE.md'), packs.get('remotion').get('LICENSE.md') || '');
}

const OK = new Set(ROOTS);
// Mã TSX của người dùng hoặc AI thành một cảnh của Xưởng cảnh
function scene(code, { w, h, secs, fps, props = {} }) {
  let js;
  try { js = transform(String(code || ''), { transforms: ['typescript', 'jsx', 'imports'], jsxRuntime: 'automatic', production: true }).code; } catch (err) { throw new Error(`Mã viết sai: ${err.message.replace(/^Error transforming.*?: /, '').slice(0, 160)}`); }
  for (const m of js.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)) if (!OK.has(m[1]) && m[1] !== 'react/jsx-runtime') throw new Error(`Chưa hỗ trợ gói ${m[1]}. Dùng được: ${ROOTS.filter((x) => x.startsWith('@') || x === 'remotion').slice(0, 7).join(', ')}`);
  const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  return `<style>#root,#root>div{position:absolute;inset:0;width:100%;height:100%}</style><div id="root"></div><script>/*REMOTION*/(()=>{
const F=${Number(fps) || 30},D=${Math.max(1, Math.round((Number(secs) || 4) * (Number(fps) || 30)))},W=${Number(w)},H=${Number(h)},PROPS=${JSON.stringify(props).replace(/</g, '\\u003c')};
const L=window.__REMOTION,React=L.load('react'),RD=L.load('react-dom'),RC=L.load('react-dom/client'),Rem=L.load('remotion'),{Player}=L.load('@remotion/player');
const comps=[];const grab=(p)=>{comps.push(p);return null};let rootFn=null;
const own=new Proxy(Rem,{get:(t,k)=>k==='Composition'?grab:k==='registerRoot'?(f)=>{rootFn=f}:k==='staticFile'?(n)=>CANH.images[String(n).split('/').pop()]||CANH.images[String(n).split('/').pop().replace(/\\.\\w+$/,'')]||n:t[k]});
const mod={exports:{}};((module,exports,require)=>{${safe(js)}
})(mod,mod.exports,(n)=>n==='remotion'?own:L.load(n));
const isComp=(f)=>typeof f==='function'||(f&&typeof f==='object'&&f.$$typeof);
const all=Object.entries(mod.exports).filter(([k,f])=>k!=='__esModule'&&isComp(f));
// Có Root với Composition thì lấy cảnh đầu tiên trong đó, không thì lấy component được export
const root=rootFn||(all.find(([k])=>/root/i.test(k))||[])[1];
if(root){const host=document.createElement('div');const r=RC.createRoot(host);RD.flushSync(()=>r.render(React.createElement(root)));setTimeout(()=>r.unmount(),0)}
const c=comps[0];const Comp=c?c.component:(mod.exports.default&&isComp(mod.exports.default)?mod.exports.default:(all[all.length-1]||[])[1]);
if(!Comp)throw new Error('Mã cần export một component');
const dur=c&&c.durationInFrames?c.durationInFrames:D,fps=c&&c.fps?c.fps:F,w=c&&c.width?c.width:W,h=c&&c.height?c.height:H;
const ref=React.createRef();RD.flushSync(()=>RC.createRoot(document.getElementById('root')).render(React.createElement(Player,{ref,component:Comp,inputProps:{...(c&&c.defaultProps||{}),...PROPS},durationInFrames:dur,numberOfSharedAudioTags:0,compositionWidth:w,compositionHeight:h,fps,controls:false,clickToPlay:false,acknowledgeRemotionLicense:true,style:{width:'100%',height:'100%'}})));
CANH.frame((t)=>{if(ref.current)RD.flushSync(()=>ref.current.seekTo(Math.min(dur-1,Math.round(t*fps))))});
})()</script>`;
}
module.exports = { VERSION, PACKS, untar, bundle, install, scene, urlOf };
