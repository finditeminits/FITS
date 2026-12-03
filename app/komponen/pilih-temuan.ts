// Beranda: aturan memilih Barang Temuan Terbaru.
import type { InfoPublik } from '../../lib/fits/tipe';

// Barang yang sudah Selesai diserahkan tidak ditampilkan; yang ditemukan paling baru di atas.
export function pilihTemuanTerbaru(daftar: InfoPublik[], jumlah = 3): InfoPublik[] {
  return daftar
    .filter((item) => item.statusLaporan !== 'Selesai')
    .sort((a, b) => b.tanggalPenemuan.localeCompare(a.tanggalPenemuan))
    .slice(0, jumlah);
}
