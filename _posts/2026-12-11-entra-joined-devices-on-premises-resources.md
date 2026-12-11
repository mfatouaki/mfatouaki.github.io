---
layout: post
title: "Entra Joined Devices and On-Premises Resources: What Actually Works"
date: 2026-12-11
category: Entra ID
excerpt_text: "Can an Entra joined device reach on-premises file shares and apps? What Seamless SSO does and does not do, what device writeback is for, and how to set up password writeback for SSPR."
slug: entra-joined-devices-on-premises-resources
---

A common question when you move to cloud-native Windows devices: can an Entra joined device still reach on-premises file shares and apps without a password prompt? This post separates what works from what is often confused.

![Hybrid identity overview: Entra Connect syncs identities, and Entra joined devices still reach on-premises resources.](/assets/img/autopilot-entra-join/01-architecture.png)

## What works

Microsoft Entra Connect (or Entra Cloud Sync) must synchronize your users to Entra ID. An Entra joined device then gets single sign-on (SSO) to cloud apps through its Primary Refresh Token (PRT).

For on-premises resources, Microsoft says two things matter:

- The device needs **line of sight** to an on-premises domain controller. A remote device needs a VPN or another network path.
- With the PRT, the device receives the user's on-premises domain details. Windows can then use Kerberos or NTLM for file shares and apps that support Windows-integrated authentication.

## What is often confused

**Seamless SSO is not used on Entra joined devices.** It applies to domain-joined devices. Entra joined devices use the PRT instead. Do not enable Seamless SSO and expect it to fix access for a device that is only Entra joined.

**Device writeback is a different feature.** It writes device objects from Entra ID back to AD. It is used for Windows Hello for Business with hybrid certificate trust and for Conditional Access with AD FS. You do not need it for the scenario above.

**Passwordless sign-in needs more setup.** If users sign in with Windows Hello for Business or a FIDO2 key, you need extra configuration for on-premises access, such as cloud Kerberos trust.

## Password writeback and SSPR

Self-service password reset (SSPR) in a hybrid setup needs password writeback. It lets a password change in the cloud reach your on-premises AD. You enable it in the optional features page of Entra Connect.

![Optional features page with password writeback enabled.](/assets/img/autopilot-entra-join/06-optional-features.png)

In the Entra admin center, SSPR is set under Authentication methods. In my lab I kept only the mobile app code method.

![SSPR authentication methods with the mobile app code option selected.](/assets/img/autopilot-entra-join/07-sspr-methods.png)

## Resources

- [Single sign-on to on-premises resources from Entra joined devices](https://learn.microsoft.com/en-us/entra/identity/devices/device-sso-to-on-premises-resources)
- [Seamless single sign-on](https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-sso)
- [Microsoft Entra Connect: device writeback](https://learn.microsoft.com/en-us/entra/identity/hybrid/connect/how-to-connect-device-writeback)
