# UM & FPP — Mockup Interaktif (Portal v3)

Mockup interaktif modul **Uang Muka (UM)**, **Pertanggungjawaban UM** dan **Form Permohonan Pembayaran (FPP)** dengan design system Portal v3, sebagai acuan penulisan ulang dari portal v1 (CodeIgniter) ke portal v3 (Laravel 12 + PostgreSQL). Data demo, bukan data produksi.

- **Buka prototype**: `prototype/index.html` (dobel klik), atau `node prototype/tools/serve.js` lalu buka http://localhost:5173. Versi online: GitHub Pages repo ini.
- **Panduan prototype** (peran, skenario demo, peta layar → route Laravel → menu `T_MODUL`): [`prototype/README.md`](prototype/README.md)
- **Desain**: [`docs/2026-12-10-um-fpp-design.md`](docs/2026-12-10-um-fpp-design.md)
- **Skema database (dbdiagram)**: [`docs/um-fpp-schema.dbml`](docs/um-fpp-schema.dbml)
- **Unit test logika**: `node --test "prototype/tests/*.test.js"`

Semua data tersimpan di localStorage browser; tombol **Reset data** di header mengembalikan data contoh.
