# Installs dist\Postiz-Desktop-Setup-*.exe silently
$ErrorActionPreference = 'Stop'
$setup = Get-ChildItem dist\Postiz-Desktop-Setup-*.exe
"{0:N0} MB" -f ($setup.Length / 1MB)
$time = Measure-Command { Start-Process $setup.FullName '/S' -Wait }
"installed in $([int]$time.TotalSeconds)s"
Get-Item "$env:ProgramFiles\Postiz Desktop\Postiz Desktop.exe"
