(function () {
  'use strict';
  var Art = (window.Art = {});
  var gid = 0;
  var rng = DS.rng, hash = DS.hash;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  Art.esc = esc;

  var SCENES = {
    hemicycle: function (hue, r, v) {
      var cx = [200, 130, 270, 200, 200][v % 5], cy = [322, 340, 340, 306, 372][v % 5], out = '';
      [60, 90, 120, 150, 180, 210].forEach(function (R) {
        var n = Math.round(Math.PI * R / 15);
        for (var k = 0; k <= n; k++) {
          var a = Math.PI * k / n;
          out += '<circle cx="' + (cx - Math.cos(a) * R).toFixed(1) + '" cy="' + (cy - Math.sin(a) * R).toFixed(1) + '" r="3.2" fill="#fff" fill-opacity="' + (r() < 0.2 ? 0.95 : 0.36) + '"/>';
        }
      });
      return out + '<rect x="' + (cx - 26) + '" y="' + (cy - 14) + '" width="52" height="14" rx="3" fill="hsl(' + ((hue + 180) % 360) + ' 80% 72%)"/>';
    },
    skyline: function (hue, r) {
      var out = '<circle cx="' + (90 + r() * 220).toFixed(0) + '" cy="120" r="46" fill="#fff" fill-opacity=".55"/>';
      [['34% 30%', 0.55, 90, 210], ['26% 22%', 0.9, 60, 150]].forEach(function (L, li) {
        var x = -10, col = 'hsl(' + hue + ' ' + L[0].split(' ')[0] + ' ' + L[0].split(' ')[1] + ')';
        while (x < 410) {
          var w = 28 + r() * 38, h = L[2] + r() * L[3] * (li ? 1.2 : 0.8);
          out += '<rect x="' + x.toFixed(0) + '" y="' + (380 - h).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" fill="' + col + '" fill-opacity="' + L[1] + '"/>';
          if (r() < 0.35) out += '<rect x="' + (x + w / 2 - 2).toFixed(0) + '" y="' + (380 - h - 26).toFixed(0) + '" width="4" height="26" fill="' + col + '"/>';
          x += w + 3;
        }
      });
      return out;
    },
    rings: function (hue, r) {
      var out = '';
      [34, 72, 110, 148, 186].forEach(function (R) { out += '<circle cx="200" cy="200" r="' + R + '" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/>'; });
      out += '<path d="M200 200 L200 14 A186 186 0 0 1 361 107 Z" fill="#fff" fill-opacity=".14"/><path d="M200 200 L200 14" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>';
      for (var i = 0; i < 7; i++) out += '<circle cx="' + (60 + r() * 280).toFixed(0) + '" cy="' + (50 + r() * 280).toFixed(0) + '" r="' + (4 + r() * 4).toFixed(1) + '" fill="hsl(' + ((hue + 160) % 360) + ' 90% 72%)"/>';
      return out;
    },
    columns: function (hue) {
      var out = '<polygon points="50,160 200,66 350,160" fill="#fff" fill-opacity=".9"/><rect x="50" y="160" width="300" height="16" fill="#fff" fill-opacity=".75"/>';
      for (var i = 0; i < 6; i++) out += '<rect x="' + (66 + i * 50) + '" y="180" width="26" height="130" rx="3" fill="#fff" fill-opacity=".82"/><rect x="' + (66 + i * 50) + '" y="180" width="8" height="130" fill="hsl(' + hue + ' 40% 30%)" fill-opacity=".2"/>';
      return out + '<rect x="36" y="310" width="328" height="14" fill="#fff" fill-opacity=".7"/><rect x="22" y="324" width="356" height="16" fill="#fff" fill-opacity=".55"/>';
    },
    podiums: function (hue) {
      var out = '';
      [[20, 0], [236, 1]].forEach(function (p) {
        out += '<path d="M' + p[0] + ' 380 L' + (p[0] + 14) + ' 236 L' + (p[0] + 130) + ' 236 L' + (p[0] + 144) + ' 380Z" fill="#fff" fill-opacity="' + (p[1] ? 0.7 : 0.9) + '"/>';
        out += '<circle cx="' + (p[0] + 72) + '" cy="176" r="26" fill="#fff" fill-opacity="' + (p[1] ? 0.7 : 0.9) + '"/>';
      });
      out += '<path d="M120 120 Q200 40 290 120" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>';
      return out + '<circle cx="200" cy="64" r="8" fill="hsl(' + ((hue + 180) % 360) + ' 85% 72%)"/>';
    },
    grid: function (hue, r) {
      var out = '', i, j;
      for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) {
        var x = 40 + j * 112, y = 60 + i * 100, hot = (i * 3 + j) === 4;
        out += '<rect x="' + x + '" y="' + y + '" width="104" height="92" rx="10" fill="#fff" fill-opacity="' + (hot ? 0.28 : 0.13) + '"' + (hot ? ' stroke="hsl(' + ((hue + 170) % 360) + ' 90% 72%)" stroke-width="3"' : '') + '/>';
        out += '<circle cx="' + (x + 52) + '" cy="' + (y + 36) + '" r="14" fill="#fff" fill-opacity=".8"/><path d="M' + (x + 24) + ' ' + (y + 88) + ' Q' + (x + 52) + ' ' + (y + 46) + ' ' + (x + 80) + ' ' + (y + 88) + 'Z" fill="#fff" fill-opacity=".7"/>';
      }
      return out;
    },
    paper: function (hue, r) {
      var out = '';
      [[-9, 0.55], [4, 0.75], [-1, 0.95]].forEach(function (s, i) {
        out += '<g transform="rotate(' + s[0] + ' 200 200)"><rect x="96" y="56" width="208" height="270" rx="10" fill="#fff" fill-opacity="' + s[1] + '"/>';
        if (i === 2) for (var k = 0; k < 8; k++) out += '<rect x="122" y="' + (92 + k * 26) + '" width="' + (k === 0 ? 90 : 150 - (k % 3) * 22) + '" height="8" rx="4" fill="hsl(' + hue + ' 40% 40%)" fill-opacity="' + (k === 0 ? 0.7 : 0.28) + '"/>';
        out += '</g>';
      });
      return out + '<g transform="rotate(38 300 300)"><rect x="288" y="214" width="20" height="130" rx="4" fill="hsl(' + ((hue + 170) % 360) + ' 85% 68%)"/><polygon points="288,344 308,344 298,366" fill="#fff"/></g>';
    },
    person: function (hue) {
      return '<circle cx="200" cy="200" r="168" fill="#fff" fill-opacity=".12"/><circle cx="200" cy="150" r="58" fill="#fff" fill-opacity=".88"/><path d="M70 380 Q76 238 200 238 Q324 238 330 380Z" fill="#fff" fill-opacity=".8"/><rect x="170" y="296" width="60" height="10" rx="5" fill="hsl(' + ((hue + 170) % 360) + ' 85% 66%)"/>';
    }
  };

  function redify(s) { return s.replace(/hsl\((\d+(?:\.\d+)?) (\d+)% (\d+)%/g, function (_, h, sat, l) { var f = (+h % 360) / 360; return 'hsl(' + ((336 + f * 12) % 360).toFixed(0) + ' ' + Math.min(88, +sat + 10) + '% ' + (+l <= 50 ? Math.min(54, 36 + +l * 0.3 + (f * 10 - 5)) : +l).toFixed(0) + '%'; }); }
  Art.svg = function (kind, hue, seedKey, variant, label) {
    var r = rng(hash(seedKey) + (variant || 0) * 97 + 3), id = 'g' + (++gid), h2 = (hue + 40) % 360;
    var body = (SCENES[kind] || SCENES.hemicycle)(hue, r, variant || 0);
    var lab = label ? '<text x="22" y="42" font-family="IBM Plex Mono,monospace" font-size="14" letter-spacing="2.5" fill="#fff" fill-opacity=".9">' + esc(label) + '</text>' : '';
    var sky = kind === 'skyline' ? ['hsl(' + hue + ' 70% 70%)', 'hsl(' + h2 + ' 75% 52%)'] : ['hsl(' + hue + ' 60% 36%)', 'hsl(' + h2 + ' 66% 20%)'];
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 380" preserveAspectRatio="xMidYMid slice"><rect width="400" height="380" fill="' + sky[1] + '"/>' + body + lab + '</svg>';
  };
  Art.uri = function (kind, hue, seedKey, variant, label) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Art.svg(kind, hue, seedKey, variant, label));
  };

  Art.poster = function (city, i) {
    var hue = (i * 47 + 12) % 360, r = rng(i * 13 + 5), id = 'p' + (++gid), out = '', x = -6;
    var bg = ['hsl(' + hue + ' 78% 74%)', 'hsl(' + ((hue + 50) % 360) + ' 80% 58%)'];
    while (x < 310) {
      var w = 22 + r() * 34, h = 60 + r() * 130;
      out += '<rect x="' + x.toFixed(0) + '" y="' + (400 - h).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" fill="hsl(' + ((hue + 200) % 360) + ' 45% ' + (24 + r() * 12).toFixed(0) + '%)" fill-opacity=".92"/>';
      x += w + 2;
    }
    var size = city.length > 8 ? 44 : 58;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="' + bg[1] + '"/><circle cx="' + (80 + r() * 140).toFixed(0) + '" cy="150" r="42" fill="#fff" fill-opacity=".6"/>' + out +
      '<text x="150" y="84" text-anchor="middle" font-family="Bricolage Grotesque,Impact,sans-serif" font-weight="800" font-size="' + size + '" fill="hsl(' + ((hue + 200) % 360) + ' 55% 22%)" letter-spacing="1">' + esc(city.toUpperCase()) + '</text></svg>';
  };

  Art.mark = function () { return ''; };

  Art.tab = function (name) {
    var a = 'a' + (++gid), b = 'b' + gid;
    var defs = '';
    var g = {
      all: '<circle cx="24" cy="23" r="16" fill="#d9d9d9"/><path d="M12 17c5-2 7 3 11 2s5 5 2 8-2 6-6 6c-5-2-9-8-7-16z" fill="#6fcf97" fill-opacity=".9"/><path d="M28 12c4 1 7 4 8 9-3 0-4-2-6-3s-3-3-2-6z" fill="#6fcf97" fill-opacity=".9"/><ellipse cx="24" cy="23" rx="7" ry="16" fill="none" stroke="#fff" stroke-opacity=".5"/><rect x="18" y="39" width="12" height="3" rx="1.5" fill="#6b7280"/><rect x="22.5" y="37" width="3" height="3" fill="#6b7280"/>',
      conf: '<polygon points="6,19 24,6 42,19" fill="#bdbdbd"/><rect x="8" y="19" width="32" height="3" fill="#f4e4c6"/>' + [10, 17, 24, 31].map(function (x) { return '<rect x="' + x + '" y="23" width="5" height="14" rx="1" fill="#fff8ea"/>'; }).join('') + '<rect x="6" y="37" width="36" height="4" rx="1" fill="#d9c7a3"/><rect x="3" y="41" width="42" height="3" rx="1" fill="#bba98a"/><circle cx="24" cy="15" r="2.6" fill="#fff"/>',
      work: '<circle cx="24" cy="19" r="12" fill="#bdbdbd"/><path d="M19 17c0-3 2.4-5 5-5" stroke="#fff" stroke-opacity=".8" stroke-width="2.2" stroke-linecap="round" fill="none"/><rect x="18.5" y="30" width="11" height="4" rx="1.6" fill="#9aa3b0"/><rect x="19.5" y="34" width="9" height="3.4" rx="1.4" fill="#7c8696"/><rect x="21" y="37.4" width="6" height="3" rx="1.5" fill="#5e6877"/>',
      person: '<circle cx="24" cy="15" r="9" fill="#d9d9d9"/><path d="M8 42c0-10 7-16 16-16s16 6 16 16z" fill="#d9d9d9"/><circle cx="21" cy="13" r="3" fill="#fff" fill-opacity=".35"/>',
      team: '<circle cx="13" cy="18" r="6" fill="#d9d9d9" fill-opacity=".8"/><circle cx="35" cy="18" r="6" fill="#d9d9d9" fill-opacity=".8"/><path d="M2 40c0-7 5-11 11-11s11 4 11 11zM24 40c0-7 5-11 11-11s11 4 11 11z" fill="#d9d9d9" fill-opacity=".8"/><circle cx="24" cy="14" r="7.5" fill="#bdbdbd"/><path d="M10 44c0-9 6-14 14-14s14 5 14 14z" fill="#bdbdbd"/>',
      door: '<rect x="10" y="5" width="28" height="38" rx="3" fill="#bdbdbd"/><rect x="14" y="9" width="20" height="30" rx="2" fill="#fff" fill-opacity=".35"/><circle cx="31" cy="25" r="2.2" fill="#8a5a1d"/><rect x="5" y="41" width="38" height="3" rx="1.500" fill="#bba98a"/>',
      mail: '<rect x="5" y="11" width="38" height="27" rx="4" fill="#d9d9d9"/><path d="m7 15 17 13 17-13" stroke="#fff" stroke-opacity=".85" stroke-width="2.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="38" cy="12" r="6" fill="#ff5a7a"/><path d="M38 9v6M35 12h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
      serv: '<g transform="rotate(-32 24 22)"><rect x="9" y="12" width="26" height="12" rx="3" fill="#d9d9d9"/><rect x="12" y="10" width="5" height="16" rx="2" fill="#2a5db8"/><rect x="28" y="10" width="5" height="16" rx="2" fill="#2a5db8"/><rect x="20" y="24" width="4" height="20" rx="2" fill="#c98b4e"/></g><rect x="22" y="38" width="22" height="5" rx="2" fill="#8d6a45"/>'
    }[name];
    return '<svg class="tab-ill" viewBox="0 0 48 48" aria-hidden="true">' + defs + g + '</svg>';
  };

  Art.hostIll = Art.tab;

  var P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    user: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="10" r="3.2"/><path d="M5.8 18.4c1.6-2.3 3.6-3.4 6.2-3.4s4.6 1.1 6.2 3.4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    heart: '<path d="M12 20.5s-8.5-5.2-8.5-11.2A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.4c0 6-8.5 11.2-8.5 11.2z"/>',
    left: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    right: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
    arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.9M12 16.6v.1"/>',
    minus: '<path d="M6 12h12"/>',
    plus: '<path d="M6 12h12M12 6v12"/>',
    nearby: '<path d="M20 4 4 10.6l6.4 2.2L12.6 20z"/>',
    star: '<path d="m12 3.2 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    chevup: '<path d="m6 15 6-6 6 6"/>',
    pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    share: '<path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 5a3.5 3.5 0 0 1 0 7M18 14c2.5.5 3.5 2.5 3.5 6"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>',
    award: '<circle cx="12" cy="9" r="5"/><path d="m9 13-2 8 5-3 5 3-2-8"/>',
    gavel: '<path d="m14 5 5 5M10.5 8.5l5 5M4 20l7-7M12.5 3.5l8 8-3 3-8-8z"/>',
    scale: '<path d="M12 4v16M6 20h12M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.4.3.6.8.6 1.2V16h6v-1c0-.4.2-.9.6-1.2A6 6 0 0 0 12 3z"/>',
    clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
    camera: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V6H3z"/><path d="M14 6v12" stroke-dasharray="2 2.5"/>',
    cup: '<path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2"/>',
    toggle: '<rect x="3" y="7" width="18" height="10" rx="5"/><path d="m9 12 2 2 4-4"/>',
    twitter: '<path d="M4 4l16 16M20 4 4 20"/>',
    insta: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><path d="M16.8 7.2v.1"/>',
    fb: '<path d="M14 21v-8h3l.5-3.5H14V7.5c0-1 .4-1.7 1.8-1.7H17.6V3a22 22 0 0 0-2.6-.2c-2.6 0-4.3 1.6-4.3 4.4v2.3H8V13h2.7v8z"/>',
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
    upload: '<path d="M12 16V5M7 9l5-5 5 5M4 20h16"/>',
    idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.5 1.7-2 3-2s2.5.5 3 2M15 10h3M15 14h3"/>',
    bank: '<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    send: '<path d="M21 3 3 10.5l7 3 3 7z"/><path d="m10 13.5 11-10.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    building: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>',
    userplus: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M18 8v6M15 11h6"/>',
    logout: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    print: '<path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v6H7z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
    warn: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17v.01"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    money: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-2.5-1.5c-1.5 0-2.5.8-2.5 2s1 1.8 2.5 2 2.5.8 2.5 2-1 2-2.5 2A2.5 2.5 0 0 1 9.5 15M12 6v1.5M12 16.5V18"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    retry: '<path d="M20 11a8 8 0 1 0-2 5.5M20 5v6h-6"/>',
    percent: '<path d="M19 5 5 19M7.5 8a1.5 1.5 0 1 0 0-.01M16.5 17a1.5 1.5 0 1 0 0-.01"/>',
    home: '<path d="M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M14 9l2 2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    cardpay: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
    user2: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>'
  };
  Art.qr = function (text, px) {
    var q = qrcode(0, 'M'); q.addData(String(text)); q.make();
    var n = q.getModuleCount(), d = '', x, y;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
    return '<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" width="' + (px || 180) + '" height="' + (px || 180) + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="' + (n + 8) + '" height="' + (n + 8) + '" fill="#fff"/><path d="' + d + '" fill="#111"/></svg>';
  };
  Art.idPlaceholder = function (name) {
    return '<svg viewBox="0 0 320 200" class="id-ph" xmlns="http://www.w3.org/2000/svg" aria-label="ID card photo placeholder"><rect width="320" height="200" rx="14" fill="#e9eef5"/><rect x="18" y="26" width="86" height="104" rx="8" fill="#c9d4e3"/><circle cx="61" cy="62" r="20" fill="#aebbd0"/><path d="M26 126c4-26 70-26 70 0z" fill="#aebbd0"/><rect x="124" y="34" width="150" height="12" rx="6" fill="#c9d4e3"/><rect x="124" y="60" width="110" height="10" rx="5" fill="#d6deea"/><rect x="124" y="82" width="130" height="10" rx="5" fill="#d6deea"/><rect x="124" y="104" width="90" height="10" rx="5" fill="#d6deea"/><rect x="18" y="148" width="284" height="12" rx="6" fill="#c9d4e3"/><rect x="18" y="168" width="200" height="10" rx="5" fill="#d6deea"/><text x="302" y="190" text-anchor="end" font-family="IBM Plex Mono,monospace" font-size="9" fill="#7c8aa0">' + (name || 'photo') + '</text></svg>';
  };

  var RED = ['#ff7fa3', '#f14075', '#a81c4a'], TONES = { slate: ['#8a8a8a', '#3a3a3a', '#1a1a1a'] };
  ['blue','purple','pink','green','amber','red','orange','teal'].forEach(function (x) { TONES[x] = RED; });
  var n3 = 0;
  Art.icon3 = function (name, tone, size) {
    return '<svg class="ic i3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:' + (size ? Math.round(size * .78) : 22) + 'px;height:' + (size ? Math.round(size * .78) : 22) + 'px" aria-hidden="true">' + (P[name] || P.info) + '</svg>';
  };
  Art.icon = function (name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };
  Art.serviceIcon = function (name) {
    return Art.icon({ 'Chairing': 'gavel', 'Judging': 'scale', 'Training': 'bulb', 'Secretariat': 'clip', 'Photography': 'camera', 'Media coverage': 'mic', 'Registration desk': 'ticket', 'Catering': 'cup' }[name] || 'clip');
  };
  Art.google = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.4-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.8 0-5.2-1.9-6-4.5H2.4v2.800A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M6 14.100a6.6 6.600 0 0 1 0-4.200V7.100H2.400a11 11 0 0 0 0 9.800z"/><path fill="#EA4335" d="M12 5.400c1.600 0 3 .6 4.100 1.600l3.100-3.100A11 11 0 0 0 2.400 7.100L6 9.900c.8-2.600 3.200-4.500 6-4.500z"/></svg>';
  Art.apple = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.700c0-2.400 2-3.500 2.100-3.6a4.500 4.500 0 0 0-3.500-1.900c-1.500-.2-2.900.9-3.700.9s-1.900-.9-3.200-.8a4.700 4.700 0 0 0-4 2.400c-1.700 3-.4 7.400 1.200 9.800.8 1.200 1.800 2.500 3 2.400 1.200 0 1.700-.8 3.100-.8s1.800.8 3.100.8 2.100-1.200 2.900-2.400a10 10 0 0 0 1.300-2.700c0 0-2.300-.9-2.300-3.6zM14.100 5.600A4 4 0 0 0 15 2.800a4.100 4.100 0 0 0-2.700 1.400 3.800 3.800 0 0 0-1 2.700 3.400 3.400 0 0 0 2.800-1.300z"/></svg>';
  ['svg', 'poster'].forEach(function (fn) { var o = Art[fn]; if (o) Art[fn] = function () { return redify(o.apply(Art, arguments)); }; });
  Art.uri = function (kind, hue, seedKey, variant, label) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Art.svg(kind, hue, seedKey, variant, label)); };
  var TABI = { all: 'search', conf: 'bank', work: 'bulb', person: 'user', team: 'users', door: 'door', mail: 'mail', serv: 'clip' };
  Art.tab = function (name) { var ic = TABI[name] && P[TABI[name]] ? TABI[name] : 'info'; return Art.icon3(ic, 'red', 48).replace('class="ic i3"', 'class="ic i3 tab-ill"'); };
  Art.hostIll = Art.tab;

  function slug(t) { return String(t || 'mun').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  Art.sampleCover = function (id) {
    var kw = ['conference', 'auditorium', 'debate', 'students', 'meeting', 'speaker', 'university', 'seminar'], h = 0, t = slug(id);
    for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
    h = Math.abs(h); return 'https://loremflickr.com/800/600/' + kw[h % kw.length] + '?lock=' + (h % 9000 + 1);
  };
  Art.sampleLogo = function (name) {
    var w = String(name || 'MUN').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).slice(0, 2).join('+');
    return 'https://ui-avatars.com/api/?name=' + encodeURIComponent(w) + '&background=e11d2e&color=ffffff&bold=true&size=160&rounded=false';
  };
  Art.initialsLogo = function (name) {
    var t = String(name || 'MUN').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase();
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#f14075"/><text x="40" y="53" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-weight="700" font-size="34" fill="#fff">' + t.replace(/[<&]/g, '') + '</text></svg>');
  };
  Art.logoImg = function (m, cls) {
    return '<img class="mun-logo ' + (cls || '') + '" alt="' + String(m.name || '').replace(/"/g, '') + ' logo" loading="lazy" src="' + (m.logo || Art.sampleLogo(m.name)) + '">';
  };
  document.addEventListener('error', function (ev) {
    var i = ev.target; if (!i || i.tagName !== 'IMG' || i.dataset.fb) return; i.dataset.fb = '1';
    if (i.classList.contains('mun-logo')) i.src = Art.initialsLogo((i.alt || '').replace(/ logo$/, ''));
    else if (/^https?:/.test(i.getAttribute('src') || '')) i.src = Art.uri('podiums', 355, i.getAttribute('src'), 0, '');
  }, true);
})();
