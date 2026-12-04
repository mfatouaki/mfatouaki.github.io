---
layout: post
title: "The Easiest Way to Create a Proactive Remediation Script"
date: 2024-02-01
category: Intune
excerpt_text: "Convert registry changes to PowerShell with reg2ps and reuse a detection and remediation template for Intune."
slug: intune-proactive-remediation-script-template
cover: https://mfatouaki.wordpress.com/wp-content/uploads/2024/02/image-1.png
cover_alt: "Registry to PowerShell converter page"
---

## Introduction

If you need to change a registry key on a device with PowerShell, this article will help you. Note: Microsoft now calls Proactive Remediations “Remediations” in Intune.

## Steps

First, set the keys manually on a computer and export them.

Go to [reg2ps.azurewebsites.net](https://reg2ps.azurewebsites.net/), a Registry to PowerShell converter.

##### *Here is what it looks like:*

![Here is what it looks like](https://mfatouaki.wordpress.com/wp-content/uploads/2024/02/image-1.png)

Copy the If-Else part and paste it into my templates below to create your remediation scripts.

## Proactive Remediation Templates

1. **DETECTION SCRIPT**

```powershell
#DETECTION SCRIPT

#Try-Catch for error handling

Try {
    # paste reg2ps.azurewebsites.net result here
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
    # paste reg2ps.azurewebsites.net result here
    if (condition) {
        <# Action to perform if the condition is true #>
    }
}Catch{
    #captures and reports the exception errors of the script
    Write-Host $_.Exception
    Exit 2000
}
```
