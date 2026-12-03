import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import webPush from 'npm:web-push@3.6.7';

const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const hostPush = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

async function kirim(pekerjaan, kunci) {
  const endpoint = new URL(pekerjaan.endpoint);
  if (endpoint.protocol !== 'https:' || !hostPush.test(endpoint.host) || endpoint.username || endpoint.password) return 'Gagal';

  const permintaan = webPush.generateRequestDetails({
    endpoint: endpoint.href,
    keys: { p256dh: pekerjaan.p256dh, auth: pekerjaan.auth },
  }, JSON.stringify({ id: pekerjaan.id_notifikasi }), {
    TTL: 3600,
    vapidDetails: kunci,
  });

  const respons = await fetch(permintaan.endpoint, {
    method: permintaan.method,
    headers: permintaan.headers,
    body: permintaan.body,
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  await respons.body?.cancel();
  if (respons.ok) return 'Terkirim';
  if (respons.status === 404 || respons.status === 410) return 'Langganan habis';
  if ((respons.status === 429 || respons.status >= 500) && pekerjaan.percobaan < 3) return null;
  return 'Gagal';
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const token = request.headers.get('X-FITS-Worker');
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return new Response(null, { status: 401 });

  const { data: kunci, error: galatKunci } = await admin.rpc('konfigurasi_worker_push_uc09', { p_token: token });
  if (galatKunci) return new Response(null, { status: 503 });
  if (!kunci) return new Response(null, { status: 401 });

  const { data: antrean, error } = await admin.rpc('ambil_antrean_push_uc09');
  if (error) return new Response(null, { status: 503 });
  const hasil = await Promise.all(antrean.map(async (pekerjaan) => {
    const status = await kirim(pekerjaan, kunci).catch(() => pekerjaan.percobaan < 3 ? null : 'Gagal');
    if (status === null) return true;
    const { error } = await admin.rpc('selesaikan_push_uc09', {
      p_notifikasi: pekerjaan.id_notifikasi,
      p_perangkat: pekerjaan.id_perangkat,
      p_percobaan: pekerjaan.percobaan,
      p_hasil: status,
    });
    return !error;
  }));
  return new Response(null, { status: hasil.every(Boolean) ? 204 : 503 });
});
