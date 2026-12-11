---
layout: post
title: "Migrating Group Policy to Intune: Analytics, Custom ADMX and Registry Settings"
date: 2026-12-11
category: Intune
excerpt_text: "Move GPO settings to Intune: export reports, use Group Policy analytics, migrate to the settings catalog, import third-party ADMX files such as Firefox, and handle registry settings with a script."
slug: migrate-group-policy-to-intune
---

When you move Windows devices from Active Directory to Intune, the Group Policy Objects (GPOs) do not move by themselves. Intune uses MDM settings, not the Group Policy engine. This guide shows the three tools I used: Group Policy analytics, custom ADMX import, and a script for what is left. Check the linked Microsoft pages before you copy a step, because portals change.

## 1. Export your GPOs

In the Group Policy Management Console, right-click the GPO and choose **Save Report**. Save it as an XML file. Repeat for each GPO. You can import several files at the same time.

## 2. Analyze them with Group Policy analytics

In the Intune admin center, go to **Devices** > **Manage devices** > **Group Policy analytics**. Select **Import**, then your XML files.

For each GPO, Intune shows:

- **MDM Support:** the percentage of settings in the GPO that have the same setting in Intune.
- **Group Policy setting category:** for ADMX settings, such as Microsoft Edge.
- Deprecated settings, and settings that are not available.
- An **Unknown settings** column for settings that are not in the supported CSPs and Group Policy options.

Use this report to decide what you migrate, and what you rebuild another way.

![Import Group Policy Object files: select the XML report.](/assets/img/autopilot-entra-join/gp-import.png)

![Review and create the import.](/assets/img/autopilot-entra-join/gp-import-review.png)

![Migration readiness: the GPOs with their MDM support percentage.](/assets/img/autopilot-entra-join/gp-results.png)

## 3. Migrate supported settings to the settings catalog

Select the GPOs, then **Migrate**. In the **Settings to migrate** tab, select the **Migrate** column for the settings you want. Intune creates a settings catalog policy.

Two things to know:

- Migration is best effort. It translates a setting only if an equivalent exists in the settings catalog.
- Migration to administrative templates is no longer supported. Intune migrates to the settings catalog.

![Select the GPOs, then Migrate.](/assets/img/autopilot-entra-join/26-gpo-migration.png)

![Settings to migrate: tick the settings to include.](/assets/img/autopilot-entra-join/gp-migrate-select.png)

Then enter a name for the new policy, set scope tags and assignments, and create it.

![Name of the new settings catalog policy.](/assets/img/autopilot-entra-join/gp-migrate-name.png)

Review the policy before you assign it, then assign it to a pilot group.

## 4. Third-party apps: import custom ADMX files

Some settings are not built in, for example Mozilla Firefox. You can import the vendor's ADMX and ADML files. This feature is in public preview.

1. Go to **Devices** > **Manage devices** > **Configuration** > **Import ADMX** > **Import**.
2. Upload the ADMX file and the ADML file for the default language.
3. Import files in dependency order. For Firefox, import `mozilla.admx` and `mozilla.adml` first. Wait for the status **Available**. Then import `firefox.admx` and `firefox.adml`.
4. Create a profile: **Create** > **New policy**, platform **Windows 10 and later**, profile type **Templates** > **Imported Administrative templates (Preview)**. Configure the settings and assign the profile.

Limits from Microsoft:

- Up to 20 ADMX files, each 1 MB or smaller.
- One ADML file per ADMX file, and only `en-us` ADML files are supported.
- The combo box setting type is not supported. A file that uses it fails to import.
- Some registry areas cannot be set with custom ADMX.
- Do not import the built-in Windows ADMX files to configure those settings. Use the settings catalog instead.
- To find a dependency, open the ADMX file in a text editor and look at the `policyNamespaces` node. If a dependency is missing, the import fails and the error names the missing namespace.
- To remove files, delete the dependent file first (`firefox.admx`), then the prerequisite (`mozilla.admx`).
- The built-in Policy and Profile Manager role is needed.

![Imported ADMX files with the status Available.](/assets/img/autopilot-entra-join/admx-import.png)

![Profile from imported ADMX: Firefox settings filtered on proxy.](/assets/img/autopilot-entra-join/admx-profile.png)

In my lab, I used this method for the Firefox automatic proxy configuration URL.

![Firefox proxy setting configured in an imported ADMX profile.](/assets/img/autopilot-entra-join/27-firefox-proxy.png)

## 5. Registry settings that are not covered

Group Policy analytics did not help me with registry preferences. Other admins report the same: the tool ignores registry settings and scripts. These settings need another method.

What I did:

1. Export the registry preference items from the GPO to an XML file.
2. Write a PowerShell script that reads the XML and applies the values on the device.
3. Package the script and the XML as a Win32 app, and deploy it from Intune.

![Package folder: a folder with the XML files and the import script.](/assets/img/autopilot-entra-join/reg-script.png)

This method is common. Admins often use PowerShell scripts packaged as Win32 apps for registry values that Intune has no setting for. Remediation scripts are another option. Add a detection rule to your Win32 app, so Intune can tell if the settings were applied.

If you import a `.reg` file, use the 64-bit mode of `reg.exe` (`reg import file.reg /reg:64`). A 32-bit process can write to the wrong registry view.

## What to check before you finish

- Run the analytics report again after each Intune release. The MDM support percentage changes as new settings are added.
- Test on a pilot group. A setting that exists in both GPO and Intune can conflict on hybrid devices.
- Keep a list of what you migrated, what you rebuilt with ADMX, and what you replaced with scripts.

## Resources

- [Import and analyze GPOs with Group Policy analytics](https://learn.microsoft.com/en-us/intune/device-configuration/import-group-policy-analytics)
- [Migrate GPOs to a settings catalog policy](https://learn.microsoft.com/en-us/intune/device-configuration/migrate-group-policy)
- [Import custom ADMX and ADML templates](https://learn.microsoft.com/en-us/intune/device-configuration/settings-catalog/import-custom-admx-templates)
- [Manage Firefox with Intune (Mozilla)](https://support.mozilla.org/kb/managing-firefox-intune)
