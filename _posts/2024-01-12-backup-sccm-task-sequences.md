---
thumb: "/assets/img/thumbs/backup-sccm.svg"
layout: post
title: "How to Back Up SCCM Task Sequences (with Dependencies)"
date: 2024-01-12
category: SCCM
excerpt_text: "Export all task sequences, or only those changed in the last 7 days, to zip files you can restore one by one."
slug: backup-sccm-task-sequences
---

The ConfigMgr site backup maintenance task saves the database, but it does not give you an easy way to restore a single task sequence. We needed a solution for this.

The script below exports task sequences (all of them, or only those modified in the last 7 days) with their dependencies. You can then restore a change without rebuilding the task sequence. Content files are not included (`-WithContent $False`). Set it to `$True` if you need them.

Here is the script:

```powershell
<#
.SYNOPSIS
Backup ConfigMgr Task Sequences (All or Modified in Last 7 Days)

.DESCRIPTION
Exports SCCM task sequences into timestamped .zip files.
Supports two modes:
- Export ALL task sequences
- Export only those modified in the last 7 days

Safe UNC operations:
    - All filesystem actions (New-Item, Test-Path, Add-Content) are executed
      from a real filesystem provider (C:\), NOT from SCCM PSDrive.

Reliable logging:
    - Logging is performed with retry logic to avoid network-file locking issues.

SCCM Provider Connection:
    - Uses the official recommended PSDrive creation method.
#>

param (
    [string]$SiteCode = "", # SCCM site code
    [string]$ProviderMachineName = "", # SMS Provider machine name
    [string]$BackupDirectory = "",
    [bool]$ExportAllTaskSequences
)

# ==============================================================
# 1. Ensure backup directory exists (force filesystem context)
# ==============================================================

Push-Location -Path C:\ | Out-Null

if (!(Test-Path $BackupDirectory)) {
    New-Item -Path $BackupDirectory -ItemType Directory -Force | Out-Null
}

Pop-Location | Out-Null

# ==============================================================
# 2. Logging Function (UNC-safe, with retry)
# ==============================================================

function Write-Log {
    param ([string]$Message)

    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logFile = Join-Path $BackupDirectory "BackupLog.txt"
    $logLine = "${timestamp}: $Message"

    Push-Location -Path C:\ | Out-Null

    for ($i = 1; $i -le 5; $i++) {
        try {
            Add-Content -Path $logFile -Value $logLine -ErrorAction Stop
            break
        }
        catch {
            Start-Sleep -Milliseconds 200
            if ($i -eq 5) {
                Write-Host "Failed writing to log: $_"
            }
        }
    }

    Pop-Location | Out-Null
}

Write-Log "Starting Task Sequence Backup Script."

# ==============================================================
# 3. SCCM Connection (Microsoft-recommended method)
# ==============================================================

$initParams = @{}

# Import module
if (-not (Get-Module ConfigurationManager)) {
    Import-Module "$($ENV:SMS_ADMIN_UI_PATH)\..\ConfigurationManager.psd1" @initParams
}

# Create PSDrive if missing
if (-not (Get-PSDrive -Name $SiteCode -PSProvider CMSite -ErrorAction SilentlyContinue)) {
    New-PSDrive -Name $SiteCode -PSProvider CMSite -Root $ProviderMachineName @initParams | Out-Null
}

# Set current location to the SCCM site drive
Set-Location "$($SiteCode):\" @initParams

Write-Log "Connected to SCCM site drive: $SiteCode on provider: $ProviderMachineName"

# ==============================================================
# 4. Determine which task sequences to back up
# ==============================================================

$today = Get-Date -Format "yyyyMMdd"

if ($ExportAllTaskSequences) {

    Write-Log "Exporting ALL task sequences."
    $ts = Get-CMTaskSequence -Fast
    $backupPath = Join-Path $BackupDirectory "AllTS_Backup_$today"

}
else {

    Write-Log "Exporting task sequences modified in last 7 days."
    $minDate = (Get-Date).AddDays(-7)
    $ts = Get-CMTaskSequence -Fast | Where-Object { $_.SourceDate -gt $minDate }
    $backupPath = Join-Path $BackupDirectory "LastUpdatedTS_Backup_$today"

}

# ==============================================================
# 5. Create backup directory (force filesystem provider)
# ==============================================================

Push-Location -Path C:\ | Out-Null

if (!(Test-Path $backupPath)) {
    New-Item -Path $backupPath -ItemType Directory -Force | Out-Null
}

Pop-Location | Out-Null

Write-Log "Backup directory ready: $backupPath"

# ==============================================================
# 6. Function to sanitize filenames
# ==============================================================

function Sanitize-Name {
    param ([string]$Name)
    return ($Name -replace '[\\/:*?"<>|]', '_')
}

# ==============================================================
# 7. Export each task sequence
# ==============================================================

foreach ($t in $ts) {

    $safeName = Sanitize-Name $t.Name
    $exportZip = Join-Path $backupPath "$safeName.zip" # UNC ONLY

    try {
        Export-CMTaskSequence `
            -TaskSequencePackageId $t.PackageID `
            -ExportFilePath $exportZip `
            -WithContent $False `
            -WithDependence $True `
            -ErrorAction Stop

        Write-Log "Successfully exported: $($t.Name) -> $exportZip"
    }
    catch {
        Write-Log "ERROR exporting '$($t.Name)': $($_.Exception.Message)"
    }
}

Write-Log "Task Sequence Backup Completed."
```
