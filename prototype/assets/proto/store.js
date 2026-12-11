/* store.js — satu-satunya lapisan logika prototype UM & FPP. Halaman hanya merender dan memanggil Proto.*.
   UMD: window.Proto (browser, file://) / module.exports (Node). Data awal dari data.js (PROTO_SEED).
   Penyimpanan: localStorage (browser) atau memori (Node). Kunci: proto.db, proto.peran, proto.flagBM (dua terakhir dibaca shell.js).
   Objek hasil Proto.db() adalah cache BACA-SAJA; semua perubahan lewat Proto.simpanUM / Proto.aksi. */
(function (root, f) {
  if (typeof module === 'object' && module.exports) module.exports = f(root); else root.Proto = f(root);
})(this, function (root) {
  'use strict';

  var SEED = (typeof require === 'function' && typeof module === 'object') ? require('./data.js') : root.PROTO_SEED;

  var KEY_DB = 'proto.db', KEY_PERAN = 'proto.peran', KEY_FLAG = 'proto.flagBM';
  var PERAN = ['Pengaju', 'Kabag', 'Verifikator', 'Admin'];
  var UNIT_HEADER = 'SPCK'; // unit yang dikendalikan toggle "Unit pakai Budget Monitoring" di header
  var STATUS_HITUNG_LIMIT = ['A0', 'A1', 'A', 'K0', 'K'];

  // ---------- util ----------
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function dparts(s) { var p = String(s).split('-'); return { y: p[0], m: p[1], d: p[2] }; }
  function addDays(s, n) { var p = dparts(s); var t = new Date(Date.UTC(+p.y, +p.m - 1, +p.d + n)); return t.toISOString().slice(0, 10); }
  function geserKerja(s) { var p = dparts(s); var w = new Date(Date.UTC(+p.y, +p.m - 1, +p.d)).getUTCDay(); return w === 6 ? addDays(s, 2) : w === 0 ? addDays(s, 1) : s; }
  function isInt(n) { return Math.abs(n - Math.round(n)) < 1e-9; }
  function is2dec(n) { return Math.abs(n * 100 - Math.round(n * 100)) < 1e-6; }
  function fmt(n, mu) {
    var neg = n < 0; n = Math.abs(n);
    var s = (isInt(n) ? String(Math.round(n)) : n.toFixed(2)).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + (mu === 'IDR' ? 'Rp ' : mu + ' ') + s.join(',');
  }
  function memStorage() {
    var m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; }
    };
  }

  // ---------- penyimpanan ----------
  var _storage = null, _raw = null, _db = null;

  function init(storage) {
    _storage = storage || (typeof localStorage !== 'undefined' ? localStorage : memStorage());
    _raw = null; _db = null;
    load();
    return api;
  }
  function seedBaru() { var d = clone(SEED.db); d.meta.versi = SEED.versi; return d; }
  function load() {
    if (!_storage) init();
    var raw = _storage.getItem(KEY_DB);
    if (raw !== null && raw !== _raw) {
      var parsed = JSON.parse(raw);
      if (!parsed.meta || parsed.meta.versi !== SEED.versi) raw = null; else { _db = parsed; _raw = raw; }
    }
    if (raw === null) { _db = seedBaru(); save(); }
    return _db;
  }
  function save() {
    _raw = JSON.stringify(_db);
    _storage.setItem(KEY_DB, _raw);
    if (root && typeof root.dispatchEvent === 'function' && typeof Event === 'function') root.dispatchEvent(new Event('proto:changed'));
  }
  function reset() {
    if (!_storage) init();
    _storage.removeItem(KEY_DB); _storage.removeItem(KEY_PERAN); _storage.removeItem(KEY_FLAG);
    _raw = null; _db = null; load();
  }
  function db() { return load(); }

  // ---------- peran, flag, tanggal ----------
  function peran() { if (!_storage) init(); var p = _storage.getItem(KEY_PERAN); return PERAN.indexOf(p) >= 0 ? p : 'Pengaju'; }
  function setPeran(p) { if (PERAN.indexOf(p) < 0) throw new Error('Peran tidak dikenal: ' + p); if (!_storage) init(); _storage.setItem(KEY_PERAN, p); }
  function userByPeran(p) { var nik = SEED.peranUser[p]; return load().master.karyawan.filter(function (k) { return k.nik === nik; })[0]; }
  function user() { return userByPeran(peran()); }
  function flagBM() { if (!_storage) init(); var v = _storage.getItem(KEY_FLAG); return v === null ? true : v === 'true'; }
  function setFlagBM(b) { if (!_storage) init(); _storage.setItem(KEY_FLAG, String(!!b)); }
  function today() { return load().meta.today || SEED.today; }
  function setToday(s) { load().meta.today = s; save(); }
  function nowTs() { return today() + 'T' + new Date().toISOString().slice(11, 19); }
  // flag budget monitoring unit; unit header mengikuti toggle header.
  function unitFlag(kd_unit) {
    if (kd_unit === UNIT_HEADER) return flagBM();
    var u = load().master.unit.filter(function (x) { return x.kd_unit === kd_unit; })[0];
    return !!u && u.fg_budget_monitoring === 'Y';
  }

  // ---------- label status ----------
  var LABEL = {
    N: ['Draft', 'neutral'], A0: ['Menunggu Kabag', 'warning'], A1: ['Menunggu Verifikasi', 'warning'], A: ['Terverifikasi', 'info'],
    K0: ['BK Dibuat', 'info'], K: ['Dana Diserahkan', 'brand'], P0: ['Menunggu Pajak', 'warning'], P: ['Pajak Selesai', 'info'],
    S: ['Selesai', 'success'], RT: ['Dikembalikan', 'danger'], X: ['Batal', 'neutral']
  };
  // Label bergantung tipe (wajib UM/PJ/FPP): K UM = Outstanding; K0 UM = BK Dibuat, K0 PJ/FPP = Menunggu Kasbank.
  function statusLabel(kode, tipe) {
    if (tipe !== 'UM' && tipe !== 'PJ' && tipe !== 'FPP') throw new Error('statusLabel: tipe dokumen wajib (UM/PJ/FPP), diterima ' + tipe);
    var l = LABEL[kode];
    if (!l) return { label: String(kode), badge: 'neutral' };
    var label = l[0];
    if (kode === 'K' && tipe === 'UM') label = 'Outstanding';
    if (kode === 'K0' && tipe !== 'UM') label = 'Menunggu Kasbank';
    return { label: label, badge: l[1] };
  }

  // ---------- penomoran ----------
  function nextNo(jenis, o) {
    var d = load(); o = o || {};
    var tgl = o.tgl || today(), p = dparts(tgl), periode = p.y + p.m;
    var dept = jenis === 'UM' ? o.kd_departemen : '-';
    if (jenis === 'UM' && !o.kd_departemen) throw new Error('kd_departemen wajib untuk nomor UM');
    var row = d.penomoran.filter(function (r) { return r.jenis_dokumen === jenis && r.kd_unit === o.kd_unit && r.kd_departemen === dept && r.periode === periode; })[0];
    if (!row) { row = { jenis_dokumen: jenis, kd_unit: o.kd_unit, kd_departemen: dept, periode: periode, nomor_terakhir: 0, updated_at: nowTs() }; d.penomoran.push(row); }
    row.nomor_terakhir += 1; row.updated_at = nowTs();
    save();
    var n = pad(row.nomor_terakhir, 4);
    if (jenis === 'UM') return 'UM/' + o.kd_unit + '/' + o.kd_departemen + '/' + periode + '/' + n;
    if (jenis === 'FPP') return 'FPP/' + o.kd_unit + '/' + p.y + '/' + p.m + '/' + n;
    if (jenis === 'JMU') return 'JMU/' + n + '/' + p.m;
    throw new Error('Jenis penomoran tidak dikenal: ' + jenis);
  }
  function nextId(d, nama) { d.meta.seq[nama] = (d.meta.seq[nama] || 0) + 1; return d.meta.seq[nama]; }

  // ---------- budget ----------
  function refKey(r) { return r.budget_allocation_id ? 'A:' + r.budget_allocation_id : 'P:' + r.no_budget_plan; }
  function sisaDari(d, ref, kecuali) {
    var plan = 0, usage;
    if (ref.budget_allocation_id) {
      var a = d.master.alokasi.filter(function (x) { return x.budget_allocation_id === ref.budget_allocation_id; })[0];
      plan = a ? a.plan : 0;
      usage = d.usage.filter(function (u) { return u.budget_allocation_id === ref.budget_allocation_id; });
    } else {
      var b = d.master.budget.filter(function (x) { return x.no_budget_plan === ref.no_budget_plan; })[0];
      plan = b ? b.plan : 0;
      usage = d.usage.filter(function (u) { return !u.budget_allocation_id && u.no_budget_plan === ref.no_budget_plan; });
    }
    var kec = kecuali ? [].concat(kecuali) : [];
    usage = usage.filter(function (u) { return !kec.some(function (k) { return u.doc_app === k.doc_app && u.doc_type === k.doc_type && u.doc_no === k.doc_no; }); });
    return plan - usage.reduce(function (s, u) { return s + u.harga_total; }, 0);
  }
  // kecuali: {doc_app, doc_type, doc_no} atau daftarnya — pemakaian dokumen itu sendiri tidak ikut mengurangi sisa.
  function sisaBudget(ref, kecuali) { return sisaDari(load(), ref || {}, kecuali); }

  // Budget event (Budget Monitoring): bm_allocation (tipe E, milik kd_mst_unit) → bm_budget_allocation (master.alokasi, baris yang dipilih dokumen)
  // → bm_allocation_unit (kd_unit_hrms = unit lain yang boleh memakai, boleh beda mst unit).
  // Syarat dipakai: tipe E, status A (approved), tanggal dokumen dalam periode_start..periode_end, dan unit dokumen terdaftar di bm_allocation_unit
  // (bila alokasi belum punya unit pengguna, hanya unit di bawah mst unit pemilik yang boleh memakai).
  function cekAlokasi(d, alo, unit, tgl) {
    var h = (d.master.alokasiEvent || []).filter(function (x) { return x.allocation_id === alo.allocation_id; })[0];
    if (!h || h.tipe !== 'E') return 'bukan alokasi event.';
    if (h.status !== 'A') return 'alokasi event ' + h.no_allocation + ' belum di-approve di Budget Monitoring.';
    if (tgl && (tgl < h.periode_start || tgl > h.periode_end)) return 'tanggal dokumen di luar periode alokasi event ' + h.no_allocation + ' (' + h.periode_start + ' s/d ' + h.periode_end + ').';
    var pengguna = (d.master.alokasiUnit || []).filter(function (x) { return x.allocation_id === h.allocation_id; });
    var mst = (d.master.unit.filter(function (x) { return x.kd_unit === unit; })[0] || {}).kd_mst_unit;
    var boleh = pengguna.length ? pengguna.some(function (x) { return x.kd_unit_hrms === unit; }) : mst === h.kd_mst_unit;
    if (!boleh) return 'unit ' + unit + ' tidak terdaftar sebagai pengguna alokasi event ' + h.no_allocation + '.';
    return null;
  }
  // Daftar baris alokasi event yang boleh dipilih dokumen (untuk dropdown form).
  function alokasiEvent(unit, tgl) {
    var d = load();
    return d.master.alokasi.filter(function (a) { return !cekAlokasi(d, a, unit, tgl); }).map(function (a) {
      var h = d.master.alokasiEvent.filter(function (x) { return x.allocation_id === a.allocation_id; })[0];
      return { budget_allocation_id: a.budget_allocation_id, no_allocation: h.no_allocation, nm_allocation: h.nm_allocation, nm_budget_allocation: a.nm_budget_allocation,
        event_start: h.event_start, event_end: h.event_end, thn: a.thn, bln: a.bln, plan: a.plan, no_coa: a.no_coa, sisa: sisaDari(d, a) };
    });
  }

  // ---------- limit outstanding ----------
  function limitFor(d, unit, dept, mu) {
    var L = d.master.limit;
    return L.filter(function (l) { return l.kd_unit === unit && l.kd_departemen === dept && l.kd_mata_uang === mu; })[0] ||
      L.filter(function (l) { return l.kd_unit === unit && !l.kd_departemen && l.kd_mata_uang === mu; })[0] || null;
  }
  function hitungOutstanding(d, nik, mu, kecualiId) {
    var t = today(), r = { jatuh_tempo: { qty: 0, jumlah: 0 }, belum: { qty: 0, jumlah: 0 } };
    d.um.forEach(function (u) {
      if (u.nik_pemohon !== nik || u.kd_mata_uang !== mu || u.id === kecualiId || STATUS_HITUNG_LIMIT.indexOf(u.status) < 0) return;
      var b = u.tgl_jatuh_tempo < t ? r.jatuh_tempo : r.belum;
      b.qty += 1; b.jumlah += u.jumlah;
    });
    return r;
  }
  function limitInfo(nik, kd_mata_uang) {
    var d = load(), mu = kd_mata_uang || 'IDR';
    var k = d.master.karyawan.filter(function (x) { return x.nik === nik; })[0] || {};
    var lim = limitFor(d, k.kd_unit, k.kd_departemen, mu);
    var h = hitungOutstanding(d, nik, mu);
    var qty = h.jatuh_tempo.qty + h.belum.qty, jml = h.jatuh_tempo.jumlah + h.belum.jumlah;
    return {
      kd_mata_uang: mu,
      maks_qty: lim ? lim.maks_qty : null, maks_jumlah: lim ? lim.maks_jumlah : null,
      jatuh_tempo: h.jatuh_tempo, belum: h.belum,
      saldo: { qty: lim ? lim.maks_qty - qty : null, jumlah: lim ? lim.maks_jumlah - jml : null }
    };
  }
  function cekLimitUM(d, doc) {
    var lim = limitFor(d, doc.kd_unit, doc.kd_departemen, doc.kd_mata_uang);
    if (!lim) return null;
    var h = hitungOutstanding(d, doc.nik_pemohon, doc.kd_mata_uang, doc.id);
    var qty = h.jatuh_tempo.qty + h.belum.qty, jml = h.jatuh_tempo.jumlah + h.belum.jumlah;
    if (qty + 1 > lim.maks_qty)
      return 'Melebihi limit outstanding ' + doc.kd_mata_uang + ': sudah ' + qty + ' UM outstanding dari maksimal ' + lim.maks_qty + ' UM.';
    if (jml + doc.jumlah > lim.maks_jumlah)
      return 'Melebihi limit outstanding ' + doc.kd_mata_uang + ': ' + fmt(jml + doc.jumlah, doc.kd_mata_uang) + ' dari maksimal ' + fmt(lim.maks_jumlah, doc.kd_mata_uang) + '.';
    return null;
  }
  // Budget plan dalam IDR: nominal dokumen dikonversi dengan kurs referensi master, dibulatkan ke rupiah utuh.
  function keIDR(d, n, mu) { return Math.round(n * (d.master.kurs[mu] || 1)); }
  function cekBudgetUM(d, doc) {
    if (doc.fg_budget_monitoring !== 'Y' || doc.jenis_um !== 'NP') return null;
    var per = {}, urut = [];
    doc.dtl.forEach(function (l) { var k = refKey(l); if (!per[k]) { per[k] = { ref: l, total: 0, nama: l.nm_item_budget }; urut.push(k); } per[k].total += keIDR(d, l.jumlah, doc.kd_mata_uang); });
    for (var i = 0; i < urut.length; i++) {
      var p = per[urut[i]];
      var sisa = sisaDari(d, p.ref, { doc_app: 'UM', doc_type: 'UM', doc_no: doc.no_um });
      if (p.total > sisa + 1e-9) return 'Melebihi sisa budget item "' + (p.nama || '-') + '": diminta ' + fmt(p.total, 'IDR') + (doc.kd_mata_uang !== 'IDR' ? ' (dikonversi dari ' + doc.kd_mata_uang + ' dengan kurs ' + d.master.kurs[doc.kd_mata_uang] + ')' : '') + ', sisa ' + fmt(sisa, 'IDR') + '.';
    }
    return null;
  }

  // ---------- konteks tulis (dipakai efek transisi; Task 3 memakai ulang) ----------
  function makeCtx(d, u) {
    var c = {
      d: d, user: u, today: today(), now: nowTs(),
      riwayat: function (tipe, doc, aksi, dari, ke, catatan, sumber) {
        d.riwayat.push({ id: nextId(d, 'riwayat'), dokumen_tipe: tipe, dokumen_id: doc.id, aksi: aksi, status_dari: dari, status_ke: ke,
          catatan: catatan || null, sumber: sumber || (tipe === 'FPP' ? 'FPP' : 'UM'), created_at: c.now, created_by: sumber && sumber !== 'UM' && sumber !== 'FPP' ? sumber : u.nik });
      },
      outbox: function (tipe, doc, tujuan, kejadian, payload) {
        var n = d.outbox.filter(function (o) { return o.dokumen_tipe === tipe && o.dokumen_id === doc.id && o.kejadian === kejadian; }).length + 1;
        // voucher Auto Journal: voucher_key = id dokumen + jenis kejadian + siklus (n sama dengan idempotency key)
        if (payload && payload.voucher_app) payload.voucher_key = doc.id + ':' + kejadian + ':' + n;
        var row = { id: nextId(d, 'outbox'), dokumen_tipe: tipe, dokumen_id: doc.id, tujuan: tujuan, kejadian: kejadian,
          idempotency_key: tipe + ':' + doc.id + ':' + kejadian + ':' + n, payload: payload, status: 'N', percobaan: 0,
          error_terakhir: null, hasil_ref: null, created_at: c.now, terkirim_at: null };
        d.outbox.push(row); return row;
      },
      hapusUsage: function (app, tipe, no) {
        var n0 = d.usage.length;
        d.usage = d.usage.filter(function (x) { return !(x.doc_app === app && x.doc_type === tipe && x.doc_no === no); });
        return n0 - d.usage.length;
      },
      tambahUsage: function (app, tipe, no, ref, jumlah) {
        d.usage.push({ row_id: nextId(d, 'usage'), no_budget_plan: ref.no_budget_plan || null, budget_allocation_id: ref.budget_allocation_id || null,
          doc_app: app, doc_type: tipe, doc_no: no, harga_total: jumlah });
      }
    };
    return c;
  }

  // ---------- validasi & simpan UM ----------
  var JENIS_DANA = ['CX', 'UM', 'EV'], JENIS_UM = ['NP', 'PB', 'BM'], JENIS_FPP = ['B', 'BM'];

  function cekNominal(n, mu, label, errors) {
    if (typeof n !== 'number' || isNaN(n)) { errors.push(label + ' harus berupa angka.'); return false; }
    if (mu === 'IDR' ? !isInt(n) : !is2dec(n)) { errors.push(label + (mu === 'IDR' ? ' dalam IDR harus bilangan bulat.' : ' maksimal 2 desimal.')); return false; }
    return true;
  }

  function validasiUM(d, m, fg, pembuat) {
    var e = [], mu = m.kd_mata_uang;
    if (!m.tgl_pengajuan) e.push('Tanggal pengajuan wajib diisi.');
    if (!m.kd_departemen) e.push('Departemen wajib diisi.');
    if (JENIS_DANA.indexOf(m.jenis_permintaan_dana) < 0) e.push('Jenis permintaan dana wajib dipilih.');
    if (JENIS_UM.indexOf(m.jenis_um) < 0) e.push('Jenis UM wajib dipilih.');
    else if (m.jenis_um === 'BM' && fg !== 'Y') e.push('Jenis UM Budget Menyusul tidak tersedia untuk unit tanpa Budget Monitoring.');
    if (!m.keperluan || !String(m.keperluan).trim()) e.push('Keperluan wajib diisi.');
    if (!d.master.kurs[mu]) e.push('Mata uang ' + mu + ' tidak dikenal.');
    if (typeof m.jumlah !== 'number' || !(m.jumlah > 0)) e.push('Jumlah harus lebih dari 0.'); else cekNominal(m.jumlah, mu, 'Jumlah', e);
    if (m.tgl_jatuh_tempo && m.tgl_jatuh_tempo < today()) e.push('Tanggal jatuh tempo tidak boleh sebelum hari ini.');
    // approver
    if (!m.nik_approver) e.push('Approver wajib dipilih.');
    else {
      var hak = d.master.hakApprove.some(function (h) { return h.aktif && h.kd_unit === m.kd_unit && h.kd_departemen === m.kd_departemen && h.nik_approver === m.nik_approver; });
      if (!hak) e.push('Approver tidak memiliki hak approve untuk unit/departemen ini.');
      if (m.nik_approver === pembuat || m.nik_approver === m.nik_pemohon) e.push('Approver tidak boleh sama dengan pembuat/pemohon.');
    }
    // pemohon: karyawan dengan unit & departemen yang sama
    var k = d.master.karyawan.filter(function (x) { return x.nik === m.nik_pemohon; })[0];
    if (!k) e.push('Pemohon (diminta oleh) tidak ditemukan.');
    else if (k.kd_unit !== m.kd_unit || k.kd_departemen !== m.kd_departemen) e.push('Pemohon harus berada di unit dan departemen yang sama.');
    // jenis UM
    if (m.jenis_um === 'PB') {
      if (!m.pr || !m.pr.length) e.push('PR/SPK dari SIPP wajib dipilih untuk UM Pembelian.');
      else m.pr.forEach(function (p) { if (!d.master.pr.some(function (x) { return x.no_pr === p.no_pr; })) e.push('PR/SPK ' + p.no_pr + ' tidak ditemukan di SIPP.'); });
    }
    if (m.jenis_um === 'NP' && fg === 'Y') {
      if (!m.dtl || !m.dtl.length) e.push('Rincian budget wajib diisi untuk UM Non Pembelian.');
      else {
        var total = 0;
        m.dtl.forEach(function (l, i) {
          var no = 'Baris budget ' + (i + 1);
          cekItemBudget(d, l, m.jenis_permintaan_dana, m, no, e);
          if (typeof l.jumlah !== 'number' || !(l.jumlah > 0)) e.push(no + ': jumlah harus lebih dari 0.');
          else { cekNominal(l.jumlah, mu, no + ': jumlah', e); total += l.jumlah; }
        });
        if (typeof m.jumlah === 'number' && Math.abs(total - m.jumlah) > 0.005) e.push('Total rincian budget (' + fmt(total, mu) + ') harus sama dengan jumlah UM (' + fmt(m.jumlah, mu) + ').');
      }
    }
    return e;
  }

  function simpanUM(draft) {
    var d = load(), u = user();
    function gagal(errs) { errs = [].concat(errs); return { ok: false, id: draft && draft.id || null, no_um: null, errors: errs, error: errs.join(' ') }; }
    draft = clone(draft || {});
    if (peran() !== 'Pengaju') return gagal('Hanya Pengaju yang dapat menyimpan pengajuan UM.');
    var ada = null;
    if (draft.id) {
      ada = d.um.filter(function (x) { return x.id === draft.id; })[0];
      if (!ada) return gagal('Dokumen UM tidak ditemukan.');
      if (ada.status !== 'N' && ada.status !== 'RT') return gagal('Dokumen berstatus ' + statusLabel(ada.status, 'UM').label + ' (' + ada.status + ') tidak dapat diubah.');
      if (ada.nik_pembuat !== u.nik && ada.nik_pemohon !== u.nik) return gagal('Dokumen ini bukan milik Anda.');
    }
    var unit = ada ? ada.kd_unit : (draft.kd_unit || u.kd_unit);
    var fg = ada ? ada.fg_budget_monitoring : (unitFlag(unit) ? 'Y' : 'N');
    function pilih(k, def) { return draft[k] !== undefined ? draft[k] : (ada && ada[k] !== undefined ? ada[k] : def); }
    var m = {
      kd_unit: unit, kd_departemen: pilih('kd_departemen', u.kd_departemen), nik_pemohon: ada ? ada.nik_pemohon : u.nik /* = user login; berubah hanya lewat Ubah Kepemilikan */,
      nik_approver: pilih('nik_approver', ''), jenis_permintaan_dana: pilih('jenis_permintaan_dana', ''), jenis_um: pilih('jenis_um', ''),
      tgl_pengajuan: ada ? ada.tgl_pengajuan : today() /* selalu tanggal hari ini saat dibuat */, tgl_dibutuhkan: pilih('tgl_dibutuhkan', null), kd_mata_uang: pilih('kd_mata_uang', 'IDR'),
      jumlah: pilih('jumlah', 0), keperluan: pilih('keperluan', ''), no_reff: pilih('no_reff', null)
    };
    m.jumlah = typeof m.jumlah === 'string' && m.jumlah !== '' ? Number(m.jumlah) : m.jumlah;
    m.tgl_jatuh_tempo = ada ? ada.tgl_jatuh_tempo : null; // diisi otomatis saat Finance menyerahkan dana (SIM_SERAH); ubah lewat Perpanjangan
    var dtl = pilih('dtl', []) || [], pr = pilih('pr', []) || [];
    m.dtl = (m.jenis_um === 'NP' && fg === 'Y') ? dtl.map(function (l, i) {
      var b = l.no_budget_plan && d.master.budget.filter(function (x) { return x.no_budget_plan === l.no_budget_plan; })[0];
      var a = l.budget_allocation_id && d.master.alokasi.filter(function (x) { return x.budget_allocation_id === l.budget_allocation_id; })[0];
      var src = a || b || {};
      return { urutan: i + 1, no_budget_plan: l.no_budget_plan || (a ? a.no_budget_plan : null), budget_allocation_id: l.budget_allocation_id || null,
        nm_item_budget: src.nm_item || src.nm_event || l.nm_item_budget || null, no_coa: src.no_coa || l.no_coa || null,
        jumlah: typeof l.jumlah === 'string' ? Number(l.jumlah) : l.jumlah, keterangan: l.keterangan || null };
    }) : [];
    m.pr = m.jenis_um === 'PB' ? pr.filter(function (p) { return p && p.no_pr; }).map(function (p) {
      var s = d.master.pr.filter(function (x) { return x.no_pr === p.no_pr; })[0] || {};
      var lama = ada && (ada.pr || []).filter(function (x) { return x.no_pr === p.no_pr; })[0];
      return { id: lama && lama.id ? lama.id : null, sumber: s.sumber || p.sumber || 'SIPP', no_pr: p.no_pr, tgl_pr: s.tgl_pr || p.tgl_pr || null, nm_vendor: s.nm_vendor || p.nm_vendor || null,
        jumlah: s.jumlah !== undefined ? s.jumlah : p.jumlah || 0, data_pr: s.baris ? clone(s.baris) : (p.data_pr || null) };
    }) : [];

    var errs = validasiUM(d, m, fg, ada ? ada.nik_pembuat : u.nik);
    if (errs.length) return gagal(errs);

    var doc = ada, now = nowTs(), ctx = makeCtx(d, u);
    if (!doc) {
      doc = { id: nextId(d, 'um'), no_um: nextNo('UM', { kd_unit: unit, kd_departemen: m.kd_departemen, tgl: m.tgl_pengajuan }), kd_unit: unit,
        kd_lokasi: (d.master.unit.filter(function (x) { return x.kd_unit === unit; })[0] || {}).kd_lokasi || '', nik_pembuat: u.nik,
        fg_budget_monitoring: fg, kurs: null, status: 'N', catatan_return: null, template_cetak_id: null, created_at: now, created_by: u.nik };
      ['user_submit', 'tgl_submit', 'user_approve_kabag', 'tgl_approve_kabag', 'user_approve_verifikasi', 'tgl_approve_verifikasi', 'user_return', 'tgl_return',
        'user_batal', 'tgl_batal', 'cb_transaksi_id', 'no_bukti', 'tgl_bukti', 'tgl_penyerahan', 'tgl_posting_gl', 'tgl_sinkron_terakhir'].forEach(function (k) { doc[k] = null; });
      d.um.push(doc);
    }
    m.pr.forEach(function (p) { if (!p.id) p.id = nextId(d, 'umpr'); }); // um_pengajuan_pr.id: dirujuk baris PJ (um_pengajuan_pr_id)
    for (var k in m) doc[k] = m[k];
    doc.updated_at = now; doc.updated_by = u.nik;
    ctx.riwayat('UM', doc, 'SIMPAN', ada ? doc.status : null, doc.status);
    save();
    return { ok: true, id: doc.id, no_um: doc.no_um, errors: [] };
  }

  // ---------- PJ / FPP: util & validasi ----------
  var COA_UMK = '1105.002';
  function rapi(n) { return Math.round(n * 100) / 100; }
  function num(v) { return typeof v === 'string' && v !== '' ? Number(v) : v; }
  function umDari(d, id) { return d.um.filter(function (x) { return x.id === id; })[0] || null; }
  function coaNama(d, no, pph) {
    var m = d.master, h;
    h = m.budget.filter(function (x) { return x.no_coa === no; })[0] || m.alokasi.filter(function (x) { return x.no_coa === no; })[0];
    if (h) return h.nm_item || h.nm_event;
    h = m.jenisBiaya.filter(function (x) { return x.no_coa === no; })[0]; if (h) return h.nama;
    if (no === COA_UMK) return 'Uang Muka Karyawan';
    if (no === '2102.003') return 'Utang PPh Pasal 23';
    return pph ? 'Utang PPh' : no;
  }
  // doc: { kd_unit, kd_departemen, tgl_pengajuan | tgl_pj | tgl_fpp } — dipakai untuk aturan alokasi event.
  function cekItemBudget(d, l, jenisDana, doc, no, e) {
    var plan = l.no_budget_plan && d.master.budget.filter(function (b) { return b.no_budget_plan === l.no_budget_plan; })[0];
    var alo = l.budget_allocation_id && d.master.alokasi.filter(function (b) { return b.budget_allocation_id === l.budget_allocation_id; })[0];
    var unit = doc.kd_unit, ae;
    if (!plan && !alo) e.push(no + ': item budget wajib dipilih.');
    else if (jenisDana === 'EV' && !alo) e.push(no + ': jenis Event harus memakai budget event (alokasi event Budget Monitoring).');
    else if (jenisDana !== 'EV' && alo) e.push(no + ': budget event hanya untuk jenis permintaan dana Event.');
    else if (jenisDana === 'CX' && !(plan && plan.tipe === 'CX')) e.push(no + ': jenis Capex harus memakai item budget Capex.');
    else if (jenisDana === 'UM' && !(plan && plan.tipe === 'NC')) e.push(no + ': jenis Umum harus memakai item budget Non Capex.');
    else if (alo && (ae = cekAlokasi(d, alo, unit, doc.tgl_pengajuan || doc.tgl_pj || doc.tgl_fpp))) e.push(no + ': ' + ae);
    else if (!alo && plan.kd_unit !== unit) e.push(no + ': item budget bukan milik unit ini.');
  }
  // Normalisasi baris PJ/FPP. Bila unit tanpa budget monitoring, referensi budget dibuang dan COA dari jenis biaya.
  // PJ dari UM Pembelian: COA diambil dari baris PR (data_pr) milik PR yang dirujuk um_pengajuan_pr_id.
  function normBaris(d, l, fg, i, tipe, um) {
    var prRow = tipe === 'PJ' && um && um.jenis_um === 'PB' ? (um.pr || []).filter(function (p) { return p.id && p.id === l.um_pengajuan_pr_id; })[0] : null;
    var a = fg === 'Y' && l.budget_allocation_id && d.master.alokasi.filter(function (x) { return x.budget_allocation_id === l.budget_allocation_id; })[0];
    var bp = fg === 'Y' ? (l.no_budget_plan || (a ? a.no_budget_plan : null)) : null;
    var b = bp && d.master.budget.filter(function (x) { return x.no_budget_plan === bp; })[0];
    var src = a || b || null;
    var jb = l.kd_jenis_biaya && d.master.jenisBiaya.filter(function (x) { return x.kd_jenis_biaya === l.kd_jenis_biaya; })[0];
    var coa = fg === 'Y' ? ((src && src.no_coa) || (jb && jb.no_coa) || l.no_coa || null) : ((jb && jb.no_coa) || l.no_coa || null);
    if (prRow) {
      var coaPR = (prRow.data_pr || []).map(function (b) { return b.no_coa; }).filter(Boolean);
      coa = coaPR.indexOf(l.no_coa) >= 0 ? l.no_coa : (coaPR[0] || coa);
    }
    var dpp = num(l.dpp === undefined ? 0 : l.dpp), ppn = num(l.ppn === undefined ? 0 : l.ppn), met = num(l.meterai === undefined ? 0 : l.meterai);
    var ok = typeof dpp === 'number' && typeof ppn === 'number' && typeof met === 'number';
    var r = { urutan: i + 1, no_budget_plan: bp || null, budget_allocation_id: fg === 'Y' ? (l.budget_allocation_id || null) : null,
      nm_item_budget: src ? (src.nm_item || src.nm_event) : (fg === 'Y' ? l.nm_item_budget || null : null), kd_jenis_biaya: l.kd_jenis_biaya || null,
      no_coa: coa, kd_proyek: l.kd_proyek || null, atas_nama: l.atas_nama || null,
      dpp: dpp, ppn: ppn, meterai: met, jumlah_akhir: ok ? rapi(dpp + ppn + met) : NaN,
      pph: 0, keterangan: l.keterangan || null };
    if (tipe === 'PJ') { r.um_pengajuan_pr_id = l.um_pengajuan_pr_id || null; r.no_kwitansi = l.no_kwitansi || null; r.tgl_kwitansi = l.tgl_kwitansi || null; r.coa_pph = null; }
    else { r.nik_natura = l.nik_natura || null; r.no_faktur = l.no_faktur || null; r.tgl_faktur = l.tgl_faktur || null; }
    return r;
  }
  function cekBarisNominal(l, mu, no, e) {
    ['dpp', 'ppn', 'meterai'].forEach(function (k) {
      if (typeof l[k] !== 'number' || isNaN(l[k]) || l[k] < 0) e.push(no + ': ' + k.toUpperCase() + ' harus berupa angka tidak negatif.');
      else cekNominal(l[k], mu, no + ': ' + k.toUpperCase(), e);
    });
    if (typeof l.jumlah_akhir === 'number' && !isNaN(l.jumlah_akhir) && !(l.jumlah_akhir > 0)) e.push(no + ': jumlah (DPP + PPN + meterai) harus lebih dari 0.');
  }
  // boleh = baris dengan COA bawaan (PR) tidak wajib memilih jenis biaya.
  function cekCoaBaris(d, l, fg, no, e, boleh) {
    if (l.kd_jenis_biaya && !d.master.jenisBiaya.some(function (x) { return x.kd_jenis_biaya === l.kd_jenis_biaya; })) { e.push(no + ': jenis biaya tidak ditemukan.'); return; }
    if (fg !== 'Y' && !boleh && !l.kd_jenis_biaya) e.push(no + ': jenis biaya wajib dipilih.');
    else if (!l.no_coa) e.push(no + ': COA tidak ditemukan; pilih item budget atau jenis biaya yang memiliki COA.');
  }
  // wajib_proyek ada di master user-departemen (um_user_departemen untuk PJ, fpp_user_departemen untuk FPP), per nik + unit + departemen.
  function wajibProyek(d, koleksi, nik, unit, dept) {
    return (d.master[koleksi] || []).some(function (x) { return x.nik === nik && x.kd_unit === unit && x.kd_departemen === dept && x.wajib_proyek; });
  }
  function namaDept(d, kd) { var x = d.master.departemen.filter(function (z) { return z.kd_departemen === kd; })[0]; return x ? x.nama : kd; }
  function cekApproverDok(d, m, pembuat, e) {
    if (!m.nik_approver) { e.push('Approver wajib dipilih.'); return; }
    var hak = d.master.hakApprove.some(function (h) { return h.aktif && h.kd_unit === m.kd_unit && h.kd_departemen === m.kd_departemen && h.nik_approver === m.nik_approver; });
    if (!hak) e.push('Approver tidak memiliki hak approve untuk unit/departemen ini.');
    if (m.nik_approver === pembuat || m.nik_approver === m.nik_pemohon) e.push('Approver tidak boleh sama dengan pembuat/pemohon.');
  }

  // ---------- PJ ----------
  function hitungPJ(pj) {
    var d = load();
    if (typeof pj === 'number') pj = dok('PJ', pj);
    var um = pj.um_pengajuan_id ? umDari(d, pj.um_pengajuan_id) : null;
    var jUM = um ? um.jumlah : (pj.jumlah_um || 0);
    var t = { dpp: 0, ppn: 0, met: 0, pph: 0 };
    (pj.dtl || []).forEach(function (l) { t.dpp += num(l.dpp) || 0; t.ppn += num(l.ppn) || 0; t.met += num(l.meterai) || 0; t.pph += num(l.pph) || 0; });
    var pakai = rapi(t.dpp + t.ppn + t.met), sel = rapi(jUM - pakai);
    return { total_dpp: rapi(t.dpp), total_ppn: rapi(t.ppn), total_meterai: rapi(t.met), total_pemakaian: pakai, total_pph: rapi(t.pph),
      selisih: sel, penyelesaian: sel < 0 ? 'BK' : sel > 0 ? 'BM' : 'JMU' };
  }
  function terapkanTotalPJ(pj) {
    var h = hitungPJ(pj);
    ['total_dpp', 'total_ppn', 'total_meterai', 'total_pemakaian', 'total_pph', 'selisih'].forEach(function (k) { pj[k] = h[k]; });
    return h;
  }
  function validasiPJ(d, pj, um) {
    var e = [], fg = pj.fg_budget_monitoring, mu = pj.kd_mata_uang;
    if (!um) return ['UM tidak ditemukan.'];
    if (um.status !== 'K') e.push('PJ hanya dapat diproses untuk UM berstatus Outstanding (K); UM ' + um.no_um + ' berstatus ' + statusLabel(um.status, 'UM').label + ' (' + um.status + ').');
    if (!pj.tgl_pj) e.push('Tanggal PJ wajib diisi.');
    cekApproverDok(d, pj, pj.nik_pembuat, e);
    if (!pj.dtl || !pj.dtl.length) { e.push('Rincian pemakaian wajib diisi.'); return e; }
    var wp = wajibProyek(d, 'umUserDepartemen', pj.nik_pembuat, pj.kd_unit, pj.kd_departemen);
    pj.dtl.forEach(function (l, i) {
      var no = 'Baris ' + (i + 1);
      cekBarisNominal(l, mu, no, e);
      if (fg === 'Y' && um.jenis_um !== 'PB') cekItemBudget(d, l, pj.jenis_permintaan_dana, pj, no, e);
      if (um.jenis_um === 'PB' && !(um.pr || []).some(function (p) { return p.id && p.id === l.um_pengajuan_pr_id; })) e.push(no + ': baris UM Pembelian harus berasal dari PR/SPK UM ini.');
      cekCoaBaris(d, l, fg, no, e, um.jenis_um === 'PB');
      if (wp && !l.kd_proyek) e.push(no + ': proyek wajib diisi untuk departemen ' + namaDept(d, pj.kd_departemen) + '.');
    });
    return e;
  }
  // PJ ber-budget (NP/BM): tiap item budget dicek terhadap sisa di luar pemakaian UM ini (usage UM) dan PJ ini (usage PJUM),
  // karena saat PJ selesai usage UM diganti PJUM. Dipanggil saat AJUKAN dan saat Approve Verifikator.
  function cekBudgetPJ(d, pj, um) {
    if (!pjBerBudget(pj, um)) return null;
    var per = {}, urut = [];
    pj.dtl.forEach(function (l) { var k = refKey(l); if (!per[k]) { per[k] = { ref: l, total: 0, nama: l.nm_item_budget }; urut.push(k); } per[k].total += keIDR(d, l.jumlah_akhir, pj.kd_mata_uang); });
    for (var i = 0; i < urut.length; i++) {
      var p = per[urut[i]], sisa = sisaDari(d, p.ref, [{ doc_app: 'UM', doc_type: 'UM', doc_no: pj.no_um }, { doc_app: 'UM', doc_type: 'PJUM', doc_no: pj.no_um }]);
      if (p.total > sisa + 1e-9) return 'Melebihi sisa budget item "' + (p.nama || '-') + '": pemakaian ' + fmt(p.total, 'IDR') + ', sisa ' + fmt(sisa, 'IDR') + '.';
    }
    return null;
  }
  function pjBerBudget(pj, um) { return pj.fg_budget_monitoring === 'Y' && um && (um.jenis_um === 'NP' || um.jenis_um === 'BM'); }
  function tulisPJUM(ctx, pj) {
    ctx.hapusUsage('UM', 'PJUM', pj.no_um);
    var idr = pj.dtl.map(function (l) { return keIDR(ctx.d, l.jumlah_akhir, pj.kd_mata_uang); });
    pj.dtl.forEach(function (l, i) { ctx.tambahUsage('UM', 'PJUM', pj.no_um, l, idr[i]); });
    ctx.outbox('PJ', pj, 'BM', 'BUDGET_PJUM', { aksi: 'TULIS', doc_app: 'UM', doc_type: 'PJUM', doc_no: pj.no_um,
      baris: pj.dtl.map(function (l, i) { return { no_budget_plan: l.no_budget_plan, budget_allocation_id: l.budget_allocation_id, harga_total: idr[i] }; }) });
  }
  function defaultBarisPJ(um) {
    var r = [];
    if (um.jenis_um === 'PB') (um.pr || []).forEach(function (p) {
      (p.data_pr || []).forEach(function (b) { r.push({ um_pengajuan_pr_id: p.id || null, no_budget_plan: b.no_budget_plan, no_coa: b.no_coa, keterangan: b.barang, atas_nama: p.nm_vendor, dpp: b.jumlah, ppn: 0, meterai: 0 }); });
    });
    else if (um.jenis_um === 'NP') (um.dtl || []).forEach(function (l) {
      r.push({ no_budget_plan: l.no_budget_plan, budget_allocation_id: l.budget_allocation_id, no_coa: l.no_coa, keterangan: l.keterangan, dpp: l.jumlah, ppn: 0, meterai: 0 });
    });
    return r;
  }
  function simpanPJ(draft) {
    var d = load(), u = user();
    function gagal(errs) { errs = [].concat(errs); return { ok: false, id: draft && draft.id || null, errors: errs, error: errs.join(' ') }; }
    draft = clone(draft || {});
    if (peran() !== 'Pengaju') return gagal('Hanya Pengaju yang dapat menyimpan PJ.');
    var ada = null;
    if (draft.id) {
      ada = d.pj.filter(function (x) { return x.id === draft.id; })[0];
      if (!ada) return gagal('Dokumen PJ tidak ditemukan.');
      if (ada.status !== 'N' && ada.status !== 'RT') return gagal('PJ berstatus ' + statusLabel(ada.status, 'PJ').label + ' (' + ada.status + ') tidak dapat diubah.');
    }
    var um = umDari(d, ada ? ada.um_pengajuan_id : draft.um_pengajuan_id);
    if (!um) return gagal('UM untuk PJ tidak ditemukan.');
    if (um.status !== 'K') return gagal('PJ hanya dapat dibuat untuk UM berstatus Outstanding (K); UM ' + um.no_um + ' berstatus ' + statusLabel(um.status, 'UM').label + ' (' + um.status + ').');
    if (um.nik_pemohon !== u.nik && um.nik_pembuat !== u.nik) return gagal('UM ' + um.no_um + ' bukan milik Anda.');
    if (!ada && d.pj.some(function (x) { return x.um_pengajuan_id === um.id && x.status !== 'X'; })) return gagal('UM ' + um.no_um + ' sudah memiliki PJ aktif; maksimal satu PJ per UM.');
    var fg = ada ? ada.fg_budget_monitoring : um.fg_budget_monitoring;
    function pilih(k, def) { return draft[k] !== undefined ? draft[k] : (ada && ada[k] !== undefined ? ada[k] : def); }
    var src = draft.dtl && draft.dtl.length ? draft.dtl : (ada && !draft.dtl ? ada.dtl : defaultBarisPJ(um));
    var m = { um_pengajuan_id: um.id, no_um: um.no_um, kd_unit: um.kd_unit, kd_lokasi: um.kd_lokasi, kd_departemen: um.kd_departemen,
      nik_pemohon: um.nik_pemohon, nik_approver: pilih('nik_approver', um.nik_approver), jenis_permintaan_dana: pilih('jenis_permintaan_dana', um.jenis_permintaan_dana),
      kd_mata_uang: um.kd_mata_uang, fg_budget_monitoring: fg, tgl_pj: pilih('tgl_pj', today()), nik_pembuat: ada ? ada.nik_pembuat : u.nik };
    m.dtl = src.map(function (l, i) { return normBaris(d, l, fg, i, 'PJ', um); });
    var errs = validasiPJ(d, m, um);
    if (errs.length) return gagal(errs);
    var doc = ada, now = nowTs(), ctx = makeCtx(d, u);
    if (!doc) {
      doc = { id: nextId(d, 'pj'), jenis_penyelesaian: null, status: 'N', catatan_return: null, template_cetak_id: null, created_at: now, created_by: u.nik };
      ['user_submit', 'tgl_submit', 'user_approve_kabag', 'tgl_approve_kabag', 'user_approve_verifikasi', 'tgl_approve_verifikasi', 'tgl_pajak_selesai', 'user_penyelesaian',
        'tgl_penyelesaian', 'user_return', 'tgl_return', 'user_batal', 'tgl_batal', 'cb_transaksi_id', 'no_bukti', 'tgl_bukti', 'tgl_penyerahan', 'tgl_posting_gl', 'um_jmu_id',
        'tgl_sinkron_terakhir'].forEach(function (k) { doc[k] = null; });
      d.pj.push(doc);
    }
    m.dtl.forEach(function (l) { l.id = nextId(d, 'pjdtl'); });
    for (var k in m) doc[k] = m[k];
    terapkanTotalPJ(doc);
    doc.updated_at = now; doc.updated_by = u.nik;
    ctx.riwayat('PJ', doc, 'SIMPAN', ada ? doc.status : null, doc.status);
    save();
    return { ok: true, id: doc.id, errors: [] };
  }

  // ---------- JMU ----------
  function jurnalJMU(pj) {
    var d = load();
    if (typeof pj === 'number') pj = dok('PJ', pj);
    var um = umDari(d, pj.um_pengajuan_id), r = [];
    r.push({ no_coa: d.master.konfig.coa_umk || COA_UMK, nama_perkiraan: coaNama(d, COA_UMK), debet: 0, kredit: um ? um.jumlah : 0 });
    pj.dtl.forEach(function (l) { r.push({ no_coa: l.no_coa, nama_perkiraan: coaNama(d, l.no_coa), debet: rapi(l.dpp + l.ppn + l.meterai), kredit: 0 }); });
    pj.dtl.forEach(function (l) {
      if (!(l.pph > 0)) return;
      r.push({ no_coa: l.coa_pph, nama_perkiraan: coaNama(d, l.coa_pph, true), debet: 0, kredit: l.pph });
      r.push({ no_coa: l.no_coa, nama_perkiraan: coaNama(d, l.no_coa), debet: l.pph, kredit: 0 });
    });
    return r;
  }
  function buatJMU(ctx, pj, um) {
    var d = ctx.d, baris = jurnalJMU(pj);
    var jmu = { id: nextId(d, 'jmu'), no_jmu: nextNo('JMU', { kd_unit: pj.kd_unit, tgl: ctx.today }), kd_unit: pj.kd_unit, periode: ctx.today.slice(0, 4) + ctx.today.slice(5, 7),
      tgl_jmu: ctx.today, kd_mata_uang: pj.kd_mata_uang, kurs: um.kurs || d.master.kurs[pj.kd_mata_uang] || 1,
      keterangan: 'Penyelesaian ' + um.no_um + ' (selisih 0)', pj_id: pj.id, um_pengajuan_id: um.id, template_cetak_id: null,
      no_bukti_gl: null, tgl_posting_gl: null, created_at: ctx.now, created_by: ctx.user.nik,
      dtl: baris.map(function (b, i) { return { urutan: i + 1, no_coa: b.no_coa, nama_perkiraan: b.nama_perkiraan, debet: b.debet, kredit: b.kredit, keterangan: null }; }) };
    d.jmu.push(jmu);
    ctx.riwayat('JMU', jmu, 'SIMPAN', null, null, null);
    ctx.outbox('PJ', pj, 'AJ', 'PJ_JMU', { voucher_app: 'UM', voucher_tipe: 'JMU', voucher_no: um.no_um, fg_destination: 'GL', fg_pph: 'N', fg_bank: 'N',
      no_jmu: jmu.no_jmu, kd_unit: jmu.kd_unit, kd_mata_uang: jmu.kd_mata_uang, kurs: jmu.kurs, baris: baris });
    return jmu;
  }
  // PJ selesai: UM ikut S; usage UM diganti PJUM (tidak dobel).
  function selesaikanUM(ctx, pj, catatan) {
    var um = umDari(ctx.d, pj.um_pengajuan_id);
    if (!um) return;
    var dari = um.status;
    um.status = 'S'; um.updated_at = ctx.now; um.updated_by = ctx.user.nik;
    ctx.riwayat('UM', um, 'PENYELESAIAN', dari, 'S', catatan);
    if (pjBerBudget(pj, um)) { ctx.hapusUsage('UM', 'UM', um.no_um); tulisPJUM(ctx, pj); }
  }

  // ---------- FPP ----------
  function validasiFPP(d, m, fg, pembuat) {
    var e = [], mu = m.kd_mata_uang;
    if (!m.tgl_fpp) e.push('Tanggal FPP wajib diisi.');
    if (!m.kd_departemen) e.push('Departemen wajib diisi.');
    if (JENIS_DANA.indexOf(m.jenis_permintaan_dana) < 0) e.push('Jenis permintaan dana wajib dipilih.');
    if (JENIS_FPP.indexOf(m.jenis_fpp) < 0) e.push('Jenis FPP wajib dipilih.');
    else if (m.jenis_fpp === 'BM' && fg !== 'Y') e.push('Jenis FPP Budget Menyusul tidak tersedia untuk unit tanpa Budget Monitoring.');
    if (!m.keterangan || !String(m.keterangan).trim()) e.push('Keterangan wajib diisi.');
    if (!d.master.kurs[mu]) e.push('Mata uang ' + mu + ' tidak dikenal.');
    cekApproverDok(d, m, pembuat, e);
    var k = d.master.karyawan.filter(function (x) { return x.nik === m.nik_pemohon; })[0];
    if (!k) e.push('Pemohon tidak ditemukan.');
    else if (k.kd_unit !== m.kd_unit || k.kd_departemen !== m.kd_departemen) e.push('Pemohon harus berada di unit dan departemen yang sama.');
    if (!m.dtl || !m.dtl.length) { e.push('Rincian pembayaran wajib diisi.'); return e; }
    var wp = wajibProyek(d, 'fppUserDepartemen', pembuat, m.kd_unit, m.kd_departemen);
    m.dtl.forEach(function (l, i) {
      var no = 'Baris ' + (i + 1);
      cekBarisNominal(l, mu, no, e);
      if (fg === 'Y' && m.jenis_fpp !== 'BM') cekItemBudget(d, l, m.jenis_permintaan_dana, m, no, e);
      cekCoaBaris(d, l, m.jenis_fpp === 'BM' ? 'N' : fg, no, e, false); // Budget Menyusul: COA dari jenis biaya
      if (wp && !l.kd_proyek) e.push(no + ': proyek wajib diisi untuk departemen ' + namaDept(d, m.kd_departemen) + '.');
      if (m.natura && !l.nik_natura) e.push(no + ': karyawan penerima natura wajib dipilih.');
    });
    if (!(m.jumlah_akhir > 0)) e.push('Jumlah akhir harus lebih dari 0.');
    return e;
  }
  // FPP memakai budget bila unit ber-Budget Monitoring; jenis Budget Menyusul baru memakai budget setelah item budget dilengkapi.
  function fppBerBudget(doc) { return doc.fg_budget_monitoring === 'Y' && (doc.jenis_fpp !== 'BM' || !!doc.tgl_budget_lengkap); }
  function cekBudgetFPP(d, doc) {
    if (!fppBerBudget(doc)) return null;
    var per = {}, urut = [];
    doc.dtl.forEach(function (l) { var k = refKey(l); if (!per[k]) { per[k] = { ref: l, total: 0, nama: l.nm_item_budget }; urut.push(k); } per[k].total += keIDR(d, l.jumlah_akhir, doc.kd_mata_uang); });
    for (var i = 0; i < urut.length; i++) {
      var p = per[urut[i]], sisa = sisaDari(d, p.ref, { doc_app: 'FPP', doc_type: 'FPP', doc_no: doc.no_fpp });
      if (p.total > sisa + 1e-9) return 'Melebihi sisa budget item "' + (p.nama || '-') + '": diminta ' + fmt(p.total, 'IDR') + ', sisa ' + fmt(sisa, 'IDR') + '.';
    }
    return null;
  }
  function usageFPP(ctx, doc) {
    ctx.hapusUsage('FPP', 'FPP', doc.no_fpp);
    if (!fppBerBudget(doc)) return;
    var idr = doc.dtl.map(function (l) { return keIDR(ctx.d, l.jumlah_akhir, doc.kd_mata_uang); });
    doc.dtl.forEach(function (l, i) { ctx.tambahUsage('FPP', 'FPP', doc.no_fpp, l, idr[i]); });
    ctx.outbox('FPP', doc, 'BM', 'BUDGET_FPP', { aksi: 'TULIS', doc_app: 'FPP', doc_type: 'FPP', doc_no: doc.no_fpp,
      baris: doc.dtl.map(function (l, i) { return { no_budget_plan: l.no_budget_plan, budget_allocation_id: l.budget_allocation_id, harga_total: idr[i] }; }) });
  }
  function simpanFPP(draft) {
    var d = load(), u = user();
    function gagal(errs) { errs = [].concat(errs); return { ok: false, id: draft && draft.id || null, no_fpp: null, errors: errs, error: errs.join(' ') }; }
    draft = clone(draft || {});
    if (peran() !== 'Pengaju') return gagal('Hanya Pengaju yang dapat menyimpan FPP.');
    var ada = null;
    if (draft.id) {
      ada = d.fpp.filter(function (x) { return x.id === draft.id; })[0];
      if (!ada) return gagal('Dokumen FPP tidak ditemukan.');
      if (ada.status !== 'N' && ada.status !== 'RT') return gagal('FPP berstatus ' + statusLabel(ada.status, 'FPP').label + ' (' + ada.status + ') tidak dapat diubah.');
      if (ada.nik_pembuat !== u.nik && ada.nik_pemohon !== u.nik) return gagal('Dokumen ini bukan milik Anda.');
    }
    var unit = ada ? ada.kd_unit : (draft.kd_unit || u.kd_unit);
    var fg = ada ? ada.fg_budget_monitoring : (unitFlag(unit) ? 'Y' : 'N');
    function pilih(k, def) { return draft[k] !== undefined ? draft[k] : (ada && ada[k] !== undefined ? ada[k] : def); }
    var m = { kd_unit: unit, kd_departemen: pilih('kd_departemen', u.kd_departemen),
      nik_pemohon: ada ? ada.nik_pemohon : u.nik /* = user login; berubah hanya lewat Ubah Kepemilikan */, nik_approver: pilih('nik_approver', ''),
      jenis_permintaan_dana: pilih('jenis_permintaan_dana', ''), jenis_fpp: pilih('jenis_fpp', 'B'),
      tgl_fpp: ada ? ada.tgl_fpp : today() /* selalu tanggal hari ini saat dibuat */, kd_mata_uang: pilih('kd_mata_uang', 'IDR'),
      natura: !!pilih('natura', false), keterangan: pilih('keterangan', '') };
    if (fg !== 'Y') m.jenis_fpp = 'B';
    m.tgl_budget_lengkap = null; m.user_budget_lengkap = null; // disimpan ulang (N/RT): budget menyusul dilengkapi lagi setelah diajukan
    // Budget Menyusul: baris tanpa item budget (COA dari jenis biaya); item budget dilengkapi kemudian lewat lengkapiBudgetFPP.
    m.dtl = (pilih('dtl', []) || []).map(function (l, i) { return normBaris(d, l, m.jenis_fpp === 'BM' ? 'N' : fg, i, 'FPP'); });
    var t = { dpp: 0, ppn: 0, met: 0, akhir: 0 };
    m.dtl.forEach(function (l) { t.dpp += l.dpp || 0; t.ppn += l.ppn || 0; t.met += l.meterai || 0; t.akhir += l.jumlah_akhir || 0; });
    m.total_dpp = rapi(t.dpp); m.total_ppn = rapi(t.ppn); m.total_meterai = rapi(t.met); m.total_pph = 0; m.jumlah_akhir = rapi(t.akhir);
    var errs = validasiFPP(d, m, fg, ada ? ada.nik_pembuat : u.nik);
    if (errs.length) return gagal(errs);
    var doc = ada, now = nowTs(), ctx = makeCtx(d, u);
    if (!doc) {
      doc = { id: nextId(d, 'fpp'), no_fpp: nextNo('FPP', { kd_unit: unit, tgl: m.tgl_fpp }), kd_unit: unit,
        kd_lokasi: (d.master.unit.filter(function (x) { return x.kd_unit === unit; })[0] || {}).kd_lokasi || '', nik_pembuat: u.nik, fg_budget_monitoring: fg, kurs: null,
        cek_pajak: true, status: 'N', catatan_return: null, template_cetak_id: null, tgl_budget_lengkap: null, user_budget_lengkap: null, created_at: now, created_by: u.nik };
      ['user_submit', 'tgl_submit', 'user_approve_kabag', 'tgl_approve_kabag', 'user_approve_verifikasi', 'tgl_approve_verifikasi', 'tgl_pajak_selesai', 'user_return', 'tgl_return',
        'user_batal', 'tgl_batal', 'cb_transaksi_id', 'no_bukti', 'tgl_bukti', 'tgl_penyerahan', 'tgl_posting_gl', 'tgl_sinkron_terakhir'].forEach(function (k) { doc[k] = null; });
      d.fpp.push(doc);
    }
    m.dtl.forEach(function (l) { l.id = nextId(d, 'fppdtl'); });
    for (var k in m) doc[k] = m[k];
    doc.updated_at = now; doc.updated_by = u.nik;
    ctx.riwayat('FPP', doc, 'SIMPAN', ada ? doc.status : null, doc.status);
    save();
    return { ok: true, id: doc.id, no_fpp: doc.no_fpp, errors: [] };
  }

  // FPP Budget Menyusul: pemilik melengkapi item budget per baris setelah FPP diajukan (status A0 s/d S, bukan RT/X).
  // Dicek seperti FPP berbudget (jenis dana, alokasi event, sisa); usage FPP + outbox BUDGET_FPP ditulis saat itu. COA baris tidak berubah.
  var STATUS_LENGKAPI = ['A0', 'A1', 'P0', 'K0', 'S'];
  function lengkapiBudgetFPP(id, refs) {
    var d = load(), u = user();
    function gagal(m) { return { ok: false, error: m, errors: [m] }; }
    if (peran() !== 'Pengaju') return gagal('Hanya Pengaju yang dapat melengkapi budget FPP.');
    var doc = d.fpp.filter(function (x) { return x.id === id; })[0];
    if (!doc) return gagal('Dokumen FPP tidak ditemukan.');
    if (doc.nik_pembuat !== u.nik && doc.nik_pemohon !== u.nik) return gagal('Dokumen ini bukan milik Anda.');
    if (doc.fg_budget_monitoring !== 'Y' || doc.jenis_fpp !== 'BM') return gagal('Hanya FPP jenis Budget Menyusul yang dilengkapi budgetnya.');
    if (doc.tgl_budget_lengkap) return gagal('Budget FPP ini sudah dilengkapi.');
    if (STATUS_LENGKAPI.indexOf(doc.status) < 0) return gagal('Budget dapat dilengkapi setelah FPP diajukan (bukan draft, dikembalikan, atau batal).');
    refs = refs || [];
    if (refs.length !== doc.dtl.length) return gagal('Item budget wajib dipilih untuk setiap baris.');
    var e = [], baru = doc.dtl.map(function (l, i) {
      var r = refs[i] || {}, a = r.budget_allocation_id && d.master.alokasi.filter(function (x) { return x.budget_allocation_id === r.budget_allocation_id; })[0];
      var bp = r.budget_allocation_id ? (a ? a.no_budget_plan : null) : (r.no_budget_plan || null);
      var b = bp && d.master.budget.filter(function (x) { return x.no_budget_plan === bp; })[0];
      var n = clone(l); n.no_budget_plan = bp; n.budget_allocation_id = r.budget_allocation_id || null; n.nm_item_budget = a ? a.nm_event : b ? b.nm_item : null;
      cekItemBudget(d, n, doc.jenis_permintaan_dana, doc, 'Baris ' + (i + 1), e);
      return n;
    });
    if (e.length) return { ok: false, error: e.join(' '), errors: e };
    var uji = clone(doc); uji.dtl = baru; uji.tgl_budget_lengkap = 'uji';
    var eb = cekBudgetFPP(d, uji); if (eb) return gagal(eb);
    var ctx = makeCtx(d, u);
    doc.dtl = baru; doc.tgl_budget_lengkap = ctx.now; doc.user_budget_lengkap = u.nik; doc.updated_at = ctx.now; doc.updated_by = u.nik;
    usageFPP(ctx, doc);
    ctx.riwayat('FPP', doc, 'LENGKAPI_BUDGET', doc.status, doc.status, baru.map(function (l) { return l.nm_item_budget; }).join('; '));
    save();
    return { ok: true, id: doc.id };
  }

  // ---------- aturan transisi PJ & FPP ----------
  function resetPajak(doc) {
    doc.tgl_pajak_selesai = null; doc.total_pph = 0;
    doc.dtl.forEach(function (l) { l.pph = 0; if ('coa_pph' in l) l.coa_pph = null; });
  }
  function dataVoucher(tipe, doc) {
    return tipe === 'PJ' ? { voucher_app: 'UM', voucher_tipe: 'PJUM', voucher_no: doc.no_um } : { voucher_app: 'FPP', voucher_tipe: 'FPP', voucher_no: doc.no_fpp };
  }
  function returnRules(tipe) {
    return [
      { dari: ['A0'], ke: 'RT', peran: ['Kabag'], kolom: 'return', wajibCatatan: true, cek: function (doc, o, ctx) { return bukanApprover(doc, ctx); } },
      { dari: tipe === 'PJ' ? ['A1', 'P0', 'P'] : ['A1', 'P0'], ke: 'RT', peran: ['Verifikator'], kolom: 'return', wajibCatatan: true,
        cek: function (doc) {
          return doc.no_bukti ? 'Dokumen tidak dapat dikembalikan: Kasbank sudah membuat bukti ' + doc.no_bukti + '. Void bukti di Kasbank terlebih dahulu.' : null;
        },
        efek: function (doc, o, ctx) {
          if (ctx.dari === 'A1') return;
          ctx.outbox(tipe, doc, 'AJ', 'VOID', dataVoucher(tipe, doc)); // voucher pembalik: verifikasi sudah terkirim
          resetPajak(doc);
        } }
    ];
  }
  function cekAdaBukti(doc) { return doc.no_bukti ? null : 'Tidak ada bukti Kasbank yang dapat di-void pada dokumen ini.'; }
  function buatBukti(ctx, doc, prefix) {
    doc.no_bukti = prefix + '/' + doc.kd_unit + '/' + ctx.today.slice(2, 4) + ctx.today.slice(5, 7) + '/' + pad(nextId(ctx.d, 'bukti'), 4);
    doc.tgl_bukti = ctx.today; doc.cb_transaksi_id = 9000 + doc.id; doc.tgl_sinkron_terakhir = ctx.now;
  }
  function kasbankRules(tipe) {
    var awal = function (doc) { return tipe === 'PJ' && doc.jenis_penyelesaian === 'BM' ? 'BM' : 'BK'; };
    return {
      // K0 di PJ/FPP = menunggu Kasbank, jadi BK tidak mengubah status.
      SIM_BK: { dari: ['K0'], ke: null, peran: ['*'], riwayat: 'BK_DIBUAT', sumber: 'KASBANK',
        cek: function (doc) { return doc.no_bukti ? 'Bukti ' + doc.no_bukti + ' sudah dibuat di Kasbank.' : null; },
        efek: function (doc, o, ctx) { buatBukti(ctx, doc, awal(doc)); }, catatan: function (doc) { return doc.no_bukti; } },
      SIM_SERAH: { dari: ['K0'], ke: 'S', peran: ['*'], riwayat: 'PENYERAHAN', sumber: 'KASBANK',
        cek: function (doc, o, ctx) {
          if (tipe !== 'PJ') return null;
          var um = umDari(ctx.d, doc.um_pengajuan_id);
          return um && um.status === 'K' ? null : 'UM ' + doc.no_um + ' tidak lagi berstatus Outstanding (K).';
        },
        efek: function (doc, o, ctx) {
          if (o.no_bukti) { doc.no_bukti = String(o.no_bukti); doc.tgl_bukti = doc.tgl_bukti || ctx.today; }
          else if (!doc.no_bukti) buatBukti(ctx, doc, awal(doc));
          doc.tgl_penyerahan = ctx.today; doc.kurs = ctx.d.master.kurs[doc.kd_mata_uang] || 1; doc.tgl_sinkron_terakhir = ctx.now;
          if (tipe === 'PJ') selesaikanUM(ctx, doc, 'PJ selesai: ' + doc.no_bukti);
        }, catatan: function (doc) { return doc.no_bukti; } },
      SIM_POSTING: { dari: ['K0', 'S'], ke: null, peran: ['*'], riwayat: 'POSTING_GL', sumber: 'KASBANK',
        efek: function (doc, o, ctx) {
          doc.tgl_posting_gl = ctx.today; doc.tgl_sinkron_terakhir = ctx.now;
          if (tipe === 'PJ' && doc.um_jmu_id) {
            var j = ctx.d.jmu.filter(function (x) { return x.id === doc.um_jmu_id; })[0];
            if (j) j.tgl_posting_gl = ctx.today;
          }
        } },
      // Void bukti di Kasbank: hanya status + riwayat (sumber KASBANK), tanpa outbox; PJ/FPP tetap K0 menunggu bukti baru.
      SIM_VOID: { dari: ['K0'], ke: null, peran: ['*'], riwayat: 'VOID_BUKTI', sumber: 'KASBANK',
        cek: cekAdaBukti,
        catatan: function (doc, o, ctx) { return ctx.noBuktiVoid; },
        efek: function (doc, o, ctx) {
          ctx.noBuktiVoid = doc.no_bukti;
          doc.no_bukti = null; doc.tgl_bukti = null; doc.cb_transaksi_id = null; doc.tgl_sinkron_terakhir = ctx.now;
        } }
    };
  }
  function cariBaris(doc, id) {
    var r = doc.dtl.filter(function (l) { return l.id !== undefined && l.id === id; })[0];
    return r || doc.dtl.filter(function (l) { return l.id === undefined && l.urutan === id; })[0] || null;
  }
  // PPh diisi per baris dari hasil Pengecekan Pajak; tidak pernah mengubah selisih.
  // COA PPh hanya untuk PJ (um_pertanggungjawaban_dtl.coa_pph, dipakai jurnal JMU); fpp_permohonan_dtl tidak punya coa_pph.
  function pajakRule(ke, tipe) {
    return { dari: ['P0'], ke: ke, peran: ['*'], riwayat: 'PAJAK_SELESAI', sumber: 'PAJAK',
      cek: function (doc, o) {
        var l = o.pph_per_baris === undefined ? [] : o.pph_per_baris;
        if (!Array.isArray(l)) return 'pph_per_baris harus berupa daftar.';
        for (var i = 0; i < l.length; i++) {
          var x = l[i], baris = cariBaris(doc, x.id);
          if (!baris) return 'Baris dengan id ' + x.id + ' tidak ditemukan pada dokumen.';
          var p = num(x.pph === undefined ? 0 : x.pph);
          if (typeof p !== 'number' || isNaN(p) || p < 0) return 'PPh baris ' + x.id + ' harus berupa angka tidak negatif.';
          var ce = []; cekNominal(p, doc.kd_mata_uang, 'PPh baris ' + x.id, ce); if (ce.length) return ce[0];
          if (p > baris.dpp + 1e-9) return 'PPh baris ' + x.id + ' tidak boleh melebihi DPP.';
          if (p > 0 && tipe === 'PJ' && !(x.coa_pph && String(x.coa_pph).trim())) return 'COA PPh wajib diisi untuk baris ' + x.id + '.';
        }
        return null;
      },
      efek: function (doc, o, ctx) {
        (o.pph_per_baris || []).forEach(function (x) {
          var b = cariBaris(doc, x.id), p = num(x.pph === undefined ? 0 : x.pph);
          b.pph = p;
          if ('coa_pph' in b) b.coa_pph = p > 0 ? String(x.coa_pph).trim() : null;
        });
        doc.total_pph = rapi(doc.dtl.reduce(function (s, l) { return s + (l.pph || 0); }, 0));
        doc.tgl_pajak_selesai = ctx.now; doc.tgl_sinkron_terakhir = ctx.now;
      } };
  }
  function aturanPJ() {
    var k = kasbankRules('PJ');
    return {
      AJUKAN: { dari: ['N', 'RT'], ke: 'A0', peran: ['Pengaju'], pemilik: true, kolom: 'submit',
        cek: function (doc, o, ctx) {
          var um = umDari(ctx.d, doc.um_pengajuan_id), e = validasiPJ(ctx.d, doc, um);
          return e[0] || cekBudgetPJ(ctx.d, doc, um);
        },
        efek: function (doc, o, ctx) {
          bersihSiklus(doc); resetPajak(doc); terapkanTotalPJ(doc);
          var um = umDari(ctx.d, doc.um_pengajuan_id);
          if (um.jenis_um === 'BM' && pjBerBudget(doc, um)) tulisPJUM(ctx, doc);
        } },
      APPROVE: [
        { dari: ['A0'], ke: 'A1', peran: ['Kabag'], kolom: 'approve_kabag', cek: function (doc, o, ctx) { return bukanApprover(doc, ctx); } },
        { dari: ['A1'], ke: 'P0', peran: ['Verifikator'], kolom: 'approve_verifikasi',
          cek: function (doc, o, ctx) { return cekBudgetPJ(ctx.d, doc, umDari(ctx.d, doc.um_pengajuan_id)); },
          efek: function (doc, o, ctx) {
            var h = terapkanTotalPJ(doc), v = dataVoucher('PJ', doc);
            v.fg_destination = 'TAX'; v.fg_pph = 'Y'; v.fg_bank = 'Y'; v.logic = 'PENGEMBALIAN';
            v.kd_unit = doc.kd_unit; v.kd_mata_uang = doc.kd_mata_uang; v.selisih = h.selisih; v.arah = h.penyelesaian; v.jumlah_akhir = Math.abs(h.selisih);
            ctx.outbox('PJ', doc, 'AJ', 'PJ_VERIFIKASI', v);
          } }
      ],
      RETURN: returnRules('PJ'),
      BATAL: { dari: ['N', 'A0', 'RT'], ke: 'X', peran: ['Pengaju'], pemilik: true, kolom: 'batal',
        efek: function (doc, o, ctx) {
          if (ctx.hapusUsage('UM', 'PJUM', doc.no_um)) ctx.outbox('PJ', doc, 'BM', 'BUDGET_PJUM', { aksi: 'HAPUS', doc_app: 'UM', doc_type: 'PJUM', doc_no: doc.no_um });
        } },
      SIM_PAJAK: pajakRule('P', 'PJ'),
      PROSES_PENYELESAIAN: { dari: ['P'], peran: ['Verifikator'], kolom: 'penyelesaian', riwayat: 'PENYELESAIAN',
        ke: function (doc) { return hitungPJ(doc).penyelesaian === 'JMU' ? 'S' : 'K0'; },
        cek: function (doc, o, ctx) {
          var um = umDari(ctx.d, doc.um_pengajuan_id);
          return um && um.status === 'K' ? null : 'UM ' + doc.no_um + ' tidak lagi berstatus Outstanding (K).';
        },
        catatan: function (doc, o, ctx) { return ctx.jmuNo || doc.jenis_penyelesaian; },
        efek: function (doc, o, ctx) {
          var h = terapkanTotalPJ(doc); doc.jenis_penyelesaian = h.penyelesaian;
          if (h.penyelesaian !== 'JMU') return;
          var jmu = buatJMU(ctx, doc, umDari(ctx.d, doc.um_pengajuan_id));
          doc.um_jmu_id = jmu.id; ctx.jmuNo = jmu.no_jmu;
          selesaikanUM(ctx, doc, 'PJ selesai: ' + jmu.no_jmu);
        } },
      SIM_BK: k.SIM_BK, SIM_SERAH: k.SIM_SERAH, SIM_POSTING: k.SIM_POSTING, SIM_VOID: k.SIM_VOID
    };
  }
  function aturanFPP() {
    var k = kasbankRules('FPP');
    function cekPajak(doc, o) { return o.cek_pajak === undefined ? doc.cek_pajak !== false : !!o.cek_pajak; }
    return {
      AJUKAN: { dari: ['N', 'RT'], ke: 'A0', peran: ['Pengaju'], pemilik: true, kolom: 'submit',
        cek: function (doc, o, ctx) { var e = validasiFPP(ctx.d, doc, doc.fg_budget_monitoring, doc.nik_pembuat); return e[0] || cekBudgetFPP(ctx.d, doc); },
        efek: function (doc, o, ctx) { bersihSiklus(doc); resetPajak(doc); doc.cek_pajak = true; usageFPP(ctx, doc); } },
      APPROVE: [
        { dari: ['A0'], ke: 'A1', peran: ['Kabag'], kolom: 'approve_kabag', cek: function (doc, o, ctx) { return bukanApprover(doc, ctx); } },
        { dari: ['A1'], peran: ['Verifikator'], kolom: 'approve_verifikasi',
          ke: function (doc, o) { return cekPajak(doc, o) ? 'P0' : 'K0'; },
          cek: function (doc, o, ctx) { return cekBudgetFPP(ctx.d, doc); },
          efek: function (doc, o, ctx) {
            doc.cek_pajak = cekPajak(doc, o);
            var v = dataVoucher('FPP', doc);
            v.fg_destination = 'TAX'; v.fg_pph = 'Y'; v.fg_bank = 'Y'; v.kd_unit = doc.kd_unit;
            v.kd_mata_uang = doc.kd_mata_uang; v.jumlah = doc.jumlah_akhir; v.cek_pajak = doc.cek_pajak;
            ctx.outbox('FPP', doc, 'AJ', 'FPP_VERIFIKASI', v);
          } }
      ],
      RETURN: returnRules('FPP'),
      BATAL: { dari: ['N', 'A0', 'RT'], ke: 'X', peran: ['Pengaju'], pemilik: true, kolom: 'batal',
        efek: function (doc, o, ctx) {
          if (ctx.hapusUsage('FPP', 'FPP', doc.no_fpp)) ctx.outbox('FPP', doc, 'BM', 'BUDGET_FPP', { aksi: 'HAPUS', doc_app: 'FPP', doc_type: 'FPP', doc_no: doc.no_fpp });
        } },
      SIM_PAJAK: pajakRule('K0', 'FPP'),
      SIM_BK: k.SIM_BK, SIM_SERAH: k.SIM_SERAH, SIM_POSTING: k.SIM_POSTING, SIM_VOID: k.SIM_VOID
    };
  }

  // ---------- terbilang ----------
  var SATUAN = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function say(n) {
    var r;
    if (n < 12) return SATUAN[n];
    if (n < 20) return SATUAN[n - 10] + ' belas';
    if (n < 100) { r = n % 10; return SATUAN[Math.floor(n / 10)] + ' puluh' + (r ? ' ' + SATUAN[r] : ''); }
    if (n < 200) { r = n - 100; return 'seratus' + (r ? ' ' + say(r) : ''); }
    if (n < 1000) { r = n % 100; return SATUAN[Math.floor(n / 100)] + ' ratus' + (r ? ' ' + say(r) : ''); }
    if (n < 2000) { r = n - 1000; return 'seribu' + (r ? ' ' + say(r) : ''); }
    var skala = [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']];
    for (var i = 0; i < skala.length; i++) if (n >= skala[i][0]) {
      r = n % skala[i][0];
      return say(Math.floor(n / skala[i][0])) + ' ' + skala[i][1] + (r ? ' ' + say(r) : '');
    }
  }
  var NAMA_MU = { IDR: 'rupiah', USD: 'dolar Amerika Serikat', SGD: 'dolar Singapura' };
  function terbilang(n, kd_mata_uang) {
    var mu = kd_mata_uang || 'IDR', neg = n < 0; n = Math.abs(n);
    var bulat = Math.floor(n + 1e-9), sen = Math.round((n - bulat) * 100);
    if (sen === 100) { bulat += 1; sen = 0; }
    var s = say(bulat) + ' ' + (NAMA_MU[mu] || mu);
    if (mu !== 'IDR' && sen) s += ' ' + say(sen) + ' sen';
    s = (neg ? 'minus ' : '') + s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ---------- cetak ----------
  var KODE_TEMPLATE = { UM: 'UM_PERMINTAAN', PJ: 'UM_PJ', FPP: 'FPP', JMU: 'UM_JMU' };
  function setTemplateAktif(kode, versi) {
    var ga = bukanAdmin('Mengganti template aktif'); if (ga) return ga;
    var d = load(), semua = d.master.template.filter(function (t) { return t.kode_dokumen === kode; });
    if (!semua.some(function (t) { return t.versi === versi; })) return { ok: false, error: 'Template ' + kode + ' versi ' + versi + ' tidak ditemukan.' };
    semua.forEach(function (t) { t.aktif = t.versi === versi; });
    save();
    return { ok: true };
  }
  // Versi template dikunci ke dokumen saat cetak pertama; nilai selalu dari data terkini.
  function cetak(tipe, id) {
    var d = load(), doc = dok(tipe, id), kode = KODE_TEMPLATE[tipe];
    if (!kode) throw new Error('Tipe cetak tidak dikenal: ' + tipe);
    if (!doc) throw new Error('Dokumen ' + tipe + ' tidak ditemukan.');
    var tpl;
    if (doc.template_cetak_id) tpl = d.master.template.filter(function (t) { return t.id === doc.template_cetak_id; })[0];
    else {
      tpl = d.master.template.filter(function (t) { return t.kode_dokumen === kode && t.aktif; })[0];
      if (!tpl) throw new Error('Tidak ada template aktif untuk ' + kode + '.');
      doc.template_cetak_id = tpl.id;
    }
    var ke = d.cetakLog.filter(function (c) { return c.dokumen_tipe === tipe && c.dokumen_id === id; }).length + 1;
    d.cetakLog.push({ id: nextId(d, 'cetakLog'), dokumen_tipe: tipe, dokumen_id: id, template_cetak_id: tpl.id, cetakan_ke: ke, created_at: nowTs(), created_by: user().nik });
    save();
    return { template: { versi: tpl.versi, view: tpl.view_path }, cetakan_ke: ke, ulang: ke > 1 };
  }

  // ---------- tabel transisi ----------
  // TRANSISI[tipe][aksi] = aturan | [aturan]; aturan = { dari:[status], ke:status|null, peran:[..|'*'], kolom, riwayat, sumber,
  //   pemilik, approver, wajibCatatan, cek(doc, opts, ctx) -> pesan|null, efek(doc, opts, ctx) }
  // Menambah tipe/aksi baru cukup menambah entri di sini (dan di TIPE).
  var TIPE = {
    UM: { koleksi: 'um', no: 'no_um' },
    PJ: { koleksi: 'pj', no: 'no_um' },
    FPP: { koleksi: 'fpp', no: 'no_fpp' },
    JMU: { koleksi: 'jmu', no: 'no_jmu' }
  };

  function bersihSiklus(doc) {
    ['user_approve_kabag', 'tgl_approve_kabag', 'user_approve_verifikasi', 'tgl_approve_verifikasi', 'user_return', 'tgl_return', 'catatan_return']
      .forEach(function (k) { doc[k] = null; });
  }
  function usageUM(ctx, doc) {
    ctx.hapusUsage('UM', 'UM', doc.no_um);
    if (doc.fg_budget_monitoring !== 'Y' || doc.jenis_um !== 'NP') return;
    var idr = doc.dtl.map(function (l) { return keIDR(ctx.d, l.jumlah, doc.kd_mata_uang); });
    doc.dtl.forEach(function (l, i) { ctx.tambahUsage('UM', 'UM', doc.no_um, l, idr[i]); });
    ctx.outbox('UM', doc, 'BM', 'BUDGET_UM', { aksi: 'TULIS', doc_app: 'UM', doc_type: 'UM', doc_no: doc.no_um,
      baris: doc.dtl.map(function (l, i) { return { no_budget_plan: l.no_budget_plan, budget_allocation_id: l.budget_allocation_id, harga_total: idr[i] }; }) });
  }
  function bukanApprover(doc, ctx) {
    return doc.nik_approver !== ctx.user.nik ? 'Anda bukan approver yang ditunjuk untuk dokumen ini (approver: ' + doc.nik_approver + ').' : null;
  }

  var TRANSISI = {
    UM: {
      AJUKAN: { dari: ['N', 'RT'], ke: 'A0', peran: ['Pengaju'], pemilik: true, kolom: 'submit',
        cek: function (doc, opts, ctx) {
          var e = validasiUM(ctx.d, doc, doc.fg_budget_monitoring, doc.nik_pembuat);
          return e[0] || cekLimitUM(ctx.d, doc) || cekBudgetUM(ctx.d, doc);
        },
        efek: function (doc, opts, ctx) { bersihSiklus(doc); usageUM(ctx, doc); } },
      APPROVE: [
        { dari: ['A0'], ke: 'A1', peran: ['Kabag'], kolom: 'approve_kabag', cek: function (doc, o, ctx) { return bukanApprover(doc, ctx); } },
        { dari: ['A1'], ke: 'A', peran: ['Verifikator'], kolom: 'approve_verifikasi',
          cek: function (doc, o, ctx) { return cekBudgetUM(ctx.d, doc); },
          efek: function (doc, o, ctx) {
            ctx.outbox('UM', doc, 'AJ', 'UM_VERIFIKASI', { voucher_app: 'UM', voucher_tipe: 'UM', voucher_no: doc.no_um,
              fg_destination: 'TAX', fg_pph: 'N', fg_bank: 'Y', kd_unit: doc.kd_unit, nik_pemohon: doc.nik_pemohon, kd_mata_uang: doc.kd_mata_uang, jumlah: doc.jumlah });
          } }
      ],
      RETURN: [
        { dari: ['A0'], ke: 'RT', peran: ['Kabag'], kolom: 'return', wajibCatatan: true, cek: function (doc, o, ctx) { return bukanApprover(doc, ctx); } },
        { dari: ['A1'], ke: 'RT', peran: ['Verifikator'], kolom: 'return', wajibCatatan: true }
      ],
      BATAL: { dari: ['N', 'A0', 'RT'], ke: 'X', peran: ['Pengaju'], pemilik: true, kolom: 'batal',
        efek: function (doc, o, ctx) {
          var n = ctx.hapusUsage('UM', 'UM', doc.no_um);
          if (n) ctx.outbox('UM', doc, 'BM', 'BUDGET_UM', { aksi: 'HAPUS', doc_app: 'UM', doc_type: 'UM', doc_no: doc.no_um });
        } },
      PERPANJANG: { dari: ['K'], ke: null, peran: ['Pengaju'], pemilik: true, riwayat: 'PERPANJANGAN',
        catatan: function (doc, o) { return o.alasan; },
        cek: function (doc, o, ctx) {
          if (!o.alasan || !String(o.alasan).trim()) return 'Alasan perpanjangan wajib diisi.';
          if (!o.tgl_jatuh_tempo_baru) return 'Tanggal jatuh tempo baru wajib diisi.';
          if (o.tgl_jatuh_tempo_baru < ctx.today) return 'Tanggal jatuh tempo baru tidak boleh sebelum hari ini.';
          return null;
        },
        efek: function (doc, o, ctx) {
          ctx.d.perpanjangan.push({ id: nextId(ctx.d, 'perpanjangan'), um_pengajuan_id: doc.id, tgl_jatuh_tempo_lama: doc.tgl_jatuh_tempo,
            tgl_jatuh_tempo_baru: o.tgl_jatuh_tempo_baru, alasan: String(o.alasan).trim(), created_at: ctx.now, created_by: ctx.user.nik });
          doc.tgl_jatuh_tempo = o.tgl_jatuh_tempo_baru;
        } },
      // ---- simulasi Kasbank ----
      SIM_BK: { dari: ['A'], ke: 'K0', peran: ['*'], riwayat: 'BK_DIBUAT', sumber: 'KASBANK',
        efek: function (doc, o, ctx) {
          var n = nextId(ctx.d, 'bukti');
          doc.no_bukti = 'BK/' + doc.kd_unit + '/' + ctx.today.slice(2, 4) + ctx.today.slice(5, 7) + '/' + pad(n, 4);
          doc.tgl_bukti = ctx.today; doc.cb_transaksi_id = 9000 + doc.id; doc.tgl_sinkron_terakhir = ctx.now;
        }, catatan: function (doc) { return doc.no_bukti; } },
      SIM_SERAH: { dari: ['K0'], ke: 'K', peran: ['*'], riwayat: 'PENYERAHAN', sumber: 'KASBANK',
        efek: function (doc, o, ctx) {
          if (o.no_bukti) doc.no_bukti = String(o.no_bukti);
          doc.tgl_penyerahan = ctx.today; doc.kurs = ctx.d.master.kurs[doc.kd_mata_uang] || 1; doc.tgl_sinkron_terakhir = ctx.now;
          doc.tgl_jatuh_tempo = geserKerja(addDays(ctx.today, ctx.d.master.konfig.hari_jatuh_tempo));
        }, catatan: function (doc) { return doc.no_bukti; } },
      SIM_POSTING: { dari: ['K0', 'K', 'S'], ke: null, peran: ['*'], riwayat: 'POSTING_GL', sumber: 'KASBANK',
        efek: function (doc, o, ctx) { doc.tgl_posting_gl = ctx.today; doc.tgl_sinkron_terakhir = ctx.now; } },
      // Void bukti: UM kembali ke A (menunggu BK baru); tanpa outbox, hanya status + riwayat KASBANK.
      SIM_VOID: { dari: ['K0'], ke: 'A', peran: ['*'], riwayat: 'VOID_BUKTI', sumber: 'KASBANK',
        cek: cekAdaBukti,
        catatan: function (doc, o, ctx) { return ctx.noBuktiVoid; },
        efek: function (doc, o, ctx) {
          ctx.noBuktiVoid = doc.no_bukti;
          doc.no_bukti = null; doc.tgl_bukti = null; doc.cb_transaksi_id = null; doc.tgl_sinkron_terakhir = ctx.now;
        } }
    },
    PJ: aturanPJ(),
    FPP: aturanFPP()
  };

  function gagalAksi(msg) { return { ok: false, error: msg }; }

  function aksi(tipe, id, nama, opts) {
    opts = opts || {};
    var T = TIPE[tipe];
    if (!T) return gagalAksi('Tipe dokumen tidak dikenal: ' + tipe + '.');
    var rules = TRANSISI[tipe] && TRANSISI[tipe][nama];
    if (!rules) return gagalAksi('Aksi ' + nama + ' tidak tersedia untuk dokumen ' + tipe + '.');
    rules = [].concat(rules);
    var d = load(), u = user();
    var doc = d[T.koleksi].filter(function (x) { return x.id === id; })[0];
    if (!doc) return gagalAksi('Dokumen ' + tipe + ' tidak ditemukan.');
    var no = doc[T.no], dari = doc.status, sl = statusLabel(dari, tipe);

    if (opts.statusDiharapkan && opts.statusDiharapkan !== dari)
      return gagalAksi('Status dokumen ' + no + ' sudah berubah menjadi ' + sl.label + ' (' + dari + '); sebelumnya ' + opts.statusDiharapkan + '. Muat ulang halaman lalu periksa kembali.');

    var rule = rules.filter(function (r) { return r.dari.indexOf(dari) >= 0; })[0];
    if (!rule) {
      var semua = []; rules.forEach(function (r) { r.dari.forEach(function (s) { if (semua.indexOf(s) < 0) semua.push(s); }); });
      var msg = 'Aksi ' + nama + ' tidak dapat dilakukan: dokumen ' + no + ' berstatus ' + sl.label + ' (' + dari + '); aksi ini hanya berlaku dari status ' + semua.join(', ') + '.';
      if (nama === 'RETURN' && ['K0', 'K', 'S', 'A'].indexOf(dari) >= 0) msg += ' Bukti/proses di Kasbank sudah berjalan sehingga dokumen tidak dapat dikembalikan.';
      return gagalAksi(msg);
    }
    if (rule.peran.indexOf('*') < 0 && rule.peran.indexOf(peran()) < 0)
      return gagalAksi('Aksi ' + nama + ' pada status ' + dari + ' hanya dapat dilakukan oleh ' + rule.peran.join('/') + '; peran aktif Anda ' + peran() + '.');
    if (rule.pemilik && doc.nik_pembuat !== u.nik && doc.nik_pemohon !== u.nik)
      return gagalAksi('Dokumen ' + no + ' bukan milik Anda.');
    if (rule.wajibCatatan && !(opts.catatan && String(opts.catatan).trim()))
      return gagalAksi('Alasan wajib diisi untuk aksi ' + nama + '.');

    var ctx = makeCtx(d, u); ctx.dari = dari;
    if (rule.cek) { var err = rule.cek(doc, opts, ctx); if (err) return gagalAksi(err); }

    var ke = (typeof rule.ke === 'function' ? rule.ke(doc, opts) : rule.ke) || dari;
    doc.status = ke;
    if (rule.kolom) {
      doc['user_' + rule.kolom] = u.nik; doc['tgl_' + rule.kolom] = ctx.now;
      if (rule.kolom === 'return') doc.catatan_return = String(opts.catatan).trim();
    }
    if (rule.efek) rule.efek(doc, opts, ctx);
    doc.updated_at = ctx.now; doc.updated_by = u.nik;
    var catatan = rule.catatan ? rule.catatan(doc, opts, ctx) : (opts.catatan ? String(opts.catatan).trim() : null);
    ctx.riwayat(tipe, doc, rule.riwayat || nama, dari, ke, catatan, rule.sumber);
    save();
    return { ok: true, status: ke };
  }

  // Satu definisi "UM belum PJ": UM berstatus K tanpa PJ dalam status apa pun selain X (termasuk N/RT).
  function umBelumPJ() {
    var d = load();
    return d.um.filter(function (u) { return u.status === 'K' && !d.pj.some(function (p) { return p.um_pengajuan_id === u.id && p.status !== 'X'; }); });
  }
  function dok(tipe, id) { var T = TIPE[tipe]; return T ? load()[T.koleksi].filter(function (x) { return x.id === id; })[0] || null : null; }

  // ---------- master (CRUD sederhana, Task 11) ----------
  // Tiap koleksi: kunci (kolom pengenal baris), wajib (kolom wajib isi). Halaman Master hanya menulis lewat fungsi ini.
  var MASTER = {
    hakApprove: { kunci: ['kd_unit', 'kd_lokasi', 'kd_departemen'], wajib: ['kd_unit', 'kd_lokasi', 'kd_departemen', 'nik_approver'], label: 'Hak approve' },
    limit: { kunci: ['kd_unit', 'kd_departemen', 'kd_mata_uang'], wajib: ['kd_unit', 'kd_mata_uang', 'maks_qty', 'maks_jumlah'], label: 'Limit outstanding' },
    umUserDepartemen: { kunci: ['nik', 'kd_unit', 'kd_departemen'], wajib: ['nik', 'kd_unit', 'kd_departemen'], label: 'User departemen UM' },
    fppUserDepartemen: { kunci: ['nik', 'kd_unit', 'kd_departemen'], wajib: ['nik', 'kd_unit', 'kd_departemen'], label: 'User departemen FPP' },
    departemen: { kunci: ['kd_departemen'], wajib: ['kd_departemen', 'nama'], label: 'Departemen' },
    jenisBiaya: { kunci: ['kd_jenis_biaya'], wajib: ['kd_jenis_biaya', 'nama', 'no_coa'], label: 'Jenis biaya' }
  };
  var KOLOM = { kd_unit: 'Unit', kd_lokasi: 'Lokasi', kd_departemen: 'Departemen', nik_approver: 'Approver', kd_mata_uang: 'Mata uang', maks_qty: 'Maksimal jumlah UM',
    maks_jumlah: 'Maksimal nominal', nik: 'User', nama: 'Nama', kd_jenis_biaya: 'Kode', no_coa: 'COA' };
  function nilaiKunci(a, b, kunci) { return kunci.every(function (k) { return (a[k] || null) === (b[k] || null); }); }
  function validasiMaster(d, nama, r) {
    var e = [], M = MASTER[nama];
    M.wajib.forEach(function (k) { if (r[k] === null || r[k] === undefined || r[k] === '') e.push((KOLOM[k] || k) + ' wajib diisi.'); });
    if (e.length) return e;
    var adaUnit = function (u) { return d.master.unit.some(function (x) { return x.kd_unit === u; }); };
    var adaDept = function (k) { return !k || d.master.departemen.some(function (x) { return x.kd_departemen === k; }); };
    var adaNik = function (n) { return d.master.karyawan.some(function (x) { return x.nik === n; }); };
    if (r.kd_unit !== undefined && !adaUnit(r.kd_unit)) e.push('Unit ' + r.kd_unit + ' tidak dikenal.');
    if (nama !== 'departemen' && nama !== 'jenisBiaya' && !adaDept(r.kd_departemen)) e.push('Departemen ' + r.kd_departemen + ' tidak dikenal.');
    if (nama === 'hakApprove' && !adaNik(r.nik_approver)) e.push('Approver ' + r.nik_approver + ' tidak dikenal.');
    if ((nama === 'fppUserDepartemen' || nama === 'umUserDepartemen') && !adaNik(r.nik)) e.push('NIK ' + r.nik + ' tidak dikenal.');
    if (nama === 'limit') {
      if (!(r.kd_mata_uang in d.master.kurs)) e.push('Mata uang ' + r.kd_mata_uang + ' tidak dikenal.');
      else {
        if (!(r.maks_qty >= 1) || !isInt(r.maks_qty)) e.push('Maksimal jumlah UM harus bilangan bulat minimal 1.');
        if (!(r.maks_jumlah > 0)) e.push('Maksimal nominal harus lebih dari 0.');
        else if (r.kd_mata_uang === 'IDR' ? !isInt(r.maks_jumlah) : !is2dec(r.maks_jumlah)) e.push(r.kd_mata_uang === 'IDR' ? 'Nominal IDR harus bilangan bulat.' : 'Nominal maksimal 2 desimal.');
      }
    }
    return e;
  }
  // Fungsi admin (master, ubah kepemilikan, outbox, template) ditolak untuk peran selain Admin.
  function bukanAdmin(apa) { return peran() === 'Admin' ? null : { ok: false, error: apa + ' hanya dapat dilakukan oleh Admin; peran aktif Anda ' + peran() + '.' }; }
  // kunciLama: objek kunci baris yang diedit (null = tambah baru).
  function masterSimpan(nama, row, kunciLama) {
    var ga = bukanAdmin('Mengubah master'); if (ga) return ga;
    var M = MASTER[nama]; if (!M) return { ok: false, error: 'Master tidak dikenal: ' + nama };
    var d = load(), r = clone(row);
    M.kunci.forEach(function (k) { if (r[k] === '') r[k] = null; });
    ['maks_qty', 'maks_jumlah'].forEach(function (k) { if (typeof r[k] === 'string' && r[k] !== '') r[k] = Number(r[k]); });
    var err = validasiMaster(d, nama, r);
    if (err.length) return { ok: false, error: err.join(' '), errors: err };
    var koleksi = d.master[nama], lama = kunciLama ? koleksi.filter(function (x) { return nilaiKunci(x, kunciLama, M.kunci); })[0] : null;
    if (kunciLama && !lama) return { ok: false, error: M.label + ' yang diedit tidak ditemukan.' };
    var kembar = koleksi.filter(function (x) { return x !== lama && nilaiKunci(x, r, M.kunci); })[0];
    if (kembar) return { ok: false, error: M.label + ' dengan kunci yang sama sudah ada.' };
    if (lama) Object.keys(r).forEach(function (k) { lama[k] = r[k]; }); else koleksi.push(r);
    save();
    return { ok: true };
  }
  function masterHapus(nama, kunci) {
    var ga = bukanAdmin('Menghapus master'); if (ga) return ga;
    var M = MASTER[nama]; if (!M) return { ok: false, error: 'Master tidak dikenal: ' + nama };
    var d = load(), koleksi = d.master[nama];
    var i = koleksi.findIndex(function (x) { return nilaiKunci(x, kunci, M.kunci); });
    if (i < 0) return { ok: false, error: M.label + ' tidak ditemukan.' };
    if (nama === 'jenisBiaya' && d.fpp.some(function (f) { return f.dtl.some(function (l) { return l.kd_jenis_biaya === kunci.kd_jenis_biaya; }); }))
      return { ok: false, error: 'Jenis biaya ' + kunci.kd_jenis_biaya + ' sudah dipakai FPP; nonaktifkan saja.' };
    if (nama === 'departemen' && (d.um.some(function (u) { return u.kd_departemen === kunci.kd_departemen; }) || d.master.karyawan.some(function (k) { return k.kd_departemen === kunci.kd_departemen; })))
      return { ok: false, error: 'Departemen ' + kunci.kd_departemen + ' masih dipakai.' };
    koleksi.splice(i, 1); save();
    return { ok: true };
  }
  // Ubah kepemilikan dokumen UM/FPP yang belum S/X. Pembuat asli tetap tercatat di created_by.
  function ubahKepemilikan(tipe, id, nikBaru, alasan) {
    var ga = bukanAdmin('Ubah kepemilikan'); if (ga) return ga;
    if (tipe !== 'UM' && tipe !== 'FPP') return { ok: false, error: 'Hanya dokumen UM atau FPP yang dapat dialihkan.' };
    var d = load(), doc = dok(tipe, id);
    if (!doc) return { ok: false, error: 'Dokumen tidak ditemukan.' };
    if (doc.status === 'S' || doc.status === 'X') return { ok: false, error: 'Dokumen berstatus ' + statusLabel(doc.status, tipe).label + ' tidak dapat dialihkan.' };
    var k = d.master.karyawan.filter(function (x) { return x.nik === nikBaru; })[0];
    if (!k) return { ok: false, error: 'User baru tidak ditemukan.' };
    var udKoleksi = tipe === 'UM' ? 'umUserDepartemen' : 'fppUserDepartemen';
    var anggota = (k.kd_unit === doc.kd_unit && k.kd_departemen === doc.kd_departemen) ||
      (d.master[udKoleksi] || []).some(function (x) { return x.nik === nikBaru && x.kd_unit === doc.kd_unit && x.kd_departemen === doc.kd_departemen; });
    if (!anggota) return { ok: false, error: 'User baru (' + k.nama + ') bukan anggota unit ' + doc.kd_unit + ' departemen ' + namaDept(d, doc.kd_departemen) + '.' };
    if (!alasan || !String(alasan).trim()) return { ok: false, error: 'Alasan wajib diisi.' };
    if (doc.nik_approver === nikBaru) return { ok: false, error: 'User baru tidak boleh sama dengan approver dokumen (' + k.nama + ').' };
    if (doc.nik_pemohon === nikBaru && doc.nik_pembuat === nikBaru) return { ok: false, error: 'Dokumen sudah dimiliki ' + k.nama + '.' };
    var lama = d.master.karyawan.filter(function (x) { return x.nik === doc.nik_pemohon; })[0];
    var ctx = makeCtx(d, user());
    var ctt = (lama ? lama.nama : doc.nik_pemohon) + ' → ' + k.nama + ': ' + String(alasan).trim();
    var pjTerkait = tipe === 'UM' ? d.pj.filter(function (p) { return p.um_pengajuan_id === doc.id && p.status !== 'X'; }) : [];
    var pjBentrok = pjTerkait.filter(function (p) { return p.nik_approver === nikBaru; })[0];
    if (pjBentrok) return { ok: false, error: 'User baru sama dengan approver PJ terkait; pilih user lain.' };
    doc.nik_pembuat = nikBaru; doc.nik_pemohon = nikBaru; doc.updated_at = ctx.now; doc.updated_by = ctx.user.nik;
    ctx.riwayat(tipe, doc, 'UBAH_KEPEMILIKAN', doc.status, doc.status, ctt);
    pjTerkait.forEach(function (p) {
      p.nik_pembuat = nikBaru; p.nik_pemohon = nikBaru; p.updated_at = ctx.now; p.updated_by = ctx.user.nik;
      ctx.riwayat('PJ', p, 'UBAH_KEPEMILIKAN', p.status, p.status, ctt + ' (mengikuti UM)');
    });
    save();
    return { ok: true };
  }
  // Simulasi kirim ulang outbox gagal: baris E menjadi Y (terkirim; kode DBML N/Y/E).
  function ulangOutbox(id) {
    var ga = bukanAdmin('Kirim ulang outbox'); if (ga) return ga;
    var d = load(), o = d.outbox.filter(function (x) { return x.id === id; })[0];
    if (!o) return { ok: false, error: 'Baris outbox tidak ditemukan.' };
    if (o.status !== 'E') return { ok: false, error: 'Hanya baris berstatus Gagal yang dapat dicoba ulang.' };
    o.status = 'Y'; o.percobaan = (o.percobaan || 0) + 1; o.error_terakhir = null; o.terkirim_at = nowTs(); o.hasil_ref = 'RETRY-' + o.id;
    save();
    return { ok: true };
  }

  var api = {
    init: init, reset: reset, db: db,
    peran: peran, setPeran: setPeran, user: user, flagBM: flagBM, setFlagBM: setFlagBM,
    today: today, setToday: setToday, nextNo: nextNo,
    simpanUM: simpanUM, simpanPJ: simpanPJ, hitungPJ: hitungPJ, simpanFPP: simpanFPP, lengkapiBudgetFPP: lengkapiBudgetFPP, alokasiEvent: alokasiEvent, jurnalJMU: jurnalJMU, cetak: cetak, terbilang: terbilang,
    setTemplateAktif: setTemplateAktif, aksi: aksi, dok: dok,
    masterSimpan: masterSimpan, masterHapus: masterHapus, ubahKepemilikan: ubahKepemilikan, ulangOutbox: ulangOutbox,
    limitInfo: limitInfo, sisaBudget: sisaBudget, statusLabel: statusLabel, umBelumPJ: umBelumPJ,
    TRANSISI: TRANSISI, TIPE: TIPE,
    // internal: dipakai perluasan (PJ/FPP/cetak) di store ini
    _: { load: load, save: save, makeCtx: makeCtx, nextId: nextId, nowTs: nowTs, clone: clone, fmt: fmt, addDays: addDays, geserKerja: geserKerja,
      sisaDari: sisaDari, keIDR: keIDR, limitFor: limitFor, hitungOutstanding: hitungOutstanding, unitFlag: unitFlag, cekNominal: cekNominal, bersihSiklus: bersihSiklus }
  };

  init();
  return api;
});
