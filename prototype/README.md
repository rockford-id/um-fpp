# Prototype UM & FPP (Portal v3)

Prototype HTML klikable untuk penulisan ulang modul Uang Muka (UM), Pertanggungjawaban UM (PJ), dan Formulir Permohonan Pembayaran (FPP) ke Portal v3. Semua teks UI berbahasa Indonesia, memakai komponen `.ds-*` dari `assets/portal-ui`, dan CSS tambahan hanya di `assets/proto/proto.css` (token `--t-*`). Desain lengkap: `../docs/2026-12-10-um-fpp-design.md`, skema: `../docs/um-fpp-schema.dbml`.

## Cara membuka

- Dobel klik `index.html`. Semua halaman jalan lewat `file://` (tanpa fetch/XHR).
- Atau lewat server lokal: `node tools/serve.js [port]` (default 5173), lalu buka `http://localhost:5173/`.

## Pengalih peran dan toggle Budget Monitoring

Di header ada kontrol khusus prototype:

- **Peran**: Pengaju, Kabag, Verifikator, Admin. Menu sidebar **tidak** difilter per peran (semua menu selalu tampil). Yang dibatasi adalah halaman dan aksinya: halaman Approval Kabag, Verifikasi, dan semua halaman Master (khusus Admin) menampilkan `ds-empty-state` (bukan error) bila peran aktif tidak sesuai, tombol aksi di form mengikuti peran, dan `store.js` menolak aksi dari peran yang salah (termasuk simpan/hapus master, ubah kepemilikan, kirim ulang outbox, dan ganti template aktif yang khusus Admin).
- **Ganti peran otomatis (khusus demo)**: membuka Approval Kabag, Verifikasi Dokumen, atau halaman Master langsung mengganti peran ke Kabag / Verifikator / Admin (muncul toast), supaya data contohnya langsung terlihat. Bila peran diganti manual di header, halaman kembali menampilkan pesan khusus peran.
- **Unit pakai Budget Monitoring** (`fg_budget_monitoring` Y/N). Bila N: pilihan budget disembunyikan, opsi jenis UM `BM` (Budget Menyusul) tidak tampil, dan COA diambil dari jenis biaya. Flag disalin ke dokumen saat dibuat, jadi dokumen yang sudah ada tetap memakai flag miliknya walau toggle diganti.
- **Reset data**: mengembalikan seluruh data contoh awal.
- Ikon bulan: ganti tema Light / Dark / Warm.

## Skenario demo

Ada di Beranda (bagian "Skenario demo"). Ringkasnya:

1. Pengaju membuat dan mengajukan UM.
2. Kabag me-Return dengan alasan; alasan muncul di form pengaju.
3. Pengaju mengajukan ulang (nomor dokumen sama, riwayat memuat kedua siklus).
4. Kabag Approve, Verifikator Approve.
5. Simulasi eksternal: BK dibuat, lalu Serah. Status menjadi Outstanding, jatuh tempo terisi.
6. Pengaju membuat PJ, Kabag dan Verifikator Approve. Selisih = jumlah UM - Sigma(DPP + PPN + meterai); PPh tidak ikut. Selisih < 0 menjadi BK, > 0 menjadi BM, = 0 menjadi JMU (walau ada PPh; baris PPh memakai `coa_pph`).
7. Cetak dokumen (versi template terkunci saat cetak pertama; cetak ke-2 dan seterusnya berlabel "CETAK ULANG ke-n").

## Peta layar, route Laravel, dan menu `T_MODUL`

Route Laravel = path tanpa `.html`; `T_MODUL.controller` harus cocok dengan `ensure.menu.unit:<modul>/<menu>`.

Struktur menu sidebar: **Uang Muka & FPP** (Pengajuan UM, Pertanggungjawaban UM, Form Permohonan Pembayaran (FPP), Perpanjangan UM) · **Approval** (Approval Kabag, Verifikasi Dokumen) · **Laporan** · **Master** · **Simulasi** (khusus prototype).

Form Pengajuan UM: Tgl = hari ini dan Diminta oleh = user login (tidak bisa dipilih); Jatuh Tempo kosong sampai Finance menyerahkan dana, lalu terisi otomatis dan hanya bisa diubah lewat Perpanjangan UM.

Form FPP: Tgl dan Diminta oleh sama seperti UM. Jenis FPP **Budget** (baris wajib item budget) atau **Budget Menyusul** (baris memakai jenis biaya; setelah diajukan, pemilik melengkapi item budget lewat kolom *Item Budget (menyusul)* lalu **Simpan Budget**). Contoh: FPP 0008 (belum dilengkapi) dan 0009 (sudah).

Jenis permintaan dana **Event** (UM, PJ, FPP) menarik budget event dari Alokasi Budget Budget Monitoring (`bm_allocation` tipe E → `bm_budget_allocation`, unit pengguna `bm_allocation_unit`): hanya alokasi approved, dalam periode, dan unit terdaftar. Lihat menu **Laporan → Budget Event**; contoh data sama dengan mockup Budget Monitoring (Event JFFF 2026, Bazaar UMKM 2026). Contoh dokumen: UM 0014 dan FPP 0007.

| Layar prototype | Route Laravel | Menu `T_MODUL` |
|---|---|---|
| `index.html` | `GET /` (beranda portal) | (beranda) |
| `um/pengajuan.html` | `GET /um/pengajuan` | `um/pengajuan` |
| `um/pengajuan-form.html` | `GET /um/pengajuan/create`, `GET /um/pengajuan/{id}`, `GET /um/pengajuan/{id}/edit` | `um/pengajuan` |
| `um/perpanjangan.html` | `GET /um/perpanjangan` | `um/perpanjangan` |
| `um/pj.html` | `GET /um/pj` | `um/pj` |
| `um/pj-form.html` | `GET /um/pj/create`, `GET /um/pj/{id}`, `GET /um/pj/{id}/edit` | `um/pj` |
| `fpp/permohonan.html` | `GET /fpp/permohonan` | `fpp/permohonan` |
| `fpp/permohonan-form.html` | `GET /fpp/permohonan/create`, `GET /fpp/permohonan/{id}`, `GET /fpp/permohonan/{id}/edit` | `fpp/permohonan` |
| `approval/kabag.html` | `GET /approval/kabag` | `approval/kabag` |
| `approval/verifikasi.html` | `GET /approval/verifikasi` | `approval/verifikasi` |
| `cetak/um-permintaan.html` | `GET /um/pengajuan/{id}/cetak` | `um/pengajuan` |
| `cetak/um-pj.html` | `GET /um/pj/{id}/cetak` | `um/pj` |
| `cetak/fpp.html` | `GET /fpp/permohonan/{id}/cetak` | `fpp/permohonan` |
| `cetak/jmu.html` | `GET /approval/verifikasi/jmu/{id}/cetak` | `approval/verifikasi` |
| `laporan/um-outstanding.html` | `GET /laporan/um-outstanding` | `laporan/um-outstanding` |
| `laporan/um-belum-pj.html` | `GET /laporan/um-belum-pj` | `laporan/um-belum-pj` |
| `laporan/pengajuan.html` | `GET /laporan/pengajuan` | `laporan/pengajuan` |
| `laporan/pertanggungjawaban.html` | `GET /laporan/pertanggungjawaban` | `laporan/pertanggungjawaban` |
| `laporan/transaksi.html` | `GET /laporan/transaksi` | `laporan/transaksi` |
| `laporan/jmu.html` | `GET /laporan/jmu` | `laporan/jmu` |
| `laporan/batal.html` | `GET /laporan/batal` | `laporan/batal` |
| `laporan/saldo-bulanan.html` | `GET /laporan/saldo-bulanan` | `laporan/saldo-bulanan` |
| `laporan/konsolidasi.html` | `GET /laporan/konsolidasi` | `laporan/konsolidasi` |
| `master/hak-approve.html` | `GET /master/hak-approve` | `master/hak-approve` |
| `master/limit-outstanding.html` | `GET /master/limit-outstanding` | `master/limit-outstanding` |
| `master/user-departemen.html` | `GET /master/user-departemen` | `master/user-departemen` |
| `master/jenis-biaya.html` | `GET /master/jenis-biaya` | `master/jenis-biaya` |
| `master/template-cetak.html` | `GET /master/template-cetak` | `master/template-cetak` |
| `master/penomoran.html` | `GET /master/penomoran` (lihat saja) | `master/penomoran` |
| `master/ubah-kepemilikan.html` | `GET /master/ubah-kepemilikan` | `master/ubah-kepemilikan` |
| `master/sinkronisasi.html` | `GET /master/sinkronisasi` (lihat saja) | `master/sinkronisasi` |
| `simulasi/eksternal.html` | (tidak ada; khusus prototype) | (tidak ada) |

Catatan: halaman cetak JMU diakses dari layar Verifikasi (penyelesaian PJ) dan laporan JMU; pemetaan menu di atas adalah usulan, sesuaikan dengan struktur `T_MODUL` final.

## Yang khusus prototype

- **Pengalih peran, toggle Budget Monitoring, tombol Reset data** di header. Aplikasi nyata menentukan peran dari `T_MODUL` + `T_ROLE_PRIVILEGE` dan hak approve, dan flag dari master unit.
- **`simulasi/eksternal.html`**: mensimulasikan modul lain (Pajak, Kasbank, Accounting, Budget Monitoring, Auto Journal): hasil pajak, BK/BM dibuat, penyerahan dana, posting GL, void. Tidak ada di aplikasi nyata.
- **localStorage**: seluruh data (`proto.db`), peran (`proto.peran`), flag BM (`proto.flagBM`), dan tema (`smra-theme`) disimpan di browser. Data dibagi antar tab pada origin yang sama. Aplikasi nyata memakai database; data di sini bukan data produksi. Tombol Reset data atau `Proto.reset()` mengembalikan data awal.
- Tombol Ekspor Excel hanya memunculkan toast. Cetak membuka halaman cetak biasa, bukan PDF.
- Setiap pemuatan halaman cetak menambah hitungan cetak (cetak ulang berlabel "CETAK ULANG ke-n"); ini disengaja.

## Unit test (logika di `assets/proto/store.js`)

```
node --test "prototype/tests/*.test.js"
```

Jalankan dari folder `UM FPP`. Bentuk direktori (`node --test prototype/tests`) gagal pada Node di Windows, jadi pakai pola glob berkutip di atas.
