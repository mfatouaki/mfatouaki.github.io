---
layout: post
title: "SCEP with NDES and Intune: A Complete Setup Guide"
date: 2026-12-11
category: Intune
excerpt_text: "Deliver device certificates with Intune SCEP and NDES, end to end: NDES server, templates, IIS binding, Application Proxy, Intune Certificate Connector, SCEP profiles, Wi-Fi EAP-TLS and validation."
slug: scep-ndes-intune-setup-guide
---

Wi-Fi and VPN often need a device certificate. With Intune, you can deliver it with SCEP and an on-premises certification authority (CA) through the Network Device Enrollment Service (NDES). This guide follows a lab setup from the first role installation to the certificate on the device. It adds the points that Microsoft documents as requirements. Portals change, so check the linked Microsoft pages before you copy a setting.

## How the flow works

- Intune sends a SCEP profile to the device. The profile does not contain the certificate. It tells the device which URL to call.
- The device sends its request to NDES. If devices are outside your network, the NDES endpoint must be reachable from the internet, so it is published, for example with Microsoft Entra Application Proxy.
- NDES and the Intune Certificate Connector exchange the request and the result.
- NDES asks the CA (AD CS) to issue the certificate.
- The certificate goes back to NDES, then to the device.
- The connector reports the result to Intune.

![SCEP certificate flow between the device, Application Proxy, NDES with the Intune connector, AD CS and Intune.](/assets/img/autopilot-entra-join/08-scep-flow.png)

## What you need

- A working Enterprise CA (AD CS).
- A separate Windows Server for NDES and the connector.
- An account for the NDES service, and an Intune-licensed account with the Global Administrator or Intune Administrator role for the connector sign-in.
- Devices already enrolled in Intune, with a test group.

Server placement rules from Microsoft:

- The NDES server must be domain-joined and in the same forest as the Enterprise CA.
- The NDES server must **not** be a domain controller.
- Do not install NDES on the CA server.
- Disable Internet Explorer Enhanced Security Configuration on the NDES server and the connector server.
- The Intune Certificate Connector is not supported on the issuing CA.
- Connector requirements: version 6.2109.51.0 or later, Windows Server 2012 R2 or later, TLS 1.2 and .NET 4.7.2.

## 1. Create the NDES service account

Create a domain user for the NDES service. Then add it to the local **IIS_IUSRS** group on the NDES server (Computer Management > Local Users and Groups > Groups).

![Adding the NDES service account to the IIS_IUSRS group.](/assets/img/autopilot-entra-join/nd-iisiusrs.png)

Microsoft says to set a service principal name (SPN) for the account if necessary. In my lab I registered one with `setspn`, using the HTTP service name of the NDES server and the NDES account. Check the Microsoft page on the NDES service account to see if you need it.

![Registering the SPN for the NDES service account in PowerShell.](/assets/img/autopilot-entra-join/nd-setspn.png)

## 2. Install the roles on the NDES server

On the NDES server, install the **Active Directory Certificate Services** role with the **Network Device Enrollment Service** role service. Uncheck the Certification Authority role service in that wizard. Also install the Web Server (IIS) role.

![AD CS and Web Server roles to install on the server.](/assets/img/autopilot-entra-join/11-adcs-roles.png)

Confirm that IIS has these features:

- Request Filtering.
- ASP.NET 3.5 (with .NET Framework 3.5 and HTTP Activation) and ASP.NET 4.7.2 (with the matching .NET and WCF HTTP Activation features).
- IIS 6 Metabase Compatibility and IIS 6 WMI Compatibility.

![Required role services and features for NDES.](/assets/img/autopilot-entra-join/09-prereq-roles.png)

![IIS role services needed for NDES.](/assets/img/autopilot-entra-join/10-iis-role-services.png)

The wizard asks for extra features the first time. This is normal.

![Wizard prompt to add the features required by NDES.](/assets/img/autopilot-entra-join/12-ndes-features.png)

![Installation progress with the AD CS configuration link.](/assets/img/autopilot-entra-join/13-adcs-install.png)

## 3. Configure AD CS for NDES

Start the AD CS configuration. The wizard needs an **Enterprise Administrator** account.

![Credentials page of the AD CS configuration wizard.](/assets/img/autopilot-entra-join/nd-adcs-credentials.png)

Then:

1. Select the **Network Device Enrollment Service** role service.
2. For the service account, choose "Specify service account" and enter the NDES account from step 1.
3. Select your CA by name.
4. Fill in the **RA information**. The RA (registration authority) certificate is the identity NDES uses to ask the CA for certificates on behalf of devices.
5. Keep the default cryptography settings, or set your own, then confirm and configure.

![Service account page of the wizard.](/assets/img/autopilot-entra-join/nd-adcs-service-account.png)

![Select the CA for NDES.](/assets/img/autopilot-entra-join/nd-adcs-ca-select.png)

![RA information page.](/assets/img/autopilot-entra-join/17-ra-information.png)

![Confirmation page before configuration.](/assets/img/autopilot-entra-join/nd-adcs-confirm.png)

![Configuration succeeded.](/assets/img/autopilot-entra-join/nd-adcs-results.png)

## 4. Certificate templates

You need two templates on the CA. Both are duplicates of built-in templates. In my lab I named them **NDESUser** (copy of the User template) and **NDESServer** (copy of the Web Server template).

![Duplicating a template from the Certificate Templates console.](/assets/img/autopilot-entra-join/tp-duplicate.png)

**NDESUser template (the device certificate that SCEP issues):**

- On the General tab, clear **Publish certificate in Active Directory**.
- On the Subject Name tab, select **Supply in the request**.
- On Extensions, Application Policies must include **Client Authentication**. In my lab I also kept Secure Email, Encrypting File System and Any Purpose.
- On Security, give the NDES service account **Read** and **Enroll**. Intune admins who create SCEP profiles need **Read**.
- Use a validity period of five days or more.

![Properties of the new template: extensions.](/assets/img/autopilot-entra-join/14-template-properties.png)

![Subject name set to "Supply in the request".](/assets/img/autopilot-entra-join/15-template-supply-request.png)

![Cryptography tab of the template.](/assets/img/autopilot-entra-join/tp-crypto.png)

![Security tab of the NDESUser template.](/assets/img/autopilot-entra-join/tp-ndesuser-security.png)

**NDESServer template (the HTTPS certificate of the NDES server):**

- Application Policies includes **Server Authentication**.
- Subject name is **Supply in the request**.
- The NDES computer account has **Read** and **Enroll**.

![Security tab of the NDESServer template.](/assets/img/autopilot-entra-join/tp-ndesserver-security.png)

**CA permissions.** For certificate revocation, grant **Issue and Manage Certificates** on the CA to the NDES server account or the NDES service account. Open the CA properties, then the Security tab. In my lab I also gave the NDES service account **Request Certificates**.

![CA security tab with the NDES account permissions.](/assets/img/autopilot-entra-join/tp-ca-permissions.png)

**Publish the templates.** In the CA console, right-click Certificate Templates > New > Certificate Template to Issue, then select both templates.

![Enable Certificate Templates dialog with the NDES templates selected.](/assets/img/autopilot-entra-join/16-enable-templates.png)

## 5. Request the server certificate and bind it to IIS

The connector needs an HTTPS binding on the Default Web Site of the NDES server. The certificate subject must be the NDES server FQDN.

1. On the NDES server, open the local computer certificate store, Personal > Certificates.
2. Right-click, All Tasks, **Request New Certificate**. Select the NDESServer template.
3. The template needs more information. Click the link, and set the subject: Common name and DNS name, both with the server FQDN.
4. Enroll.

![Starting the certificate request in the local computer store.](/assets/img/autopilot-entra-join/iis-request-cert.png)

![Subject: common name and DNS name.](/assets/img/autopilot-entra-join/iis-request-subject.png)

Then in IIS Manager, open the Default Web Site, Bindings, and add an **https** binding on port 443 with this certificate.

![HTTPS binding on the Default Web Site with the server certificate.](/assets/img/autopilot-entra-join/iis-binding.png)

## 6. Set the template names in the registry and restart

On the NDES server, set the template **names** (not display names) under `HKLM\SOFTWARE\Microsoft\Cryptography\MSCEP`: `SignatureTemplate`, `EncryptionTemplate` and `GeneralPurposeTemplate`. In my lab all three used the NDESUser template.

![MSCEP registry key with the three template values.](/assets/img/autopilot-entra-join/iis-registry.png)

Restart the NDES server. Microsoft says not to use `iisreset` for this, because it does not complete the changes.

Then open `https://<NDES server FQDN>/certsrv/mscep/mscep.dll` in a browser. You should see the Network Device Enrollment Service page. A "403 Forbidden" for direct requests is also expected once the Intune policy module is installed. It means NDES refuses requests that do not come from a device with a valid challenge.

![The NDES page in a browser.](/assets/img/autopilot-entra-join/iis-ndes-page.png)

## 7. Publish NDES with Microsoft Entra Application Proxy

If devices connect from the internet, publish NDES through a reverse proxy. Microsoft recommends this over opening port 443 to the internet.

1. In the Entra admin center, go to Private Network connectors (Application Proxy).
2. Download the connector service, and install it on a server in your network. The installer is named "Microsoft Entra private network connector". Sign in with a Global Administrator or Application Administrator account from the same directory.

![Private Network connectors page with the download button.](/assets/img/autopilot-entra-join/ap-connectors.png)

![Installer of the private network connector.](/assets/img/autopilot-entra-join/ap-installer.png)

3. Add an on-premises application. Set the **internal URL** to the NDES server (https and the FQDN). Choose the external URL.
4. Set **Pre Authentication** to **Passthrough**. The SCEP protocol cannot use pre-authentication. If you choose Microsoft Entra ID here, SCEP requests fail.

![Application settings: internal URL, external URL and passthrough.](/assets/img/autopilot-entra-join/ap-app.png)

5. Test the external URL with `/certsrv/mscep/mscep.dll` at the end. You should see the same NDES page as before.

![The NDES page opened with the external URL.](/assets/img/autopilot-entra-join/ap-test.png)

Do not publish the NDES admin page. The NDES admin URL is not used by the enrollment workflow.

## 8. Install the Intune Certificate Connector

Install the connector on the NDES server. In the Intune admin center, download it from Tenant administration > Connectors and tokens > Certificate connectors. Run the installer as administrator and accept the license. When the installer ends, choose **Configure now**.

![Installation completed, with the Configure Now button.](/assets/img/autopilot-entra-join/18-connector-configure.png)

In the configuration wizard:

1. **Features:** select **SCEP**, and **Certificate revocation** if you need it.
2. **Service account:** choose the SYSTEM account or a domain account. A domain account needs the **Log on as a service** right on the connector server, Read and Enroll on each SCEP template, and Issue and Manage Certificates on the CA if you use revocation ([connector prerequisites](https://learn.microsoft.com/en-us/intune/intune-service/protect/certificate-connector-prerequisites)).
3. **Proxy:** set it only if the server needs one.
4. **Prerequisites:** the wizard checks the server. Fix every error or warning.
5. **Sign in:** use an account with an Intune license and the Global Administrator or Intune Administrator role.

![Features page with SCEP and certificate revocation.](/assets/img/autopilot-entra-join/cn-features.png)

![Service account page with a domain account.](/assets/img/autopilot-entra-join/cn-service-account.png)

![Prerequisites check.](/assets/img/autopilot-entra-join/19-connector-prereqs.png)

![Sign-in step, successful.](/assets/img/autopilot-entra-join/20-connector-signin.png)

![Configuration completed.](/assets/img/autopilot-entra-join/cn-complete.png)

The connector also needs HTTPS access to Intune, and to `autoupdate.msappproxy.net` on port 443 for automatic updates. In the Intune admin center, check that the connector shows as **Active**.

![The connector in the Certificate connectors list, active.](/assets/img/autopilot-entra-join/cn-status.png)

## 9. Create the trusted certificate profile

Export the root certificate of the CA. On the CA or a domain-joined machine, open the Trusted Root Certification Authorities store, right-click the CA certificate, All Tasks, Export. Choose **Base-64 encoded X.509 (.CER)**.

![Exporting the root certificate from the store.](/assets/img/autopilot-entra-join/pf-export-root.png)

![Export format: Base-64 encoded X.509.](/assets/img/autopilot-entra-join/pf-export-format.png)

In the Intune admin center, go to Devices > Configuration > Create > New policy. Choose platform **Windows 10 and later**, profile type **Templates**, then **Trusted certificate**.

![Creating a profile from a template.](/assets/img/autopilot-entra-join/pf-create.png)

Name the profile, select the `.cer` file, and set the destination store to **Computer certificate store - Root**. Assign it to your test group.

![Name of the trusted certificate profile.](/assets/img/autopilot-entra-join/21-trusted-root-profile.png)

![Certificate file and destination store.](/assets/img/autopilot-entra-join/22-root-cert-file.png)

## 10. Create the SCEP certificate profile

Create another profile from the **SCEP certificate** template. Settings from my lab:

- **Certificate type:** Device.
- **Subject name format:** `CN={{AAD_Device_ID}}`.
- **Validity period:** 1 year.
- **Key storage provider:** Enroll to TPM KSP if present, otherwise Software KSP.
- **Key usage:** Digital signature and Key encipherment.
- **Key size:** 2048. **Hash algorithm:** SHA-2.
- **Root certificate:** select the trusted certificate profile from step 9.
- **Extended key usage:** see the next point.
- **Renewal threshold:** 20%.
- **SCEP server URL:** the Application Proxy external URL, ending with `/certsrv/mscep/mscep.dll`.

![SCEP profile settings: device certificate type, subject name format and key storage.](/assets/img/autopilot-entra-join/23-scep-settings.png)

![Key usage set to digital signature and key encipherment.](/assets/img/autopilot-entra-join/pf-key-usage.png)

![Root certificate selected in the SCEP profile.](/assets/img/autopilot-entra-join/24-scep-root-cert.png)

**Extended key usage.** The EKU in the profile must match what the template allows and what Wi-Fi or VPN needs. In my lab I listed Any Purpose, Client Authentication, Secure Email and Encrypting File System (with its object identifier). If the extensions do not match, the request fails.

![EKU list in the SCEP profile.](/assets/img/autopilot-entra-join/pf-eku.png)

One more requirement: starting with Intune Certificate Connector version 6.2510.3.2002, the SCEP validation service blocks unknown certificate extensions. Check the allowed list of OIDs in the Microsoft connector page, and update the connector if it is older.

![Renewal threshold and SCEP server URL.](/assets/img/autopilot-entra-join/pf-renewal-url.png)

Assign the profile to the same test group.

![Assignment to the test group.](/assets/img/autopilot-entra-join/pf-assign.png)

## 11. Check the result

On a test device, sync from the Intune portal or from Settings > Accounts > Access work or school > Info > Sync. Then open the **local computer** certificate store. The new certificate should be in Personal > Certificates, issued by your CA, with the device ID as the subject. The root certificate should be in Trusted Root Certification Authorities.

![The root certificate in the device store.](/assets/img/autopilot-entra-join/vf-device-cert.png)

In Intune, open the SCEP profile and check the device and user check-in status. The **Certificates** report lists the certificates issued to devices.

![Check-in status of the SCEP profile.](/assets/img/autopilot-entra-join/25-device-checkin.png)

![The Certificates report with the issued certificate.](/assets/img/autopilot-entra-join/vf-cert-report.png)

## 12. Use the certificate for Wi-Fi (EAP-TLS)

In the Wi-Fi profile, choose EAP-TLS. Set the authentication method to **SCEP certificate** and select your SCEP client certificate profile. Under server validation, select the trusted root certificate profile. You can also enter the **certificate server names** from the server certificate, which avoids the trust dialog on the device.

Both the SCEP profile and the root profile must also be deployed to the device.

![Wi-Fi profile with EAP-TLS, the root certificate and the SCEP client certificate.](/assets/img/autopilot-entra-join/28-wifi-profile.png)

## Troubleshooting

- **HTTP 503 from NDES:** the application pool is stopped. This often means a missing permission for the NDES service account. Check the Event Viewer.
- **HTTP 504 on the SCEP URL:** check that the Application Proxy connector service is running.
- **Requests fail with no clear error:** check that the trusted certificate, the template name in the registry, the EKU and the IIS settings match what the CA expects.
- **Certificate never arrives, profile shows pending:** check that the external URL works from outside, and that Pre Authentication is Passthrough.
- **The connector shows a warning:** if revocation is on, check Issue and Manage Certificates on the CA.

## Resources

- [Configure infrastructure to support SCEP with Intune](https://learn.microsoft.com/en-us/intune/intune-service/protect/certificates-scep-configure)
- [Integrate Microsoft Entra Application Proxy with NDES](https://learn.microsoft.com/en-us/entra/identity/app-proxy/app-proxy-protect-ndes)
- [Certificate Connector for Microsoft Intune](https://learn.microsoft.com/en-us/intune/intune-service/protect/certificate-connector-overview)
- [Wi-Fi settings for Windows in Intune](https://learn.microsoft.com/en-us/intune/intune-service/configuration/wi-fi-settings-windows)
