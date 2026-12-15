(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$, $$ = DS.$$;
  var H = (DS.Header = {});
  var S = (DS.Search = { q: '', where: '', start: null, end: null, maxFee: 0, committees: {}, tab: 'all' });

  H.inboxRoute = function (u) { return !u ? '' : u.role === 'admin' ? 'admin/messages' : ({ delegate: 'me', host: 'host', ambassador: 'amb' }[u.role]) + '/inbox'; };

  var Theme = (DS.Theme = {});
  Theme.get = function () { var t = null; try { t = localStorage.getItem('ds-theme'); } catch (e) { } if (t === 'dark' || t === 'light') return t; try { return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { return 'light'; } };
  Theme.set = function (t) { document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('ds-theme', t); } catch (e) { } var b = $('#btn-theme'); if (b) { b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); } };
  Theme.set(Theme.get());

  H.shell = function () {
    $('#app').innerHTML =
      '<a class="skip" href="#main" data-act="skip">Skip to content</a><header class="hdr" id="hdr"><div class="hdr-bg"></div><button class="ico-btn nav-l" id="btn-nav" data-act="menu" aria-label="Menu" aria-haspopup="true" aria-expanded="false">' + icon('menu') + '</button>' +
      '<a class="logo" href="#" data-nav="" aria-label="The Delegate Suite home">' + Art.mark(34) + '<b>delegate suite</b></a>' +
      '<nav class="htabs" id="htabs" aria-label="Browse">' + [['', 'globe', 'All'], ['general', 'gavel', 'Model UN'], ['crisis', 'shield', 'Crisis'], ['press', 'mic', 'Press'], ['house', 'building', 'Parliament']].map(function (t, i) { return '<button class="tab" type="button" data-act="htab" data-v="' + t[0] + '" aria-selected="' + (i === 0) + '">' + icon(t[1]) + '<span>' + t[2] + '</span></button>'; }).join('') + '</nav>' +
      '<form class="qs" id="qs" data-form="qsearch" role="search" autocomplete="off"><i class="qs-hl" aria-hidden="true"></i><span class="qs-i">' + icon('search') + '</span>' +
        '<label class="qs-seg qs-where"><small>Where</small><input id="qs-in" name="q" placeholder="Search MUNs, cities or hosts" aria-label="Search MUNs"></label>' +
        '<div class="qs-seg qs-when" data-seg="when" role="button" tabindex="0" aria-label="Choose dates"><small>When</small><span class="qs-v" id="qsv-when">Add dates</span><button type="button" class="qs-x" data-act="qs-clear" data-v="when" aria-label="Clear dates" hidden>' + icon('close') + '</button></div>' +
        '<div class="qs-seg qs-who" data-seg="type" role="button" tabindex="0" aria-label="Choose committee type"><small>Committee</small><span class="qs-v" id="qsv-type">Any committee</span><button type="button" class="qs-x" data-act="qs-clear" data-v="type" aria-label="Clear committee" hidden>' + icon('close') + '</button></div>' +
        '<button class="qs-c" type="button" data-act="qs-open" aria-label="Edit your search"><span id="qsc-1">Anywhere</span><i></i><span id="qsc-2">Anytime</span><i></i><span id="qsc-3">Any committee</span></button>' +
        '<button class="qs-go" type="submit" aria-label="Search">' + icon('search') + '<span class="qs-go-t">Search</span></button><div class="qs-sug" id="qs-sug" hidden></div></form>' +
      '<div class="portal-title" id="portal-title"></div>' +
      '<div class="right"><a class="host-link" id="lnk-main" href="#become-host" data-nav="become-host">Become a host</a><a class="host-link" id="lnk-browse" href="#" data-nav="">Browse MUNs</a>' +
      '<button class="ico-btn" id="btn-theme" data-act="theme" aria-label="Switch theme">' + icon(Theme.get() === 'dark' ? 'sun' : 'moon') + '</button>' +
      '<button class="ico-btn" id="btn-bell" data-act="bell" aria-label="Notifications" aria-haspopup="true" hidden>' + icon('bell') + '<span class="bell-n" id="bell-n" hidden></span></button>' +
      '<button class="ico-btn" id="btn-user" data-act="user" aria-label="Account"></button><button class="ico-btn filled" id="btn-menu" data-act="menu" aria-label="Menu" aria-haspopup="true" aria-expanded="false">' + icon('menu') + '</button></div>' +
      '<div class="menu" id="menu" hidden></div><div class="notes" id="notes" hidden></div></header>' +
      '<div class="scrim" id="scrim" data-act="scrim"></div>' +
      '<main id="main" tabindex="-1"></main><footer class="foot" id="foot" hidden></footer>' +
      '<nav class="bnav" id="bnav" aria-label="Main"><button data-act="bn" data-v="home">' + icon('home') + '<span>Home</span></button><button data-act="bn" data-v="muns">' + icon('search') + '<span>MUNs</span></button><button class="bn-mid" data-act="bn" data-v="passes" aria-label="My passes"><i>' + icon('ticket') + '</i><span>Passes</span></button><button data-act="bn" data-v="saved">' + icon('heart') + '<span>Saved</span></button><button class="bn-prof" data-act="bn" data-v="profile">' + icon('user') + '<span>Profile</span></button><button class="bn-dot" data-act="bn-open" aria-label="Open navigation" tabindex="-1"><span class="bn-dot-ic"></span><b class="bn-dot-lbl"></b></button></nav>' +
      '<div id="modal-root"></div><div id="print-root" aria-hidden="true"></div><div class="toast" id="toast" role="status" aria-live="polite"></div>' +
      '<button class="proto-btn" id="proto-btn" data-act="proto-toggle" aria-expanded="false">' + icon('sliders') + '<span>Prototype tools</span></button><div class="proto" id="proto" hidden></div>';
  };
  var expOn = true;
  function expState() {
    var h = $('#hdr'), r = document.body.dataset.route; if (!h) return;
    var home = (r === 'home' || r === 'search') && document.body.dataset.chrome !== 'portal', y = window.scrollY;
    if (!home) expOn = false; else if (expOn && y > 24) expOn = false; else if (!expOn && y < 4) expOn = true;
    h.classList.toggle('exp', expOn || (opened && window.innerWidth > 1023));
    h.classList.toggle('scrolled', y > 24);
    qsSummary();
  }
  H.expState = expState; window.addEventListener('scroll', expState, { passive: true });
  function bnSync() {
    var r = document.body.dataset.route, on = { home: 'home', search: 'muns', saved: 'saved', me: 'passes' }[r] || '';
    $$('#bnav button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === on); });
    var map = { home: ['home', 'Home'], search: ['search', 'MUNs'], saved: ['heart', 'Saved'], me: ['ticket', 'Passes'], mun: ['search', 'MUN'] }, m = map[r] || ['home', 'Home'], d = $('#bnav .bn-dot-ic'), l = $('#bnav .bn-dot-lbl');
    if (d) { d.innerHTML = icon(m[0]); l.textContent = m[1]; }
    bnAuto(2200);
  }
  var bnTimer = null;
  function bnSet(min) { var b = $('#bnav'); if (b) b.classList.toggle('min', !!min); }
  function bnAuto(ms) { clearTimeout(bnTimer); bnSet(false); if (window.innerWidth > 1023) return; bnTimer = setTimeout(function () { bnSet(true); }, ms); }
  H.bnAuto = bnAuto;
  window.addEventListener('scroll', function () { if (window.scrollY > 40 && window.innerWidth <= 1023) { clearTimeout(bnTimer); bnSet(true); } }, { passive: true });
  App.act('bn-open', function () { bnAuto(4500); });
  App.act('skip', function () { var m = $('#main'); if (m) { m.focus(); m.scrollIntoView(); } });
  App.act('bn', function (el) {
    bnAuto(1600);
    var v = el.dataset.v, me = Store.me(); setMenu(false); setNotes(false);
    if (v === 'home') { S.reset(); App.go(''); }
    else if (v === 'muns') { S.reset(); DS.Home.runSearch(); }
    else if (v === 'saved') App.go('saved');
    else if (v === 'passes') { if (me && me.role === 'delegate') App.go('me/passes'); else if (me) App.go(App.homeFor(me)); else DS.Auth.open({}); }
    else if (v === 'profile') { if (me) setMenu(true, 'acct'); else DS.Auth.open({}); }
  });
  H.collapse = function () { setNotes(false); hideSug(); };
  function applyHeader() { }

  DS.Search.summary = function () { return [S.q ? '“' + S.q + '”' : '', S.where ? S.where.split(',')[0] : ''].filter(Boolean).join(' · '); };
  function syncBar() { var i = $('#qs-in'); if (i && document.activeElement !== i && i.value !== S.q) i.value = S.q; }
  H.syncBar = syncBar;
  S.filter = function (muns) {
    var w = (S.where || '').toLowerCase().split(',')[0].trim(), q = (S.q || '').toLowerCase().trim();
    return muns.filter(function (m) {
      if (w && m.city.toLowerCase().indexOf(w) < 0) return false;
      if (q) { var host = Store.userById(m.hostId), hay = (m.name + ' ' + m.city + ' ' + m.venue + ' ' + (host ? host.name : '')).toLowerCase(); if (q.split(/\s+/).some(function (t) { return hay.indexOf(t) < 0; })) return false; }
      return true;
    });
  };
  S.reset = function () { S.q = ''; S.where = ''; syncBar(); };
  function dim(on) { document.body.classList.toggle('qs-on', !!on && window.innerWidth > 1023); }
  function hideSug() { var b = $('#qs-sug'); if (b) b.hidden = true; dim(false); }
  function showSug(v) {
    var b = $('#qs-sug'); if (!b) return; v = (v || '').trim().toLowerCase();
    if (v.length < 1) {
      var pop = {}; Store.openMuns().forEach(function (m) { pop[m.city] = (pop[m.city] || 0) + 1; });
      b.innerHTML = '<div class="sug-h">Popular destinations</div>' + Object.keys(pop).sort(function (a, c) { return pop[c] - pop[a]; }).slice(0, 6).map(function (c) { return '<button type="button" class="sug" data-act="sug-city" data-v="' + esc(c) + '"><span class="tile tint2">' + icon('pin') + '</span><span><b>' + esc(c) + '</b><small>' + pop[c] + ' MUNs open</small></span></button>'; }).join('');
      b.hidden = false; dim(true); return;
    }
    var muns = Store.openMuns().filter(function (m) { return m.name.toLowerCase().indexOf(v) >= 0; }).slice(0, 4), cities = {};
    Store.openMuns().forEach(function (m) { if (m.city.toLowerCase().indexOf(v) === 0) cities[m.city] = (cities[m.city] || 0) + 1; });
    var h = Object.keys(cities).slice(0, 3).map(function (c) { return '<button type="button" class="sug" data-act="sug-city" data-v="' + esc(c) + '"><span class="tile tint2">' + icon('pin') + '</span><span><b>' + esc(c) + '</b><small>' + cities[c] + ' MUN' + (cities[c] > 1 ? 's' : '') + ' open</small></span></button>'; }).join('') +
      muns.map(function (m) { return '<button type="button" class="sug" data-act="sug-mun" data-v="' + m.id + '"><span class="tile tint1">' + icon('list') + '</span><span><b>' + esc(m.name) + '</b><small>' + esc(m.city) + ' · ' + DS.range(m.start, m.end) + '</small></span></button>'; }).join('');
    b.innerHTML = h || '<div class="sug-empty">No open MUN matches “' + esc(v) + '”.</div>'; b.hidden = false; dim(true);
  }
  App.form('qsearch', function (d) {
    S.q = (d.q || '').trim(); S.where = ''; hideSug(); closePanel();
    var F = DS.Home.F; F.from = pend.from; F.to = pend.to; F.type = pend.type; dirty = false;
    opened = false; DS.Home.runSearch();
  });
  var opened = false;
  var pend = { from: '', to: '', type: '' }, seg = '', calBase = null, dirty = false;
  window.addEventListener('hashchange', function () { dirty = false; });
  function whenLabel(f, t) { return !f && !t ? '' : f && t && f !== t ? DS.range(f, t) : DS.fmtShort(f || t); }
  function qsSummary() {
    var F = DS.Home && DS.Home.F || {}, T = DS.Home && DS.Home.TYPES || {};
    var a = $('#qsc-1'), b = $('#qsc-2'), c = $('#qsc-3'); if (!a) return;
    DS.$$('#htabs .tab').forEach(function (t) { t.setAttribute('aria-selected', String((t.dataset.v || '') === (F.type || ''))); });
    if (!seg && !dirty) { pend.from = F.from || ''; pend.to = F.to || ''; pend.type = F.type || ''; }
    a.textContent = S.q || (S.where ? S.where.split(',')[0] : 'Anywhere'); b.textContent = whenLabel(F.from, F.to) || 'Anytime'; c.textContent = F.type ? (T[F.type] || 'Any committee') : 'Any committee';
    paintSegs();
  }
  function paintSegs() {
    var T = DS.Home && DS.Home.TYPES || {}, w = whenLabel(pend.from, pend.to), t = pend.type ? (T[pend.type] || '') : '';
    var vw = $('#qsv-when'), vt = $('#qsv-type'); if (!vw) return;
    vw.textContent = w || 'Add dates'; vw.classList.toggle('has', !!w); vt.textContent = t || 'Add committee'; vt.classList.toggle('has', !!t);
    DS.$$('.qs-x').forEach(function (x) { x.hidden = !(x.dataset.v === 'when' ? w : t); });
    var f = $('#qs'); if (f) f.classList.toggle('has-val', !!(w || t || S.q));
  }
  H.qsSummary = qsSummary;
  App.act('htab', function (el) {
    var F = DS.Home.F, v = el.dataset.v; S.q = ''; S.where = ''; F.type = v; F.from = F.to = ''; H.whenKey = '';
    if (!v) { F.city = ''; F.maxFee = 0; App.go(''); } else DS.Home.runSearch();
    qsSummary();
  });
  App.act('qs-open', function () { opened = true; dim(true); expState(); var i = $('#qs-in'); if (i) i.focus(); });
  document.addEventListener('mousedown', function (e) { if (!e.target.closest('#qs') && !e.target.closest('.dd-pop')) { closePanel(); hideSug(); if (opened) { opened = false; expState(); } } });
  App.act('sug-city', function (el) { S.q = ''; S.where = el.dataset.v; hideSug(); syncBar(); DS.Home.runSearch(); });
  App.act('sug-mun', function (el) { hideSug(); App.go('mun/' + el.dataset.v); });
  document.addEventListener('input', function (ev) { if (ev.target.id === 'qs-in') showSug(ev.target.value); });
  document.addEventListener('focusin', function (ev) { if (ev.target.id === 'qs-in') showSug(ev.target.value); });

  var DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function monthHtml(base) {
    var y = base.getFullYear(), m = base.getMonth(), first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), todayIso = DS.iso(DS.today), h = '';
    for (var k = 0; k < first; k++) h += '<i></i>';
    for (var d = 1; d <= days; d++) {
      var iso = DS.iso(new Date(y, m, d)), past = iso < todayIso, a = iso === pend.from || iso === pend.to, mid = pend.from && pend.to && iso > pend.from && iso < pend.to;
      h += '<button type="button" class="cd' + (a ? ' on' : '') + (mid ? ' mid' : '') + (iso === pend.from && pend.to ? ' st' : '') + (iso === pend.to ? ' en' : '') + (iso === todayIso ? ' td' : '') + '"' + (past ? ' disabled' : '') + ' data-act="qs-day" data-v="' + iso + '">' + d + '</button>';
    }
    return '<div class="cal-m"><b>' + MON[m] + ' ' + y + '</b><div class="cal-dow">' + DOW.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="cal-g">' + h + '</div></div>';
  }
  function calHtml() {
    var a = new Date(calBase), b = new Date(calBase.getFullYear(), calBase.getMonth() + 1, 1), canBack = calBase > new Date(DS.today.getFullYear(), DS.today.getMonth(), 1);
    var flex = H.calTab === 'flex', quick = [['', 'Anytime'], ['week', 'Next 7 days'], ['month', 'Next 30 days'], ['later', 'Later than that']];
    var cur = !pend.from && !pend.to ? '' : pend.from === DS.iso(DS.today) && pend.to === DS.isoPlus(7) ? 'week' : pend.from === DS.iso(DS.today) && pend.to === DS.isoPlus(30) ? 'month' : pend.from === DS.isoPlus(31) && !pend.to ? 'later' : 'x';
    return '<div class="cal-tabs" role="tablist"><button type="button" class="' + (!flex ? 'on' : '') + '" data-act="qs-ctab" data-v="dates">Dates</button><button type="button" class="' + (flex ? 'on' : '') + '" data-act="qs-ctab" data-v="flex">Flexible</button></div>' +
      (flex ? '<div class="cal-flex">' + quick.map(function (q) { return '<button type="button" class="chip' + (cur === q[0] && cur !== 'x' ? ' on' : '') + '" data-act="qs-quick" data-v="' + q[0] + '">' + q[1] + '</button>'; }).join('') + '</div>'
        : '<div class="cal-wrap"><button type="button" class="cal-nav l" data-act="qs-cal" data-v="-1" aria-label="Previous month"' + (canBack ? '' : ' disabled') + '>' + icon('left') + '</button><button type="button" class="cal-nav r" data-act="qs-cal" data-v="1" aria-label="Next month">' + icon('right') + '</button><div class="cal-2">' + monthHtml(a) + monthHtml(b) + '</div></div>');
  }
  function typeHtml() {
    var T = DS.Home.TYPES || {}, ic = { '': 'globe', general: 'gavel', crisis: 'shield', press: 'mic', house: 'building' };
    return '<div class="sug-h">Committee type</div>' + [['', 'Any committee', 'Every kind of MUN']].concat(['general', 'crisis', 'press', 'house'].map(function (k) { return [k, T[k] || k, '']; })).map(function (o) {
      return '<button type="button" class="sug' + (pend.type === o[0] ? ' on' : '') + '" data-act="qs-type" data-v="' + o[0] + '"><span class="tile tint2">' + icon(ic[o[0]] || 'globe') + '</span><span><b>' + esc(o[1]) + '</b>' + (o[2] ? '<small>' + o[2] + '</small>' : '') + '</span></button>'; }).join('');
  }
  function placePanel(b, segEl) {
    var f = $('#qs'); if (!f || !segEl) return; var fr = f.getBoundingClientRect(), sr = segEl.getBoundingClientRect(), w = b.offsetWidth || 0;
    var left = sr.left - fr.left; if (b.classList.contains('cal')) left = (fr.width - Math.min(fr.width, 720)) / 2; else if (seg === 'type') left = Math.min(left, fr.width - 380);
    b.style.left = Math.max(0, left) + 'px'; b.style.right = 'auto';
  }
  function setSeg(name) {
    var f = $('#qs'), prev = seg; seg = name; if (f) { f.classList.toggle('seg-on', !!name); }
    var hl = f && f.querySelector('.qs-hl'), target = null;
    DS.$$('.qs-seg').forEach(function (e) { var n = e.classList.contains('qs-where') ? 'where' : e.dataset.seg; e.classList.toggle('act', n === name); if (n === name) target = e; });
    if (!hl) return;
    if (!target) { hl.classList.remove('on'); return; }
    var fr = f.getBoundingClientRect(), tr = target.getBoundingClientRect();
    if (!hl.classList.contains('on')) { hl.classList.add('jump'); }
    hl.style.left = (tr.left - fr.left) + 'px'; hl.style.width = tr.width + 'px'; requestAnimationFrame(function () { if (seg !== name) return; var f2 = f.getBoundingClientRect(), t2 = target.getBoundingClientRect(); hl.style.left = (t2.left - f2.left) + 'px'; hl.style.width = t2.width + 'px'; });
    if (hl.classList.contains('jump')) { void hl.offsetWidth; hl.classList.add('on'); requestAnimationFrame(function () { hl.classList.remove('jump'); }); }
    var b = $('#qs-sug'); if (b && !b.hidden && prev && prev !== name) { b.classList.add('sw-' + (order(name) > order(prev) ? 'r' : 'l')); clearTimeout(setSeg.t); setSeg.t = setTimeout(function () { b.classList.remove('sw-r', 'sw-l'); }, 320); }
  }
  function order(n) { return { where: 0, when: 1, type: 2 }[n] || 0; }
  function openPanel(name) {
    if (window.innerWidth <= 1023) return;
    opened = true; expState(); setSeg(name); var b = $('#qs-sug'); if (!b) return;
    var keep = (b.className.match(/sw-[rl]/) || [''])[0]; b.className = 'qs-sug' + (keep ? ' ' + keep : ''); dim(true);
    if (name === 'where') { showSug($('#qs-in').value); placePanel(b, $('.qs-where')); }
    else if (name === 'when') { if (!calBase) calBase = new Date(DS.today.getFullYear(), DS.today.getMonth(), 1); b.className = 'qs-sug cal' + (keep ? ' ' + keep : ''); b.innerHTML = calHtml(); b.hidden = false; placePanel(b, $('.qs-when')); }
    else if (name === 'type') { b.className = 'qs-sug typ' + (keep ? ' ' + keep : ''); b.innerHTML = typeHtml(); b.hidden = false; placePanel(b, $('.qs-who')); }
    paintSegs();
  }
  function closePanel() { setSeg(''); var b = $('#qs-sug'); if (b) b.hidden = true; dim(false); }
  H.closePanel = closePanel;
  function redrawCal() { var b = $('#qs-sug'); if (b && !b.hidden && b.classList.contains('cal')) { b.innerHTML = calHtml(); } paintSegs(); }
  document.addEventListener('click', function (ev) {
    var sg = ev.target.closest && ev.target.closest('.qs-seg[data-seg]'); if (sg && !ev.target.closest('.qs-x')) openPanel(sg.dataset.seg);
  });
  document.addEventListener('focusin', function (ev) { if (ev.target.id === 'qs-in' && window.innerWidth > 1023) { openPanel('where'); } });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && seg) { closePanel(); } if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('qs-seg') && ev.target.dataset.seg) { ev.preventDefault(); openPanel(ev.target.dataset.seg); } });
  App.act('qs-day', function (el) {
    var iso = el.dataset.v; if (!pend.from || (pend.from && pend.to)) { pend.from = iso; pend.to = ''; } else if (iso < pend.from) { pend.from = iso; } else if (iso === pend.from) { pend.to = ''; } else { pend.to = iso; }
    dirty = true; redrawCal();
  });
  App.act('qs-cal', function (el) { calBase = new Date(calBase.getFullYear(), calBase.getMonth() + (+el.dataset.v), 1); redrawCal(); });
  App.act('qs-ctab', function (el) { H.calTab = el.dataset.v; redrawCal(); });
  App.act('qs-quick', function (el) {
    var k = el.dataset.v, t = DS.iso(DS.today);
    pend.from = k === 'later' ? DS.isoPlus(31) : k ? t : ''; pend.to = k === 'week' ? DS.isoPlus(7) : k === 'month' ? DS.isoPlus(30) : ''; dirty = true; redrawCal();
  });
  App.act('qs-type', function (el) { pend.type = el.dataset.v; dirty = true; paintSegs(); openPanel('type'); setTimeout(function () { closePanel(); }, 160); });
  App.act('qs-clear', function (el) { dirty = true; if (el.dataset.v === 'when') { pend.from = pend.to = ''; } else pend.type = ''; paintSegs(); var b = $('#qs-sug'); if (b && b.classList.contains('cal')) redrawCal(); else if (b && b.classList.contains('typ')) b.innerHTML = typeHtml(); });

  function navHtml() {
    var u = Store.me(), dark = Theme.get() === 'dark';
    var host = '<div class="host-card" data-act="to-host" role="button" tabindex="0"><div><b>Become a host</b><small>It’s easy to run your own MUN and welcome delegates and delegations.</small></div>' + Art.tab('conf') + '</div>';
    var link = function (r, ic, t) { return '<a href="#' + r + '" data-nav="' + r + '">' + Art.icon3(ic, 'slate', 24) + t + '</a>'; };
    var h = link('', 'search', 'Browse MUNs') + link('saved', 'heart', 'Saved MUNs') + link('help', 'help', 'Help Center');
    if (u) h += link(App.homeFor(u), 'dashboard', 'My dashboard');
    h += '<button class="mi" data-act="theme">' + Art.icon3(dark ? 'sun' : 'moon', 'slate', 24) + (dark ? 'Light mode' : 'Dark mode') + '</button><hr>';
    if (!u) h += '<button class="mi" data-act="login-open">' + Art.icon3('user', 'slate', 24) + 'Log in or sign up</button><hr>' + host + '<hr>' + link('admin', 'shield', 'Staff login');
    else if (!{ host: 1, ambassador: 1, admin: 1 }[u.role] && u.role !== 'delegate') h += host;
    h += '<hr class="only-mob"><button class="mi only-mob" data-act="proto-toggle">' + Art.icon3('sliders', 'slate', 24) + 'Prototype tools</button>';
    return h;
  }
  function acctHtml() {
    var u = Store.me(); if (!u) return '';
    var inbox = H.inboxRoute(u);
    var ini = String(u.name || '?').split(/\s+/).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase();
    var who = '<div class="who-am"><span class="who-av">' + esc(ini) + '</span><div class="who-tx"><b>' + esc(u.name) + '</b><span>' + UI.stLabel('role', u.role) + (u.label ? ' · ' + esc(u.label) : '') + '</span><small>' + esc(u.email || '') + '</small></div></div><hr>';
    var items = {
      delegate: [['me', 'Dashboard', 'dashboard'], ['me/upcoming', 'Participating', 'ticket'], ['me/passes', 'My passes', 'qr'], ['me/payments', 'Payments', 'wallet'], [inbox, 'Messages', 'inbox'], ['me/settings', 'Settings', 'sliders']],
      host: [['host', u.teamOf ? 'MUN team dashboard' : 'Host dashboard', 'dashboard'], [inbox, 'Messages', 'inbox'], ['host/settings', 'Settings', 'sliders']],
      ambassador: [['amb', 'Ambassador dashboard', 'dashboard'], ['amb/muns', 'My MUNs', 'list'], [inbox, 'Messages', 'inbox'], ['amb/settings', 'Settings', 'sliders']],
      admin: [['admin', 'Admin dashboard', 'dashboard'], [inbox, 'Messages inbox', 'inbox']]
    }[u.role] || [];
    return who + items.map(function (i) { return '<a href="#' + i[0] + '" data-nav="' + i[0] + '">' + Art.icon3(i[2], 'slate', 24) + i[1] + '</a>'; }).join('') + '<hr><button class="mi" data-act="logout">' + Art.icon3('logout', 'slate', 24) + 'Log out</button>';
  }
  function menuHtml() { return '<div class="drawer-h">' + Art.mark(28) + '<b>delegate suite</b><button class="m-close sm" data-act="menu-close" aria-label="Close menu">' + icon('close') + '</button></div>' + (App.S.menuKind === 'acct' ? acctHtml() : navHtml()); }
  App.act('menu-close', function () { setMenu(false); });
  function setMenu(open, kind) {
    App.S.menuOpen = open; App.S.menuKind = open ? (kind || 'nav') : null; var m = $('#menu');
    if (open) { m.className = 'menu ' + App.S.menuKind; m.innerHTML = menuHtml(); m.hidden = false; } else m.hidden = true;
    document.body.classList.toggle('drawer-on', !!open);
    ['btn-menu', 'btn-nav', 'btn-user'].forEach(function (id) { var b = $('#' + id); if (b) b.setAttribute('aria-expanded', String(open && ((id === 'btn-user') === (App.S.menuKind === 'acct')))); });
  }
  H.setMenu = setMenu;

  function protoHtml() {
    function row(id, label, sub) { var u = Store.userById(id), on = Store.me() && Store.me().id === id; return '<button class="pr-row' + (on ? ' on' : '') + '" data-act="proto-login" data-v="' + id + '"><b>' + esc(label) + '</b><small>' + esc(sub) + '</small></button>'; }
    return '<div class="pr-head"><b>Prototype tools</b><button class="m-close sm" data-act="proto-toggle" aria-label="Close">' + icon('close') + '</button></div><p class="pr-note">Jump between roles to walk the flowcharts. All data is sample data; passwords are <code>demo1234</code>.</p>' +
      '<h4>Delegate</h4>' + row('u-ayesha', 'Ayesha Khan', 'Upcoming, past, delegation she leads') +
      '<h4>Host</h4>' + row('u-hamza', 'Hamza Siddiqui', 'Live MUN with a team, referral codes') + row('u-nida', 'Nida Farooq', 'Revision requested') + row('u-farhan', 'Farhan Yousuf', 'CNIC under review, MUN pending') +
      '<h4>MUN team member</h4>' + row('u-muhibp', 'Muhib Parvaiz', 'Complaints and Messages only') + row('u-rayyan', 'Rayyan', 'Attendance only') +
      '<button class="pr-row" data-act="proto-go" data-v="claim/HOST-4M9Q"><b>Sana Malik (invited by ambassador)</b><small>Opens her invite link: confirm or decline</small></button>' +
      '<h4>TDS ambassador</h4>' + row('u-bilal', 'Bilal Ahmed', 'Active, 2 live and pending MUNs') + row('u-imran', 'Imran Tariq', 'CNIC waiting for admin') +
      '<button class="pr-row" data-act="proto-go" data-v="join/AMB-NOOR7K2Q"><b>Noor Fatima (new invite)</b><small>Opens the invite link: sign up, CNIC</small></button>' +
      '<h4>Admin (staff)</h4>' + row('a-dev', 'Dev Rayyan', 'Developer: 100% access') + row('a-legal', 'Muhib', 'Legal Firm Manager: 100% access') + row('a-finance', 'Hina Javed', 'Finance: payments only') + row('a-support', 'Asad Raza', 'Support: complaints only') +
      '<h4>Data</h4><button class="pr-row" data-act="proto-reset"><b>Reset demo data</b><small>Start again from the original sample data</small></button>';
  }

  function noteBtn(u, t) {
    var last = t.msgs[t.msgs.length - 1], un = Store.threadUnread(u, t);
    return '<button class="nt' + (un ? ' unread' : '') + '" data-act="note-open" data-v="' + t.id + '"><i class="nt-av">' + icon('inbox') + '</i><span class="nt-b"><b>' + esc(t.subject) + '</b><span>' + esc(last.text) + '</span></span><small class="nt-t">' + DS.ago(last.at || t.updatedAt) + '</small></button>';
  }
  function notesHtml() {
    var u = Store.me(); if (!u) return '';
    var list = (u.role === 'admin' ? Store.db().threads.slice().sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; }) : Store.userThreads(u)).filter(function (t) { return t.msgs.length; }).slice(0, 12);
    var groups = [], idx = {};
    list.forEach(function (t) { var m = t.munId ? Store.munById(t.munId) : null, k = m ? m.id : '_', g = idx[k]; if (!g) { g = idx[k] = { name: m ? m.name : 'General', items: [] }; groups.push(g); } g.items.push(t); });
    var unread = list.filter(function (t) { return Store.threadUnread(u, t); }).length;
    return '<div class="nt-h"><b>Notifications</b>' + (unread ? '<button class="lnk" data-act="notes-readall">Mark all read</button>' : '') + '<button class="m-close sm" data-act="notes-close" aria-label="Close">' + icon('close') + '</button></div>' +
      '<div class="nt-list">' + (groups.length ? groups.map(function (g) { return '<div class="nt-g">' + esc(g.name) + '</div>' + g.items.map(function (t) { return noteBtn(u, t); }).join(''); }).join('') : '<div class="nt-empty">You are all caught up.</div>') + '</div><button class="nt-all" data-nav="' + H.inboxRoute(u) + '">Open all messages</button>';
  }
  App.act('notes-readall', function () { var u = Store.me(); Store.markAllRead(u); var n = $('#notes'); if (n) n.innerHTML = notesHtml(); H.sync(); });
  function setNotes(open) { var n = $('#notes'); if (!n) return; n.hidden = !open; document.body.classList.toggle('notes-on', !!open); if (open) { n.innerHTML = notesHtml(); setMenu(false); } }
  H.notePop = function (id) {
    var u = Store.me(), t = Store.threadById(id); if (!u || !t) return;
    var team = t.kind === 'munteam' && t.munId && u.role === 'host' && Store.hostCan(u, 'messages') && t.participants.indexOf(u.id) < 0;
    if (team) Store.markTeamRead(t.munId, t); else Store.markRead(u, t);
    var Sh = DS.Shared, msgs = t.msgs.slice(-4).map(function (m) { var w = Sh.who(m.from); if (m.from && String(m.from).indexOf('team:') === 0) w = { name: Store.munById(t.munId).name + ' team', sub: '' }; return '<div class="np-msg"><div class="np-h"><b>' + esc(w.name) + '</b><time>' + DS.fmtStamp(m.at) + '</time></div><p>' + esc(m.text) + '</p></div>'; }).join('');
    var route = H.inboxRoute(u) + '/' + t.id; if (team) route = 'host/teaminbox/' + t.id;
    setNotes(false); H.sync();
    UI.modal.open('<h2 class="m-title sm">' + esc(t.subject) + '</h2><div class="np">' + msgs + '</div><div class="m-actions"><button class="btn-line" data-act="mclose">Close</button><button class="btn-dark" data-nav="' + route + '" data-act="mclose">Open in messages</button></div>', { size: 'sm', label: 'Notification' });
  };
  App.act('note-open', function (el) { H.notePop(el.dataset.v); });
  App.act('notes-close', function () { setNotes(false); });
  App.act('exit-view', function () { Store.exitView(); H.sync(); App.go('admin'); });
  App.act('theme', function () { Theme.set(Theme.get() === 'dark' ? 'light' : 'dark'); });

  H.sync = function () {
    var hdr = $('#hdr'); if (!hdr) return;
    var me = Store.me(), chrome = document.body.dataset.chrome;
    var ub = $('#btn-user'); ub.innerHTML = me ? (me.avatar ? '<img class="avatar-img" alt="" src="' + esc(me.avatar) + '">' : '<span class="avatar-dot">' + esc(DS.initials(me.name).charAt(0)) + '</span>') : icon('user');
    var bell = $('#btn-bell'), n = me ? Store.unreadCount(me) : 0; bell.hidden = !me; var bn = $('#bell-n'); bn.hidden = !n; bn.textContent = n > 9 ? '9+' : n;
    var main = $('#lnk-main'), br = $('#lnk-browse');
    var mm = { host: ['Host dashboard', 'host'], ambassador: ['Ambassador dashboard', 'amb'], admin: ['Admin dashboard', 'admin'], delegate: ['My dashboard', 'me'] }[me && me.role];
    if (mm) { main.textContent = mm[0]; main.setAttribute('href', '#' + mm[1]); main.dataset.nav = mm[1]; } else { main.textContent = 'Become a host'; main.setAttribute('href', '#become-host'); main.dataset.nav = 'become-host'; }
    br.hidden = chrome !== 'portal'; main.hidden = chrome === 'portal';
    var pt = $('#portal-title');
    if (chrome === 'portal' && me) pt.innerHTML = '<span class="rdot r-' + me.role + '"></span>' + esc({ host: me.teamOf ? 'MUN team' : 'Host dashboard', ambassador: 'TDS ambassador', admin: 'Admin dashboard', delegate: 'My dashboard' }[me.role] || ''); else pt.innerHTML = '';
    var vb = $('#viewbar'), vw = Store.viewer();
    if (vw && me) { if (!vb) { vb = document.createElement('div'); vb.id = 'viewbar'; vb.className = 'viewbar'; document.body.appendChild(vb); } vb.innerHTML = icon('eye') + '<span>Viewing as ' + esc(me.name) + ' (inspection)</span><button class="btn-dark sm" data-act="exit-view">Back to admin</button>'; } else if (vb) vb.remove();
    syncBar(); expState(); bnSync();
    if (App.S.menuOpen) $('#menu').innerHTML = menuHtml();
    if (!$('#proto').hidden) $('#proto').innerHTML = protoHtml();
    var nt = $('#notes'); if (nt && !nt.hidden) nt.innerHTML = notesHtml();
  };

  App.act('menu', function () { setNotes(false); setMenu(!(App.S.menuOpen && App.S.menuKind === 'nav'), 'nav'); });
  App.act('user', function () { if (Store.me()) { setNotes(false); setMenu(!(App.S.menuOpen && App.S.menuKind === 'acct'), 'acct'); } else { setMenu(false); DS.Auth.open({}); } });
  App.act('login-open', function () { setMenu(false); DS.Auth.open({}); });
  App.act('logout', function () { Store.logout(); setMenu(false); H.sync(); App.go(''); UI.toast('You’ve been logged out'); });
  App.act('to-host', function () { setMenu(false); App.go('become-host'); });
  App.act('bell', function () { var n = $('#notes'); if (Store.me()) setNotes(n.hidden); });
  App.act('scrim', function () { setNotes(false); });
  App.act('proto-toggle', function () {
    setMenu(false); var p = $('#proto'), open = p.hidden; p.hidden = !open; $('#proto-btn').setAttribute('aria-expanded', String(open));
    if (open) p.innerHTML = protoHtml();
  });
  App.act('proto-login', function (el) {
    var u = Store.loginAs(el.dataset.v); $('#proto').hidden = true; $('#proto-btn').setAttribute('aria-expanded', 'false');
    H.sync(); App.go(App.homeFor(u)); UI.toast('Viewing as ' + u.name + ' (' + (u.label || UI.stLabel('role', u.role)) + ')');
  });
  App.act('proto-go', function (el) { $('#proto').hidden = true; $('#proto-btn').setAttribute('aria-expanded', 'false'); Store.logout(); H.sync(); App.go(el.dataset.v); });
  App.act('proto-reset', function () {
    UI.confirm('Reset demo data?', 'Everything you added in this prototype is removed and the original sample data comes back.', 'Reset', function () { Store.reset(); $('#proto').hidden = true; H.sync(); App.go(''); App.render(); UI.toast('Demo data reset'); });
  });
  App.hooks.click.push(function (ev) {
    var t = ev.target;
    if (App.S.menuOpen && t.id === 'menu' && window.innerWidth <= 1023) { var r = t.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right) setMenu(false); }
    if (App.S.menuOpen && !t.closest('#menu') && !t.closest('#btn-menu') && !t.closest('#btn-nav') && !t.closest('#btn-user') && !t.closest('.bn-prof')) setMenu(false);
    var nt = $('#notes'); if (nt && !nt.hidden && !t.closest('#notes') && !t.closest('#btn-bell')) setNotes(false);
    if (!t.closest('#qs')) hideSug();
    var pr = $('#proto'); if (pr && !pr.hidden && !t.closest('#proto') && !t.closest('#proto-btn')) { pr.hidden = true; $('#proto-btn').setAttribute('aria-expanded', 'false'); }
  });
  App.hooks.key.push(function (ev) {
    if (ev.key === 'Escape') { if (App.S.menuOpen) setMenu(false); else if (!$('#notes').hidden) setNotes(false); else if ($('#proto') && !$('#proto').hidden) $('#proto').hidden = true; hideSug(); }
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('.host-card')) { ev.preventDefault(); ev.target.click(); }
  });
  App.hooks.render.push(function (p, before) { if (!before) { H.sync(); } });
  window.addEventListener('scroll', function () { if (App.S.menuOpen && window.scrollY > 40 && window.innerWidth > 1023) setMenu(false); }, { passive: true });
})();
