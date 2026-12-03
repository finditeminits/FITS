-- UC-07 Melaporkan Barang Temuan: batas penyerahan 24 jam.
-- Laporan Temuan yang masih Menunggu Penyerahan setelah batas_penyerahan lewat diubah menjadi Batal
-- oleh pemeriksaan berkala. Penemu diberi notifikasi dan kuota satu laporan Menunggu Penyerahan
-- per akun terbuka lagi, sehingga penemu bisa membuat Laporan Temuan baru.
-- Butuh uc07_02_penyimpanan.sql, uc08_laporan_saya.sql (riwayat), dan uc09_notifikasi.sql.
-- Aman dijalankan ulang.
begin;

create or replace function public.batalkan_lewat_batas_uc07()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jumlah integer := 0;
  r record;
begin
  for r in
    update public.laporan_temuan t
      set status_laporan = 'Batal'
      where t.status_laporan = 'Menunggu Penyerahan'
        and t.batas_penyerahan is not null and t.batas_penyerahan < now()
      returning t.id, t.id_pembuat, t.barang_nama
  loop
    insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan)
      values ('Temuan', r.id, 'Batal', 'Batas penyerahan 24 jam terlewati');
    if r.id_pembuat is not null then
      perform public.buat_notifikasi(r.id_pembuat, 'Perubahan Status',
        'Laporan temuan ' || lower(r.barang_nama) || ' dibatalkan karena barang tidak diserahkan ke Pos Drop-off dalam 24 jam.',
        null, r.id, null);
    end if;
    v_jumlah := v_jumlah + 1;
  end loop;
  return v_jumlah;
end;
$$;

-- Hanya dijalankan pg_cron (tanpa akun), tidak dipanggil dari aplikasi.
revoke all on function public.batalkan_lewat_batas_uc07() from public, anon, authenticated;

-- Pemicu terjadwal: setiap jam pada menit ke-10. Dilewati kalau ekstensi pg_cron belum diaktifkan.
do $$
begin
  if to_regnamespace('cron') is not null then
    perform cron.schedule('fits_uc07_batas_penyerahan', '10 * * * *', 'select public.batalkan_lewat_batas_uc07()');
  else
    raise notice 'pg_cron belum aktif: jadwal batas penyerahan UC-07 dilewati.';
  end if;
end $$;

commit;
