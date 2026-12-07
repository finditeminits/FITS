import { describe, expect, it } from 'vitest';
import { tanpaParameter } from './pesan-sekali';

describe('Pesan sekali tampil dari alamat halaman (F-9, C-5)', () => {
  it('menghapus parameter pesan dan mempertahankan parameter lain', () => {
    expect(tanpaParameter('/laporan/1', 'jenis=Kehilangan&diperpanjang=31+Desember+2026', ['diperpanjang', 'perpanjang']))
      .toBe('/laporan/1?jenis=Kehilangan');
  });
  it('alamat tanpa parameter tersisa tidak diberi tanda tanya', () => {
    expect(tanpaParameter('/petugas', 'penerimaan=ditolak&nomor=LT-1', ['diterima', 'penerimaan', 'nomor'])).toBe('/petugas');
  });
});
