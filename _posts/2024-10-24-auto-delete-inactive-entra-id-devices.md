---
layout: post
title: "Automatically Delete Inactive Devices from Microsoft Entra ID"
date: 2024-10-24
category: Entra ID
excerpt_text: "A PowerShell script that removes inactive Android and iOS devices from Microsoft Entra ID, using an app registration and a weekly scheduled task."
slug: auto-delete-inactive-entra-id-devices-powershell
cover: https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-7.png
cover_alt: "App registration API permissions with the device permission"
---

## **Introduction**

The goal of this script is to remove inactive mobile devices (Android and iOS) from Microsoft Entra ID. Since there is no built-in option like in Intune for this specific task, I created this script to automate the process. This script can be adapted to include the removal of inactive Windows devices as well, making it a versatile tool for device management across different platforms.

## **Requirements**

To use this script, create an Azure app for authentication and grant it the “**Device.ReadWrite.All**” permission. Follow these detailed steps to accomplish this:

1. Register an Azure App:

   - Navigate to the Azure portal and register a new application in Microsoft Entra ID (App registrations).
   - Note down the Application (client) ID and Directory (tenant) ID as they will be required in the script.

2. Grant API Permissions:

   ![Grant API Permissions](https://mfatouaki.wordpress.com/wp-content/uploads/2024/10/image-7.png)

   - Under the “API permissions” section of the registered app, add a permission.
   - Select “Microsoft Graph” and then choose “Application permissions.”
   - Search for and select “Device.ReadWrite.All” permission.
   - Ensure you grant admin consent for the added permissions.

3. Generate Client Secret:

   - In the “Certificates & secrets” section, create a new client secret.

   *Note down the generated client secret as it will not be displayed again.*

4. Authentication:

   Use the Application (client) ID, Directory (tenant) ID, and Client Secret in the script to authenticate the Azure app.

Once the app is created, you will need to securely use the app’s credentials in the script. Use the following script to encrypt the credentials and store them in an XML file.

```powershell
$ClientId = "YourClientID"

$ClientSecret = "YourClientSecret"

# Convert to secure credential object

$SecureCredential = New-Object System.Management.Automation.PSCredential ($ClientId, (ConvertTo-SecureString $ClientSecret -AsPlainText -Force))

# Save credentials to XML file

$CredentialFilePath = "C:\Scripts\O365Credentials\TaskLauncher-AADMobileDeviceCleanup.xml"

$SecureCredential | Export-Clixml -Path $CredentialFilePath
```

The app is now created and the credentials are secured. Before using the main script, update the following variables:

```powershell
$toAddress = ''

$serverAddress = ""

$fromAddress = ''

$emailSubject = "Azure AD Mobile Device Cleanup Script - Exception"

$WorkingDirectory = "C:\Scripts\O365-AADMobileDeviceCleanup"

$OutputLogFileDeletedDevices = "$WorkingDirectory\Data\DeletedMobileDevices_List_$(Get-Date -Format 'yyyyMMdd').csv"

$AADClientApplicationCredentialsFile = "C:\Scripts\O365Credentials\TaskLauncher-AADMobileDeviceCleanup.xml"

$TenantId = ""

$daysInactive = 60
```

Once these values are set, the script is ready to use.

Run the XML export above with the same account and on the same machine as the scheduled task, because Export-Clixml encrypts the secret for that user. To automate the process and keep your environment clean, you can schedule this script to run weekly. This ensures that inactive mobile devices are regularly deleted without manual intervention.

Here is a step-by-step guide to help you set up the scheduled task:

1. **Open Task Scheduler:** Go to your Windows search bar and type “Task Scheduler.” Open the application.
2. **Create a New Task:** In the Task Scheduler, click on “Create Task” in the Actions pane.
3. **Name and Configure the Task:**

   - General Tab: Give your task a name (e.g., “Azure AD Mobile Device Cleanup”) and provide a description if desired. Ensure the task is set to run with the highest privileges.
   - Triggers Tab: Click “New” to create a new trigger. Set the task to start weekly and choose the day and time you want the script to run.
   - Actions Tab: Click “New” to create a new action. Set the action to “Start a program” and browse to the location of your script (`DeleteInactiveMobileDevices.ps1`).
   - Conditions Tab: Configure any additional conditions you prefer, such as only running the task if the computer is idle.
   - Settings Tab: Ensure the task is set to “Run the task as soon as possible after a scheduled start is missed” and “If the task fails, restart every.”

4. **Security Options:** Ensure that the task is set to run whether the user is logged on or not and configure any additional settings based on your security preferences.
5. **Save and Test:** Save the task and test it to ensure it runs correctly and deletes the inactive mobile devices as expected.

By following these steps, you can maintain a clean and efficient Microsoft Entra ID environment with minimal effort.

**Important:** for safety, this version runs as a test. The `Delete-Device` call and the credential loading block are commented out, so no device is deleted (even if the log and email say so). Test first, check the device list, then uncomment these lines.

**Full script:**

```powershell
###############################################################################
# O365-AADMobileDeviceCleanup.ps1
# Version: 1.2
# Date : 2024-07-09
# Author : Mehdi FATOUAKI
###############################################################################
# History:
# 1.0: Original version
# 1.1: Added logging and email notification
# 1.2: Integrated XML-based credential management
###############################################################################
# Required permissions:
# - Device.ReadWrite.All
###############################################################################
# IMPORTANT: Account running this script in a Scheduled Task must have the
# "Log on as a batch job" permission.
###############################################################################
# Script principles:
# Deletes inactive Android and iOS Azure AD devices
# 1. Authenticate to Azure AD
# 2. Retrieve list of all devices
# 3. Filter the inactive Android and iOS devices
# 4. Delete the inactive devices
# 5. Log details of deleted devices
# 6. Send email notification with deleted devices details
###############################################################################

## Variables
###############################################################################
$toAddress = ''
$serverAddress = ""
$fromAddress = ''
$emailSubject = "Azure AD Mobile Device Cleanup Script - Exception"

$WorkingDirectory = "C:\Scripts\O365-AADMobileDeviceCleanup"
$OutputLogFileDeletedDevices = "$WorkingDirectory\Data\DeletedMobileDevices_List_$(Get-Date -Format 'yyyyMMdd').csv"

$AADClientApplicationCredentialsFile = "C:\Scripts\O365Credentials\TaskLauncher-AADMobileDeviceCleanup.xml"
$TenantId = "put here your tenant ID"
$daysInactive = 60
###############################################################################
## Functions
###############################################################################

###############################################################################
## Get-CredentialsFromXML
## Purpose: Retrieve the credentials from the XML file
###############################################################################
function Get-CredentialsFromXML {
    <#
    .SYNOPSIS
        Retrieve credentials from an XML file

    .PARAMETER filePath
        Path to the XML file containing the credentials

    .OUTPUTS
        PSCredential object with the client ID as the username and the client secret as the password
    #>
    param (
        [Parameter(Mandatory=$true)]
        [string]$filePath
    )

    try {
        $creds = Import-CliXml -Path $filePath
        return $creds
    }
    catch {
        Write-Host ("Error reading credentials from XML file: " + $_.Exception.Message)
        return $null
    }
}

###############################################################################
## Get-AzureADToken
## Purpose: Retrieve Azure AD access token
###############################################################################
function Get-AzureADToken {
    <#
    .SYNOPSIS
        Retrieve Azure AD access token

    .PARAMETER TenantId
        Azure AD tenant ID

    .PARAMETER ClientId
        Client ID of Azure AD application

    .PARAMETER ClientSecret
        Client secret of Azure AD application

    .OUTPUTS
        Access token string
    #>
    param(
        [Parameter(Mandatory=$true)]
        [string]$TenantId,
        [Parameter(Mandatory=$true)]
        [string]$ClientId,
        [Parameter(Mandatory=$true)]
        [string]$ClientSecret
    )

    try {
        $body = @{
            grant_type = "client_credentials"
            scope = "https://graph.microsoft.com/.default"
            client_id = $ClientId
            client_secret = $ClientSecret
        }
        $tokenResponse = Invoke-RestMethod -Method Post -Uri "https://login.microsoftonline.com/$TenantId/oauth2/v2.0/token" -ContentType "application/x-www-form-urlencoded" -Body $body
        Write-Host "Token acquired successfully."
        return $tokenResponse.access_token
    }
    catch {
        Write-Host ("Error while trying to get Azure AD Token: " + $_.Exception.Message)
        return $null
    }
}

###############################################################################
## Get-AllDevices
## Purpose: Retrieve inactive mobile devices
###############################################################################
function Get-AllDevices {
    <#
    .SYNOPSIS
        Retrieve inactive mobile devices from Azure AD

    .PARAMETER AccessToken
        Azure AD access token

    .PARAMETER DaysInactive
        Number of days to filter inactive devices

    .OUTPUTS
        Array of device objects
    #>
    param(
        [Parameter(Mandatory=$true)]
        [string]$AccessToken,
        [Parameter(Mandatory=$true)]
        [int]$DaysInactive
    )

    try {
        $InactiveDate = (Get-Date).AddDays(-$DaysInactive).ToString("yyyy-MM-ddTHH:mm:ssZ")
        $headers = @{
            Authorization = "Bearer $AccessToken";
            ConsistencyLevel = "eventual"
        }
        $uri = "https://graph.microsoft.com/v1.0/devices?"
        $uri += "`$filter=(approximateLastSignInDateTime le $InactiveDate) and (operatingSystem eq 'Android' or operatingSystem eq 'iOS' or operatingSystem eq 'Iphone' or operatingSystem eq 'Ipad' or operatingSystem eq 'AndroidForWork')"
        #$uri += "`$filter=(approximateLastSignInDateTime le $InactiveDate) and (operatingSystem eq 'Windows') and (trustType eq 'workplace')"

        $allDevices = @()

        do {
            $response = Invoke-RestMethod -Headers $headers -Method Get -Uri $uri
            $allDevices += $response.value

            if ($response.'@odata.nextLink') {
                $uri = $response.'@odata.nextLink'
            } else {
                $uri = $null
            }
        } while ($uri)

        return $allDevices
    }
    catch {
        Write-Host ("Error retrieving devices: " + $_.Exception.Message)
        return @()
    }
}

###############################################################################
## Delete-Device
## Purpose: Delete a device
###############################################################################
function Delete-Device {
    <#
    .SYNOPSIS
        Delete a device from Azure AD

    .PARAMETER DeviceId
        ID of the device to delete

    .PARAMETER AccessToken
        Azure AD access token
    #>
    param(
        [Parameter(Mandatory=$true)]
        [string]$DeviceId,
        [Parameter(Mandatory=$true)]
        [string]$AccessToken
    )

    try {
        $headers = @{ Authorization = "Bearer $AccessToken" }
        $uri = "https://graph.microsoft.com/v1.0/devices/$DeviceId"
        Invoke-RestMethod -Headers $headers -Method Delete -Uri $uri
    }
    catch {
        Write-Host ("Error deleting device ${DeviceId}: " + $_.Exception.Message)
    }
}

###############################################################################
## Main
###############################################################################

Set-Location $WorkingDirectory
Start-Transcript "Transcript.txt"

try {
    Write-Host "Authenticating to Azure AD"

    <#$Creds = Get-CredentialsFromXML -filePath $AADClientApplicationCredentialsFile

    if ($null -eq $Creds) {
        throw "Failed to retrieve credentials."
    }

    $ClientID = $Creds.UserName
    $ClientSecret = $Creds.GetNetworkCredential().Password
    #>

    $AccessToken = Get-AzureADToken -TenantId $TenantId -ClientId $ClientID -ClientSecret $ClientSecret

    if ($null -eq $AccessToken) {
        throw "Failed to acquire access token."
    }

    Write-Host "Retrieving inactive mobile devices (Android and iOS)"
    $Devices = Get-AllDevices -AccessToken $AccessToken -DaysInactive $daysInactive

    if ($Devices.Count -eq 0) {
        Write-Host "No inactive Android or iOS devices found."
        $Body = "<html><body><p>No inactive mobile devices were found for deletion.</p></body></html>"
        Send-MailMessage -Body $Body -Subject "Azure AD Mobile Device Cleanup Report" -To $toAddress -From $fromAddress -SmtpServer $serverAddress -BodyAsHtml
    } else {
        $deletedDevices = @()

        foreach ($Device in $Devices) {
            Write-Host "Deleting device '$($Device.displayName)'"

           # Delete-Device -DeviceId $Device.id -AccessToken $AccessToken

            $DeletedDevice = [PSCustomObject]@{
                ApproxLastSignIn = $Device.approximateLastSignInDateTime
                DisplayName = $Device.displayName
                OperatingSystem = $Device.operatingSystem
                Jointype = $device.trustType
                DeletionDate = (Get-Date).ToString("yyyy-MM-dd")
            }
            # Optional: Keep logging to CSV
            # $DeletedDevice | Export-Csv $OutputLogFileDeletedDevices -Append -NoTypeInformation
            $deletedDevices += $DeletedDevice
        }

        Write-Host "Devices deleted successfully."

        # Generate HTML table
        $HtmlTable = $deletedDevices | ConvertTo-Html -Property ApproxLastSignIn, DisplayName, OperatingSystem, DeletionDate -As Table -Fragment

        # Ajouter des styles au tableau et aux cellules
        $HtmlTable = $HtmlTable -replace '<table>', '<table style="border-collapse: collapse; width: 100%;">'
        $HtmlTable = $HtmlTable -replace '<th>', '<th style="border: 1px solid black; padding: 8px; text-align: left;">'
        $HtmlTable = $HtmlTable -replace '<td>', '<td style="border: 1px solid black; padding: 8px;">'

        # Create the email body with the HTML table
        $Body = @"
<html>
<body>
    <p>Android and IOS Devices that have been inactive for over $daysInactive days have been removed. Below are the details:</p>
    $HtmlTable
</body>
</html>
"@

        # Send the email with the HTML body
        Send-MailMessage -Body $Body -Subject "Microsoft Entra ID Mobile Device - Cleanup Report" -To $toAddress -From $fromAddress -SmtpServer $serverAddress -BodyAsHtml
    }
}
catch {
    $ExceptionMessage = @()
    $ExceptionMessage += $error[0].Exception.Message
    $ExceptionMessage += ""
    $ExceptionMessage += "Sent from $env:computername"
    $ExceptionMessage += "Script Location: $($MyInvocation.MyCommand.Path)"
    Write-Error $error[0].Exception.Message
    Send-MailMessage -Body ($ExceptionMessage -join "`n") -From $fromAddress -To $toAddress -Subject "$emailSubject - Exception" -SmtpServer $serverAddress
    Write-Host "Error email sent"
}
finally {
    Write-Host "Done."
    Stop-Transcript
}
```
