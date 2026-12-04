---
layout: post
title: "Setting Up Microsoft Connected Cache (MCC) for Enterprise"
date: 2026-03-26
category: Intune
excerpt_text: "Deploy Microsoft Connected Cache: hardware, installation, DHCP and Intune configuration, and troubleshooting."
slug: setting-up-microsoft-connected-cache-mcc-for-enterprise
cover: https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image.png
cover_alt: "Microsoft Connected Cache sizing table"
---

## **1. Introduction**

Microsoft Connected Cache (MCC) is a powerful solution for optimizing network bandwidth by caching software content locally. Whether you are managing a small branch or a massive enterprise site, this guide covers requirements, installation, and troubleshooting.

## **2. Hardware Requirements**

Before deploying, ensure your hardware meets the Microsoft recommendations based on your site size:

![Before deploying, ensure your hardware meets the Microsoft recommendations based on your site size](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image.png)

![Before deploying, ensure your hardware meets the Microsoft recommendations based on your site size](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-1.png)

## **3. Prerequisites & Roles**

- **Role Requirement:** Contributor role on the resource group.
- **Service Account:** Ensure the account can “log on as a batch job” on the MCC server.
- **Network:** Refer to [Microsoft Connected Cache endpoints](https://aka.ms/mcc-endpoints) for firewall and service requirements.

## **4. Installation Steps**

**4.1 Prepare the Hyper-V Host**

Run this from the Hyper-V Host to enable nested virtualization:

```powershell
Set-VMProcessor -VMName "Servername" -ExposeVirtualizationExtensions $true
```

**4.2 Configure the MCC VM**

Log into your MCC VM and run the following commands in an elevated PowerShell window:

- **Install Hyper-V Tools:**

```powershell
Install-WindowsFeature -Name Hyper-V -IncludeManagementTools
```

*Note: If this fails, try `Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All` and restart*.

- **Install WSL 2:**

```powershell
wsl.exe --install --no-distribution
```

- **Download the Deployment Package:**

```powershell
Add-AppxPackage https://aka.ms/do-mcc-ent-windows-x64
```

**4.3 Deployment & Authentication**

Run the **Cache Node Deployment Command** provided in your Azure portal (as seen in the “Deployment” tab). If your environment uses a proxy, append the following to the command: `-proxyTlsCertificatePemFileName "Cert.PEM"`

![Run the Cache Node Deployment Command provided in your Azure portal (as seen in the “Deployment” tab)](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-20.png)

![Run the Cache Node Deployment Command provided in your Azure portal (as seen in the “Deployment” tab)](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-19.png)

You can use the code below to define your credentials in PowerShell. The values are placeholders: do not save a real password in a script file.

```powershell
$User = "Domain\Account"
$pw = ConvertTo-SecureString "Password" -AsPlainText -force
$myLocalAccountCredential = [pscredential]::new($User,$pw)
```

## **5. Client Discovery via DHCP & Intune**

**5.1 DHCP Server**

To ensure clients find the cache server, you must configure **DHCP Option 235**.

- **Type:** String.
- **Code:** 235.
- **Value:** IP address or FQDN of the MCC server.

![Screenshot showing DHCP custom option configuration example on Windows Server](https://techcommunity.microsoft.com/t5/s/gxcuf89792/images/bS00Mzg5MDU2LUVFZk5Uaw)

### **5.2 Intune Configuration**

Create a Configuration Profile for Delivery Optimization:

- **DO Cache Host Source:** Set to **1** (DHCP Option 235) or **2** (DHCP Option 235 Force).

![DO Cache Host Source: Set to 1 (DHCP Option 235) or 2 (DHCP Option 235 Force)](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-17.png)

## **6. Troubleshooting & Validation**

### **6.1 Troubleshooting from the Server**

If you encounter errors, you must move into the WSL (Windows Subsystem for Linux) environment where the MCC container runs to inspect the logs.

- **Access the MCC Environment:** Open a command prompt and enter the specific Ubuntu instance for MCC: `wsl -d Ubuntu-24.04-Mcc`
- **View Real-time Logs:** Once inside the WSL prompt, run this command to see the IoT Edge system logs and identify runtime errors: `sudo iotedge system logs -- -f`
- **Identify Certificate Issues:** Look for “x509: certificate signed by unknown authority” warnings. This usually indicates that TLS inspection is blocking the connection.

### **Common Fix: Manual Certificate Injection**

If your logs show certificate errors (even if you specified a PEM during install), manually update the WSL certificate store:

![If your logs show certificate errors (even if you specified a PEM during install), manually update the WSL](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-2.png)

1. **Copy Certificates:** Move your Root and Intermediate certificates from a Windows folder (e.g., `C:\temp`) to the WSL store:
   `sudo cp /mnt/c/temp/Root.PEM /usr/local/share/ca-certificates/Root.crt`
   `sudo cp /mnt/c/temp/int.PEM /usr/local/share/ca-certificates/int.crt`
2. **Update Store:** Refresh the certificate authorities: `sudo update-ca-certificates`

### **6.2 Testing the MCC Server**

You can verify the cache is functioning by attempting to pull a test file directly from the local host or a client device.

- **From the MCC Host (Local):** Run the following command in PowerShell or a terminal to ensure the local service responds: `wget http://localhost/filestreamingservice/files/7bc846e0-af9c-49be-a03d-bb04428c9bb5/Microsoft.png?cacheHostOrigin=dl.delivery.mp.microsoft.com`
- **From a Client Device:** Use the IP address of the MCC server to verify network accessibility: `http://[HostMachine-IP-address]/filestreamingservice/files/7bc846e0-af9c-49be-a03d-bb04428c9bb5/Microsoft.png?cacheHostOrigin=dl.delivery.mp.microsoft.com`
- **Azure Portal Check:** If successful, the Cache Node status in the Azure portal should display as **Healthy**.

![Azure Portal Check: If successful, the Cache Node status in the Azure portal should display as Healthy](https://mfatouaki.wordpress.com/wp-content/uploads/2026/03/image-16.png)

### **How to Uninstall MCC**

If you need to perform a clean re-installation, use the following commands:

```powershell
$User = "Domain\Account"
$pw = ConvertTo-SecureString "password" -AsPlainText -force
$myLocalAccountCredential = [pscredential]::new($User,$pw)
Push-Location (deliveryoptimization-cli mcc-get-scripts-path);
.\uninstallmcconwsl.ps1 -mccLocalAccountCredential $myLocalAccountCredential
```
