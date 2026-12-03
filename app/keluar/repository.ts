// UC-17 Logout: mengeluarkan Pengguna atau Petugas dari akun FITS.
import { kunciLoginBeranda, supabase } from '../supabase';
import { nonaktifkanPush } from '../notifikasi/push';

// Halaman asal popup: Halaman Profil (Pengguna) atau Halaman Petugas. Selain itu kembali ke Beranda.
export function halamanAsal(kembali: string | null): string {
  return kembali && /^\/(?![/\\])/.test(kembali) && !/[\\\s]/.test(kembali) ? kembali : '/';
}

// tekanTombolKeluar() -> akhiriSesi() -> tampilkanHalamanLogin()
export async function keluar(): Promise<string | null> {
  sessionStorage.removeItem(kunciLoginBeranda);
  if (!supabase) return null;
  await nonaktifkanPush().catch(() => {});
  const { error } = await supabase.auth.signOut();
  return error ? 'Belum berhasil keluar: ' + error.message : null;
}
