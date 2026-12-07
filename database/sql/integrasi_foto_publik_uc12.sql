-- Integrasi UC-12: view publik Laporan Temuan tidak menampilkan laporan Batal.
-- Laporan Temuan yang lewat batas penyerahan menjadi Batal (uc07_03_batas_penyerahan.sql) dan
-- tidak boleh muncul di Daftar Barang Temuan.
-- foto_barang berisi path Storage karena aplikasi membuat signed URL dari path itu
-- (lib/fits/repositori-supabase.ts, policy di penyesuaian_spesifikasi_uc.sql bagian I).
-- Path lama berbentuk <id akun>/<file> dikosongkan supaya id akun penemu tidak terkirim; kartunya
-- memakai foto pengganti. Foto baru tidak memuat id akun (penyesuaian_spesifikasi_uc.sql bagian J).
-- Kolom dan urutannya sama dengan view asal di migrasi UC-12. Aman dijalankan ulang.
begin;

-- Hapus merek dan tipe yang diketahui bila juga ditulis pada kolom teks publik.
create or replace function public.teks_publik_barang_uc12(p_teks text, p_merek text, p_tipe text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_teks text := coalesce(p_teks, '');
  v_atribut text;
begin
  for v_atribut in
    select trim(atribut) from unnest(array[p_merek, p_tipe]) as daftar(atribut)
      where trim(atribut) <> ''
      order by length(trim(atribut)) desc
  loop
    -- Atribut berasal dari isian pengguna. Perlakukan simbol regex sebagai teks biasa.
    v_atribut := regexp_replace(v_atribut, '([][(){}.*+?^$|\\])', '\\\1', 'g');
    v_teks := regexp_replace(v_teks, '(?<![[:alnum:]_])' || v_atribut || '(?![[:alnum:]_])', '', 'gi');
  end loop;
  return trim(regexp_replace(v_teks, '[[:space:]]+', ' ', 'g'));
end;
$$;
revoke all on function public.teks_publik_barang_uc12(text, text, text) from public;
grant execute on function public.teks_publik_barang_uc12(text, text, text) to anon, authenticated, service_role;

create or replace view public.v_laporan_publik as
  select
    lt.id,
    lt.nomor_laporan,
    coalesce(nullif(public.teks_publik_barang_uc12(lt.barang_nama, lt.barang_merek, lt.barang_tipe), ''), lt.barang_kategori) as barang_nama,
    lt.barang_kategori,
    case when lt.foto_barang ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/' then ''
         else lt.foto_barang end as foto_barang,
    lt.lokasi,
    lt.tanggal_penemuan,
    public.teks_publik_barang_uc12(lt.deskripsi, lt.barang_merek, lt.barang_tipe) as deskripsi,
    lt.status_laporan,
    lt.id_pos_drop_off,
    pdo.nama as nama_pos_drop_off,
    lt.created_at
  from public.laporan_temuan lt
  left join public.pos_drop_off pdo on pdo.id = lt.id_pos_drop_off
  where lt.status_laporan::text <> 'Batal';

commit;
