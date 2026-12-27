// Mã "vỏ": đổi khi Electron, FFmpeg, phông chữ hoặc bộ khởi động đổi. Vỏ khác nhau thì phải cài lại bằng .exe
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function shellId(root = path.join(__dirname, '..')) {
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8')).packages;
  const hash = crypto.createHash('sha256');
  for (const m of ['electron', 'ffmpeg-static', 'ffprobe-static']) hash.update(`${m}@${lock[`node_modules/${m}`].version};`);
  const fonts = path.join(root, 'assets', 'fonts');
  for (const f of fs.readdirSync(fonts).filter((x) => /\.(ttf|otf)$/i.test(x)).sort()) hash.update(f).update(fs.readFileSync(path.join(fonts, f)));
  for (const f of ['boot.js', 'light-update.js']) hash.update(fs.readFileSync(path.join(root, 'electron', f), 'utf8').replace(/\r\n/g, '\n'));
  return `s${hash.digest('hex').slice(0, 8)}`;
};
if (require.main === module) console.log(module.exports());
