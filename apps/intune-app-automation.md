---
layout: project-doc
title: "Intune App Automation: Documentation"
permalink: /apps/intune-app-automation/
excerpt_text: "How to use Intune App Automation to keep third-party Win32 apps up to date in Intune: connection, catalogue, groups, publication, the close-apps prompt, reporting and scheduled runs."
og_image: /assets/img/og/intune-app-automation.png
seo_title: "Intune App Automation: free third-party app patching for Intune"
app_name: "Intune App Automation"
app_version: "1.0.0-beta.1"
app_repo: "https://github.com/mfatouaki/Intune-App-Automation"
app_download: "https://github.com/mfatouaki/Intune-App-Automation/releases"
app_screenshot: /assets/img/intune-app-automation/applications.png
---

Intune does not update third-party apps on its own. For every new Chrome, 7-Zip or Notepad++ version, someone has to download the installer, build the `.intunewin`, write the detection rule and assign the groups again. [Intune App Automation](https://github.com/mfatouaki/Intune-App-Automation) does this work for you. You configure an app once. The tool then finds each new version, checks the installer, packages it and publishes it to Intune with the same settings.

This guide covers the whole workflow, from the first connection to scheduled runs.

> **Status: public preview (1.0.0-beta.1).** The app is still being tested. Try it in a test tenant or a pilot group first, and report problems in [GitHub Issues](https://github.com/mfatouaki/Intune-App-Automation/issues).

<img src="/assets/img/intune-app-automation/applications.png" alt="Applications page with three managed apps, their Intune and available versions, management mode and status." width="1280" height="800">

## How it works

1. **Find** the latest version from WinGet, GitHub releases, a vendor JSON feed or a local/SMB folder.
2. **Verify** the installer: SHA-256 from a trusted source, a valid Authenticode signature and an approved download host.
3. **Package** it as `.intunewin` with a real detection rule: MSI codes, file version or registry.
4. **Publish** it to Intune with Microsoft Graph, using the same groups and settings as before.

It is a portable Windows app. There is no server, no device agent and nothing to install. Everything stays in one folder on an admin workstation.

## What you need

- Windows 10 or 11, Windows PowerShell 5.1 and .NET Framework 4.8.
- An Entra ID App Registration with two Graph **application** permissions: `DeviceManagementApps.ReadWrite.All` and `Group.Read.All`, with administrator consent.
- An Intune test group for the first publications.

## 1. Download and verify

[Releases](https://github.com/mfatouaki/Intune-App-Automation/releases) offers two downloads, each with a `.sha256` file:

- **`IntuneAppAutomation-1.0.0-beta.1.exe`**: a single file. Double-click it. It unpacks itself to `%LOCALAPPDATA%\IntuneAppAutomation\app` and keeps your settings there when you update.
- **`Intune-App-Automation-1.0.0-beta.1.zip`**: extract it to a short path such as `C:\IntuneUpdates`, then start `IntuneAppAutomation.exe`. Use it if SmartScreen blocks the single file, or if you want to see every file.

Check the hash before you run it, and compare it with the `.sha256` file:

```powershell
Get-FileHash .\IntuneAppAutomation-1.0.0-beta.1.exe -Algorithm SHA256
```

The preview is not code-signed yet, so Windows may show *Windows protected your PC*. Once the hash matches, choose **More info → Run anyway**.
## 2. Connect to Intune

You have two options:

- **Create the App Registration with the script.** Open an elevated PowerShell in the extracted folder and run `.\New-AppRegistration.ps1`. It creates a non-exportable certificate and an app with only the two permissions above. It also grants consent and fills in the connection settings. Your account must be allowed to grant consent for application permissions.
- **Use an existing App Registration.** Open **Connection** and enter the tenant ID, the client ID and the certificate thumbprint, or a client secret with its expiry date.

Click **Verify connection**. **Read groups** loads your Entra groups so you can pick them by name later.

<img src="/assets/img/intune-app-automation/connection.png" alt="Connection page with tenant ID, client ID, authentication method, secret expiry and the installer verification option." width="1280" height="800">

The secret is protected by Windows (DPAPI) for the account that saves it. For scheduled runs, save it under the task account.

### Installer verification

Some vendors ship unsigned installers. 7-Zip is one of them. By default the app refuses them. The **Installer verification** box, at the bottom of **Connection**, lets you accept an unsigned installer when its SHA-256 matches the official WinGet manifest. This option is off by default and stored only on this machine, for this Windows account. A catalogue import cannot change it. An installer with a signature that is present but invalid is always rejected.

## 3. Add an application

Click **Add application**. A wizard guides you in four steps.

**Application.** Search the catalogue of 5,410 ready-made profiles. A profile marked *Complete* already contains the silent switches, the detection rule and the signer policy. You can also create a **Custom app**.

<img src="/assets/img/intune-app-automation/add-application.png" alt="Add application wizard, step 2: catalogue search for Google Chrome with the selected profile details." width="1280" height="800">

**Groups.** Choose a group read from Intune, or paste a group ID. Then set the intent: **required**, **available** or **uninstall**. Groups can also be excluded.

<img src="/assets/img/intune-app-automation/add-groups.png" alt="Add application wizard, step 3: a pilot group added with the required intent." width="1280" height="800">

**Summary.** Choose how the app is managed:

| Mode | What happens |
|---|---|
| **Paused** | The app stays configured. No checks, no publication. |
| **Check only** | New versions are found and shown, but nothing is published. |
| **Automatic** | New versions are packaged and published to the included groups. Requires at least one included group. |

<img src="/assets/img/intune-app-automation/add-summary.png" alt="Add application wizard, step 4: summary with Automatic management selected." width="1280" height="800">

**Save application** stores the app. It does not download or publish anything. **Cancel** discards the draft.

## 4. Review the settings (optional)

Catalogue profiles work as they are. To change something, select the app and open **Configure** from its row menu. The editor has six tabs:

- **Application**: name, publisher, source (WinGet ID, GitHub repository, feed URL or folder).
- **Deployment**: groups and intents, end-user notifications, deadline and restart grace period.
- **Packaging**: installer type, silent arguments, uninstall method, detection rule, ZIP setups, MST transforms and MSP patches.
- **Advanced**: architecture (x64, x86, ARM64), minimum Windows version, restart behaviour, *update only* mode, uninstall of the previous version, icon and dependencies.
- **User experience**: the optional close-apps prompt (see below).
- **Cleanup**: how many old local packages and old Intune versions to keep. Off by default.

<img src="/assets/img/intune-app-automation/editor-deployment.png" alt="Application editor, Deployment tab, with a pilot group assigned as required." width="740" height="820">

<img src="/assets/img/intune-app-automation/editor-packaging.png" alt="Application editor, Packaging tab, with installer type, silent arguments, uninstall strategy and detection." width="740" height="820">

### Versions, supersedence and dependencies

Each new version is published as a new Win32 app that **supersedes** the previous one, with the same groups. Devices that have the old version receive the update; nothing is deleted in Intune. In **Advanced**, **Uninstall the superseded version before installing the update** decides how the update is applied: off (default), the new version installs over the old one; on, Intune removes the old version first. Turn it on only for apps that cannot upgrade in place.

An app can also need another one, for example a runtime before the main app. In **Advanced â†’ Dependencies**, select the other configured application by name and choose **Add selected application**:

- The tool follows the newest confirmed Intune version of that dependency. When the dependency gets an update, apps set to **Automatic** that use it are linked to the new version, without packaging them again. Apps in **Paused** or **Check only** are left as they are.
- **Auto install** makes Intune install the dependency if it is missing. Without it, Intune only checks that the dependency is present.
- The dependency must already be published, in the same installation context (system or user). Circular or duplicate dependencies are refused, and you cannot remove an app that another one depends on.
- You can also enter the ID of a Win32 app published outside the tool. That link stays fixed.
## 5. Check and publish

Back on **Applications**, use the two main buttons:

- **Check for updates** reads the latest versions from the sources, and compares them with Intune once the connection is verified. Nothing is downloaded.
- **Publish to Intune (N apps)** downloads, verifies, packages and publishes the apps set to **Automatic**. The number tells you how many apps it covers. If the button is disabled, a hint explains what is missing: an Automatic app with an included group.

Results appear in the **Status** column:

- **Published**: a new Win32 app was created and assigned.
- **Up to date**: this version is already in Intune. Nothing is downloaded and no duplicate is created.
- **Error**: the reason and the action to take are in the details.

A setting changed on an app whose version is already in Intune, such as the programs to close, applies to the **next** version.

**Advanced actions** contains the less common tools:

<img src="/assets/img/intune-app-automation/advanced-actions.png" alt="Applications page with Advanced actions expanded: Compare with Intune, Download and package, Reconcile publication, Version safety, Manage catalogue, Import JSON, Configure selected and Remove selected." width="1280" height="800">

- **Compare with Intune**: read the versions in Intune and compare them with the sources. Nothing is downloaded.
- **Download and package**: build the package locally without publishing it. Use it to test.
- **Reconcile publication**: after a lost connection or an interrupted run, read Intune to confirm what was really published. It does not write anything again.
- **Version safety**: review profile changes, block a bad version and restore earlier assignments.

## 6. The close-apps prompt (optional)

An installer can fail if the app is open. In **Configure → User experience**, list the programs to close, for example `7zFM.exe`, then turn on the user dialogs. During installation, if one of these programs is running, the user sees one notification:

<img src="/assets/img/intune-app-automation/close-apps-prompt.png" alt="End-user notification for 7-Zip 26.06 listing 7zfm.exe, with Snooze Install and Close All and Install buttons and a countdown." width="480" height="555">

- **Close All and Install** closes the listed programs and continues. Unsaved work in them can be lost.
- **Snooze Install** postpones the installation. Intune makes the next attempt.
- The deferral can be unlimited, limited to a number of attempts or limited to a number of days. When the limit is reached, Snooze disappears.
- When the countdown ends (105 minutes by default), the app either defers on behalf of the user or closes the programs and installs.

<img src="/assets/img/intune-app-automation/editor-user-experience.png" alt="User experience tab with dialogs enabled, 7zFM.exe as the program to close and the notify mode." width="740" height="820">

Other modes are available when a listed program is running: **perform** (install anyway), **skip** (retry later, no prompt) and **close** (close the programs without a prompt). If no listed program is running, the installation starts immediately with no prompt. The prompt therefore needs at least one program in the list, and the app refuses to save without one. **Preview notification** shows the prompt on your own screen without installing or closing anything. Intune still handles retries and restarts.

## 7. The catalogue

**Advanced actions → Manage catalogue** opens the full catalogue. Here you can create or edit profiles, import JSON profiles, import from an API URL and export complete profiles. **Refresh from WinGet** updates the WinGet-based profiles.

<img src="/assets/img/intune-app-automation/catalogue.png" alt="Application catalogue window with 5,410 complete profiles and a search for Firefox." width="1150" height="760">

## 8. Activity and reporting

**Activity** lists every check, package, publication and error, newest first. **Open logs** opens the detailed run files.

<img src="/assets/img/intune-app-automation/activity.png" alt="Activity page listing publications, up-to-date checks and errors, newest first." width="1280" height="800">

**Reporting** summarises the last 7 or 30 days: apps checked, updates published and items that need attention, with the recommended action for each one. You can export it as HTML or CSV. **Preview email** opens the email report locally. Sending by Microsoft 365 email is optional and off by default. Saving, previewing and exporting never send anything.

<img src="/assets/img/intune-app-automation/reporting.png" alt="Reporting page with counters for apps checked, updates published and items needing attention, and the result history." width="1280" height="800">

### Email reports (optional)

The tool can email a report after each run that changed something or hit an error. Quiet runs, where everything is up to date, send nothing. It is off by default, and **Preview email**, export and Save never send anything.

1. Choose a sender mailbox, for example `updates@contoso.com`.
2. Ask an Exchange Online administrator to allow your App Registration to send **only** from that mailbox, with Exchange **Application RBAC** (role *Application Mail.Send*, scoped to the mailbox). Do not add the tenant-wide `Mail.Send` permission in Entra: it would let the app send as any mailbox. The commands are in the [reporting documentation](https://github.com/mfatouaki/Intune-App-Automation/blob/main/docs/REPORTING.md#microsoft-365-permissions).
3. In **Reporting â†’ Microsoft 365 email reports**, enter the sender, the recipients separated by semicolons and a 7 or 30 day recap.
4. Turn on **Send reports after changes or errors** and save.

The report uses the same tenant and App Registration as the updates, with no extra password. It lists the changes, the old and new versions, the groups and deadlines, the errors and what to do about them. The status shows **Accepted** when Microsoft 365 took the message; check the sender's Sent Items if a report seems missing. A run is never emailed twice, and an email problem never cancels an update.
## 9. Run it on a schedule

The **Automation** page exports a Windows Task Scheduler task that runs the publication every N hours, even when the app is closed. Use a service account. Give it batch-logon rights, read access to the app folder and write access to the `state` folder. Then save the secret under that same account, or give it access to the certificate private key.

<img src="/assets/img/intune-app-automation/automation.png" alt="Automation page with the task account, the interval in hours, the export button and the generated run command." width="1280" height="800">

## 10. Update Intune App Automation

When a new version is released on [GitHub](https://github.com/mfatouaki/Intune-App-Automation/releases), your applications, groups, connection and history are kept.

- **Single EXE**: download the new `.exe` and run it. It unpacks itself over the previous version in `%LOCALAPPDATA%\IntuneAppAutomation\app`, and keeps your `apps.json` and `state` folder.
- **ZIP**: back up `apps.json` and the `state` folder, extract the new version to a new folder, then copy both into it. Do this under the same Windows account: the saved secret can only be read by the account that saved it.

If you use a scheduled task and the folder changed, open **Automation** in the new version and export the task again so it points to the new folder. Read the release notes before you update: the app is in preview and behaviour can still change.
## Common messages

| Message | What to do |
|---|---|
| *Enable the local WinGet manifest hash policy in Connection, or configure exact approved signers.* | The installer is unsigned (for example 7-Zip). Turn on **Installer verification** in **Connection**, or set exact signer names in the app profile. |
| *Profile settings changed. Open Version safety…* | An important setting changed since the last publication. Review it in **Advanced actions → Version safety**, approve it, then publish again. |
| *User dialogs only appear when a listed program is running…* | Add at least one program to close in **User experience**, or choose the **perform** mode. |
| **Up to date** after you changed a setting | That version is already in Intune. The change applies to the next version. |
| The app was deleted by hand in Intune | The next **Publish to Intune** detects it, records it and creates the app again. |

## Good practice

- Start with **Check only**, then switch a few apps to **Automatic** with a pilot group.
- Back up `apps.json` and the `state` folder before you update the app (see section 10).
- Never share or commit the `state` folder. It holds your credentials, tenant details and packages.
- To report a problem, use **About → Copy details**. It copies the version and environment without tenant or credential data, so you can paste it into a [GitHub issue](https://github.com/mfatouaki/Intune-App-Automation/issues).

<img src="/assets/img/intune-app-automation/about.png" alt="About page with version 1.0.0-beta.1, links to the project, documentation, issues and release notes, and environment details." width="1280" height="800">

The source code, release notes and license are on [GitHub](https://github.com/mfatouaki/Intune-App-Automation). The app is free for non-commercial use (PolyForm Noncommercial 1.0.0).
