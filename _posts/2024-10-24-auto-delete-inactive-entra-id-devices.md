---
layout: post
title: "Auto-Delete Inactive Entra ID Devices with PowerShell"
date: 2024-10-24
category: Entra ID
excerpt_text: "Automate the cleanup of stale Entra ID devices using an Azure App Registration and a weekly scheduled PowerShell task. Keep your directory clean without manual work."
slug: auto-delete-inactive-entra-id-devices-powershell
---

Stale devices in Entra ID accumulate quickly — re-enrolled machines, replaced hardware, decommissioned PCs, test VMs. They inflate your license counts, clutter compliance reports, and make Conditional Access policies harder to reason about.

This post shows how to automate the cleanup: a PowerShell script that connects to Microsoft Graph via an App Registration, finds devices with no activity for 60+ days, and deletes them — with an HTML email report and a test mode so you can audit before you act.

---

## Why Automate?

The manual approach (Entra portal → Devices → filter by last activity → select → delete) doesn't scale. With hundreds of devices to review, you'll either spend hours on it every month, or you won't do it at all.

The automated approach:
- Runs weekly via Windows Task Scheduler
- Uses a service identity (App Registration) with no interactive login
- Emails an HTML report of what was deleted (or what would be deleted in test mode)
- Stores credentials securely using `Export-Clixml`

---

## Prerequisites

- Azure App Registration with the following API permission:
  - `Device.ReadWrite.All` (Application permission, not Delegated)
- A Windows server or machine that will run the scheduled task
- PowerShell 5.1 or 7+

---

## Step 1 — Create the App Registration

1. Go to **Entra ID** → **App registrations** → **New registration**
2. Name it (e.g. `SVC-EntraCleanup`) and click Register
3. Under **API permissions** → **Add a permission** → **Microsoft Graph** → **Application permissions** → search `Device.ReadWrite.All` → Add
4. Click **Grant admin consent**
5. Under **Certificates & secrets** → **New client secret** → copy the value immediately

Note your:
- **Tenant ID**
- **Application (client) ID**
- **Client secret**

![Screenshot — Step 1 — Create the App Registration](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-7.png)


---

## Step 2 — Store Credentials Securely

Run this once, interactively, on the machine that will run the scheduled task:

```powershell
# Store the client secret encrypted for the service account that will run the task
# Run AS the account that will run the scheduled task

$cred = New-Object System.Management.Automation.PSCredential(
    "not-used",  # username field isn't used but required
    (ConvertTo-SecureString "YOUR_CLIENT_SECRET" -AsPlainText -Force)
)
$cred | Export-Clixml "C:\Scripts\EntraCleanup\cred.xml"
```

The XML file is encrypted using the Windows Data Protection API (DPAPI) and can only be decrypted by the same user account on the same machine. Never store the secret in plain text in the script.

---

## Step 3 — The Cleanup Script

```powershell
<#
.SYNOPSIS
    Delete Entra ID devices inactive for more than 60 days.
    Sends an HTML report by email.
    Set $TestMode = $true to run without deleting (audit mode).
#>

param (
    [bool]$TestMode = $false   # Change to $true to audit without deleting
)

# ── Config ────────────────────────────────────────────────────────────────────
$TenantId       = "YOUR_TENANT_ID"
$ClientId       = "YOUR_APP_CLIENT_ID"
$CredPath       = "C:\Scripts\EntraCleanup\cred.xml"
$InactiveDays   = 60
$LogPath        = "C:\Scripts\EntraCleanup\Logs"
$EmailFrom      = "cleanup@yourdomain.com"
$EmailTo        = "admin@yourdomain.com"
$SmtpServer     = "smtp.yourdomain.com"
# ──────────────────────────────────────────────────────────────────────────────

# Logging
if (-not (Test-Path $LogPath)) { New-Item -ItemType Directory -Path $LogPath | Out-Null }
$LogFile = "$LogPath\EntraCleanup_$(Get-Date -Format 'yyyyMMdd_HHmmss').log"
function Write-Log ($msg) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | $msg"
    Add-Content -Path $LogFile -Value $line
    Write-Host $line
}

Write-Log "Starting Entra ID device cleanup. TestMode=$TestMode, threshold=$InactiveDays days."

# ── Authenticate to Graph ─────────────────────────────────────────────────────
$cred         = Import-Clixml $CredPath
$ClientSecret = $cred.GetNetworkCredential().Password

$tokenBody = @{
    grant_type    = "client_credentials"
    scope         = "https://graph.microsoft.com/.default"
    client_id     = $ClientId
    client_secret = $ClientSecret
}

$tokenResponse = Invoke-RestMethod `
    -Uri "https://login.microsoftonline.com/$TenantId/oauth2/v2.0/token" `
    -Method POST `
    -Body $tokenBody

$headers = @{ Authorization = "Bearer $($tokenResponse.access_token)" }
Write-Log "Authenticated to Microsoft Graph."

# ── Fetch devices ─────────────────────────────────────────────────────────────
$threshold = (Get-Date).AddDays(-$InactiveDays).ToString("yyyy-MM-ddT00:00:00Z")
$uri = "https://graph.microsoft.com/v1.0/devices?`$filter=approximateLastSignInDateTime le $threshold&`$select=id,displayName,approximateLastSignInDateTime,operatingSystem,deviceId&`$top=999"

$allDevices = @()
do {
    $response   = Invoke-RestMethod -Uri $uri -Headers $headers -Method GET
    $allDevices += $response.value
    $uri         = $response.'@odata.nextLink'
} while ($uri)

Write-Log "Found $($allDevices.Count) devices inactive for $InactiveDays+ days."

# ── Delete (or simulate) ──────────────────────────────────────────────────────
$deleted = @()
$failed  = @()

foreach ($device in $allDevices) {
    if ($TestMode) {
        Write-Log "[TEST] Would delete: $($device.displayName) | Last sign-in: $($device.approximateLastSignInDateTime)"
        $deleted += $device
    } else {
        try {
            Invoke-RestMethod `
                -Uri "https://graph.microsoft.com/v1.0/devices/$($device.id)" `
                -Headers $headers `
                -Method DELETE
            Write-Log "Deleted: $($device.displayName)"
            $deleted += $device
        } catch {
            Write-Log "ERROR deleting $($device.displayName): $_"
            $failed += $device
        }
    }
}

# ── Build HTML report ─────────────────────────────────────────────────────────
$modeLabel = if ($TestMode) { "TEST MODE — no devices were actually deleted" } else { "LIVE RUN" }

$rows = $deleted | ForEach-Object {
    "<tr><td>$($_.displayName)</td><td>$($_.operatingSystem)</td><td>$($_.approximateLastSignInDateTime)</td></tr>"
}

$html = @"
<html><body style="font-family: Segoe UI, sans-serif; color: #1a1d23;">
<h2>Entra ID Device Cleanup Report</h2>
<p><strong>Mode:</strong> $modeLabel</p>
<p><strong>Date:</strong> $(Get-Date -Format 'dd/MM/yyyy HH:mm')</p>
<p><strong>Devices processed:</strong> $($deleted.Count) | <strong>Errors:</strong> $($failed.Count)</p>
<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%">
  <thead style="background:#0f6cbd;color:#fff">
    <tr><th>Device Name</th><th>OS</th><th>Last Sign-in</th></tr>
  </thead>
  <tbody>$($rows -join '')</tbody>
</table>
</body></html>
"@

# ── Send email ────────────────────────────────────────────────────────────────
$subject = "[$modeLabel] Entra Cleanup — $($deleted.Count) devices processed"
Send-MailMessage `
    -From $EmailFrom `
    -To $EmailTo `
    -Subject $subject `
    -Body $html `
    -BodyAsHtml `
    -SmtpServer $SmtpServer

Write-Log "Report emailed to $EmailTo."
Write-Log "Done."
```

---

## Step 4 — Scheduled Task

```powershell
# Run once to register the weekly task
$action  = New-ScheduledTaskAction `
    -Execute "PowerShell.exe" `
    -Argument "-ExecutionPolicy Bypass -File C:\Scripts\EntraCleanup\Invoke-EntraCleanup.ps1"

$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At "03:00"

$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
    -RestartCount 1 `
    -RestartInterval (New-TimeSpan -Minutes 10)

Register-ScheduledTask `
    -TaskName "Entra ID Device Cleanup" `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -User "DOMAIN\svc-entracleaning" `  # Service account with cred.xml access
    -RunLevel Highest
```

---

## Running in Test Mode First

Before enabling the live task, run the script manually in test mode to validate the list:

```powershell
.\Invoke-EntraCleanup.ps1 -TestMode $true
```

Review the email report. If the list looks correct, switch `$TestMode = $false` in the scheduled task action.

---

## Notes

- `approximateLastSignInDateTime` is updated when a device completes a successful authentication via any flow. It is not real-time — there can be a lag of up to 24 hours.
- Autopilot registered devices that have never signed in will show no last sign-in date and will be caught by the filter. Consider excluding them with an Autopilot group tag filter if needed.
- Deleted devices can be restored from the Entra ID recycle bin within 30 days. After 30 days, permanent deletion occurs automatically.
- For environments with more than 999 devices, the paging loop in the script handles `@odata.nextLink` automatically.
