-- UC-16 Memperbarui Status Laporan (Fawzy), bagian 2 dari 2. Jalankan setelah uc16_01_status_selesai.sql.
-- Petugas menyelesaikan laporan temuan berstatus Diklaim (klaim sudah Terverifikasi)
-- dengan mengunggah dokumentasi serah terima. Status laporan menjadi Selesai.
-- Memakai skema laporan dan klaim FITS serta public.is_petugas() dari UC-15.

begin;

-- Laporan kehilangan pemilik menjadi Selesai setelah barangnya diserahkan (lihat selesaikan_serah_terima_uc16).
-- Daftar status harus sama dengan uc10_02_perpanjang.sql.
alter table public.laporan_kehilangan drop constraint if exists laporan_kehilangan_status_laporan_check;
alter table public.laporan_kehilangan add constraint laporan_kehilangan_status_laporan_check
  check (status_laporan in ('Aktif', 'Batal', 'Kadaluarsa', 'Selesai'));

-- Dokumentasi serah terima. Satu klaim hanya punya satu serah terima.
do $$
begin
  if to_regclass('public.serah_terima') is null then
    create table public.serah_terima (
      id uuid primary key default gen_random_uuid(),
      id_klaim uuid not null unique references public.klaim(id) on delete cascade,
      id_petugas uuid not null references auth.users(id),
      jenis_dokumentasi text not null check (jenis_dokumentasi in ('Foto Penyerahan', 'Tanda Tangan Digital')),
      berkas text not null,
      created_at timestamptz not null default now()
    );
    alter table public.serah_terima enable row level security;
    revoke all on public.serah_terima from anon, authenticated;
  end if;
end $$;

-- Bucket privat untuk berkas dokumentasi (maksimal 5 MB, gambar atau PDF).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dokumentasi-serah-terima', 'dokumentasi-serah-terima', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- Unggahan yang sudah terhubung dengan serah terima tidak ikut terhapus
-- jika respons simpan terputus dan klien mencoba membersihkan berkas.
create or replace function public.dokumentasi_sudah_dipakai_uc16(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_petugas() and exists (
    select 1 from public.serah_terima where id_petugas = (select auth.uid()) and berkas = p_path
  );
$$;
revoke all on function public.dokumentasi_sudah_dipakai_uc16(text) from public, anon;
grant execute on function public.dokumentasi_sudah_dipakai_uc16(text) to authenticated;

-- Hanya Petugas yang bisa mengunggah, melihat, dan menghapus, di folder miliknya sendiri.
do $$
declare
  v_syarat text := 'bucket_id = ''dokumentasi-serah-terima'' and (storage.foldername(name))[1] = (select auth.uid())::text and public.is_petugas()';
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'Dokumentasi serah terima: unggah petugas') then
    execute 'create policy "Dokumentasi serah terima: unggah petugas" on storage.objects for insert to authenticated with check (' || v_syarat || ')';
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
                 and policyname = 'Dokumentasi serah terima: lihat petugas') then
    execute 'create policy "Dokumentasi serah terima: lihat petugas" on storage.objects for select to authenticated using (' || v_syarat || ')';
  end if;
  drop policy if exists "Dokumentasi serah terima: hapus petugas" on storage.objects;
  execute 'create policy "Dokumentasi serah terima: hapus petugas" on storage.objects for delete to authenticated using ('
    || v_syarat || ' and not public.dokumentasi_sudah_dipakai_uc16(name))';
end $$;

-- Data Halaman Petugas: laporan Diklaim yang klaimnya Terverifikasi, plus ringkasan jumlah.
create or replace function public.ambil_pekerjaan_uc16()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  return jsonb_build_object(
    'pekerjaan', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id_klaim', k.id, 'nomor_pengajuan', k.nomor_pengajuan_klaim, 'diajukan', k.waktu_pengajuan,
               'id_laporan', t.id, 'nomor_laporan', t.nomor_laporan, 'barang_nama', t.barang_nama,
               'barang_kategori', t.barang_kategori, 'lokasi', t.lokasi, 'tanggal_penemuan', t.tanggal_penemuan,
               'status_laporan', t.status_laporan::text, 'pos_drop_off', pos.nama,
               'pengaju_nama', coalesce(p.nama, u.email::text)) order by k.waktu_pengajuan)
      from public.laporan_temuan t
      join public.klaim k on k.id_laporan = t.id and k.status = 'Terverifikasi'
      join auth.users u on u.id = k.id_pengaju
      left join public.profil p on p.id = k.id_pengaju
      left join public.pos_drop_off pos on pos.id = t.id_pos_drop_off
      where t.status_laporan::text = 'Diklaim'), '[]'::jsonb),
    'jumlah_tersedia', (select count(*) from public.laporan_temuan where status_laporan::text = 'Tersedia'),
    -- Sapaan di Halaman Petugas memakai nama dari profil.
    'nama_petugas', (select coalesce(nullif(trim(p.nama), ''), 'Petugas') from public.profil p where p.id = (select auth.uid())),
    -- Klaim tetap Terverifikasi setelah serah terima, jadi yang dihitung hanya barang yang masih menunggu serah terima.
    'jumlah_terverifikasi', (select count(*) from public.klaim k
      join public.laporan_temuan t on t.id = k.id_laporan
      where k.status = 'Terverifikasi' and k.id_pengaju is not null and t.status_laporan::text = 'Diklaim'));
end;
$$;

-- Simpan Perubahan: dokumentasi wajib ada di storage, lalu laporan menjadi Selesai dalam satu transaksi.
create or replace function public.selesaikan_serah_terima_uc16(p_id_klaim uuid, p_jenis text, p_berkas text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_petugas uuid := (select auth.uid());
  v_data record;
  v_tipe_berkas text;
  v_ukuran_berkas text;
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  select k.id, k.status, k.id_pengaju, t.id as id_laporan, t.id_pembuat, t.nomor_laporan, t.barang_nama,
         t.status_laporan::text as status_laporan
    into v_data
    from public.klaim k
    join public.laporan_temuan t on t.id = k.id_laporan
    where k.id = p_id_klaim
    for update of t;
  if not found then
    raise exception 'Klaim tidak ditemukan';
  end if;
  if v_data.id_pengaju = v_petugas then
    raise exception 'Petugas tidak dapat menyerahkan barang dari klaimnya sendiri';
  end if;
  if v_data.status_laporan = 'Selesai' and exists (
    select 1 from public.serah_terima
    where id_klaim = p_id_klaim and id_petugas = v_petugas and jenis_dokumentasi = p_jenis and berkas = p_berkas
  ) then
    return v_data.nomor_laporan;
  end if;
  if v_data.status <> 'Terverifikasi' or v_data.status_laporan <> 'Diklaim' then
    raise exception 'Pembaruan status hanya untuk laporan Diklaim dengan klaim yang sudah terverifikasi';
  end if;
  -- lengkap = isDokumentasiLengkap()
  if p_jenis is null or p_jenis not in ('Foto Penyerahan', 'Tanda Tangan Digital') then
    raise exception 'Pilih jenis dokumentasi';
  end if;
  if nullif(trim(coalesce(p_berkas, '')), '') is null
     or split_part(p_berkas, '/', 1) <> v_petugas::text then
    raise exception 'Dokumentasi Serah Terima wajib diunggah';
  end if;
  select o.metadata ->> 'mimetype', o.metadata ->> 'size' into v_tipe_berkas, v_ukuran_berkas
    from storage.objects o
    where o.bucket_id = 'dokumentasi-serah-terima' and o.name = p_berkas
    for update;
  if not found then
    raise exception 'Dokumentasi Serah Terima wajib diunggah';
  end if;
  if (case when v_ukuran_berkas ~ '^[0-9]{1,7}$' then v_ukuran_berkas::integer not between 1 and 5242880 else true end)
     or coalesce(v_tipe_berkas, '') not in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') then
    raise exception 'Dokumentasi harus JPG, PNG, WebP, atau PDF, maksimal 5 MB';
  end if;
  if p_jenis = 'Foto Penyerahan' and v_tipe_berkas = 'application/pdf' then
    raise exception 'Foto penyerahan harus berupa gambar JPG, PNG, atau WebP';
  end if;

  insert into public.serah_terima (id_klaim, id_petugas, jenis_dokumentasi, berkas)
    values (p_id_klaim, v_petugas, p_jenis, p_berkas);
  update public.laporan_temuan set status_laporan = 'Selesai' where id = v_data.id_laporan;
  insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan, id_pengubah)
    values ('Temuan', v_data.id_laporan, 'Selesai', 'Barang diserahkan', v_petugas);
  -- Laporan kehilangan milik pengklaim yang tertaut ke barang ini ikut ditutup, supaya tidak lagi
  -- mendapat pengingat kadaluarsa (UC-09) atau berubah menjadi Kadaluarsa (UC-10).
  with ditutup as (
    update public.laporan_kehilangan lk set status_laporan = 'Selesai'
      where lk.id_pembuat = v_data.id_pengaju and lk.status_laporan = 'Aktif'
        and exists (select 1 from public.kecocokan_laporan kc
                    where kc.id_laporan_kehilangan = lk.id and kc.id_laporan_temuan = v_data.id_laporan)
      returning lk.id
  )
  insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan, id_pengubah)
    select 'Kehilangan', id, 'Selesai', 'Barang sudah kembali kepada pemilik', v_petugas from ditutup;
  if v_data.id_pembuat is not null then
    perform public.buat_notifikasi(v_data.id_pembuat, 'Perubahan Status',
      'Barang temuanmu "' || v_data.barang_nama || '" sudah diserahkan kepada pemiliknya.',
      null, v_data.id_laporan, null);
  end if;
  if v_data.id_pengaju is not null then
    perform public.buat_notifikasi(v_data.id_pengaju, 'Perubahan Status',
      'Serah terima "' || v_data.barang_nama || '" selesai. Barang sudah kembali kepadamu.',
      null, null, p_id_klaim);
  end if;
  return v_data.nomor_laporan;
end;
$$;

-- Riwayat Status Laporan Temuan untuk Halaman Petugas-Pembaruan Berhasil. Fungsi riwayat UC-08 hanya untuk pembuat laporan.
create or replace function public.ambil_riwayat_temuan_uc16(p_id_laporan uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('status', r.status, 'keterangan', r.keterangan, 'waktu', r.created_at)
                     order by r.created_at, r.id)
    from public.riwayat_status_laporan r
    where r.jenis_laporan = 'Temuan' and r.id_laporan = p_id_laporan), '[]'::jsonb);
end;
$$;

revoke all on function public.ambil_pekerjaan_uc16() from public, anon;
revoke all on function public.ambil_riwayat_temuan_uc16(uuid) from public, anon;
grant execute on function public.ambil_riwayat_temuan_uc16(uuid) to authenticated;
grant execute on function public.ambil_pekerjaan_uc16() to authenticated;
revoke all on function public.selesaikan_serah_terima_uc16(uuid, text, text) from public, anon;
grant execute on function public.selesaikan_serah_terima_uc16(uuid, text, text) to authenticated;

commit;
