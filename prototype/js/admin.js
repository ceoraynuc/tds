(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$, Sh = DS.Shared;
  var db = function () { return Store.db(); };
  function userName(id) { var u = Store.userById(id); return u ? esc(u.name) : '—'; }

  function items(u) {
    var d = db(), pend = d.muns.filter(function (m) { return m.status === 'pending'; }).length, cn = d.users.filter(function (x) { return x.cnic && x.cnic.status === 'submitted'; }).length, cp = d.complaints.filter(function (c) { return c.status !== 'closed'; }).length;
    var badge = { muns: pend, hosts: cn, complaints: cp, messages: Store.unreadCount(u) };
    return [{ id: '', label: 'Overview', icon: 'dashboard' }].concat(Store.adminTabs(u).map(function (t) { return { id: t.id, label: t.label, icon: t.icon, badge: badge[t.id] || '' }; }));
  }
  function tabPerm(id) { var t = Store.TABS.filter(function (x) { return x.id === id; })[0]; return t ? t.perm : null; }
  function noAccess() { return '<div class="gate inline"><span class="ei">' + Art.icon3('lock', 'blue', 64) + '</span><h1>You don’t have access to this section</h1><p>Ask a super user (Developer or Legal Firm Manager) to change your permissions.</p><button class="btn-dark" data-nav="admin">Back to overview</button></div>'; }
  function filterTabs(act, opts, cur) { return UI.tabs(opts.map(function (o) { return { id: o[0], label: o[1], n: o[2] }; }), cur, act); }

  function overview(u) {
    var d = db(), c = Store.collected(), pend = d.muns.filter(function (m) { return m.status === 'pending'; }), cn = d.users.filter(function (x) { return x.cnic && x.cnic.status === 'submitted'; }), cp = d.complaints.filter(function (x) { return x.status !== 'closed'; }), uc = Store.userCount(), owed = Store.totalOwed();
    var h = Sh.head('Admin dashboard', 'Signed in as ' + esc(u.name) + ' · ' + esc(u.label || 'Admin') + (u.super ? ' · 100% access' : ''), Store.can(u, 'muns') ? '<button class="btn-brand slim" data-act="adm-mun-add">' + icon('plus') + 'Add a MUN</button>' : '');
    var cards = [UI.kpi('Registered users', uc.all, uc.delegate + ' delegates · ' + uc.host + ' hosts · ' + uc.ambassador + ' ambassadors · ' + uc.admin + ' staff')];
    if (Store.can(u, 'muns')) { cards.push(UI.kpi('MUNs to review', pend.length, 'pending decision')); cards.push(UI.kpi('CNIC checks waiting', cn.length, 'hosts and ambassadors')); }
    if (Store.can(u, 'payments')) { cards.push(UI.kpi('Collected', DS.money(c), 'all approved payments')); cards.push(UI.kpi('Owed to hosts and ambassadors', DS.money(owed.all), 'still to be paid out')); }
    if (Store.can(u, 'complaints')) cards.push(UI.kpi('Open complaints', cp.length, 'queue and investigating'));
    h += '<form class="gsearch" data-form="adm-gs" role="search"><span>' + icon('search') + '</span><input name="q" id="gs-q" data-inp="adm-gs" placeholder="Search any MUN, host, delegate, payment reference or complaint (press / )" aria-label="Search everything" autocomplete="off"></form><div id="gs-res"></div>';
    h += '<div class="kpis">' + cards.join('') + '</div>';
    if (Store.can(u, 'muns')) h += Sh.card('Needs a decision', pend.length ? pend.map(function (m) { return '<a class="mlink" href="#admin/muns/' + m.id + '" data-nav="admin/muns/' + m.id + '">' + Sh.munRow(m, '<span class="st st-amber">Review</span>') + '</a>'; }).join('') : UI.empty('check', 'All caught up', 'No MUNs are waiting for review.'));
    if (Store.can(u, 'muns') && cn.length) h += Sh.card('CNIC checks waiting', cn.map(function (x) { return '<a class="crow" href="#admin/hosts/' + x.id + '" data-nav="admin/hosts/' + x.id + '"><div><b>' + esc(x.name) + '</b><small>' + UI.stLabel('role', x.role) + ' · ' + esc(x.city || '') + '</small></div>' + UI.st('cnic', 'submitted') + '</a>'; }).join(''));
    h += Sh.card('Recent activity', UI.table([{ h: 'When', c: function (a) { return DS.fmtStamp(a.at); } }, { h: 'Who', c: function (a) { return esc(a.actor); } }, { h: 'What', c: function (a) { return esc(a.text); } }], Store.auditLog().slice(0, 8)));
    return h;
  }

  function munRows(f, q) {
    var all = db().muns.slice().sort(function (a, b) { return (b.submittedAt || b.createdAt) < (a.submittedAt || a.createdAt) ? -1 : 1; });
    return all.filter(function (m) { var h = Store.userById(m.hostId); return (f === 'all' || m.status === f) && (!q || (m.name + ' ' + m.city + ' ' + (h ? h.name : '')).toLowerCase().indexOf(q) >= 0); });
  }
  function munsTable(rows) {
    return UI.table([{ h: 'MUN', c: function (m) { return '<b>' + esc(m.name) + '</b><small class="blk">' + esc(m.city) + ' · ' + DS.range(m.start, m.end) + '</small>'; } }, { h: 'Host', c: function (m) { var h = Store.userById(m.hostId); return esc(h.name) + '<small class="blk">' + UI.stLabel('cnic', h.cnic.status) + ' CNIC</small>'; } }, { h: 'Ambassador', c: function (m) { return m.ambId ? userName(m.ambId) : '<span class="muted">Direct</span>'; } }, { h: 'Platform %', cls: 'num', c: function (m) { return Store.rates(m).feePct + '%'; } }, { h: 'Status', c: function (m) { return UI.st('mun', m.status); } }, { h: '', c: function (m) { return '<button class="btn-dark sm" data-nav="admin/muns/' + m.id + '">' + (m.status === 'pending' ? 'Review' : 'Open') + '</button>'; } }], rows, { emptyTitle: 'Nothing in this list', emptyText: 'Try another filter or search.' });
  }
  function munsList(u) {
    var f = UI.get('adm.munf', 'pending'), all = db().muns, cnt = function (s) { return all.filter(function (m) { return s === 'all' || m.status === s; }).length; };
    return Sh.head('MUNs', 'Search any MUN, open it and see everything the host sees. Only accepted MUNs are visible to delegates.', '<button class="btn-brand slim" data-act="adm-mun-add">' + icon('plus') + 'Add a MUN</button>') + filterTabs('adm-munf', [['pending', 'Pending', cnt('pending')], ['awaiting_host', 'Awaiting host', cnt('awaiting_host')], ['accepted', 'Accepted', cnt('accepted')], ['revision', 'Revision', cnt('revision')], ['rejected', 'Rejected', cnt('rejected')], ['all', 'All', cnt('all')]], f) +
      '<div class="search-in">' + icon('search') + '<input data-inp="adm-mq" value="' + esc(UI.get('adm.mq', '')) + '" placeholder="Search by MUN, city or host" aria-label="Search MUNs"></div><div class="pcard flush scrollbox" id="adm-mt">' + munsTable(munRows(f, (UI.get('adm.mq', '') || '').toLowerCase())) + '</div>';
  }
  App.inp('adm-mq', function (el) { UI.set('adm.mq', el.value); $('#adm-mt').innerHTML = munsTable(munRows(UI.get('adm.munf', 'pending'), el.value.toLowerCase())); });
  App.act('adm-mun-add', function () {
    var hosts = Store.users('host').filter(function (h) { return !h.teamOf && !Store.hostBusy(h.id); }), cs = Object.keys(DS.COMMITTEES).map(function (k) { return '<label class="check sm"><input type="checkbox" name="c_' + k + '"><span><span class="code sm">' + k + '</span> ' + esc(DS.COMMITTEES[k].name) + '</span></label>'; }).join('');
    UI.modal.open('<h2 class="m-title sm">Add a MUN</h2><p class="m-text">Creates a live MUN for an existing host with its own platform percentage. Only hosts without a running MUN are listed.</p><form data-form="adm-mun-add" novalidate>' + UI.field({ label: 'Host', name: 'host', type: 'select', options: [['', 'Choose a host']].concat(hosts.map(function (h) { return [h.id, h.name + ' · ' + h.city]; })) }) + UI.field({ label: 'MUN name', name: 'name' }) + '<div class="row2">' + UI.field({ label: 'City', name: 'city', type: 'select', options: [['', 'Choose a city']].concat(DS.CITIES.map(function (c) { return [c[0], c[0]]; })) }) + UI.field({ label: 'Venue', name: 'venue' }) + '</div><div class="row3">' + UI.field({ label: 'Start', name: 'start', type: 'date' }) + UI.field({ label: 'End', name: 'end', type: 'date' }) + UI.field({ label: 'Fee per seat (Rs)', name: 'fee', type: 'number', value: 4000 }) + '</div>' + UI.field({ label: 'Platform percentage (%)', name: 'pct', type: 'number', value: db().settings.platformPct, attrs: 'step="0.5" min="0" max="50"', hint: 'For example 8% for a basic MUN, 6% for a bigger client. You can change it later.' }) + '<fieldset class="fs"><legend>Committees</legend><div class="perm-grid">' + cs + '</div><p class="ferr" data-err="coms" hidden></p></fieldset><div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Add MUN</button></div></form>', { size: 'md' });
  });
  App.form('adm-mun-add', function (d, f) {
    var bad = false, E = function (n, m) { UI.fieldErr(f, n, m); bad = true; };
    if (!d.host) E('host', 'Choose a host.'); if ((d.name || '').length < 5) E('name', 'Enter the MUN name.'); if (!d.city) E('city', 'Choose a city.'); if ((d.venue || '').length < 3) E('venue', 'Enter the venue.');
    if (!d.start || !d.end || d.end < d.start) E('start', 'Choose valid dates.'); if (!(Number(d.fee) >= 500)) E('fee', 'At least Rs 500.');
    var codes = Object.keys(DS.COMMITTEES).filter(function (k) { return d['c_' + k]; }); if (!codes.length) E('coms', 'Choose at least one committee.');
    if (bad) return;
    var r = Store.adminCreateMun({ hostId: d.host, name: d.name, city: d.city, venue: d.venue, start: d.start, end: d.end, fee: d.fee, feePct: d.pct, committees: codes.map(function (k) { return Sh.genCommittee(k, DS.COMMITTEES[k].seats, d.name); }) }, Store.me().id);
    if (!r.ok) return UI.toast(r.error, 'warn'); UI.modal.close(); UI.toast('MUN added and live'); App.go('admin/muns/' + r.mun.id);
  });
  App.act('adm-munf', function (el) { UI.set('adm.munf', el.dataset.v); App.refresh(); });
  function munReview(u, id) {
    var m = Store.munById(id); if (!m) return Sh.notFound('MUN');
    var host = Store.userById(m.hostId), amb = m.ambId ? Store.userById(m.ambId) : null, st = Store.munSeats(m);
    var h = Sh.head(esc(m.name), esc(m.city) + ' · ' + DS.range(m.start, m.end), UI.st('mun', m.status) + '<button class="btn-line sm" data-nav="admin/muns">All MUNs</button>');
    if (m.reason && m.status !== 'accepted') h += UI.banner('warn', 'Last decision note', esc(m.reason));
    var block = [];
    if (host.cnic.status !== 'verified') block.push('Host CNIC is “' + UI.stLabel('cnic', host.cnic.status).toLowerCase() + '”.');
    if (amb && amb.cnic.status !== 'verified') block.push('Ambassador CNIC is “' + UI.stLabel('cnic', amb.cnic.status).toLowerCase() + '”.');
    if (m.status === 'pending' && block.length) h += UI.banner('warn', 'Cannot accept yet', block.join(' ') + ' Verify the CNIC first.', '<button class="btn-dark sm" data-nav="admin/hosts/' + (host.cnic.status !== 'verified' ? host.id : amb.id) + '">Open CNIC check</button>');
    h += '<div class="two-col"><div>' + Sh.card('Details', '<dl class="dl"><dt>Venue</dt><dd>' + esc(m.venue) + ', ' + esc(m.city) + '</dd><dt>Fee</dt><dd>' + DS.money(m.fee) + ' per seat</dd><dt>Seats</dt><dd>' + st.total + ' (' + st.taken + ' taken)</dd><dt>Types</dt><dd>' + m.modes.join(' and ') + '</dd><dt>Committees</dt><dd>' + m.committees.map(function (c) { return esc(c.code) + ' (' + c.portfolios.length + ')'; }).join(', ') + '</dd><dt>About</dt><dd>' + esc(m.about) + '</dd></dl>', { right: '<button class="lnk" data-act="adm-edit-mun" data-id="' + m.id + '">Edit name, venue, fee</button>' }) +
      Sh.card('Committees', UI.table([{ h: 'Code', c: function (c) { return '<span class="code sm">' + c.code + '</span>'; } }, { h: 'Committee', c: function (c) { return esc(c.name); } }, { h: 'Seats', cls: 'num', c: function (c) { return c.portfolios.length; } }], m.committees)) + '</div><div>' +
      Sh.card('People', '<div class="person"><b>' + esc(host.name) + '</b><small>Host · ' + esc(host.email) + ' · ' + esc(host.phone) + '</small>' + UI.st('cnic', host.cnic.status) + '<button class="lnk" data-nav="admin/hosts/' + host.id + '">CNIC</button></div>' + (amb ? '<div class="person"><b>' + esc(amb.name) + '</b><small>TDS ambassador · deal ' + (amb.dealPct != null ? amb.dealPct : db().settings.ambPct) + '%</small>' + UI.st('cnic', amb.cnic.status) + '<button class="lnk" data-nav="admin/hosts/' + amb.id + '">CNIC</button></div>' : '<p class="pc-p muted">No ambassador. Direct host.</p>')) +
      Sh.card('Percentage', '<p class="pc-p">Platform <b>' + Store.rates(m).feePct + '%</b>' + (m.ambId ? ' · ambassador <b>' + Store.rates(m).ambPct + '%</b> (taken from the platform’s part)' : '') + '. The host never sees this.</p>', { right: '<button class="lnk" data-act="adm-pct" data-id="' + m.id + '">Change</button>' }) +
      (m.status === 'pending' ? Sh.card('Decision', '<p class="pc-p">Rejections and revisions are sent to the host as a platform message with your reason.</p><div class="stack-btns"><button class="btn-brand slim" data-act="adm-accept" data-id="' + m.id + '">Accept MUN</button><button class="btn-dark" data-act="adm-reason" data-kind="revision" data-id="' + m.id + '">Request a revision</button><button class="btn-danger" data-act="adm-reason" data-kind="reject" data-id="' + m.id + '">Reject</button></div>') : '') + '</div></div>';
    if (m.status === 'accepted') h += liveInspector(m);
    return h;
  }
  function liveInspector(m) {
    var o = Store.owed(m), att = Store.attendance(m.id), seats = Store.seatsOfMun(m.id), team = Store.teamOf(m), host = Store.userById(m.hostId), me = Store.me();
    var acts = Store.auditLog().filter(function (a) { return a.text.indexOf('“' + m.name + '”') >= 0; }).slice(0, 10), threads = Store.teamThreads(m.id);
    var h = Sh.head('Inside this MUN', 'A live view of what the host sees and does.', '<button class="btn-brand slim" data-act="adm-viewas" data-id="' + host.id + '">' + icon('eye') + 'Open as the host</button>');
    h += '<div class="kpis">' + UI.kpi('Delegates', seats.length, '') + UI.kpi('Collected', DS.money(o.collected), '') + UI.kpi('Owed to host', DS.money(o.host.balance), 'paid ' + DS.money(o.host.paid)) + UI.kpi('Present', att.present + ' / ' + att.registered, 'QR check-ins') + '</div>';
    h += Sh.card('Committees', UI.table([{ h: 'Committee', c: function (c) { return '<span class="code sm">' + esc(c.code) + '</span> ' + esc(c.name); } }, { h: 'Registered', cls: 'num', c: function (c) { return c.taken + ' / ' + c.total; } }], Store.committeeStats(m)));
    h += Sh.card('Team', team.length ? team.map(function (t) { return '<div class="crow"><div><b>' + esc(t.name) + '</b><small>' + Store.HOST_PERMS.filter(function (p) { return t.perms && t.perms[p[0]]; }).map(function (p) { return p[1]; }).join(', ') + '</small></div></div>'; }).join('') : '<p class="pc-p muted">No team members.</p>');
    h += Sh.card('Delegates <span class="st st-gray">' + seats.length + '</span>', '<div class="scrollbox">' + UI.table([{ h: 'Delegate', c: function (s2) { return '<b>' + esc(s2.name) + '</b>' + (me.super ? '<small class="blk">' + esc(s2.email || '') + ' · ' + esc(s2.phone || '') + '</small>' : ''); } }, { h: 'Allotment', c: function (s2) { return '<span class="code sm">' + esc(s2.committee) + '</span> ' + esc(s2.portfolio); } }, { h: 'Status', c: function (s2) { return s2.checkedInAt ? UI.st('seat', 'present') : UI.st('seat', 'registered'); } }], seats.slice(0, 300)) + '</div>');
    h += Sh.card('MUN team inbox <span class="st st-gray">' + threads.length + '</span>', threads.length ? threads.slice(0, 8).map(function (t) { var l = t.msgs[t.msgs.length - 1]; return '<div class="crow"><div><b>' + esc(t.subject) + '</b><small>' + esc(l.text.slice(0, 110)) + '</small></div><small>' + DS.ago(l.at) + '</small></div>'; }).join('') : '<p class="pc-p muted">No conversations yet.</p>');
    h += Sh.card('Recent activity', UI.table([{ h: 'When', c: function (a) { return DS.fmtStamp(a.at); } }, { h: 'Who', c: function (a) { return esc(a.actor); } }, { h: 'What', c: function (a) { return esc(a.text); } }], acts, { emptyTitle: 'Nothing logged yet' }));
    return h;
  }
  App.act('adm-viewas', function (el) { var a = Store.me(); Store.viewAs(a.id, el.dataset.id); DS.Header.sync(); App.go('host'); UI.toast('You are viewing this host’s dashboard. Use “Back to admin” at the top to return.'); });
  App.act('adm-pct', function (el) {
    var m = Store.munById(el.dataset.id), r = Store.rates(m);
    UI.modal.open('<h2 class="m-title sm">Percentage for ' + esc(m.name) + '</h2><p class="m-text">Applies to what this MUN collects from now on and to money not yet paid out.</p><form data-form="adm-pct" data-id="' + m.id + '" novalidate><div class="row2">' + UI.field({ label: 'Platform %', name: 'fee', type: 'number', value: r.feePct, attrs: 'step="0.5" min="0" max="50"' }) + (m.ambId ? UI.field({ label: 'Ambassador %', name: 'amb', type: 'number', value: r.ambPct, attrs: 'step="0.5" min="0"' }) : '') + '</div><div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-dark" type="submit">Save</button></div></form>', { size: 'sm' });
  });
  App.form('adm-pct', function (d, f) { var r = Store.setMunPct(f.dataset.id, d.fee, d.amb, Store.me().id); if (!r.ok) return UI.fieldErr(f, 'fee', r.error); UI.modal.close(); UI.toast('Percentage saved'); App.refresh(); });
  App.act('adm-accept', function (el) {
    var u = Store.me(), r = Store.decideMun(el.dataset.id, 'accept', '', u.id);
    if (!r.ok) { UI.toast(r.error, 'warn'); return; }
    UI.toast('MUN accepted. It is now public.'); DS.Header.sync(); App.go('admin/muns');
  });
  App.act('adm-reason', function (el) {
    var rev = el.dataset.kind === 'revision';
    UI.modal.open('<h2 class="m-title sm">' + (rev ? 'Request a revision' : 'Reject this MUN') + '</h2><p class="m-text">Write the reason. It is sent to the host as a message in their inbox.</p><form data-form="adm-reason" data-id="' + el.dataset.id + '" data-kind="' + el.dataset.kind + '" novalidate>' + UI.field({ label: 'Reason', name: 'reason', type: 'textarea', rows: 4 }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="' + (rev ? 'btn-dark' : 'btn-danger') + '" type="submit">' + (rev ? 'Send revision request' : 'Reject MUN') + '</button></div></form>', { size: 'sm' });
  });
  App.form('adm-reason', function (d, f) {
    var r = Store.decideMun(f.dataset.id, f.dataset.kind, d.reason, Store.me().id);
    if (!r.ok) { UI.fieldErr(f, 'reason', r.error); return; }
    UI.modal.close(); UI.toast('Sent to the host'); DS.Header.sync(); App.go('admin/muns');
  });
  App.act('adm-edit-mun', function (el) {
    var m = Store.munById(el.dataset.id);
    UI.modal.open('<h2 class="m-title sm">Edit MUN details</h2><form data-form="adm-edit-mun" data-id="' + m.id + '" novalidate>' + UI.field({ label: 'Name', name: 'name', value: m.name }) + UI.field({ label: 'Venue', name: 'venue', value: m.venue }) + UI.field({ label: 'Fee per seat (Rs)', name: 'fee', type: 'number', value: m.fee }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-dark" type="submit">Save</button></div></form>', { size: 'sm' });
  });
  App.form('adm-edit-mun', function (d, f) {
    if ((d.name || '').length < 5) return UI.fieldErr(f, 'name', 'Enter a name.');
    if (!(Number(d.fee) >= 500)) return UI.fieldErr(f, 'fee', 'Fee must be at least Rs 500.');
    Store.adminEditMun(f.dataset.id, d, Store.me().id); UI.modal.close(); UI.toast('Saved. The change is in the audit log.'); App.refresh();
  });

  function hostsList(u) {
    var f = UI.get('adm.cnf', 'submitted'), list = db().users.filter(function (x) { return (x.role === 'host' || x.role === 'ambassador') && !x.teamOf; });
    var cnt = function (s) { return list.filter(function (x) { return s === 'all' || x.cnic.status === s; }).length; };
    var rows = list.filter(function (x) { return f === 'all' || x.cnic.status === f; });
    return Sh.head('Hosts and CNIC checks', 'A MUN cannot be accepted until its host (and ambassador) CNIC is verified.') + filterTabs('adm-cnf', [['submitted', 'Waiting', cnt('submitted')], ['verified', 'Verified', cnt('verified')], ['rejected', 'Rejected', cnt('rejected')], ['none', 'Not submitted', cnt('none')], ['all', 'All', cnt('all')]], f) +
      '<div class="pcard flush scrollbox">' + UI.table([{ h: 'Person', c: function (x) { return '<b>' + esc(x.name) + '</b><small class="blk">' + esc(x.email) + '</small>'; } }, { h: 'Phone', c: function (x) { return x.phone ? '<a class="tel" href="tel:' + esc(x.phone.replace(/[^0-9+]/g, '')) + '">' + icon('phone') + esc(x.phone) + '</a>' : '—'; } }, { h: 'Role', c: function (x) { return UI.st('role', x.role); } }, { h: 'City', c: function (x) { return esc(x.city || '—'); } }, { h: 'MUNs', cls: 'num', c: function (x) { return (x.role === 'host' ? Store.hostMuns(x.id) : Store.ambMuns(x.id)).length; } }, { h: 'CNIC', c: function (x) { return UI.st('cnic', x.cnic.status); } }, { h: '', c: function (x) { return '<button class="btn-dark sm" data-nav="admin/hosts/' + x.id + '">' + (x.cnic.status === 'submitted' ? 'Check' : 'Open') + '</button>'; } }], rows, { emptyTitle: 'Nothing here', emptyText: 'Try another filter.' }) + '</div>';
  }
  App.act('adm-cnf', function (el) { UI.set('adm.cnf', el.dataset.v); App.refresh(); });
  function cnicDetail(u, id) {
    var x = Store.userById(id); if (!x || (x.role !== 'host' && x.role !== 'ambassador')) return Sh.notFound('Person');
    var shown = UI.get('adm.reveal.' + x.id, false), muns = x.role === 'host' ? Store.hostMuns(x.id) : Store.ambMuns(x.id);
    var h = Sh.head(esc(x.name), UI.stLabel('role', x.role) + ' · ' + esc(x.email) + ' · ' + (x.phone ? '<a class="tel" href="tel:' + esc(x.phone.replace(/[^0-9+]/g, '')) + '">' + icon('phone') + esc(x.phone) + '</a>' : 'no phone'), UI.st('cnic', x.cnic.status) + '<button class="btn-line sm" data-nav="admin/hosts">All people</button>');
    h += '<div class="two-col"><div>' + Sh.card('CNIC', (x.cnic.status === 'none' ? UI.empty('idcard', 'No CNIC yet', 'This person has not submitted a CNIC.') : '<div class="id-prev">' + Sh.idPhoto(x) + '</div><dl class="dl"><dt>Number</dt><dd><code>' + (shown ? esc(x.cnic.number) : DS.maskCnic(x.cnic.number)) + '</code> <button class="lnk" data-act="adm-reveal" data-id="' + x.id + '">' + (shown ? 'Hide' : 'Reveal full number') + '</button></dd><dt>File</dt><dd>' + esc(x.cnic.photo || '—') + '</dd>' + (x.cnic.reason ? '<dt>Last note</dt><dd>' + esc(x.cnic.reason) + '</dd>' : '') + '</dl><p class="pc-p muted">Revealing the full number is written to the audit log.</p>') +
      (x.cnic.status === 'submitted' ? '<div class="stack-btns row"><button class="btn-brand slim" data-act="adm-cnic-ok" data-id="' + x.id + '">' + icon('check') + 'Verify CNIC</button><button class="btn-danger" data-act="adm-cnic-no" data-id="' + x.id + '">Reject</button></div>' : '')) + '</div><div>' +
      Sh.card('Payout account', x.payout ? '<p class="pc-p">' + esc(x.payout.bank) + ' · ' + esc(x.payout.title) + '<br><code>' + esc(x.payout.account.replace(/.(?=.{4})/g, '•')) + '</code></p>' : '<p class="pc-p muted">Not added yet.</p>') +
      Sh.card('MUNs', muns.length ? muns.map(function (m) { return '<a class="mlink" href="#admin/muns/' + m.id + '" data-nav="admin/muns/' + m.id + '">' + Sh.munRow(m, UI.st('mun', m.status)) + '</a>'; }).join('') : '<p class="pc-p muted">None yet.</p>') + '</div></div>';
    return h;
  }
  App.act('adm-reveal', function (el) { var k = 'adm.reveal.' + el.dataset.id, v = !UI.get(k, false); UI.set(k, v); if (v) Store.logCnicView(el.dataset.id, Store.me().id); App.refresh(); });
  App.act('adm-cnic-ok', function (el) { Store.reviewCnic(el.dataset.id, true, '', Store.me().id); UI.toast('CNIC verified. The person was notified.'); DS.Header.sync(); App.refresh(); });
  App.act('adm-cnic-no', function (el) {
    UI.modal.open('<h2 class="m-title sm">Reject this CNIC</h2><p class="m-text">The reason is sent to the person as a platform message so they can resubmit.</p><form data-form="adm-cnic-no" data-id="' + el.dataset.id + '" novalidate>' + UI.field({ label: 'Reason', name: 'reason', type: 'textarea', rows: 3, ph: 'e.g. The photo is blurry' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-danger" type="submit">Reject CNIC</button></div></form>', { size: 'sm' });
  });
  App.form('adm-cnic-no', function (d, f) { if ((d.reason || '').length < 5) return UI.fieldErr(f, 'reason', 'Write the reason.'); Store.reviewCnic(f.dataset.id, false, d.reason, Store.me().id); UI.modal.close(); UI.toast('Rejection sent'); App.refresh(); });

  function delegates(u, id) {
    if (id) {
      var x = Store.userById(id); if (!x) return Sh.notFound('Delegate');
      var seats = Store.seatsOfUser(x), pays = Store.paymentsOfUser(x);
      return Sh.head(esc(x.name), u.super ? esc(x.email) + ' · ' + esc(x.phone) + ' · ' + esc(x.institution || '') : 'Contact details are for super admins only', '<button class="btn-line sm" data-nav="admin/delegates">All delegates</button>') + (u.super ? Sh.card('Account', '<dl class="dl"><dt>Email</dt><dd>' + esc(x.email) + '</dd><dt>Password</dt><dd><code>' + esc(x.password || '') + '</code></dd><dt>Phone</dt><dd>' + esc(x.phone) + '</dd><dt>City</dt><dd>' + esc(x.city || '—') + '</dd><dt>Institution</dt><dd>' + esc(x.institution || '—') + '</dd><dt>Joined</dt><dd>' + DS.fmtStamp(x.createdAt) + '</dd></dl>') : '') + Sh.card('Seats', UI.table([{ h: 'MUN', c: function (s2) { return esc(Store.munById(s2.munId).name); } }, { h: 'Seat', c: function (s2) { return '<span class="code sm">' + esc(s2.committee) + '</span> ' + esc(s2.portfolio); } }, { h: 'Attendance', c: function (s2) { return s2.checkedInAt ? UI.st('seat', 'present') : UI.st('seat', 'registered'); } }], seats, { emptyTitle: 'No seats' })) +
        Sh.card('Payments', UI.table([{ h: 'Date', c: function (p) { return DS.fmtStamp(p.at); } }, { h: 'MUN', c: function (p) { return esc(Store.munById(p.munId).name); } }, { h: 'Amount', cls: 'num', c: function (p) { return DS.money(p.amount); } }, { h: 'Status', c: function (p) { return UI.st('pay', p.status); } }], pays, { emptyTitle: 'No payments' }));
    }
    var uc = Store.userCount();
    return Sh.head('Delegates', u.super ? 'Every delegate account with full details. Visible to super admins only.' : 'People with a delegate account. Contact details are for super admins only.', u.super ? '<button class="btn-line sm" data-act="adm-del-csv">' + icon('download') + 'CSV</button>' : '') + '<div class="kpis">' + UI.kpi('Delegates', uc.delegate, 'registered accounts') + UI.kpi('All users', uc.all, 'every role') + '</div><div class="search-in">' + icon('search') + '<input data-inp="adm-dq" value="' + esc(UI.get('adm.dq', '')) + '" placeholder="Search name, email, phone or institution" aria-label="Search delegates"></div><div id="adm-dt" class="pcard flush scrollbox">' + delTable(delList()) + '</div>';
  }
  function delList() { var q = (UI.get('adm.dq', '') || '').toLowerCase(); return Store.users('delegate').filter(function (x) { return !q || (x.name + ' ' + x.email + ' ' + x.phone + ' ' + (x.institution || '')).toLowerCase().indexOf(q) >= 0; }); }
  function delTable(list) {
    var sup = Store.me().super, cols = [{ h: 'Delegate', c: function (x) { return '<b>' + esc(x.name) + '</b>'; } }];
    if (sup) cols.push({ h: 'Email', c: function (x) { return esc(x.email); } }, { h: 'Password', c: function (x) { return '<code>' + esc(x.password || '') + '</code>'; } }, { h: 'Phone', c: function (x) { return esc(x.phone || '—'); } });
    cols.push({ h: 'Institution', c: function (x) { return esc(x.institution || '—'); } }, { h: 'Seats', cls: 'num', c: function (x) { return Store.seatsOfUser(x).length; } }, { h: 'Paid', cls: 'num', c: function (x) { return DS.money(Store.paymentsOfUser(x).filter(function (p) { return p.status === 'paid'; }).reduce(function (a, p) { return a + p.amount; }, 0)); } }, { h: '', c: function (x) { return '<button class="btn-line sm" data-nav="admin/delegates/' + x.id + '">Open</button>'; } });
    return UI.table(cols, list.slice(0, 300), { emptyTitle: 'No delegates found' });
  }
  App.inp('adm-dq', function (el) { UI.set('adm.dq', el.value); $('#adm-dt').innerHTML = delTable(delList()); });
  App.act('adm-del-csv', function () { var rows = [['Name', 'Email', 'Password', 'Phone', 'Institution', 'City']]; Store.users('delegate').forEach(function (x) { rows.push([x.name, x.email, x.password, x.phone, x.institution, x.city]); }); UI.download('delegates.csv', UI.csv(rows)); UI.toast('Exported'); });

  function ambassadors() {
    var list = Store.users('ambassador');
    return Sh.head('TDS ambassadors', 'Invite ambassadors and set their starting percentage for new MUNs. Default is ' + db().settings.ambPct + '%.', '<button class="btn-brand slim" data-act="adm-amb-invite">' + icon('userplus') + 'Invite ambassador</button>') +
      '<div class="pcard flush">' + UI.table([{ h: 'Ambassador', c: function (x) { return '<b>' + esc(x.name) + '</b><small class="blk">' + esc(x.email) + '</small>'; } }, { h: 'Status', c: function (x) { return UI.st('amb', x.status); } }, { h: 'MUNs', cls: 'num', c: function (x) { return Store.ambMuns(x.id).length; } }, { h: 'Deal', cls: 'num', c: function (x) { return (x.dealPct != null ? x.dealPct + '%' : db().settings.ambPct + '% (default)'); } }, { h: '', c: function (x) { return '<div class="mr-btns">' + (x.status === 'invited' ? '<button class="btn-line sm" data-act="adm-amb-link" data-id="' + x.id + '">Invite link</button>' : '<button class="btn-line sm" data-nav="admin/hosts/' + x.id + '">CNIC</button>') + '<button class="btn-line sm" data-act="adm-deal" data-id="' + x.id + '">Set deal</button></div>'; } }], list) + '</div>';
  }
  App.act('adm-amb-invite', function () {
    UI.modal.open('<h2 class="m-title sm">Invite a TDS ambassador</h2><form data-form="adm-amb-invite" novalidate>' + UI.field({ label: 'Full name', name: 'name' }) + UI.field({ label: 'Email', name: 'email', type: 'email' }) + UI.field({ label: 'Mobile (optional)', name: 'phone' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-dark" type="submit">Create invite</button></div></form>', { size: 'sm' });
  });
  App.form('adm-amb-invite', function (d, f) {
    var bad = false; if ((d.name || '').length < 2) { UI.fieldErr(f, 'name', 'Enter a name.'); bad = true; } if (!DS.emailOk(d.email)) { UI.fieldErr(f, 'email', 'Enter a valid email.'); bad = true; } else if (Store.findByLogin(d.email)) { UI.fieldErr(f, 'email', 'That email already has an account.'); bad = true; } if (bad) return;
    var u = Store.inviteAmbassador(d, Store.me().id); linkModal(u); App.refresh();
  });
  function linkModal(u) { var link = location.href.split('#')[0] + '#join/' + u.inviteCode; UI.modal.open('<h2 class="m-title sm">Invite link for ' + esc(u.name) + '</h2><p class="m-text">Send this link to the ambassador. They sign up, add their CNIC and bank details, then you verify the CNIC.</p><div class="linkbox"><code>' + esc(link) + '</code></div><div class="m-actions"><button class="btn-line" data-act="copy" data-v="' + esc(link) + '" data-m="Invite link copied">' + icon('copy') + 'Copy</button><button class="btn-dark" data-act="mclose">Done</button></div>', { size: 'sm' }); }
  App.act('adm-amb-link', function (el) { linkModal(Store.userById(el.dataset.id)); });
  App.act('adm-deal', function (el) {
    var x = Store.userById(el.dataset.id);
    UI.modal.open('<h2 class="m-title sm">Deal for ' + esc(x.name) + '</h2><p class="m-text">The percentage given to this ambassador’s new MUNs when they are registered. Leave empty to use the default (' + db().settings.ambPct + '%). Each MUN keeps its own percentage afterwards.</p><form data-form="adm-deal" data-id="' + x.id + '" novalidate>' + UI.field({ label: 'Ambassador %', name: 'pct', type: 'number', value: x.dealPct == null ? '' : x.dealPct, attrs: 'step="0.5" min="0" max="50"' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-dark" type="submit">Save</button></div></form>', { size: 'sm' });
  });
  App.form('adm-deal', function (d, f) {
    var v = d.pct === '' ? '' : Number(d.pct); if (v !== '' && !(v >= 0 && v <= db().settings.platformPct)) return UI.fieldErr(f, 'pct', 'It cannot be higher than the default platform % (' + db().settings.platformPct + '%).');
    Store.setDeal(f.dataset.id, v, Store.me().id); UI.modal.close(); UI.toast('Deal saved'); App.refresh();
  });

  function curMonth() { return UI.get('adm.pm', DS.iso(DS.today).slice(0, 7)); }
  function shiftMonth(k, n) { var y = +k.slice(0, 4), m = +k.slice(5, 7) - 1 + n; var d = new Date(y, m, 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function monthLabel(k) { return new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); }
  function payRows() { var mo = curMonth(), f = UI.get('adm.pf', 'all'), q = (UI.get('adm.pq', '') || '').toLowerCase(); return db().payments.filter(function (p) { return p.at.slice(0, 7) === mo && (f === 'all' || p.status === f) && (!q || (p.payerName + ' ' + Store.munById(p.munId).name + ' ' + p.ref).toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }); }
  function payTable() { return UI.table([{ h: 'Date', c: function (p) { return DS.fmtStamp(p.at); } }, { h: 'Payer', c: function (p) { return esc(p.payerName); } }, { h: 'MUN', c: function (p) { return esc(Store.munById(p.munId).name); } }, { h: 'Seats', cls: 'num', c: function (p) { return p.seats; } }, { h: 'Amount', cls: 'num', c: function (p) { return DS.money(p.amount); } }, { h: 'Method', c: function (p) { return Sh.methodName(p.method); } }, { h: 'Ref', c: function (p) { return '<code>' + esc(p.ref) + '</code>'; } }, { h: 'Status', c: function (p) { return UI.st('pay', p.status); } }], payRows(), { emptyTitle: 'No payments this month', emptyText: 'Use the arrows to look at another month.' }); }
  function paymentsIn() {
    var mo = curMonth(), all = db().payments.filter(function (p) { return p.at.slice(0, 7) === mo; }), paid = all.filter(function (p) { return p.status === 'paid'; }), tot = paid.reduce(function (a, p) { return a + p.amount; }, 0), f = UI.get('adm.pf', 'all');
    var cnt = function (s) { return all.filter(function (p) { return s === 'all' || p.status === s; }).length; }, now = DS.iso(DS.today).slice(0, 7);
    return Sh.head('Payments in', 'Every payment from the Bank Alfalah gateway, month by month. No refunds are issued.', '<button class="btn-line sm" data-act="adm-pay-csv">' + icon('download') + 'CSV (this month)</button>') +
      '<div class="monthbar"><button class="btn-line sm" data-act="adm-pm" data-v="-1" aria-label="Previous month">' + icon('left') + '</button><b>' + monthLabel(mo) + '</b><button class="btn-line sm" data-act="adm-pm" data-v="1" aria-label="Next month"' + (mo >= now ? ' disabled' : '') + '>' + icon('right') + '</button>' + (mo !== now ? '<button class="lnk" data-act="adm-pm" data-v="0">This month</button>' : '') + '</div>' +
      '<div class="kpis">' + UI.kpi('Collected', DS.money(tot), paid.length + ' approved payments') + UI.kpi('Pending', cnt('pending'), 'awaiting the gateway') + UI.kpi('Declined', cnt('declined'), 'no money taken') + '</div>' +
      filterTabs('adm-pf', [['all', 'All', cnt('all')], ['paid', 'Paid', cnt('paid')], ['pending', 'Pending', cnt('pending')], ['declined', 'Declined', cnt('declined')]], f) + '<div class="search-in">' + icon('search') + '<input data-inp="adm-pq" value="' + esc(UI.get('adm.pq', '')) + '" placeholder="Search payer, MUN or reference" aria-label="Search payments"></div><div class="pcard flush scrollbox" id="adm-pt">' + payTable() + '</div>';
  }
  App.act('adm-pf', function (el) { UI.set('adm.pf', el.dataset.v); App.refresh(); });
  App.act('adm-pm', function (el) { var n = +el.dataset.v; UI.set('adm.pm', n === 0 ? DS.iso(DS.today).slice(0, 7) : shiftMonth(curMonth(), n)); App.refresh(); });
  App.inp('adm-pq', function (el) { UI.set('adm.pq', el.value); $('#adm-pt').innerHTML = payTable(); });
  App.act('adm-pay-csv', function () { var rows = [['Date', 'Payer', 'MUN', 'Seats', 'Amount', 'Method', 'Ref', 'Status']]; payRows().forEach(function (p) { rows.push([p.at, p.payerName, Store.munById(p.munId).name, p.seats, p.amount, p.method, p.ref, p.status]); }); UI.download('payments-' + curMonth() + '.csv', UI.csv(rows)); UI.toast('Exported'); });

  function owedRows() {
    var q = (UI.get('adm.oq', '') || '').toLowerCase();
    return db().muns.filter(function (m) { return m.status === 'accepted' && (!q || (m.name + ' ' + Store.userById(m.hostId).name).toLowerCase().indexOf(q) >= 0); }).map(function (m) { return { m: m, o: Store.owed(m) }; }).filter(function (r) { return r.o.collected > 0; }).sort(function (a, b) { return (b.o.host.balance + b.o.amb.balance) - (a.o.host.balance + a.o.amb.balance); });
  }
  function owedTable() {
    return UI.table([{ h: 'MUN', c: function (r) { return '<b>' + esc(r.m.name) + '</b><small class="blk">Host ' + esc(Store.userById(r.m.hostId).name) + '</small>'; } }, { h: 'Collected', cls: 'num', c: function (r) { return DS.money(r.o.collected); } }, { h: 'Platform %', cls: 'num', c: function (r) { return r.o.feePct + '%'; } }, { h: 'Host owed', cls: 'num', c: function (r) { return '<b>' + DS.money(r.o.host.balance) + '</b><small class="blk">of ' + DS.money(r.o.host.owed) + '</small>'; } }, { h: 'Ambassador owed', cls: 'num', c: function (r) { return r.m.ambId ? '<b>' + DS.money(r.o.amb.balance) + '</b><small class="blk">of ' + DS.money(r.o.amb.owed) + '</small>' : '—'; } }, { h: '', c: function (r) { return '<div class="mr-btns"><button class="btn-dark sm" data-act="adm-payout" data-id="' + r.m.id + '" data-k="host"' + (r.o.host.balance > db().settings.payoutFee ? '' : ' disabled') + '>Pay host</button>' + (r.m.ambId ? '<button class="btn-line sm" data-act="adm-payout" data-id="' + r.m.id + '" data-k="ambassador"' + (r.o.amb.balance > db().settings.payoutFee ? '' : ' disabled') + '>Pay ambassador</button>' : '') + '<button class="btn-line sm" data-act="adm-pct" data-id="' + r.m.id + '">%</button></div>'; } }], owedRows(), { emptyTitle: 'Nothing owed', emptyText: 'MUNs that have collected money appear here.' });
  }
  function histRows() { var q = (UI.get('adm.hq', '') || '').toLowerCase(); return db().payouts.filter(function (y) { return !q || (Store.userById(y.recipientId).name + ' ' + Store.munById(y.munId).name).toLowerCase().indexOf(q) >= 0; }); }
  function histTable() { return UI.table([{ h: 'Date', c: function (y) { return DS.fmtStamp(y.at); } }, { h: 'Paid to', c: function (y) { var r = Store.userById(y.recipientId); return '<b>' + esc(r.name) + '</b><small class="blk">' + UI.stLabel('role', r.role) + '</small>'; } }, { h: 'MUN', c: function (y) { return esc(Store.munById(y.munId).name); } }, { h: 'Amount', cls: 'num', c: function (y) { return DS.money(y.gross); } }, { h: 'Fee', cls: 'num', c: function (y) { return DS.money(y.fee); } }, { h: 'Sent', cls: 'num', c: function (y) { return '<b>' + DS.money(y.net) + '</b>'; } }, { h: 'By', c: function (y) { return { cash: 'Cash', cheque: 'Cheque', bank: 'Bank transfer' }[y.method]; } }], histRows().slice(0, 300), { emptyTitle: 'No payouts yet' }); }
  function payouts(u) {
    var d = db(), owed = Store.totalOwed(), paid = d.payouts.reduce(function (a, y) { return a + y.gross; }, 0), fees = d.payouts.reduce(function (a, y) { return a + y.fee; }, 0);
    return Sh.head('Payouts', 'Release money to hosts and ambassadors any time, in any amount. Rs ' + d.settings.payoutFee + ' is deducted from each payout.', '<button class="btn-line sm" data-act="adm-out-csv">' + icon('download') + 'CSV</button>') +
      '<div class="kpis">' + UI.kpi('Owed to hosts', DS.money(owed.host), 'still to be paid') + UI.kpi('Owed to ambassadors', DS.money(owed.amb), 'still to be paid') + UI.kpi('Paid out so far', DS.money(paid), d.payouts.length + ' payouts') + UI.kpi('Payout fees kept', DS.money(fees), 'Rs ' + d.settings.payoutFee + ' each') + '</div>' +
      Sh.card('Amount owed for every MUN', '<div class="search-in">' + icon('search') + '<input data-inp="adm-oq" value="' + esc(UI.get('adm.oq', '')) + '" placeholder="Search MUN or host" aria-label="Search MUNs"></div><div class="scrollbox" id="adm-ot">' + owedTable() + '</div>') +
      Sh.card('Payout history', '<div class="search-in">' + icon('search') + '<input data-inp="adm-hq" value="' + esc(UI.get('adm.hq', '')) + '" placeholder="Search recipient or MUN" aria-label="Search payouts"></div><div class="scrollbox" id="adm-ht">' + histTable() + '</div>');
  }
  App.inp('adm-oq', function (el) { UI.set('adm.oq', el.value); $('#adm-ot').innerHTML = owedTable(); });
  App.inp('adm-hq', function (el) { UI.set('adm.hq', el.value); $('#adm-ht').innerHTML = histTable(); });
  App.act('adm-payout', function (el) {
    var m = Store.munById(el.dataset.id), k = el.dataset.k, o = Store.owed(m), side = k === 'host' ? o.host : o.amb, who = Store.userById(k === 'host' ? m.hostId : m.ambId), fee = db().settings.payoutFee;
    UI.modal.open('<h2 class="m-title sm">Pay ' + esc(who.name) + '</h2><p class="m-text">' + esc(m.name) + ' · owed <b>' + DS.money(side.balance) + '</b> (' + DS.money(side.owed) + ' earned, ' + DS.money(side.paid) + ' already paid). You can pay part of it.</p><form data-form="adm-payout" data-id="' + m.id + '" data-k="' + k + '" novalidate>' + UI.field({ label: 'Amount to pay (Rs)', name: 'amount', type: 'number', value: side.balance, attrs: 'min="' + (fee + 1) + '" max="' + side.balance + '"', hint: 'Rs ' + fee + ' is deducted, so they receive the amount minus Rs ' + fee + '. The owed balance goes down by the full amount.' }) + UI.field({ label: 'Paid by', name: 'method', type: 'select', options: [['bank', 'Bank transfer'], ['cheque', 'Cheque'], ['cash', 'Cash']] }) + UI.field({ label: 'Note (optional)', name: 'note', ph: 'Cheque number or transfer reference' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Record payout</button></div></form>', { size: 'sm' });
  });
  App.form('adm-payout', function (d, f) {
    var amt = Number(d.amount), fee = db().settings.payoutFee, m = Store.munById(f.dataset.id), o = Store.owed(m), side = f.dataset.k === 'host' ? o.host : o.amb, who = Store.userById(f.dataset.k === 'host' ? m.hostId : m.ambId);
    if (!(amt > fee)) return UI.fieldErr(f, 'amount', 'The amount must be more than the Rs ' + fee + ' fee.');
    if (amt > side.balance) return UI.fieldErr(f, 'amount', 'That is more than the Rs ' + side.balance.toLocaleString('en-US') + ' owed.');
    if (!f.dataset.confirmed) {
      var box = f.querySelector('.pay-confirm'); if (!box) { box = document.createElement('div'); box.className = 'pay-confirm'; f.insertBefore(box, f.querySelector('.m-actions')); }
      box.innerHTML = '<h3>Check before you send</h3><div class="lines"><div><span>Amount released</span><span>' + DS.money(amt) + '</span></div><div><span>Platform payout fee</span><span>− ' + DS.money(fee) + '</span></div><div class="tot"><span>' + esc(who.name) + ' receives</span><span>' + DS.money(amt - fee) + '</span></div><div><span>Still owed afterwards</span><span>' + DS.money(side.balance - amt) + '</span></div><div><span>Paid by</span><span>' + esc(Sh.methodName ? ({ bank: 'Bank transfer', cheque: 'Cheque', cash: 'Cash' }[d.method] || d.method) : d.method) + '</span></div></div>';
      f.dataset.confirmed = '1'; var btn = f.querySelector('button[type=submit]'); if (btn) btn.textContent = 'Confirm and send'; box.scrollIntoView({ block: 'nearest' }); return;
    }
    var r = Store.makePayout(f.dataset.id, f.dataset.k, d.amount, d.method, Store.me().id, d.note); if (!r.ok) return UI.fieldErr(f, 'amount', r.error);
    UI.modal.close(); UI.toast('Payout recorded: ' + DS.money(r.payout.net) + ' sent'); DS.Header.sync(); App.refresh();
  });
  App.act('adm-out-csv', function () { var rows = [['Date', 'Paid to', 'Role', 'MUN', 'Amount', 'Fee', 'Sent', 'Method', 'Note']]; db().payouts.forEach(function (y) { var r = Store.userById(y.recipientId); rows.push([y.at, r.name, y.kind, Store.munById(y.munId).name, y.gross, y.fee, y.net, y.method, y.note]); }); UI.download('payouts.csv', UI.csv(rows)); UI.toast('Exported'); });

  var REV = [['net', 'Platform commission, after ambassadors'], ['gross', 'Platform commission, before ambassadors'], ['netfees', 'Net commission plus payout fees']];
  function revenue(u) {
    var s = db().settings, R = Store.revenue(s.revMethod), now = DS.iso(DS.today), mo = now.slice(0, 7), wk = DS.weekStart(now), months = Object.keys(R.byMonth).sort().reverse(), weeks = Object.keys(R.byWeek).sort().reverse();
    return Sh.head('Platform revenue', 'What the platform earns, and how it is counted.', '<button class="btn-line sm" data-act="adm-defaults">' + icon('percent') + 'Default percentages</button>') +
      Sh.card('Calculation method', '<div class="rev-methods">' + REV.map(function (r) { return '<label class="radio-card' + (s.revMethod === r[0] ? ' on' : '') + '"><input type="radio" name="revm" data-chg="adm-revm" value="' + r[0] + '"' + (s.revMethod === r[0] ? ' checked' : '') + '><span>' + r[1] + '</span></label>'; }).join('') + '</div><p class="pc-p muted">Each MUN has its own platform %, and ambassadors are paid out of it. Change the method any time; the numbers below update.</p>') +
      '<div class="kpis">' + UI.kpi('Total revenue', DS.money(R.total), 'all time') + UI.kpi('This month', DS.money(R.byMonth[mo] || 0), monthLabel(mo)) + UI.kpi('This week', DS.money(R.byWeek[wk] || 0), 'from ' + DS.fmtShort(wk)) + '</div>' +
      '<div class="two-col"><section class="pcard"><div class="pc-h"><h2>Per month</h2></div><div class="scrollbox">' + UI.table([{ h: 'Month', c: function (k) { return monthLabel(k); } }, { h: 'Revenue', cls: 'num', c: function (k) { return '<b>' + DS.money(R.byMonth[k]) + '</b>'; } }], months, { emptyTitle: 'No revenue yet' }) + '</div></section><section class="pcard"><div class="pc-h"><h2>Per week</h2></div><div class="scrollbox">' + UI.table([{ h: 'Week of', c: function (k) { return DS.fmtDate(k); } }, { h: 'Revenue', cls: 'num', c: function (k) { return '<b>' + DS.money(R.byWeek[k]) + '</b>'; } }], weeks, { emptyTitle: 'No revenue yet' }) + '</div></section></div>';
  }
  App.chg('adm-revm', function (el) { var s = db().settings; s.revMethod = el.value; Store.audit(Store.me().id, 'Changed revenue calculation method'); Store.save(); App.refresh(); });
  App.act('adm-defaults', function () {
    var s = db().settings;
    UI.modal.open('<h2 class="m-title sm">Default percentages</h2><p class="m-text">Used when a new MUN is registered. Existing MUNs keep their own percentage.</p><form data-form="adm-defaults" novalidate><div class="row2">' + UI.field({ label: 'Platform %', name: 'p', type: 'number', value: s.platformPct, attrs: 'step="0.5"' }) + UI.field({ label: 'Ambassador %', name: 'a', type: 'number', value: s.ambPct, attrs: 'step="0.5"' }) + '</div>' + UI.field({ label: 'Payout fee (Rs)', name: 'f', type: 'number', value: s.payoutFee }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-dark" type="submit">Save</button></div></form>', { size: 'sm' });
  });
  App.form('adm-defaults', function (d, f) { var r = Store.setSettings({ platformPct: d.p, ambPct: d.a, payoutFee: d.f }, Store.me().id); if (!r.ok) return UI.fieldErr(f, 'p', r.error); UI.modal.close(); UI.toast('Saved'); App.refresh(); });

  function complaints(u, id) {
    if (id) {
      var c = Store.complaintById(id); if (!c) return Sh.notFound('Complaint');
      var by = Store.userById(c.byId), staff = Store.staff().filter(function (s) { return !s.disabled && Store.can(s, 'complaints'); }), t = Store.threadFor('complaint:' + c.id, '', 'complaint', []);
      return Sh.head(esc(c.ticket) + ' · ' + esc(c.category), 'From ' + esc(by.name) + ' (' + UI.stLabel('role', by.role) + ') · ' + DS.fmtStamp(c.createdAt), UI.st('complaint', c.status) + '<button class="btn-line sm" data-nav="admin/complaints">Queue</button>') +
        '<div class="two-col"><div>' + Sh.card('What was reported', '<p class="pc-p">' + esc(c.details) + '</p>' + (c.munId ? '<p class="pc-p">About: <b>' + esc(Store.munById(c.munId).name) + '</b></p>' : '') + (c.attachment ? '<p class="pc-p">Attachment: ' + esc(c.attachment) + '</p>' : '')) +
        Sh.card('Conversation', '<div class="msgs flat">' + t.msgs.map(function (m) { var w = Sh.who(m.from); return '<div class="msg ' + w.cls + '"><div class="mb"><div class="mh"><b>' + esc(w.name) + '</b><span>' + esc(w.sub) + '</span><time>' + DS.fmtStamp(m.at) + '</time></div><p>' + esc(m.text) + '</p></div></div>'; }).join('') + '</div>' + (c.status !== 'closed' ? '<form class="reply" data-form="adm-reply" data-id="' + c.id + '"><textarea name="text" rows="2" placeholder="Reply to the complainant…" aria-label="Reply"></textarea><button class="btn-brand slim" type="submit">' + icon('send') + 'Send</button></form>' : '<p class="pc-p muted">This complaint is closed.</p>')) + '</div><div>' +
        Sh.card('Handling', '<form data-form="adm-assign" data-id="' + c.id + '"><fieldset class="fs"><legend>Assigned to</legend>' + staff.map(function (s2) { return '<label class="check"><input type="checkbox" name="as_' + s2.id + '"' + ((c.assignees || []).indexOf(s2.id) >= 0 ? ' checked' : '') + '><span><b>' + esc(s2.name) + '</b><small>' + esc(s2.label) + '</small></span></label>'; }).join('') + '</fieldset><p class="pc-p muted">Tick as many people as needed. Nobody ticked puts it back in the queue.</p><button class="btn-dark sm" type="submit">Save assignment</button></form>' + (c.status !== 'closed' ? '<hr><button class="btn-brand slim full" data-act="adm-resolve" data-id="' + c.id + '">' + icon('check') + 'Resolve and notify</button>' : '')) + '</div></div>';
    }
    var f = UI.get('adm.cf', 'open'), all = db().complaints, cnt = function (s2) { return all.filter(function (c) { return s2 === 'all' || (s2 === 'open' ? c.status !== 'closed' : c.status === s2); }).length; }, mineN = all.filter(function (c) { return (c.assignees || []).indexOf(u.id) >= 0; }).length;
    return Sh.head('Complaints', 'Filed by delegates, hosts and ambassadors. Replies and the result go to the sender’s Messages.') + filterTabs('adm-cf', [['open', 'Open', cnt('open')], ['queued', 'In queue', cnt('queued')], ['investigating', 'Investigating', cnt('investigating')], ['mine', 'Assigned to me', mineN], ['closed', 'Closed', cnt('closed')], ['all', 'All', cnt('all')]], f) +
      '<div class="search-in">' + icon('search') + '<input data-inp="adm-cq" value="' + esc(UI.get('adm.cq', '')) + '" placeholder="Search ticket, person or details" aria-label="Search complaints"></div><div class="pcard flush scrollbox" id="adm-ct">' + cmpTable(u) + '</div>';
  }
  function cmpRows(u) {
    var f = UI.get('adm.cf', 'open'), q = (UI.get('adm.cq', '') || '').toLowerCase();
    return db().complaints.filter(function (c) { var b = Store.userById(c.byId); return (f === 'all' || (f === 'open' ? c.status !== 'closed' : f === 'mine' ? (c.assignees || []).indexOf(u.id) >= 0 : c.status === f)) && (!q || (c.ticket + ' ' + b.name + ' ' + c.details + ' ' + c.category).toLowerCase().indexOf(q) >= 0); });
  }
  function cmpTable(u) {
    return UI.table([{ h: 'Ticket', c: function (c) { return '<b>' + esc(c.ticket) + '</b><small class="blk">' + DS.ago(c.createdAt) + '</small>'; } }, { h: 'From', c: function (c) { var b = Store.userById(c.byId); return esc(b.name) + '<small class="blk">' + UI.stLabel('role', b.role) + '</small>'; } }, { h: 'Category', c: function (c) { return esc(c.category); } }, { h: 'Assigned to', c: function (c) { var a = c.assignees || []; return a.length ? a.map(function (i) { return '<span class="st st-blue">' + userName(i) + '</span>'; }).join(' ') : '<span class="muted">Queue</span>'; } }, { h: 'Status', c: function (c) { return UI.st('complaint', c.status); } }, { h: '', c: function (c) { return '<button class="btn-dark sm" data-nav="admin/complaints/' + c.id + '">Open</button>'; } }], cmpRows(u), { emptyTitle: 'No complaints here' });
  }
  App.inp('adm-cq', function (el) { UI.set('adm.cq', el.value); $('#adm-ct').innerHTML = cmpTable(Store.me()); });
  App.act('adm-cf', function (el) { UI.set('adm.cf', el.dataset.v); App.refresh(); });
  App.form('adm-reply', function (d, f) { if ((d.text || '').length < 2) return UI.toast('Write a reply first', 'warn'); Store.replyComplaint(f.dataset.id, Store.me().id, d.text); UI.toast('Reply sent to the complainant'); App.refresh(); });
  App.form('adm-assign', function (d, f) { Store.assignComplaint(f.dataset.id, Store.staff().filter(function (s2) { return d['as_' + s2.id]; }).map(function (s2) { return s2.id; }), Store.me().id); UI.toast('Assignment saved'); App.refresh(); });
  App.act('adm-resolve', function (el) { Store.resolveComplaint(el.dataset.id, Store.me().id); UI.toast('Complaint closed and the sender was notified'); DS.Header.sync(); App.refresh(); });

  function gsHtml(q) {
    var r = Store.globalSearch(q), me = Store.me(); if (!r) return '<p class="pc-p muted">Type at least two letters.</p>';
    if (!Store.can(me, 'muns')) r.muns = []; if (!Store.can(me, 'delegates') && !Store.can(me, 'muns')) r.users = []; if (!Store.can(me, 'payments')) r.payments = []; if (!Store.can(me, 'complaints')) r.complaints = [];
    var none = !r.muns.length && !r.users.length && !r.payments.length && !r.complaints.length; if (none) return UI.empty('search', 'Nothing found', 'Try a name, email, city or reference.');
    var sec = function (t, rows) { return rows.length ? '<h3 class="gs-h">' + t + '</h3>' + rows.join('') : ''; };
    var link = function (href, title, sub) { return '<a class="gs-row" href="#' + href + '" data-nav="' + href + '"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></a>'; };
    return '<div class="gs-box">' + sec('MUNs', r.muns.map(function (m) { return link('admin/muns/' + m.id, m.name, m.city + ' · ' + UI.stLabel('mun', m.status)); })) +
      sec('People', r.users.map(function (x) { var href = x.role === 'delegate' ? 'admin/delegates' : x.role === 'ambassador' ? 'admin/ambassadors/' + x.id : x.role === 'host' ? 'admin/hosts/' + x.id : 'admin/users'; return link(href, x.name, UI.stLabel('role', x.role) + ' · ' + x.email); })) +
      sec('Payments', r.payments.map(function (p) { return link('admin/payments', p.ref + ' · ' + DS.money(p.amount), p.payerName + ' · ' + UI.stLabel('pay', p.status)); })) +
      sec('Complaints', r.complaints.map(function (c) { return link('admin/complaints/' + c.id, c.ticket, String(c.text || '').slice(0, 80)); })) + '</div>';
  }
  App.inp('adm-gs', function (el) { var b = $('#gs-res'); if (b) b.innerHTML = el.value.trim() ? gsHtml(el.value) : ''; });
  App.form('adm-gs', function (d) { var b = $('#gs-res'); if (b) b.innerHTML = gsHtml(d.q); });
  App.hooks.key.push(function (ev) {
    if (ev.key !== '/' || /input|textarea|select/i.test((ev.target.tagName || ''))) return;
    var i = $('#gs-q'); if (i) { ev.preventDefault(); i.focus(); }
  });

  var PERMS = [['muns', 'MUNs and CNIC checks'], ['delegates', 'Delegates'], ['payments', 'Payments in and payouts out'], ['ambassadors', 'TDS ambassadors'], ['complaints', 'Complaints'], ['users', 'Users and roles']];
  function permBoxes(perms, dis) { return '<div class="perm-grid">' + PERMS.map(function (p) { return '<label class="check"><input type="checkbox" name="p_' + p[0] + '"' + (perms && perms[p[0]] ? ' checked' : '') + (dis ? ' disabled' : '') + '><span>' + p[1] + '</span></label>'; }).join('') + '</div>'; }
  function permsFrom(d) { var o = {}; PERMS.forEach(function (p) { if (d['p_' + p[0]]) o[p[0]] = true; }); return o; }
  function users() {
    var staff = Store.staff();
    return Sh.head('Users and roles', 'Super users have 100% access. Everyone else sees only the sections they are given.', '<button class="btn-brand slim" data-act="adm-staff-add">' + icon('userplus') + 'Add staff user</button>') +
      '<div class="pcard flush">' + UI.table([{ h: 'Staff', c: function (x) { return '<b>' + esc(x.name) + '</b><small class="blk">' + esc(x.email) + '</small>'; } }, { h: 'Role', c: function (x) { return esc(x.label || 'Staff') + (x.super ? ' <span class="st st-slate">Super user</span>' : ''); } }, { h: 'Access', c: function (x) { return x.super ? '100%' : (PERMS.filter(function (p) { return x.perms && x.perms[p[0]]; }).map(function (p) { return p[1].split(' ')[0]; }).join(', ') || 'None'); } }, { h: 'Status', c: function (x) { return x.disabled ? '<span class="st st-red">Disabled</span>' : x.mustSetPassword ? '<span class="st st-amber">Invited</span>' : '<span class="st st-green">Active</span>'; } }, { h: '', c: function (x) { return x.super ? '' : '<button class="btn-line sm" data-act="adm-staff-edit" data-id="' + x.id + '">Edit</button>'; } }], staff) + '</div>' +
      Sh.card('Change log', '<div class="toolbar"><div class="search-in">' + icon('search') + '<input data-inp="adm-lq" value="' + esc(UI.get('adm.lq', '')) + '" placeholder="Search the log" aria-label="Search the log"></div><select data-chg="adm-lc" aria-label="Category">' + [['', 'All categories']].concat(CATS.map(function (c) { return [c, c]; })).map(function (o) { return '<option value="' + o[0] + '"' + (UI.get('adm.lc', '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div><div class="scrollbox tall" id="adm-lt">' + logTable() + '</div>', { right: '<button class="btn-line sm" data-act="adm-audit-csv">' + icon('download') + 'Export</button>' });
  }
  var CATS = ['MUNs', 'CNIC', 'Payments', 'Payouts', 'Complaints', 'Delegates', 'Accounts', 'Staff', 'Other'];
  function catOf(t) {
    t = t.toLowerCase();
    if (/payout|paid .* \(|percentage|platform|revenue/.test(t)) return 'Payouts'; if (/cnic/.test(t)) return 'CNIC'; if (/complaint/.test(t)) return 'Complaints'; if (/payment|paid rs|registered \d/.test(t)) return 'Payments';
    if (/staff|permission|team member/.test(t)) return 'Staff'; if (/mun|committee|referral|ambassador/.test(t)) return 'MUNs'; if (/delegate|allotment|message/.test(t)) return 'Delegates'; if (/signed up|profile|invite|account|password/.test(t)) return 'Accounts'; return 'Other';
  }
  function logRows() { var q = (UI.get('adm.lq', '') || '').toLowerCase(), c = UI.get('adm.lc', ''); return Store.auditLog().filter(function (a) { return (!c || catOf(a.text) === c) && (!q || (a.text + ' ' + a.actor).toLowerCase().indexOf(q) >= 0); }); }
  function logTable() { return UI.table([{ h: 'When', c: function (a) { return DS.fmtStamp(a.at); } }, { h: 'Who', c: function (a) { return esc(a.actor) + '<small class="blk">' + esc(a.role) + '</small>'; } }, { h: 'Type', c: function (a) { return '<span class="st st-gray">' + catOf(a.text) + '</span>'; } }, { h: 'Action', c: function (a) { return esc(a.text) + (a.diff ? '<small class="blk diff"><s>' + esc(a.diff.before) + '</s> <i>' + icon('arrow') + '</i> <b>' + esc(a.diff.after) + '</b></small>' : ''); } }], logRows().slice(0, 400), { emptyTitle: 'Nothing matches' }); }
  App.inp('adm-lq', function (el) { UI.set('adm.lq', el.value); $('#adm-lt').innerHTML = logTable(); });
  App.chg('adm-lc', function (el) { UI.set('adm.lc', el.value); $('#adm-lt').innerHTML = logTable(); });
  App.act('adm-audit-csv', function () { var rows = [['When', 'Who', 'Role', 'Category', 'Action', 'Before', 'After']]; logRows().forEach(function (a) { rows.push([a.at, a.actor, a.role, catOf(a.text), a.text, a.diff ? a.diff.before : '', a.diff ? a.diff.after : '']); }); UI.download('audit-log.csv', UI.csv(rows)); });
  App.act('adm-staff-add', function () {
    UI.modal.open('<h2 class="m-title sm">Add a staff user</h2><p class="m-text">They log in with the temporary password <b>welcome1</b>, set their own, then confirm a 2-step code.</p><form data-form="adm-staff-add" novalidate>' + UI.field({ label: 'Full name', name: 'name' }) + UI.field({ label: 'Work email', name: 'email', type: 'email' }) + UI.field({ label: 'Role title', name: 'label', ph: 'e.g. Operations' }) + '<fieldset class="fs"><legend>Access</legend>' + permBoxes({}) + '</fieldset><div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-dark" type="submit">Add user</button></div></form>', { size: 'md' });
  });
  App.form('adm-staff-add', function (d, f) {
    var bad = false; if ((d.name || '').length < 2) { UI.fieldErr(f, 'name', 'Enter a name.'); bad = true; } if (!DS.emailOk(d.email)) { UI.fieldErr(f, 'email', 'Enter a valid email.'); bad = true; } else if (Store.findByLogin(d.email)) { UI.fieldErr(f, 'email', 'That email already has an account.'); bad = true; } if (bad) return;
    Store.addStaff({ name: d.name, email: d.email, label: d.label || 'Staff', perms: permsFrom(d) }, Store.me().id); UI.modal.close(); UI.toast('Staff user added'); App.refresh();
  });
  App.act('adm-staff-edit', function (el) {
    var x = Store.userById(el.dataset.id);
    UI.modal.open('<h2 class="m-title sm">' + esc(x.name) + '</h2><form data-form="adm-staff-edit" data-id="' + x.id + '" novalidate>' + UI.field({ label: 'Role title', name: 'label', value: x.label }) + '<fieldset class="fs"><legend>Access</legend>' + permBoxes(x.perms) + '</fieldset><label class="check"><input type="checkbox" name="disabled"' + (x.disabled ? ' checked' : '') + '><span>Disable this account</span></label><div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-dark" type="submit">Save</button></div></form>', { size: 'md' });
  });
  App.form('adm-staff-edit', function (d, f) { var r = Store.updateStaff(f.dataset.id, { label: d.label, perms: permsFrom(d), disabled: d.disabled }, Store.me().id); if (!r.ok) return UI.toast(r.error, 'warn'); UI.modal.close(); UI.toast('Saved'); App.refresh(); });

  App.route('admin', { roles: ['admin'], chrome: 'portal', loading: 110, skeleton: Sh.skeleton, skipLoading: Sh.skip,
    render: function (args) {
      var u = Store.me(), sec = args[0] || '', body, perm = sec ? tabPerm(sec) : null;
      if (sec && (!perm || !Store.can(u, perm))) body = noAccess();
      else if (sec === 'muns') body = args[1] ? munReview(u, args[1]) : munsList(u);
      else if (sec === 'hosts') body = args[1] ? cnicDetail(u, args[1]) : hostsList(u);
      else if (sec === 'delegates') body = delegates(u, args[1]);
      else if (sec === 'ambassadors') body = ambassadors();
      else if (sec === 'payments') body = paymentsIn();
      else if (sec === 'payouts') body = payouts(u);
      else if (sec === 'revenue') body = revenue(u);
      else if (sec === 'messages') body = Sh.head('Messages inbox', 'Every conversation with hosts, ambassadors and delegates.') + Sh.inboxHtml(u, 'admin/messages', args[1]);
      else if (sec === 'complaints') body = complaints(u, args[1]);
      else if (sec === 'users') body = users();
      else { sec = ''; body = overview(u); }
      return Sh.shell('admin', items(u), sec, body);
    } });
  App.route('admin-login', { chrome: 'search', render: function () { return ''; }, mount: function () { App.go('admin'); } });
})();
