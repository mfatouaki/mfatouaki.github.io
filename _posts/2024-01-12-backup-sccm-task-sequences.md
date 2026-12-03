---
layout: post
title: "Automate Task Sequence Backups in SCCM with PowerShell"
date: 2024-01-12
category: SCCM
excerpt_text: "Automatically export all SCCM task sequences modified in the last 7 days to timestamped ZIP archives, with retry logic and email notification."
slug: backup-sccm-task-sequences
---

Task sequences in SCCM represent hours of work: OSD flows, upgrade sequences, cleanup scripts. The SCCM database keeps history, but exporting to files gives you versioned, portable backups you can restore, diff, or promote across environments without needing a full DB restore.

This script exports every task sequence modified in the last 7 days to individual `.zip` archives, with a timestamped folder structure and email notification on completion.

---

## What the Script Does

- Connects to SCCM via the ConfigurationManager module and a PSDrive
- Queries all task sequences modified in the last N days (default: 7)
- Sanitizes TS names to safe filenames (removes special characters)
- Exports each TS to a `.zip` file (without content, to keep the export fast)
- Logs each export with retry logic (up to 3 attempts per TS)
- Sends a summary email with the log attached

---

## The Script

```powershell
<#
.SYNOPSIS
    Export SCCM Task Sequences modified in the last N days to timestamped ZIP archives.
    Designed to run as a scheduled task (e.g., nightly or weekly).

.PARAMETER DaysBack
    Export task sequences modified within this many days. Default: 7

.PARAMETER WithContent
    Include referenced packages in the export. Default: $false (metadata only).
    Set to $true for full portable exports — significantly increases export time and size.
#>

param(
    [int]$DaysBack = 7,
    [bool]$WithContent = $false
)

# ── Config ────────────────────────────────────────────────────────────────────
$SiteCode    = "PS1"
$SiteServer  = "cm01.contoso.local"
$BackupRoot  = "D:\SCCMBackups\TaskSequences"
$LogRoot     = "D:\SCCMBackups\Logs"
$EmailFrom   = "sccm@contoso.local"
$EmailTo     = "infra@contoso.local"
$SmtpServer  = "smtp.contoso.local"
$MaxRetries  = 3
# ──────────────────────────────────────────────────────────────────────────────

$Timestamp   = Get-Date -Format "yyyyMMdd_HHmmss"
$ExportDir   = "$BackupRoot\$Timestamp"
$LogFile     = "$LogRoot\TSBackup_$Timestamp.log"

foreach ($dir in @($ExportDir, $LogRoot)) {
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
}

function Write-Log ($msg, $level = "INFO") {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [$level] $msg"
    Add-Content -Path $LogFile -Value $line
    Write-Host $line
}

function Sanitize-Filename ($name) {
    # Remove characters not safe for filenames, collapse spaces
    $safe = $name -replace '[\\/:*?"<>|]', '_'
    $safe = $safe -replace '\s+', ' '
    $safe.Trim()
}

Write-Log "Starting SCCM Task Sequence backup. DaysBack=$DaysBack WithContent=$WithContent"

# ── Load ConfigMgr module ─────────────────────────────────────────────────────
try {
    $ModulePath = "$env:SMS_ADMIN_UI_PATH\..\ConfigurationManager.psd1"
    if (-not (Test-Path $ModulePath)) {
        $ModulePath = "C:\Program Files (x86)\Microsoft Endpoint Manager\AdminConsole\bin\ConfigurationManager.psd1"
    }
    Import-Module $ModulePath -ErrorAction Stop
    Write-Log "ConfigMgr module loaded."
} catch {
    Write-Log "Failed to load ConfigMgr module: $_" "ERROR"
    Exit 1
}

# ── Create PSDrive ────────────────────────────────────────────────────────────
if (-not (Get-PSDrive -Name $SiteCode -ErrorAction SilentlyContinue)) {
    New-PSDrive -Name $SiteCode -PSProvider CMSite -Root $SiteServer | Out-Null
}
Set-Location "$SiteCode`:\"

# ── Query task sequences modified in the last N days ──────────────────────────
$threshold = (Get-Date).AddDays(-$DaysBack)

try {
    $taskSequences = Get-CMTaskSequence | Where-Object {
        $_.DateLastModified -ge $threshold
    }
    Write-Log "Found $($taskSequences.Count) task sequence(s) modified since $($threshold.ToString('yyyy-MM-dd'))."
} catch {
    Write-Log "Failed to query task sequences: $_" "ERROR"
    Set-Location $HOME
    Exit 1
}

if ($taskSequences.Count -eq 0) {
    Write-Log "No task sequences modified in the last $DaysBack days. Nothing to export."
    Set-Location $HOME
    Exit 0
}

# ── Export each TS ────────────────────────────────────────────────────────────
$results = @()

foreach ($ts in $taskSequences) {
    $safeName   = Sanitize-Filename $ts.Name
    $zipPath    = "$ExportDir\$safeName.zip"
    $success    = $false
    $attempt    = 0
    $lastError  = ""

    Write-Log "Exporting: '$($ts.Name)' → $zipPath"

    while (-not $success -and $attempt -lt $MaxRetries) {
        $attempt++
        try {
            Export-CMTaskSequence `
                -TaskSequencePackageId $ts.PackageID `
                -ExportFilePath $zipPath `
                -WithDependence $WithContent `
                -Force

            if (Test-Path $zipPath) {
                $sizeMB = [math]::Round((Get-Item $zipPath).Length / 1MB, 2)
                Write-Log "  OK — attempt $attempt — $sizeMB MB"
                $success = $true
            } else {
                throw "ZIP file not created."
            }
        } catch {
            $lastError = $_
            Write-Log "  Attempt $attempt failed: $lastError" "WARN"
            Start-Sleep -Seconds 5
        }
    }

    $results += [PSCustomObject]@{
        Name      = $ts.Name
        PackageID = $ts.PackageID
        Modified  = $ts.DateLastModified
        Status    = if ($success) { "OK" } else { "FAILED" }
        File      = if ($success) { $zipPath } else { "" }
        Error     = if (-not $success) { $lastError } else { "" }
    }

    if (-not $success) {
        Write-Log "  FAILED after $MaxRetries attempts: $($ts.Name)" "ERROR"
    }
}

Set-Location $HOME

# ── Summary ───────────────────────────────────────────────────────────────────
$ok     = ($results | Where-Object { $_.Status -eq "OK" }).Count
$failed = ($results | Where-Object { $_.Status -eq "FAILED" }).Count

Write-Log "Export complete. Success: $ok | Failed: $failed"

# ── Build HTML email body ─────────────────────────────────────────────────────
$rows = $results | ForEach-Object {
    $color = if ($_.Status -eq "OK") { "#d4edda" } else { "#f8d7da" }
    "<tr style='background:$color'>
      <td style='padding:6px 10px'>$($_.Name)</td>
      <td style='padding:6px 10px'>$($_.PackageID)</td>
      <td style='padding:6px 10px'>$($_.Modified.ToString('yyyy-MM-dd HH:mm'))</td>
      <td style='padding:6px 10px;font-weight:bold'>$($_.Status)</td>
    </tr>"
}

$body = @"
<html><body style="font-family: Segoe UI, sans-serif; font-size: 14px;">
<h2>SCCM Task Sequence Backup — $Timestamp</h2>
<p>DaysBack: <strong>$DaysBack</strong> &nbsp;|&nbsp;
   WithContent: <strong>$WithContent</strong> &nbsp;|&nbsp;
   Export folder: <code>$ExportDir</code></p>
<table border="1" cellspacing="0" style="border-collapse:collapse; width:100%">
  <thead><tr style="background:#0f6cbd;color:#fff">
    <th style="padding:8px 10px">Task Sequence</th>
    <th style="padding:8px 10px">Package ID</th>
    <th style="padding:8px 10px">Last Modified</th>
    <th style="padding:8px 10px">Status</th>
  </tr></thead>
  <tbody>$($rows -join '')</tbody>
</table>
<p style="margin-top:16px">Total: $($results.Count) &nbsp;|&nbsp; ✅ $ok succeeded &nbsp;|&nbsp; ❌ $failed failed</p>
</body></html>
"@

$subject = "SCCM TS Backup $($Timestamp.Substring(0,8)) — $ok/$($results.Count) OK"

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
    Write-Log "Could not send email: $_" "WARN"
}

Exit ($failed -gt 0 ? 1 : 0)
```

---

## Schedule It

```powershell
$action = New-ScheduledTaskAction `
    -Execute "PowerShell.exe" `
    -Argument "-ExecutionPolicy Bypass -NonInteractive -File C:\Scripts\Backup-SCCMTaskSequences.ps1 -DaysBack 7 -WithContent `$false"

# Every Sunday at 03:00
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At "03:00"

$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Hours 2) `
    -RunOnlyIfNetworkAvailable $true

Register-ScheduledTask `
    -TaskName "SCCM Task Sequence Weekly Backup" `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -User "DOMAIN\svc-sccmadmin" `
    -RunLevel Highest
```

---

## `-WithContent $false` vs `$true`

| Setting | What's exported | Use case |
|---------|----------------|----------|
| `$false` (default) | TS steps, variables, conditions — no packages | Fast daily/weekly backup, version control, cross-site import |
| `$true` | TS + all referenced packages (boot image, drivers, apps…) | Full portable archive for DR or migrating to a new site |

The default `$false` keeps exports small and fast. If you need to restore a TS on a new site with no existing packages, run a one-off with `-WithContent $true`.

---

## Output Structure

```
D:\SCCMBackups\TaskSequences\
└── 20240112_030015\
    ├── Windows 11 23H2 OSD.zip
    ├── BIOS Update Dell Latitude.zip
    ├── Disk Cleanup Pre-Upgrade.zip
    └── ...
D:\SCCMBackups\Logs\
└── TSBackup_20240112_030015.log
```

---

## Notes

- The script requires the SCCM admin console installed on the machine where it runs, plus a service account with **Read** + **Export** rights on task sequences
- `Export-CMTaskSequence` creates a `.zip` that can be re-imported via **Import Task Sequence** in the SCCM console
- If your TS names contain special characters (slashes, colons), `Sanitize-Filename` replaces them with underscores — the original name is preserved in the log and email
- Keep the `$BackupRoot` on a network share that's part of your regular file-server backup rotation
