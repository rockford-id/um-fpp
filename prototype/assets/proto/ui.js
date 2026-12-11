/* ui.js — helper render bersama (window.UI). Bergantung pada Proto (store.js) dan Portal (portal-ui.js, hanya saat dialog dipanggil). */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ribuan(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  // IDR: Rp 1.500.000 ; lainnya: USD 10,25
  function uang(n, cur) {
    n = Number(n) || 0;
    var neg = n < 0 ? '-' : '', a = Math.abs(n);
    cur = cur || 'IDR';
    if (cur === 'IDR') return neg + 'Rp ' + ribuan(String(Math.round(a)));
    var p = a.toFixed(2).split('.');
    return neg + cur + ' ' + ribuan(p[0]) + ',' + p[1];
  }

  function tgl(iso) {
    if (!iso) return '-';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso);
  }
  function waktu(iso) {
    if (!iso) return '-';
    var m = /T(\d{2}:\d{2})/.exec(String(iso));
    return tgl(iso) + (m ? ' ' + m[1] : '');
  }

  function badge(kode, tipe) {
    var s = root.Proto.statusLabel(kode, tipe);
    return '<span class="ds-badge ds-badge-' + esc(s.badge) + '">' + esc(s.label) + '</span>';
  }

  function nama(nik) {
    if (!nik) return '';
    var k = root.Proto.db().master.karyawan.filter(function (x) { return x.nik === nik; })[0];
    return k ? k.nama : String(nik);
  }

  // ---------- stepper (spec 6.5) ----------
  var RANK = {
    UM: { N: 0, A0: 1, A1: 2, A: 3, K0: 4, K: 5, S: 6 },
    PJ: { N: 0, A0: 1, A1: 2, P0: 3, P: 4, S: 5 },
    FPP: { N: 0, A0: 1, A1: 2, P0: 3, K0: 4, S: 5 }
  };

  function rincian(user, ts) {
    var p = [];
    if (user) p.push(nama(user));
    if (ts) p.push(waktu(ts));
    return p.join(' · ');
  }

  // Kejadian siklus terakhir (setelah AJUKAN terakhir) dari riwayat: sumber utama siapa/kapan.
  function kejadian(tipe, doc) {
    var rows = root.Proto.db().riwayat.filter(function (r) { return r.dokumen_tipe === tipe && r.dokumen_id === doc.id; })
      .sort(function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id; });
    var mulai = -1;
    rows.forEach(function (r, i) { if (r.aksi === 'AJUKAN') mulai = i; });
    var siklus = mulai >= 0 ? rows.slice(mulai) : [];
    function cari(aksi, dari) {
      var h = null;
      siklus.forEach(function (r) { if (r.aksi === aksi && (!dari || r.status_dari === dari)) h = r; });
      return h;
    }
    return { ajukan: cari('AJUKAN'), kabag: cari('APPROVE', 'A0'), verif: cari('APPROVE', 'A1'), ret: cari('RETURN') };
  }
  function infoEv(ev, user, ts) { return ev ? rincian(ev.created_by, ev.created_at) : rincian(user, ts); }

  function langkah(tipe, doc) {
    var ev = kejadian(tipe, doc);
    var r = (RANK[tipe] || RANK.UM)[doc.status];
    if (r === undefined) r = 0;
    var S = function (n) { return (RANK[tipe] || RANK.UM)[n]; };
    var kasbank = function () {
      var p = [];
      if (doc.no_bukti) p.push('Bukti ' + doc.no_bukti + (doc.tgl_bukti ? ' (' + tgl(doc.tgl_bukti) + ')' : ''));
      return p.join(' · ');
    };
    var st = [];
    function add(label, done, info) { st.push({ label: label, done: !!done, info: info || '' }); }

    add('Diajukan', doc.tgl_submit || ev.ajukan || r >= 1, infoEv(ev.ajukan, doc.user_submit, doc.tgl_submit));
    add('Approve Kabag', doc.tgl_approve_kabag || ev.kabag || r >= 2, infoEv(ev.kabag, doc.user_approve_kabag, doc.tgl_approve_kabag));
    if (tipe === 'UM') {
      add('Verifikasi Dokumen', doc.tgl_approve_verifikasi || ev.verif || r >= S('A'), infoEv(ev.verif, doc.user_approve_verifikasi, doc.tgl_approve_verifikasi));
      add('BK Finance', r >= S('K0'), kasbank());
      add('Dana Diserahkan', doc.tgl_penyerahan || r >= S('K'), doc.tgl_penyerahan ? 'Diserahkan ' + tgl(doc.tgl_penyerahan) : '');
      add('Posting GL', doc.tgl_posting_gl, doc.tgl_posting_gl ? 'Posting ' + tgl(doc.tgl_posting_gl) : '');
    } else if (tipe === 'PJ') {
      add('Verifikasi', doc.tgl_approve_verifikasi || ev.verif || r >= S('P0'), infoEv(ev.verif, doc.user_approve_verifikasi, doc.tgl_approve_verifikasi));
      add('Cek Pajak', doc.tgl_pajak_selesai || r >= S('P'), doc.tgl_pajak_selesai ? 'Selesai ' + tgl(doc.tgl_pajak_selesai) : '');
      add('Penyelesaian' + (doc.jenis_penyelesaian ? ' (' + doc.jenis_penyelesaian + ')' : ' (BK/BM/JMU)'), doc.tgl_penyelesaian || doc.status === 'S',
        [doc.tgl_penyelesaian ? rincian(doc.user_penyelesaian, doc.tgl_penyelesaian) : '', kasbank()].filter(Boolean).join(' · '));
      add('Selesai', doc.status === 'S', '');
    } else { // FPP
      add('Verifikasi', doc.tgl_approve_verifikasi || ev.verif || r >= S('P0'), infoEv(ev.verif, doc.user_approve_verifikasi, doc.tgl_approve_verifikasi));
      var lewat = doc.cek_pajak === false;
      add(lewat ? 'Cek Pajak (dilewati)' : 'Cek Pajak', lewat ? r >= S('P0') : (doc.tgl_pajak_selesai || r >= S('K0')),
        doc.tgl_pajak_selesai ? 'Selesai ' + tgl(doc.tgl_pajak_selesai) : '');
      add('BK Finance', r >= S('K0'), kasbank());
      add('Dana Diserahkan', doc.tgl_penyerahan || doc.status === 'S', doc.tgl_penyerahan ? 'Diserahkan ' + tgl(doc.tgl_penyerahan) : '');
      add('Posting GL', doc.tgl_posting_gl, doc.tgl_posting_gl ? 'Posting ' + tgl(doc.tgl_posting_gl) : '');
    }
    // RT: langkah sebelum langkah tempat return = selesai (info tetap); langkah return = aktif; sisanya kosong.
    if (doc.status === 'RT') {
      var dari = ev.ret ? ev.ret.status_dari : null;
      var ri = dari === 'A0' ? 1 : dari === 'A1' ? 2 : (dari === 'P0' || dari === 'P') && tipe !== 'UM' ? 3 : 1;
      st.forEach(function (s, i) { s.done = i < ri; if (i >= ri) s.info = ''; });
      st.ret = ri;
    }
    return st;
  }

  function stepper(tipe, doc) {
    var st = langkah(tipe, doc), rt = doc.status === 'RT', cur = -1;
    if (rt) cur = st.ret; else if (doc.status === 'N') cur = 0;
    else if (doc.status !== 'X') st.forEach(function (s, i) { if (cur < 0 && !s.done) cur = i; });
    var html = st.map(function (s, i) {
      var cls = i === cur && doc.status !== 'S' ? 'current' : (s.done ? 'done' : '');
      var info = s.info;
      if (i === cur && rt) info = 'Dikembalikan' + (doc.catatan_return ? ': ' + doc.catatan_return : '');
      if (i === 0 && doc.status === 'X') info = 'Dibatalkan' + (doc.tgl_batal ? ' ' + tgl(doc.tgl_batal) : '');
      var extra = i === st.length - 1 && doc.tgl_sinkron_terakhir ? 'Sinkron terakhir ' + waktu(doc.tgl_sinkron_terakhir) : '';
      var det = [info, extra].filter(Boolean).join(' · ');
      return '<div class="ds-step ' + cls + '"><span class="ds-step-num">' + (cls === 'done' ? '<i class="bi bi-check-lg"></i>' : (i + 1)) + '</span>' +
        '<span class="proto-step-body">' + esc(s.label) + (det ? '<small class="proto-step-info">' + esc(det) + '</small>' : '') + '</span></div>';
    }).join('');
    return '<div class="ds-stepper">' + html + '</div>';
  }

  // ---------- riwayat ----------
  function riwayat(tipe, id) {
    var rows = root.Proto.db().riwayat.filter(function (r) { return r.dokumen_tipe === tipe && r.dokumen_id === id; })
      .sort(function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id; });
    return tabel([
      { label: 'Waktu', render: function (r) { return esc(waktu(r.created_at)); } },
      { label: 'User', render: function (r) { return esc(nama(r.created_by)); } },
      { label: 'Aksi', render: function (r) { return esc(r.aksi) + (r.status_ke && r.status_ke !== r.status_dari ? ' <span class="proto-muted">(' + esc(r.status_dari || '-') + ' → ' + esc(r.status_ke) + ')</span>' : ''); } },
      { label: 'Catatan', render: function (r) { return esc(r.catatan || '-'); } },
      { label: 'Sumber', render: function (r) { return esc(r.sumber || '-'); } }
    ], rows, { empty: 'Belum ada riwayat.' });
  }

  // ---------- tabel ----------
  // cols: [{label, key | render(row,i), align:'right'|..., html:true (nilai key tidak di-escape)}]
  function tabel(cols, rows, opt) {
    opt = opt || {};
    if (!rows || !rows.length) {
      return '<div class="ds-empty-state"><div class="ds-empty-icon"><i class="bi bi-inbox"></i></div><h3>' + esc(opt.empty || 'Belum ada data') + '</h3></div>';
    }
    var head = cols.map(function (c) { return '<th' + (c.align === 'right' ? ' class="proto-right"' : '') + '>' + esc(c.label) + '</th>'; }).join('');
    var body = rows.map(function (r, i) {
      return '<tr>' + cols.map(function (c) {
        var v = c.render ? c.render(r, i) : (c.html ? r[c.key] : esc(r[c.key]));
        return '<td' + (c.align === 'right' ? ' class="proto-right"' : '') + '>' + (v === null || v === undefined ? '' : v) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<table class="ds-table ds-table-striped"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table>';
  }

  // ---------- dialog ----------
  function mintaAlasan(judul) {
    return new Promise(function (resolve) {
      var selesai = false;
      function akhir(v) { if (!selesai) { selesai = true; resolve(v); } }
      var m = root.Portal.modal({
        title: judul || 'Return dokumen',
        html: '<label class="ds-label" for="proto-alasan">Alasan <span class="ds-required">*</span></label>' +
          '<textarea id="proto-alasan" class="ds-input" rows="4" placeholder="Tulis alasan pengembalian"></textarea>' +
          '<div id="proto-alasan-err" class="proto-err proto-hidden">Alasan wajib diisi.</div>',
        footer: '<button type="button" class="ds-btn ds-btn-secondary" data-ds-modal-action="close">Batal</button>' +
          '<button type="button" class="ds-btn ds-btn-danger" data-proto-return>Return</button>',
        size: 'md',
        onClose: function () { akhir(null); }
      });
      var el = m.element;
      var ok = el.querySelector('[data-proto-return]'), ta = el.querySelector('#proto-alasan'), err = el.querySelector('#proto-alasan-err');
      if (ta) setTimeout(function () { ta.focus(); }, 50);
      ok.addEventListener('click', function () {
        var v = ta.value.trim();
        if (!v) { err.classList.remove('proto-hidden'); ta.focus(); return; }
        akhir(v); m.close();
      });
    });
  }

  // Portal.toast (portal-ui.js) berputar tanpa henti bila wadah sudah berisi >= 3 toast dan toast pertama sedang keluar
  // (loop "while children >= 3" hanya menandai is-leaving). Kelebihan toast dibuang lebih dulu agar loop itu tidak pernah jalan.
  function toastOk(pesan) {
    var c = root.document.querySelector('.ds-toast-container');
    if (c) while (c.children.length >= 2) c.removeChild(c.firstElementChild);
    root.Portal.toast.success(pesan);
  }
  function hasil(r, pesanOk) {
    if (r && r.ok) {
      toastOk(pesanOk || 'Berhasil');
      root.dispatchEvent(new Event('proto:changed'));
      return true;
    }
    root.Portal.notify.error('Tidak dapat diproses', { message: (r && (r.error || (r.errors || []).join('\n'))) || 'Terjadi kesalahan.' });
    return false;
  }

  function param(name) { return new URLSearchParams(root.location.search).get(name); }

  // ---------- kartu approval (dipakai Approval Kabag dan Verifikasi) ----------
  var JENIS_DANA = { CX: 'Capex', UM: 'Umum', EV: 'Event' };
  var JENIS_UM = { NP: 'Non Pembelian', PB: 'Pembelian', BM: 'Budget Menyusul' };
  var DOK = { UM: { tab: 'tabUM', cnt: 'cntUM', koleksi: 'um', detail: '../um/pengajuan-form.html?id=' },
    PJ: { tab: 'tabPJ', cnt: 'cntPJ', koleksi: 'pj', detail: '../um/pj-form.html?id=' },
    FPP: { tab: 'tabFPP', cnt: 'cntFPP', koleksi: 'fpp', detail: '../fpp/permohonan-form.html?id=' } };
  function monoDok(s) { return '<span class="proto-mono">' + esc(s) + '</span>'; }
  function numDok(v, mu) { return '<span class="proto-num proto-mono">' + esc(uang(v, mu)) + '</span>'; }
  function deptNama(kd) { var x = root.Proto.db().master.departemen.filter(function (z) { return z.kd_departemen === kd; })[0]; return x ? x.nama : kd; }
  function umDari(id) { return root.Proto.dok('UM', id); }
  function barisDetail(tipe, doc) {
    var d = root.Proto.db();
    if (tipe === 'UM') {
      if (doc.jenis_um === 'NP' && doc.dtl && doc.dtl.length) {
        return '<div class="ds-section-title"><i class="bi bi-list-check"></i> Rincian budget</div>' + tabel([
          { label: 'Item budget', render: function (l) { return esc(l.nm_item_budget || l.no_budget_plan || '-'); } },
          { label: 'COA', render: function (l) { return esc(l.no_coa || '-'); } },
          { label: 'Jumlah', render: function (l) { return numDok(l.jumlah, doc.kd_mata_uang); } },
          // sisa di luar pemakaian UM ini sendiri (sama dengan form dan cek store)
          { label: 'Sisa budget', render: function (l) { return numDok(root.Proto.sisaBudget(l, { doc_app: 'UM', doc_type: 'UM', doc_no: doc.no_um }), 'IDR'); } }
        ], doc.dtl);
      }
      if (doc.jenis_um === 'PB' && doc.pr && doc.pr.length) {
        return '<div class="ds-section-title"><i class="bi bi-cart"></i> PR/SPK SIPP</div>' + tabel([
          { label: 'No PR/SPK', key: 'no_pr' },
          { label: 'Vendor', key: 'nm_vendor' },
          { label: 'Jumlah', render: function (p) { return numDok(p.jumlah, 'IDR'); } }
        ], doc.pr);
      }
      return doc.jenis_um === 'BM' ? '<div class="proto-muted">Budget menyusul: dipilih saat Pertanggungjawaban.</div>' : '';
    }
    return '<div class="ds-section-title"><i class="bi bi-list-ul"></i> Rincian ' + (tipe === 'PJ' ? 'pemakaian' : 'pembayaran') + '</div>' + tabel([
      { label: 'Item / Jenis biaya', render: function (l) {
        var jb = l.kd_jenis_biaya && d.master.jenisBiaya.filter(function (x) { return x.kd_jenis_biaya === l.kd_jenis_biaya; })[0];
        return esc(l.nm_item_budget || (jb && jb.nama) || l.keterangan || '-');
      } },
      { label: 'COA', render: function (l) { return esc(l.no_coa || '-'); } },
      { label: 'Atas nama', render: function (l) { return esc(l.atas_nama || '-'); } },
      { label: 'DPP', render: function (l) { return numDok(l.dpp, doc.kd_mata_uang); } },
      { label: 'PPN', render: function (l) { return numDok(l.ppn, doc.kd_mata_uang); } },
      { label: 'Meterai', render: function (l) { return numDok(l.meterai, doc.kd_mata_uang); } },
      { label: 'Jumlah', render: function (l) { return numDok(l.jumlah_akhir, doc.kd_mata_uang); } }
    ], doc.dtl);
  }
  function kartuDokumen(tipe, doc, extra) {
    var T = DOK[tipe], um = tipe === 'PJ' ? umDari(doc.um_pengajuan_id) : null;
    var no = tipe === 'FPP' ? doc.no_fpp : doc.no_um;
    var tglDok = tipe === 'UM' ? doc.tgl_pengajuan : tipe === 'PJ' ? doc.tgl_pj : doc.tgl_fpp;
    var jenis = tipe === 'UM' ? (JENIS_DANA[doc.jenis_permintaan_dana] || '-') + ' / ' + (JENIS_UM[doc.jenis_um] || '-')
      : (JENIS_DANA[doc.jenis_permintaan_dana] || '-') + (um ? ' / ' + (JENIS_UM[um.jenis_um] || '-') : '');
    var jumlah = tipe === 'UM' ? doc.jumlah : tipe === 'PJ' ? doc.total_pemakaian : doc.jumlah_akhir;
    var kep = tipe === 'UM' ? doc.keperluan : tipe === 'PJ' ? (um ? um.keperluan : '-') : doc.keterangan;
    var h = '<section class="ds-section" data-kartu="' + tipe + ':' + doc.id + '">' +
      '<div class="proto-card-head"><span class="proto-card-title">' + esc(no) + '</span>' + badge(doc.status, tipe) + '</div>' +
      '<dl class="ds-dl">' +
      '<dt>No</dt><dd>' + esc(no) + '</dd>' +
      '<dt>Tgl</dt><dd>' + esc(tgl(tglDok)) + '</dd>' +
      '<dt>Pemohon</dt><dd>' + esc(nama(doc.nik_pemohon)) + '</dd>' +
      '<dt>Seksi</dt><dd>' + esc(deptNama(doc.kd_departemen)) + '</dd>' +
      '<dt>Jenis dana / jenis UM</dt><dd>' + esc(jenis) + '</dd>' +
      '<dt>Mata Uang / Jumlah</dt><dd>' + esc(doc.kd_mata_uang) + ' · ' + monoDok(uang(jumlah, doc.kd_mata_uang)) +
        (tipe === 'PJ' && um ? ' <span class="proto-muted">(UM ' + esc(uang(um.jumlah, um.kd_mata_uang)) + ', selisih ' + esc(uang(doc.selisih, doc.kd_mata_uang)) + ')</span>' : '') + '</dd>' +
      '<dt>Keperluan</dt><dd>' + esc(kep || '-') + '</dd>' +
      '</dl><div class="proto-detail">' + barisDetail(tipe, doc) + '</div>' +
      '<div class="proto-card-actions"><a href="' + T.detail + doc.id + '">Lihat detail</a><span class="proto-grow"></span>' + (extra || '') +
      '<button type="button" class="ds-btn ds-btn-danger" data-act="return" data-tipe="' + tipe + '" data-id="' + doc.id + '"><i class="bi bi-arrow-return-left"></i><span>Return</span></button>' +
      '<button type="button" class="ds-btn ds-btn-primary" data-act="approve" data-tipe="' + tipe + '" data-id="' + doc.id + '"><i class="bi bi-check2-circle"></i><span>Approve</span></button>' +
      '</div></section>';
    return h;
  }
  // Halaman khusus Admin (master): konten selain judul disembunyikan dan diganti ds-empty-state bila peran bukan Admin.
  // Dievaluasi ulang saat peran berubah (proto:changed). Aksi tetap ditolak store untuk non-Admin.
  function khususAdmin() {
    var c = root.document.getElementById('protoContent');
    if (!c) return;
    var box = root.document.createElement('section');
    box.className = 'ds-section proto-hidden';
    box.setAttribute('data-gerbang-admin', '');
    box.innerHTML = kosong('Halaman ini khusus peran Admin. Ganti peran di header untuk mengelola master.');
    c.appendChild(box);
    function cek() {
      var admin = root.Proto.peran() === 'Admin';
      [].forEach.call(c.children, function (el) { if (el !== box && !el.classList.contains('ds-page-header')) el.classList.toggle('proto-hidden', !admin); });
      box.classList.toggle('proto-hidden', admin);
    }
    root.addEventListener('proto:changed', cek);
    cek();
  }
  function kosong(teks) { return '<div class="ds-empty-state"><div class="ds-empty-icon"><i class="bi bi-inbox"></i></div><h3>' + esc(teks) + '</h3></div>'; }

  function noDok(tipe, id) { var x = root.Proto.dok(tipe, id); return x ? (tipe === 'FPP' ? x.no_fpp : x.no_um) : ''; }
  // Approve dengan konfirmasi. o: {status (status diharapkan), opts, arah (teks tujuan), pesanOk, selesai()}
  function approveDok(tipe, id, o) {
    root.Portal.confirm({ title: 'Approve dokumen?', message: 'Dokumen ' + noDok(tipe, id) + ' akan diteruskan: ' + o.arah + '.' }).then(function (ok) {
      if (!ok) return;
      var opts = Object.assign({ statusDiharapkan: o.status }, o.opts || {});
      hasil(root.Proto.aksi(tipe, id, 'APPROVE', opts), o.pesanOk || ('Dokumen ' + noDok(tipe, id) + ' di-approve.'));
      if (o.selesai) o.selesai();
    });
  }
  function kembalikanDok(tipe, id, o) {
    mintaAlasan('Return ' + noDok(tipe, id)).then(function (alasan) {
      if (!alasan) return;
      hasil(root.Proto.aksi(tipe, id, 'RETURN', { catatan: alasan, statusDiharapkan: o.status }), 'Dokumen ' + noDok(tipe, id) + ' dikembalikan.');
      if (o.selesai) o.selesai();
    });
  }

  // ---------- helper tanggal / saldo (laporan) ----------
  function hari(dari, ke) {
    var a = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dari || '')), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ke || ''));
    if (!a || !b) return 0;
    return Math.round((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000);
  }
  // Badge keterlambatan: hari ini - jatuh tempo, hanya bila positif.
  function telat(jatuhTempo) {
    var n = hari(jatuhTempo, root.Proto.today());
    return n > 0 ? '<span class="ds-badge ds-badge-danger">' + n + ' hari</span>' : '<span class="proto-muted">-</span>';
  }
  function akhirBulan(ym) { // 'YYYY-MM' -> tanggal terakhir bulan itu
    var p = String(ym).split('-'), t = new Date(Date.UTC(+p[0], +p[1], 0));
    return t.toISOString().slice(0, 10);
  }
  // UM yang masih outstanding pada tanggal akhir: sudah diserahkan <= akhir dan belum diselesaikan sampai akhir.
  // Akhir outstanding: PJ BK/BM = tgl_penyerahan bukti PJ; PJ JMU = tgl_penyelesaian.
  function umOutstandingPada(akhir) {
    var d = root.Proto.db();
    return d.um.filter(function (u) {
      if (!u.tgl_penyerahan || u.tgl_penyerahan.slice(0, 10) > akhir || u.status === 'X' || u.status === 'N') return false;
      if (u.status !== 'S') return true;
      var p = d.pj.filter(function (x) { return x.um_pengajuan_id === u.id && x.status === 'S'; })[0];
      var tAkhir = p ? (p.jenis_penyelesaian === 'JMU' ? p.tgl_penyelesaian : p.tgl_penyerahan) : null;
      var sel = tAkhir ? String(tAkhir).slice(0, 10) : null;
      return !sel || sel > akhir;
    });
  }

  // ---------- helper laporan / master bersama ----------
  function kar(nik) { return root.Proto.db().master.karyawan.filter(function (x) { return x.nik === nik; })[0] || {}; }
  function tglOk(v, dari, sampai) { v = v ? String(v).slice(0, 10) : ''; if (dari && (!v || v < dari)) return false; if (sampai && (!v || v > sampai)) return false; return true; }
  function cocokNama(nik, q) { if (!q) return true; q = q.toLowerCase(); return String(nik).toLowerCase().indexOf(q) >= 0 || nama(nik).toLowerCase().indexOf(q) >= 0; }
  function num(v) { return v === '' || v === undefined || v === null ? null : Number(v); }
  // Pembuat opsi <select>: semua = teks pilihan "semua" (kosong = tanpa pilihan itu); hasilnya fungsi yang mengembalikan [{v,l}].
  function awalSemua(semua) { return semua ? [{ v: '', l: semua }] : []; }
  var opsi = {
    unit: function (semua) { return function () { return awalSemua(semua).concat(root.Proto.db().master.unit.map(function (x) { return { v: x.kd_unit, l: x.kd_unit + ' - ' + x.nama }; })); }; },
    lokasi: function (semua) { return function () { return awalSemua(semua).concat(root.Proto.db().master.unit.map(function (x) { return { v: x.kd_lokasi, l: x.kd_lokasi }; })); }; },
    dept: function (semua) { return function () { return awalSemua(semua).concat(root.Proto.db().master.departemen.map(function (x) { return { v: x.kd_departemen, l: x.nama }; })); }; },
    kar: function (semua) { return function () { return awalSemua(semua).concat(root.Proto.db().master.karyawan.map(function (x) { return { v: x.nik, l: x.nik + ' - ' + x.nama }; })); }; }
  };
  function aktifBadge(v) { return v ? '<span class="ds-badge ds-badge-success">Aktif</span>' : '<span class="ds-badge ds-badge-neutral">Nonaktif</span>'; }
  function yaTidak(v) { return v ? '<span class="ds-badge ds-badge-info">Ya</span>' : '<span class="ds-badge ds-badge-neutral">Tidak</span>'; }
  // Saldo UM outstanding per (NIK, mata uang) pada akhir periode 'YYYY-MM'; unit dipisah untuk konsolidasi. Saldo GL = bagian yang sudah diposting.
  function saldoPeriode(periode) {
    var akhir = akhirBulan(periode || root.Proto.today().slice(0, 7)), peta = {}, out = [];
    umOutstandingPada(akhir).forEach(function (x) {
      var k = x.nik_pemohon + '|' + x.kd_mata_uang, r = peta[k];
      if (!r) { r = peta[k] = { nik: x.nik_pemohon, nama: nama(x.nik_pemohon), dept: deptNama(x.kd_departemen), kd_mata_uang: x.kd_mata_uang, saldo: 0, gl: 0, unit: {} }; out.push(r); }
      r.saldo += x.jumlah; r.unit[x.kd_unit] = (r.unit[x.kd_unit] || 0) + x.jumlah;
      if (x.tgl_posting_gl && String(x.tgl_posting_gl).slice(0, 10) <= akhir) r.gl += x.jumlah;
    });
    return out.sort(function (a, b) { return a.nik < b.nik ? -1 : a.nik > b.nik ? 1 : a.kd_mata_uang < b.kd_mata_uang ? -1 : 1; });
  }

  // ---------- laporan: filter + Tampilkan + Ekspor + tabel dengan subtotal per mata uang ----------
  // o: {filters:[{key,label,type:'date'|'text'|'number'|'month'|'select', options:[{v,l}]|fn, ph}],
  //     cols:[{label,key,render(r),align,sum:true,nilai(r)}] | fn(rows,f), rows:(f)=>[...], groupBy:'kd_mata_uang',
  //     sectionBy:{key,urut:[..],label:{..}}, empty:'...'}
  function laporan(el, o) {
    var uid = 'lap' + Math.random().toString(36).slice(2, 7), terapan = {};
    function opts(f) { var v = typeof f.options === 'function' ? f.options() : (f.options || []); return v; }
    var filterHtml = (o.filters || []).map(function (f) {
      var id = uid + '-' + f.key, ctl;
      if (f.type === 'select') {
        ctl = '<select class="ds-input" id="' + id + '">' + opts(f).map(function (x) { return '<option value="' + esc(x.v) + '"' + (f.value !== undefined && String(f.value) === String(x.v) ? ' selected' : '') + '>' + esc(x.l) + '</option>'; }).join('') + '</select>';
      } else {
        ctl = '<input class="ds-input" id="' + id + '" type="' + (f.type || 'text') + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.value !== undefined ? ' value="' + esc(f.value) + '"' : '') + '>';
      }
      return '<div class="proto-lap-field"><label class="ds-label" for="' + id + '">' + esc(f.label) + '</label>' + ctl + '</div>';
    }).join('');
    el.innerHTML = '<div class="ds-toolbar proto-lap-filter">' + filterHtml +
      '<div class="ds-btn-bar proto-lap-aksi"><button type="button" class="ds-btn ds-btn-primary" data-lap="tampil"><i class="bi bi-funnel"></i><span>Tampilkan</span></button>' +
      '<button type="button" class="ds-btn ds-btn-secondary" data-lap="ekspor"><i class="bi bi-file-earmark-excel"></i><span>Ekspor Excel</span></button></div></div>' +
      '<div data-lap="hasil"></div>';
    var hasil = el.querySelector('[data-lap="hasil"]');
    function baca() {
      var f = {};
      (o.filters || []).forEach(function (x) { f[x.key] = el.querySelector('#' + uid + '-' + x.key).value.trim(); });
      return f;
    }
    function nilai(c, r) { return c.nilai ? c.nilai(r) : r[c.key]; }
    function sel(c, r) {
      if (c.render) return c.render(r);
      if (c.sum) return '<span class="proto-mono">' + esc(uang(nilai(c, r), r.kd_mata_uang)) + '</span>';
      return c.html ? r[c.key] : esc(r[c.key] === null || r[c.key] === undefined || r[c.key] === '' ? '-' : r[c.key]);
    }
    function th(c) { return '<th' + (c.align === 'right' || c.sum ? ' class="proto-right"' : '') + '>' + esc(c.label) + '</th>'; }
    function td(c, isi) { return '<td' + (c.align === 'right' || c.sum ? ' class="proto-right"' : '') + '>' + isi + '</td>'; }
    function tabelBagian(cols, rows) {
      if (!rows.length) return kosong(o.empty || 'Tidak ada data untuk filter ini');
      var grup = [{ mu: null, rows: rows }];
      if (o.groupBy) {
        var peta = {}, urut = [];
        rows.forEach(function (r) { var k = r[o.groupBy]; if (!peta[k]) { peta[k] = []; urut.push(k); } peta[k].push(r); });
        urut.sort();
        grup = urut.map(function (k) { return { mu: k, rows: peta[k] }; });
      }
      var body = '';
      grup.forEach(function (g) {
        g.rows.forEach(function (r) { body += '<tr>' + cols.map(function (c) { return td(c, sel(c, r)); }).join('') + '</tr>'; });
        if (g.mu === null) return;
        var lbl = 'Subtotal ' + g.mu + ' (' + g.rows.length + ' baris)', labelDipakai = false;
        body += '<tr class="proto-subtotal">' + cols.map(function (c) {
          if (c.sum) {
            var t = 0; g.rows.forEach(function (r) { t += Number(nilai(c, r)) || 0; });
            return td(c, '<span class="proto-mono">' + esc(uang(Math.round(t * 100) / 100, g.mu)) + '</span>');
          }
          if (!labelDipakai) { labelDipakai = true; return '<td>' + esc(lbl) + '</td>'; }
          return '<td></td>';
        }).join('') + '</tr>';
      });
      return '<div class="proto-scroll"><table class="ds-table ds-table-striped"><thead><tr>' + cols.map(th).join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';
    }
    function tampil() {
      var rows = o.rows(terapan) || [], cols = typeof o.cols === 'function' ? o.cols(rows, terapan) : o.cols, h = '';
      if (o.sectionBy) {
        var S = o.sectionBy;
        S.urut.forEach(function (k) {
          var sub = rows.filter(function (r) { return r[S.key] === k; });
          h += '<div class="ds-section-title proto-lap-bagian">' + esc((S.label && S.label[k]) || k) + ' <span class="ds-section-meta">' + sub.length + ' baris</span></div>' + tabelBagian(cols, sub);
        });
      } else {
        h = '<div class="proto-lap-meta">' + rows.length + ' baris</div>' + tabelBagian(cols, rows);
      }
      hasil.innerHTML = h;
    }
    el.querySelector('[data-lap="tampil"]').addEventListener('click', function () { terapan = baca(); tampil(); });
    el.querySelector('[data-lap="ekspor"]').addEventListener('click', function () { toastOk('Contoh: diekspor sebagai .xlsx'); });
    el.querySelectorAll('input').forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { terapan = baca(); tampil(); } }); });
    root.addEventListener('proto:changed', tampil);
    terapan = baca(); tampil();
    return { tampil: tampil };
  }

  // ---------- master CRUD sederhana (Portal.modal form, Portal.confirm danger) ----------
  // o: {nama (kunci Proto.masterSimpan), judul, cols:[{label,render(r)|key}], fields:[{key,label,type,options,wajib,ph,default}], kunci:[...], rows:()=>[...], hapus:true}
  function masterCrud(el, o) {
    function kunciDari(r) { var k = {}; o.kunci.forEach(function (x) { k[x] = r[x] === undefined ? null : r[x]; }); return k; }
    function render() {
      var rows = o.rows();
      var cols = o.cols.concat([{ label: 'Aksi', render: function (r, i) {
        return '<span class="proto-actions-cell"><button type="button" class="ds-btn ds-btn-secondary" data-crud="ubah" data-i="' + i + '"><i class="bi bi-pencil"></i><span>Ubah</span></button>' +
          (o.hapus === false ? '' : '<button type="button" class="ds-btn ds-btn-danger" data-crud="hapus" data-i="' + i + '"><i class="bi bi-trash"></i><span>Hapus</span></button>') + '</span>';
      } }]);
      el.innerHTML = '<div class="ds-toolbar"><button type="button" class="ds-btn ds-btn-primary" data-crud="tambah"><i class="bi bi-plus-lg"></i><span>Tambah</span></button>' +
        '<span class="proto-lap-meta">' + rows.length + ' baris</span></div><div class="proto-scroll">' + tabel(cols, rows, { empty: o.empty || 'Belum ada data' }) + '</div>';
      el.querySelector('[data-crud="tambah"]').addEventListener('click', function () { form(null); });
      el.querySelectorAll('[data-crud="ubah"]').forEach(function (b) { b.addEventListener('click', function () { form(rows[+b.getAttribute('data-i')]); }); });
      el.querySelectorAll('[data-crud="hapus"]').forEach(function (b) { b.addEventListener('click', function () { hapus(rows[+b.getAttribute('data-i')]); }); });
    }
    function form(r) {
      var uid = 'crud' + Math.random().toString(36).slice(2, 6);
      var html = '<div class="ds-alert ds-alert-danger proto-hidden" data-crud-err></div><div class="ds-form-grid">' + o.fields.map(function (f) {
        var id = uid + '-' + f.key, v = r ? r[f.key] : (f.default !== undefined ? f.default : ''), ctl;
        if (v === null || v === undefined) v = '';
        if (f.type === 'checkbox') ctl = '<label class="proto-radio"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> ' + esc(f.cek || 'Ya') + '</label>';
        else if (f.type === 'select') {
          var op = typeof f.options === 'function' ? f.options() : f.options;
          ctl = '<select class="ds-input" id="' + id + '">' + op.map(function (x) { return '<option value="' + esc(x.v) + '"' + (String(x.v) === String(v) ? ' selected' : '') + '>' + esc(x.l) + '</option>'; }).join('') + '</select>';
        } else ctl = '<input class="ds-input" id="' + id + '" type="' + (f.type || 'text') + '" value="' + esc(v) + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '>';
        return '<label class="ds-label ds-form-label" for="' + id + '">' + esc(f.label) + (f.wajib ? ' <span class="ds-required">*</span>' : '') + '</label><div>' + ctl + '</div>';
      }).join('') + '</div>';
      var m = root.Portal.modal({
        title: (r ? 'Ubah ' : 'Tambah ') + o.judul, html: html, size: 'md',
        footer: '<button type="button" class="ds-btn ds-btn-secondary" data-ds-modal-action="close">Batal</button><button type="button" class="ds-btn ds-btn-primary" data-crud-simpan>Simpan</button>'
      });
      var box = m.element;
      box.querySelector('[data-crud-simpan]').addEventListener('click', function () {
        var v = {};
        o.fields.forEach(function (f) {
          var c = box.querySelector('#' + uid + '-' + f.key);
          v[f.key] = f.type === 'checkbox' ? c.checked : (f.type === 'number' ? (c.value === '' ? '' : Number(c.value)) : c.value.trim());
        });
        var res = root.Proto.masterSimpan(o.nama, v, r ? kunciDari(r) : null);
        if (res.ok) { m.close(); toastOk(o.judul + ' disimpan.'); render(); return; }
        var er = box.querySelector('[data-crud-err]'); er.textContent = res.error; er.classList.remove('proto-hidden');
      });
    }
    function hapus(r) {
      root.Portal.confirm({ title: 'Hapus ' + o.judul + '?', message: 'Data yang dihapus tidak dapat dikembalikan.', variant: 'danger' }).then(function (ok) {
        if (!ok) return;
        var res = root.Proto.masterHapus(o.nama, kunciDari(r));
        if (res.ok) { toastOk(o.judul + ' dihapus.'); render(); } else root.Portal.notify.error('Tidak dapat dihapus', { message: res.error });
      });
    }
    root.addEventListener('proto:changed', render);
    render();
  }

  // Pilihan item budget per jenis permintaan dana. EV: baris alokasi event (bm_budget_allocation) yang boleh dipakai unit pada tanggal dokumen.
  // cur: ref terpilih ('P:..' / 'A:..'); bila tidak ada di daftar (mis. dokumen lama di luar periode) tetap ditampilkan agar dokumen terbaca.
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function labelAlokasi(a) {
    var m = root.Proto.db().master, h = (m.alokasiEvent || []).filter(function (x) { return x.allocation_id === a.allocation_id; })[0] || {};
    return (h.no_allocation || a.budget_allocation_id) + ' · ' + (h.nm_allocation || '') + ' — ' + (a.nm_budget_allocation || a.nm_event) + ' (' + BLN[(a.bln || 1) - 1] + ' ' + a.thn + ')';
  }
  function opsiBudget(jenisDana, unit, tgl, cur) {
    var m = root.Proto.db().master, r = [];
    if (jenisDana === 'CX' || jenisDana === 'UM') {
      var tipe = jenisDana === 'CX' ? 'CX' : 'NC';
      r = m.budget.filter(function (b) { return b.kd_unit === unit && b.tipe === tipe; }).map(function (b) { return ['P:' + b.no_budget_plan, b.no_budget_plan + ' — ' + b.nm_item]; });
    } else if (jenisDana === 'EV') {
      r = root.Proto.alokasiEvent(unit, tgl).map(function (a) {
        var full = m.alokasi.filter(function (x) { return x.budget_allocation_id === a.budget_allocation_id; })[0];
        return ['A:' + a.budget_allocation_id, labelAlokasi(full) + ' · sisa ' + uang(a.sisa, 'IDR')];
      });
    }
    [].concat(cur || []).forEach(function (c) {
      if (!c || r.some(function (o) { return o[0] === c; })) return;
      var id = c.slice(2), x = c.indexOf('A:') === 0 ? m.alokasi.filter(function (a) { return a.budget_allocation_id === id; })[0] : m.budget.filter(function (b) { return b.no_budget_plan === id; })[0];
      if (x) r.unshift([c, x.nm_item ? x.no_budget_plan + ' — ' + x.nm_item : labelAlokasi(x)]);
    });
    return r;
  }

  root.UI = { esc: esc, opsiBudget: opsiBudget, labelAlokasi: labelAlokasi, uang: uang, tgl: tgl, waktu: waktu, nama: nama, badge: badge, stepper: stepper, riwayat: riwayat, tabel: tabel, mintaAlasan: mintaAlasan, hasil: hasil, param: param,
    kartuDokumen: kartuDokumen, kosong: kosong, khususAdmin: khususAdmin, noDok: noDok, approveDok: approveDok, kembalikanDok: kembalikanDok, DOK: DOK, deptNama: deptNama,
    hari: hari, telat: telat, akhirBulan: akhirBulan, umOutstandingPada: umOutstandingPada, laporan: laporan, masterCrud: masterCrud,
    kar: kar, tglOk: tglOk, cocokNama: cocokNama, num: num, opsi: opsi, aktifBadge: aktifBadge, yaTidak: yaTidak, saldoPeriode: saldoPeriode };
})(window);
