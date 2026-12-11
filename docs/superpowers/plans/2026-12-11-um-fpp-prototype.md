# Prototype UM & FPP (Portal v3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prototype HTML yang bisa diklik untuk modul UM, PJ, dan FPP. Memakai design system portal v3 dan mensimulasikan seluruh alur status antar peran.

**Architecture:**
- Satu file HTML per layar di `prototype/`, dengan struktur folder mengikuti route Laravel.
- `shell.js` membangun sidebar dan header portal-ui di sekeliling konten halaman.
- `store.js` adalah satu-satunya tempat logika alur: status, penomoran, budget, limit, selisih, JMU, dan cetak. Data disimpan di `localStorage`.
- Halaman hanya merender data dan memanggil `Proto.aksi(...)`. Logika di `store.js` diuji dengan `node --test`, sedangkan layar diverifikasi lewat sapuan Playwright.

**Tech Stack:**
- HTML + vanilla JS (ES2017, tanpa build step).
- `portal-ui.css`/`portal-ui.js` dari `shared-ui-package/resources/dist`, sudah termasuk Bootstrap 5 dan Bootstrap Icons.
- Node 18+ untuk unit test (`node:test`) dan server statis.
- Playwright MCP untuk sapuan visual.

**Spec:**
- `docs/2026-12-10-um-fpp-design.md`
- `docs/um-fpp-schema.dbml`

## Global Constraints

**Design system**
- Tiru markup `shared-ui-package/resources/views/components/{app-layout,sidebar,nav-tree-item,site-header}.blade.php`, beserta class `.wrapper`, `.main-sidebar`, `.content-wrapper-offset`, `.main-header`, dan `.content-wrapper.ds-content`.
- Hanya pakai komponen `.ds-*`: `ds-page-header`, `ds-section`, `ds-toolbar`, `ds-btn(-primary/-secondary/-ghost/-danger)`, `ds-btn-bar`, `ds-input`, `ds-label`, `ds-required`, `ds-form-grid`, `ds-table(-sm/-striped)`, `ds-badge-*`, `ds-alert-*`, `ds-tabs`, `ds-stepper`, `ds-stat-card`, `ds-empty-state`, `ds-dl`.
- CSS tambahan hanya di `assets/proto/proto.css` dan hanya memakai token `--t-*`. Hex hardcode dilarang.
- Dialog lewat `Portal.confirm` / `Portal.notify` / `Portal.toast` / `Portal.modal`. `alert()`, `confirm()`, `prompt()`, dan `swal` dilarang.
- Ikon hanya Bootstrap Icons (`<i class="bi bi-…">`).

**Halaman dan bahasa**
- Halaman harus bisa dibuka langsung lewat `file://` (tanpa fetch/XHR), tetapi verifikasi dijalankan lewat server lokal.
- Seluruh teks UI berbahasa Indonesia.

**Status dan aturan bisnis**
- Kode status `varchar(2)`:
  - UM: `N, A0, A1, A, K0, K, S, RT, X`
  - PJ: `N, A0, A1, P0, P, K0, S, RT, X`
  - FPP: `N, A0, A1, P0, K0, S, RT, X`
- Label badge:

  | Kode | Label | Badge |
  |---|---|---|
  | N | Draft | neutral |
  | A0 | Menunggu Kabag | warning |
  | A1 | Menunggu Verifikasi | warning |
  | A | Terverifikasi | info |
  | K0 | BK Dibuat (UM) / Menunggu Kasbank (PJ, FPP) | info |
  | K | Outstanding (UM) / Dana Diserahkan | brand |
  | P0 | Menunggu Pajak | warning |
  | P | Pajak Selesai | info |
  | S | Selesai | success |
  | RT | Dikembalikan | danger |
  | X | Batal | neutral |

- Format nomor dokumen:
  - UM: `UM/{kd_unit}/{kd_departemen}/{yyyymm}/{0001}`
  - FPP: `FPP/{kd_unit}/{yyyy}/{mm}/{0001}`
  - JMU: `JMU/{0001}/{mm}`, counter per unit + yyyymm.
- **selisih = jumlah UM − Σ(dpp + ppn + meterai)**. PPh tidak ikut. Penyelesaian: selisih < 0 → `BK`, > 0 → `BM`, = 0 → `JMU`.
- Cetakan PJ tidak menampilkan PPh.
- Kode jenis:
  - Jenis permintaan dana: `CX` Capex, `UM` Umum, `EV` Event.
  - Jenis UM: `NP` Non Pembelian, `PB` Pembelian, `BM` Budget Menyusul.
- Bila `fg_budget_monitoring = 'N'`:
  - semua pemilihan budget disembunyikan;
  - opsi jenis UM `BM` tidak ditampilkan;
  - COA diambil dari jenis biaya.
- Limit outstanding dihitung per pemohon dan per mata uang atas UM berstatus `A0`, `A1`, `A`, `K0`, `K`. Melebihi limit berarti diblokir.
- IDR harus bilangan bulat; mata uang lain boleh 2 desimal.
- Approval hanya Approve / Return per dokumen. Return wajib alasan.
- Cetak: versi template dikunci saat cetak pertama, nilai mengikuti data terkini. Cetakan ke-2 dan seterusnya diberi label "CETAK ULANG ke-n".
- Proyek ini bukan repo git, jadi **tidak ada langkah commit**.

## Review Focus

1. **Langkah tidak berurutan.** Contoh: tombol Approve ditekan pada dokumen yang statusnya sudah berubah di tab lain, atau Verifikator me-Return setelah Kasbank membuat bukti. `Proto.aksi` harus menolak dengan pesan yang jelas dan status tidak berubah.
2. **Mata uang campuran.** Pemohon punya UM IDR dan USD outstanding. Panel limit dan laporan harus menampilkan angka per mata uang, tidak pernah dijumlah lintas mata uang.
3. **Return lalu ajukan ulang.** Nomor dokumen tetap sama, riwayat berisi kedua siklus, dan pemakaian budget diperbarui, bukan digandakan.
4. **PJ dengan selisih 0 tetapi ada PPh.** Penyelesaiannya tetap JMU. Jurnal JMU seimbang, dan baris PPh memakai `coa_pph` dari hasil pajak.
5. **Unit dengan `fg_budget_monitoring = 'N'`.** Toggle diganti di tengah: form yang sudah ada tetap memakai flag yang tersalin di dokumen, dan field budget tidak muncul di dokumen baru.

Test untuk setiap poin di atas ditaruh di Task 2/3 (logika) dan Task 12 (sapuan UI).

---

## Struktur file

```
prototype/
  index.html                       Beranda
  assets/portal-ui/                salinan shared-ui-package/resources/dist (css, js, fonts, png)
  assets/proto/proto.css           tambahan (token --t-* saja)
  assets/proto/data.js             window.PROTO_SEED: master & dokumen contoh
  assets/proto/store.js            window.Proto (UMD; bisa di-require Node)
  assets/proto/ui.js               window.UI: helper render (badge, stepper, riwayat, tabel, uang, modal Return)
  assets/proto/shell.js            membangun layout + menu + pengalih peran + toggle BM + reset
  um/  pengajuan.html pengajuan-form.html perpanjangan.html pj.html pj-form.html
  fpp/ permohonan.html permohonan-form.html
  approval/ kabag.html verifikasi.html
  simulasi/ eksternal.html
  cetak/ um-permintaan.html um-pj.html fpp.html jmu.html
  laporan/ um-outstanding.html um-belum-pj.html pengajuan.html pertanggungjawaban.html transaksi.html
           jmu.html batal.html saldo-bulanan.html konsolidasi.html
  master/ hak-approve.html limit-outstanding.html user-departemen.html jenis-biaya.html
          template-cetak.html penomoran.html ubah-kepemilikan.html sinkronisasi.html
  tests/store.test.js              node --test
  tools/serve.js                   server statis untuk verifikasi
  README.md                        cara membuka, peran, skenario demo
```

**Pola setiap halaman:**

```html
<body data-menu="um/pengajuan" data-title="Pengajuan UM" data-root="../">
  <template id="page"> …konten… </template>
  <script src="../assets/proto/data.js"></script>
  <script src="../assets/proto/store.js"></script>
  <script src="../assets/proto/ui.js"></script>
  <script src="../assets/proto/shell.js"></script>      <!-- membangun DOM secara sinkron -->
  <script src="../assets/portal-ui/portal-ui.js"></script> <!-- harus SETELAH shell -->
  <script> /* logika halaman */ </script>
</body>
```

---

### Task 1: Kerangka, shell, dan server

**Files:**
- Create: `prototype/assets/portal-ui/*` (salin isi `D:\SMRA Project\portal_v3_app\shared-ui-package\resources\dist\`)
- Create: `prototype/assets/proto/shell.js`, `prototype/assets/proto/proto.css`, `prototype/tools/serve.js`, `prototype/index.html` (placeholder)

**Interfaces:**
- Produces:
  - `Shell.MENU`: array `{nama, icon?, children:[{nama, href, menu}]}`, dipakai Beranda.
  - Atribut body: `data-menu`, `data-title`, `data-root`.
  - Event `proto:changed` di `window`, dipicu saat peran, flag BM, atau data berubah.

- [ ] **Step 1: Salin dist portal-ui**
  Run: `cp -r "/d/SMRA Project/portal_v3_app/shared-ui-package/resources/dist/." "prototype/assets/portal-ui/"`
  Expected: ada `portal-ui.css`, `portal-ui.js`, `fonts/`, `summarecon.png`.

- [ ] **Step 2: Tulis `shell.js`**
  - Saat dieksekusi, `shell.js` membungkus isi `<template id="page">` ke dalam markup app-layout.
  - Menu: grup **Uang Muka**, **FPP**, **Approval**, **Cetak** (hanya lewat tombol di detail, jadi tidak ada di menu), **Laporan**, **Master**, **Simulasi**. Item aktif ditentukan dari `data-menu`, dan grupnya diberi `menu-open`.
  - Header:
    - unit pill statis `SPCK · Lokasi: Scientia Garden`;
    - tema;
    - **select Peran** (Pengaju / Kabag / Verifikator / Admin), disimpan lewat `Proto.setPeran`;
    - **toggle "Unit pakai Budget Monitoring"**, memanggil `Proto.setFlagBM(bool)`;
    - tombol **Reset data** (`Portal.confirm`, lalu `Proto.reset()`, lalu reload);
    - badge "PROTOTYPE".
  - Footer: "Prototype UM & FPP · Portal v3".

- [ ] **Step 3: Tulis `tools/serve.js`**
  Pakai `http.createServer` dengan root `prototype/` dan port dari `process.argv[2] || 5173`. Content-type ditentukan dari ekstensi (html, js, css, png, woff2).

- [ ] **Step 4: Verifikasi**
  1. Jalankan `node prototype/tools/serve.js` di background.
  2. Lewat Playwright buka `http://localhost:5173/index.html`.
  3. Snapshot harus menampilkan sidebar dengan grup menu, header dengan select Peran, dan **0 console error**.
  4. Ganti tema ke dark; latar konten harus berubah.

### Task 2: `store.js` inti dan alur Pengajuan UM

**Files:**
- Create: `prototype/assets/proto/data.js`, `prototype/assets/proto/store.js`
- Test: `prototype/tests/store.test.js`

**Isi `data.js`:**
- Unit `SPCK` (flag BM Y) dan `SMKG` (flag BM N).
- Departemen: `FIN`, `MKT`, `GA`.
- 6 karyawan: pengaju `11001` Andi (MKT), kabag `10010` Budi (MKT), verifikator `10020` Citra (FIN), admin `10030` Dewi, dan `11002`, `11003`.
- Hak approve MKT → Budi.
- Limit SPCK/MKT: IDR 3 UM / 50.000.000; USD 1 / 5.000.
- Item budget:
  - 4 Non Capex dengan `no_coa`, sisa plan masing-masing;
  - 2 Capex;
  - 1 alokasi Event "Launching Cluster Nava 2027".
- 2 PR SIPP, masing-masing dengan baris barang.
- Jenis biaya: 4 baris.
- Template cetak versi `2026-01` (nonaktif) dan `2028-01` (aktif) untuk 4 dokumen.
- Kurs USD 15.800 dan SGD 11.900.
- **Dokumen contoh** yang menutup semua status:
  - UM di `A0`, `A1`, `K` (IDR, sudah lewat jatuh tempo), `K` (USD), `RT`, `X`;
  - PJ di `A0` dan `P` dengan selisih 0 + PPh;
  - FPP di `A0` dan `P0`;
  - satu JMU.

**Interfaces (Produces, `window.Proto` / `module.exports`):**
- `Proto.init(storage?)`: memakai `localStorage` bila ada; Node memakai storage memori.
- `Proto.reset()`.
- `Proto.db()` mengembalikan `{um, pj, fpp, jmu, riwayat, penomoran, usage, cetakLog, outbox, master}`.
- `Proto.peran()` / `Proto.setPeran(p)`; `Proto.user()` mengembalikan karyawan sesuai peran.
- `Proto.flagBM()` / `Proto.setFlagBM(b)`.
- `Proto.today()`: bisa di-override lewat `Proto.setToday('2026-12-11')`.
- `Proto.nextNo(jenis, {kd_unit, kd_departemen, tgl})` mengembalikan string.
- `Proto.simpanUM(draft)` mengembalikan `{ok, id, no_um, errors[]}`. Membuat status `N` atau memperbarui `N`/`RT`, dan menyalin `fg_budget_monitoring`.
- `Proto.aksi(tipe, id, aksi, opts)` mengembalikan `{ok, error?}`.
  - `tipe`: `'UM'|'PJ'|'FPP'`.
  - `aksi`: `AJUKAN, APPROVE, RETURN, BATAL, PERPANJANG, PROSES_PENYELESAIAN`, plus simulasi `SIM_PAJAK, SIM_BK, SIM_SERAH, SIM_POSTING, SIM_VOID`.
  - Setiap aksi mengecek status asal dan peran, mengisi kolom user/tgl tahap, menulis `riwayat`, dan menulis `outbox` sesuai §8 spec.
- `Proto.limitInfo(nik, kd_mata_uang)` mengembalikan `{maks_qty, maks_jumlah, jatuh_tempo:{qty,jumlah}, belum:{qty,jumlah}, saldo:{qty,jumlah}}`.
- `Proto.sisaBudget(ref)`, dengan `ref = {no_budget_plan}|{budget_allocation_id}`, mengembalikan angka (plan − usage).
- `Proto.statusLabel(kode, tipe)` mengembalikan `{label, badge}`.

- [ ] **Step 1: Tulis test yang gagal**

```js
test('nomor UM berurutan per unit/dept/bulan', () => {
  assert.equal(P.nextNo('UM',{kd_unit:'SPCK',kd_departemen:'MKT',tgl:'2026-12-11'}),'UM/SPCK/MKT/202612/0001');
  assert.equal(P.nextNo('UM',{kd_unit:'SPCK',kd_departemen:'MKT',tgl:'2026-12-20'}),'UM/SPCK/MKT/202612/0002');
  assert.equal(P.nextNo('UM',{kd_unit:'SPCK',kd_departemen:'MKT',tgl:'2027-01-02'}),'UM/SPCK/MKT/202701/0001');
  assert.equal(P.nextNo('FPP',{kd_unit:'SPCK',tgl:'2026-12-11'}),'FPP/SPCK/2026/12/0001');
});
test('alur UM: N→A0→A1→A, peran salah ditolak', () => {
  const {id} = P.simpanUM(umNP(1_000_000));
  assert.equal(P.aksi('UM',id,'APPROVE').ok,false);            // masih N
  P.setPeran('Pengaju'); assert.ok(P.aksi('UM',id,'AJUKAN').ok); assert.equal(get(id).status,'A0');
  P.setPeran('Pengaju'); assert.equal(P.aksi('UM',id,'APPROVE').ok,false); // bukan Kabag
  P.setPeran('Kabag');   assert.ok(P.aksi('UM',id,'APPROVE').ok); assert.equal(get(id).status,'A1');
  P.setPeran('Verifikator'); assert.ok(P.aksi('UM',id,'APPROVE').ok); assert.equal(get(id).status,'A');
  assert.ok(P.db().outbox.some(o=>o.dokumen_id===id && o.tujuan==='AJ' && o.kejadian==='UM_VERIFIKASI'));
});
test('Return wajib alasan; ajukan ulang tetap nomor sama & usage tidak dobel', () => {
  const {id,no_um} = ajukan(umNP(2_000_000));
  P.setPeran('Kabag');
  assert.equal(P.aksi('UM',id,'RETURN',{catatan:''}).ok,false);
  assert.ok(P.aksi('UM',id,'RETURN',{catatan:'lampiran kurang'}).ok);
  assert.equal(get(id).status,'RT');
  P.setPeran('Pengaju'); P.simpanUM({...get(id), jumlah:1_500_000, dtl:[{...budgetLine, jumlah:1_500_000}]});
  assert.ok(P.aksi('UM',id,'AJUKAN').ok);
  assert.equal(get(id).no_um,no_um);
  assert.equal(P.db().usage.filter(u=>u.doc_no===no_um).reduce((s,u)=>s+u.harga_total,0),1_500_000);
});
test('limit per mata uang memblokir', () => {
  // seed: pemohon 11001 sudah punya 1 UM USD outstanding, limit USD 1
  P.setPeran('Pengaju');
  const r = ajukan({...umNP(100), kd_mata_uang:'USD'});
  assert.equal(r.ok,false); assert.match(r.error,/limit/i);
  assert.ok(ajukan(umNP(1_000_000)).ok);                      // IDR masih boleh
});
test('melebihi sisa budget diblokir; BM=N tidak cek budget', () => { /* sisa item < jumlah → ok:false /budget/; setFlagBM(false) lalu UM tanpa dtl → ok:true */ });
test('IDR desimal ditolak; USD 2 desimal boleh', () => { /* jumlah 1000.5 IDR → errors berisi /bilangan bulat/; USD 10.25 → ok */ });
test('batal hanya dari N/A0/RT dan menghapus usage', () => { /* status A1 → BATAL ok:false; A0 → ok, usage doc_no hilang */ });
test('UM Pembelian wajib PR dan tidak menulis usage', () => { /* jenis_um PB tanpa pr → errors /PR/; dengan pr → usage kosong */ });
```

- [ ] **Step 2: Jalankan test, pastikan gagal**
  Run: `node --test prototype/tests`
  Expected: FAIL, karena `store.js` belum ada.

- [ ] **Step 3: Implementasikan `data.js` dan `store.js`**
  - Gunakan pola UMD: `(function(root,f){typeof module==='object'?module.exports=f():root.Proto=f()})(this,…)`.
  - Di Node, seed di-require dari `../assets/proto/data.js`. Untuk itu `data.js` juga memakai UMD dan mengekspor `PROTO_SEED`.
  - Transisi didefinisikan sebagai tabel `TRANSISI[tipe][aksi] = {dari:[…], ke, peran:[…], efek(doc, opts)}`.
  - Kolom tahap mengikuti DBML: `user_submit/tgl_submit`, `user_approve_kabag/tgl_approve_kabag`, `user_approve_verifikasi/tgl_approve_verifikasi`, `user_return/tgl_return/catatan_return`, `user_batal/tgl_batal`.

- [ ] **Step 4: Jalankan test, pastikan lulus**
  Run: `node --test prototype/tests`
  Expected: semua PASS.

### Task 3: Logika PJ, FPP, simulasi eksternal, JMU, dan cetak

**Files:**
- Modify: `prototype/assets/proto/store.js`
- Test: `prototype/tests/store.test.js`

**Interfaces (Produces):**
- `Proto.simpanPJ(draft)` mengembalikan `{ok,id,errors}`.
  - Hanya untuk UM berstatus `K`, dan maksimal satu PJ yang bukan `X`.
  - Jenis `PB` mengisi baris awal dari `um_pengajuan_pr.data_pr`.
  - Jenis `NP` memakai default item dari `dtl` pengajuan.
  - Jenis `BM` mewajibkan item budget per baris bila flag BM `Y`.
- `Proto.hitungPJ(pj)` mengembalikan `{total_dpp, total_ppn, total_meterai, total_pemakaian, total_pph, selisih, penyelesaian:'BK'|'BM'|'JMU'}`.
- `Proto.simpanFPP(draft)` mengembalikan `{ok,id,no_fpp,errors}`. Jumlah akhir harus lebih dari 0.
- Aksi simulasi:
  - `SIM_PAJAK {pph_per_baris:[{id,pph,coa_pph}]}`: `P0` → `P` untuk PJ, `P0` → `K0` untuk FPP.
  - `SIM_BK`: `A` → `K0` untuk UM; tidak berlaku untuk PJ/FPP yang sudah `K0`.
  - `SIM_SERAH {no_bukti}`:
    - UM `K0` → `K`, mengisi `tgl_penyerahan` dan `kurs`, lalu menghitung ulang `tgl_jatuh_tempo` = penyerahan + 7 hari, digeser ke Senin bila jatuh di Sabtu/Minggu;
    - PJ/FPP `K0` → `S`;
    - PJ `S` membuat UM-nya `S` dan **mengganti usage UM dengan usage PJUM**.
  - `SIM_POSTING`: mengisi `tgl_posting_gl`.
  - `SIM_VOID` (hanya sebelum penyerahan):
    - UM `K0` → `A`, karena `K0` UM berarti "BK dibuat";
    - PJ/FPP tetap `K0`, karena `K0` di sana berarti "menunggu Kasbank";
    - semua kasus mengosongkan `no_bukti`/`tgl_bukti` dan menulis riwayat `VOID_BUKTI`.
- `PROSES_PENYELESAIAN` (Verifikator, PJ `P`):
  - BK/BM: menuju `K0`.
  - JMU: membuat `jmu` bernomor `JMU/{0001}/{mm}` beserta `dtl`, lalu PJ menjadi `S` dan UM menjadi `S`.
- `Proto.jurnalJMU(pj)` mengembalikan `[{no_coa, nama_perkiraan, debet, kredit}]`:
  - Kredit COA_UMK sebesar jumlah UM.
  - Debit COA baris sebesar dpp + ppn + meterai.
  - Per baris ber-PPh: Debit COA baris dan Kredit `coa_pph`, sebesar pph.
- `Proto.cetak(tipe, id)` mengembalikan `{template:{versi,view}, cetakan_ke, ulang:boolean}`.
  - Cetak pertama mengunci template aktif ke `doc.template_cetak_id`.
  - Setiap cetak menulis `cetakLog`.
- `Proto.terbilang(n, kd_mata_uang)` mengembalikan string, mis. `"Satu juta lima ratus ribu rupiah"`.

- [ ] **Step 1: Tulis test yang gagal**

```js
test('selisih tanpa PPh dan penyelesaian', () => {
  const h = P.hitungPJ(pjDari(5_000_000,[{dpp:4_000_000,ppn:440_000,meterai:10_000,pph:80_000}]));
  assert.equal(h.total_pemakaian,4_450_000); assert.equal(h.selisih,550_000); assert.equal(h.penyelesaian,'BM');
  assert.equal(P.hitungPJ(pjDari(1_000,[{dpp:1_200,ppn:0,meterai:0}])).penyelesaian,'BK');
});
test('PJ selisih 0 + PPh → lewat pajak lalu JMU seimbang dengan coa_pph', () => {
  const pj = sampaiP(pjDari(1_110_000,[{dpp:1_000_000,ppn:110_000,meterai:0}]),[{pph:20_000,coa_pph:'2-1310'}]);
  P.setPeran('Verifikator'); assert.ok(P.aksi('PJ',pj,'PROSES_PENYELESAIAN').ok);
  const j = P.db().jmu.at(-1); const d=sum(j.dtl,'debet'), k=sum(j.dtl,'kredit');
  assert.equal(d,k); assert.ok(j.dtl.some(x=>x.no_coa==='2-1310'&&x.kredit===20_000));
  assert.match(j.no_jmu,/^JMU\/\d{4}\/12$/);
  assert.equal(getPJ(pj).status,'S'); assert.equal(getUM(getPJ(pj).um_pengajuan_id).status,'S');
});
test('PJ selesai mengganti usage UM menjadi PJUM (tidak dobel)', () => { /* sum usage doc_type UM = 0, PJUM = total_pemakaian per item */ });
test('Return Verifikator ditolak setelah bukti dibuat', () => { /* PJ K0 → RETURN ok:false /Kasbank/ */ });
test('FPP tanpa cek pajak langsung K0', () => { /* Verifikator APPROVE {cek_pajak:false} → K0; dengan true → P0 */ });
test('cetak mengunci versi; ganti template aktif tidak mengubah dokumen lama', () => {
  const a = P.cetak('UM',id); assert.equal(a.template.versi,'2028-01'); assert.equal(a.ulang,false);
  P.setTemplateAktif('UM_PERMINTAAN','2026-01');
  const b = P.cetak('UM',id); assert.equal(b.template.versi,'2028-01'); assert.equal(b.cetakan_ke,2); assert.ok(b.ulang);
});
test('jatuh tempo digeser dari Sabtu ke Senin', () => { /* setToday Jumat 2026-12-11 → SIM_SERAH → +7 = Jumat 18 → tetap; setToday 2026-12-12 (Sabtu) → 19 Sabtu → 21 Senin */ });
test('terbilang', () => { assert.equal(P.terbilang(1_500_000,'IDR'),'Satu juta lima ratus ribu rupiah'); });
```

- [ ] **Step 2: Jalankan test, pastikan gagal**
  Run: `node --test prototype/tests`
  Expected: test baru FAIL.

- [ ] **Step 3: Implementasikan di `store.js`**
  Tambahkan fungsi-fungsi di atas, plus `Proto.setTemplateAktif(kode, versi)`.

- [ ] **Step 4: Jalankan test, pastikan lulus**
  Run: `node --test prototype/tests`
  Expected: semua PASS.

### Task 4: `ui.js` (helper render bersama)

**Files:**
- Create: `prototype/assets/proto/ui.js`

**Interfaces (Produces, `window.UI`):**
- `UI.uang(n, cur)`: IDR `Rp 1.500.000`; lainnya `USD 10,25`.
- `UI.tgl(iso)`: format `11/12/2026`.
- `UI.badge(kode, tipe)` mengembalikan HTML `.ds-badge-*`.
- `UI.stepper(tipe, doc)` mengembalikan HTML `.ds-stepper` berisi langkah §6.5 spec. Setiap langkah: selesai, aktif, atau menunggu, dengan siapa/kapan dari riwayat, no bukti, dan "sinkron terakhir".
- `UI.riwayat(tipe, id)` mengembalikan HTML daftar riwayat (waktu · user · aksi · catatan · sumber).
- `UI.tabel(cols, rows, {empty})` mengembalikan `.ds-table ds-table-striped`, atau `.ds-empty-state` bila kosong.
- `UI.mintaAlasan(judul)` mengembalikan `Promise<string|null>`. Memakai `Portal.modal` dengan textarea wajib dan tombol Batal / Return (`ds-btn-danger`). Promise resolve `null` bila batal.
- `UI.hasil(r, pesanOk)`: bila `r.ok`, tampilkan `Portal.toast.success(pesanOk)` lalu dispatch `proto:changed`; bila gagal, `Portal.notify.error('Tidak dapat diproses',{message:r.error||r.errors.join('\n')})`.
- `UI.param(name)`: membaca query string.

- [ ] **Step 1: Tulis `ui.js`**

- [ ] **Step 2: Verifikasi**
  Buat `prototype/_ui-check.html` sementara yang merender `UI.badge` untuk semua kode dan `UI.stepper` untuk satu UM `K` dan satu PJ `S`. Buka lewat Playwright.
  Expected: semua badge berlabel sesuai tabel Global Constraints, stepper tanpa `undefined`, dan 0 console error.
  Setelah itu hapus `_ui-check.html`.

### Task 5: Layar Pengajuan UM dan Perpanjangan

**Files:**
- Create: `prototype/um/pengajuan.html`, `prototype/um/pengajuan-form.html`, `prototype/um/perpanjangan.html`

**Interfaces:**
- Consumes: `Proto.simpanUM`, `Proto.aksi`, `Proto.limitInfo`, `Proto.sisaBudget`, `Proto.flagBM`, dan semua helper `UI.*`.
- Produces: URL detail `um/pengajuan-form.html?id={id}`, dipakai Beranda, Approval, dan Laporan.

**Daftar (`pengajuan.html`)**
- Toolbar: filter status, tahun, mata uang, dan pencarian (no UM / keperluan).
- Kolom: No UM, Tgl, Pemohon, Jenis UM, Mata Uang, Jumlah, Jatuh Tempo, Status.
- Tombol **Tambah**. Klik baris membuka detail.

**Form (`pengajuan-form.html`)**
- Header pakai `ds-form-grid`:
  - kiri: No UM (read-only), Tgl, Departemen, Diminta oleh (NIK + nama), Approver (select dari hak approve), Keperluan;
  - kanan: Jenis Permintaan Dana, Jenis UM, Mata Uang, Jumlah, Tgl Dibutuhkan, Jatuh Tempo, No Reff.
- Bagian yang berubah sesuai Jenis UM:
  - `NP` + BM=Y: tabel rincian budget. Kolom item mengikuti jenis dana: CX menampilkan item Capex, UM menampilkan Non Capex, EV menampilkan alokasi event. Setiap baris menampilkan sisa budget, dan total wajib sama dengan Jumlah.
  - `PB`: tombol "Pilih PR/SPK" membuka `Portal.modal` berisi daftar PR SIPP, lalu menampilkan ringkasan PR.
  - `BM`: `ds-alert-info` "Budget dipilih saat Pertanggungjawaban".
  - BM=N: tidak ada bagian budget, dan opsi `BM` disembunyikan.
- Panel samping **Limit outstanding**: `ds-stat-card` × 4 untuk mata uang terpilih.
- Bawah: tab **Progres** (`UI.stepper`) dan **Riwayat**.
- Tombol aksi muncul hanya bila sesuai status dan peran:
  - Simpan (`N`/`RT`), Ajukan, Batal (`N`/`A0`/`RT`);
  - Cetak, yang membuka `cetak/um-permintaan.html?id=`;
  - Buat PJ (status `K`), yang membuka `um/pj-form.html?um=`.
- Status `RT` menampilkan `ds-alert-danger` berisi `catatan_return`.

**Perpanjangan (`perpanjangan.html`)**
- Pilih UM `K` milik pengaju, isi tanggal baru dan alasan, lalu `Proto.aksi('UM',id,'PERPANJANG',{tgl,alasan})`.
- Di bawahnya tabel riwayat perpanjangan.

- [ ] **Step 1: Tulis ketiga halaman**

- [ ] **Step 2: Verifikasi alur lewat Playwright**
  1. Peran Pengaju: Tambah UM NP IDR 1.000.000 dengan 1 baris budget, lalu Simpan. Nomor yang muncul harus berpola `UM/SPCK/MKT/202612/`.
  2. Ajukan. Badge harus "Menunggu Kabag".
  3. Pilih jenis PB tanpa memilih PR, lalu Simpan. Harus muncul notify error berisi "PR".
  4. Matikan toggle BM. Bagian budget harus hilang dan opsi "Budget Menyusul" tidak ada.
  5. Console harus bersih.

### Task 6: Layar Pertanggungjawaban UM

**Files:**
- Create: `prototype/um/pj.html`, `prototype/um/pj-form.html`

**Daftar (`pj.html`)**
- Tab **Perlu PJ** (UM `K` milik user tanpa PJ aktif, dengan badge "lewat jatuh tempo" bila lewat) dan **PJ Saya** (semua PJ).

**Form (`pj-form.html?um=` atau `?id=`)**
- Ringkasan UM (`ds-dl`, read-only): No UM, Jenis dana, Jenis UM, Mata Uang, Jumlah, Tgl penyerahan, No bukti.
- Tabel baris pemakaian, kolom:
  - Item Budget (atau Jenis Biaya bila BM=N), COA (read-only, otomatis);
  - Proyek, Atas Nama, No Kwitansi, Tgl;
  - DPP, PPN (checkbox 11%), Meterai, Jumlah Akhir;
  - Keterangan;
  - **PPh** dan **COA PPh**, read-only dan hanya tampil setelah status ≥ `P`.
- Total: DPP, PPN, Meterai, Total Pemakaian, **Selisih**, dan `ds-alert` perkiraan penyelesaian:
  - "Karyawan mengembalikan sisa (BM)";
  - "Perusahaan membayar kekurangan (BK)";
  - "Habis terpakai, terbit JMU".
- Jenis `PB`: baris ditarik dari PR, kolom item terkunci, dan kwitansi bisa diisi.
- Tombol: Simpan, Ajukan, Batal, Cetak, plus tab Progres dan Riwayat.

- [ ] **Step 1: Tulis kedua halaman**

- [ ] **Step 2: Verifikasi lewat Playwright**
  1. Buat PJ untuk UM `K` IDR dengan pemakaian lebih kecil dari UM. Selisih positif dan alert "BM" harus tampil.
  2. Ubah DPP sampai selisih 0. Alert harus berubah ke "JMU".
  3. Untuk UM `PB`, baris harus terisi dari PR.
  4. Console harus bersih.

### Task 7: Layar FPP

**Files:**
- Create: `prototype/fpp/permohonan.html`, `prototype/fpp/permohonan-form.html`

**Daftar**
- Sama dengan daftar UM: filter status, tahun, mata uang.
- Kolom: No FPP, Tgl, Pemohon, Jenis Dana, Mata Uang, Jumlah Akhir, Status.

**Form**
- Header: No FPP, Tgl, Departemen, Diminta oleh, Approver, Jenis Permintaan Dana, Mata Uang, Natura (checkbox, hanya bila `fpp_user_departemen.boleh_natura`), Keterangan.
- Tabel berkas: kolom sama dengan PJ ditambah No Faktur / Tgl Faktur dan NIK Natura (bila natura), plus item budget per baris bila BM=Y.
- Total read-only: DPP, PPN, PPh, Meterai, Jumlah Akhir. Cek Pajak tampil read-only (ditentukan Verifikator).
- Tombol aksi, Progres, dan Riwayat sama polanya dengan UM.

- [ ] **Step 1: Tulis kedua halaman**

- [ ] **Step 2: Verifikasi lewat Playwright**
  1. Buat FPP USD 2 baris dengan desimal. Total harus benar dan nomor berpola `FPP/SPCK/2026/12/`.
  2. Ajukan dengan jumlah 0. Harus muncul error "lebih dari 0".
  3. Console harus bersih.

### Task 8: Approval Kabag, Verifikasi, dan Simulasi Eksternal

**Files:**
- Create: `prototype/approval/kabag.html`, `prototype/approval/verifikasi.html`, `prototype/simulasi/eksternal.html`

**Approval Kabag (`kabag.html`)**
- `ds-tabs`: Pengajuan UM · PJ UM · FPP, dengan jumlah di setiap tab.
- Setiap dokumen berstatus `A0` dengan `nik_approver` = user, dan bukan dokumen milik sendiri, tampil sebagai `ds-section` kartu berisi:
  - No, Tgl, Pemohon, Seksi, Jenis dana / jenis UM, Mata Uang + Jumlah, Keperluan;
  - baris detail untuk PJ/FPP dan rincian budget/PR untuk UM;
  - tautan "Lihat detail".
- Setiap kartu punya dua tombol: **Approve** (`ds-btn-primary`, dengan `Portal.confirm`) dan **Return** (`ds-btn-danger`, dengan `UI.mintaAlasan`).

**Verifikasi (`verifikasi.html`)**
- Tab Pengajuan UM, PJ UM, FPP (status `A1`), dan **Penyelesaian PJ** (status `P`).
- Tab Pengajuan UM punya filter nominal: Semua, ≤1 jt, 1–2 jt, >2 jt.
- Tab FPP: kartu berisi radio **Cek Pajak** Ya/Tidak, dengan default Ya, yang dikirim sebagai opts.
- Tab Penyelesaian: menampilkan Selisih, total PPh, jenis penyelesaian, dan tombol **Proses** (`PROSES_PENYELESAIAN`). Untuk JMU, setelah proses muncul tautan "Cetak JMU".

**Simulasi (`eksternal.html`)**
- Tabel dokumen yang menunggu pihak luar, dengan tombol per baris:
  - **Pajak**: selesai pengecekan. Modal berisi input PPh dan COA PPh per baris. Default PPh 2% DPP untuk baris pertama, COA `2-1310`.
  - **Kasbank**: BK/BM dibuat, Dana diserahkan (input no bukti, default `BK/0001/12`), Posting GL, Void bukti.
- Di bawahnya tabel **Outbox** (tujuan, kejadian, status) supaya kiriman ke `aj_*` / budget terlihat.

- [ ] **Step 1: Tulis ketiga halaman**

- [ ] **Step 2: Verifikasi alur ujung-ke-ujung lewat Playwright**
  1. Pengaju membuat dan mengajukan UM.
  2. Kabag me-Return dengan alasan. Di form pengaju harus muncul alert alasan.
  3. Pengaju mengajukan ulang.
  4. Kabag Approve, lalu Verifikator Approve.
  5. Simulasi: BK, lalu Serah. Status harus `K` dengan jatuh tempo terisi.
  6. Pengaju membuat PJ dengan selisih 0, lalu Ajukan.
  7. Kabag Approve, Verifikator Approve. Status harus `P0`.
  8. Simulasi Pajak dengan PPh, lalu Verifikator Proses. Harus terbit JMU, PJ dan UM `S`.
  9. Console harus bersih.

### Task 9: Beranda

**Files:**
- Modify: `prototype/index.html`

Isi sesuai peran aktif:
- **Kartu tugas** (`ds-stat-card`):
  - Pengaju: Draft/Dikembalikan · Perlu PJ · Lewat jatuh tempo;
  - Kabag: Menunggu approval;
  - Verifikator: Menunggu verifikasi · Siap penyelesaian;
  - Admin: Outbox gagal.
- **Tabel "Dokumen saya terbaru"**: UM, PJ, dan FPP digabung, 10 terakhir.
- **Panel "Skenario demo"**: langkah singkat alur ujung-ke-ujung (sama dengan Task 8 Step 2) dengan tautan ke tiap layar.

- [ ] **Step 1: Tulis halaman**

- [ ] **Step 2: Verifikasi**
  Ganti peran keempat-empatnya. Kartu harus berubah sesuai peran, angkanya cocok dengan seed (Kabag ≥ 2 menunggu), dan console bersih.

### Task 10: Cetak (4 dokumen × 2 versi template)

**Files:**
- Create: `prototype/cetak/um-permintaan.html`, `prototype/cetak/um-pj.html`, `prototype/cetak/fpp.html`, `prototype/cetak/jmu.html`

**Setiap halaman**
- Memanggil `Proto.cetak(tipe,id)` sekali saat dimuat.
- Bar atas (`.no-print`) berisi:
  - info "Format: v{versi} (terkunci sejak cetakan pertama {tgl})";
  - tombol **Cetak** (`window.print()`);
  - catatan "Ganti template aktif di Master › Template Cetak untuk mendemokan dokumen baru vs lama".
- Badan cetak dirender oleh fungsi `render_{versi}(doc)`. Isi field mengikuti §10 spec.
- Label "CETAK ULANG ke-n" muncul bila `ulang`.
- `@media print` menyembunyikan shell dan bar atas.

**Perbedaan versi** (perbedaan visual saja, isi sama):
- **v2026-01**: kop kiri dengan logo, label tabel klasik, 3 kotak tanda tangan.
- **v2028-01**: kop tengah, tabel bergaris tipis, blok QR placeholder "Verifikasi dokumen", 4 kotak tanda tangan.

**Isi khusus per dokumen**
- `um-pj.html`: tidak ada kolom maupun total PPh, hanya "Total" dan "Selisih".
- `jmu.html`: tabel jurnal dari `jmu.dtl` beserta total debet = kredit.

- [ ] **Step 1: Tulis keempat halaman**

- [ ] **Step 2: Verifikasi**
  1. Cetak sebuah UM: harus v2028-01 tanpa label ulang.
  2. Ganti template aktif ke 2026-01, lalu buka ulang. Harus tetap v2028-01 dengan "CETAK ULANG ke-2".
  3. Cetak UM lain yang belum pernah dicetak: harus v2026-01.
  4. Pastikan cetakan PJ tidak memuat teks "PPh".
  5. Emulasikan media print: shell harus tersembunyi.

### Task 11: Laporan (9) dan Master (8)

**Files:**
- Create: 9 file `prototype/laporan/*.html` dan 8 file `prototype/master/*.html` (lihat Struktur file)

**Interfaces:**
- Produces: `UI.laporan({filters:[…], cols:[…], rows:(f)=>[…], groupBy:'kd_mata_uang'})`, ditambahkan ke `ui.js`. Fungsi ini merender toolbar filter, tombol Tampilkan, tombol Ekspor Excel (toast "Contoh: diekspor sebagai .xlsx"), dan tabel dengan **subtotal per mata uang**.

**Laporan**
- Filter dan kolom persis tabel §10 spec. Isinya diturunkan dari `Proto.db()`, bukan diketik manual.
- Umur = hari ini − tgl penyerahan. Keterlambatan = hari ini − jatuh tempo, bila positif, ditampilkan dengan badge danger.
- Konsolidasi: kolom per unit dibuat dinamis dari data (SPCK, SMKG).

**Master** (CRUD di localStorage lewat `Portal.modal` form; hapus memakai `Portal.confirm` danger)
- `hak-approve`: unit/lokasi/departemen/approver.
- `limit-outstanding`: dengan kolom mata uang.
- `user-departemen`: wajib proyek, boleh natura.
- `jenis-biaya`: kode, nama, COA.
- `template-cetak`: daftar versi per dokumen, tombol "Jadikan aktif" (memanggil `Proto.setTemplateAktif`). File view tidak bisa diedit.
- `penomoran`: tabel counter read-only.
- `ubah-kepemilikan`: pilih dokumen (UM/FPP yang belum `S`/`X`), user baru, dan alasan. Menulis riwayat `UBAH_KEPEMILIKAN`.
- `sinkronisasi`: tabel outbox dengan filter status dan tombol "Coba ulang" untuk baris `E`. Seed punya 1 baris gagal.

- [ ] **Step 1: Tulis `UI.laporan` dan 9 laporan**

- [ ] **Step 2: Tulis 8 master**

- [ ] **Step 3: Verifikasi**
  1. Laporan UM Outstanding harus memuat UM `K` IDR dan USD dengan subtotal terpisah, serta UM lewat jatuh tempo bertanda keterlambatan.
  2. Ubah limit USD di master, lalu ajukan UM USD. Hasilnya harus mengikuti limit baru.
  3. Console harus bersih.

### Task 12: Sapuan akhir dan README

**Files:**
- Create: `prototype/README.md`

**Isi README**
- Cara membuka: dobel klik `index.html`, atau `node tools/serve.js`.
- Penjelasan pengalih peran dan toggle Budget Monitoring.
- Skenario demo.
- Peta layar → route Laravel → menu `T_MODUL`. Contoh: `um/pengajuan.html` → `GET /um/pengajuan` → `um/pengajuan`.
- Catatan "yang khusus prototype": pengalih peran, simulasi eksternal, dan localStorage.

- [ ] **Step 1: Tulis README**

- [ ] **Step 2: Sapuan Playwright di semua halaman**
  Lewat server lokal, untuk setiap halaman di bawah `prototype/` (kecuali `tests`/`tools`):
  1. Halaman dibuka tanpa console error.
  2. Teks tidak mengandung `undefined`, `NaN`, atau `[object`.
  3. Tidak ada elemen `.content-wrapper` yang melebar (`scrollWidth > clientWidth`).
  4. Tidak ada `<select>` kosong.
  5. Halaman dicek dalam tema light **dan** dark.
  6. Satu putaran tambahan dengan toggle BM = N.
  7. Satu putaran dengan peran yang salah untuk aksi, misalnya Pengaju membuka `approval/kabag.html`. Hasilnya harus `ds-empty-state`, bukan error.

  Expected: 0 temuan.

- [ ] **Step 3: Jalankan unit test terakhir**
  Run: `node --test prototype/tests`
  Expected: semua PASS.
