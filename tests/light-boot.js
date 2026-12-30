// node tests/light-boot.js <FrameLab.exe> <gói.asar> <phiên bản>: mở bản đã đóng gói với gói nhẹ và với gói hỏng
const { spawn } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const light = require('../electron/light-update');

const [exe, pack, version] = process.argv.slice(2);
const shell = /-(s[0-9a-f]{8})\.asar$/.exec(pack)[1];
const extra = process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(userData, until, ms = 60000) {
  const child = spawn(exe, [`--user-data-dir=${userData}`, ...extra], { stdio: 'inherit' });
  const seen = [];
  const end = Date.now() + ms;
  let done = false;
  while (Date.now() < end && !done) {
    const i = light.read(light.storeDir(userData));
    if (i && seen[seen.length - 1] !== i.tries) seen.push(i.tries);
    done = until(seen);
    await sleep(60);
  }
  child.kill();
  await sleep(1500);
  return { done, seen };
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'framelab-boot-'));
  const seed = (name, file) => {
    const ud = path.join(tmp, name);
    fs.mkdirSync(ud, { recursive: true });
    fs.writeFileSync(path.join(ud, 'capcap-config.json'), JSON.stringify({ settings: { draftDir: path.join(ud, 'du-an') } }));
    const copy = path.join(ud, 'tai.goi');
    fs.copyFileSync(file, copy);
    light.install(light.storeDir(ud), { file: copy, version, shell, sha256: crypto.createHash('sha256').update(fs.readFileSync(copy)).digest('hex') });
    return ud;
  };
  let r = await run(seed('tot', pack), (s) => s.includes(1) && s[s.length - 1] === 0);
  assert(r.done, `Gói nhẹ phải mở được và được xác nhận, thấy ${r.seen}`);
  console.log('  OK goi nhe mo duoc tren ban da dong goi');
  const bad = path.join(tmp, 'hong.asar');
  fs.writeFileSync(bad, 'khong phai asar');
  r = await run(seed('hong', bad), (s) => s[s.length - 1] === light.MAX_TRIES);
  assert(r.done, `Gói hỏng phải bị loại, thấy ${r.seen}`);
  console.log('  OK goi hong bi loai, quay ve ban goc');
})().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
