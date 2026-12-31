---
thumb: "/assets/img/thumbs/dynamic-group.svg"
layout: post
title: "Intune Dynamic Group Query Cheat Sheet"
date: 2024-01-23
category: Intune
excerpt_text: "A reference list of Entra ID dynamic group queries for devices, Autopilot and users."
redirect_from:
  - /2024/01/23/intune-dynamic-group-query-guide/
slug: intune-dynamic-group-query-cheat-sheet
last_modified_at: 2026-12-10
---
<div class="qfilter">
  <input type="search" id="q-filter" placeholder="Type a word: Windows, Autopilot, guest, Android..." autocomplete="off" spellcheck="false" aria-label="Filter the queries">
  <span class="qfilter__count" id="q-count" aria-live="polite"></span>
</div>
<p class="qfilter__empty" id="q-empty" hidden>No query matches. Try a shorter word, such as Windows or Autopilot.</p>

Tip: click a query to copy it.

**Update, December 2026:** the `memberOf` operator was retired in November 2026. This sheet does not use it. Its replacements (the new memberOf operator and Transitive Reports To) need Entra ID Governance licensing. Always match the full `enrollmentProfileName` value, and never name Autopilot or Apple ADE profiles starting with `OfflineAutopilotprofile-`.


### ***Device queries***

| Description | Query | Comment |
|---|---|---|
| All Company owned devices | `(device.deviceOwnership -eq "Company")` | |
| All personally owned devices | `(device.deviceOwnership -eq "Personal")` | |
| All devices not managed by an MDM | `(device.managementType -ne "MDM")` | |
| All devices managed by an MDM | `(device.managementType -eq "MDM")` | |
| All devices managed by SCCM | `(device.deviceManagementAppId -eq "54b943f8-d761-4f8d-951e-9cea1846db5a")` | |
| All devices managed by Intune | `(device.deviceManagementAppId -eq "0000000a-0000-0000-c000-000000000000")` | |
| All hybrid joined devices | `device.deviceTrustType -eq "ServerAd"` | |
| All Entra ID joined devices | `(device.deviceTrustType -eq "AzureAd")` | |
| All Entra ID registered devices | `(device.deviceTrustType -eq "Workplace")` | |
| | | |
| **Windows** | | |
| All Windows Devices | `(device.deviceOSType -match "Windows")` | |
| All company owned Windows devices | `(device.deviceOSType -eq "Windows") -and (device.deviceOwnership -eq "Company")` | |
| All personally owned Windows devices | `(device.deviceOSType -eq "Windows") -and (device.deviceOwnership -eq "Personal")` | |
| All Windows virtual machines | `(device.deviceModel -eq "Virtual Machine")` | |
| | | |
| **Android** | | |
| All Android devices | `(device.deviceOSType -match "Android")` | |
| All company owned Android devices | `(device.deviceOSType -eq "Android") -and (device.deviceOwnership -eq "Company")` | |
| All personally owned Android devices | `(device.deviceOSType -eq "Android") -and (device.deviceOwnership -eq "Personal")` | |
| All Android Enterprise devices | `(device.deviceOSType -match "AndroidEnterprise")` | |
| All company owned Android Enterprise devices | `(device.deviceOSType -eq "AndroidEnterprise") -and (device.deviceOwnership -eq "Company")` | |
| All Android devices enrolled with a specific profile name | `(device.enrollmentProfileName -eq "Dedicated")` | Use the full profile name. Update the rule with the same name you gave your enrollment profile |
| **iOS** | | |
| All iPad devices | `(device.deviceOSType -eq "iPad")` | |
| All personally owned iPad devices | `(device.deviceOSType -eq "iPad") -and (device.deviceOwnership -eq "Personal")` | |
| All Company owned iPad devices | `(device.deviceOSType -eq "iPad") -and (device.deviceOwnership -eq "Company")` | |
| All iPhone devices | `(device.deviceOSType -eq "IPhone")` | |
| All personally owned iPhone devices | `(device.deviceOSType -eq "IPhone") -and (device.deviceOwnership -eq "Personal")` | |
| All Company owned iPhone devices | `(device.deviceOSType -eq "IPhone") -and (device.deviceOwnership -eq "Company")` | |
| **macOS** | | |
| All Mac devices | `(device.deviceOSType -eq "MacMDM")` | |
| All Company owned Mac devices | `(device.deviceOSType -eq "MacMDM") -and (device.deviceOwnership -eq "Company")` | |

### ***Device Queries for Autopilot***

| Description | Query | Comment |
|---|---|---|
| All Autopilot registered devices | `(device.devicePhysicalIDs -any _ -contains "[ZTDId]")` | |
| A specific Autopilot registered device | `(device.devicePhysicalIDs -contains "[ZTDId]:<ZTDId of the device>")` | If you want to create a dynamic group only containing one specific device you can specify the ZTDid for that device. |
| Autopilot devices with a specific OrderID (Group Tag) | `(device.devicePhysicalIds -any _ -eq "[OrderID]:SelfDeploying")` | |
| Autopilot devices that have been enrolled using a specific enrollment profile | `(device.enrollmentProfileName -eq "APHybridJoin")` | Name of the Autopilot enrollment profile. |
| | | |

### ***User queries***

| Description | Query | Comment |
|---|---|---|
| All Users with EMS assigned and enabled | `user.assignedPlans -any (assignedPlan.service -eq "SCO" -and assignedPlan.capabilityStatus -eq "Enabled")` | |
| All users with an enabled Entra ID account | `(user.accountEnabled -eq True)` | |
| All users with an email that contains .com | `(user.mail -contains ".com")` | |
| All users with an Intune license that is not disabled | `USER.ASSIGNEDPLANS -ANY (ASSIGNEDPLAN.SERVICEPLANID -EQ "c1ec4a95-1f05-45b3-a911-aa3fa01094f5" -and assignedPlan.capabilityStatus -ne "Disabled")` | |
| All users with Viva Engage (formerly Yammer) Enterprise license assigned and enabled. | `user.assignedPlans -any (assignedPlan.service -eq "YammerEnterprise" -and assignedPlan.capabilityStatus -eq "Enabled")` | |
| All users with MicrosoftPrint license assigned and enabled. | `user.assignedPlans -any (assignedPlan.service -eq "MicrosoftPrint" -and assignedPlan.capabilityStatus -eq "Enabled")` | |
| All guest users in Entra ID | `(user.userType -eq "Guest")` | Users created in Entra ID or AD are “Members” and all users you invited in to your tenant are labeled as “Guest” |

<script src="{{ '/assets/js/cheat-sheet.js' | relative_url }}" defer></script>
