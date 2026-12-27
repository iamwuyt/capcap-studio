// Gói cập nhật nhẹ: chỉ chứa mã và tài nguyên CapCap, không có tệp .exe
const path = require('path');
const crypto = require('crypto');
// Electron coi *.asar là thư mục, original-fs mới thấy tệp thật
let fs;
try { fs = require('original-fs'); } catch (_) { fs = require('fs'); }
const { compareSemver } = require('./updater-service');

const MAX_TRIES = 2;
const storeDir = (userData) => path.join(userData, 'goi');
const infoPath = (store) => path.join(store, 'current.json');
const packagePath = (store, info) => path.join(store, `capcap-${info.version}.asar`);
const assetName = (version, shell) => `CapCap-goi-${version}-${shell}.asar`;
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function read(store) {
  try {
    const i = JSON.parse(fs.readFileSync(infoPath(store), 'utf8'));
    return i && /^\d+\.\d+\.\d+$/.test(i.version) && /^[0-9a-f]{64}$/.test(i.sha256) ? i : null;
  } catch (_) {
    return null;
  }
}

function write(store, info) {
  const tmp = `${infoPath(store)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(info));
  fs.renameSync(tmp, infoPath(store));
}

function saveTries(store, info, tries) {
  // Trong lúc chạy có thể đã tải gói mới hơn, không ghi đè lên nó
  const now = read(store);
  if (now && now.version === info.version) write(store, { ...now, tries });
}

function pick(store, baseVersion, shell) {
  const info = read(store);
  const usable = Boolean(info && shell && info.shell === shell && (info.tries || 0) < MAX_TRIES && compareSemver(info.version, baseVersion) > 0);
  try {
    const keep = usable ? path.basename(packagePath(store, info)) : '';
    for (const f of fs.readdirSync(store)) if (/\.asar$/.test(f) && f !== keep) fs.rmSync(path.join(store, f), { force: true });
  } catch (_) {}
  if (!usable) return null;
  try {
    return sha256(packagePath(store, info)) === info.sha256 ? info : null;
  } catch (_) {
    return null;
  }
}

// Chuyển tệp vừa tải (đã đối chiếu mã kiểm tra) vào kho, lần mở sau sẽ dùng
function install(store, { file, version, shell, sha256: sum }) {
  fs.mkdirSync(store, { recursive: true });
  const info = { version, shell, sha256: sum, tries: 0 };
  fs.rmSync(packagePath(store, info), { force: true });
  fs.renameSync(file, packagePath(store, info));
  write(store, info);
  return info;
}

module.exports = { MAX_TRIES, storeDir, packagePath, assetName, read, saveTries, pick, install };
