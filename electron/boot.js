// Điểm vào của CapCap: dùng gói cập nhật nhẹ nếu có và hợp lệ, không thì chạy bản đi kèm tệp cài
const { app } = require('electron');
const path = require('path');
const light = require('./light-update');

const base = path.join(__dirname, '..');
const pkg = require('../package.json');
global.CAPCAP_BASE = base;
global.CAPCAP_SHELL = String(pkg.shellId || '');

const store = light.storeDir(app.getPath('userData'));
const picked = app.isPackaged ? light.pick(store, app.getVersion(), global.CAPCAP_SHELL) : null;
if (picked) {
  try {
    light.saveTries(store, picked, (picked.tries || 0) + 1);
    // main.js gọi khi giao diện đã nạp xong; mở hỏng 2 lần liền thì quay về bản gốc
    global.CAPCAP_CONFIRM = () => light.saveTries(store, picked, 0);
    app.setVersion(picked.version);
    require(path.join(light.packagePath(store, picked), 'electron', 'main.js'));
  } catch (err) {
    console.error('Gói cập nhật không chạy được, quay về bản gốc:', err);
    light.saveTries(store, picked, light.MAX_TRIES);
    app.relaunch(process.env.PORTABLE_EXECUTABLE_FILE ? { execPath: process.env.PORTABLE_EXECUTABLE_FILE, args: [] } : undefined);
    app.exit(0);
  }
} else {
  require('./main.js');
}
