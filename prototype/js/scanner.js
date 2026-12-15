(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$, Sh = DS.Shared;
  var hist = [];

  function allowed(m, token) {
    var me = Store.me();
    if (me && (me.role === 'admin' || (me.role === 'host' && (m.hostId === me.id || (me.teamOf === m.id && me.perms && me.perms.attendance))))) return { who: me.id, name: me.name };
    var v = token && m.volunteers.filter(function (x) { return x.token === token; })[0];
    return v ? { who: 'vol:' + v.name, name: v.name + ' (volunteer)' } : null;
  }
  function demos(m) {
    var seats = Store.seatsOfMun(m.id), paid = Store.paidSeats(m.id), out = [];
    var fresh = paid.filter(function (s) { return !s.checkedInAt; })[0], done = paid.filter(function (s) { return s.checkedInAt; })[0];
    var unpaid = seats.filter(function (s) { return !Store.seatInfo(s).paid; })[0];
    var other = Store.db().seats.filter(function (s) { return s.munId !== m.id && Store.seatInfo(s).paid; })[0];
    if (fresh) out.push(['Valid pass', fresh.name, Store.passCode(fresh), 'ok']);
    if (done) out.push(['Already scanned', done.name, Store.passCode(done), 'warn']);
    if (unpaid) out.push(['Unpaid pass', unpaid.name, Store.passCode(unpaid), 'bad']);
    if (other) out.push(['Pass for another MUN', other.name, Store.passCode(other), 'bad']);
    out.push(['Fake code', 'Tampered', 'DS1-S9999-zzzzzz', 'bad']);
    return out;
  }
  function resultHtml(r) {
    if (!r) return '<div class="sc-res idle">' + Art.icon3('scan', 'slate', 52) + '<p>Point the camera at a QR pass, or tap a demo pass below.</p></div>';
    if (r.type === 'present') return '<div class="sc-res ok">' + Art.icon3('check', 'green', 52) + '<h3>Present</h3><p><b>' + esc(r.seat.name) + '</b><br><span class="code sm">' + esc(r.seat.committee) + '</span> ' + esc(r.seat.portfolio) + '<br>' + esc(r.seat.institution) + '</p></div>';
    if (r.type === 'already') return '<div class="sc-res warn">' + Art.icon3('clock', 'amber', 52) + '<h3>Already scanned</h3><p><b>' + esc(r.seat.name) + '</b> checked in ' + DS.fmtStamp(r.at) + '. Do not let a second person in with this pass.</p></div>';
    return '<div class="sc-res bad">' + Art.icon3('close', 'red', 52) + '<h3>Not valid</h3><p>' + esc(r.reason) + '</p>' + (r.seat ? '<p><b>' + esc(r.seat.name) + '</b></p>' : '') + '</div>';
  }
  function paint() {
    var m = Store.munById(App.cur.args[0]), root = $('#sc-root'); if (!root || !m) return;
    var a = Store.attendance(m.id), tok = App.cur.args[1], acc = allowed(m, tok), last = DS.draft.sc && DS.draft.sc.last;
    root.innerHTML = '<div class="sc-top"><div><h1>' + esc(m.name) + '</h1><small>Scanning as ' + esc(acc.name) + '</small></div><div class="sc-count"><b>' + a.present + '</b><span>of ' + a.registered + ' present</span></div></div>' + UI.bar(a.registered ? a.present / a.registered * 100 : 0) +
      '<div class="sc-grid"><section><div class="viewfinder" aria-label="Camera preview (simulated)"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><span class="beam"></span><small>Camera is simulated in this prototype</small></div>' + resultHtml(last) +
      '<form class="inline-form" data-form="sc-code"><input name="code" placeholder="Type or paste a pass code (DS1-…)" aria-label="Pass code"><button class="btn-dark sm" type="submit">Scan</button></form></section>' +
      '<section><h2 class="sc-h">Demo passes</h2><div class="demo-list">' + demos(m).map(function (d) { return '<button class="demo ' + d[3] + '" data-act="sc-demo" data-code="' + esc(d[2]) + '"><b>' + d[0] + '</b><small>' + esc(d[1]) + '</small></button>'; }).join('') + '</div>' +
      '<h2 class="sc-h">Lost phone? Look someone up</h2><div class="search-in">' + icon('search') + '<input data-inp="sc-q" placeholder="Search by name or email" aria-label="Search delegates" value="' + esc(UI.get('sc.q', '')) + '"></div><div id="sc-found">' + found(m, UI.get('sc.q', '')) + '</div>' +
      '<h2 class="sc-h">Recent scans</h2>' + (hist.length ? '<ul class="hist">' + hist.slice(0, 8).map(function (h) { return '<li class="' + h.type + '"><b>' + esc(h.name) + '</b><span>' + h.label + '</span></li>'; }).join('') + '</ul>' : '<p class="pc-p muted">Nothing scanned yet.</p>') + '</section></div>';
  }
  function found(m, q) {
    var list = Store.searchSeats(m.id, q); if (!q || q.length < 2) return '';
    if (!list.length) return '<p class="pc-p muted">No delegate found.</p>';
    return '<ul class="hist found">' + list.map(function (s) { var i = Store.seatInfo(s); return '<li><div><b>' + esc(s.name) + '</b><small>' + esc(s.committee) + ' · ' + esc(s.portfolio) + (i.paid ? '' : ' · unpaid') + '</small></div>' + (s.checkedInAt ? UI.st('seat', 'present') : i.paid ? '<button class="btn-line sm" data-act="sc-mark" data-id="' + s.id + '">Mark present</button>' : UI.st('pay', 'pending')) + '</li>'; }).join('') + '</ul>';
  }
  function doScan(code) {
    var m = Store.munById(App.cur.args[0]), acc = allowed(m, App.cur.args[1]); if (!acc) return;
    var r = Store.scan(m.id, code, acc.who); DS.draft.sc = DS.draft.sc || {}; DS.draft.sc.last = r;
    hist.unshift({ type: r.type === 'present' ? 'ok' : r.type === 'already' ? 'warn' : 'bad', name: r.seat ? r.seat.name : 'Unknown pass', label: r.type === 'present' ? 'Present' : r.type === 'already' ? 'Already scanned' : 'Not valid' });
    var vf = $('.viewfinder'); if (vf) { vf.classList.add('flash'); }
    paint();
  }
  App.route('scan', { chrome: 'portal', loading: 100, skeleton: function () { return '<div class="page narrow"><div class="sk sk-h"></div><div class="sk sk-panel"></div></div>'; },
    render: function (args) {
      var m = Store.munById(args[0]);
      if (!m || m.status !== 'accepted') return '<div class="gate"><span class="ei">' + Art.icon3('scan', 'blue', 64) + '</span><h1>Scanner not available</h1><p>Scanning opens once a MUN is accepted.</p><button class="btn-dark" data-nav="">Home</button></div>';
      if (!allowed(m, args[1])) return '<div class="gate"><span class="ei">' + Art.icon3('lock', 'blue', 64) + '</span><h1>This scanner is private</h1><p>Open it as the host of this MUN, or use the link the host gave you.</p><button class="btn-brand slim" data-act="open-login" data-role="host">Log in as host</button></div>';
      DS.draft.sc = { last: null, q: '' };
      return '<div class="page sc fade-in"><div id="sc-root"></div></div>';
    },
    mount: function () { paint(); } });
  App.act('sc-demo', function (el) { doScan(el.dataset.code); });
  App.form('sc-code', function (d, f) { if (!d.code) return UI.toast('Enter a code first', 'warn'); doScan(d.code); });
  App.inp('sc-q', function (el) { UI.set('sc.q', el.value); var m = Store.munById(App.cur.args[0]); $('#sc-found').innerHTML = found(m, el.value); });
  App.act('sc-mark', function (el) {
    var m = Store.munById(App.cur.args[0]), acc = allowed(m, App.cur.args[1]), s = Store.markPresent(el.dataset.id, acc.who);
    hist.unshift({ type: 'ok', name: s.name, label: 'Present (manual)' }); DS.draft.sc.last = { type: 'present', seat: s }; paint(); UI.toast('Marked present');
  });
})();
