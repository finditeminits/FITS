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

create or replace function public.simpan_laporan_kehilangan_uc05(
  p_id_laporan uuid, p_id_temuan uuid, p_barang_nama text, p_barang_kategori text, p_deskripsi text,
  p_barang_merek text, p_lokasi text[], p_tanggal date, p_foto_path text,
  p_barang_tipe text default ''
)
returns table(id uuid, nomor_laporan text, id_temuan uuid, barang_nama text, barang_kategori text,
              lokasi_dilewati text[], tanggal_kehilangan date)
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := coalesce(p_id_laporan, gen_random_uuid());
begin
  if v_user is null then raise exception 'Silakan masuk terlebih dahulu'; end if;
  if p_id_laporan is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_id::text, 0));
    return query select l.id, l.nomor_laporan, k.id_laporan_temuan, l.barang_nama, l.barang_kategori,
      l.lokasi_dilewati, l.tanggal_kehilangan
      from public.laporan_kehilangan l
      left join public.kecocokan_laporan k on k.id_laporan_kehilangan = l.id and k.dibuat_oleh = 'Pemilik'
      where l.id = v_id and l.id_pembuat = v_user
      order by k.dibuat_pada limit 1;
    if found then return; end if;
  end if;
  if p_id_temuan is not null then
    perform 1 from public.laporan_temuan t
      where t.id = p_id_temuan and t.id_pembuat is distinct from v_user for share;
    if not found or not exists (
      select 1 from public.cari_laporan_serupa('uc05', p_barang_nama, p_barang_kategori, p_lokasi) s
      where s.id = p_id_temuan
    ) then raise exception 'Laporan temuan yang dipilih sudah tidak tersedia untuk dicocokkan'; end if;
  end if;

  -- foto_acak_milik_saya ada di penyesuaian_spesifikasi_uc.sql bagian J.
  if p_foto_path is not null and not public.foto_acak_milik_saya('foto-kehilangan', p_foto_path) then
    raise exception 'Foto barang tidak ditemukan';
  end if;

  insert into public.laporan_kehilangan (
    id, id_pembuat, barang_nama, barang_kategori, deskripsi, barang_merek, barang_tipe,
    lokasi_dilewati, tanggal_kehilangan, foto_barang, keputusan_barang_serupa
  ) values (
    v_id, v_user, trim(p_barang_nama), p_barang_kategori, trim(p_deskripsi),
    trim(coalesce(p_barang_merek, '')), trim(coalesce(p_barang_tipe, '')),
    p_lokasi, p_tanggal, p_foto_path,
    case when p_id_temuan is null then 'Lanjutkan Pelaporan' else 'Ini Barang yang Sama' end
  );
  if p_id_temuan is not null then
    insert into public.kecocokan_laporan (id_laporan_kehilangan, id_laporan_temuan, dibuat_oleh)
      values (v_id, p_id_temuan, 'Pemilik');
  end if;
  return query select l.id, l.nomor_laporan, p_id_temuan, l.barang_nama, l.barang_kategori,
    l.lokasi_dilewati, l.tanggal_kehilangan from public.laporan_kehilangan l where l.id = v_id;
end;
$$;

-- Pertahankan kontrak klien lama yang hanya mengirim kecocokan dan menerima nomor laporan.
create or replace function public.simpan_kehilangan_cocok_uc05(
  p_id_temuan uuid, p_barang_nama text, p_barang_kategori text, p_deskripsi text,
  p_barang_merek text, p_lokasi text[], p_tanggal date, p_foto_path text,
  p_barang_tipe text default ''
)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if p_id_temuan is null then raise exception 'Pilih laporan temuan'; end if;
  return (select l.nomor_laporan from public.simpan_laporan_kehilangan_uc05(
    null, p_id_temuan, p_barang_nama, p_barang_kategori, p_deskripsi,
    p_barang_merek, p_lokasi, p_tanggal, p_foto_path, p_barang_tipe
  ) l);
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
begin
  if p_id_kehilangan is null then raise exception 'Pilih laporan kehilangan'; end if;
  return query select t.id, t.nomor_laporan, t.pos_nama, t.batas_penyerahan from public.buat_laporan_temuan_uc07(
    p_barang_nama, p_barang_kategori, p_deskripsi, p_barang_merek, p_lokasi,
    p_tanggal_penemuan, p_foto_path, p_pertanyaan, p_jawaban, p_barang_tipe, null, p_id_kehilangan
  ) t;
end;
$$;

revoke all on function public.simpan_laporan_kehilangan_uc05(uuid,uuid,text,text,text,text,text[],date,text,text) from public, anon;
grant execute on function public.simpan_laporan_kehilangan_uc05(uuid,uuid,text,text,text,text,text[],date,text,text) to authenticated;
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
