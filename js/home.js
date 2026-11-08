(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$, $$ = DS.$$;
  var Home = (DS.Home = { R: null });
  var Q = DS.Search;
  var saved = {};
  try { var sv = JSON.parse(localStorage.getItem('ds-v3-saved') || '{}'); if (sv && typeof sv === 'object') saved = sv; } catch (e) { }
  function persist() { try { localStorage.setItem('ds-v3-saved', JSON.stringify(saved)); } catch (e) { } }
  Home.saved = saved;

  function startsIn(m) {
    var d = Math.round((DS.parse(m.start) - DS.today) / 864e5);
    return d <= 0 ? 'Started' : d === 1 ? 'Starts tomorrow' : d < 15 ? 'Starts in ' + d + ' days' : '';
  }
  Home.startsIn = startsIn;
  function ratingLine(m) { var r = Store.hostRating(m.hostId); return r.n ? '<span class="rt">' + icon('star') + r.avg.toFixed(1) + '</span>' : '<span class="rt new">New host</span>'; }
  Home.ratingLine = ratingLine;
  Home.card = function (m) {
    var isSaved = !!saved[m.id], b = Store.badgeFor(m), si = startsIn(m);
    return '<div class="item"><a class="card" href="#mun/' + m.id + '" data-nav="mun/' + m.id + '"><div class="img-wrap" data-k="' + m.scene + '" data-h="' + m.hue + '" data-s="' + esc(m.id) + '" data-l="' + esc(m.name.split(' ').slice(0, 2).join(' ').toUpperCase()) + '"><img alt="">' + Art.logoImg(m, 'card-logo') + (b ? '<span class="badge">' + b + '</span>' : '') +
      '<button class="heart" data-act="save" data-v="' + m.id + '" aria-pressed="' + isSaved + '" aria-label="Save ' + esc(m.name) + '">' + icon('heart') + '</button></div>' +
      '<div class="c-meta"><h3 class="c-title">' + esc(m.name) + '</h3><p class="c-line">' + esc(m.city) + ' · ' + DS.range(m.start, m.end).replace(/ \d{4}$/, '') + '</p>' + (si ? '<p class="c-soon">' + si + '</p>' : '') + '<p class="c-price">' + DS.money(m.fee) + '<span class="per"> per seat</span><span class="dot">·</span>' + ratingLine(m) + '</p></div></a></div>';
  };
  function destCard(c, n) {
    return '<div class="item"><a class="card" href="#" data-act="dest" data-v="' + esc(c[0]) + '"><div class="img-wrap" data-k="skyline" data-h="' + c[2] + '" data-s="' + esc(c[0]) + '"><img alt=""></div><div class="c-meta"><h3 class="c-title">' + esc(c[0]) + '</h3><p class="c-line">' + n + ' MUN' + (n > 1 ? 's' : '') + '</p></div></a></div>';
  }

  function has(list, codes) { return list.filter(function (m) { return m.committees.some(function (c) { return codes.indexOf(c.code) >= 0; }); }); }
  function rowsFor() {
    var live = Store.openMuns(), soon = DS.isoPlus(14), counts = {};
    live.forEach(function (m) { counts[m.city] = (counts[m.city] || 0) + 1; });
    var rows = [
      { t: 'Destinations for you', k: 'dest', items: DS.CITIES.filter(function (c) { return counts[c[0]]; }).map(function (c) { return { c: c, n: counts[c[0]] }; }) },
      { t: 'Popular MUNs in Karachi', s: 'The busiest MUN calendar in the country', items: live.filter(function (m) { return m.city === 'Karachi'; }) },
      { t: 'Happening in the next two weeks', s: 'Register before the first session starts', items: live.filter(function (m) { return m.start <= soon; }) },
      { t: 'MUNs in Lahore', s: 'Historic debate halls and big delegations', items: live.filter(function (m) { return m.city === 'Lahore'; }) },
      { t: 'MUNs in Islamabad', s: 'Policy forums in the capital', items: live.filter(function (m) { return m.city === 'Islamabad'; }) },
      { t: 'Crisis committees', s: 'Fast directives, hour-by-hour twists', items: has(live, ['JCC']) },
      { t: 'Press corps', s: 'Report from the floor and file live updates', items: has(live, ['PRESS']) },
      { t: 'Parliament and house debates', s: 'Question hour, bills and walkouts', items: has(live, ['HOD']) },
      { t: 'Under Rs 4,000 a seat', s: 'Lower-cost conferences for first-timers', items: live.filter(function (m) { return m.fee < 4000; }) },
      { t: 'Junior and school MUNs', s: 'Short, friendly days for first-timers', items: live.filter(function (m) { return m.fee < 3000 || has([m], ['UNICEF']).length && m.fee < 3500; }) },
      { t: 'Big conferences', s: 'Three-day flagships with many committees', items: live.filter(function (m) { return m.fee >= 5500; }) },
      { t: 'Women, culture and regional blocs', s: 'UN Women, UNESCO, OIC and African Union', items: has(live, ['UNWOMEN', 'UNESCO', 'OIC', 'AU']) },
      { t: 'More cities, more conferences', s: 'Multan, Faisalabad, Hyderabad and beyond', items: live.filter(function (m) { return ['Karachi', 'Lahore', 'Islamabad'].indexOf(m.city) < 0; }) }
    ];
    return rows.filter(function (r) { return r.items.length; });
  }
  function sectionHtml(r, idx) {
    var isDest = r.k === 'dest';
    return '<section class="sec fade-in" style="animation-delay:' + Math.min(idx, 5) * 60 + 'ms"><div class="sec-head"><div><h2 class="sec-title">' + esc(r.t) + (isDest ? '' : '<button class="go" data-act="row" data-i="' + idx + '" aria-label="See all: ' + esc(r.t) + '">' + icon('arrow') + '</button>') + '</h2>' + (r.s ? '<p class="sec-sub">' + esc(r.s) + '</p>' : '') + '</div><div class="nav-btns"><button class="nav-btn" data-dir="-1" aria-label="Previous" disabled>' + icon('left') + '</button><button class="nav-btn" data-dir="1" aria-label="Next">' + icon('right') + '</button></div></div>' +
      '<div class="track' + (isDest ? ' dest' : '') + '" tabindex="-1">' + r.items.map(function (it) { return isDest ? destCard(it.c, it.n) : Home.card(it); }).join('') + '</div></section>';
  }
  function skeletonHtml(n) {
    var cards = '', i, out = '';
    for (i = 0; i < 8; i++) cards += '<div class="sk-card"><div class="sk sk-img"></div><div class="sk sk-l1"></div><div class="sk sk-l2"></div></div>';
    for (i = 0; i < n; i++) out += '<div class="sk-row"><div class="sk sk-title"></div><div class="sk-cards">' + cards + '</div></div>';
    return out;
  }
  var ROWS = [];

  Home.hydrate = function (root) {
    function load(w) {
      var img = $('img', w); if (!img || img.getAttribute('src')) return;
      img.onload = function () { w.classList.add('loaded'); };
      img.onerror = img.onerror || null;
      var mm = Store.munById(w.dataset.s);
      img.src = mm && mm.image ? mm.image : Art.uri(w.dataset.k, +w.dataset.h, w.dataset.s, 0, w.dataset.l || '');
    }
    if (!Home._io && 'IntersectionObserver' in window) Home._io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { Home._io.unobserve(e.target); load(e.target); } }); }, { rootMargin: '500px 700px' });
    $$('.img-wrap:not([data-done])', root).forEach(function (w) {
      w.setAttribute('data-done', '1');
      if (Home._io) Home._io.observe(w); else load(w);
    });
  };
  function updNav(sec) {
    var t = $('.track', sec), p = $('[data-dir="-1"]', sec), n = $('[data-dir="1"]', sec); if (!t || !p) return;
    p.disabled = t.scrollLeft <= 2; n.disabled = t.scrollLeft + t.clientWidth >= t.scrollWidth - 2;
  }
  function wire(root) { $$('.sec', root).forEach(function (sec) { var t = $('.track', sec); if (!t) return; t.addEventListener('scroll', function () { updNav(sec); }, { passive: true }); updNav(sec); }); }
  window.addEventListener('resize', function () { $$('.sec').forEach(updNav); });
  App.hooks.render.push(function (p, before) {
    if (before) return;
    var main = $('#main'); Home.hydrate(main); wire(main);
    var foot = $('#foot'); foot.hidden = p.key !== '' && p.key !== 'saved'; var cb = $('#cmp-bar'); if (cb && p.key !== 'saved') cb.hidden = true; if (p.key === '' || p.key === 'saved') renderFoot(); else foot.innerHTML = '';
  });

  function renderFoot() {
    var groups = [
      ['Support', [['help', 'Help Center'], ['help/safety', 'Get help with a safety issue'], ['@complaint', 'Make a complaint']]],
      ['Hosting', [['become-host', 'Host your MUN'], ['help/hosting', 'Hosting resources'], ['help/payouts', 'How payouts work']]],
      ['The Delegate Suite', [['help/about', 'About us'], ['help/ambassadors', 'TDS ambassadors'], ['admin', 'Staff login']]]
    ];
    var lk = function (l) { return l[0] === '@complaint' ? '<a href="#" data-act="to-complaint">' + l[1] + '</a>' : '<a href="#' + l[0] + '" data-nav="' + l[0] + '">' + l[1] + '</a>'; };
    var soc = '<a class="soc" href="#" data-act="soon" data-m="Facebook" aria-label="Facebook"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8V6.5c0-.7.3-1 1-1h1.6V2.2H14c-2.7 0-4 1.7-4 4V8H8v3.3h2V22h4V11.300h2.500L17 8z"/></svg></a>' +
      '<a class="soc" href="#" data-act="soon" data-m="X" aria-label="X"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l16 16M20 4 4 20"/></svg></a>' +
      '<a class="soc" href="#" data-act="soon" data-m="YouTube" aria-label="YouTube"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.600 7.200a2.500 2.500 0 0 0-1.800-1.800C18.200 5 12 5 12 5s-6.200 0-7.800.4A2.500 2.500 0 0 0 2.400 7.200C2 8.800 2 12 2 12s0 3.200.4 4.800a2.500 2.500 0 0 0 1.800 1.800C5.800 19 12 19 12 19s6.200 0 7.800-.4a2.500 2.500 0 0 0 1.800-1.800c.4-1.600.4-4.800.4-4.800s0-3.200-.4-4.800zM10 15V9l5.200 3z"/></svg></a>' +
      '<a class="soc" href="#" data-act="soon" data-m="Instagram" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.200" cy="6.800" r=".6" fill="currentColor"/></svg></a>';
    var legal = '<span>© ' + DS.today.getFullYear() + ' The Delegate Suite</span><span class="sep">·</span><a href="#privacy" data-nav="privacy">Privacy</a><span class="sep">·</span><a href="#terms" data-nav="terms">Terms</a>';
    $('#foot').innerHTML =
      '<div class="fdesk"><div class="fcols">' + groups.map(function (g) { return '<div><h3>' + g[0] + '</h3>' + g[1].map(lk).join('') + '</div>'; }).join('') + '</div><hr class="fhr">' +
      '<div class="fbot"><div class="l">' + legal + '</div><div class="r"><span class="lang">' + icon('globe') + 'English</span><span class="lang">Rs PKR</span></div></div></div>' +
      '<div class="fmob"><div class="fnews"><form class="fmail" data-form="newsletter"><input name="email" type="email" placeholder="Enter your email" aria-label="Email for MUN updates"><button type="submit" aria-label="Subscribe">' + icon('arrow') + '</button></form><div class="socs">' + soc + '</div></div>' +
      groups.map(function (g) { return '<details class="facc"><summary>' + g[0] + icon('chev') + '</summary><div>' + g[1].map(lk).join('') + '</div></details>'; }).join('') +
      '<div class="flegal">' + legal + '</div></div>';
  }
  App.form('newsletter', function (d, f) { if (!DS.emailOk(d.email)) { UI.toast('Enter a valid email'); return; } f.reset(); UI.toast('Thanks, we will send MUN updates to ' + d.email); });
  var cmp = (Home.cmp = []);
  function cmpBar() {
    var b = $('#cmp-bar'); if (!b) { b = document.createElement('div'); b.id = 'cmp-bar'; b.className = 'cmp-bar'; document.body.appendChild(b); }
    b.hidden = App.cur.key !== 'saved' || !cmp.length;
    b.innerHTML = '<span><b>' + cmp.length + '</b> selected for comparison</span><button class="btn-brand slim" data-act="compare-open"' + (cmp.length < 2 ? ' disabled' : '') + '>Compare</button><button class="lnk" data-act="compare-clear">Clear</button>';
  }
  App.route('saved', { chrome: 'search', loading: 100,
    render: function () {
      var items = Store.openMuns().filter(function (m) { return saved[m.id]; }); cmp.length = 0;
      return '<div class="page"><div class="res-head"><h1>Saved MUNs</h1><p>' + (items.length ? 'Tick up to three to compare them side by side.' : 'Tap the heart on any MUN to keep it here.') + '</p></div>' +
        (items.length ? '<div class="res-grid fade-in">' + items.map(function (m) { return Home.card(m).replace('class="item"', 'class="res-item"').replace('</a></div>', '</a><label class="cmp-pick"><input type="checkbox" data-chg="cmp" data-v="' + m.id + '"><span>Compare</span></label></div>'); }).join('') + '</div>' : UI.empty('heart', 'Nothing saved yet', 'Browse open MUNs and save the ones you like.', '<button class="btn-dark" data-nav="">Browse MUNs</button>')) + '</div>';
    }, mount: function () { Home.hydrate($('#main')); cmpBar(); } });
  App.chg('cmp', function (el) {
    var v = el.dataset.v, at = cmp.indexOf(v);
    if (el.checked) { if (cmp.length >= 3) { el.checked = false; UI.toast('You can compare up to three MUNs.'); return; } cmp.push(v); } else if (at >= 0) cmp.splice(at, 1);
    cmpBar();
  });
  App.act('compare-clear', function () { cmp.length = 0; $$('.cmp-pick input').forEach(function (i) { i.checked = false; }); cmpBar(); });
  App.act('compare-open', function () {
    var ms = cmp.map(Store.munById), row = function (label, f) { return '<tr><th>' + label + '</th>' + ms.map(function (m) { return '<td>' + f(m) + '</td>'; }).join('') + '</tr>'; };
    UI.modal.open('<h2 class="m-title">Compare MUNs</h2><div class="tscroll"><table class="tbl cmp-t"><thead><tr><th></th>' + ms.map(function (m) { return '<th><a href="#mun/' + m.id + '" data-nav="mun/' + m.id + '">' + esc(m.name) + '</a></th>'; }).join('') + '</tr></thead><tbody>' +
      row('City', function (m) { return esc(m.city); }) + row('Dates', function (m) { return DS.range(m.start, m.end); }) + row('Fee per seat', function (m) { return DS.money(m.fee); }) + row('Committees', function (m) { return m.committees.length + ': ' + m.committees.map(function (c) { return esc(c.code); }).join(', '); }) +
      row('Registering as', function (m) { return m.modes.map(function (x) { return x === 'delegation' ? 'Delegation' : 'Individual'; }).join(' or '); }) + row('Delegation size', function (m) { return m.modes.indexOf('delegation') >= 0 ? m.delMin + ' to ' + m.delMax : 'Not offered'; }) +
      row('Host rating', function (m) { var r = Store.hostRating(m.hostId); return r.n ? r.avg.toFixed(1) + ' (' + r.n + ' reviews)' : 'New host'; }) + row('Venue', function (m) { return esc(m.venue); }) +
      '</tbody></table></div>', { size: 'lg' });
  });

  App.route('', { chrome: 'home', loading: 140, skeleton: function () { return '<div class="hero-gap"></div>' + skeletonHtml(3); },
    render: function () {
      ROWS = rowsFor();
      if (!ROWS.length) return '<div class="hero-gap"></div>' + UI.empty('search', 'No MUNs are open right now', 'Check back soon: new conferences are added every week.');
      return '<div class="hero-gap"></div>' + ROWS.map(sectionHtml).join('');
    } });
  Home.runSearch = function () {
    var items = Q.filter(Store.openMuns()).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    var city = Q.where ? Q.where.split(',')[0] : '';
    Home.R = { title: items.length + ' MUN' + (items.length === 1 ? '' : 's') + (Q.q ? ' for “' + Q.q + '”' : '') + (city ? ' in ' + (city === 'Nearby' ? 'your city' : city) : ' open for registration'), sub: Q.summary(), items: items };
    DS.Header.collapse(); App.go('search');
  };
  var F = (Home.F = { city: '', maxFee: 0, from: '', to: '', type: '', sort: 'soon' });
  var TYPES = { '': 'Any committee type', general: 'General assembly style', crisis: 'Crisis (JCC)', press: 'Press corps', house: 'House of Delegates' };
  Home.TYPES = TYPES;
  function typeOk(m, t) {
    if (!t) return true; var has = function (c) { return m.committees.some(function (x) { return x.code === c; }); };
    return t === 'crisis' ? has('JCC') : t === 'press' ? has('PRESS') : t === 'house' ? has('HOD') : m.committees.some(function (x) { return ['JCC', 'PRESS', 'HOD'].indexOf(x.code) < 0; });
  }
  function applyF(list) {
    var out = list.filter(function (m) {
      if (F.city && m.city !== F.city) return false; if (F.maxFee && m.fee > F.maxFee) return false;
      if (F.from && m.end < F.from) return false; if (F.to && m.start > F.to) return false; return typeOk(m, F.type);
    });
    var rate = function (m) { return Store.hostRating(m.hostId).avg; };
    out.sort(F.sort === 'cheap' ? function (a, b) { return a.fee - b.fee; } : F.sort === 'dear' ? function (a, b) { return b.fee - a.fee; } : F.sort === 'rated' ? function (a, b) { return rate(b) - rate(a); } : function (a, b) { return a.start < b.start ? -1 : 1; });
    return out;
  }
  function fltCount() { return ['city', 'maxFee', 'from', 'to', 'type'].filter(function (k) { return F[k]; }).length; }
  function fltBar(R) {
    var cities = Object.keys(R.items.reduce(function (o, m) { o[m.city] = 1; return o; }, {})).sort();
    var sel = function (k, opts) { return '<select data-chg="flt" data-k="' + k + '" aria-label="' + k + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(F[k]) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    return '<div class="flt" id="flt"><div class="flt-row">' + sel('city', [['', 'All cities']].concat(cities.map(function (c) { return [c, c]; }))) +
      sel('maxFee', [[0, 'Any fee'], [3000, 'Up to Rs 3,000'], [5000, 'Up to Rs 5,000'], [8000, 'Up to Rs 8,000'], [12000, 'Up to Rs 12,000']]) + sel('type', Object.keys(TYPES).map(function (k) { return [k, TYPES[k]]; })) +
      '<label class="flt-d"><span>From</span><input type="date" data-chg="flt" data-k="from" value="' + esc(F.from) + '"></label><label class="flt-d"><span>To</span><input type="date" data-chg="flt" data-k="to" value="' + esc(F.to) + '"></label>' +
      sel('sort', [['soon', 'Soonest first'], ['cheap', 'Lowest fee'], ['dear', 'Highest fee'], ['rated', 'Best rated hosts']]) +
      (fltCount() ? '<button class="lnk" data-act="flt-clear">Clear filters (' + fltCount() + ')</button>' : '') + '</div></div>';
  }
  function resCard(m) { return Home.card(m).replace('class="item"', 'class="res-item"'); }
  function moreRes() {
    var g = $('#res-grid'), s = $('#res-more'); if (!g || !s || !Home._more) return;
    var next = Home._more.slice(Home._shown, Home._shown + 24); Home._shown += next.length;
    g.insertAdjacentHTML('beforeend', next.map(resCard).join('')); Home.hydrate(g);
    if (Home._shown >= Home._more.length) { s.remove(); } else if (Home._moreIO) { Home._moreIO.unobserve(s); Home._moreIO.observe(s); }
  }
  Home.watchMore = function () { var s = $('#res-more'); if (!s) return; if (!Home._moreIO) Home._moreIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) moreRes(); }); }, { rootMargin: '900px 0px' }); Home._moreIO.disconnect(); Home._moreIO.observe(s); };
  function resGrid(R) {
    var items = applyF(R.items);
    Home._more = items; Home._shown = Math.min(24, items.length);
    return items.length ? '<p class="res-n">' + (items.length < R.items.length ? 'Filtered from ' + R.items.length + ' MUNs' : 'Showing all ' + items.length + ' MUNs') + '</p><div class="res-grid fade-in" id="res-grid">' + items.slice(0, 24).map(resCard).join('') + '</div>' + (items.length > 24 ? '<div class="res-more" id="res-more"><span class="sk sk-l1"></span></div>' : '') : '<div class="res-empty"><h2>No exact matches</h2><p>Try different dates, a higher fee limit or fewer filters.</p><p style="margin-top:16px"><button class="btn-line" data-act="flt-clear">Clear filters</button> <button class="btn-line" data-act="reset-search">Clear search</button></p></div>';
  }
  App.route('search', { chrome: 'search', loading: 110, skeleton: function () { return '<div class="page"><div class="sk sk-h"></div>' + skeletonHtml(1) + '</div>'; },
    render: function () {
      var R = Home.R; if (!R) { Home.runSearch(); return ''; }
      return '<div class="page"><a class="crumb" href="#" data-nav="">' + icon('left') + 'All MUNs</a><div class="res-head"><h1>' + esc(R.title.replace(/^(\d+) MUNs?/, function () { var n = applyF(R.items).length; return n + ' MUN' + (n === 1 ? '' : 's'); })) + '</h1>' + (R.sub ? '<p>' + esc(R.sub) + '</p>' : '') + '</div>' + fltBar(R) + '<div id="res-wrap">' + resGrid(R) + '</div></div>';
    }, mount: function () { Home.hydrate($('#main')); Home.watchMore(); } });
  App.chg('flt', function (el) {
    var k = el.dataset.k; F[k] = k === 'maxFee' ? Number(el.value) : el.value; var R = Home.R, w = $('#res-wrap');
    if (R && w) { w.innerHTML = resGrid(R); Home.hydrate(w); Home.watchMore(); $('#flt').outerHTML = fltBar(R); }
  });
  App.act('flt-clear', function () { F.city = F.from = F.to = F.type = ''; F.maxFee = 0; App.render(); });

  App.act('reset-search', function () { Q.reset(); Home.runSearch(); });
  App.act('dest', function (el) { Q.where = el.dataset.v; Q.start = Q.end = null; DS.Header.syncBar(); Home.runSearch(); });
  App.act('row', function (el) { var r = ROWS[+el.dataset.i]; if (r) { Home.R = { title: r.t, sub: r.s || '', items: r.items }; App.go('search'); } });
  App.act('save', function (el, ev) {
    ev.stopPropagation(); var v = el.dataset.v;
    if (saved[v]) delete saved[v]; else saved[v] = 1; persist();
    $$('[data-act="save"][data-v="' + v + '"]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!saved[v])); if (saved[v]) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } });
    UI.toast(saved[v] ? 'Saved to your wishlist' : 'Removed from your wishlist');
  });
  App.hooks.click.push(function (ev) {
    var nb = ev.target.closest('.nav-btn');
    if (nb && !nb.disabled) { var track = $('.track', nb.closest('.sec')); if (track) track.scrollBy({ left: Number(nb.dataset.dir) * track.clientWidth * 0.86, behavior: 'smooth' }); }
  });

  function schedule(m) {
    var n = DS.daysBetween(m.start, m.end), sess = m.committees.some(function (c) { return c.code === 'HOD'; }) ? 'House sitting' : 'Committee session', out = [];
    for (var i = 0; i < n; i++) {
      var d = DS.parse(m.start); d.setDate(d.getDate() + i);
      var items = i === 0 ? [['09:00', 'Registration and QR check-in'], ['10:30', 'Opening ceremony'], ['11:30', sess + ' I'], ['14:00', 'Lunch and caucusing'], ['15:30', sess + ' II']]
        : i === n - 1 ? [['09:30', 'Final ' + sess.toLowerCase()], ['12:30', 'Voting and resolutions'], ['15:00', 'Closing ceremony and awards']]
          : [['09:30', sess + ' III'], ['13:00', 'Lunch'], ['14:30', 'Updates and open caucus'], ['17:00', 'Social evening']];
      out.push({ label: d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }), items: items });
    }
    return out;
  }
  Home.schedule = schedule;
  function evNav() {
    return '<nav class="ev-nav" aria-label="On this page">' + [['about', 'About'], ['committees', 'Committees'], ['schedule', 'Schedule'], ['venue', 'Venue'], ['reviews', 'Reviews']].map(function (x) { return '<button data-act="jump" data-v="sec-' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</nav>';
  }
  App.act('jump', function (el) { var t = document.getElementById(el.dataset.v); if (t) { var y = t.getBoundingClientRect().top + window.scrollY - 130; window.scrollTo({ top: y, behavior: 'smooth' }); } });
  function venueMap(m) {
    var q = encodeURIComponent(m.venue + ', ' + m.city + ', Pakistan');
    return '<div class="vmap"><svg viewBox="0 0 600 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="600" height="220" fill="var(--soft-2)"/>' +
      '<path d="M-10 150 C120 120 220 190 340 150 S520 110 620 140" stroke="var(--line)" stroke-width="26" fill="none"/>' +
      [40, 130, 230, 330, 430, 520].map(function (x) { return '<path d="M' + x + ' 0 V220" stroke="var(--line-soft)" stroke-width="6"/>'; }).join('') +
      [40, 100, 170].map(function (y) { return '<path d="M0 ' + y + ' H600" stroke="var(--line-soft)" stroke-width="6"/>'; }).join('') +
      '<g transform="translate(300 78)"><circle r="26" fill="var(--brand)" opacity=".18"/><path d="M0 22C-14 4-14-12 0-12S14 4 0 22z" transform="translate(0 -8) scale(1.3)" fill="var(--brand)"/><circle r="5" cy="-14" fill="#fff"/></g></svg>' +
      '<a class="btn-line sm" href="https://www.google.com/maps/search/?api=1&query=' + q + '" target="_blank" rel="noopener">' + icon('external') + 'Open in Maps</a></div>';
  }
  function stars(n) { var h = ''; for (var i = 1; i <= 5; i++) h += '<span class="' + (i <= Math.round(n) ? 'on' : '') + '">' + icon('star') + '</span>'; return '<span class="stars" aria-label="' + n + ' out of 5">' + h + '</span>'; }
  Home.stars = stars;
  function reviewsHtml(m, host) {
    var r = Store.hostRating(m.hostId), list = Store.reviewsOfMun(m.id), me = Store.me();
    var head = r.n ? '<div class="rv-sum"><b>' + r.avg.toFixed(1) + '</b>' + stars(r.avg) + '<span>' + r.n + ' review' + (r.n > 1 ? 's' : '') + ' of ' + esc(host.name) + '’s MUNs</span></div>' : '<p class="about">' + esc(host.name) + ' is a new host. Reviews appear after delegates attend a MUN.</p>';
    var form = me && Store.canReview(me, m) ? '<form class="rv-form" data-form="review" data-id="' + m.id + '"><h3>Rate this MUN</h3><div class="rv-pick" role="radiogroup" aria-label="Stars">' + [1, 2, 3, 4, 5].map(function (n) { return '<label><input type="radio" name="stars" value="' + n + '"' + (n === 5 ? ' checked' : '') + '><span>' + n + icon('star') + '</span></label>'; }).join('') + '</div>' + UI.field({ label: 'Comment (optional)', name: 'text', type: 'textarea', rows: 2 }) + '<button class="btn-dark" type="submit">Post review</button></form>' : '';
    var rows = list.slice(-4).reverse().map(function (v) { return '<div class="rv"><div><b>' + esc(v.name) + '</b>' + stars(v.stars) + '</div><p>' + esc(v.text || '') + '</p></div>'; }).join('');
    return head + form + (rows ? '<div class="rv-list">' + rows + '</div>' : '');
  }
  App.form('review', function (d, f) {
    var res = Store.addReview(Store.me(), f.dataset.id, d.stars, d.text); if (!res.ok) { UI.toast(res.error, 'warn'); return; }
    UI.toast('Thanks for your review'); App.refresh();
  });
  function regCard(m) {
    var mode = UI.get('reg.mode', m.modes[0]); if (m.modes.indexOf(mode) < 0) mode = m.modes[0];
    var cnt = Math.max(m.delMin, Math.min(m.delMax, UI.get('reg.count', m.delMin))), seats = mode === 'delegation' ? cnt : 1, open = Store.isOpen(m);
    var tg = ['individual', 'delegation'].map(function (k) { return '<button data-act="reg-mode" data-v="' + k + '" aria-pressed="' + (mode === k) + '"' + (m.modes.indexOf(k) < 0 ? ' disabled title="Not offered at this MUN"' : '') + '>' + (k === 'individual' ? 'Individual' : 'Delegation') + '</button>'; }).join('');
    var body = '<div class="pr"><b>' + DS.money(m.fee) + '</b><span>per seat</span></div><div class="tog" role="group" aria-label="Registering as">' + tg + '</div>' +
      '<div class="fg"><div><label>Dates</label><div>' + DS.range(m.start, m.end) + '</div></div>' +
      (mode === 'delegation' ? '<div class="step"><div><label>Delegates in your delegation</label><span class="note" style="margin:0;font-size:13px">This MUN takes ' + m.delMin + ' to ' + m.delMax + '. You enter every name and email next.</span></div><div class="c"><button data-act="reg-count" data-v="-1" aria-label="Fewer delegates"' + (cnt <= m.delMin ? ' disabled' : '') + '>' + icon('minus') + '</button><output>' + cnt + '</output><button data-act="reg-count" data-v="1" aria-label="More delegates"' + (cnt >= m.delMax ? ' disabled' : '') + '>' + icon('plus') + '</button></div></div>' : '<div><label>Seat</label><div>Pick 3 committees; your portfolio is allotted at random</div></div>') + '</div>';
    var cta = m.status !== 'accepted' ? '<button class="btn-brand" style="margin-top:0" disabled>Not open for registration</button>' : !open ? '<button class="btn-brand" style="margin-top:0" disabled>Registration closed</button>' : '<button class="btn-brand" style="margin-top:0" data-act="reg-go" data-v="' + m.id + '">Register' + (mode === 'delegation' ? ' delegation' : '') + '</button>';
    return body + cta + '<p class="note">Payment is taken through the Bank Alfalah gateway. <b>No refunds</b> after registration.</p><div class="lines"><div><span>' + DS.money(m.fee) + ' × ' + seats + ' seat' + (seats > 1 ? 's' : '') + '</span><span>' + DS.money(m.fee * seats) + '</span></div><div class="tot"><span>Total to pay</span><span>' + DS.money(m.fee * seats) + '</span></div></div>' + (open ? '' : '<p class="note">This MUN has started or finished. Only the organiser can add delegates now.</p>') + '<button class="btn-line contact-btn" data-act="contact-mun" data-v="' + m.id + '">' + icon('mail') + 'Ask the organisers</button>';
  }
  function committeesHtml(m) {
    return m.committees.map(function (c) {
      return '<div class="com">' + (c.image ? '<img class="com-img" alt="" src="' + esc(c.image) + '">' : '<span class="code">' + esc(c.code) + '</span>') + '<div><h3>' + esc(c.name) + '</h3><p>' + esc(c.topic || '') + '</p></div></div>';
    }).join('');
  }
  App.route('mun', { chrome: 'search',
    render: function (args) {
      var m = Store.munById(args[0]), me = Store.me();
      var related = me && (me.role === 'admin' || (m && (m.hostId === me.id || m.ambId === me.id)));
      if (!m || (m.status !== 'accepted' && !related)) return '<div class="gate"><span class="ei">' + Art.icon3('search', 'blue', 64) + '</span><h1>This MUN is not available</h1><p>Only MUNs accepted by the platform are open to delegates.</p><button class="btn-dark" data-nav="">Browse MUNs</button></div>';
      var host = Store.userById(m.hostId);
      var KINDS = [m.scene, 'columns', 'grid', 'podiums', 'rings'], LBL = ['', 'COMMITTEES', 'FLOOR', 'PODIUM', 'CRISIS'];
      var gal = [0, 1, 2, 3, 4].map(function (v) { return '<div>' + (v === 0 && m.image ? '<img class="gal-img" alt="" src="' + esc(m.image) + '">' : Art.svg(KINDS[v], m.hue + v * 9, m.id, v, v === 0 ? m.name.split(' ').slice(0, 2).join(' ').toUpperCase() : LBL[v])) + '</div>'; }).join('');
      var sch = schedule(m).map(function (d) { return '<div class="day-b"><div class="day-h">' + d.label + '</div>' + d.items.map(function (i) { return '<div class="slot"><span class="t">' + i[0] + '</span><span>' + i[1] + '</span></div>'; }).join('') + '</div>'; }).join('');
      var hl = [['users', 'Register alone or with a delegation', 'Pick 3 committees and a portfolio is allotted to you at random. A head delegate can register a whole team within the MUN’s delegation limits.'], ['qr', 'QR pass on the day', 'Your pass and receipt are ready as soon as the payment is confirmed. The host scans it at the entrance.'], ['file', 'Position paper feedback', 'Chairs review papers before the conference and return written comments.']];
      var banner = m.status !== 'accepted' ? UI.banner('warn', 'Preview only', 'This MUN is “' + UI.stLabel('mun', m.status).toLowerCase() + '”, so delegates cannot see it yet.') : '';
      return '<div class="page fade-in">' + banner + '<a class="crumb" href="#" data-nav="">' + icon('left') + 'All MUNs</a>' +
        '<div class="ev-head"><div class="ev-title">' + Art.logoImg(m, 'ev-logo') + '<div><h1>' + esc(m.name) + '</h1><div class="ev-sub"><span>' + icon('pin') + esc(m.venue) + ', ' + esc(m.city) + '</span><span>' + icon('calendar') + DS.range(m.start, m.end) + '</span></div></div></div>' +
        '<div class="ev-actions"><button data-act="share-mun">' + icon('share') + 'Share</button><button data-act="save" data-v="' + m.id + '" aria-pressed="' + !!saved[m.id] + '">' + icon('heart') + 'Save</button></div></div><div class="gallery">' + gal + '</div>' + evNav() +
        '<div class="ev-layout"><div>' +
        '<div class="ev-sec"><div class="hostline"><span class="av">' + esc(DS.initials(host.name)) + '</span><div><h2>Hosted by ' + esc(host.name) + '</h2><small>' + (host.cnic.status === 'verified' ? '<span class="vbadge">' + icon('shield') + 'Verified host</span> · ' : '') + esc(m.city) + ' · ' + DS.daysBetween(m.start, m.end) + ' days · Contact ' + esc(m.contact.email) + '</small></div></div></div>' +
        '<div class="ev-sec"><div class="hl">' + hl.map(function (h, i) { return '<div>' + Art.icon3(h[0], ['blue', 'purple', 'amber'][i], 40) + '<p><b>' + h[1] + '</b><span>' + h[2] + '</span></p></div>'; }).join('') + '</div></div>' +
        '<div class="ev-sec" id="sec-about"><h2>About this MUN</h2><p class="about">' + esc(m.about) + '</p></div>' +
        '<div class="ev-sec" id="sec-committees"><h2>Committees</h2>' + committeesHtml(m) + '</div>' +
        '<div class="ev-sec" id="sec-schedule"><h2>Schedule</h2>' + sch + '</div>' +
        '<div class="ev-sec" id="sec-venue"><h2>Venue</h2><p class="about"><b>' + esc(m.venue) + '</b><br>' + esc(m.city) + ', Pakistan</p>' + venueMap(m) + '</div>' +
        '<div class="ev-sec" id="sec-reviews"><h2>Reviews</h2>' + reviewsHtml(m, host) + '</div>' +
        '<div class="ev-sec"><h2>Good to know</h2><div class="hl"><div>' + Art.icon3('wallet', 'orange', 40) + '<p><b>No refunds after registration</b><span>Payment is final once it is approved.</span></p></div><div>' + Art.icon3('flag', 'red', 40) + '<p><b>Something went wrong?</b><span>Delegates can file a complaint from their dashboard, or message the organisers from this page.</span></p></div></div></div></div>' +
        '<aside class="reg" id="reg" aria-label="Register">' + regCard(m) + '</aside></div></div>' +
        '<div class="mbar"><div><b>' + DS.money(m.fee) + '</b><span>per seat</span></div><button class="btn-solid" data-act="reg-go" data-v="' + m.id + '"' + (!Store.isOpen(m) ? ' disabled' : '') + '>' + (Store.isOpen(m) ? 'Register' : 'Closed') + '</button></div>';
    } });
  function rerenderReg() { var m = Store.munById(App.cur.args[0]), el = $('#reg'); if (m && el) el.innerHTML = regCard(m); }
  App.act('reg-mode', function (el) { UI.set('reg.mode', el.dataset.v); rerenderReg(); });
  App.act('reg-count', function (el) { var m0 = Store.munById(App.cur.args[0]); UI.set('reg.count', Math.max(m0.delMin, Math.min(m0.delMax, UI.get('reg.count', m0.delMin) + Number(el.dataset.v)))); rerenderReg(); });
  App.act('contact-mun', function (el) {
    var m = Store.munById(el.dataset.v), go = function () {
      var u = Store.me(); if (u.role !== 'delegate') { UI.toast('Messaging the organisers is for delegate accounts.', 'warn'); return; }
      UI.modal.open('<h2 class="m-title sm">Ask the organisers</h2><p class="m-text">Your question goes to the MUN team of ' + esc(m.name) + '. Their reply arrives in your Messages.</p><form data-form="contact-mun" data-id="' + m.id + '" novalidate>' + UI.field({ label: 'Your message', name: 'text', type: 'textarea', rows: 4 }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Send</button></div></form>', { size: 'sm' });
    };
    if (!Store.me()) { DS.Auth.open({ after: go }); return; } go();
  });
  App.form('contact-mun', function (d, f) {
    if ((d.text || '').length < 5) { UI.fieldErr(f, 'text', 'Write your question first.'); return; }
    Store.contactMun(Store.me(), f.dataset.id, d.text); UI.modal.close(); DS.Header.sync(); UI.toast('Sent to the MUN team');
  });
  App.act('share-mun', function () { UI.copy(location.href, 'Link copied'); });
  App.act('reg-go', function (el) {
    var m = Store.munById(el.dataset.v), me = Store.me();
    var mode = UI.get('reg.mode', m.modes[0]); if (m.modes.indexOf(mode) < 0) mode = m.modes[0];
    var go = function () {
      var u = Store.me();
      if (u.role !== 'delegate') { UI.toast('Registering is for delegate accounts. Log out to use a delegate account.', 'warn'); return; }
      if (!Store.isOpen(m)) { UI.toast('Registration has closed for this MUN.', 'warn'); return; }
      DS.Checkout.start(m.id, mode, UI.get('reg.count', m.delMin)); App.go('register/' + m.id);
    };
    if (!me) { DS.Auth.open({ after: go }); return; }
    go();
  });
  App.act('to-complaint', function () { var u = Store.me(); if (!u) { DS.Auth.open({ after: function () { App.act && App.go(App.homeFor(Store.me()) + '/complaints'); } }); return; } App.go(({ delegate: 'me', host: 'host', ambassador: 'amb', admin: 'admin' }[u.role]) + '/complaints'); });
  Home.skeletonHtml = skeletonHtml;
})();
