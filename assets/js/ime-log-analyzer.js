/* IME log analyzer. Runs in the browser. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  if (!$('ime-list')) return;
  var E = ToolKit.esc, PAGE = 300;
  var entries = [], shown = [], limit = PAGE, lvl = 0, idMap = {}, codeMap = {};

  var EXIT = {
    0: 'Success', 2: 'File not found', 3: 'Path not found', 5: 'Access denied', 87: 'Invalid parameter',
    1602: 'User cancelled the installation (MSI)', 1603: 'Fatal error during installation (MSI)', 1605: 'Product is not installed (MSI)',
    1618: 'Another installation is already in progress (MSI)', 1619: 'Package could not be opened (MSI)', 1620: 'Package could not be opened, invalid (MSI)',
    1625: 'Installation prohibited by system policy (MSI)', 1638: 'Another version of this product is already installed (MSI)',
    1641: 'Success, restart initiated', 1707: 'Success (MSI)', 3010: 'Success, restart required'
  };
  var HR = {
    '0x80070005': 'Access denied (E_ACCESSDENIED)', '0x80070002': 'File not found', '0x80070003': 'Path not found',
    '0x80070057': 'Invalid parameter (E_INVALIDARG)', '0x80004005': 'Unspecified error (E_FAIL)', '0x80070490': 'Element not found',
    '0x800700B7': 'Cannot create a file that already exists', '0x80070643': 'Fatal error during installation (1603, MSI)',
    '0x80070652': 'Another installation is already in progress (1618, MSI)', '0x800704C7': 'Operation cancelled by the user (1223)',
    '0x80070BC2': 'Success, restart required (3010)',
    '0x87D1041C': 'The application was not detected after installation completed successfully'
  };
  function hex(n) { return '0x' + (n >>> 0).toString(16).toUpperCase().padStart(8, '0'); }
  function meaning(key) {
    if (key.indexOf('0x') === 0) {
      var k = '0x' + key.slice(2).toUpperCase().padStart(8, '0');
      if (HR[k]) return HR[k];
      var n = parseInt(key.slice(2), 16);
      if ((n & 0xFFFF0000) === 0x80070000 && EXIT[n & 0xFFFF]) return 'Win32 error ' + (n & 0xFFFF) + ': ' + EXIT[n & 0xFFFF];
      return '';
    }
    return EXIT[+key] || '';
  }

  /* ---------- parser ---------- */
  var CM = /<!\[LOG\[([\s\S]*?)\]LOG\]!><time="([^"]*)" date="([^"]*)" component="([^"]*)" context="([^"]*)" type="(\d)" thread="(\d*)" file="([^"]*)">/g;
  function parse(text) {
    var out = [], m;
    text = text.replace(/^\uFEFF/, '');
    CM.lastIndex = 0;
    while ((m = CM.exec(text))) out.push({ msg: m[1].replace(/\r\n?/g, '\n').trim(), time: m[2].replace(/[+-]\d+$/, '').slice(0, 12), date: m[3], comp: m[4], type: +m[6] === 3 ? 3 : +m[6] === 2 ? 2 : 1 });
    if (!out.length) {
      text.split(/\r?\n/).forEach(function (l) {
        if (!l.trim()) return;
        out.push({ msg: l, time: '', date: '', comp: '', type: /\b(error|fail(ed|ure)?|exception)\b/i.test(l) ? 3 : /\bwarn(ing)?\b/i.test(l) ? 2 : 1 });
      });
    }
    return out;
  }
  var GUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  function analyze() {
    idMap = {}; codeMap = {};
    entries.forEach(function (e, i) {
      e.low = e.msg.toLowerCase();
      var ids = e.msg.match(GUID) || [], seen = {};
      ids.forEach(function (g) {
        g = g.toLowerCase(); if (seen[g]) return; seen[g] = 1;
        var o = idMap[g] || (idMap[g] = { n: 0, err: 0, name: '' });
        o.n++; if (e.type === 3) o.err++;
      });
      var nm, re = /"Id"\s*:\s*"([0-9a-f-]{36})"\s*,\s*"Name"\s*:\s*"([^"]+)"/gi;
      while ((nm = re.exec(e.msg))) { var o2 = idMap[nm[1].toLowerCase()]; if (o2 && !o2.name) o2.name = nm[2]; }
      re = /"Name"\s*:\s*"([^"]+)"\s*,\s*"Id"\s*:\s*"([0-9a-f-]{36})"/gi;
      while ((nm = re.exec(e.msg))) { var o3 = idMap[nm[2].toLowerCase()]; if (o3 && !o3.name) o3.name = nm[1]; }
      var codes = {}, c;
      (e.msg.match(/0x[0-9a-f]{8}\b/gi) || []).forEach(function (h) { codes['0x' + h.slice(2).toUpperCase()] = 1; });
      var rx = /exit\s*code\s*(?:is|was|=|:)?\s*[:=]?\s*(-?\d{1,10})\b/gi;
      while ((c = rx.exec(e.msg))) {
        var v = parseInt(c[1], 10);
        codes[v < 0 ? hex(v) : String(v)] = 1;
      }
      Object.keys(codes).forEach(function (k) {
        var o4 = codeMap[k] || (codeMap[k] = { n: 0, first: i });
        o4.n++;
      });
    });
  }

  /* ---------- render ---------- */
  function fmtTime(e) { return (e.date ? e.date + ' ' : '') + e.time; }
  function renderStats() {
    var c = [0, 0, 0, 0], comps = {};
    entries.forEach(function (e) { c[e.type]++; if (e.comp) comps[e.comp] = 1; });
    var first = entries[0], last = entries[entries.length - 1];
    var items = [['Entries', entries.length], ['Errors', c[3]], ['Warnings', c[2]], ['Span', first && first.time ? fmtTime(first) + ' to ' + fmtTime(last) : 'n/a']];
    var cn = Object.keys(comps); if (cn.length) items.push(['Components', cn.join(', ')]);
    $('ime-stats').innerHTML = items.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + E(x[1]) + '</dd></div>'; }).join('');
  }
  function renderCodes() {
    var keys = Object.keys(codeMap).sort(function (a, b) { return codeMap[b].n - codeMap[a].n; }).slice(0, 40);
    $('ime-codes-wrap').hidden = !keys.length;
    $('ime-codes').innerHTML = keys.map(function (k) {
      return '<tr><th scope="row"><code>' + E(k) + '</code></th><td>' + codeMap[k].n + '</td><td>' + E(meaning(k) || 'No description in this tool') + '</td><td><button class="btn-sm" type="button" data-code="' + E(k) + '">Show lines</button></td></tr>';
    }).join('');
  }
  function renderIds() {
    var keys = Object.keys(idMap).sort(function (a, b) { return idMap[b].err - idMap[a].err || idMap[b].n - idMap[a].n; }).slice(0, 200);
    $('ime-id').innerHTML = '<option value="">All app and policy IDs</option>' + keys.map(function (k) {
      var o = idMap[k]; return '<option value="' + k + '">' + E((o.name ? o.name + ' ' : '') + k + ' (' + o.n + (o.err ? ', ' + o.err + ' errors' : '') + ')') + '</option>';
    }).join('');
  }
  var LV = { 1: 'Info', 2: 'Warning', 3: 'Error' };
  function renderList() {
    var q = $('ime-q').value.trim().toLowerCase(), id = $('ime-id').value;
    shown = entries.filter(function (e) {
      return (!lvl || e.type >= lvl) && (!id || e.low.indexOf(id) > -1) && (!q || e.low.indexOf(q) > -1);
    });
    $('ime-count').textContent = shown.length + ' of ' + entries.length + ' entries' + (shown.length > limit ? ', showing the first ' + limit : '') + '.';
    $('ime-list').innerHTML = shown.slice(0, limit).map(function (e) {
      var first = e.msg.split('\n')[0], long = e.msg.length > first.length || first.length > 160;
      return '<li class="ime__row ime__row--' + e.type + '"><details' + '><summary><span class="ime__t">' + E(e.time || '') + '</span><span class="ime__l">' + LV[e.type] + '</span><span class="ime__m">' + E(first.length > 160 ? first.slice(0, 160) + '...' : first) + '</span></summary>' + (long || e.comp ? '<pre>' + E(e.msg) + (e.comp ? '\n\n[' + E(e.comp) + ' ' + E(e.date) + ']' : '') + '</pre>' : '') + '</details></li>';
    }).join('');
    $('ime-more').hidden = shown.length <= limit;
  }
  function load(text, name) {
    entries = parse(text); limit = PAGE; lvl = 0;
    Array.prototype.forEach.call(document.querySelectorAll('[data-lvl]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lvl') === '0' ? 'true' : 'false'); });
    $('ime-q').value = '';
    if (!entries.length) { $('ime-result').hidden = true; $('ime-name').textContent = 'No log entries found in this text.'; return; }
    analyze(); renderStats(); renderCodes(); renderIds(); renderList();
    $('ime-result').hidden = false;
    $('ime-name').textContent = (name ? name + ': ' : '') + entries.length + ' entries read.';
  }

  /* ---------- events ---------- */
  function readFile(f) {
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var b = new Uint8Array(r.result), t;
      try { t = (b[0] === 0xFF && b[1] === 0xFE) ? new TextDecoder('utf-16le').decode(b) : new TextDecoder('utf-8').decode(b); } catch (e) { t = ''; }
      load(t, f.name);
    };
    r.readAsArrayBuffer(f);
  }
  $('ime-file').addEventListener('change', function (e) { readFile(e.target.files[0]); e.target.value = ''; });
  var drop = $('ime-drop');
  ['dragover', 'dragenter'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (n) { drop.addEventListener(n, function () { drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { e.preventDefault(); readFile(e.dataTransfer.files[0]); });
  $('ime-paste-btn').addEventListener('click', function () {
    var p = $('ime-paste'); p.hidden = !p.hidden; this.setAttribute('aria-expanded', p.hidden ? 'false' : 'true');
    if (!p.hidden) $('ime-text').focus();
  });
  $('ime-parse').addEventListener('click', function () { load($('ime-text').value, 'Pasted text'); });
  $('ime-clear').addEventListener('click', function () {
    entries = []; $('ime-text').value = ''; $('ime-result').hidden = true;
    $('ime-name').textContent = 'Drop a log file here, or open one.';
  });
  $('ime-sample').addEventListener('click', function () {
    function L(m, t, d, ty) { return '<![LOG[' + m + ']LOG]!><time="' + t + '" date="' + d + '" component="IntuneManagementExtension" context="" type="' + ty + '" thread="12" file="">'; }
    var app = '7f3c1d0e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';
    load([
      L('[Win32App] Get policies = [{"Id":"' + app + '","Name":"7-Zip 23.01","Intent":3}]', '09:14:02.114', '12-7-2026', 1),
      L('[Win32App] Start installing app ' + app, '09:14:05.402', '12-7-2026', 1),
      L('[Win32App] Process finished with exit code 0 for app ' + app, '09:14:41.870', '12-7-2026', 1),
      L('[Win32App] Detection after install failed for app ' + app + ' with 0x87D1041C', '09:14:42.120', '12-7-2026', 3),
      L('[Win32App] Install command exit code 1603 for app 0c9b5a21-5d6e-4f70-8192-a3b4c5d6e7f8', '09:20:10.031', '12-7-2026', 3),
      L('Access is denied. 0x80070005', '09:21:00.500', '12-7-2026', 2)
    ].join('\r\n'), 'Example');
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-lvl]'), function (b) {
    b.addEventListener('click', function () {
      lvl = +b.getAttribute('data-lvl'); limit = PAGE;
      Array.prototype.forEach.call(document.querySelectorAll('[data-lvl]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      renderList();
    });
  });
  var tm;
  $('ime-q').addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { limit = PAGE; renderList(); }, 150); });
  $('ime-id').addEventListener('change', function () { limit = PAGE; renderList(); });
  $('ime-more').addEventListener('click', function () { limit += PAGE; renderList(); });
  $('ime-codes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-code]'); if (!b) return;
    $('ime-q').value = b.getAttribute('data-code'); limit = PAGE; renderList();
    $('ime-list').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('ime-copy').addEventListener('click', function () {
    ToolKit.copy(this, shown.map(function (e) { return [fmtTime(e), LV[e.type], e.msg.replace(/\n/g, ' ')].join('\t'); }).join('\n'));
  });
})();
