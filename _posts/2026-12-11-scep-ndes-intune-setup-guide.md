---
layout: post
title: "SCEP with NDES and Intune: A Complete Setup Guide"
date: 2026-12-11
category: Intune
excerpt_text: "Deliver device certificates with Intune SCEP and NDES: server rules, roles, templates, registry, Application Proxy, the Intune Certificate Connector, profiles and Wi-Fi EAP-TLS."
slug: scep-ndes-intune-setup-guide
---

Wi-Fi and VPN often need a device certificate. With Intune, you can deliver it with SCEP and an on-premises certification authority (CA) through NDES. This guide follows a lab setup, step by step, and adds the points that Microsoft documents as requirements. Check the linked Microsoft pages before you copy a setting, because portals change.

## How the flow works

- Intune sends a SCEP profile to the device. The profile does not contain the certificate. It tells the device which URL to call.
- The device sends its request to NDES. If devices are outside your network, the NDES endpoint must be reachable from the internet, so it is published, for example with Microsoft Entra Application Proxy.
- NDES and the Intune Certificate Connector exchange the request and the result.
- NDES asks the CA (AD CS) to issue the certificate.
- The certificate goes back to NDES, then to the device.
- The connector reports the result to Intune.

![SCEP certificate flow between the device, Application Proxy, NDES with the Intune connector, AD CS and Intune.](/assets/img/autopilot-entra-join/08-scep-flow.png)

## 1. Server placement rules

- The NDES server must be domain-joined and in the same forest as the Enterprise CA.
- The NDES server must **not** be a domain controller.
- Do not install NDES on the CA server.
- Disable Internet Explorer Enhanced Security Configuration on the NDES server and on the connector server.
- The Intune Certificate Connector is not supported on the issuing CA.
- Microsoft requires connector version 6.2109.51.0 or later.
- The connector server needs Windows Server 2012 R2 or later, TLS 1.2 and .NET 4.7.2.

## 2. Roles and services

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

## 3. Accounts

- **NDES service account.** Add it to the local IIS_IUSRS group on the NDES server. It needs Read and Enroll on the SCEP template. If needed, set a service principal name (SPN) for it in AD. If you see HTTP 503, check that the NDES application pool is running and check the Event Viewer.
- **Connector sign-in account.** Use an account with an Intune license and the Global Administrator or Intune Administrator role. The connector service account can be the SYSTEM account or a domain account. A domain account also needs Read and Enroll on each SCEP template, and Issue and Manage Certificates on the CA if you use revocation.
- **CA revocation.** If you need revocation, grant **Issue and Manage Certificates** on the CA to the NDES server account or the NDES service account.

The AD CS configuration wizard uses an Enterprise Administrator account.

![RA information page for the NDES registration authority.](/assets/img/autopilot-entra-join/17-ra-information.png)

## 4. Certificate templates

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

## 5. Registry and restart

On the NDES server, set the template **names** (not display names) in the registry under `HKLM\SOFTWARE\Microsoft\Cryptography\MSCEP`: `SignatureTemplate`, `EncryptionTemplate` and `GeneralPurposeTemplate`. Restart the NDES server. Microsoft says not to use iisreset for this. Then test `http://<NDES server FQDN>/certsrv/mscep/mscep.dll`.

## 6. Publish NDES through Microsoft Entra Application Proxy

The SCEP protocol cannot use pre-authentication. So in the Application Proxy settings for the NDES app, set **Pre Authentication** to **Passthrough**. If you pick Microsoft Entra ID here, SCEP requests fail.

Install the Application Proxy connector on a server in your network, and copy the external URL into the SCEP profile.

## 7. Intune Certificate Connector

Install the connector on the NDES server. Run the installer as administrator, accept the license, then sign in with the Entra account. The connector checks the prerequisites. It needs HTTPS access to Intune and to `autoupdate.msappproxy.net` on port 443.

![Intune Certificate Connector installer, ready to configure.](/assets/img/autopilot-entra-join/18-connector-configure.png)

![Prerequisites check for the Intune Certificate Connector.](/assets/img/autopilot-entra-join/19-connector-prereqs.png)

![Entra sign-in step of the Intune Certificate Connector, successful.](/assets/img/autopilot-entra-join/20-connector-signin.png)

## 8. Trusted root and SCEP profiles in Intune

Export the root certificate from the CA as a Base-64 `.cer` file. In Intune, create:

1. A **Trusted certificate** profile (Windows 10 and later) that deploys the root certificate to the Computer certificate store, Root.
2. A **SCEP certificate** profile. Set the certificate type, subject name format and key usage to match the CA template. Set the SCEP server URL to the Application Proxy external URL.

Assign both profiles to a test group first.

![Trusted certificate profile with the root certificate name.](/assets/img/autopilot-entra-join/21-trusted-root-profile.png)

![Root certificate file selected in the trusted certificate profile.](/assets/img/autopilot-entra-join/22-root-cert-file.png)

![SCEP profile settings: device certificate type, subject name format and key usage.](/assets/img/autopilot-entra-join/23-scep-settings.png)

![SCEP profile with the root certificate and hash algorithm.](/assets/img/autopilot-entra-join/24-scep-root-cert.png)

On the device, the profile status shows whether it was applied.

![Device check-in status for the SCEP profile, with the certificate listed.](/assets/img/autopilot-entra-join/25-device-checkin.png)

## 9. Use the certificate for Wi-Fi (EAP-TLS)

In the Wi-Fi profile, choose EAP-TLS. Set the authentication method to **SCEP certificate** and select your SCEP client certificate profile. Under server validation, select the trusted root certificate profile. You can also enter the **certificate server names** from the server certificate, which avoids the trust dialog on the device.

Both the SCEP profile and the root profile must also be deployed to the device.

![Wi-Fi profile with EAP-TLS, the root certificate and the SCEP client certificate.](/assets/img/autopilot-entra-join/28-wifi-profile.png)

## Troubleshooting

- **HTTP 503 from NDES:** the application pool is stopped. Check the NDES service account permissions and the Event Viewer.
- **HTTP 504 on the SCEP URL:** check that the Application Proxy connector service is running.
- **Requests fail with no clear error:** check that the trusted certificate, the template name and the IIS settings match what the CA expects.

## Resources

- [Configure infrastructure to support SCEP with Intune](https://learn.microsoft.com/en-us/intune/intune-service/protect/certificates-scep-configure)
- [Integrate Microsoft Entra Application Proxy with NDES](https://learn.microsoft.com/en-us/entra/identity/app-proxy/app-proxy-protect-ndes)
- [Certificate Connector for Microsoft Intune](https://learn.microsoft.com/en-us/intune/intune-service/protect/certificate-connector-overview)
- [Wi-Fi settings for Windows in Intune](https://learn.microsoft.com/en-us/intune/intune-service/configuration/wi-fi-settings-windows)
