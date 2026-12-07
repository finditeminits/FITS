# FITS

FITS menggunakan Next.js, React, TypeScript, Tailwind CSS, dan Supabase.

Jalankan `npm install`, lalu `npm run dev`.

Untuk fitur UC-05, salin `.env.example` menjadi `.env.local` dan isi URL serta publishable key proyek Supabase. Masuk menggunakan akun Supabase Auth melalui `/masuk`, lalu buat laporan melalui `/lapor-hilang`. Laporan yang tersimpan dapat dilihat di `/lapor-hilang/laporan`.

Penyimpanan foto UC-05 membutuhkan bucket privat `foto-kehilangan` dan kebijakan Storage. Tampilan `/laporan` masih menggunakan data contoh.

Halaman `/lapor-temuan` berisi rancangan form laporan temuan, dan `/barang-serupa` untuk mencari laporan serupa. Pencarian memerlukan fungsi SQL yang disiapkan terpisah; penyimpanan laporan temuan dan pencatatan kecocokan masih dalam pengerjaan.

Gunakan utility Tailwind di komponen atau `@apply` untuk pola bersama. Warna aplikasi ada di `app/tailwind.css`. Preflight tidak diaktifkan agar gaya elemen bawaan tetap sesuai tampilan FITS.

Skrip SQL yang digunakan untuk UC-05, UC-06, dan UC-07 tersedia di [`database/sql`](database/sql/README.md), beserta urutan dan status penerapannya.

| Use case | Halaman | File |
| --- | --- | --- |
| Beranda FITS | `/` | `app/page.tsx` |
| UC-01 Daftar Akun | `/daftar` | `app/daftar/page.tsx` |
| UC-02 Login | `/masuk` | `app/masuk/page.tsx` |
| UC-03 Pulihkan Kata Sandi | `/lupa-kata-sandi` | `app/lupa-kata-sandi/page.tsx` |
| UC-04 Kelola Profil | `/profil` | `app/profil/page.tsx` |
| UC-05 Melaporkan Kehilangan Barang | `/lapor-hilang` | `app/lapor-hilang/page.tsx` |
| UC-06 Periksa Barang Serupa | `/barang-serupa` | `app/barang-serupa/page.tsx` |
| UC-07 Lapor Barang Temuan | `/lapor-temuan` | `app/lapor-temuan/page.tsx` |
| UC-08 Laporan Saya | `/laporan` | `app/laporan/page.tsx` |
| UC-09 Notifikasi | `/notifikasi` | `app/notifikasi/page.tsx` |
| UC-10 Perpanjang Laporan | `/perpanjang-laporan/[id]` | `app/perpanjang-laporan/[id]/page.tsx` |
| UC-11 Terima Barang Temuan | `/penerimaan-barang/[id]` | `app/penerimaan-barang/[id]/page.tsx` |
| UC-12 Barang Temuan | `/barang-temuan` | `app/barang-temuan/page.tsx` |
| UC-13 Mengajukan Klaim Barang | `/barang-temuan/[id]` lalu `/status-klaim/[nomor]` | `app/barang-temuan/[id]/page.tsx`, `app/status-klaim/[nomor]/page.tsx` |
| UC-14 Mengisi Jawaban Verifikasi Rahasia | `/verifikasi-kepemilikan/[id]` | `app/verifikasi-kepemilikan/[id]/page.tsx` |
| UC-15 Memverifikasi Klaim Barang | `/verifikasi-klaim` | `app/verifikasi-klaim/page.tsx` |
| UC-16 Halaman Petugas | `/petugas` | `app/petugas/page.tsx` |
| UC-17 Keluar | `/keluar` | `app/keluar/page.tsx` |

UC-15 dan UC-16 menggunakan Supabase. Masuk dengan akun yang memiliki peran `petugas` pada tabel `profil`. Urutan SQL ada di [panduan database](database/sql/README.md).

Di Next.js App Router, folder dan file `page.tsx` menentukan alamat halaman. Proyek ini tidak memakai file view PHP atau `web.php`.

Di Supabase Auth, isi Site URL dengan domain deploy. Tambahkan dua URL lengkap dari domain tersebut ke Redirect URLs, yaitu `/uc01/terverifikasi` untuk konfirmasi akun dan `/lupa-kata-sandi/reset` untuk pemulihan kata sandi. Next.js masih menerima alamat lama `/uc03/reset` untuk email yang sudah dikirim. UC-09 memakai [worker push di Supabase](database/sql/README.md#uc-09-notifikasi-perangkat).
