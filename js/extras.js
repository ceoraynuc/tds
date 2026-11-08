(function () {
  'use strict';
  var DS = window.DS, Store = DS.Store;
  var db = function () { return Store.db(); };
  var userById = function (id) { return Store.userById(id); };

  function migrate() {
    var d = db(); if (!d) return;
    if (!d.reviews) {
      d.reviews = []; var r = DS.rng(777), n = 0;
      d.muns.forEach(function (m) {
        if (m.status !== 'accepted' || m.end >= DS.iso(DS.today)) return;
        var count = 3 + Math.floor(r() * 6);
        for (var i = 0; i < count; i++) {
          var stars = r() < 0.72 ? 5 : r() < 0.8 ? 4 : r() < 0.7 ? 3 : 2, name = DS.FIRST[Math.floor(r() * DS.FIRST.length)] + ' ' + DS.LAST[Math.floor(r() * DS.LAST.length)];
          d.reviews.push({ id: 'R' + (++n), munId: m.id, hostId: m.hostId, userId: null, name: name, stars: stars, text: ['Well organised from start to finish.', 'Great committees and fair chairs.', 'Registration was smooth.', 'Good value for the fee.', 'Venue was a bit crowded.'][Math.floor(r() * 5)], at: DS.iso(DS.parse(m.end)) });
        }
      });
    }
    if (!d.changeReqs) d.changeReqs = [];
    d.muns.forEach(function (m) { if (!m.image || /picsum\.photos/.test(m.image)) m.image = window.Art.sampleCover(m.id); if (!m.logo) m.logo = window.Art.sampleLogo(m.name); });
  }
  var osm = Store.saveMun; Store.saveMun = function (data, byId) { var m = osm(data, byId); var ch = false; if (!m.image) { m.image = window.Art.sampleCover(m.id); ch = true; } if (!m.logo) { m.logo = window.Art.sampleLogo(m.name); ch = true; } if (ch) Store.save(); return m; };
  var oi = Store.init; Store.init = function () { var x = oi(); migrate(); Store.save(); return x; };
  var orr = Store.reset; Store.reset = function () { orr(); migrate(); Store.save(); };

  Store.reviewsOfMun = function (munId) { return db().reviews.filter(function (r) { return r.munId === munId; }); };
  Store.hostRating = function (hostId) {
    var l = db().reviews.filter(function (r) { return r.hostId === hostId; });
    if (!l.length) return { avg: 0, n: 0 };
    return { avg: l.reduce(function (a, r) { return a + r.stars; }, 0) / l.length, n: l.length };
  };
  Store.canReview = function (u, m) {
    if (!u || u.role !== 'delegate' || m.end >= DS.iso(DS.today)) return false;
    var mine = Store.mySeats(u).some(function (s) { return s.munId === m.id; });
    return mine && !db().reviews.some(function (r) { return r.munId === m.id && r.userId === u.id; });
  };
  Store.addReview = function (u, munId, stars, text) {
    var m = Store.munById(munId); stars = Number(stars);
    if (!Store.canReview(u, m)) return { ok: false, error: 'You can review a MUN you attended once it has ended.' };
    if (!(stars >= 1 && stars <= 5)) return { ok: false, error: 'Choose 1 to 5 stars.' };
    db().reviews.push({ id: Store._nid('R'), munId: munId, hostId: m.hostId, userId: u.id, name: u.name, stars: stars, text: String(text || '').slice(0, 300), at: DS.iso(DS.today) });
    Store.save(); return { ok: true };
  };
  Store.badgeFor = function (m) {
    var r = Store.hostRating(m.hostId); if (r.n >= 3 && r.avg >= 4.6) return 'Delegate favorite';
    var s = Store.munSeats(m); if (s.total && (s.total - s.left) / s.total >= 0.6) return 'Popular pick';
    return '';
  };

  var undoSnap = null;
  Store.undoMark = function (label) { undoSnap = { s: Store._snap(), label: label, at: Date.now() }; };
  Store.undoAvailable = function () { return undoSnap && Date.now() - undoSnap.at < 60000 ? undoSnap.label : null; };
  Store.undo = function () {
    if (!undoSnap) return false; var uid = db().session.userId; Store._restore(undoSnap.s); db().session.userId = uid; undoSnap = null; Store.save(); return true;
  };

  Store.updateMember = function (seatId, o, byId) {
    var s = Store.seatById(seatId); if (!s) return { ok: false, error: 'Seat not found.' };
    var name = String(o.name || '').trim(), email = String(o.email || '').trim().toLowerCase();
    if (name.length < 2) return { ok: false, error: 'Enter the member’s full name.' };
    if (!DS.emailOk(email)) return { ok: false, error: 'Enter a valid email.' };
    var clash = db().seats.some(function (x) { return x.id !== s.id && x.munId === s.munId && x.email && x.email.toLowerCase() === email; });
    if (clash) return { ok: false, error: 'Another seat at this MUN already uses that email.' };
    var old = s.name + ' <' + (s.email || '') + '>'; s.name = name; s.email = email;
    Store.audit(byId, 'Corrected delegation member ' + old, { before: old, after: name + ' <' + email + '>' }); Store.save(); return { ok: true };
  };
  Store.resendInvite = function (seatId, byId) {
    var s = Store.seatById(seatId), m = Store.munById(s.munId); if (!s.email) return { ok: false, error: 'This member has no email.' };
    var key = 'invite:' + s.id, t = Store._thread(key, 'Your pass for ' + m.name, 'system', [], { munId: m.id }); t.emails = [s.email.toLowerCase()];
    Store._say(t, 'system', 'Hello ' + s.name + ', you were registered for ' + m.name + ' as ' + s.committee + ' · ' + s.portfolio + '. Log in with this email to see your QR pass.');
    Store.audit(byId, 'Resent the invite to ' + s.name); Store.save(); return { ok: true };
  };

  Store.markAllRead = function (u) {
    var list = u.role === 'admin' ? db().threads : Store.userThreads(u);
    list.forEach(function (t) { Store.markRead(u, t); }); Store.save();
  };

  Store.requestChange = function (u, field, value, reason) {
    value = String(value || '').trim();
    if (field === 'email' && !DS.emailOk(value)) return { ok: false, error: 'Enter a valid email.' };
    if (field === 'phone' && !DS.phoneOk(value)) return { ok: false, error: 'Enter a number like 0300-1234567.' };
    if (!value) return { ok: false, error: 'Enter the new value.' };
    var r = Store.fileComplaint(u, { category: 'Something else', details: 'Please change my ' + field + ' to ' + value + '. Reason: ' + (reason || 'not given') + '.', munId: null });
    db().changeReqs.push({ id: Store._nid('Q'), userId: u.id, field: field, value: value, at: new Date().toISOString() }); Store.save();
    return { ok: true, ticket: r.ticket };
  };

  Store.regSeries = function (munId, days) {
    days = days || 30; var out = [], map = {}, i;
    db().regs.filter(function (r) { return r.munId === munId && r.status !== 'pending'; }).forEach(function (r) { var k = String(r.createdAt).slice(0, 10); map[k] = (map[k] || 0) + r.seatIds.length; });
    for (i = days - 1; i >= 0; i--) { var k2 = DS.isoPlus(-i); out.push({ day: k2, n: map[k2] || 0 }); }
    return out;
  };
  Store.committeeFill = function (m) {
    return m.committees.map(function (c) { var total = c.portfolios.length, used = db().seats.filter(function (s) { return s.munId === m.id && s.committee === c.code; }).length; return { code: c.code, name: c.name, total: total, used: used }; });
  };

  Store.globalSearch = function (q) {
    q = String(q || '').toLowerCase().trim(); if (q.length < 2) return null;
    var has = function () { return Array.prototype.slice.call(arguments).join(' ').toLowerCase().indexOf(q) >= 0; }, d = db();
    return {
      muns: d.muns.filter(function (m) { var h = userById(m.hostId); return has(m.name, m.city, m.venue, h && h.name); }).slice(0, 8),
      users: d.users.filter(function (u) { return has(u.name, u.email, u.phone); }).slice(0, 10),
      payments: d.payments.filter(function (p) { return has(p.ref, p.receiptNo, p.payerName); }).slice(0, 8),
      complaints: d.complaints.filter(function (c) { return has(c.ticket, c.text); }).slice(0, 6)
    };
  };
})();
