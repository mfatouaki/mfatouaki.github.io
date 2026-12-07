/* Win32 app detection script builder. Runs in the browser. */
(function () {
  'use strict';
  var box = document.getElementById('w32-rules'), out = document.getElementById('w32-out');
  if (!box || !out) return;
  var codeEl = out.querySelector('code'), status = document.getElementById('w32-status');
  var rules = [], result = '', uid = 0;
  var TYPES = [['file', 'File or folder'], ['registry', 'Registry'], ['uninstall', 'Uninstall entry (DisplayName)'], ['msi', 'MSI product code']];
  var OPS = [['ge', 'is at least'], ['eq', 'is exactly'], ['gt', 'is greater than']];

  function newRule(type) { return { id: ++uid, type: type || 'file', path: '', check: type === 'registry' ? 'value' : 'exists', name: '', op: 'ge', ver: '', val: '', code: '' }; }

  function opts(list, cur) { return list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''); }
  function f(r, key, label, ph, wide) {
    var id = 'w32-' + r.id + '-' + key;
    return '<div class="w32__f' + (wide ? ' w32__f--wide' : '') + '"><label for="' + id + '">' + label + '</label><input id="' + id + '" data-k="' + key + '" type="text" spellcheck="false" autocomplete="off" placeholder="' + ph + '" value="' + ToolKit.esc(r[key]).replace(/"/g, '&quot;') + '"></div>';
  }
  function sel(r, key, label, list) {
    var id = 'w32-' + r.id + '-' + key;
    return '<div class="w32__f"><label for="' + id + '">' + label + '</label><select id="' + id + '" data-k="' + key + '" data-re="1">' + opts(list, r[key]) + '</select></div>';
  }
  function fields(r) {
    var h = '';
    if (r.type === 'file') {
      h += sel(r, 'check', 'Check', [['exists', 'File exists'], ['folder', 'Folder exists'], ['version', 'File version']]);
      h += f(r, 'path', 'Path', '%ProgramFiles%\\7-Zip\\7z.exe', true);
      if (r.check === 'version') h += sel(r, 'op', 'Version', OPS) + f(r, 'ver', 'Value', '23.1');
    } else if (r.type === 'registry') {
      h += sel(r, 'check', 'Check', [['key', 'Key exists'], ['value', 'Value exists'], ['equals', 'Value equals'], ['version', 'Value version']]);
      h += f(r, 'path', 'Key', 'HKLM\\SOFTWARE\\Contoso\\App', true);
      if (r.check !== 'key') h += f(r, 'name', 'Value name (empty for Default)', 'DisplayVersion');
      if (r.check === 'equals') h += f(r, 'val', 'Expected data', '1');
      if (r.check === 'version') h += sel(r, 'op', 'Version', OPS) + f(r, 'ver', 'Value', '1.2.3');
    } else if (r.type === 'uninstall') {
      h += f(r, 'name', 'DisplayName (wildcards allowed)', '7-Zip*', true);
      h += sel(r, 'op', 'Version', OPS) + f(r, 'ver', 'Value (empty for any version)', '23.1');
    } else {
      h += f(r, 'code', 'Product code', '{23170F69-40C1-2702-2301-000001000000}', true);
    }
    return h;
  }
  function renderRules() {
    box.innerHTML = rules.map(function (r, i) {
      return '<fieldset class="w32__rule" data-id="' + r.id + '"><legend>Rule ' + (i + 1) + '</legend>' +
        '<div class="w32__grid">' + sel(r, 'type', 'Type', TYPES) + fields(r) + '</div>' +
        (rules.length > 1 ? '<button class="btn-sm w32__rm" type="button" data-rm="' + r.id + '">Remove rule ' + (i + 1) + '</button>' : '') +
        '</fieldset>';
    }).join('');
  }

  /* ---------- generator ---------- */
  function q(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }
  var HIVES = { HKLM: 'HKEY_LOCAL_MACHINE', HKCU: 'HKEY_CURRENT_USER', HKCR: 'HKEY_CLASSES_ROOT', HKU: 'HKEY_USERS', HKCC: 'HKEY_CURRENT_CONFIG' };
  function regPath(p) {
    p = p.trim().replace(/^Registry::/i, '').replace(/^(HKLM|HKCU|HKCR|HKU|HKCC):?(\\|$)/i, function (m, h, s) { return HIVES[h.toUpperCase()] + s; });
    return 'Registry::' + p.replace(/\\+$/, '');
  }
  function ready(r) {
    if (r.type === 'file') return !!r.path.trim() && (r.check !== 'version' || !!r.ver.trim());
    if (r.type === 'registry') return !!r.path.trim() && (r.check !== 'equals' || r.val !== '') && (r.check !== 'version' || !!r.ver.trim());
    if (r.type === 'uninstall') return !!r.name.trim();
    return /^\{?[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\}?$/i.test(r.code.trim());
  }
  var HELP_VER = [
    'function ConvertTo-Ver {',
    '    param([string]$Text)',
    "    $m = [regex]::Match($Text, '\\d+(\\.\\d+){0,3}')",
    '    if (-not $m.Success) { return $null }',
    '    $v = $m.Value',
    "    if ($v -notmatch '\\.') { $v += '.0' }",
    '    [version]$v',
    '}',
    '',
    'function Test-Version {',
    '    param([string]$Actual, [string]$Operator, [string]$Expected)',
    '    $a = ConvertTo-Ver $Actual',
    '    $e = ConvertTo-Ver $Expected',
    '    if (-not $a -or -not $e) { return $false }',
    '    switch ($Operator) {',
    "        'ge' { return ($a -ge $e) }",
    "        'eq' { return ($a -eq $e) }",
    "        'gt' { return ($a -gt $e) }",
    '    }',
    '    return $false',
    '}',
    ''
  ];
  var HELP_UNINST = [
    'function Get-UninstallEntry {',
    '    param([string]$Name)',
    '    $roots = @(',
    "        'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',",
    "        'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'",
    '    )',
    '    Get-ChildItem -Path $roots -ErrorAction SilentlyContinue |',
    '        ForEach-Object { Get-ItemProperty -LiteralPath $_.PSPath -ErrorAction SilentlyContinue } |',
    '        Where-Object { $_.DisplayName -like $Name }',
    '}',
    ''
  ];
  function generate(list) {
    var needVer = list.some(function (r) { return (r.type === 'file' && r.check === 'version') || (r.type === 'registry' && r.check === 'version') || (r.type === 'uninstall' && r.ver.trim()); });
    var needUn = list.some(function (r) { return r.type === 'uninstall'; });
    var L = ['# Custom detection script for an Intune Win32 app.', '# Detected = exit code 0 and output on STDOUT. Any other result = not detected.', "$ErrorActionPreference = 'Stop'", ''];
    if (needVer) L = L.concat(HELP_VER);
    if (needUn) L = L.concat(HELP_UNINST);
    L.push('$detected = $true', '', 'try {');
    list.forEach(function (r, i) {
      var n = '    # Rule ' + (i + 1) + ': ';
      if (r.type === 'file') {
        L.push(n + (r.check === 'exists' ? 'file exists' : r.check === 'folder' ? 'folder exists' : 'file version'));
        L.push('    $path = [Environment]::ExpandEnvironmentVariables(' + q(r.path.trim()) + ')');
        if (r.check === 'exists') L.push('    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { $detected = $false }');
        else if (r.check === 'folder') L.push('    if (-not (Test-Path -LiteralPath $path -PathType Container)) { $detected = $false }');
        else {
          L.push('    if (Test-Path -LiteralPath $path -PathType Leaf) {');
          L.push('        if (-not (Test-Version (Get-Item -LiteralPath $path).VersionInfo.FileVersion ' + q(r.op) + ' ' + q(r.ver.trim()) + ')) { $detected = $false }');
          L.push('    } else { $detected = $false }');
        }
      } else if (r.type === 'registry') {
        var rp = q(regPath(r.path)), nm = q(r.name);
        L.push(n + (r.check === 'key' ? 'key exists' : r.check === 'value' ? 'value exists' : r.check === 'equals' ? 'value equals' : 'value version'));
        if (r.check === 'key') L.push('    if (-not (Test-Path -LiteralPath ' + rp + ')) { $detected = $false }');
        else {
          L.push('    $key = Get-Item -LiteralPath ' + rp + ' -ErrorAction SilentlyContinue');
          L.push('    if (-not ($key -and ($key.GetValueNames() -contains ' + nm + '))) { $detected = $false }');
          if (r.check === 'equals') L.push('    elseif ([string]$key.GetValue(' + nm + ') -ne ' + q(r.val) + ') { $detected = $false }');
          if (r.check === 'version') L.push('    elseif (-not (Test-Version ([string]$key.GetValue(' + nm + ')) ' + q(r.op) + ' ' + q(r.ver.trim()) + ')) { $detected = $false }');
        }
      } else if (r.type === 'uninstall') {
        L.push(n + 'uninstall entry');
        L.push('    $apps = @(Get-UninstallEntry ' + q(r.name.trim()) + ')');
        if (r.ver.trim()) L.push('    if (-not ($apps | Where-Object { Test-Version $_.DisplayVersion ' + q(r.op) + ' ' + q(r.ver.trim()) + ' })) { $detected = $false }');
        else L.push('    if ($apps.Count -eq 0) { $detected = $false }');
      } else {
        var g = '{' + r.code.trim().replace(/[{}]/g, '').toUpperCase() + '}';
        L.push(n + 'MSI product code');
        L.push('    $found = (Test-Path -LiteralPath ' + q('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\' + g) + ') -or');
        L.push('             (Test-Path -LiteralPath ' + q('HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\' + g) + ')');
        L.push('    if (-not $found) { $detected = $false }');
      }
      L.push('');
    });
    L.push('}', 'catch {', '    exit 1', '}', '', "if ($detected) { Write-Output 'Detected'; exit 0 }", 'exit 1');
    return L.join('\r\n');
  }
  function render() {
    var ok = rules.filter(ready), bad = rules.length - ok.length;
    result = ok.length ? generate(ok) : '';
    codeEl.innerHTML = result ? ToolKit.highlight(result) : '<span class="r2p__ph">Fill in a rule to see the script.</span>';
    status.textContent = ok.length ? ok.length + ' rule' + (ok.length > 1 ? 's' : '') + ' in the script' + (bad ? ', ' + bad + ' incomplete and skipped.' : '. All rules must match.') : 'No complete rule yet.';
  }

  box.addEventListener('input', function (e) {
    var t = e.target, fs = t.closest('fieldset'); if (!fs || t.getAttribute('data-re')) return;
    var r = rules.filter(function (x) { return String(x.id) === fs.getAttribute('data-id'); })[0];
    if (r && t.getAttribute('data-k')) { r[t.getAttribute('data-k')] = t.value; render(); }
  });
  box.addEventListener('change', function (e) {
    var t = e.target, fs = t.closest('fieldset'); if (!fs || !t.getAttribute('data-re')) return;
    var r = rules.filter(function (x) { return String(x.id) === fs.getAttribute('data-id'); })[0], k = t.getAttribute('data-k');
    if (!r) return;
    if (k === 'type') { var keep = r.id; Object.assign(r, newRule(t.value), { id: keep }); }
    else r[k] = t.value;
    renderRules(); render();
    var again = box.querySelector('[data-id="' + r.id + '"] [data-k="' + k + '"]'); if (again) again.focus();
  });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rm]'); if (!b) return;
    rules = rules.filter(function (x) { return String(x.id) !== b.getAttribute('data-rm'); });
    renderRules(); render();
  });
  document.getElementById('w32-add').addEventListener('click', function () {
    rules.push(newRule('file')); renderRules(); render();
    var last = box.querySelector('fieldset:last-child select'); if (last) last.focus();
  });
  document.getElementById('w32-copy').addEventListener('click', function () { ToolKit.copy(this, result); });
  document.getElementById('w32-save').addEventListener('click', function () { ToolKit.download('detect-win32-app.ps1', result); });

  rules.push(newRule('uninstall'));
  renderRules(); render();
})();
