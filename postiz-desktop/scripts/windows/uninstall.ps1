# Uninstalls: the program goes, the person's data stays
$ErrorActionPreference = 'Stop'
$program = "$env:ProgramFiles\Postiz Desktop"
Start-Process "$program\Uninstall Postiz Desktop.exe" '/S' -Wait
foreach ($i in 1..90) {
  if (-not (Test-Path "$program\resources")) { break }
  Start-Sleep 1
}
if (Test-Path "$program\resources") { throw 'program files stayed behind' }
if (-not (Test-Path D:\killed\config.json)) { throw 'the data is gone' }
"uninstalled after ${i}s, data kept"
