---
thumb: "/assets/img/thumbs/purview.svg"
layout: post
title: "Microsoft Purview Information Protection: Complete Deployment Guide"
date: 2024-12-02
category: Security
excerpt_text: "A complete guide to deploying Microsoft Purview Information Protection: sensitivity labels, DLP, eDiscovery, and a 5-phase deployment plan."
redirect_from:
  - /2026/12/03/microsoft-purview-information-protection-complete-deployment-guide/
slug: microsoft-purview-information-protection-complete-deployment-guide
---

Microsoft Purview Information Protection (MPIP) is Microsoft's solution for classifying, labeling, and protecting sensitive data, such as emails, Office files and PDFs. This guide covers the full deployment: from labeling strategy to DLP and eDiscovery.

## The 4 Pillars of MPIP

Microsoft Purview Information Protection is built around four pillars:

| Pillar | Goal |
|--------|------|
| **Know** | Identify and classify your sensitive data |
| **Protect** | Apply access controls and encryption |
| **Prevent** | Block data leaks with DLP |
| **Govern** | Manage the data lifecycle |

---

## Prerequisites and Licensing

Your license tier directly determines which features are available.

### M365 E3: Core Features

With E3, you get:
- Creating and publishing sensitivity labels
- **Manual labeling only** (user-driven)
- Basic DLP (Exchange, SharePoint, OneDrive)
- eDiscovery Standard (content search + legal hold)

### M365 E5 / Microsoft Purview Suite: Advanced Features

The E5 Compliance add-on (renamed **Microsoft Purview Suite** in October 2025) unlocks:
- **Auto-labeling** at the service level (no user action required)
- **AIP Unified Labeling Scanner** for on-premises file shares
- **Advanced DLP**: Windows endpoints, Teams, Chrome/Edge browsers
- **Content Explorer** and **Activity Explorer** (full audit trail)
- **eDiscovery Premium** (AI analysis, document review, legal exports)

> **Note**: If you hold the *Azure Information Protection P2* or *M365 E5 Compliance* SKUs, these have been consolidated into the **Microsoft Purview Suite** since October 2025.

---

## Sensitivity Label Taxonomy

A well-designed taxonomy is critical. Here is a recommended structure for a mid-sized organization:

| Label | Use Case | Encryption |
|-------|----------|-----------|
| **Public** | Content intended for external audiences | No |
| **Internal** | General internal use | No |
| **Restricted** | Limited confidential data | Optional |
| **Confidential** | Sensitive data (HR, Finance) | Yes |
| **Confidential\Partners** | Shared with specific partners | Yes (allowed domains) |
| **Secret-VIP** | Executive, M&A, litigation | Yes (highly restricted) |

### Design Rules

- Keep it to **5 to 7 labels** to drive user adoption
- Avoid deeply nested sublabels (max 2 levels)
- Name labels for what they **protect**, not who uses them
- Document each label with concrete real-world examples

---

## Configuring Labels in the Portal

### Step 1: Create the Label

In the **Microsoft Purview portal** > Information Protection > Labels:

1. Click **+ Create a label**
2. Enter the name, user description, and admin description
3. Choose the scope: **Files & emails** and/or **Teams meetings**

### Step 2: Configure Protection

For Confidential and Secret-VIP labels:
- Enable **encryption**
- Choose **Assign permissions now** or **Let users assign permissions**
- Define permission levels: Viewer, Reviewer, Co-Author, Co-Owner
- Set expiration if required

### Step 3: Configure Visual Markings

- **Header**: text, color, alignment
- **Footer**: same
- **Watermark**: diagonal text, size, color

> Visual markings are not security controls. They serve to raise user awareness.

### Step 4: Publish via a Label Policy

1. **Information Protection** > **Label policies** > **Publish labels**
2. Select the labels to publish
3. Choose the user/group scope (start with a pilot group)
4. Configure default label and mandatory labeling settings
5. Name the policy and publish

Synchronization takes **up to 24 hours** to reach Office clients.

---

## Auto-labeling (E5 Required)

Auto-labeling automatically applies labels to content matching SIT (Sensitive Information Type) rules.

### Two Modes

**Client-side:** Applied when users edit documents or write emails in Office apps. The label is recommended or applied, and the user decides to accept or reject it.

**Service-side (automatic):** The label is applied directly to content at rest in SharePoint/OneDrive/Exchange, with no user action. This is the mode that supports **simulation**.

### Configuration

1. **Information Protection** > **Auto-labeling**
2. Create a new policy
3. Choose workloads (Exchange, SharePoint, OneDrive)
4. Define conditions using built-in or custom SITs
5. **Always run the policy in simulation mode first** before going live (service-side policies)

> Always run the **simulation** for 7 to 14 days before enabling auto-labeling in production. Analyze results in Activity Explorer.

---

## AIP Unified Labeling Scanner (E5 Required)

The AIP scanner labels files on Windows network shares and on-premises file servers.

### Architecture

```text
[Scanner Server]
  ├── OS: Windows Server 2016/2019/2022
  ├── SQL Server: for the scanner database
  ├── Service account: dedicated account with least privilege
  └── Connectivity: to Microsoft 365 over the network
```

### Supported Operating Systems

The scanner runs on Windows Server only:

- Windows Server 2012 R2, 2016, 2019, 2022

### Installation and Configuration

```powershell
# 1. Install the full Information Protection client on the Windows Server first
#    (it provides the PurviewInformationProtection module)

# 2. Install the scanner
Install-Scanner -SqlServerInstance "SQLSERVER\Instance" -Cluster "ClusterName"

# 3. Authenticate the scanner (app registered in Microsoft Entra ID)
Set-Authentication -AppId "<AppId>" -AppSecret "<Secret>" -TenantId "<TenantId>" -DelegatedUser "<scanner@contoso.com>"

# 4. Discovery first: no enforcement
Set-ScannerContentScan -Schedule Manual -DiscoverInformationTypes PolicyOnly -Enforce Off

# 5. Add a repository
Add-ScannerRepository -OverrideContentScanJob Off -Path "\\server\share"

# 6. Run a scan cycle
Start-Scan
```

---

## Data Loss Prevention (DLP)

DLP prevents unauthorized sharing of sensitive data.

### DLP Deployment Strategy

| Phase | Action |
|-------|--------|
| 1 | Data inventory (Content Explorer) |
| 2 | Create DLP rules in **test mode** |
| 3 | Analyze matches (false positives/negatives) |
| 4 | Enable **Policy Tips** (user warnings) |
| 5 | Enable **blocks** after validation |

### Covered Workloads

- **Exchange**: inbound/outbound emails
- **SharePoint / OneDrive**: shared files
- **Teams**: messages and file shares
- **Windows Endpoints** (E5): local activity on managed devices

### Example DLP Rule: Credit Card Numbers

```text
Condition : Content contains [Credit Card Number] with confidence ≥ 85%
             AND shared with [People outside my organization]
Action    : Block sharing
             Send notification to user
             Alert security team
Exception : Group [Finance-Authorized]
```

---

## eDiscovery

Microsoft Purview offers three levels of eDiscovery depending on your license.

> This section describes the current eDiscovery experience in the Microsoft Purview portal. Microsoft retired the classic eDiscovery experiences, including classic Content Search, on August 31, 2025.

### Levels and Licenses

| Level | License | Capabilities |
|-------|---------|--------------|
| **Content Search** | E3 | Search across Exchange, SharePoint, Teams |
| **eDiscovery Standard** | E3 | + Cases, legal holds, exports |
| **eDiscovery Premium** | E5 | + AI analysis, review sets, deduplication, OCR |

### eDiscovery Premium Workflow

1. **Create a case** in the Purview portal
2. **Add custodians** and their data sources
3. **Place a legal hold** on identified sources
4. **Run a collection** with search queries
5. **Review** in the review set (filters, annotations, tags)
6. **Analyze**: themes, near-duplicates, email threads
7. **Export** in the required format (PST, PDF, native)

---

## SuperUser / Azure RMS Super User

The **Super User** role allows decrypting any content protected by Azure RMS, which is useful for eDiscovery or emergency recovery.

### Key Rules

- **Never** enable this role permanently
- Enable only for the duration of the operation
- All actions are logged in **Azure AD audit logs**
- Use a dedicated account for this role

```powershell
# Enable Super User feature on the tenant
Enable-AipServiceSuperUserFeature

# Add a user to the Super User group
Add-AipServiceSuperUser -EmailAddress "admin@domain.com"

# Check active Super Users
Get-AipServiceSuperUser

# Disable after use
Disable-AipServiceSuperUserFeature
```

---

## 5-Phase Deployment Plan

### Phase 1: Inventory (Weeks 1-2)
- Enable Content Explorer
- Identify what sensitive data types are present
- Catalog sources: Exchange, SharePoint, OneDrive, file shares

### Phase 2: Taxonomy and Pilot (Weeks 3-5)
- Define label taxonomy with business stakeholders
- Create and configure labels in the portal
- Deploy to a pilot group (20-50 users)
- Train pilot users

### Phase 3: Full Rollout (Weeks 6-10)
- Expand label policy to the entire organization
- Enable auto-labeling in simulation mode
- Deploy DLP policies in test mode

### Phase 4: Go Live (Weeks 11-14)
- Activate auto-labeling after simulation validation
- Enable DLP enforcement, workload by workload
- Deploy the AIP scanner on on-premises shares

### Phase 5: Ongoing Optimization
- Monitor via Activity Explorer and DLP alerts
- Refine rules based on false positives
- Train new users
- Quarterly label and rule review

---

## Deployment Pitfalls to Avoid

**User adoption:** Manual labeling fails if users don't understand why they're labeling. Invest in training and internal communications before rollout.

**DLP false positives:** Built-in SITs (card numbers, SSNs) often produce false positives. Always test in simulation mode before enabling blocks.

**Encryption and compatibility:** RMS encryption can break automated workflows (third-party tools, processing scripts). Identify these flows upfront and create specific exceptions.

**Label governance:** Once a label is published and in use, modifying or deleting it is complex. Take the time to design the taxonomy correctly from the start.
