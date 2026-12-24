# Start the family app after Windows sign-in (registered by scripts/install-autostart.ps1).
# 1. start Docker Desktop if needed and wait for it
# 2. start the database container
# 3. run the production server on port 3000 (build first if there is no build yet)
# Output goes to data/logs/family.log (data/ is git-ignored).

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$logDir = Join-Path $root "data\logs"
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir "family.log"
function Write-Log($msg) { Add-Content -Path $log -Value ("[{0:yyyy-MM-dd HH:mm:ss}] {1}" -f (Get-Date), $msg) -Encoding utf8 }

# keep the log from growing forever
if ((Test-Path $log) -and (Get-Item $log).Length -gt 5MB) { Move-Item $log "$log.old" -Force }

Write-Log "starting"

$dockerDesktop = Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop\Docker Desktop.exe"
docker info *> $null
if ($LASTEXITCODE -ne 0 -and (Test-Path $dockerDesktop)) {
  Write-Log "launching Docker Desktop"
  Start-Process $dockerDesktop
}
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
  docker info *> $null
  if ($LASTEXITCODE -eq 0) { $ready = $true; break }
  Start-Sleep -Seconds 5
}
if (-not $ready) { Write-Log "Docker did not start within 5 minutes; giving up"; exit 1 }

cmd /c "docker compose up -d >> `"$log`" 2>&1"
Write-Log "database up"

if (-not (Test-Path (Join-Path $root ".next\BUILD_ID"))) {
  Write-Log "no build found; running npm run build"
  cmd /c "npm run build >> `"$log`" 2>&1"
}

Write-Log "starting server on port 3000"
cmd /c "npm run start -- -p 3000 >> `"$log`" 2>&1"
Write-Log "server exited with code $LASTEXITCODE"
