import { describe, expect, it } from 'vitest';
import type { InfoPublik, StatusLaporan } from '../../lib/fits/tipe';
import { pilihTemuanTerbaru } from './pilih-temuan';

const barang = (id: string, tanggalPenemuan: string, statusLaporan: StatusLaporan): InfoPublik => ({
  id, namaBarang: 'Barang ' + id, kategori: 'Lainnya', lokasi: 'DSI', tanggalPenemuan, statusLaporan,
  fotoBarang: '/uc08/no-photo.svg', deskripsi: '',
});

describe('Beranda: Barang Temuan Terbaru', () => {
  it('mengambil 3 barang terbaru dan melewatkan yang Selesai', () => {
    const hasil = pilihTemuanTerbaru([
      barang('a', '2026-11-01', 'Tersedia'),
      barang('b', '2026-12-02', 'Selesai'),
      barang('c', '2026-12-01', 'Menunggu Verifikasi'),
      barang('d', '2026-11-20', 'Tersedia'),
      barang('e', '2026-11-25', 'Diklaim'),
    ]);
    expect(hasil.map((x) => x.id)).toEqual(['c', 'e', 'd']);
  });

  it('daftar kosong tetap kosong', () => {
    expect(pilihTemuanTerbaru([])).toEqual([]);
  });
});
