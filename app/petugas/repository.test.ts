import { describe, expect, it } from 'vitest';
import { jenisPratinjau, NAV_PETUGAS, ringkasJumlah } from './repository';

describe('UC-16 jenis pratinjau dokumentasi serah terima', () => {
  it('gambar yang diizinkan -> gambar', () => {
    for (const t of ['image/jpeg', 'image/png', 'image/webp']) expect(jenisPratinjau(t)).toBe('gambar');
  });
  it('pdf -> pdf', () => {
    expect(jenisPratinjau('application/pdf')).toBe('pdf');
  });
  it('tipe lain atau kosong -> null', () => {
    expect(jenisPratinjau('image/gif')).toBeNull();
    expect(jenisPratinjau('text/plain')).toBeNull();
    expect(jenisPratinjau('')).toBeNull();
  });
});

describe('Navigasi Halaman Petugas (UC-02 alternate 6)', () => {
  it('tidak ada menu yang membawa Petugas ke Beranda mahasiswa', () => {
    expect(NAV_PETUGAS.map((m) => m.href)).not.toContain('/');
    expect(NAV_PETUGAS.find((m) => m.label === 'Beranda')?.href).toBe('/petugas');
  });
});

describe('Jumlah di Halaman Petugas', () => {
  it('menampilkan Memuat... selama data belum ada, bukan 0', () => {
    expect(ringkasJumlah(null, 'laporan')).toBe('Memuat...');
    expect(ringkasJumlah([], 'laporan')).toBe('0 laporan');
    expect(ringkasJumlah([1, 2], 'pekerjaan')).toBe('2 pekerjaan');
  });
});
