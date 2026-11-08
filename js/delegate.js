(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, Sh = DS.Shared;

  function items(u) {
    return [{ id: '', label: 'Dashboard', icon: 'dashboard' }, { id: 'upcoming', label: 'Upcoming MUNs', icon: 'ticket' }, { id: 'past', label: 'Past MUNs', icon: 'clock' }, { id: 'delegations', label: 'My delegations', icon: 'users' }, { id: 'passes', label: 'QR passes', icon: 'qr' }, { id: 'payments', label: 'Payments', icon: 'wallet' }, Sh.inboxItem(u), { id: 'complaints', label: 'Complaints', icon: 'flag' }, { id: 'settings', label: 'Settings', icon: 'sliders' }];
  }
  function split(u) {
    var seats = Store.seatsOfUser(u), up = [], past = [];
    seats.forEach(function (s) { var m = Store.munById(s.munId); (DS.parse(m.end) >= DS.today ? up : past).push(s); });
    var by = function (a, b) { return Store.munById(a.munId).start < Store.munById(b.munId).start ? -1 : 1; };
    up.sort(by); past.sort(function (a, b) { return -by(a, b); });
    return { up: up, past: past, all: seats };
  }
  function seatRow(s, u, o) {
    var info = Store.seatInfo(s), m = info.mun, own = s.userId === u.id || (s.email || '').toLowerCase() === u.email.toLowerCase();
    var st = !info.paid ? UI.st('pay', 'pending') : s.checkedInAt ? UI.st('seat', 'present') : (DS.parse(m.end) < DS.today ? '<span class="st st-gray">Not scanned</span>' : UI.st('seat', 'registered'));
    return Sh.munRow(m, '<div class="mr-col"><span><span class="code sm">' + esc(s.committee) + '</span> ' + esc(s.portfolio) + (own ? '' : ' <small>(' + esc(s.name) + ')</small>') + '</span>' + st + (s.award ? '<span class="st st-purple">' + icon('award') + esc(s.award) + '</span>' : '') + '</div><div class="mr-btns">' + (info.paid ? '<button class="btn-line sm" data-act="pass-big" data-v="' + s.id + '">QR pass</button>' : '') + (info.pay ? '<button class="btn-line sm" data-act="receipt-view" data-v="' + info.pay.id + '">Receipt</button>' : '') + '<button class="btn-line sm" data-nav="mun/' + m.id + '">View</button></div>');
  }

  function uniq(list) { var o = {}; list.forEach(function (s) { o[s.munId] = 1; }); return Object.keys(o).length; }
  function daysTo(m) { var n = DS.daysBetween(DS.iso(DS.today), m.start) - 1; return n <= 0 ? 'Happening now' : n === 1 ? 'Tomorrow' : n + ' days to go'; }
  function timeline(s, m, info) {
    var d = Math.round((DS.parse(m.start) - DS.today) / 864e5);
    var steps = [['Registered', true], ['Payment confirmed', info.paid], ['Portfolio allotted', !!s.portfolio], ['QR pass ready', info.paid], ['Event day · ' + DS.fmtShort(m.start), d <= 0]];
    var cur = steps.findIndex(function (x) { return !x[1]; });
    return '<ol class="tl" aria-label="Progress">' + steps.map(function (x, i) { return '<li class="' + (x[1] ? 'done' : i === cur ? 'now' : '') + '"><i>' + (x[1] ? icon('check') : i + 1) + '</i><span>' + x[0] + '</span></li>'; }).join('') + '</ol>';
  }
  function dashboard(u) {
    var d = split(u), dels = Store.delegationsOfUser(u), pays = Store.paymentsOfUser(u), unread = Store.unreadCount(u);
    var next = d.up[0], nextM = next ? Store.munById(next.munId) : null;
    var h = Sh.head('Hello, ' + esc(u.name.split(' ')[0]), 'Your MUNs, passes and payments in one place.', '<button class="btn-brand slim" data-nav="">' + icon('search') + 'Find a MUN</button>');
    h += '<div class="kpis">' + UI.kpi('Upcoming MUNs', uniq(d.up), d.up.length ? d.up.length + ' seat' + (d.up.length > 1 ? 's' : '') + ' · next ' + DS.fmtShort(nextM.start) : 'Nothing booked yet') + UI.kpi('Past MUNs', uniq(d.past), d.past.filter(function (s) { return s.checkedInAt; }).length + ' attended') + UI.kpi('Delegations', dels.length, dels.filter(function (x) { return x.isHead; }).length + ' led by you') + '</div>';
    if (next) {
      var info = Store.seatInfo(next);
      h += Sh.card('Your next MUN', '<div class="next"><div class="next-i">' + Sh.munRow(nextM, '<span class="st st-blue">' + daysTo(nextM) + '</span>') + '<p class="pc-p">You are <b>' + esc(next.portfolio) + '</b> in <b>' + esc(next.committee) + '</b>. Show your QR pass at the entrance on day one.</p>' + timeline(next, nextM, info) + '<div class="row-btns"><button class="btn-dark sm" data-nav="me/passes">' + icon('qr') + 'Open my pass</button><button class="btn-line sm" data-nav="mun/' + nextM.id + '">MUN page</button></div></div>' + (info.paid ? '<div class="next-q">' + Art.qr(Store.passCode(next), 110) + '</div>' : '') + '</div>');
    } else h += Sh.card('Your next MUN', UI.empty('ticket', 'No upcoming MUN', 'Browse MUNs, pick three committees and pay to get your seat.', '<button class="btn-dark" data-nav="">Browse MUNs</button>'));
    var th = Store.userThreads(u).slice(0, 3);
    h += Sh.card('Latest messages' + (unread ? ' <span class="st st-red">' + unread + ' new</span>' : ''), th.length ? th.map(function (t) { var last = t.msgs[t.msgs.length - 1]; return '<a class="crow" href="#" data-act="note-open" data-v="' + t.id + '"><div><b>' + esc(t.subject) + '</b><small>' + esc(last.text.slice(0, 100)) + '</small></div><small>' + DS.ago(last.at) + '</small></a>'; }).join('') : UI.empty('inbox', 'No messages yet', ''), { right: '<button class="lnk" data-nav="me/inbox">See all</button>' });
    return h;
  }
  function upcoming(u) {
    var d = split(u);
    return Sh.head('Upcoming MUNs', 'Seats you hold, including seats a head delegate booked for you.') + (d.up.length ? '<div class="pcard flush">' + d.up.map(function (s) { return seatRow(s, u); }).join('') + '</div>' : UI.empty('ticket', 'No upcoming MUNs', 'Your seat is yours once the payment is approved.', '<button class="btn-dark" data-nav="">Browse MUNs</button>'));
  }
  function past(u) {
    var d = split(u);
    return Sh.head('Past MUNs', 'Attendance comes from the host’s QR scan.') + (d.past.length ? '<div class="pcard flush">' + d.past.map(function (s) { return seatRow(s, u); }).join('') + '</div>' : UI.empty('clock', 'No past MUNs yet', 'Conferences you attend show up here with attendance and awards.'));
  }
  function delegations(u) {
    var dels = Store.delegationsOfUser(u);
    return Sh.head('My delegations', 'Delegations you lead or belong to.') + (dels.length ? dels.map(function (x) {
      var m = Store.munById(x.d.munId), pay = x.reg ? Store.db().payments.filter(function (p) { return p.id === x.reg.paymentId; })[0] : null;
      return Sh.card(esc(x.d.name) + ' ' + (x.isHead ? '<span class="st st-blue">You are the head delegate</span>' : '<span class="st st-gray">Member</span>'), '<p class="pc-p">' + esc(m.name) + ' · ' + DS.range(m.start, m.end) + ' · ' + x.seats.length + ' seats · ' + (pay ? DS.money(pay.amount) + ' ' + UI.stLabel('pay', pay.status).toLowerCase() : '') + '</p>' + UI.table([{ h: 'Delegate', c: function (s) { return '<b>' + esc(s.name) + '</b>' + (s.isHead ? ' <small>(head)</small>' : ''); } }, { h: 'Committee', c: function (s) { return '<span class="code sm">' + esc(s.committee) + '</span>'; } }, { h: 'Portfolio', c: function (s) { return esc(s.portfolio); } }, { h: 'Email', c: function (s) { return esc(s.email); } }, { h: 'Status', c: function (s) { return s.checkedInAt ? UI.st('seat', 'present') : UI.st('seat', 'registered'); } }].concat(x.isHead && DS.parse(m.end) >= DS.today ? [{ h: '', c: function (s) { return s.isHead ? '' : '<button class="btn-line sm" data-act="member-edit" data-v="' + s.id + '">Fix details</button> <button class="btn-line sm" data-act="member-resend" data-v="' + s.id + '">Resend invite</button>'; } }] : []), x.seats), { right: '<button class="btn-line sm" data-nav="mun/' + m.id + '">MUN page</button>' });
    }).join('') : UI.empty('users', 'No delegations yet', 'Register as a delegation from any MUN page. You become the head delegate and enter every member’s name and email.', '<button class="btn-dark" data-nav="">Browse MUNs</button>'));
  }
  function passes(u) {
    var d = split(u), list = d.up.concat(d.past).filter(function (s) { return Store.seatInfo(s).paid || DS.parse(Store.munById(s.munId).end) >= DS.today; });
    return Sh.head('QR passes', 'One pass per seat. The host scans it once at the entrance.', list.length ? '<button class="btn-line sm" data-act="pass-offline">' + icon('download') + 'Save for offline</button><button class="btn-line sm" data-act="pass-ics">' + icon('calendar') + 'Add to calendar</button><button class="btn-line sm" data-act="pass-wallet">' + icon('wallet') + 'Add to wallet</button>' : '') + (list.length ? '<div class="passes">' + list.map(Sh.passCard).join('') + '</div>' : UI.empty('qr', 'No passes yet', 'Your pass appears here as soon as a payment is approved.'));
  }
  function payments(u) {
    var pays = Store.paymentsOfUser(u), paid = pays.filter(function (p) { return p.status === 'paid'; }), total = paid.reduce(function (a, p) { return a + p.amount; }, 0);
    return Sh.head('Payments', 'Receipts for everything you paid. Fees are not refundable.') + '<div class="kpis">' + UI.kpi('Paid so far', DS.money(total), paid.length + ' payment' + (paid.length === 1 ? '' : 's')) + UI.kpi('Seats booked', paid.reduce(function (a, p) { return a + p.seats; }, 0), '') + UI.kpi('Declined attempts', pays.length - paid.length, 'nothing was charged') + '</div>' + (pays.length ? '<div class="pcard flush">' + UI.table([
      { h: 'Date', c: function (p) { return DS.fmtStamp(p.at); } }, { h: 'MUN', c: function (p) { return esc(Store.munById(p.munId).name); } }, { h: 'Seats', cls: 'num', c: function (p) { return p.seats; } }, { h: 'Method', c: function (p) { return Sh.methodName(p.method); } }, { h: 'Amount', cls: 'num', c: function (p) { return DS.money(p.amount) + (p.discount ? '<small class="blk">code ' + esc(p.refCode) + '</small>' : ''); } }, { h: 'Status', c: function (p) { return UI.st('pay', p.status); } }, { h: '', c: function (p) { return p.status === 'paid' ? '<button class="btn-line sm" data-act="receipt-view" data-v="' + p.id + '">Receipt</button>' : ''; } }], pays) + '</div>' : UI.empty('wallet', 'No payments yet', 'Your receipts will be listed here.'));
  }

  function livePasses(u) { var dd = split(u); return dd.up.filter(function (s) { return Store.seatInfo(s).paid; }); }
  App.act('pass-offline', function () {
    var u = Store.me(), list = livePasses(u).map(function (s) { var m = Store.munById(s.munId); return { id: s.id, name: s.name, mun: m.name, dates: DS.range(m.start, m.end), venue: m.venue + ', ' + m.city, committee: s.committee, portfolio: s.portfolio, code: Store.passCode(s) }; });
    try { localStorage.setItem('ds-offline-passes', JSON.stringify({ at: new Date().toISOString(), list: list })); UI.toast(list.length + ' pass' + (list.length === 1 ? '' : 'es') + ' saved. Open “Offline passes” from the Help Center footer or #offline with no signal.'); } catch (e) { UI.toast('This browser blocked saving.', 'warn'); }
  });
  App.act('pass-ics', function () {
    var u = Store.me(), seen = {}, ev = livePasses(u).filter(function (s) { if (seen[s.munId]) return false; seen[s.munId] = 1; return true; }).map(function (s) {
      var m = Store.munById(s.munId), f = function (iso, add) { var d = DS.parse(iso); d.setDate(d.getDate() + add); return DS.iso(d).replace(/-/g, ''); };
      return 'BEGIN:VEVENT\r\nUID:' + m.id + '@delegatesuite\r\nDTSTAMP:' + f(DS.iso(DS.today), 0) + 'T000000Z\r\nDTSTART;VALUE=DATE:' + f(m.start, 0) + '\r\nDTEND;VALUE=DATE:' + f(m.end, 1) + '\r\nSUMMARY:' + m.name + '\r\nLOCATION:' + m.venue + ', ' + m.city + '\r\nEND:VEVENT';
    });
    if (!ev.length) { UI.toast('No upcoming paid MUNs to add.'); return; }
    UI.download('my-muns.ics', 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//The Delegate Suite//EN\r\n' + ev.join('\r\n') + '\r\nEND:VCALENDAR', 'text/calendar');
  });
  App.act('pass-wallet', function () {
    UI.modal.open('<h2 class="m-title sm">Add to wallet</h2><p class="m-text">Apple and Google Wallet passes must be signed by the platform with a certificate, which needs the real server. In this prototype use <b>Save for offline</b>, which keeps your QR codes in this browser, or <b>Add to calendar</b>.</p><div class="m-actions"><button class="btn-brand slim" data-act="mclose">Got it</button></div>', { size: 'sm' });
  });
  App.route('offline', { chrome: 'search', loading: 0,
    render: function () {
      var o = null; try { o = JSON.parse(localStorage.getItem('ds-offline-passes') || 'null'); } catch (e) { }
      if (!o || !o.list.length) return '<div class="page narrow"><h1>Offline passes</h1>' + UI.empty('qr', 'No passes saved on this device', 'Log in, open QR passes and press “Save for offline” while you have signal.') + '</div>';
      return '<div class="page narrow"><h1>Offline passes</h1><p class="lead">Saved ' + DS.fmtStamp(o.at) + '. Show a pass at the entrance even with no signal.</p><div class="passes">' + o.list.map(function (p) { return '<div class="pass"><div class="pass-b"><small>' + esc(p.mun) + '</small><h3>' + esc(p.name) + '</h3><p><span class="code sm">' + esc(p.committee) + '</span> ' + esc(p.portfolio) + '</p><p>' + esc(p.dates) + ' · ' + esc(p.venue) + '</p></div><div class="pass-q">' + Art.qr(p.code, 150) + '<code>' + esc(p.code) + '</code></div></div>'; }).join('') + '</div></div>';
    } });
  App.act('member-edit', function (el) {
    var s = Store.seatById(el.dataset.v);
    UI.modal.open('<h2 class="m-title sm">Fix details for ' + esc(s.name) + '</h2><p class="m-text">Passes go to the email you enter. Only you, the head delegate, can change this.</p><form data-form="member-edit" data-id="' + s.id + '" novalidate>' + UI.field({ label: 'Full name', name: 'name', value: s.name }) + UI.field({ label: 'Email', name: 'email', type: 'email', value: s.email }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Save</button></div></form>', { size: 'sm' });
  });
  App.form('member-edit', function (d, f) {
    var r = Store.updateMember(f.dataset.id, d, Store.me().id); if (!r.ok) { UI.fieldErr(f, r.error.indexOf('email') >= 0 || r.error.indexOf('Email') >= 0 ? 'email' : 'name', r.error); return; }
    Store.resendInvite(f.dataset.id, Store.me().id); UI.modal.close(); UI.toast('Saved and the invite was sent again'); App.refresh();
  });
  App.act('member-resend', function (el) { var r = Store.resendInvite(el.dataset.v, Store.me().id); UI.toast(r.ok ? 'Invite sent again' : r.error, r.ok ? '' : 'warn'); });
  App.route('me', { roles: ['delegate'], chrome: 'portal', loading: 110, skeleton: Sh.skeleton, skipLoading: Sh.skip,
    render: function (args) {
      var u = Store.me(), sec = args[0] || '', body;
      if (sec === 'inbox') body = Sh.head('Messages', 'Everything from the team, in one place.') + Sh.inboxHtml(u, 'me/inbox', args[1]);
      else if (sec === 'complaints') body = Sh.head('Complaints', 'Report a problem with a MUN, a payment or a pass.') + Sh.complaintsHtml(u, 'me');
      else if (sec === 'settings') body = Sh.head('Settings', 'Your profile, photo and notifications.') + Sh.settingsHtml(u);
      else if (sec === 'upcoming') body = upcoming(u);
      else if (sec === 'past') body = past(u);
      else if (sec === 'delegations') body = delegations(u);
      else if (sec === 'passes') body = passes(u);
      else if (sec === 'payments') body = payments(u);
      else { sec = ''; body = dashboard(u); }
      return Sh.shell('me', items(u), sec, body);
    } });
})();
