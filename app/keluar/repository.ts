// UC-17 Logout: mengeluarkan Pengguna atau Petugas dari akun FITS.
import { kunciLoginBeranda, supabase } from '../supabase';
import { nonaktifkanPush } from '../notifikasi/push';

// Halaman asal popup: Halaman Profil (Pengguna) atau Halaman Petugas. Selain itu kembali ke Beranda.
export function halamanAsal(kembali: string | null): string {
  return kembali === '/profil' || kembali === '/petugas' || kembali === '/petugas?tab=serah-terima' ? kembali : '/';
}

// Teks Popup Keluar dari Akun. Petugas tidak melapor atau mengklaim barang.
export function teksKeluar(asal: string): string {
  return asal.split('?')[0] === '/petugas'
    ? 'Kamu perlu masuk lagi untuk mengelola penerimaan dan serah terima barang.'
    : 'Kamu perlu masuk lagi untuk melaporkan atau mengklaim barang.';
}

// tekanTombolKeluar() -> akhiriSesi() -> tampilkanHalamanLogin()
export async function keluar(): Promise<string | null> {
  if (supabase) {
    await nonaktifkanPush().catch(() => undefined);
    const sudahKeluar = await supabase.auth.signOut({ scope: 'local' })
      .then(({ error }) => !error)
      .catch(() => false);
    if (!sudahKeluar) {
      // SDK bisa sudah menghapus sesi lokal sebelum permintaan pencabutan sesi ke server gagal.
      const sesiAktif = await supabase.auth.getSession()
        .then(({ data, error }) => !!error || !!data.session)
        .catch(() => true);
      if (sesiAktif) return 'Belum berhasil keluar. Periksa koneksi dan coba lagi.';
    }
  }
  try { sessionStorage.removeItem(kunciLoginBeranda); } catch { /* Penanda sapaan tidak diperlukan untuk logout. */ }
  return null;
}
