---
layout: post
title: "Entra Joined Devices and On-Premises Resources: What Actually Works"
date: 2026-12-11
category: Entra ID
excerpt_text: "Can an Entra joined device reach on-premises file shares and apps? What Seamless SSO does and does not do, what device writeback is for, and how to set up password writeback and SSPR step by step."
slug: entra-joined-devices-on-premises-resources
---

A common question when you move to cloud-native Windows devices: can an Entra joined device still reach on-premises file shares and apps without a password prompt? This post separates what works from what is often confused. It ends with a step-by-step setup of password writeback and self-service password reset (SSPR), which users need in a hybrid environment.

![Hybrid identity overview: Entra Connect syncs identities, and Entra joined devices still reach on-premises resources.](/assets/img/autopilot-entra-join/01-architecture.png)

## What works

Microsoft Entra Connect (or Entra Cloud Sync) must synchronize your users to Entra ID. An Entra joined device then gets single sign-on (SSO) to cloud apps through its Primary Refresh Token (PRT).

For on-premises resources, Microsoft says two things matter:

- The device needs **line of sight** to an on-premises domain controller. A remote device needs a VPN or another network path.
- With the PRT, the device receives the user's on-premises domain details. Windows can then use Kerberos or NTLM for file shares and apps that support Windows-integrated authentication.

Apps that use Windows-integrated authentication get SSO without a prompt. Test this on a device in the office first, then test it again through your VPN.

## What is often confused

**Seamless SSO is not used on Entra joined devices.** It applies to domain-joined devices. Entra joined devices use the PRT instead. Do not enable Seamless SSO and expect it to fix access for a device that is only Entra joined.

**Device writeback is a different feature.** It writes device objects from Entra ID back to AD. It is used for Windows Hello for Business with hybrid certificate trust and for Conditional Access with AD FS. You do not need it for the scenario above.

**Passwordless sign-in needs more setup.** If users sign in with Windows Hello for Business or a FIDO2 key, you need extra configuration for on-premises access, such as cloud Kerberos trust.

## Quick test on a device

1. Sign in on an Entra joined device with a synced user, on the corporate network or through VPN.
2. Open a file share path with the server name, for example `\\fileserver\share`.
3. You should get access without a prompt. If you get a prompt, check the line of sight to the domain controller, the DNS settings, and whether the user is synced.

## Password writeback and SSPR, step by step

Self-service password reset (SSPR) in a hybrid setup needs password writeback. It lets a password change in the cloud reach your on-premises AD.

### 1. Enable password writeback in Entra Connect

Run the Entra Connect wizard, open Customize synchronization options, and on the **Optional features** page select **Password writeback**. Finish the wizard.

![Optional features page with password writeback enabled.](/assets/img/autopilot-entra-join/06-optional-features.png)

### 2. Turn on SSPR

In the Entra admin center, go to Protection > Password reset > **Properties**. Set **Self service password reset enabled** to **All**, or to **Selected** and choose a group. Start with a pilot group, and select All later.

![SSPR properties: None, Selected or All.](/assets/img/autopilot-entra-join/sspr-properties.png)

### 3. Choose the authentication methods

Under **Authentication methods**, set the number of methods required to reset and select the methods users can use. In my lab I required one method and kept only the mobile app code.

![SSPR authentication methods with the mobile app code option selected.](/assets/img/autopilot-entra-join/07-sspr-methods.png)

### 4. Set notifications

Under **Notifications**, choose whether users are notified after a password reset, and whether all admins are notified when another admin resets a password.

![Notification settings for SSPR.](/assets/img/autopilot-entra-join/sspr-notifications.png)

### 5. Check the on-premises integration

Under **On-premises integration**, check that the page says the on-premises writeback client is up and running. Then confirm that **Enable password write back for synced users** is turned on.

![On-premises integration: writeback client running and writeback enabled.](/assets/img/autopilot-entra-join/sspr-onprem.png)

### 6. Test

Use a pilot user. Reset the password from the sign-in page, then sign in on a domain-connected resource with the new password. If writeback fails, check the Entra Connect sync status and the account that Entra Connect uses in AD.

Licensing: SSPR with writeback needs the right Entra ID license for your users. Check the Microsoft licensing page for your tenant.

## Resources

- [Single sign-on to on-premises resources from Entra joined devices](https://learn.microsoft.com/en-us/entra/identity/devices/device-sso-to-on-premises-resources)
- [Seamless single sign-on](https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-sso)
- [Microsoft Entra Connect: device writeback](https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-device-writeback)
