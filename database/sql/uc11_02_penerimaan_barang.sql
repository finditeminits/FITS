-- UC-11 Menerima Penyerahan Barang Temuan (Fawzy), bagian 2 dari 2. Jalankan setelah uc11_01_status_tervalidasi.sql.
-- Petugas mencocokkan Barang fisik dengan Laporan Temuan, memvalidasi Pertanyaan Verifikasi bersama
-- penemu, mencatat isi Barang, lalu menerima Barang. Pertanyaan menjadi Tervalidasi dan Laporan Temuan
-- menjadi Tersedia sehingga bisa diklaim (UC-13/14).
-- Memakai skema laporan temuan UC-07/12, riwayat UC-08, notifikasi UC-09, dan public.is_petugas() dari UC-15.
-- Aman dijalankan ulang.

begin;

-- Penerimaan Barang: identitas Petugas, Pos Drop-off, waktu, dan catatan isi Barang.
do $$
begin
  if to_regclass('public.penerimaan_barang') is null then
    create table public.penerimaan_barang (
      id uuid primary key default gen_random_uuid(),
      id_laporan uuid not null unique references public.laporan_temuan(id) on delete cascade,
      id_petugas uuid not null references auth.users(id),
      id_pos_drop_off uuid references public.pos_drop_off(id),
      catatan_isi text,
      created_at timestamptz not null default now()
    );
    alter table public.penerimaan_barang enable row level security;
    revoke all on public.penerimaan_barang from anon, authenticated;
  end if;
end $$;

-- Catatan isi Barang opsional; lepaskan kewajiban pada tabel dari pemasangan lama.
alter table public.penerimaan_barang alter column catatan_isi drop not null;
alter table public.penerimaan_barang drop constraint if exists penerimaan_barang_catatan_isi_check;

-- Petugas perlu melihat Foto Barang dari bucket privat foto-temuan (UC-07) untuk mencocokkan Barang fisik.
drop policy if exists "Foto temuan: lihat petugas" on storage.objects;
create policy "Foto temuan: lihat petugas" on storage.objects
  for select to authenticated
  using (bucket_id = 'foto-temuan' and public.is_petugas());

-- Laporan lama yang masih Menunggu Penyerahan punya pertanyaan Aktif dari sebelum UC-11. Pertanyaan itu
-- belum pernah divalidasi Petugas, jadi dikembalikan ke Draf agar bisa divalidasi dan diterima seperti laporan baru.
update public.pertanyaan_verifikasi pv set status = 'Draf'
  from public.laporan_temuan t
  where t.id = pv.id_laporan and t.status_laporan::text = 'Menunggu Penyerahan' and pv.status::text = 'Aktif';

-- Pertanyaan yang tampil untuk pengklaim (UC-14): Aktif (data lama) atau Tervalidasi oleh UC-11.
-- Kolom dan urutannya sama dengan view asal di migrasi UC-14, jadi aplikasi tidak berubah.
create or replace view public.v_pertanyaan_publik as
  select id, id_laporan, urutan, teks_pertanyaan as teks
  from public.pertanyaan_verifikasi
  where status::text in ('Aktif', 'Tervalidasi')
  order by urutan asc;

-- Halaman Petugas: daftar Laporan Temuan berstatus Menunggu Penyerahan.
create or replace function public.ambil_menunggu_penyerahan_uc11()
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
    select jsonb_agg(jsonb_build_object(
             'id', t.id, 'nomor_laporan', t.nomor_laporan, 'barang_nama', t.barang_nama,
             'barang_kategori', t.barang_kategori, 'lokasi', t.lokasi, 'created_at', t.created_at,
             'batas_penyerahan', t.batas_penyerahan, 'pos_drop_off', pos.nama,
             'menunggu_ganti_pertanyaan', exists (
               select 1 from public.pertanyaan_verifikasi pv
               where pv.id_laporan = t.id and pv.status::text = 'Diganti'))
           order by t.created_at)
    from public.laporan_temuan t
    left join public.pos_drop_off pos on pos.id = t.id_pos_drop_off
    where t.status_laporan::text = 'Menunggu Penyerahan'), '[]'::jsonb);
end;
$$;

-- Halaman Penerimaan Barang dan Halaman Validasi Pertanyaan: Foto Barang, Lokasi, waktu pelaporan,
-- deskripsi, Pos Drop-off, Pertanyaan Verifikasi beserta jawaban rahasianya, dan daftar Pos Drop-off.
create or replace function public.ambil_penerimaan_uc11(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hasil jsonb;
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  select jsonb_build_object(
           'id', t.id, 'nomor_laporan', t.nomor_laporan, 'barang_nama', t.barang_nama,
           'barang_kategori', t.barang_kategori, 'deskripsi', t.deskripsi, 'lokasi', t.lokasi,
           'tanggal_penemuan', t.tanggal_penemuan, 'foto_barang', nullif(t.foto_barang, ''),
           'status_laporan', t.status_laporan::text, 'created_at', t.created_at,
           'batas_penyerahan', t.batas_penyerahan,
           'id_pos_drop_off', t.id_pos_drop_off, 'pos_drop_off', pos.nama,
           'penemu_nama', coalesce(p.nama, 'Penemu'),
           'pertanyaan', coalesce((
             select jsonb_agg(jsonb_build_object('id', pv.id, 'urutan', pv.urutan, 'teks', pv.teks_pertanyaan,
                                                 'jawaban_rahasia', pv.jawaban_rahasia, 'status', pv.status::text)
                              order by pv.urutan)
             from public.pertanyaan_verifikasi pv
             where pv.id_laporan = t.id and pv.status::text <> 'Dihapus'), '[]'::jsonb),
           'daftar_pos', coalesce((
             select jsonb_agg(jsonb_build_object('id', d.id, 'nama', d.nama) order by d.nama)
             from public.pos_drop_off d), '[]'::jsonb))
    into v_hasil
    from public.laporan_temuan t
    left join public.pos_drop_off pos on pos.id = t.id_pos_drop_off
    left join public.profil p on p.id = t.id_pembuat
    where t.id = p_id;
  return v_hasil;
end;
$$;

-- Alternate 1: Barang diserahkan ke Pos Drop-off yang berbeda dari rekomendasi Sistem.
create or replace function public.ganti_pos_uc11(p_id uuid, p_id_pos uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_nama text;
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  select t.status_laporan::text into v_status from public.laporan_temuan t where t.id = p_id for update;
  if not found then
    raise exception 'Laporan Temuan tidak ditemukan';
  end if;
  if v_status <> 'Menunggu Penyerahan' then
    raise exception 'Pos Drop-off hanya bisa diubah sebelum barang diterima';
  end if;
  select d.nama into v_nama from public.pos_drop_off d where d.id = p_id_pos;
  if v_nama is null then
    raise exception 'Pos Drop-off tidak ditemukan';
  end if;
  update public.laporan_temuan set id_pos_drop_off = p_id_pos where id = p_id;
  return v_nama;
end;
$$;

-- Alternate 3: Pertanyaan Verifikasi tidak layak (memuat PIN, pola kunci, kata sandi, atau menuntut
-- ukuran dan berat). Isian pertanyaan itu dibuka untuk diganti penemu: status menjadi Diganti.
create or replace function public.minta_ganti_pertanyaan_uc11(p_id_pertanyaan uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data record;
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  select pv.id, pv.urutan, pv.status::text as status, t.id as id_laporan, t.id_pembuat, t.barang_nama,
         t.status_laporan::text as status_laporan
    into v_data
    from public.pertanyaan_verifikasi pv
    join public.laporan_temuan t on t.id = pv.id_laporan
    where pv.id = p_id_pertanyaan
    for update of t;
  if not found then
    raise exception 'Pertanyaan Verifikasi tidak ditemukan';
  end if;
  if v_data.status_laporan <> 'Menunggu Penyerahan' or v_data.status <> 'Draf' then
    raise exception 'Pertanyaan ini tidak sedang divalidasi';
  end if;
  update public.pertanyaan_verifikasi set status = 'Diganti' where id = p_id_pertanyaan;
  if v_data.id_pembuat is not null then
    perform public.buat_notifikasi(v_data.id_pembuat, 'Perubahan Status',
      'Petugas meminta kamu mengganti Pertanyaan Verifikasi ' || v_data.urutan || ' untuk "' || v_data.barang_nama
        || '". Buka detail laporan untuk menggantinya.',
      null, v_data.id_laporan, null);
  end if;
  return true;
end;
$$;

-- Terima Barang: simpan Penerimaan Barang, Pertanyaan Verifikasi menjadi Tervalidasi, Status Laporan
-- menjadi Tersedia, tambah Riwayat Status. Semua dalam satu transaksi.
create or replace function public.terima_barang_uc11(p_id uuid, p_catatan_isi text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_petugas uuid := (select auth.uid());
  v_laporan record;
  v_diganti integer;
  v_draf integer;
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  select t.id, t.nomor_laporan, t.barang_nama, t.id_pembuat, t.id_pos_drop_off, t.status_laporan::text as status,
         t.batas_penyerahan, pos.nama as pos_nama
    into v_laporan
    from public.laporan_temuan t
    left join public.pos_drop_off pos on pos.id = t.id_pos_drop_off
    where t.id = p_id
    for update of t;
  if not found then
    raise exception 'Laporan Temuan tidak ditemukan';
  end if;
  if v_laporan.status <> 'Menunggu Penyerahan' then
    raise exception 'Barang ini sudah diterima atau tidak menunggu penyerahan';
  end if;
  if v_laporan.batas_penyerahan <= clock_timestamp() then
    raise exception 'Batas penyerahan barang sudah lewat';
  end if;
  if v_laporan.id_pos_drop_off is null then
    raise exception 'Tetapkan Pos Drop-off sebelum menerima barang';
  end if;
  select count(*) filter (where pv.status::text = 'Diganti'), count(*) filter (where pv.status::text = 'Draf')
    into v_diganti, v_draf
    from public.pertanyaan_verifikasi pv where pv.id_laporan = p_id;
  if v_diganti > 0 then
    raise exception 'Pertanyaan Verifikasi masih menunggu diganti oleh penemu';
  end if;
  if v_draf <> 2 then
    raise exception 'Laporan harus memiliki dua Pertanyaan Verifikasi untuk divalidasi';
  end if;

  insert into public.penerimaan_barang (id_laporan, id_petugas, id_pos_drop_off, catatan_isi)
    values (p_id, v_petugas, v_laporan.id_pos_drop_off, nullif(btrim(p_catatan_isi, E' \t\n\r'), ''));
  update public.pertanyaan_verifikasi set status = 'Tervalidasi'
    where id_laporan = p_id and status::text = 'Draf';
  update public.laporan_temuan set status_laporan = 'Tersedia' where id = p_id;
  insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan, id_pengubah)
    values ('Temuan', p_id, 'Tersedia', 'Barang diterima di ' || coalesce(v_laporan.pos_nama, 'Pos Drop-off'), v_petugas);
  if v_laporan.id_pembuat is not null then
    perform public.buat_notifikasi(v_laporan.id_pembuat, 'Perubahan Status',
      'Barang temuanmu "' || v_laporan.barang_nama || '" sudah diterima di ' || coalesce(v_laporan.pos_nama, 'Pos Drop-off')
        || '. Laporan kini berstatus Tersedia.',
      null, p_id, null);
  end if;
  return v_laporan.nomor_laporan;
end;
$$;

-- Penemu: Pertanyaan Verifikasi laporannya sendiri, untuk mengganti pertanyaan yang diminta Petugas.
create or replace function public.ambil_pertanyaan_penemu_uc11(p_id_laporan uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id, 'nomor_laporan', t.nomor_laporan, 'barang_nama', t.barang_nama,
    'status_laporan', t.status_laporan::text,
    'pertanyaan', coalesce((
      select jsonb_agg(jsonb_build_object('id', pv.id, 'urutan', pv.urutan, 'teks', pv.teks_pertanyaan,
                                          'status', pv.status::text) order by pv.urutan)
      from public.pertanyaan_verifikasi pv
      where pv.id_laporan = t.id and pv.status::text <> 'Dihapus'), '[]'::jsonb))
  from public.laporan_temuan t
  where t.id = p_id_laporan and t.id_pembuat = (select auth.uid());
$$;

-- Penemu mengganti pertanyaan yang dibuka Petugas. Status kembali Draf untuk divalidasi ulang.
create or replace function public.ganti_pertanyaan_uc11(p_id_pertanyaan uuid, p_teks text, p_jawaban text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data record;
begin
  if (select auth.uid()) is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;
  select pv.status::text as status, t.status_laporan::text as status_laporan
    into v_data
    from public.pertanyaan_verifikasi pv
    join public.laporan_temuan t on t.id = pv.id_laporan
    where pv.id = p_id_pertanyaan and t.id_pembuat = (select auth.uid())
    for update of pv;
  if not found then
    raise exception 'Pertanyaan Verifikasi tidak ditemukan';
  end if;
  if v_data.status <> 'Diganti' or v_data.status_laporan <> 'Menunggu Penyerahan' then
    raise exception 'Pertanyaan ini tidak sedang diminta untuk diganti';
  end if;
  if nullif(trim(coalesce(p_teks, '')), '') is null or nullif(trim(coalesce(p_jawaban, '')), '') is null then
    raise exception 'Isi pertanyaan dan jawabannya';
  end if;
  update public.pertanyaan_verifikasi
    set teks_pertanyaan = trim(p_teks), jawaban_rahasia = trim(p_jawaban), status = 'Draf'
    where id = p_id_pertanyaan;
  return true;
end;
$$;

revoke all on function public.ambil_menunggu_penyerahan_uc11() from public, anon;
grant execute on function public.ambil_menunggu_penyerahan_uc11() to authenticated;
revoke all on function public.ambil_penerimaan_uc11(uuid) from public, anon;
grant execute on function public.ambil_penerimaan_uc11(uuid) to authenticated;
revoke all on function public.ganti_pos_uc11(uuid, uuid) from public, anon;
grant execute on function public.ganti_pos_uc11(uuid, uuid) to authenticated;
revoke all on function public.minta_ganti_pertanyaan_uc11(uuid) from public, anon;
grant execute on function public.minta_ganti_pertanyaan_uc11(uuid) to authenticated;
revoke all on function public.terima_barang_uc11(uuid, text) from public, anon;
grant execute on function public.terima_barang_uc11(uuid, text) to authenticated;
revoke all on function public.ambil_pertanyaan_penemu_uc11(uuid) from public, anon;
grant execute on function public.ambil_pertanyaan_penemu_uc11(uuid) to authenticated;
revoke all on function public.ganti_pertanyaan_uc11(uuid, text, text) from public, anon;
grant execute on function public.ganti_pertanyaan_uc11(uuid, text, text) to authenticated;

commit;
