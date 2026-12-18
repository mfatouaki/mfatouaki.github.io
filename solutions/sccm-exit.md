---
layout: default
title: "SCCM Exit"
seo_title: "SCCM Exit: ConfigMgr to Intune migration tool"
excerpt_text: "SCCM Exit is one workspace to scan, decide, prepare and publish your migration from Configuration Manager to Intune: apps, GPO, baselines, collections and OSD task sequences. Demo on request."
permalink: /solutions/sccm-exit/
---
<section class="px-hero">
  <div class="wrap">
    <div class="px-hero__in">
      <p class="px-eyebrow">SCCM Exit &middot; Migration workspace</p>
      <h1>Move from Configuration Manager to Intune with a review at every step</h1>
      <p class="px-hero__lead">One workspace for apps, GPO, baselines, collections and OSD task sequences, from the first scan to the pilot.</p>
      <p class="px-cta">
        <a class="btn btn--light" href="mailto:contact@mehdifatouaki.com?subject=SCCM%20Exit">Request a demo</a>
        <a class="px-link" href="#overview">Watch the 30-second overview</a>
      </p>
      <p class="px-note">Status: demo, in testing. It uses fictional data and simulated publishing, and has not yet been validated against a real SCCM or Intune environment.</p>
    </div>
    <div class="px-hero__shot">
      <div class="px-frame">
        <img src="{{ '/assets/img/sccm-exit/inventory.png' | relative_url }}" alt="SCCM Exit inventory with applications, group policies, baselines, collections and a task sequence" width="1440" height="1395">
      </div>
    </div>
  </div>
</section>

<section class="px-facts" aria-label="Key facts">
  <div class="wrap">
    <ul>
      <li><strong>Five object types</strong><p>Applications, GPO, baselines, collections and task sequences in one inventory.</p></li>
      <li><strong>Review before publishing</strong><p>You approve the exact version of every generated file.</p></li>
      <li><strong>Source never changed</strong><p>Source objects are never deleted or modified.</p></li>
      <li><strong>Reversible</strong><p>Published items can be revised or rolled back.</p></li>
    </ul>
  </div>
</section>

<section class="px-sec">
  <div class="wrap">
    <div class="px-head">
      <h2>From spreadsheets to a reviewed migration plan</h2>
      <p>Leaving Configuration Manager means taking an inventory of years of apps, GPO, baselines, collections and task sequences, then deciding what to migrate, rebuild or retire. Many objects have no direct equivalent, and a task sequence cannot simply be copied. Done by hand, it is easy to miss a dependency or publish something nobody reviewed.</p>
    </div>
    <ol class="px-steps">
      <li><span class="px-steps__n">01</span><h3>Scan</h3><p>List applications, group policies, baselines, collections and task sequences in one place.</p></li>
      <li><span class="px-steps__n">02</span><h3>Decide</h3><p>Migrate, rebuild or retire each item, with an owner, a due date and its blockers.</p></li>
      <li><span class="px-steps__n">03</span><h3>Prepare</h3><p>Use guided editors for Win32 detection and requirements, device CSP settings, dynamic groups and detection scripts.</p></li>
      <li><span class="px-steps__n">04</span><h3>Publish</h3><p>Read every generated file, approve it, assign a pilot, validate it, then roll out in waves.</p></li>
    </ol>
  </div>
</section>

<section class="px-sec">
  <div class="wrap px-rows">
    <div class="px-row">
      <div class="px-row__txt">
        <h3>OSD task sequences to Autopilot, step by step</h3>
        <p>Analyze a task sequence and map each step to its Intune equivalent. Nothing counts as done until a person has reviewed it.</p>
        <ul>
          <li>Prepare Autopilot profiles, the Enrollment Status Page and Device Preparation policies.</li>
          <li>Document each replacement and its conditions.</li>
          <li>Publish with checkpoints.</li>
        </ul>
      </div>
      <div class="px-frame"><img src="{{ '/assets/img/sccm-exit/autopilot-map.png' | relative_url }}" alt="Mapping the steps of an OSD task sequence to Autopilot and Intune" width="1440" height="1050" loading="lazy"></div>
    </div>
    <div class="px-row px-row--flip">
      <div class="px-row__txt">
        <h3>Plan the rollout in waves</h3>
        <p>Group items into waves with an owner, a target date and a pilot scope. Track readiness and progress as the migration moves.</p>
        <ul>
          <li>Pilot assignment and pilot validation are separate steps.</li>
          <li>Readiness shows ready and blocked items per wave.</li>
          <li>Export an executive report.</li>
        </ul>
      </div>
      <div class="px-frame"><img src="{{ '/assets/img/sccm-exit/waves.png' | relative_url }}" alt="Migration waves with owner, target date and readiness" width="1440" height="1000" loading="lazy"></div>
    </div>
  </div>
</section>

<section class="px-band">
  <div class="wrap">
    <h2>Nothing changes without your approval</h2>
    <div class="px-band__grid">
      <div><h3>Review before publishing</h3><p>You read every generated file, approve that exact version, then publish.</p></div>
      <div><h3>Source objects stay untouched</h3><p>SCCM Exit never deletes or modifies source objects. Retiring an item only records the decision.</p></div>
      <div><h3>Revise, roll back, restore</h3><p>Published items can be revised or rolled back. Verified backups are built in.</p></div>
    </div>
  </div>
</section>

<section class="px-sec" id="overview">
  <div class="wrap">
    <div class="px-head">
      <h2>See it in 30 seconds</h2>
      <p>The demo is a local web app with 12 fictional objects, including a fictional OSD task sequence. It does not connect to SCCM, Active Directory or Intune.</p>
    </div>
    <div class="px-video">
      <video controls playsinline preload="metadata" width="1920" height="1080" aria-label="SCCM Exit, 30-second overview">
        <source src="{{ '/assets/video/sccm-exit-30s.mp4' | relative_url }}" type="video/mp4">
      </video>
    </div>
  </div>
</section>

<section class="px-sec">
  <div class="wrap">
    <div class="px-head"><h2>Requirements</h2></div>
    <div class="px-cols">
      <div>
        <h3>Demo</h3>
        <p class="px-cols__sub">Available now, on request.</p>
        <ul>
          <li>Windows with the ASP.NET Core 10 runtime.</li>
          <li>No Node.js or SQL Server needed.</li>
        </ul>
      </div>
      <div>
        <h3>Real environment</h3>
        <p class="px-cols__sub">Planned, not yet validated.</p>
        <ul>
          <li>Access to your Configuration Manager SMS Provider and Active Directory, from a single Windows host.</li>
          <li>An Entra ID app registration with certificate authentication and the Intune Graph permissions reviewed for your tenant.</li>
          <li>SQL Server, HTTPS and Entra sign-in for the web app.</li>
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
        <summary>Is it ready for production?</summary>
        <p>Not yet. The workflow is complete in the demo, but the connectors to Configuration Manager and Intune have not been validated in a real environment. Test it in a lab first.</p>
      </details>
      <details>
        <summary>Does it change my SCCM or Active Directory?</summary>
        <p>No. SCCM Exit never deletes or modifies source objects. Retiring an item only records the decision.</p>
      </details>
      <details>
        <summary>What does the demo do with my data?</summary>
        <p>Nothing leaves your machine. The demo runs locally on loopback with fictional data and simulated publishing.</p>
      </details>
      <details>
        <summary>How will licensing, support and refunds work?</summary>
        <p>These will be defined at launch.</p>
      </details>
    </div>
  </div>
</section>

<div class="wrap">
  <section class="px-final">
    <div>
      <h2>Pricing is announced at launch</h2>
      <p>The paid version is planned. Request a demo to see the workflow on a sample migration.</p>
    </div>
    <a class="btn" href="mailto:contact@mehdifatouaki.com?subject=SCCM%20Exit">Request a demo</a>
  </section>
</div>
