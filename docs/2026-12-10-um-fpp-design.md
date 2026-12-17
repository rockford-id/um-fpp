# Desain: Rewrite UM & FPP ke Portal v3 (Prototype + Spesifikasi)

Tanggal: 2026-12-10 · Revisi 2 · Status: draft untuk review
Skema: `docs/um-fpp-schema.dbml` (tempel di dbdiagram.io)

## 1. Latar & tujuan

Aplikasi Uang Muka (UM), Pertanggungjawaban UM (PJ/PJT) dan Form Permohonan Pembayaran (FPP) saat ini ada di portal v1 (CodeIgniter 1.x, SQL Server `websa`: `controllers/um/*`, `controllers/cb/transaksi_man.php`). Aplikasi ini ditulis ulang ke **portal v3** (Laravel 12 + `summarecon/portal-ui`, database **PostgreSQL**).

Yang dikerjakan **sekarang** hanya tiga artefak untuk developer yang nanti membangun aplikasinya:

1. **Prototype HTML** yang bisa diklik, dengan design system portal v3.
2. **Dokumen desain ini.**
3. **Skema DBML** (`docs/um-fpp-schema.dbml`).

### Ringkas bisnis

- **UM (cash advance):** karyawan meminta dana dulu, lalu mempertanggungjawabkan pemakaiannya.
  - Pengajuan: Pengajuan UM → Approval Kabag → Verifikasi Dokumen → Kasbank Entry Finance (BK) → Penyerahan Dana → Kasbank Entry Accounting → Posting GL.
  - Pertanggungjawaban: PJ UM → Approval Kabag → Verifikasi Dokumen → Pengecekan Pajak → penyelesaian **BK** (pemakaian > UM), **BM** (ada sisa), atau **JMU** (pemakaian = UM).
- **FPP (reimbursement):** karyawan belanja dengan dana pribadi lalu di-reimburse. Alurnya sama dengan PJ UM (Pengecekan Pajak dilewati bila `cek_pajak = false`) dan berakhir di BK.
- **Jurnal:** UM/FPP hanya menulis voucher ke **Auto Journal** (`aj_*`). Job Auto Journal yang meneruskan ke `cb_transaksi` → `cb_mst_jurnal` dkk. → `gl_mst_jurnal_temp` → `gl_mst_jurnal` (§8). JMU langsung jalur GL.
- **Budget:** pengajuan & pemakaian dicatat ke **Budget Monitoring** (`bm_*`) bila unit memakai budget monitoring (§7.6).

## 2. Goals / non-goals / anti-goals

**Goals**
- Prototype mencakup seluruh layar milik modul UM & FPP, dengan simulasi alur status antar peran.
- Tampilan 100% portal-ui (sidebar, header, tema light/dark/warm, komponen `.ds-*`). Setiap halaman prototype bisa dipindah 1:1 menjadi Blade view.
- Spesifikasi cukup lengkap untuk membangun tanpa membaca kode CodeIgniter lama.
- Memperbaiki kelemahan sistem lama (§9).
- Cetak ulang dokumen lama memakai **format cetak saat dokumen itu pertama dicetak** (§7.4).

**Non-goals**
- Tidak membangun aplikasi Laravel, migration, atau API sekarang.
- Tidak merancang layar milik modul lain: Pengecekan Pajak; Kasbank Entry Finance, Penyerahan Dana, Kasbank Entry Accounting, Posting GL (Kasbank); layar Budget Monitoring; Auto Journal. Langkah-langkah ini tampil sebagai **status/tanggal** di tracker progres, dan prototype menyediakan tombol "Simulasi" untuk memajukannya.
- Tidak ada migrasi data lama.

**Anti-goals** (gagal walaupun "jalan")
- Styling sendiri atau warna hardcode di luar token `--t-*`.
- Nomor dokumen ganda.
- Budget terhitung dua kali (UM lalu PJUM, atau PR lalu UM Pembelian).
- Cetak ulang dokumen lama yang berubah format diam-diam.

## 3. Constraints

- Ikuti `boilerplate-modul/CLAUDE.md` dan `shared-ui-package/DESIGN-SYSTEM.md`:
  - layout `x-portal-ui::app-layout :ds-content="true"`
  - komponen `.ds-*`
  - `Portal.confirm/notify/toast` (bukan `alert`/`swal`)
  - Bootstrap Icons
  - CSS kustom hanya memakai token `--t-*`
- Laravel: controller tipis, logika di `app/Services`, query di `app/Models`. Route per menu memakai `ensure.menu.unit:<modul>/<menu>`, yang harus cocok dengan `T_MODUL.controller`.
- Hak akses mengikuti HTTP method: GET bebas, POST/PUT/PATCH butuh `can_insert`, DELETE butuh `can_delete`. Form tulis mengirim hidden `kd_unit` dan `kd_lokasi`.
- **Nama tabel:** awalan `um_*` untuk UM (termasuk PJ dan JMU), `fpp_*` untuk FPP. Tabel pendukung dibuat satu per awalan.
- **Status memakai kode 2 karakter** `varchar(2)`, mengikuti pola Budget Monitoring (§6).
- Database UM/FPP: PostgreSQL. Uang `numeric(18,2)`, kurs `numeric(18,6)`.
- **Database lain yang disentuh:**
  - websa (SQL Server, nanti PostgreSQL): `t_sub_unit` (baca), `cb_*` (hanya baca, cadangan status)
  - Fintegra (PostgreSQL): `aj_*`
  - Budget Monitoring (PostgreSQL): `bm_*`
  - SIPP/SPK (SQL Server): PR/SPK

  Masing-masing diakses lewat koneksi Laravel terpisah dan Query Builder, tanpa SQL khusus vendor.

## 4. Approaches (bentuk prototype)

| Opsi | Ringkas | Trade-off |
|---|---|---|
| **A. Multi-file HTML + data bersama + simulasi alur** ✅ dipilih | Satu file HTML per layar, struktur folder mengikuti route Laravel. Shell (sidebar/header) disisipkan oleh satu script. Data contoh ada di satu file JS, status di `localStorage`. | Paling mudah dipindah ke Blade, dan alur antar peran bisa dijalani. Sedikit lebih banyak kerja. |
| B. Single-page app (hash routing) | Semua layar dalam satu file. | Pemetaan ke Blade kabur. |
| C. Layar statis | Tanpa interaksi. | Perpindahan status dan cabang BK/BM/JMU tidak terlihat. |

Sudah diputuskan sebelumnya:
- prototype berupa HTML, bukan Blade di boilerplate;
- cakupan hanya UM & FPP.

## 5. Peran

| Peran | Tugas |
|---|---|
| **Pengaju** | Membuat dan mengubah UM / PJ / FPP, membatalkan UM / FPP (PJ tidak bisa dibatalkan); perpanjangan; melihat progres; mencetak |
| **Kabag** | Approve / Return pengajuan UM, PJ, FPP |
| **Verifikator** (Finance) | Approve / Return verifikasi dokumen; menentukan Cek Pajak FPP; memproses penyelesaian PJ (BK/BM/JMU); mencetak JMU |
| **Admin UM** | Master hak approve, limit outstanding, user departemen, template cetak, ubah kepemilikan; melihat counter penomoran |
| *(modul lain)* | Pajak, Kasbank, Accounting, Budget Monitoring, Auto Journal: disimulasikan di prototype |

- Kabag ditentukan oleh `*_hak_approve` (unit + lokasi + departemen). Pengaju memilih satu approver, dan approver tidak melihat dokumen miliknya sendiri.
- Verifikator dan Admin ditentukan oleh akses menu portal (`T_MODUL` + `T_ROLE_PRIVILEGE` per unit).
- Prototype punya **pengalih peran** di header. Fitur ini khusus prototype.

## 6. Status & alur

### 6.1 Pola

Setiap dokumen punya **satu kolom `status varchar(2)`**:

- **Huruf** = tahap.
- **Angka** = sedang menunggu langkah ke-n dalam tahap itu.
- **Huruf tanpa angka** = tahap selesai.

Pola ini sama dengan Budget Monitoring (`N → A0 → A1 → A2 → A`).

Di samping status, header menyimpan **kolom user + tanggal untuk tiap tahap penting**, misalnya `user_approve_kabag`/`tgl_approve_kabag` (pola sama dengan `bm_budget_req`). Gunanya agar filter dan laporan berdasarkan tanggal cukup memakai `WHERE` di header. Tabel riwayat (`*_riwayat`) menyimpan jejak lengkap, termasuk Return berulang dan kejadian dari Kasbank/Pajak, dan menjadi sumber tracker progres.

Contoh query:

| Kebutuhan | Query |
|---|---|
| Antrian Kabag | `status = 'A0'` |
| Antrian Verifikasi | `status = 'A1'` |
| UM outstanding | `status = 'K'` |
| Disetujui Kabag dalam periode | `tgl_approve_kabag BETWEEN …` |

**Approval memakai dua tombol per dokumen: Approve / Return.** Tidak ada simpan massal dan tidak ada "Pending".
- Return mengembalikan dokumen ke pengaju (status `RT`) dengan **alasan wajib** yang tampil ke pengaju. Pengaju memperbaiki lalu mengajukan lagi dengan nomor yang sama, dan status kembali ke `A0`.
- Pembatalan (`X`) hanya bisa dilakukan oleh pengaju.

### 6.2 Kode status

**Pengajuan UM (`um_pengajuan.status`)**

| Kode | Arti | Diubah oleh |
|---|---|---|
| `N` | Draft | Pengaju |
| `A0` | Menunggu approval Kabag | Pengaju (Ajukan) |
| `A1` | Menunggu Verifikasi Dokumen | Kabag (Approve) |
| `A` | Terverifikasi: `cb_transaksi` terkirim, menunggu Kasbank | Verifikator (Approve) |
| `K0` | BK sudah dibuat, menunggu penyerahan dana | Sinkron Kasbank |
| `K` | Dana diserahkan, **UM outstanding** | Sinkron Kasbank |
| `S` | Selesai: PJ-nya selesai | Otomatis saat PJ `S` |
| `RT` | Dikembalikan ke pengaju | Kabag / Verifikator (Return) |
| `X` | Batal | Pengaju (hanya dari `N`, `A0`, `RT`) |

Posting GL (Kasbank Entry Accounting / Posting GL) **bukan status** dan tidak disimpan di dokumen UM/PJ/FPP (keputusan 18). Hanya `um_jmu.tgl_posting_gl` yang dicatat, karena JMU langsung lewat jalur GL.

**PJ UM (`um_pertanggungjawaban.status`)**

| Kode | Arti |
|---|---|
| `N` | Draft |
| `A0` | Menunggu Kabag |
| `A1` | Menunggu Verifikasi Dokumen |
| `P0` | Menunggu Pengecekan Pajak (`cb_transaksi` PENGEMBALIAN terkirim, `valid_transaksi='N'`) |
| `P` | Pajak selesai, menunggu proses penyelesaian oleh Verifikator |
| `K0` | Menunggu Kasbank (BK atau BM) |
| `S` | Selesai: BK/BM sudah diserahkan, atau JMU sudah dibuat |
| `RT` | Dikembalikan |

Return oleh Verifikator masih boleh di `P0`/`P` selama Kasbank belum membuat bukti. Saat itu baris `cb_transaksi` di-nonaktifkan (`fg_aktif='N'`).

**FPP (`fpp_permohonan.status`)**

| Kode | Arti |
|---|---|
| `N` | Draft |
| `A0` | Menunggu Kabag |
| `A1` | Menunggu Verifikasi Dokumen |
| `P0` | Menunggu Pajak (dilewati bila `cek_pajak = false`) |
| `K0` | Menunggu BK Kasbank |
| `S` | Selesai: dana diserahkan |
| `RT` | Dikembalikan |
| `X` | Batal |

### 6.3 Alur

```
UM :  N ─Ajukan▶ A0 ─Approve Kabag▶ A1 ─Approve Verifikator▶ A ─[BK]▶ K0 ─[Penyerahan]▶ K ─[PJ selesai]▶ S
             ▲        │Return               │Return
             └── RT ◀─┴─────────────────────┘          N/A0/RT ─Batal▶ X

PJ :  N ▶ A0 ▶ A1 ▶ P0 ─[Pajak selesai]▶ P ─Proses penyelesaian▶
        selisih < 0 → K0 (BK) ─[penyerahan]▶ S
        selisih > 0 → K0 (BM) ─[penyerahan]▶ S
        selisih = 0 → JMU via Auto Journal (GL) ▶ S

FPP:  N ▶ A0 ▶ A1 ─(cek_pajak)▶ P0 ─[Pajak selesai]▶ K0 ─[penyerahan]▶ S
                  └(tanpa pajak)────────────────────▶ K0
```

- Saat dana diserahkan (`K`), `no_bukti`, `tgl_bukti`, dan `kurs` terisi. Tanggal yang diakui sebagai tanggal penyerahan adalah `tgl_bukti` (tidak ada kolom `tgl_penyerahan`). `tgl_jatuh_tempo` dihitung ulang menjadi tgl bukti + N hari, digeser ke hari kerja bila jatuh di Sabtu/Minggu. N diatur di konfigurasi (lama: 7).
- Satu UM punya paling banyak satu PJ aktif. PJ hanya bisa dibuat untuk UM berstatus `K`.
- **selisih = jumlah UM − Σ(DPP + PPN + meterai).** PPh **tidak** ikut. PPh diisi per baris saat Pengecekan Pajak dan otomatis masuk jurnal, tetapi **tidak tampil di cetakan PJ** (diputuskan pemilik).
- Mata uang PJ sama dengan mata uang UM-nya.
- Verifikator tidak dapat me-Return UM yang sudah `A` (voucher sudah terkirim ke Kasbank); koreksinya lewat jalur Kasbank (void bukti) atau Batal.

### 6.4 Perpanjangan UM

Pengaju mengubah `tgl_jatuh_tempo` UM berstatus `K`. Tanggal baru tidak boleh sebelum hari ini, dan alasan wajib diisi. Perubahan dicatat di `um_perpanjangan`.

### 6.5 Tracker progres

Setiap layar detail menampilkan `.ds-stepper`. Setiap langkah menunjukkan siapa dan kapan; untuk langkah Kasbank juga no bukti dan tanggal, plus waktu sinkron terakhir.

- **UM:** Diajukan · Approve Kabag · Verifikasi Dokumen · BK Finance · Dana Diserahkan. Lalu bagian PJ: Diajukan · Approve Kabag · Verifikasi · Cek Pajak · Penyelesaian (BK/BM/JMU) · Selesai.
- **FPP:** Diajukan · Approve Kabag · Verifikasi · Cek Pajak (atau "dilewati") · BK Finance · Dana Diserahkan.

## 7. Aturan penting

### 7.1 Penomoran (perbaikan)

Lama: nomor dari `max + 1` tanpa penguncian, sehingga bisa ganda.

Baru: tabel counter `um_penomoran` / `fpp_penomoran`. Nomor diambil secara atomik di dalam transaksi yang sama dengan insert dokumen:

```sql
INSERT INTO um_penomoran (jenis_dokumen, kd_unit, kd_departemen, periode, nomor_terakhir)
VALUES ('UM', :unit, :dept, '202612', 1)
ON CONFLICT (jenis_dokumen, kd_unit, kd_departemen, periode)
DO UPDATE SET nomor_terakhir = um_penomoran.nomor_terakhir + 1, updated_at = now()
RETURNING nomor_terakhir;
```

Kolom nomor juga diberi `UNIQUE` sebagai pengaman.

| Dokumen | Format (dipertahankan) | Kunci counter |
|---|---|---|
| UM | `UM/{kd_unit}/{kd_departemen}/{yyyymm}/{0001}` | UM, unit, dept, yyyymm |
| FPP | `FPP/{kd_unit}/{yyyy}/{mm}/{0001}` | unit, yyyymm |
| JMU | `JMU/{0001}/{mm}`, unik per unit + periode | JMU, unit, yyyymm |
| PJ | memakai nomor UM-nya | — |

- Nomor diberikan saat pertama kali disimpan.
- Dokumen batal tetap menyimpan nomornya.
- Admin hanya bisa melihat counter.

### 7.2 Limit outstanding

- Dicek saat UM diajukan, atas **pemohon** ("diminta oleh").
- Yang dihitung: jumlah dan nominal UM berstatus `A0`…`K` milik pemohon.
- Limit berlaku **per mata uang**: departemen + mata uang, dengan fallback unit + mata uang.
- Melebihi limit berarti **diblokir**.
- Form menampilkan panel Limit · Sudah jatuh tempo · Belum jatuh tempo · Saldo, per mata uang.

### 7.3 Validasi (dipertahankan dari sistem lama)

- Field wajib: departemen, jumlah, keperluan, approver, jenis permintaan dana, jenis UM.
- Tanggal pengajuan UM tidak bisa dipilih: otomatis tanggal hari ini saat dokumen dibuat (keputusan pemilik, 2026-12-11).
- "Diminta oleh" tidak bisa dipilih: otomatis user yang login. Pemohon hanya bisa berubah lewat Ubah Kepemilikan oleh Admin (keputusan pemilik, 2026-12-11).
- Jatuh tempo tidak diisi saat pengajuan. Jatuh tempo terisi otomatis saat Finance menyerahkan dana (tgl bukti + konfigurasi hari jatuh tempo, digeser ke hari kerja). Setelah itu hanya bisa diubah lewat Perpanjangan UM, dan tanggal baru tidak boleh sebelum hari ini (keputusan pemilik, 2026-12-11).
- FPP mengikuti aturan yang sama: tanggal FPP otomatis hari ini dan "Diminta oleh" otomatis user login (keputusan pemilik, 2026-12-11).
- Nominal IDR harus bilangan bulat; mata uang lain boleh 2 desimal.
- Pada baris PJ/FPP, checkbox PPN mengisi otomatis tarif × DPP. Tarif diambil dari konfigurasi.
- Jumlah akhir baris = DPP + PPN + meterai.
- Proyek wajib bila departemen ditandai wajib proyek.
- Jumlah akhir FPP harus lebih dari 0.

### 7.4 Cetak: format terkunci, nilai terkini

- **Template berversi dan tidak pernah diedit setelah dipakai.** Setiap format adalah satu Blade view, misalnya `cetak/um-permintaan/v2026-01.blade.php`. Perubahan format dibuat sebagai file versi baru. Daftar versi ada di `um_template_cetak` / `fpp_template_cetak`.
- **Versi dikunci ke dokumen saat pertama dicetak** (`template_cetak_id` di header). Cetak berikutnya selalu memakai versi itu.
- **Nilai mengikuti data terkini.** Kalau ada perubahan data lalu dicetak ulang, nilainya baru tetapi formatnya tetap format lama (diputuskan pemilik).
- Setiap cetak dicatat di `*_cetak_log`. Cetakan ke-2 dan seterusnya diberi tanda "CETAK ULANG ke-n".

Dokumen yang dicetak:
- **Permintaan Uang Muka**
- **Pertanggung Jawaban Uang Muka**: tanpa kolom PPh; total dan selisih sebelum PPh
- **Form Permohonan Pembayaran**
- **Jurnal Memorial (Uang Muka)**

Isi cetakan mengikuti cetakan lama (§10). Varian kotak tanda tangan per departemen disimpan di `konfigurasi` template. Terbilang butuh helper baru.

### 7.5 Multi mata uang

- Setiap dokumen punya `kd_mata_uang`, dan baris mengikuti mata uang header.
- Limit dan laporan dihitung per mata uang. Nominal tidak dijumlah lintas mata uang.
- Kurs diambil dari bukti BK saat dana diserahkan (lewat sinkron). JMU memakai kurs UM.
- Prototype menyertakan contoh dokumen USD dan SGD.

### 7.6 Budget (Budget Monitoring)

**Berlaku hanya bila `t_sub_unit.fg_budget_monitoring = 'Y'`** untuk unit dokumen. Bila `N`:
- semua pemilihan budget (pengajuan, PJ, FPP) disembunyikan dan tidak divalidasi;
- jenis UM "Budget Menyusul" tidak ditampilkan;
- COA baris dipilih user langsung dari master COA GL (akun biaya).

**Jenis permintaan dana** (header UM, PJ, FPP), wajib diisi apa pun nilai flag-nya:

| Jenis | Budget yang dipakai |
|---|---|
| Capex | `bm_budget_plan` dengan item Capex unit |
| Umum | `bm_budget_plan` dengan item Non Capex unit |
| Event | **Budget event** dari Alokasi Budget Budget Monitoring: `bm_allocation` (tipe E) → `bm_budget_allocation` (baris yang dipilih, disimpan di `budget_allocation_id`) |

**Budget event** (UM, PJ, FPP berjenis Event; keputusan pemilik 2026-12-11, tabel dari Budget Monitoring):
- `bm_allocation`: header alokasi, `tipe = 'E'`, milik `kd_mst_unit`, punya `periode_start/end` (rentang pemakaian budget) dan `event_start/end` (tanggal event).
- `bm_budget_allocation`: rincian per budget plan & bulan (`qty × harga_satuan = harga_total`). Baris dokumen memilih salah satunya; `no_budget_plan` ikut dari rincian ini.
- `bm_allocation_unit`: unit (`kd_unit_hrms`) yang boleh memakai alokasi, boleh beda mst unit.
- Alokasi bisa dipilih bila: status `A` (approved), tanggal dokumen dalam `periode_start..periode_end`, dan unit dokumen terdaftar di `bm_allocation_unit` (bila belum ada unit pengguna, hanya unit di bawah `kd_mst_unit` pemilik).
- Sisa = `harga_total` − semua `bm_budget_usage` dengan `budget_allocation_id` itu, termasuk realisasi dari aplikasi lain (sama dengan Kartu Kontrol Alokasi di Budget Monitoring).
- Jenis Event wajib memakai budget event; budget event tidak boleh dipakai jenis Capex/Umum.
- Prototype: menu Laporan → Budget Event. Contoh data diselaraskan dengan mockup Budget Monitoring (AL-2026-SPCK-0001 Event JFFF 2026, AL-2026-SPCK-0002 Bazaar UMKM 2026, AL-2026-SMSF-0001 Anniversary Kawasan Bekasi); `periode_end` diperpanjang s/d 2026-12-31 agar bisa dipakai dokumen demo.

**Jenis FPP** (keputusan pemilik 2026-12-11; hanya untuk unit ber-Budget Monitoring, unit lain otomatis Budget):

| Jenis FPP | Saat entry | Setelah diajukan |
|---|---|---|
| **Budget** | Setiap baris wajib memilih item budget (sesuai jenis permintaan dana) | Usage FPP ditulis saat Ajukan |
| **Budget Menyusul** | Baris memakai COA biaya yang dipilih dari master COA GL, tanpa item budget | Pemilik melengkapi item budget per baris setelah diajukan dan **sebelum Verifikasi Dokumen** (status A0/A1); Verifikator tidak bisa memverifikasi FPP Budget Menyusul yang belum dilengkapi. Dicek seperti FPP Budget (jenis dana, budget event, sisa); usage FPP ditulis saat itu. COA baris tidak berubah |

**Jenis UM** (khusus pengajuan UM):

| Jenis UM | Pengajuan | PJ |
|---|---|---|
| **Non Pembelian** | Rincian budget: baris item budget + nominal, total = jumlah UM | Baris pemakaian memilih item budget, default dari pengajuan |
| **Pembelian** | Wajib memilih **PR/SPK dari SIPP**. Item budget dan COA ikut PR | Baris PR **ditarik otomatis** dari PR pengajuan |
| **Budget Menyusul** | Tanpa item budget, cukup nominal | Baris pemakaian wajib memilih item budget |

**Pencatatan ke `bm_budget_usage`** (`doc_app = 'UM'`/`'FPP'`):
- Sisa budget = plan − usage. Sisa dicek saat Ajukan dan saat Approve Verifikator. **Melebihi sisa = diblokir.**
- UM Non Pembelian: usage `doc_type = 'UM'` ditulis saat Ajukan (`A0`), diperbarui saat diajukan ulang dari `RT`, dan dihapus saat `X`.
- Saat PJ selesai (`S`), usage UM **diganti** usage `doc_type = 'PJUM'` sebesar pemakaian riil per item. Usage UM dihapus supaya tidak terhitung dua kali.
- UM Budget Menyusul: tidak ada usage saat pengajuan; usage `PJUM` ditulis saat PJ diajukan.
- UM Pembelian: **tidak menulis usage** karena budget sudah dipakai oleh PR di SIPP. UM dan PJ hanya menyimpan referensi PR.
- FPP: usage `doc_type = 'FPP'` ditulis saat Ajukan dan dihapus saat `X`. FPP Budget Menyusul: usage ditulis saat item budget dilengkapi; bila dokumen dikembalikan lalu disimpan ulang, budget harus dilengkapi lagi.
- Pemakaian budget ditulis langsung ke skema Budget Monitoring (§8.3).

**COA baris** diambil dari item budget yang dipilih (`bm_item_non_capex_unit_dtl.no_coa`). Untuk Capex dan unit tanpa budget monitoring, COA dipilih user langsung dari master COA GL. COA UM karyawan (COA_UMK) tetap dari `cb_mapping`.

## 8. Integrasi: semua lewat Auto Journal (`aj_*`)

**UM/FPP hanya menulis ke `aj_*`** (diputuskan pemilik). `cb_transaksi`, `cb_mst_jurnal` dkk., dan `gl_mst_jurnal_temp`/`gl_mst_jurnal` diisi oleh **job/queue Auto Journal** yang memproses `aj_*`. UM/FPP tidak pernah menulis langsung ke `cb_*` maupun `gl_*`.

### 8.1 Hubungan tabel cb (untuk pemahaman; ditulis oleh job Auto Journal)

- `cb_transaksi`: satu baris per item yang harus dibayar atau diterima.
- `cb_mst_jurnal`: header bukti BK/BM, dibuat Kasbank.
- `cb_mst_jurnal_transaksi`: tabel penghubung. Satu bukti bisa berisi banyak transaksi dengan `logic_1` yang sama; satu transaksi hanya ada di satu bukti aktif.
- `cb_dtl_jurnal`: baris COA.
- Void: link dihapus, lalu transaksi bisa dipilih lagi. Jejaknya tidak tersimpan di cb, jadi riwayat UM/FPP yang mencatatnya.

### 8.2 Voucher yang ditulis UM/FPP

Mengikuti spec `D:\SMRA Project\autojournal\docs\auto-journal\aturan-main-auto-journal.md`. Aplikasi pengirim **menentukan sendiri akunnya** dan menulis:

- `aj_voucher`
- `aj_voucher_dtl`: seimbang, D = K
- `aj_voucher_dtl_pajak`
- `aj_voucher_sl`
- untuk jalur GL: `aj_jurnal_hdr`

Parameter `aj_voucher_param` (diputuskan pemilik, 2026-12-11):

| Voucher (app / tipe) | `fg_destination` | `fg_pph` | `fg_bank` |
|---|---|---|---|
| UM / UM (pengajuan) | TAX | N | Y |
| UM / PJUM (pertanggungjawaban) | TAX | Y | Y |
| FPP / FPP | TAX | Y | Y |
| UM / JMU | GL | N | N |

| Kejadian | Voucher | Yang dibuat job Auto Journal |
|---|---|---|
| Pengajuan UM, Approve Verifikator (`A`) | UM / UM | `cb_transaksi` PENGAJUAN → BK Kasbank |
| PJ, Approve Verifikator (`P0`), **semua PJ termasuk yang selisih 0** | UM / PJUM | `cb_transaksi` PENGEMBALIAN menunggu Pajak → BK/BM. Bila selisih 0, `jumlah_akhir = 0` sehingga tidak pernah diambil Kasbank (perilaku sama dengan sistem lama) |
| PJ selisih = 0, **setelah Pengecekan Pajak** (`P` → proses penyelesaian) | UM / JMU | langsung ke `gl_mst_jurnal(_temp)`, tanpa Kasbank |
| FPP, Approve Verifikator | FPP / FPP (sudah ada di spec, §15B) | `cb_transaksi` menunggu Pajak (atau langsung valid bila tanpa cek pajak) → BK |
| Return/Batal setelah terkirim | voucher pembalik dengan key baru (O2 spec) | penonaktifan oleh job |

Kunci voucher: `voucher_no` = no UM/FPP, `voucher_key` = id dokumen + jenis kejadian + siklus (urutan kejadian yang sama pada dokumen itu), sehingga verifikasi ulang setelah Return menghasilkan key baru. Duplikat ditolak oleh unique key Auto Journal.

**JMU selalu terbit dari hasil Pengecekan Pajak PJ** (diputuskan pemilik). Ada atau tidak ada PPh, selama jumlah UM habis terpakai (selisih 0), penyelesaiannya JMU. Karena voucher JMU memakai `fg_pph = N`, baris PPh **ditulis sendiri oleh modul UM** sebagai baris akun biasa (`sumber = APP`), dari PPh per baris hasil Pengecekan Pajak.

Jurnal JMU (jalur GL), seimbang:
- Kredit COA UM karyawan sebesar jumlah UM.
- Debit COA per baris sebesar DPP + PPN + meterai.
- Bila ada PPh: Kredit **COA PPh hasil Pengecekan Pajak** (dicatat per baris PJ di `coa_pph`) sebesar PPh baris itu, dengan pasangan Debit di COA biaya baris yang sama, sehingga jurnal tetap seimbang (diputuskan pemilik: COA PPh diambil dari hasil pengecekan pajak).

### 8.3 Konsistensi & status balik

- **Penulisan:**
  - Voucher Auto Journal (`aj_*`) dan pemakaian budget (`bm_budget_usage`) ditulis **langsung ke skema masing-masing yang sudah ditentukan**, dalam transaksi yang sama dengan perubahan status. Tidak ada tabel outbox maupun layar Sinkronisasi (keputusan 22).
- **Status balik** dibaca oleh job terjadwal (misalnya tiap 5 menit). Sumber utamanya **status yang ditulis balik job Auto Journal ke `aj_*`** (mis. `sync_status`, `no_bukti`, `aj_voucher_sl.jurnal_dtl_ref`).

  | Status UM/FPP | Informasi yang dibutuhkan |
  |---|---|
  | `K0` | bukti BK/BM sudah dibuat |
  | `K` / `S` | dana diserahkan + no & tgl bukti + kurs |
  | — | tanggal posting GL |
  | `P` | pajak selesai + PPh per baris |
  | UM kembali ke `A`; PJ/FPP tetap `K0` menunggu bukti baru | bukti di-void (hanya status + riwayat `sumber = KASBANK`, tanpa voucher pembalik) |

  Bila Auto Journal belum menyediakan salah satu informasi ini di `aj_*`, job membaca langsung (**hanya baca**) dari `cb_transaksi` → `cb_mst_jurnal_transaksi` → `cb_mst_jurnal`, lewat `cb_transaksi.no_transaksi = voucher_key`.
- Semua perubahan status lewat `UmStatusService` / `FppStatusService` dan dicatat di riwayat dengan `sumber = KASBANK`/`PAJAK`.

### 8.4 PR/SPK dari SIPP

- Dibaca dari SIPP/SPK (SQL Server, koneksi `sipp`): No PR/SPK, tanggal, vendor, baris barang, nominal, item budget, dan COA.
- UM Pembelian menyimpan referensi PR di `um_pengajuan_pr`. Saat PJ, baris-baris PR menjadi baris pemakaian awal, dan pengaju melengkapi kwitansi/faktur.

## 9. Perbaikan dibanding sistem lama

| Lama | Baru |
|---|---|
| Nomor `max + 1` tanpa kunci | Counter atomik + UNIQUE |
| Banyak flag Y/N | Status 2 karakter + user/tgl per tahap + riwayat |
| Approve/Pending/Return massal tanpa alasan | Approve / Return per dokumen, alasan wajib |
| Approver `approval_1..5` | Satu baris per approver |
| Semua baris JMU memakai satu COA_BIAYA | COA per baris (dari item budget / dipilih dari master COA GL) |
| Outstanding hanya UM sejak 2022 | Semua UM outstanding |
| Perpanjangan membuat baris UM baru | Riwayat `um_perpanjangan` |
| SQL sambung string | Query binding |
| Format cetak tidak berversi | Template berversi dan terkunci per dokumen |
| UM/FPP menulis langsung ke `cb_transaksi`/`cb_gl_mst_jurnal` | Hanya menulis `aj_*`; cb/gl diisi job Auto Journal |
| Void bukti menghapus jejak | Riwayat UM/FPP mencatatnya |

## 10. Daftar layar prototype

Struktur menu (keputusan pemilik, 2026-12-11): parent **Uang Muka & FPP** dengan anak Pengajuan UM, Pertanggungjawaban UM, Form Permohonan Pembayaran (FPP), Perpanjangan UM. Menu "Verifikasi" bernama **Verifikasi Dokumen**.

Lokasi: `D:\SMRA Project\UM FPP\prototype\`. Buka `index.html` langsung di browser.

```
prototype/
  assets/portal-ui/          salinan shared-ui-package/resources/dist
  assets/proto/shell.js      sidebar + header + pengalih peran + toggle "unit budget monitoring Y/N" + reset data
  assets/proto/data.js       data contoh (karyawan, dept, approver, item budget, alokasi event, PR SIPP, dokumen)
  assets/proto/store.js      status di localStorage, aksi alur, penomoran, budget usage simulasi
  assets/proto/proto.css     CSS tambahan (token --t-* saja)
  index.html                 Beranda: tugas menunggu sesuai peran, dokumen saya, UM outstanding saya
  um/pengajuan.html          Daftar UM
  um/pengajuan-form.html     Form: jenis permintaan dana, jenis UM, rincian budget / pilih PR / budget menyusul,
                             panel limit + sisa budget, tracker, riwayat
  um/perpanjangan.html
  um/pj.html                 Daftar UM yang perlu/sedang di-PJ-kan
  um/pj-form.html            Header UM, baris pemakaian (+ item budget), total & selisih, perkiraan BK/BM/JMU, tracker
  fpp/permohonan.html, fpp/permohonan-form.html
  approval/kabag.html        Tab Pengajuan UM · PJ UM · FPP. Kartu per dokumen, tombol Approve / Return (alasan)
  approval/verifikasi.html   Tab Pengajuan UM · PJ UM · FPP (set Cek Pajak) · Penyelesaian PJ (BK/BM/JMU)
  simulasi/eksternal.html    (khusus prototype) majukan langkah Pajak, Kasbank (BK, penyerahan, posting, void)
  cetak/um-permintaan.html, cetak/um-pj.html, cetak/fpp.html, cetak/jmu.html
                             versi template terkunci + label CETAK ULANG; demo dua versi (2026-01 / 2028-01)
  laporan/um-outstanding.html, laporan/um-belum-pj.html, laporan/pengajuan.html,
  laporan/pertanggungjawaban.html, laporan/transaksi.html, laporan/jmu.html, laporan/batal.html,
  laporan/saldo-bulanan.html, laporan/konsolidasi.html
  master/hak-approve.html, master/limit-outstanding.html, master/user-departemen.html,
  master/template-cetak.html, master/penomoran.html (lihat saja),
  master/ubah-kepemilikan.html
```

**Laporan** (filter → kolom; total per mata uang):

| Layar | Lama | Filter | Kolom |
|---|---|---|---|
| UM Outstanding | lap_um_out | Tgl bukti, rentang jumlah, karyawan, bagian, semua unit | No UM, Lokasi, No/Tgl Bukti, NIK, Nama, HP, Email, Departemen, Jatuh Tempo, Mata Uang, Jumlah, Umur, Keterlambatan, Keterangan |
| UM Belum PJ | lap_um_onprg_outstd | Lokasi, Departemen | Departemen, Lokasi, No UM, Tgl Pengajuan, NIK, Pengaju, Keterangan |
| Pengajuan | lap_pengajuan | Tgl bukti, No Reff | No UM, Tgl UM, Lokasi, No/Tgl Reff, Tgl Bukti, NIK, Nama, Bagian, Keperluan, Mata Uang, Jumlah |
| Pertanggungjawaban | lap_pengembalian | Tgl bukti UM, nama | No UM, NIK, Nama, Tgl Pengajuan, Tgl PJ, Bagian, Keperluan, Jumlah UM, Total Pemakaian, Sisa |
| Transaksi | lap_tran_um | Tgl bukti | No Bukti, Tgl Bukti, No UM, Nama, Jumlah, Status |
| JMU | lap_jmu | Periode | No JMU, Tgl JMU, Unit, No UM, Jumlah, Keperluan |
| Batal | lap_um_batal | Bulan, tahun | Bagian UM & FPP: No, Tgl Pengajuan, Tgl Batal, NIK, Nama, Bagian, Mata Uang, Jumlah, Keperluan |
| Saldo Bulanan | lap_bln | Periode | Saldo GL (saldo buku besar akun UM, dibaca dari GL), lalu NIK, Nama, Mata Uang, Saldo Outstanding |
| Konsolidasi | lap_um_out_konsol | Periode | NIK, Nama, Bagian, kolom per unit (dinamis), Saldo Outstanding (per mata uang) |

`lap_um_sb` digabung ke laporan di atas lewat filter status. Tombol Ekspor Excel di prototype hanya memunculkan toast.

**Cetakan lama** (acuan template v2026-01):

- **Permintaan Uang Muka**
  - Isi: Nomor, Tgl, Dibuat oleh, Nama, Bagian, Beban Departemen, Mata Uang, Tgl Dibutuhkan, Sejumlah, Terbilang, Diminta oleh, Keperluan, Status UM, UM lewat jatuh tempo, Disetujui oleh.
  - Tambahan: Jenis Permintaan Dana, Jenis UM, rincian budget / No PR.
  - Tanda tangan: Pembuat/Pemohon · Menyetujui · Mengetahui.
- **Pertanggung Jawaban UM**
  - Isi: data UM, lalu rincian (Proyek, Atas Nama, No Kwitansi, Tgl, DPP, PPN, Meterai, Jumlah Akhir, Keterangan), Total, Selisih.
  - **Tanpa PPh.**
- **FPP**
  - Isi: Nomor, Tgl, Diminta oleh, Bagian, Beban Departemen, Mata Uang, DPP, PPN, Lain-lain, Jumlah Akhir, Terbilang, Status, Disetujui oleh, Natura, lalu rincian.
- **Jurnal Memorial (UM)**
  - Isi: logo, No Bukti / Tanggal / Unit, Keterangan, lalu Nama Perkiraan · No Perkiraan · Debet · Kredit + total.
  - Tanda tangan: Disetujui · Dibukukan · Diperiksa · Disiapkan.

Dihapus dari sistem lama:
- `ganti_unit` (sudah ada unit picker di header portal);
- file `_bak` / `_DIMAS`;
- layar history yang berupa stub.

## 11. Keputusan

**Diputuskan pemilik (2026-12-10):**
1. Selisih PJ tidak memperhitungkan PPh. PPh tidak tampil di cetakan PJ, tetapi masuk jurnal.
2. Cetak ulang memakai format terdahulu dengan nilai terkini.
3. Semua integrasi lewat Auto Journal: UM/FPP hanya menulis `aj_*`; `cb_*`/`gl_*` diisi job Auto Journal. JMU lewat jalur GL.
4. Multi mata uang; limit per mata uang.
5. Status 2 karakter (pola Budget Monitoring).
6. Approval per dokumen: Approve / Return (dikembalikan ke user).
7. Jenis UM: Non Pembelian, Pembelian (PR/SPK SIPP), Budget Menyusul.
8. Jenis permintaan dana: Capex, Umum, Event. Umum & Event memakai budget Non Capex.
9. `t_sub_unit.fg_budget_monitoring = 'N'` berarti semua pemilihan budget tidak berlaku (UM, PJ, FPP).
10. Tabel `um_*` / `fpp_*`.
11. Parameter `aj_voucher_param` UM, PJUM, FPP, JMU (§8.2).

**Diputuskan pemilik (2026-12-11):**
12. Tanggal dan "Diminta oleh" di UM dan FPP terkunci (hari ini, user login); jatuh tempo UM terisi saat dana diserahkan.
13. Jenis FPP: Budget dan Budget Menyusul.
14. UM, PJ, dan FPP berjenis Event menarik budget event dari `bm_allocation`, `bm_budget_allocation`, `bm_allocation_unit`.

**Diputuskan pemilik (2026-12-18):**
15. PJ disimpan terpisah dari pengajuan: `um_pertanggungjawaban` (header) dan `um_pertanggungjawaban_dtl` (rincian). Di portal v1 header PJ berupa kolom `*_pengembalian` di `um_trx_um` dan rinciannya di `um_dtl_um`. Alasan: status, approver, bukti BK/BM PJ berbeda dari pencairan UM, dan relasinya 1 UM = 1 PJ.
16. Kolom waktu memakai `timestamp` tanpa zona (bukan `timestamptz`). Zona waktu aplikasi (`APP_TIMEZONE`) dan koneksi database dikunci ke `Asia/Jakarta`.
17. `nik_pembuat` (yang meng-entry) dan `nik_pemohon` ("Diminta oleh") tetap dua kolom di `um_pengajuan`, `um_pertanggungjawaban` dan `fpp_permohonan`, walau saat ini isinya selalu sama, supaya fitur "UM untuk orang lain" seperti portal v1 (`nik_pengaju` / `no_induk_request`) bisa dibuka lagi tanpa ubah skema.
18. `tgl_posting_gl` dihapus dari `um_pengajuan`, `um_pertanggungjawaban`, `fpp_permohonan`; tracker UM/FPP berakhir di "Dana Diserahkan". Tetap ada di `um_jmu`.
19. `tgl_penyerahan` dihapus dari `um_pengajuan`, `um_pertanggungjawaban`, `fpp_permohonan`: tanggal penyerahan dana sama dengan `tgl_bukti`, dan yang diakui adalah `tgl_bukti` (jatuh tempo, umur UM, filter laporan).
20. `um_pengajuan_pr.nm_vendor` dihapus (vendor belum diketahui saat PR). `um_pengajuan_dtl.no_coa` dihapus: COA diambil dari item budget saat PJ; jurnal pengajuan memakai COA_UMK.
21. PJ tidak punya status Batal (`X`). Satu UM hanya punya satu PJ (`um_pertanggungjawaban.pengajuan_id` unique). Kesalahan di PJ diselesaikan dengan Return (RT), diperbaiki, lalu proses PJ dilanjutkan.
22. Tidak ada `um_outbox` / `fpp_outbox`: integrasi ke Auto Journal dan Budget Monitoring memakai skema masing-masing yang sudah ditentukan, ditulis langsung. Layar Sinkronisasi dihapus.
23. `um_user_departemen` diganti nama menjadi `um_fpp_user_departemen` dan dipakai bersama UM, PJ dan FPP (`wajib_proyek`, `boleh_natura`); `fpp_user_departemen` dihapus.
24. `um_jenis_biaya` dan `fpp_jenis_biaya` dihapus (beserta `kd_jenis_biaya` di baris PJ/FPP). Baris tanpa item budget (unit non budget monitoring, Capex, FPP Budget Menyusul) memilih COA langsung dari master COA GL; hasilnya disimpan di `no_coa`.
25. Primary key memakai nama tabel tanpa prefix `um_`/`fpp_`/`um_fpp_` + `_id` (mis. `um_pengajuan.pengajuan_id`, `um_pengajuan_dtl.pengajuan_dtl_id`, `fpp_permohonan.permohonan_id`), bukan `id`, supaya tidak rancu saat query memakai alias. Kolom FK memakai nama yang sama dengan PK yang dirujuk (mis. `um_pengajuan_dtl.pengajuan_id`).
26. `um_jmu_dtl`: tambah `kd_proyek`, `kd_departemen`, `kd_cluster` (varchar(20), nullable); `nama_perkiraan` dihapus (nama akun dibaca dari master COA saat tampil/cetak).
27. FPP Budget Menyusul wajib dilengkapi sebelum Verifikasi Dokumen (hanya saat status A0/A1). FPP tidak bisa selesai dengan budget belum lengkap.

**Keputusan saya untuk poin 13–14 (bisa dikoreksi):**
- Budget Menyusul FPP dilengkapi oleh pemilik dokumen (bukan Finance) kapan saja setelah diajukan sampai selesai; sekali dilengkapi tidak bisa diubah di prototype.
- Periode alokasi dicek terhadap tanggal dokumen; `kd_unit_hrms` dicocokkan dengan unit dokumen.

**Keputusan saya (bisa dikoreksi):**
- UM Pembelian memakai budget PR, tanpa memilih item dan tanpa menulis usage.
- Budget dicatat saat Ajukan; PJUM menggantikan usage UM saat PJ selesai; melebihi sisa budget diblokir.
- Jenis permintaan dana tetap wajib walaupun unit tidak memakai budget monitoring (untuk laporan).
- Posting GL tidak dicatat di dokumen UM/PJ/FPP (hanya `um_jmu.tgl_posting_gl`).
- Tabel pendukung dibuat per awalan. Nomor diberikan saat simpan pertama. PJ memakai nomor UM.
- Limit outstanding diblokir, dihitung atas pemohon.
- Pengaju bisa membatalkan UM/FPP dari `N`/`A0`/`RT`. PJ tidak bisa dibatalkan: bila ada kesalahan, PJ di-Return (RT), diperbaiki, lalu diajukan lagi. Verifikator bisa Return selama Kasbank belum membuat bukti.
- Ubah Kepemilikan mengganti pemohon dan pembuat untuk dokumen yang belum `S`/`X`, dicatat di riwayat.

**Perlu konfirmasi pihak lain (tidak menghalangi prototype):**
- (tidak ada)

## 12. Untuk developer

Bebas ditentukan selama mengikuti dokumen ini:
- struktur Service/Model, nama route;
- library PDF/Excel, helper terbilang;
- indeks tambahan, pagination;
- interval job sinkron.
