---
thumb: "https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-5.png?w=440"
layout: post
title: "Automate Scheduled Updates for WIM in SCCM"
date: 2024-01-12
category: SCCM
excerpt_text: "An ADR and a scheduled PowerShell script keep the WIM used by your master task sequence up to date every month."
redirect_from:
  - /2024/01/12/wim-offline-servicing-script/
slug: automate-wim-offline-servicing-sccm
---

## Introduction

I built a workflow that automatically installs updates in the WIM (Windows Imaging Format) image used by the master Task Sequence, so it stays up to date.
This approach removes the manual burden of offline servicing and ensures your deployments are always patched from day one.

## Step 1: Create the Automatic Deployment Rule (ADR)

First, I created an **Automatic Deployment Rule (ADR)** in the SCCM console.

![First, I created an Automatic Deployment Rule (ADR) in the SCCM console](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-5.png)

**The Logic:** Each time the rule runs and identifies new updates, it adds them to an existing software update group named **“Windows 11 updates”**. By reusing the same group, the script always knows where to look for the latest patches.

![The Logic: Each time the rule runs and identifies new updates, it adds them to an existing software update](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-6.png)

**Search Criteria used:**

- **Product:** “Windows 11”
- **Superseded:** No
- **Update Classification:** “Critical Updates” OR “Security Updates” OR “Updates”

![Update Classification: “Critical Updates” OR “Security Updates” OR “Updates”](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-7.png)

## Step 2: Schedule the Automation

I scheduled the PowerShell script to run through a **Scheduled Task** on the SCCM site server once a month, specifically on the **second Thursday**. This timing is intentional: it allows the ADR (usually triggered on Patch Tuesday) to run first and acquire the updates.

![I scheduled the PowerShell script to run through a Scheduled Task on the SCCM site server once a month,](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-4.png)

![I scheduled the PowerShell script to run through a Scheduled Task on the SCCM site server once a month,](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-2.png)

The task executes the script with the following parameters to target the specific image and update group:

```text
Powershell.exe -executionpolicy bypass -file "E:\_Automation\CM_WIMAutoUpdater\WIMAutoUpdater.ps1" -OSImageName "Windows 11" -UpdateGroupName "Desktop – Windows 11 – All updates*"
```

![Powershell.exe -executionpolicy bypass -file "E:\Automation\CMWIMAutoUpdater\WIMAutoUpdater.ps1"](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image-3.png)

## The Script

Below is the script, which may require adjustments such as ***the site code, WIM name, and software update group names*** to suit your specific environment. With these modifications, the script will be ready for use.

```powershell
<#
.SYNOPSIS
Updates WIM OS image with the latest software updates from SCCM.

.DESCRIPTION
This script automates the process of applying software updates to a WIM in SCCM, using the most recent update group matching a specific naming pattern.

.NOTES
Version: 1.1
Author: Mehdi Fatouaki
Creation Date: 01/12/2024
Last Modified: 02/06/2024
Dependencies: ConfigurationManager module, SMTP server access

.EXAMPLE
Ensure necessary permissions and SCCM modules are installed. Modify the OS image and Software group name as needed.
#>

param (
    [string]$OSImageName = "Windows 11 Enterprise",
    [string]$UpdateGroupName = "Desktop - Windows 11 - All updates*"
)

# Initialize variables
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$logDir = "$PSScriptRoot\Script Logs Folder"
$logFile = "$logDir\CM-WimAutoUpdater_$timestamp.log"
$SCCMLog = "\\path\OfflineServicingMgr.log"

# Email Configuration
$smtpServer = ""
$fromEmail = ""
$toEmail = ""
$emailSubject = "Windows 11 Master Image - Monthly Update"

# Ensure the log directory exists
if (-not (Test-Path -Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir | Out-Null
}

# Function to write to the log file
function Write-Log {
    param (
        [Parameter(Mandatory = $true)]
        [string]$Message
    )
    $logMessage = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss'): $Message"
    Add-Content -Path $logFile -Value $logMessage
}

# Function to send email
function Send-Email {
    param (
        [string]$Body,
        [string]$Subject
    )
    $htmlBody = @"
<html>
<body>
    <p>Hello Team,</p>
    <p>$Body</p>
    <p>Please check the attached logs for further information.</p>
    <p>Kind regards,</p>
    <p><font color="gray"><small>This script was executed at $Timestamp on $env:COMPUTERNAME by $env:USERNAME. Script located in $PSScriptRoot</small></font></p>
</body>
</html>
"@
    # Save the current location (SCCM context)
    $currentLocation = Get-Location
    # Switch to the file system provider context
    Set-Location C:\

    try {
        Send-MailMessage -To $toEmail -From $fromEmail -Subject $Subject -Body $htmlBody -BodyAsHtml -SmtpServer $smtpServer -Attachments $logFile, $SCCMLog -Encoding UTF8
    } catch {
        Write-Log "Failed to send email: $_"
    }

    # Switch back to the previous location (SCCM context)
    Set-Location $currentLocation
}

# Site configuration
$SiteCode = "insert site code here" # Site code
$ProviderMachineName = "Primary site server FQDN name" # SMS Provider machine name

# Customizations
$initParams = @{}
#$initParams.Add("Verbose", $true) # Uncomment this line to enable verbose logging
#$initParams.Add("ErrorAction", "Stop") # Uncomment this line to stop the script on any errors

# Do not change anything below this line

# Import the ConfigurationManager.psd1 module
if((Get-Module ConfigurationManager) -eq $null) {
    Import-Module "$($ENV:SMS_ADMIN_UI_PATH)\..\ConfigurationManager.psd1" @initParams
}

# Connect to the site's drive if it is not already present
if((Get-PSDrive -Name $SiteCode -PSProvider CMSite -ErrorAction SilentlyContinue) -eq $null) {
    New-PSDrive -Name $SiteCode -PSProvider CMSite -Root $ProviderMachineName @initParams
}

# Set the current location to be the site code.
Set-Location "$($SiteCode):\" @initParams

try {
    # Log start
    Write-Log "Script started."

    # Retrieve the OS image
    $WinImage = Get-CMOperatingSystemImage -Name $OSImageName
    Write-Log "Retrieved OS Image: $($WinImage.Name)"

    # Retrieve the latest software update group
    $WinSUGroup = Get-CMSoftwareUpdateGroup |
    Where-Object { $_.LocalizedDisplayName -like $UpdateGroupName } |
    Sort-Object -Property DateCreated -Descending |
    Select-Object -First 1

    if (-not $WinSUGroup) {
        throw "No matching software update groups found."
    }

    Write-Log "Found software update group: $($WinSUGroup.LocalizedDisplayName)"

    # Schedule the update
    $updates = Get-CMSoftwareUpdate -UpdateGroupName $WinSUGroup.LocalizedDisplayName -Fast
    if (-not $updates) {
        throw "No software updates found in the matching group."
    }

    New-CMOperatingSystemImageUpdateSchedule -Name $WinImage.Name -SoftwareUpdate $updates -RunNow -ContinueOnError $True -UpdateDistributionPoint $True
    Write-Log "Update schedule created successfully"

    # Send success email
    $emailBodySuccess = "Updates scheduled successfully."
    Send-Email -Body $emailBodySuccess -Subject "$emailSubject - Success"

} catch {
    Write-Log "An error occurred: $_"
    $emailBodyFailure = "Failed to schedule updates : $_"
    Send-Email -Body $emailBodyFailure -Subject "$emailSubject - Failure"
}
```
