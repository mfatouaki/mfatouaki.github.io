---
layout: post
title: "Windows Autopilot with Microsoft Entra join: a POC walkthrough"
date: 2026-12-11
category: Intune
excerpt_text: "A step-by-step POC of Windows Autopilot with Entra join: access to on-premises resources, SSPR, SCEP certificates with NDES, Wi-Fi, GPO migration and BitLocker."
slug: windows-autopilot-entra-join-poc
---

Moving a Windows fleet to cloud management is rarely one project. It is a chain of smaller pieces that all have to work: identity, certificates, policies, network and the first sign-in. I built a proof of concept (POC) to test that chain from start to finish. This post goes through it step by step.

It is written for admins who already know Intune. Where Microsoft documentation sets a requirement, I say so. Check the linked pages before you copy a setting, because the portals change often.

## What the POC covers

1. Microsoft Entra join with Windows Autopilot.
2. Access to on-premises resources from Entra joined devices.
3. Self-service password reset (SSPR) with password writeback.
4. Certificate-based authentication for Wi-Fi, using SCEP with NDES.
5. Migration of Group Policy settings to Intune.
6. BitLocker and the first sign-in.

![Hybrid identity overview: Entra Connect syncs identities, and Entra joined devices still reach on-premises resources.](/assets/img/autopilot-entra-join/01-architecture.png)

## 1. Identity: sync and access to on-premises resources

Microsoft Entra Connect (or Entra Cloud Sync) must synchronize your users to Entra ID. An Entra joined device then gets single sign-on (SSO) to cloud apps through its Primary Refresh Token (PRT).

For on-premises resources, Microsoft says two things matter:

- The device needs **line of sight** to an on-premises domain controller. A remote device needs a VPN or another network path.
- With the PRT, the device receives the user's on-premises domain details. Windows can then use Kerberos or NTLM for file shares and apps that support Windows-integrated authentication.

Note: **Seamless SSO is not used on Entra joined devices.** It applies to domain-joined devices. Do not expect Seamless SSO to solve access for a device that is only Entra joined.

Passwordless sign-in to on-premises resources needs more setup, such as Windows Hello for Business cloud Kerberos trust. This POC used a password, so I did not configure it.

Device writeback is a different feature. It writes device objects from Entra ID back to AD. It is used for Windows Hello for Business with hybrid certificate trust and for Conditional Access with AD FS. It is not needed for the scenario above.

### Password writeback for SSPR

Password writeback lets a password change in the cloud reach your on-premises AD. It is needed for SSPR in a hybrid setup.

![Optional features page with password writeback enabled.](/assets/img/autopilot-entra-join/06-optional-features.png)

In the Entra admin center, SSPR is set under Authentication methods. For the POC I kept only the mobile app code method.

![SSPR authentication methods with the mobile app code option selected.](/assets/img/autopilot-entra-join/07-sspr-methods.png)

## 2. Certificate-based authentication with SCEP and NDES

Wi-Fi often needs a device certificate. Intune delivers a SCEP profile. The device then requests its certificate from an on-premises certification authority (CA) through NDES.

The flow works like this:

- Intune sends a SCEP profile to the device. The profile does not contain the certificate. It tells the device which URL to call.
- The device sends its request to NDES. Devices outside the network need that endpoint to be reachable from the internet, so it is published, for example with Microsoft Entra Application Proxy.
- NDES and the Intune Certificate Connector exchange the request and the result.
- NDES asks the CA (AD CS) to issue the certificate.
- The certificate goes back to NDES, then to the device.
- The connector reports the result to Intune.

![SCEP certificate flow between the device, Application Proxy, NDES with the Intune connector, AD CS and Intune.](/assets/img/autopilot-entra-join/08-scep-flow.png)

### Server placement rules

- The NDES server must be domain-joined and in the same forest as the Enterprise CA.
- The NDES server must **not** be a domain controller.
- Do not install NDES on the CA server.
- Disable Internet Explorer Enhanced Security Configuration on the NDES server and on the connector server.
- The Intune Certificate Connector is not supported on the issuing CA.
- Microsoft requires connector version 6.2109.51.0 or later.
- The connector server needs Windows Server 2012 R2 or later, TLS 1.2 and .NET 4.7.2.

### Roles and services

On the NDES server, install the Network Device Enrollment Service role. Uncheck the Certification Authority role service in that wizard. Confirm that IIS has these features:

- Request Filtering.
- ASP.NET 3.5 (with .NET Framework 3.5 and HTTP Activation) and ASP.NET 4.7.2 (with the matching .NET and WCF HTTP Activation features).
- IIS 6 Metabase Compatibility and IIS 6 WMI Compatibility.

![AD CS and NDES roles to install on the server.](/assets/img/autopilot-entra-join/09-prereq-roles.png)

![IIS role services needed for NDES.](/assets/img/autopilot-entra-join/10-iis-role-services.png)

The wizard asks for extra features the first time. This is normal.

![Wizard prompt to add the features required by NDES.](/assets/img/autopilot-entra-join/12-ndes-features.png)

![AD CS role services with Network Device Enrollment Service selected.](/assets/img/autopilot-entra-join/11-adcs-roles.png)

![Installation progress with the AD CS configuration step.](/assets/img/autopilot-entra-join/13-adcs-install.png)

### Accounts

- **NDES service account.** Add it to the local IIS_IUSRS group on the NDES server. It needs Read and Enroll on the SCEP template. If it is needed, set a service principal name (SPN) for it in AD. If you see HTTP 503, check that the NDES application pool is running and check the Event Viewer.
- **Connector sign-in account.** Use an account with an Intune license and the Global Administrator or Intune Administrator role. The connector service account can be the SYSTEM account or a domain account. A domain account also needs Read and Enroll on each SCEP template, and Issue and Manage Certificates on the CA if you use revocation.
- **CA revocation.** If you need revocation, grant **Issue and Manage Certificates** on the CA to the NDES server account or the NDES service account.

The AD CS configuration wizard uses an Enterprise Administrator account.

![RA information page for the NDES registration authority.](/assets/img/autopilot-entra-join/17-ra-information.png)

### Certificate templates

You need two kinds of templates on the CA: one for the NDES server (Server Authentication, with Supply in the request) and one for the device certificate used by SCEP.

For the SCEP template:

- On the General tab, clear **Publish certificate in Active Directory**.
- On the Subject Name tab, select **Supply in the request**.
- On Extensions, Application Policies must include **Client Authentication**.
- On Security, the NDES service account needs Read and Enroll. Intune admins who create SCEP profiles need Read.
- Use a validity period of five days or more.

![Properties of a new certificate template, with the extensions tab.](/assets/img/autopilot-entra-join/14-template-properties.png)

![Subject name option set to "Supply in the request".](/assets/img/autopilot-entra-join/15-template-supply-request.png)

Then publish the templates on the CA.

![Enable Certificate Templates dialog with the NDES templates selected.](/assets/img/autopilot-entra-join/16-enable-templates.png)

On the NDES server, set the template **names** (not display names) in the registry under `HKLM\SOFTWARE\Microsoft\Cryptography\MSCEP`: `SignatureTemplate`, `EncryptionTemplate` and `GeneralPurposeTemplate`. Restart the NDES server. Microsoft says not to use iisreset for this. Then test `http://<NDES server FQDN>/certsrv/mscep/mscep.dll`.

### Publish NDES through Microsoft Entra Application Proxy

The SCEP protocol cannot use pre-authentication. So in the Application Proxy settings for the NDES app, set **Pre Authentication** to **Passthrough**.

Install the Application Proxy connector on a server in your network, and copy the external URL into the SCEP profile.

### Intune Certificate Connector

Install the connector on the NDES server. Run the installer as administrator, accept the license, then sign in with the Entra account. The connector checks the prerequisites. It needs HTTPS access to Intune and to `autoupdate.msappproxy.net` on port 443.

![Intune Certificate Connector installer, ready to configure.](/assets/img/autopilot-entra-join/18-connector-configure.png)

![Prerequisites check for the Intune Certificate Connector.](/assets/img/autopilot-entra-join/19-connector-prereqs.png)

![Entra sign-in step of the Intune Certificate Connector, successful.](/assets/img/autopilot-entra-join/20-connector-signin.png)

### Trusted root and SCEP profiles in Intune

Export the root certificate from the CA as a Base-64 `.cer` file. In Intune, create:

1. A **Trusted certificate** profile (Windows 10 and later) that deploys the root certificate to the Computer certificate store, Root.
2. A **SCEP certificate** profile. Set the certificate type, subject name format and key usage to match the CA template. Set the SCEP server URL to the Application Proxy external URL.

Assign both profiles to the group of devices you want to test, for example "AzureAD joined devices".

![Trusted certificate profile with the root certificate name.](/assets/img/autopilot-entra-join/21-trusted-root-profile.png)

![Root certificate file selected in the trusted certificate profile.](/assets/img/autopilot-entra-join/22-root-cert-file.png)

![SCEP profile settings: device certificate type, subject name format and key usage.](/assets/img/autopilot-entra-join/23-scep-settings.png)

![SCEP profile with the root certificate and hash algorithm.](/assets/img/autopilot-entra-join/24-scep-root-cert.png)

On the device, the profile status shows whether it was applied.

![Device check-in status for the SCEP profile, with the certificate listed.](/assets/img/autopilot-entra-join/25-device-checkin.png)

## 3. Wi-Fi with EAP-TLS

In the Wi-Fi profile, choose EAP-TLS. Set the authentication method to **SCEP certificate** and select your SCEP client certificate profile. Under server validation, select the trusted root certificate profile. You can also enter the **certificate server names** from the server certificate, which avoids the trust dialog on the device.

Both the SCEP profile and the root profile must also be deployed to the device.

![Wi-Fi profile with EAP-TLS, the root certificate and the SCEP client certificate.](/assets/img/autopilot-entra-join/28-wifi-profile.png)

## 4. Policies: migrating Group Policy to Intune

Use Group Policy analytics first. Import the GPO backup (`gpreport.xml`) and review which settings can be migrated and which are not supported. Then migrate the supported ones to a settings catalog policy.

![Group Policy analytics showing migration readiness for two GPOs.](/assets/img/autopilot-entra-join/26-gpo-migration.png)

For third-party apps, Firefox settings are a good example. In the POC, Firefox policies were not available as built-in settings. The method I used is to import custom ADMX files:

1. Download the Firefox policy templates (`mozilla.admx` and `mozilla.adml`) from the Mozilla policy-templates release.
2. Import `mozilla.admx` and `mozilla.adml` first, then `firefox.admx` and `firefox.adml`. Each file must show Available. Microsoft notes that import fails if a dependency file is missing, so keep this order.
3. Create a profile from the imported Firefox templates and set the settings.

Import is in preview in Intune. Check whether the settings catalog now includes the Firefox settings you need before you use custom ADMX.

![Firefox proxy setting configured in an imported ADMX profile.](/assets/img/autopilot-entra-join/27-firefox-proxy.png)

For registry settings that GPO migration does not cover, I exported them to XML and used a PowerShell script packaged as a Win32 app to apply them at install time.

## 5. VPN and proxy

The VPN client is packaged as a Win32 app and deployed from Intune. Proxy settings are deployed with a configuration profile.

## 6. BitLocker and the first sign-in

BitLocker is configured in Intune with a settings catalog policy. For a startup PIN, use the setting **Require additional authentication at startup**, then **Configure TPM startup PIN** set to **Require startup PIN with TPM**.

Important: silent encryption does not ask the user for a PIN. If you want the user to set a PIN, check your silent-encryption policy first. In the POC, I used a custom script to show the PIN window. Check whether the settings catalog policy alone is enough in your case before you keep the script.

![BitLocker startup PIN prompt shown to the user.](/assets/img/autopilot-entra-join/29-bitlocker-pin.png)

For the user, the setup screens are short: sign in with the work account and wait while the device is set up.

![Autopilot setup screen: please wait while the device is set up.](/assets/img/autopilot-entra-join/30-oobe-setup.png)

![Device ready after policies and apps are applied.](/assets/img/autopilot-entra-join/31-cloud-ready.png)

## Autopilot scenario: which one to use

Microsoft recommends new devices as cloud-native with Entra join. Two options exist:

- **Windows Autopilot device preparation**: Entra join only, Windows 11 24H2 or later (or 23H2/22H2 with KB5035942 or later). This is the newer option.
- **Windows Autopilot (classic)**: supports Entra join and hybrid join, and Windows 10 as well.

Pick the one that matches your Windows version and join type. The POC above follows the Entra join path.

## Resources

- [Microsoft Entra Connect: device writeback](https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-device-writeback)
- [Seamless single sign-on](https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-sso)
- [Single sign-on to on-premises resources from Entra joined devices](https://learn.microsoft.com/en-us/entra/identity/devices/device-sso-to-on-premises-resources)
- [Configure infrastructure to support SCEP with Intune](https://learn.microsoft.com/en-us/intune/intune-service/protect/certificates-scep-configure)
- [Integrate Microsoft Entra Application Proxy with NDES](https://learn.microsoft.com/en-us/entra/identity/app-proxy/app-proxy-protect-ndes)
- [Windows Autopilot device preparation vs Windows Autopilot](https://learn.microsoft.com/en-us/autopilot/device-preparation/compare)
- [Import custom ADMX files into Intune](https://learn.microsoft.com/en-us/intune/device-configuration/settings-catalog/import-custom-admx-templates)
- [Wi-Fi settings for Windows in Intune](https://learn.microsoft.com/en-us/intune/intune-service/configuration/wi-fi-settings-windows)
