---
layout: post
title: "Setting Up Microsoft Connected Cache (MCC) for Enterprise"
date: 2026-03-26
category: Intune
excerpt_text: "How to deploy Microsoft Connected Cache on a Hyper-V VM to reduce WAN bandwidth for Windows Update, Intune apps, and Microsoft content delivery."
slug: setting-up-microsoft-connected-cache-mcc-for-enterprise
---

Microsoft Connected Cache (MCC) is a software-only cache that runs on a Windows Server VM and stores Microsoft content locally — Windows updates, Intune app packages, Microsoft 365 updates. Clients discover the cache automatically via DHCP or Delivery Optimization policy and pull content from LAN instead of WAN.

This post covers the full setup: Hyper-V prerequisites, deployment from Azure, client configuration, and troubleshooting the most common issues.

---

## Architecture Overview

```
[Azure Portal]
  └── MCC Resource → generates deployment script
        ↓
[Windows Server (Hyper-V host)]
  └── MCC VM (WSL2 + nested virtualization)
        ↓ serves cache on port 80
[Windows Clients] ← discover via DHCP Option 235 or DO policy
```

MCC runs inside WSL2 on a Hyper-V VM. Clients use Delivery Optimization to request content — if MCC has it cached, it serves it directly on the local network.

---

## Prerequisites

**Server requirements:**
- Windows Server 2019 or 2022
- Hyper-V role enabled
- Nested virtualization enabled on the VM (if MCC runs inside a VM)
- WSL2 installed
- Outbound HTTPS to `*.azure.com`, `*.microsoft.com`, `*.delivery.mp.microsoft.com`

**Azure requirements:**
- Azure subscription
- Contributor rights on the target resource group

**Service account:**
- Must have **"Log on as a batch job"** right on the MCC server

![Screenshot — Prerequisites](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image.png)

![Screenshot — Prerequisites](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-1.png)


---

## Enabling Nested Virtualization

If your MCC server is itself a VM (common in enterprise environments), you need to enable nested virtualization before the MCC VM can run:

```powershell
# Run on the Hyper-V host, with the MCC VM powered off
Set-VMProcessor -VMName "MCC-Server" -ExposeVirtualizationExtensions $true
```

Then inside the MCC server VM, enable the Hyper-V tools and WSL2:

```powershell
# Enable Hyper-V management tools
Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-Tools-All -NoRestart

# Enable WSL2
wsl --install --no-distribution
```

Restart the server after this step.

---

## Creating the MCC Resource in Azure

1. Go to **Azure Portal** > search **Microsoft Connected Cache**
2. Create a new MCC resource in your resource group
3. Add a **Cache Node** — give it a name, set the cache drive and size
4. Under **Deployment**, copy the generated deployment script

The script looks like:

```bash
# Example — values come from your Azure portal
./mccinstall.sh \
  --customer-id "<your-customer-id>" \
  --cache-node-id "<your-cache-node-id>" \
  --customer-key "<your-customer-key>" \
  --release-version "stable"
```

> If your environment uses a **proxy with TLS inspection**, add the proxy certificate parameter. See the Troubleshooting section below.

---

## Running the Deployment

On the MCC server, run the deployment script from the directory where you saved it:

```bash
# Run from PowerShell (it invokes WSL internally)
.\mccinstall.sh --customer-id "..." --cache-node-id "..." --customer-key "..."
```

The script:
1. Creates a WSL2 instance
2. Pulls the MCC container image
3. Configures the cache storage path
4. Starts the MCC service on port 80

After ~5 minutes, the Cache Node status in Azure should show **Healthy**.

![Screenshot — Running the Deployment](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-20.png)

![Screenshot — Running the Deployment](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-19.png)


---

## Client Discovery — Two Methods

### Method 1: DHCP Option 235

Configure a DHCP scope option on your DHCP server:

| Option | Value |
|--------|-------|
| Option 235 | IP or FQDN of MCC server (e.g. `10.0.1.50`) |
| Vendor class | `MSFT 5.0` |

Clients that receive this DHCP option will automatically use MCC for Delivery Optimization downloads.

### Method 2: Intune Delivery Optimization Policy

For Intune-managed devices, create a **Device Configuration** profile:

- Profile type: **Settings catalog**
- Search: **Delivery Optimization**
- Setting: `DO Cache Host` → enter your MCC server IP or FQDN
- Setting: `DO Cache Host Source` → set to `1` (DHCP) or `2` (Policy)

Assign to your target device groups. Policy applies on next sync.

![Screenshot — Method 2: Intune Delivery Optimization Policy](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-17.png)


---

## Validation

**On the server — check cache health:**

```bash
# Open WSL and check the MCC service logs
wsl
journalctl -u mcc -f
```

**Test a cache hit manually:**

```powershell
# From the MCC server itself
Invoke-WebRequest -Uri "http://localhost/mscomtest/wuidt.gif" -UseBasicParsing

# From a client
Invoke-WebRequest -Uri "http://<MCC-IP>/mscomtest/wuidt.gif" -UseBasicParsing
```

A 200 response confirms the cache is reachable. After clients start downloading, check the **Cache Node** in Azure portal — the **Traffic** tab should show bytes served from cache vs. from internet.

![Screenshot — Validation](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-16.png)


---

## Troubleshooting

### "Unknown authority" certificate error

**Symptom:** MCC logs show TLS certificate errors when pulling content.

**Cause:** Your environment uses TLS inspection (SSL proxy). The proxy's root CA is not trusted inside the WSL environment.

**Fix:**
```bash
# Copy your root CA cert (PEM format) into WSL
wsl
cp /mnt/c/Temp/RootCA.crt /usr/local/share/ca-certificates/
update-ca-certificates
# Restart MCC
systemctl restart mcc
```

![Screenshot — "Unknown authority" certificate error](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-2.png)


### Cache Node stuck in "Not Healthy"

- Check outbound connectivity from the MCC server to `*.azure.com`
- Verify the service account has "Log on as a batch job" right
- Check WSL is running: `wsl --list --running`
- Review logs: `wsl journalctl -u mcc --since "1 hour ago"`

### Clients not using the cache

- Confirm DHCP Option 235 is set and clients are receiving it (`ipconfig /all`)
- Check DO policy is applied: `Get-DeliveryOptimizationStatus`
- Run `Get-DeliveryOptimizationPerfSnap` to see cache vs. internet bytes

---

## Uninstalling MCC

If you need a clean reinstall:

```powershell
# From the MCC server
.\mccinstall.sh --uninstall
```

This removes the WSL instance and cache data. You can then redeploy from the Azure portal script.

---

## Notes

- MCC caches **Microsoft content only**: Windows Update, Microsoft 365, Intune Win32 apps delivered via CDN, Xbox content. It does not cache third-party content.
- Cache size should be sized according to your site's device count and update frequency. Microsoft recommends at minimum 100 GB for a small site.
- MCC is free — there is no Azure cost beyond the VM itself.
