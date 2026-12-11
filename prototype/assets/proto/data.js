/* data.js — data contoh awal (seed) prototype UM & FPP. UMD: window.PROTO_SEED / module.exports.
   Semua dokumen contoh sengaja bertanggal November 2026 supaya counter penomoran Desember 2026 mulai dari 0001. */
(function (root, f) {
  if (typeof module === 'object' && module.exports) module.exports = f(); else root.PROTO_SEED = f();
})(this, function () {
  'use strict';

  var TODAY = '2026-12-11';

  var unit = [
    { kd_unit: 'SPCK', nama: 'PT. Serpong Cipta Kreasi', kd_mst_unit: 'SSPG', kd_lokasi: 'SCG', fg_budget_monitoring: 'Y' },
    { kd_unit: 'SMKG', nama: 'Summarecon Mal Kelapa Gading', kd_mst_unit: 'SMKG', kd_lokasi: 'MKG', fg_budget_monitoring: 'N' }
  ];
  var departemen = [
    { kd_departemen: 'FIN', nama: 'Finance' },
    { kd_departemen: 'MKT', nama: 'Marketing' },
    { kd_departemen: 'GA', nama: 'General Affair' }
  ];
  var karyawan = [
    { nik: '11001', nama: 'Andi Pratama', hp: '0812-1000-1001', email: 'andi.pratama@summarecon.example', kd_unit: 'SPCK', kd_departemen: 'MKT', peran: 'Pengaju' },
    { nik: '10010', nama: 'Budi Santoso', hp: '0812-1000-1010', email: 'budi.santoso@summarecon.example', kd_unit: 'SPCK', kd_departemen: 'MKT', peran: 'Kabag' },
    { nik: '10020', nama: 'Citra Lestari', hp: '0812-1000-1020', email: 'citra.lestari@summarecon.example', kd_unit: 'SPCK', kd_departemen: 'FIN', peran: 'Verifikator' },
    { nik: '10030', nama: 'Dewi Anggraini', hp: '0812-1000-1030', email: 'dewi.anggraini@summarecon.example', kd_unit: 'SPCK', kd_departemen: 'GA', peran: 'Admin' },
    { nik: '11002', nama: 'Eko Wijaya', hp: '0812-1000-1002', email: 'eko.wijaya@summarecon.example', kd_unit: 'SPCK', kd_departemen: 'MKT', peran: 'Pengaju' },
    { nik: '11003', nama: 'Fani Rahayu', hp: '0812-1000-1003', email: 'fani.rahayu@summarecon.example', kd_unit: 'SPCK', kd_departemen: 'MKT', peran: 'Pengaju' }
  ];
  var hakApprove = [
    { kd_unit: 'SPCK', kd_lokasi: 'SCG', kd_departemen: 'MKT', nik_approver: '10010', aktif: true },
    { kd_unit: 'SMKG', kd_lokasi: 'MKG', kd_departemen: 'MKT', nik_approver: '10010', aktif: true }
  ];
  var limit = [
    { kd_unit: 'SPCK', kd_departemen: 'MKT', kd_mata_uang: 'IDR', maks_qty: 4, maks_jumlah: 50000000 },
    { kd_unit: 'SPCK', kd_departemen: 'MKT', kd_mata_uang: 'USD', maks_qty: 1, maks_jumlah: 5000 },
    { kd_unit: 'SMKG', kd_departemen: null, kd_mata_uang: 'IDR', maks_qty: 5, maks_jumlah: 100000000 }
  ];

  // Item budget (Budget Monitoring). tipe: NC Non Capex, CX Capex.
  var budget = [
    { no_budget_plan: 'BP-NC-01', kd_unit: 'SPCK', tipe: 'NC', nm_item: 'Biaya Promosi & Iklan', no_coa: '6101.001', plan: 50000000 },
    { no_budget_plan: 'BP-NC-02', kd_unit: 'SPCK', tipe: 'NC', nm_item: 'Biaya Perjalanan Dinas', no_coa: '6102.001', plan: 30000000 },
    { no_budget_plan: 'BP-NC-03', kd_unit: 'SPCK', tipe: 'NC', nm_item: 'Biaya Pemeliharaan Kantor Pemasaran', no_coa: '6103.001', plan: 75000000 },
    { no_budget_plan: 'BP-NC-04', kd_unit: 'SPCK', tipe: 'NC', nm_item: 'Biaya Entertainment & Jamuan', no_coa: '6104.001', plan: 10000000 },
    { no_budget_plan: 'BP-CX-01', kd_unit: 'SPCK', tipe: 'CX', nm_item: 'Pengadaan Signage Cluster', no_coa: null, plan: 120000000 },
    { no_budget_plan: 'BP-CX-02', kd_unit: 'SPCK', tipe: 'CX', nm_item: 'Pengadaan Perangkat Showroom', no_coa: null, plan: 80000000 },
    // Budget plan sumber alokasi event (tipe EV: hanya dipakai lewat alokasi, tidak muncul di pilihan Umum/Capex). no_budget = pengajuan budget di BM.
    { no_budget_plan: 'BP-EV-01', kd_unit: 'SPCK', tipe: 'EV', nm_item: 'Event JFFF 2026', no_budget: 'BR-2026-SPCK-0043', no_coa: '6101.003', plan: 245000000 },
    { no_budget_plan: 'BP-EV-02', kd_unit: 'SPCK', tipe: 'EV', nm_item: 'Aktivasi & Hiburan', no_budget: 'BR-2026-SPCK-0043', no_coa: '6101.003', plan: 230000000 },
    { no_budget_plan: 'BP-EV-03', kd_unit: 'SPCK', tipe: 'EV', nm_item: 'Souvenir & Hadiah', no_budget: 'BR-2026-SPCK-0043', no_coa: '6101.004', plan: 100000000 },
    { no_budget_plan: 'BP-EV-04', kd_unit: 'SPCK', tipe: 'EV', nm_item: 'Event Bazaar', no_budget: 'BR-2026-SPCK-0046', no_coa: '6101.003', plan: 120000000 },
    { no_budget_plan: 'BP-EV-05', kd_unit: 'SBKS', tipe: 'EV', nm_item: 'Event Anniversary Kawasan', no_budget: 'BR-2026-SBKS-0012', no_coa: '6101.003', plan: 45000000 }
  ];
  // Budget event dari Budget Monitoring — diselaraskan dengan contoh mockup Budget Monitoring (menu Alokasi Budget & Kartu Kontrol Alokasi):
  //   alokasiEvent = bm_allocation (header, tipe E, milik kd_mst_unit), alokasiUnit = bm_allocation_unit (kd_unit_hrms = unit yang boleh memakai),
  //   alokasi      = bm_budget_allocation (rincian per budget plan & bulan; inilah yang dipilih baris dokumen lewat budget_allocation_id).
  // Catatan: periode_end diperpanjang s/d 2026-12-31 supaya bisa dipakai dokumen demo (tanggal prototype Desember 2026).
  var alokasiEvent = [
    { allocation_id: 'AL-01', no_allocation: 'AL-2026-SPCK-0001', nm_allocation: 'Event JFFF 2026', thn_budget: 2026, tipe: 'E',
      periode_start: '2026-01-01', periode_end: '2026-12-31', event_start: '2026-03-27', event_end: '2026-03-29', status: 'A', kd_mst_unit: 'SSPG' },
    { allocation_id: 'AL-02', no_allocation: 'AL-2026-SPCK-0002', nm_allocation: 'Bazaar UMKM 2026', thn_budget: 2026, tipe: 'E',
      periode_start: '2026-04-01', periode_end: '2026-12-31', event_start: '2026-04-17', event_end: '2026-04-19', status: 'A', kd_mst_unit: 'SSPG' },
    { allocation_id: 'AL-03', no_allocation: 'AL-2026-SMSF-0001', nm_allocation: 'Anniversary Kawasan Bekasi', thn_budget: 2026, tipe: 'E',
      periode_start: '2026-05-01', periode_end: '2026-06-30', event_start: '2026-06-13', event_end: '2026-06-14', status: 'N', kd_mst_unit: 'SBKS' }
  ];
  var alokasiUnit = [['AL-01', 'SSPG', 'SPCK'], ['AL-01', 'SSPG', 'SSPG'], ['AL-01', 'SSPG', 'KSLL'], ['AL-02', 'SSPG', 'SPCK'], ['AL-02', 'SBKS', 'SBKS'], ['AL-03', 'SBKS', 'SMSF']]
    .map(function (r, i) { return { row_id: i + 1, allocation_id: r[0], kd_mst_unit: r[1], kd_unit_hrms: r[2] }; });
  var alokasi = [
    ['BA-JFFF-01', 'AL-01', 'BP-EV-01', 'Dekor & Panggung', 2026, 1, 1, 'Paket', 200000000],
    ['BA-JFFF-02', 'AL-01', 'BP-EV-02', 'Sirkus & Aktivasi', 2026, 2, 1, 'Paket', 150000000],
    ['BA-JFFF-03', 'AL-01', 'BP-EV-03', 'Souvenir Pengunjung', 2026, 3, 2000, 'Pcs', 50000],
    ['BA-BZR-01', 'AL-02', 'BP-EV-04', 'Tenant & Dekor', 2026, 4, 1, 'Paket', 120000000],
    ['BA-BZR-02', 'AL-02', 'BP-EV-02', 'Hiburan', 2026, 4, 1, 'Paket', 80000000],
    ['BA-ANV-01', 'AL-03', 'BP-EV-05', 'Panggung & Hiburan', 2026, 6, 1, 'Paket', 45000000]
  ].map(function (r) {
    var h = alokasiEvent.filter(function (x) { return x.allocation_id === r[1]; })[0], b = budget.filter(function (x) { return x.no_budget_plan === r[2]; })[0];
    return { budget_allocation_id: r[0], allocation_id: r[1], no_budget_plan: r[2], nm_budget_allocation: r[3], thn: r[4], bln: r[5], qty: r[6], satuan: r[7],
      harga_satuan: r[8], harga_total: r[6] * r[8],
      // turunan untuk tampilan & hitung sisa
      kd_unit: h.kd_mst_unit, nm_event: h.nm_allocation + ' — ' + r[3], no_coa: b.no_coa, plan: r[6] * r[8] };
  });

  var pr = [
    { sumber: 'SIPP', no_pr: 'PR/SPCK/2026/11/0045', tgl_pr: '2026-11-18', nm_vendor: 'PT Mitra Cetak Nusantara', jumlah: 18500000,
      baris: [
        { barang: 'Banner Outdoor 3x6 m', qty: 10, harga: 650000, jumlah: 6500000, no_budget_plan: 'BP-NC-01', no_coa: '6101.001' },
        { barang: 'Brosur Cluster Nava A4', qty: 4000, harga: 3000, jumlah: 12000000, no_budget_plan: 'BP-NC-01', no_coa: '6101.001' }
      ] },
    { sumber: 'SIPP', no_pr: 'PR/SPCK/2026/12/0003', tgl_pr: '2026-12-02', nm_vendor: 'CV Bina Interior', jumlah: 9600000,
      baris: [
        { barang: 'Rak Display Showroom', qty: 4, harga: 1500000, jumlah: 6000000, no_budget_plan: 'BP-NC-03', no_coa: '6103.001' },
        { barang: 'Lampu Sorot LED', qty: 12, harga: 300000, jumlah: 3600000, no_budget_plan: 'BP-NC-03', no_coa: '6103.001' }
      ] }
  ];

  var jenisBiaya = [
    { kd_jenis_biaya: 'JB01', nama: 'Alat Tulis & Perlengkapan Kantor', no_coa: '6201.001', aktif: true },
    { kd_jenis_biaya: 'JB02', nama: 'Transportasi & Akomodasi', no_coa: '6202.001', aktif: true },
    { kd_jenis_biaya: 'JB03', nama: 'Konsumsi & Jamuan', no_coa: '6203.001', aktif: true },
    { kd_jenis_biaya: 'JB04', nama: 'Pemeliharaan & Perbaikan', no_coa: '6204.001', aktif: true }
  ];

  // User per departemen (um_user_departemen / fpp_user_departemen): wajib_proyek mewajibkan kd_proyek pada baris PJ / FPP;
  // boleh_natura (FPP) menentukan checkbox Natura di form FPP.
  var umUserDepartemen = [
    { nik: '11001', kd_unit: 'SPCK', kd_departemen: 'MKT', wajib_proyek: false },
    { nik: '11002', kd_unit: 'SPCK', kd_departemen: 'MKT', wajib_proyek: false },
    { nik: '11003', kd_unit: 'SPCK', kd_departemen: 'MKT', wajib_proyek: false }
  ];
  var fppUserDepartemen = [
    { nik: '11001', kd_unit: 'SPCK', kd_departemen: 'MKT', wajib_proyek: false, boleh_natura: true },
    { nik: '11002', kd_unit: 'SPCK', kd_departemen: 'MKT', wajib_proyek: false, boleh_natura: true },
    { nik: '11003', kd_unit: 'SPCK', kd_departemen: 'MKT', wajib_proyek: false, boleh_natura: false }
  ];

  var template = [];
  [['UM_PERMINTAAN', 'um-permintaan'], ['UM_PJ', 'um-pj'], ['FPP', 'fpp'], ['UM_JMU', 'um-jmu']].forEach(function (k) {
    template.push({ id: template.length + 1, kode_dokumen: k[0], versi: '2026-01', view_path: 'cetak/' + k[1] + '/v2026-01', berlaku_mulai: '2026-01-01', aktif: false });
    template.push({ id: template.length + 1, kode_dokumen: k[0], versi: '2028-01', view_path: 'cetak/' + k[1] + '/v2028-01', berlaku_mulai: '2026-11-01', aktif: true });
  });

  var kurs = { IDR: 1, USD: 15800, SGD: 11900 };
  var konfig = { hari_jatuh_tempo: 7, tarif_ppn: 0.11 };

  // ---------- dokumen contoh ----------
  function ts(d, jam) { return d + 'T' + (jam || '09:00:00'); }

  function um(o) {
    var d = {
      id: 0, no_um: '', kd_unit: 'SPCK', kd_lokasi: 'SCG', kd_departemen: 'MKT',
      nik_pembuat: '11001', nik_pemohon: o.nik_pembuat || '11001', nik_approver: '10010',
      jenis_permintaan_dana: 'UM', jenis_um: 'NP', fg_budget_monitoring: 'Y',
      tgl_pengajuan: '', tgl_dibutuhkan: null, tgl_jatuh_tempo: '', kd_mata_uang: 'IDR', kurs: null,
      jumlah: 0, keperluan: '', no_reff: null, status: 'N', catatan_return: null, template_cetak_id: null,
      user_submit: null, tgl_submit: null, user_approve_kabag: null, tgl_approve_kabag: null,
      user_approve_verifikasi: null, tgl_approve_verifikasi: null, user_return: null, tgl_return: null,
      user_batal: null, tgl_batal: null,
      cb_transaksi_id: null, no_bukti: null, tgl_bukti: null, tgl_penyerahan: null, tgl_posting_gl: null, tgl_sinkron_terakhir: null,
      created_by: o.nik_pembuat || '11001', dtl: [], pr: []
    };
    for (var k in o) d[k] = o[k];
    if (!o.nik_pemohon) d.nik_pemohon = d.nik_pembuat;
    d.created_at = ts(d.tgl_pengajuan);
    return d;
  }
  function dtlNP(plan, jumlah, ket) {
    var b = budget.filter(function (x) { return x.no_budget_plan === plan; })[0];
    return { urutan: 1, no_budget_plan: plan, budget_allocation_id: null, nm_item_budget: b.nm_item, no_coa: b.no_coa, jumlah: jumlah, keterangan: ket || null };
  }
  function dtlEV(id, jumlah, ket) {
    var a = alokasi.filter(function (x) { return x.budget_allocation_id === id; })[0];
    return { urutan: 1, no_budget_plan: a.no_budget_plan, budget_allocation_id: id, nm_item_budget: a.nm_event, no_coa: a.no_coa, jumlah: jumlah, keterangan: ket || null };
  }
  function submitted(o, kabag, verif) {
    o.user_submit = o.nik_pembuat; o.tgl_submit = ts(o.tgl_pengajuan || o.tgl_pj || o.tgl_fpp, '10:00:00');
    if (kabag) { o.user_approve_kabag = '10010'; o.tgl_approve_kabag = ts(kabag, '11:00:00'); }
    if (verif) { o.user_approve_verifikasi = '10020'; o.tgl_approve_verifikasi = ts(verif, '14:00:00'); }
    return o;
  }

  var umList = [
    submitted(um({ id: 1, no_um: 'UM/SPCK/MKT/202611/0001', nik_pembuat: '11002', status: 'A0', tgl_pengajuan: '2026-11-25', tgl_jatuh_tempo: '2026-12-16',
      jumlah: 5000000, keperluan: 'Pemasangan iklan media cetak Cluster Nava', dtl: [dtlNP('BP-NC-01', 5000000)] })),
    submitted(um({ id: 2, no_um: 'UM/SPCK/MKT/202611/0002', nik_pembuat: '11003', status: 'A1', tgl_pengajuan: '2026-11-26', tgl_jatuh_tempo: '2026-12-17',
      jumlah: 8000000, keperluan: 'Perjalanan dinas survei kompetitor Bandung', dtl: [dtlNP('BP-NC-02', 8000000)] }), '2026-11-27'),
    submitted(um({ id: 3, no_um: 'UM/SPCK/MKT/202611/0003', nik_pembuat: '11001', status: 'K', tgl_pengajuan: '2026-11-06', tgl_jatuh_tempo: '2026-11-16',
      jumlah: 10000000, keperluan: 'Biaya cetak materi promosi pameran properti', template_cetak_id: 1,
      no_bukti: 'BK/SPCK/2611/0212', tgl_bukti: '2026-11-09', tgl_penyerahan: '2026-11-09', kurs: 1, tgl_posting_gl: '2026-11-10',
      tgl_sinkron_terakhir: ts('2026-12-11', '08:00:00'), dtl: [dtlNP('BP-NC-01', 10000000)] }), '2026-11-07', '2026-11-08'),
    submitted(um({ id: 4, no_um: 'UM/SPCK/MKT/202611/0004', nik_pembuat: '11001', status: 'K', jenis_um: 'BM', tgl_pengajuan: '2026-11-30', tgl_jatuh_tempo: '2026-12-21',
      kd_mata_uang: 'USD', jumlah: 2000, keperluan: 'Uang muka kunjungan studi banding developer Singapura',
      no_bukti: 'BK/SPCK/2612/0004', tgl_bukti: '2026-12-07', tgl_penyerahan: '2026-12-07', kurs: 15800,
      tgl_sinkron_terakhir: ts('2026-12-11', '08:00:00') }), '2026-12-01', '2026-12-02'),
    submitted(um({ id: 5, no_um: 'UM/SPCK/MKT/202611/0005', nik_pembuat: '11001', status: 'RT', tgl_pengajuan: '2026-11-20', tgl_jatuh_tempo: '2026-12-18',
      jumlah: 3000000, keperluan: 'Perjalanan dinas koordinasi dengan kontraktor', catatan_return: 'Lampiran RAB perjalanan belum ada, mohon dilengkapi.',
      dtl: [dtlNP('BP-NC-02', 3000000)] })),
    um({ id: 6, no_um: 'UM/SPCK/MKT/202611/0006', nik_pembuat: '11001', status: 'X', jenis_um: 'BM', tgl_pengajuan: '2026-11-12', tgl_jatuh_tempo: '2026-11-26',
      jumlah: 1500000, keperluan: 'Pembelian perlengkapan acara (dibatalkan, acara ditunda)' }),
    submitted(um({ id: 7, no_um: 'UM/SPCK/MKT/202611/0007', nik_pembuat: '11002', status: 'K', tgl_pengajuan: '2026-11-13', tgl_jatuh_tempo: '2026-11-23',
      jumlah: 6000000, keperluan: 'Pemeliharaan ruang pemasaran',
      no_bukti: 'BK/SPCK/2611/0230', tgl_bukti: '2026-11-16', tgl_penyerahan: '2026-11-16', kurs: 1, dtl: [dtlNP('BP-NC-03', 6000000)] }), '2026-11-14', '2026-11-15'),
    submitted(um({ id: 8, no_um: 'UM/SPCK/MKT/202611/0008', nik_pembuat: '11003', status: 'K', tgl_pengajuan: '2026-11-16', tgl_jatuh_tempo: '2026-11-26',
      jumlah: 10000000, keperluan: 'Renovasi kecil area display showroom',
      no_bukti: 'BK/SPCK/2611/0245', tgl_bukti: '2026-11-19', tgl_penyerahan: '2026-11-19', kurs: 1, dtl: [dtlNP('BP-NC-03', 10000000)] }), '2026-11-17', '2026-11-18'),
    submitted(um({ id: 9, no_um: 'UM/SPCK/MKT/202611/0009', nik_pembuat: '11002', status: 'S', tgl_pengajuan: '2026-11-02', tgl_jatuh_tempo: '2026-11-12',
      jumlah: 5550000, keperluan: 'Biaya perjalanan dinas Surabaya', template_cetak_id: 1,
      no_bukti: 'BK/SPCK/2611/0180', tgl_bukti: '2026-11-04', tgl_penyerahan: '2026-11-04', kurs: 1, dtl: [dtlNP('BP-NC-02', 5550000)] }), '2026-11-03', '2026-11-03'),
    submitted(um({ id: 10, no_um: 'UM/SPCK/MKT/202611/0010', nik_pembuat: '11001', status: 'K', jenis_um: 'PB', tgl_pengajuan: '2026-11-29', tgl_jatuh_tempo: '2026-12-18',
      jumlah: 9600000, keperluan: 'Pembelian rak display dan lampu sorot showroom (PR SIPP)',
      no_bukti: 'BK/SPCK/2612/0010', tgl_bukti: '2026-12-08', tgl_penyerahan: '2026-12-08', kurs: 1,
      pr: [{ id: 1, sumber: 'SIPP', no_pr: pr[1].no_pr, tgl_pr: pr[1].tgl_pr, nm_vendor: pr[1].nm_vendor, jumlah: pr[1].jumlah, data_pr: pr[1].baris }] }), '2026-11-30', '2026-12-01'),
    // Terverifikasi (A) tetapi kiriman UM_VERIFIKASI ke Auto Journal gagal (lihat outbox): Kasbank belum bisa membuat BK.
    submitted(um({ id: 11, no_um: 'UM/SPCK/MKT/202611/0011', nik_pembuat: '11002', status: 'A', tgl_pengajuan: '2026-11-30', tgl_jatuh_tempo: '2026-12-21',
      jumlah: 2500000, keperluan: 'Perjalanan dinas pameran properti Semarang', dtl: [dtlNP('BP-NC-02', 2500000)] }), '2026-12-01', '2026-12-02'),
    // Outstanding, PJ-nya sedang menunggu verifikasi (contoh tab "PJ UM" di Verifikasi Dokumen).
    submitted(um({ id: 12, no_um: 'UM/SPCK/MKT/202611/0012', nik_pembuat: '11003', status: 'K', tgl_pengajuan: '2026-11-18', tgl_jatuh_tempo: '2026-11-27',
      jumlah: 4000000, keperluan: 'Perjalanan dinas survei lokasi event Bekasi',
      no_bukti: 'BK/SPCK/2611/0251', tgl_bukti: '2026-11-20', tgl_penyerahan: '2026-11-20', kurs: 1, tgl_posting_gl: '2026-11-21', dtl: [dtlNP('BP-NC-02', 4000000)] }), '2026-11-19', '2026-11-19'),
    // Selesai lewat BM: karyawan mengembalikan sisa dana (contoh kas masuk di laporan Transaksi).
    submitted(um({ id: 13, no_um: 'UM/SPCK/MKT/202611/0013', nik_pembuat: '11001', status: 'S', tgl_pengajuan: '2026-11-03', tgl_jatuh_tempo: '2026-11-12',
      jumlah: 4000000, keperluan: 'Konsumsi dan perlengkapan rapat koordinasi agen properti', template_cetak_id: 1,
      no_bukti: 'BK/SPCK/2611/0185', tgl_bukti: '2026-11-05', tgl_penyerahan: '2026-11-05', kurs: 1, tgl_posting_gl: '2026-11-06', dtl: [dtlNP('BP-NC-01', 4000000)] }), '2026-11-04', '2026-11-04')
  ];

  function pjDtl(urutan, plan, dpp, ppn, meterai, pph, coaPph, ket) {
    var b = budget.filter(function (x) { return x.no_budget_plan === plan; })[0];
    return { urutan: urutan, no_budget_plan: plan, budget_allocation_id: null, nm_item_budget: b.nm_item, um_pengajuan_pr_id: null, kd_jenis_biaya: null,
      no_coa: b.no_coa, kd_proyek: null, atas_nama: 'Vendor ' + urutan, no_kwitansi: 'KW-' + (100 + urutan), tgl_kwitansi: '2026-11-20',
      dpp: dpp, ppn: ppn, meterai: meterai, jumlah_akhir: dpp + ppn + meterai, pph: pph || 0, coa_pph: coaPph || null, keterangan: ket || null };
  }
  function pj(o) {
    var d = {
      id: 0, um_pengajuan_id: 0, no_um: '', nik_pembuat: '11002', nik_approver: '10010', jenis_permintaan_dana: 'UM', kd_unit: 'SPCK', kd_departemen: 'MKT',
      kd_mata_uang: 'IDR', fg_budget_monitoring: 'Y', tgl_pj: '', total_dpp: 0, total_ppn: 0, total_meterai: 0, total_pemakaian: 0, total_pph: 0, selisih: 0,
      jenis_penyelesaian: null, status: 'N', catatan_return: null, template_cetak_id: null,
      user_submit: null, tgl_submit: null, user_approve_kabag: null, tgl_approve_kabag: null, user_approve_verifikasi: null, tgl_approve_verifikasi: null,
      tgl_pajak_selesai: null, user_penyelesaian: null, tgl_penyelesaian: null, user_return: null, tgl_return: null, user_batal: null, tgl_batal: null,
      cb_transaksi_id: null, no_bukti: null, tgl_bukti: null, tgl_penyerahan: null, tgl_posting_gl: null, um_jmu_id: null, tgl_sinkron_terakhir: null,
      created_by: o.nik_pembuat || '11002', dtl: []
    };
    for (var k in o) d[k] = o[k];
    d.dtl.forEach(function (l) {
      d.total_dpp += l.dpp; d.total_ppn += l.ppn; d.total_meterai += l.meterai; d.total_pph += l.pph;
    });
    d.total_pemakaian = d.total_dpp + d.total_ppn + d.total_meterai;
    var u = umList.filter(function (x) { return x.id === d.um_pengajuan_id; })[0];
    d.no_um = u.no_um;
    d.nik_pemohon = o.nik_pemohon || u.nik_pemohon; // PJ mengikuti pemohon UM (sebelumnya kosong)
    d.selisih = u.jumlah - d.total_pemakaian;
    d.created_at = ts(d.tgl_pj);
    return d;
  }
  var pjList = [
    submitted(pj({ id: 1, um_pengajuan_id: 7, status: 'A0', tgl_pj: '2026-11-30', dtl: [pjDtl(1, 'BP-NC-03', 5000000, 550000, 0, 0, null, 'Cat dan perbaikan partisi')] })),
    submitted(pj({ id: 2, um_pengajuan_id: 8, nik_pembuat: '11003', status: 'P', tgl_pj: '2026-11-27', tgl_pajak_selesai: ts('2026-12-02', '15:00:00'),
      dtl: [pjDtl(1, 'BP-NC-03', 6000000, 660000, 0, 120000, '2102.003', 'Rak display'), pjDtl(2, 'BP-NC-03', 3000000, 330000, 10000, 60000, '2102.003', 'Pemasangan lampu')] }),
      '2026-11-28', '2026-11-30'),
    submitted(pj({ id: 3, um_pengajuan_id: 9, status: 'S', tgl_pj: '2026-11-10', jenis_penyelesaian: 'JMU', um_jmu_id: 1,
      user_penyelesaian: '10020', tgl_penyelesaian: ts('2026-11-17', '10:00:00'), tgl_pajak_selesai: ts('2026-11-14', '10:00:00'), tgl_posting_gl: '2026-11-18',
      dtl: [pjDtl(1, 'BP-NC-02', 5000000, 550000, 0, 100000, '2102.003', 'Tiket dan akomodasi')] }), '2026-11-11', '2026-11-12'),
    submitted(pj({ id: 4, um_pengajuan_id: 12, nik_pembuat: '11003', status: 'A1', tgl_pj: '2026-11-28',
      dtl: [pjDtl(1, 'BP-NC-02', 2500000, 275000, 0, 0, null, 'Tiket pesawat dan hotel'), pjDtl(2, 'BP-NC-02', 900000, 0, 10000, 0, null, 'Transportasi lokal')] }), '2026-11-29'),
    submitted(pj({ id: 5, um_pengajuan_id: 13, nik_pembuat: '11001', status: 'S', tgl_pj: '2026-11-12', jenis_penyelesaian: 'BM', template_cetak_id: 1,
      user_penyelesaian: '10020', tgl_penyelesaian: ts('2026-11-18', '10:00:00'), tgl_pajak_selesai: ts('2026-11-17', '09:00:00'),
      no_bukti: 'BM/SPCK/2611/0041', tgl_bukti: '2026-11-19', tgl_penyerahan: '2026-11-19', tgl_posting_gl: '2026-11-20',
      dtl: [pjDtl(1, 'BP-NC-01', 2800000, 308000, 0, 0, null, 'Konsumsi rapat 40 orang'), pjDtl(2, 'BP-NC-01', 400000, 44000, 0, 0, null, 'Perlengkapan rapat')] }),
      '2026-11-13', '2026-11-14'),
    pj({ id: 6, um_pengajuan_id: 3, nik_pembuat: '11001', status: 'X', tgl_pj: '2026-11-18', user_batal: '11001', tgl_batal: ts('2026-11-19', '08:45:00'),
      dtl: [pjDtl(1, 'BP-NC-01', 9000000, 990000, 10000, 0, null, 'Cetak materi promosi (salah input, dibuat ulang)')] })
  ];

  var jmuList = [{
    id: 1, no_jmu: 'JMU/0001/11', kd_unit: 'SPCK', periode: '202611', tgl_jmu: '2026-11-17', kd_mata_uang: 'IDR', kurs: 1,
    keterangan: 'Penyelesaian UM/SPCK/MKT/202611/0009 (selisih 0)', pj_id: 3, um_pengajuan_id: 9, template_cetak_id: null,
    no_bukti_gl: 'GL/2611/0188', tgl_posting_gl: '2026-11-18', created_at: ts('2026-11-17', '10:00:00'), created_by: '10020',
    dtl: [
      { urutan: 1, no_coa: '1105.002', nama_perkiraan: 'Uang Muka Karyawan', debet: 0, kredit: 5550000, keterangan: 'UM/SPCK/MKT/202611/0009' },
      { urutan: 2, no_coa: '6102.001', nama_perkiraan: 'Biaya Perjalanan Dinas', debet: 5550000, kredit: 0, keterangan: 'DPP + PPN + meterai' },
      { urutan: 3, no_coa: '2102.003', nama_perkiraan: 'Utang PPh Pasal 23', debet: 0, kredit: 100000, keterangan: 'PPh baris 1 (COA dari hasil Pengecekan Pajak)' },
      { urutan: 4, no_coa: '6102.001', nama_perkiraan: 'Biaya Perjalanan Dinas', debet: 100000, kredit: 0, keterangan: 'Pasangan PPh baris 1' }
    ]
  }];

  function fppDtl(urutan, jenis, dpp, ppn, meterai, ket) {
    var jb = jenisBiaya.filter(function (x) { return x.kd_jenis_biaya === jenis; })[0];
    var bp = budget.filter(function (x) { return x.no_budget_plan === (jenis === 'JB03' ? 'BP-NC-01' : 'BP-NC-03'); })[0]; // seed unit ber-Budget Monitoring: baris FPP wajib berisi item budget
    return { urutan: urutan, no_budget_plan: bp.no_budget_plan, budget_allocation_id: null, nm_item_budget: bp.nm_item, kd_jenis_biaya: jenis, no_coa: bp.no_coa,
      kd_proyek: null, atas_nama: 'Supplier ' + urutan, nik_natura: null, no_faktur: 'INV-' + (500 + urutan), tgl_faktur: '2026-11-20',
      dpp: dpp, ppn: ppn, meterai: meterai, pph: 0, jumlah_akhir: dpp + ppn + meterai, keterangan: ket || null };
  }
  function fpp(o) {
    var d = {
      id: 0, no_fpp: '', kd_unit: 'SPCK', kd_lokasi: 'SCG', kd_departemen: 'MKT', nik_pembuat: '11001', nik_pemohon: '11001', nik_approver: '10010',
      jenis_permintaan_dana: 'UM', jenis_fpp: 'B', fg_budget_monitoring: 'Y', tgl_budget_lengkap: null, user_budget_lengkap: null, tgl_fpp: '', kd_mata_uang: 'IDR', kurs: null, natura: false, cek_pajak: true, keterangan: '',
      total_dpp: 0, total_ppn: 0, total_meterai: 0, total_pph: 0, jumlah_akhir: 0, status: 'N', catatan_return: null, template_cetak_id: null,
      user_submit: null, tgl_submit: null, user_approve_kabag: null, tgl_approve_kabag: null, user_approve_verifikasi: null, tgl_approve_verifikasi: null,
      tgl_pajak_selesai: null, user_return: null, tgl_return: null, user_batal: null, tgl_batal: null,
      cb_transaksi_id: null, no_bukti: null, tgl_bukti: null, tgl_penyerahan: null, tgl_posting_gl: null, tgl_sinkron_terakhir: null,
      created_by: o.nik_pembuat || '11001', dtl: []
    };
    for (var k in o) d[k] = o[k];
    d.nik_pemohon = o.nik_pemohon || d.nik_pembuat;
    d.dtl.forEach(function (l) { d.total_dpp += l.dpp; d.total_ppn += l.ppn; d.total_meterai += l.meterai; d.total_pph += l.pph; d.jumlah_akhir += l.jumlah_akhir; });
    d.created_at = ts(d.tgl_fpp);
    return d;
  }
  var fppList = [
    submitted(fpp({ id: 1, no_fpp: 'FPP/SPCK/2026/11/0001', nik_pembuat: '11002', status: 'A0', tgl_fpp: '2026-11-30', keterangan: 'Pembayaran jasa fotografi dan videografi launching',
      dtl: [fppDtl(1, 'JB04', 6000000, 660000, 0, 'Jasa fotografi'), fppDtl(2, 'JB03', 1000000, 110000, 0, 'Konsumsi tim produksi')] })),
    submitted(fpp({ id: 2, no_fpp: 'FPP/SPCK/2026/11/0002', nik_pembuat: '11003', status: 'P0', tgl_fpp: '2026-11-27', keterangan: 'Pembayaran perbaikan AC kantor pemasaran',
      dtl: [fppDtl(1, 'JB04', 10000000, 1100000, 10000, 'Servis dan penggantian kompresor')] }), '2026-11-28', '2026-11-30'),
    // Contoh FPP milik Pengaju (11001): selesai (dana sudah dibayar, ada PPh), menunggu verifikasi, dan draft.
    submitted(fpp({ id: 3, no_fpp: 'FPP/SPCK/2026/11/0003', status: 'S', tgl_fpp: '2026-11-10', keterangan: 'Pembayaran sewa sound system dan panggung open house Cluster Nava',
      template_cetak_id: 1, tgl_pajak_selesai: ts('2026-11-13', '10:00:00'), no_bukti: 'BK/SPCK/2611/0221', tgl_bukti: '2026-11-16', tgl_penyerahan: '2026-11-16',
      tgl_posting_gl: '2026-11-17', tgl_sinkron_terakhir: ts('2026-12-11', '08:00:00'),
      dtl: [(function () { var l = fppDtl(1, 'JB04', 12000000, 1320000, 10000, 'Sewa sound system 2 hari'); l.pph = 240000; l.atas_nama = 'CV Gema Suara'; l.no_faktur = 'INV-2611-088'; return l; })(),
        (function () { var l = fppDtl(2, 'JB03', 2500000, 275000, 0, 'Konsumsi pengunjung open house'); l.atas_nama = 'Dapur Nusantara'; l.no_faktur = 'INV-2611-102'; return l; })()] }),
      '2026-11-11', '2026-11-12'),
    submitted(fpp({ id: 4, no_fpp: 'FPP/SPCK/2026/11/0004', status: 'A1', tgl_fpp: '2026-11-26', keterangan: 'Pembayaran desain dan cetak brosur Cluster Nava',
      dtl: [(function () { var l = fppDtl(1, 'JB04', 4500000, 495000, 10000, 'Desain dan cetak 2.000 brosur'); l.atas_nama = 'PT Cetak Prima'; return l; })()] }), '2026-11-27'),
    fpp({ id: 5, no_fpp: 'FPP/SPCK/2026/11/0005', status: 'N', tgl_fpp: '2026-11-29', keterangan: 'Pembayaran langganan iklan media sosial Desember',
      dtl: [(function () { var l = fppDtl(1, 'JB04', 3000000, 330000, 0, 'Iklan media sosial 1 bulan'); l.atas_nama = 'PT Digital Kreasi'; return l; })()] }),
    fpp({ id: 6, no_fpp: 'FPP/SPCK/2026/11/0006', status: 'X', tgl_fpp: '2026-11-20', keterangan: 'Pembayaran sewa tenda acara (dibatalkan, acara ditunda)',
      user_batal: '11001', tgl_batal: ts('2026-11-21', '10:30:00'),
      dtl: [(function () { var l = fppDtl(1, 'JB04', 7500000, 825000, 10000, 'Sewa tenda 3 hari'); l.atas_nama = 'CV Tenda Jaya'; return l; })()] })
  ];

  // Contoh UM jenis Event: budget ditarik dari alokasi event (bm_budget_allocation).
  umList.push(submitted(um({ id: 14, no_um: 'UM/SPCK/MKT/202611/0014', nik_pembuat: '11003', status: 'A1', jenis_permintaan_dana: 'EV', tgl_pengajuan: '2026-11-28',
    jumlah: 12000000, keperluan: 'Uang muka pelunasan vendor sirkus & aktivasi Event JFFF 2026',
    dtl: [dtlEV('BA-JFFF-02', 12000000, 'Pelunasan termin akhir vendor aktivasi')] }), '2026-11-30'));
  // Jatuh tempo baru terisi saat Finance menyerahkan dana: UM yang belum diserahkan tidak punya jatuh tempo.
  umList.forEach(function (d) { if (!d.tgl_penyerahan) d.tgl_jatuh_tempo = null; });

  // Contoh FPP jenis Event (alokasi event) dan FPP Budget Menyusul (baris memakai jenis biaya; item budget dilengkapi kemudian).
  (function () {
    function ev(urutan, id, dpp, ppn, ket, atas) {
      var a = alokasi.filter(function (x) { return x.budget_allocation_id === id; })[0], l = fppDtl(urutan, 'JB03', dpp, ppn, 0, ket);
      l.no_budget_plan = a.no_budget_plan; l.budget_allocation_id = id; l.nm_item_budget = a.nm_event; l.no_coa = a.no_coa; l.atas_nama = atas; return l;
    }
    function bm(urutan, jenis, dpp, ppn, ket, atas) {
      var jb = jenisBiaya.filter(function (x) { return x.kd_jenis_biaya === jenis; })[0], l = fppDtl(urutan, jenis, dpp, ppn, 0, ket);
      l.no_budget_plan = null; l.budget_allocation_id = null; l.nm_item_budget = null; l.no_coa = jb.no_coa; l.atas_nama = atas; return l;
    }
    fppList.push(
      submitted(fpp({ id: 7, no_fpp: 'FPP/SPCK/2026/11/0007', status: 'K0', jenis_permintaan_dana: 'EV', tgl_fpp: '2026-11-24', cek_pajak: false,
        keterangan: 'Pembayaran pelunasan tenant & dekor Bazaar UMKM 2026',
        dtl: [ev(1, 'BA-BZR-01', 8000000, 880000, 'Pelunasan dekor area tenant', 'CV Dekorindo Kreasi')] }), '2026-11-25', '2026-11-26'),
      submitted(fpp({ id: 8, no_fpp: 'FPP/SPCK/2026/11/0008', status: 'S', jenis_fpp: 'BM', tgl_fpp: '2026-11-12',
        keterangan: 'Pembayaran darurat perbaikan genset kantor pemasaran (budget menyusul)', tgl_pajak_selesai: ts('2026-11-14', '10:00:00'),
        no_bukti: 'BK/SPCK/2611/0230', tgl_bukti: '2026-11-17', tgl_penyerahan: '2026-11-17', tgl_posting_gl: '2026-11-18',
        dtl: [bm(1, 'JB04', 6500000, 715000, 'Perbaikan genset dan ganti aki', 'CV Daya Teknik')] }), '2026-11-13', '2026-11-13'),
      submitted(fpp({ id: 9, no_fpp: 'FPP/SPCK/2026/11/0009', status: 'S', jenis_fpp: 'BM', tgl_fpp: '2026-11-05',
        keterangan: 'Pembayaran sewa kendaraan operasional mendadak (budget menyusul, sudah dilengkapi)', tgl_pajak_selesai: ts('2026-11-07', '10:00:00'),
        no_bukti: 'BK/SPCK/2611/0198', tgl_bukti: '2026-11-09', tgl_penyerahan: '2026-11-09', tgl_posting_gl: '2026-11-10',
        tgl_budget_lengkap: ts('2026-11-20', '09:00:00'), user_budget_lengkap: '11001',
        dtl: [(function () { var l = bm(1, 'JB02', 3000000, 330000, 'Sewa mobil 3 hari', 'PT Trans Sewa'); var b = budget.filter(function (x) { return x.no_budget_plan === 'BP-NC-02'; })[0];
          l.no_budget_plan = b.no_budget_plan; l.nm_item_budget = b.nm_item; return l; })()] }), '2026-11-06', '2026-11-06')
    );
  })();

  // ---------- riwayat ----------
  var riwayat = [];
  function rw(tipe, id, aksi, dari, ke, by, tgl, catatan, sumber) {
    riwayat.push({ id: riwayat.length + 1, dokumen_tipe: tipe, dokumen_id: id, aksi: aksi, status_dari: dari, status_ke: ke, catatan: catatan || null,
      sumber: sumber || 'UM', created_at: tgl, created_by: by });
  }
  function jejak(tipe, d, rute) {
    rw(tipe, d.id, 'SIMPAN', null, 'N', d.nik_pembuat, d.created_at);
    if (d.tgl_submit) rw(tipe, d.id, 'AJUKAN', 'N', 'A0', d.user_submit, d.tgl_submit);
    if (d.tgl_approve_kabag) rw(tipe, d.id, 'APPROVE', 'A0', 'A1', d.user_approve_kabag, d.tgl_approve_kabag);
    if (d.tgl_approve_verifikasi) rw(tipe, d.id, 'APPROVE', 'A1', rute, d.user_approve_verifikasi, d.tgl_approve_verifikasi);
  }
  umList.forEach(function (d) {
    jejak('UM', d, 'A');
    if (d.status === 'K' || d.status === 'S') {
      rw('UM', d.id, 'BK_DIBUAT', 'A', 'K0', 'KASBANK', ts(d.tgl_bukti, '09:30:00'), d.no_bukti, 'KASBANK');
      rw('UM', d.id, 'PENYERAHAN', 'K0', 'K', 'KASBANK', ts(d.tgl_penyerahan, '13:00:00'), d.no_bukti, 'KASBANK');
    }
    if (d.status === 'RT') rw('UM', d.id, 'RETURN', 'A0', 'RT', '10010', ts('2026-11-21', '09:15:00'), d.catatan_return);
    if (d.status === 'X') rw('UM', d.id, 'BATAL', 'N', 'X', d.nik_pembuat, ts('2026-11-13', '08:30:00'));
    if (d.status === 'S') rw('UM', d.id, 'PENYELESAIAN', 'K', 'S', '10020', ts('2026-11-17', '10:00:00'), 'PJ selesai');
  });
  pjList.forEach(function (d) {
    jejak('PJ', d, 'P0');
    if (d.tgl_pajak_selesai) rw('PJ', d.id, 'PAJAK_SELESAI', 'P0', 'P', 'PAJAK', d.tgl_pajak_selesai, null, 'PAJAK');
    if (d.status === 'S' && d.jenis_penyelesaian === 'JMU') rw('PJ', d.id, 'PENYELESAIAN', 'P', 'S', d.user_penyelesaian, d.tgl_penyelesaian, 'JMU/0001/11');
    if (d.status === 'S' && d.jenis_penyelesaian !== 'JMU') {
      rw('PJ', d.id, 'PENYELESAIAN', 'P', 'K0', d.user_penyelesaian, d.tgl_penyelesaian, d.jenis_penyelesaian);
      rw('PJ', d.id, 'BK_DIBUAT', 'K0', 'K0', 'KASBANK', ts(d.tgl_bukti, '09:30:00'), d.no_bukti, 'KASBANK');
      rw('PJ', d.id, 'PENYERAHAN', 'K0', 'S', 'KASBANK', ts(d.tgl_penyerahan, '13:00:00'), d.no_bukti, 'KASBANK');
    }
    if (d.status === 'X') rw('PJ', d.id, 'BATAL', 'N', 'X', d.user_batal, d.tgl_batal);
  });
  fppList.forEach(function (d) {
    jejak('FPP', d, d.cek_pajak === false ? 'K0' : 'P0');
    if (d.tgl_pajak_selesai) rw('FPP', d.id, 'PAJAK_SELESAI', 'P0', 'K0', 'PAJAK', d.tgl_pajak_selesai, null, 'PAJAK');
    if (d.no_bukti) rw('FPP', d.id, 'BK_DIBUAT', 'K0', 'K0', 'KASBANK', ts(d.tgl_bukti, '09:30:00'), d.no_bukti, 'KASBANK');
    if (d.tgl_penyerahan) rw('FPP', d.id, 'PENYERAHAN', 'K0', 'S', 'KASBANK', ts(d.tgl_penyerahan, '13:00:00'), d.no_bukti, 'KASBANK');
    if (d.tgl_posting_gl) rw('FPP', d.id, 'POSTING_GL', 'S', 'S', 'KASBANK', ts(d.tgl_posting_gl, '16:00:00'), d.no_bukti, 'KASBANK');
    if (d.status === 'X') rw('FPP', d.id, 'BATAL', 'N', 'X', d.user_batal, d.tgl_batal, null, 'FPP');
    if (d.tgl_budget_lengkap) rw('FPP', d.id, 'LENGKAPI_BUDGET', d.status, d.status, d.user_budget_lengkap, d.tgl_budget_lengkap, d.dtl.map(function (l) { return l.nm_item_budget; }).join('; '), 'FPP');
  });
  // Contoh Perpanjangan UM dan Ubah Kepemilikan.
  var perpanjangan = [{ id: 1, um_pengajuan_id: 4, tgl_jatuh_tempo_lama: '2026-12-14', tgl_jatuh_tempo_baru: '2026-12-21',
    alasan: 'Jadwal studi banding diundur satu minggu oleh pihak tuan rumah.', created_at: ts('2026-12-10', '09:20:00'), created_by: '11001' }];
  rw('UM', 4, 'PERPANJANGAN', 'K', 'K', '11001', ts('2026-12-10', '09:20:00'), perpanjangan[0].alasan);
  rw('UM', 8, 'UBAH_KEPEMILIKAN', 'K', 'K', '10030', ts('2026-11-24', '11:00:00'), 'Eko Wijaya → Fani Rahayu: Eko dimutasi ke proyek lain, pekerjaan dilanjutkan Fani.');
  rw('JMU', 1, 'SIMPAN', null, null, '10020', ts('2026-11-17', '10:00:00'));

  // ---------- pemakaian budget (bm_budget_usage) ----------
  var usage = [];
  umList.forEach(function (d) {
    if (d.jenis_um !== 'NP' || d.fg_budget_monitoring !== 'Y' || d.status === 'X' || d.status === 'N') return;
    d.dtl.forEach(function (l) {
      usage.push({ row_id: usage.length + 1, no_budget_plan: l.no_budget_plan, budget_allocation_id: l.budget_allocation_id || null,
        doc_app: 'UM', doc_type: 'UM', doc_no: d.no_um, harga_total: l.jumlah });
    });
  });
  // Realisasi alokasi JFFF dari aplikasi lain, sama dengan Kartu Kontrol Alokasi di mockup BM (total 120 jt, sisa 330 jt sebelum UM/FPP).
  [['BA-JFFF-01', 'BP-EV-01', 'BU', 'BU-2026-000118', 20000000], ['BA-JFFF-02', 'BP-EV-02', 'BE', 'BE-2026-000204', 50000000], ['BA-JFFF-03', 'BP-EV-03', 'FA', 'FA-2026-000377', 50000000]]
    .forEach(function (r) { usage.push({ row_id: 0, no_budget_plan: r[1], budget_allocation_id: r[0], doc_app: 'Event', doc_type: r[2], doc_no: r[3], harga_total: r[4] }); });
  // UM yang sudah Selesai: usage UM sudah diganti usage PJUM dari baris PJ.
  usage = usage.filter(function (x) { return !umList.some(function (d) { return d.status === 'S' && x.doc_type === 'UM' && x.doc_no === d.no_um; }); });
  pjList.forEach(function (p) {
    if (p.status !== 'S' || p.fg_budget_monitoring !== 'Y') return;
    p.dtl.forEach(function (l) {
      usage.push({ row_id: usage.length + 1, no_budget_plan: l.no_budget_plan, budget_allocation_id: l.budget_allocation_id || null,
        doc_app: 'UM', doc_type: 'PJUM', doc_no: p.no_um, harga_total: l.dpp + l.ppn + l.meterai });
    });
  });
  usage.forEach(function (x, i) { x.row_id = i + 1; });
  // FPP yang sudah diajukan (bukan N/X) sudah menulis usage FPP per baris.
  fppList.forEach(function (d) {
    if (d.fg_budget_monitoring !== 'Y' || d.status === 'X' || d.status === 'N' || (d.jenis_fpp === 'BM' && !d.tgl_budget_lengkap)) return;
    d.dtl.forEach(function (l) {
      usage.push({ row_id: usage.length + 1, no_budget_plan: l.no_budget_plan, budget_allocation_id: l.budget_allocation_id || null,
        doc_app: 'FPP', doc_type: 'FPP', doc_no: d.no_fpp, harga_total: l.jumlah_akhir });
    });
  });

  var penomoran = [
    { jenis_dokumen: 'UM', kd_unit: 'SPCK', kd_departemen: 'MKT', periode: '202611', nomor_terakhir: 14, updated_at: ts('2026-11-25') },
    { jenis_dokumen: 'FPP', kd_unit: 'SPCK', kd_departemen: '-', periode: '202611', nomor_terakhir: 9, updated_at: ts('2026-11-30') },
    { jenis_dokumen: 'JMU', kd_unit: 'SPCK', kd_departemen: '-', periode: '202611', nomor_terakhir: 1, updated_at: ts('2026-11-17') }
  ];

  var cetakLog = [
    { id: 1, dokumen_tipe: 'UM', dokumen_id: 3, template_cetak_id: 1, cetakan_ke: 1, created_at: ts('2026-11-06', '15:00:00'), created_by: '11001' },
    { id: 2, dokumen_tipe: 'UM', dokumen_id: 9, template_cetak_id: 1, cetakan_ke: 1, created_at: ts('2026-11-02', '15:00:00'), created_by: '11002' }
  ];

  // Satu kiriman gagal sebagai contoh status galat (kartu "Outbox gagal", halaman Sinkronisasi).
  var outbox = [{
    id: 1, dokumen_tipe: 'UM', dokumen_id: 11, tujuan: 'AJ', kejadian: 'UM_VERIFIKASI', idempotency_key: 'UM:11:UM_VERIFIKASI:1',
    payload: { voucher_app: 'UM', voucher_tipe: 'UM', voucher_no: 'UM/SPCK/MKT/202611/0011', voucher_key: '11:UM_VERIFIKASI:1', fg_destination: 'TAX', fg_pph: 'N', fg_bank: 'Y',
      kd_unit: 'SPCK', nik_pemohon: '11002', kd_mata_uang: 'IDR', jumlah: 2500000 },
    status: 'E', percobaan: 3, error_terakhir: 'Timeout menghubungi layanan Auto Journal (HTTP 504).', hasil_ref: null,
    created_at: ts('2026-12-02', '14:05:00'), terkirim_at: null
  }];
  // Kiriman yang sudah sukses (status Y) sebagai contoh di Sinkronisasi / Simulasi.
  function terkirim(tipe, doc, kejadian, voucherTipe, flag, tgl, ref) {
    outbox.push({ id: outbox.length + 1, dokumen_tipe: tipe, dokumen_id: doc.id, tujuan: 'AJ', kejadian: kejadian, idempotency_key: tipe + ':' + doc.id + ':' + kejadian + ':1',
      payload: { voucher_app: tipe === 'FPP' ? 'FPP' : 'UM', voucher_tipe: voucherTipe, voucher_no: doc.no_um || doc.no_fpp || doc.no_jmu, voucher_key: doc.id + ':' + kejadian + ':1',
        fg_destination: flag[0], fg_pph: flag[1], fg_bank: flag[2], kd_unit: doc.kd_unit, kd_mata_uang: doc.kd_mata_uang, jumlah: doc.jumlah || doc.jumlah_akhir || doc.total_pemakaian },
      status: 'Y', percobaan: 1, error_terakhir: null, hasil_ref: ref, created_at: ts(tgl, '14:00:00'), terkirim_at: ts(tgl, '14:00:05') });
  }
  umList.forEach(function (d) { if (d.tgl_approve_verifikasi && d.status !== 'A') terkirim('UM', d, 'UM_VERIFIKASI', 'UM', ['TAX', 'N', 'Y'], d.tgl_approve_verifikasi.slice(0, 10), 'AJ-V-' + (1000 + d.id)); });
  pjList.forEach(function (d) { if (d.tgl_approve_verifikasi) terkirim('PJ', d, 'PJ_VERIFIKASI', 'PJUM', ['TAX', 'Y', 'Y'], d.tgl_approve_verifikasi.slice(0, 10), 'AJ-V-' + (2000 + d.id)); });
  fppList.forEach(function (d) { if (d.tgl_approve_verifikasi) terkirim('FPP', d, 'FPP_VERIFIKASI', 'FPP', ['TAX', 'Y', 'Y'], d.tgl_approve_verifikasi.slice(0, 10), 'AJ-V-' + (3000 + d.id)); });
  terkirim('UM', jmuList[0], 'PJ_JMU', 'JMU', ['GL', 'N', 'N'], '2026-11-17', 'AJ-J-0001');

  var seq = { um: umList.length, pj: pjList.length, fpp: fppList.length, jmu: jmuList.length, riwayat: riwayat.length, outbox: outbox.length, usage: usage.length, cetakLog: cetakLog.length, perpanjangan: perpanjangan.length, umpr: 1 };

  return {
    versi: 4,
    today: TODAY,
    peranUser: { Pengaju: '11001', Kabag: '10010', Verifikator: '10020', Admin: '10030' },
    db: {
      um: umList, pj: pjList, fpp: fppList, jmu: jmuList, riwayat: riwayat, penomoran: penomoran, usage: usage,
      cetakLog: cetakLog, outbox: outbox, perpanjangan: perpanjangan,
      master: { unit: unit, departemen: departemen, karyawan: karyawan, hakApprove: hakApprove, limit: limit, budget: budget, alokasi: alokasi, alokasiEvent: alokasiEvent, alokasiUnit: alokasiUnit,
        pr: pr, jenisBiaya: jenisBiaya, umUserDepartemen: umUserDepartemen, fppUserDepartemen: fppUserDepartemen, template: template, kurs: kurs, konfig: konfig },
      meta: { today: TODAY, seq: seq }
    }
  };
});
