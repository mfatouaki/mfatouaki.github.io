---
layout: post
title: "The Easiest Way to Create a Proactive Remediation Script"
date: 2024-02-01
category: Intune
excerpt_text: "Turn a .reg export into a detection script and a remediation script for Intune, with the free Reg to Remediation tool."
last_modified_at: 2026-12-07
slug: intune-proactive-remediation-script-template
---

## Introduction

If you need to change a registry key on a device with PowerShell, this article will help you. Note: Microsoft now calls Proactive Remediations “Remediations” in Intune.

## Steps

1. Set the keys manually on a test computer, then export them from Regedit as a `.reg` file.
2. Open the [Reg to Remediation](/tools/reg-to-remediation/) tool and paste the content of the `.reg` file, or open the file.
3. Pick **Check** to get the detection script. Pick **Fix** to get the remediation script. Copy them or download them as `.ps1` files.
4. In Intune, go to **Devices, Scripts and remediations, Remediations** and create a new one. Upload the check script as the detection script and the fix script as the remediation script.
5. Turn on **Run script in 64-bit PowerShell**. For `HKEY_CURRENT_USER` keys, run the scripts with the logged-on credentials.

The check script exits with 0 when every setting matches and with 1 when something differs. The fix script creates or updates every key and value, and removes the ones marked for deletion in the `.reg` file. Read both scripts before you deploy them.

Note: the idea of converting a `.reg` file to PowerShell comes from [reg2ps](https://reg2ps.azurewebsites.net/) by Roger Zander. Reg to Remediation is a separate tool that outputs complete scripts for Intune.

## Write your own checks

The tool covers registry settings. For anything else (a file, a service, a scheduled task), use these templates and put your own condition in the `if`.

1. **DETECTION SCRIPT**

```powershell
#DETECTION SCRIPT

#Try-Catch for error handling

Try {
    # put your own condition here
    if (condition) {
        <# Action to perform if the condition is true #>
        Exit 0
    }else {
        <# Action when all if and elseif conditions are false #>
        Exit 1
    }
}Catch{
    #captures and reports the exception errors of the script
    Write-Host $_.Exception
    Exit 2000
}
```

2. **REMEDIATION SCRIPT**

```powershell
#REMEDIATION SCRIPT

#Try-Catch for error handling

Try {
    # put your own condition here
    if (condition) {
        <# Action to perform if the condition is true #>
    }
}Catch{
    #captures and reports the exception errors of the script
    Write-Host $_.Exception
    Exit 2000
}
```
