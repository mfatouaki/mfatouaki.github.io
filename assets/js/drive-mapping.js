/* Drive mapping script builder. Runs in the browser. Original implementation. */
(function () {
  'use strict';
  var box = document.getElementById('dm-rules'), out = document.getElementById('dm-out');
  if (!box || !out) return;
  var $ = function (id) { return document.getElementById(id); };
  var codeEl = out.querySelector('code'), status = $('dm-status'), warnBox = $('dm-warn'), verEl = $('dm-ver');
  var domainEl = $('dm-domain'), removeEl = $('dm-remove'), netEl = $('dm-net');
  var rules = [], mode = 'map', result = '', uid = 0;
  var FILES = { map: 'Map-Drives.ps1', install: 'Install.ps1', uninstall: 'Uninstall.ps1' };
  var FIELDS = ['letter', 'path', 'label', 'groups', 'attr', 'val'];

  function newRule(o) {
    o = o || {};
    return { id: ++uid, letter: o.letter || '', path: o.path || '', label: o.label || '', groups: o.groups || '', attr: o.attr || '', val: o.val || '' };
  }
  function q(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }
  function hash(t) {
    var h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return ('00000000' + h.toString(16)).slice(-8);
  }

  /* ---------- form ---------- */
  function f(r, key, label, ph, wide, extra) {
    var id = 'dm-' + r.id + '-' + key;
    return '<div class="w32__f' + (wide ? ' w32__f--wide' : '') + '"><label for="' + id + '">' + label + '</label><input id="' + id + '" data-k="' + key + '" type="text" spellcheck="false" autocomplete="off"' + (extra || '') + ' placeholder="' + ph + '" value="' + ToolKit.esc(r[key]).replace(/"/g, '&quot;') + '"></div>';
  }
  function renderRules() {
    box.innerHTML = rules.map(function (r, i) {
      return '<fieldset class="w32__rule" data-id="' + r.id + '"><legend>Drive ' + (i + 1) + '</legend>' +
        '<div class="w32__grid">' +
        f(r, 'letter', 'Drive letter (D to Z)', 'H', false, ' maxlength="1"') +
        f(r, 'label', 'Label (optional)', 'Finance') +
        f(r, 'path', 'Network path', '\\\\fileserver\\Finance', true) +
        f(r, 'groups', 'AD groups, any of (optional, separate with commas)', 'GG-Finance, GG-Audit', true) +
        f(r, 'attr', 'AD attribute (optional)', 'department') +
        f(r, 'val', 'Attribute value (wildcards allowed)', 'Finance*') +
        '</div>' +
        (rules.length > 1 ? '<button class="btn-sm w32__rm" type="button" data-rm="' + r.id + '">Remove drive ' + (i + 1) + '</button>' : '') +
        '</fieldset>';
    }).join('');
  }

  /* ---------- validation ---------- */
  function splitGroups(t) { return t.split(/[,;]+/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function collect() {
    var list = [], warns = [], seen = 0;
    rules.forEach(function (r, i) {
      var blank = FIELDS.every(function (k) { return !String(r[k]).trim(); });
      if (blank) return;
      seen++;
      var n = 'Drive ' + (i + 1) + ': ', letter = r.letter.trim().toUpperCase(), path = r.path.trim().replace(/\\+$/, '');
      var attr = r.attr.trim(), val = r.val.trim(), groups = splitGroups(r.groups), bad;
      if (!/^[D-Z]$/.test(letter)) return warns.push(n + 'the drive letter must be D to Z.');
      if (!/^\\\\[^\\\/]+\\[^\\\/]+/.test(path)) return warns.push(n + 'the path must look like \\\\server\\share.');
      bad = groups.filter(function (g) { return /["\/\\\[\]:|=+*?<>]/.test(g); });
      if (bad.length) return warns.push(n + 'a group name has a character that AD does not allow: ' + bad[0]);
      if (attr && !/^[A-Za-z][A-Za-z0-9-]*$/.test(attr)) return warns.push(n + 'the attribute name can use letters, digits and dashes only.');
      if (attr && !val) return warns.push(n + 'the attribute needs a value.');
      if (val && !attr) return warns.push(n + 'a value needs an attribute name.');
      list.push({ letter: letter, path: path, label: r.label.trim(), groups: groups, attr: attr, val: val });
    });
    var domain = domainEl.value.trim();
    if (domain && !/^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(domain)) { warns.push('The AD domain must be a DNS name such as corp.contoso.com.'); domain = ''; }
    return { list: list, warns: warns, seen: seen, domain: domain, remove: removeEl.checked, net: netEl.checked };
  }

  /* ---------- PowerShell: fixed parts ---------- */
  var P_LOG = String.raw`$LogDir = Join-Path $env:LOCALAPPDATA 'DriveMapping'
$LogFile = Join-Path $LogDir 'drive-mapping.log'
New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
if ((Test-Path -LiteralPath $LogFile) -and ((Get-Item -LiteralPath $LogFile).Length -gt 200KB)) { Remove-Item -LiteralPath $LogFile -Force }

function Write-Log {
    param([string]$Message)
    Add-Content -LiteralPath $LogFile -Value ('{0:s}  {1}' -f (Get-Date), $Message)
}
`;
  var P_AD = String.raw`function ConvertTo-LdapValue {
    param([string]$Text)
    $Text.Replace('\', '\5c').Replace('*', '\2a').Replace('(', '\28').Replace(')', '\29')
}

function New-Searcher {
    param([string]$Filter, [string[]]$Properties)
    $s = New-Object System.DirectoryServices.DirectorySearcher
    $root = if ($Domain) { $Domain } elseif ($env:USERDNSDOMAIN) { $env:USERDNSDOMAIN } else { '' }
    if ($root) { $s.SearchRoot = New-Object System.DirectoryServices.DirectoryEntry("LDAP://$root") }
    $s.Filter = $Filter
    foreach ($p in $Properties) { [void]$s.PropertiesToLoad.Add($p) }
    $s
}

function Get-UserContext {
    $upn = (& whoami.exe /upn 2>$null | Out-String).Trim()
    if ($upn -and $upn -notmatch 'ERROR') {
        $filter = '(&(objectCategory=person)(objectClass=user)(userPrincipalName=' + (ConvertTo-LdapValue $upn) + '))'
    } else {
        $filter = '(&(objectCategory=person)(objectClass=user)(sAMAccountName=' + (ConvertTo-LdapValue $env:USERNAME) + '))'
    }
    $found = (New-Searcher $filter $UserAttributes).FindOne()
    if (-not $found) { throw 'The user was not found in AD.' }
    $entry = $found.GetDirectoryEntry()
    $entry.RefreshCache(@('tokenGroups'))
    $sids = @{}
    foreach ($raw in $entry.Properties['tokenGroups']) {
        $sids[(New-Object System.Security.Principal.SecurityIdentifier($raw, 0)).Value] = $true
    }
    [pscustomobject]@{ Result = $found; Sids = $sids }
}

$GroupCache = @{}
function Test-Group {
    param([string]$Name, $Context)
    if (-not $GroupCache.ContainsKey($Name)) {
        $g = (New-Searcher ('(&(objectCategory=group)(sAMAccountName=' + (ConvertTo-LdapValue $Name) + '))') @('objectSid')).FindOne()
        $GroupCache[$Name] = if ($g) { (New-Object System.Security.Principal.SecurityIdentifier([byte[]]$g.Properties['objectsid'][0], 0)).Value } else { $null }
        if (-not $g) { Write-Log "Group not found in AD: $Name" }
    }
    $sid = $GroupCache[$Name]
    [bool]($sid -and $Context.Sids.ContainsKey($sid))
}

function Test-Match {
    param($Map, $Context)
    if ($Map.Groups.Count -gt 0) {
        $inGroup = $false
        foreach ($g in $Map.Groups) { if (Test-Group $g $Context) { $inGroup = $true; break } }
        if (-not $inGroup) { return $false }
    }
    if ($Map.Attribute) {
        $hit = $false
        foreach ($v in $Context.Result.Properties[$Map.Attribute.ToLower()]) { if ([string]$v -like $Map.Value) { $hit = $true; break } }
        if (-not $hit) { return $false }
    }
    $true
}
`;
  var P_NET = String.raw`function Get-MappedDrives {
    $h = @{}
    Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=4' | ForEach-Object {
        if ($_.ProviderName) { $h[$_.DeviceID.Substring(0, 1).ToUpper()] = $_.ProviderName }
    }
    Get-ChildItem 'HKCU:\Network' -ErrorAction SilentlyContinue | ForEach-Object {
        $letter = $_.PSChildName.ToUpper()
        if (-not $h.ContainsKey($letter)) { $h[$letter] = (Get-ItemProperty -LiteralPath $_.PSPath).RemotePath }
    }
    $h
}

function Set-DriveLabel {
    param([string]$Path, [string]$Label)
    $key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\MountPoints2\' + ($Path.TrimEnd('\') -replace '\\', '#')
    if (-not (Test-Path -LiteralPath $key)) { New-Item -Path $key -Force | Out-Null }
    Set-ItemProperty -LiteralPath $key -Name '_LabelFromReg' -Value $Label
}
`;

  /* ---------- PowerShell: mapping script ---------- */
  function mappingScript(c) {
    var needAd = c.list.some(function (m) { return m.groups.length || m.attr; });
    var attrs = [];
    c.list.forEach(function (m) { if (m.attr && attrs.indexOf(m.attr.toLowerCase()) < 0) attrs.push(m.attr.toLowerCase()); });
    var L = [
      '# Drive mapping. Runs in the signed-in user context.',
      '# For one drive letter, the first entry that matches the user is used.',
      "$ErrorActionPreference = 'Stop'",
      ''
    ];
    L.push('$RemoveOnMismatch = ' + (c.remove ? '$true' : '$false'));
    if (needAd) {
      L.push('$Domain = ' + q(c.domain));
      L.push('$MaxTries = 10');
      L.push('$DelaySec = 15');
      L.push('$UserAttributes = @(' + ['distinguishedname'].concat(attrs).map(q).join(', ') + ')');
    }
    L.push('', '$Maps = @(');
    c.list.forEach(function (m, i) {
      L.push('    @{ Letter = ' + q(m.letter) + '; Path = ' + q(m.path) + '; Label = ' + q(m.label) + '; Groups = @(' + m.groups.map(q).join(', ') + '); Attribute = ' + q(m.attr) + '; Value = ' + q(m.val) + ' }' + (i < c.list.length - 1 ? ',' : ''));
    });
    L.push(')', '');
    L.push(P_LOG);
    if (needAd) L.push(P_AD);
    L.push(P_NET);
    L.push("Write-Log 'Start.'");
    if (needAd) {
      L.push(
        '$ctx = $null',
        'for ($i = 1; $i -le $MaxTries -and -not $ctx; $i++) {',
        '    try { $ctx = Get-UserContext } catch {',
        '        Write-Log "AD query failed ($i of $MaxTries): $($_.Exception.Message)"',
        '        if ($i -lt $MaxTries) { Start-Sleep -Seconds $DelaySec }',
        '    }',
        '}',
        "if (-not $ctx) { Write-Log 'No answer from AD. Nothing changed.'; exit 0 }",
        ''
      );
    }
    L.push(
      '$mapped = Get-MappedDrives',
      '$localDisks = @(Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DriveType -ne 4 } | ForEach-Object { $_.DeviceID })',
      '$net = New-Object -ComObject WScript.Network',
      '',
      'foreach ($letter in ($Maps | ForEach-Object { $_.Letter.ToUpper() } | Select-Object -Unique)) {',
      "    $dev = $letter + ':'",
      '    try {',
      '        $options = @($Maps | Where-Object { $_.Letter.ToUpper() -eq $letter })'
    );
    if (needAd) {
      L.push(
        '        $win = $null',
        '        foreach ($m in $options) { if (Test-Match $m $ctx) { $win = $m; break } }'
      );
    } else {
      L.push('        $win = $options[0]');
    }
    L.push(
      '        $cur = $mapped[$letter]',
      '        if ($win) {',
      '            if ($localDisks -contains $dev) { Write-Log "$dev is used by a local disk. Skipped."; continue }',
      '            if ($cur -and ($cur.TrimEnd(\'\\\') -ieq $win.Path.TrimEnd(\'\\\'))) {',
      '                Write-Log "$dev is already mapped to $($win.Path)."',
      '            } else {',
      '                if ($cur) { $net.RemoveNetworkDrive($dev, $true, $true); Write-Log "$dev removed. It pointed to $cur." }',
      '                $net.MapNetworkDrive($dev, $win.Path, $true)',
      '                $mapped[$letter] = $win.Path',
      '                Write-Log "$dev mapped to $($win.Path)."',
      '            }',
      '            if ($win.Label) { Set-DriveLabel $win.Path $win.Label }',
      '        } elseif ($RemoveOnMismatch -and $cur -and ($options | Where-Object { $_.Path.TrimEnd(\'\\\') -ieq $cur.TrimEnd(\'\\\') })) {',
      '            $net.RemoveNetworkDrive($dev, $true, $true)',
      '            Write-Log "$dev removed. The user no longer matches."',
      '        }',
      '    } catch { Write-Log "$dev failed: $($_.Exception.Message)" }',
      '}',
      "Write-Log 'Done.'"
    );
    return L.join('\n');
  }

  /* ---------- PowerShell: install and uninstall ---------- */
  function installScript(c, map, ver) {
    var L = [
      '# Installs the drive mapping script and its scheduled task.',
      '# Use it as the install command of an Intune Win32 app (install behavior: System).',
      "$ErrorActionPreference = 'Stop'",
      '',
      "$Dir = Join-Path $env:ProgramData 'DriveMapping'",
      "$Script = Join-Path $Dir 'Map-Drives.ps1'",
      "$TaskName = 'Drive mapping'",
      '',
      'New-Item -ItemType Directory -Path $Dir -Force | Out-Null',
      '',
      "$content = @'",
      map,
      "'@",
      'Set-Content -LiteralPath $Script -Value $content -Encoding UTF8',
      '',
      '$action = New-ScheduledTaskAction -Execute \'powershell.exe\' -Argument (\'-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}"\' -f $Script)',
      '$triggers = @(New-ScheduledTaskTrigger -AtLogOn)'
    ];
    if (c.net) {
      L.push(
        '',
        '# Run again when a network connects (for example a VPN).',
        "$class = Get-CimClass -ClassName MSFT_TaskEventTrigger -Namespace 'Root/Microsoft/Windows/TaskScheduler'",
        '$netTrigger = New-CimInstance -CimClass $class -ClientOnly',
        '$netTrigger.Enabled = $true',
        "$netTrigger.Subscription = '<QueryList><Query Id=\"0\" Path=\"Microsoft-Windows-NetworkProfile/Operational\"><Select Path=\"Microsoft-Windows-NetworkProfile/Operational\">*[System[Provider[@Name=''Microsoft-Windows-NetworkProfile''] and EventID=10000]]</Select></Query></QueryList>'",
        '$triggers += $netTrigger'
      );
    }
    L.push(
      '',
      "$principal = New-ScheduledTaskPrincipal -GroupId 'S-1-5-32-545' -RunLevel Limited",
      '$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries',
      'Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $triggers -Principal $principal -Settings $settings -Force | Out-Null',
      '',
      '# Version marker for the Intune detection rule (64-bit registry view).',
      "$hklm = [Microsoft.Win32.RegistryKey]::OpenBaseKey('LocalMachine', 'Registry64')",
      "$key = $hklm.CreateSubKey('SOFTWARE\\DriveMapping')",
      "$key.SetValue('Version', " + q(ver) + ')',
      '$key.Close()',
      '$hklm.Close()',
      '',
      'exit 0'
    );
    return L.join('\n');
  }
  var UNINSTALL = [
    '# Removes the drive mapping task and script.',
    '# Drives that are already mapped stay until the user disconnects them.',
    "$ErrorActionPreference = 'Stop'",
    '',
    "Unregister-ScheduledTask -TaskName 'Drive mapping' -Confirm:$false -ErrorAction SilentlyContinue",
    "Remove-Item -LiteralPath (Join-Path $env:ProgramData 'DriveMapping') -Recurse -Force -ErrorAction SilentlyContinue",
    '',
    "$hklm = [Microsoft.Win32.RegistryKey]::OpenBaseKey('LocalMachine', 'Registry64')",
    "$hklm.DeleteSubKeyTree('SOFTWARE\\DriveMapping', $false)",
    '$hklm.Close()',
    '',
    'exit 0'
  ].join('\n');

  /* ---------- build and show ---------- */
  function build() {
    var c = collect();
    var map = c.list.length ? mappingScript(c) : '';
    var ver = map ? hash(map + '|' + c.net) : '';
    return {
      c: c, ver: ver, map: map,
      install: map ? installScript(c, map, ver) : '',
      uninstall: UNINSTALL
    };
  }
  function update() {
    var b = build(), c = b.c;
    result = mode === 'uninstall' ? b.uninstall : b[mode];
    codeEl.innerHTML = result ? ToolKit.highlight(result) : '<span class="r2p__ph">The script appears here.</span>';
    verEl.textContent = b.ver || '(add a drive)';
    status.textContent = c.list.length
      ? c.list.length + (c.list.length === 1 ? ' drive' : ' drives') + ' in the script. ' + (mode === 'install' ? 'This file has the mapping script inside.' : mode === 'map' ? 'Run it as the user.' : 'Use it as the uninstall command.')
      : (c.seen ? 'No valid drive yet.' : 'Add a drive to start.');
    warnBox.hidden = !c.warns.length;
    warnBox.textContent = c.warns.join(' ');
  }

  /* ---------- events ---------- */
  box.addEventListener('input', function (e) {
    var el = e.target, row = el.closest('fieldset');
    if (!row || !el.dataset.k) return;
    var r = rules.filter(function (x) { return x.id === +row.dataset.id; })[0];
    if (r) { r[el.dataset.k] = el.value; update(); }
  });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rm]');
    if (!b) return;
    rules = rules.filter(function (x) { return x.id !== +b.dataset.rm; });
    if (!rules.length) rules.push(newRule());
    renderRules(); update();
  });
  $('dm-add').addEventListener('click', function () {
    rules.push(newRule()); renderRules(); update();
    var last = box.querySelector('fieldset:last-child input'); if (last) last.focus();
  });
  $('dm-sample').addEventListener('click', function () {
    rules = [
      newRule({ letter: 'H', path: '\\\\fileserver.contoso.local\\Home', label: 'Home' }),
      newRule({ letter: 'S', path: '\\\\fileserver.contoso.local\\Finance', label: 'Finance', groups: 'GG-Finance' }),
      newRule({ letter: 'P', path: '\\\\fileserver.contoso.local\\Projects', label: 'Projects', attr: 'department', val: 'Engineering*' })
    ];
    renderRules(); update();
  });
  [domainEl, removeEl, netEl].forEach(function (el) { el.addEventListener('input', update); el.addEventListener('change', update); });
  Array.prototype.forEach.call(document.querySelectorAll('.seg button'), function (b) {
    b.addEventListener('click', function () {
      mode = b.dataset.mode;
      Array.prototype.forEach.call(document.querySelectorAll('.seg button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      update();
    });
  });
  $('dm-copy').addEventListener('click', function () { ToolKit.copy(this, result); });
  $('dm-save').addEventListener('click', function () { ToolKit.download(FILES[mode], result); });

  window.__dm = { build: build, setRules: function (a) { rules = a.map(newRule); }, setOptions: function (o) { if (o.domain != null) domainEl.value = o.domain; if (o.remove != null) removeEl.checked = o.remove; if (o.net != null) netEl.checked = o.net; } };
  rules.push(newRule());
  renderRules();
  update();
})();
