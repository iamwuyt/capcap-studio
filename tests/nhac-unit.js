// Nhạc trong kho riêng tư: gộp gói, bỏ bài trùng, đứt mạng giữa chừng chạy tiếp được, đọc cả thư mục nhac/ của repo, tải đúng từng bài
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const Cloud = require('../electron/music-cloud');
const Kho = require('../electron/private-kho');

module.exports = async function run() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'Nhạc riêng #1 '));
  const [dir, shared, src] = ['kho', 'Kho-chung', 'Nguồn'].map((n) => path.join(top, n));
  const put = (rel, buf) => { const f = path.join(src, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); return f; };
  const keep = [Cloud.send, Cloud.pause, Cloud.packSize];
  try {
    for (let i = 0; i < 12; i++) put(`Dân gian/bài ${i}.m4a`, Buffer.alloc(3000 + (i === 11 ? 5 : i) * 10, (i === 11 ? 5 : i) + 65)); // bài 11 trùng bài 5
    put('bìa.jpg', 'x'); put('.an/x.mp3', 'x');
    const items = Cloud.gather([src]).map((x) => ({ ...x, duration: 5 }));
    assert(items.length === 12 && items[0].rel.startsWith('Nguồn/Dân gian/'), JSON.stringify(items[0]));
    // Máy chủ GitHub giả
    const blob = (b) => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
    const inRepo = { 'Tết/Xuân.mp3': Buffer.from('bai xuan'), 'ghi-chu.txt': Buffer.from('x') };
    const g = { rel: null, assets: new Map(), n: 1, isPrivate: true, write: true, posts: 0, failAt: 0, dead: 0, folder: false };
    const rep = (status, b, headers = {}) => ({ status, headers, body: Buffer.isBuffer(b) ? b : Buffer.from(b === undefined ? '' : JSON.stringify(b)) });
    Cloud.pause = 0; Cloud.packSize = 10000;
    Cloud.send = async (token, { method = 'GET', url, body, headers = {}, accept }) => {
      const u = new URL(url);
      assert.strictEqual(token, 't');
      if (method !== 'GET' && !g.write) return rep(403, { message: 'Resource not accessible by personal access token' });
      if (u.hostname === 'uploads.github.com') {
        if (++g.posts === g.failAt || (g.dead && g.posts > g.dead)) throw new Error('Không kết nối được GitHub');
        const a = { id: g.n++, name: u.searchParams.get('name'), state: 'uploaded', body: Buffer.from(body) };
        g.assets.set(a.id, a);
        return rep(201, { id: a.id, name: a.name, state: a.state });
      }
      const p = decodeURIComponent(u.pathname.replace('/repos/a/b', ''));
      if (p === '') return rep(200, { private: g.isPrivate });
      if (p === '/contents/') return g.folder ? rep(200, [{ type: 'dir', name: 'Nhac', sha: 'cay' }, { type: 'file', name: 'danh-muc.json' }]) : rep(404, {});
      if (p === '/git/trees/cay') return rep(200, { tree: Object.entries(inRepo).map(([f, b]) => ({ path: f, type: 'blob', size: b.length, sha: blob(b) })) });
      if (p.startsWith('/contents/Nhac/')) return rep(200, inRepo[p.slice(15)]);
      if (p === '/releases/tags/nhac-cua-toi') return g.rel ? rep(200, g.rel) : rep(404, {});
      if (p === '/releases') { g.rel = { id: 7 }; return rep(201, g.rel); }
      if (p === '/releases/7/assets') return rep(200, [...g.assets.values()].map(({ body: _b, ...x }) => x));
      const id = Number(p.split('/').pop());
      if (method === 'DELETE') return rep(g.assets.delete(id) ? 204 : 404);
      assert.strictEqual(accept, 'application/octet-stream');
      const a = g.assets.get(id);
      const r = headers.Range && headers.Range.match(/bytes=(\d+)-(\d+)/);
      return r ? rep(206, a.body.subarray(Number(r[1]), Number(r[2]) + 1)) : rep(200, a.body);
    };
    const auth = { repo: 'https://github.com/a/b', token: 't' };
    g.isPrivate = false;
    await assert.rejects(Cloud.sync(auth, items, dir), /công khai/, 'Repo công khai thì không được đưa nhạc lên');
    assert.strictEqual(g.assets.size, 0);
    g.isPrivate = true; g.write = false;
    await assert.rejects(Cloud.sync(auth, items, dir), /Read and write/);
    g.write = true; g.failAt = 2; g.dead = 4;
    await assert.rejects(Cloud.sync(auth, items, dir), /Không kết nối/);
    const had = Cloud.cached(dir, 'a/b').length;
    assert(had > 0 && had < 12, `Đứt mạng vẫn giữ phần đã đưa lên: ${had}`);
    g.dead = 0;
    const steps = [];
    let r = await Cloud.sync(auth, items, dir, (x) => steps.push(x.percent));
    assert(r.songs.length === 11 && r.skipped === had + 1 && r.added === 11 - had, JSON.stringify([r.songs.length, r.skipped, r.added]));
    assert(steps.every((x, i) => !i || x >= steps[i - 1]) && steps[0] > 0, `Chạy tiếp phải đứng ở phần đã xong chứ không về 0: ${JSON.stringify(steps)}`);
    assert.strictEqual([...g.assets.values()].filter((a) => a.name.startsWith('danh-muc')).length, 1, 'Chỉ giữ danh mục mới nhất');
    let before = g.posts;
    r = await Cloud.sync(auth, items, dir);
    assert(g.posts === before && r.added === 0 && r.skipped === 12, 'Không có bài mới thì không đưa lên gì');
    // Trùng tên mà khác nội dung: giữ cả hai
    r = await Cloud.sync(auth, [{ filePath: put('khac.m4a', 'khac han'), rel: items[0].rel, duration: 1 }], dir);
    assert(r.added === 1 && r.songs.some((s) => s.rel === items[0].rel.normalize('NFC').replace('.m4a', ' (2).m4a')), JSON.stringify(r.songs.slice(-1)));
    // Dừng giữa chừng
    before = g.posts;
    r = await Cloud.sync(auth, [{ filePath: put('moi.mp3', 'moi'), rel: 'moi.mp3' }], dir, () => {}, () => true);
    assert(r.stopped && r.added === 0 && g.posts === before);
    // Bấm dừng khi đang gửi dở: ngắt ngay, chạy tiếp từ đúng chỗ, không đọc lại bài đã lên
    const many = [...Array(8)].map((_, i) => ({ filePath: put(`dai/${i}.mp3`, Buffer.alloc(6000, 97 + i)), rel: `dai/${i}.mp3` }));
    const real = Cloud.send;
    let halt = false;
    let sent = 0;
    Cloud.send = async (t, o) => { if (new URL(o.url).hostname === 'uploads.github.com' && o.stopped && ++sent === 3) { halt = true; throw Object.assign(new Error('Đã dừng'), { halted: true }); } return real(t, o); };
    r = await Cloud.sync(auth, many, dir, () => {}, () => halt, async () => 9);
    assert(r.stopped && r.added === 2 && r.percent === 25, JSON.stringify([r.stopped, r.added, r.percent]));
    Cloud.send = real;
    const [openAt, probed] = [[], []];
    fs.rmSync(many[0].filePath); fs.writeFileSync(many[0].filePath, Buffer.alloc(6000)); // đã lên kho nên không bị đọc lại
    r = await Cloud.sync(auth, many, dir, (x) => openAt.push(x.percent), () => false, async (f) => { probed.push(f); return 9; });
    assert(openAt[0] === 25 && r.added === 6 && r.skipped === 2 && probed.length === 6, JSON.stringify([openAt, r.added, r.skipped, probed.length]));
    // Mạng đứt khi đưa gói: lần thử lại dùng tên khác
    const tried = [];
    Cloud.send = async (t, o) => { const u = new URL(o.url); if (u.hostname === 'uploads.github.com' && o.stopped) { tried.push(u.searchParams.get('name')); if (tried.length < 3) throw new Error('Không kết nối được GitHub'); } return real(t, o); };
    r = await Cloud.sync(auth, [{ filePath: put('chap chon.mp3', 'chap chon'), rel: 'chap chon.mp3' }], dir);
    assert(r.added === 1 && new Set(tried).size === 3, JSON.stringify(tried));
    Cloud.send = real;
    for (const x of [...many.map((m) => m.rel), 'chap chon.mp3']) { const n = JSON.parse([...g.assets.values()].find((y) => y.name.startsWith('danh-muc')).body); n.songs = n.songs.filter((y) => y.rel !== x); [...g.assets.values()].find((y) => y.name.startsWith('danh-muc')).body = Buffer.from(JSON.stringify(n)); }
    // Bài người dùng tự bỏ vào thư mục nhac/ của repo, tên và nhóm lấy từ danh-muc.json
    g.folder = true;
    const known = Kho.normalize({ music: [{ file: 'Tết/Xuân.mp3', name: 'Xuân <b>về</b>', cat: 'Tết', duration: 61 }, { file: '../x.mp3' }, { file: 'a.exe' }] }).music;
    assert.strictEqual(known.length, 1);
    const songs = await Cloud.list(auth, dir, known);
    assert.deepStrictEqual((({ name, cat, duration }) => ({ name, cat, duration }))(songs.find((s) => s.path)), { name: 'Xuân bvề/b', cat: 'Tết', duration: 61 });
    assert(songs.length === 13 && Cloud.cached(dir, 'a/b').length === 13 && !Cloud.cached(dir, 'x/y').length);
    r = await Cloud.sync(auth, [{ filePath: put('ban-sao.mp3', inRepo['Tết/Xuân.mp3']), rel: 'ban-sao.mp3' }], dir);
    assert(r.added === 0 && r.skipped === 1 && r.songs.length === 13, 'Bài đã có trong thư mục nhac/ cũng là bài trùng');
    // Tải về đúng nội dung, vào đúng thư mục, không đè tệp khác
    for (const it of items) {
      const song = songs.find((x) => x.rel === Cloud.relKey(it.rel));
      if (!song) { assert(it.rel.endsWith('bài 5.m4a'), it.rel); continue; }
      const f = await Cloud.get(auth, song, shared);
      assert(f.startsWith(shared) && fs.readFileSync(f).equals(fs.readFileSync(it.filePath)), it.rel);
    }
    fs.mkdirSync(path.join(shared, 'Tết'), { recursive: true });
    fs.writeFileSync(path.join(shared, 'Tết', 'Xuân.mp3'), 'tệp khác của người dùng');
    const got = await Cloud.get(auth, songs.find((s) => s.path), shared);
    assert(got.endsWith('Xuân (2).mp3') && fs.readFileSync(got, 'utf8') === 'bai xuan');
    assert.strictEqual(Cloud.normalize({ songs: ['../../x.mp3', 'a/b.exe', '/x.mp3', 'C:/x.mp3', 'a\\b.mp3'].map((rel) => ({ ...songs[0], rel })) }).songs.length, 0);
    assert.strictEqual(Cloud.folderSongs([{ path: '../x.mp3', sha: 'a'.repeat(40), size: 5 }, { path: 'x.mp3', sha: 'a'.repeat(40), size: 2e8 }]).length, 0);
  } finally {
    [Cloud.send, Cloud.pause, Cloud.packSize] = keep;
    fs.rmSync(top, { recursive: true, force: true });
  }
  console.log('  OK Nhac trong kho rieng: dua len theo goi, bo bai trung, dut mang chay tiep, doc thu muc nhac/, tai dung bai');
};
if (require.main === module) module.exports().catch((e) => { console.error(e); process.exit(1); });
