(function () {
  'use strict';
  var DS = window.DS, Pdf = (DS.Pdf = {});
  var MAP = { '–': '-', '—': '-', '·': '|', '’': "'", '‘': "'", '“': '"', '”': '"', '•': '*', '…': '...', '×': 'x', '−': '-' };
  function clean(s) { return String(s == null ? '' : s).replace(/[^\x20-\x7E]/g, function (c) { return MAP[c] || '?'; }); }
  function pe(s) { return clean(s).replace(/([\\()])/g, '\\$1'); }
  function col(c) { c = c || [0, 0, 0]; return c.map(function (v) { return (v / 255).toFixed(3); }).join(' '); }
  function f(n) { return (Math.round(n * 100) / 100).toString(); }

  function Doc() { this.pages = []; this.W = 595; this.H = 842; this.addPage(); }
  Doc.prototype.addPage = function () { this.ops = []; this.pages.push(this.ops); return this; };
  Doc.prototype.width = function (s, size, bold) { return clean(s).length * size * (bold ? 0.56 : 0.5); };
  Doc.prototype.text = function (x, y, s, o) {
    o = o || {}; var size = o.size || 11, w = this.width(s, size, o.bold);
    if (o.align === 'center') x -= w / 2; else if (o.align === 'right') x -= w;
    this.ops.push('BT /' + (o.bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + col(o.color) + ' rg ' + f(x) + ' ' + f(this.H - y - size * 0.8) + ' Td (' + pe(s) + ') Tj ET');
    return this;
  };
  Doc.prototype.rect = function (x, y, w, h, fill, stroke) {
    this.ops.push((fill ? col(fill) + ' rg ' : '') + (stroke ? col(stroke) + ' RG 0.8 w ' : '') + f(x) + ' ' + f(this.H - y - h) + ' ' + f(w) + ' ' + f(h) + ' re ' + (fill && stroke ? 'B' : fill ? 'f' : 'S')); return this;
  };
  Doc.prototype.line = function (x1, y1, x2, y2, c) { this.ops.push(col(c || [220, 224, 230]) + ' RG 0.8 w ' + f(x1) + ' ' + f(this.H - y1) + ' m ' + f(x2) + ' ' + f(this.H - y2) + ' l S'); return this; };
  Doc.prototype.para = function (x, y, w, s, o) {
    o = o || {}; var size = o.size || 11, lead = o.lead || size * 1.45, words = clean(s).split(/\s+/), line = '', self = this;
    words.forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (self.width(t, size) > w && line) { self.text(x, y, line, o); y += lead; line = wd; } else line = t; });
    if (line) { this.text(x, y, line, o); y += lead; } return y;
  };
  Doc.prototype.qr = function (text, x, y, size) {
    var q = qrcode(0, 'M'); q.addData(String(text)); q.make(); var n = q.getModuleCount(), cell = size / (n + 2), i, j;
    this.rect(x, y, size, size, [255, 255, 255]);
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (q.isDark(i, j)) this.ops.push('0.07 0.07 0.07 rg ' + f(x + (j + 1) * cell) + ' ' + f(this.H - (y + (i + 1) * cell) - cell) + ' ' + f(cell + 0.15) + ' ' + f(cell + 0.15) + ' re f');
    return this;
  };
  Doc.prototype.build = function () {
    var objs = [], self = this, n = this.pages.length, kids = [], i;
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    for (i = 0; i < n; i++) kids.push((5 + i * 2) + ' 0 R');
    objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    for (i = 0; i < n; i++) {
      var stream = this.pages[i].join('\n');
      objs[5 + i * 2] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + this.W + ' ' + this.H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + i * 2) + ' 0 R >>';
      objs[6 + i * 2] = '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream';
    }
    var out = '%PDF-1.4\n', offs = [], k;
    for (k = 1; k < objs.length; k++) { offs[k] = out.length; out += k + ' 0 obj\n' + objs[k] + '\nendobj\n'; }
    var xr = out.length; out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for (k = 1; k < objs.length; k++) out += ('0000000000' + offs[k]).slice(-10) + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
    var bytes = new Uint8Array(out.length); for (k = 0; k < out.length; k++) bytes[k] = out.charCodeAt(k) & 255;
    return bytes;
  };
  Doc.prototype.save = function (name) {
    var UI = DS.UI;
    try {
      var b = new Blob([this.build()], { type: 'application/pdf' }), a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); UI.toast('PDF downloaded');
    } catch (e) { UI.toast('Downloads are blocked in this preview. Open the page in its own tab.', 'warn'); }
  };
  Pdf.doc = function () { return new Doc(); };

  var INK = [17, 24, 39], MUTE = [107, 114, 128], BRAND = [255, 56, 92];
  function head(d, sub) {
    d.rect(0, 0, 595, 6, BRAND); d.text(48, 40, 'The Delegate Suite', { size: 13, bold: true, color: INK }); if (sub) d.text(547, 42, sub, { size: 10, color: MUTE, align: 'right' }); d.line(48, 66, 547, 66);
  }
  Pdf.receipt = function (r) {
    var d = Pdf.doc(); head(d, 'Receipt ' + (r.receiptNo || '-'));
    d.text(48, 96, r.amount, { size: 30, bold: true, color: INK }); d.text(48, 138, r.status, { size: 12, bold: true, color: r.status === 'Paid' ? [22, 130, 74] : [190, 60, 60] });
    var y = 176; r.rows.forEach(function (row) { d.text(48, y, row[0], { size: 10.5, color: MUTE }); y = d.para(190, y, 357, row[1], { size: 11, color: INK }) + 8; d.line(48, y - 4, 547, y - 4, [235, 237, 240]); });
    d.text(48, y + 18, r.fine || '', { size: 10, color: MUTE }); return d;
  };
  Pdf.pass = function (p) {
    var d = Pdf.doc(); head(d, 'Entry pass');
    d.text(297, 108, p.mun, { size: 22, bold: true, color: INK, align: 'center' }); d.text(297, 140, p.dates + '  |  ' + p.venue, { size: 11, color: MUTE, align: 'center' });
    d.qr(p.code, 157, 176, 280); d.text(297, 470, p.code, { size: 11, color: INK, align: 'center' });
    d.text(297, 512, p.name, { size: 24, bold: true, color: INK, align: 'center' }); d.text(297, 548, p.committee + '  |  ' + p.portfolio, { size: 14, color: INK, align: 'center' });
    d.line(48, 600, 547, 600); d.text(297, 618, 'Show this QR code at the entrance. Each pass can be scanned once. Fees are not refundable.', { size: 10, color: MUTE, align: 'center' }); return d;
  };
  Pdf.report = function (title, sub, headers, rows, widths) {
    var d = Pdf.doc(), total = widths.reduce(function (a, b) { return a + b; }, 0), x0 = 40, W = 515, ws = widths.map(function (w) { return w / total * W; }), y;
    function top() { head(d, sub); d.text(48, 80, title, { size: 15, bold: true, color: INK }); y = 112; heads(); }
    function heads() { d.rect(x0, y - 4, W, 20, [243, 244, 246]); var x = x0; headers.forEach(function (h, i) { d.text(x + 6, y, h, { size: 9, bold: true, color: INK }); x += ws[i]; }); y += 22; }
    top();
    rows.forEach(function (r) {
      if (y > 800) { d.addPage(); top(); }
      var x = x0; r.forEach(function (c, i) { var s = clean(c), max = Math.max(3, Math.floor((ws[i] - 10) / 4.6)); d.text(x + 6, y, s.length > max ? s.slice(0, max - 1) + '.' : s, { size: 9, color: INK }); x += ws[i]; });
      d.line(x0, y + 13, x0 + W, y + 13, [236, 238, 241]); y += 20;
    });
    if (!rows.length) d.text(48, y, 'Nothing to show.', { size: 10, color: MUTE });
    return d;
  };
})();
