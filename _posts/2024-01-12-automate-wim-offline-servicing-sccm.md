---
layout: post
title: "Automate WIM Offline Servicing in SCCM with PowerShell"
date: 2024-01-12
category: SCCM
excerpt_text: "Keep your SCCM boot images and OS images patched automatically with a monthly scheduled task that injects the latest Windows updates using ADR and offline servicing."
slug: automate-wim-offline-servicing-sccm
---

Manually servicing WIM images in SCCM is tedious: download the latest cumulative update, mount the WIM, inject it with DISM, unmount, update the distribution point. Miss a month and you're deploying outdated images, extending the post-deployment Windows Update time, and failing security benchmarks.

This post shows how to automate the full pipeline: an Automatic Deployment Rule (ADR) that keeps the latest updates available, and a monthly scheduled task that injects them into your Windows OS image automatically.

---

## Architecture

```
[ADR — Windows 11 Non-superseded CU]
  → Downloads latest Cumulative + Security updates to SUG
      ↓
[Scheduled Task — 2nd Thursday of month, 02:00]
  → Mounts WIM
  → Injects updates from SUG
  → Schedules image update in SCCM (Offline Servicing)
  → Emails result with log attachment
```

---

## Step 1 — Configure the ADR

The ADR keeps the update packages in SCCM ready for injection. Configure it to:

| Setting | Value |
|---------|-------|
| Product | Windows 11 |
| Update classification | Critical Updates, Security Updates, Updates (General) |
| Superseded | **Not superseded** |
| Required | ≥ 0 (download everything that matches) |
| Package | Dedicated package for WIM servicing updates |
| Deployment | No deployment (this ADR is for servicing only) |

Schedule: **Weekly** — this ensures updates are downloaded promptly after Patch Tuesday.

![Screenshot — Step 1 — Configure the ADR](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-5.png)

![Screenshot — Step 1 — Configure the ADR](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-6.png)

![Screenshot — Step 1 — Configure the ADR](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-7.png)

![Screenshot — Step 1 — Configure the ADR](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-4.png)

![Screenshot — Step 1 — Configure the ADR](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-2.png)

![Screenshot — Step 1 — Configure the ADR](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-3.png)


---

## Step 2 — The Servicing Script

```powershell
<#
.SYNOPSIS
    Monthly WIM offline servicing for SCCM OS images.
    Runs on the 2nd Thursday of each month at 02:00 via Task Scheduler.
    Injects all non-superseded updates from the designated software update group.
#>

# ── Config ────────────────────────────────────────────────────────────────────
$SiteCode       = "PS1"           # Your SCCM site code
$SiteServer     = "cm01.contoso.local"
$ImagePackageId = "PS100042"      # Package ID of your OS image in SCCM
$UpdateGroupName = "WIM Servicing - Windows 11"  # Software Update Group name
$LogPath        = "C:\Logs\WIMServicing"
$EmailFrom      = "sccm@contoso.local"
$EmailTo        = "infra@contoso.local"
$SmtpServer     = "smtp.contoso.local"
# ──────────────────────────────────────────────────────────────────────────────

if (-not (Test-Path $LogPath)) { New-Item -ItemType Directory -Path $LogPath | Out-Null }
$LogFile = "$LogPath\WIMServicing_$(Get-Date -Format 'yyyyMMdd_HHmmss').log"

function Write-Log ($msg) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | $msg"
    Add-Content -Path $LogFile -Value $line
    Write-Host $line
}

Write-Log "Starting WIM offline servicing."

# ── Load ConfigMgr module ─────────────────────────────────────────────────────
try {
    $ModulePath = "$env:SMS_ADMIN_UI_PATH\..\ConfigurationManager.psd1"
    if (-not (Test-Path $ModulePath)) {
        $ModulePath = "C:\Program Files (x86)\Microsoft Endpoint Manager\AdminConsole\bin\ConfigurationManager.psd1"
    }
    Import-Module $ModulePath -ErrorAction Stop
    Write-Log "ConfigMgr module loaded."
} catch {
    Write-Log "ERROR: Could not load ConfigMgr module. $_"
    Exit 1
}

# ── Create PSDrive ────────────────────────────────────────────────────────────
if (-not (Get-PSDrive -Name $SiteCode -ErrorAction SilentlyContinue)) {
    New-PSDrive -Name $SiteCode -PSProvider CMSite -Root $SiteServer | Out-Null
}
Set-Location "$SiteCode`:\"

# ── Get the update group and updates ─────────────────────────────────────────
try {
    $updateGroup = Get-CMSoftwareUpdateGroup -Name $UpdateGroupName -ErrorAction Stop
    $updates     = Get-CMSoftwareUpdate -UpdateGroupId $updateGroup.CI_ID -IsExpired $false -IsSuperseded $false
    Write-Log "Found $($updates.Count) updates in group '$UpdateGroupName'."
} catch {
    Write-Log "ERROR getting updates: $_"
    Set-Location $HOME
    Exit 1
}

# ── Schedule offline servicing for the OS image ───────────────────────────────
try {
    $image = Get-CMOperatingSystemImage -Id $ImagePackageId -ErrorAction Stop
    Write-Log "Target image: $($image.Name) [$ImagePackageId]"

    # Build update ID list
    $updateIds = $updates | Select-Object -ExpandProperty CI_ID

    # Schedule the offline servicing task
    $schedule = New-CMSchedule -Start (Get-Date) -Nonrecurring
    Invoke-CMOperatingSystemImageServicingSchedule `
        -OperatingSystemImageId $ImagePackageId `
        -SoftwareUpdateId $updateIds `
        -Schedule $schedule

    Write-Log "Offline servicing scheduled for $ImagePackageId with $($updateIds.Count) updates."
} catch {
    Write-Log "ERROR scheduling servicing: $_"
    Set-Location $HOME
    Exit 1
}

Set-Location $HOME

# ── Send email ────────────────────────────────────────────────────────────────
$subject = "WIM Servicing - $(Get-Date -Format 'yyyy-MM') — $($updates.Count) updates scheduled"
$body = @"
<html><body style="font-family: Segoe UI, sans-serif;">
<h2>WIM Offline Servicing Report</h2>
<p><strong>Date:</strong> $(Get-Date -Format 'dd/MM/yyyy HH:mm')</p>
<p><strong>Image:</strong> $($image.Name) [$ImagePackageId]</p>
<p><strong>Updates scheduled:</strong> $($updates.Count)</p>
<p>See the attached log for full details.</p>
</body></html>
"@

try {
    Send-MailMessage `
        -From $EmailFrom `
        -To $EmailTo `
        -Subject $subject `
        -Body $body `
        -BodyAsHtml `
        -SmtpServer $SmtpServer `
        -Attachments $LogFile
    Write-Log "Email sent."
} catch {
    Write-Log "Could not send email: $_"
}

Write-Log "Done."
```

---

## Step 3 — Schedule the Task (2nd Thursday of Each Month)

Standard cron expressions can't target "2nd Thursday" directly. Use this PowerShell to register the task with a monthly trigger:

```powershell
$action = New-ScheduledTaskAction `
    -Execute "PowerShell.exe" `
    -Argument "-ExecutionPolicy Bypass -NonInteractive -File C:\Scripts\Invoke-WIMServicing.ps1"

# Monthly trigger on the 2nd Thursday
$trigger = New-ScheduledTaskTrigger `
    -Weekly `
    -WeeksInterval 1 `
    -DaysOfWeek Thursday `
    -At "02:00"

# This creates a weekly Thursday trigger; wrap with a script check for 2nd Thursday:
# In the script, add at the top:
# $today = Get-Date
# $weekOfMonth = [math]::Ceiling($today.Day / 7)
# if ($weekOfMonth -ne 2) { Write-Host "Not 2nd Thursday, exiting."; Exit 0 }

$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Hours 4) `
    -RunOnlyIfNetworkAvailable $true

Register-ScheduledTask `
    -TaskName "SCCM WIM Offline Servicing" `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -User "DOMAIN\svc-sccmadmin" `
    -RunLevel Highest
```

**2nd Thursday check** — add this at the top of the script:
```powershell
$weekOfMonth = [math]::Ceiling((Get-Date).Day / 7)
if ($weekOfMonth -ne 2) {
    Write-Host "Not 2nd Thursday of the month. Exiting."
    Exit 0
}
```

---

## Monitoring

After the script runs, verify in the SCCM console:
- **Software Library** → **Operating System Images** → right-click → **Properties** → **Servicing Schedule**
- Status shows **Scheduled**, then **Completed** once processing finishes
- Check **DistMgr.log** and **PkgXferMgr.log** on the site server for distribution point update progress

---

## Notes

- Offline servicing can take 30–90 minutes depending on the number of updates and the image size
- Always keep a backup copy of your .wim before the first automated run
- Test with a non-production image package first
- The `Invoke-CMOperatingSystemImageServicingSchedule` cmdlet requires SCCM admin console + appropriate rights on the site
- If your image has multiple indices (e.g. Home + Pro), SCCM services all indices in the WIM by default
