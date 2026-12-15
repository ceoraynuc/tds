(function () {
  'use strict';
  var DS = window.DS, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  DS.$ = $; DS.$$ = $$;

  var App = (DS.App = { routes: {}, actions: {}, forms: {}, changes: {}, inputs: {}, hooks: { render: [], click: [], key: [] }, S: { force: false, forceY: 0, menuOpen: false, modal: null, after: null, tok: 0, confirmFn: null }, cur: { key: '', args: [], def: null } });
  var UI = (DS.UI = {});
  App.route = function (key, def) { App.routes[key] = def; };
  App.act = function (name, fn) { App.actions[name] = fn; };
  App.form = function (name, fn) { App.forms[name] = fn; };
  App.chg = function (name, fn) { App.changes[name] = fn; };
  App.inp = function (name, fn) { App.inputs[name] = fn; };

  var draft = (DS.draft = {});
  UI.get = function (path, dflt) { var o = draft, p = path.split('.'); for (var i = 0; i < p.length; i++) { if (o == null) return dflt; o = o[p[i]]; } return o == null ? dflt : o; };
  UI.set = function (path, val) { var o = draft, p = path.split('.'); for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = val; };
  UI.clear = function (path) { UI.set(path, undefined); };
  UI.val = function (path) { return esc(UI.get(path, '')); };

  var toastT;
  UI.toast = function (msg, kind) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.className = 'toast on' + (kind ? ' ' + kind : '');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 3200);
  };

  UI.toastUndo = function (msg) {
    var t = $('#toast'); if (!t) return;
    t.innerHTML = '<span>' + esc(msg) + '</span><button class="t-undo" data-act="undo-do">Undo</button>'; t.className = 'toast on undo';
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 9000);
  };
  App.act('undo-do', function () { var ok = DS.Store.undo(); $('#toast').classList.remove('on'); UI.toast(ok ? 'Change undone' : 'Nothing to undo'); if (ok) App.refresh(); });

  var ST = {
    mun: { draft: ['Draft', 'gray'], awaiting_host: ['Awaiting host', 'purple'], pending: ['Pending review', 'amber'], accepted: ['Accepted', 'green'], rejected: ['Not accepted', 'red'], revision: ['Revision required', 'red'], host_declined: ['Host declined', 'red'] },
    cnic: { none: ['Not submitted', 'gray'], submitted: ['Under review', 'amber'], verified: ['Verified', 'green'], rejected: ['Not verified', 'red'] },
    pay: { paid: ['Paid', 'green'], pending: ['Pending', 'amber'], declined: ['Declined', 'red'] },
    payout: { counting: ['Counting this week', 'gray'], review: ['In review', 'amber'], approved: ['Approved', 'blue'], paid: ['Paid', 'green'], failed: ['Transfer failed', 'red'] },
    complaint: { queued: ['In queue', 'amber'], investigating: ['Investigating', 'blue'], closed: ['Closed', 'green'] },
    amb: { invited: ['Invited', 'gray'], pending_cnic: ['Needs CNIC', 'amber'], pending_verify: ['CNIC under review', 'amber'], active: ['Active', 'green'], rejected: ['Not verified', 'red'] },
    seat: { present: ['Present', 'green'], registered: ['Registered', 'blue'] },
    role: { delegate: ['Delegate', 'blue'], host: ['Host', 'purple'], ambassador: ['TDS ambassador', 'pink'], admin: ['Admin', 'slate'] }
  };
  UI.st = function (kind, key) { var m = (ST[kind] || {})[key] || [String(key), 'gray']; return '<span class="st st-' + m[1] + '">' + esc(m[0]) + '</span>'; };
  UI.stLabel = function (kind, key) { var m = (ST[kind] || {})[key]; return m ? m[0] : String(key); };

  UI.dots = '<span class="dots"><i></i><i></i><i></i></span>';
  UI.avatar = function (name, cls) { return '<span class="av ' + (cls || '') + '">' + esc(DS.initials(name)) + '</span>'; };
  UI.empty = function (ic, title, text, action) {
    return '<div class="empty-box">' + (ic ? '<span class="ei">' + Art.icon3(ic, 'blue', 64) + '</span>' : '') + '<h3>' + esc(title) + '</h3>' + (text ? '<p>' + text + '</p>' : '') + (action ? '<div class="ea">' + action + '</div>' : '') + '</div>';
  };
  UI.banner = function (kind, title, text, action) {
    var ic = { info: 'info', warn: 'warn', error: 'warn', success: 'check' }[kind] || 'info', tn = { info: 'blue', warn: 'amber', error: 'red', success: 'green' }[kind] || 'blue';
    return '<div class="banner b-' + kind + '"><span class="bi">' + icon(ic) + '</span><div class="bt">' + (title ? '<b>' + esc(title) + '</b>' : '') + (text ? '<p>' + text + '</p>' : '') + '</div>' + (action ? '<div class="ba">' + action + '</div>' : '') + '</div>';
  };
  UI.kpi = function (label, value, sub, cls) { return '<div class="kpi ' + (cls || '') + '"><span>' + esc(label) + '</span><b>' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; };
  UI.bar = function (pct) { return '<div class="bar" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"></i></div>'; };
  var TB = {}, tbN = 0, TB_SIZE = 10;
  function tbBody(cols, rows, o, page) {
    var n = rows.length, size = o.pageSize || TB_SIZE, pages = Math.ceil(n / size), from = (page - 1) * size, part = o.noPage ? rows : rows.slice(from, from + size);
    return '<div class="tscroll"><table class="tbl' + (o.cls ? ' ' + o.cls : '') + '"><thead><tr>' + cols.map(function (c) { return '<th class="' + (c.cls || '') + '">' + (c.h || '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      part.map(function (r, i) { var k = from + i; return '<tr' + (o.row ? ' ' + o.row(r, k) : '') + '>' + cols.map(function (c) { return '<td class="' + (c.cls || '') + '" data-label="' + esc(String(c.h || '').replace(/<[^>]*>/g, '')) + '">' + c.c(r, k) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function tbPager(id, n, page, size) {
    var pages = Math.ceil(n / size); if (pages < 2) return '';
    var set = {}, nums = [];
    [1, pages, page - 1, page, page + 1].forEach(function (x) { if (x >= 1 && x <= pages) set[x] = 1; });
    var keys = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    keys.forEach(function (k, i) { if (i && k - keys[i - 1] > 1) nums.push('…'); nums.push(k); });
    var from = (page - 1) * size + 1, to = Math.min(n, page * size);
    return '<div class="tpager" role="navigation" aria-label="Pages"><span class="tp-info">Showing <b>' + from + '–' + to + '</b> of <b>' + n + '</b></span><div class="tp-btns"><button type="button" class="tp-b" data-act="tbl-pg" data-id="' + id + '" data-v="' + (page - 1) + '"' + (page < 2 ? ' disabled' : '') + ' aria-label="Previous page">Previous</button>' +
      nums.map(function (x) { return x === '…' ? '<span class="tp-dots">…</span>' : '<button type="button" class="tp-n' + (x === page ? ' on' : '') + '" data-act="tbl-pg" data-id="' + id + '" data-v="' + x + '"' + (x === page ? ' aria-current="page"' : '') + '>' + x + '</button>'; }).join('') +
      '<button type="button" class="tp-b" data-act="tbl-pg" data-id="' + id + '" data-v="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + ' aria-label="Next page">Next</button></div></div>';
  }
  UI.table = function (cols, rows, o) {
    o = o || {};
    if (!rows.length) return UI.empty(o.icon || 'list', o.emptyTitle || 'Nothing here yet', o.emptyText || '');
    var size = o.pageSize || TB_SIZE;
    if (o.noPage || rows.length <= size) return tbBody(cols, rows, o, 1);
    var id = 'tb' + (++tbN); TB[id] = { cols: cols, rows: rows, o: o, page: 1 };
    if (tbN > 60) delete TB['tb' + (tbN - 60)];
    return '<div class="tpage" id="' + id + '">' + tbBody(cols, rows, o, 1) + tbPager(id, rows.length, 1, size) + '</div>';
  };
  App.act('tbl-pg', function (el) {
    var t = TB[el.dataset.id], box = document.getElementById(el.dataset.id); if (!t || !box) return;
    var size = t.o.pageSize || TB_SIZE, pages = Math.ceil(t.rows.length / size), pg = Math.max(1, Math.min(pages, +el.dataset.v || 1)); t.page = pg;
    var y = box.getBoundingClientRect().top;
    box.innerHTML = tbBody(t.cols, t.rows, t.o, pg) + tbPager(el.dataset.id, t.rows.length, pg, size);
    box.classList.remove('pg-in'); void box.offsetWidth; box.classList.add('pg-in');
    if (y < 70) box.scrollIntoView({ block: 'start' });
    if (t.o.onPage) t.o.onPage(pg);
  });
  UI.tabs = function (items, active, act) {
    return '<div class="seg-tabs" role="tablist">' + items.map(function (t) { return '<button role="tab" class="' + (t.id === active ? 'on' : '') + '" aria-selected="' + (t.id === active) + '" data-act="' + act + '" data-v="' + esc(t.id) + '">' + esc(t.label) + (t.n != null ? '<span class="n">' + t.n + '</span>' : '') + '</button>'; }).join('') + '</div>';
  };
  var fieldN = 0;
  UI.field = function (o) {
    var id = 'f' + (++fieldN) + '-' + (o.name || 'x'), t = o.type || 'text', val = o.bind ? UI.get(o.bind, o.value == null ? '' : o.value) : (o.value == null ? '' : o.value);
    var attrs = (o.bind ? ' data-bind="' + o.bind + '"' : '') + (o.fmt ? ' data-fmt="' + o.fmt + '"' : '') + (o.req ? ' required' : '') + (o.attrs ? ' ' + o.attrs : '') + (o.name ? ' name="' + o.name + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.autocomplete ? ' autocomplete="' + o.autocomplete + '"' : '');
    var input;
    if (t === 'select') input = '<select id="' + id + '"' + attrs + '>' + (o.options || []).map(function (op) { return '<option value="' + esc(op[0]) + '"' + (String(op[0]) === String(val) ? ' selected' : '') + (op[2] ? ' disabled' : '') + '>' + esc(op[1]) + '</option>'; }).join('') + '</select>';
    else if (t === 'textarea') input = '<textarea id="' + id + '" rows="' + (o.rows || 4) + '"' + attrs + '>' + esc(val) + '</textarea>';
    else if (t === 'file') input = '<input id="' + id + '" type="file"' + attrs + (o.accept ? ' accept="' + o.accept + '"' : '') + '>';
    else input = '<input id="' + id + '" type="' + t + '" value="' + esc(val) + '"' + attrs + '>';
    return '<div class="field' + (o.cls ? ' ' + o.cls : '') + '"><label for="' + id + '">' + o.label + '</label>' + input + (o.hint ? '<small class="hint">' + o.hint + '</small>' : '') + '<small class="ferr" data-err="' + (o.name || o.bind || '') + '" hidden></small></div>';
  };
  UI.fieldErr = function (form, name, msg) {
    var e = form.querySelector('[data-err="' + name + '"]'), inp = form.querySelector('[name="' + name + '"],[data-bind="' + name + '"]');
    if (e) { e.textContent = msg; e.hidden = !msg; }
    if (inp) inp.closest('.field') && inp.closest('.field').classList.toggle('bad', !!msg);
  };
  UI.clearErrs = function (form) { $$('.ferr', form).forEach(function (e) { e.hidden = true; }); $$('.field.bad', form).forEach(function (f) { f.classList.remove('bad'); }); };
  UI.formData = function (form) {
    var d = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.disabled) return;
      if (el.type === 'checkbox') d[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) d[el.name] = el.value; }
      else if (el.type === 'file') { var f = el.files && el.files[0]; d[el.name] = f ? f.name : ''; d[el.name + '_file'] = f || null; }
      else d[el.name] = typeof el.value === 'string' ? el.value.trim() : el.value;
    });
    return d;
  };
  UI.copy = function (text, msg) {
    var ok = function () { UI.toast(msg || 'Copied'); };
    try { navigator.clipboard.writeText(text).then(ok, function () { UI.toast('Select the text and copy it'); }); } catch (e) { UI.toast('Select the text and copy it'); }
  };
  UI.download = function (name, text, mime) {
    try {
      var b = new Blob([text], { type: mime || 'text/csv' }), a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    } catch (e) { UI.toast('Downloads are blocked in this preview.'); }
  };
  UI.csv = function (rows) { return rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n'); };
  UI.print = function (html) {
    var root = $('#print-root'); if (!root) return;
    root.innerHTML = html; document.body.classList.add('printing');
    setTimeout(function () {
      try { window.print(); } catch (e) { UI.toast('Printing is not available in this preview. Open the page in its own tab.'); }
      setTimeout(function () { document.body.classList.remove('printing'); root.innerHTML = ''; }, 300);
    }, 80);
  };
  UI.skeleton = function (kind) {
    var blocks = '';
    for (var i = 0; i < 4; i++) blocks += '<div class="sk sk-kpi"></div>';
    return '<div class="p-skel"><div class="sk sk-h"></div><div class="sk sk-p"></div><div class="sk-kpis">' + blocks + '</div><div class="sk sk-panel"></div><div class="sk sk-panel short"></div></div>';
  };

  UI.tableSkeleton = function (rows) { var r = ''; for (var i = 0; i < (rows || 6); i++) r += '<div class="sk-trow"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>'; return '<div class="sk-table">' + r + '</div>'; };
  UI.pageSkeleton = function () {
    return '<div class="page"><div class="sk sk-h"></div><div class="sk sk-p"></div><div class="sk sk-hero"></div><div class="sk-cols"><div><div class="sk sk-panel"></div><div class="sk sk-panel short"></div></div><div class="sk sk-panel tall"></div></div></div>';
  };

  var modalOnClose = null, lastFocus = null;
  UI.modal = {
    open: function (html, o) {
      o = o || {}; UI.modal.close(true);
      var root = $('#modal-root'); App.S.modal = o.name || 'modal'; modalOnClose = o.onClose || null; if (!lastFocus) lastFocus = document.activeElement;
      root.innerHTML = '<div class="mscrim' + (o.light ? ' light' : '') + '" data-act="mscrim"><div class="modal ' + (o.size || '') + '" role="dialog" aria-modal="true"' + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + '>' + (o.noClose ? '' : '<button class="m-close" data-act="mclose" aria-label="Close">' + icon('close') + '</button>') + html + '</div></div>';
      document.body.classList.add('no-scroll');
      setTimeout(function () { var i = $('.modal [autofocus], .modal input:not([type=hidden]):not([type=file]), .modal textarea', root); if (i) i.focus(); }, 90);
      if (o.mount) o.mount($('.modal', root));
    },
    close: function (immediate) {
      var root = $('#modal-root'), m = root && $('.mscrim', root), cb = modalOnClose; modalOnClose = null; App.S.modal = null;
      var done = function () { root.innerHTML = ''; document.body.classList.remove('no-scroll'); if (lastFocus && lastFocus.focus && document.contains(lastFocus)) { try { lastFocus.focus(); } catch (e) { } } lastFocus = null; };
      if (!m) { document.body.classList.remove('no-scroll'); return; }
      if (immediate) done(); else { m.classList.add('out'); setTimeout(done, 190); }
      if (cb) cb();
    }
  };
  UI.confirm = function (title, text, okLabel, fn, danger) {
    App.S.confirmFn = fn;
    UI.modal.open('<h2 class="m-title sm">' + esc(title) + '</h2><p class="m-text">' + text + '</p><div class="m-actions"><button class="btn-line" data-act="mclose">Cancel</button><button class="' + (danger ? 'btn-danger' : 'btn-dark') + '" data-act="confirm-ok">' + esc(okLabel || 'Confirm') + '</button></div>', { size: 'sm', name: 'confirm' });
  };
  App.act('mclose', function () { var cb = App.S.onCloseModal; UI.modal.close(); App.S.after = App.S.after; return true; });
  App.act('mscrim', function (el, ev) { if (ev.target !== el) return false; UI.modal.close(); });
  App.act('confirm-ok', function () { var fn = App.S.confirmFn; App.S.confirmFn = null; UI.modal.close(); if (fn) setTimeout(fn, 200); });

  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, ''), parts = h ? h.split('/') : [];
    return { key: parts[0] || '', args: parts.slice(1).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }) };
  }
  App.where = parseHash;
  App.go = function (hash) {
    hash = String(hash || '').replace(/^#/, '');
    if ((location.hash || '').replace(/^#/, '') === hash) { App.render(); return; }
    try { location.hash = hash; } catch (e) { App.render(); }
  };
  App.refresh = function () { App.render({ quiet: true, keepScroll: true, keepModal: true }); };
  App.homeFor = function (u) {
    if (!u) return '';
    return { delegate: 'me', host: 'host', ambassador: 'amb', admin: 'admin' }[u.role] || '';
  };
  function denied(def, p, me) {
    document.body.dataset.chrome = 'search'; document.body.dataset.route = 'denied';
    var main = $('#main');
    if (!me) {
      main.innerHTML = '<div class="gate"><span class="ei">' + Art.icon3('lock', 'slate', 64) + '</span><h1>Log in to continue</h1><p>This page is only for ' + def.roles.map(function (r) { return UI.stLabel('role', r).toLowerCase(); }).join(' or ') + ' accounts.</p><button class="btn-brand slim" data-act="open-login" data-role="' + def.roles[0] + '">Log in or sign up</button></div>';
      App.S.after = function () { App.render(); };
      setTimeout(function () { if (!Store.me() && App.cur.key === '' || true) { if (!Store.me() && !App.S.modal) DS.Auth.open({ role: def.roles[0], staff: def.roles[0] === 'admin' }); } }, 250);
    } else {
      main.innerHTML = '<div class="gate"><span class="ei">' + Art.icon3('lock', 'slate', 64) + '</span><h1>This page is for ' + def.roles.map(function (r) { return UI.stLabel('role', r).toLowerCase() + 's'; }).join(' or ') + '</h1><p>You are signed in as ' + esc(me.name) + ' (' + UI.stLabel('role', me.role).toLowerCase() + '). Log in with another account to open this page.</p><div class="gate-actions"><button class="btn-dark" data-act="logout-go">Log out and switch</button><button class="btn-line" data-nav="' + App.homeFor(me) + '">Go to my dashboard</button></div></div>';
    }
    DS.Header && DS.Header.sync();
  }
  App.render = function (opts) {
    opts = opts || {};
    var p = parseHash(), def = App.routes[p.key];
    if (!def) { p = { key: '', args: [] }; def = App.routes['']; }
    var me = Store.me();
    if (!opts.keepModal) { UI.modal.close(true); }
    App.S.menuOpen = false; document.body.classList.remove('drawer-on'); var _m = document.getElementById('menu'); if (_m) _m.hidden = true;
    if (def.roles && (!me || def.roles.indexOf(me.role) < 0)) { App.cur = { key: p.key, args: p.args, def: def }; return denied(def, p, me); }
    App.cur = { key: p.key, args: p.args, def: def };
    var chrome = typeof def.chrome === 'function' ? def.chrome(p.args) : (def.chrome || 'search');
    document.body.dataset.chrome = chrome; document.body.dataset.route = p.key || 'home';
    var token = ++App.S.tok, main = $('#main'), y = window.scrollY;
    var draw = function () {
      if (token !== App.S.tok) return;
      var out = def.render(p.args, p); main.innerHTML = out;
      if (def.mount) def.mount(p.args, p);
      App.hooks.render.forEach(function (f) { f(p); });
      if (opts.keepScroll) window.scrollTo(0, y); else if (!opts.quiet) { var mm = $('#main'); if (mm && !App.S.modal) { try { mm.focus({ preventScroll: true }); } catch (e) { } } }
    };
    App.hooks.render.forEach(function (f) { f(p, true); });
    var ld = def.loading == null ? 360 : def.loading, loading = ld && !opts.quiet && !(def.skipLoading && def.skipLoading(p.args));
    if (loading) { main.innerHTML = def.skeleton ? def.skeleton(p.args) : (chrome === 'portal' ? UI.skeleton() : UI.pageSkeleton()); setTimeout(draw, ld); } else draw();
    if (!opts.keepScroll) window.scrollTo(0, 0);
    if (DS.Header) DS.Header.sync();
  };
  window.addEventListener('hashchange', function () { App.render(); });

  document.addEventListener('click', function (ev) {
    var t = ev.target, act = t.closest('[data-act]');
    if (act) {
      var fn = App.actions[act.dataset.act];
      if (fn) { var res = fn(act, ev); if (res !== false) ev.preventDefault(); if (act.dataset.act === 'mclose' && act.hasAttribute('data-nav')) App.go(act.dataset.nav); return; }
    }
    var nav = t.closest('[data-nav]');
    if (nav) { ev.preventDefault(); App.go(nav.dataset.nav); return; }
    App.hooks.click.forEach(function (f) { f(ev); });
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target, k = t.dataset && t.dataset.chg;
    if (t.dataset && t.dataset.bind) UI.set(t.dataset.bind, t.type === 'checkbox' ? t.checked : t.value);
    if (k && App.changes[k]) App.changes[k](t, ev);
  });
  document.addEventListener('input', function (ev) {
    var t = ev.target, d = t.dataset || {};
    if (d.fmt === 'cnic') { var f = DS.cnicFmt(t.value); if (f !== t.value) t.value = f; }
    if (d.bind) UI.set(d.bind, t.type === 'checkbox' ? t.checked : t.value);
    if (d.inp && App.inputs[d.inp]) App.inputs[d.inp](t, ev);
  });
  document.addEventListener('submit', function (ev) {
    var f = ev.target, name = f.dataset && f.dataset.form; if (!name) return;
    ev.preventDefault();
    var fn = App.forms[name]; if (fn) { UI.clearErrs(f); fn(UI.formData(f), f, ev); }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Tab' && App.S.modal) {
      var box = $('#modal-root .modal'); if (box) {
        var f = $$('a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', box).filter(function (e) { return e.offsetParent !== null; });
        if (f.length) { var first = f[0], last = f[f.length - 1]; if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); } else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); } else if (!box.contains(document.activeElement)) { ev.preventDefault(); first.focus(); } }
      }
    }
    if (ev.key === 'Escape' && App.S.modal) { UI.modal.close(); return; }
    App.hooks.key.forEach(function (f) { f(ev); });
  });
  document.addEventListener('mousemove', function (ev) {
    var b = ev.target.closest && ev.target.closest('.btn-brand'); if (!b) return;
    var r = b.getBoundingClientRect(); b.style.setProperty('--mx', (ev.clientX - r.left) + 'px'); b.style.setProperty('--my', (ev.clientY - r.top) + 'px');
  });

  App.act('logout-go', function () { Store.logout(); DS.Header.sync(); App.go(''); UI.toast('You’ve been logged out'); });
  App.act('open-login', function (el) { DS.Auth.open({ role: el.dataset.role || 'delegate', staff: el.dataset.role === 'admin' }); });
  App.act('soon', function (el) { UI.toast((el.dataset.m || 'This') + ' is on the roadmap'); });
  App.act('copy', function (el) { UI.copy(el.dataset.v, el.dataset.m || 'Copied'); });
  App.act('print', function () { window.print && UI.print($('#print-source') ? $('#print-source').innerHTML : ''); });
})();
