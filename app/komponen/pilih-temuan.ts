// Beranda: aturan memilih Barang Temuan Terbaru.
import type { InfoPublik } from '../../lib/fits/tipe';

// Hanya barang yang masih bisa diklaim (UC-13: Tersedia atau Menunggu Verifikasi); yang ditemukan paling baru di atas.
const BISA_DIKLAIM: InfoPublik['statusLaporan'][] = ['Tersedia', 'Menunggu Verifikasi'];

export function pilihTemuanTerbaru(daftar: InfoPublik[], jumlah = 3): InfoPublik[] {
  return daftar
    .filter((item) => BISA_DIKLAIM.includes(item.statusLaporan))
    .sort((a, b) => b.tanggalPenemuan.localeCompare(a.tanggalPenemuan))
    .slice(0, jumlah);
}
