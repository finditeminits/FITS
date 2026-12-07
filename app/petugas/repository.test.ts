import { describe, expect, it } from 'vitest';
import { NAV_PETUGAS } from '../komponen/navigasi-petugas';
import { jenisPratinjau, periksaDokumentasi, ringkasJumlah } from './repository';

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

describe('Validasi dokumentasi UC-16', () => {
  it('menandai berkas yang belum diunggah setelah Petugas memilih jenis dan status', () => {
    expect(periksaDokumentasi('Selesai', 'Foto Penyerahan', null)).toEqual({
      berkas: 'Dokumentasi Serah Terima wajib diunggah.',
    });
  });

  it('menerima tanda tangan digital berupa berkas PDF yang valid', () => {
    const berkas = new File(['tanda tangan uji'], 'tanda-tangan.pdf', { type: 'application/pdf' });
    expect(periksaDokumentasi('Selesai', 'Tanda Tangan Digital', berkas)).toEqual({});
  });

  it('meminta gambar untuk dokumentasi Foto Penyerahan walaupun PDF bisa untuk tanda tangan', () => {
    const pdf = new File(['uji'], 'serah-terima.pdf', { type: 'application/pdf' });
    const jpg = new File(['uji'], 'serah-terima.jpg', { type: 'image/jpeg' });
    expect(periksaDokumentasi('Selesai', 'Foto Penyerahan', pdf).berkas).toMatch(/harus berupa gambar/);
    expect(periksaDokumentasi('Selesai', 'Foto Penyerahan', jpg)).toEqual({});
  });
});

describe('Navigasi Halaman Petugas (UC-02 alternate 6)', () => {
  it('mengarahkan setiap tab Petugas ke tujuan yang berbeda dan sesuai labelnya', () => {
    expect(NAV_PETUGAS.map(({ label, href }) => [label, href])).toEqual([
      ['Ringkasan', '/petugas'],
      ['Serah Terima', '/petugas?tab=serah-terima'],
      ['Verifikasi Klaim', '/verifikasi-klaim'],
      ['Profil', '/profil'],
    ]);
  });
});

describe('Jumlah di Halaman Petugas', () => {
  it('menampilkan Memuat... selama data belum ada, bukan 0', () => {
    expect(ringkasJumlah(null, 'laporan')).toBe('Memuat...');
    expect(ringkasJumlah([], 'laporan')).toBe('0 laporan');
    expect(ringkasJumlah([1, 2], 'pekerjaan')).toBe('2 pekerjaan');
  });
});
