---
layout: post
title: "Intune Dynamic Group Query Cheat Sheet"
date: 2024-01-23
category: Intune
excerpt_text: "All the Entra ID dynamic group queries you need for Intune: devices, OS, ownership, Autopilot, enrollment profile, and user groups — all in one place."
slug: intune-dynamic-group-query-cheat-sheet
---

Dynamic groups in Entra ID are the backbone of Intune targeting. Instead of manually adding devices to groups, you write a query and the group populates automatically as devices enroll, change ownership, or get Autopilot attributes assigned.

This is my reference for the queries I use most often.

---

## Device Queries

### All corporate-owned devices

```
(device.deviceOwnership -eq "Company")
```

### All personally-owned devices

```
(device.deviceOwnership -eq "Personal")
```

### All Intune-managed devices

```
(device.managementType -eq "MDM")
```

### Co-managed devices (Intune + SCCM)

```
(device.managementType -eq "MDM") and (device.deviceManagementAppId -eq "54b943f8-d761-4f8d-951e-9cea1846db5a")
```

> The GUID is the ConfigMgr client App ID in Entra ID.

### Microsoft Entra Hybrid Joined devices

```
(device.trustType -eq "ServerAD")
```

### Microsoft Entra Joined devices (cloud-only)

```
(device.trustType -eq "AzureAD")
```

---

## OS-Specific Queries

### All Windows devices

```
(device.deviceOSType -eq "Windows")
```

### Windows 11 only

```
(device.deviceOSType -eq "Windows") and (device.deviceOSVersion -startsWith "10.0.2")
```

> Windows 11 builds start at `10.0.22000`. The `10.0.2` prefix covers both `22000` (21H2) and `22xxx` (22H2+).

### Windows 10 only

```
(device.deviceOSType -eq "Windows") and (device.deviceOSVersion -startsWith "10.0.1")
```

### iOS / iPadOS devices

```
(device.deviceOSType -eq "iPhone") or (device.deviceOSType -eq "iPad")
```

### Android devices (all)

```
(device.deviceOSType -eq "Android")
```

### Android personally owned

```
(device.deviceOSType -eq "Android") and (device.deviceOwnership -eq "Personal")
```

### macOS devices

```
(device.deviceOSType -eq "MacMDM")
```

---

## Autopilot Queries

### All Autopilot-registered devices

```
(device.devicePhysicalIds -any (_ -contains "[ZTDId]"))
```

### Devices with a specific Order ID / Group Tag

```
(device.devicePhysicalIds -any (_ -eq "[OrderID]:YOUR_GROUP_TAG"))
```

Replace `YOUR_GROUP_TAG` with the value you set in the Autopilot deployment profile CSV or the hardware hash upload.

### Devices with a specific Autopilot enrollment profile

```
(device.devicePhysicalIds -any (_ -contains "[AutoPilotProfileId]:YOUR_PROFILE_GUID"))
```

The profile GUID is visible in the Intune portal URL when you open the deployment profile.

---

## User Queries

### Users with Intune Plan 1 license

```
(user.assignedPlans -any (assignedPlan.servicePlanId -eq "c1ec4a95-1f05-45b3-a537-0cfa2a106db3" -and assignedPlan.capabilityStatus -eq "Enabled"))
```

> `c1ec4a95-...` is the service plan GUID for Intune Plan 1. For other licenses, find the GUID via the [Microsoft license service plan reference](https://learn.microsoft.com/en-us/entra/identity/users/licensing-service-plan-reference).

### Guest users only

```
(user.userType -eq "Guest")
```

### Member users only (not guests)

```
(user.userType -eq "Member")
```

### Users in a specific department

```
(user.department -eq "IT")
```

### Users with a specific job title

```
(user.jobTitle -contains "Manager")
```

---

## Combining Queries

Use `and` / `or` to combine rules:

```
# Corporate Windows 11 Autopilot devices
(device.deviceOSType -eq "Windows") and 
(device.deviceOwnership -eq "Company") and 
(device.devicePhysicalIds -any (_ -contains "[ZTDId]")) and 
(device.deviceOSVersion -startsWith "10.0.2")
```

```
# All mobile devices (iOS + Android)
(device.deviceOSType -eq "iPhone") or 
(device.deviceOSType -eq "iPad") or 
(device.deviceOSType -eq "Android")
```

---

## Tips and Common Issues

**Rule validation:** Use the **Validate Rules** button in the Entra ID portal before saving. It lets you check the query against a specific user or device immediately.

**Processing delay:** Dynamic group membership updates are not instant — they can take anywhere from a few minutes to a couple of hours in large tenants. For Autopilot deployments, make sure devices are in the right group before starting provisioning.

**Case sensitivity:** Attribute values are case-sensitive in some scenarios. When a query doesn't match as expected, verify the exact capitalization in a device's properties first.

**`deviceOSVersion` format:** The version string in Entra ID matches the Windows build version (e.g. `10.0.22631.4169`), not the display name ("Windows 11 23H2"). Use `startsWith` with the build prefix, not the marketing name.

**Autopilot Group Tag limit:** An Autopilot device can only have one Group Tag. If you need to target devices across multiple Group Tags, use an `or` with multiple `[OrderID]` conditions.
