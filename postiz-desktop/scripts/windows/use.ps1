# Drives the installed app for a Windows user whose folder has Vietnamese letters
$ErrorActionPreference = 'Stop'
npm install --no-save --no-audit --no-fund playwright-core@1.56.1
$env:LOCALAPPDATA = 'D:\Người Dùng Nguyễn\AppData\Local'
New-Item -ItemType Directory -Force $env:LOCALAPPDATA | Out-Null
node scripts/ui-smoke.mjs default shots "$env:ProgramFiles\Postiz Desktop\Postiz Desktop.exe"
exit $LASTEXITCODE
