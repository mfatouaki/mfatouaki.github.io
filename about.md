---
layout: default
title: About Me
permalink: /about/
---
<div class="wrap" markdown="1">
<div class="about" markdown="1">
<div class="about__main" markdown="1">

# About Me

I'm a Modern Workplace consultant, my day-to-day is Intune, endpoint management, and Microsoft 365 security.

Over the years I've worked on a lot of real-world projects: Windows 10 to 11 migrations, Zero Trust rollouts, Autopilot deployments, co-management with SCCM, Entra ID hardening… the kind of stuff that looks simple on paper but gets messy fast in production.

On this blog, I share what actually works: lessons learned, technical guides, and the things I wish I'd found documented somewhere when I was troubleshooting at 11pm.

## Projects I built

Tools I wrote for my own deployments and now share as open source.

<ul class="about__projects">
{%- for p in site.data.projects limit:4 %}
  <li><a href="https://github.com/mfatouaki/{{ p.name }}" rel="noopener"><strong>{{ p.title }}</strong></a><span>{{ p.note | truncate: 130 }}</span></li>
{%- endfor %}
</ul>

<a href="{{ '/projects/' | relative_url }}">All projects</a> · <a href="{{ '/tools/' | relative_url }}">Browser tools</a>

## Work with me

I'm open to new missions and collaborations on Intune, Entra ID, SCCM and Microsoft 365 security. If you have a project like the ones above, or want to exchange on Modern Workplace topics, contact me.

<p class="about__cta"><a class="btn" href="mailto:contact@mehdifatouaki.com">Email me</a> <a class="btn btn--ghost" href="https://www.linkedin.com/in/mehdif/" rel="noopener">LinkedIn</a></p>

</div>
<aside class="about__side" aria-label="Certifications and contact">
<ul class="badges">
  <li><img src="https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/mct-program-badge-208pixel.png" alt="Microsoft Certified Trainer (MCT)" loading="lazy"></li>
  <li><img src="https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/image.png" alt="Microsoft Certified: Cybersecurity Architect Expert" loading="lazy"></li>
  <li><img src="https://mfatouaki.wordpress.com/wp-content/uploads/2024/01/microsoft365-enterprise-adminstrator-expert-600x600-1.png" alt="Microsoft 365 Certified: Enterprise Administrator Expert" loading="lazy"></li>
</ul>
</aside>
</div>
</div>
