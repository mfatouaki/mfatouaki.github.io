---
layout: post
title: "Microsoft Defender for Endpoint: Deployment Guide"
date: 2026-12-03
category: Security
excerpt_text: "Deploy Defender for Endpoint on Windows: prerequisites, onboarding with Intune or a script, security policies, antivirus migration, daily operations and troubleshooting."
slug: microsoft-defender-for-endpoint-deployment-guide
cover: https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-enforcement-scope.png
cover_alt: "Defender portal, Endpoints settings: enforcement scope for configuration management"
---

This guide shows how to deploy Microsoft Defender for Endpoint (MDE) on Windows: prerequisites, initial settings, onboarding, security policies, migration from a third-party antivirus, daily operations and troubleshooting.

> **Note:** this guide is based on a deployment done in 2023. Portal names, menus, supported versions and default values may be different today (for example, Microsoft 365 Defender is now the Microsoft Defender portal). Key technical points were checked against Microsoft documentation in December 2026. Test on a pilot group first.

## 1. Prerequisites

| Plan | Main capabilities |
|---|---|
| Defender for Endpoint Plan 1 (included in Microsoft 365 E3) | Next-generation antivirus, attack surface reduction, some manual response actions (such as antivirus scan and device isolation) |
| Defender for Endpoint Plan 2 (included in Microsoft 365 E5) | Plan 1, plus EDR, automated investigation, live response and vulnerability management |

This guide uses Plan 2 features. For servers, use Defender for Servers (Defender for Cloud) or a Defender for Endpoint server license.

- Admin access to the Microsoft Defender portal and the Intune admin center.
- For the Intune method: devices enrolled in Intune.
- For the script method: local administrator rights on the device.
- Network: allow the Defender for Endpoint service URLs on your proxy and firewall.
- Devices up to date, including Defender security intelligence updates.
- If a GPO disables Microsoft Defender Antivirus, remove the onboarded devices from this GPO.

## 2. Initial settings

Do this before onboarding devices. In the Defender portal, go to **Settings > Endpoints > Advanced features**. This is the baseline I used:

| Feature | Value |
|---|---|
| Automated Investigation | On |
| Live Response (devices and servers) | On |
| Live Response unsigned script execution | On (only if you really need it: it increases risk) |
| Enable EDR in block mode | On |
| Automatically resolve alerts | On |
| Custom network indicators | On |
| Tamper protection | On |
| Web content filtering | On |
| Download quarantined files | On |
| Microsoft Defender for Cloud Apps | On |
| Microsoft Intune connection | On |
| Device discovery | On |

Then, in the Intune admin center, go to **Endpoint security > Microsoft Defender for Endpoint** and allow Defender for Endpoint to enforce Endpoint Security configurations.

Devices that are onboarded but not enrolled in Intune can also receive endpoint security policies (security settings management). Intune enrolled devices do not use this channel. Be careful with domain controllers, and note that non-persistent VDI is not supported. To enable it, configure **Settings > Endpoints > Enforcement scope**. To test first, apply it only to devices tagged `MDE-Management`.

![Defender for Endpoint: enforcement scope](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-enforcement-scope.png)

## 3. Onboarding

Use Intune for managed devices, and the local script for tests or a few devices.

### Method 1: Onboard with Intune

1. In the Intune admin center, go to **Endpoint security > Endpoint detection and response**.

   ![Defender for Endpoint onboarding, step 1](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-01.png)

2. Select **Create Policy**.

   ![Defender for Endpoint onboarding, step 2](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-02.png)

3. Choose the **Windows** platform and the **Endpoint detection and response** profile, then select **Create**. Enter a name and a description.

   ![Defender for Endpoint onboarding, step 3](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-03.png)

4. In the configuration settings, set the client configuration package type to **Auto from connector** (this option is not visible in the older screenshot below). Then configure sample sharing as your organization requires.

   ![Defender for Endpoint onboarding, step 5](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-05.png)

5. Assign the policy. Start with a pilot device group before you target more devices. (The next two screenshots come from the older configuration profile template; the steps are similar.)

   ![Defender for Endpoint onboarding, step 6](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-06.png)

6. Review the settings and select **Create**.

   ![Defender for Endpoint onboarding, step 8](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-08.png)

### Method 2: Onboard with a local script

This method is for tests or a small number of devices (up to 10).

1. In the Defender portal, go to **Settings > Endpoints**.

   ![Defender for Endpoint onboarding, step 10](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-10.png)

2. Open **Onboarding**, select the operating system, choose **Local Script** and download the onboarding package.

   ![Defender for Endpoint onboarding, step 11](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-11.png)

3. Extract the package. Open Command Prompt with **Run as administrator**.

   ![Defender for Endpoint onboarding, step 12](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-12.png)

4. Go to the folder of the script and run `WindowsDefenderATPLocalOnboardingScript.cmd`.

   ![Defender for Endpoint onboarding, step 13](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-13.png)

5. Answer the prompts (`Y` in the version shown below) and wait for the success message. Microsoft recommends this script for 10 devices or less.

   ![Defender for Endpoint onboarding, step 14](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-14.png)

### Check the result

On the device, check that the Defender for Endpoint service (Sense) is running: `sc query sense`

In the Defender portal, open the device list. The device should appear with the status **Onboarded**. This can take some time.

![Defender for Endpoint onboarding, step 15](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-onboarding-15.png)

To generate a test alert, create the folder `C:\test-MDATP-test`, then run Microsoft's detection test in an administrator Command Prompt. The window closes automatically, and an alert should appear in the portal after about 10 minutes:

```powershell
powershell.exe -NoExit -ExecutionPolicy Bypass -WindowStyle Hidden $ErrorActionPreference = 'silentlycontinue';(New-Object System.Net.WebClient).DownloadFile('http://127.0.0.1/1.exe', 'C:\test-MDATP-test\invoice.exe');Start-Process 'C:\test-MDATP-test\invoice.exe'
```

### Servers: Azure Arc

For servers outside Azure, one option (the one planned in this project) is to connect them with Azure Arc and protect them with Defender for Cloud. Main requirements of the Azure Connected Machine agent:

- **Role:** Azure Connected Machine Onboarding or Contributor on the resource group to onboard servers (Azure Connected Machine Resource Administrator to read, modify and delete them).
- **Resource providers registered:** Microsoft.HybridCompute, Microsoft.GuestConfiguration, Microsoft.HybridConnectivity (and Microsoft.AzureArcData for SQL Server).
- **Windows:** the PowerShell execution policy must not be AllSigned.
- **Linux:** systemd, wget and openssl (plus gnupg on Debian based systems).
- Outbound HTTPS access to the Azure Arc endpoints.

## 4. Security policies in Intune

Most settings are in **Endpoint security**: create a policy, choose the platform and profile, configure the settings, then assign it to a pilot group before a wider deployment.

### Defender for Endpoint security baseline

Go to **Endpoint security > Security baselines > Microsoft Defender for Endpoint baseline > Create profile**. I used it for Credential Guard, device installation, DMA Guard and SmartScreen. Some SmartScreen settings in older baselines target the retired Microsoft Edge Legacy.

![Defender for Endpoint: credential guard](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-credential-guard.png)

> **Warning:** with UEFI lock, Credential Guard cannot be disabled remotely. To keep a remote rollback, choose *Enabled without lock*. Since Windows 11 22H2, eligible devices have Credential Guard enabled by default, without UEFI lock.

![Defender for Endpoint: device installation](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-device-installation.png)

![Defender for Endpoint: dma guard](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-dma-guard.png)

![Defender for Endpoint: smartscreen](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-smartscreen.png)

### Antivirus

**Endpoint security > Antivirus**, profile **Microsoft Defender Antivirus**. Main values:

| Setting | Value |
|---|---|
| Real-time, behavior, script and email scanning | Allowed |
| Cloud protection | Allowed, block level High, extended timeout 20 seconds |
| PUA protection | On (block) |
| Network protection | Block mode |
| Scheduled scan | Full scan on Friday |
| Average CPU load factor | 50 |
| Security intelligence update interval | Every hour |
| Sample submission | Send safe samples automatically |
| Local admin merge | Disabled |
| Threat remediation (all severities) | Quarantine |
| Cleaned malware retention | 60 days |

![Defender for Endpoint: antivirus settings](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-antivirus-settings.png)

### Firewall

**Endpoint security > Firewall**, profile **Microsoft Defender Firewall**. Enable the firewall for the Domain, Private and Public profiles, block inbound connections by default and allow outbound connections. Before disabling local rule merge, list the inbound rules your applications need (see Troubleshooting).

![Defender for Endpoint: firewall settings](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-firewall-settings.png)

### Attack surface reduction (ASR) rules

**Endpoint security > Attack surface reduction**, profile **Attack Surface Reduction Rules**.

- Microsoft's three standard protection rules (vulnerable signed drivers, LSASS credential stealing, WMI event subscription) can usually go to Block without long testing.
- Test the other rules in Audit mode first, check the events, then move to Block or Warn.
- If you use Configuration Manager: its client relies on WMI. Do not apply the PSExec/WMI rule to these devices, and test the WMI persistence rule in Audit mode first.
- The prevalence, age or trusted list rule needs cloud-delivered protection.
- If LSA protection is already enabled, the LSASS rule is not required.

This was the target configuration:

| Rule | Mode |
|---|---|
| Block abuse of exploited vulnerable signed drivers | Block |
| Block Adobe Reader from creating child processes | Block |
| Block all Office applications from creating child processes | Block |
| Block credential stealing from LSASS | Block |
| Block executable content from email client and webmail | Block |
| Block executable files unless they meet a prevalence, age or trusted list criterion | Block |
| Block execution of potentially obfuscated scripts | Block |
| Block JavaScript or VBScript from launching downloaded executable content | Block |
| Block Office applications from creating executable content | Block |
| Block Office applications from injecting code into other processes | Block |
| Block Office communication applications from creating child processes | Block |
| Block persistence through WMI event subscription | Block |
| Block untrusted and unsigned processes that run from USB | Block |
| Block Win32 API calls from Office macros | Block |
| Use advanced protection against ransomware | Block |
| Block process creations from PSExec and WMI commands | Audit |

![Defender for Endpoint: asr rules](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-guide-asr-rules.png)

Exploit protection (with a preconfigured XML file), app and browser isolation and web protection are configured in the same menu.

### Web content filtering

In the Defender portal, I blocked these categories: adult content, streaming media and downloads, legal liability categories (such as hacking, illegal software or weapons), games and parked domains. Adapt this to your company rules.

## 5. Migration from a third-party antivirus

- **Windows 10 and 11:** when the device is onboarded and another antivirus is registered, Microsoft Defender Antivirus switches to passive mode automatically. After you uninstall the other antivirus, it returns to active mode.
- **Windows Server:** passive mode is not automatic. To keep another antivirus, set this registry value before onboarding the server:

```bat
reg add "HKLM\SOFTWARE\Policies\Microsoft\Windows Advanced Threat Protection" /v ForceDefenderPassiveMode /t REG_DWORD /d 1 /f
```

To check the current mode on a device, run this in PowerShell:

```powershell
Get-MpComputerStatus | Select-Object AMRunningMode
```

Typical values: `Normal` (active), `Passive Mode` or `EDR Block Mode`.

## 6. Daily operations

### General settings

- **Data retention:** Defender data is retained for 180 days. Advanced hunting queries cover the last 30 days. The data storage location cannot be changed without offboarding and starting again.

  ![Defender for Endpoint: data retention](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-data-retention.png)

- **Email notifications:** for alerts and vulnerabilities. I sent High severity alerts to the security team.
- **Device groups:** they set the automation level. A device belongs to only one group: the highest ranked group that matches.
- **Automation level:** I used *Full – remediate threats automatically*, which Microsoft recommends. Semi-automated levels require approval for some or all actions.

![Defender for Endpoint: automation levels](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-automation-levels.png)

![Defender for Endpoint: add device group](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-add-device-group.png)

![Defender for Endpoint: device groups](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-device-groups.png)

### Incidents and alerts

1. Open **Incidents & alerts** and select the incident.

   ![Defender for Endpoint: incident details](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-incident-details.png)

2. Assign it, then set the status, classification, determination and a comment.

   ![Defender for Endpoint: manage incident](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-manage-incident.png)

3. Review the alerts and impacted devices. You can link an alert to another incident.

   ![Defender for Endpoint: link alert](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-link-alert.png)

4. For known false positives, create a suppression rule (now called alert tuning, under **Settings > Microsoft Defender XDR > Rules**) with the smallest possible scope.

   ![Defender for Endpoint: suppression rule](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-suppression-rule.png)

### Response actions on a device

| Action | Use |
|---|---|
| Isolate device | Cut network access; the device stays connected to Defender. You can allow Outlook and Teams, and release the isolation later |
| Run antivirus scan | Start a scan remotely |
| Collect investigation package | Download forensic data from the Action center |
| Restrict app execution | Only files signed by Microsoft can run |
| Live response | Remote shell to investigate (type `help` to list commands) |
| Device value | Mark critical assets, such as domain controllers or VIP devices, as High |
| Exclude device | Remove duplicate or retired devices from vulnerability views |
| Troubleshooting mode | Local admins can temporarily change protected antivirus settings, including tamper protection. It can take up to 15 minutes to start and ends after 4 hours (maximum 8 hours per device per day), then policy settings come back |

![Defender for Endpoint: response actions](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-response-actions.png)

![Defender for Endpoint: isolate device](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-isolate-device.png)

![Defender for Endpoint: collect package](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-collect-package.png)

![Defender for Endpoint: action center](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-action-center.png)

![Defender for Endpoint: live response](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-live-response.png)

### Vulnerability management

1. Check the dashboard and the exposure score.

   ![Defender for Endpoint: vulnerability dashboard](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-vulnerability-dashboard.png)

2. Open a recommendation and select **Request remediation**. You can create a security task for Intune.

   ![Defender for Endpoint: security recommendations](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-security-recommendations.png)

   ![Defender for Endpoint: request remediation](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-request-remediation.png)

3. The Intune admin accepts the task in **Endpoint security > Security tasks**.
4. After the fix, mark the activity as completed. Use **Inventories**, **Weaknesses** and **Event timeline** to follow the results.

   ![Defender for Endpoint: remediation activities](https://mfatouaki.wordpress.com/wp-content/uploads/2026/12/mde-ops-remediation-activities.png)

## 7. Troubleshooting

Real issues found during the pilot:

| Problem | Cause | Solution |
|---|---|---|
| Some Microsoft Teams features are blocked | Firewall | Create an inbound allow rule for Teams |
| VPN client cannot connect from a public network | Local admin merge disabled on the Public firewall profile | Create an inbound rule for the DHCP client: UDP, local port 68, remote port 67, program `svchost.exe`, service `dhcp` |
| RDP connections to devices are blocked | Firewall | Create an inbound rule for TCP 3389, limit the allowed remote addresses and assign it only to a dedicated group |
| An internal application (Python executable) is blocked | ASR rule on prevalence, age or trusted list | Add a per-rule exclusion for this executable only |

### Warnings

- The onboarding package is specific to your tenant. Do not share it or publish it.
- Use one onboarding method per device to avoid policy conflicts.
- Deploy new policies to a pilot group and test your business applications.
- Keep firewall rules and ASR exclusions as limited as possible.

## Microsoft documentation

- Onboard with a local script
- Run a detection test
- Security settings management
- ASR rules reference
- Configure Credential Guard
- Passive mode
- Automation levels
- Response actions on a device
- Troubleshooting mode
- Data storage and retention
- Azure Connected Machine agent prerequisites
