---
layout: default
title: "SCCM Exit"
seo_title: "SCCM Exit: ConfigMgr to Intune migration tool"
excerpt_text: "SCCM Exit is one workspace to scan, decide, prepare and publish your migration from Configuration Manager to Intune: apps, GPO, baselines, collections and OSD task sequences. Demo available."
permalink: /solutions/sccm-exit/
---
<div class="wrap sx">
  <section class="intro intro--page">
    <a class="back" href="{{ '/solutions/' | relative_url }}">&larr; All solutions</a>
    <h1>SCCM Exit</h1>
    <p class="proj__lead">One workspace to move from Configuration Manager to Intune: apps, GPO, baselines, collections and OSD task sequences, from scan to pilot, with a review at every step.</p>
    <p class="proj__links">
      <a class="btn" href="{{ '/downloads/SCCM-Exit-demo.zip' | relative_url }}">Download the demo</a>
      <a class="proj__link" href="mailto:contact@mehdifatouaki.com?subject=SCCM%20Exit">Request a demo or early access</a>
    </p>
    <p class="proj__note">Status: demo, in testing. The demo uses fictional data and simulated publishing. It has not yet been validated against a real SCCM or Intune environment. A paid version is planned.</p>
  </section>

  <div class="video">
    <video controls playsinline preload="metadata" width="1920" height="1080" aria-label="SCCM Exit, 30-second overview">
      <source src="{{ '/assets/video/sccm-exit-30s.mp4' | relative_url }}" type="video/mp4">
    </video>
  </div>

  <h2>The problem</h2>
  <p>Leaving Configuration Manager means taking an inventory of years of apps, GPO, compliance baselines, collections and OS deployment task sequences. For each one you have to decide what to migrate, rebuild or retire, then recreate it in Intune. Many objects have no direct equivalent, and a task sequence cannot simply be copied. Today this is mostly spreadsheets and manual work, and it is easy to miss a dependency or publish something nobody reviewed.</p>

  <h2>Key features</h2>
  <ul>
    <li><strong>One inventory.</strong> Applications, group policies, compliance baselines, device collections and task sequences in a single list, with owners, due dates and blockers.</li>
    <li><strong>Decide, then rebuild with guidance.</strong> Migrate, rebuild or retire each item. Guided editors cover Win32 detection and requirements, device CSP settings, dynamic groups and detection scripts.</li>
    <li><strong>Review before publishing.</strong> You read every generated file, approve that exact version, then publish. Pilot assignment and pilot validation are separate steps.</li>
    <li><strong>OSD to Autopilot.</strong> Analyze a task sequence, map each step, prepare Autopilot profiles, the Enrollment Status Page and Device Preparation policies, and publish with checkpoints.</li>
    <li><strong>Waves and reporting.</strong> Plan the rollout in waves, track readiness and progress, and export an executive report.</li>
    <li><strong>Safe by design.</strong> Source objects are never deleted. Published items can be revised or rolled back, and verified backups are built in.</li>
  </ul>

  <h2>Demo</h2>
  <p>The demo is a local web app with 12 fictional objects. You can try the whole workflow, including a fictional OSD task sequence, without connecting to SCCM, Active Directory or Intune.</p>
  <div class="shots">
    <img src="{{ '/assets/img/sccm-exit/inventory.png' | relative_url }}" alt="SCCM Exit inventory with applications, group policies, baselines, collections and a task sequence" loading="lazy">
    <img src="{{ '/assets/img/sccm-exit/autopilot-map.png' | relative_url }}" alt="Mapping the steps of an OSD task sequence to Autopilot and Intune" loading="lazy">
    <img src="{{ '/assets/img/sccm-exit/waves.png' | relative_url }}" alt="Migration waves with pilot prerequisites" loading="lazy">
  </div>
  <p><a class="btn" href="{{ '/downloads/SCCM-Exit-demo.zip' | relative_url }}">Download the demo (7 MB)</a></p>

  <h2>Requirements</h2>
  <p><strong>To run the demo:</strong></p>
  <ul>
    <li>Windows with the ASP.NET Core 10 runtime installed.</li>
    <li>Extract the ZIP and run <code>Run.ps1</code> in PowerShell, then open <code>http://127.0.0.1:5080</code>. No Node.js or SQL Server needed.</li>
  </ul>
  <p><strong>For a real environment (planned, not yet validated):</strong></p>
  <ul>
    <li>Access to your Configuration Manager SMS Provider and Active Directory, from a single Windows host.</li>
    <li>An Entra ID app registration with certificate authentication and the Intune Graph permissions reviewed for your tenant.</li>
    <li>SQL Server, HTTPS and Entra sign-in for the web app.</li>
  </ul>

  <h2>Pricing</h2>
  <p>The paid version is not released yet. Pricing and licensing will be announced at launch. <a href="mailto:contact@mehdifatouaki.com?subject=SCCM%20Exit%20early%20access">Contact me</a> to give feedback or get early access.</p>

  <h2>Frequently asked questions</h2>
  <h3>Is it ready for production?</h3>
  <p>Not yet. The workflow is complete in the demo, but the connectors to Configuration Manager and Intune have not been validated in a real environment. Test it in a lab first.</p>
  <h3>Does it change my SCCM or Active Directory?</h3>
  <p>No. SCCM Exit never deletes or modifies source objects. Retiring an item only records the decision.</p>
  <h3>What does the demo do with my data?</h3>
  <p>Nothing leaves your machine. The demo runs locally on loopback with fictional data and simulated publishing.</p>
  <h3>How will licensing, support and refunds work?</h3>
  <p>These will be defined at launch. Ask me in the meantime.</p>

  <p class="proj__links">
    <a class="proj__link" href="mailto:contact@mehdifatouaki.com">Contact</a>
  </p>
</div>
