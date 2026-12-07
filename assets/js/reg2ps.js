/* Registry (.reg) to PowerShell. Runs fully in the browser. Original implementation. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var src = $('r2p-in'), out = $('r2p-out'), status = $('r2p-status'), warnBox = $('r2p-warn');
  if (!src || !out) return;
  var mode = 'check', result = '', codeEl = out.querySelector('code');
  var HINT = { check: 'Check script: exits 0 when every setting matches, 1 when something differs.', fix: 'Fix script: applies every setting and exits 0 on success.' };
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  var TOK = /(#[^\r\n]*)|('(?:[^']|'')*'|"(?:[^"`]|`.)*")|(\$[A-Za-z_]\w*)|\b(function|try|catch|if|else|exit|return|param)\b|\b([A-Z][a-z]+-[A-Za-z]+)\b|(\s-[A-Za-z]+\b)/g;
  function highlight(t) {
    var o = '', last = 0, m;
    TOK.lastIndex = 0;
    while ((m = TOK.exec(t))) {
      o += esc(t.slice(last, m.index));
      var cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'nv' : m[4] ? 'k' : m[5] ? 'nf' : 'o';
      o += '<span class="' + cls + '">' + esc(m[0]) + '</span>';
      last = m.index + m[0].length;
    }
    return o + esc(t.slice(last));
  }
  function show(t) {
    result = t;
    codeEl.innerHTML = t ? highlight(t) : '<span class="r2p__ph">The script appears here.</span>';
  }

  /* ---------- parser ---------- */
  function unquote(s) {
    return s.replace(/\\(["\\])/g, '$1');
  }
  function hexBytes(s) {
    s = s.replace(/\s+/g, '');
    if (!s) return [];
    return s.split(',').filter(Boolean).map(function (h) { return parseInt(h, 16) & 255; });
  }
  function utf16(bytes) {
    var t = '';
    for (var i = 0; i + 1 < bytes.length; i += 2) t += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8));
    return t;
  }
  function le(bytes, n) { // little-endian unsigned as BigInt
    var v = 0n;
    for (var i = Math.min(n, bytes.length) - 1; i >= 0; i--) v = (v << 8n) | BigInt(bytes[i]);
    return v;
  }
  function parse(text) {
    var warnings = [], keys = [], cur = null;
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var raw = text.split('\n'), lines = [], i, l;
    for (i = 0; i < raw.length; i++) { // join hex lines ending with a backslash
      l = raw[i].replace(/^\s+/, '');
      while (/\\\s*$/.test(l) && /=\s*hex/i.test(l) && i + 1 < raw.length) {
        l = l.replace(/\\\s*$/, '') + raw[++i].replace(/^\s+/, '');
      }
      lines.push(l.replace(/\s+$/, ''));
    }
    lines.forEach(function (line, n) {
      var m;
      if (!line || line[0] === ';' || /^Windows Registry Editor/i.test(line) || /^REGEDIT\d/i.test(line)) return;
      if ((m = line.match(/^\[(-?)(HKEY_[A-Z_]+)(?:\\(.*))?\]$/i))) {
        cur = { del: m[1] === '-', hive: m[2].toUpperCase(), path: m[3] || '', values: [] };
        keys.push(cur);
        return;
      }
      if ((m = line.match(/^("(?:[^"\\]|\\.)*"|@)\s*=\s*(.*)$/))) {
        if (!cur) { warnings.push('Line ' + (n + 1) + ': value before any key, skipped.'); return; }
        var name = m[1] === '@' ? '' : unquote(m[1].slice(1, -1)), d = m[2].trim(), t;
        if (d === '-') { cur.values.push({ name: name, del: true }); return; }
        if (d[0] === '"' && d[d.length - 1] === '"' && d.length > 1) {
          cur.values.push({ name: name, kind: 'String', data: unquote(d.slice(1, -1)) }); return;
        }
        if ((t = d.match(/^dword:([0-9a-f]{1,8})$/i))) {
          cur.values.push({ name: name, kind: 'DWord', data: BigInt('0x' + t[1]) }); return;
        }
        if ((t = d.match(/^hex(?:\(([0-9a-f]+)\))?:(.*)$/i))) {
          var ty = t[1] === undefined ? 0 : parseInt(t[1], 16), b = hexBytes(t[2]);
          if (ty === 0) { cur.values.push({ name: name, kind: 'Binary', data: b }); return; }
          if (ty === 1 || ty === 2) {
            cur.values.push({ name: name, kind: ty === 2 ? 'ExpandString' : 'String', data: utf16(b).replace(/\0+$/, '') }); return;
          }
          if (ty === 7) {
            var parts = utf16(b).split('\0'); while (parts.length && parts[parts.length - 1] === '') parts.pop();
            cur.values.push({ name: name, kind: 'MultiString', data: parts }); return;
          }
          if (ty === 4) { cur.values.push({ name: name, kind: 'DWord', data: le(b, 4) }); return; }
          if (ty === 11) { cur.values.push({ name: name, kind: 'QWord', data: le(b, 8) }); return; }
          warnings.push('Line ' + (n + 1) + ': registry type ' + ty + ' for "' + (name || '(Default)') + '" is not supported. Written as Binary.');
          cur.values.push({ name: name, kind: 'Binary', data: b }); return;
        }
        warnings.push('Line ' + (n + 1) + ': could not read the value data.');
        return;
      }
      warnings.push('Line ' + (n + 1) + ': not recognised, skipped.');
    });
    return { keys: keys, warnings: warnings };
  }

  /* ---------- generator ---------- */
  function q(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }
  function keyPath(k) { return 'Registry::' + k.hive + (k.path ? '\\' + k.path : ''); }
  function signed(v, bits) {
    var lim = 1n << BigInt(bits - 1), full = 1n << BigInt(bits);
    return v >= lim ? v - full : v;
  }
  function lit(v, forFix) { // PowerShell literal for the data
    if (v.kind === 'String' || v.kind === 'ExpandString') return q(v.data);
    if (v.kind === 'DWord') { var d = forFix ? signed(v.data, 32) : v.data; return d < 0n ? '(' + d + ')' : String(d); }
    if (v.kind === 'QWord') return forFix ? "[long]'" + signed(v.data, 64) + "'" : "[uint64]'" + v.data + "'";
    if (v.kind === 'MultiString') return v.data.length ? '@(' + v.data.map(q).join(', ') + ')' : '@()';
    if (v.kind === 'Binary') return v.data.length ? '([byte[]](' + v.data.join(',') + '))' : '([byte[]]@())';
    return "''";
  }
  function counts(parsed) {
    var v = 0; parsed.keys.forEach(function (k) { v += k.values.length; });
    return { keys: parsed.keys.length, values: v };
  }

  var CHECK_HEAD = [
    '# Check script: exit 0 when every setting matches, exit 1 otherwise.',
    "$ErrorActionPreference = 'Stop'",
    '$problems = New-Object System.Collections.Generic.List[string]',
    '',
    'function Test-RegValue {',
    '    param([string]$Path, [string]$Name, [string]$Kind, $Expected)',
    '    $key = Get-Item -LiteralPath $Path -ErrorAction SilentlyContinue',
    '    if (-not $key) { $problems.Add("Key missing: $Path"); return }',
    '    $label = if ($Name) { $Name } else { \'(Default)\' }',
    '    if ($key.GetValueNames() -notcontains $Name) {',
    '        if ($Name -eq \'\') { $problems.Add("Default value missing: $Path"); return }',
    '        $problems.Add("Value missing: $Path\\$label"); return',
    '    }',
    '    $actualKind = $key.GetValueKind($Name).ToString()',
    '    if ($actualKind -ne $Kind) { $problems.Add("Wrong type: $Path\\$label is $actualKind, expected $Kind"); return }',
    "    $actual = $key.GetValue($Name, $null, 'DoNotExpandEnvironmentNames')",
    '    if ($Kind -eq \'DWord\') { $actual = [BitConverter]::ToUInt32([BitConverter]::GetBytes([int]$actual), 0) }',
    '    if ($Kind -eq \'QWord\') { $actual = [BitConverter]::ToUInt64([BitConverter]::GetBytes([long]$actual), 0) }',
    '    if ($Kind -in \'Binary\', \'MultiString\') { $same = (@($actual) -join \',\') -ceq (@($Expected) -join \',\') }',
    '    else { $same = $actual -ceq $Expected }',
    '    if (-not $same) { $problems.Add("Wrong value: $Path\\$label") }',
    '}',
    '',
    'function Test-RegKeyAbsent { param([string]$Path) if (Test-Path -LiteralPath $Path) { $problems.Add("Key should not exist: $Path") } }',
    'function Test-RegValueAbsent {',
    '    param([string]$Path, [string]$Name)',
    '    $key = Get-Item -LiteralPath $Path -ErrorAction SilentlyContinue',
    '    if ($key -and ($key.GetValueNames() -contains $Name)) { $problems.Add("Value should not exist: $Path\\$Name") }',
    '}',
    '',
    'try {'
  ];
  var CHECK_FOOT = [
    '}',
    'catch {',
    '    Write-Output "Check failed: $($_.Exception.Message)"',
    '    exit 1',
    '}',
    '',
    'if ($problems.Count -eq 0) { Write-Output \'Compliant\'; exit 0 }',
    'Write-Output (\'Not compliant: \' + ($problems -join \'; \'))',
    'exit 1'
  ];
  var FIX_HEAD = [
    '# Fix script: creates or updates every setting. Exit 0 on success.',
    "$ErrorActionPreference = 'Stop'",
    '',
    'function Set-RegValue {',
    '    param([string]$Path, [string]$Name, [string]$Kind, $Value)',
    '    if (-not (Test-Path -LiteralPath $Path)) { New-Item -Path $Path -Force | Out-Null }',
    "    if ($Name -eq '') { $Name = '(Default)' }",
    '    New-ItemProperty -LiteralPath $Path -Name $Name -PropertyType $Kind -Value $Value -Force | Out-Null',
    '}',
    '',
    'try {'
  ];
  var FIX_FOOT = [
    '    Write-Output \'Remediated\'',
    '    exit 0',
    '}',
    'catch {',
    '    Write-Output "Remediation failed: $($_.Exception.Message)"',
    '    exit 1',
    '}'
  ];

  function generate(parsed, kind) {
    var L = [], I = '    ';
    if (kind === 'check') {
      L = L.concat(CHECK_HEAD);
      parsed.keys.forEach(function (k) {
        var p = q(keyPath(k));
        L.push(I + '# ' + k.hive + (k.path ? '\\' + k.path : ''));
        if (k.del) { L.push(I + 'Test-RegKeyAbsent -Path ' + p); return; }
        if (!k.values.length) L.push(I + 'if (-not (Test-Path -LiteralPath ' + p + ')) { $problems.Add(' + q('Key missing: ' + keyPath(k)) + ') }');
        k.values.forEach(function (v) {
          if (v.del) L.push(I + 'Test-RegValueAbsent -Path ' + p + ' -Name ' + q(v.name));
          else L.push(I + 'Test-RegValue -Path ' + p + ' -Name ' + q(v.name) + ' -Kind ' + q(v.kind) + ' -Expected ' + lit(v, false));
        });
      });
      L = L.concat(CHECK_FOOT);
    } else {
      L = L.concat(FIX_HEAD);
      parsed.keys.forEach(function (k) {
        var p = q(keyPath(k));
        L.push(I + '# ' + k.hive + (k.path ? '\\' + k.path : ''));
        if (k.del) { L.push(I + 'Remove-Item -LiteralPath ' + p + ' -Recurse -Force -ErrorAction SilentlyContinue'); return; }
        if (!k.values.length) L.push(I + 'if (-not (Test-Path -LiteralPath ' + p + ')) { New-Item -Path ' + p + ' -Force | Out-Null }');
        k.values.forEach(function (v) {
          if (v.del) L.push(I + 'Remove-ItemProperty -LiteralPath ' + p + ' -Name ' + q(v.name || '(Default)') + ' -Force -ErrorAction SilentlyContinue');
          else L.push(I + 'Set-RegValue -Path ' + p + ' -Name ' + q(v.name) + ' -Kind ' + q(v.kind) + ' -Value ' + lit(v, true));
        });
      });
      L = L.concat(FIX_FOOT);
    }
    return L.join('\r\n');
  }

  /* ---------- UI ---------- */
  function render() {
    var text = src.value.trim();
    warnBox.textContent = '';
    warnBox.hidden = true;
    if (!text) { show(''); status.textContent = 'Paste a .reg export to start.'; return; }
    var p = parse(text), c = counts(p);
    if (!c.keys) { show(''); status.textContent = 'No registry key found. A key looks like [HKEY_LOCAL_MACHINE\\SOFTWARE\\Example].'; return; }
    show(generate(p, mode));
    status.textContent = HINT[mode] + ' ' + c.keys + ' key' + (c.keys > 1 ? 's' : '') + ', ' + c.values + ' value' + (c.values === 1 ? '' : 's') + (p.warnings.length ? ', ' + p.warnings.length + ' warning' + (p.warnings.length > 1 ? 's' : '') : '') + ' found.';
    if (p.warnings.length) { warnBox.textContent = p.warnings.slice(0, 8).join(' '); warnBox.hidden = false; }
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (b) {
    b.addEventListener('click', function () {
      mode = b.getAttribute('data-mode');
      Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'), function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      render();
    });
  });
  src.addEventListener('input', render);

  $('r2p-sample').addEventListener('click', function () {
    src.value = [
      'Windows Registry Editor Version 5.00',
      '',
      '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU]',
      '"NoAutoUpdate"=dword:00000000',
      '"AUOptions"=dword:00000004',
      '"UseWUServer"=-',
      '',
      '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Contoso]',
      '"Company"="Contoso Ltd"',
      '"Paths"=hex(7):43,00,3a,00,5c,00,41,00,00,00,43,00,3a,00,5c,00,42,00,00,00,00,00',
      ''
    ].join('\n');
    render();
  });
  $('r2p-clear').addEventListener('click', function () { src.value = ''; render(); src.focus(); });
  $('r2p-file').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var b = new Uint8Array(r.result), t;
      try { t = (b[0] === 0xFF && b[1] === 0xFE) ? new TextDecoder('utf-16le').decode(b) : new TextDecoder('utf-8').decode(b); }
      catch (err) { t = ''; }
      src.value = t; render();
    };
    r.readAsArrayBuffer(f);
    e.target.value = '';
  });
  var copyBtn = $('r2p-copy');
  copyBtn.addEventListener('click', function () {
    if (!result) return;
    var done = function () { copyBtn.textContent = 'Copied'; setTimeout(function () { copyBtn.textContent = 'Copy'; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(result.replace(/\r\n/g, '\n')).then(done, function () {});
    else { var r = document.createRange(); r.selectNodeContents(codeEl); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); try { document.execCommand('copy'); done(); } catch (e) {} }
  });
  $('r2p-save').addEventListener('click', function () {
    if (!result) return;
    var blob = new Blob(['\uFEFF' + result], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = mode === 'check' ? 'check-registry.ps1' : 'fix-registry.ps1';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  window.__reg2ps = { parse: parse, generate: generate };
})();
