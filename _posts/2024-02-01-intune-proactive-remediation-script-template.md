---
thumb: "/assets/img/thumbs/remediation-script.svg"
layout: post
title: "Generate Intune Remediation Scripts from a .reg File"
date: 2024-02-01
category: Intune
excerpt_text: "Turn a .reg export into a detection script and a remediation script for Intune, with the free Reg to Remediation tool."
last_modified_at: 2026-12-10
redirect_from:
  - /2024/02/01/simplest-way-to-create-a-proactive-remediation-script/
slug: intune-proactive-remediation-script-template
---

## Introduction

If you need to change a registry key on many devices, you do not have to write the PowerShell by hand. Export the setting from a test computer, and the [Reg to Remediation](/tools/reg-to-remediation/) tool builds the detection script and the remediation script for you. Note: Microsoft now calls Proactive Remediations "Remediations" in Intune.

## Steps

1. Set the keys manually on a test computer, then export them from Regedit as a `.reg` file.
2. Open the [Reg to Remediation](/tools/reg-to-remediation/) tool and paste the content of the `.reg` file, or pick **Open file**. Click **Example** to see the format.
3. Pick **Detection** to get the detection script. Pick **Remediation** to get the remediation script. Copy them, or download them as `.ps1` files.
4. In Intune, go to **Devices, Scripts and remediations, Remediations** and create a new one. Upload `detection.ps1` as the detection script and `remediation.ps1` as the remediation script.
5. Turn on **Run script in 64-bit PowerShell**. Without it, `HKLM\SOFTWARE` is redirected to the 32-bit view. For `HKEY_CURRENT_USER` keys, run the scripts with the logged-on credentials.

The tool runs in your browser. Nothing you paste is uploaded.

## Example

This `.reg` export sets three values and removes one:

```reg
Windows Registry Editor Version 5.00

[HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk]
"Enabled"=dword:00000001
"Timeout"=dword:0000001e
"Title"="Contoso Ready"
"OldSetting"=-
```

The detection script tests each value, then reports what does not match:

```powershell
try {
    Test-RegValue -Path 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'Enabled' -Kind 'DWord' -Expected 1
    Test-RegValue -Path 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'Timeout' -Kind 'DWord' -Expected 30
    Test-RegValue -Path 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'Title' -Kind 'String' -Expected 'Contoso Ready'
    Test-RegValueAbsent -Path 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'OldSetting'
}
```

The remediation script writes the same settings and removes `OldSetting`:

```powershell
try {
    Set-RegValue -Path 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'Enabled' -Kind 'DWord' -Value 1
    Set-RegValue -Path 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'Timeout' -Kind 'DWord' -Value 30
    Set-RegValue -Path 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'Title' -Kind 'String' -Value 'Contoso Ready'
    Remove-ItemProperty -LiteralPath 'Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Contoso\Kiosk' -Name 'OldSetting' -Force -ErrorAction SilentlyContinue
    Write-Output 'Remediated'
    exit 0
}
```

## What the scripts return

- **Detection script:** exits with 0 and prints `Compliant` when every setting matches. Otherwise it exits with 1 and lists each problem, for example `Wrong value` or `Value missing`. Intune shows this text in the device status.
- **Remediation script:** creates or updates every key and value, removes the values marked with `-`, prints `Remediated` and exits with 0. If something fails, it prints the error and exits with 1.

A key removed with `[-HKEY_...]` is deleted with everything below it. Read both scripts before you deploy them.

Note: the idea of converting a `.reg` file to PowerShell comes from [reg2ps](https://reg2ps.azurewebsites.net/) by Roger Zander. Reg to Remediation is a separate tool that outputs complete scripts for Intune.

## Write your own detection and remediation

The tool covers registry settings. For anything else (a file, a service, a scheduled task), use these templates. They use the same exit codes and messages as the tool, so Intune reads them the same way. Put your own condition where the comment is.

1. **DETECTION SCRIPT**

```powershell
# Detection script: exit 0 when compliant, exit 1 when not.
$ErrorActionPreference = 'Stop'

try {
    # Put your own condition here
    if (Test-Path -LiteralPath 'C:\ProgramData\Contoso\license.txt') {
        Write-Output 'Compliant'
        exit 0
    }
    Write-Output 'Not compliant: license file missing'
    exit 1
}
catch {
    Write-Output "Detection failed: $($_.Exception.Message)"
    exit 1
}
```

2. **REMEDIATION SCRIPT**

```powershell
# Remediation script: correct the condition, exit 0 on success.
$ErrorActionPreference = 'Stop'

try {
    # Put your own remediation here
    New-Item -Path 'C:\ProgramData\Contoso' -ItemType Directory -Force | Out-Null
    Set-Content -LiteralPath 'C:\ProgramData\Contoso\license.txt' -Value 'Contoso'
    Write-Output 'Remediated'
    exit 0
}
catch {
    Write-Output "Remediation failed: $($_.Exception.Message)"
    exit 1
}
```
