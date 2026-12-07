import { describe, expect, it } from 'vitest';
import { bolehDiperpanjang, isGalatKadaluarsa, urlDetailLaporan, urlSetelahKadaluarsa, urlSetelahPerpanjang } from './repository';

describe('UC-10 alur kembali Perpanjang Laporan', () => {
  it('hanya membuka form untuk laporan Aktif dengan sisa 0 sampai 3 hari', () => {
    const laporan = { id: 'abc-1', nomor_laporan: 'LH-1', barang_nama: 'Dompet', tanggal_kadaluarsa: '2026-12-08', status_laporan: 'Aktif' };
    expect(bolehDiperpanjang({ ...laporan, sisa_hari: null })).toBe(false);
    expect(bolehDiperpanjang({ ...laporan, sisa_hari: -1 })).toBe(false);
    expect(bolehDiperpanjang({ ...laporan, sisa_hari: 0 })).toBe(true);
    expect(bolehDiperpanjang({ ...laporan, sisa_hari: 3 })).toBe(true);
    expect(bolehDiperpanjang({ ...laporan, sisa_hari: 4 })).toBe(false);
    expect(bolehDiperpanjang({ ...laporan, sisa_hari: 1, status_laporan: 'Selesai' })).toBe(false);
  });

  it('mengenali galat RPC karena laporan sudah kadaluarsa', () => {
    expect(isGalatKadaluarsa('Laporan sudah kadaluarsa, buat laporan baru')).toBe(true);
    expect(isGalatKadaluarsa('LAPORAN SUDAH KADALUARSA')).toBe(true);
    expect(isGalatKadaluarsa('Durasi tidak valid')).toBe(false);
    expect(isGalatKadaluarsa('column tanggal_kadaluarsa does not exist')).toBe(false);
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
