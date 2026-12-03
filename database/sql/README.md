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
| `uc07_01_status_draf.sql`, `uc07_02_penyimpanan.sql` | Penyimpanan laporan temuan dan foto |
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
Pencatatan kecocokan pada pilihan "Ini Barang yang Sama" belum diimplementasi.

## Perbaikan QC Desember 2026

Jalankan berurutan di SQL Editor. Semua file aman dijalankan ulang.

| No | SQL | Keperluan |
| --- | --- | --- |
| 1 | `uc01_daftar_akun.sql` | Email hanya `@student.its.ac.id` atau `@its.ac.id`; pendaftaran mahasiswa wajib `NRP@student.its.ac.id` sesuai NRP |
| 2 | `uc07_02_penyimpanan.sql` | Kolom `pos_drop_off.utama`; Lapor Temuan tetap tersimpan saat Pos Drop-off lebih dari satu |
| 3 | `uc07_03_batas_penyerahan.sql` | Laporan Temuan lewat batas penyerahan 24 jam menjadi Batal (pg_cron setiap jam) |
| 4 | `integrasi_hak_laporan_kehilangan.sql` | Pengguna hanya boleh mengisi kolom data barang Laporan Kehilangan |
| 5 | `integrasi_klaim_uc14.sql` | Nomor Pengajuan Klaim mulai 0001 setiap hari dan tidak terpotong |
| 6 | `integrasi_foto_publik_uc12.sql` | View publik tidak memuat path foto privat dan laporan Batal |
| 7 | `uc09_02_push_perangkat.sql` | Aman dijalankan ulang; jadwal push langsung memakai JWT |

Akun Petugas baru dibuat pengelola dengan email `@its.ac.id`. Profil lama yang
NRP-nya tidak sama dengan email bisa dicek dengan:

```sql
select p.id, p.nrp, u.email from public.profil p join auth.users u on u.id = p.id
where u.email ilike '%@student.its.ac.id' and split_part(lower(u.email), '@', 1) <> p.nrp;
```

## UC-09 Notifikasi Perangkat

Isi empat entri Vault di bawah ini lebih dulu, lalu jalankan `uc09_02_push_perangkat.sql`. File ini sudah berisi jadwal ber-JWT; `uc09_03_jwt_worker.sql` tetap boleh dijalankan sesudahnya dan hasilnya sama. Keduanya aman dijalankan ulang dan sudah diterapkan di Project FITS. Deploy `supabase/functions/kirim-push-uc09` dengan verifikasi JWT aktif.

Jadwal pengiriman memakai empat entri Vault. Nilai `fits_uc09_url` berisi URL proyek, `fits_uc09_anon_jwt` berisi kunci anon JWT proyek yang masih aktif, `fits_uc09_worker` berisi token acak 32 byte dalam format heksadesimal, dan `fits_uc09_vapid` berisi JSON dengan `subject`, `publicKey`, serta `privateKey`. Kunci VAPID dipertahankan agar perangkat yang sudah terdaftar tetap dapat menerima push.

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
