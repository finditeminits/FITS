# FITS

FITS menggunakan Next.js, React, TypeScript, Tailwind CSS, dan Supabase.

Jalankan `npm install`, lalu `npm run dev`.

Untuk fitur UC-05, salin `.env.example` menjadi `.env.local` dan isi URL serta publishable key proyek Supabase. Masuk menggunakan akun Supabase Auth melalui `/uc02`, lalu buat laporan melalui `/uc05`. Laporan yang tersimpan dapat dilihat di `/uc05/laporan`.

Penyimpanan foto UC-05 membutuhkan bucket privat `foto-kehilangan` dan kebijakan Storage. Tampilan `/uc08` masih menggunakan data contoh.

Halaman `/uc07` berisi rancangan form laporan temuan, dan `/uc06` untuk mencari laporan serupa. Pencarian memerlukan fungsi SQL yang disiapkan terpisah; penyimpanan laporan temuan dan pencatatan kecocokan masih dalam pengerjaan.

Gunakan utility Tailwind di komponen atau `@apply` untuk pola bersama. Warna aplikasi ada di `app/tailwind.css`. Preflight tidak diaktifkan agar gaya elemen bawaan tetap sesuai tampilan FITS.

Skrip SQL yang digunakan untuk UC-05, UC-06, dan UC-07 tersedia di [`database/sql`](database/sql/README.md), beserta urutan dan status penerapannya.

| Use case | Halaman | File |
| --- | --- | --- |
| Beranda FITS | `/` | `app/page.tsx` |
| UC-02 Login | `/uc02` | `app/uc02/page.tsx` |
| UC-05 Melaporkan Kehilangan Barang | `/uc05` | `app/uc05/page.tsx` |
| UC-08 Laporan Saya | `/uc08` | `app/uc08/page.tsx` |
| UC-12 Barang Temuan | `/uc12` | `app/uc12/page.tsx` |
| UC-13 Mengajukan Klaim Barang | `/uc12/[id]` lalu `/uc13/[nomor]` | `app/uc12/[id]/page.tsx`, `app/uc13/[nomor]/page.tsx` |
| UC-14 Mengisi Jawaban Verifikasi Rahasia | `/uc14/[id]` | `app/uc14/[id]/page.tsx` |
| UC-15 Memverifikasi Klaim Barang | `/uc15` | `app/uc15/page.tsx` |
| UC-16 Halaman Petugas | `/uc16` | `app/uc16/page.tsx` |

UC-15 dan UC-16 menggunakan Supabase. Masuk dengan akun yang memiliki peran `petugas` pada tabel `profil`. Urutan SQL ada di [panduan database](database/sql/README.md).

Di Next.js App Router, folder dan file `page.tsx` menentukan alamat halaman. Proyek ini tidak memakai file view PHP atau `web.php`.

Untuk UC-03, masukkan alamat `/uc03/reset` dari domain deploy ke daftar Redirect URLs pada Supabase Auth. Pengiriman email ke pengguna FITS mengikuti konfigurasi SMTP proyek. UC-09 memakai [worker push di Supabase](database/sql/README.md#uc-09-notifikasi-perangkat).
