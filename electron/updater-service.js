const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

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

function fetchGithubLatestRelease(repoSlug) {
  return new Promise((resolve) => {
    if (!repoSlug || !/^[^/\s]+\/[^/\s]+$/.test(repoSlug)) {
      return resolve({ ok: false, reason: 'no-repo' });
    }
    const req = https.get({
      hostname: 'api.github.com',
      path: `/repos/${repoSlug}/releases/latest`,
      timeout: 8000,
      headers: {
        'User-Agent': 'CapCap-Studio-Updater',
        Accept: 'application/vnd.github+json'
      }
    }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c.toString(); });
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve({ ok: false, status: res.statusCode });
        try {
          const json = JSON.parse(body);
          const tag = String(json.tag_name || '').replace(/^v/i, '');
          const exeAsset = (json.assets || []).find((a) => /\.exe$/i.test(a.name || ''));
          resolve({
            ok: true,
            version: tag,
            downloadUrl: (exeAsset && exeAsset.browser_download_url) || json.html_url || '',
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

async function checkForUpdates({ currentVersion = '1.7.1', localUpdatesDir = '', githubRepo = '' } = {}) {
  // 1. Local update folder check (D:\CapCap\_updates\latest.yml)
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
    const gh = await fetchGithubLatestRelease(githubRepo);
    if (gh.ok && gh.version) {
      return {
        ok: true,
        source: 'github',
        currentVersion,
        latestVersion: gh.version,
        hasUpdate: compareSemver(gh.version, currentVersion) > 0,
        downloadUrl: gh.downloadUrl || '',
        releaseNotes: gh.releaseNotes || ''
      };
    }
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
  checkForUpdates
};
