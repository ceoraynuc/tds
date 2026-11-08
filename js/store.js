(function () {
  'use strict';
  var DS = window.DS, Store = (DS.Store = {});
  var KEY = 'ds-v5-state', db = null;
  Store.previews = {};

  function load() {
    try { var s = localStorage.getItem(KEY); if (s) { var o = JSON.parse(s); if (o && o.v === 4) return o; } } catch (e) { }
    return null;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { } }
  Store.save = save;
  Store.init = function () { db = load(); if (!db) { db = seed(); save(); } return db; };
  Store.reset = function () { try { localStorage.removeItem(KEY); } catch (e) { } Store.previews = {}; db = seed(); save(); };
  Store.db = function () { return db; };
  Store._thread = function () { return thread.apply(null, arguments); }; Store._say = function () { return say.apply(null, arguments); }; Store._nid = function (p) { return nid(p); };
  Store._snap = function () { return JSON.stringify(db); };
  Store._restore = function (s) { db = JSON.parse(s); save(); };

  function nid(p) { db.seq++; return p + db.seq; }
  function nowIso() { return new Date().toISOString(); }
  function dayIso(offsetDays, hour) { var d = DS.plus(offsetDays); d.setHours(hour == null ? 10 : hour, Math.floor(Math.random() * 50), 0, 0); return d.toISOString(); }
  function find(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i]; return null; }
  function shuffle(a, r) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function sig(s) {
    var h = 2166136261, str = 'ds-secret-v1|' + s;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ('000000' + (h >>> 0).toString(36)).slice(-6);
  }
  Store.userById = function (id) { return id ? find(db.users, id) : null; };
  Store.munById = function (id) { return find(db.muns, id); };
  Store.seatById = function (id) { return find(db.seats, id); };
  Store.regById = function (id) { return find(db.regs, id); };
  Store.threadById = function (id) { return find(db.threads, id); };
  Store.complaintById = function (id) { return find(db.complaints, id); };
  var userById = Store.userById, munById = Store.munById;
  function isAdminId(id) { var u = userById(id); return !!u && u.role === 'admin'; }

  function audit(actorId, text, diff) {
    var u = userById(actorId);
    db.audit.unshift({ id: nid('L'), at: nowIso(), actorId: actorId || null, actor: u ? u.name : (actorId === 'system' ? 'System' : 'Someone'), role: u ? (u.label || u.role) : 'system', text: text, diff: diff || null });
    if (db.audit.length > 400) db.audit.length = 400;
  }
  Store.audit = audit;

  function thread(key, subject, kind, participants, meta) {
    var t = null;
    for (var i = 0; i < db.threads.length; i++) if (db.threads[i].key === key) { t = db.threads[i]; break; }
    if (!t) {
      t = { id: nid('T'), key: key, subject: subject, kind: kind, participants: [], msgs: [], reads: {}, adminUnread: false, updatedAt: nowIso(), munId: null, complaintId: null };
      db.threads.push(t);
    }
    (participants || []).forEach(function (p) { if (p && t.participants.indexOf(p) < 0) t.participants.push(p); });
    if (meta) Object.keys(meta).forEach(function (k) { t[k] = meta[k]; });
    return t;
  }
  function say(t, from, text, at) {
    t.msgs.push({ id: nid('M'), from: from, text: text, at: at || nowIso() });
    t.updatedAt = at || nowIso();
    var fromAdmin = from === 'system' || isAdminId(from);
    if (!fromAdmin) t.adminUnread = true;
    return t;
  }
  Store.say = say;
  Store.threadFor = thread;
  Store.notify = function (userId, subject, text) {
    var t = thread('sys:' + userId, 'Notifications', 'system', [userId]);
    t.subject = 'Notifications';
    say(t, 'system', text);
    return t;
  };
  function mutate(fn) { var r = fn(); save(); return r; }
  Store.userThreads = function (u) {
    return db.threads.filter(function (t) { return t.participants.indexOf(u.id) >= 0 || (t.emails && u.email && t.emails.indexOf(u.email.toLowerCase()) >= 0); }).sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; });
  };
  Store.threadUnread = function (u, t) {
    if (u.role === 'admin') return !!t.adminUnread;
    var last = t.msgs[t.msgs.length - 1];
    return !!last && (t.reads[u.id] || 0) < t.msgs.length && last.from !== u.id;
  };
  Store.unreadCount = function (u) {
    if (!u) return 0;
    var list = u.role === 'admin' ? db.threads : Store.userThreads(u), n = 0;
    list.forEach(function (t) { if (Store.threadUnread(u, t)) n++; });
    return n;
  };
  Store.markRead = function (u, t) { if (u.role === 'admin') t.adminUnread = false; else t.reads[u.id] = t.msgs.length; save(); };
  Store.postMessage = function (t, from, text) { say(t, from, text); save(); };

  function committee(code, salt, seats) {
    var T = DS.COMMITTEES[code], r = DS.rng(DS.hash(code + salt)), pool;
    if (T.kind === 'country') {
      pool = shuffle(DS.COUNTRIES.slice(), r);
      if (code === 'UNSC') {
        var p5 = ['China', 'France', 'Russia', 'United Kingdom', 'United States'];
        pool = p5.concat(pool.filter(function (c) { return p5.indexOf(c) < 0; }));
      }
    } else if (T.kind === 'cabinet') pool = DS.CABINET.slice();
    else if (T.kind === 'outlets') pool = DS.OUTLETS.slice();
    else pool = DS.HOUSE.slice();
    return { code: code, name: T.name, topic: T.topic, portfolios: pool.slice(0, Math.min(seats || T.seats, pool.length)) };
  }
  function sceneFor(codes) { return codes.indexOf('JCC') >= 0 ? 'rings' : codes.indexOf('HOD') >= 0 ? 'columns' : 'hemicycle'; }

  function takenMap(munId) {
    var m = {};
    db.seats.forEach(function (s) { if (s.munId === munId) m[s.committee + '|' + s.portfolio] = s; });
    return m;
  }
  Store.takenMap = takenMap;
  function addOrder(o) {
    var mun = munById(o.munId), regId = nid('R'), n = o.seats.length, total = o.amount != null ? o.amount : n * mun.fee;
    var reg = { id: regId, munId: mun.id, type: o.type, delegationId: null, payerId: o.payerId || null, payerName: o.payerName, payerEmail: o.payerEmail || '', seatIds: [], amount: total, createdAt: o.at, status: o.status === 'pending' ? 'pending' : 'confirmed', paymentId: null };
    if (o.type === 'delegation') {
      var del = { id: nid('D'), name: o.delegationName, institution: o.institution || '', headId: o.payerId || null, headName: o.payerName, headEmail: o.payerEmail || '', munId: mun.id, regId: regId };
      db.delegations.push(del); reg.delegationId = del.id;
    }
    o.seats.forEach(function (s) {
      var seat = { id: nid('S'), regId: regId, munId: mun.id, committee: s.committee, portfolio: s.portfolio, name: s.name, email: s.email || '', phone: s.phone || '', institution: s.institution || o.institution || '', userId: s.userId || null, isHead: !!s.isHead, checkedInAt: null, award: null };
      db.seats.push(seat); reg.seatIds.push(seat.id);
    });
    var pay = { id: nid('P'), regId: regId, munId: mun.id, payerId: o.payerId || null, payerName: o.payerName, amount: total, method: o.method || 'card', status: o.status || 'paid', at: o.at, ref: 'AF-' + (100000 + Math.floor(Math.random() * 899999)), receiptNo: 'RC-' + (db.seq + 100), seats: n, discount: 0, refCode: '' };
    db.payments.push(pay); reg.paymentId = pay.id; db.regs.push(reg);
    return reg;
  }

  function seed() {
    db = { v: 4, seq: 1000, session: { userId: null }, settings: { platformPct: 8, ambPct: 3, payoutFee: 200, revMethod: 'net' }, users: [], muns: [], regs: [], seats: [], delegations: [], payments: [], payouts: [], threads: [], complaints: [], audit: [] };
    var r = DS.rng(20261010), personN = 0;
    function person() {
      personN++;
      var f = DS.FIRST[Math.floor(r() * DS.FIRST.length)], l = DS.LAST[Math.floor(r() * DS.LAST.length)];
      return { name: f + ' ' + l, email: (f + '.' + l + personN).toLowerCase() + '@example.test', phone: DS.phone(r) };
    }
    function U(o) {
      var u = { id: o.id, role: o.role, name: o.name, email: o.email, phone: o.phone || '', phoneVerified: true, password: 'demo1234', institution: o.institution || '', city: o.city || '', createdAt: dayIso(-90), notif: { reminders: true, receipts: true, messages: true }, cnic: { status: 'none', number: '', photo: '', reason: '' }, payout: null };
      Object.keys(o).forEach(function (k) { u[k] = o[k]; });
      db.users.push(u); return u;
    }
    var ALL = { muns: true, delegates: true, payments: true, ambassadors: true, complaints: true, users: true };
    U({ id: 'a-dev', role: 'admin', name: 'Dev Rayyan', email: 'dev@delegatesuite.test', phone: '0300-1112223', label: 'Developer', super: true, perms: ALL });
    U({ id: 'a-legal', role: 'admin', name: 'Muhib', email: 'legal@delegatesuite.test', phone: '0301-2223334', label: 'Legal Firm Manager', super: true, perms: ALL });
    U({ id: 'a-support', role: 'admin', name: 'Asad Raza', email: 'support@delegatesuite.test', phone: '0302-3334445', label: 'Support', super: false, perms: { complaints: true } });
    U({ id: 'a-finance', role: 'admin', name: 'Hina Javed', email: 'finance@delegatesuite.test', phone: '0303-4445556', label: 'Finance', super: false, perms: { payments: true } });

    U({ id: 'u-ayesha', role: 'delegate', name: 'Ayesha Khan', email: 'ayesha@example.test', phone: '0300-1234567', institution: 'Seaview Grammar School', city: 'Karachi' });

    function host(id, name, email, phone, city, cnicStatus, extra) {
      var cnicNo = '4210' + (1 + DS.hash(id) % 8) + '-' + String(1000000 + DS.hash(id + 'c') % 8999999) + '-' + (DS.hash(id) % 9 + 1);
      var u = U({ id: id, role: 'host', name: name, email: email, phone: phone, city: city, institution: '', cnic: { status: cnicStatus, number: cnicStatus === 'none' ? '' : cnicNo, photo: cnicStatus === 'none' ? '' : 'cnic-front.jpg', reason: '' }, payout: cnicStatus === 'none' ? null : { bank: 'Sample Bank Ltd', title: name, account: 'PK36SAMP00' + String(10000000 + DS.hash(id) % 89999999) + '12' } });
      if (extra) Object.keys(extra).forEach(function (k) { u[k] = extra[k]; });
      return u;
    }
    host('u-hamza', 'Hamza Siddiqui', 'hamza@example.test', '0321-5550101', 'Karachi', 'verified');
    host('u-sana', 'Sana Malik', 'sana@example.test', '0333-5550102', 'Islamabad', 'submitted', { claimed: false, registeredBy: 'u-bilal', claimCode: 'HOST-4M9Q', password: null, phoneVerified: false });
    host('u-zeeshan', 'Zeeshan Anwar', 'zeeshan@example.test', '0345-5550103', 'Lahore', 'verified', { registeredBy: 'u-bilal', claimed: true });
    host('u-farhan', 'Farhan Yousuf', 'farhan@example.test', '0312-5550104', 'Peshawar', 'submitted');
    host('u-rabia', 'Rabia Noman', 'rabia@example.test', '0322-5550105', 'Quetta', 'verified');
    host('u-kamran', 'Kamran Ali', 'kamran@example.test', '0334-5550106', 'Lahore', 'verified');
    host('u-aliya', 'Aliya Shah', 'aliya@example.test', '0346-5550107', 'Multan', 'verified');
    host('u-tariq', 'Tariq Mehmood', 'tariq@example.test', '0301-5550108', 'Lahore', 'submitted', { registeredBy: 'u-bilal', claimed: true });

    host('u-nida', 'Nida Farooq', 'nida@example.test', '0300-5550310', 'Karachi', 'verified');
    host('u-maha', 'Maha Rauf', 'maha@example.test', '0300-5550301', 'Karachi', 'verified');
    host('u-osama', 'Osama Javed', 'osama@example.test', '0312-5550302', 'Islamabad', 'verified');
    host('u-hira', 'Hira Baig', 'hira@example.test', '0333-5550303', 'Rawalpindi', 'verified');
    host('u-saad', 'Saad Lodhi', 'saad@example.test', '0345-5550304', 'Faisalabad', 'verified');
    host('u-iqra', 'Iqra Dar', 'iqra@example.test', '0321-5550305', 'Peshawar', 'verified');
    host('u-fahad', 'Fahad Chishti', 'fahad@example.test', '0302-5550306', 'Hyderabad', 'verified');
    U({ id: 'u-bilal', role: 'ambassador', name: 'Bilal Ahmed', email: 'bilal@example.test', phone: '0315-5550201', city: 'Lahore', institution: 'Ravi Institute of Management', status: 'active', dealPct: null, cnic: { status: 'verified', number: '35202-4410128-5', photo: 'cnic-front.jpg', reason: '' }, payout: { bank: 'Sample Bank Ltd', title: 'Bilal Ahmed', account: 'PK36SAMP0045012287001' } });
    U({ id: 'u-imran', role: 'ambassador', name: 'Imran Tariq', email: 'imran@example.test', phone: '0311-5550202', city: 'Quetta', institution: 'Chiltan Higher Secondary', status: 'pending_verify', dealPct: null, cnic: { status: 'submitted', number: '54401-7788120-3', photo: 'cnic-front.jpg', reason: '' }, payout: { bank: 'Sample Bank Ltd', title: 'Imran Tariq', account: 'PK36SAMP0099001122003' } });
    U({ id: 'u-noor', role: 'ambassador', name: 'Noor Fatima', email: 'noor@example.test', phone: '', city: '', institution: '', status: 'invited', inviteCode: 'AMB-NOOR7K2Q', password: null, phoneVerified: false, dealPct: null });

    var about = 'Two to three days of committee sessions led by experienced chairs. First-time delegates get an opening-day briefing, and every delegate receives written feedback after the closing ceremony.';
    function activeOf(hid) { return db.muns.filter(function (x) { return x.hostId === hid && ['accepted', 'pending', 'awaiting_host', 'revision'].indexOf(x.status) >= 0 && DS.parse(x.end) >= DS.today; }); }
    function mun(o) {
      var isActive = ['accepted', 'pending', 'awaiting_host', 'revision'].indexOf(o.status) >= 0 && DS.isoPlus(o.off + (o.days || 2) - 1) >= DS.iso(DS.today);
      if (isActive && activeOf(o.host).length) {
        var pp = person(), hid = 'u-h-' + o.id, cn = '4210' + (1 + DS.hash(hid) % 8) + '-' + String(1000000 + DS.hash(hid + 'c') % 8999999) + '-' + (DS.hash(hid) % 9 + 1);
        U({ id: hid, role: 'host', name: pp.name, email: pp.email, phone: pp.phone, city: o.city, cnic: { status: 'verified', number: cn, photo: 'cnic-front.jpg', reason: '' }, payout: { bank: 'Sample Bank Ltd', title: pp.name, account: 'PK36SAMP00' + String(10000000 + DS.hash(hid) % 89999999) + '12' } });
        o.host = hid;
      }
      var h = userById(o.host), start = DS.isoPlus(o.off), end = DS.isoPlus(o.off + (o.days || 2) - 1);
      var m = { id: o.id, name: o.name, hostId: o.host, ambId: o.amb || null, source: o.amb ? 'ambassador' : 'direct', status: o.status, reason: o.reason || '', city: o.city, venue: o.venue || (DS.VENUES[o.city] || ['Main Hall'])[0], start: start, end: end, fee: o.fee, contact: { name: h.name, phone: h.phone, email: h.email }, about: o.about || about, hue: DS.CITIES.filter(function (c) { return c[0] === o.city; }).map(function (c) { return c[2]; })[0] || 200, scene: sceneFor(o.codes), modes: o.modes || ['individual', 'delegation'], payoutAccepted: o.status !== 'draft' && o.status !== 'awaiting_host', feePct: o.fee >= 6000 ? 6 : 8, ambPct: o.amb ? 3 : 0, delMin: 3, delMax: [8, 10, 12, 15][DS.hash(o.id) % 4], refCodes: [], team: [], committees: o.codes.map(function (c) { return committee(c, o.id, o.seats && o.seats[c]); }), volunteers: [], createdAt: dayIso(-(o.age || 30)), submittedAt: o.status === 'draft' ? null : dayIso(-(o.age || 30) + 1), decidedAt: o.status === 'accepted' ? dayIso(-(o.age || 30) + 3) : null };
      db.muns.push(m); return m;
    }
    mun({ id: 'seaview-mun', name: 'Seaview Model United Nations 2026', host: 'u-hamza', status: 'accepted', city: 'Karachi', off: 28, days: 3, fee: 6500, codes: ['UNSC', 'UNHRC', 'WHO', 'DISEC'], age: 50 });
    mun({ id: 'ravi-collegiate', name: 'Ravi Collegiate MUN', host: 'u-zeeshan', amb: 'u-bilal', status: 'accepted', city: 'Lahore', off: 18, days: 2, fee: 4000, codes: ['UNHRC', 'ECOSOC', 'UNEP'], age: 45 });
    mun({ id: 'indus-winter', name: 'Indus Winter MUN 2026', host: 'u-hamza', status: 'accepted', city: 'Karachi', off: -35, days: 3, fee: 5500, codes: ['UNSC', 'WHO', 'ECOSOC'], age: 110 });
    mun({ id: 'punjab-youth', name: 'Punjab Youth Assembly', host: 'u-kamran', status: 'accepted', city: 'Lahore', off: 12, days: 2, fee: 3500, codes: ['HOD', 'UNICEF'], age: 40 });
    mun({ id: 'margalla-open', name: 'Margalla Open MUN', host: 'u-kamran', status: 'accepted', city: 'Islamabad', off: 5, days: 2, fee: 5000, codes: ['UNSC', 'DISEC', 'PRESS'], age: 38 });
    mun({ id: 'multan-campus', name: 'Multan Campus Conference', host: 'u-aliya', status: 'accepted', city: 'Multan', off: 40, days: 2, fee: 3000, codes: ['UNEP', 'UNICEF'], modes: ['delegation'], age: 33 });
    mun({ id: 'fsd-summit', name: 'Faisalabad Student Summit', host: 'u-aliya', status: 'accepted', city: 'Faisalabad', off: 33, days: 2, fee: 2500, codes: ['WHO', 'UNICEF'], modes: ['individual'], age: 31 });
    mun({ id: 'hyd-weekend', name: 'Hyderabad Weekend MUN', host: 'u-kamran', status: 'accepted', city: 'Hyderabad', off: 55, days: 2, fee: 3500, codes: ['UNHRC', 'ECOSOC'], age: 28 });
    mun({ id: 'clifton-crisis', name: 'Clifton Crisis Cup', host: 'u-kamran', status: 'accepted', city: 'Karachi', off: 9, days: 2, fee: 9000, codes: ['JCC', 'PRESS'], age: 36 });
    mun({ id: 'pindi-youth', name: 'Pindi Youth Parliament', host: 'u-aliya', status: 'accepted', city: 'Rawalpindi', off: 65, days: 3, fee: 3000, codes: ['HOD', 'UNICEF'], age: 22 });
    mun({ id: 'karachi-crisis-27', name: 'Karachi Crisis Summit 2027', host: 'u-nida', status: 'revision', reason: 'Please add the committee background guides link, list the venue street address, and reduce the UNSC seat count to 15 to match the format you described.', city: 'Karachi', off: 90, days: 3, fee: 8000, codes: ['JCC', 'PRESS', 'UNSC'], age: 12 });
    mun({ id: 'margalla-youth', name: 'Margalla Youth MUN', host: 'u-sana', amb: 'u-bilal', status: 'awaiting_host', city: 'Islamabad', off: 60, days: 2, fee: 4500, codes: ['UNHRC', 'WHO'], age: 3 });
    mun({ id: 'khyber-open', name: 'Khyber Open MUN', host: 'u-farhan', status: 'pending', city: 'Peshawar', off: 75, days: 2, fee: 3000, codes: ['UNSC', 'UNHRC'], age: 4 });
    mun({ id: 'quetta-youth', name: 'Quetta Youth Parliament', host: 'u-rabia', status: 'rejected', reason: 'We could not match the venue booking with the details you gave. Please send proof of the hall booking and resubmit.', city: 'Quetta', off: 50, days: 2, fee: 2000, codes: ['HOD'], age: 20 });
    mun({ id: 'gulberg-inter', name: 'Gulberg Inter-School MUN', host: 'u-tariq', amb: 'u-bilal', status: 'pending', city: 'Lahore', off: 85, days: 2, fee: 3800, codes: ['UNICEF', 'ECOSOC'], age: 5 });

    munById('seaview-mun').refCodes = [{ code: 'SEAVIEW10', pct: 10, max: 0, uses: 3, off: false }, { code: 'EARLYBIRD', pct: 15, max: 20, uses: 8, off: false }];
    munById('ravi-collegiate').refCodes = [{ code: 'RAVI5', pct: 5, max: 0, uses: 1, off: false }];
    U({ id: 'u-muhibp', role: 'host', teamOf: 'seaview-mun', name: 'Muhib Parvaiz', email: 'muhib.p@example.test', phone: '0301-5550401', city: 'Karachi', perms: { complaints: true, messages: true } });
    U({ id: 'u-rayyan', role: 'host', teamOf: 'seaview-mun', name: 'Rayyan', email: 'rayyan@example.test', phone: '0300-5550402', city: 'Karachi', perms: { attendance: true } });
    var XM = [
      ['karachi-model-un', 'Karachi Model UN Conference', 'u-maha', 'Karachi', 6, 2, 4500, ['UNSC', 'UNHRC', 'ECOSOC'], 0.45],
      ['dha-youth-un', 'DHA Youth United Nations', 'u-maha', 'Karachi', 21, 2, 5500, ['UNHRC', 'WHO', 'PRESS'], 0.3],
      ['bahria-global', 'Bahria Global Forum', 'u-hamza', 'Karachi', 45, 3, 7000, ['UNSC', 'DISEC', 'JCC'], 0.2],
      ['karachi-juniors', 'Karachi Juniors MUN', 'u-maha', 'Karachi', 14, 1, 2000, ['UNICEF', 'UNEP'], 0.55],
      ['harbour-debates', 'Harbour Debates Series', 'u-hamza', 'Karachi', 70, 2, 4000, ['HOD', 'ECOSOC'], 0.1],
      ['lahore-open', 'Lahore Open MUN', 'u-kamran', 'Lahore', 8, 2, 4500, ['UNSC', 'UNHRC', 'UNEP'], 0.5],
      ['mall-road-assembly', 'Mall Road Assembly', 'u-zeeshan', 'Lahore', 26, 2, 3500, ['HOD', 'UNICEF'], 0.35],
      ['fort-view-mun', 'Fort View MUN', 'u-zeeshan', 'Lahore', 48, 3, 6000, ['DISEC', 'WHO', 'PRESS'], 0.2],
      ['lahore-crisis-cup', 'Lahore Crisis Cup', 'u-kamran', 'Lahore', 36, 2, 8500, ['JCC', 'PRESS'], 0.4],
      ['ravi-juniors', 'Ravi Juniors Conference', 'u-zeeshan', 'Lahore', 62, 2, 2500, ['UNICEF', 'UNEP'], 0.1],
      ['blue-area-summit', 'Blue Area Summit', 'u-osama', 'Islamabad', 11, 2, 5500, ['UNSC', 'DISEC', 'ECOSOC'], 0.45],
      ['capital-youth-parliament', 'Capital Youth Parliament', 'u-osama', 'Islamabad', 32, 2, 3000, ['HOD', 'UNICEF'], 0.3],
      ['f8-model-un', 'F-8 Model UN', 'u-osama', 'Islamabad', 52, 3, 6500, ['UNHRC', 'WHO', 'UNEP'], 0.15],
      ['islamabad-diplomats', 'Islamabad Diplomats Forum', 'u-osama', 'Islamabad', 80, 2, 7500, ['UNSC', 'JCC'], 0.05],
      ['pindi-model-un', 'Pindi Model UN', 'u-hira', 'Rawalpindi', 16, 2, 3000, ['UNHRC', 'ECOSOC'], 0.4],
      ['saddar-open', 'Saddar Open Conference', 'u-hira', 'Rawalpindi', 38, 2, 3500, ['WHO', 'UNICEF', 'PRESS'], 0.25],
      ['potohar-youth', 'Potohar Youth Assembly', 'u-hira', 'Rawalpindi', 58, 2, 2500, ['HOD'], 0.2],
      ['khyber-youth-un', 'Khyber Youth UN', 'u-iqra', 'Peshawar', 24, 2, 2500, ['UNHRC', 'UNEP'], 0.35],
      ['peshawar-open-forum', 'Peshawar Open Forum', 'u-iqra', 'Peshawar', 44, 2, 3000, ['UNSC', 'ECOSOC'], 0.2],
      ['frontier-debates', 'Frontier Debates', 'u-iqra', 'Peshawar', 68, 1, 1800, ['HOD', 'UNICEF'], 0.1],
      ['chiltan-youth', 'Chiltan Youth MUN', 'u-rabia', 'Quetta', 29, 2, 2200, ['UNHRC', 'WHO'], 0.3],
      ['quetta-global', 'Quetta Global Assembly', 'u-rabia', 'Quetta', 56, 2, 2800, ['UNSC', 'UNICEF', 'ECOSOC'], 0.15],
      ['multan-model-un', 'Multan Model UN', 'u-aliya', 'Multan', 19, 2, 2800, ['UNHRC', 'ECOSOC', 'WHO'], 0.4],
      ['sufi-city-forum', 'Sufi City Forum', 'u-aliya', 'Multan', 51, 2, 3200, ['UNEP', 'PRESS'], 0.15],
      ['faisalabad-model-un', 'Faisalabad Model UN', 'u-saad', 'Faisalabad', 13, 2, 2500, ['UNSC', 'UNHRC'], 0.45],
      ['textile-city-summit', 'Textile City Summit', 'u-saad', 'Faisalabad', 42, 2, 3000, ['ECOSOC', 'UNEP', 'PRESS'], 0.2],
      ['clock-tower-youth', 'Clock Tower Youth Parliament', 'u-saad', 'Faisalabad', 74, 2, 2200, ['HOD', 'UNICEF'], 0.05],
      ['sindh-delegates', 'Sindh Delegates Conference', 'u-fahad', 'Hyderabad', 22, 2, 3000, ['UNHRC', 'WHO', 'UNICEF'], 0.35],
      ['indus-river-mun', 'Indus River MUN', 'u-fahad', 'Hyderabad', 47, 2, 3500, ['UNSC', 'DISEC'], 0.2],
      ['riverside-juniors', 'Riverside Juniors MUN', 'u-fahad', 'Hyderabad', 78, 1, 1800, ['UNICEF', 'UNEP'], 0.1],
      ['karachi-alumni-mun', 'Karachi Alumni MUN 2026', 'u-maha', 'Karachi', -20, 2, 4500, ['UNSC', 'UNHRC'], 0.7],
      ['lahore-spring-mun', 'Lahore Autumn Open', 'u-kamran', 'Lahore', -12, 2, 4000, ['WHO', 'ECOSOC'], 0.7],
      ['capital-cup-past', 'Capital Cup 2026', 'u-osama', 'Islamabad', -48, 2, 5000, ['DISEC', 'PRESS'], 0.8],
      ['karachi-diplomacy-days', 'Karachi Diplomacy Days', 'u-maha', 'Karachi', 3, 2, 5000, ['UNGA', 'UNWOMEN'], 0.1],
      ['sea-breeze-juniors', 'Sea Breeze Juniors MUN', 'u-maha', 'Karachi', 17, 1, 1800, ['UNICEF', 'UNESCO'], 0.3],
      ['port-city-press', 'Port City Press Summit', 'u-hamza', 'Karachi', 27, 2, 3500, ['PRESS'], 0.5],
      ['defence-crisis-27', 'Defence Crisis Simulation', 'u-hamza', 'Karachi', 40, 2, 7500, ['JCC', 'PRESS'], 0.2],
      ['karachi-house-open', 'Karachi House of Delegates', 'u-maha', 'Karachi', 58, 2, 3000, ['HOD'], 0.4],
      ['lahore-women-lead', 'Lahore Women Lead Summit', 'u-kamran', 'Lahore', 4, 2, 3000, ['UNWOMEN', 'UNGA'], 0.1],
      ['walled-city-mun', 'Walled City MUN', 'u-zeeshan', 'Lahore', 20, 2, 3800, ['UNESCO', 'UNHRC'], 0.3],
      ['badshahi-crisis', 'Badshahi Crisis Series', 'u-kamran', 'Lahore', 55, 2, 8000, ['JCC'], 0.5],
      ['gulberg-press-club', 'Gulberg Press Club Forum', 'u-zeeshan', 'Lahore', 34, 1, 2500, ['PRESS'], 0.2],
      ['lahore-parliament', 'Lahore Youth Parliament', 'u-kamran', 'Lahore', 70, 2, 3200, ['HOD', 'UNICEF'], 0.4],
      ['margalla-diplomats-cup', 'Margalla Diplomats Cup', 'u-osama', 'Islamabad', 7, 2, 6000, ['OIC', 'UNSC'], 0.1],
      ['islamabad-african-union', 'Islamabad African Union MUN', 'u-osama', 'Islamabad', 23, 2, 5500, ['AU', 'ECOSOC'], 0.3],
      ['f6-juniors', 'F-6 Juniors Conference', 'u-osama', 'Islamabad', 37, 1, 2000, ['UNICEF', 'UNESCO'], 0.5],
      ['capital-house-debates', 'Capital House Debates', 'u-osama', 'Islamabad', 63, 2, 3500, ['HOD'], 0.2],
      ['pindi-press-hub', 'Pindi Press Hub', 'u-hira', 'Rawalpindi', 10, 1, 1800, ['PRESS'], 0.4],
      ['rawal-crisis-cup', 'Rawal Crisis Cup', 'u-hira', 'Rawalpindi', 46, 2, 6000, ['JCC', 'PRESS'], 0.1],
      ['murree-road-un', 'Murree Road UN', 'u-hira', 'Rawalpindi', 72, 2, 3000, ['UNGA'], 0.3],
      ['peshawar-heritage-mun', 'Peshawar Heritage MUN', 'u-iqra', 'Peshawar', 15, 2, 2800, ['UNESCO', 'UNHRC'], 0.5],
      ['khyber-house', 'Khyber House of Delegates', 'u-iqra', 'Peshawar', 54, 2, 2500, ['HOD'], 0.2],
      ['qissa-press-forum', 'Qissa Khwani Press Forum', 'u-iqra', 'Peshawar', 82, 1, 1800, ['PRESS'], 0.4],
      ['quetta-crisis-lab', 'Quetta Crisis Lab', 'u-rabia', 'Quetta', 18, 2, 4500, ['JCC'], 0.1],
      ['balochistan-house', 'Balochistan Youth House', 'u-rabia', 'Quetta', 64, 2, 2200, ['HOD', 'UNICEF'], 0.3],
      ['multan-oic-forum', 'Multan OIC Forum', 'u-aliya', 'Multan', 31, 2, 3200, ['OIC', 'UNWOMEN'], 0.5],
      ['mango-city-juniors', 'Mango City Juniors MUN', 'u-aliya', 'Multan', 60, 1, 1800, ['UNICEF', 'UNEP'], 0.2],
      ['faisalabad-crisis-cup', 'Faisalabad Crisis Cup', 'u-saad', 'Faisalabad', 25, 2, 5500, ['JCC', 'PRESS'], 0.4],
      ['chenab-house', 'Chenab House of Delegates', 'u-saad', 'Faisalabad', 57, 2, 2500, ['HOD'], 0.1],
      ['hyderabad-unesco-day', 'Hyderabad UNESCO Day', 'u-fahad', 'Hyderabad', 12, 1, 2200, ['UNESCO', 'UNGA'], 0.3],
      ['sindh-press-corps', 'Sindh Press Corps Meet', 'u-fahad', 'Hyderabad', 39, 1, 2000, ['PRESS'], 0.5],
      ['sialkot-open-mun', 'Sialkot Open MUN', 'u-zeeshan', 'Sialkot', 14, 2, 3000, ['UNHRC', 'AU'], 0.2],
      ['gujranwala-assembly', 'Gujranwala Youth Assembly', 'u-kamran', 'Gujranwala', 29, 2, 2500, ['HOD', 'UNICEF'], 0.4],
      ['abbottabad-hills-mun', 'Abbottabad Hills MUN', 'u-iqra', 'Abbottabad', 41, 2, 3500, ['UNEP', 'UNESCO'], 0.1],
      ['gwadar-ocean-forum', 'Gwadar Ocean Forum', 'u-rabia', 'Gwadar', 67, 2, 4000, ['UNEP', 'OIC'], 0.3],
      ['sukkur-delegates', 'Sukkur Delegates Meet', 'u-fahad', 'Sukkur', 35, 2, 2500, ['UNGA', 'ECOSOC'], 0.5],
      ['bahawalpur-youth-un', 'Bahawalpur Youth UN', 'u-aliya', 'Bahawalpur', 49, 2, 2800, ['UNWOMEN', 'UNICEF'], 0.2]
    ];
    (function () {
      var areas = { Karachi: ['Clifton', 'DHA Karachi', 'Gulshan', 'Saddar', 'North Nazimabad', 'PECHS', 'Korangi', 'Bahria Town Karachi', 'Defence Phase 8', 'Malir'], Lahore: ['Johar Town', 'DHA Lahore', 'Model Town', 'Ichra', 'Anarkali', 'Cantt Lahore', 'Wapda Town', 'Bahria Town Lahore', 'Garden Town', 'Samanabad'], Islamabad: ['F-7', 'G-9', 'E-11', 'Bahria Enclave', 'Blue Area', 'I-8', 'H-8', 'DHA Islamabad', 'G-11', 'Park Road'], Rawalpindi: ['Saddar Pindi', 'Chaklala', 'Satellite Town'], Peshawar: ['University Town', 'Hayatabad', 'Saddar Peshawar'], Multan: ['Cantt Multan', 'Bosan Road', 'Gulgasht'], Faisalabad: ['D Ground', 'Madina Town', 'Peoples Colony'], Hyderabad: ['Latifabad', 'Qasimabad', 'Autobahn Road'], Quetta: ['Jinnah Road', 'Satellite Town Quetta'] };
      var kinds = [['Model UN', ['UNSC', 'UNHRC'], 4500], ['Crisis Cup', ['JCC'], 7000], ['Press Forum', ['PRESS'], 2500], ['House Debates', ['HOD'], 3000], ['Juniors MUN', ['UNICEF', 'UNESCO'], 1800], ['Women Leadership Summit', ['UNWOMEN', 'UNGA'], 3500], ['OIC Forum', ['OIC', 'ECOSOC'], 5500], ['Youth Assembly', ['AU', 'UNEP'], 3200], ['Health Council', ['WHO', 'UNICEF'], 4000], ['Disarmament Cup', ['DISEC', 'UNSC'], 6000]];
      var hosts = { Karachi: ['u-maha', 'u-hamza'], Lahore: ['u-kamran', 'u-zeeshan'], Islamabad: ['u-osama'], Rawalpindi: ['u-hira'], Peshawar: ['u-iqra'], Multan: ['u-aliya'], Faisalabad: ['u-saad'], Hyderabad: ['u-fahad'], Quetta: ['u-rabia'] };
      var n = 0;
      Object.keys(areas).forEach(function (city) {
        areas[city].forEach(function (a, i) {
          var k = kinds[(i + city.length) % kinds.length], h = hosts[city], off = 6 + ((n * 7 + i * 5) % 90), id = (a + '-' + k[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-');
          XM.push([id, a + ' ' + k[0], h[i % h.length], city, off, k[2] <= 2500 || k[0] === 'Juniors MUN' ? 1 : 2, k[2] + (i % 3) * 500, k[1], [0.1, 0.2, 0.3, 0.4, 0.5][(n + i) % 5]]); n++;
        });
      });
    })();
    (function () {
      var more = {
        Karachi: ['Nazimabad', 'Tariq Road', 'Gulistan-e-Johar', 'Scheme 33', 'Landhi', 'Shah Faisal', 'Federal B Area', 'Lyari', 'Orangi', 'Kemari', 'Buffer Zone', 'Askari Karachi', 'Nipa', 'Garden East', 'Mehmoodabad', 'Gulzar-e-Hijri'],
        Lahore: ['Gulberg', 'Iqbal Town', 'Faisal Town', 'Township', 'Shadman', 'Sabzazar', 'Raiwind Road', 'Thokar Niaz Baig', 'Mughalpura', 'Valencia Town', 'Lake City', 'Askari 10', 'Shahdara', 'Barkat Market', 'Mall Road', 'Liberty Market'],
        Islamabad: ['F-6', 'F-8', 'F-10', 'G-6', 'G-10', 'G-13', 'E-7', 'I-10', 'D-12', 'B-17', 'PWD', 'Gulberg Greens', 'Zaraj', 'Tarnol', 'Margalla Hills', 'Rawal Lake'],
        Rawalpindi: ['Saddar Pindi', 'Chaklala', 'Satellite Town', 'Bahria Phase 4', 'Westridge', 'Adiala Road', 'Committee Chowk', 'Gulzar-e-Quaid', 'Raja Bazaar', 'Dhok Ratta', 'Murree Road', 'Peshawar Road', 'Lalazar', 'Chandni Chowk', 'Sadiqabad', 'Tench Bhatta', 'Gawalmandi', 'Misrial Road', 'Scheme 3', 'Ghori Town', 'Pirwadhai', 'Khayaban-e-Sir Syed'],
        Peshawar: ['University Town', 'Hayatabad', 'Gulbahar', 'Ring Road Peshawar', 'Warsak Road', 'Charsadda Road', 'Dalazak Road', 'Board Bazaar', 'Tehkal', 'Phase 5 Hayatabad', 'Danishabad', 'Nothia', 'Shami Road', 'Khyber Road', 'Kohat Road', 'Peshawar Cantt', 'Faqirabad', 'Gulberg Peshawar', 'Regi', 'Mall Road Peshawar', 'Saddar Bazaar', 'Jamrud Road'],
        Quetta: ['Jinnah Road', 'Brewery Road', 'Airport Road Quetta', 'Sariab Road', 'Hazarganji', 'Zarghoon Road', 'Samungli Road', 'Chaman Housing', 'Nawa Killi', 'Spinny Road', 'Shahrah-e-Iqbal', 'Quetta Cantt', 'Kasi Road', 'Hanna Road', 'Eastern Bypass', 'Western Bypass', 'Gulistan Road', 'Killi Shabo', 'Pashtunabad', 'Arbab Karam Khan Road', 'Joint Road', 'Satellite Town Quetta'],
        Multan: ['Cantt Multan', 'Bosan Road', 'Gulgasht', 'Shah Rukn-e-Alam', 'Nawan Shehr', 'Vehari Road', 'Shujabad Road', 'Khanewal Road', 'Mumtazabad', 'Hussain Agahi', 'Chungi No 9', 'Abdali Road', 'New Multan', 'Qasim Bela', 'Model Town Multan', 'Hasanabad', 'Lodhi Colony', 'Basti Maluk', 'Sher Shah Road', 'Gardezi Market', 'Dera Adda', 'Multan Fort'],
        Faisalabad: ['D Ground', 'Madina Town', 'Peoples Colony', 'Jaranwala Road', 'Susan Road', 'Canal Road', 'Satiana Road', 'Millat Chowk', 'Samanabad Faisalabad', 'Eden Valley', 'Kohinoor City', 'Gulistan Colony', 'Sargodha Road', 'Jhang Road', 'Ghulam Muhammad Abad', 'Batala Colony', 'Raza Abad', 'Sitara Chowk', 'Narwala Road', 'Gatwala', 'Chiniot Bazaar', 'Clock Tower Bazaar'],
        Hyderabad: ['Latifabad', 'Qasimabad', 'Autobahn Road', 'Hirabad', 'Saddar Hyderabad', 'Gulistan-e-Sajjad', 'Tando Yousuf', 'Pretabad', 'Hussainabad', 'Wadhu Wah', 'Unit 9', 'Phuleli', 'Kotri Road', 'Jamshoro Road', 'Thatta Road', 'Fateh Chowk', 'Resham Gali', 'Sindh Museum Road', 'Defence Hyderabad', 'Bhittai Colony', 'Qadir Colony', 'Hali Road']
      };
      var small = { Sialkot: 'u-zeeshan', Gujranwala: 'u-kamran', Abbottabad: 'u-iqra', Gwadar: 'u-rabia', Sukkur: 'u-fahad', Bahawalpur: 'u-aliya' };
      var parts = ['Central', 'Cantt', 'Model Town', 'Civil Lines', 'Airport Road', 'University Road', 'Jinnah Road', 'Main Boulevard', 'Old City', 'Railway Road', 'Housing Society', 'Lake View', 'City Centre', 'Heritage Quarter'];
      Object.keys(small).forEach(function (c) { more[c] = parts.map(function (p) { return c + ' ' + p; }); });
      var hostsOf = { Karachi: ['u-maha', 'u-hamza'], Lahore: ['u-kamran', 'u-zeeshan'], Islamabad: ['u-osama'], Rawalpindi: ['u-hira'], Peshawar: ['u-iqra'], Multan: ['u-aliya'], Faisalabad: ['u-saad'], Hyderabad: ['u-fahad'], Quetta: ['u-rabia'] };
      Object.keys(small).forEach(function (c) { hostsOf[c] = [small[c]]; });
      var kinds2 = [['Model UN', ['UNSC', 'UNHRC'], 4500], ['Crisis Cup', ['JCC', 'PRESS'], 7000], ['Press Forum', ['PRESS'], 2500], ['House Debates', ['HOD'], 3000], ['Juniors MUN', ['UNICEF', 'UNESCO'], 1800], ['Women Leadership Summit', ['UNWOMEN', 'UNGA'], 3500], ['OIC Forum', ['OIC', 'ECOSOC'], 5500], ['Youth Assembly', ['AU', 'UNEP'], 3200], ['Health Council', ['WHO', 'UNICEF'], 4000], ['Disarmament Cup', ['DISEC', 'UNSC'], 6000], ['Crisis Simulation', ['JCC'], 8000], ['Parliament Open', ['HOD', 'UNGA'], 3000]];
      var fills = [0.05, 0.1, 0.15, 0.2, 0.3], seen = {}, q = 0;
      XM.forEach(function (x) { seen[x[0]] = 1; });
      Object.keys(more).forEach(function (city, ci) {
        more[city].forEach(function (a, i) {
          var k = kinds2[(i * 5 + ci * 3 + 1) % kinds2.length], h = hostsOf[city], id = (a + '-' + k[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-');
          if (seen[id]) id += '-2'; if (seen[id]) return; seen[id] = 1;
          var off = 3 + ((q * 13 + i * 7) % 118);
          XM.push([id, a + ' ' + k[0], h[i % h.length], city, off, k[2] <= 2500 || k[0] === 'Juniors MUN' ? 1 : 2, k[2] + (i % 4) * 500, k[1], fills[(q + i) % fills.length]]); q++;
        });
      });
    })();
    XM.forEach(function (x, i) { mun({ id: x[0], name: x[1], host: x[2], status: 'accepted', city: x[3], off: x[4], days: x[5], fee: x[6], codes: x[7], age: 20 + (i % 40), modes: i % 9 === 4 ? ['delegation'] : (i % 11 === 6 ? ['individual'] : undefined) }); });

    function ago(minDays, maxDays) { return dayIso(-(minDays + Math.floor(r() * (maxDays - minDays + 1))), 9 + Math.floor(r() * 10)); }
    function seatOf(c, p, name, email, extra) { var s = { committee: c, portfolio: p, name: name, email: email, phone: DS.phone(r) }; if (extra) Object.keys(extra).forEach(function (k) { s[k] = extra[k]; }); return s; }
    function fill(m, fillFrac, from, to) {
      var taken = takenMap(m.id), picks = [], both = m.modes.length > 1;
      m.committees.forEach(function (c) {
        var free = c.portfolios.filter(function (p) { return !taken[c.code + '|' + p]; });
        var n = Math.min(free.length, Math.floor(c.portfolios.length * fillFrac * (0.6 + 0.8 * r())));
        shuffle(free, r).slice(0, n).forEach(function (p) { picks.push({ committee: c.code, portfolio: p }); });
      });
      shuffle(picks, r);
      while (picks.length) {
        var del = m.modes.indexOf('delegation') >= 0 && (!both || r() < 0.4);
        var size = del ? Math.min(picks.length, 3 + Math.floor(r() * 4)) : 1;
        var school = DS.SCHOOLS[Math.floor(r() * DS.SCHOOLS.length)], seats = [];
        for (var i = 0; i < size; i++) {
          var pk = picks.pop(), p = person();
          seats.push(seatOf(pk.committee, pk.portfolio, p.name, p.email, { institution: school, isHead: i === 0 && del }));
        }
        addOrder({ munId: m.id, type: del ? 'delegation' : 'individual', delegationName: school.replace(/ (School|College|Academy|Institute)$/, '') + ' Delegation', institution: school, payerName: seats[0].name, payerEmail: seats[0].email, seats: seats, method: ['card', 'wallet', 'bank'][Math.floor(r() * 3)], status: 'paid', at: ago(from, to) });
      }
    }
    var ay = userById('u-ayesha');
    addOrder({ munId: 'seaview-mun', type: 'individual', payerId: 'u-ayesha', payerName: ay.name, payerEmail: ay.email, institution: ay.institution, seats: [seatOf('UNHRC', 'Brazil', ay.name, ay.email, { userId: 'u-ayesha', institution: ay.institution })], method: 'card', status: 'paid', at: dayIso(-6, 15) });
    addOrder({ munId: 'indus-winter', type: 'individual', payerId: 'u-ayesha', payerName: ay.name, payerEmail: ay.email, institution: ay.institution, seats: [seatOf('WHO', 'Egypt', ay.name, ay.email, { userId: 'u-ayesha', institution: ay.institution })], method: 'wallet', status: 'paid', at: dayIso(-52, 12) });
    addOrder({ munId: 'punjab-youth', type: 'delegation', delegationName: 'Seaview Grammar Delegation', institution: 'Seaview Grammar School', payerId: 'u-ayesha', payerName: ay.name, payerEmail: ay.email, method: 'card', status: 'paid', at: dayIso(-3, 18), seats: [
      seatOf('HOD', 'Speaker', ay.name, ay.email, { userId: 'u-ayesha', isHead: true, institution: ay.institution }),
      seatOf('HOD', 'Finance Minister', 'Zainab Raza', 'zainab.raza@example.test', { institution: ay.institution }),
      seatOf('UNICEF', 'Kenya', 'Usman Baig', 'usman.baig@example.test', { institution: ay.institution }),
      seatOf('UNICEF', 'Japan', 'Mahnoor Zaidi', 'mahnoor.zaidi@example.test', { institution: ay.institution })] });
    addOrder({ munId: 'margalla-open', type: 'delegation', delegationName: 'Crescent Girls Delegation', institution: 'Crescent Girls College', payerName: 'Maryam Sheikh', payerEmail: 'maryam.sheikh@example.test', method: 'card', status: 'paid', at: dayIso(-4, 11), seats: [
      seatOf('UNSC', 'France', 'Maryam Sheikh', 'maryam.sheikh@example.test', { isHead: true, institution: 'Crescent Girls College' }),
      seatOf('UNSC', 'Ghana', 'Hamna Iqbal', 'hamna.iqbal@example.test', { institution: 'Crescent Girls College' }),
      seatOf('DISEC', 'Chile', 'Laiba Naqvi', 'laiba.naqvi@example.test', { institution: 'Crescent Girls College' })] });
    addOrder({ munId: 'seaview-mun', type: 'individual', payerName: 'Talha Mirza', payerEmail: 'talha.mirza@example.test', institution: 'Pine Ridge School', seats: [seatOf('DISEC', 'Egypt', 'Talha Mirza', 'talha.mirza@example.test', { institution: 'Pine Ridge School' })], method: 'wallet', status: 'pending', at: dayIso(-1, 20) });

    fill(munById('seaview-mun'), 0.55, 1, 20); fill(munById('ravi-collegiate'), 0.6, 1, 22); fill(munById('indus-winter'), 0.8, 40, 75);
    fill(munById('punjab-youth'), 0.5, 1, 18); fill(munById('margalla-open'), 0.7, 1, 24); fill(munById('multan-campus'), 0.35, 1, 14);
    fill(munById('fsd-summit'), 0.3, 1, 12); fill(munById('hyd-weekend'), 0.2, 1, 10); fill(munById('clifton-crisis'), 0.85, 1, 25); fill(munById('pindi-youth'), 0.15, 1, 8);

    XM.forEach(function (x) { var m = munById(x[0]); fill(m, x[8], 1, 20); if (DS.parse(m.end) < DS.today) { var pk = Store.paidSeats(m.id); pk.forEach(function (sx) { if (r() < 0.85) sx.checkedInAt = new Date(DS.parse(m.start).getTime() + 9 * 3600e3 + Math.floor(r() * 3000e3)).toISOString(); }); } });
    db.seats.forEach(function (s) {
      var m = munById(s.munId); if (DS.parse(m.end) >= DS.today || XM.some(function (x) { return x[0] === m.id; })) return;
      var reg = find(db.regs, s.regId), pay = find(db.payments, reg.paymentId);
      if (pay.status === 'paid' && (s.userId === 'u-ayesha' || r() < 0.86)) { s.checkedInAt = new Date(DS.parse(m.start).getTime() + (8 + Math.floor(r() * 3)) * 3600e3 + Math.floor(r() * 3000e3)).toISOString(); }
    });
    db.seats.forEach(function (s) { if (s.munId === 'indus-winter' && s.userId === 'u-ayesha') s.award = 'Best Position Paper'; });

    function pay(munId, kind, amount, method, daysAgo) { var m = munById(munId); db.payouts.push({ id: nid('Y'), munId: munId, kind: kind, recipientId: kind === 'host' ? m.hostId : m.ambId, gross: amount, fee: db.settings.payoutFee, net: amount - db.settings.payoutFee, method: method, at: dayIso(-daysAgo, 12), adminId: 'a-finance', note: '' }); }
    (function () {
      var iw = Store.owed(munById('indus-winter')), ka = Store.owed(munById('karachi-alumni-mun')), cc = Store.owed(munById('capital-cup-past')), ls = Store.owed(munById('lahore-spring-mun'));
      pay('indus-winter', 'host', Math.round(iw.host.owed * 0.6 / 100) * 100, 'bank', 26); pay('indus-winter', 'host', iw.host.owed - Math.round(iw.host.owed * 0.6 / 100) * 100, 'cheque', 20);
      pay('karachi-alumni-mun', 'host', Math.round(ka.host.owed * 0.5 / 100) * 100, 'bank', 12);
      pay('capital-cup-past', 'host', cc.host.owed, 'cash', 30);
      pay('lahore-spring-mun', 'host', Math.round(ls.host.owed * 0.25 / 100) * 100, 'bank', 4);
    })();

    var tm = thread('mun:karachi-crisis-27', 'Karachi Crisis Summit 2027', 'mun', ['u-nida'], { munId: 'karachi-crisis-27' });
    say(tm, 'u-nida', 'Submitted for review.', dayIso(-11, 10));
    say(tm, 'a-legal', 'Revision required: ' + munById('karachi-crisis-27').reason, dayIso(-9, 14));
    var tq = thread('mun:quetta-youth', 'Quetta Youth Parliament', 'mun', ['u-rabia'], { munId: 'quetta-youth' });
    say(tq, 'a-legal', 'Not accepted: ' + munById('quetta-youth').reason, dayIso(-15, 13));
    var tc = thread('mun:margalla-youth', 'Margalla Youth MUN', 'mun', ['u-sana', 'u-bilal'], { munId: 'margalla-youth' });
    say(tc, 'system', 'Bilal Ahmed registered Margalla Youth MUN on your behalf. Open your invite link, set a password, confirm the details and your CNIC, then accept the payout terms.', dayIso(-3, 11));
    var ts = thread('sys:u-ayesha', 'Notifications', 'system', ['u-ayesha']);
    say(ts, 'system', 'Payment confirmed: Rs 6,500 for Seaview Model United Nations 2026. Your QR pass is ready in My passes.', dayIso(-6, 15));
    say(ts, 'system', 'Payment confirmed: Rs 14,000 for Punjab Youth Assembly (4 seats). QR passes for your delegation are ready.', dayIso(-3, 18));

    var tt = thread('team:seaview-mun:u-ayesha', 'Question for Seaview Model United Nations 2026', 'munteam', ['u-ayesha'], { munId: 'seaview-mun' });
    say(tt, 'u-ayesha', 'Hello! Will there be a lunch break on day one, and is food included in the fee?', dayIso(-2, 11));

    function complaint(o) {
      var c = { id: nid('C'), ticket: 'TKT-' + (1040 + db.complaints.length * 3), byId: o.by, category: o.category, munId: o.mun || null, details: o.details, attachment: null, status: o.status, assignees: o.assigned ? [o.assigned] : [], replies: [], createdAt: dayIso(-o.age), closedAt: null };
      db.complaints.push(c);
      var t = thread('complaint:' + c.id, 'Complaint ' + c.ticket, 'complaint', [o.by], { complaintId: c.id });
      say(t, 'system', 'We received your complaint. Your ticket number is ' + c.ticket + '.', c.createdAt);
      (o.replies || []).forEach(function (rp) { c.replies.push({ from: rp[0], text: rp[1], at: dayIso(-rp[2]) }); say(t, rp[0], rp[1], dayIso(-rp[2])); });
      if (o.status === 'closed') { c.closedAt = dayIso(-1); say(t, 'system', 'This complaint is closed. Thank you for letting us know.', c.closedAt); }
      return c;
    }
    complaint({ by: 'u-ayesha', category: 'Registration or payment', mun: 'seaview-mun', details: 'I saw a decline message first, then a second attempt went through. Please confirm I was charged only once.', status: 'investigating', assigned: 'a-legal', age: 2, replies: [['a-legal', 'Thanks Ayesha. We checked the payment gateway: the first attempt was declined and only the second was charged. A single receipt was issued.', 1]] });
    complaint({ by: 'u-hamza', category: 'Something else', details: 'Two delegates tried to enter at the Indus Winter MUN with passes that scanned as unpaid. Can you look at what happened?', status: 'queued', age: 1 });
    complaint({ by: 'u-hamza', category: 'Pass or attendance', mun: 'indus-winter', details: 'A delegate lost her phone and could not show her QR. We marked her present manually.', status: 'closed', assigned: 'a-support', age: 30, replies: [['a-support', 'Manual lookup is the right path here. Marked as resolved.', 29]] });

    audit('a-legal', 'Accepted MUN “Seaview Model United Nations 2026”'); audit('a-legal', 'Verified CNIC of Hamza Siddiqui'); audit('a-legal', 'Rejected MUN “Quetta Youth Parliament”');
    audit('a-dev', 'Set default platform share to 8% and ambassador share to 3%'); audit('a-finance', 'Paid a host payout by bank transfer (Rs 200 fee kept)'); audit('a-dev', 'Invited TDS ambassador Noor Fatima');
    save();
    return db;
  }

  Store.me = function () { return db.session.userId ? userById(db.session.userId) : null; };
  Store.loginAs = function (id) { db.session.userId = id; save(); return userById(id); };
  Store.logout = function () { db.session.userId = null; db.session.viewer = null; save(); };
  Store.viewAs = function (adminId, userId) { db.session.viewer = adminId; db.session.userId = userId; audit(adminId, 'Opened the dashboard of ' + userById(userId).name + ' to inspect their MUN'); save(); };
  Store.exitView = function () { var a = db.session.viewer; db.session.viewer = null; if (a) db.session.userId = a; save(); return a; };
  Store.viewer = function () { return db.session.viewer ? userById(db.session.viewer) : null; };
  Store.users = function (role) { return db.users.filter(function (u) { return !role || u.role === role; }); };
  Store.findByLogin = function (v) {
    v = String(v || '').trim().toLowerCase(); if (!v) return null;
    var d = digits(v);
    for (var i = 0; i < db.users.length; i++) {
      var u = db.users[i];
      if ((u.email && u.email.toLowerCase() === v) || (d.length >= 10 && u.phone && digits(u.phone).slice(-10) === d.slice(-10))) return u;
    }
    return null;
  };
  Store.signupUser = function (role, o) {
    var u = { id: nid('u-'), role: role, name: o.name, email: (o.email || '').toLowerCase(), phone: o.phone || '', phoneVerified: false, password: o.password, institution: '', city: o.city || '', createdAt: nowIso(), notif: { reminders: true, receipts: true, messages: true }, cnic: { status: 'none', number: '', photo: '', reason: '' }, payout: null };
    if (role === 'host') u.claimed = true;
    db.users.push(u); audit(u.id, 'Signed up as ' + role); save(); return u;
  };
  Store.verifyPhone = function (id) { var u = userById(id); u.phoneVerified = true; save(); };
  Store.updateProfile = function (id, o) {
    var u = userById(id); ['name', 'institution', 'city', 'avatar'].forEach(function (k) { if (o[k] != null) u[k] = o[k]; });
    audit(id, 'Updated profile'); save(); return u;
  };
  Store.setPassword = function (id, pw) { var u = userById(id); u.password = pw; u.mustSetPassword = false; save(); };
  Store.setNotif = function (id, key, val) { var u = userById(id); u.notif[key] = !!val; save(); };

  Store.live = function () { return db.muns.filter(function (m) { return m.status === 'accepted'; }); };
  Store.upcomingLive = function () { return Store.live().filter(function (m) { return DS.parse(m.end) >= DS.today; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; }); };
  Store.seatsOfMun = function (munId) { return db.seats.filter(function (s) { return s.munId === munId; }); };
  function paidSeatsOf(munId) {
    return db.seats.filter(function (s) { if (s.munId !== munId) return false; var reg = find(db.regs, s.regId); return reg && reg.status === 'confirmed'; });
  }
  Store.paidSeats = paidSeatsOf;
  Store.munSeats = function (m) {
    var total = 0, taken = 0, byC = {}, tk = takenMap(m.id);
    m.committees.forEach(function (c) {
      var t = 0; c.portfolios.forEach(function (p) { if (tk[c.code + '|' + p]) t++; });
      byC[c.code] = { total: c.portfolios.length, taken: t, left: c.portfolios.length - t }; total += c.portfolios.length; taken += t;
    });
    return { total: total, taken: taken, left: total - taken, byC: byC };
  };
  Store.regsOfMun = function (munId) { return db.regs.filter(function (r2) { return r2.munId === munId; }); };
  Store.committeeStats = function (m) {
    var seats = Store.seatsOfMun(m.id);
    return m.committees.map(function (c) {
      var mine = seats.filter(function (s) { return s.committee === c.code; }), ind = 0, del = 0;
      mine.forEach(function (s) { var rg = find(db.regs, s.regId); if (rg && rg.type === 'delegation') del++; else ind++; });
      return { code: c.code, name: c.name, total: c.portfolios.length, taken: mine.length, left: c.portfolios.length - mine.length, individual: ind, delegation: del };
    });
  };
  Store.modeCounts = function (munId) {
    var ind = 0, del = 0, delegations = 0;
    Store.regsOfMun(munId).forEach(function (rg) { if (rg.status !== 'confirmed') return; if (rg.type === 'delegation') { del += rg.seatIds.length; delegations++; } else ind += rg.seatIds.length; });
    return { individual: ind, delegation: del, delegations: delegations };
  };

  Store.passCode = function (seat) { return 'DS1-' + seat.id + '-' + sig(seat.id + '|' + seat.munId); };
  Store.isOpen = function (m) { return !!m && m.status === 'accepted' && m.start > DS.iso(DS.today); };
  Store.openMuns = function () { return Store.live().filter(Store.isOpen).sort(function (a, b) { return a.start < b.start ? -1 : 1; }); };
  Store.checkRef = function (m, code) {
    code = String(code || '').trim().toUpperCase(); if (!code) return { ok: false, error: 'Enter a referral code.' };
    var any = (m.refCodes || []).filter(function (x) { return x.code === code; })[0], c = any && !any.off ? any : null;
    if (!any) return { ok: false, error: 'This code is not valid for this MUN. Check the spelling with the organiser.' };
    if (any.off) return { ok: false, error: 'The organiser has turned this code off.' };
    if (c.expires && c.expires < DS.iso(DS.today)) return { ok: false, error: 'This code expired on ' + DS.fmtDate(c.expires) + '.' };
    if (c.max && c.uses >= c.max) return { ok: false, error: 'This code has been used up (' + c.max + ' of ' + c.max + ' uses).' };
    return { ok: true, pct: c.pct, code: code };
  };
  Store.prefCount = function (m) { return Math.min(3, m.committees.length); };
  function allot(m, prefs, n) {
    var tk = takenMap(m.id), pool = [];
    m.committees.forEach(function (c) { if (prefs.indexOf(c.code) >= 0) c.portfolios.forEach(function (p) { if (!tk[c.code + '|' + p]) pool.push({ committee: c.code, portfolio: p }); }); });
    if (pool.length < n) return null;
    return shuffle(pool, Math.random).slice(0, n);
  }
  Store.placeOrder = function (o) {
    var m = munById(o.munId), payer = o.payer;
    if (!m || m.status !== 'accepted') return { ok: false, error: 'This MUN is not open for registration.' };
    if (!Store.isOpen(m)) return { ok: false, error: 'Registration has closed because this MUN has started. Ask the organiser to add you.' };
    if (m.modes.indexOf(o.type) < 0) return { ok: false, error: 'This MUN does not take ' + o.type + ' registrations.' };
    var members = o.type === 'individual' ? [(o.members && o.members[0]) || { name: payer.name, email: payer.email, phone: payer.phone }] : (o.members || []);
    if (o.type === 'delegation') { var em = {}; for (var q = 0; q < members.length; q++) { var e1 = (members[q].email || '').toLowerCase(); if (!members[q].name || !DS.emailOk(e1) || em[e1]) return { ok: false, error: 'Every delegate needs a name and a different, valid email.' }; em[e1] = 1; } }
    var n = members.length, need = Store.prefCount(m), prefs = o.prefs || [], i;
    if (o.type === 'delegation' && (n < m.delMin || n > m.delMax)) return { ok: false, error: 'This MUN takes delegations of ' + m.delMin + ' to ' + m.delMax + ' delegates.' };
    var uniq = {}; prefs.forEach(function (c) { uniq[c] = 1; });
    if (prefs.length !== need || Object.keys(uniq).length !== prefs.length) return { ok: false, error: 'Pick ' + need + ' different committees.' };
    for (i = 0; i < prefs.length; i++) if (!m.committees.some(function (c) { return c.code === prefs[i]; })) return { ok: false, error: 'Unknown committee.' };
    var gross = n * m.fee, disc = 0, ref = null;
    if (o.refCode) { ref = Store.checkRef(m, o.refCode); if (!ref.ok) return ref; disc = Math.round(gross * ref.pct / 100); }
    var amount = gross - disc;
    if (o.outcome === 'decline') {
      var dp = { id: nid('P'), regId: null, munId: m.id, payerId: payer.id, payerName: payer.name, amount: amount, method: o.method, status: 'declined', at: nowIso(), ref: 'AF-' + (100000 + Math.floor(Math.random() * 899999)), receiptNo: '', seats: n, reason: 'Declined by the card issuer', discount: disc, refCode: ref ? ref.code : '' };
      db.payments.push(dp); save();
      return { ok: false, declined: true, error: 'The payment gateway could not approve this payment (declined by the issuer). No money was taken. Try again or use another method.', payment: dp };
    }
    var picks = allot(m, prefs, n);
    if (!picks) return { ok: false, error: 'Not enough free seats in those committees for ' + n + ' delegate' + (n > 1 ? 's' : '') + '. Choose different committees.' };
    var seats = members.map(function (mb, idx) {
      return { committee: picks[idx].committee, portfolio: picks[idx].portfolio, name: mb.name, email: mb.email, phone: mb.phone || '', institution: o.institution || payer.institution || '', isHead: o.type === 'delegation' && idx === 0, userId: idx === 0 ? payer.id : null };
    });
    var reg = addOrder({ munId: m.id, type: o.type, delegationName: o.delegationName, institution: o.institution, payerId: payer.id, payerName: payer.name, payerEmail: payer.email, seats: seats, method: o.method, status: 'paid', at: nowIso(), amount: amount });
    var pay = find(db.payments, reg.paymentId); pay.discount = disc; pay.refCode = ref ? ref.code : '';
    if (ref) (m.refCodes.filter(function (x) { return x.code === ref.code; })[0]).uses++;
    Store.notify(payer.id, 'Payment confirmed', 'Payment confirmed: ' + DS.money(amount) + ' for ' + m.name + (seats.length > 1 ? ' (' + seats.length + ' seats)' : '') + '. Your seat' + (seats.length > 1 ? 's were' : ' was') + ' allotted and the QR ' + (seats.length > 1 ? 'passes are' : 'pass is') + ' ready in your dashboard.');
    audit(payer.id, 'Registered ' + seats.length + ' seat(s) at “' + m.name + '” and paid ' + DS.money(amount));
    save();
    return { ok: true, reg: reg, payment: pay, seats: reg.seatIds.map(function (id) { return find(db.seats, id); }) };
  };

  Store.seatsOfUser = function (u) {
    var seen = {}, out = [];
    db.seats.forEach(function (s) {
      var rg = find(db.regs, s.regId);
      if (s.userId === u.id || (rg && rg.payerId === u.id)) { if (!seen[s.id]) { seen[s.id] = 1; out.push(s); } }
    });
    return out;
  };
  Store.mySeats = function (u) { return db.seats.filter(function (s) { return s.userId === u.id; }); };
  Store.paymentsOfUser = function (u) { return db.payments.filter(function (p) { return p.payerId === u.id; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }); };
  Store.delegationsOfUser = function (u) {
    var out = [];
    db.delegations.forEach(function (d) {
      var seats = d.regId ? find(db.regs, d.regId).seatIds.map(function (id) { return find(db.seats, id); }) : [];
      var isHead = d.headId === u.id;
      if (isHead) out.push({ d: d, isHead: isHead, seats: seats, reg: find(db.regs, d.regId) });
    });
    return out;
  };
  Store.seatInfo = function (s) {
    var m = munById(s.munId), reg = find(db.regs, s.regId), pay = reg ? find(db.payments, reg.paymentId) : null;
    return { seat: s, mun: m, reg: reg, pay: pay, paid: !!pay && pay.status === 'paid' && reg.status === 'confirmed' };
  };

  Store.submitCnic = function (userId, o) {
    var u = userById(userId);
    u.cnic = { status: 'submitted', number: o.number, photo: o.photo || 'cnic-front.jpg', reason: '' };
    if (o.previewUrl) Store.previews[userId] = o.previewUrl;
    var t = thread('cnic:' + userId, 'CNIC check', 'cnic', [userId]);
    say(t, userId, 'Submitted CNIC for verification.');
    say(t, 'system', 'Your CNIC is stored encrypted and only admins with permission can view it. You will get the result here.');
    audit(userId, 'Submitted CNIC'); save();
  };
  Store.reviewCnic = function (userId, ok, reason, adminId) {
    var u = userById(userId), t = thread('cnic:' + userId, 'CNIC check', 'cnic', [userId]);
    if (ok) {
      u.cnic.status = 'verified'; u.cnic.reason = '';
      if (u.role === 'ambassador' && (u.status === 'pending_verify' || u.status === 'rejected')) u.status = 'active';
      say(t, adminId, 'Your CNIC is verified' + (u.role === 'ambassador' ? '. Your ambassador account is now active: you can register MUNs.' : '. Your MUN can now be reviewed.'));
      audit(adminId, 'Verified CNIC of ' + u.name);
    } else {
      u.cnic.status = 'rejected'; u.cnic.reason = reason;
      if (u.role === 'ambassador') u.status = 'rejected';
      say(t, adminId, 'CNIC not verified: ' + reason + ' Please fix it and resubmit in this thread.');
      audit(adminId, 'Rejected CNIC of ' + u.name + ' (' + reason + ')');
    }
    save();
  };
  Store.logCnicView = function (userId, adminId) { audit(adminId, 'Viewed full CNIC of ' + userById(userId).name); save(); };

  Store.saveMun = function (data, byId) {
    var m = data.id ? munById(data.id) : null;
    if (!m) {
      m = { id: data.id || 'mun-' + nid('x'), hostId: data.hostId, ambId: data.ambId || null, source: data.ambId ? 'ambassador' : 'direct', status: 'draft', reason: '', committees: [], volunteers: [], createdAt: nowIso(), submittedAt: null, decidedAt: null, payoutAccepted: false, modes: ['individual', 'delegation'], hue: 200, scene: 'hemicycle', feePct: db.settings.platformPct, ambPct: data.ambId ? db.settings.ambPct : 0, delMin: 3, delMax: 10, refCodes: [], team: [] };
      db.muns.push(m);
    }
    ['name', 'city', 'venue', 'start', 'end', 'fee', 'about', 'modes', 'committees', 'contact', 'payoutAccepted', 'delMin', 'delMax', 'image', 'logo'].forEach(function (k) { if (data[k] !== undefined) m[k] = data[k]; });
    var c = DS.CITIES.filter(function (x) { return x[0] === m.city; })[0]; if (c) m.hue = c[2];
    m.scene = sceneFor(m.committees.map(function (x) { return x.code; }));
    audit(byId, 'Saved MUN “' + m.name + '”'); save(); return m;
  };
  Store.submitMun = function (munId, byId) {
    var m = munById(munId), by = userById(byId), busy = Store.hostBusy(m.hostId, m.id);
    if (busy) return { ok: false, error: 'A host can run only one MUN at a time. “' + busy.name + '” is still active.' };
    var t = thread('mun:' + m.id, m.name, 'mun', [m.hostId, m.ambId], { munId: m.id });
    if (m.source === 'ambassador' && by.role === 'ambassador') {
      m.status = 'awaiting_host'; m.reason = '';
      say(t, 'system', by.name + ' sent “' + m.name + '” to the host for confirmation.');
    } else {
      m.status = 'pending'; m.reason = ''; m.submittedAt = nowIso(); m.payoutAccepted = true;
      say(t, byId, 'Submitted for admin review.');
      if (m.ambId && by.role === 'host') say(t, 'system', 'The host confirmed the MUN. It is now waiting for admin review.');
    }
    audit(byId, 'Submitted MUN “' + m.name + '”'); save(); return { ok: true, mun: m };
  };
  Store.hostDecline = function (munId, reason) {
    var m = munById(munId), t = thread('mun:' + m.id, m.name, 'mun', [m.hostId, m.ambId], { munId: m.id });
    m.status = 'host_declined'; m.reason = reason;
    say(t, m.hostId, 'I decline this MUN registration. ' + reason);
    say(t, 'system', 'The host declined. The ambassador can find another MUN.');
    audit(m.hostId, 'Declined MUN “' + m.name + '” registered by ambassador'); save();
  };
  Store.decideMun = function (munId, decision, reason, adminId) {
    var m = munById(munId), host = userById(m.hostId), amb = m.ambId ? userById(m.ambId) : null;
    var t = thread('mun:' + m.id, m.name, 'mun', [m.hostId, m.ambId], { munId: m.id });
    if (decision === 'accept') {
      if (host.cnic.status !== 'verified') return { ok: false, error: 'Verify the host’s CNIC first.' };
      if (amb && amb.cnic.status !== 'verified') return { ok: false, error: 'Verify the ambassador’s CNIC first.' };
      m.status = 'accepted'; m.reason = ''; m.decidedAt = nowIso();
      say(t, adminId, 'Accepted. “' + m.name + '” is live and delegates can register now.' + (amb ? ' It is tagged to ambassador ' + amb.name + '.' : ''));
      audit(adminId, 'Accepted MUN “' + m.name + '”');
    } else {
      if (!reason || reason.trim().length < 5) return { ok: false, error: 'Write the reason: it is sent to the host as a platform message.' };
      m.status = decision === 'reject' ? 'rejected' : 'revision'; m.reason = reason.trim(); m.decidedAt = nowIso();
      say(t, adminId, (decision === 'reject' ? 'Not accepted: ' : 'Revision required: ') + m.reason);
      audit(adminId, (decision === 'reject' ? 'Rejected' : 'Requested revision of') + ' MUN “' + m.name + '”');
    }
    save(); return { ok: true, mun: m };
  };
  Store.adminEditMun = function (munId, o, adminId) {
    var m = munById(munId); ['name', 'venue', 'fee'].forEach(function (k) { if (o[k] != null && o[k] !== '') m[k] = k === 'fee' ? Number(o[k]) : o[k]; });
    audit(adminId, 'Edited details of MUN “' + m.name + '”'); save();
  };
  Store.addVolunteer = function (munId, name) {
    var m = munById(munId), v = { id: nid('V'), name: name, token: Math.random().toString(36).slice(2, 8).toUpperCase() };
    m.volunteers.push(v); audit(m.hostId, 'Added scanner volunteer ' + name + ' to “' + m.name + '”'); save(); return v;
  };

  Store.inviteAmbassador = function (o, adminId) {
    var u = { id: nid('u-'), role: 'ambassador', name: o.name, email: (o.email || '').toLowerCase(), phone: o.phone || '', phoneVerified: false, password: null, institution: '', city: '', createdAt: nowIso(), notif: { reminders: true, receipts: true, messages: true }, cnic: { status: 'none', number: '', photo: '', reason: '' }, payout: null, status: 'invited', inviteCode: 'AMB-' + Math.random().toString(36).slice(2, 10).toUpperCase(), dealPct: null };
    db.users.push(u); audit(adminId, 'Invited TDS ambassador ' + o.name); save(); return u;
  };
  Store.ambByCode = function (code) { code = String(code || '').toUpperCase(); return db.users.filter(function (u) { return u.role === 'ambassador' && u.inviteCode === code; })[0] || null; };
  Store.ambJoin = function (code, o) {
    var u = Store.ambByCode(code); if (!u) return null;
    u.name = o.name || u.name; u.phone = o.phone; u.city = o.city; u.institution = o.institution; u.password = o.password; u.phoneVerified = true; u.status = 'pending_cnic';
    audit(u.id, 'Accepted ambassador invite and signed up'); save(); return u;
  };
  Store.ambSubmit = function (id, o) {
    var u = userById(id); u.payout = o.payout; Store.submitCnic(id, { number: o.number, photo: o.photo, previewUrl: o.previewUrl });
    u.status = 'pending_verify'; audit(id, 'Submitted CNIC and payout details'); save();
  };
  Store.setDeal = function (id, pct, adminId) { var u = userById(id); u.dealPct = pct === '' || pct == null ? null : Number(pct); audit(adminId, 'Set ambassador deal for ' + u.name + ': ' + (u.dealPct == null ? 'platform default' : u.dealPct + '%')); save(); };
  Store.munConflict = function (name, city) {
    var n = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (!n) return null;
    for (var i = 0; i < db.muns.length; i++) {
      var m = db.muns[i]; if (m.status === 'host_declined' || m.status === 'draft') continue;
      var mn = m.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if ((mn === n || mn.indexOf(n) >= 0 || n.indexOf(mn) >= 0) && (!city || m.city.toLowerCase() === String(city).toLowerCase())) return m;
    }
    return null;
  };
  Store.ambRegisterMun = function (ambId, mdata, hdata) {
    var amb = userById(ambId), existing = Store.findByLogin(hdata.email) || Store.findByLogin(hdata.phone), host = existing && existing.role === 'host' ? existing : null;
    if (!host) {
      host = { id: nid('u-'), role: 'host', name: hdata.name, email: hdata.email.toLowerCase(), phone: hdata.phone, phoneVerified: false, password: null, institution: '', city: mdata.city, createdAt: nowIso(), notif: { reminders: true, receipts: true, messages: true }, cnic: { status: 'none', number: '', photo: '', reason: '' }, payout: null, claimed: false, registeredBy: ambId, claimCode: 'HOST-' + Math.random().toString(36).slice(2, 6).toUpperCase() };
      db.users.push(host);
    }
    host.cnic = { status: 'submitted', number: hdata.cnic, photo: hdata.photo || 'cnic-front.jpg', reason: '' };
    if (hdata.previewUrl) Store.previews[host.id] = hdata.previewUrl;
    var m = Store.saveMun(Object.assign({}, mdata, { hostId: host.id, ambId: ambId, contact: { name: host.name, phone: host.phone, email: host.email } }), ambId);
    m.status = 'awaiting_host'; m.ambPct = amb.dealPct != null ? amb.dealPct : db.settings.ambPct; if (m.feePct < m.ambPct) m.feePct = m.ambPct;
    var t = thread('mun:' + m.id, m.name, 'mun', [host.id, ambId], { munId: m.id });
    say(t, 'system', amb.name + ' registered “' + m.name + '” on your behalf. Open your invite link, set a password, confirm the details and your CNIC, then accept the payout terms.');
    audit(ambId, 'Registered MUN “' + m.name + '” and host ' + host.name); save();
    return { mun: m, host: host };
  };
  Store.hostByCode = function (code) { code = String(code || '').toUpperCase(); return db.users.filter(function (u) { return u.role === 'host' && u.claimCode === code; })[0] || null; };
  Store.claimHost = function (code, o) {
    var h = Store.hostByCode(code); if (!h) return null;
    h.password = o.password; h.phoneVerified = true; h.claimed = true; audit(h.id, 'Claimed host account'); save(); return h;
  };
  Store.hostMuns = function (hostId) { var u = userById(hostId); if (u && u.teamOf) return [munById(u.teamOf)]; return db.muns.filter(function (m) { return m.hostId === hostId; }); };
  Store.ambMuns = function (ambId) { return db.muns.filter(function (m) { return m.ambId === ambId; }); };

  Store.parseCode = function (code) { var p = String(code || '').trim().split('-'); return p.length === 3 && p[0] === 'DS1' ? { seatId: p[1], sig: p[2] } : null; };
  Store.scan = function (munId, code, who) {
    var p = Store.parseCode(code);
    if (!p) return { type: 'invalid', reason: 'This is not a Delegate Suite pass.' };
    var seat = Store.seatById(p.seatId);
    if (!seat || sig(seat.id + '|' + seat.munId) !== p.sig) return { type: 'invalid', reason: 'The code is not valid (unknown or altered pass).' };
    if (seat.munId !== munId) return { type: 'invalid', reason: 'Wrong MUN: this pass is for “' + munById(seat.munId).name + '”.', seat: seat };
    var info = Store.seatInfo(seat);
    if (!info.paid) return { type: 'invalid', reason: 'Payment is not confirmed for this pass (unpaid).', seat: seat };
    if (seat.checkedInAt) return { type: 'already', seat: seat, at: seat.checkedInAt };
    seat.checkedInAt = nowIso(); audit(who || 'system', 'Marked ' + seat.name + ' present at “' + munById(munId).name + '” (QR scan)'); save();
    return { type: 'present', seat: seat };
  };
  Store.markPresent = function (seatId, who) {
    var seat = Store.seatById(seatId); if (!seat.checkedInAt) { seat.checkedInAt = nowIso(); audit(who || 'system', 'Marked ' + seat.name + ' present (manual lookup)'); save(); } return seat;
  };
  Store.attendance = function (munId) {
    var seats = paidSeatsOf(munId), present = seats.filter(function (s) { return s.checkedInAt; }).length;
    return { registered: seats.length, present: present };
  };
  Store.searchSeats = function (munId, q) {
    q = String(q || '').toLowerCase().trim(); if (q.length < 2) return [];
    return db.seats.filter(function (s) { return s.munId === munId && (s.name.toLowerCase().indexOf(q) >= 0 || (s.email || '').toLowerCase().indexOf(q) >= 0); }).slice(0, 8);
  };

  function paidPayments(munId) { return db.payments.filter(function (p) { return p.status === 'paid' && (!munId || p.munId === munId); }); }
  Store.rates = function (m) { return { feePct: m.feePct != null ? m.feePct : db.settings.platformPct, ambPct: m.ambId ? (m.ambPct != null ? m.ambPct : db.settings.ambPct) : 0 }; };
  Store.collected = function (munId, from, to) {
    return paidPayments(munId).filter(function (p) { return (!from || p.at >= from) && (!to || p.at < to); }).reduce(function (a, p) { return a + p.amount; }, 0);
  };
  Store.owed = function (m) {
    var col = Store.collected(m.id), rt = Store.rates(m), hostOwed = Math.round(col * (100 - rt.feePct) / 100), ambOwed = m.ambId ? Math.round(col * rt.ambPct / 100) : 0;
    function paid(kind) { return db.payouts.filter(function (y) { return y.munId === m.id && y.kind === kind; }).reduce(function (a, y) { return a + y.gross; }, 0); }
    var hp = paid('host'), ap = paid('ambassador');
    return { collected: col, feePct: rt.feePct, ambPct: rt.ambPct, host: { owed: hostOwed, paid: hp, balance: hostOwed - hp }, amb: { owed: ambOwed, paid: ap, balance: ambOwed - ap }, platform: col - hostOwed - ambOwed };
  };
  Store.moneyOfMun = function (m) { return Store.owed(m); };
  Store.makePayout = function (munId, kind, amount, method, adminId, note) {
    var m = munById(munId), o = Store.owed(m), side = kind === 'host' ? o.host : o.amb; amount = Math.round(Number(amount));
    if (!m || !(kind === 'host' || (kind === 'ambassador' && m.ambId))) return { ok: false, error: 'Choose who to pay.' };
    if (['cash', 'cheque', 'bank'].indexOf(method) < 0) return { ok: false, error: 'Choose how it was paid: cash, cheque or bank transfer.' };
    if (!(amount > db.settings.payoutFee)) return { ok: false, error: 'The amount must be more than the Rs ' + db.settings.payoutFee + ' payout fee.' };
    if (amount > side.balance) return { ok: false, error: 'That is more than what is owed (' + DS.money(side.balance) + ').' };
    var rid = kind === 'host' ? m.hostId : m.ambId, y = { id: nid('Y'), munId: munId, kind: kind, recipientId: rid, gross: amount, fee: db.settings.payoutFee, net: amount - db.settings.payoutFee, method: method, at: nowIso(), adminId: adminId, note: note || '' };
    db.payouts.unshift(y);
    Store.notify(rid, 'Payout', DS.money(y.net) + ' was sent to you for ' + m.name + ' by ' + { cash: 'cash', cheque: 'cheque', bank: 'bank transfer' }[method] + ' (after the Rs ' + y.fee + ' payout fee).');
    audit(adminId, 'Paid ' + DS.money(amount) + ' (' + method + ') to ' + userById(rid).name + ' for “' + m.name + '”; Rs ' + y.fee + ' fee kept'); save(); return { ok: true, payout: y };
  };
  Store.payoutsOf = function (userId) { return db.payouts.filter(function (y) { return y.recipientId === userId; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }); };
  Store.statements = function (userId) { return Store.payoutsOf(userId).map(function (y) { return { at: y.at, mun: munById(y.munId), gross: y.gross, fee: y.fee, net: y.net, method: y.method }; }); };
  Store.setMunPct = function (munId, feePct, ambPct, adminId) {
    var m = munById(munId); feePct = Number(feePct); ambPct = Number(ambPct || 0);
    if (!(feePct >= 0 && feePct <= 50) || !(ambPct >= 0 && ambPct <= feePct)) return { ok: false, error: 'Platform % must be 0–50, and the ambassador % cannot be higher than it.' };
    var was = m.feePct + '% platform' + (m.ambId ? ', ' + m.ambPct + '% ambassador' : '');
    m.feePct = feePct; if (m.ambId) m.ambPct = ambPct; audit(adminId, 'Set percentage for “' + m.name + '”: platform ' + feePct + '%' + (m.ambId ? ', ambassador ' + ambPct + '%' : ''), { before: was, after: feePct + '% platform' + (m.ambId ? ', ' + ambPct + '% ambassador' : '') }); save(); return { ok: true };
  };
  Store.setSettings = function (o, adminId) {
    var p = Number(o.platformPct), a = Number(o.ambPct), f = Number(o.payoutFee);
    if (!(p >= 0 && p <= 50) || !(a >= 0 && a <= p) || !(f >= 0)) return { ok: false, error: 'Platform % must be 0–50, ambassador % cannot be higher than it, and the fee cannot be negative.' };
    var was = db.settings.platformPct + '% platform, ' + db.settings.ambPct + '% ambassador, Rs ' + db.settings.payoutFee + ' fee';
    db.settings.platformPct = p; db.settings.ambPct = a; db.settings.payoutFee = f; if (o.revMethod) db.settings.revMethod = o.revMethod;
    audit(adminId, 'Changed platform defaults: ' + p + '% platform, ' + a + '% ambassador, Rs ' + f + ' payout fee', { before: was, after: p + '% platform, ' + a + '% ambassador, Rs ' + f + ' fee' }); save(); return { ok: true };
  };
  Store.revenueEvents = function (method) {
    method = method || db.settings.revMethod || 'net'; var ev = [];
    paidPayments().forEach(function (p) { var m = munById(p.munId), rt = Store.rates(m), pct = method === 'gross' ? rt.feePct : rt.feePct - rt.ambPct; ev.push({ at: p.at, amount: Math.round(p.amount * pct / 100), kind: 'commission' }); });
    if (method === 'netfees') db.payouts.forEach(function (y) { ev.push({ at: y.at, amount: y.fee, kind: 'fee' }); });
    return ev;
  };
  Store.revenue = function (method) {
    var ev = Store.revenueEvents(method), tot = 0, byMonth = {}, byWeek = {};
    ev.forEach(function (e) { tot += e.amount; var mo = e.at.slice(0, 7), wk = DS.weekStart(e.at); byMonth[mo] = (byMonth[mo] || 0) + e.amount; byWeek[wk] = (byWeek[wk] || 0) + e.amount; });
    return { total: tot, byMonth: byMonth, byWeek: byWeek };
  };
  Store.totalOwed = function () {
    var h = 0, a = 0; db.muns.forEach(function (m) { if (m.status !== 'accepted') return; var o = Store.owed(m); h += o.host.balance; a += o.amb.balance; }); return { host: h, amb: a, all: h + a };
  };

  Store.fileComplaint = function (u, o) {
    var c = { id: nid('C'), ticket: 'TKT-' + (1100 + db.complaints.length * 3 + Math.floor(Math.random() * 3)), byId: u.id, category: o.category, munId: o.munId || null, details: o.details, attachment: o.attachment || null, status: 'queued', assignees: [], replies: [], createdAt: nowIso(), closedAt: null };
    db.complaints.unshift(c);
    var t = thread('complaint:' + c.id, 'Complaint ' + c.ticket, 'complaint', [u.id], { complaintId: c.id });
    say(t, u.id, o.details); say(t, 'system', 'We received your complaint. Your ticket number is ' + c.ticket + '. It is now in the admin queue.');
    audit(u.id, 'Filed complaint ' + c.ticket); save(); return c;
  };
  Store.assignComplaint = function (id, toIds, adminId) {
    var c = Store.complaintById(id); c.assignees = [].concat(toIds || []).filter(Boolean); if (c.assignees.length && c.status === 'queued') c.status = 'investigating';
    audit(adminId, 'Assigned complaint ' + c.ticket + (c.assignees.length ? ' to ' + c.assignees.map(function (i) { return userById(i).name; }).join(', ') : ' to nobody')); save();
  };
  Store.replyComplaint = function (id, adminId, text) {
    var c = Store.complaintById(id), t = thread('complaint:' + id, 'Complaint ' + c.ticket, 'complaint', [c.byId]);
    c.replies.push({ from: adminId, text: text, at: nowIso() }); if (c.status === 'queued') c.status = 'investigating'; if (!(c.assignees || []).length) c.assignees = [adminId];
    say(t, adminId, text); audit(adminId, 'Replied to complaint ' + c.ticket); save();
  };
  Store.resolveComplaint = function (id, adminId) {
    var c = Store.complaintById(id), t = thread('complaint:' + id, 'Complaint ' + c.ticket, 'complaint', [c.byId]);
    c.status = 'closed'; c.closedAt = nowIso(); say(t, 'system', 'Complaint ' + c.ticket + ' is closed. You have been notified here. Thank you for letting us know.');
    audit(adminId, 'Closed complaint ' + c.ticket); save();
  };
  Store.complaintsOf = function (u) { return db.complaints.filter(function (c) { return c.byId === u.id; }); };

  Store.HOST_PERMS = [['details', 'Details'], ['delegates', 'Delegates'], ['committees', 'Committees'], ['payments', 'Payments'], ['attendance', 'Attendance'], ['messages', 'MUN team inbox'], ['complaints', 'Complaints']];
  function isEnded(m) { return DS.parse(m.end) < DS.today; }
  Store.isActiveMun = function (m) { return ['accepted', 'pending', 'awaiting_host', 'revision'].indexOf(m.status) >= 0 && !isEnded(m); };
  Store.hostBusy = function (hostId, exceptId) { return db.muns.filter(function (m) { return m.hostId === hostId && m.id !== exceptId && Store.isActiveMun(m); })[0] || null; };
  Store.managedMun = function (u) {
    if (!u) return null;
    if (u.teamOf) return munById(u.teamOf);
    var mine = db.muns.filter(function (m) { return m.hostId === u.id; });
    return mine.filter(function (m) { return m.status === 'accepted' && !isEnded(m); })[0] || mine.filter(Store.isActiveMun)[0] || null;
  };
  Store.isOwner = function (u) { return !!u && u.role === 'host' && !u.teamOf; };
  Store.hostCan = function (u, perm) { if (!u || u.role !== 'host') return false; if (!u.teamOf) return true; return !!(u.perms && u.perms[perm]); };
  Store.teamOf = function (m) { return db.users.filter(function (u) { return u.teamOf === m.id; }); };
  Store.addTeam = function (munId, o, byId) {
    var m = munById(munId), ex = Store.findByLogin(o.email);
    if (ex) return { ok: false, error: 'An account with this email already exists.' };
    var u = { id: nid('u-'), role: 'host', teamOf: munId, name: o.name, email: o.email.toLowerCase(), phone: o.phone || '', phoneVerified: true, password: 'welcome1', institution: '', city: m.city, createdAt: nowIso(), notif: { reminders: true, receipts: true, messages: true }, cnic: { status: 'none' }, payout: null, perms: o.perms || {} };
    db.users.push(u); audit(byId, 'Added team member ' + o.name + ' to “' + m.name + '”'); save(); return { ok: true, user: u };
  };
  function permList(p) { if (Array.isArray(p)) return p.join(', ') || 'none'; return Object.keys(p || {}).filter(function (k) { return p[k]; }).join(', ') || 'none'; }
  Store.setTeamPerms = function (userId, perms, byId) { var u = userById(userId), was = permList(u.perms); u.perms = perms; audit(byId, 'Changed permissions of team member ' + u.name, { before: was, after: permList(perms) }); save(); };
  Store.removeTeam = function (userId, byId) { var u = userById(userId), m = munById(u.teamOf); db.users = db.users.filter(function (x) { return x.id !== userId; }); audit(byId, 'Removed team member ' + u.name + ' from “' + m.name + '”'); save(); };

  Store.hostAddDelegate = function (munId, o, byId) {
    var m = munById(munId), c = m && m.committees.filter(function (x) { return x.code === o.committee; })[0];
    if (!m || m.status !== 'accepted') return { ok: false, error: 'This MUN is not live.' };
    if (!c || c.portfolios.indexOf(o.portfolio) < 0) return { ok: false, error: 'Choose a committee and portfolio.' };
    if (takenMap(m.id)[o.committee + '|' + o.portfolio]) return { ok: false, error: o.portfolio + ' in ' + o.committee + ' is already taken.' };
    var amt = Number(o.amount); if (!(amt >= 0)) return { ok: false, error: 'Enter the amount (0 if free).' };
    var linked = o.email ? Store.findByLogin(o.email) : null;
    var reg = addOrder({ munId: m.id, type: 'individual', payerId: linked ? linked.id : null, payerName: o.name, payerEmail: o.email || '', institution: o.institution || '', seats: [{ committee: o.committee, portfolio: o.portfolio, name: o.name, email: o.email || '', phone: o.phone || '', institution: o.institution || '', userId: linked ? linked.id : null }], method: 'manual', status: 'paid', at: nowIso(), amount: amt });
    audit(byId, 'Added delegate ' + o.name + ' to “' + m.name + '” (' + o.committee + ', ' + DS.money(amt) + ')'); save(); return { ok: true, reg: reg };
  };
  Store.changeAllotment = function (seatId, committee, portfolio, byId) {
    var s = Store.seatById(seatId), m = munById(s.munId), c = m.committees.filter(function (x) { return x.code === committee; })[0], tk = takenMap(m.id);
    if (!c || c.portfolios.indexOf(portfolio) < 0) return { ok: false, error: 'Choose a committee and portfolio.' };
    if (tk[committee + '|' + portfolio] && tk[committee + '|' + portfolio].id !== s.id) return { ok: false, error: 'That seat is already taken.' };
    var old = s.committee + ' / ' + s.portfolio; s.committee = committee; s.portfolio = portfolio;
    if (s.userId) Store.notify(s.userId, 'Allotment changed', 'Your allotment for ' + m.name + ' was changed to ' + committee + ' · ' + portfolio + '.');
    audit(byId, 'Changed allotment of ' + s.name + ' from ' + old + ' to ' + committee + ' / ' + portfolio, { before: old, after: committee + ' / ' + portfolio }); save(); return { ok: true };
  };
  Store.addCommittee = function (munId, o, byId) {
    var m = munById(munId), code = String(o.code || '').trim().toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10);
    if (code.length < 2) return { ok: false, error: 'Give the committee a short code, like UNCSW B.' };
    if (m.committees.some(function (c) { return c.code === code; })) return { ok: false, error: 'There is already a committee with that code.' };
    if ((o.name || '').length < 3) return { ok: false, error: 'Give the committee a name.' };
    var n = Math.max(1, Math.min(120, Number(o.seats) || 0)), list = (o.portfolios && o.portfolios.length) ? o.portfolios.slice() : [], k = 1;
    while (list.length < n) list.push('Seat ' + (k++));
    m.committees.push({ code: code, name: o.name, topic: o.topic || '', portfolios: list, image: o.image || null });
    audit(byId, 'Added committee ' + code + ' to “' + m.name + '”'); save(); return { ok: true };
  };
  Store.updateCommittee = function (munId, code, o, byId) {
    var m = munById(munId), c = m.committees.filter(function (x) { return x.code === code; })[0], nc = String(o.code || code).trim().toUpperCase().slice(0, 10);
    if (!c) return { ok: false, error: 'Committee not found.' };
    if (nc !== code && m.committees.some(function (x) { return x.code === nc; })) return { ok: false, error: 'There is already a committee with that code.' };
    if (o.name != null) { if (o.name.length < 3) return { ok: false, error: 'Give the committee a name.' }; c.name = o.name; }
    if (o.topic != null) c.topic = o.topic; if (o.image) c.image = o.image;
    if (nc !== code) { c.code = nc; db.seats.forEach(function (s) { if (s.munId === munId && s.committee === code) s.committee = nc; }); }
    audit(byId, 'Edited committee ' + nc + ' of “' + m.name + '”'); save(); return { ok: true };
  };
  Store.addPortfolios = function (munId, code, names, byId) {
    var m = munById(munId), c = m.committees.filter(function (x) { return x.code === code; })[0], added = 0;
    names.forEach(function (n) { n = n.trim(); if (n && c.portfolios.indexOf(n) < 0) { c.portfolios.push(n); added++; } });
    if (added) { audit(byId, 'Added ' + added + ' seat(s) to ' + code + ' in “' + m.name + '”'); save(); } return added;
  };
  Store.removeCommittee = function (munId, code, byId) {
    var m = munById(munId); if (db.seats.some(function (s) { return s.munId === munId && s.committee === code; })) return { ok: false, error: 'Delegates are already seated in it. Move them first.' };
    m.committees = m.committees.filter(function (c) { return c.code !== code; }); audit(byId, 'Removed committee ' + code + ' from “' + m.name + '”'); save(); return { ok: true };
  };
  Store.setMunDetails = function (munId, o, byId) {
    var m = munById(munId); ['name', 'venue', 'city', 'start', 'end', 'about', 'image', 'logo', 'delMin', 'delMax'].forEach(function (k) { if (o[k] != null && o[k] !== '') m[k] = (k === 'delMin' || k === 'delMax') ? Number(o[k]) : o[k]; });
    audit(byId, 'Edited details of “' + m.name + '”'); save();
  };
  Store.addRef = function (munId, code, pct, max, byId) {
    var m = munById(munId); code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); pct = Number(pct);
    if (code.length < 3) return { ok: false, error: 'Use at least 3 letters or numbers.' };
    if (!(pct >= 1 && pct <= 90)) return { ok: false, error: 'The discount must be between 1% and 90%.' };
    if (m.refCodes.some(function (c) { return c.code === code; })) return { ok: false, error: 'That code already exists.' };
    m.refCodes.push({ code: code, pct: pct, max: Number(max) || 0, uses: 0, off: false }); audit(byId, 'Created referral code ' + code + ' for “' + m.name + '”'); save(); return { ok: true };
  };
  Store.toggleRef = function (munId, code) { var c = munById(munId).refCodes.filter(function (x) { return x.code === code; })[0]; if (c) { c.off = !c.off; save(); } };

  Store.teamThreads = function (munId) { return db.threads.filter(function (t) { return t.kind === 'munteam' && t.munId === munId; }).sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; }); };
  Store.teamUnread = function (munId) { return Store.teamThreads(munId).filter(function (t) { var l = t.msgs[t.msgs.length - 1]; return l && l.from !== 'team:' + munId && (t.reads['team:' + munId] || 0) < t.msgs.length; }).length; };
  Store.markTeamRead = function (munId, t) { t.reads['team:' + munId] = t.msgs.length; save(); };
  Store.contactMun = function (u, munId, text) {
    var m = munById(munId), t = thread('team:' + munId + ':' + u.id, 'Question for ' + m.name, 'munteam', [u.id], { munId: munId });
    say(t, u.id, text); save(); return t;
  };
  Store.teamReply = function (munId, t, byId, text) { say(t, 'team:' + munId, text); t.msgs[t.msgs.length - 1].by = byId; t.reads['team:' + munId] = t.msgs.length; save(); };
  Store.sendCustom = function (munId, seatIds, subject, text, byId) {
    var m = munById(munId), n = 0, done = {};
    seatIds.forEach(function (id) {
      var s = Store.seatById(id); if (!s || s.munId !== munId) return;
      var reg = find(db.regs, s.regId), uid = s.userId || (reg && reg.payerId) || null, key = uid ? 'team:' + munId + ':' + uid : 'team:' + munId + ':e:' + (s.email || s.id);
      if (done[key]) return; done[key] = 1;
      var t = thread(key, subject, 'munteam', uid ? [uid] : [], { munId: munId }); t.subject = subject; if (!uid && s.email) t.emails = [s.email.toLowerCase()];
      say(t, 'team:' + munId, text); t.msgs[t.msgs.length - 1].by = byId; n++;
    });
    audit(byId, 'Sent a message to ' + n + ' delegate(s) of “' + m.name + '”'); save(); return n;
  };

  Store.adminCreateMun = function (o, adminId) {
    var host = userById(o.hostId); if (!host || host.role !== 'host' || host.teamOf) return { ok: false, error: 'Choose a host.' };
    if (Store.hostBusy(host.id)) return { ok: false, error: host.name + ' already has a MUN running. A host can run only one at a time.' };
    var fp = Number(o.feePct); if (!(fp >= 0 && fp <= 50)) return { ok: false, error: 'Platform % must be between 0 and 50.' };
    var m = Store.saveMun({ hostId: host.id, name: o.name, city: o.city, venue: o.venue, start: o.start, end: o.end, fee: Number(o.fee), about: o.about || 'Added by the platform team.', modes: ['individual', 'delegation'], committees: o.committees, contact: { name: host.name, phone: host.phone, email: host.email }, payoutAccepted: true }, adminId);
    m.status = 'accepted'; m.decidedAt = nowIso(); m.submittedAt = nowIso(); m.feePct = fp; m.ambPct = 0; m.delMin = 3; m.delMax = 10; m.refCodes = m.refCodes || []; m.team = m.team || [];
    audit(adminId, 'Added MUN “' + m.name + '” for ' + host.name + ' at ' + fp + '% platform share'); save(); return { ok: true, mun: m };
  };
  Store.userCount = function () { var c = { all: 0, delegate: 0, host: 0, ambassador: 0, admin: 0 }; db.users.forEach(function (u) { c.all++; c[u.role]++; }); return c; };

  Store.TABS = [
    { id: 'muns', label: 'MUNs', perm: 'muns', icon: 'list' },
    { id: 'delegates', label: 'Delegates', perm: 'delegates', icon: 'users' },
    { id: 'ambassadors', label: 'TDS Ambassadors', perm: 'ambassadors', icon: 'award' },
    { id: 'hosts', label: 'Hosts & CNIC checks', perm: 'muns', icon: 'idcard' },
    { id: 'payments', label: 'Payments in', perm: 'payments', icon: 'wallet' },
    { id: 'payouts', label: 'Payouts', perm: 'payments', icon: 'bank' },
    { id: 'revenue', label: 'Platform revenue', perm: 'payments', icon: 'chart' },
    { id: 'messages', label: 'Messages inbox', perm: ['muns', 'ambassadors', 'complaints'], icon: 'inbox' },
    { id: 'complaints', label: 'Complaints', perm: 'complaints', icon: 'flag' },
    { id: 'users', label: 'Users & roles', perm: 'users', icon: 'shield' }
  ];
  Store.can = function (u, perm) {
    if (!u || u.role !== 'admin' || u.disabled) return false;
    if (u.super) return true;
    var list = [].concat(perm);
    return list.some(function (p) { return !!(u.perms && u.perms[p]); });
  };
  Store.adminTabs = function (u) { return Store.TABS.filter(function (t) { return Store.can(u, t.perm); }); };
  Store.staff = function () { return db.users.filter(function (u) { return u.role === 'admin'; }); };
  Store.addStaff = function (o, adminId) {
    var u = { id: nid('a-'), role: 'admin', name: o.name, email: o.email.toLowerCase(), phone: '', phoneVerified: true, password: 'welcome1', mustSetPassword: true, institution: '', city: '', createdAt: nowIso(), notif: {}, cnic: { status: 'none' }, payout: null, label: o.label, super: false, perms: o.perms, disabled: false };
    db.users.push(u); audit(adminId, 'Added staff user ' + o.name + ' (' + o.label + ')'); save(); return u;
  };
  Store.updateStaff = function (id, o, adminId) {
    var u = userById(id); if (u.super) return { ok: false, error: 'Built-in super users cannot be limited or disabled.' };
    if (o.label != null) u.label = o.label; if (o.perms) u.perms = o.perms; if (o.disabled != null) u.disabled = !!o.disabled;
    audit(adminId, 'Updated staff user ' + u.name + (o.disabled ? ' (disabled)' : '')); save(); return { ok: true };
  };
  Store.auditLog = function () { return db.audit; };
})();
