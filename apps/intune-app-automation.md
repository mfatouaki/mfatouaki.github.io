---
layout: default
title: "Intune App Automation"
seo_title: "Intune App Automation: free third-party app patching for Intune"
excerpt_text: "Intune App Automation keeps third-party Win32 apps up to date in Intune: 6,653 ready-made profiles, verified installers, packaging and publication with Microsoft Graph. Public preview."
permalink: /apps/intune-app-automation/
og_image: /assets/img/og/intune-app-automation.png
app_name: "Intune App Automation"
app_version: "1.0.0-beta.1"
app_repo: "https://github.com/mfatouaki/Intune-App-Automation"
app_download: "https://github.com/mfatouaki/Intune-App-Automation/releases"
app_screenshot: /assets/img/intune-app-automation/applications.png
---
<section class="px-hero">
  <div class="wrap">
    <div class="px-hero__in">
      <p class="px-eyebrow">Intune App Automation &middot; Public preview</p>
      <h1>Keep third-party Win32 apps up to date in Intune</h1>
      <p class="px-hero__lead">It finds each new version, checks the installer, packages it and publishes it to Intune with the same settings and groups.</p>
      <p class="px-cta">
        <a class="btn btn--light" href="https://github.com/mfatouaki/Intune-App-Automation/releases" rel="noopener">Download on GitHub</a>
        <a class="px-link" href="{{ '/apps/intune-app-automation/documentation/' | relative_url }}">Read the documentation</a>
      </p>
      <p class="px-note">Public preview, shaped by user feedback. Free app, not code-signed: check the SHA-256 on GitHub before you run it.</p>
    </div>
    <div class="px-hero__shot">
      <div class="px-frame">
        <img src="{{ '/assets/img/intune-app-automation/applications.png' | relative_url }}" alt="Intune App Automation applications page with three managed apps, their Intune and available versions, management mode and status" width="1280" height="800">
      </div>
    </div>
  </div>
</section>

<section class="px-facts" aria-label="Key facts">
  <div class="wrap">
    <ul>
      <li><strong>6,653 app profiles</strong><p>Ready-made profiles with silent switches, detection rule and signer policy.</p></li>
      <li><strong>Verified installers</strong><p>SHA-256 and signature check before anything is published.</p></li>
      <li><strong>No server, no agent</strong><p>A portable Windows app on an admin workstation.</p></li>
      <li><strong>Free</strong><p>Source code on GitHub under the MIT license.</p></li>
    </ul>
  </div>
</section>

<section class="px-sec">
  <div class="wrap">
    <div class="px-head">
      <h2>Stop repackaging the same apps by hand</h2>
      <p>Intune does not update third-party apps on its own. For every new Chrome, 7-Zip or Notepad++ version, someone has to download the installer, build the <code>.intunewin</code>, write the detection rule and assign the groups again. Intune App Automation does this work for you. You configure an app once.</p>
    </div>
    <ol class="px-steps">
      <li><span class="px-steps__n">01</span><h3>Find</h3><p>Get the latest version from WinGet, GitHub releases, a vendor JSON feed or a local or SMB folder.</p></li>
      <li><span class="px-steps__n">02</span><h3>Verify</h3><p>Check the SHA-256 from a trusted source, a valid Authenticode signature and an approved download host.</p></li>
      <li><span class="px-steps__n">03</span><h3>Package</h3><p>Build the <code>.intunewin</code> with a real detection rule: MSI codes, file version or registry.</p></li>
      <li><span class="px-steps__n">04</span><h3>Publish</h3><p>Send it to Intune with Microsoft Graph, using the same groups and settings as before.</p></li>
    </ol>
  </div>
</section>

<section class="px-sec">
  <div class="wrap px-rows">
    <div class="px-row">
      <div class="px-row__txt">
        <h3>Start from a ready-made profile</h3>
        <p>Search a catalogue of 6,653 profiles. Popular apps such as Chrome, Edge, 7-Zip, Zoom and Notepad++ come first.</p>
        <ul>
          <li>Every profile already has its silent switches, detection rule and signer policy.</li>
          <li>Create a custom app when the catalogue has no profile.</li>
          <li>Import, edit and export your own profiles.</li>
        </ul>
      </div>
      <div class="px-frame"><img src="{{ '/assets/img/intune-app-automation/catalogue.png' | relative_url }}" alt="Application catalogue window with a search for Firefox" width="1150" height="760" loading="lazy"></div>
    </div>
    <div class="px-row px-row--flip">
      <div class="px-row__txt">
        <h3>Run it on a schedule</h3>
        <p>Publish updates even when the app is closed. Create the schedule file in the app, then import it in Task Scheduler.</p>
        <ul>
          <li>Set each app to check only or automatic.</li>
          <li>Start with a pilot group, then widen.</li>
          <li>Users can be asked to close the app before it updates.</li>
        </ul>
      </div>
      <div class="px-frame"><img src="{{ '/assets/img/intune-app-automation/automation.png' | relative_url }}" alt="Automation page with the Windows account, the interval in hours and the Create the schedule file button" width="1280" height="800" loading="lazy"></div>
    </div>
    <div class="px-row">
      <div class="px-row__txt">
        <h3>Know what changed</h3>
        <p>Activity lists every check, package, publication and error. Reporting sums up the last 7 or 30 days.</p>
        <ul>
          <li>See apps checked, updates published and items that need attention.</li>
          <li>Export the report as HTML or CSV.</li>
          <li>Email reports are optional and off by default.</li>
        </ul>
      </div>
      <div class="px-frame"><img src="{{ '/assets/img/intune-app-automation/reporting.png' | relative_url }}" alt="Reporting page with counters for apps checked, updates published and items needing attention" width="1280" height="800" loading="lazy"></div>
    </div>
  </div>
</section>

<section class="px-band">
  <div class="wrap">
    <h2>Built to publish safely</h2>
    <div class="px-band__grid">
      <div><h3>Installers are verified</h3><p>The app checks the SHA-256, the Authenticode signature and the download host. An installer with an invalid signature is always rejected.</p></div>
      <div><h3>Pilot first</h3><p>Start with Check only, then switch a few apps to Automatic with a pilot group.</p></div>
      <div><h3>Users are told before apps close</h3><p>If a listed program is running, the user sees one notification and can snooze or close it and install.</p></div>
    </div>
  </div>
</section>

<section class="px-sec">
  <div class="wrap">
    <div class="px-head"><h2>Requirements</h2></div>
    <div class="px-cols">
      <div>
        <h3>On the workstation</h3>
        <ul>
          <li>Windows 10 or 11.</li>
          <li>Windows PowerShell 5.1 and .NET Framework 4.8.</li>
        </ul>
      </div>
      <div>
        <h3>In your tenant</h3>
        <ul>
          <li>An Entra ID App Registration with two Graph application permissions, <code>DeviceManagementApps.ReadWrite.All</code> and <code>Group.Read.All</code>, with administrator consent.</li>
          <li>An Intune test group for the first publications.</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="px-sec">
  <div class="wrap">
    <div class="px-head"><h2>Frequently asked questions</h2></div>
    <div class="px-faq">
      <details>
        <summary>What does public preview mean?</summary>
        <p>The app is complete, and I keep developing it from user feedback. Report problems and ideas in GitHub Issues.</p>
      </details>
      <details>
        <summary>Does it need a server or an agent on devices?</summary>
        <p>No. It is a portable Windows app. Everything stays in one folder on an admin workstation.</p>
      </details>
      <details>
        <summary>Which permissions does it need?</summary>
        <p>Two Microsoft Graph application permissions, <code>DeviceManagementApps.ReadWrite.All</code> and <code>Group.Read.All</code>, with administrator consent.</p>
      </details>
      <details>
        <summary>Why does Windows SmartScreen show a warning?</summary>
        <p>The app is free and not code-signed. Check the SHA-256 on GitHub before you run it, then choose More info and Run anyway.</p>
      </details>
      <details>
        <summary>How much does it cost?</summary>
        <p>Nothing. The source code is on GitHub under the MIT license.</p>
      </details>
    </div>
  </div>
</section>

<div class="wrap">
  <section class="px-final">
    <div>
      <h2>Get Intune App Automation</h2>
      <p>Download it from GitHub. Your feedback shapes the next versions.</p>
    </div>
    <a class="btn" href="https://github.com/mfatouaki/Intune-App-Automation/releases" rel="noopener">Download on GitHub</a>
  </section>
</div>
