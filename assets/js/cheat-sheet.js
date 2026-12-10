/* Live filter and click-to-copy for the dynamic group query cheat sheet. */
(function () {
  'use strict';
  var input = document.getElementById('q-filter');
  var count = document.getElementById('q-count');
  var empty = document.getElementById('q-empty');
  if (!input) return;

  var body = document.getElementById('post-body') || document;
  var tables = Array.prototype.slice.call(body.querySelectorAll('table'));
  var items = [];

  tables.forEach(function (table) {
    var heading = table.previousElementSibling;
    while (heading && !/^H[1-4]$/.test(heading.tagName)) heading = heading.previousElementSibling;
    var entry = { table: table, heading: heading, rows: [] };
    items.push(entry);

    Array.prototype.slice.call(table.querySelectorAll('tbody tr')).forEach(function (tr) {
      var cells = tr.querySelectorAll('td');
      var queryCell = cells[1] || null;
      var query = queryCell ? queryCell.textContent.trim() : '';
      var label = !query && cells[0] && cells[0].textContent.trim() !== '';
      var blank = tr.textContent.trim() === '';
      var row = { tr: tr, label: label, blank: blank, queryCell: query ? queryCell : null,
                  text: tr.textContent.replace(/\s+/g, ' ').toLowerCase() };
      entry.rows.push(row);

      if (row.queryCell) {
        row.queryCell.style.cursor = 'pointer';
        row.queryCell.title = 'Click to copy';
        row.queryCell.addEventListener('click', function () {
          var text = row.queryCell.textContent.trim();
          var flash = function () {
            row.queryCell.title = 'Copied';
            setTimeout(function () { row.queryCell.title = 'Click to copy'; }, 1200);
          };
          if (navigator.clipboard) navigator.clipboard.writeText(text).then(flash, function () {});
        });
      }
    });
  });

  function apply() {
    var terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var matches = 0;

    items.forEach(function (entry) {
      var visible = 0;
      entry.rows.forEach(function (row) {
        var show;
        if (!terms.length) show = true;
        else show = !row.label && !row.blank && terms.every(function (w) { return row.text.indexOf(w) > -1; });
        row.tr.hidden = !show;
        if (show && !row.label && !row.blank) { visible++; matches++; }
      });
      entry.table.hidden = terms.length > 0 && visible === 0;
      if (entry.heading) entry.heading.hidden = terms.length > 0 && visible === 0;
    });

    count.textContent = terms.length ? matches + (matches === 1 ? ' query' : ' queries') : '';
    empty.hidden = !(terms.length && matches === 0);
  }

  input.addEventListener('input', apply);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { input.value = ''; apply(); }
  });
})();
