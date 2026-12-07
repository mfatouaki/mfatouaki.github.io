/* Shared helpers for the browser tools. */
(function () {
  'use strict';
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  var TOK = /(#[^\r\n]*)|('(?:[^']|'')*'|"(?:[^"`]|`.)*")|(\$[A-Za-z_]\w*)|\b(function|try|catch|if|else|exit|return|param|switch|foreach)\b|\b([A-Z][a-z]+-[A-Za-z]+)\b|(\s-[A-Za-z]+\b)/g;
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
  function copy(btn, text) {
    if (!text) return;
    var done = function () { var t = btn.textContent; btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = t; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text.replace(/\r\n/g, '\n')).then(done, function () {});
    else { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
  }
  function download(name, text) {
    if (!text) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  window.ToolKit = { esc: esc, highlight: highlight, copy: copy, download: download };
})();
