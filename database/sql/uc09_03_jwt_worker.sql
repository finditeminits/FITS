begin;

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
