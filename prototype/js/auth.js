(function () {
  'use strict';
  var DS = window.DS, App = DS.App, UI = DS.UI, Store = DS.Store, Art = window.Art, esc = DS.esc, icon = Art.icon, $ = DS.$;
  var A = (DS.Auth = {}), OTP = '123456';
  var st = { step: 'id', role: 'delegate', staff: false, uid: null, ident: '', next: null };

  function inp(id, label, type, o) {
    o = o || {};
    return '<div class="in-wrap" id="w-' + id + '"><input id="a-' + id + '" name="' + id + '" type="' + (type || 'text') + '" placeholder=" "' + (o.ac ? ' autocomplete="' + o.ac + '"' : '') + (o.val ? ' value="' + esc(o.val) + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + '><label for="a-' + id + '">' + label + '</label></div><p class="in-err" id="e-' + id + '" role="alert" hidden></p>';
  }
  function err(id, msg) {
    var w = $('#w-' + id), e = $('#e-' + id); if (!w || !e) return;
    w.classList.add('bad'); e.textContent = msg; e.hidden = false; w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
  }
  function clean() { DS.$$('.in-wrap.bad').forEach(function (w) { w.classList.remove('bad'); }); DS.$$('.in-err').forEach(function (e) { e.hidden = true; }); }
  function logo() { return '<div class="m-logo"><b class="m-word">delegate suite</b></div>'; }
  function btn(label) { return '<button class="btn-brand" type="submit">' + label + '</button>'; }
  function busy(form, ms, fn) { var b = form.querySelector('.btn-brand'); if (b) { b.disabled = true; b.innerHTML = UI.dots; } setTimeout(function () { fn(); }, ms); }

  function draw() {
    var body = $('#auth-body'); if (!body) return;
    var u = st.uid ? Store.userById(st.uid) : null, h = '';
    if (st.step === 'id') {
      h = logo() + '<h2 class="m-title">Log in or sign up</h2><form data-form="auth-id" novalidate>' + inp('id', 'Email or phone number', 'text', { ac: 'username' }) + btn('Continue') + '</form>' +
        '<p class="m-fine">By continuing you agree to the platform rules. Registration fees are not refundable.</p><p class="m-demo">Demo accounts: ayesha@example.test · hamza@example.test · bilal@example.test (password demo1234)</p>';
    } else if (st.step === 'password') {
      h = logo() + '<h2 class="m-title">Welcome back, ' + esc(u.name.split(' ')[0]) + '</h2><form data-form="auth-pw" novalidate>' + inp('pw', 'Password', 'password', { ac: 'current-password' }) + btn('Log in') + '</form><p class="m-demo">Demo password: demo1234</p><p class="m-fine"><a href="#" data-act="auth-back">Not you? Use a different account</a></p>';
    } else if (st.step === 'signup') {
      var isHost = st.role === 'host';
      h = logo() + '<h2 class="m-title">' + (isHost ? 'Sign up as a host' : 'Finish signing up') + '</h2><form data-form="auth-signup" novalidate>' + inp('name', 'Full name', 'text', { ac: 'name' }) + inp('email', 'Email', 'email', { ac: 'email', val: st.ident.indexOf('@') > 0 ? st.ident : '' }) + inp('phone', 'Mobile number (03xx-xxxxxxx)', 'tel', { ac: 'tel', val: st.ident.indexOf('@') < 0 ? st.ident : '' }) + inp('pw', 'Password (8+ characters)', 'password', { ac: 'new-password' }) + btn('Agree and continue') + '</form><p class="m-fine">We text a code to verify your phone before the account opens.' + (isHost ? ' Next you add your CNIC and your MUN.' : '') + '</p>';
    } else if (st.step === 'otp') {
      h = logo() + '<h2 class="m-title">Confirm your phone number</h2><p class="m-text center">Enter the 6-digit code we sent to <b>' + esc(u.phone || 'your phone') + '</b>.</p><form data-form="auth-otp" novalidate>' + inp('otp', '6-digit code', 'text', { mode: 'numeric', max: 6, ac: 'one-time-code' }) + btn('Verify') + '</form><p class="m-demo">Demo code: ' + OTP + '</p><p class="m-fine"><a href="#" data-act="auth-resend">Send a new code</a></p>';
    } else if (st.step === 'setpw') {
      h = logo() + '<h2 class="m-title">Set your password</h2><p class="m-text center">This is your first login. Choose a password you will remember.</p><form data-form="auth-setpw" novalidate>' + inp('pw', 'New password (8+ characters)', 'password', { ac: 'new-password' }) + inp('pw2', 'Repeat password', 'password', { ac: 'new-password' }) + btn('Save and continue') + '</form>';
    } else if (st.step === 'staff') {
      h = logo() + '<h2 class="m-title">Staff login</h2><form data-form="auth-staff" novalidate>' + inp('id', 'Work email', 'email', { ac: 'username' }) + inp('pw', 'Password', 'password', { ac: 'current-password' }) + btn('Continue') + '</form><p class="m-demo">Demo: dev@delegatesuite.test · legal@… · finance@… · support@… (password demo1234)</p>';
    } else if (st.step === '2fa') {
      h = logo() + '<h2 class="m-title">2-step login</h2><p class="m-text center">Enter the code from your authenticator app to open the admin dashboard.</p><form data-form="auth-2fa" novalidate>' + inp('otp', '6-digit code', 'text', { mode: 'numeric', max: 6 }) + btn('Open dashboard') + '</form><p class="m-demo">Demo code: ' + OTP + '</p>';
    }
    body.innerHTML = h; setTimeout(function () { var i = body.querySelector('input'); if (i) i.focus(); }, 60);
  }

  A.open = function (o) {
    o = o || {};
    st = { step: o.staff ? 'staff' : (o.mode === 'signup' ? 'signup' : 'id'), role: o.role || 'delegate', staff: !!o.staff, uid: null, ident: '', next: o.next || null };
    if (o.after) App.S.after = o.after;
    UI.modal.open('<div id="auth-body"></div>', { name: 'auth', label: 'Log in or sign up', light: o.light, onClose: function () { } });
    draw();
  };

  A.complete = function (u) {
    Store.loginAs(u.id); UI.modal.close(); DS.Header.sync();
    UI.toast('Welcome, ' + u.name.split(' ')[0]);
    var cb = App.S.after; App.S.after = null;
    if (cb) setTimeout(cb, 250);
    else if (st.next) App.go(st.next);
    else if (u.role !== 'delegate' || st.staff) App.go(App.homeFor(u));
    else App.render();
  };

  App.form('auth-id', function (d, f) {
    clean(); var v = d.id;
    if (!v) return err('id', 'Enter your email or phone number to continue.');
    var isMail = v.indexOf('@') > 0;
    if (isMail && !DS.emailOk(v)) return err('id', 'That email does not look right.');
    if (!isMail && !DS.phoneOk(v)) return err('id', 'Enter a valid email or a mobile number like 0300-1234567.');
    st.ident = v;
    busy(f, 100, function () {
      var u = Store.findByLogin(v);
      if (!u) { st.step = 'signup'; draw(); return; }
      if (u.role === 'admin') { st.step = 'staff'; draw(); UI.toast('That is a staff account. Use the staff login.'); return; }
      if (u.role === 'ambassador' && u.status === 'invited') { UI.modal.close(); App.go('join/' + u.inviteCode); return; }
      if (u.role === 'host' && u.claimed === false) { UI.modal.close(); App.go('claim/' + u.claimCode); return; }
      st.uid = u.id; st.step = 'password'; draw();
    });
  });
  App.form('auth-pw', function (d, f) {
    clean(); var u = Store.userById(st.uid);
    if (!d.pw) return err('pw', 'Enter your password.');
    if (d.pw !== u.password) return err('pw', 'That password is not right.');
    busy(f, 100, function () { if (!u.phoneVerified) { st.step = 'otp'; draw(); } else A.complete(u); });
  });
  App.form('auth-signup', function (d, f) {
    clean(); var bad = false;
    if ((d.name || '').length < 2) { err('name', 'Enter your full name.'); bad = true; }
    if (!DS.emailOk(d.email)) { err('email', 'Enter a valid email.'); bad = true; }
    if (!DS.phoneOk(d.phone)) { err('phone', 'Enter a mobile number like 0300-1234567.'); bad = true; }
    if ((d.pw || '').length < 8) { err('pw', 'Use at least 8 characters.'); bad = true; }
    if (bad) return;
    if (Store.findByLogin(d.email)) return err('email', 'An account with this email already exists. Log in instead.');
    if (Store.findByLogin(d.phone)) return err('phone', 'An account with this number already exists. Log in instead.');
    busy(f, 100, function () {
      var u = Store.signupUser(st.role === 'host' ? 'host' : 'delegate', { name: d.name, email: d.email, phone: d.phone, password: d.pw });
      st.uid = u.id; st.step = 'otp'; draw();
    });
  });
  App.form('auth-otp', function (d, f) {
    clean(); if (d.otp !== OTP) return err('otp', 'That code is not right. Try ' + OTP + ' (demo).');
    busy(f, 100, function () { var u = Store.userById(st.uid); Store.verifyPhone(u.id); A.complete(u); });
  });
  App.form('auth-setpw', function (d, f) {
    clean();
    if ((d.pw || '').length < 8) return err('pw', 'Use at least 8 characters.');
    if (d.pw !== d.pw2) return err('pw2', 'The two passwords do not match.');
    busy(f, 100, function () { Store.setPassword(st.uid, d.pw); var u = Store.userById(st.uid); st.step = '2fa'; draw(); });
  });
  App.form('auth-staff', function (d, f) {
    clean(); var u = Store.findByLogin(d.id);
    if (!u || u.role !== 'admin') return err('id', 'No staff account with this email.');
    if (u.disabled) return err('id', 'This staff account is disabled. Ask a super user.');
    if (d.pw !== u.password) return err('pw', 'That password is not right.');
    busy(f, 100, function () { st.uid = u.id; st.step = u.mustSetPassword ? 'setpw' : '2fa'; draw(); });
  });
  App.form('auth-2fa', function (d, f) {
    clean(); if (d.otp !== OTP) return err('otp', 'That code is not right. Try ' + OTP + ' (demo).');
    busy(f, 100, function () { A.complete(Store.userById(st.uid)); });
  });
  App.act('auth-back', function () { st.step = 'id'; st.uid = null; draw(); });
  App.act('auth-resend', function () { UI.toast('A new code was sent (demo code ' + OTP + ')'); });

  A.OTP = OTP;
})();
