import { describe, expect, it } from 'vitest';
import { halamanAsal, teksKeluar } from './repository';

describe('UC-17 Logout', () => {
  it('Batal kembali ke Halaman Profil atau Halaman Petugas', () => {
    expect(halamanAsal('/profil')).toBe('/profil');
    expect(halamanAsal('/petugas')).toBe('/petugas');
  });

  it('alamat di luar FITS diganti Beranda', () => {
    expect(halamanAsal('//situs-lain.com')).toBe('/');
    expect(halamanAsal('https://situs-lain.com')).toBe('/');
    expect(halamanAsal(null)).toBe('/');
  });
});

describe('UC-17 teks Popup Keluar dari Akun', () => {
  it('Petugas mendapat teks tentang pekerjaan Petugas', () => {
    expect(teksKeluar('/petugas')).toMatch(/penerimaan dan serah terima/);
  });
  it('Pengguna tetap mendapat teks melapor dan mengklaim', () => {
    expect(teksKeluar('/profil')).toMatch(/melaporkan atau mengklaim/);
    expect(teksKeluar('/')).toMatch(/melaporkan atau mengklaim/);
  });
});
