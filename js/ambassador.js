(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$, Sh = DS.Shared;

  App.route('join', { chrome: 'search', loading: 100, skeleton: function () { return '<div class="page narrow"><div class="sk sk-h"></div><div class="sk sk-panel"></div></div>'; },
    render: function (args) {
      var u = Store.ambByCode(args[0]);
      if (!u) return '<div class="gate"><span class="ei">' + Art.icon3('link', 'blue', 64) + '</span><h1>This invite link is not valid</h1><p>Ask the Delegate Suite team for a new ambassador invite.</p><button class="btn-dark" data-nav="">Go to home</button></div>';
      if (u.status !== 'invited') return '<div class="gate"><span class="ei">' + Art.icon3('check', 'blue', 64) + '</span><h1>You already joined</h1><p>Log in to open your ambassador dashboard.</p><button class="btn-brand slim" data-act="open-login" data-role="ambassador">Log in</button></div>';
      return '<div class="page narrow claim fade-in"><span class="eyebrow">TDS ambassador invitation</span><h1>Welcome, ' + esc(u.name.split(' ')[0]) + '</h1><p class="lead">Ambassadors bring MUNs to the Delegate Suite. You register a MUN for its host, the host confirms it, and you earn a percentage of what the MUN collects.</p>' +
        Sh.card('Create your account', '<form data-form="amb-join" data-code="' + esc(u.inviteCode) + '" novalidate><div class="row2">' + UI.field({ label: 'Full name', name: 'name', value: u.name }) + UI.field({ label: 'Mobile number', name: 'phone', ph: '0300-1234567' }) + '</div><div class="row2">' + UI.field({ label: 'City', name: 'city' }) + UI.field({ label: 'Institution or organisation', name: 'institution' }) + '</div><div class="row2">' + UI.field({ label: 'Password (8+ characters)', name: 'pw', type: 'password' }) + UI.field({ label: 'Confirmation code', name: 'otp', hint: 'Demo code: ' + DS.Auth.OTP }) + '</div><div class="form-actions"><button class="btn-brand slim" type="submit">Create account</button></div></form>') + '</div>';
    } });
  App.form('amb-join', function (d, f) {
    var bad = false;
    if ((d.name || '').length < 2) { UI.fieldErr(f, 'name', 'Enter your name.'); bad = true; }
    if (!DS.phoneOk(d.phone)) { UI.fieldErr(f, 'phone', 'Enter a mobile number like 0300-1234567.'); bad = true; }
    if (!d.city) { UI.fieldErr(f, 'city', 'Enter your city.'); bad = true; }
    if ((d.pw || '').length < 8) { UI.fieldErr(f, 'pw', 'Use at least 8 characters.'); bad = true; }
    if (d.otp !== DS.Auth.OTP) { UI.fieldErr(f, 'otp', 'That code is not right (demo: ' + DS.Auth.OTP + ').'); bad = true; }
    if (bad) return;
    var u = Store.ambJoin(f.dataset.code, { name: d.name, phone: d.phone, city: d.city, institution: d.institution, password: d.pw });
    Store.loginAs(u.id); DS.Header.sync(); UI.toast('Account created. Add your CNIC and bank details next.'); App.go('amb/verify');
  });

  function items(u) {
    var wait = Store.ambMuns(u.id).filter(function (m) { return m.status === 'host_declined' || m.status === 'awaiting_host'; }).length;
    return [{ id: '', label: 'Overview', icon: 'dashboard' }, { id: 'muns', label: 'My MUNs', icon: 'list', badge: wait || '' }, { id: 'new', label: 'Register a MUN', icon: 'plus' }, { id: 'earnings', label: 'Earnings', icon: 'wallet' }].concat(u.cnic.status === 'verified' && u.status === 'active' ? [] : [{ id: 'verify', label: 'Verification', icon: 'idcard', badge: u.status === 'pending_cnic' || u.status === 'rejected' ? '!' : '' }]).concat([Sh.inboxItem(u), { id: 'complaints', label: 'Complaints', icon: 'flag' }, { id: 'settings', label: 'Settings', icon: 'sliders' }]);
  }
  function statusBanner(u) {
    if (u.status === 'active') return '';
    var map = { pending_cnic: ['warn', 'Add your CNIC and bank details', 'You can register MUNs once an admin verifies your CNIC.', '<button class="btn-dark sm" data-nav="amb/verify">Continue</button>'], pending_verify: ['info', 'CNIC under review', 'You can register MUNs as soon as an admin verifies it. The result arrives in Messages.', ''], rejected: ['error', 'CNIC not verified', esc(u.cnic.reason || ''), '<button class="btn-dark sm" data-nav="amb/verify">Resubmit</button>'] }[u.status];
    return map ? UI.banner(map[0], map[1], map[2], map[3]) : '';
  }
  function overview(u) {
    var muns = Store.ambMuns(u.id), live = muns.filter(function (m) { return m.status === 'accepted'; }), earn = 0;
    muns.forEach(function (m) { earn += Store.owed(m).amb.owed; });
    var h = Sh.head('Hello, ' + esc(u.name.split(' ')[0]), 'MUNs you brought to the platform.', u.status === 'active' ? '<button class="btn-brand slim" data-nav="amb/new">' + icon('plus') + 'Register a MUN</button>' : '') + statusBanner(u);
    h += '<div class="kpis">' + UI.kpi('MUNs registered', muns.length, live.length + ' live') + UI.kpi('Waiting for host', muns.filter(function (m) { return m.status === 'awaiting_host'; }).length, 'invite link sent') + UI.kpi('Under admin review', muns.filter(function (m) { return m.status === 'pending'; }).length, '') + UI.kpi('Earned so far', DS.money(earn), 'across your MUNs') + '</div>';
    h += Sh.card('Your MUNs', muns.length ? muns.map(function (m) { return '<a class="mlink" href="#amb/muns/' + m.id + '" data-nav="amb/muns/' + m.id + '">' + Sh.munRow(m, UI.st('mun', m.status)) + '</a>'; }).join('') : UI.empty('list', 'No MUNs yet', 'Register a MUN for a host to start earning.', u.status === 'active' ? '<button class="btn-dark" data-nav="amb/new">Register a MUN</button>' : ''), { right: '<button class="lnk" data-nav="amb/muns">See all</button>' });
    return h;
  }
  function list(u) {
    var muns = Store.ambMuns(u.id);
    return Sh.head('My MUNs', 'Each MUN has exactly one ambassador.', u.status === 'active' ? '<button class="btn-brand slim" data-nav="amb/new">' + icon('plus') + 'Register a MUN</button>' : '') + (muns.length ? '<div class="pcard flush">' + muns.map(function (m) { return '<div class="mrow-w">' + Sh.munRow(m, UI.st('mun', m.status)) + '<div class="mr-btns"><button class="btn-line sm" data-nav="amb/muns/' + m.id + '">Open</button></div></div>'; }).join('') + '</div>' : UI.empty('list', 'No MUNs yet', ''));
  }
  function detail(u, id) {
    var m = Store.munById(id); if (!m || m.ambId !== u.id) return Sh.notFound('MUN');
    var host = Store.userById(m.hostId), money = Store.moneyOfMun(m), h = Sh.head(esc(m.name), esc(m.city) + ' · ' + DS.range(m.start, m.end), UI.st('mun', m.status));
    if (m.status === 'awaiting_host') h += UI.banner('info', 'Waiting for the host', 'Send ' + esc(host.name) + ' this link so they can confirm or decline.') + Sh.card('Host invite link', '<div class="linkbox"><code>' + esc(location.href.split('#')[0] + '#claim/' + host.claimCode) + '</code><button class="btn-dark sm" data-act="copy" data-v="' + esc(location.href.split('#')[0] + '#claim/' + host.claimCode) + '" data-m="Invite link copied">' + icon('copy') + 'Copy</button></div>');
    if (m.status === 'host_declined') h += UI.banner('error', 'The host declined', esc(m.reason) + ' You can register another MUN.');
    if (m.status === 'pending') h += UI.banner('info', 'Waiting for admin review', 'The host confirmed. The decision arrives in Messages.');
    h += Sh.card('Details', '<dl class="dl"><dt>Host</dt><dd>' + esc(host.name) + ' · ' + UI.st('cnic', host.cnic.status) + '</dd><dt>Percentage</dt><dd>' + money.ambPct + '% of what it collects</dd>' + (m.status === 'accepted' || m.status === 'pending' ? '<dt>Venue</dt><dd>' + esc(m.venue) + '</dd>' : '<dt>Details</dt><dd>The host adds the venue, dates and committees.</dd>') + (m.status === 'accepted' ? '<dt>Collected</dt><dd>' + DS.money(money.collected) + '</dd><dt>You earned</dt><dd>' + DS.money(money.amb.owed) + '</dd><dt>Transferred to you</dt><dd>' + DS.money(money.amb.paid) + '</dd>' : '') + '</dl>');
    return h;
  }
  function newMun(u) {
    if (u.status !== 'active') return Sh.head('Register a MUN', '') + statusBanner(u);
    var pct = u.dealPct != null ? u.dealPct : Store.db().settings.ambPct;
    return Sh.head('Register a MUN', 'Give us the host and the name of the MUN. The host adds the venue, dates and committees from an invite link.') + '<form data-form="amb-reg" novalidate id="amb-reg"><div id="amb-conf"></div>' +
      Sh.card('1. The host', '<div class="row2">' + UI.field({ label: 'Host full name', name: 'hname' }) + UI.field({ label: 'Host email', name: 'hemail', type: 'email' }) + '</div><div class="row2">' + UI.field({ label: 'Host mobile', name: 'hphone', ph: '0300-1234567' }) + UI.field({ label: 'Host CNIC number', name: 'hcnic', fmt: 'cnic', max: 15, ph: '35202-1234567-1' }) + '</div>' + UI.field({ label: 'Photo of the host’s CNIC', name: 'hphoto', type: 'file', accept: 'image/*', hint: 'Optional in this prototype.' })) +
      Sh.card('2. The MUN', '<div class="row2">' + UI.field({ label: 'MUN name', name: 'name' }) + UI.field({ label: 'City', name: 'city', type: 'select', options: [['', 'Choose a city']].concat(DS.CITIES.map(function (c) { return [c[0], c[0]]; })) }) + '</div><p class="pc-p">Your percentage for this MUN is <b>' + pct + '%</b>. It is fixed when the MUN is registered; only the admin team can change it later.</p>') +
      '<div class="form-actions"><button class="btn-brand slim" type="submit">Send to the host</button></div></form>';
  }
  App.form('amb-reg', function (d, f) {
    var u = Store.me(), bad = false, E = function (n, m) { UI.fieldErr(f, n, m); bad = true; };
    if ((d.hname || '').length < 2) E('hname', 'Enter the host’s name.');
    if (!DS.emailOk(d.hemail)) E('hemail', 'Enter a valid email.');
    if (!DS.phoneOk(d.hphone)) E('hphone', 'Enter a valid mobile number.');
    if (!DS.cnicOk(d.hcnic)) E('hcnic', 'Enter the CNIC as 12345-1234567-1.');
    if ((d.name || '').length < 5) E('name', 'Enter the MUN name.');
    if (!d.city) E('city', 'Choose a city.');
    if (bad) return;
    var conf = Store.munConflict(d.name, d.city);
    if (conf) { $('#amb-conf').innerHTML = UI.banner('error', 'This MUN is already registered', '“' + esc(conf.name) + '” in ' + esc(conf.city) + ' is already on the platform with ' + (conf.ambId && conf.ambId !== u.id ? 'another ambassador' : 'a host or ambassador') + '. One MUN can only have one ambassador.'); window.scrollTo(0, 0); return; }
    var go = function (url) {
      var r = Store.ambRegisterMun(u.id, { name: d.name, city: d.city, venue: '', start: DS.isoPlus(60), end: DS.isoPlus(61), fee: 0, about: '', modes: ['individual', 'delegation'], committees: [] }, { name: d.hname, email: d.hemail, phone: d.hphone, cnic: d.hcnic, photo: d.hphoto || 'cnic-front.jpg', previewUrl: url });
      var link = location.href.split('#')[0] + '#claim/' + r.host.claimCode;
      App.go('amb/muns/' + r.mun.id);
      setTimeout(function () {
        UI.modal.open('<div class="done-badge sm">' + Art.icon3('check', 'green', 60) + '</div><h2 class="m-title sm">Sent to the host</h2><p class="m-text center">Share this link with ' + esc(r.host.name) + '. They set a password, confirm the details and accept the payout terms. Then admin reviews the MUN.</p><div class="linkbox"><code>' + esc(link) + '</code></div><div class="m-actions"><button class="btn-line" data-act="copy" data-v="' + esc(link) + '" data-m="Invite link copied">' + icon('copy') + 'Copy link</button><button class="btn-dark" data-act="mclose">Done</button></div>', { size: 'sm' });
  }, 160);
    };
    var file = d.hphoto_file;
    if (file && file.size) { var fr = new FileReader(); fr.onload = function () { go(String(fr.result)); }; fr.onerror = function () { go(''); }; fr.readAsDataURL(file); } else go('');
  });

  function earnings(u) {
    var muns = Store.ambMuns(u.id).filter(function (m) { return m.status === 'accepted'; }), rows = muns.map(function (m) { return { m: m, o: Store.owed(m) }; });
    var earned = rows.reduce(function (a, r) { return a + r.o.amb.owed; }, 0), got = Store.statements(u.id).reduce(function (a, r) { return a + r.net; }, 0);
    return '<div class="kpis">' + UI.kpi('Earned', DS.money(earned), 'across ' + rows.length + ' MUN' + (rows.length === 1 ? '' : 's')) + UI.kpi('Transferred to you', DS.money(got), 'after Rs 200 fees') + '</div>' +
      Sh.card('Earnings per MUN', UI.table([{ h: 'MUN', c: function (r) { return esc(r.m.name); } }, { h: 'Collected', cls: 'num', c: function (r) { return DS.money(r.o.collected); } }, { h: 'Your percentage', cls: 'num', c: function (r) { return r.o.ambPct + '%'; } }, { h: 'Earned', cls: 'num', c: function (r) { return '<b>' + DS.money(r.o.amb.owed) + '</b>'; } }], rows, { emptyTitle: 'No live MUNs yet', emptyText: 'Earnings appear once a MUN you registered is live and collecting.' })) +
      Sh.statementsHtml(u, 'ambassador', 'amb');
  }
  App.route('amb', { roles: ['ambassador'], chrome: 'portal', loading: 110, skeleton: Sh.skeleton, skipLoading: Sh.skip,
    render: function (args) {
      var u = Store.me(), sec = args[0] || '', body;
      if (sec === 'muns') body = args[1] ? detail(u, args[1]) : list(u);
      else if (sec === 'new') body = newMun(u);
      else if (sec === 'earnings') body = Sh.head('Earnings', 'What each MUN has earned you, and what has been transferred.') + earnings(u);
      else if (sec === 'verify') body = Sh.head('Verification', 'Your CNIC and the bank account for payouts.') + Sh.cnicPanel(u, { payout: true, title: 'Identity and payout' });
      else if (sec === 'inbox') body = Sh.head('Messages', 'Decisions and replies from the team.') + Sh.inboxHtml(u, 'amb/inbox', args[1]);
      else if (sec === 'complaints') body = Sh.head('Complaints', 'Report a problem. Replies arrive in Messages.') + Sh.complaintsHtml(u, 'amb');
      else if (sec === 'settings') body = Sh.head('Settings', 'Your profile and notifications.') + Sh.settingsHtml(u);
      else { sec = ''; body = overview(u); }
      return Sh.shell('amb', items(u), sec, body);
    } });
})();
