(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$;
  var C = (DS.Checkout = {});
  var STEPS = [['seats', 'Committees'], ['details', 'Details'], ['pay', 'Pay'], ['done', 'Done']];

  C.start = function (munId, mode, count) {
    var m = Store.munById(munId), me = Store.me(), n = mode === 'delegation' ? Math.max(m.delMin, Math.min(m.delMax, count || m.delMin)) : 1, members = [], i;
    for (i = 0; i < n; i++) members.push({ name: '', email: '', phone: '' });
    if (me) { members[0].name = me.name; members[0].email = me.email; members[0].phone = me.phone; }
    DS.draft.co = { munId: munId, mode: mode, step: 'seats', prefs: ['', '', ''], members: members, delegationName: me && me.institution ? me.institution.replace(/ (School|College|Academy|Institute)$/, '') + ' Delegation' : '', institution: me ? me.institution : '', method: 'card', outcome: 'approve', agree: false, card: '4242 4242 4242 4242', exp: '12/28', cvc: '123', wallet: me ? me.phone : '', iban: 'PK36 SAMP 0000 0000 1234 5678', refInput: '', ref: null, busy: false, declined: '', result: null };
    var d = DS.draft.co, saved = me ? loadDraft(me.id, munId) : null;
    if (saved && saved.mode === mode) { ['prefs', 'delegationName', 'institution', 'method'].forEach(function (k) { if (saved[k] != null) d[k] = saved[k]; }); if (saved.members && saved.members.length === d.members.length) saved.members.forEach(function (x, i) { if (i > 0 || x.phone) d.members[i] = { name: i === 0 ? d.members[0].name : x.name, email: i === 0 ? d.members[0].email : x.email, phone: x.phone || d.members[i].phone }; }); d.step = saved.step === 'details' ? 'details' : 'seats'; d.restored = true; }
    return d;
  };
  function dkey(uid, mid) { return 'ds-co-draft:' + uid + ':' + mid; }
  function loadDraft(uid, mid) { try { var s = localStorage.getItem(dkey(uid, mid)); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function saveDraft() { var s = S(), me = Store.me(); if (!s || !me || s.step === 'done') return; try { localStorage.setItem(dkey(me.id, s.munId), JSON.stringify({ mode: s.mode, step: s.step, prefs: s.prefs, members: s.members, delegationName: s.delegationName, institution: s.institution, method: s.method })); } catch (e) { } }
  function clearDraft() { var s = S(), me = Store.me(); try { if (s && me) localStorage.removeItem(dkey(me.id, s.munId)); } catch (e) { } }
  function S() { return DS.draft.co; }
  function mun() { var s = S(); return s ? Store.munById(s.munId) : null; }
  function need(m) { return Store.prefCount(m); }
  function money(m) {
    var s = S(), n = s.members.length, gross = n * m.fee, disc = s.ref ? Math.round(gross * s.ref.pct / 100) : 0;
    return { n: n, gross: gross, disc: disc, total: gross - disc };
  }

  function summary(m) {
    var s = S(), t = money(m);
    return '<aside class="co-sum"><div class="co-mun"><div class="co-img" data-k="' + m.scene + '" data-h="' + m.hue + '">' + (m.image ? '<img alt="" src="' + esc(m.image) + '">' : Art.svg(m.scene, m.hue, m.id, 0, '')) + '</div><div><b>' + esc(m.name) + '</b><small>' + esc(m.city) + ' · ' + DS.range(m.start, m.end) + '</small></div></div><hr>' +
      '<div class="lines"><div><span>' + DS.money(m.fee) + ' × ' + t.n + ' seat' + (t.n > 1 ? 's' : '') + '</span><span>' + DS.money(t.gross) + '</span></div>' + (t.disc ? '<div class="disc"><span>Referral ' + esc(s.ref.code) + ' (−' + s.ref.pct + '%)</span><span>−' + DS.money(t.disc) + '</span></div>' : '') + '<div class="tot"><span>Total (PKR)</span><span>' + DS.money(t.total) + '</span></div></div>' +
      (s.prefs.some(Boolean) ? '<hr><div class="co-picks"><small>Your committees</small>' + s.prefs.filter(Boolean).map(function (c) { var cc = m.committees.filter(function (x) { return x.code === c; })[0]; return '<div><span class="code sm">' + esc(c) + '</span> ' + esc(cc ? cc.name : '') + '</div>'; }).join('') + '</div>' : '') +
      '<p class="note">Paid through the Bank Alfalah gateway. <b>No refunds</b> once the payment is approved.</p></aside>';
  }
  function stepper() {
    var s = S(), idx = STEPS.map(function (x) { return x[0]; }).indexOf(s.step);
    return '<ol class="stepper" aria-label="Registration steps">' + STEPS.map(function (x, i) { return '<li class="' + (i < idx ? 'done' : i === idx ? 'on' : '') + '"><span>' + (i < idx ? icon('check') : i + 1) + '</span>' + x[1] + '</li>'; }).join('') + '</ol>';
  }

  function stepSeats(m) {
    var s = S(), k = need(m), words = ['First', 'Second', 'Third'], i, h;
    h = '<h1 class="co-h">' + (s.mode === 'delegation' ? 'Build your delegation' : 'Choose your committees') + '</h1><p class="co-p">Pick ' + k + ' different committee' + (k > 1 ? 's' : '') + '. After payment you are allotted a portfolio at random from them' + (s.mode === 'delegation' ? ', member by member' : '') + '. The same committee cannot be picked twice.</p><div id="co-errs"></div>' + (s.restored ? UI.banner('info', 'Your draft is back', 'We kept your committee choices and details from last time. Card details are never saved.', '<button class="btn-line sm" data-act="co-reset">Start over</button>') : '') + '<details class="how"><summary>' + icon('info') + 'How is my portfolio chosen?</summary><p>After your payment is approved, the platform picks a portfolio at random from the committees you chose, so every delegate has the same chance. In a delegation, each member gets a portfolio from the same list. Only the organiser can change an allotment afterwards, and you are notified straight away if they do.</p></details>';
    if (s.mode === 'delegation') {
      var n = s.members.length;
      h += '<div class="step"><div><label>Delegates in your delegation</label><span class="note" style="margin:0;font-size:13px">This MUN takes ' + m.delMin + ' to ' + m.delMax + ' delegates per delegation</span></div><div class="c"><button data-act="co-size" data-v="-1" aria-label="Fewer delegates"' + (n <= m.delMin ? ' disabled' : '') + '>' + icon('minus') + '</button><output>' + n + '</output><button data-act="co-size" data-v="1" aria-label="More delegates"' + (n >= m.delMax ? ' disabled' : '') + '>' + icon('plus') + '</button></div></div>';
    }
    for (i = 0; i < k; i++) {
      var opts = [['', 'Choose a committee']].concat(m.committees.map(function (c) { return [c.code, c.code + ' · ' + c.name, s.prefs.indexOf(c.code) >= 0 && s.prefs[i] !== c.code]; }));
      h += UI.field({ label: words[i] + ' choice', type: 'select', options: opts, bind: 'co.prefs.' + i, name: 'pref' + i, attrs: 'data-chg="co-pref"' });
    }
    h += '<p class="com-tip">Or tap committees below to pick them in order. Tap again to remove.</p><div class="com-info">' + m.committees.map(function (c) { var at = s.prefs.slice(0, k).indexOf(c.code); return '<button type="button" class="com-row' + (at >= 0 ? ' picked' : '') + '" data-act="co-pick" data-c="' + esc(c.code) + '" aria-pressed="' + (at >= 0) + '"><span class="code sm">' + esc(c.code) + '</span><span class="ci"><b>' + esc(c.name) + '</b><small>' + esc(c.topic || '') + '</small></span><em>' + (at >= 0 ? at + 1 : icon('plus')) + '</em></button>'; }).join('') + '</div>';
    h += '<details class="explain"><summary>' + icon('info') + 'How is my portfolio chosen?</summary><ol><li>You pick your committees, in order of preference.</li><li>After payment the platform draws one free portfolio at random from your committees, so nobody can reserve a favourite country.</li><li>You see the result straight away on your pass.</li><li>If something is wrong, the organisers can change your allotment and you are told about it.</li></ol></details>';
    h += '<div class="co-actions"><button class="btn-line" data-nav="mun/' + m.id + '">Back</button><button class="btn-brand slim" data-act="co-next">Continue</button></div>';
    return h;
  }
  function stepDetails(m) {
    var s = S(), me = Store.me(), h = '<h1 class="co-h">' + (s.mode === 'delegation' ? 'Delegation details' : 'Your details') + '</h1><p class="co-p">' + (s.mode === 'delegation' ? 'Enter the name and email of every delegate. Passes, allotments and updates go only to you, the head delegate.' : 'These details print on your QR pass and receipt.') + '</p><div id="co-errs"></div>';
    if (s.mode === 'delegation') h += '<div class="row2">' + UI.field({ label: 'Delegation name', bind: 'co.delegationName', name: 'dn' }) + UI.field({ label: 'Institution', bind: 'co.institution', name: 'inst' }) + '</div>';
    s.members.forEach(function (x, i) {
      var head = i === 0;
      h += '<div class="seat-row"><div class="seat-h"><b>' + (s.mode === 'delegation' ? (head ? 'Head delegate (you)' : 'Delegate ' + (i + 1)) : 'Delegate') + '</b></div><div class="row2">' + UI.field({ label: 'Full name', bind: 'co.members.' + i + '.name', name: 'n' + i }) +
        UI.field({ label: 'Email', type: 'email', bind: 'co.members.' + i + '.email', name: 'e' + i, attrs: head ? 'readonly' : '', hint: head ? 'Your account email.' : 'Required. The head delegate receives everything.' }) + '</div>' +
        (head ? '<div class="row2">' + UI.field({ label: 'Mobile number', bind: 'co.members.0.phone', name: 'p0', ph: '0300-1234567' }) + (s.mode === 'individual' ? UI.field({ label: 'Institution', bind: 'co.institution', name: 'inst' }) : '<div></div>') + '</div>' : '') + '</div>';
    });
    h += '<div class="co-actions"><button class="btn-line" data-act="co-back">Back</button><button class="btn-brand slim" data-act="co-next">Continue to payment</button></div>';
    return h;
  }
  function stepPay(m) {
    var s = S(), t = money(m);
    var meth = [['card', 'Card', 'cardpay'], ['wallet', 'Mobile wallet', 'phone'], ['bank', 'Bank account', 'bank']];
    var h = '<div class="gw-head"><span class="gw-logo">' + icon('shield') + 'Bank Alfalah payment gateway</span><span>Secure checkout</span></div><h1 class="co-h">Pay ' + DS.money(t.total) + '</h1><p class="co-p">You are paying for ' + t.n + ' seat' + (t.n > 1 ? 's' : '') + ' at ' + esc(m.name) + '.</p>';
    h += '<div class="review"><h3>Review your registration</h3>' + s.members.map(function (x, i) { return '<div class="rv-row"><span>' + esc(x.name || 'Delegate') + (i === 0 && s.mode === 'delegation' ? ' <em>head</em>' : '') + '</span><small>' + esc(x.email) + '</small></div>'; }).join('') + '<div class="rv-row"><span>Committees</span><small>' + s.prefs.slice(0, need(m)).filter(Boolean).map(esc).join(' → ') + ' (portfolio allotted at random)</small></div><div class="rv-row"><span>Fees</span><small>No refunds once payment is approved.</small></div></div>';
    if (s.timedOut) h += UI.banner('warn', 'The gateway did not answer', 'You were not charged. Check the payment status or try again.', '<button class="btn-line sm" data-act="co-check">Check status</button>');
    if (s.pending) h += UI.banner('info', 'Payment is pending', 'Your bank is still confirming reference ' + esc(s.pending.ref) + '. Your seats are held for 15 minutes.', '<button class="btn-line sm" data-act="co-check">Check status</button>');
    if (s.declined) h += UI.banner('error', 'Payment declined', esc(s.declined) + ' Your choices are still saved. Try again or switch method.');
    h += '<div id="co-errs"></div>';
    h += '<div class="refbox"><label for="co-ref">Referral code</label><div class="ref-row"><input id="co-ref" data-inp="co-refinp" value="' + esc(s.refInput) + '" placeholder="Have a code from the organiser?" autocomplete="off"' + (s.ref ? ' disabled' : '') + '>' + (s.ref ? '<button class="btn-line sm" data-act="co-ref-clear">Remove</button>' : '<button class="btn-dark sm" data-act="co-ref-apply">Apply</button>') + '</div>' + (!s.ref ? '<small class="hint" id="co-refhint"></small>' : '') + (s.ref ? '<small class="ok">Code ' + esc(s.ref.code) + ' applied: ' + s.ref.pct + '% off.</small>' : '<small class="hint">Codes are set by the MUN’s organiser.</small>') + '</div>';
    h += '<div class="meth" role="radiogroup" aria-label="Payment method">' + meth.map(function (x) { return '<button type="button" role="radio" aria-checked="' + (s.method === x[0]) + '" class="' + (s.method === x[0] ? 'on' : '') + '" data-act="co-method" data-v="' + x[0] + '">' + Art.icon3(x[2], 'blue', 30) + '<span>' + x[1] + '</span></button>'; }).join('') + '</div>';
    if (s.method === 'card') h += UI.field({ label: 'Card number', bind: 'co.card', name: 'card', max: 19 }) + '<div class="row2">' + UI.field({ label: 'Expiry', bind: 'co.exp', name: 'exp' }) + UI.field({ label: 'CVC', bind: 'co.cvc', name: 'cvc', max: 4 }) + '</div>';
    else if (s.method === 'wallet') h += UI.field({ label: 'Wallet mobile number', bind: 'co.wallet', name: 'wallet', hint: 'You will approve the payment in your wallet app.' });
    else h += UI.field({ label: 'Account number or IBAN', bind: 'co.iban', name: 'iban', hint: 'The gateway asks your bank to confirm the transfer.' });
    h += '<div class="proto-box"><b>Prototype only</b><p>The real Bank Alfalah gateway plugs in here. Choose how it answers so you can walk both branches of the flowchart.</p><div class="radio-row"><label><input type="radio" name="outcome" data-chg="co-outcome" value="approve"' + (s.outcome === 'approve' ? ' checked' : '') + '> Approve</label><label><input type="radio" name="outcome" data-chg="co-outcome" value="decline"' + (s.outcome === 'decline' ? ' checked' : '') + '> Decline</label><label><input type="radio" name="outcome" data-chg="co-outcome" value="timeout"' + (s.outcome === 'timeout' ? ' checked' : '') + '> No answer</label><label><input type="radio" name="outcome" data-chg="co-outcome" value="pending"' + (s.outcome === 'pending' ? ' checked' : '') + '> Pending</label></div></div>';
    h += '<label class="check"><input type="checkbox" data-bind="co.agree" data-chg="co-agree"' + (s.agree ? ' checked' : '') + '><span>I understand fees are <b>not refundable</b> after payment.</span></label>';
    h += '<div class="co-actions"><button class="btn-line" data-act="co-back"' + (s.busy ? ' disabled' : '') + '>Back</button><button class="btn-brand slim" id="co-pay" data-act="co-pay"' + (s.busy ? ' disabled' : '') + '>' + (s.busy ? UI.dots : (s.declined ? 'Try again · ' : 'Pay ') + DS.money(t.total)) + '</button></div>';
    return h;
  }
  function stepDone(m) {
    var s = S(), r = s.result, seats = r.seats, pay = r.payment;
    var h = '<div class="done-badge">' + Art.icon3('check', 'green', 60) + '</div><h1 class="co-h center">You’re registered</h1><p class="co-p center">Payment of <b>' + DS.money(pay.amount) + '</b> approved. ' + (seats.length > 1 ? 'The allotments below are for your whole delegation; only you, the head delegate, can see them.' : 'Your allotment is below.') + '</p>';
    h += '<div class="allot">' + seats.map(function (x) { var c = m.committees.filter(function (q) { return q.code === x.committee; })[0]; return '<div><small>' + esc(x.name) + (s.mode === 'delegation' ? ' · ' + esc(x.email || '') : '') + '</small><b>' + esc(x.portfolio) + '</b><span><span class="code sm">' + esc(x.committee) + '</span> ' + esc(c ? c.name : '') + '</span></div>'; }).join('') + '</div>';
    h += '<div class="passes">' + seats.map(function (x) { return DS.Shared.passCard(x); }).join('') + '</div>';
    h += '<div class="done-meta"><div><small>Receipt</small><b>' + esc(pay.receiptNo) + '</b></div><div><small>Gateway reference</small><b>' + esc(pay.ref) + '</b></div><div><small>Date</small><b>' + DS.fmtStamp(pay.at) + '</b></div></div>';
    h += '<div class="co-actions center"><button class="btn-line" data-act="co-receipt" data-v="' + pay.id + '">' + icon('file') + 'View receipt</button><button class="btn-brand slim" data-nav="me/passes">Go to my passes</button></div>';
    return h;
  }

  function paint() {
    var m = mun(), s = S(), root = $('#co-root'); if (!root || !m || !s) return; saveDraft();
    var body = s.step === 'seats' ? stepSeats(m) : s.step === 'details' ? stepDetails(m) : s.step === 'pay' ? stepPay(m) : stepDone(m);
    root.innerHTML = stepper() + '<div class="co-grid' + (s.step === 'done' ? ' one' : '') + '"><div class="co-main fade-in" id="co-main">' + body + '</div>' + (s.step === 'done' ? '' : summary(m)) + '</div>';
  }
  function errs(list) {
    var box = $('#co-errs'); if (!box) return;
    box.innerHTML = list.length ? UI.banner('error', 'Please fix this first', '<ul class="errl">' + list.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>') : '';
    if (list.length) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  App.route('register', { roles: ['delegate'], chrome: 'portal', loading: 100, skeleton: function () { return '<div class="page narrow"><div class="sk sk-h"></div><div class="sk sk-panel"></div></div>'; },
    render: function (args) {
      var m = Store.munById(args[0]);
      if (!m || m.status !== 'accepted') return '<div class="gate"><span class="ei">' + Art.icon3('search', 'blue', 64) + '</span><h1>This MUN is not open</h1><p>Only MUNs accepted by the platform can take registrations.</p><button class="btn-dark" data-nav="">Browse MUNs</button></div>';
      if (!Store.isOpen(m)) return '<div class="gate"><span class="ei">' + Art.icon3('clock', 'amber', 64) + '</span><h1>Registration has closed</h1><p>' + esc(m.name) + ' has started or finished, so delegates can no longer register. The organiser can still add delegates.</p><button class="btn-dark" data-nav="mun/' + m.id + '">Back to the MUN</button></div>';
      if (!S() || S().munId !== m.id) C.start(m.id, UI.get('reg.mode', m.modes[0]), UI.get('reg.count', m.delMin));
      if (m.modes.indexOf(S().mode) < 0) C.start(m.id, m.modes[0], m.delMin);
      return '<div class="page co"><a class="crumb" href="#mun/' + m.id + '" data-nav="mun/' + m.id + '">' + icon('left') + 'Back to ' + esc(m.name) + '</a><div id="co-root"></div></div>';
    },
    mount: function () { paint(); } });

  App.chg('co-pref', function () { paint(); });
  App.act('co-pick', function (el) {
    var s = S(), m = mun(), k = need(m), code = el.dataset.c, at = s.prefs.indexOf(code);
    if (at >= 0 && at < k) s.prefs[at] = ''; else { var free = -1; for (var i = 0; i < k; i++) if (!s.prefs[i]) { free = i; break; } if (free < 0) { UI.toast('You already picked ' + k + '. Tap one to remove it first.'); return; } s.prefs[free] = code; }
    paint();
  });
  App.chg('co-outcome', function (el) { S().outcome = el.value; });
  App.chg('co-agree', function () { });
  App.inp('co-refinp', function (el) {
    var s = S(), m = mun(); s.refInput = el.value; var h = $('#co-refhint'); if (!h) return; var v = el.value.trim();
    if (!v) { h.textContent = ''; h.className = 'hint'; return; }
    var r = Store.checkRef(m, v); h.className = 'hint ' + (r.ok ? 'ok' : 'bad');
    h.textContent = r.ok ? r.pct + '% off, you save ' + DS.money(Math.round(money(m).gross * r.pct / 100)) + '. Press Apply.' : r.error;
  });
  App.act('co-reset', function () { var s = S(), me = Store.me(); try { localStorage.removeItem(dkey(me.id, s.munId)); } catch (e) { } C.start(s.munId, s.mode, s.members.length); S().restored = false; paint(); });
  App.act('co-size', function (el) {
    var s = S(), m = mun(), n = Math.max(m.delMin, Math.min(m.delMax, s.members.length + Number(el.dataset.v)));
    while (s.members.length < n) s.members.push({ name: '', email: '', phone: '' });
    s.members.length = n; paint();
  });
  App.act('co-method', function (el) { S().method = el.dataset.v; paint(); });
  App.act('co-ref-apply', function () {
    var s = S(), r = Store.checkRef(mun(), s.refInput);
    if (!r.ok) return errs([r.error]);
    s.ref = r; paint(); UI.toast('Code applied: ' + r.pct + '% off');
  });
  App.act('co-ref-clear', function () { var s = S(); s.ref = null; s.refInput = ''; paint(); });
  App.act('co-back', function () { var s = S(); if (s.busy) return; s.step = s.step === 'pay' ? 'details' : 'seats'; s.declined = ''; paint(); window.scrollTo(0, 0); });
  App.act('co-next', function () {
    var s = S(), m = mun(), list = [];
    if (s.step === 'seats') {
      var k = need(m), seen = {};
      for (var i = 0; i < k; i++) { var c = s.prefs[i]; if (!c) list.push('Choose your ' + ['first', 'second', 'third'][i] + ' committee.'); else if (seen[c]) list.push('You picked ' + c + ' twice. Choose different committees.'); seen[c] = 1; }
      if (list.length) return errs(list);
      s.step = 'details';
    } else if (s.step === 'details') {
      if (s.mode === 'delegation') { if ((s.delegationName || '').length < 3) list.push('Enter a delegation name.'); }
      if ((s.institution || '').length < 2) list.push('Enter the institution.');
      var emails = {};
      s.members.forEach(function (x, i) {
        var who = s.mode === 'delegation' ? (i === 0 ? 'Head delegate' : 'Delegate ' + (i + 1)) : 'Delegate';
        if ((x.name || '').length < 2) list.push(who + ': enter a full name.');
        if (!DS.emailOk(x.email)) list.push(who + ': enter a valid email.');
        else { if (emails[x.email.toLowerCase()]) list.push(who + ': this email is already used in the delegation.'); emails[x.email.toLowerCase()] = 1; }
        if (i === 0 && !DS.phoneOk(x.phone)) list.push('Head delegate: enter a mobile number like 0300-1234567.');
      });
      if (list.length) return errs(list);
      s.step = 'pay';
    }
    paint(); window.scrollTo(0, 0);
  });
  App.act('co-pay', function () {
    var s = S(), m = mun(), me = Store.me(), list = [];
    if (s.method === 'card' && String(s.card || '').replace(/\D/g, '').length < 12) list.push('Enter a valid card number.');
    if (s.method === 'card' && !/^\d{2}\/\d{2}$/.test(s.exp || '')) list.push('Enter the expiry as MM/YY.');
    if (s.method === 'wallet' && !DS.phoneOk(s.wallet)) list.push('Enter the wallet mobile number.');
    if (s.method === 'bank' && String(s.iban || '').replace(/\s/g, '').length < 10) list.push('Enter the account number or IBAN.');
    if (!s.agree) list.push('Tick the box to confirm fees are not refundable.');
    if (list.length) return errs(list);
    s.timedOut = false; s.pending = null;
    if (s.method === 'card' && (s.outcome === 'approve' || s.outcome === 'decline')) return open3ds(s);
    runPay();
  });
  function open3ds(s) {
    s.otpTries = 0;
    UI.modal.open('<div class="tds"><div class="gw-head"><span class="gw-logo">' + icon('shield') + 'Bank verification</span></div><h2 class="m-title sm">Confirm with your bank</h2><p class="m-text">Your bank sent a 6-digit code to the phone linked to the card ending ' + esc(String(s.card).replace(/\D/g, '').slice(-4)) + '. Prototype code: <b>123456</b>.</p><form data-form="co-3ds" novalidate>' + UI.field({ label: 'One-time code', name: 'otp', max: 6, autocomplete: 'one-time-code' }) + '<div class="m-actions"><button type="button" class="btn-line" data-act="mclose">Cancel</button><button class="btn-brand slim" type="submit">Verify and pay</button></div></form></div>', { size: 'sm', name: '3ds' });
  }
  App.form('co-3ds', function (d, f) {
    var s = S(); if (d.otp !== '123456') { s.otpTries++; if (s.otpTries >= 3) { UI.modal.close(); s.declined = 'The bank could not verify the code after 3 attempts.'; paint(); return; } UI.fieldErr(f, 'otp', 'That code is not right. ' + (3 - s.otpTries) + ' attempt' + (3 - s.otpTries === 1 ? '' : 's') + ' left.'); return; }
    UI.modal.close(); setTimeout(runPay, 220);
  });
  function runPay() {
    var s = S(), m = mun(), me = Store.me(); s.busy = true; s.declined = ''; paint();
    setTimeout(function () {
      if (!S() || S() !== s) return;
      if (s.outcome === 'timeout') { s.busy = false; s.timedOut = true; paint(); window.scrollTo(0, 0); return; }
      if (s.outcome === 'pending') { s.busy = false; s.pending = { ref: 'AF-' + (100000 + Math.floor(Math.random() * 899999)) }; s.outcome = 'approve'; paint(); window.scrollTo(0, 0); return; }
      var res = Store.placeOrder({ munId: m.id, type: s.mode, delegationName: s.delegationName, institution: s.institution, payer: me, prefs: s.prefs.slice(0, need(m)), members: s.members.map(function (x) { return { name: x.name, email: x.email, phone: x.phone }; }), method: s.method, outcome: s.outcome, refCode: s.ref ? s.ref.code : '' });
      s.busy = false;
      if (res.ok) { clearDraft(); s.result = res; s.step = 'done'; DS.Header.sync(); paint(); window.scrollTo(0, 0); UI.toast('Payment approved. Your seat is allotted'); }
      else if (res.declined) { s.declined = res.error; paint(); window.scrollTo(0, 0); }
      else { s.step = 'seats'; paint(); errs([res.error]); }
    }, 1500);
  }
  App.act('co-check', function () {
    var s = S(); s.busy = true; paint();
    setTimeout(function () { if (S() !== s) return; s.timedOut = false; s.pending = null; s.outcome = 'approve'; s.busy = false; runPay(); }, 900);
  });
  App.act('co-receipt', function (el) { DS.Shared.receiptModal(el.dataset.v); });
})();
