import { supabase } from '../supabase';

export function mendukungPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function siapkanPush() {
  if (!supabase || !mendukungPush()) return null;
  const { data: kunci, error } = await supabase.rpc('kunci_push_uc09');
  if (error || typeof kunci !== 'string') return null;
  const pendaftaran = await navigator.serviceWorker.register('/fitspush.js');
  await navigator.serviceWorker.ready;
  return { pendaftaran, kunci };
}

export async function aktifkanPush(pendaftaran: ServiceWorkerRegistration, kunci: string) {
  if (!supabase) throw new Error('Supabase belum tersedia.');
  let perangkat = await pendaftaran.pushManager.getSubscription();
  perangkat ??= await pendaftaran.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunci });
  const { keys } = perangkat.toJSON();
  const { data, error } = await supabase.rpc('atur_perangkat_push_uc09', {
    p_endpoint: perangkat.endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth,
  });
  if (error || data !== true) {
    await perangkat.unsubscribe();
    throw new Error('Perangkat belum berhasil didaftarkan.');
  }
}

export async function nonaktifkanPush() {
  if (!supabase || !mendukungPush()) return;
  const pendaftaran = await navigator.serviceWorker.getRegistration('/fitspush.js');
  const perangkat = await pendaftaran?.pushManager.getSubscription();
  if (!perangkat) return;
  const { data, error } = await supabase.rpc('atur_perangkat_push_uc09', {
    p_endpoint: perangkat.endpoint, p_p256dh: null, p_auth: null,
  });
  const dibatalkan = await perangkat.unsubscribe().catch(() => false);
  if ((error || data !== true) && !dibatalkan) throw new Error('Notifikasi perangkat belum berhasil dinonaktifkan.');
}
