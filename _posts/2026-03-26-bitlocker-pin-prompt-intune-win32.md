---
layout: post
title: "Forcing BitLocker PIN Prompt via Intune as a Win32 App"
date: 2026-03-26
category: Intune
excerpt_text: "Intune has no native BitLocker PIN prompt. Here's how to deliver it as a Win32 app using ServiceUI.exe to interact with the logged-on user even when running as SYSTEM."
slug: bitlocker-pin-prompt-intune-win32
---

Out of the box, Intune can configure BitLocker settings — encryption method, TPM requirements, recovery key escrow — but it has no built-in mechanism to prompt the user to set a startup PIN. If your policy requires a PIN (common in regulated industries or high-security environments), you need a workaround.

This post describes how to deliver a BitLocker PIN prompt as a Win32 app using **ServiceUI.exe** from the MDT toolkit, which allows a SYSTEM-context process to display a UI to the logged-on user.

> **Windows 11 24H2+** ships with a new BitLocker management experience. Test this solution on your target OS version before deploying broadly.

---

## Why ServiceUI.exe?

Intune Win32 apps run as `SYSTEM`. A SYSTEM process cannot interact with the user's desktop session by default — any UI it tries to show will appear on the hidden Session 0 desktop, invisible to the user.

**ServiceUI.exe** (from MDT) bridges this: it launches a child process in the user's interactive session, even though the parent is SYSTEM. This is the same mechanism used for interactive software installs during Autopilot provisioning.

---

## Prerequisites

- MDT installed (or extract ServiceUI.exe from the MDT installer)
- PowerShell script to trigger the BitLocker PIN setup GUI
- Intune Win32 app packaging tool (IntuneWinAppUtil.exe)
- Target devices: Windows 11 24H2+ (adjust for earlier OS)

**ServiceUI.exe location after MDT install:**
```
C:\Program Files\Microsoft Deployment Toolkit\Templates\Distribution\Tools\x64\ServiceUI.exe
```

![Screenshot — Prerequisites](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image.jpg)


---

## The Solution Architecture

```
Intune deploys Win32 app
  └── Install command runs as SYSTEM
        └── ServiceUI.exe targets explorer.exe (user session)
              └── PowerShell GUI launches
                    └── User sets BitLocker startup PIN
                          └── manage-bde -protectors -add C: -TPMAndPIN <PIN>
```

---

## Files Required

Your Win32 app package needs three files:

| File | Purpose |
|------|---------|
| `ServiceUI.exe` | Launches child process in user session |
| `Set-BitlockerStartupPIN.ps1` | Main script — shows PIN dialog |
| `Set-BitlockerStartupPIN_REQ.ps1` | Requirement script — checks if PIN already set |

---

## Main Script — Set-BitlockerStartupPIN.ps1

```powershell
<#
.SYNOPSIS
    Prompts the logged-on user to set a BitLocker startup PIN.
    Must be launched via ServiceUI.exe to run in the user's session.
#>

[void][System.Reflection.Assembly]::LoadWithPartialName("System.Windows.Forms")
[void][System.Reflection.Assembly]::LoadWithPartialName("System.Drawing")

# --- Build the form ---
$Form = New-Object System.Windows.Forms.Form
$Form.Text = "BitLocker Setup"
$Form.Size = New-Object System.Drawing.Size(400, 220)
$Form.StartPosition = "CenterScreen"
$Form.FormBorderStyle = "FixedDialog"
$Form.MaximizeBox = $false
$Form.MinimizeBox = $false
$Form.TopMost = $true

$Label = New-Object System.Windows.Forms.Label
$Label.Text = "Please set a BitLocker startup PIN for this device."
$Label.AutoSize = $false
$Label.Size = New-Object System.Drawing.Size(360, 40)
$Label.Location = New-Object System.Drawing.Point(15, 15)
$Form.Controls.Add($Label)

$LabelPIN = New-Object System.Windows.Forms.Label
$LabelPIN.Text = "PIN (6-20 digits):"
$LabelPIN.Location = New-Object System.Drawing.Point(15, 65)
$LabelPIN.AutoSize = $true
$Form.Controls.Add($LabelPIN)

$TextPIN = New-Object System.Windows.Forms.TextBox
$TextPIN.Location = New-Object System.Drawing.Point(140, 62)
$TextPIN.Size = New-Object System.Drawing.Size(120, 20)
$TextPIN.UseSystemPasswordChar = $true
$Form.Controls.Add($TextPIN)

$LabelConfirm = New-Object System.Windows.Forms.Label
$LabelConfirm.Text = "Confirm PIN:"
$LabelConfirm.Location = New-Object System.Drawing.Point(15, 100)
$LabelConfirm.AutoSize = $true
$Form.Controls.Add($LabelConfirm)

$TextConfirm = New-Object System.Windows.Forms.TextBox
$TextConfirm.Location = New-Object System.Drawing.Point(140, 97)
$TextConfirm.Size = New-Object System.Drawing.Size(120, 20)
$TextConfirm.UseSystemPasswordChar = $true
$Form.Controls.Add($TextConfirm)

$ButtonOK = New-Object System.Windows.Forms.Button
$ButtonOK.Text = "Set PIN"
$ButtonOK.Location = New-Object System.Drawing.Point(140, 140)
$ButtonOK.Size = New-Object System.Drawing.Size(80, 30)
$Form.Controls.Add($ButtonOK)
$Form.AcceptButton = $ButtonOK

# --- Button click logic ---
$ButtonOK.Add_Click({
    $pin    = $TextPIN.Text
    $pinC   = $TextConfirm.Text

    # Validate length
    if ($pin.Length -lt 6 -or $pin.Length -gt 20) {
        [System.Windows.Forms.MessageBox]::Show("PIN must be 6–20 digits.", "Error")
        return
    }
    # Validate digits only
    if ($pin -notmatch '^\d+$') {
        [System.Windows.Forms.MessageBox]::Show("PIN must contain digits only.", "Error")
        return
    }
    # Validate match
    if ($pin -ne $pinC) {
        [System.Windows.Forms.MessageBox]::Show("PINs do not match.", "Error")
        return
    }

    try {
        # Convert to SecureString for manage-bde
        $securePin = ConvertTo-SecureString $pin -AsPlainText -Force

        # Remove existing PIN protectors if any, then add TPMAndPIN
        $existingProtectors = (Get-BitLockerVolume -MountPoint "C:").KeyProtector | 
            Where-Object { $_.KeyProtectorType -eq "TpmPin" }
        foreach ($p in $existingProtectors) {
            Remove-BitLockerKeyProtector -MountPoint "C:" -KeyProtectorId $p.KeyProtectorId
        }
        Add-BitLockerKeyProtector -MountPoint "C:" -TpmAndPinProtector -Pin $securePin

        # Write detection tag
        $tagPath = "C:\Temp\AppLogs\Bitlocker"
        if (-not (Test-Path $tagPath)) { New-Item -ItemType Directory -Path $tagPath -Force | Out-Null }
        "BitLockerPINSet $(Get-Date)" | Out-File "$tagPath\BitLockerSetupComplete.tag"

        [System.Windows.Forms.MessageBox]::Show(
            "BitLocker PIN set successfully. The PIN will be required at next startup.",
            "Success"
        )
        $Form.Close()
    }
    catch {
        [System.Windows.Forms.MessageBox]::Show("Error setting PIN: $_", "Error")
    }
})

[void]$Form.ShowDialog()
```

---

## Requirement Script — Set-BitlockerStartupPIN_REQ.ps1

This script runs before the install. If it exits `0`, Intune considers the requirement met and skips the app. If it exits `1`, the app installs.

```powershell
<#
.SYNOPSIS
    Requirement script for BitLocker PIN setup Win32 app.
    Exit 0 = PIN already configured (don't install).
    Exit 1 = PIN not configured (install needed).
#>

$tagPath = "C:\Temp\AppLogs\Bitlocker\BitLockerSetupComplete.tag"

if (Test-Path $tagPath) {
    # Also verify the volume actually has a TPMAndPIN protector
    $volume = Get-BitLockerVolume -MountPoint "C:" -ErrorAction SilentlyContinue
    $hasPIN = $volume.KeyProtector | Where-Object { $_.KeyProtectorType -eq "TpmPin" }
    
    if ($hasPIN) {
        Exit 0  # PIN is set — skip
    }
}

Exit 1  # PIN not set — install needed
```

![Screenshot — Requirement Script — Set-BitlockerStartupPIN_REQ.ps1](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-10.png)


---

## Install Command

```
ServiceUI.exe -process:explorer.exe PowerShell.exe -ExecutionPolicy Bypass -WindowStyle Hidden -File Set-BitlockerStartupPIN.ps1
```

**Key parameter:** `-process:explorer.exe` tells ServiceUI to find the session where Explorer is running (the logged-on user's desktop) and inject the child process there.

![Screenshot — Install Command](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-2.jpg)


---

## Detection Rule

| Type | Value |
|------|-------|
| File | `C:\Temp\AppLogs\Bitlocker\BitLockerSetupComplete.tag` |
| Detection method | File exists |

This matches the tag written by the script on successful PIN setup.

![Screenshot — Detection Rule](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-1-1.jpg)

![Screenshot — Detection Rule](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-1.jpg)


---

## Packaging and Deploying

1. Put `ServiceUI.exe`, `Set-BitlockerStartupPIN.ps1`, and `Set-BitlockerStartupPIN_REQ.ps1` in one folder
2. Package with IntuneWinAppUtil:
   ```
   IntuneWinAppUtil.exe -c .\BitLockerPIN\ -s ServiceUI.exe -o .\output\
   ```
3. In Intune, create a Win32 app:
   - **Install command:** (as above)
   - **Uninstall command:** `cmd.exe /c del "C:\Temp\AppLogs\Bitlocker\BitLockerSetupComplete.tag"`
   - **Install behavior:** System
   - **Requirement:** Run `Set-BitlockerStartupPIN_REQ.ps1` as a custom requirement script; output type `Integer`; operator `Equals`; value `1`
   - **Detection rule:** File — `C:\Temp\AppLogs\Bitlocker\BitLockerSetupComplete.tag` exists

---

## Notes and Limitations

- The user must be logged on when the app runs — if no user is logged in, ServiceUI will fail to find explorer.exe
- If your environment uses a custom PIN complexity policy (via MDM or GPO), validate the PIN length/character requirements match what the script enforces
- On Windows 11 24H2, test whether the new built-in BitLocker management UI conflicts with this approach
- For silent PIN pre-configuration (no user interaction), look into `manage-bde` with a generated PIN stored in recovery — but this reduces the security value of a PIN
