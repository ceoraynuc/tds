(function () {
  'use strict';
  var DS = window.DS, Art = window.Art, esc = DS.esc, opened = null, typed = '', typedAt = 0;
  var CHEV = Art.icon ? Art.icon('chevron-down') || '' : '';

  function chev() {
    return '<svg class="dd-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  }
  function tick() {
    return '<svg class="dd-tick" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>';
  }
  function labelOf(sel) { var o = sel.options[sel.selectedIndex]; return o ? o.textContent.trim() : ''; }
  function isPlaceholder(sel) { var o = sel.options[sel.selectedIndex]; return !o || (o.value === '' && /^(choose|select|any|all)\b/i.test(o.textContent.trim()) && sel.dataset.ph !== '0') && false; }

  function paint(sel) {
    var wrap = sel.parentNode, btn = wrap && wrap.querySelector('.dd-btn'); if (!btn) return;
    var o = sel.options[sel.selectedIndex], empty = !o || o.value === '';
    btn.innerHTML = '<span class="dd-val' + (empty ? ' is-ph' : '') + '">' + esc(labelOf(sel) || ' ') + '</span>' + chev();
    btn.disabled = sel.disabled; wrap.classList.toggle('is-disabled', sel.disabled);
  }

  function enhance(sel) {
    if (sel.dataset.dd || sel.multiple || sel.size > 1 || sel.dataset.native) return;
    sel.dataset.dd = '1';
    var wrap = document.createElement('div'); wrap.className = 'dd';
    sel.parentNode.insertBefore(wrap, sel);
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    var lab = sel.id && document.querySelector('label[for="' + sel.id + '"]'); if (lab) { if (!lab.id) lab.id = sel.id + '-l'; btn.setAttribute('aria-labelledby', lab.id); }
    else if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    wrap.appendChild(btn); wrap.appendChild(sel);
    sel.classList.add('dd-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    if (lab) lab.addEventListener('click', function (e) { e.preventDefault(); btn.focus(); });
    paint(sel);
    btn.addEventListener('click', function () { opened && opened.sel === sel ? close() : open(sel, btn); });
    btn.addEventListener('keydown', function (e) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].indexOf(e.key) >= 0) { e.preventDefault(); open(sel, btn); }
    });
  }

  function items(sel) {
    var out = [];
    Array.prototype.forEach.call(sel.children, function (c) {
      if (c.tagName === 'OPTGROUP') { out.push({ group: c.label }); Array.prototype.forEach.call(c.children, function (o) { out.push({ o: o }); }); }
      else if (c.tagName === 'OPTION') out.push({ o: c });
    });
    return out;
  }

  function open(sel, btn) {
    close();
    var pop = document.createElement('div'), small = window.innerWidth <= 1023, list = items(sel), html = '', i = 0;
    pop.className = 'dd-pop' + (small ? ' sheet' : ''); pop.setAttribute('role', 'listbox');
    var lab = btn.getAttribute('aria-labelledby') && document.getElementById(btn.getAttribute('aria-labelledby'));
    if (small) html += '<div class="dd-grab"></div>' + (lab ? '<div class="dd-title">' + esc(lab.textContent) + '</div>' : '');
    list.forEach(function (it) {
      if (it.group != null) { html += '<div class="dd-group">' + esc(it.group) + '</div>'; return; }
      var o = it.o, sel1 = o.selected;
      html += '<button type="button" role="option" class="dd-opt' + (sel1 ? ' is-sel' : '') + '" data-i="' + (i++) + '" aria-selected="' + sel1 + '"' + (o.disabled ? ' disabled' : '') + '><span>' + esc(o.textContent.trim() || ' ') + '</span>' + (sel1 ? tick() : '') + '</button>';
    });
    pop.innerHTML = html; document.body.appendChild(pop);
    var opts = Array.prototype.slice.call(pop.querySelectorAll('.dd-opt'));
    opened = { sel: sel, btn: btn, pop: pop, opts: opts, at: Math.max(0, sel.selectedIndex) };
    btn.setAttribute('aria-expanded', 'true'); btn.parentNode.classList.add('is-open');
    place();
    var cur = opts.filter(function (b) { return b.classList.contains('is-sel'); })[0] || opts[0];
    if (cur) { hi(opts.indexOf(cur)); cur.scrollIntoView({ block: 'nearest' }); }
    pop.addEventListener('click', function (e) { var b = e.target.closest('.dd-opt'); if (b && !b.disabled) choose(+b.dataset.i); });
    pop.addEventListener('mousemove', function (e) { var b = e.target.closest('.dd-opt'); if (b && !b.disabled) hi(opts.indexOf(b)); });
    requestAnimationFrame(function () { pop.classList.add('in'); });
  }
  function place() {
    if (!opened || opened.pop.classList.contains('sheet')) return;
    var r = opened.btn.getBoundingClientRect(), pop = opened.pop, vh = window.innerHeight, need = Math.min(pop.scrollHeight, 320);
    var below = vh - r.bottom - 12, above = r.top - 12, up = below < need && above > below;
    pop.style.minWidth = Math.max(r.width, 180) + 'px'; pop.style.left = Math.min(r.left, window.innerWidth - Math.max(r.width, 180) - 12) + 'px';
    pop.style.maxHeight = Math.max(160, Math.min(320, up ? above : below)) + 'px';
    if (up) { pop.style.bottom = (vh - r.top + 8) + 'px'; pop.style.top = 'auto'; pop.classList.add('up'); }
    else { pop.style.top = (r.bottom + 8) + 'px'; pop.style.bottom = 'auto'; }
  }
  function hi(n) {
    if (!opened) return; var o = opened.opts; if (!o.length) return;
    n = Math.max(0, Math.min(o.length - 1, n)); o.forEach(function (b) { b.classList.remove('hi'); }); o[n].classList.add('hi'); opened.hi = n;
    o[n].scrollIntoView({ block: 'nearest' });
  }
  function choose(n) {
    if (!opened) return; var sel = opened.sel, opt = items(sel).filter(function (x) { return x.o; })[n]; if (!opt) return;
    var changed = sel.selectedIndex !== Array.prototype.indexOf.call(sel.options, opt.o);
    sel.selectedIndex = Array.prototype.indexOf.call(sel.options, opt.o); var btn = opened.btn; close(); paint(sel);
    if (changed) sel.dispatchEvent(new Event('change', { bubbles: true }));
    btn.focus();
  }
  function close() {
    if (!opened) return; var o = opened; opened = null;
    o.btn.setAttribute('aria-expanded', 'false'); o.btn.parentNode && o.btn.parentNode.classList.remove('is-open');
    o.pop.classList.remove('in'); setTimeout(function () { o.pop.remove(); }, 140);
  }

  document.addEventListener('mousedown', function (e) { if (opened && !e.target.closest('.dd-pop') && !e.target.closest('.dd-btn')) close(); }, true);
  document.addEventListener('touchstart', function (e) { if (opened && !e.target.closest('.dd-pop') && !e.target.closest('.dd-btn')) close(); }, true);
  window.addEventListener('resize', function () { place(); });
  window.addEventListener('scroll', function (e) { if (opened && !e.target.closest) close(); else if (opened && !(e.target.closest && e.target.closest('.dd-pop'))) place(); }, true);
  document.addEventListener('keydown', function (e) {
    if (!opened) return; var k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); var b = opened.btn; close(); b.focus(); }
    else if (k === 'ArrowDown') { e.preventDefault(); hi((opened.hi || 0) + 1); }
    else if (k === 'ArrowUp') { e.preventDefault(); hi((opened.hi || 0) - 1); }
    else if (k === 'Home') { e.preventDefault(); hi(0); }
    else if (k === 'End') { e.preventDefault(); hi(opened.opts.length); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(opened.hi || 0); }
    else if (k === 'Tab') close();
    else if (k.length === 1) {
      var now = Date.now(); typed = (now - typedAt > 700 ? '' : typed) + k.toLowerCase(); typedAt = now;
      for (var n = 0; n < opened.opts.length; n++) if (opened.opts[n].textContent.trim().toLowerCase().indexOf(typed) === 0) { hi(n); break; }
    }
  }, true);
  document.addEventListener('change', function (e) { var t = e.target; if (t && t.dataset && t.dataset.dd) paint(t); }, true);

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'SELECT') enhance(root);
    Array.prototype.forEach.call(root.querySelectorAll('select:not([data-dd])'), enhance);
  }
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      if (m.type === 'attributes') { if (m.target.dataset && m.target.dataset.dd) paint(m.target); return; }
      if (m.type === 'childList' && m.target.tagName === 'SELECT' && m.target.dataset.dd) { paint(m.target); return; }
      Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) scan(n); });
    });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  DS.Dropdown = { scan: scan, close: close };
  if (document.readyState !== 'loading') scan(document.body); else document.addEventListener('DOMContentLoaded', function () { scan(document.body); });
})();
