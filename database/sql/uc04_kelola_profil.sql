-- UC-04 Mengelola Profil (Logica)
-- Halaman Profil menampilkan data akun. Hanya Nama yang dapat diubah; Email dan NRP hanya dibaca (FR-10).
-- Memakai tabel profil dari uc01_daftar_akun.sql. Aman dijalankan ulang.
begin;

-- Data Halaman Profil dan Halaman Akun & Keamanan untuk akun yang masuk.
-- Akun tanpa baris profil (misalnya akun yang dibuat langsung oleh pengelola) tetap mendapat email.
create or replace function public.ambil_profil_uc04()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'email', u.email::text,
    'nama', coalesce(p.nama, u.raw_user_meta_data ->> 'nama', ''),
    'nrp', p.nrp,
    'peran', coalesce(p.peran, 'pengguna'))
  from auth.users u
  left join public.profil p on p.id = u.id
  where u.id = (select auth.uid());
$$;

-- tekanTombolSimpan(nama) -> validasiNama() -> simpanNama()
-- Alternate 1: Nama kosong ditolak. NRP, email, dan peran tidak bisa diubah lewat fungsi ini.
create or replace function public.ubah_nama_uc04(p_nama text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_nama text := regexp_replace(coalesce(p_nama, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if v_user is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;
  if v_nama = '' then
    raise exception 'Nama wajib diisi';
  end if;
  if length(v_nama) > 100 then
    raise exception 'Nama maksimal 100 karakter';
  end if;
  insert into public.profil (id, nama) values (v_user, v_nama)
    on conflict (id) do update set nama = excluded.nama;
  return v_nama;
end;
$$;

revoke all on function public.ambil_profil_uc04() from public, anon;
grant execute on function public.ambil_profil_uc04() to authenticated;
revoke all on function public.ubah_nama_uc04(text) from public, anon;
grant execute on function public.ubah_nama_uc04(text) to authenticated;

commit;
