---
thumb: "https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h21_14.png?w=440"
layout: post
title: "Free Disk Space Before a Windows Upgrade Task Sequence (SCCM)"
date: 2024-01-23
category: SCCM
excerpt_text: "Add a disk space check and a conditional cleanup script to your SCCM upgrade task sequence, using the _TS_CRDISK variable."
redirect_from:
  - /2024/01/23/check-and-clean-disk-during-upgrade-ts/
slug: fix-disk-space-sccm-upgrade-task-sequence
---

## Introduction

During large-scale Windows upgrade projects, disk space is often a blocking issue, especially when using Task Sequences.

In one of my recent projects, we faced multiple upgrade failures due to insufficient disk space on endpoints.

To address this, I implemented a disk check and cleanup process directly within the upgrade Task Sequence.

Here is how I implemented this safeguard:

## Step 1: The Readiness Check

First, I added a **Check Readiness** step named “Check Disk Space”. I configured it to ensure a minimum of **64000 MB** (approx. 64 GB) is available.

![First, I added a Check Readiness step named “Check Disk Space”](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h21_14.png)

Crucially, I enabled the **“Continue on error”** option in the Options tab. This ensures that if the disk space check fails (returning an error), the Task Sequence doesn’t stop; instead, it allows us to trigger the cleanup script in the next step.

![Crucially, I enabled the “Continue on error” option in the Options tab](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h21_57.png)

## Step 2: The Conditional Cleanup Script

I then created a second step using the **Run PowerShell Script** type, named “DiskCleanup”.

![I then created a second step using the Run PowerShell Script type, named “DiskCleanup”](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h22_28.png)

The Logic

To make this step “intelligent,” I used a built-in read-only Task Sequence variable: `_TS_CRDISK`.

- **1 (True):** The disk space check passed.
- **0 (False):** The disk space check failed.
- **Blank:** The check was never run.

In the **Options** tab of the DiskCleanup step, I added a condition so it only launches if **`_TS_CRDISK` equals “0”**.

![In the Options tab of the DiskCleanup step, I added a condition so it only launches if TSCRDISK equals “0”](https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/2024-01-16_17h22_56.png)

## The PowerShell Script

Here is the script I used to clear out common “junk” files (Temp folders, CCMCache, and Windows Update logs) to reach the required 64 GB of free space.

**Warning:** this script permanently deletes files (CCM cache, SoftwareDistribution, Temp folders, Prefetch and Recycle Bin). Test it on a pilot group first.

```powershell
<#
.SYNOPSIS
This script performs system cleanup tasks to free up disk space on your computer.

.DESCRIPTION
- Initiates a log for script output.
- Gathers disk space information before cleanup.
- Stops the Windows Update Service.
- Cleans the SCCM client cache (if present).
- Clears the Windows SoftwareDistribution folder.
- Clears the Windows Temp folder.
- Clears user Temp folders.
- Clears Temporary Internet Files.
- Clears system Temp and Prefetch.
- Removes the hidden recycling bin.
- Performs cleanup based on the PowerShell version.
- Cleans the Component Store.
- Cleans system files via Disk Cleanup.
- Waits for 5 minutes.
- Gathers disk space information after cleanup.
- Restarts the Windows Update Service.
- Records cleanup details in the Windows registry.

.PARAMETER DaysToDelete
Specifies the number of days before which files in temporary folders should be deleted. Default is 5 days.

.PARAMETER LogFile
Specifies the path for the transcript to be written. Default is 'C:\Temp\LOGS\DiskCleanup.log'.

.PARAMETER VerbosePreference
Specifies the verbosity level for script output. Default is 'Continue'.

.PARAMETER ErrorActionPreference
Specifies the error action preference. Default is 'SilentlyContinue'.
#>

#region Declare variables

    $MaxRetention = “92”

#endregion

Function main {
    ## Allows the use of -WhatIf
    [CmdletBinding(SupportsShouldProcess=$True)]

    param(
    ## Delete data older than $daystodelete
    [Parameter(Mandatory=$false,ValueFromPipelineByPropertyName=$true,Position=0)]
    $DaysToDelete = 5,

    ## LogFile path for the transcript to be written to
    [Parameter(Mandatory=$false,ValueFromPipelineByPropertyName=$true,Position=1)]
    $LogFile = (“C:\Temp\LOGS\”+”DiskCleanup”+’.log’),

    ## All verbose outputs will get logged in the transcript($logFile)
    [Parameter(Mandatory=$false,ValueFromPipelineByPropertyName=$true,Position=2)]
    $VerbosePreference = “Continue”,

    ## All errors should be withheld from the console
    [Parameter(Mandatory=$false,ValueFromPipelineByPropertyName=$true,Position=3)]
    $ErrorActionPreference = “SilentlyContinue”
    )

    ## Begin the timer
    $Starters = (Get-Date)

    ## Check $VerbosePreference variable, and turns -Verbose on
    Function global:Write-Verbose ( [string]$Message ) {
        if ( $VerbosePreference -ne ‘SilentlyContinue’ ) {
            Write-Host “$Message” -ForegroundColor ‘Green’
        }
    }

    Start-Transcript -Path $LogFile
    Write-Verbose “Start time: $starters”
    ## Writes a verbose output to the screen for user information
    Write-Host “Retrieving current disk percent free for comparison once the script has completed. ” -NoNewline -ForegroundColor Green

    ## Gathers the amount of disk space used before running the script
    $Before = Get-WmiObject Win32_LogicalDisk | Where-Object { $_.DriveType -eq “3” } | Select-Object SystemName,
    @{ Name = “Drive” ; Expression = { ( $_.DeviceID ) } },
    @{ Name = “Size (GB)” ; Expression = {“{0:N1}” -f ( $_.Size / 1gb)}},
    @{ Name = “FreeSpace (GB)” ; Expression = {“{0:N1}” -f ( $_.Freespace / 1gb ) } },
    @{ Name = “PercentFree” ; Expression = {“{0:P1}” -f ( $_.FreeSpace / $_.Size ) } } | Format-Table -AutoSize | Out-String
    Write-Host “[DONE]” -ForegroundColor Green -BackgroundColor Black

    $beforefreespace = Get-CimInstance -Class CIM_LogicalDisk | Where-Object {$_.DriveType -EQ “3” }| Select-Object @{Name=”Free Space(GB)”;Expression={$_.freespace/1gb}} |Out-String

    ## Stops the windows update service so that c:\windows\softwaredistribution can be cleaned up
    Get-Service -Name wuauserv | Stop-Service -Force -ErrorAction SilentlyContinue -WarningAction SilentlyContinue -Verbose
    Write-Host “Windows Update Service Stopped successfully” -ForegroundColor Green -BackgroundColor Black

    # Verify the cleaning of CCMCache.
    if (gwmi -namespace “root\ccm” -class “SMS_Client” -ea Stop){
        write-output “Starting CCM cache Cleanup…”
        # Specify Max Days For CCM Cache Entries

        # Connect To Resource Manager Com Object
        $SCCMClient = New-Object -ComObject UIResource.UIResourceMgr

        # Get SCCM Client Cache Directory Location
        $SCCMCacheDir = ($SCCMClient.GetCacheInfo().Location)

        # List All Applications Due In The Future Or Currently Running
        $PendingApps = $SCCMClient.GetAvailableApplications() | Where-Object { (($_.StartTime -gt (Get-Date)) -or ($_.IsCurrentlyRunning -eq “1”))}

        # Create List Of Applications To Purge From Cache
        $PurgeApps = $SCCMClient.GetCacheInfo().GetCacheElements() | Where-Object { ($_.ContentID -notin $PendingApps.PackageID) -and $((Test-Path -Path $_.Location) -eq $true) -and ($_.LastReferenceTime -lt (Get-Date).AddDays(- $MaxRetention)) }

        # Purge Apps No Longer Required
        foreach ($App in $PurgeApps){
            $SCCMClient.GetCacheInfo().DeleteCacheElement($App.CacheElementID)
        }

        # Clean Up Misc Directories
        $ActiveDirs = $SCCMClient.GetCacheInfo().GetCacheElements() | ForEach-Object { Write-Output $_.Location }
        Get-ChildItem -Path $SCCMCacheDir | Where-Object { (($_.PsIsContainer -eq $true) -and ($_.FullName -notin $ActiveDirs)) } | Remove-Item -Recurse -Force -Verbose
    }
    Write-Host “Deleted the SCCMCache entries which are no longer required and older than : $MaxRetention days” -ForegroundColor Green -BackgroundColor Black

    ## Deletes the contents of windows software distribution.
    Get-ChildItem “C:\Windows\SoftwareDistribution\*” -Recurse -Force -ErrorAction SilentlyContinue | Remove-Item -recurse -ErrorAction SilentlyContinue -Verbose
    Write-Host “The Contents of Windows SoftwareDistribution have been removed successfully! ” -NoNewline -ForegroundColor Green
    Write-Host “[DONE]” -ForegroundColor Green -BackgroundColor Black

    ## Deletes the contents of the Windows Temp folder.
    Get-ChildItem “C:\Windows\Temp\*” -Recurse -Force -Verbose -ErrorAction SilentlyContinue | Where-Object { ($_.CreationTime -lt $(Get-Date).AddDays( – $DaysToDelete)) } | Remove-Item -force -recurse -ErrorAction SilentlyContinue -Verbose
    Write-host “The Contents of Windows Temp have been removed successfully! ” -NoNewline -ForegroundColor Green
    Write-Host “[DONE]” -ForegroundColor Green -BackgroundColor Black

    ## Deletes all files and folders in user’s Temp folder older than $DaysToDelete
    ## Removes System and User Temp Files – lots of access denied will occur.
    Get-ChildItem “C:\users\*\AppData\Local\Temp\*” -Recurse -Force -ErrorAction SilentlyContinue | Where-Object { ($_.CreationTime -lt $(Get-Date).AddDays( – $DaysToDelete))} | Remove-Item -force -recurse -ErrorAction SilentlyContinue -Verbose
    Write-Host “The contents of `$env:TEMP have been removed successfully! ” -NoNewline -ForegroundColor Green
    Write-Host “[DONE]” -ForegroundColor Green -BackgroundColor Black

    ## Removes all files and folders in user’s Temporary Internet Files older than $DaysToDelete
    Get-ChildItem “C:\users\*\AppData\Local\Microsoft\Windows\Temporary Internet Files\*” -Recurse -Force -Verbose -ErrorAction SilentlyContinue | Where-Object {($_.CreationTime -lt $(Get-Date).AddDays( – $DaysToDelete))} | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue -Verbose
    Write-Host “All Temporary Internet Files have been removed successfully! ” -NoNewline -ForegroundColor Green
    Write-Host “[DONE]” -ForegroundColor Green -BackgroundColor Black

    ## Removes System Temp Files.
    ## Cleans up c:\windows\temp
    if (Test-Path $env:windir\Temp\) {
        Remove-Item -Path “$env:windir\Temp\*” -Force -Recurse -Verbose -ErrorAction SilentlyContinue
    }
    else {
        Write-Host “C:\Windows\Temp does not exist, there is nothing to cleanup. ” -NoNewline -ForegroundColor DarkGray
        Write-Host “[WARNING]” -ForegroundColor DarkYellow -BackgroundColor Black
    }

    ## Cleans up prefetch
    if (Test-Path $env:windir\Prefetch\) {
       Remove-Item -Path “$env:windir\Prefetch\*” -Force -Recurse -Verbose -ErrorAction SilentlyContinue
    }
    else {
        Write-Host “$env:windir\Prefetch\ does not exist, there is nothing to cleanup. ” -NoNewline -ForegroundColor DarkGray
        Write-Host “[WARNING]” -ForegroundColor DarkYellow -BackgroundColor Black
    }

    ## Removes the hidden recycling bin.
    if (Test-path ‘C:\$Recycle.Bin’){
        Remove-Item ‘C:\$Recycle.Bin’ -Recurse -Force -Verbose -ErrorAction SilentlyContinue
    }
    else {
        Write-Host “C:\`$Recycle.Bin does not exist, there is nothing to cleanup. ” -NoNewline -ForegroundColor DarkGray
        Write-Host “[WARNING]” -ForegroundColor DarkYellow -BackgroundColor Black
    }

    ## Turns errors back on
    $ErrorActionPreference = “Continue”

    ## Checks the version of PowerShell
    ## If PowerShell version 4 or below is installed the following will process
    if ($PSVersionTable.PSVersion.Major -le 4) {
        ## Empties the recycling bin, the desktop recycling bin
        $Recycler = (New-Object -ComObject Shell.Application).NameSpace(0xa)
        $Recycler.items() | ForEach-Object {
            ## If PowerShell version 4 or below is installed the following will process
            Remove-Item -Include $_.path -Force -Recurse -Verbose
            Write-Host “The recycling bin has been cleaned up successfully! ” -NoNewline -ForegroundColor Green
            Write-Host “[DONE]” -ForegroundColor Green -BackgroundColor Black
        }
    }
    elseif ($PSVersionTable.PSVersion.Major -ge 5) {
        ## If PowerShell version 5 is running on the machine the following will process
        Clear-RecycleBin -DriveLetter C:\ -Force -Verbose
        Write-Host “The recycling bin has been cleaned up successfully! ” -NoNewline -ForegroundColor Green
        Write-Host “[DONE]” -ForegroundColor Green -BackgroundColor Black
    }

    #Analyze WinSxS folder (Component Store Cleanup)
    write-output “Performing Windows Update cleanup”
    $CleanupimageArgs = “/online /cleanup-image /StartComponentCleanup”
    Try{
        $(Start-Process -FilePath C:\Windows\System32\Dism.exe -ArgumentList $CleanupImageArgs -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue |wait-process )
        write-output “ComponentStore Cleanup completed successfully”
    }
    Catch{
        write-output “ComponentStore Cleanup failed with error” $_.Exception.HResult, $_.Exception.Message
    }

    #System Files Cleanup using cleanmgr:

    write-output “Performing System Files Cleanup..”
    $CMGReg = “HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\VolumeCaches”
    $Sub = Get-ChildItem -path $CMGReg
    Foreach($path in $Sub.pspath){
        If($path -notlike “*Content Indexer Cleaner” -and $path -notlike “*Delivery Optimization Files” -and $path -notlike “*Device Driver Packages” -and $path -notlike “*GameNewsFiles” -and $path -notlike “*GameStatisticsFiles” -and $path -notlike “*GameUpdateFiles” -and $path -notlike “*Windows Defender” -and $path -notlike “*DownloadsFolder” -and $path -notlike “*Update Cleanup” -and $path -notlike “*Offline Pages Files”){
        New-ItemProperty -Path $path -Name “StateFlags0999” -PropertyType DWORD -Value ‘2’ -Force | Out-Null
        }
    }

    $CleanerRunArgs = “/SAGERUN:999”
    Try{
        $(Start-Process -FilePath C:\Windows\System32\cleanmgr.exe -ArgumentList $CleanerRunArgs -WindowStyle Hidden -ErrorAction Stop)
        write-output “System Files Cleanup completed successfully”
        $global:ReturnCode = 0
    }
    Catch{
        write-output “System Files Cleanup completed with error” $_.Exception.HResult, $_.Exception.Message
        $global:ReturnCode = $_.Exception.HResult
    }

    ## Sleep for 5minutes
    Write-Output “Wait 5minutes for completion of Systemfiles Cleanup”
    start-sleep -s 300

    ## Gathers disk usage after running the cleanup.
    $After = Get-WmiObject Win32_LogicalDisk | Where-Object { $_.DriveType -eq “3” } | Select-Object SystemName,
    @{ Name = “Drive” ; Expression = { ( $_.DeviceID ) } },
    @{ Name = “Size (GB)” ; Expression = {“{0:N1}” -f ( $_.Size / 1gb)}},
    @{ Name = “FreeSpace (GB)” ; Expression = {“{0:N1}” -f ( $_.Freespace / 1gb ) } },
    @{ Name = “PercentFree” ; Expression = {“{0:P1}” -f ( $_.FreeSpace / $_.Size ) } } | Format-Table -AutoSize | Out-String

    $afterfreespace = Get-CimInstance -Class CIM_LogicalDisk | Where-Object {$_.DriveType -EQ “3” }| Select-Object @{Name=”Free Space(GB)”;Expression={$_.freespace/1gb}} |Out-String

    ## Restarts wuauserv
    Get-Service -Name wuauserv | Start-Service -ErrorAction SilentlyContinue -WarningAction SilentlyContinue -Verbose

    ## Stop timer
    $Enders = (Get-Date)
    Write-Verbose “End time: $Enders”

    ## Calculate amount of seconds your code takes to complete.
    Write-Verbose “Elapsed Time: $(($Enders – $Starters).totalseconds) seconds”

    ## Sends hostname to the console for ticketing purposes.

    Write-Host (Hostname) -ForegroundColor Green

    ## Sends the date and time to the console for ticketing purposes.
    Write-Host (Get-Date | Select-Object -ExpandProperty DateTime) -ForegroundColor Green

    ## Sends the disk usage before running the cleanup script to the console for ticketing purposes.
    Write-Verbose “Before: $Before”

    ## Sends the disk usage after running the cleanup script to the console for ticketing purposes.
    Write-Verbose “After: $After”

    $regRoot = “HKLM:\SOFTWARE\CMD\DiskCleanup”
    $installDate = (Get-Date -Format “yyyy-MM-dd HH:mm:ss”)
    $objScriptTime = New-Object -ComObject WbemScripting.SWbemDateTime
    $objScriptTime.SetVarDate($installDate)
    $installDateDMTF = $objScriptTime.Value

    ## Cleans up existing registry entry of DiskCleanup
    if (Test-Path $regroot) {
    Remove-Item -Path “$regroot” -Force -Recurse -Verbose -ErrorAction SilentlyContinue
    } else {
    Write-Host “No Diskcleanup registry found” -NoNewline -ForegroundColor DarkGray
    Write-Host “[WARNING]” -ForegroundColor DarkYellow -BackgroundColor Black
    }

    md $regRoot -Force

    New-ItemProperty $regRoot -Name “InstallDate” -Value $installDate -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “InstallDateDMTF” -Value $installDateDMTF -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “Language” -Value “EN” -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “ProductName” -Value “DiskCleanup” -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “Vendor” -Value “xyz.org” -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “Version” -Value “1.0” -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “Status” -Value “$global:ReturnCode” -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “BeforeCleanup” -Value “$beforefreespace” -PropertyType “String” -Force
    New-ItemProperty $regRoot -Name “AfterCleanup” -Value “$afterfreespace” -PropertyType “String” -Force

    ## Completed Successfully!
    Write-Host (Stop-Transcript) -ForegroundColor Green
}

main
```
