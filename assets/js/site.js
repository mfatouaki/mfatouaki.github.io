(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* Theme toggle */
  var tt = $('#toggle-theme');
  if (tt) tt.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  var paint = function () {
    var c = document.documentElement.getAttribute('data-theme') === 'dark' ? '#0B141D' : '#EEF1EF';
    $$('meta[name="theme-color"]').forEach(function (m) { m.content = c; });
  };
  paint();
  if (tt) tt.addEventListener('click', paint);

  /* Tools menu */
  var mb = $('#tools-menu-btn'), ml = $('#tools-menu');
  if (mb && ml) {
    var closeMenu = function (focus) { ml.hidden = true; mb.setAttribute('aria-expanded', 'false'); if (focus) mb.focus(); };
    mb.addEventListener('click', function (ev) {
      var open = ml.hidden;
      ml.hidden = !open; mb.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { var a = $('a', ml); if (a && ev.detail === 0) a.focus(); }
    });
    document.addEventListener('click', function (e) { if (!ml.hidden && !e.target.closest('#tools-menu-wrap')) closeMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (ml.hidden) return;
      if (e.key === 'Escape') { closeMenu(true); return; }
      var items = $$('a', ml), i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    });
    ml.addEventListener('focusout', function (e) { if (!ml.hidden && e.relatedTarget && !e.relatedTarget.closest('#tools-menu-wrap')) closeMenu(false); });
  }

  /* Topic filter */
  var topics = $$('.topic');
  topics.forEach(function (b) {
    b.addEventListener('click', function () {
      topics.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var t = b.getAttribute('data-topic');
      history.replaceState(null, '', t === 'all' ? location.pathname : '#' + t);
      $$('.row').forEach(function (r) { r.hidden = t !== 'all' && r.getAttribute('data-topic') !== t; });
    });
  });

  if (location.hash && topics.length) { var h = location.hash.slice(1); topics.forEach(function (b) { if (b.getAttribute('data-topic') === h) b.click(); }); }

  /* Post: code boxes, TOC, lightbox */
  var body = $('#post-body');
  if (body) {
    $$('pre', body).forEach(function (pre) {
      var host = pre.closest('.highlighter-rouge') || pre;
      var cls = (host.className.match(/language-([\w-]+)/) || [])[1] || 'code';
      var label = { powershell: 'PowerShell', ps1: 'PowerShell', bash: 'Shell', sh: 'Shell', json: 'JSON', xml: 'XML', sql: 'SQL', kql: 'KQL', plaintext: 'Text', text: 'Text', code: 'Code', yaml: 'YAML', batch: 'Batch', bat: 'Command Prompt', cmd: 'Command Prompt', python: 'Python' }[cls.toLowerCase()] || cls;
      var box = document.createElement('div'); box.className = 'codebox';
      var bar = document.createElement('div'); bar.className = 'codebox__bar';
      var name = document.createElement('span'); name.textContent = label;
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'copy'; btn.textContent = 'Copy';
      btn.addEventListener('click', function () {
        var txt = pre.innerText;
        var ok = function () { btn.textContent = 'Copied'; btn.classList.add('done'); setTimeout(function () { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 1600); };
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, function () {});
      });
      bar.appendChild(name); bar.appendChild(btn);
      host.parentNode.insertBefore(box, host);
      box.appendChild(bar); box.appendChild(host);
      host.style.margin = '0'; host.style.borderRadius = '0';
    });

    var bar = document.createElement('div'); bar.className = 'progress'; document.body.appendChild(bar);
    var upd = function () { var h = document.documentElement; var m = h.scrollHeight - h.clientHeight; bar.style.transform = 'scaleX(' + (m > 0 ? Math.min(1, h.scrollTop / m) : 0) + ')'; };
    window.addEventListener('scroll', upd, { passive: true }); upd();

    $$('h2[id], h3[id]', body).forEach(function (h) {
      var a = document.createElement('a'); a.className = 'anchor'; a.href = '#' + h.id; a.textContent = '#'; a.setAttribute('aria-label', 'Copy link to this section');
      a.addEventListener('click', function () { try { navigator.clipboard.writeText(location.origin + location.pathname + '#' + h.id); a.textContent = 'copied'; setTimeout(function () { a.textContent = '#'; }, 1400); } catch (e) {} });
      h.appendChild(a);
    });

    var heads = $$('h2, h3', body);
    var list = $('#toc-list'), toc = $('#toc');
    var mobileList = $('#toc-mobile-list'), mobileToc = $('#toc-mobile');
    if (heads.length > 2 && list) {
      heads.forEach(function (h, i) {
        if (!h.id) h.id = 'sec-' + i;
        var li = document.createElement('li');
        if (h.tagName === 'H3') li.className = 'sub';
        var a = document.createElement('a'); a.href = '#' + h.id; var cl = h.cloneNode(true); $$('.anchor', cl).forEach(function (x) { x.remove(); }); a.textContent = cl.textContent.trim();
        li.appendChild(a); list.appendChild(li);
        if (mobileList) {
          if (!h.hasAttribute('tabindex')) h.tabIndex = -1;
          mobileList.appendChild(li.cloneNode(true));
        }
      });
      toc.hidden = false;
      if (mobileList && mobileToc) {
        mobileToc.hidden = false;
        mobileList.addEventListener('click', function (e) {
          if (e.target.closest('a') && !e.defaultPrevented && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
            mobileToc.open = false;
          }
        });
      }
      var links = $$('#toc-list a, #toc-mobile-list a');
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            if (e.isIntersecting) {
              links.forEach(function (l) { l.classList.toggle('on', l.getAttribute('href') === '#' + e.target.id); });
            }
          });
        }, { rootMargin: '-80px 0px -70% 0px' });
        heads.forEach(function (h) { io.observe(h); });
      }
    }

    $$('img', body).forEach(function (img) {
      img.loading = 'lazy';
      if (img.closest('a')) return;
      img.tabIndex = 0; img.setAttribute('role', 'button');
      var zoom = function () {
        var lb = document.createElement('div'); lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image preview'); lb.tabIndex = -1;
        var big = document.createElement('img'); big.src = img.currentSrc || img.src; big.alt = img.alt || '';
        lb.appendChild(big);
        var close = function () { lb.remove(); document.removeEventListener('keydown', onKey); img.focus(); };
        var onKey = function (e) {
          if (e.key === 'Escape') close();
          if (e.key === 'Tab') e.preventDefault();
        };
        lb.addEventListener('click', close); document.addEventListener('keydown', onKey);
        document.body.appendChild(lb); lb.focus();
      };
      img.addEventListener('click', zoom);
      img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoom(); } });
    });
  }

  /* Search */
  var dlg = $('#search'), input = $('#search-input'), res = $('#search-results'), empty = $('#search-empty');
  var data = null, sel = -1;
  function load(cb) {
    if (data) return cb();
    fetch(dlg.getAttribute('data-index')).then(function (r) { return r.json(); }).then(function (j) { data = j; cb(); });
  }
  function render() {
    var q = input.value.trim().toLowerCase();
    res.innerHTML = ''; sel = -1;
    var items = data.filter(function (p) {
      if (!q) return true;
      return q.split(/\s+/).every(function (w) { return (p.title + ' ' + p.topic + ' ' + p.desc + ' ' + p.text).toLowerCase().indexOf(w) > -1; });
    });
    empty.hidden = items.length > 0;
    items.forEach(function (p) {
      var li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small');
      a.href = p.url; a.textContent = p.title; s.textContent = p.topic; a.appendChild(s); li.appendChild(a); res.appendChild(li);
    });
  }
  var opener = null;
  function open() { if (dlg.hidden) opener = document.activeElement; dlg.hidden = false; input.value = ''; load(render); input.focus(); }
  function close() { dlg.hidden = true; if (opener) opener.focus(); }
  var ob = $('#open-search');
  if (ob) ob.addEventListener('click', open);
  if (dlg) {
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = [input].concat($$('a', res)), i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    });
    input.addEventListener('input', function () { if (data) render(); });
    input.addEventListener('keydown', function (e) {
      var as = $$('a', res);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!as.length) return;
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length;
        as.forEach(function (a, i) { a.classList.toggle('sel', i === sel); });
        as[sel].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && as.length) {
        as[sel < 0 ? 0 : sel].click();
      }
    });
  }
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (e.key === 'Escape' && dlg && !dlg.hidden) close();
    else if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && tag !== 'input' && tag !== 'textarea') { e.preventDefault(); open(); }
  });
})();
