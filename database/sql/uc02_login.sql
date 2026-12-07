-- UC-02 Login ke Akun FITS (Faishal)
-- Masuk memakai email ITS atau NRP, dan penahanan sementara setelah tiga kali gagal (FR-04).
-- Kata sandi tetap diperiksa Supabase Auth (signInWithPassword); file ini hanya menyiapkan
-- pencarian email dari NRP dan pencatatan upaya masuk yang gagal.
-- Butuh tabel profil dari uc01_daftar_akun.sql. Aman dijalankan ulang.
begin;

-- Upaya masuk yang gagal per akun (kunci: email akun, huruf kecil).
-- Tiga kali gagal dalam 5 menit menahan upaya masuk akun itu selama 5 menit.
create table if not exists public.upaya_masuk (
  identitas text primary key,
  jumlah_gagal integer not null default 0,
  gagal_pertama timestamptz not null default now(),
  ditahan_sampai timestamptz
);
alter table public.upaya_masuk enable row level security;
revoke all on public.upaya_masuk from anon, authenticated;

-- Alur dasar UC-02: Pengguna boleh mengisi NRP. Email akun dicari dari profil.
-- Akun yang belum terverifikasi ikut ditemukan agar Auth dapat menawarkan kirim ulang.
create or replace function public.email_dari_nrp_uc02(p_nrp text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email::text)
  from public.profil p
  join auth.users u on u.id = p.id
  where p.nrp = trim(p_nrp)
  order by (u.email_confirmed_at is not null) desc, u.created_at desc
  limit 1;
$$;

-- Alternate 5: kalau akun sedang ditahan, kembalikan waktu berakhirnya penahanan. Null kalau tidak ditahan.
create or replace function public.cek_tahan_masuk_uc02(p_identitas text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select u.ditahan_sampai from public.upaya_masuk u
  where u.identitas = lower(trim(p_identitas)) and u.ditahan_sampai > now();
$$;

-- Catat satu upaya masuk yang gagal untuk email akun terdaftar. Mengembalikan waktu berakhirnya penahanan
-- kalau upaya ini adalah kegagalan ketiga dalam 5 menit, selain itu null.
create or replace function public.catat_gagal_masuk_uc02(p_identitas text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kunci text := lower(trim(coalesce(p_identitas, '')));
  v_baris public.upaya_masuk%rowtype;
begin
  if v_kunci = '' or not exists (select 1 from auth.users u where lower(u.email::text) = v_kunci) then
    return null;
  end if;
  insert into public.upaya_masuk as u (identitas, jumlah_gagal, gagal_pertama)
    values (v_kunci, 1, now())
  on conflict (identitas) do update set
    -- Hitungan dimulai lagi kalau kegagalan pertama sudah lewat 5 menit atau penahanan sudah selesai.
    jumlah_gagal = case
      when u.gagal_pertama < now() - interval '5 minutes' or u.ditahan_sampai <= now() then 1
      else u.jumlah_gagal + 1 end,
    gagal_pertama = case
      when u.gagal_pertama < now() - interval '5 minutes' or u.ditahan_sampai <= now() then now()
      else u.gagal_pertama end,
    ditahan_sampai = case
      when u.ditahan_sampai <= now() then null
      else u.ditahan_sampai end
  returning * into v_baris;

  if v_baris.jumlah_gagal >= 3 and v_baris.ditahan_sampai is null then
    update public.upaya_masuk set ditahan_sampai = now() + interval '5 minutes'
      where identitas = v_kunci
      returning * into v_baris;
  end if;
  return v_baris.ditahan_sampai;
end;
$$;

-- Setelah berhasil masuk, catatan kegagalan akun itu dihapus. Hanya untuk akun sendiri.
create or replace function public.hapus_gagal_masuk_uc02()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.upaya_masuk
  where identitas = (select lower(email::text) from auth.users where id = (select auth.uid()));
$$;

revoke all on function public.email_dari_nrp_uc02(text) from public;
grant execute on function public.email_dari_nrp_uc02(text) to anon, authenticated;
revoke all on function public.cek_tahan_masuk_uc02(text) from public;
grant execute on function public.cek_tahan_masuk_uc02(text) to anon, authenticated;
revoke all on function public.catat_gagal_masuk_uc02(text) from public;
grant execute on function public.catat_gagal_masuk_uc02(text) to anon, authenticated;
revoke all on function public.hapus_gagal_masuk_uc02() from public, anon;
grant execute on function public.hapus_gagal_masuk_uc02() to authenticated;

commit;
