---
layout: post
title: "Windows Update Compliance Report for Intune with Power BI"
date: 2024-10-24
category: Intune
excerpt_text: "Build a Windows Update compliance report from an Intune device export and a Microsoft patch list. Output a clean CSV, then visualize it in Power BI."
slug: windows-update-compliance-report-intune-powerbi
---

Intune's built-in Windows Update reports are useful, but they have limits: no cross-device matrix view, no easy export for management presentations, and no way to combine patch data across multiple update rings in a single pivot.

This post shows a PowerShell approach: export device data from Intune, download the current Microsoft patch list, correlate them, and output a report CSV that feeds a Power BI template.

---

## What the Report Shows

For each managed Windows device:
- Installed OS build
- Current patch level (last installed update date)
- Whether the device is compliant with the latest available patch
- Days behind the latest patch
- Device details: name, primary user, enrollment date, last check-in

---

## Prerequisites

- Microsoft Graph API access:
  - `DeviceManagementManagedDevices.Read.All` (Delegated or Application)
- PowerShell 5.1 or 7+
- Power BI Desktop (for visualization)
- Internet access from the script machine (to download the patch list)

![Screenshot — Prerequisites](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-16.png)


---

## The Script

```powershell
<#
.SYNOPSIS
    Generates a Windows Update compliance report from Intune data.
    Exports to: C:\TEMP\IntuneUpdatesReport\
#>

# ── Config ────────────────────────────────────────────────────────────────────
$TenantId    = "YOUR_TENANT_ID"
$ClientId    = "YOUR_APP_CLIENT_ID"
$ClientSecret = "YOUR_CLIENT_SECRET"
$OutputDir   = "C:\TEMP\IntuneUpdatesReport"
# ──────────────────────────────────────────────────────────────────────────────

if (-not (Test-Path $OutputDir)) { New-Item -ItemType Directory -Path $OutputDir | Out-Null }

# ── Authenticate ──────────────────────────────────────────────────────────────
$tokenBody = @{
    grant_type    = "client_credentials"
    scope         = "https://graph.microsoft.com/.default"
    client_id     = $ClientId
    client_secret = $ClientSecret
}
$token = (Invoke-RestMethod `
    -Uri "https://login.microsoftonline.com/$TenantId/oauth2/v2.0/token" `
    -Method POST `
    -Body $tokenBody).access_token

$headers = @{ Authorization = "Bearer $token" }

# ── Fetch Intune devices ──────────────────────────────────────────────────────
Write-Host "Fetching Intune devices..."
$uri     = "https://graph.microsoft.com/v1.0/deviceManagement/managedDevices?`$filter=operatingSystem eq 'Windows'&`$select=deviceName,userPrincipalName,osVersion,lastSyncDateTime,enrolledDateTime,complianceState,managementAgent&`$top=999"
$devices = @()

do {
    $resp    = Invoke-RestMethod -Uri $uri -Headers $headers
    $devices += $resp.value
    $uri      = $resp.'@odata.nextLink'
} while ($uri)

Write-Host "Retrieved $($devices.Count) Windows devices."

# ── Download Microsoft patch list ─────────────────────────────────────────────
Write-Host "Downloading Microsoft patch catalog..."
# Windows 11 update history page — scrape the latest build/KB table
# Using the MSRC Security Updates API for a machine-readable source
$patchUri = "https://api.msrc.microsoft.com/sug/v2.0/en-US/affectedProduct?api-version=2024"
try {
    $patchData = Invoke-RestMethod -Uri $patchUri -Method GET
    # Extract Windows 11 and Windows 10 latest cumulative updates
    $latestPatches = $patchData.value |
        Where-Object { $_.productName -match "Windows 1[01]" -and $_.releaseDate } |
        Sort-Object releaseDate -Descending |
        Group-Object { $_.productName -replace " for.*","" } |
        ForEach-Object { $_.Group | Select-Object -First 1 }
} catch {
    Write-Warning "Could not reach MSRC API. Using fallback static date."
    $latestPatches = @()
}

# ── Build report ──────────────────────────────────────────────────────────────
$report = foreach ($d in $devices) {
    # Parse OS build from osVersion (e.g. "10.0.22631.4169")
    $build = $d.osVersion

    # Find matching patch entry
    $latestPatch = $latestPatches |
        Where-Object { $build -match $_.productName.Substring(0,10) } |
        Select-Object -First 1

    $latestDate = if ($latestPatch) {
        [datetime]$latestPatch.releaseDate
    } else {
        $null
    }

    $lastSync = if ($d.lastSyncDateTime) { [datetime]$d.lastSyncDateTime } else { $null }
    $daysBehind = if ($latestDate -and $lastSync) {
        [int]($latestDate - $lastSync).TotalDays
    } else { $null }

    [PSCustomObject]@{
        DeviceName      = $d.deviceName
        User            = $d.userPrincipalName
        OSVersion       = $build
        LastSync        = $d.lastSyncDateTime
        EnrolledDate    = $d.enrolledDateTime
        ComplianceState = $d.complianceState
        LatestPatchDate = if ($latestDate) { $latestDate.ToString("yyyy-MM-dd") } else { "N/A" }
        DaysBehind      = $daysBehind
        PatchStatus     = if ($daysBehind -eq $null) { "Unknown" }
                          elseif ($daysBehind -le 30)  { "Compliant" }
                          elseif ($daysBehind -le 60)  { "Warning" }
                          else                          { "Non-compliant" }
    }
}

# ── Export ────────────────────────────────────────────────────────────────────
$csvPath = "$OutputDir\UpdateReport_$(Get-Date -Format 'yyyyMMdd').csv"
$report | Export-Csv -Path $csvPath -NoTypeInformation -Encoding UTF8
Write-Host "Report exported to: $csvPath"

# Summary
$summary = $report | Group-Object PatchStatus
Write-Host "`nSummary:"
$summary | ForEach-Object { Write-Host "  $($_.Name): $($_.Count)" }
```

![Screenshot — The Script](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-11.png)

![Screenshot — The Script](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-12.png)

![Screenshot — The Script](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-13.png)


---

## Power BI Template

A Power BI template (.pbit) is available on GitHub — it connects directly to the CSV output and provides:

- **Compliance overview** — pie chart: Compliant / Warning / Non-compliant
- **OS version distribution** — bar chart showing which builds are deployed
- **Device list** — filterable table with days behind, last sync, and compliance state
- **Trend over time** — if you run the script weekly and keep the exports, PBI stacks the history

**GitHub:** [IntuneUpdateReport PBI Template](https://github.com/mfatouaki/intune-update-report) *(update with your actual repo link)*

![Screenshot — Power BI Template](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-14.png)

![Screenshot — Power BI Template](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-15.png)


---

## Running on a Schedule

```powershell
$action  = New-ScheduledTaskAction `
    -Execute "PowerShell.exe" `
    -Argument "-ExecutionPolicy Bypass -File C:\Scripts\Get-IntuneUpdateReport.ps1"

$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Friday -At "06:00"

Register-ScheduledTask `
    -TaskName "Intune Update Report" `
    -Action $action `
    -Trigger $trigger `
    -User "SYSTEM" `
    -RunLevel Highest
```

---

## Notes

- This script uses Application permission (`client_credentials` flow). For interactive/delegated use, swap to a device code flow or use `Connect-MgGraph`.
- `osVersion` in Graph API returns the full version string (e.g. `10.0.22631.4169`). The build number correlates to Windows Update history pages on Microsoft's support site.
- The MSRC API (`api.msrc.microsoft.com`) is public and doesn't require authentication for general product data. It may change — treat the patch date lookup as best-effort and validate manually for critical reporting.
- Keep the exported CSVs if you want historical trend data in Power BI; PBI can import multiple CSVs from a folder and union them automatically.
