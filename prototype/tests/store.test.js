'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../assets/proto/store.js');

test.beforeEach(() => { P.init(); P.reset(); P.setToday('2026-12-11'); P.setPeran('Pengaju'); P.setFlagBM(true); });

const budgetLine = { no_budget_plan: 'BP-NC-01', jumlah: 2_000_000 };
const umNP = (jumlah, extra) => ({
  kd_unit: 'SPCK', kd_departemen: 'MKT', nik_pemohon: '11001', nik_approver: '10010',
  jenis_permintaan_dana: 'UM', jenis_um: 'NP', tgl_pengajuan: '2026-12-11', tgl_jatuh_tempo: '2026-12-18',
  kd_mata_uang: 'IDR', jumlah, keperluan: 'Uji coba', dtl: [{ ...budgetLine, jumlah }], ...extra
});
const get = (id) => P.db().um.find((u) => u.id === id);
function ajukan(draft) {
  const s = P.simpanUM(draft);
  if (!s.ok) return { ...s, error: s.errors.join('; ') };
  const a = P.aksi('UM', s.id, 'AJUKAN');
  return { ...s, ...a };
}

test('nomor UM berurutan per unit/dept/bulan', () => {
  assert.equal(P.nextNo('UM', { kd_unit: 'SPCK', kd_departemen: 'MKT', tgl: '2026-12-11' }), 'UM/SPCK/MKT/202612/0001');
  assert.equal(P.nextNo('UM', { kd_unit: 'SPCK', kd_departemen: 'MKT', tgl: '2026-12-20' }), 'UM/SPCK/MKT/202612/0002');
  assert.equal(P.nextNo('UM', { kd_unit: 'SPCK', kd_departemen: 'MKT', tgl: '2027-01-02' }), 'UM/SPCK/MKT/202701/0001');
  assert.equal(P.nextNo('FPP', { kd_unit: 'SPCK', tgl: '2026-12-11' }), 'FPP/SPCK/2026/12/0001');
  assert.equal(P.nextNo('JMU', { kd_unit: 'SPCK', tgl: '2026-12-11' }), 'JMU/0001/12');
});

test('alur UM: N→A0→A1→A, peran salah ditolak', () => {
  const { id } = P.simpanUM(umNP(1_000_000));
  assert.equal(get(id).status, 'N');
  assert.equal(P.aksi('UM', id, 'APPROVE').ok, false); // masih N
  P.setPeran('Pengaju'); assert.ok(P.aksi('UM', id, 'AJUKAN').ok); assert.equal(get(id).status, 'A0');
  P.setPeran('Pengaju'); assert.equal(P.aksi('UM', id, 'APPROVE').ok, false); // bukan Kabag
  P.setPeran('Kabag'); assert.ok(P.aksi('UM', id, 'APPROVE').ok); assert.equal(get(id).status, 'A1');
  assert.equal(get(id).user_approve_kabag, '10010');
  P.setPeran('Verifikator'); assert.ok(P.aksi('UM', id, 'APPROVE').ok); assert.equal(get(id).status, 'A');
  assert.equal(get(id).user_approve_verifikasi, '10020');
  assert.ok(P.db().outbox.some((o) => o.dokumen_id === id && o.tujuan === 'AJ' && o.kejadian === 'UM_VERIFIKASI'));
  assert.deepEqual(P.db().riwayat.filter((r) => r.dokumen_tipe === 'UM' && r.dokumen_id === id).map((r) => r.status_ke), ['N', 'A0', 'A1', 'A']);
});

test('Return wajib alasan; ajukan ulang tetap nomor sama & usage tidak dobel', () => {
  const { id, no_um } = ajukan(umNP(2_000_000));
  P.setPeran('Kabag');
  assert.equal(P.aksi('UM', id, 'RETURN', { catatan: '' }).ok, false);
  assert.ok(P.aksi('UM', id, 'RETURN', { catatan: 'lampiran kurang' }).ok);
  assert.equal(get(id).status, 'RT');
  P.setPeran('Pengaju'); P.simpanUM({ ...get(id), jumlah: 1_500_000, dtl: [{ ...budgetLine, jumlah: 1_500_000 }] });
  assert.ok(P.aksi('UM', id, 'AJUKAN').ok);
  assert.equal(get(id).no_um, no_um);
  assert.equal(P.db().usage.filter((u) => u.doc_no === no_um).reduce((s, u) => s + u.harga_total, 0), 1_500_000);
  // riwayat memuat kedua siklus
  assert.equal(P.db().riwayat.filter((r) => r.dokumen_tipe === 'UM' && r.dokumen_id === id && r.aksi === 'AJUKAN').length, 2);
  assert.equal(get(id).catatan_return, null);
});

test('limit per mata uang memblokir', () => {
  P.setPeran('Pengaju');
  const r = ajukan({ ...umNP(100), kd_mata_uang: 'USD' });
  assert.equal(r.ok, false); assert.match(r.error, /limit/i);
  assert.ok(ajukan(umNP(1_000_000)).ok); // IDR masih boleh
  const li = P.limitInfo('11001', 'USD');
  assert.equal(li.maks_qty, 1);
  assert.equal(li.belum.qty + li.jatuh_tempo.qty, 1);
  assert.equal(li.belum.jumlah + li.jatuh_tempo.jumlah, 2000);
  assert.equal(li.saldo.qty, 0);
  const idr = P.limitInfo('11001', 'IDR');
  assert.equal(idr.jatuh_tempo.qty, 1); assert.equal(idr.jatuh_tempo.jumlah, 10_000_000); // seed UM IDR jatuh tempo, tidak tercampur USD
  assert.equal(idr.belum.qty, 2); assert.equal(idr.belum.jumlah, 10_600_000); // seed UM PB 9.600.000 (belum jatuh tempo) + 1.000.000 baru
});

test('melebihi sisa budget diblokir; BM=N tidak cek budget', () => {
  const sisa = P.sisaBudget({ no_budget_plan: 'BP-NC-04' });
  assert.equal(sisa, 10_000_000);
  const r = ajukan(umNP(15_000_000, { dtl: [{ no_budget_plan: 'BP-NC-04', jumlah: 15_000_000 }] }));
  assert.equal(r.ok, false); assert.match(r.error, /budget/i);
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }), sisa);
  P.setFlagBM(false);
  const r2 = ajukan(umNP(15_000_000, { dtl: undefined }));
  assert.equal(r2.ok, true, r2.error);
  assert.equal(get(r2.id).fg_budget_monitoring, 'N');
  assert.equal(P.db().usage.filter((u) => u.doc_no === r2.no_um).length, 0);
});

test('flag BM tersalin di dokumen; toggle belakangan tidak mengubah dokumen yang ada', () => {
  const { id } = P.simpanUM(umNP(1_000_000));
  assert.equal(get(id).fg_budget_monitoring, 'Y');
  P.setFlagBM(false);
  assert.ok(P.simpanUM({ ...get(id), jumlah: 1_000_000 }).ok);
  assert.equal(get(id).fg_budget_monitoring, 'Y');
  assert.ok(P.aksi('UM', id, 'AJUKAN').ok);
  assert.equal(P.db().usage.filter((u) => u.doc_no === get(id).no_um).length, 1);
});

test('IDR desimal ditolak; USD 2 desimal boleh', () => {
  const r = P.simpanUM(umNP(1000.5));
  assert.equal(r.ok, false); assert.match(r.errors.join(' '), /bilangan bulat/);
  const u = P.simpanUM(umNP(10.25, { kd_mata_uang: 'USD', dtl: [{ ...budgetLine, jumlah: 10.25 }] }));
  assert.equal(u.ok, true, u.errors && u.errors.join());
});

test('batal hanya dari N/A0/RT dan menghapus usage', () => {
  const a = ajukan(umNP(1_000_000));
  P.setPeran('Kabag'); P.aksi('UM', a.id, 'APPROVE'); // A1
  P.setPeran('Pengaju');
  const bad = P.aksi('UM', a.id, 'BATAL');
  assert.equal(bad.ok, false); assert.equal(get(a.id).status, 'A1');
  const b = ajukan(umNP(1_000_000));
  assert.ok(P.db().usage.some((u) => u.doc_no === b.no_um));
  assert.ok(P.aksi('UM', b.id, 'BATAL').ok);
  assert.equal(get(b.id).status, 'X'); assert.equal(get(b.id).user_batal, '11001');
  assert.equal(P.db().usage.some((u) => u.doc_no === b.no_um), false);
  assert.equal(get(b.id).no_um, b.no_um); // nomor tetap tersimpan
});

test('UM Pembelian wajib PR dan tidak menulis usage', () => {
  const base = umNP(5_000_000, { jenis_um: 'PB', dtl: [] });
  const r = P.simpanUM(base);
  assert.equal(r.ok, false); assert.match(r.errors.join(' '), /PR/);
  const s = ajukan({ ...base, pr: [{ sumber: 'SIPP', no_pr: 'PR/SPCK/2026/12/0003' }] });
  assert.equal(s.ok, true, s.error);
  assert.equal(P.db().usage.filter((u) => u.doc_no === s.no_um).length, 0);
  assert.equal(get(s.id).pr[0].nm_vendor, 'CV Bina Interior');
});

test('langkah tidak berurutan ditolak dengan pesan jelas, status tetap', () => {
  const { id } = ajukan(umNP(1_000_000));
  P.setPeran('Kabag');
  assert.ok(P.aksi('UM', id, 'APPROVE').ok); // A1
  // Kabag di tab lain masih mengira A0
  const r = P.aksi('UM', id, 'APPROVE', { statusDiharapkan: 'A0' });
  assert.equal(r.ok, false); assert.match(r.error, /status/i); assert.equal(get(id).status, 'A1');
  // Verifikator return -> RT, lalu approve lagi ditolak
  P.setPeran('Verifikator'); assert.ok(P.aksi('UM', id, 'RETURN', { catatan: 'salah akun' }).ok);
  assert.equal(P.aksi('UM', id, 'APPROVE').ok, false); assert.equal(get(id).status, 'RT');
});

test('Return setelah Kasbank membuat bukti ditolak', () => {
  const { id } = ajukan(umNP(1_000_000));
  P.setPeran('Kabag'); P.aksi('UM', id, 'APPROVE'); P.setPeran('Verifikator'); P.aksi('UM', id, 'APPROVE');
  assert.ok(P.aksi('UM', id, 'SIM_BK').ok); assert.equal(get(id).status, 'K0');
  const r = P.aksi('UM', id, 'RETURN', { catatan: 'x' });
  assert.equal(r.ok, false); assert.match(r.error, /K0|Kasbank|BK/); assert.equal(get(id).status, 'K0');
  assert.ok(P.aksi('UM', id, 'SIM_SERAH').ok);
  const u = get(id); assert.equal(u.status, 'K'); assert.ok(u.no_bukti); assert.equal(u.tgl_penyerahan, '2026-12-11');
  assert.equal(u.tgl_jatuh_tempo, '2026-12-18'); // Jumat 11 Des + 7 = Jumat 18 Des
});

test('perpanjang UM K: tanggal tidak boleh lampau, alasan wajib', () => {
  const id = P.db().um.find((u) => u.status === 'K' && u.nik_pembuat === '11001' && u.kd_mata_uang === 'IDR').id;
  const n0 = P.db().perpanjangan.length; // seed punya contoh perpanjangan
  assert.equal(P.aksi('UM', id, 'PERPANJANG', { tgl_jatuh_tempo_baru: '2026-12-01', alasan: 'x' }).ok, false);
  assert.equal(P.aksi('UM', id, 'PERPANJANG', { tgl_jatuh_tempo_baru: '2026-12-30', alasan: '' }).ok, false);
  assert.ok(P.aksi('UM', id, 'PERPANJANG', { tgl_jatuh_tempo_baru: '2026-12-30', alasan: 'proyek mundur' }).ok);
  assert.equal(get(id).tgl_jatuh_tempo, '2026-12-30');
  assert.equal(P.db().perpanjangan.length, n0 + 1);
});

test('seed: dokumen contoh menutup semua status', () => {
  const d = P.db();
  for (const s of ['A0', 'A1', 'K', 'RT', 'X']) assert.ok(d.um.some((u) => u.status === s), s);
  assert.ok(d.um.some((u) => u.status === 'K' && u.kd_mata_uang === 'USD'));
  assert.ok(d.pj.some((p) => p.status === 'A0') && d.pj.some((p) => p.status === 'P' && p.selisih === 0 && p.total_pph > 0));
  assert.ok(d.fpp.some((p) => p.status === 'A0') && d.fpp.some((p) => p.status === 'P0'));
  assert.equal(d.jmu.length, 1);
  const j = d.jmu[0];
  assert.equal(j.dtl.reduce((s, l) => s + l.debet, 0), j.dtl.reduce((s, l) => s + l.kredit, 0));
  assert.equal(d.master.template.length, 8);
  assert.equal(d.master.jenisBiaya.length, 4);
  assert.equal(P.statusLabel('K', 'UM').label, 'Outstanding');
  assert.equal(P.statusLabel('K', 'FPP').label, 'Dana Diserahkan');
  assert.equal(P.statusLabel('A0', 'UM').badge, 'warning');
  assert.equal(P.statusLabel('K0', 'UM').label, 'BK Dibuat');
  assert.equal(P.statusLabel('K0', 'PJ').label, 'Menunggu Kasbank'); assert.equal(P.statusLabel('K0', 'FPP').label, 'Menunggu Kasbank');
  assert.throws(() => P.statusLabel('K0'), /tipe/);
  assert.equal(P.user().nik, '11001'); P.setPeran('Verifikator'); assert.equal(P.user().nik, '10020');
  assert.deepEqual([...new Set(d.um.map((u) => u.status))].sort(), ['A', 'A0', 'A1', 'K', 'RT', 'S', 'X']);
  // outbox gagal menempel pada UM berstatus A; FPP yang sudah diajukan punya usage
  const e = d.outbox.find((o) => o.status === 'E'); assert.equal(d.um.find((u) => u.id === e.dokumen_id).status, 'A');
  assert.equal(e.payload.voucher_key, e.dokumen_id + ':UM_VERIFIKASI:1');
  // FPP Budget Menyusul yang belum dilengkapi belum memakai budget (usage 0)
  for (const f of d.fpp.filter((x) => x.status !== 'N' && x.status !== 'X')) assert.equal(d.usage.filter((u) => u.doc_app === 'FPP' && u.doc_no === f.no_fpp).reduce((s, u) => s + u.harga_total, 0), f.jenis_fpp === 'BM' && !f.tgl_budget_lengkap ? 0 : f.jumlah_akhir, f.no_fpp);
});

test('penyimpanan: peran/flag memakai kunci yang sama dengan header', () => {
  const mem = new Map();
  const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  P.init(storage); P.setPeran('Kabag'); P.setFlagBM(false);
  assert.equal(mem.get('proto.peran'), 'Kabag'); assert.equal(mem.get('proto.flagBM'), 'false');
  assert.ok(mem.has('proto.db'));
  P.init(); // kembali ke memori baru untuk test lain
});

test('budget UM USD dikonversi ke IDR (kurs master) untuk cek sisa dan usage', () => {
  // sisa BP-NC-04 = 10.000.000; kurs USD 15.800: USD 700 = 11.060.000 melebihi, USD 600 = 9.480.000 muat
  P.db().master.limit.filter((l) => l.kd_mata_uang === 'USD').forEach((l) => { l.maks_qty = 9; l.maks_jumlah = 1e9; }); // pemohon = user login (11001, sudah punya 1 UM USD): longgarkan limit USD agar yang diuji cek budget
  const usd = (j) => umNP(j, { kd_mata_uang: 'USD', dtl: [{ no_budget_plan: 'BP-NC-04', jumlah: j }] });
  const over = ajukan(usd(700));
  assert.equal(over.ok, false); assert.match(over.error, /budget/i);
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }), 10_000_000);
  const fit = ajukan(usd(600));
  assert.equal(fit.ok, true, fit.error);
  const rows = P.db().usage.filter((u) => u.doc_no === fit.no_um);
  assert.equal(rows.length, 1); assert.equal(rows[0].harga_total, 9_480_000);
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }), 520_000);
  const ob = P.db().outbox.find((o) => o.kejadian === 'BUDGET_UM' && o.dokumen_id === fit.id);
  assert.equal(ob.payload.baris[0].harga_total, 9_480_000);
});

test('Kabag yang bukan nik_approver tidak dapat Approve/Return UM A0', () => {
  const { id } = ajukan(umNP(1_000_000));
  assert.equal(get(id).nik_approver, '10010');
  get(id).nik_approver = '10011'; // approver ditunjuk orang lain (cache uji); Kabag aktif tetap 10010
  P.setPeran('Kabag');
  const a = P.aksi('UM', id, 'APPROVE'); assert.equal(a.ok, false); assert.match(a.error, /approver/i);
  const r = P.aksi('UM', id, 'RETURN', { catatan: 'x' }); assert.equal(r.ok, false); assert.match(r.error, /approver/i);
  assert.equal(get(id).status, 'A0');
});

// ================= Task 3: PJ, FPP, simulasi eksternal, JMU, cetak =================
const getPJ = (id) => P.db().pj.find((x) => x.id === id);
const getFPP = (id) => P.db().fpp.find((x) => x.id === id);
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
const as = (peran, tipe, id, nama, o) => { P.setPeran(peran); return P.aksi(tipe, id, nama, o); };
function umK(jumlah, extra) {
  P.setPeran('Pengaju');
  const r = ajukan(umNP(jumlah, extra)); assert.ok(r.ok, r.error);
  assert.ok(as('Kabag', 'UM', r.id, 'APPROVE').ok); assert.ok(as('Verifikator', 'UM', r.id, 'APPROVE').ok);
  assert.ok(as('Pengaju', 'UM', r.id, 'SIM_BK').ok); assert.ok(as('Pengaju', 'UM', r.id, 'SIM_SERAH', { no_bukti: 'BK/X/1' }).ok);
  P.setPeran('Pengaju'); return r.id;
}
const baris = (o) => ({ no_budget_plan: 'BP-NC-01', atas_nama: 'Vendor', ppn: 0, meterai: 0, ...o });
function pjDari(jumlahUM, rows) { return { jumlah_um: jumlahUM, dtl: rows.map(baris) }; } // hitungPJ murni, tanpa UM
function pjAjukan(jumlahUM, rows, extraUM) {
  const umId = umK(jumlahUM, extraUM);
  const s = P.simpanPJ({ um_pengajuan_id: umId, dtl: rows.map(baris) }); assert.ok(s.ok, (s.errors || []).join('; '));
  const a = P.aksi('PJ', s.id, 'AJUKAN'); assert.ok(a.ok, a.error);
  return { id: s.id, umId };
}
function sampaiP(pjIdOrDraft, pph) {
  const x = pjAjukan(pjIdOrDraft.jumlah, pjIdOrDraft.rows);
  assert.ok(as('Kabag', 'PJ', x.id, 'APPROVE').ok); assert.ok(as('Verifikator', 'PJ', x.id, 'APPROVE').ok);
  const dt = getPJ(x.id).dtl;
  assert.ok(as('Pengaju', 'PJ', x.id, 'SIM_PAJAK', { pph_per_baris: (pph || []).map((p, i) => ({ id: dt[i].id, ...p })) }).ok);
  return x.id;
}

test('selisih tanpa PPh dan penyelesaian', () => {
  const h = P.hitungPJ(pjDari(5_000_000, [{ dpp: 4_000_000, ppn: 440_000, meterai: 10_000, pph: 80_000 }]));
  assert.equal(h.total_pemakaian, 4_450_000); assert.equal(h.selisih, 550_000); assert.equal(h.penyelesaian, 'BM'); assert.equal(h.total_pph, 80_000);
  assert.equal(P.hitungPJ(pjDari(1_000, [{ dpp: 1_200 }])).penyelesaian, 'BK');
  assert.equal(P.hitungPJ(pjDari(1_000, [{ dpp: 1_000 }])).penyelesaian, 'JMU');
});

test('PJ selisih 0 + PPh → lewat pajak lalu JMU seimbang dengan coa_pph', () => {
  const pj = sampaiP({ jumlah: 1_110_000, rows: [{ dpp: 1_000_000, ppn: 110_000 }] }, [{ pph: 20_000, coa_pph: '2-1310' }]);
  assert.equal(getPJ(pj).status, 'P'); assert.equal(getPJ(pj).selisih, 0); assert.equal(getPJ(pj).total_pph, 20_000);
  assert.ok(P.db().outbox.some((o) => o.dokumen_tipe === 'PJ' && o.dokumen_id === pj && o.tujuan === 'AJ' && o.kejadian === 'PJ_VERIFIKASI'), 'selisih 0 tetap kirim PJ_VERIFIKASI');
  P.setPeran('Verifikator'); assert.ok(P.aksi('PJ', pj, 'PROSES_PENYELESAIAN').ok);
  const j = P.db().jmu.at(-1); const d = sum(j.dtl, 'debet'), k = sum(j.dtl, 'kredit');
  assert.equal(d, k); assert.ok(j.dtl.some((x) => x.no_coa === '2-1310' && x.kredit === 20_000));
  assert.match(j.no_jmu, /^JMU\/\d{4}\/12$/);
  assert.equal(getPJ(pj).status, 'S'); assert.equal(P.db().um.find((u) => u.id === getPJ(pj).um_pengajuan_id).status, 'S');
  assert.equal(getPJ(pj).jenis_penyelesaian, 'JMU'); assert.equal(getPJ(pj).um_jmu_id, j.id);
  assert.ok(P.db().outbox.some((o) => o.dokumen_id === pj && o.kejadian === 'PJ_JMU' && o.tujuan === 'AJ'));
  const jr = P.jurnalJMU(getPJ(pj));
  assert.deepEqual(jr.map((x) => x.no_coa), ['1105.002', '6101.001', '2-1310', '6101.001']);
  assert.equal(jr[0].kredit, 1_110_000); assert.equal(jr[1].debet, 1_110_000);
});

test('PJ selesai mengganti usage UM menjadi PJUM (tidak dobel)', () => {
  const x = pjAjukan(2_000_000, [{ dpp: 1_800_000 }]);
  const no = getPJ(x.id).no_um;
  const jml = (tipe) => P.db().usage.filter((u) => u.doc_no === no && u.doc_type === tipe).reduce((s, u) => s + u.harga_total, 0);
  assert.equal(jml('UM'), 2_000_000); assert.equal(jml('PJUM'), 0);
  as('Kabag', 'PJ', x.id, 'APPROVE'); as('Verifikator', 'PJ', x.id, 'APPROVE'); as('Pengaju', 'PJ', x.id, 'SIM_PAJAK', { pph_per_baris: [] });
  assert.equal(getPJ(x.id).status, 'P');
  assert.ok(as('Verifikator', 'PJ', x.id, 'PROSES_PENYELESAIAN').ok);
  assert.equal(getPJ(x.id).status, 'K0'); assert.equal(getPJ(x.id).jenis_penyelesaian, 'BM');
  assert.equal(jml('UM'), 2_000_000, 'belum diserahkan: usage UM masih ada');
  assert.ok(as('Pengaju', 'PJ', x.id, 'SIM_BK').ok); assert.match(getPJ(x.id).no_bukti, /^BM\//);
  assert.ok(as('Pengaju', 'PJ', x.id, 'SIM_SERAH', { no_bukti: 'BM/SPCK/2612/0001' }).ok);
  assert.equal(getPJ(x.id).status, 'S'); assert.equal(getPJ(x.id).no_bukti, 'BM/SPCK/2612/0001');
  assert.equal(P.db().um.find((u) => u.id === x.umId).status, 'S');
  assert.equal(jml('UM'), 0); assert.equal(jml('PJUM'), 1_800_000);
});

test('Return Verifikator ditolak setelah bukti dibuat; sebelum bukti di P0/P menulis VOID', () => {
  const pj = sampaiP({ jumlah: 1_000_000, rows: [{ dpp: 600_000 }] });
  assert.ok(as('Verifikator', 'PJ', pj, 'PROSES_PENYELESAIAN').ok); assert.equal(getPJ(pj).status, 'K0');
  assert.ok(as('Pengaju', 'PJ', pj, 'SIM_BK').ok);
  const r = as('Verifikator', 'PJ', pj, 'RETURN', { catatan: 'salah' });
  assert.equal(r.ok, false); assert.match(r.error, /Kasbank/); assert.equal(getPJ(pj).status, 'K0');
  // VOID bukti: tetap K0, bukti kosong, tanpa outbox (hanya status + riwayat KASBANK)
  const nOut = P.db().outbox.length;
  assert.ok(as('Pengaju', 'PJ', pj, 'SIM_VOID').ok);
  assert.equal(getPJ(pj).status, 'K0'); assert.equal(getPJ(pj).no_bukti, null);
  assert.equal(P.db().outbox.length, nOut, 'void Kasbank tidak menulis outbox');
  assert.ok(P.db().riwayat.some((x) => x.dokumen_tipe === 'PJ' && x.dokumen_id === pj && x.aksi === 'VOID_BUKTI' && x.sumber === 'KASBANK'));
  const v2 = as('Pengaju', 'PJ', pj, 'SIM_VOID'); assert.equal(v2.ok, false); assert.match(v2.error, /bukti/i); // tanpa bukti ditolak
  // Return di P (belum ada bukti) boleh, dan menulis VOID ke AJ
  const q = sampaiP({ jumlah: 1_000_000, rows: [{ dpp: 600_000 }] });
  assert.equal(getPJ(q).status, 'P');
  getPJ(q).no_bukti = 'BK/Z/1'; // bukti sudah ada (cache uji)
  assert.match(as('Verifikator', 'PJ', q, 'RETURN', { catatan: 'x' }).error, /Kasbank/);
  getPJ(q).no_bukti = null;
  assert.ok(as('Verifikator', 'PJ', q, 'RETURN', { catatan: 'perbaiki' }).ok);
  assert.equal(getPJ(q).status, 'RT');
  assert.ok(P.db().outbox.some((o) => o.dokumen_id === q && o.kejadian === 'VOID' && o.tujuan === 'AJ'));
  assert.equal(getPJ(q).tgl_pajak_selesai, null);
});

test('PJ: hanya UM K, maksimal satu PJ aktif; Batal tidak mengubah UM', () => {
  P.setPeran('Pengaju');
  assert.equal(P.simpanPJ({ um_pengajuan_id: 1, dtl: [baris({ dpp: 1000 })] }).ok, false); // UM 1 berstatus A0
  const umId = umK(3_000_000);
  const a = P.simpanPJ({ um_pengajuan_id: umId }); assert.ok(a.ok, a.errors.join());
  assert.equal(getPJ(a.id).dtl[0].dpp, 3_000_000); // default dari pengajuan NP
  const b = P.simpanPJ({ um_pengajuan_id: umId }); assert.equal(b.ok, false); assert.match(b.errors.join(), /PJ aktif/);
  assert.ok(P.aksi('PJ', a.id, 'BATAL').ok);
  assert.equal(getPJ(a.id).status, 'X'); assert.equal(P.db().um.find((u) => u.id === umId).status, 'K');
  assert.ok(P.simpanPJ({ um_pengajuan_id: umId }).ok, 'setelah X boleh buat lagi');
});

test('PJ jenis PB menarik baris dari data_pr; BM wajib item budget dan menulis PJUM saat diajukan', () => {
  P.setPeran('Pengaju');
  const pjum0 = P.db().usage.filter((u) => u.doc_type === 'PJUM').length; // PJUM dari PJ seed yang sudah Selesai
  const pb = ajukan({ ...umNP(0), jenis_um: 'PB', jumlah: 18_500_000, dtl: [], pr: [{ no_pr: 'PR/SPCK/2026/11/0045' }] });
  assert.ok(pb.ok, pb.error);
  as('Kabag', 'UM', pb.id, 'APPROVE'); as('Verifikator', 'UM', pb.id, 'APPROVE'); as('Pengaju', 'UM', pb.id, 'SIM_BK'); as('Pengaju', 'UM', pb.id, 'SIM_SERAH', { no_bukti: 'BK/1' });
  P.setPeran('Pengaju');
  const s = P.simpanPJ({ um_pengajuan_id: pb.id }); assert.ok(s.ok, (s.errors || []).join());
  assert.equal(getPJ(s.id).dtl.length, 2); assert.equal(getPJ(s.id).total_pemakaian, 18_500_000); assert.equal(getPJ(s.id).dtl[0].no_coa, '6101.001');
  assert.equal(P.db().usage.filter((u) => u.doc_type === 'PJUM').length, pjum0); // PB tidak menulis usage
  // BM
  const bm = ajukan({ ...umNP(0), jenis_um: 'BM', jumlah: 3_000_000, dtl: [] }); assert.ok(bm.ok, bm.error);
  as('Kabag', 'UM', bm.id, 'APPROVE'); as('Verifikator', 'UM', bm.id, 'APPROVE'); as('Pengaju', 'UM', bm.id, 'SIM_BK'); as('Pengaju', 'UM', bm.id, 'SIM_SERAH', { no_bukti: 'BK/2' });
  P.setPeran('Pengaju');
  const tanpa = P.simpanPJ({ um_pengajuan_id: bm.id, dtl: [{ dpp: 3_000_000, atas_nama: 'V' }] });
  assert.equal(tanpa.ok, false); assert.match(tanpa.errors.join(), /item budget/);
  const ok = P.simpanPJ({ um_pengajuan_id: bm.id, dtl: [baris({ dpp: 2_500_000 })] }); assert.ok(ok.ok);
  const no = getPJ(ok.id).no_um;
  assert.equal(P.db().usage.filter((u) => u.doc_no === no).length, 0);
  assert.ok(P.aksi('PJ', ok.id, 'AJUKAN').ok);
  assert.equal(P.db().usage.filter((u) => u.doc_no === no && u.doc_type === 'PJUM').reduce((s, u) => s + u.harga_total, 0), 2_500_000);
  assert.ok(P.db().outbox.some((o) => o.dokumen_id === ok.id && o.kejadian === 'BUDGET_PJUM' && o.tujuan === 'BM'));
});

const fppDraft = (extra) => ({ nik_approver: '10010', jenis_permintaan_dana: 'UM', keterangan: 'Bayar vendor', tgl_fpp: '2026-12-11',
  dtl: [{ no_budget_plan: 'BP-NC-04', atas_nama: 'Toko A', dpp: 1_000_000, ppn: 110_000, meterai: 0 }], ...extra });

test('FPP tanpa cek pajak langsung K0; dengan cek pajak P0 lalu SIM_PAJAK → K0', () => {
  P.setPeran('Pengaju');
  const a = P.simpanFPP(fppDraft()); assert.ok(a.ok, (a.errors || []).join()); assert.match(a.no_fpp, /^FPP\/SPCK\/2026\/12\/\d{4}$/);
  assert.equal(getFPP(a.id).jumlah_akhir, 1_110_000);
  assert.ok(P.aksi('FPP', a.id, 'AJUKAN').ok);
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }), 10_000_000 - 1_110_000);
  as('Kabag', 'FPP', a.id, 'APPROVE');
  assert.ok(as('Verifikator', 'FPP', a.id, 'APPROVE', { cek_pajak: false }).ok);
  assert.equal(getFPP(a.id).status, 'K0');
  assert.ok(P.db().outbox.some((o) => o.dokumen_id === a.id && o.tujuan === 'AJ' && o.kejadian === 'FPP_VERIFIKASI'));
  P.setPeran('Pengaju'); const b = P.simpanFPP(fppDraft()); P.aksi('FPP', b.id, 'AJUKAN');
  as('Kabag', 'FPP', b.id, 'APPROVE'); assert.ok(as('Verifikator', 'FPP', b.id, 'APPROVE', { cek_pajak: true }).ok);
  assert.equal(getFPP(b.id).status, 'P0');
  assert.ok(as('Pengaju', 'FPP', b.id, 'SIM_PAJAK', { pph_per_baris: [{ id: getFPP(b.id).dtl[0].id, pph: 20_000, coa_pph: '2102.003' }] }).ok);
  assert.equal(getFPP(b.id).status, 'K0'); assert.equal(getFPP(b.id).total_pph, 20_000); assert.equal(getFPP(b.id).jumlah_akhir, 1_110_000);
  // SIM_BK di K0: status tetap, bukti terisi; SIM_SERAH → S
  assert.ok(as('Pengaju', 'FPP', b.id, 'SIM_BK').ok); assert.equal(getFPP(b.id).status, 'K0'); assert.ok(getFPP(b.id).no_bukti);
  assert.match(as('Verifikator', 'FPP', b.id, 'RETURN', { catatan: 'x' }).error, /Kasbank/);
  assert.ok(as('Pengaju', 'FPP', b.id, 'SIM_SERAH', { no_bukti: 'BK/F/1' }).ok); assert.equal(getFPP(b.id).status, 'S');
  assert.ok(as('Pengaju', 'FPP', b.id, 'SIM_POSTING').ok); assert.equal(getFPP(b.id).tgl_posting_gl, '2026-12-11');
});

test('FPP: jumlah akhir > 0, usage dihapus saat Batal, Return lalu ajukan ulang tidak menggandakan usage', () => {
  P.setPeran('Pengaju');
  assert.equal(P.simpanFPP(fppDraft({ dtl: [{ no_budget_plan: 'BP-NC-04', dpp: 0, ppn: 0, meterai: 0 }] })).ok, false);
  const a = P.simpanFPP(fppDraft()); P.aksi('FPP', a.id, 'AJUKAN');
  assert.ok(as('Kabag', 'FPP', a.id, 'RETURN', { catatan: 'lengkapi' }).ok);
  P.setPeran('Pengaju'); assert.ok(P.simpanFPP({ ...getFPP(a.id), dtl: [{ no_budget_plan: 'BP-NC-04', dpp: 500_000, ppn: 0, meterai: 0 }] }).ok);
  assert.ok(P.aksi('FPP', a.id, 'AJUKAN').ok);
  assert.equal(P.db().usage.filter((u) => u.doc_no === getFPP(a.id).no_fpp).reduce((s, u) => s + u.harga_total, 0), 500_000);
  assert.equal(P.db().riwayat.filter((r) => r.dokumen_tipe === 'FPP' && r.dokumen_id === a.id && r.aksi === 'AJUKAN').length, 2);
  assert.equal(as('Kabag', 'FPP', a.id, 'BATAL').ok, false); // bukan Pengaju
  assert.ok(as('Pengaju', 'FPP', a.id, 'BATAL').ok); assert.equal(getFPP(a.id).status, 'X');
  assert.equal(P.db().usage.filter((u) => u.doc_no === getFPP(a.id).no_fpp).length, 0);
  // melebihi sisa budget
  const big = P.simpanFPP(fppDraft({ dtl: [{ no_budget_plan: 'BP-NC-04', dpp: 11_000_000 }] })); assert.ok(big.ok);
  const r = P.aksi('FPP', big.id, 'AJUKAN'); assert.equal(r.ok, false); assert.match(r.error, /budget/i);
});

test('FPP unit tanpa budget monitoring: COA dari jenis biaya, budget tidak divalidasi', () => {
  P.setFlagBM(false); P.setPeran('Pengaju');
  const a = P.simpanFPP(fppDraft({ dtl: [{ kd_jenis_biaya: 'JB01', dpp: 100_000, ppn: 0, meterai: 0 }] })); assert.ok(a.ok, (a.errors || []).join());
  assert.equal(getFPP(a.id).fg_budget_monitoring, 'N'); assert.equal(getFPP(a.id).dtl[0].no_coa, '6201.001'); assert.equal(getFPP(a.id).dtl[0].no_budget_plan, null);
  assert.equal(P.simpanFPP(fppDraft({ dtl: [{ dpp: 100_000 }] })).ok, false); // jenis biaya wajib
  P.setFlagBM(true); // flag tersalin di dokumen: tetap N
  assert.ok(P.aksi('FPP', a.id, 'AJUKAN').ok); assert.equal(P.db().usage.filter((u) => u.doc_no === getFPP(a.id).no_fpp).length, 0);
});

test('cetak mengunci versi; ganti template aktif tidak mengubah dokumen lama', () => {
  const id = 3;
  P.db().um.find((u) => u.id === 9); // UM 9 sudah dicetak 1x
  const baru = umK(1_000_000);
  const a = P.cetak('UM', baru); assert.equal(a.template.versi, '2028-01'); assert.equal(a.ulang, false); assert.equal(a.cetakan_ke, 1);
  assert.equal(P.setTemplateAktif('UM_PERMINTAAN', '2026-01').ok, false, 'bukan Admin');
  P.setPeran('Admin'); assert.equal(P.setTemplateAktif('UM_PERMINTAAN', '2026-01').ok, true); P.setPeran('Pengaju');
  const b = P.cetak('UM', baru); assert.equal(b.template.versi, '2028-01'); assert.equal(b.cetakan_ke, 2); assert.ok(b.ulang);
  const lain = umK(1_000_000); assert.equal(P.cetak('UM', lain).template.versi, '2026-01');
  assert.equal(P.db().cetakLog.filter((c) => c.dokumen_tipe === 'UM' && c.dokumen_id === baru).length, 2);
  assert.equal(P.cetak('UM', id).cetakan_ke, 2); // seed: UM 3 sudah 1x
  P.setPeran('Admin'); assert.equal(P.setTemplateAktif('UM_PERMINTAAN', '1999').ok, false);
});

test('jatuh tempo digeser dari Sabtu ke Senin', () => {
  const tj = (hari) => { P.reset(); P.setToday(hari); P.setPeran('Pengaju'); const r = ajukan(umNP(1_000_000, { tgl_pengajuan: hari, tgl_jatuh_tempo: '2026-12-20' }));
    as('Kabag', 'UM', r.id, 'APPROVE'); as('Verifikator', 'UM', r.id, 'APPROVE'); as('Pengaju', 'UM', r.id, 'SIM_BK');
    assert.ok(as('Pengaju', 'UM', r.id, 'SIM_SERAH', { no_bukti: 'BK/9/9' }).ok); assert.equal(get(r.id).no_bukti, 'BK/9/9'); return get(r.id).tgl_jatuh_tempo; };
  assert.equal(tj('2026-12-11'), '2026-12-18');
  assert.equal(tj('2026-12-12'), '2026-12-21');
});

test('SIM_VOID UM: K0 → A dan riwayat memuat no bukti', () => {
  P.setPeran('Pengaju'); const r = ajukan(umNP(1_000_000));
  as('Kabag', 'UM', r.id, 'APPROVE'); as('Verifikator', 'UM', r.id, 'APPROVE'); as('Pengaju', 'UM', r.id, 'SIM_BK');
  const no = get(r.id).no_bukti, nOut = P.db().outbox.length; assert.ok(as('Pengaju', 'UM', r.id, 'SIM_VOID').ok);
  assert.equal(get(r.id).status, 'A'); assert.equal(get(r.id).no_bukti, null);
  assert.equal(P.db().outbox.length, nOut, 'void Kasbank tidak menulis outbox');
  assert.equal(P.db().riwayat.filter((x) => x.dokumen_id === r.id && x.aksi === 'VOID_BUKTI').at(-1).catatan, no);
});

test('terbilang', () => {
  assert.equal(P.terbilang(1_500_000, 'IDR'), 'Satu juta lima ratus ribu rupiah');
  assert.equal(P.terbilang(0, 'IDR'), 'Nol rupiah');
  assert.equal(P.terbilang(12_345_678, 'IDR'), 'Dua belas juta tiga ratus empat puluh lima ribu enam ratus tujuh puluh delapan rupiah');
  assert.equal(P.terbilang(1_100, 'IDR'), 'Seribu seratus rupiah');
  assert.equal(P.terbilang(2_000, 'USD'), 'Dua ribu dolar Amerika Serikat');
});

test('master: limit USD diubah lalu pengajuan UM USD mengikuti limit baru', () => {
  const usd = (jumlah) => umNP(jumlah, { kd_mata_uang: 'USD', jenis_um: 'BM', dtl: [] });
  // seed: 1 UM USD outstanding (2.000), limit USD 5.000 qty 1 → pengajuan kedua diblokir karena qty
  assert.match(ajukan(usd(100)).error, /limit outstanding USD/);
  P.setPeran('Admin');
  assert.ok(P.masterSimpan('limit', { kd_unit: 'SPCK', kd_departemen: 'MKT', kd_mata_uang: 'USD', maks_qty: 3, maks_jumlah: 2_500 }, { kd_unit: 'SPCK', kd_departemen: 'MKT', kd_mata_uang: 'USD' }).ok);
  P.setPeran('Pengaju');
  assert.ok(ajukan(usd(400)).ok, 'limit baru memberi ruang');
  assert.match(ajukan(usd(200)).error, /limit outstanding USD/, 'nominal 2.000+400+200 > 2.500');
  P.setPeran('Admin');
  assert.equal(P.masterSimpan('limit', { kd_unit: 'SPCK', kd_departemen: 'MKT', kd_mata_uang: 'IDR', maks_qty: 2, maks_jumlah: 1 }, null).ok, false); // kunci kembar
  assert.equal(P.masterSimpan('limit', { kd_unit: 'SPCK', kd_departemen: 'FIN', kd_mata_uang: 'IDR', maks_qty: 2, maks_jumlah: 1000.5 }, null).ok, false); // IDR bulat
});

test('master: tambah/hapus jenis biaya, hak approve; jenis biaya terpakai tidak boleh dihapus', () => {
  P.setPeran('Admin');
  assert.ok(P.masterSimpan('jenisBiaya', { kd_jenis_biaya: 'JB09', nama: 'Uji', no_coa: '6209.001', aktif: true }, null).ok);
  assert.ok(P.masterHapus('jenisBiaya', { kd_jenis_biaya: 'JB09' }).ok);
  assert.equal(P.masterHapus('jenisBiaya', { kd_jenis_biaya: 'JB04' }).ok, false);
  assert.equal(P.masterSimpan('hakApprove', { kd_unit: 'SPCK', kd_lokasi: 'SCG', kd_departemen: 'FIN', nik_approver: '99999' }, null).ok, false);
});

test('ubah kepemilikan menulis riwayat; S/X ditolak; alasan wajib', () => {
  P.setPeran('Admin');
  assert.equal(P.ubahKepemilikan('UM', 1, '11003', '').ok, false);
  assert.ok(P.ubahKepemilikan('UM', 1, '11003', 'Pemilik pindah tugas').ok);
  assert.equal(get(1).nik_pemohon, '11003');
  const r = P.db().riwayat.filter((x) => x.dokumen_tipe === 'UM' && x.dokumen_id === 1 && x.aksi === 'UBAH_KEPEMILIKAN');
  assert.equal(r.length, 1); assert.equal(r[0].status_dari, 'A0');
  assert.equal(P.ubahKepemilikan('UM', 9, '11003', 'x').ok, false); // S
  assert.equal(P.ubahKepemilikan('UM', 6, '11003', 'x').ok, false); // X
});

test('outbox seed memuat 1 baris gagal; coba ulang (Admin) menjadikannya terkirim Y', () => {
  const e = P.db().outbox.filter((o) => o.status === 'E');
  assert.equal(e.length, 1); assert.ok(e[0].error_terakhir);
  P.setPeran('Admin');
  assert.ok(P.ulangOutbox(e[0].id).ok);
  assert.equal(P.db().outbox.find((o) => o.id === e[0].id).status, 'Y');
  assert.equal(P.ulangOutbox(e[0].id).ok, false);
});

test('wajib_proyek di user-departemen: FPP (fpp_user_departemen) dan PJ (um_user_departemen pembuat) tanpa kd_proyek ditolak', () => {
  const dtl = (extra) => [{ no_budget_plan: 'BP-NC-04', dpp: 100_000, ppn: 0, meterai: 0, ...extra }];
  assert.ok(P.simpanFPP(fppDraft({ dtl: dtl() })).ok, 'flag mati: boleh tanpa proyek');
  const umId = umK(1_000_000);
  P.setPeran('Admin');
  const kunci = { nik: '11001', kd_unit: 'SPCK', kd_departemen: 'MKT' };
  assert.ok(P.masterSimpan('fppUserDepartemen', { ...kunci, boleh_natura: true, wajib_proyek: true }, kunci).ok);
  P.setPeran('Pengaju');
  const gagal = P.simpanFPP(fppDraft({ dtl: dtl() }));
  assert.equal(gagal.ok, false); assert.match(gagal.error, /proyek wajib/);
  assert.ok(P.simpanFPP(fppDraft({ dtl: dtl({ kd_proyek: 'PRJ-01' }) })).ok);
  // PJ: flag UM user-departemen masih mati -> boleh tanpa proyek; setelah diaktifkan wajib
  const pjBaris = (extra) => [baris({ dpp: 1_000_000, ...extra })];
  const s0 = P.simpanPJ({ um_pengajuan_id: umId, dtl: pjBaris() }); assert.ok(s0.ok, (s0.errors || []).join());
  P.setPeran('Admin');
  assert.ok(P.masterSimpan('umUserDepartemen', { ...kunci, wajib_proyek: true }, kunci).ok);
  P.setPeran('Pengaju');
  const g2 = P.simpanPJ({ id: s0.id, dtl: pjBaris() }); assert.equal(g2.ok, false); assert.match(g2.error, /proyek wajib/);
  assert.match(P.aksi('PJ', s0.id, 'AJUKAN').error, /proyek wajib/);
  assert.ok(P.simpanPJ({ id: s0.id, dtl: pjBaris({ kd_proyek: 'PRJ-01' }) }).ok);
  assert.ok(P.aksi('PJ', s0.id, 'AJUKAN').ok);
});

test('ubah kepemilikan: approver ditolak; PJ terkait ikut pindah dengan riwayat', () => {
  P.setPeran('Admin');
  assert.match(P.ubahKepemilikan('UM', 7, '10010', 'x').error, /approver/);
  assert.equal(P.ubahKepemilikan('UM', 3, '11001', 'x').ok, false); // sudah milik 11001
  assert.ok(P.ubahKepemilikan('UM', 7, '11003', 'Pindah tugas').ok);
  const pj = P.db().pj.find((p) => p.um_pengajuan_id === 7);
  assert.equal(pj.nik_pemohon, '11003'); assert.equal(pj.nik_pembuat, '11003');
  assert.equal(P.db().riwayat.filter((r) => r.dokumen_tipe === 'PJ' && r.dokumen_id === pj.id && r.aksi === 'UBAH_KEPEMILIKAN').length, 1);
  assert.equal(P.db().riwayat.filter((r) => r.dokumen_tipe === 'UM' && r.dokumen_id === 7 && r.aksi === 'UBAH_KEPEMILIKAN').length, 1);
});

// ================= Final review fixes =================
test('voucher_key memuat siklus: PJ diverifikasi, Return di P0, ajukan ulang, diverifikasi lagi -> dua voucher_key berbeda', () => {
  const x = pjAjukan(1_000_000, [{ dpp: 600_000 }]);
  assert.ok(as('Kabag', 'PJ', x.id, 'APPROVE').ok); assert.ok(as('Verifikator', 'PJ', x.id, 'APPROVE').ok);
  assert.equal(getPJ(x.id).status, 'P0');
  assert.ok(as('Verifikator', 'PJ', x.id, 'RETURN', { catatan: 'kwitansi kurang' }).ok);
  assert.ok(as('Pengaju', 'PJ', x.id, 'AJUKAN').ok);
  assert.ok(as('Kabag', 'PJ', x.id, 'APPROVE').ok); assert.ok(as('Verifikator', 'PJ', x.id, 'APPROVE').ok);
  const ver = P.db().outbox.filter((o) => o.dokumen_tipe === 'PJ' && o.dokumen_id === x.id && o.kejadian === 'PJ_VERIFIKASI');
  assert.equal(ver.length, 2);
  assert.deepEqual(ver.map((o) => o.payload.voucher_key), [x.id + ':PJ_VERIFIKASI:1', x.id + ':PJ_VERIFIKASI:2']);
  assert.notEqual(ver[0].payload.voucher_key, ver[1].payload.voucher_key);
  ver.forEach((o) => assert.ok(o.idempotency_key.endsWith(':' + o.payload.voucher_key.split(':').pop())));
  const voids = P.db().outbox.filter((o) => o.dokumen_id === x.id && o.dokumen_tipe === 'PJ' && o.kejadian === 'VOID');
  assert.equal(voids.length, 1); assert.equal(voids[0].payload.voucher_key, x.id + ':VOID:1');
  const um = P.db().outbox.find((o) => o.dokumen_tipe === 'UM' && o.dokumen_id === x.umId && o.kejadian === 'UM_VERIFIKASI');
  assert.equal(um.payload.voucher_key, x.umId + ':UM_VERIFIKASI:1');
});

test('PJ UM Non Pembelian: baris melebihi sisa budget (di luar usage UM & PJ ini) ditolak saat AJUKAN dan Approve Verifikator', () => {
  const umId = umK(2_000_000, { dtl: [{ no_budget_plan: 'BP-NC-04', jumlah: 2_000_000 }] });
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }), 8_000_000);
  const over = P.simpanPJ({ um_pengajuan_id: umId, dtl: [baris({ no_budget_plan: 'BP-NC-04', dpp: 25_000_000 })] }); assert.ok(over.ok, (over.errors || []).join());
  const a = P.aksi('PJ', over.id, 'AJUKAN'); assert.equal(a.ok, false); assert.match(a.error, /sisa budget/);
  // muat: 9.000.000 <= sisa 10.000.000 (usage UM ini tidak dihitung)
  assert.ok(P.simpanPJ({ id: over.id, dtl: [baris({ no_budget_plan: 'BP-NC-04', dpp: 9_000_000 })] }).ok);
  assert.ok(P.aksi('PJ', over.id, 'AJUKAN').ok);
  assert.ok(as('Kabag', 'PJ', over.id, 'APPROVE').ok);
  // dokumen lain memakai budget sebelum verifikasi -> Approve Verifikator ditolak
  P.setPeran('Pengaju'); const f = P.simpanFPP(fppDraft({ dtl: [{ no_budget_plan: 'BP-NC-04', dpp: 2_000_000, ppn: 0, meterai: 0 }] })); assert.ok(P.aksi('FPP', f.id, 'AJUKAN').ok);
  const v = as('Verifikator', 'PJ', over.id, 'APPROVE'); assert.equal(v.ok, false); assert.match(v.error, /sisa budget/);
  assert.equal(getPJ(over.id).status, 'A1');
});

test('sisaBudget dapat mengecualikan pemakaian dokumen sendiri', () => {
  const s = ajukan(umNP(3_000_000, { dtl: [{ no_budget_plan: 'BP-NC-04', jumlah: 3_000_000 }] })); assert.ok(s.ok, s.error);
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }), 7_000_000);
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }, { doc_app: 'UM', doc_type: 'UM', doc_no: s.no_um }), 10_000_000);
});

test('fungsi Admin ditolak untuk peran lain', () => {
  for (const p of ['Pengaju', 'Kabag', 'Verifikator']) {
    P.setPeran(p);
    for (const r of [P.masterSimpan('jenisBiaya', { kd_jenis_biaya: 'JB09', nama: 'Uji', no_coa: '6209.001', aktif: true }, null), P.masterHapus('jenisBiaya', { kd_jenis_biaya: 'JB01' }),
      P.ubahKepemilikan('UM', 1, '11003', 'x'), P.ulangOutbox(1), P.setTemplateAktif('UM_PERMINTAAN', '2026-01')]) {
      assert.equal(r.ok, false); assert.match(r.error, /Admin/);
    }
  }
  assert.equal(P.db().master.jenisBiaya.length, 4); assert.equal(P.db().outbox.find((o) => o.id === 1).status, 'E');
});

test('ubah kepemilikan: user baru harus anggota unit & departemen dokumen', () => {
  P.setPeran('Admin');
  const r = P.ubahKepemilikan('UM', 1, '10020', 'pindah'); // Citra: departemen FIN
  assert.equal(r.ok, false); assert.match(r.error, /bukan anggota/);
  assert.ok(P.masterSimpan('umUserDepartemen', { nik: '10020', kd_unit: 'SPCK', kd_departemen: 'MKT', wajib_proyek: false }, null).ok); // departemen tambahan
  assert.ok(P.ubahKepemilikan('UM', 1, '10020', 'pindah').ok);
});

test('UM belum PJ: K tanpa PJ non-X (PJ N/RT ikut menghapus dari daftar)', () => {
  const ids = () => P.umBelumPJ().map((u) => u.id);
  assert.deepEqual(ids().sort((a, b) => a - b), [3, 4, 10]); // 7, 8 punya PJ; 9 S
  const umId = umK(1_000_000);
  assert.ok(ids().includes(umId));
  const s = P.simpanPJ({ um_pengajuan_id: umId }); assert.ok(s.ok);
  assert.ok(!ids().includes(umId), 'PJ draft N');
  assert.ok(P.aksi('PJ', s.id, 'BATAL').ok);
  assert.ok(ids().includes(umId), 'PJ X tidak dihitung');
});

test('PJ dari UM Pembelian: baris merujuk um_pengajuan_pr_id dan COA dari baris PR', () => {
  P.setPeran('Pengaju');
  const pb = ajukan({ ...umNP(0), jenis_um: 'PB', jumlah: 18_500_000, dtl: [], pr: [{ no_pr: 'PR/SPCK/2026/11/0045' }] }); assert.ok(pb.ok, pb.error);
  const prId = get(pb.id).pr[0].id; assert.ok(prId > 1, 'id PR baru setelah seed');
  as('Kabag', 'UM', pb.id, 'APPROVE'); as('Verifikator', 'UM', pb.id, 'APPROVE'); as('Pengaju', 'UM', pb.id, 'SIM_BK'); as('Pengaju', 'UM', pb.id, 'SIM_SERAH', { no_bukti: 'BK/1' });
  P.setPeran('Pengaju');
  const s = P.simpanPJ({ um_pengajuan_id: pb.id }); assert.ok(s.ok, (s.errors || []).join());
  assert.deepEqual(getPJ(s.id).dtl.map((l) => l.um_pengajuan_pr_id), [prId, prId]);
  assert.deepEqual(getPJ(s.id).dtl.map((l) => l.no_coa), ['6101.001', '6101.001']);
  // COA baris PB tidak bisa diganti ke COA di luar PR; baris tanpa rujukan PR ditolak
  const l0 = { ...getPJ(s.id).dtl[0], no_coa: '9999.999' };
  assert.ok(P.simpanPJ({ id: s.id, dtl: [l0] }).ok); assert.equal(getPJ(s.id).dtl[0].no_coa, '6101.001');
  const tanpa = P.simpanPJ({ id: s.id, dtl: [{ ...l0, um_pengajuan_pr_id: null }] }); assert.equal(tanpa.ok, false); assert.match(tanpa.error, /PR\/SPK/);
  assert.equal(P.dok('UM', 10).pr[0].id, 1, 'seed PR punya id');
});

test('Pajak FPP tidak memerlukan COA PPh (fpp_permohonan_dtl tanpa coa_pph)', () => {
  P.setPeran('Pengaju'); const b = P.simpanFPP(fppDraft()); P.aksi('FPP', b.id, 'AJUKAN');
  as('Kabag', 'FPP', b.id, 'APPROVE'); as('Verifikator', 'FPP', b.id, 'APPROVE', { cek_pajak: true });
  const r = as('Pengaju', 'FPP', b.id, 'SIM_PAJAK', { pph_per_baris: [{ id: getFPP(b.id).dtl[0].id, pph: 20_000 }] });
  assert.ok(r.ok, r.error); assert.equal(getFPP(b.id).total_pph, 20_000); assert.equal('coa_pph' in getFPP(b.id).dtl[0], false);
  // PJ tetap wajib COA PPh
  const x = pjAjukan(1_000_000, [{ dpp: 600_000 }]); as('Kabag', 'PJ', x.id, 'APPROVE'); as('Verifikator', 'PJ', x.id, 'APPROVE');
  assert.match(as('Pengaju', 'PJ', x.id, 'SIM_PAJAK', { pph_per_baris: [{ id: getPJ(x.id).dtl[0].id, pph: 1000 }] }).error, /COA PPh/);
});

// ---------- 2026-12-11: budget event (bm_allocation), FPP Budget Menyusul, tgl & pemohon terkunci ----------
test('budget event: hanya alokasi tipe E approved, dalam periode, dan unit terdaftar di bm_allocation_unit', () => {
  const ids = P.alokasiEvent('SPCK', '2026-12-11').map((a) => a.budget_allocation_id);
  assert.deepEqual(ids.sort(), ['BA-BZR-01', 'BA-BZR-02', 'BA-JFFF-01', 'BA-JFFF-02', 'BA-JFFF-03']); // Anniversary (status N, unit SMSF) tidak muncul
  assert.equal(P.alokasiEvent('SPCK', '2027-01-05').length, 0); // di luar periode
  // realisasi JFFF dari aplikasi lain sama dengan Kartu Kontrol Alokasi BM; UM 14 (A1) memakai 12 jt dari Sirkus & Aktivasi
  assert.equal(P.sisaBudget({ budget_allocation_id: 'BA-JFFF-02' }), 150_000_000 - 50_000_000 - 12_000_000);
  const ok = P.simpanFPP(fppDraft({ jenis_permintaan_dana: 'EV', dtl: [{ budget_allocation_id: 'BA-JFFF-03', atas_nama: 'Toko A', dpp: 1_000_000, ppn: 0, meterai: 0 }] }));
  assert.ok(ok.ok, (ok.errors || []).join());
  assert.equal(getFPP(ok.id).dtl[0].no_budget_plan, 'BP-EV-03');
  const anv = P.simpanFPP(fppDraft({ jenis_permintaan_dana: 'EV', dtl: [{ budget_allocation_id: 'BA-ANV-01', atas_nama: 'Toko A', dpp: 1_000_000, ppn: 0, meterai: 0 }] }));
  assert.equal(anv.ok, false); assert.match(anv.error, /belum di-approve/);
  const umEv = P.simpanFPP(fppDraft({ jenis_permintaan_dana: 'UM', dtl: [{ budget_allocation_id: 'BA-JFFF-03', atas_nama: 'Toko A', dpp: 1_000_000, ppn: 0, meterai: 0 }] }));
  assert.equal(umEv.ok, false); assert.match(umEv.error, /hanya untuk jenis permintaan dana Event/);
});

test('FPP: tgl = hari ini dan pemohon = user login walau draft mengirim nilai lain', () => {
  const r = P.simpanFPP(fppDraft({ tgl_fpp: '2026-11-01', nik_pemohon: '11002' }));
  assert.ok(r.ok, (r.errors || []).join());
  assert.equal(getFPP(r.id).tgl_fpp, '2026-12-11'); assert.equal(getFPP(r.id).nik_pemohon, '11001');
});

test('FPP Budget Menyusul: tanpa usage saat diajukan; Lengkapi Budget menulis usage + outbox BM', () => {
  const r = P.simpanFPP(fppDraft({ jenis_fpp: 'BM', dtl: [{ kd_jenis_biaya: 'JB04', atas_nama: 'Toko A', dpp: 2_000_000, ppn: 0, meterai: 0 }] }));
  assert.ok(r.ok, (r.errors || []).join());
  assert.equal(getFPP(r.id).dtl[0].no_budget_plan, null); assert.equal(getFPP(r.id).dtl[0].no_coa, '6204.001');
  assert.equal(P.lengkapiBudgetFPP(r.id, [{ no_budget_plan: 'BP-NC-04' }]).ok, false); // masih draft
  assert.ok(P.aksi('FPP', r.id, 'AJUKAN').ok);
  assert.equal(P.db().usage.filter((u) => u.doc_no === r.no_fpp).length, 0);
  assert.match(P.lengkapiBudgetFPP(r.id, [{ no_budget_plan: 'BP-CX-01' }]).error, /Capex/);
  const l = P.lengkapiBudgetFPP(r.id, [{ no_budget_plan: 'BP-NC-04' }]);
  assert.ok(l.ok, l.error);
  assert.equal(P.sisaBudget({ no_budget_plan: 'BP-NC-04' }), 10_000_000 - 2_000_000);
  assert.ok(P.db().outbox.some((o) => o.dokumen_id === r.id && o.kejadian === 'BUDGET_FPP'));
  assert.ok(getFPP(r.id).tgl_budget_lengkap);
  assert.equal(P.lengkapiBudgetFPP(r.id, [{ no_budget_plan: 'BP-NC-04' }]).ok, false); // sekali saja
  P.setFlagBM(false);
});

test('FPP Budget Menyusul tidak tersedia untuk unit tanpa Budget Monitoring', () => {
  P.setFlagBM(false);
  const r = P.simpanFPP(fppDraft({ jenis_fpp: 'BM', dtl: [{ kd_jenis_biaya: 'JB04', atas_nama: 'Toko A', dpp: 2_000_000, ppn: 0, meterai: 0 }] }));
  assert.ok(r.ok, (r.errors || []).join()); assert.equal(getFPP(r.id).jenis_fpp, 'B');
});
