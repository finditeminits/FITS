-- Integrasi UC-12: view publik Laporan Temuan.
-- 1. Foto Laporan Temuan dari UC-07 disimpan sebagai path Storage privat "<id akun penemu>/<acak>.jpg".
--    Path itu tidak dikirim ke publik supaya id akun penemu tidak terlihat; aplikasi menampilkan
--    gambar pengganti (lib/fits/repositori-supabase.ts). URL atau alamat /... tetap diteruskan.
-- 2. Laporan Temuan berstatus Batal (lewat batas penyerahan, uc07_03_batas_penyerahan.sql) tidak ditampilkan.
-- Kolom dan urutannya sama dengan view asal di migrasi UC-12. Aman dijalankan ulang.
begin;

create or replace view public.v_laporan_publik as
  select
    lt.id,
    lt.nomor_laporan,
    lt.barang_nama,
    lt.barang_kategori,
    case when lt.foto_barang ~* '^(/|https?://)' then lt.foto_barang else '' end as foto_barang,
    lt.lokasi,
    lt.tanggal_penemuan,
    lt.deskripsi,
    lt.status_laporan,
    lt.id_pos_drop_off,
    pdo.nama as nama_pos_drop_off,
    lt.created_at
  from public.laporan_temuan lt
  left join public.pos_drop_off pdo on pdo.id = lt.id_pos_drop_off
  where lt.status_laporan::text <> 'Batal';

commit;
