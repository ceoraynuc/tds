(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$, $$ = DS.$$, Sh = DS.Shared;

  App.route('become-host', { chrome: 'search', loading: 0,
    render: function () {
      var me = Store.me();
      var steps = [['userplus', 'Sign up', 'Create a host account and confirm your phone number.'], ['idcard', 'Verify your CNIC', 'Send your CNIC once. The team verifies it before any MUN can go live.'], ['list', 'Add your MUN', 'Dates, venue, fee, committees and portfolios, in a short guided form.'], ['percent', 'Accept payout terms', 'The platform collects payments and releases your money in instalments.'], ['shield', 'Admin review', 'We accept it, or send a clear revision note to your inbox.'], ['qr', 'Go live', 'Delegates register and pay online. You scan QR passes on the day.']];
      return '<div class="page hh fade-in"><section class="hh-hero"><div><span class="eyebrow">For MUN organisers</span><h1>Host your MUN. We handle registration, payment and entry.</h1><p>Delegates register alone or as a delegation, pay online and receive a QR pass. You get payouts and a live attendance list.</p><div class="hh-cta"><button class="btn-brand slim" data-act="hh-start">' + (me && me.role === 'host' ? 'Open host dashboard' : 'Start hosting') + '</button><button class="btn-line" data-act="hh-login">I already host</button></div></div>' +
        '<div class="hh-art">' + Art.svg('podiums', 200, 'host-hero', 1, 'HOST') + '</div></section>' +
        '<section class="hh-steps"><h2>How it works</h2><ol>' + steps.map(function (x, i) { return '<li><span class="n">' + (i + 1) + '</span><div class="ic-b">' + Art.icon3(x[0], ['blue','purple','teal','amber','slate','green'][i], 48) + '</div><h3>' + x[1] + '</h3><p>' + x[2] + '</p></li>'; }).join('') + '</ol></section>' +
        '<section class="hh-money"><div><h2>Clear money rules</h2><p>Payments are collected by the platform and released to you by the finance team, any time and in any amount. Each transfer is recorded on your statement. Registration fees are never refunded to delegates.</p></div><div class="hh-split"><div><b>1 MUN</b><span>at a time per host</span></div><div><b>Rs 200</b><span>flat fee per payout</span></div></div></section>' +
        '<section class="hh-faq"><h2>Good to know</h2><div class="hl"><div>' + icon('shield') + '<p><b>Only accepted MUNs are public</b><span>Nothing is shown to delegates until an admin accepts it.</span></p></div><div>' + Art.icon3('users', 'pink', 40) + '<p><b>Working with a TDS ambassador?</b><span>If an ambassador registered your MUN, open the invite link they gave you to confirm or decline.</span></p></div><div>' + Art.icon3('inbox', 'blue', 40) + '<p><b>All decisions arrive in your inbox</b><span>Rejections and revision requests are written messages inside the platform.</span></p></div></div></section></div>';
    } });
  App.act('hh-start', function () {
    var me = Store.me();
    if (me && me.role === 'host') return App.go('host');
    if (me) { UI.toast('You are logged in as ' + UI.stLabel('role', me.role).toLowerCase() + '. Log out to sign up as a host.', 'warn'); return; }
    DS.Auth.open({ role: 'host', mode: 'signup', next: 'host/verify' });
  });
  App.act('hh-login', function () { var me = Store.me(); if (me && me.role === 'host') return App.go('host'); if (me) return UI.toast('Log out first to use a host account.', 'warn'); DS.Auth.open({ role: 'host', next: 'host' }); });

  App.route('claim', { chrome: 'search', loading: 100, skeleton: function () { return '<div class="page narrow"><div class="sk sk-h"></div><div class="sk sk-panel"></div></div>'; },
    render: function (args) {
      var h = Store.hostByCode(args[0]);
      if (!h) return '<div class="gate"><span class="ei">' + Art.icon3('link', 'blue', 64) + '</span><h1>This invite link is not valid</h1><p>Ask your TDS ambassador to send the link again.</p><button class="btn-dark" data-nav="">Go to home</button></div>';
      var muns = Store.hostMuns(h.id).filter(function (m) { return m.ambId; }), m = muns[0], amb = m ? Store.userById(m.ambId) : null;
      if (h.claimed !== false) return '<div class="gate"><span class="ei">' + Art.icon3('check', 'blue', 64) + '</span><h1>You already set up this account</h1><p>Log in to continue.</p><button class="btn-brand slim" data-act="open-login" data-role="host">Log in</button></div>';
      return '<div class="page narrow claim fade-in"><span class="eyebrow">Invitation</span><h1>' + esc(amb ? amb.name : 'A TDS ambassador') + ' registered your MUN</h1><p class="lead">Confirm the details, check your CNIC and accept the payout terms. Nothing is published until you confirm and an admin accepts it.</p>' +
        (m ? Sh.card('The MUN', Sh.munRow(m, UI.st('mun', m.status)) + '<dl class="dl"><dt>Venue</dt><dd>' + esc(m.venue) + ', ' + esc(m.city) + '</dd><dt>Fee</dt><dd>' + DS.money(m.fee) + ' per seat</dd><dt>Committees</dt><dd>' + m.committees.map(function (c) { return c.code; }).join(', ') + '</dd></dl>') : '') +
        Sh.card('Create your host account', '<form data-form="claim" data-code="' + esc(h.claimCode) + '" novalidate><div class="row2">' + UI.field({ label: 'Name', name: 'name', value: h.name }) + UI.field({ label: 'Mobile number', name: 'phone', value: h.phone }) + '</div><div class="row2">' + UI.field({ label: 'New password (8+ characters)', name: 'pw', type: 'password' }) + UI.field({ label: 'Confirmation code', name: 'otp', ph: '123456', hint: 'Demo code: ' + DS.Auth.OTP }) + '</div><div class="form-actions"><button class="btn-brand slim" type="submit">Create account and review MUN</button><button class="btn-line" type="button" data-act="claim-decline" data-code="' + esc(h.claimCode) + '">Decline this MUN</button></div></form>') + '</div>';
    } });
  App.form('claim', function (d, f) {
    var bad = false;
    if ((d.pw || '').length < 8) { UI.fieldErr(f, 'pw', 'Use at least 8 characters.'); bad = true; }
    if (d.otp !== DS.Auth.OTP) { UI.fieldErr(f, 'otp', 'That code is not right (demo: ' + DS.Auth.OTP + ').'); bad = true; }
    if (!DS.phoneOk(d.phone)) { UI.fieldErr(f, 'phone', 'Enter a valid mobile number.'); bad = true; }
    if (bad) return;
    var h = Store.claimHost(f.dataset.code, { password: d.pw }); h.phone = d.phone; h.name = d.name || h.name; Store.save();
    Store.loginAs(h.id); DS.Header.sync();
    var m = Store.hostMuns(h.id).filter(function (x) { return x.status === 'awaiting_host'; })[0];
    UI.toast('Account created. Review the MUN to confirm it.'); App.go(m ? 'host/muns/review/' + m.id : 'host');
  });
  App.act('claim-decline', function (el) {
    var h = Store.hostByCode(el.dataset.code), m = h && Store.hostMuns(h.id).filter(function (x) { return x.status === 'awaiting_host'; })[0]; if (!m) return;
    declineModal(m.id);
  });
  function declineModal(id) {
    UI.modal.open('<h2 class="m-title sm">Decline this MUN?</h2><p class="m-text">The ambassador is told and can look for another MUN. No account is charged.</p><form data-form="host-decline" data-id="' + id + '" novalidate>' + UI.field({ label: 'Reason (shared with the ambassador)', name: 'reason', type: 'textarea', rows: 3 }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-danger" type="submit">Decline MUN</button></div></form>', { size: 'sm' });
  }
  App.form('host-decline', function (d, f) {
    if ((d.reason || '').length < 5) { UI.fieldErr(f, 'reason', 'Add a short reason.'); return; }
    Store.hostDecline(f.dataset.id, d.reason); UI.modal.close(); UI.toast('MUN declined. The ambassador has been told.');
    var me = Store.me(); if (me && me.role === 'host') App.go('host/muns'); else App.go('');
  });

  function isLive(m) { return !!m && m.status === 'accepted' && DS.parse(m.end) >= DS.today; }
  function items(u) {
    var m = Store.managedMun(u), live = !!m && m.status === 'accepted', owner = Store.isOwner(u), can = function (p) { return Store.hostCan(u, p); };
    var out = [{ id: '', label: 'Overview', icon: 'dashboard' }];
    if (owner) { var act = Store.hostMuns(u.id).filter(function (x) { return x.status === 'revision' || x.status === 'awaiting_host' || x.status === 'rejected'; }).length; out.push({ id: 'muns', label: 'My MUNs', icon: 'list', badge: act || '' }); }
    if (live) {
      if (can('details')) out.push({ id: 'details', label: 'Details', icon: 'info' });
      if (can('delegates')) out.push({ id: 'delegates', label: 'Delegates', icon: 'users' });
      if (can('committees')) out.push({ id: 'committees', label: 'Committees', icon: 'list' });
      if (can('payments')) out.push({ id: 'payments', label: 'Payments', icon: 'wallet' });
      if (can('attendance')) out.push({ id: 'attendance', label: 'Attendance', icon: 'scan' });
      if (owner) out.push({ id: 'team', label: 'Team', icon: 'userplus' });
      if (can('messages')) out.push({ id: 'teaminbox', label: 'MUN inbox', icon: 'mail', badge: Store.teamUnread(m.id) || '' });
    }
    if (owner) { out.push({ id: 'payouts', label: 'Payouts', icon: 'bank' }); if (u.cnic.status !== 'verified') out.push({ id: 'verify', label: 'Verification', icon: 'idcard', badge: u.cnic.status === 'none' || u.cnic.status === 'rejected' ? '!' : '' }); out.push(Sh.inboxItem(u)); }
    if (!owner && !live) out.push(Sh.inboxItem(u));
    if (owner || can('complaints')) out.push({ id: 'complaints', label: 'Complaints', icon: 'flag' });
    if (!owner && can('messages') === false && Store.userThreads(u).length && out.indexOf(Sh.inboxItem(u)) < 0) { }
    out.push({ id: 'settings', label: 'Settings', icon: 'sliders' });
    return out;
  }
  function noAccess() { return Sh.head('No access', '') + UI.banner('warn', 'Not part of your permissions', 'Ask the host to change what you can open.'); }
  function needLive(m) { return !m || m.status !== 'accepted' ? UI.banner('info', 'Not live yet', 'This area opens once the MUN is accepted by the platform.') : ''; }

  function overview(u) {
    var owner = Store.isOwner(u), cm = Store.managedMun(u), muns = Store.hostMuns(u.id);
    var h = Sh.head('Hello, ' + esc(u.name.split(' ')[0]), cm ? esc(cm.name) + (owner ? '' : ' · MUN team') : 'Add your first MUN to get started.', owner && !cm ? '<button class="btn-brand slim" data-nav="host/muns/new">' + icon('plus') + 'Add a MUN</button>' : '');
    if (!cm) return h + Sh.card('', UI.empty('list', 'No MUN yet', 'Add a MUN. It goes live after admin review.', '<button class="btn-dark" data-nav="host/muns/new">Add a MUN</button>'));
    if (owner) {
      var cn = u.cnic.status, anyPending = cm.status === 'pending', live = cm.status === 'accepted';
      var steps = [['Phone confirmed', u.phoneVerified, ''], ['CNIC submitted', cn === 'submitted' || cn === 'verified', 'host/verify'], ['CNIC verified by admin', cn === 'verified', cn === 'rejected' ? 'host/verify' : ''], ['MUN added and submitted', cm.status !== 'draft' && cm.status !== 'awaiting_host', 'host/muns/edit/' + cm.id], ['Admin accepted the MUN', live, ''], ['Live: delegates can register', live, '']];
      var done = steps.filter(function (x) { return x[1]; }).length;
      if (done < steps.length) h += Sh.card('Get your MUN live <span class="st st-purple">' + done + ' of ' + steps.length + '</span>', '<ol class="check-list">' + steps.map(function (x) { return '<li class="' + (x[1] ? 'ok' : '') + '"><span>' + (x[1] ? icon('check') : '') + '</span>' + (x[2] && !x[1] ? '<a href="#' + x[2] + '" data-nav="' + x[2] + '">' + x[0] + '</a>' : x[0]) + '</li>'; }).join('') + '</ol>');
      if (cm.status === 'revision' || cm.status === 'rejected' || cm.status === 'awaiting_host') h += UI.banner(cm.status === 'awaiting_host' ? 'info' : 'warn', cm.status === 'awaiting_host' ? 'Complete “' + cm.name + '”' : (cm.status === 'revision' ? 'Revision required: ' : 'Not accepted: ') + cm.name, esc(cm.status === 'awaiting_host' ? 'An ambassador started this MUN. Add the details, then confirm or decline it.' : cm.reason), '<button class="btn-dark sm" data-nav="host/muns/' + (cm.status === 'awaiting_host' ? 'review/' : 'edit/') + cm.id + '">' + (cm.status === 'awaiting_host' ? 'Review' : 'Edit and resubmit') + '</button>');
    }
    if (cm.status !== 'accepted') return h + Sh.card('Your MUN', Sh.munRow(cm, UI.st('mun', cm.status)));
    var seats = Store.paidSeats(cm.id), att = Store.attendance(cm.id), money = Store.owed(cm), s = Store.munSeats(cm), unread = Store.teamUnread(cm.id);
    h += '<div class="kpis">' + UI.kpi('Delegates', seats.length, 'of ' + s.total + ' seats') + (Store.hostCan(u, 'payments') ? UI.kpi('Collected', DS.money(money.collected), 'all time') : '') + UI.kpi('Present', att.present + ' / ' + att.registered, 'QR check-ins') + (Store.hostCan(u, 'messages') ? UI.kpi('MUN inbox', unread, unread ? 'waiting for a reply' : 'all answered') : '') + '</div>';
    if (Store.hostCan(u, 'delegates') || owner) h += '<div class="chart-grid">' + Sh.card('Registrations, last 30 days', Sh.barChart(Store.regSeries(cm.id, 30).map(function (x) { return { label: DS.fmtShort(x.day), v: x.n }; }), 'seats registered')) + Sh.card('Seats filled per committee', Sh.hbars(Store.committeeFill(cm).map(function (c) { return { label: c.code, v: c.used, max: c.total }; })) + '<p class="pc-p muted">Only you and your team see these numbers.</p>') + '</div>';
    h += Sh.card('Your MUN', Sh.munRow(cm, UI.st('mun', cm.status)) + '<div class="row-btns"><button class="btn-line sm" data-nav="mun/' + cm.id + '">Public page</button>' + (Store.hostCan(u, 'attendance') ? '<button class="btn-dark sm" data-nav="scan/' + cm.id + '">' + icon('scan') + 'Open scanner</button>' : '') + '</div>');
    if (owner) {
      var team = Store.teamOf(cm);
      h += Sh.card('Your team <span class="st st-gray">' + team.length + '</span>', team.length ? team.map(function (t) { return '<div class="crow"><div><b>' + esc(t.name) + '</b><small>' + Store.HOST_PERMS.filter(function (p) { return t.perms && t.perms[p[0]]; }).map(function (p) { return p[1]; }).join(', ') + '</small></div></div>'; }).join('') : '<p class="pc-p">Nobody else manages this MUN yet.</p>', { right: '<button class="lnk" data-nav="host/team">Manage team</button>' });
    }
    return h;
  }

  function munList(u) {
    var all = Store.hostMuns(u.id), cur = all.filter(Store.isActiveMun), past = all.filter(function (m) { return !Store.isActiveMun(m); }), busy = Store.hostBusy(u.id);
    function row(m) {
      var act = m.status === 'revision' || m.status === 'rejected' || m.status === 'draft' ? '<button class="btn-dark sm" data-nav="host/muns/edit/' + m.id + '">Edit and resubmit</button>' : m.status === 'awaiting_host' ? '<button class="btn-dark sm" data-nav="host/muns/review/' + m.id + '">Review</button>' : '';
      return '<div class="mrow-w">' + Sh.munRow(m, UI.st('mun', m.status)) + '<div class="mr-btns">' + act + '<button class="btn-line sm" data-nav="host/muns/' + m.id + '">Open</button></div></div>' + (m.reason && m.status !== 'accepted' ? '<div class="reason">' + icon('info') + '<span>' + esc(m.reason) + '</span></div>' : '');
    }
    return Sh.head('My MUNs', 'You can run one MUN at a time. The one that is running is the one you manage.', busy ? '' : '<button class="btn-brand slim" data-nav="host/muns/new">' + icon('plus') + 'Add a MUN</button>') +
      (busy ? UI.banner('info', 'One MUN at a time', '“' + esc(busy.name) + '” is still running, so you can add your next MUN after it ends.') : '') +
      Sh.card('Ongoing', cur.length ? '<div class="flush-in">' + cur.map(row).join('') + '</div>' : UI.empty('list', 'No ongoing MUN', 'Add a MUN to get started.', '<button class="btn-dark" data-nav="host/muns/new">Add a MUN</button>')) +
      (past.length ? Sh.card('Finished or closed', '<div class="flush-in">' + past.map(row).join('') + '</div>') : '');
  }
  function munDetail(u, id) {
    var m = Store.munById(id); if (!m || m.hostId !== u.id) return Sh.notFound('MUN');
    var h = Sh.head(esc(m.name), esc(m.city) + ' · ' + DS.range(m.start, m.end), UI.st('mun', m.status) + (m.status === 'accepted' ? '<button class="btn-line sm" data-nav="mun/' + m.id + '">Public page</button>' : '') + (m.status === 'revision' || m.status === 'rejected' || m.status === 'draft' ? '<button class="btn-dark sm" data-nav="host/muns/edit/' + m.id + '">Edit and resubmit</button>' : ''));
    if (m.status === 'revision' || m.status === 'rejected') h += UI.banner('warn', m.status === 'revision' ? 'Revision required' : 'Not accepted', esc(m.reason));
    if (m.status === 'pending') h += UI.banner('info', 'Waiting for admin review', 'You will get the decision in your Messages.');
    if (m.status === 'accepted' && isLive(m)) return h + UI.banner('success', 'This is your live MUN', 'Use the sections on the left to manage it.') + '<button class="btn-dark" data-nav="host/delegates">Manage delegates</button>';
    return h + Sh.card('Details', '<dl class="dl"><dt>Venue</dt><dd>' + esc(m.venue) + '</dd><dt>Committees</dt><dd>' + m.committees.map(function (c) { return esc(c.code); }).join(', ') + '</dd><dt>Seats</dt><dd>' + Store.munSeats(m).total + '</dd></dl>');
  }

  function detailsPage(u, m) {
    return Sh.head('Details', 'What delegates see about your MUN.') + needLive(m) +
      '<div class="two-col"><section class="pcard"><div class="pc-h"><h2>MUN details</h2></div><form data-form="hd-details" data-id="' + m.id + '" novalidate>' + UI.field({ label: 'MUN name', name: 'name', value: m.name }) + UI.field({ label: 'Venue', name: 'venue', value: m.venue }) +
      '<div class="row2">' + UI.field({ label: 'Start date', type: 'date', name: 'start', value: m.start }) + UI.field({ label: 'End date', type: 'date', name: 'end', value: m.end }) + '</div><div class="row2">' + UI.field({ label: 'Smallest delegation', type: 'number', name: 'delMin', value: m.delMin, attrs: 'min="2"' }) + UI.field({ label: 'Largest delegation', type: 'number', name: 'delMax', value: m.delMax, attrs: 'min="2"' }) + '</div>' +
      '<div class="row2">' + UI.field({ label: 'MUN logo', type: 'file', name: 'logo', accept: 'image/*', hint: 'Square works best. Shown on cards and your MUN page.' }) + UI.field({ label: 'Cover picture', type: 'file', name: 'image', accept: 'image/*', hint: 'Wide picture shown on cards and at the top of your page.' }) + '</div><div class="form-actions"><button class="btn-brand slim" type="submit">Save details</button></div></form></section>' +
      '<section class="pcard"><div class="pc-h"><h2>Preview</h2></div><div class="det-prev">' + Art.logoImg(m, 'prev-logo') + (m.image ? '<img alt="" src="' + esc(m.image) + '">' : Art.svg(m.scene, m.hue, m.id, 0, '')) + '</div><dl class="dl"><dt>Name</dt><dd>' + esc(m.name) + '</dd><dt>Dates</dt><dd>' + DS.range(m.start, m.end) + '</dd><dt>Venue</dt><dd>' + esc(m.venue) + ', ' + esc(m.city) + '</dd></dl></section></div>';
  }
  App.form('hd-details', function (d, f) {
    var u = Store.me(); if (!Store.hostCan(u, 'details')) return;
    if ((d.name || '').length < 4) return UI.fieldErr(f, 'name', 'Enter the MUN name.');
    if (d.end < d.start) return UI.fieldErr(f, 'end', 'The end date is before the start date.');
    var mn = Number(d.delMin), mx = Number(d.delMax); if (!(mn >= 2 && mx >= mn)) return UI.fieldErr(f, 'delMax', 'The largest delegation must be at least the smallest (2 or more).');
    var go = function (img, logo) { Store.setMunDetails(f.dataset.id, { name: d.name, venue: d.venue, start: d.start, end: d.end, delMin: mn, delMax: mx, image: img, logo: logo }, u.id); UI.toast('Details saved'); App.refresh(); };
    shrink(d.image_file, 1200, function (img) { shrink(d.logo_file, 256, function (logo) { go(img || '', logo || ''); }); });
  });

  function seatsFor(m) { var q = (UI.get('hd.q', '') || '').toLowerCase(), c = UI.get('hd.c', ''); return Store.seatsOfMun(m.id).filter(function (s) { return (!c || s.committee === c) && (!q || (s.name + ' ' + s.portfolio + ' ' + s.committee + ' ' + s.institution).toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }); }
  function delTable(m, vis) {
    var sel = UI.get('hd.sel', {});
    var typeOf = function (s) { var rg = Store.regById(s.regId); return rg.type === 'delegation' ? 'Delegation' : (rg.payerName === s.name && rg.paymentId && Store.db().payments.filter(function (p) { return p.id === rg.paymentId; })[0].method === 'manual' ? 'Added by you' : 'Individual'); };
    return UI.table([
      { h: '<input type="checkbox" data-chg="hd-selall" aria-label="Select all shown">', cls: 'c-sel', c: function (s) { return '<input type="checkbox" data-chg="hd-sel" data-id="' + s.id + '" aria-label="Select ' + esc(s.name) + '"' + (UI.get('hd.sel', {})[s.id] ? ' checked' : '') + '>'; } },
      { h: 'Delegate', c: function (s) { return '<div class="cell2"><b class="ell">' + esc(s.name) + '</b><small class="blk nocopy ell">' + esc(s.email || 'no email') + '</small></div>'; } },
      { h: 'Institution', c: function (s) { return '<div class="cell2"><span class="ell" title="' + esc(s.institution) + '">' + esc(s.institution) + '</span><small class="blk ell">' + typeOf(s) + '</small></div>'; } },
      { h: 'Allotment', c: function (s) { return '<div class="cell2"><span class="ell"><span class="code sm">' + esc(s.committee) + '</span></span><small class="blk ell">' + esc(s.portfolio) + '</small></div>'; } },
      { h: 'Payment', c: function (s) { var i = Store.seatInfo(s); return UI.st('pay', i.pay ? i.pay.status : 'pending'); } },
      { h: '', c: function (s) { return '<div class="row-acts"><button class="btn-line sm" data-act="hd-allot" data-id="' + s.id + '">Change</button><button class="ico-btn sm-i" data-act="hd-msg" data-id="' + s.id + '" aria-label="Message ' + esc(s.name) + '" title="Message">' + icon('mail') + '</button></div>'; } }
    ], vis.slice(0, 150), { cls: 'fit del-t', emptyTitle: 'No delegates match', emptyText: 'Try another search.' });
  }
  function delegatesPage(u, m) {
    var cs = Store.committeeStats(m), seats = Store.seatsOfMun(m.id);
    return Sh.head('Delegates', 'Everyone seated at ' + esc(m.name) + '.', '<button class="btn-brand slim" data-act="hd-add">' + icon('plus') + 'Add delegate</button><button class="btn-line sm" data-act="hd-msg-all">' + icon('mail') + 'Message everyone</button><button class="btn-line sm" data-act="hd-csv">' + icon('download') + 'CSV</button><button class="btn-line sm" data-act="hd-pdf">' + icon('file') + 'PDF</button>') + needLive(m) +
      '<div class="kpis">' + UI.kpi('Delegates', seats.length, '') + UI.kpi('Delegations', Store.modeCounts(m.id).delegations, Store.modeCounts(m.id).delegation + ' delegates') + UI.kpi('Individuals', Store.modeCounts(m.id).individual, '') + '</div>' +
      Sh.card('Registered per committee', '<div class="chipbar">' + cs.map(function (c) { return '<span class="chipc"><b>' + esc(c.code) + '</b> ' + c.taken + ' / ' + c.total + '</span>'; }).join('') + '</div><p class="pc-p muted">Delegates never see these numbers.</p>') +
      Sh.card('All delegates <span class="st st-gray">' + seats.length + '</span>', '<div class="bulkbar" id="hd-bulk" hidden></div><div class="toolbar"><div class="search-in">' + icon('search') + '<input data-inp="hd-q" value="' + esc(UI.get('hd.q', '')) + '" placeholder="Search name, committee, portfolio" aria-label="Search delegates"></div><select data-chg="hd-c" aria-label="Committee">' + [['', 'All committees']].concat(m.committees.map(function (c) { return [c.code, c.code]; })).map(function (o) { return '<option value="' + esc(o[0]) + '"' + (UI.get('hd.c', '') === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div><div class="scrollbox" id="hd-table">' + delTable(m, seatsFor(m)) + '</div><p class="pc-p muted">Contact details are visible here but cannot be copied or exported. Only super admins hold them.</p>');
  }
  function bulkSync() {
    var b = $('#hd-bulk'); if (!b) return; var n = Object.keys(UI.get('hd.sel', {})).filter(function (k) { return UI.get('hd.sel', {})[k]; }).length;
    b.hidden = !n; b.innerHTML = '<b>' + n + ' selected</b><button class="btn-brand sm" data-act="hd-bulk-msg">' + icon('mail') + 'Message selected</button><button class="btn-line sm" data-act="hd-bulk-csv">' + icon('download') + 'CSV of selected</button><button class="lnk" data-act="hd-bulk-clear">Clear</button>';
  }
  function selIds() { var s = UI.get('hd.sel', {}); return Object.keys(s).filter(function (k) { return s[k]; }); }
  App.chg('hd-sel', function (el) { var s = UI.get('hd.sel', {}); s[el.dataset.id] = el.checked; UI.set('hd.sel', s); bulkSync(); });
  App.chg('hd-selall', function (el) { var m = Store.managedMun(Store.me()), s = UI.get('hd.sel', {}); seatsFor(m).slice(0, 150).forEach(function (x) { s[x.id] = el.checked; }); UI.set('hd.sel', s); $$('#hd-table input[data-chg="hd-sel"]').forEach(function (i) { i.checked = el.checked; }); bulkSync(); });
  App.act('hd-bulk-clear', function () { UI.set('hd.sel', {}); $$('#hd-table input[type=checkbox]').forEach(function (i) { i.checked = false; }); bulkSync(); });
  App.act('hd-bulk-msg', function () { var m = Store.managedMun(Store.me()), ids = selIds(); if (ids.length) msgModal(m, ids, ids.length + ' selected delegates'); });
  App.act('hd-bulk-csv', function () {
    var m = Store.managedMun(Store.me()), rows = [['Name', 'Institution', 'Committee', 'Portfolio']];
    selIds().forEach(function (id) { var s = Store.seatById(id); if (s) rows.push([s.name, s.institution, s.committee, s.portfolio]); });
    UI.download('selected-delegates-' + m.id + '.csv', UI.csv(rows)); UI.toast('Exported ' + (rows.length - 1) + ' delegates without contact details');
  });
  App.inp('hd-q', function (el) { UI.set('hd.q', el.value); var m = Store.managedMun(Store.me()); $('#hd-table').innerHTML = delTable(m, seatsFor(m)); bulkSync(); });
  App.chg('hd-c', function (el) { UI.set('hd.c', el.value); var m = Store.managedMun(Store.me()); $('#hd-table').innerHTML = delTable(m, seatsFor(m)); });
  function freeOpts(m, code, keepSeat) {
    var c = m.committees.filter(function (x) { return x.code === code; })[0], tk = Store.takenMap(m.id);
    return '<option value="">Choose a portfolio</option>' + (c ? c.portfolios.filter(function (p) { var t = tk[code + '|' + p]; return !t || (keepSeat && t.id === keepSeat); }).map(function (p) { return '<option>' + esc(p) + '</option>'; }).join('') : '');
  }
  function comSelect(m, name, sel) { return '<select name="' + name + '" data-chg="hd-com"><option value="">Choose a committee</option>' + m.committees.map(function (c) { return '<option value="' + esc(c.code) + '"' + (c.code === sel ? ' selected' : '') + '>' + esc(c.code) + ' · ' + esc(c.name) + '</option>'; }).join('') + '</select>'; }
  App.chg('hd-com', function (el) { var m = Store.managedMun(Store.me()), f = el.closest('form'), pf = f.querySelector('[name="portfolio"]'); pf.innerHTML = freeOpts(m, el.value, f.dataset.seat || null); });
  App.act('hd-add', function () {
    var m = Store.managedMun(Store.me());
    UI.modal.open('<h2 class="m-title sm">Add a delegate</h2><p class="m-text">Add someone by hand, even after the MUN has started. You choose their seat and what they paid.</p><form data-form="hd-add" novalidate>' + UI.field({ label: 'Full name', name: 'name' }) + '<div class="row2">' + UI.field({ label: 'Email', name: 'email', type: 'email', hint: 'Optional' }) + UI.field({ label: 'Mobile', name: 'phone' }) + '</div>' + UI.field({ label: 'Institution', name: 'institution' }) +
      '<div class="row2"><div class="field"><label>Committee</label>' + comSelect(m, 'committee') + '<small class="ferr" data-err="committee" hidden></small></div><div class="field"><label>Portfolio</label><select name="portfolio"><option value="">Pick a committee first</option></select><small class="ferr" data-err="portfolio" hidden></small></div></div>' + UI.field({ label: 'Amount paid (Rs)', name: 'amount', type: 'number', value: m.fee, hint: 'Any amount. Use 0 for a free seat.' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Add delegate</button></div></form>', { size: 'md' });
  });
  App.form('hd-add', function (d, f) {
    var u = Store.me(), m = Store.managedMun(u), bad = false;
    if ((d.name || '').length < 2) { UI.fieldErr(f, 'name', 'Enter a name.'); bad = true; }
    if (d.email && !DS.emailOk(d.email)) { UI.fieldErr(f, 'email', 'Enter a valid email.'); bad = true; }
    if (!d.committee) { UI.fieldErr(f, 'committee', 'Choose a committee.'); bad = true; }
    if (!d.portfolio) { UI.fieldErr(f, 'portfolio', 'Choose a portfolio.'); bad = true; }
    if (bad) return;
    var r = Store.hostAddDelegate(m.id, d, u.id); if (!r.ok) return UI.toast(r.error, 'warn');
    UI.modal.close(); UI.toast('Delegate added'); App.refresh();
  });
  App.act('hd-allot', function (el) {
    var m = Store.managedMun(Store.me()), s = Store.seatById(el.dataset.id);
    UI.modal.open('<h2 class="m-title sm">Change allotment</h2><p class="m-text">' + esc(s.name) + ' is now in <b>' + esc(s.committee) + ' · ' + esc(s.portfolio) + '</b>. They are told about the change.</p><form data-form="hd-allot" data-seat="' + s.id + '" novalidate><div class="field"><label>Committee</label>' + comSelect(m, 'committee', s.committee) + '</div><div class="field"><label>Portfolio</label><select name="portfolio">' + freeOpts(m, s.committee, s.id) + '</select><small class="ferr" data-err="portfolio" hidden></small></div><div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Save</button></div></form>', { size: 'sm' });
  });
  App.form('hd-allot', function (d, f) {
    if (!d.portfolio) return UI.fieldErr(f, 'portfolio', 'Choose a portfolio.');
    Store.undoMark('allotment'); var r = Store.changeAllotment(f.dataset.seat, d.committee, d.portfolio, Store.me().id); if (!r.ok) return UI.toast(r.error, 'warn');
    UI.modal.close(); UI.toastUndo('Allotment changed'); App.refresh();
  });
  function msgModal(m, seatIds, who) {
    var tpl = 'Dear delegate,\n\n\n\nRegards,\n' + m.name + ' team';
    UI.modal.open('<h2 class="m-title sm">Message ' + esc(who) + '</h2><p class="m-text">Fully editable. It arrives in their Messages, and they can reply to the MUN team.</p><form data-form="hd-msg" data-seats="' + esc(seatIds.join(',')) + '" novalidate>' + UI.field({ label: 'Subject', name: 'subject', value: 'A note from ' + m.name }) + UI.field({ label: 'Message', name: 'text', type: 'textarea', rows: 7, value: tpl }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">' + icon('send') + 'Send</button></div></form>', { size: 'md' });
  }
  App.act('hd-msg', function (el) { var m = Store.managedMun(Store.me()), s = Store.seatById(el.dataset.id); msgModal(m, [s.id], s.name); });
  App.act('hd-msg-all', function () { var m = Store.managedMun(Store.me()), ids = Store.paidSeats(m.id).map(function (s) { return s.id; }); msgModal(m, ids, 'all ' + ids.length + ' delegates'); });
  App.form('hd-msg', function (d, f) {
    if ((d.subject || '').length < 3) return UI.fieldErr(f, 'subject', 'Add a subject.');
    if ((d.text || '').trim().length < 5) return UI.fieldErr(f, 'text', 'Write your message.');
    var u = Store.me(), m = Store.managedMun(u), n = Store.sendCustom(m.id, f.dataset.seats.split(','), d.subject, d.text, u.id);
    UI.modal.close(); UI.toast('Sent to ' + n + ' delegate' + (n === 1 ? '' : 's')); App.refresh();
  });
  App.act('hd-csv', function () {
    var m = Store.managedMun(Store.me()), rows = [['Name', 'Institution', 'Committee', 'Portfolio', 'Payment']];
    Store.seatsOfMun(m.id).forEach(function (s) { var i = Store.seatInfo(s); rows.push([s.name, s.institution, s.committee, s.portfolio, i.pay ? UI.stLabel('pay', i.pay.status) : 'Pending']); });
    UI.download('delegates-' + m.id + '.csv', UI.csv(rows)); UI.toast('Exported without contact details');
  });
  App.act('hd-pdf', function () {
    var m = Store.managedMun(Store.me()), rows = Store.seatsOfMun(m.id).map(function (s) { return [s.name, s.institution, s.committee, s.portfolio]; });
    DS.Pdf.report('Delegates - ' + m.name, DS.range(m.start, m.end), ['Name', 'Institution', 'Committee', 'Portfolio'], rows, [3, 3, 1.4, 2.4]).save('delegates-' + m.id + '.pdf');
  });

  function committeesPage(u, m) {
    var cs = Store.committeeStats(m);
    return Sh.head('Committees', 'Rename them, add new ones, and give each its own seats.', '<button class="btn-brand slim" data-act="hc-add">' + icon('plus') + 'Add committee</button>') + needLive(m) +
      Sh.card('Registered per committee', UI.table([{ h: 'Committee', c: function (c) { var cc = m.committees.filter(function (x) { return x.code === c.code; })[0]; return (cc.image ? '<img class="com-thumb" alt="" src="' + esc(cc.image) + '">' : '') + '<span class="code sm">' + esc(c.code) + '</span> <b>' + esc(c.name) + '</b><small class="blk">' + esc(cc.topic || '') + '</small>'; } }, { h: 'Registered', c: function (c) { return '<div class="cap">' + UI.bar(c.total ? c.taken / c.total * 100 : 0) + '<small>' + c.taken + ' of ' + c.total + ' seats</small></div>'; } }, { h: 'Left', cls: 'num', c: function (c) { return c.left; } }, { h: '', c: function (c) { return '<button class="btn-line sm" data-act="hc-edit" data-v="' + esc(c.code) + '">Edit</button> <button class="btn-line sm" data-act="hc-seats" data-v="' + esc(c.code) + '">Add seats</button>' + (c.taken ? '' : ' <button class="btn-line sm" data-act="hc-del" data-v="' + esc(c.code) + '">Remove</button>'); } }], cs)) +
      '<p class="pc-p muted">Tip: to split UNCSW into two rooms, rename it “UNCSW A” and add a second committee “UNCSW B”. Delegates never see how many have registered.</p>';
  }
  function shrink(file, max, cb) {
    if (!file || !file.size) return cb(null);
    var fr = new FileReader(); fr.onerror = function () { cb(null); };
    fr.onload = function () { var im = new Image(); im.onerror = function () { UI.toast('That file is not a picture.', 'warn'); cb(null); }; im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', 0.85)); }; im.src = String(fr.result); };
    fr.readAsDataURL(file);
  }
  DS.shrinkImg = shrink;
  function imgRead(file, cb) { if (file && file.size) { var fr = new FileReader(); fr.onload = function () { cb(String(fr.result).length < 400000 ? String(fr.result) : null); }; fr.readAsDataURL(file); } else cb(null); }
  App.act('hc-add', function () {
    UI.modal.open('<h2 class="m-title sm">Add a committee</h2><form data-form="hc-add" novalidate><div class="row2">' + UI.field({ label: 'Short code', name: 'code', ph: 'UNCSW B', max: 10 }) + UI.field({ label: 'Seats', name: 'seats', type: 'number', value: 20, attrs: 'min="1" max="120"' }) + '</div>' + UI.field({ label: 'Name', name: 'name' }) + UI.field({ label: 'Description', name: 'topic', type: 'textarea', rows: 3 }) + UI.field({ label: 'Seat names (optional, one per line)', name: 'names', type: 'textarea', rows: 3, hint: 'Leave empty for numbered seats.' }) + UI.field({ label: 'Image (optional)', name: 'image', type: 'file', accept: 'image/*' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Add</button></div></form>', { size: 'md' });
  });
  App.form('hc-add', function (d, f) {
    var u = Store.me(), m = Store.managedMun(u);
    imgRead(d.image_file, function (img) {
      var r = Store.addCommittee(m.id, { code: d.code, name: d.name, topic: d.topic, seats: d.seats, portfolios: (d.names || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean), image: img }, u.id);
      if (!r.ok) return UI.toast(r.error, 'warn'); UI.modal.close(); UI.toast('Committee added'); App.refresh();
    });
  });
  App.act('hc-edit', function (el) {
    var m = Store.managedMun(Store.me()), c = m.committees.filter(function (x) { return x.code === el.dataset.v; })[0];
    UI.modal.open('<h2 class="m-title sm">Edit ' + esc(c.code) + '</h2><form data-form="hc-edit" data-code="' + esc(c.code) + '" novalidate>' + UI.field({ label: 'Short code', name: 'code', value: c.code, max: 10 }) + UI.field({ label: 'Name', name: 'name', value: c.name }) + UI.field({ label: 'Description', name: 'topic', type: 'textarea', rows: 3, value: c.topic }) + UI.field({ label: 'New image (optional)', name: 'image', type: 'file', accept: 'image/*' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Save</button></div></form>', { size: 'sm' });
  });
  App.form('hc-edit', function (d, f) {
    var u = Store.me(), m = Store.managedMun(u);
    imgRead(d.image_file, function (img) { var r = Store.updateCommittee(m.id, f.dataset.code, { code: d.code, name: d.name, topic: d.topic, image: img }, u.id); if (!r.ok) return UI.toast(r.error, 'warn'); UI.modal.close(); UI.toast('Committee saved'); App.refresh(); });
  });
  App.act('hc-seats', function (el) {
    UI.modal.open('<h2 class="m-title sm">Add seats to ' + esc(el.dataset.v) + '</h2><form data-form="hc-seats" data-code="' + esc(el.dataset.v) + '" novalidate>' + UI.field({ label: 'Seat names, one per line', name: 'names', type: 'textarea', rows: 6, ph: 'Argentina\nBelgium\nCanada' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Add seats</button></div></form>', { size: 'sm' });
  });
  App.form('hc-seats', function (d, f) {
    var u = Store.me(), m = Store.managedMun(u), n = Store.addPortfolios(m.id, f.dataset.code, (d.names || '').split('\n'), u.id);
    if (!n) return UI.fieldErr(f, 'names', 'Add at least one new seat name.'); UI.modal.close(); UI.toast(n + ' seat' + (n > 1 ? 's' : '') + ' added'); App.refresh();
  });
  App.act('hc-del', function (el) { var u = Store.me(), m = Store.managedMun(u); UI.confirm('Remove ' + el.dataset.v + '?', 'The committee and its empty seats are removed.', 'Remove', function () { var r = Store.removeCommittee(m.id, el.dataset.v, u.id); UI.toast(r.ok ? 'Committee removed' : r.error, r.ok ? '' : 'warn'); App.refresh(); }, true); });

  function paymentsPage(u, m) {
    var pays = Store.db().payments.filter(function (p) { return p.munId === m.id; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }), paid = pays.filter(function (p) { return p.status === 'paid'; }), col = paid.reduce(function (a, p) { return a + p.amount; }, 0), disc = paid.reduce(function (a, p) { return a + (p.discount || 0); }, 0);
    return Sh.head('Payments', 'What delegates have paid for ' + esc(m.name) + '.', '<button class="btn-line sm" data-act="hp-csv">' + icon('download') + 'CSV</button><button class="btn-line sm" data-act="hp-pdf">' + icon('file') + 'PDF</button>') + needLive(m) +
      '<div class="kpis">' + UI.kpi('Collected', DS.money(col), 'all time') + UI.kpi('Payments', paid.length, pays.length - paid.length + ' not completed') + UI.kpi('Referral discounts', DS.money(disc), 'given to delegates') + '</div>' +
      Sh.card('Referral codes', '<p class="pc-p">Codes you give to schools or partners take a percentage off at checkout.</p>' + (m.refCodes.length ? UI.table([{ h: 'Code', c: function (c) { return '<b>' + esc(c.code) + '</b>'; } }, { h: 'Discount', cls: 'num', c: function (c) { return c.pct + '%'; } }, { h: 'Used', cls: 'num', c: function (c) { return c.uses + (c.max ? ' / ' + c.max : ''); } }, { h: 'Status', c: function (c) { return c.off ? '<span class="st st-gray">Off</span>' : '<span class="st st-green">Active</span>'; } }, { h: '', c: function (c) { return '<button class="btn-line sm" data-act="hp-ref-toggle" data-v="' + esc(c.code) + '">' + (c.off ? 'Turn on' : 'Turn off') + '</button>'; } }], m.refCodes) : '') + '<form class="inline-form wrap" data-form="hp-ref"><input name="code" placeholder="Code, e.g. SCHOOL10" aria-label="Code"><input name="pct" type="number" min="1" max="90" placeholder="% off" aria-label="Percent off"><input name="max" type="number" min="0" placeholder="Max uses (0 = no limit)" aria-label="Max uses"><button class="btn-dark sm" type="submit">' + icon('plus') + 'Create code</button></form>') +
      Sh.card('Payments <span class="st st-gray">' + pays.length + '</span>', '<div class="scrollbox">' + UI.table([{ h: 'Date', c: function (p) { return DS.fmtStamp(p.at); } }, { h: 'Paid by', c: function (p) { return esc(p.payerName); } }, { h: 'Seats', cls: 'num', c: function (p) { return p.seats; } }, { h: 'Method', c: function (p) { return Sh.methodName(p.method); } }, { h: 'Code', c: function (p) { return esc(p.refCode || ''); } }, { h: 'Amount', cls: 'num', c: function (p) { return DS.money(p.amount); } }, { h: 'Status', c: function (p) { return UI.st('pay', p.status); } }], pays.slice(0, 200)) + '</div>');
  }
  App.form('hp-ref', function (d, f) {
    var u = Store.me(), r = Store.addRef(Store.managedMun(u).id, d.code, d.pct, d.max, u.id); if (!r.ok) return UI.toast(r.error, 'warn'); UI.toast('Code created'); App.refresh();
  });
  App.act('hp-ref-toggle', function (el) { Store.toggleRef(Store.managedMun(Store.me()).id, el.dataset.v); App.refresh(); });
  App.act('hp-csv', function () {
    var m = Store.managedMun(Store.me()), rows = [['Date', 'Paid by', 'Seats', 'Method', 'Code', 'Amount', 'Status']];
    Store.db().payments.filter(function (p) { return p.munId === m.id; }).forEach(function (p) { rows.push([p.at, p.payerName, p.seats, Sh.methodName(p.method), p.refCode || '', p.amount, UI.stLabel('pay', p.status)]); });
    UI.download('payments-' + m.id + '.csv', UI.csv(rows)); UI.toast('Payments exported');
  });
  App.act('hp-pdf', function () {
    var m = Store.managedMun(Store.me()), rows = Store.db().payments.filter(function (p) { return p.munId === m.id; }).map(function (p) { return [DS.fmtStamp(p.at), p.payerName, p.seats, Sh.methodName(p.method), DS.money(p.amount), UI.stLabel('pay', p.status)]; });
    DS.Pdf.report('Payments - ' + m.name, 'Collected', ['Date', 'Paid by', 'Seats', 'Method', 'Amount', 'Status'], rows, [2.4, 2.6, 0.8, 1.8, 1.6, 1.2]).save('payments-' + m.id + '.pdf');
  });

  var PRESETS = [['attendance', 'Attendance desk'], ['support', 'Complaints and messages'], ['finance', 'Payments only'], ['full', 'Everything']];
  var PRESET_KEYS = { attendance: ['attendance'], support: ['complaints', 'messages'], finance: ['payments'], full: null };
  App.act('perm-preset', function (el) {
    var f = el.closest('form'), keys = PRESET_KEYS[el.dataset.v];
    $$('input[type=checkbox][name^="perm-"]', f).forEach(function (i) { var k = i.name.slice(5); i.checked = keys === null ? true : keys.indexOf(k) >= 0; });
  });
  function teamPage(u, m) {
    var team = Store.teamOf(m);
    return Sh.head('Team', 'People who help you run ' + esc(m.name) + ', and exactly what each can open.') + needLive(m) +
      Sh.card('Team members <span class="st st-gray">' + team.length + '</span>', team.length ? team.map(function (t) {
        return '<div class="team-row"><div class="tr-h"><b>' + esc(t.name) + '</b><small>' + esc(t.email) + '</small><button class="btn-line sm" data-act="ht-remove" data-v="' + t.id + '">Remove</button></div><div class="presets">' + PRESETS.map(function (p) { return '<button type="button" class="chipb" data-act="ht-preset" data-u="' + t.id + '" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div><div class="perm-grid">' + Store.HOST_PERMS.map(function (p) { return '<label class="check sm"><input type="checkbox" data-chg="ht-perm" data-u="' + t.id + '" data-k="' + p[0] + '"' + (t.perms && t.perms[p[0]] ? ' checked' : '') + '><span>' + p[1] + '</span></label>'; }).join('') + '</div></div>';
      }).join('') : UI.empty('userplus', 'No team yet', 'Add someone and choose what they can see, like only Complaints and Messages.')) +
      Sh.card('Add a team member', '<form data-form="ht-add" novalidate><div class="row2">' + UI.field({ label: 'Full name', name: 'name' }) + UI.field({ label: 'Email', name: 'email', type: 'email' }) + '</div>' + UI.field({ label: 'Mobile', name: 'phone' }) + '<fieldset class="fs"><legend>They can open</legend><div class="presets">' + PRESETS.map(function (p) { return '<button type="button" class="chipb" data-act="perm-preset" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div><div class="perm-grid">' + Store.HOST_PERMS.map(function (p) { return '<label class="check sm"><input type="checkbox" name="perm-' + p[0] + '"><span>' + p[1] + '</span></label>'; }).join('') + '</div></fieldset><div class="form-actions"><button class="btn-brand slim" type="submit">Add member</button></div></form><p class="pc-p muted">They log in with their email and the temporary password <code>welcome1</code>.</p>');
  }
  App.chg('ht-perm', function (el) {
    var t = Store.userById(el.dataset.u), perms = Object.assign({}, t.perms); perms[el.dataset.k] = el.checked; Store.setTeamPerms(t.id, perms, Store.me().id); UI.toast('Permissions saved');
  });
  App.act('ht-preset', function (el) {
    var t = Store.userById(el.dataset.u), keys = PRESET_KEYS[el.dataset.v], perms = {}; Store.HOST_PERMS.forEach(function (p) { perms[p[0]] = keys === null ? true : keys.indexOf(p[0]) >= 0; });
    Store.undoMark('permissions'); Store.setTeamPerms(t.id, perms, Store.me().id); UI.toastUndo('Permissions set for ' + t.name); App.refresh();
  });
  App.act('ht-remove', function (el) { var t = Store.userById(el.dataset.v); UI.confirm('Remove ' + t.name + '?', 'They lose access to this MUN straight away.', 'Remove', function () { Store.undoMark('team member removed'); Store.removeTeam(t.id, Store.me().id); UI.toastUndo('Team member removed'); App.refresh(); }, true); });
  App.form('ht-add', function (d, f) {
    var u = Store.me(), m = Store.managedMun(u), bad = false;
    if ((d.name || '').length < 2) { UI.fieldErr(f, 'name', 'Enter a name.'); bad = true; }
    if (!DS.emailOk(d.email)) { UI.fieldErr(f, 'email', 'Enter a valid email.'); bad = true; }
    if (bad) return;
    var perms = {}; Store.HOST_PERMS.forEach(function (p) { perms[p[0]] = !!d['perm-' + p[0]]; });
    var r = Store.addTeam(m.id, { name: d.name, email: d.email, phone: d.phone, perms: perms }, u.id); if (!r.ok) return UI.fieldErr(f, 'email', r.error); UI.toast('Team member added'); App.refresh();
  });

  function review(u, id) {
    var m = Store.munById(id); if (!m || m.hostId !== u.id) return Sh.notFound('MUN');
    var amb = Store.userById(m.ambId), ready = (m.venue || '').length > 2 && m.committees.length && Number(m.fee) >= 500;
    if (m.status !== 'awaiting_host') return Sh.head('Review MUN', '') + UI.banner('info', 'Nothing to confirm', 'This MUN is “' + UI.stLabel('mun', m.status).toLowerCase() + '”.') + '<button class="btn-line" data-nav="host/muns/' + m.id + '">Open MUN</button>';
    return Sh.head('Confirm “' + esc(m.name) + '”', 'Started for you by ' + esc(amb ? amb.name : 'a TDS ambassador') + '.') +
      (ready ? '' : UI.banner('warn', 'Add the details first', 'The ambassador only set up the MUN. Add the venue, dates, fee and committees, then confirm it.', '<button class="btn-dark sm" data-nav="host/muns/edit/' + m.id + '">Add details</button>')) +
      Sh.card('Details', Sh.munRow(m, '') + '<dl class="dl"><dt>City</dt><dd>' + esc(m.city) + '</dd><dt>Venue</dt><dd>' + esc(m.venue || 'Not added yet') + '</dd><dt>Dates</dt><dd>' + DS.range(m.start, m.end) + '</dd><dt>Fee</dt><dd>' + (m.fee ? DS.money(m.fee) + ' per seat' : 'Not added yet') + '</dd><dt>Committees</dt><dd>' + (m.committees.length ? m.committees.map(function (c) { return esc(c.code) + ' (' + c.portfolios.length + ' seats)'; }).join(', ') : 'Not added yet') + '</dd><dt>Contact</dt><dd>' + esc(m.contact.name) + ' · ' + esc(m.contact.phone) + '</dd></dl>', { right: '<button class="lnk" data-nav="host/muns/edit/' + m.id + '">Change details</button>' }) +
      Sh.card('Your CNIC', '<p class="pc-p">The ambassador entered CNIC <b>' + DS.maskCnic(u.cnic.number) + '</b> for you. ' + UI.st('cnic', u.cnic.status) + '</p>' + (u.cnic.status === 'rejected' ? UI.banner('error', 'CNIC not verified', esc(u.cnic.reason)) : '') + '<button class="btn-line sm" data-nav="host/verify">Check or replace my CNIC</button>') +
      Sh.card('Payout terms', '<p class="pc-p">The platform collects payments and releases your money in instalments, by cash, cheque or bank transfer. A flat Rs 200 fee applies to each payout. Registration fees are not refundable.</p><form data-form="host-confirm" data-id="' + m.id + '" novalidate><label class="check"><input type="checkbox" name="ok"><span>The details above are correct and I accept the payout terms.</span></label><p class="ferr" data-err="ok" hidden></p><div class="form-actions"><button class="btn-brand slim" type="submit"' + (ready ? '' : ' disabled') + '>Confirm and send to admin</button><button class="btn-line" type="button" data-act="host-decline-open" data-id="' + m.id + '">Decline this MUN</button></div></form>');
  }
  App.form('host-confirm', function (d, f) {
    var u = Store.me(); if (!d.ok) { UI.fieldErr(f, 'ok', 'Tick the box to confirm.'); return; }
    var r = Store.submitMun(f.dataset.id, u.id); if (!r.ok) return UI.toast(r.error, 'warn'); UI.toast('Confirmed. Admin will review it now.'); App.go('host/muns/' + f.dataset.id);
  });
  App.act('host-decline-open', function (el) { declineModal(el.dataset.id); });

  var STEPS = ['Basics', 'Committees', 'Contact and payout', 'Review'];
  function shuffle(a, r) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function genCommittee(code, seats, salt) {
    var T = DS.COMMITTEES[code], r = DS.rng(DS.hash(code + salt)), pool;
    if (T.kind === 'country') { pool = shuffle(DS.COUNTRIES.slice(), r); }
    else if (T.kind === 'cabinet') pool = DS.CABINET.slice(); else if (T.kind === 'outlets') pool = DS.OUTLETS.slice(); else pool = DS.HOUSE.slice();
    var out = pool.slice(0, seats), n = 1;
    while (out.length < seats) out.push('Observer ' + (n++));
    return { code: code, name: T.name, topic: T.topic, portfolios: out };
  }
  Sh.genCommittee = genCommittee;
  function startWiz(id, byUser) {
    var m = id ? Store.munById(id) : null, w;
    if (m) {
      w = { id: m.id, name: m.name, city: m.city, venue: m.venue, start: m.start, end: m.end, fee: m.fee, delMin: m.delMin, delMax: m.delMax, about: m.about, modes: { individual: m.modes.indexOf('individual') >= 0, delegation: m.modes.indexOf('delegation') >= 0 }, committees: {}, cname: m.contact.name, cphone: m.contact.phone, cemail: m.contact.email, accept: false, step: 1 };
      m.committees.forEach(function (c) { w.committees[c.code] = { on: true, seats: c.portfolios.length }; });
    } else w = { id: null, name: '', city: '', venue: '', start: '', end: '', fee: 4000, delMin: 3, delMax: 10, about: '', modes: { individual: true, delegation: true }, committees: {}, cname: byUser.name, cphone: byUser.phone, cemail: byUser.email, accept: false, step: 1 };
    DS.draft.mw = w; return w;
  }
  function wizBody() {
    var w = DS.draft.mw, h = '';
    if (w.step === 1) {
      h = '<div class="row2">' + UI.field({ label: 'MUN name', bind: 'mw.name', name: 'name', ph: 'e.g. Seaview Model United Nations 2027' }) + UI.field({ label: 'City', type: 'select', bind: 'mw.city', name: 'city', options: [['', 'Choose a city']].concat(DS.CITIES.map(function (c) { return [c[0], c[0]]; })) }) + '</div>' +
        UI.field({ label: 'Venue', bind: 'mw.venue', name: 'venue', ph: 'Hall or institution and street' }) +
        '<div class="row3">' + UI.field({ label: 'Start date', type: 'date', bind: 'mw.start', name: 'start', attrs: 'min="' + DS.iso(DS.today) + '"' }) + UI.field({ label: 'End date', type: 'date', bind: 'mw.end', name: 'end', attrs: 'min="' + DS.iso(DS.today) + '"' }) + UI.field({ label: 'Fee per seat (Rs)', type: 'number', bind: 'mw.fee', name: 'fee', attrs: 'min="500" step="100"' }) + '</div>' +
        '<div class="row2">' + UI.field({ label: 'Smallest delegation', type: 'number', bind: 'mw.delMin', name: 'delMin', attrs: 'min="2"' }) + UI.field({ label: 'Largest delegation', type: 'number', bind: 'mw.delMax', name: 'delMax', attrs: 'min="2"' }) + '</div>' +
        '<div class="row2 media-pick"><div class="mp"><img class="mun-logo" id="mw-prev-logo" alt="Logo preview" src="' + (w.logo || Art.sampleLogo(w.name || 'MUN')) + '">' + UI.field({ label: 'MUN logo', type: 'file', name: 'logo', accept: 'image/*', attrs: 'data-chg="mw-media" data-v="logo"', hint: 'Optional. A sample logo is used until you add yours.' }) + '</div><div class="mp"><img class="mp-cover" id="mw-prev-image" alt="Cover preview" src="' + (w.image || Art.sampleCover(w.name || 'mun')) + '">' + UI.field({ label: 'Cover picture', type: 'file', name: 'image', accept: 'image/*', attrs: 'data-chg="mw-media" data-v="image"', hint: 'Optional. Wide pictures look best.' }) + '</div></div>' +
        UI.field({ label: 'About this MUN', type: 'textarea', rows: 4, bind: 'mw.about', name: 'about', hint: 'What delegates can expect. At least 30 characters.' }) +
        '<fieldset class="fs"><legend>Who can register?</legend><label class="check"><input type="checkbox" data-bind="mw.modes.individual"' + (w.modes.individual ? ' checked' : '') + '><span>Individual delegates</span></label><label class="check"><input type="checkbox" data-bind="mw.modes.delegation"' + (w.modes.delegation ? ' checked' : '') + '><span>Delegations (a head delegate registers a team)</span></label></fieldset>';
    } else if (w.step === 2) {
      h = '<p class="pc-p">Choose the committees you will run and how many seats each has. Portfolios (countries, ministers, outlets) are created for you and shown to delegates as free or taken.</p><div class="com-pick">' + Object.keys(DS.COMMITTEES).map(function (code) {
        var T = DS.COMMITTEES[code], c = w.committees[code] || { on: false, seats: T.seats };
        return '<div class="cp' + (c.on ? ' on' : '') + '"><label class="check"><input type="checkbox" data-chg="mw-com" data-k="' + code + '"' + (c.on ? ' checked' : '') + '><span><b><span class="code sm">' + code + '</span> ' + esc(T.name) + '</b><small>' + esc(T.topic) + '</small></span></label>' + (c.on ? '<label class="seats-in"><span>Seats</span><input type="number" min="2" max="60" value="' + c.seats + '" data-inp="mw-seats" data-k="' + code + '"></label>' : '') + '</div>';
      }).join('') + '</div>';
    } else if (w.step === 3) {
      h = '<p class="pc-p">Delegates and the team contact this person about the MUN.</p><div class="row2">' + UI.field({ label: 'Contact name', bind: 'mw.cname', name: 'cname' }) + UI.field({ label: 'Contact mobile', bind: 'mw.cphone', name: 'cphone' }) + '</div>' + UI.field({ label: 'Contact email', type: 'email', bind: 'mw.cemail', name: 'cemail' }) +
        '<div class="terms"><h3>Payout terms</h3><ul><li>Delegates pay online. The platform collects the money.</li><li>The finance team releases your money any time, in any amount, to the bank account you verified. Each transfer shows on your Payouts page.</li><li>A flat Rs 200 fee is deducted from each payout.</li><li>Registration fees are <b>not refundable</b>.</li><li>A host runs one MUN at a time.</li></ul><label class="check"><input type="checkbox" data-bind="mw.accept"' + (w.accept ? ' checked' : '') + '><span>I accept the payout terms.</span></label></div>';
    } else {
      var cs = Object.keys(w.committees).filter(function (k) { return w.committees[k].on; }), seats = cs.reduce(function (a, k) { return a + Number(w.committees[k].seats); }, 0);
      h = '<dl class="dl"><dt>Name</dt><dd>' + esc(w.name) + '</dd><dt>Where and when</dt><dd>' + esc(w.venue) + ', ' + esc(w.city) + ' · ' + DS.range(w.start, w.end) + '</dd><dt>Fee</dt><dd>' + DS.money(w.fee) + ' per seat</dd><dt>Committees</dt><dd>' + cs.map(function (k) { return k + ' (' + w.committees[k].seats + ')'; }).join(', ') + ' · ' + seats + ' seats</dd><dt>Registration types</dt><dd>' + [w.modes.individual ? 'Individual' : '', w.modes.delegation ? 'Delegation' : ''].filter(Boolean).join(' and ') + '</dd><dt>Contact</dt><dd>' + esc(w.cname) + ' · ' + esc(w.cphone) + ' · ' + esc(w.cemail) + '</dd><dt>Delegations</dt><dd>' + w.delMin + ' to ' + w.delMax + ' delegates</dd><dt>If every seat sells</dt><dd>' + DS.money(seats * w.fee) + ' collected</dd></dl>' + UI.banner('info', 'What happens next', 'An admin checks your CNIC and the details. If something needs to change you get a revision note in your Messages. Once accepted, delegates can register.');
    }
    return h;
  }
  function wizPaint() {
    var w = DS.draft.mw, root = $('#wiz'); if (!root) return;
    root.innerHTML = '<ol class="stepper" aria-label="MUN steps">' + STEPS.map(function (s, i) { return '<li class="' + (i + 1 < w.step ? 'done' : i + 1 === w.step ? 'on' : '') + '"><span>' + (i + 1 < w.step ? icon('check') : i + 1) + '</span>' + s + '</li>'; }).join('') + '</ol><section class="pcard wiz-card"><h2>' + STEPS[w.step - 1] + '</h2><div id="wiz-errs"></div>' + wizBody() + '<div class="form-actions between"><div>' + (w.step > 1 ? '<button class="btn-line" data-act="mw-back">Back</button>' : '') + '</div><div class="fa-r"><button class="btn-line" data-act="mw-save">Save draft</button>' + (w.step < 4 ? '<button class="btn-brand slim" data-act="mw-next">Continue</button>' : '<button class="btn-brand slim" data-act="mw-submit">Submit for admin review</button>') + '</div></div></section>';
  }
  function wizErrors(step) {
    var w = DS.draft.mw, list = [], cs = Object.keys(w.committees).filter(function (k) { return w.committees[k].on; });
    if (step === 1) {
      if ((w.name || '').length < 5) list.push('Enter the MUN name.');
      if (!w.city) list.push('Choose the city.');
      if ((w.venue || '').length < 3) list.push('Enter the venue.');
      if (!w.start || !w.end) list.push('Choose the start and end dates.'); else if (w.end < w.start) list.push('The end date is before the start date.'); else if (w.start < DS.iso(DS.today)) list.push('The start date is in the past.');
      if (!(Number(w.fee) >= 500)) list.push('The fee must be at least Rs 500.');
      if ((w.about || '').length < 30) list.push('Write at least 30 characters about the MUN.');
      if (!w.modes.individual && !w.modes.delegation) list.push('Allow individuals, delegations, or both.');
      if (!(Number(w.delMin) >= 2 && Number(w.delMax) >= Number(w.delMin))) list.push('The largest delegation must be at least the smallest (2 or more).');
    } else if (step === 2) {
      if (!cs.length) list.push('Choose at least one committee.');
      cs.forEach(function (k) { var n = Number(w.committees[k].seats); if (!(n >= 2 && n <= 60)) list.push(k + ': seats must be between 2 and 60.'); });
    } else if (step === 3) {
      if ((w.cname || '').length < 2) list.push('Enter the contact name.');
      if (!DS.phoneOk(w.cphone)) list.push('Enter a valid contact mobile number.');
      if (!DS.emailOk(w.cemail)) list.push('Enter a valid contact email.');
      if (!w.accept) list.push('Accept the payout terms to continue.');
    }
    return list;
  }
  function showErrs(list) { var b = $('#wiz-errs'); if (!b) return; b.innerHTML = list.length ? UI.banner('error', 'Please fix this first', '<ul class="errl">' + list.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>') : ''; if (list.length) b.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  App.chg('mw-media', function (el) {
    var k = el.dataset.v, f = el.files && el.files[0];
    shrink(f, k === 'logo' ? 256 : 1200, function (url) { if (!url) return; DS.draft.mw[k] = url; var p = document.getElementById('mw-prev-' + k); if (p) p.src = url; UI.toast(k === 'logo' ? 'Logo added' : 'Cover added'); });
  });
  function persistWiz(u) {
    var w = DS.draft.mw, existing = w.id ? Store.munById(w.id) : null, cs = [];
    Object.keys(DS.COMMITTEES).forEach(function (k) {
      var c = w.committees[k]; if (!c || !c.on) return; var n = Number(c.seats), old = existing && existing.committees.filter(function (x) { return x.code === k; })[0];
      cs.push(old && old.portfolios.length === n ? old : genCommittee(k, n, w.name));
    });
    var modes = ['individual', 'delegation'].filter(function (k) { return w.modes[k]; });
    var m = Store.saveMun({ id: w.id || undefined, hostId: existing ? existing.hostId : u.id, name: w.name, city: w.city, venue: w.venue, start: w.start, end: w.end, fee: Number(w.fee), about: w.about, image: w.image || undefined, logo: w.logo || undefined, delMin: Number(w.delMin), delMax: Number(w.delMax), modes: modes.length ? modes : ['individual', 'delegation'], committees: cs, contact: { name: w.cname, phone: w.cphone, email: w.cemail } }, u.id);
    w.id = m.id; return m;
  }
  function wizard(u, id) {
    var m = id ? Store.munById(id) : null;
    if (id && (!m || m.hostId !== u.id)) return Sh.notFound('MUN');
    if (m && ['draft', 'revision', 'rejected'].indexOf(m.status) < 0 && !(m.status === 'awaiting_host')) return Sh.head('Edit MUN', '') + UI.banner('info', 'This MUN cannot be edited now', 'It is “' + UI.stLabel('mun', m.status).toLowerCase() + '”.') + '<button class="btn-line" data-nav="host/muns/' + m.id + '">Back</button>';
    if (!id && Store.hostBusy(u.id)) return Sh.head('Add a MUN', '') + UI.banner('info', 'One MUN at a time', 'Your current MUN “' + esc(Store.hostBusy(u.id).name) + '” is still running. You can add the next one after it ends.') + '<button class="btn-line" data-nav="host/muns">Back to My MUNs</button>';
    if (u.cnic.status === 'none' || u.cnic.status === 'rejected') return Sh.head('Add a MUN', 'One step first.') + UI.banner('warn', 'Send your CNIC first', 'We verify every host before a MUN can go live. It takes two minutes.', '<button class="btn-dark sm" data-nav="host/verify">Verify now</button>');
    if (!DS.draft.mw || DS.draft.mw.id !== (id || null) || (!id && DS.draft.mw.step === 'done')) startWiz(id, u);
    return Sh.head(id ? 'Edit and resubmit' : 'Add a MUN', id && m.reason ? 'Fix what the admin asked for, then submit again.' : 'Four short steps. You can save a draft any time.') + (id && m.reason && m.status !== 'awaiting_host' ? UI.banner('warn', m.status === 'rejected' ? 'Not accepted' : 'Revision required', esc(m.reason)) : '') + '<div id="wiz"></div>';
  }
  App.chg('mw-com', function (el) { var w = DS.draft.mw, k = el.dataset.k, T = DS.COMMITTEES[k]; w.committees[k] = { on: el.checked, seats: (w.committees[k] && w.committees[k].seats) || T.seats }; wizPaint(); });
  App.inp('mw-seats', function (el) { DS.draft.mw.committees[el.dataset.k].seats = el.value; });
  App.act('mw-next', function () { var w = DS.draft.mw, e = wizErrors(w.step); if (e.length) return showErrs(e); w.step++; wizPaint(); window.scrollTo(0, 0); });
  App.act('mw-back', function () { DS.draft.mw.step--; wizPaint(); window.scrollTo(0, 0); });
  App.act('mw-save', function () {
    var u = Store.me(), w = DS.draft.mw; if ((w.name || '').length < 3) return showErrs(['Give the MUN a name before saving a draft.']);
    if (!w.city) w.city = 'Karachi'; persistWiz(u); UI.toast('Draft saved');
  });
  App.act('mw-submit', function () {
    var u = Store.me(), w = DS.draft.mw, e = wizErrors(1).concat(wizErrors(2), wizErrors(3)); if (e.length) return showErrs(e);
    var m = persistWiz(u), r0 = Store.submitMun(m.id, u.id); if (!r0.ok) return showErrs([r0.error]); DS.draft.mw = null; DS.Header.sync();
    App.go('host/muns/' + m.id);
    setTimeout(function () {
      UI.modal.open('<div class="done-badge sm">' + Art.icon3('check', 'green', 60) + '</div><h2 class="m-title sm">Submitted for review</h2><p class="m-text center">“' + esc(m.name) + '” is with the admin team. The result, or any change they ask for, arrives in your Messages. Nothing is public until it is accepted.</p><div class="m-actions"><button class="btn-dark" data-act="mclose">Got it</button></div>', { size: 'sm' });
}, 160);
  });

  function attendance(u, id) {
    var m = Store.munById(id); if (!m || !Store.managedMun(u) || Store.managedMun(u).id !== m.id || m.status !== 'accepted') return Sh.notFound('MUN');
    var a = Store.attendance(m.id), seats = Store.paidSeats(m.id).sort(function (x, y) { return x.name < y.name ? -1 : 1; }), q = UI.get('att.q', '').toLowerCase();
    var vis = seats.filter(function (s) { return !q || s.name.toLowerCase().indexOf(q) >= 0 || s.portfolio.toLowerCase().indexOf(q) >= 0 || s.committee.toLowerCase().indexOf(q) >= 0; });
    var vols = m.volunteers.map(function (v) { var link = location.href.split('#')[0] + '#scan/' + m.id + '/' + v.token; return '<div class="vol"><div><b>' + esc(v.name) + '</b><small>' + esc(link) + '</small></div><button class="btn-line sm" data-act="copy" data-v="' + esc(link) + '" data-m="Scanner link copied">' + icon('copy') + 'Copy link</button></div>'; }).join('');
    return Sh.head(esc(m.name), 'Attendance · ' + DS.range(m.start, m.end), '<button class="btn-dark sm" data-nav="scan/' + m.id + '">' + icon('scan') + 'Open scanner</button><button class="btn-line sm" data-act="att-csv" data-id="' + m.id + '">' + icon('download') + 'Export CSV</button>') +
      '<div class="kpis">' + UI.kpi('Registered (paid)', a.registered, '') + UI.kpi('Present', a.present, Math.round(a.registered ? a.present / a.registered * 100 : 0) + '% checked in') + UI.kpi('Not yet scanned', a.registered - a.present, '') + '</div>' + UI.bar(a.registered ? a.present / a.registered * 100 : 0) +
      Sh.card('Volunteer scanners', '<p class="pc-p">Give door volunteers a private scanner link. They can scan and look people up, nothing else.</p>' + (vols || '<p class="pc-p muted">No volunteers yet.</p>') + '<form class="inline-form" data-form="add-vol" data-id="' + m.id + '"><input name="name" placeholder="Volunteer name" aria-label="Volunteer name"><button class="btn-dark sm" type="submit">' + icon('plus') + 'Add volunteer</button></form>') +
      Sh.card('Delegates', '<div class="search-in">' + icon('search') + '<input data-inp="att-q" value="' + esc(UI.get('att.q', '')) + '" placeholder="Search name, committee or portfolio" aria-label="Search delegates"></div><div id="att-table">' + attTable(vis) + '</div>');
  }
  function attTable(vis) {
    return UI.table([{ h: 'Delegate', c: function (s) { return '<b>' + esc(s.name) + '</b><small class="blk">' + esc(s.institution) + '</small>'; } }, { h: 'Seat', c: function (s) { return '<span class="code sm">' + esc(s.committee) + '</span> ' + esc(s.portfolio); } }, { h: 'Status', c: function (s) { return s.checkedInAt ? UI.st('seat', 'present') + '<small class="blk">' + DS.fmtStamp(s.checkedInAt) + '</small>' : UI.st('seat', 'registered'); } }, { h: '', c: function (s) { return s.checkedInAt ? '' : '<button class="btn-line sm" data-act="att-mark" data-id="' + s.id + '">Mark present</button>'; } }], vis.slice(0, 80), { emptyTitle: 'No delegates match', emptyText: 'Try another search.' });
  }
  App.inp('att-q', function (el) { UI.set('att.q', el.value); var m = Store.munById(App.cur.args[1]); var q = el.value.toLowerCase(); var vis = Store.paidSeats(m.id).filter(function (s) { return !q || s.name.toLowerCase().indexOf(q) >= 0 || s.portfolio.toLowerCase().indexOf(q) >= 0 || s.committee.toLowerCase().indexOf(q) >= 0; }); $('#att-table').innerHTML = attTable(vis); });
  App.act('att-mark', function (el) { Store.markPresent(el.dataset.id, Store.me().id); UI.toast('Marked present'); App.refresh(); });
  App.act('att-csv', function (el) {
    var m = Store.munById(el.dataset.id), rows = [['Name', 'Committee', 'Portfolio', 'Institution', 'Status', 'Checked in']];
    Store.paidSeats(m.id).forEach(function (s) { rows.push([s.name, s.committee, s.portfolio, s.institution, s.checkedInAt ? 'Present' : 'Registered', s.checkedInAt || '']); });
    UI.download('attendance-' + m.id + '.csv', UI.csv(rows)); UI.toast('Attendance exported');
  });
  App.act('att-pdf', function (el) {
    var m = Store.munById(el.dataset.id), rows = Store.paidSeats(m.id).map(function (s) { return [s.name, s.committee, s.portfolio, s.checkedInAt ? 'Present' : 'Registered']; });
    DS.Pdf.report('Attendance - ' + m.name, DS.range(m.start, m.end), ['Name', 'Committee', 'Portfolio', 'Status'], rows, [3.4, 1.4, 2.6, 1.4]).save('attendance-' + m.id + '.pdf');
  });
  App.form('add-vol', function (d, f) { if ((d.name || '').length < 2) { UI.toast('Enter the volunteer’s name', 'warn'); return; } Store.addVolunteer(f.dataset.id, d.name); UI.toast('Volunteer added'); App.refresh(); });

  Sh.statementsHtml = function (u, kind, base) {
    var rows = Store.statements(u.id), got = rows.reduce(function (a, r) { return a + r.net; }, 0), fees = rows.reduce(function (a, r) { return a + r.fee; }, 0);
    var bank = u.payout ? esc(u.payout.bank) + ' · ' + esc(u.payout.title) + ' · ' + esc(u.payout.account.replace(/.(?=.{4})/g, '•')) : 'No bank account yet';
    var cm = kind === 'host' ? Store.managedMun(u) : null, col = cm ? Store.collected(cm.id) : 0;
    return '<div class="kpis">' + (kind === 'host' ? UI.kpi('Collected', DS.money(col), cm ? 'for ' + esc(cm.name) : '') : '') + UI.kpi('Transferred to you', DS.money(got), rows.length + ' transfer' + (rows.length === 1 ? '' : 's')) + UI.kpi('Payout fees', DS.money(fees), 'Rs 200 per transfer') + '</div>' +
      Sh.card('Statements', UI.table([{ h: 'Date', c: function (r) { return DS.fmtStamp(r.at); } }, { h: 'MUN', c: function (r) { return esc(r.mun.name); } }, { h: 'Amount', cls: 'num', c: function (r) { return DS.money(r.gross); } }, { h: 'Fee', cls: 'num', c: function (r) { return '−' + DS.money(r.fee); } }, { h: 'You received', cls: 'num', c: function (r) { return '<b>' + DS.money(r.net) + '</b>'; } }, { h: 'Paid by', c: function (r) { return { cash: 'Cash', cheque: 'Cheque', bank: 'Bank transfer' }[r.method]; } }], rows, { emptyTitle: 'No transfers yet', emptyText: 'When the finance team sends you money, each transfer shows up here.' }), { right: rows.length ? '<button class="btn-line sm" data-act="stmt-csv">' + icon('download') + 'CSV</button><button class="btn-line sm" data-act="stmt-pdf">' + icon('file') + 'PDF</button>' : '' }) +
      Sh.card('Paid to', '<p class="pc-p">' + bank + '</p><p class="pc-p muted">The finance team releases money any time and in any amount. A flat Rs 200 fee is taken from each transfer.</p>' + (u.role === 'ambassador' || u.cnic.status !== 'verified' ? '<button class="btn-line sm" data-nav="' + base + '/verify">Change bank details</button>' : ''));
  };
  App.act('stmt-csv', function () {
    var u = Store.me(), rows = [['Date', 'MUN', 'Amount', 'Fee', 'Received', 'Paid by']];
    Store.statements(u.id).forEach(function (r) { rows.push([r.at, r.mun.name, r.gross, r.fee, r.net, r.method]); });
    UI.download('statement.csv', UI.csv(rows)); UI.toast('Statement exported');
  });
  App.act('stmt-pdf', function () {
    var u = Store.me(), rows = Store.statements(u.id).map(function (r) { return [DS.fmtStamp(r.at), r.mun.name, DS.money(r.gross), DS.money(r.fee), DS.money(r.net), r.method]; });
    DS.Pdf.report('Statements - ' + u.name, 'Payouts', ['Date', 'MUN', 'Amount', 'Fee', 'Received', 'Paid by'], rows, [2.2, 3, 1.4, 1, 1.4, 1.2]).save('statement.pdf');
  });

  Sh.afterCnic = function (u) { App.go(u.role === 'host' ? 'host/muns/new' : 'amb'); };
  var SECTION_PERM = { details: 'details', delegates: 'delegates', committees: 'committees', payments: 'payments', attendance: 'attendance', teaminbox: 'messages', complaints: 'complaints' };
  App.route('host', { roles: ['host'], chrome: 'portal', loading: 110, skeleton: Sh.skeleton, skipLoading: Sh.skip,
    render: function (args) {
      var u = Store.me(), sec = args[0] || '', body, cm = Store.managedMun(u), owner = Store.isOwner(u);
      var ownerOnly = ['muns', 'team', 'payouts', 'verify', 'inbox'];
      if (!owner && (ownerOnly.indexOf(sec) >= 0 && !(sec === 'inbox' && false))) body = noAccess();
      else if (SECTION_PERM[sec] && !Store.hostCan(u, SECTION_PERM[sec])) body = noAccess();
      else if (sec === 'muns') {
        var a1 = args[1];
        if (a1 === 'new') body = wizard(u, null);
        else if (a1 === 'edit') body = wizard(u, args[2]);
        else if (a1 === 'review') body = review(u, args[2]);
        else if (a1) body = munDetail(u, a1);
        else body = munList(u);
      } else if (['details', 'delegates', 'committees', 'payments', 'attendance', 'team', 'teaminbox'].indexOf(sec) >= 0 && (!cm || cm.status !== 'accepted')) body = Sh.head('Not live yet', '') + UI.banner('info', 'This opens when your MUN is live', 'Once an admin accepts your MUN, you can manage delegates, committees and more here.');
      else if (sec === 'details') body = detailsPage(u, cm);
      else if (sec === 'delegates') body = delegatesPage(u, cm);
      else if (sec === 'committees') body = committeesPage(u, cm);
      else if (sec === 'payments') body = paymentsPage(u, cm);
      else if (sec === 'attendance') body = attendance(u, cm.id);
      else if (sec === 'team') body = teamPage(u, cm);
      else if (sec === 'teaminbox') body = Sh.head('MUN inbox', 'Questions and messages sent to ' + esc(cm.name) + '. Everyone with access replies as the MUN team.', Store.hostCan(u, 'messages') ? '<button class="btn-brand slim" data-act="hd-msg-all">' + icon('mail') + 'Message everyone</button>' : '') + Sh.inboxHtml(u, 'host/teaminbox', args[1], Store.teamThreads(cm.id), cm.id);
      else if (sec === 'payouts') body = Sh.head('Payouts', 'Money the finance team has sent you.') + Sh.statementsHtml(u, 'host', 'host');
      else if (sec === 'verify') body = Sh.head('Verification', 'Your CNIC and the bank account for payouts.') + Sh.cnicPanel(u, { payout: true }) + (u.cnic.status !== 'none' && u.payout ? Sh.card('Payout account', '<p class="pc-p">' + esc(u.payout.bank) + ' · ' + esc(u.payout.title) + ' · ' + esc(u.payout.account.replace(/.(?=.{4})/g, '•')) + '</p>') : '');
      else if (sec === 'inbox') body = Sh.head('Messages', 'Decisions, revisions and replies from the team. Only you see this.') + Sh.inboxHtml(u, 'host/inbox', args[1]);
      else if (sec === 'complaints') body = Sh.head('Complaints', 'Report a problem. Replies arrive in Messages.') + Sh.complaintsHtml(u, 'host');
      else if (sec === 'settings') body = Sh.head('Settings', 'Your profile, photo and notifications.') + Sh.settingsHtml(u);
      else { sec = ''; body = overview(u); }
      return Sh.shell('host', items(u), sec, body);
    },
    mount: function (args) { if (args[0] === 'muns' && (args[1] === 'new' || args[1] === 'edit') && DS.draft.mw) wizPaint(); } });
})();
