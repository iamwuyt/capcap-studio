// node scripts/build-light.js <phiên bản> [thư mục ra]: đóng gói cập nhật nhẹ, không kèm FFmpeg và .exe
const fs = require('fs');
const os = require('os');
const path = require('path');
const asar = require('@electron/asar');
const shellId = require('./shell-id');
const { assetName } = require('../electron/light-update');

const root = path.join(__dirname, '..');
(async () => {
  const version = process.argv[2] || require('../package.json').version;
  const outDir = path.resolve(process.argv[3] || path.join(root, 'dist'));
  const shell = shellId(root);
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab-goi-'));
  for (const d of ['electron', 'renderer', 'assets']) fs.cpSync(path.join(root, d), path.join(src, d), { recursive: true });
  for (const f of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) fs.copyFileSync(path.join(root, f), path.join(src, f));
  const { name, description, updateRepo, author, license } = require('../package.json');
  fs.writeFileSync(path.join(src, 'package.json'), JSON.stringify({ name, version, description, main: 'electron/main.js', updateRepo, author, license, shellId: shell }));
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, assetName(version, shell));
  await asar.createPackage(src, out);
  fs.rmSync(src, { recursive: true, force: true });
  console.log(out);
})().catch((err) => { console.error(err); process.exit(1); });
