-- Perbaikan UC-01. Pertahankan aturan Project FITS: mahasiswa memakai email
-- NRP@student.its.ac.id, petugas dibuat pengelola dengan @its.ac.id tanpa NRP.
-- Sudah termasuk pengecekan NRP yang masih terdaftar walaupun akun belum diverifikasi.
-- Aman dijalankan ulang lewat Supabase SQL Editor.
begin;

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
  -- Akun petugas dibuat pengelola dengan email ITS dan tanpa NRP.
  if v_nrp = '' and v_email ~ '^[^@[:space:]]+@its[.]ac[.]id$' then
    return new;
  end if;
  if v_nama = '' then
    raise exception 'Nama wajib diisi.';
  end if;
  if v_nrp !~ '^[0-9]{10}$' then
    raise exception 'NRP harus 10 digit angka.';
  end if;
  if v_email <> (v_nrp || '@student.its.ac.id') then
    raise exception 'Gunakan email mahasiswa yang sesuai NRP.';
  end if;
  insert into public.profil (id, nama, nrp) values (new.id, v_nama, v_nrp);
  return new;
end;
$$;

create or replace function public.nrp_terpakai_uc01(p_nrp text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profil p where p.nrp = trim(p_nrp));
$$;

revoke all on function public.nrp_terpakai_uc01(text) from public;
grant execute on function public.nrp_terpakai_uc01(text) to anon, authenticated;

commit;
