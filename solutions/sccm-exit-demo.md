---
published: false
layout: product
title: "Request a demo"
seo_title: "Request a free SCCM Exit demo"
excerpt_text: "Request the free SCCM Exit demo. Tell me about your Configuration Manager environment and I send you the demo by email. Live edition on quote."
og_image: /assets/img/og/sccm-exit.png
permalink: /solutions/sccm-exit/demo/
---
<div class="wrap px-demo-page">
  <section class="px-final px-final--dark px-final--form" id="demo">
    <div class="px-demo__intro">
      <h2>Request your free SCCM Exit demo</h2>
      <p>Tell me about your environment. I send you the demo by email and answer your questions.</p>
      <ul class="px-demo__points">
        <li><strong>Demo, free.</strong> The full workflow in a local web app, on a sample inventory.</li>
        <li><strong>Live, on quote.</strong> Your Configuration Manager site and your Intune tenant. The price depends on your environment.</li>
        <li><strong>One answer by email.</strong> No call needed to get the demo.</li>
      </ul>
    </div>
    <form class="px-form" id="demo-form" action="https://api.web3forms.com/submit" method="POST">
      <input type="hidden" name="access_key" value="b3bb4698-c5a8-4ddc-b1df-00221f63b675">
      <input type="hidden" name="subject" value="SCCM Exit: demo request">
      <input type="hidden" name="from_name" value="mehdifatouaki.com">
      <input type="checkbox" name="botcheck" class="px-form__bot" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="px-form__row">
        <div><label for="df-first">First name *</label><input id="df-first" name="first_name" type="text" autocomplete="given-name" required></div>
        <div><label for="df-last">Last name *</label><input id="df-last" name="last_name" type="text" autocomplete="family-name" required></div>
      </div>
      <label for="df-company">Company name *</label>
      <input id="df-company" name="company" type="text" autocomplete="organization" required>
      <label for="df-email">Work email *</label>
      <input id="df-email" name="email" type="email" autocomplete="email" required aria-describedby="df-email-hint">
      <p class="px-form__hint" id="df-email-hint">Please use a business email address. Personal addresses (Gmail, Yahoo, Hotmail...) are not accepted.</p>
      <div class="px-form__row">
        <div><label for="df-phone">Phone number</label><input id="df-phone" name="phone" type="tel" autocomplete="tel"></div>
        <div><label for="df-devices">Managed devices *</label>
          <select id="df-devices" name="managed_devices" required>
            <option value="" selected disabled>Select</option>
            <option>Under 500</option>
            <option>500 to 2,000</option>
            <option>2,000 to 10,000</option>
            <option>More than 10,000</option>
          </select></div>
      </div>
      <div class="px-form__row">
        <div><label for="df-role">Your role *</label>
          <select id="df-role" name="role" required>
            <option value="" selected disabled>Select</option>
            <option>Endpoint / Intune engineer</option>
            <option>IT manager</option>
            <option>Consultant or MSP</option>
            <option>Other</option>
          </select></div>
        <div><label for="df-setup">Current setup *</label>
          <select id="df-setup" name="current_setup" required>
            <option value="" selected disabled>Select</option>
            <option>Configuration Manager only</option>
            <option>Co-management with Intune</option>
            <option>Already moving to Intune</option>
            <option>Other</option>
          </select></div>
      </div>
      <label for="df-questions">What do you want to migrate, or any question?</label>
      <textarea id="df-questions" name="message" rows="3"></textarea>
      <label for="df-source">How did you hear about me?</label>
      <select id="df-source" name="heard_from">
        <option value="" selected>Select</option>
        <option>Search engine</option>
        <option>LinkedIn</option>
        <option>GitHub</option>
        <option>A colleague</option>
        <option>Other</option>
      </select>
      <label class="px-form__check" for="df-consent"><input id="df-consent" name="consent" type="checkbox" value="yes" required><span>I agree that my details are used to reply to this request. *</span></label>
      <button class="btn" type="submit">Request the free demo</button>
      <p class="px-form__msg" id="demo-msg" role="status" aria-live="polite"></p>
      <p class="px-form__req">* Required field</p>
    </form>
  </section>
</div>
<script>
(function(){var f=document.getElementById('demo-form'),m=document.getElementById('demo-msg');if(!f)return;
var em=document.getElementById('df-email');
var personal=/@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me|proton|protonmail|gmx|mail|yandex|orange|wanadoo|free|laposte|sfr)\.[a-z.]+$/i;
f.addEventListener('submit',function(e){e.preventDefault();
if(personal.test(em.value.trim())){m.textContent='Please use a business email address.';em.focus();return;}
var b=f.querySelector('button');b.disabled=true;m.textContent='Sending...';
fetch(f.action,{method:'POST',headers:{'Accept':'application/json'},body:new FormData(f)}).then(function(r){return r.json()}).then(function(d){
if(d.success){f.reset();m.textContent='Thank you. I will send you the demo by email.';}else{m.textContent='Could not send. Please try again.';b.disabled=false;}
}).catch(function(){m.textContent='Could not send. Please try again.';b.disabled=false;});});})();
</script>
