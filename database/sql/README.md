# Skrip SQL FITS

Folder ini berisi SQL yang digunakan untuk integrasi database kelompok. Periksa
riwayat migrasi dan struktur Project FITS sebelum menjalankan ulang: beberapa
file memakai `create table` atau `create function` dan tidak dapat dijalankan
ulang pada objek yang sudah ada. Database kosong juga memerlukan skema dasar
UC-12/14 yang ada di `supabase/migrations`.

Pada pemeriksaan 17 November 2026, Project FITS sudah memiliki tabel UC-05,
fungsi pencarian UC-06, dan migrasi berikut di riwayat Supabase:

| SQL | Keperluan |
| --- | --- |
| `uc01_daftar_akun.sql`, `uc09_notifikasi.sql` | Profil dan notifikasi |
| `integrasi_pemilik_laporan_temuan.sql` | Kolom pemilik laporan temuan dan akses pemilik |
| `uc08_laporan_saya.sql` | Daftar laporan dan riwayat |
| `uc10_01_status_kadaluarsa.sql`, `uc10_02_perpanjang.sql` | Status dan perpanjangan laporan |
| `uc05_foto_storage.sql` | Bucket privat foto kehilangan |
| `uc07_01_status_draf.sql`, `uc07_02_penyimpanan.sql` | Siapkan status Draf, bucket dan batas satu laporan menunggu. RPC simpan dipasang oleh `penyesuaian_spesifikasi_uc.sql` bagian B. |
| `integrasi_klaim_uc14.sql` | Identitas pengaju dan bukti klaim privat |
| `integrasi_jadwal_uc09_uc10.sql` | Penjadwalan pemeriksaan setiap jam |

`status_draf` dan `status_kadaluarsa` harus dijalankan dalam transaksi
terpisah sebelum SQL yang memakai nilai enum baru. Migrasi SQL Editor lama
UC-05 dan UC-06 tidak selalu muncul pada riwayat migrasi Supabase CLI.

Laporan temuan dan klaim lama yang belum punya informasi pemilik tetap
dipertahankan dengan kolom pemilik kosong. Jangan mengisi pemilik dengan
tebakan. Klaim lama tidak dapat dilihat melalui fungsi klaim pengguna sampai
pengajunya ditentukan dari data yang valid.

`integrasi_klaim_uc14.sql` diperbarui untuk UC-13: `ajukan_klaim_uc14` kini
mencatat riwayat "Klaim diajukan" dan mengirim notifikasi Perubahan Status ke
pembuat Laporan Temuan. Jalankan ulang file ini di SQL Editor setelah
`uc08_laporan_saya.sql` dan `uc09_notifikasi.sql`.

`pg_cron` dan dua jadwal UC-09/UC-10 sudah aktif pada Project FITS.

## Perbaikan QC Desember 2026

Jalankan setelah `penyesuaian_spesifikasi_uc.sql` (yang sendiri dijalankan setelah `uc11_01` dan `uc11_02`).
Jalankan berurutan di SQL Editor, satu file untuk satu kali Run. Semua file aman dijalankan ulang.

| No | SQL | Keperluan |
| --- | --- | --- |
| 1 | `uc07_03_batas_penyerahan.sql` | Laporan Temuan lewat batas penyerahan 24 jam menjadi Batal (pg_cron setiap jam) |
| 2 | `integrasi_hak_laporan_kehilangan.sql` | Pengguna hanya boleh mengisi kolom data barang Laporan Kehilangan |
| 3 | `integrasi_klaim_uc14.sql` | Nomor Pengajuan Klaim mulai 0001 setiap hari dan tidak terpotong |
| 4 | `integrasi_foto_publik_uc12.sql` | View publik menyembunyikan laporan Batal, path foto lama yang memuat id akun, serta penyebutan merek dan tipe yang cocok dengan kolom khusus pada nama dan deskripsi barang |
| 5 | `uc09_02_push_perangkat.sql` | Aman dijalankan ulang; jadwal push langsung memakai JWT; di komputer bersama, status dan kepemilikan notifikasi perangkat mengikuti akun yang sedang masuk |
| 6 | `penyesuaian_spesifikasi_uc.sql` (jalankan ulang) | Foto Barang disimpan dengan nama acak tanpa id akun dan Barang Serupa hanya bisa membaca potongannya. Merek dan tipe Barang Lapor Temuan disimpan terpisah. |
| 7 | `uc16_02_pembaruan_status.sql` (jalankan ulang) | Petugas tidak dapat menyerahkan barang dari klaimnya sendiri; setelah serah terima, Laporan Kehilangan pemilik yang tertaut ke barang itu menjadi Selesai; angka Klaim Terverifikasi hanya menghitung barang yang menunggu serah terima; nama Petugas dan Riwayat Status untuk Halaman Petugas |
| 8 | `uc11_02_penerimaan_barang.sql` (jalankan ulang) | Kembalikan pertanyaan Aktif pada laporan lama yang masih menunggu ke Draf. Tolak penerimaan setelah batas penyerahan walaupun jadwal pembatalan belum berjalan. |
| 9 | `uc06_02_kecocokan.sql` (jalankan ulang) | Laporan Kehilangan yang langsung dicocokkan menerima foto bernama acak beserta potongannya; merek dan tipe disimpan terpisah; Kecocokan mencatat `dibuat_oleh` (Pemilik atau Penemu), pasangan lama diisi otomatis |

Nomor 3 juga menolak klaim dari akun Petugas dan klaim dengan lebih dari 5 Bukti Pendukung.

Setelah nomor 9, jalankan ulang `uc15_02_verifikasi_klaim.sql` untuk memasang fungsi baca dan keputusan Petugas. Skrip ini memakai kolom `identitas_ktm` dan mempertahankan data KTM dari pemasangan lama.
Skrip dasar `uc02_login.sql` dan `uc10_02_perpanjang.sql` juga memuat aturan nomor 6 untuk
kirim ulang tautan verifikasi melalui NRP dan notifikasi laporan kedaluwarsa.
Jalankan ulang `uc02_login.sql` agar penahanan tiga kali gagal hanya menghitung email akun terdaftar.
Jalankan ulang `uc04_kelola_profil.sql` agar database juga menolak Nama yang hanya berisi spasi, tab, atau baris baru.

Untuk UC-05–07, nomor 6 mencatat keputusan Barang Serupa di masing-masing laporan dan memasang
pencarian nama dua arah. Nomor 9 memasang RPC laporan kehilangan untuk kedua keputusan. ID dari
form dipakai kembali saat mencoba simpan ulang agar laporan, kecocokan, dan notifikasi tidak ganda.
Pos Drop-off terdekat dihitung untuk lokasi dan pos yang memiliki koordinat. Tanpa koordinat,
sistem memakai pos cadangan yang sudah tersedia.

Jalankan nomor 6 dan 9 pada waktu yang sama dengan deploy aplikasi versi ini. Aplikasi lama mengunggah
foto ke folder id akun, yang ditolak setelah SQL ini berjalan. Aplikasi baru mengunggah foto bernama
acak, yang ditolak SQL lama. Setelah keduanya aktif, coba sekali Lapor Temuan dengan foto untuk
memastikan unggahan dan fotonya di Daftar Barang Temuan tampil. Foto laporan lama tetap tersimpan,
tetapi di Daftar Barang Temuan dan Barang Serupa diganti foto pengganti.

## Batasan yang diketahui: penahanan login UC-02

Penahanan "5 menit setelah 3 kali gagal" di `uc02_login.sql` adalah fitur aplikasi FITS, bukan
pengamanan server.

- Aplikasi memeriksa penahanan sebelum memanggil Supabase Auth. Orang yang memanggil Supabase Auth
  langsung, tanpa web FITS, tidak ikut tertahan.
- `catat_gagal_masuk_uc02` harus bisa dipanggil tanpa login, karena kegagalan dicatat sebelum ada sesi.
  Akibatnya orang lain bisa sengaja membuat sebuah akun tertahan 5 menit di web FITS. Email mahasiswa
  sama dengan NRP, jadi mudah ditebak. Kata sandi dan isi akun tetap aman.
- Perlindungan utama dari tebak kata sandi adalah rate limit Supabase Auth (Authentication, lalu Rate
  Limits di dashboard Supabase).
- Penahanan di server memerlukan login lewat Edge Function atau Auth Hook Supabase. Itu belum dikerjakan
  karena perlu deploy dan diuji di Project FITS; kalau salah, semua pengguna bisa gagal masuk.

## Pembaruan UC-08, UC-09, dan UC-10

Untuk memperbarui riwayat, pengingat, dan perpanjangan di Project FITS yang sudah berjalan,
jalankan ulang `uc08_laporan_saya.sql`, `uc09_notifikasi.sql`, dan `uc10_02_perpanjang.sql`.
Untuk pencatatan percobaan ulang push, jalankan `uc09_02_push_perangkat.sql` sebelum deploy ulang fungsi
`kirim-push-uc09`.

## UC-09 Notifikasi Perangkat

Isi empat entri Vault di bawah ini lebih dulu, lalu jalankan `uc09_02_push_perangkat.sql`. File ini sudah berisi jadwal ber-JWT; `uc09_03_jwt_worker.sql` tetap boleh dijalankan sesudahnya dan hasilnya sama. Keduanya aman dijalankan ulang dan sudah diterapkan di Project FITS. Deploy `supabase/functions/kirim-push-uc09` dengan verifikasi JWT aktif.

Jadwal pengiriman memakai empat entri Vault. Nilai `fits_uc09_url` berisi URL proyek, `fits_uc09_anon_jwt` berisi kunci anon JWT proyek yang masih aktif, `fits_uc09_worker` berisi token acak 32 byte dalam format heksadesimal, dan `fits_uc09_vapid` berisi JSON dengan `subject`, `publicKey`, serta `privateKey`. Kunci VAPID dipertahankan agar perangkat yang sudah terdaftar tetap dapat menerima push.

## Perbaikan UC-01 dan pemasangan UC-11

Pada audit 3 Desember 2026, perbaikan regex UC-01 dan fungsi penerimaan barang UC-11 belum aktif di Project FITS. Jalankan file berikut satu per satu lewat SQL Editor:

1. `uc01_perbaikan_domain_email_its.sql` untuk pendaftaran `NRP@student.its.ac.id` dan pemeriksaan NRP yang sudah terdaftar, termasuk akun yang belum diverifikasi.
2. `uc11_01_status_tervalidasi.sql` untuk menambahkan nilai enum pertanyaan.
3. `uc11_02_penerimaan_barang.sql` untuk mengaktifkan penerimaan dan pemeriksaan pertanyaan. Jalankan setelah langkah 2 selesai karena ada batas transaksi untuk nilai enum baru.
4. `uc06_02_kecocokan.sql` untuk menautkan laporan pasangan pada UC-05 dan UC-07 serta menampilkan pasangan di Detail Laporan (UC-08). Memerlukan tabel laporan, fungsi pencarian UC-06, simpan temuan UC-07, dan notifikasi UC-09. Jika versi lama sudah dijalankan, jalankan ulang file ini untuk menambahkan fungsi baca. Pasangan yang sudah tersimpan tetap ada.

## Pembaruan UC-11 sampai UC-13

Jalankan ulang `uc11_02_penerimaan_barang.sql` untuk mewajibkan Pos Drop-off saat penerimaan, lalu
`integrasi_klaim_uc14.sql` untuk memeriksa status laporan sebelum memvalidasi jawaban klaim.
Jika UC-11 baru dipasang, jalankan `uc11_01_status_tervalidasi.sql` lebih dulu pada transaksi terpisah
dan ikuti langkah integrasi di atas. Perbaikan panel filter UC-12 ikut deploy aplikasi.

Jalankan ulang `uc11_02_penerimaan_barang.sql` agar catatan isi Barang menjadi opsional. Sebelum SQL ini
berjalan, database lama masih menolak penerimaan tanpa catatan.

## UC-15 dan UC-16

Setelah profil UC-01, riwayat UC-08, notifikasi UC-09, dan integrasi klaim
UC-14 tersedia, jalankan SQL berikut secara berurutan. Jalankan setiap file
enum dalam transaksi terpisah.

1. `uc15_01_status_klaim.sql`
2. `uc15_02_verifikasi_klaim.sql`
3. `uc16_01_status_selesai.sql`
4. `uc16_02_pembaruan_status.sql`

Fungsi Petugas memakai tabel klaim yang sama dengan UC-14. Bukti klaim dan
dokumentasi serah terima berada di bucket privat. Akses Petugas ditentukan
oleh kolom `profil.peran` yang dikelola administrator.

Pada Project FITS, nilai enum sudah tersedia dan kedua skrip fungsi telah
diterapkan sebagai migrasi `integrasi_uc15_uc16_skema_klaim_fits`.

Untuk pembaruan UC-14 sampai UC-16 pada database yang sudah berjalan, jalankan ulang
`integrasi_klaim_uc14.sql`, `uc15_02_verifikasi_klaim.sql`, lalu `uc16_02_pembaruan_status.sql`.
Jalankan juga `uc06_02_kecocokan.sql` lebih dulu bila tabel `kecocokan_laporan` belum terpasang.
