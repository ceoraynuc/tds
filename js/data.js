(function () {
  'use strict';
  var DS = (window.DS = window.DS || {});

  var pad = function (n) { return String(n).padStart(2, '0'); };
  var today = new Date(); today.setHours(0, 0, 0, 0);
  DS.today = today;
  DS.iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  DS.parse = function (s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  DS.plus = function (n, from) { var d = new Date(from || today); d.setDate(d.getDate() + n); return d; };
  DS.isoPlus = function (n) { return DS.iso(DS.plus(n)); };
  DS.hash = function (s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  DS.rng = function (s) {
    return function () {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  DS.money = function (v) { return 'Rs ' + Math.round(v || 0).toLocaleString('en-US'); };
  DS.pct = function (v) { return (Math.round(v * 100) / 100) + '%'; };
  DS.weekStart = function (isoOrDate) {
    var d = typeof isoOrDate === 'string' ? DS.parse(isoOrDate) : new Date(isoOrDate);
    d.setHours(0, 0, 0, 0);
    var dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    return DS.iso(d);
  };
  DS.fmtDate = function (iso, o) { return DS.parse(iso).toLocaleDateString('en-GB', o || { day: 'numeric', month: 'short', year: 'numeric' }); };
  DS.fmtShort = function (iso) { return DS.parse(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  DS.fmtLong = function (iso) { return DS.parse(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
  DS.range = function (a, b) {
    var x = DS.parse(a), y = DS.parse(b);
    if (a === b) return DS.fmtDate(a);
    if (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return x.getDate() + '–' + y.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return DS.fmtShort(a) + ' – ' + y.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  DS.daysBetween = function (a, b) { return Math.round((DS.parse(b) - DS.parse(a)) / 864e5) + 1; };
  DS.fmtStamp = function (iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  };
  DS.ago = function (iso) {
    var s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return 'just now';
    var m = Math.round(s / 60); if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    var d = Math.round(h / 24); if (d < 14) return d + ' day' + (d === 1 ? '' : 's') + ' ago';
    return DS.fmtShort(iso.slice(0, 10));
  };
  DS.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  DS.initials = function (name) { return String(name || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).slice(0, 2).join('').toUpperCase(); };

  DS.CITIES = [
    ['Karachi', 'The busiest MUN calendar', 222], ['Lahore', 'Historic debate halls', 352], ['Islamabad', 'Policy forums', 148],
    ['Rawalpindi', 'Twin-city circuit', 192], ['Peshawar', 'Youth assemblies', 30], ['Quetta', 'Rising conference city', 215],
    ['Multan', 'Campus conferences', 345], ['Faisalabad', 'Student-run summits', 160], ['Hyderabad', 'Weekend conferences', 28],
    ['Sialkot', 'Export-city youth forums', 205], ['Gujranwala', 'School and college assemblies', 340], ['Abbottabad', 'Hill-station conferences', 170],
    ['Gwadar', 'Coastal policy forums', 195], ['Sukkur', 'Upper Sindh delegates', 20], ['Bahawalpur', 'Heritage-city MUNs', 330]
  ];

  DS.COUNTRIES = ['Argentina', 'Australia', 'Austria', 'Bangladesh', 'Belgium', 'Brazil', 'Canada', 'Chile', 'China', 'Colombia', 'Denmark', 'Egypt', 'Ethiopia', 'Finland', 'France', 'Germany', 'Ghana', 'Greece', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Italy', 'Japan', 'Jordan', 'Kenya', 'Malaysia', 'Mexico', 'Morocco', 'Nepal', 'Netherlands', 'New Zealand', 'Nigeria', 'Norway', 'Pakistan', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Qatar', 'Russia', 'Saudi Arabia', 'Singapore', 'South Africa', 'South Korea', 'Spain', 'Sri Lanka', 'Sweden', 'Switzerland', 'Thailand', 'Türkiye', 'Ukraine', 'United Arab Emirates', 'United Kingdom', 'United States', 'Uruguay', 'Vietnam'];
  DS.CABINET = ['Prime Minister', 'Minister of Defence', 'Minister of Finance', 'Minister of Foreign Affairs', 'Minister of Interior', 'Chief of Army Staff', 'Intelligence Director', 'Energy Minister', 'Attorney General', 'Cabinet Secretary', 'Chief Whip', 'Spokesperson'];
  DS.OUTLETS = ['The Daily Gavel', 'Capital Dispatch', 'Harbour Herald', 'Metro Wire', 'The Evening Floor', 'Delegate Weekly', 'Frontline Radio', 'The Chronicle Desk', 'Open Mic News', 'Border Post'];
  DS.HOUSE = ['Speaker', 'Leader of the House', 'Leader of the Opposition', 'Finance Minister', 'Education Minister', 'Health Minister', 'Environment Minister', 'Chief Whip', 'Backbencher A', 'Backbencher B', 'Backbencher C', 'Backbencher D', 'Backbencher E', 'Backbencher F', 'Independent Member', 'Opposition Whip'];

  DS.COMMITTEES = {
    UNSC: { code: 'UNSC', name: 'Security Council', topic: 'Securing maritime trade routes', kind: 'country', seats: 15 },
    UNHRC: { code: 'UNHRC', name: 'Human Rights Council', topic: 'Climate displacement and the right to move', kind: 'country', seats: 30 },
    WHO: { code: 'WHO', name: 'World Health Organization', topic: 'Antimicrobial resistance in South Asia', kind: 'country', seats: 30 },
    DISEC: { code: 'DISEC', name: 'Disarmament and International Security', topic: 'Governing autonomous weapons', kind: 'country', seats: 36 },
    ECOSOC: { code: 'ECOSOC', name: 'Economic and Social Council', topic: 'Youth employment and the gig economy', kind: 'country', seats: 30 },
    UNEP: { code: 'UNEP', name: 'Environment Programme', topic: 'Financing the energy transition', kind: 'country', seats: 30 },
    UNICEF: { code: 'UNICEF', name: 'UNICEF Executive Board', topic: 'Safe routes to school', kind: 'country', seats: 24 },
    JCC: { code: 'JCC', name: 'Joint Crisis Cabinet', topic: 'The Caspian standoff, hour by hour', kind: 'cabinet', seats: 12 },
    PRESS: { code: 'PRESS', name: 'Press Corps', topic: 'Reporting from the floor', kind: 'outlets', seats: 10 },
    UNGA: { code: 'UNGA', name: 'General Assembly', topic: 'Reforming the Security Council veto', kind: 'country', seats: 30 },
    UNWOMEN: { code: 'UNWOMEN', name: 'UN Women', topic: 'Women in the digital workforce', kind: 'country', seats: 20 },
    UNESCO: { code: 'UNESCO', name: 'UNESCO', topic: 'Protecting heritage sites in conflict zones', kind: 'country', seats: 20 },
    OIC: { code: 'OIC', name: 'Organisation of Islamic Cooperation', topic: 'Intra-OIC trade and water security', kind: 'country', seats: 24 },
    AU: { code: 'AU', name: 'African Union', topic: 'Debt relief and infrastructure financing', kind: 'country', seats: 24 },
    HOD: { code: 'HOD', name: 'House of Delegates', topic: 'Question hour and private members’ bills', kind: 'house', seats: 16 }
  };

  DS.FIRST = ['Ayesha', 'Hamza', 'Maryam', 'Ibrahim', 'Zainab', 'Usman', 'Fatima', 'Ali', 'Hira', 'Daniyal', 'Sana', 'Bilal', 'Noor', 'Areeba', 'Saad', 'Mahnoor', 'Talha', 'Iqra', 'Haris', 'Laiba', 'Shayan', 'Rida', 'Omar', 'Aiman', 'Fahad', 'Kinza', 'Zain', 'Mehak', 'Hassan', 'Alina', 'Rayan', 'Eman', 'Ahmed', 'Sadia', 'Taha', 'Minahil'];
  DS.LAST = ['Khan', 'Ahmed', 'Siddiqui', 'Qureshi', 'Malik', 'Raza', 'Sheikh', 'Butt', 'Chaudhry', 'Mirza', 'Hussain', 'Javed', 'Iqbal', 'Farooq', 'Ansari', 'Baig', 'Rehman', 'Naqvi', 'Zaidi', 'Memon'];
  DS.SCHOOLS = ['Seaview Grammar School', 'Ravi Collegiate', 'Margalla Science College', 'Harbour Public School', 'Indus Valley Academy', 'Crescent Girls College', 'Pine Ridge School', 'Citadel Institute', 'Meadowbrook School', 'Frontier Model College', 'Greenfield Academy', 'Lakeside Higher Secondary'];
  DS.VENUES = {
    Karachi: ['Seaview Grammar Auditorium', 'Harbour Convention Centre', 'Clifton Arts Hall'],
    Lahore: ['Ravi Institute Main Hall', 'Mall Road Conference Centre', 'Gulberg Assembly Hall'],
    Islamabad: ['Margalla Conference Hall', 'Blue Area Learning Centre', 'F-8 Youth Hall'],
    Rawalpindi: ['Pindi Collegiate Hall'], Peshawar: ['Khyber Youth Centre'], Quetta: ['Chiltan Assembly Hall'],
    Multan: ['Fort Road Auditorium'], Faisalabad: ['Clock Tower Hall'], Hyderabad: ['Indus Riverside Hall'],
    Sialkot: ['Iqbal Auditorium'], Gujranwala: ['Chenab Civic Hall'], Abbottabad: ['Hillview Conference Hall'], Gwadar: ['Marine Drive Hall'], Sukkur: ['Barrage Road Hall'], Bahawalpur: ['Sadiq Heritage Hall']
  };
  DS.CATEGORIES = ['Registration or payment', 'Host behaviour', 'Ambassador behaviour', 'Event safety', 'Pass or attendance', 'Something else'];

  DS.phone = function (r) { return '03' + (10 + Math.floor(r() * 45)) + '-' + String(1000000 + Math.floor(r() * 8999999)); };
  DS.cnicFmt = function (v) {
    var d = String(v || '').replace(/\D/g, '').slice(0, 13), out = d.slice(0, 5);
    if (d.length > 5) out += '-' + d.slice(5, 12);
    if (d.length > 12) out += '-' + d.slice(12);
    return out;
  };
  DS.cnicOk = function (v) { return /^\d{5}-\d{7}-\d$/.test(String(v || '')); };
  DS.phoneOk = function (v) { return /^(\+92|0)3\d{2}-?\d{7}$/.test(String(v || '').replace(/\s/g, '')); };
  DS.emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '')); };
  DS.maskCnic = function (v) { return v ? String(v).replace(/^(\d{5})-(\d{7})-(\d)$/, '$1-*******-$3') : '—'; };
})();
