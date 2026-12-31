const Ext = require('./electron/ext-tools'), M = require('./electron/mimvox'); const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const nap = (n) => new Promise((r) => setTimeout(r, n));
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'thử ')); Ext.setup({ root: T, ffmpeg: () => 'ffmpeg' });
  M.search(); console.log('truoc:', M.home() || 'chua cai', JSON.stringify(Ext.status().mimvox));
  const n = new Set(); const t = Date.now();
  console.log('cai:', await Ext.install('mimvox', (d) => n.add(d.note)), Date.now() - t, 'ms', [...n]);
  console.log('noi cai:', M.home(), fs.readdirSync(M.home()).join(' '));
  await nap(6000);
  console.log('tasklist:', cp.execSync('tasklist /FI "IMAGENAME eq mimvox.exe" /NH').toString().trim());
  console.log('khi mimvox mo:', await Ext.voiceList().catch((e) => e.message));
  cp.spawnSync('taskkill', ['/IM', 'mimvox.exe', '/T', '/F']); await nap(1500);
  console.log('khi mimvox tat:', await Ext.voiceList().catch((e) => e.message), '| du lieu:', M._test.dataDir());
  fs.mkdirSync(M._test.dataDir(), { recursive: true }); fs.writeFileSync(path.join(M._test.dataDir(), 'runtime.toml'), '');
  console.log('runtime hong:', await Ext.voiceList().catch((e) => e.message)); await M.kill();
  console.log('reg:', cp.execSync('reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Mimvox_is1" /v InstallLocation').toString().trim());
  cp.spawnSync(path.join(M.home(), 'unins000.exe'), ['/VERYSILENT']); for (let i = 0; i < 40 && M.home(); i++) await nap(500);
  console.log('sau khi go:', M.home() || 'da go', Ext.status().mimvox.ready); process.exit(0);
})().catch((e) => { console.log('HONG', e); process.exit(1); });
