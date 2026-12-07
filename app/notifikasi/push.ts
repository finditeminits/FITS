import { supabase } from '../supabase';

export function mendukungPush() {
  return window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function siapkanPush() {
  if (!mendukungPush()) return null;
  if (!supabase) throw new Error('Koneksi FITS belum tersedia.');
  const { data: kunci, error } = await supabase.rpc('kunci_push_uc09');
  if (error || typeof kunci !== 'string' || !kunci) throw new Error('Konfigurasi Web Push belum tersedia.');
  await navigator.serviceWorker.register('/fitspush.js');
  const pendaftaran = await navigator.serviceWorker.ready;
  return { pendaftaran, kunci };
}

export async function aktifkanPush(pendaftaran: ServiceWorkerRegistration, kunci: string) {
  if (!supabase) throw new Error('Supabase belum tersedia.');
  const yangAda = await pendaftaran.pushManager.getSubscription();
  const perangkat = yangAda ?? await pendaftaran.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunci });
  const { keys } = perangkat.toJSON();
  const { data, error } = await supabase.rpc('atur_perangkat_push_uc09', {
    p_endpoint: perangkat.endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth,
  });
  if (error || data !== true) {
    if (!yangAda) await perangkat.unsubscribe().catch(() => false);
    throw new Error('Perangkat belum berhasil didaftarkan.');
  }
}

// Komputer bersama (PC lab): langganan push dimiliki browser, bukan akun. Tombol hanya menyatakan aktif kalau
// langganan ini terdaftar atas akun yang sedang masuk. null berarti status belum bisa dipastikan.
export async function perangkatMilikSaya(endpoint: string): Promise<boolean | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('perangkat_milik_saya_uc09', { p_endpoint: endpoint });
  return error ? null : data === true;
}

export async function lepasJikaBukanMilikSaya(langganan?: Pick<PushSubscription, 'endpoint' | 'unsubscribe'> | null) {
  if (langganan && await perangkatMilikSaya(langganan.endpoint) === false) await langganan.unsubscribe();
}

// Dipanggil setelah masuk: push akun lain yang masih terdaftar di browser ini tidak lagi muncul di sini.
export async function lepasLanggananAkunLain() {
  if (!mendukungPush()) return;
  const pendaftaran = await navigator.serviceWorker.getRegistration('/fitspush.js');
  await lepasJikaBukanMilikSaya(await pendaftaran?.pushManager.getSubscription());
}

export async function nonaktifkanPush() {
  if (!supabase || !mendukungPush()) return;
  const pendaftaran = await navigator.serviceWorker.getRegistration('/fitspush.js');
  const perangkat = await pendaftaran?.pushManager.getSubscription();
  if (!perangkat) return;
  const [hapusRegistrasi, lepasLangganan] = await Promise.allSettled([
    supabase.rpc('atur_perangkat_push_uc09', { p_endpoint: perangkat.endpoint, p_p256dh: null, p_auth: null }),
    perangkat.unsubscribe(),
  ]);
  const dihapus = hapusRegistrasi.status === 'fulfilled' && !hapusRegistrasi.value.error && hapusRegistrasi.value.data === true;
  const dilepas = lepasLangganan.status === 'fulfilled' && lepasLangganan.value;
  if (!dihapus && !dilepas) throw new Error('Notifikasi perangkat belum berhasil dinonaktifkan.');
}
