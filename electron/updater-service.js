const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');

function parseSemver(ver) {
  const clean = String(ver || '0.0.0').replace(/^v/i, '').split('-')[0];
  const parts = clean.split('.').map((n) => parseInt(n, 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

function parseLatestYml(ymlText) {
  const text = String(ymlText || '');
  const verMatch = text.match(/^\s*version:\s*['"]?([0-9]+\.[0-9]+\.[0-9]+[^\s'"]*)['"]?/m);
  const pathMatch = text.match(/^\s*path:\s*['"]?([^\r\n'"]+)['"]?/m);
  const shaMatch = text.match(/^sha512:\s*['"]?([A-Za-z0-9+/=]+)['"]?/m);
  if (!verMatch) return null;
  return {
    version: verMatch[1].trim(),
    fileName: pathMatch ? path.basename(pathMatch[1].trim().replace(/\\/g, '/')) : '',
    sha512: shaMatch ? shaMatch[1] : ''
  };
}

function verifyLocalInstaller(updatesDir, exePath) {
  try {
    if (path.dirname(path.resolve(exePath)) !== path.resolve(updatesDir)) return false;
    const parsed = parseLatestYml(fs.readFileSync(path.join(updatesDir, 'latest.yml'), 'utf8'));
    if (!parsed || !parsed.sha512 || parsed.fileName !== path.basename(exePath)) return false;
    return crypto.createHash('sha512').update(fs.readFileSync(exePath)).digest('base64') === parsed.sha512;
  } catch (_) {
    return false;
  }
}

function fetchGithubLatestRelease(repoSlug, portable = false, shell = '', api = '') {
  return new Promise((resolve) => {
    if (!repoSlug || !/^[^/\s]+\/[^/\s]+$/.test(repoSlug)) {
      return resolve({ ok: false, reason: 'no-repo' });
    }
    const req = https.get({
      hostname: 'api.github.com',
      path: api || `/repos/${repoSlug}/releases/latest`,
      timeout: 8000,
      headers: {
        'User-Agent': 'FrameLab-Studio-Updater',
        Accept: 'application/vnd.github+json'
      }
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; });
      res.on('end', () => {
        // Kho đổi tên thì GitHub chuyển hướng sang địa chỉ mới, theo đúng một lần
        const moved = [301, 302, 307, 308].includes(res.statusCode) && !api && /^https:\/\/api\.github\.com(\/[\w./-]+)$/.exec(res.headers.location || '');
        if (moved) return resolve(fetchGithubLatestRelease(repoSlug, portable, shell, moved[1]));
        if (res.statusCode !== 200) return resolve({ ok: false, status: res.statusCode });
        try {
          const json = JSON.parse(body);
          const tag = String(json.tag_name || '').replace(/^v/i, '');
          const wanted = portable ? /^FrameLab\.exe$/i : /^FrameLab-Setup-[\d.]+\.exe$/i;
          // Tên gói nhẹ giữ CapCap-goi vì bản đã cài tìm đúng tên này. Cùng vỏ thì chỉ tải gói nhẹ, khác vỏ mới cần tệp cài đầy đủ
          const lightAsset = shell && (json.assets || []).find((a) => a.name === `CapCap-goi-${tag}-${shell}.asar` && a.digest);
          const exeAsset = lightAsset || (json.assets || []).find((a) => wanted.test(a.name || ''));
          const sha = /^sha256:([0-9a-f]{64})$/i.exec((exeAsset && exeAsset.digest) || '');
          resolve({
            ok: true,
            version: tag,
            downloadUrl: json.html_url || '',
            asset: sha ? { name: exeAsset.name, url: exeAsset.browser_download_url, size: exeAsset.size, sha256: sha[1].toLowerCase(), light: Boolean(lightAsset) } : null,
            releaseNotes: String(json.body || '').slice(0, 300)
          });
        } catch (_) {
          resolve({ ok: false });
        }
      });
    });
    req.on('error', () => resolve({ ok: false }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false }); });
  });
}

// Chỉ tải từ GitHub, kể cả sau khi chuyển hướng
function isGithubHost(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /(^|\.)(github\.com|githubusercontent\.com)$/i.test(u.hostname);
  } catch (_) {
    return false;
  }
}

function openDownload(url, hops = 0) {
  return new Promise((resolve, reject) => {
    if (!isGithubHost(url) || hops > 5) return reject(new Error('Địa chỉ tải không hợp lệ'));
    const req = https.get(url, { timeout: 30000, headers: { 'User-Agent': 'FrameLab-Studio-Updater' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        return resolve(openDownload(new URL(res.headers.location, url).href, hops + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      resolve(res);
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Hết thời gian chờ')));
  });
}

const pendingPath = (dir) => path.join(dir, 'pending.json');

function readPending(dir) {
  try {
    const p = JSON.parse(fs.readFileSync(pendingPath(dir), 'utf8'));
    return p && path.dirname(path.resolve(p.file)) === path.resolve(dir) && fs.existsSync(p.file) ? p : null;
  } catch (_) {
    return null;
  }
}

function markAttempt(dir, pending) {
  fs.writeFileSync(pendingPath(dir), JSON.stringify({ ...pending, attempts: (pending.attempts || 0) + 1 }));
}

function clearPending(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    fs.createReadStream(file).on('data', (c) => hash.update(c)).on('end', () => resolve(hash.digest('hex'))).on('error', reject);
  });
}

async function verifyPending(pending) {
  return (await sha256File(pending.file).catch(() => '')) === pending.sha256;
}

// Tải về, đối chiếu sha256 do GitHub công bố rồi mới ghi nhận là sẵn sàng cài
async function downloadUpdate(asset, dir, onProgress = () => {}, open = openDownload) {
  clearPending(dir);
  fs.mkdirSync(dir, { recursive: true });
  // Đuôi .asar bị Electron coi là thư mục nên tải dưới tên khác
  const file = path.join(dir, path.basename(asset.name).replace(/\.asar$/i, '.goi'));
  const res = await open(asset.url);
  let got = 0;
  res.on('data', (c) => {
    got += c.length;
    onProgress(Math.min(100, Math.floor((got / asset.size) * 100)));
  });
  await pipeline(res, fs.createWriteStream(file));
  const pending = { version: asset.version, file, sha256: asset.sha256, portable: Boolean(asset.portable), attempts: 0 };
  if (!(await verifyPending(pending))) {
    clearPending(dir);
    throw new Error('Tệp tải về không khớp mã kiểm tra');
  }
  fs.writeFileSync(pendingPath(dir), JSON.stringify(pending));
  return pending;
}

async function checkForUpdates({ currentVersion = '0.0.0', localUpdatesDir = '', githubRepo = '', portable = false, shell = '' } = {}) {
  // 1. Local update folder check (D:\FrameLab\_updates\latest.yml)
  if (localUpdatesDir) {
    try {
      const ymlPath = path.join(localUpdatesDir, 'latest.yml');
      if (fs.existsSync(ymlPath)) {
        const parsed = parseLatestYml(fs.readFileSync(ymlPath, 'utf8'));
        if (parsed && parsed.version) {
          const hasUpdate = compareSemver(parsed.version, currentVersion) > 0;
          const installerPath = parsed.fileName ? path.join(localUpdatesDir, parsed.fileName) : '';
          if (hasUpdate) return {
            ok: true,
            source: 'local',
            currentVersion,
            latestVersion: parsed.version,
            hasUpdate,
            installerPath: installerPath && fs.existsSync(installerPath) ? installerPath : ''
          };
        }
      }
    } catch (_) {}
  }

  // 2. GitHub Releases API check (Public Release Repo)
  if (githubRepo) {
    const gh = await fetchGithubLatestRelease(githubRepo, portable, shell);
    if (gh.ok && gh.version) {
      return {
        ok: true,
        source: 'github',
        currentVersion,
        latestVersion: gh.version,
        hasUpdate: compareSemver(gh.version, currentVersion) > 0,
        downloadUrl: gh.downloadUrl || '',
        asset: gh.asset || null,
        releaseNotes: gh.releaseNotes || ''
      };
    }
    // 404: repo chưa có bản phát hành nào
    if (gh.status !== 404) return { ok: false, offline: true, source: 'github', currentVersion, latestVersion: currentVersion, hasUpdate: false };
  }

  return {
    ok: true,
    source: 'current',
    currentVersion,
    latestVersion: currentVersion,
    hasUpdate: false
  };
}

module.exports = {
  parseSemver,
  compareSemver,
  parseLatestYml,
  verifyLocalInstaller,
  isGithubHost,
  readPending,
  markAttempt,
  clearPending,
  verifyPending,
  downloadUpdate,
  checkForUpdates
};
