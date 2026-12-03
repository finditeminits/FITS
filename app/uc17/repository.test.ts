import { describe, expect, it } from 'vitest';
import { halamanAsal } from './repository';

describe('UC-17 Logout', () => {
  it('Batal kembali ke Halaman Profil atau Halaman Petugas', () => {
    expect(halamanAsal('/uc04')).toBe('/uc04');
    expect(halamanAsal('/uc16')).toBe('/uc16');
  });

  it('alamat di luar FITS diganti Beranda', () => {
    expect(halamanAsal('//situs-lain.com')).toBe('/');
    expect(halamanAsal('https://situs-lain.com')).toBe('/');
    expect(halamanAsal(null)).toBe('/');
  });
});
