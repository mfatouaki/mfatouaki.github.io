(function () {
  var term = document.getElementById('term');
  if (!term) return;
  var body = document.getElementById('term-body'), out = document.getElementById('term-out');
  var form = document.getElementById('term-form'), input = document.getElementById('term-input');
  var chips = document.getElementById('term-chips');
  var posts = JSON.parse(document.getElementById('term-data').textContent);
  var hist = [], hi = -1;
  form.hidden = false; chips.hidden = false;

  function line(text, cls) { var d = document.createElement('div'); if (cls) d.className = cls; d.textContent = text; out.appendChild(d); return d; }
  function echo(cmd) { var d = document.createElement('div'); var p = document.createElement('span'); p.className = 'c'; p.textContent = 'PS C:\\> '; d.appendChild(p); d.appendChild(document.createTextNode(cmd)); out.appendChild(d); }
  function link(i, p) {
    var d = document.createElement('div'), a = document.createElement('a');
    a.href = p.u; a.textContent = (i + 1 < 10 ? ' ' : '') + (i + 1) + '  ' + p.t;
    var s = document.createElement('span'); s.className = 'd'; s.textContent = '  [' + p.c + ']';
    d.appendChild(a); d.appendChild(s); out.appendChild(d);
  }
  var cmds = {
    help: function () {
      ['Commands:', '  ls [topic]    list articles (topics: ' + topicsList() + ')', '  grep <word>   search inside all articles', '  stack         tools I work with', '  open <n>      open article number n', '  whoami        who writes this blog', '  certs         certifications', '  github        open GitHub', '  linkedin      open LinkedIn', '  theme         switch light / dark', '  clear         clear the screen'].forEach(function (l) { line(l, 'd'); });
    },
    ls: function (a) {
      var t = (a[0] || '').toLowerCase(), n = 0;
      posts.forEach(function (p, i) { if (!t || p.c.toLowerCase().replace(/\s/g, '') === t.replace(/\s/g, '')) { link(i, p); n++; } });
      if (!n) line('No articles for topic: ' + a.join(' '), 'err');
    },
    open: function (a) {
      var i = parseInt(a[0], 10) - 1;
      if (!(i >= 0 && i < posts.length)) return line('Usage: open <number>  (see ls)', 'err');
      line('Opening ' + posts[i].t + ' ...', 'd'); location.href = posts[i].u;
    },
    whoami: function () {
      line('mehdi fatouaki', 'ok'); line('Modern Workplace | Intune | Entra ID | Defender | SCCM | Purview', 'd');
    },
    certs: function () { ['Cybersecurity Architect Expert  (SC-100)', 'Enterprise Administrator Expert  (MS-102)', 'MS-700', 'MS-500', 'Microsoft Certified Trainer  (MCT)'].forEach(function (l) { line(l, 'd'); }); },
    github: function () { line('Opening GitHub ...', 'd'); window.open('https://github.com/mfatouaki', '_blank', 'noopener'); },
    linkedin: function () { line('Opening LinkedIn ...', 'd'); window.open('https://www.linkedin.com/in/mehdif/', '_blank', 'noopener'); },
    theme: function () { var b = document.getElementById('toggle-theme'); if (b) b.click(); line('Theme: ' + document.documentElement.getAttribute('data-theme'), 'd'); },
    stack: function () {
      [['Intune', 'Win32 apps, remediations, Autopilot'], ['Entra ID', 'Conditional Access, device lifecycle'], ['Defender', 'MDE onboarding, ASR, policies'], ['SCCM', 'Task sequences, WIM servicing'], ['Purview', 'Labels, DLP, eDiscovery'], ['PowerShell', 'Graph API, automation']].forEach(function (r) { line((r[0] + '          ').slice(0, 11) + r[1], 'd'); });
    },
    grep: function (a) {
      var q = a.join(' ').toLowerCase();
      if (!q) return line('Usage: grep <word>', 'err');
      var url = document.getElementById('search').getAttribute('data-index');
      line('Searching ' + posts.length + ' articles ...', 'd');
      fetch(url).then(function (r) { return r.json(); }).then(function (d) {
        var n = 0;
        d.forEach(function (p) {
          var t = (p.text || ''), i = t.toLowerCase().indexOf(q), ti = p.title.toLowerCase().indexOf(q);
          if (i < 0 && ti < 0) return;
          n++;
          var row = document.createElement('div'), a2 = document.createElement('a');
          a2.href = p.url; a2.textContent = p.title; row.appendChild(a2); out.appendChild(row);
          if (i >= 0) line('  ...' + t.slice(Math.max(0, i - 40), i + q.length + 50).replace(/\s+/g, ' ') + '...', 'd');
        });
        if (!n) line('No match for: ' + q, 'err');
        body.scrollTop = body.scrollHeight;
      });
    },
    sudo: function () { line('Nice try. You are not an administrator here.', 'err'); },
    rm: function () { line('Access denied. Tamper protection is on.', 'err'); },
    exit: function () { line('There is nowhere to go. Try: ls', 'd'); },
    clear: function () { out.innerHTML = ''; var b = document.getElementById('term-boot'); if (b) b.remove(); }
  };
  cmds.cat = cmds.open; cmds.dir = cmds.ls; cmds.cls = cmds.clear; cmds['?'] = cmds.help;
  function topicsList() { var s = {}; posts.forEach(function (p) { s[p.c] = 1; }); return Object.keys(s).join(', '); }

  function run(raw) {
    var v = raw.trim(); echo(raw);
    if (v) { hist.push(v); hi = hist.length; var parts = v.split(/\s+/), c = parts.shift().toLowerCase().replace(/^get-/, ''); if (cmds[c]) cmds[c](parts); else line("'" + parts.concat(c).pop() + "' is not recognized. Type help.", 'err'); }
    body.scrollTop = body.scrollHeight;
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value; input.value = ''; run(v); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' && hist.length) { e.preventDefault(); hi = Math.max(0, hi - 1); input.value = hist[hi]; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
    else if (e.key === 'Tab') { e.preventDefault(); var v = input.value.toLowerCase(); if (v) { var m = Object.keys(cmds).filter(function (k) { return k.indexOf(v) === 0; }); if (m.length === 1) input.value = m[0]; } }
  });
  term.addEventListener('click', function (e) { if (e.target.tagName !== 'A' && !window.getSelection().toString()) input.focus({ preventScroll: true }); });
    // auto-typed intro command
  if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var intro = 'whoami', k = 0;
    setTimeout(function () {
      if (input.value || hist.length) return;
      var iv = setInterval(function () {
        if (input.value.length > k) { clearInterval(iv); return; }
        input.value = intro.slice(0, ++k);
        if (k === intro.length) { clearInterval(iv); setTimeout(function () { if (input.value === intro) { input.value = ''; run(intro); } }, 400); }
      }, 90);
    }, 1200);
  }
  chips.addEventListener('click', function (e) { var c = e.target.getAttribute && e.target.getAttribute('data-cmd'); if (c) run(c); });
})();
