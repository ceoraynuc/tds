(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$, $$ = DS.$$;
  var Sh = (DS.Shared = {});

  var TONE = { me: 'blue', host: 'purple', amb: 'pink', admin: 'slate' };
  Sh.shell = function (base, items, active, body) {
    var nav = items.map(function (i) {
      var href = i.id ? base + '/' + i.id : base;
      return '<a class="' + (i.id === active ? 'on' : '') + '" href="#' + href + '" data-nav="' + href + '"' + (i.id === active ? ' aria-current="page"' : '') + '>' + Art.icon3(i.icon || 'list', TONE[base] || 'blue', 28) + '<span>' + esc(i.label) + '</span>' + (i.badge ? '<em class="bdg">' + i.badge + '</em>' : '') + '</a>';
    }).join('');
    var cur = items.filter(function (i) { return i.id === active; })[0] || items[0];
    var sw = '<button class="p-switch" data-act="p-sheet" aria-haspopup="dialog">' + Art.icon3(cur.icon || 'list', 'slate', 28) + '<span>' + esc(cur.label) + '</span>' + icon('chev') + '</button>';
    Sh.sheetItems = { base: base, items: items, active: active };
    return '<div class="portal">' + sw + '<nav class="p-side" aria-label="Dashboard sections">' + nav + '</nav><main class="p-main fade-in" id="p-main">' + body + '</main></div>';
  };
  App.act('p-sheet', function () {
    var x = Sh.sheetItems; if (!x) return;
    UI.modal.open('<h2 class="m-title sm">Go to</h2><div class="sheet-list">' + x.items.map(function (i) {
      var href = i.id ? x.base + '/' + i.id : x.base;
      return '<a class="' + (i.id === x.active ? 'on' : '') + '" href="#' + href + '" data-nav="' + href + '" data-act="mclose">' + Art.icon3(i.icon || 'list', 'slate', 28) + '<span>' + esc(i.label) + '</span>' + (i.badge ? '<em class="bdg">' + i.badge + '</em>' : '') + '</a>';
    }).join('') + '</div>', { size: 'sheet', label: 'Dashboard sections' });
  });

  Sh.barChart = function (data, unit) {
    var W = 560, H = 160, pad = 22, max = Math.max.apply(null, data.map(function (d) { return d.v; }).concat([1])), bw = (W - pad * 2) / data.length, total = data.reduce(function (a, d) { return a + d.v; }, 0);
    var bars = data.map(function (d, i) { var h = Math.round((H - 40) * d.v / max); return '<rect class="cbar" x="' + (pad + i * bw + 1.5) + '" y="' + (H - 22 - h) + '" width="' + Math.max(2, bw - 3) + '" height="' + Math.max(h, d.v ? 2 : 0) + '" rx="2"><title>' + esc(d.label) + ': ' + d.v + ' ' + esc(unit || '') + '</title></rect>'; }).join('');
    return '<figure class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + total + ' ' + esc(unit || '') + ' in the last ' + data.length + ' days"><line class="axis" x1="' + pad + '" x2="' + (W - pad) + '" y1="' + (H - 22) + '" y2="' + (H - 22) + '"/>' + bars +
      '<text class="tick" x="' + pad + '" y="' + (H - 5) + '">' + esc(data[0].label) + '</text><text class="tick" x="' + (W - pad) + '" y="' + (H - 5) + '" text-anchor="end">' + esc(data[data.length - 1].label) + '</text><text class="tick" x="' + pad + '" y="12">peak ' + max + '/day</text></svg><figcaption>' + total + ' ' + esc(unit || '') + ' in ' + data.length + ' days</figcaption></figure>';
  };
  Sh.hbars = function (rows) {
    if (!rows.length) return '<p class="pc-p">No committees yet.</p>';
    return '<div class="hbars">' + rows.map(function (r) { var p = r.max ? Math.round(r.v * 100 / r.max) : 0; return '<div class="hb"><span>' + esc(r.label) + '</span><div class="hb-t" role="img" aria-label="' + esc(r.label) + ': ' + r.v + ' of ' + r.max + ' filled"><i style="width:' + p + '%"></i></div><b>' + r.v + '/' + r.max + '</b></div>'; }).join('') + '</div>';
  };
  Sh.head = function (title, sub, actions) { return '<div class="p-head"><div><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (actions ? '<div class="p-actions">' + actions + '</div>' : '') + '</div>'; };
  Sh.skeleton = function () { return '<div class="portal"><div class="p-side sk-side"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div><div class="p-main">' + UI.skeleton() + '</div></div>'; };
  Sh.inboxItem = function (u, base) { return { id: 'inbox', label: 'Messages', icon: 'inbox', badge: Store.unreadCount(u) || '' }; };
  Sh.card = function (title, body, o) { o = o || {}; return '<section class="pcard ' + (o.cls || '') + '">' + (title ? '<div class="pc-h"><h2>' + title + '</h2>' + (o.right ? '<div>' + o.right + '</div>' : '') + '</div>' : '') + body + '</section>'; };
  Sh.who = function (id, munId) {
    if (id && String(id).indexOf('team:') === 0) { var tm = Store.munById(String(id).slice(5)); return { name: tm ? tm.name + ' team' : 'MUN team', sub: 'Organisers', cls: 'adm' }; }
    if (id === 'system') return { name: 'The Delegate Suite', sub: 'Automatic message', cls: 'sys' };
    var u = Store.userById(id); if (!u) return { name: 'Someone', sub: '', cls: '' };
    return { name: u.name, sub: u.role === 'admin' ? (u.label || 'Admin') + ' · staff' : UI.stLabel('role', u.role), cls: u.role === 'admin' ? 'adm' : '' };
  };
  Sh.mapNames = function (ids) { return ids.map(function (i) { var u = Store.userById(i); return u ? u.name : ''; }).filter(Boolean).join(', '); };

  var KIND_ICON = { mun: 'list', cnic: 'idcard', complaint: 'flag', system: 'bell' };
  Sh.inboxHtml = function (u, base, selId, threads, team) {
    threads = threads || (u.role === 'admin' ? Store.db().threads.slice().sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; }) : Store.userThreads(u));
    var sel = selId ? Store.threadById(selId) : null;
    if (sel && threads.indexOf(sel) < 0) sel = null;
    if (sel) { if (team) Store.markTeamRead(team, sel); else Store.markRead(u, sel); }
    var list = threads.map(function (t) {
      var last = t.msgs[t.msgs.length - 1] || { text: '', at: t.updatedAt }, un = team ? (last.from !== 'team:' + team && (t.reads['team:' + team] || 0) < t.msgs.length) : Store.threadUnread(u, t);
      return '<a class="th' + (sel && sel.id === t.id ? ' on' : '') + (un ? ' unread' : '') + '" href="#' + base + '/' + t.id + '" data-nav="' + base + '/' + t.id + '"><span class="th-i">' + Art.icon3(KIND_ICON[t.kind] || 'mail', { mun: 'purple', cnic: 'amber', complaint: 'red', system: 'blue' }[t.kind] || 'blue', 34) + '</span><span class="th-b"><b>' + esc(t.subject) + '</b><small>' + esc(last.text.length > 70 ? last.text.slice(0, 70) + '…' : last.text) + '</small>' + ((u.role === 'admin' || team) ? '<small class="th-p">' + esc(Sh.mapNames(t.participants) || (t.emails || []).join(', ')) + '</small>' : '') + '</span><span class="th-t">' + DS.ago(last.at || t.updatedAt) + (un ? '<i class="udot"></i>' : '') + '</span></a>';
    }).join('');
    var pane;
    if (!sel) pane = '<div class="i-empty">' + Art.icon3('inbox', 'blue', 56) + '<h3>Select a message</h3><p>Rejections, revisions, receipts, payouts and replies from the team all arrive here. No email is sent.</p></div>';
    else {
      var acts = Sh.threadActions(u, sel);
      pane = '<div class="i-head"><a class="back" href="#' + base + '" data-nav="' + base + '">' + icon('left') + '</a><div><h2>' + esc(sel.subject) + '</h2><small>' + (u.role === 'admin' ? 'With ' + esc(Sh.mapNames(sel.participants)) : UI.stLabel('role', u.role)) + '</small></div>' + (acts ? '<div class="i-acts">' + acts + '</div>' : '') + '</div><div class="msgs" id="msgs">' + sel.msgs.map(function (m) {
        var w = Sh.who(m.from), mine = team ? String(m.from).indexOf('team:') === 0 : m.from === u.id; if (m.by && team) w.sub = 'by ' + (Store.userById(m.by) || { name: '' }).name;
        return '<div class="msg ' + (mine ? 'mine ' : '') + w.cls + '"><div class="mb"><div class="mh"><b>' + (mine ? 'You' : esc(w.name)) + '</b><span>' + esc(w.sub) + '</span><time>' + DS.fmtStamp(m.at) + '</time></div><p>' + esc(m.text) + '</p></div></div>';
      }).join('') + '</div>' +
        (sel.kind === 'system' ? '<div class="i-ro">This is an automatic notification. Use Complaints if something is wrong.</div>' : '<form class="reply" data-form="' + (team ? 'team-reply' : 'inbox-reply') + '" data-t="' + sel.id + '" data-m="' + (team || '') + '"><textarea name="text" rows="2" placeholder="Write a reply…" aria-label="Reply"></textarea><button class="btn-brand slim" type="submit">' + icon('send') + 'Send</button></form>');
    }
    return '<div class="inbox' + (sel ? ' has-sel' : '') + '"><div class="i-list">' + (list || UI.empty('inbox', 'No messages yet', 'Messages from the team appear here.')) + '</div><div class="i-pane">' + pane + '</div></div>';
  };
  Sh.threadActions = function (u, t) {
    var h = '', m = t.munId ? Store.munById(t.munId) : null;
    if (m && u.role === 'host' && m.hostId === u.id && (m.status === 'revision' || m.status === 'rejected' || m.status === 'draft')) h += '<button class="btn-dark sm" data-nav="host/muns/edit/' + m.id + '">' + icon('edit') + (m.status === 'rejected' ? 'Edit and resubmit' : 'Edit and resubmit') + '</button>';
    if (m && u.role === 'host' && m.hostId === u.id && m.status === 'awaiting_host') h += '<button class="btn-dark sm" data-nav="host/muns/review/' + m.id + '">Review and confirm</button>';
    if (t.kind === 'cnic' && u.role !== 'admin' && u.cnic && u.cnic.status === 'rejected') h += '<button class="btn-dark sm" data-nav="' + (u.role === 'host' ? 'host/verify' : 'amb/verify') + '">Resubmit CNIC</button>';
    if (m && m.status === 'accepted') h += '<button class="btn-line sm" data-nav="mun/' + m.id + '">View public page</button>';
    if (u.role === 'admin' && m && (m.status === 'pending')) h += '<button class="btn-dark sm" data-nav="admin/muns/' + m.id + '">Open MUN review</button>';
    if (u.role === 'admin' && t.complaintId) h += '<button class="btn-dark sm" data-nav="admin/complaints/' + t.complaintId + '">Open complaint</button>';
    return h;
  };
  App.form('inbox-reply', function (d, f) {
    var u = Store.me(), t = Store.threadById(f.dataset.t); if (!t) return;
    if ((d.text || '').length < 2) { UI.toast('Write a message first', 'warn'); return; }
    if (u.role === 'admin' && t.complaintId) Store.replyComplaint(t.complaintId, u.id, d.text); else Store.postMessage(t, u.id, d.text);
    Store.markRead(u, t); App.refresh(); setTimeout(function () { var m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; }, 30);
  });
  App.form('team-reply', function (d, f) {
    var u = Store.me(), t = Store.threadById(f.dataset.t); if (!t) return;
    if ((d.text || '').length < 2) { UI.toast('Write a message first', 'warn'); return; }
    Store.teamReply(f.dataset.m, t, u.id, d.text); App.refresh();
  });
  App.hooks.render.push(function (p, before) { if (before) return; var m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; });

  Sh.idPhoto = function (u) {
    var src = Store.previews[u.id];
    return src ? '<img class="id-img" alt="Uploaded CNIC photo" src="' + src + '">' : Art.idPlaceholder(u.name);
  };
  Sh.cnicPanel = function (u, o) {
    o = o || {}; var c = u.cnic || { status: 'none' }, h = '';
    var head = '<div class="cn-head"><span class="cn-i">' + Art.icon3('idcard', 'purple', 44) + '</span><div><h2>' + (o.title || 'CNIC verification') + '</h2><p>' + (o.sub || 'We check your CNIC before your MUN can go live. It is stored encrypted and only admins with permission can open it.') + '</p></div>' + UI.st('cnic', c.status) + '</div>';
    if (c.status === 'verified') h = head + UI.banner('success', 'Verified', 'CNIC ' + DS.maskCnic(c.number) + ' was verified by the team.');
    else if (c.status === 'submitted') h = head + UI.banner('info', 'Waiting for admin review', 'CNIC ' + DS.maskCnic(c.number) + ' was submitted. The result arrives in your Messages. Nothing else is needed from you.') + '<div class="id-prev">' + Sh.idPhoto(u) + '</div>';
    else {
      h = head + (c.status === 'rejected' ? UI.banner('error', 'CNIC not verified', esc(c.reason || 'The photo could not be read.') + ' Fix it below and send it again.') : '') +
        '<form data-form="cnic-form" data-uid="' + u.id + '" novalidate><div class="row2">' + UI.field({ label: 'CNIC number', name: 'number', fmt: 'cnic', ph: '35202-1234567-1', max: 15, value: c.number || '', hint: 'Format 12345-1234567-1' }) +
        UI.field({ label: 'Photo of the front of your CNIC', name: 'photo', type: 'file', accept: 'image/*', hint: 'No file handy? Skip it: the prototype attaches a sample photo.' }) + '</div>' +
        (o.payout ? '<h3 class="sub-h">Bank details for payouts</h3><div class="row2">' + UI.field({ label: 'Bank name', name: 'bank', value: (u.payout && u.payout.bank) || '' }) + UI.field({ label: 'Account title', name: 'title', value: (u.payout && u.payout.title) || u.name }) + '</div>' + UI.field({ label: 'Account number or IBAN', name: 'account', value: (u.payout && u.payout.account) || '', ph: 'PK00 BANK 0000 0000 0000' }) : '') +
        '<div class="form-actions"><button class="btn-brand slim" type="submit">' + (c.status === 'rejected' ? 'Resubmit for verification' : 'Submit for verification') + '</button></div></form>';
    }
    return '<section class="pcard cnic">' + h + '</section>';
  };
  App.form('cnic-form', function (d, f) {
    var u = Store.userById(f.dataset.uid), bad = false;
    if (!DS.cnicOk(d.number)) { UI.fieldErr(f, 'number', 'Enter the CNIC as 12345-1234567-1.'); bad = true; }
    if (f.querySelector('[name="bank"]')) {
      if ((d.bank || '').length < 2) { UI.fieldErr(f, 'bank', 'Enter the bank name.'); bad = true; }
      if ((d.title || '').length < 2) { UI.fieldErr(f, 'title', 'Enter the account title.'); bad = true; }
      if ((d.account || '').replace(/\s/g, '').length < 8) { UI.fieldErr(f, 'account', 'Enter the account number or IBAN.'); bad = true; }
    }
    if (bad) return;
    var go = function (url) {
      var payout = f.querySelector('[name="bank"]') ? { bank: d.bank, title: d.title, account: d.account } : u.payout;
      if (u.role === 'ambassador') Store.ambSubmit(u.id, { number: d.number, photo: d.photo || 'cnic-front.jpg', previewUrl: url, payout: payout });
      else { if (payout) u.payout = payout; Store.submitCnic(u.id, { number: d.number, photo: d.photo || 'cnic-front.jpg', previewUrl: url }); }
      UI.toast('CNIC submitted. The team will review it.'); DS.Header.sync();
      if (Sh.afterCnic) Sh.afterCnic(u); else App.refresh();
    };
    var file = d.photo_file;
    if (file && file.size) { var fr = new FileReader(); fr.onload = function () { go(String(fr.result)); }; fr.onerror = function () { go(''); }; fr.readAsDataURL(file); } else go('');
  });

  Sh.passCard = function (seat) {
    var info = Store.seatInfo(seat), m = info.mun, code = Store.passCode(seat), past = DS.parse(m.end) < DS.today;
    var state = !info.paid ? UI.st('pay', 'pending') : seat.checkedInAt ? UI.st('seat', 'present') : past ? '<span class="st st-gray">Event ended</span>' : UI.st('seat', 'registered');
    return '<article class="pass' + (info.paid ? '' : ' unpaid') + '"><div class="pass-l"><span class="pass-k">' + esc(m.name) + '</span><h3>' + esc(seat.name) + '</h3><div class="pass-r"><span class="code sm">' + esc(seat.committee) + '</span><b>' + esc(seat.portfolio) + '</b></div>' +
      '<div class="pass-d">' + icon('calendar') + DS.range(m.start, m.end) + '</div><div class="pass-d">' + icon('pin') + esc(m.venue) + ', ' + esc(m.city) + '</div><div class="pass-s">' + state + (seat.checkedInAt ? '<small>Checked in ' + DS.fmtStamp(seat.checkedInAt) + '</small>' : '') + '</div></div>' +
      '<div class="pass-q">' + (info.paid ? Art.qr(code, 128) + '<small>' + esc(code) + '</small>' : '<div class="pass-wait">' + icon('clock') + '<span>Pass unlocks when the payment is confirmed</span></div>') + '</div>' +
      '<div class="pass-a">' + (info.paid ? '<button class="btn-line sm" data-act="pass-print" data-v="' + seat.id + '">' + icon('download') + 'Download PDF</button><button class="btn-line sm" data-act="pass-big" data-v="' + seat.id + '">' + icon('qr') + 'Full screen</button>' : '') + '</div></article>';
  };
  function passPrint(seat) {
    var info = Store.seatInfo(seat), m = info.mun, code = Store.passCode(seat);
    return '<div class="print-pass"><div class="pp-brand">The Delegate Suite</div><h1>' + esc(m.name) + '</h1><p class="pp-sub">' + DS.range(m.start, m.end) + ' · ' + esc(m.venue) + ', ' + esc(m.city) + '</p><div class="pp-qr">' + Art.qr(code, 300) + '</div><p class="pp-code">' + esc(code) + '</p><h2>' + esc(seat.name) + '</h2><p class="pp-seat">' + esc(seat.committee) + ' · ' + esc(seat.portfolio) + '</p><p class="pp-fine">Show this QR code at the entrance. Each pass can be scanned once. Fees are not refundable.</p></div>';
  }
  App.act('pass-print', function (el) {
    var seat = Store.seatById(el.dataset.v), m = Store.munById(seat.munId);
    Pdf().pass({ mun: m.name, dates: DS.range(m.start, m.end), venue: m.venue + ', ' + m.city, name: seat.name, committee: seat.committee, portfolio: seat.portfolio, code: Store.passCode(seat) }).save('pass-' + seat.id + '.pdf');
  });
  App.act('pass-big', function (el) {
    var s = Store.seatById(el.dataset.v), m = Store.munById(s.munId);
    UI.modal.open('<div class="big-pass"><small>' + esc(m.name) + '</small><h2>' + esc(s.name) + '</h2><p><span class="code sm">' + esc(s.committee) + '</span> ' + esc(s.portfolio) + '</p>' + Art.qr(Store.passCode(s), 280) + '<code>' + esc(Store.passCode(s)) + '</code><p class="m-fine">Raise screen brightness and hold it to the scanner.</p></div>', { size: 'sm', label: 'QR pass' });
  });
  function Pdf() { return DS.Pdf; }
  Sh.methodName = function (k) { return { card: 'Card', wallet: 'Mobile wallet', bank: 'Bank account', qr: 'Bank account', manual: 'Added by organiser' }[k] || k; };
  Sh.receiptHtml = function (p) {
    var m = Store.munById(p.munId), reg = p.regId ? Store.regById(p.regId) : null, payer = Store.userById(p.payerId);
    var methodName = Sh.methodName(p.method);
    return '<div class="receipt"><div class="rc-top"><b>The Delegate Suite</b><span>Receipt ' + esc(p.receiptNo || '—') + '</span></div><h2>' + DS.money(p.amount) + '</h2><p class="rc-st">' + UI.st('pay', p.status) + '</p>' +
      '<dl><dt>MUN</dt><dd>' + esc(m.name) + '</dd><dt>Seats</dt><dd>' + p.seats + ' × ' + DS.money(m.fee) + '</dd><dt>Paid by</dt><dd>' + esc(p.payerName) + (payer ? ' · ' + esc(payer.email) : '') + '</dd><dt>Method</dt><dd>' + esc(methodName) + (p.method === 'manual' ? '' : ' via Bank Alfalah gateway') + '</dd>' + (p.discount ? '<dt>Referral</dt><dd>' + esc(p.refCode) + ' (−' + DS.money(p.discount) + ')</dd>' : '') + '<dt>Reference</dt><dd>' + esc(p.ref) + '</dd><dt>Date</dt><dd>' + DS.fmtStamp(p.at) + '</dd>' + (reg && reg.type === 'delegation' ? '<dt>Delegation</dt><dd>' + esc((Store.db().delegations.filter(function (d) { return d.id === reg.delegationId; })[0] || {}).name || '') + '</dd>' : '') + (p.reason ? '<dt>Reason</dt><dd>' + esc(p.reason) + '</dd>' : '') + '</dl><p class="rc-fine">Registration fees are not refundable.</p></div>';
  };
  Sh.receiptModal = function (id) {
    var p = Store.db().payments.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    UI.modal.open(Sh.receiptHtml(p) + '<div class="m-actions"><button class="btn-line" data-act="mclose">Close</button><button class="btn-dark" data-act="receipt-print" data-v="' + p.id + '">' + icon('download') + 'Download PDF</button></div>', { size: 'sm', label: 'Receipt' });
  };
  App.act('receipt-view', function (el) { Sh.receiptModal(el.dataset.v); });
  App.act('receipt-print', function (el) {
    var p = Store.db().payments.filter(function (x) { return x.id === el.dataset.v; })[0], m = Store.munById(p.munId), payer = Store.userById(p.payerId);
    Pdf().receipt({ receiptNo: p.receiptNo, amount: DS.money(p.amount), status: UI.stLabel('pay', p.status), rows: [['MUN', m.name], ['Seats', p.seats + ' x ' + DS.money(m.fee)], ['Paid by', p.payerName + (payer ? ' | ' + payer.email : '')], ['Method', Sh.methodName(p.method)], ['Reference', p.ref], ['Date', DS.fmtStamp(p.at)]].concat(p.discount ? [['Referral', p.refCode + ' (-' + DS.money(p.discount) + ')']] : []), fine: 'Registration fees are not refundable.' }).save('receipt-' + (p.receiptNo || p.id) + '.pdf');
  });

  Sh.relatedMuns = function (u) {
    var ids = {}, out = [];
    if (u.role === 'host') Store.hostMuns(u.id).forEach(function (m) { ids[m.id] = 1; });
    else if (u.role === 'ambassador') Store.ambMuns(u.id).forEach(function (m) { ids[m.id] = 1; });
    else Store.seatsOfUser(u).forEach(function (s) { ids[s.munId] = 1; });
    Object.keys(ids).forEach(function (id) { out.push(Store.munById(id)); });
    return out;
  };
  Sh.complaintsHtml = function (u, base, selId) {
    var list = Store.complaintsOf(u), mine = list.map(function (c) {
      var t = Store.threadFor('complaint:' + c.id, '', 'complaint', []);
      return '<a class="crow" href="#' + base + '/inbox/' + t.id + '" data-nav="' + base + '/inbox/' + t.id + '"><div><b>' + esc(c.ticket) + ' · ' + esc(c.category) + '</b><small>' + esc(c.details.length > 90 ? c.details.slice(0, 90) + '…' : c.details) + '</small></div><div class="cr-r">' + UI.st('complaint', c.status) + '<small>' + DS.ago(c.createdAt) + '</small></div></a>';
    }).join('');
    var muns = Sh.relatedMuns(u), opts = [['', 'Not about a specific MUN']].concat(muns.map(function (m) { return [m.id, m.name]; }));
    return '<div class="two-col"><section class="pcard"><div class="pc-h"><h2>Make a complaint</h2></div><p class="pc-p">Tell us what went wrong. The admin queue assigns it to a person, and every reply and the final result arrive in your Messages.</p>' +
      '<form data-form="complaint" novalidate>' + UI.field({ label: 'What is it about?', name: 'category', type: 'select', options: [['', 'Choose a category']].concat(DS.CATEGORIES.map(function (c) { return [c, c]; })) }) + UI.field({ label: 'Related MUN (optional)', name: 'mun', type: 'select', options: opts }) +
      UI.field({ label: 'Details', name: 'details', type: 'textarea', rows: 5, ph: 'What happened, when, and who was involved?', hint: 'At least 20 characters.' }) + UI.field({ label: 'Attachment (optional)', name: 'att', type: 'file', accept: 'image/*,.pdf' }) +
      '<div class="form-actions"><button class="btn-brand slim" type="submit">Submit complaint</button></div></form></section>' +
      '<section class="pcard"><div class="pc-h"><h2>Your complaints</h2></div>' + (mine || UI.empty('flag', 'No complaints', 'Anything you file will be tracked here.')) + '</section></div>';
  };
  App.form('complaint', function (d, f) {
    var u = Store.me(), bad = false;
    if (!d.category) { UI.fieldErr(f, 'category', 'Choose a category.'); bad = true; }
    if ((d.details || '').length < 20) { UI.fieldErr(f, 'details', 'Please write at least 20 characters so we can investigate.'); bad = true; }
    if (bad) return;
    var c = Store.fileComplaint(u, { category: d.category, munId: d.mun || null, details: d.details, attachment: d.att || null });
    DS.Header.sync();
    UI.modal.open('<div class="done-badge sm">' + Art.icon3('check', 'green', 56) + '</div><h2 class="m-title sm">Complaint received</h2><p class="m-text center">Your ticket number is <b>' + esc(c.ticket) + '</b>. It is in the admin queue now. Replies and the final result will be posted in your Messages.</p><div class="m-actions"><button class="btn-line" data-act="mclose">Stay here</button><button class="btn-dark" data-act="cmp-open" data-v="' + c.id + '">Open conversation</button></div>', { size: 'sm' });
    App.refresh();
  });
  App.act('cmp-open', function (el) {
    var u = Store.me(), t = Store.threadFor('complaint:' + el.dataset.v, '', 'complaint', []); UI.modal.close();
    App.go(({ delegate: 'me', host: 'host', ambassador: 'amb' }[u.role]) + '/inbox/' + t.id);
  });

  Sh.settingsHtml = function (u) {
    var notif = [['reminders', 'Event reminders', 'A message the day before your MUN starts.'], ['receipts', 'Receipts and payouts', 'Payment confirmations and payout statements.'], ['messages', 'Replies from the team', 'Revisions, complaint replies and CNIC results.']];
    var av = u.avatar ? '<img class="set-av" alt="Profile photo" src="' + esc(u.avatar) + '">' : '<span class="set-av ph">' + esc(DS.initials(u.name)) + '</span>';
    var dark = DS.Theme.get() === 'dark';
    return '<div class="set-grid"><section class="pcard"><div class="pc-h"><h2>Profile</h2></div><div class="av-row">' + av + '<div><b>' + esc(u.name) + '</b><small>' + UI.stLabel('role', u.role) + (u.label ? ' · ' + esc(u.label) : '') + '</small><label class="btn-line sm file-btn">' + icon('image') + (u.avatar ? 'Change photo' : 'Add a photo') + '<input type="file" accept="image/*" data-chg="avatar" hidden></label>' + (u.avatar ? '<button class="lnk" data-act="avatar-clear">Remove</button>' : '') + '</div></div>' +
      '<form data-form="settings" novalidate><div class="row2">' + UI.field({ label: 'Full name', name: 'name', value: u.name }) + UI.field({ label: 'City', name: 'city', value: u.city }) + '</div>' +
      (u.role === 'delegate' ? UI.field({ label: 'Institution', name: 'institution', value: u.institution }) : '') +
      '<div class="row2">' + UI.field({ label: 'Email', name: 'email', value: u.email, attrs: 'readonly disabled', hint: 'Fixed once registered.' }) + UI.field({ label: 'Mobile number', name: 'phone', value: u.phone, attrs: 'readonly disabled', hint: 'Fixed once registered.' }) + '</div>' +
      '<p class="lock-note">' + icon('lock') + 'Your email and number are locked for safety. <button type="button" class="lnk" data-act="req-change" data-f="email">Request an email change</button> · <button type="button" class="lnk" data-act="req-change" data-f="phone">Request a number change</button></p><div class="form-actions"><button class="btn-brand slim" type="submit">Save changes</button></div></form></section>' +
      '<div class="set-side"><section class="pcard"><div class="pc-h"><h2>Appearance</h2></div><label class="switch-row"><span><b>Dark mode</b><small>Easier on the eyes at night. Remembered on this device.</small></span><input type="checkbox" class="switch" data-chg="dark"' + (dark ? ' checked' : '') + '></label></section>' +
      '<section class="pcard"><div class="pc-h"><h2>Notifications</h2></div><p class="pc-p">All notices stay inside the platform. No email is sent.</p>' + notif.map(function (n) { return '<label class="switch-row"><span><b>' + n[1] + '</b><small>' + n[2] + '</small></span><input type="checkbox" class="switch" data-chg="notif" data-k="' + n[0] + '"' + (u.notif && u.notif[n[0]] ? ' checked' : '') + '></label>'; }).join('') + '</section></div></div>';
  };
  App.act('req-change', function (el) {
    var f = el.dataset.f;
    UI.modal.open('<h2 class="m-title sm">Request a ' + (f === 'email' ? 'new email' : 'new number') + '</h2><p class="m-text">The team checks this for your account’s safety and replies in your Messages.</p><form data-form="req-change" data-f="' + f + '" novalidate>' + UI.field({ label: f === 'email' ? 'New email' : 'New mobile number', name: 'value', type: f === 'email' ? 'email' : 'text', ph: f === 'email' ? '' : '0300-1234567' }) + UI.field({ label: 'Why do you need the change?', name: 'reason', type: 'textarea', rows: 3 }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Send request</button></div></form>', { size: 'sm' });
  });
  App.form('req-change', function (d, f) {
    var r = Store.requestChange(Store.me(), f.dataset.f, d.value, d.reason); if (!r.ok) { UI.fieldErr(f, 'value', r.error); return; }
    UI.modal.close(); DS.Header.sync(); UI.toast('Request sent. Ticket ' + r.ticket);
  });
  App.form('settings', function (d, f) {
    var u = Store.me();
    if ((d.name || '').length < 2) { UI.fieldErr(f, 'name', 'Enter your name.'); return; }
    Store.updateProfile(u.id, { name: d.name, city: d.city, institution: d.institution }); DS.Header.sync(); UI.toast('Profile saved'); App.refresh();
  });
  App.chg('dark', function (el) { DS.Theme.set(el.checked ? 'dark' : 'light'); });
  App.chg('avatar', function (el) {
    var file = el.files && el.files[0]; if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas'), n = 160, r = Math.min(img.width, img.height), ctx = c.getContext('2d'); c.width = c.height = n;
        ctx.drawImage(img, (img.width - r) / 2, (img.height - r) / 2, r, r, 0, 0, n, n);
        Store.updateProfile(Store.me().id, { avatar: c.toDataURL('image/jpeg', 0.82) }); DS.Header.sync(); App.refresh(); UI.toast('Photo updated');
      };
      img.onerror = function () { UI.toast('That file is not an image.', 'warn'); }; img.src = String(fr.result);
    };
    fr.readAsDataURL(file);
  });
  App.act('avatar-clear', function () { Store.updateProfile(Store.me().id, { avatar: '' }); DS.Header.sync(); App.refresh(); });
  App.chg('notif', function (el) { Store.setNotif(Store.me().id, el.dataset.k, el.checked); UI.toast('Preference saved'); });

  Sh.prevKey = ''; Sh.curKey = '';
  App.hooks.render.push(function (p, before) { if (before) { Sh.prevKey = Sh.curKey; Sh.curKey = p.key; } });
  Sh.skip = function () { return Sh.prevKey === Sh.curKey; };

  Sh.munRow = function (m, right) {
    return '<div class="mrow"><div class="mr-img" style="background:var(--soft-2)">' + (m.image ? '<img alt="" src="' + esc(m.image) + '">' : Art.svg(m.scene, m.hue, m.id, 0, '')) + '</div><div class="mr-b"><b>' + esc(m.name) + '</b><small>' + esc(m.city) + ' · ' + DS.range(m.start, m.end) + '</small></div><div class="mr-r">' + (right || '') + '</div></div>';
  };
  Sh.notFound = function (what) { return UI.empty('search', what + ' not found', 'It may have been removed or belong to another account.'); };
})();
