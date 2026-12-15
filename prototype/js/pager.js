(function () {
  'use strict';
  var PER = 10, queued = false;

  function pageList(cur, n) {
    var set = {}, out = [], i;
    [1, n, cur - 1, cur, cur + 1].forEach(function (p) { if (p >= 1 && p <= n) set[p] = 1; });
    var keys = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    for (i = 0; i < keys.length; i++) { if (i && keys[i] - keys[i - 1] > 1) out.push('…'); out.push(keys[i]); }
    return out;
  }

  function build(wrap) {
    wrap.setAttribute('data-pg', '1');
    var tb = wrap.querySelector('table.tbl'); if (!tb || tb.classList.contains('cmp-t') || !tb.tBodies[0]) return;
    var rows = [].slice.call(tb.tBodies[0].rows), pages = Math.ceil(rows.length / PER), page = 1;
    if (rows.length <= PER) return;
    var sc = wrap.closest('.scrollbox'); if (sc) sc.classList.add('paged');
    var bar = document.createElement('div'); bar.className = 'tpager'; bar.setAttribute('aria-label', 'Pages');
    wrap.parentNode.insertBefore(bar, wrap.nextSibling);

    function draw() {
      var from = (page - 1) * PER + 1, to = Math.min(rows.length, page * PER);
      bar.innerHTML = '<span class="tp-info">Showing <b>' + from + '–' + to + '</b> of <b>' + rows.length + '</b></span><div class="tp-btns">' +
        '<button type="button" class="tp-b" data-p="' + (page - 1) + '"' + (page === 1 ? ' disabled' : '') + ' aria-label="Previous page">Previous</button>' +
        pageList(page, pages).map(function (p) { return p === '…' ? '<span class="tp-dots">…</span>' : '<button type="button" class="tp-n' + (p === page ? ' on' : '') + '" data-p="' + p + '"' + (p === page ? ' aria-current="page"' : '') + '>' + p + '</button>'; }).join('') +
        '<button type="button" class="tp-b" data-p="' + (page + 1) + '"' + (page === pages ? ' disabled' : '') + ' aria-label="Next page">Next</button></div>';
    }
    function show(p, scroll) {
      page = Math.max(1, Math.min(pages, p));
      rows.forEach(function (r, i) { r.classList.toggle('pg-hide', Math.floor(i / PER) + 1 !== page); });
      draw();
      if (scroll) { var top = wrap.getBoundingClientRect().top; if (top < 80) window.scrollBy({ top: top - 140, behavior: 'smooth' }); }
    }
    bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-p]'); if (b && !b.disabled) show(+b.dataset.p, true); });
    show(1, false);
  }

  function scan() { queued = false; [].forEach.call(document.querySelectorAll('.tscroll:not([data-pg])'), build); }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(scan); } }
  new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', queue); queue();
})();
