# Register (or update) a Windows scheduled task that runs scripts/start-family.ps1
# at sign-in for the current user. No administrator rights needed.
#   powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1
# To remove it:
#   Unregister-ScheduledTask -TaskName "HeiseiPhotoMap" -Confirm:$false

$script = Join-Path $PSScriptRoot "start-family.ps1"
$user = "$env:USERDOMAIN\$env:USERNAME"

$action = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`"" `
  -WorkingDirectory (Split-Path -Parent $PSScriptRoot)
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName "HeiseiPhotoMap" -Description "Heisei photo map family app (port 3000)" `
  -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Write-Output "Registered scheduled task HeiseiPhotoMap (runs at sign-in)."
