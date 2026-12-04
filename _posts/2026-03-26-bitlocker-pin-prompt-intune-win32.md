---
layout: post
title: "Forcing a BitLocker PIN Prompt via Microsoft Intune"
date: 2026-03-26
category: Intune
excerpt_text: "Intune has no built-in pop-up to make users create a BitLocker PIN. Here is how to trigger one with a Win32 app and ServiceUI.exe."
slug: bitlocker-pin-prompt-intune-win32
cover: https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-2.jpg
cover_alt: "Intune Win32 app program settings with the ServiceUI install command"
---

## Introduction

By design, Intune does not have a built-in “pop-up” mechanism to force users to create a PIN. While you can set a policy to require a PIN, the Windows OS itself doesn’t automatically trigger a user-facing wizard to set one up just because a policy arrived. To bridge this gap, we can use a Win32 app to trigger a custom interface.

Download the script from [GitHub](https://github.com/mfatouaki/Powershell-Scripts/blob/d3563ae2ebe9734a3dfb42bfff0d064758222da8/Intune/Set-BitlockerStartupPIN.zip).

---

## Step 1: Configure BitLocker Policy

First, ensure your Intune configuration profile is set to allow the use of a PIN with the TPM.

- **Configure TPM startup PIN:** Set to “Allow startup PIN with TPM”.
- **Configure TPM startup:** Set to “Allow TPM”.

![Configure TPM startup: Set to “Allow TPM”](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image.jpg)

## Step 2: Create the Win32 App Program

To ensure the PIN prompt appears in the user’s interactive session rather than the background, we use **ServiceUI.exe**.

- **Install command:** ServiceUI.exe -process:explorer.exe Install.bat.
- **Install behavior:** Set to **System**.
- **Device restart behavior:** App install may force a device restart.

![Device restart behavior: App install may force a device restart](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-2.jpg)

## Requirements and Detection Rules

To target the right devices and ensure the prompt only appears when needed, configure the requirements and detection logic.

### Requirements

- **Operating System:** Minimum of **Windows 11 24H2**.
- **Requirement Script:** Use Set-BitlockerStartupPIN_REQ.ps1 to verify the device is ready for a PIN.

![Requirement Script: Use Set-BitlockerStartupPINREQ.ps1 to verify the device is ready for a PIN](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-10.png)

### Detection Rules

The app will consider itself “Installed” once a specific tag file is created after the user sets their PIN.

- **Path:** C:\Temp\AppLogs\Bitlocker.
- **File or folder:** BitLockerSetupComplete.tag.
- **Detection method:** File or folder exists.

![Detection method: File or folder exists](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-1-1.jpg)

---

## The End Result

Once deployed, the user will see a branded “BitLocker PIN Configuration” window. This interface guides the user to enter a PIN that meets complexity requirements (e.g., at least 7 numeric digits).

![Once deployed, the user will see a branded “BitLocker PIN Configuration” window](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-1.jpg)
