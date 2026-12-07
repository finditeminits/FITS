-- UC-09 Menerima Notifikasi: notifikasi perangkat (web push).
-- Butuh: uc09_notifikasi.sql, ekstensi pg_cron, dan empat secret Vault (fits_uc09_url,
-- fits_uc09_anon_jwt, fits_uc09_worker, fits_uc09_vapid). Lihat database/sql/README.md.
-- Aman dijalankan ulang.
begin;

create schema if not exists fits_push;
revoke all on schema fits_push from public, anon, authenticated;

create table if not exists fits_push.perangkat (
  id uuid primary key default gen_random_uuid(),
  id_akun uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null
);
create index if not exists perangkat_akun_idx on fits_push.perangkat (id_akun);

create table if not exists fits_push.antrean (
  id_notifikasi uuid references public.notifikasi(id) on delete cascade,
  id_perangkat uuid references fits_push.perangkat(id) on delete cascade,
  jadwal timestamptz not null default now(),
  percobaan integer not null default 0,
  hasil text check (hasil in ('Terkirim', 'Gagal')),
  primary key (id_notifikasi, id_perangkat)
);
create index if not exists antrean_jadwal_idx on fits_push.antrean (jadwal) where hasil is null;
alter table fits_push.antrean add column if not exists gagal_terakhir timestamptz;

create or replace function public.kunci_push_uc09()
returns text language sql stable security definer set search_path = ''
as $$
  select decrypted_secret::jsonb ->> 'publicKey'
  from vault.decrypted_secrets where name = 'fits_uc09_vapid';
$$;

create or replace function public.atur_perangkat_push_uc09(p_endpoint text, p_p256dh text, p_auth text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  akun uuid := auth.uid();
begin
  if akun is null or p_endpoint is null or length(p_endpoint) > 2048 then return false; end if;

  if p_p256dh is null and p_auth is null then
    delete from fits_push.perangkat where endpoint = p_endpoint and id_akun = akun;
    return true;
  end if;

  if p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[^[:space:]]+$'
    or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
    or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{22}$' then return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(akun::text, 9));
  if (select count(*) from fits_push.perangkat where id_akun = akun) >= 16
    and not exists (select 1 from fits_push.perangkat where endpoint = p_endpoint and id_akun = akun) then
    return false;
  end if;

  -- Browser yang sama bisa dipakai bergantian (misalnya PC lab). Akun yang mengaktifkan notifikasi
  -- menjadi pemilik perangkat, dan push akun sebelumnya yang belum terkirim ke perangkat itu dibatalkan.
  delete from fits_push.antrean a using fits_push.perangkat p
    where a.id_perangkat = p.id and p.endpoint = p_endpoint and p.id_akun <> akun and a.hasil is null;
  insert into fits_push.perangkat (id_akun, endpoint, p256dh, auth)
  values (akun, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set id_akun = excluded.id_akun, p256dh = excluded.p256dh, auth = excluded.auth;
  return true;
end;
$$;

-- Status tombol notifikasi perangkat: aktif hanya kalau langganan browser ini terdaftar atas akun yang masuk.
create or replace function public.perangkat_milik_saya_uc09(p_endpoint text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from fits_push.perangkat where endpoint = p_endpoint and id_akun = (select auth.uid()));
$$;

create or replace function fits_push.antrekan()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into fits_push.antrean (id_notifikasi, id_perangkat)
    select new.id, p.id from fits_push.perangkat p where p.id_akun = new.id_penerima;
  if found then
    update public.notifikasi set status_pengiriman = 'Belum Dikirim' where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists antrekan_push_uc09 on public.notifikasi;
create trigger antrekan_push_uc09 after insert on public.notifikasi
  for each row execute function fits_push.antrekan();

create or replace function public.konfigurasi_worker_push_uc09(p_token text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select decrypted_secret::jsonb from vault.decrypted_secrets
  where name = 'fits_uc09_vapid' and length(p_token) = 64 and exists (
    select 1 from vault.decrypted_secrets where name = 'fits_uc09_worker' and decrypted_secret = p_token
  );
$$;

create or replace function public.ambil_antrean_push_uc09()
returns table (id_notifikasi uuid, id_perangkat uuid, endpoint text, p256dh text, auth text, percobaan integer)
language sql security definer set search_path = ''
as $$
  with siap as (
    select a.id_notifikasi, a.id_perangkat from fits_push.antrean a
    where a.hasil is null and a.jadwal <= now()
    order by a.jadwal limit 20 for update skip locked
  ), diambil as (
    update fits_push.antrean a set jadwal = now() + interval '2 minutes', percobaan = a.percobaan + 1
    from siap where a.id_notifikasi = siap.id_notifikasi and a.id_perangkat = siap.id_perangkat
    returning a.id_notifikasi, a.id_perangkat, a.percobaan
  )
  select a.id_notifikasi, a.id_perangkat, p.endpoint, p.p256dh, p.auth, a.percobaan
  from diambil a join fits_push.perangkat p on p.id = a.id_perangkat;
$$;

create or replace function public.selesaikan_push_uc09(p_notifikasi uuid, p_perangkat uuid, p_percobaan integer, p_hasil text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.notifikasi where id = p_notifikasi for update;
  update fits_push.antrean
    set hasil = case
          when p_hasil = 'Terkirim' then 'Terkirim'
          when p_hasil = 'Coba lagi' and p_percobaan < 3 then null
          else 'Gagal'
        end,
        gagal_terakhir = case when p_hasil = 'Terkirim' then gagal_terakhir else now() end
    where id_notifikasi = p_notifikasi and id_perangkat = p_perangkat and percobaan = p_percobaan and hasil is null;
  if not found then return; end if;

  if p_hasil = 'Langganan habis' then
    delete from fits_push.perangkat where id = p_perangkat;
  end if;

  update public.notifikasi n set status_pengiriman = case
    when n.status_pengiriman = 'Terkirim' or exists (
      select 1 from fits_push.antrean where id_notifikasi = p_notifikasi and hasil = 'Terkirim'
    ) then 'Terkirim'
    when exists (select 1 from fits_push.antrean where id_notifikasi = p_notifikasi and hasil is null)
      then 'Belum Dikirim'
    else 'Gagal' end
    where id = p_notifikasi;
end;
$$;

revoke all on function fits_push.antrekan(), public.kunci_push_uc09(),
  public.atur_perangkat_push_uc09(text, text, text), public.perangkat_milik_saya_uc09(text), public.konfigurasi_worker_push_uc09(text),
  public.ambil_antrean_push_uc09(), public.selesaikan_push_uc09(uuid, uuid, integer, text)
  from public, anon, authenticated, service_role;
grant execute on function public.kunci_push_uc09(), public.atur_perangkat_push_uc09(text, text, text),
  public.perangkat_milik_saya_uc09(text) to authenticated;
grant execute on function public.konfigurasi_worker_push_uc09(text), public.ambil_antrean_push_uc09(),
  public.selesaikan_push_uc09(uuid, uuid, integer, text) to service_role;

create extension if not exists pg_net;

-- Edge Function kirim-push-uc09 memakai verifikasi JWT, jadi jadwal langsung mengirim header Authorization.
-- cron.schedule dengan nama yang sama memperbarui jadwal lama, jadi aman dijalankan ulang.
select cron.schedule('fits_uc09_push_perangkat', '* * * * *', $jadwal$
  update public.notifikasi n set status_pengiriman = 'Gagal'
    where n.status_pengiriman = 'Belum Dikirim' and not exists (
      select 1 from fits_push.antrean a where a.id_notifikasi = n.id and a.hasil is null
    );
  delete from fits_push.antrean where hasil is not null and jadwal < now() - interval '7 days';
  select net.http_post(
    url := alamat.decrypted_secret || '/functions/v1/kirim-push-uc09',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || jwt.decrypted_secret,
      'X-FITS-Worker', token.decrypted_secret
    ),
    timeout_milliseconds := 30000
  )
  from vault.decrypted_secrets alamat, vault.decrypted_secrets token, vault.decrypted_secrets jwt
  where alamat.name = 'fits_uc09_url' and token.name = 'fits_uc09_worker' and jwt.name = 'fits_uc09_anon_jwt'
    and exists (select 1 from fits_push.antrean where hasil is null and jadwal <= now());
$jadwal$);

commit;
