# Ends the app the hard way, twice: its servers have to end as well, and the
# next start has to work with what was left
$ErrorActionPreference = 'Stop'
$program = "$env:ProgramFiles\Postiz Desktop"
$env:POSTIZ_DESKTOP_DATA = 'D:\killed'

function Running {
  Get-Process | Where-Object { $_.Path -like "$program\*" }
}

function WaitUp {
  foreach ($i in 1..120) {
    try {
      if ((Invoke-WebRequest http://localhost:4007/auth -UseBasicParsing).StatusCode -eq 200) { return $true }
    } catch {}
    Start-Sleep 1
  }
  return $false
}

foreach ($round in 1, 2) {
  Start-Process "$program\Postiz Desktop.exe"
  if (-not (WaitUp)) {
    Get-Content D:\killed\logs\*.log -Tail 20
    throw "round ${round}: did not start"
  }
  $processes = @(Running)
  $memory = ($processes | Measure-Object WorkingSet64 -Sum).Sum / 1MB
  "round ${round}: up, $($processes.Count) processes, $([int]$memory) MB"

  $open = Get-NetTCPConnection -State Listen |
    Where-Object { $_.OwningProcess -in $processes.Id -and $_.LocalAddress -notin '127.0.0.1', '::1' }
  if ($open) {
    $open | Format-Table LocalAddress, LocalPort, OwningProcess
    throw 'reachable from the network'
  }

  taskkill /F /IM "Postiz Desktop.exe" | Out-Null
  foreach ($i in 1..40) {
    if (-not (Running)) { break }
    Start-Sleep 1
  }
  if (Running) {
    Running | Format-Table Id, Path
    throw 'processes stayed behind'
  }
  "round ${round}: all ended after ${i}s"
}
exit 0
