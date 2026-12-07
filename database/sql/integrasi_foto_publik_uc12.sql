-- Integrasi UC-12: view publik Laporan Temuan tidak menampilkan laporan Batal.
-- Laporan Temuan yang lewat batas penyerahan menjadi Batal (uc07_03_batas_penyerahan.sql) dan
-- tidak boleh muncul di Daftar Barang Temuan.
-- foto_barang berisi path Storage karena aplikasi membuat signed URL dari path itu
-- (lib/fits/repositori-supabase.ts, policy di penyesuaian_spesifikasi_uc.sql bagian I).
-- Path lama berbentuk <id akun>/<file> dikosongkan supaya id akun penemu tidak terkirim; kartunya
-- memakai foto pengganti. Foto baru tidak memuat id akun (penyesuaian_spesifikasi_uc.sql bagian J).
-- Kolom dan urutannya sama dengan view asal di migrasi UC-12. Aman dijalankan ulang.
begin;

create or replace view public.v_laporan_publik as
  select
    lt.id,
    lt.nomor_laporan,
    lt.barang_nama,
    lt.barang_kategori,
    case when lt.foto_barang ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/' then ''
         else lt.foto_barang end as foto_barang,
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
