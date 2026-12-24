# Rebuild the family app with the current code and restart it.
#   powershell -ExecutionPolicy Bypass -File scripts\update-family.ps1
# Stopping the scheduled task alone leaves the Node server running,
# so this also stops whatever `next start` serves port 3000 from this folder.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Stop-ScheduledTask -TaskName "HeiseiPhotoMap" -ErrorAction SilentlyContinue
$listen = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
foreach ($procId in @($listen | Select-Object -ExpandProperty OwningProcess -Unique)) {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$procId"
  if ($p -and $p.CommandLine -like "*$root*next*start*") {
    Write-Output "stopping old server (pid $procId)"
    Stop-Process -Id $procId -Force
  } elseif ($p) {
    throw "port 3000 is used by another program (pid $procId): $($p.CommandLine)"
  }
}

# Apply schema changes (schema.sql is safe to run again)
Write-Output "migrating database..."
cmd /c "npm run db:migrate"
if ($LASTEXITCODE -ne 0) { throw "migration failed; the app was not restarted" }

Write-Output "building..."
cmd /c "npm run build"
if ($LASTEXITCODE -ne 0) { throw "build failed; the app was not restarted" }

Start-ScheduledTask -TaskName "HeiseiPhotoMap"
Write-Output "restarted. log: data\logs\family.log"
