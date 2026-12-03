---
layout: post
title: "Intune Proactive Remediation Script Template"
date: 2024-02-01
category: Intune
excerpt_text: "A reusable detection + remediation script template for Intune Proactive Remediations. Convert registry values to detection logic instantly with the reg2ps converter."
slug: intune-proactive-remediation-script-template
---

Proactive Remediations (now called **Remediations** in the Intune console) are one of the most powerful features in Intune for endpoint hygiene. Instead of waiting for users to report issues or setting up complex compliance baselines, you push a detection + remediation pair that runs on a schedule and fixes problems silently.

This post gives you a reusable template and a reg2ps workflow to quickly turn any registry-based check into a Proactive Remediation.

---

## How Proactive Remediations Work

```
Detection script runs
  ├── Exit 0 → Issue NOT present → no action, logged as "Without issue"
  ├── Exit 1 → Issue IS present → Remediation script runs
  │               ├── Exit 0 → Remediation succeeded
  │               └── Exit 1 → Remediation failed → reported in console
  └── Exit 2000 → Pre-condition not met → skip (device not applicable)
```

**Key rules:**
- Detection script must exit with the right code — Intune reads the exit code, not the output
- Remediation script output (stdout) is captured and shown in the Intune console under the device's remediation status
- Both scripts run as `SYSTEM` by default; you can optionally run as the logged-on user
- Scripts are limited to 200 KB each
- Timeout: 30 minutes per script

---

## reg2ps — Convert Registry Values to PowerShell Checks

If your remediation target is a registry key, the [reg2ps](https://reg2ps.com) tool can convert a `.reg` export directly into a PowerShell detection + remediation pair. This saves time for things like:

- Enabling/disabling a feature flag
- Enforcing a configuration value
- Ensuring a registry path exists

**Workflow:**
1. Export the target key with `regedit` → File → Export → `.reg`
2. Upload to reg2ps or run it locally
3. Copy the generated detection and remediation scripts
4. Adjust for your environment (threshold values, logging, exit codes)

![Screenshot — reg2ps — Convert Registry Values to PowerShell Checks](https://mfatouaki.wordpress.com/wp-content/uploads/2024/02/image-1.png)


---

## The Template

### Detection Script

```powershell
<#
.SYNOPSIS
    Proactive Remediation — Detection script template.
    Exit 0  = No issue detected.
    Exit 1  = Issue detected → trigger remediation.
    Exit 2000 = Pre-condition not met → skip this device.
#>

try {
    # ── Pre-condition check (optional) ───────────────────────────────────────
    # Example: only run on Windows 10/11
    $osVersion = [System.Environment]::OSVersion.Version
    if ($osVersion.Major -lt 10) {
        Write-Output "Pre-condition not met: OS is not Windows 10+."
        Exit 2000
    }

    # ── Detection logic ───────────────────────────────────────────────────────
    # Example: check a registry value
    $regPath  = "HKLM:\SOFTWARE\Policies\YourOrg\Settings"
    $regName  = "FeatureEnabled"
    $expected = 1

    if (-not (Test-Path $regPath)) {
        Write-Output "Registry path not found — remediation needed."
        Exit 1
    }

    $value = (Get-ItemProperty -Path $regPath -Name $regName -ErrorAction Stop).$regName

    if ($value -ne $expected) {
        Write-Output "Value is '$value', expected '$expected' — remediation needed."
        Exit 1
    }

    Write-Output "Value is correct ($value). No action needed."
    Exit 0

} catch {
    # Unexpected error — treat as issue present to trigger remediation
    Write-Output "Detection error: $_"
    Exit 1
}
```

### Remediation Script

```powershell
<#
.SYNOPSIS
    Proactive Remediation — Remediation script template.
    Exit 0  = Remediation succeeded.
    Exit 1  = Remediation failed.
#>

try {
    # ── Remediation logic ─────────────────────────────────────────────────────
    $regPath  = "HKLM:\SOFTWARE\Policies\YourOrg\Settings"
    $regName  = "FeatureEnabled"
    $value    = 1

    # Ensure the path exists
    if (-not (Test-Path $regPath)) {
        New-Item -Path $regPath -Force | Out-Null
        Write-Output "Created registry path: $regPath"
    }

    # Set the value
    Set-ItemProperty -Path $regPath -Name $regName -Value $value -Type DWord -Force
    Write-Output "Set $regName to $value successfully."

    # Optional: log to a local file for troubleshooting
    $logDir  = "C:\ProgramData\YourOrg\Remediations"
    $logFile = "$logDir\$($MyInvocation.MyCommand.Name)_$(Get-Date -Format 'yyyyMMdd').log"
    if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | Remediated: $regName = $value" |
        Add-Content -Path $logFile

    Exit 0

} catch {
    Write-Output "Remediation failed: $_"
    Exit 1
}
```

---

## Practical Examples

### Example 1 — Enable Verbosity for Windows Update Troubleshooting

**Detection:**
```powershell
try {
    $val = (Get-ItemProperty "HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate" "DisableWindowsUpdateAccess" -EA Stop).DisableWindowsUpdateAccess
    if ($val -eq 1) { Write-Output "WU access disabled."; Exit 1 }
    Exit 0
} catch { Exit 0 }  # Key not present = access is not restricted
```

**Remediation:**
```powershell
Remove-ItemProperty -Path "HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate" -Name "DisableWindowsUpdateAccess" -ErrorAction SilentlyContinue
Write-Output "Removed DisableWindowsUpdateAccess policy."
Exit 0
```

### Example 2 — Ensure Time Service Is Running

**Detection:**
```powershell
try {
    $svc = Get-Service -Name "W32Time" -ErrorAction Stop
    if ($svc.Status -ne "Running") { Write-Output "W32Time not running."; Exit 1 }
    Exit 0
} catch { Write-Output "W32Time service not found."; Exit 1 }
```

**Remediation:**
```powershell
try {
    Set-Service -Name "W32Time" -StartupType Automatic -ErrorAction Stop
    Start-Service -Name "W32Time" -ErrorAction Stop
    Write-Output "W32Time started."
    Exit 0
} catch { Write-Output "Failed: $_"; Exit 1 }
```

---

## Deploying in Intune

1. Go to **Intune** → **Devices** → **Remediations** → **Create**
2. Upload detection script and remediation script separately
3. Set run frequency (daily, hourly, weekly)
4. Run as: `SYSTEM` (default) or logged-on user (for user-context settings)
5. Assign to a device or user group

> **Tip:** Always test with a small pilot group first. Use the **Device status** tab in the remediation details to see per-device results before broad deployment.

---

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Using `Write-Output` for status but forgetting the exit code | Exit code is what Intune reads — `Write-Output` output goes to the detail view only |
| Running interactive cmdlets (Get-Credential, Read-Host) | Scripts run headless as SYSTEM — any interactive prompt hangs the script until timeout |
| Forgetting that `Test-Path` on a PSDrive requires the drive to be loaded | On plain SYSTEM context, Drives like `HKCU:` point to the SYSTEM hive, not the user's |
| Not handling the case where a registry key/property doesn't exist | Always use `-ErrorAction SilentlyContinue` or `try/catch` and decide what exit code means "not present" |
