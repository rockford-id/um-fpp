/* cetak.js — kerangka bersama halaman cetak (window.Cetak). Bergantung pada Proto, UI. Tidak mengubah Proto.db(). */
(function (root) {
  'use strict';
  var E = root.UI.esc;

  function deptNama(kd) { var x = root.Proto.db().master.departemen.filter(function (z) { return z.kd_departemen === kd; })[0]; return x ? x.nama : (kd || '-'); }
  function unitNama(kd) { var x = root.Proto.db().master.unit.filter(function (z) { return z.kd_unit === kd; })[0]; return x ? x.nama : (kd || ''); }
  function namaAtau(nik) { return nik ? root.UI.nama(nik) : ''; }

  // pasangan label/nilai: [[label, nilai, lebar?]]; nilai sudah aman (di-esc pemanggil)
  function meta(list) {
    return '<dl class="proto-cetak-meta">' + list.map(function (p) {
      return '<div' + (p[2] ? ' class="proto-cetak-lebar"' : '') + '><dt>' + E(p[0]) + '</dt><dd>' + (p[1] === '' || p[1] === null || p[1] === undefined ? '-' : p[1]) + '</dd></div>';
    }).join('') + '</dl>';
  }

  // cols: [{h, f(row,i), r:true}] ; foot: [{span, label, cells:[..]}] ; gaya: 'klasik' | 'tipis'
  function tabel(cols, rows, foot, gaya) {
    var cls = 'proto-cetak-table ' + (gaya === 'tipis' ? 'proto-cetak-tipis' : 'proto-cetak-klasik');
    var head = '<tr>' + cols.map(function (c) { return '<th' + (c.r ? ' class="proto-cetak-r"' : '') + '>' + E(c.h) + '</th>'; }).join('') + '</tr>';
    var body = rows.length ? rows.map(function (r, i) {
      return '<tr>' + cols.map(function (c) { return '<td' + (c.r ? ' class="proto-cetak-r"' : '') + '>' + c.f(r, i) + '</td>'; }).join('') + '</tr>';
    }).join('') : '<tr><td colspan="' + cols.length + '">Tidak ada rincian.</td></tr>';
    var ft = (foot || []).map(function (f) {
      return '<tr><td colspan="' + f.span + '" class="proto-cetak-r">' + E(f.label) + '</td>' + f.cells.map(function (v) { return '<td class="proto-cetak-r">' + v + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<table class="' + cls + '"><thead>' + head + '</thead><tbody>' + body + '</tbody>' + (ft ? '<tfoot>' + ft + '</tfoot>' : '') + '</table>';
  }

  // boxes: [[label, nama]]
  function ttd(boxes) {
    return '<div class="proto-cetak-ttd">' + boxes.map(function (b) {
      return '<div><span class="proto-cetak-ttd-label">' + E(b[0]) + '</span><span class="proto-cetak-ttd-nama">' + E(b[1] || '') + '</span></div>';
    }).join('') + '</div>';
  }

  function qr(no) {
    return '<div class="proto-cetak-qr"><i class="bi bi-qr-code"></i><span>Verifikasi dokumen<br>' + E(no) + '</span></div>';
  }

  // gaya kop: 'kiri' (v2026-01: logo di kiri) | 'tengah' (v2028-01)
  function kop(judul, unitKd, gaya) {
    var logo = '<img class="proto-cetak-logo" src="../assets/portal-ui/summarecon.png" alt="Summarecon">';
    var org = '<div><div class="proto-cetak-org">PT Summarecon Agung Tbk</div><div class="proto-cetak-unit">' + E(unitNama(unitKd)) + '</div></div>';
    if (gaya === 'tengah') return '<div class="proto-cetak-kop proto-cetak-kop-tengah">' + logo + org + '<h1 class="proto-cetak-judul">' + E(judul) + '</h1></div>';
    return '<div class="proto-cetak-kop">' + logo + org + '<h1 class="proto-cetak-judul">' + E(judul) + '</h1></div>';
  }

  function ulang(ctx) { return ctx.ulang ? '<div class="proto-cetak-ulang">CETAK ULANG ke-' + ctx.ke + '</div>' : ''; }
  function foot(ctx) {
    return '<div class="proto-cetak-foot">Dicetak oleh ' + E(root.Proto.user().nama) + ' pada ' + E(root.UI.tgl(root.Proto.today())) + ' · Format v' + E(ctx.versi) + ' · Cetakan ke-' + ctx.ke + '</div>';
  }

  // opt: {tipe, render: {'2026-01': fn(doc, ctx) -> html, ...}}; elemen #bar dan #lembar harus ada.
  function mulai(opt) {
    var bar = document.getElementById('bar'), lembar = document.getElementById('lembar');
    var id = +root.UI.param('id'), doc = id ? root.Proto.dok(opt.tipe, id) : null;
    if (!doc) {
      bar.innerHTML = '';
      lembar.innerHTML = '<div class="ds-empty-state"><div class="ds-empty-icon"><i class="bi bi-printer"></i></div><h3>Dokumen tidak ditemukan</h3></div>';
      return;
    }
    var info = root.Proto.cetak(opt.tipe, id); // satu kali per muat halaman (ini sekaligus pencatat log cetak)
    var log = root.Proto.db().cetakLog.filter(function (c) { return c.dokumen_tipe === opt.tipe && c.dokumen_id === id && c.cetakan_ke === 1; })[0];
    var versi = info.template.versi;
    var ctx = { versi: versi, ke: info.cetakan_ke, ulang: info.ulang };
    bar.innerHTML = '<div class="proto-cetak-bar"><span class="ds-badge ds-badge-info">Format: v' + E(versi) + ' (terkunci sejak cetakan pertama ' + E(root.UI.tgl(log && log.created_at)) + ')</span>' +
      '<button type="button" class="ds-btn ds-btn-primary" data-act="cetak"><i class="bi bi-printer"></i><span>Cetak</span></button>' +
      '<span class="proto-muted proto-grow">Ganti template aktif di Master › Template Cetak untuk mendemokan dokumen baru vs lama</span></div>';
    var fn = opt.render[versi];
    lembar.innerHTML = fn ? '<article class="proto-cetak-sheet" data-versi="' + E(versi) + '">' + fn(doc, ctx) + '</article>'
      : '<div class="ds-alert ds-alert-danger">Template versi ' + E(versi) + ' tidak dikenal oleh halaman ini.</div>';
    bar.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-act="cetak"]')) root.window.print(); });
  }

  root.Cetak = { meta: meta, tabel: tabel, ttd: ttd, qr: qr, kop: kop, ulang: ulang, foot: foot, mulai: mulai, deptNama: deptNama, namaAtau: namaAtau };
})(window);
