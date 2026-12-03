import { describe, expect, it } from 'vitest';
import { isNRP, jamWIB, periksaIsianMasuk, tujuanAman } from './repository';

describe('UC-02 Login', () => {
  it('mengenali NRP 10 digit', () => {
    expect(isNRP('5025211000')).toBe(true);
    expect(isNRP(' 5025211000 ')).toBe(true);
    expect(isNRP('502521100')).toBe(false);
    expect(isNRP('budi@student.its.ac.id')).toBe(false);
  });

  it('isian kosong ditandai (alternate 1)', () => {
    expect(periksaIsianMasuk({ identitas: '', kataSandi: '' })).toEqual({
      identitas: 'Email ITS atau NRP wajib diisi.', kataSandi: 'Kata sandi wajib diisi.',
    });
    expect(periksaIsianMasuk({ identitas: '5025211000', kataSandi: 'x' })).toEqual({});
  });

  it('tujuan setelah masuk hanya alamat di dalam FITS', () => {
    expect(tujuanAman('/barang-temuan/abc')).toBe('/barang-temuan/abc');
    expect(tujuanAman('//situs-lain.com')).toBeNull();
    expect(tujuanAman('https://situs-lain.com')).toBeNull();
    expect(tujuanAman('/\\situs-lain.com')).toBeNull();
    expect(tujuanAman(null)).toBeNull();
  });

  it('menampilkan jam penahanan dalam WIB', () => {
    expect(jamWIB('2026-12-02T03:05:00Z')).toMatch(/^10[.:]05 WIB$/);
  });
});
