# FrameLab - Script dong goi tu dong ra file .exe tren Windows
$ErrorActionPreference = "Stop"

Write-Host "=== FRAMELAB WINDOWS .EXE BUILDER ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error "Chua cai Node.js. Hay cai Node.js LTS tu https://nodejs.org roi chay lai."
    exit 1
}

Write-Host "[1/4] Kiem tra phien ban Node.js va npm..." -ForegroundColor Yellow
node -v
npm -v

Write-Host "[2/4] Cai dat thu vien Electron, electron-builder va FFmpeg..." -ForegroundColor Yellow
npm ci
if ($LASTEXITCODE -ne 0) { Write-Error "Buoc truoc that bai, dung dong goi."; exit 1 }

Write-Host "[3/4] Chay bo kiem thu tu dong..." -ForegroundColor Yellow
npm test
if ($LASTEXITCODE -ne 0) { Write-Error "Buoc truoc that bai, dung dong goi."; exit 1 }

Write-Host "[4/4] Dong goi FrameLab thanh file .exe (bo cai dat NSIS va ban Portable)..." -ForegroundColor Yellow
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
npx electron-builder --win --x64
if ($LASTEXITCODE -ne 0) {
    # Windows chua bat Developer Mode co the chan buoc gan logo
    Write-Host "Thu lai, bo qua buoc gan logo..." -ForegroundColor Yellow
    npx electron-builder --win --x64 "-c.win.signAndEditExecutable=false"
}
if ($LASTEXITCODE -ne 0) { Write-Error "Dong goi that bai."; exit 1 }

Write-Host ""
Write-Host "HOAN TAT! File .exe da duoc tao trong thu muc: $((Resolve-Path .\dist).Path)" -ForegroundColor Green
Get-ChildItem .\dist\*.exe | ForEach-Object { Write-Host " - $($_.Name) ($([math]::Round($_.Length/1MB, 1)) MB)" -ForegroundColor Cyan }
explorer.exe (Resolve-Path .\dist).Path
