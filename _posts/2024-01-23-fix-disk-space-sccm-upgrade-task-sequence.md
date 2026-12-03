---
layout: post
title: "Fix Disk Space Issues During SCCM OS Upgrade Task Sequence"
date: 2024-01-23
category: SCCM
excerpt_text: "Handle insufficient disk space failures in SCCM OS upgrade task sequences using the _TS_CRDISK variable and a PowerShell cleanup script."
slug: fix-disk-space-sccm-upgrade-task-sequence
---

One of the most common failure points in SCCM Windows OS upgrade task sequences is the disk space check. The in-place upgrade setup requires a minimum amount of free space — when devices are below the threshold, the TS fails before setup even starts, often with a generic error that's hard to diagnose from the console.

This post explains how to use the `_TS_CRDISK` variable to detect disk check failures and wire in an automatic cleanup step.

---

## The _TS_CRDISK Variable

SCCM sets the `_TS_CRDISK` variable during the **Check Readiness** step. It reflects the result of the disk space check:

| Value | Meaning |
|-------|---------|
| `0` | Disk check **failed** — not enough free space |
| `1` | Disk check **passed** — enough free space |

> The variable name matches the check name in the **Check Readiness** step properties. If you rename the check step, the variable name changes accordingly — keep it default.

---

## Task Sequence Logic

The idea is:
1. Run **Check Readiness** (minimum free disk: 64,000 MB is a safe threshold for W11 in-place upgrade)
2. If `_TS_CRDISK` equals `0` → run a cleanup step
3. After cleanup, check disk again — if still not enough, fail gracefully with a clear error
4. If `_TS_CRDISK` equals `1` → continue to upgrade

```
[Check Readiness] min disk: 64000 MB
  ↓
[Run PowerShell Script: Cleanup-DiskSpace.ps1]
  Condition: _TS_CRDISK = 0
  ↓
[Check Readiness] (second check after cleanup)
  ↓
[Set Task Sequence Variable: OSDError = "Disk space insufficient after cleanup"]
  Condition: _TS_CRDISK = 0
  ↓
[Run Command Line: Exit 1]
  Condition: _TS_CRDISK = 0
  ↓
[Upgrade Operating System]  ← only reached if _TS_CRDISK = 1
```

![Screenshot — Task Sequence Logic](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h21_14.png)

![Screenshot — Task Sequence Logic](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h21_57.png)

![Screenshot — Task Sequence Logic](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h22_28.png)

![Screenshot — Task Sequence Logic](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h22_56.png)


---

## The Cleanup Script

This script targets the most common sources of wasted space on enterprise machines. All actions are logged to the registry for auditability.

```powershell
<#
.SYNOPSIS
    Disk space cleanup script for SCCM OS Upgrade task sequence.
    Targets: SCCM cache, Windows Update, Temp files, Recycle Bin, Component Store.
    Logs actions to HKLM:\SOFTWARE\YourOrg\TSCleanup.
#>

$LogRegPath = "HKLM:\SOFTWARE\YourOrg\TSCleanup"
if (-not (Test-Path $LogRegPath)) { New-Item -Path $LogRegPath -Force | Out-Null }

function Log-Action ($key, $value) {
    Set-ItemProperty -Path $LogRegPath -Name $key -Value $value -Type String -Force
}

$startFree = (Get-PSDrive C).Free / 1GB
Log-Action "StartFreeDiskGB" ([math]::Round($startFree, 2))
Write-Output "Free disk at start: $([math]::Round($startFree, 2)) GB"

# ── 1. SCCM Cache ─────────────────────────────────────────────────────────────
try {
    $ccmCache = New-Object -ComObject UIResource.UIResourceMgr
    $cacheInfo = $ccmCache.GetCacheInfo()
    $cacheInfo.GetCacheElements() | ForEach-Object { $cacheInfo.DeleteCacheElement($_.CacheElementId) }
    Write-Output "SCCM cache cleared."
    Log-Action "SCCMCache" "Cleared"
} catch {
    Write-Output "SCCM cache: $_ (skipped)"
    Log-Action "SCCMCache" "Failed: $_"
}

# ── 2. Windows Update / SoftwareDistribution ──────────────────────────────────
try {
    Stop-Service -Name wuauserv -Force -ErrorAction SilentlyContinue
    Stop-Service -Name bits -Force -ErrorAction SilentlyContinue
    $sdPath = "$env:SystemRoot\SoftwareDistribution\Download"
    if (Test-Path $sdPath) {
        Remove-Item "$sdPath\*" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Output "SoftwareDistribution\Download cleared."
        Log-Action "SoftwareDistribution" "Cleared"
    }
    Start-Service -Name wuauserv -ErrorAction SilentlyContinue
    Start-Service -Name bits -ErrorAction SilentlyContinue
} catch {
    Log-Action "SoftwareDistribution" "Failed: $_"
}

# ── 3. Temp files ─────────────────────────────────────────────────────────────
$tempPaths = @(
    $env:TEMP,
    "$env:SystemRoot\Temp",
    "C:\Windows\Prefetch"
)
foreach ($path in $tempPaths) {
    if (Test-Path $path) {
        Remove-Item "$path\*" -Recurse -Force -ErrorAction SilentlyContinue
    }
}
Write-Output "Temp files cleared."
Log-Action "TempFiles" "Cleared"

# ── 4. Recycle Bin ────────────────────────────────────────────────────────────
try {
    Clear-RecycleBin -Force -ErrorAction SilentlyContinue
    Log-Action "RecycleBin" "Cleared"
} catch {}

# ── 5. DISM Component Store cleanup ──────────────────────────────────────────
Write-Output "Running DISM component cleanup (this may take several minutes)..."
$dismResult = & dism.exe /Online /Cleanup-Image /StartComponentCleanup /ResetBase 2>&1
Log-Action "DISM" ($dismResult[-1])
Write-Output "DISM cleanup complete."

# ── 6. Disk Cleanup (silent) ─────────────────────────────────────────────────
try {
    # Set all Disk Cleanup categories via registry then run cleanmgr silently
    $sageset = 64
    $regBase = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\VolumeCaches"
    $categories = Get-ChildItem $regBase
    foreach ($cat in $categories) {
        New-ItemProperty -Path $cat.PSPath -Name "StateFlags$sageset" -Value 2 -PropertyType DWord -Force | Out-Null
    }
    & cleanmgr.exe /sagerun:$sageset | Wait-Process -Timeout 300 -ErrorAction SilentlyContinue
    Log-Action "Cleanmgr" "Completed"
} catch {
    Log-Action "Cleanmgr" "Failed: $_"
}

# ── Log final free space ──────────────────────────────────────────────────────
$endFree = (Get-PSDrive C).Free / 1GB
$freed   = [math]::Round($endFree - $startFree, 2)
Log-Action "EndFreeDiskGB"  ([math]::Round($endFree, 2))
Log-Action "FreedGB"        $freed
Write-Output "Free disk after cleanup: $([math]::Round($endFree, 2)) GB (freed $freed GB)"
```

---

## Adding the Cleanup Step to the Task Sequence

In the SCCM console, after the **Check Readiness** step:

1. **Add** → **Run PowerShell Script**
   - Name: `Cleanup - Free Disk Space`
   - Script: paste the script above (or reference a package)
   - Execution policy: Bypass

2. **Add a condition** to this step:
   - Task Sequence Variable: `_TS_CRDISK` equals `0`

3. After the cleanup step, add another **Check Readiness** with the same threshold
4. After the second check, add steps to handle failure:
   - **Set Task Sequence Variable** `OSDError` = `"Insufficient disk space after cleanup"` (condition: `_TS_CRDISK = 0`)
   - **Run Command Line** `cmd.exe /c exit 1` (condition: `_TS_CRDISK = 0`)

---

## Recommended Threshold

The minimum disk space for a Windows 11 in-place upgrade from Windows 10 is **8–16 GB** in Microsoft's official documentation, but in practice you should reserve more. With language packs, drivers, and the Windows.old folder:

- **Recommended minimum to start upgrade:** 40–64 GB free
- **Threshold in Check Readiness:** `64000 MB` (safe value for most environments)

Adjust based on your OS image size and language pack count.

---

## Monitoring and Reporting

The script logs all actions to `HKLM:\SOFTWARE\YourOrg\TSCleanup`. You can query this key via SCCM hardware inventory (CI/Configuration Item) or a compliance script to track:
- Which devices triggered the cleanup
- How much space was freed
- Whether the upgrade proceeded after cleanup
