-- UC-01 Daftar ke Akun FITS (Faishal)
-- Akun dibuat lewat Supabase Auth (supabase.auth.signUp) dari halaman /uc01.
-- File ini menyiapkan data profil (nama, NRP, peran) yang ikut dikirim saat mendaftar.
-- Independen: tabel profil hanya dibuat dan diatur kalau belum ada.
-- Aman dijalankan ulang. Jalankan sekali lewat Supabase SQL Editor.
begin;

-- Profil akun FITS, satu baris per akun Supabase Auth.
do $$
begin
  if to_regclass('public.profil') is null then
    create table public.profil (
      id uuid primary key references auth.users(id) on delete cascade,
      nama text not null check (length(trim(nama)) > 0),
      nrp text unique check (nrp ~ '^[0-9]{10}$'),
      peran text not null default 'pengguna' check (peran in ('pengguna', 'petugas')),
      created_at timestamptz not null default now()
    );
    alter table public.profil enable row level security;
    revoke all on public.profil from anon, authenticated;
    grant select on public.profil to authenticated;
    create policy "Profil: lihat milik sendiri" on public.profil
      for select to authenticated using ((select auth.uid()) = id);
  end if;
end $$;

-- Saat akun baru dibuat dari form UC-01, profil ikut dibuat dari data pendaftaran.
-- Validasi di sisi database, berlaku untuk setiap akun baru:
-- - Email hanya @student.its.ac.id (mahasiswa) atau @its.ac.id (Petugas yang dibuat pengelola).
-- - Pendaftaran UC-01 khusus mahasiswa: email wajib NRP@student.its.ac.id dan NRP-nya sama
--   dengan NRP yang diisi (email mahasiswa ITS dibuat dari NRP).
-- Kalau gagal, pembuatan akun dibatalkan.
create or replace function public.buat_profil_uc01()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text := trim(coalesce(new.raw_user_meta_data ->> 'nama', ''));
  v_nrp text := trim(coalesce(new.raw_user_meta_data ->> 'nrp', ''));
  v_email text := lower(trim(coalesce(new.email, '')));
begin
  if v_email !~ '^[^@[:space:]]+@(student\.its\.ac\.id|its\.ac\.id)$' then
    raise exception 'Gunakan alamat email ITS (NRP@student.its.ac.id).';
  end if;
  -- Akun Petugas dibuat langsung oleh pengelola dengan email @its.ac.id, tanpa NRP dan tanpa profil UC-01.
  if split_part(v_email, '@', 2) = 'its.ac.id' then
    if v_nrp <> '' then
      raise exception 'Pendaftaran akun FITS khusus mahasiswa. Gunakan email NRP@student.its.ac.id.';
    end if;
    return new;
  end if;
  -- Mahasiswa (@student.its.ac.id): nama, NRP 10 digit, dan email harus NRP@student.its.ac.id.
  if v_nama = '' then
    raise exception 'Nama wajib diisi.';
  end if;
  if v_nrp !~ '^[0-9]{10}$' then
    raise exception 'NRP harus 10 digit angka.';
  end if;
  if split_part(v_email, '@', 1) <> v_nrp then
    raise exception 'Email mahasiswa harus NRP@student.its.ac.id sesuai NRP.';
  end if;
  -- NRP yang tertahan akun lain yang tidak pernah diverifikasi lebih dari 24 jam dilepas.
  delete from public.profil p
    using auth.users u
    where p.nrp = v_nrp and u.id = p.id and u.id <> new.id
      and u.email_confirmed_at is null and u.created_at < now() - interval '24 hours';
  insert into public.profil (id, nama, nrp) values (new.id, v_nama, v_nrp);
  return new;
end;
$$;

drop trigger if exists buat_profil_uc01 on auth.users;
create trigger buat_profil_uc01
  after insert on auth.users
  for each row execute function public.buat_profil_uc01();

-- Dipanggil halaman /uc01 sebelum signUp: apakah NRP sudah dipakai akun lain?
-- Akun yang tidak diverifikasi lebih dari 24 jam tidak lagi menahan NRP-nya.
create or replace function public.nrp_terpakai_uc01(p_nrp text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profil p
    join auth.users u on u.id = p.id
    where p.nrp = trim(p_nrp)
      and (u.email_confirmed_at is not null or u.created_at >= now() - interval '24 hours')
  );
$$;

revoke all on function public.buat_profil_uc01() from public, anon, authenticated;
revoke all on function public.nrp_terpakai_uc01(text) from public;
grant execute on function public.nrp_terpakai_uc01(text) to anon, authenticated;

commit;
