-- Integrasi UC-05 dan UC-10: pengguna hanya boleh mengisi kolom data barang saat membuat
-- Laporan Kehilangan. Kolom milik sistem (nomor laporan, status, waktu dibuat, tanggal
-- kadaluarsa, terakhir diperpanjang) selalu memakai nilai bawaan dari database, sehingga
-- masa aktif 30 hari dan perpanjangan UC-10 tidak bisa dilewati.
-- Jalankan setelah uc05_laporan_kehilangan.sql dan uc10_02_perpanjang.sql. Aman dijalankan ulang.
begin;

revoke insert on public.laporan_kehilangan from anon, authenticated;
grant insert (id_pembuat, barang_nama, barang_merek, barang_tipe, barang_kategori, deskripsi,
              lokasi_dilewati, tanggal_kehilangan, foto_barang)
  on public.laporan_kehilangan to authenticated;

commit;
