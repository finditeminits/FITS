-- Setelah UC-05, UC-06, UC-07, dan UC-09. Pasangan laporan disimpan bersama laporan baru.
begin;

create table if not exists public.kecocokan_laporan (
  id_laporan_kehilangan uuid not null references public.laporan_kehilangan(id) on delete cascade,
  id_laporan_temuan uuid not null references public.laporan_temuan(id) on delete cascade,
  dibuat_pada timestamptz not null default now(),
  primary key (id_laporan_kehilangan, id_laporan_temuan)
);
alter table public.kecocokan_laporan enable row level security;
revoke all on public.kecocokan_laporan from anon, authenticated;
create index if not exists kecocokan_laporan_temuan_idx
  on public.kecocokan_laporan (id_laporan_temuan);

-- Class diagram Kecocokan.dibuatOleh: pihak yang menautkan pasangan, Pemilik lewat UC-05 atau
-- Penemu lewat UC-07. Pasangan lama diisi dari laporan yang dibuat belakangan, karena pasangan
-- selalu disimpan bersama laporan yang baru dibuat.
alter table public.kecocokan_laporan add column if not exists dibuat_oleh text
  check (dibuat_oleh in ('Pemilik', 'Penemu'));
update public.kecocokan_laporan kl
  set dibuat_oleh = case when lk.created_at >= lt.created_at then 'Pemilik' else 'Penemu' end
  from public.laporan_kehilangan lk, public.laporan_temuan lt
  where kl.dibuat_oleh is null and lk.id = kl.id_laporan_kehilangan and lt.id = kl.id_laporan_temuan;
alter table public.kecocokan_laporan alter column dibuat_oleh set not null;

-- p_barang_tipe di akhir dengan default '' supaya aplikasi lama tetap bisa menyimpan selama deploy.
-- Versi tanpa tipe di-drop agar panggilan tidak ambigu.
drop function if exists public.simpan_kehilangan_cocok_uc05(uuid, text, text, text, text, text[], date, text);
drop function if exists public.simpan_temuan_cocok_uc07(uuid, text, text, text, text, text, date, text, text[], text[]);

create or replace function public.simpan_kehilangan_cocok_uc05(
  p_id_temuan uuid, p_barang_nama text, p_barang_kategori text, p_deskripsi text,
  p_barang_merek text, p_lokasi text[], p_tanggal date, p_foto_path text,
  p_barang_tipe text default ''
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_nomor text;
begin
  if v_user is null then raise exception 'Silakan masuk terlebih dahulu'; end if;
  perform 1 from public.laporan_temuan
    where id = p_id_temuan and id_pembuat is distinct from v_user for share;
  if not found or not exists (
    select 1 from public.cari_laporan_serupa('uc05', p_barang_nama, p_barang_kategori, p_lokasi)
    where id = p_id_temuan
  ) then raise exception 'Laporan temuan yang dipilih sudah tidak tersedia untuk dicocokkan'; end if;

  -- foto_acak_milik_saya ada di penyesuaian_spesifikasi_uc.sql bagian J.
  if p_foto_path is not null and not public.foto_acak_milik_saya('foto-kehilangan', p_foto_path) then
    raise exception 'Foto barang tidak ditemukan';
  end if;

  insert into public.laporan_kehilangan (
    id_pembuat, barang_nama, barang_kategori, deskripsi, barang_merek, barang_tipe,
    lokasi_dilewati, tanggal_kehilangan, foto_barang
  ) values (
    v_user, trim(p_barang_nama), p_barang_kategori, trim(p_deskripsi),
    trim(coalesce(p_barang_merek, '')), trim(coalesce(p_barang_tipe, '')),
    p_lokasi, p_tanggal, p_foto_path
  ) returning id, nomor_laporan into v_id, v_nomor;
  insert into public.kecocokan_laporan (id_laporan_kehilangan, id_laporan_temuan, dibuat_oleh)
    values (v_id, p_id_temuan, 'Pemilik');
  return v_nomor;
end;
$$;

create or replace function public.simpan_temuan_cocok_uc07(
  p_id_kehilangan uuid, p_barang_nama text, p_barang_kategori text, p_deskripsi text,
  p_barang_merek text, p_lokasi text, p_tanggal_penemuan date,
  p_foto_path text, p_pertanyaan text[], p_jawaban text[],
  p_barang_tipe text default ''
)
returns table(id uuid, nomor_laporan text, pos_nama text, batas_penyerahan timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_pemilik uuid;
  v_laporan record;
begin
  if v_user is null then raise exception 'Silakan masuk terlebih dahulu'; end if;
  select k.id_pembuat into v_pemilik from public.laporan_kehilangan k
    where k.id = p_id_kehilangan and k.id_pembuat <> v_user for share;
  if not found or not exists (
    select 1 from public.cari_laporan_serupa('uc07', p_barang_nama, p_barang_kategori, array[p_lokasi]) hasil
    where hasil.id = p_id_kehilangan
  ) then raise exception 'Laporan kehilangan yang dipilih sudah tidak tersedia untuk dicocokkan'; end if;

  select * into strict v_laporan from public.buat_laporan_temuan_uc07(
    p_barang_nama, p_barang_kategori, p_deskripsi, p_barang_merek, p_lokasi,
    p_tanggal_penemuan, p_foto_path, p_pertanyaan, p_jawaban, p_barang_tipe
  );
  insert into public.kecocokan_laporan (id_laporan_kehilangan, id_laporan_temuan, dibuat_oleh)
    values (p_id_kehilangan, v_laporan.id, 'Penemu');
  perform public.buat_notifikasi(v_pemilik, 'Kecocokan Baru',
    'Ada laporan temuan yang serupa dengan laporan kehilanganmu. Barang masih menunggu penyerahan ke pos.',
    p_id_kehilangan, v_laporan.id, null);
  return query select v_laporan.id, v_laporan.nomor_laporan, v_laporan.pos_nama, v_laporan.batas_penyerahan;
end;
$$;

revoke all on function public.simpan_kehilangan_cocok_uc05(uuid,text,text,text,text,text[],date,text,text) from public, anon;
revoke all on function public.simpan_temuan_cocok_uc07(uuid,text,text,text,text,text,date,text,text[],text[],text) from public, anon;
grant execute on function public.simpan_kehilangan_cocok_uc05(uuid,text,text,text,text,text[],date,text,text) to authenticated;
grant execute on function public.simpan_temuan_cocok_uc07(uuid,text,text,text,text,text,date,text,text[],text[],text) to authenticated;

-- Pemilik setiap laporan hanya membaca pasangan yang tercatat pada laporannya sendiri.
create or replace function public.ambil_laporan_terkait_uc08(p_jenis text, p_id uuid)
returns table (
  id_barang_temuan uuid,
  nomor_laporan text,
  barang_kategori text,
  tanggal date,
  status_laporan text,
  dibuat_pada timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.nomor_laporan, t.barang_kategori, t.tanggal_penemuan,
         t.status_laporan::text, c.dibuat_pada
  from public.kecocokan_laporan c
  join public.laporan_kehilangan k on k.id = c.id_laporan_kehilangan
  join public.laporan_temuan t on t.id = c.id_laporan_temuan
  where p_jenis = 'Kehilangan' and k.id = p_id and k.id_pembuat = (select auth.uid())
  union all
  select null::uuid, k.nomor_laporan, k.barang_kategori, k.tanggal_kehilangan,
         k.status_laporan::text, c.dibuat_pada
  from public.kecocokan_laporan c
  join public.laporan_temuan t on t.id = c.id_laporan_temuan
  join public.laporan_kehilangan k on k.id = c.id_laporan_kehilangan
  where p_jenis = 'Temuan' and t.id = p_id and t.id_pembuat = (select auth.uid())
  order by dibuat_pada desc, nomor_laporan;
$$;

revoke all on function public.ambil_laporan_terkait_uc08(text, uuid) from public, anon;
grant execute on function public.ambil_laporan_terkait_uc08(text, uuid) to authenticated;
commit;
