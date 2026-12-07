import { describe, expect, it } from 'vitest';
import { isGalatKadaluarsa, urlDetailLaporan, urlSetelahKadaluarsa, urlSetelahPerpanjang } from './repository';

describe('UC-10 alur kembali Perpanjang Laporan', () => {
  it('mengenali galat RPC karena laporan sudah kadaluarsa', () => {
    expect(isGalatKadaluarsa('Laporan sudah kadaluarsa, buat laporan baru')).toBe(true);
    expect(isGalatKadaluarsa('LAPORAN SUDAH KADALUARSA')).toBe(true);
    expect(isGalatKadaluarsa('Durasi tidak valid')).toBe(false);
    expect(isGalatKadaluarsa('')).toBe(false);
  });

  it('menyusun URL Halaman Detail Laporan Saya', () => {
    expect(urlDetailLaporan('abc-1')).toBe('/laporan/abc-1?jenis=Kehilangan');
  });

  it('menyusun URL detail dengan tanggal baru setelah berhasil', () => {
    expect(urlSetelahPerpanjang('abc-1', '15 Desember 2026'))
      .toBe('/laporan/abc-1?jenis=Kehilangan&diperpanjang=15%20Desember%202026');
  });

  it('menyusun URL detail untuk laporan kadaluarsa', () => {
    expect(urlSetelahKadaluarsa('abc-1')).toBe('/laporan/abc-1?jenis=Kehilangan&perpanjang=kadaluarsa');
  });
});
