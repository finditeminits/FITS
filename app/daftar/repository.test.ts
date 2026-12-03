import { describe, expect, it } from 'vitest';
import { emailDariNRP, isEmailITS, isEmailMahasiswa, isKataSandiValid, periksaIsian, PESAN_EMAIL_ITS, PESAN_EMAIL_MAHASISWA } from './repository';

describe('UC-01 aturan email ITS', () => {
  it('menerima email mahasiswa dan email Petugas ITS', () => {
    expect(isEmailITS('5026241198@student.its.ac.id')).toBe(true);
    expect(isEmailITS('  5026241198@STUDENT.ITS.AC.ID ')).toBe(true);
    expect(isEmailITS('petugas@its.ac.id')).toBe(true);
  });

  it('menolak domain luar, subdomain lain, dan domain tiruan', () => {
    expect(isEmailITS('budi@gmail.com')).toBe(false);
    expect(isEmailITS('budi@if.its.ac.id')).toBe(false);
    expect(isEmailITS('budi@mhs.its.ac.id')).toBe(false);
    expect(isEmailITS('budi@palsu-its.ac.id')).toBe(false);
    expect(isEmailITS('budi@its.ac.id.com')).toBe(false);
    expect(isEmailITS('@student.its.ac.id')).toBe(false);
  });

  it('email mahasiswa harus NRP@student.its.ac.id dengan NRP yang sama', () => {
    expect(emailDariNRP(' 5026241198 ')).toBe('5026241198@student.its.ac.id');
    expect(isEmailMahasiswa('5026241198@student.its.ac.id', '5026241198')).toBe(true);
    expect(isEmailMahasiswa(' 5026241198@Student.ITS.ac.id ', '5026241198')).toBe(true);
    expect(isEmailMahasiswa('5026249999@student.its.ac.id', '5026241198')).toBe(false);
    expect(isEmailMahasiswa('budi@student.its.ac.id', '5026241198')).toBe(false);
    expect(isEmailMahasiswa('5026241198@its.ac.id', '5026241198')).toBe(false);
    expect(isEmailMahasiswa('502624119@student.its.ac.id', '502624119')).toBe(false);
  });
});

describe('UC-01 periksaIsian', () => {
  const lengkap = { nama: 'Budi', nrp: '5026241198', email: '5026241198@student.its.ac.id', kataSandi: 'rahasia123', ulangan: 'rahasia123' };

  it('isian lengkap dan benar tidak punya galat', () => {
    expect(periksaIsian(lengkap)).toEqual({});
  });

  it('kelengkapan diperiksa lebih dulu (alternate 4)', () => {
    expect(Object.keys(periksaIsian({ ...lengkap, nama: ' ', email: '' }))).toEqual(['nama', 'email']);
  });

  it('email bukan ITS ditolak (alternate 1)', () => {
    expect(periksaIsian({ ...lengkap, email: 'budi@gmail.com' }).email).toBe(PESAN_EMAIL_ITS);
  });

  it('email mahasiswa yang tidak sesuai NRP ditolak (alternate 1)', () => {
    expect(periksaIsian({ ...lengkap, email: '5026249999@student.its.ac.id' }).email).toBe(PESAN_EMAIL_MAHASISWA);
    expect(periksaIsian({ ...lengkap, email: 'budi@student.its.ac.id' }).email).toBe(PESAN_EMAIL_MAHASISWA);
    expect(periksaIsian({ ...lengkap, email: 'sari@its.ac.id' }).email).toBe(PESAN_EMAIL_MAHASISWA);
  });

  it('kata sandi pendek atau tidak sama ditolak (alternate 3)', () => {
    expect(isKataSandiValid('pendek', 'pendek')).toBe(false);
    expect(periksaIsian({ ...lengkap, ulangan: 'berbeda123' }).ulangan).toBeDefined();
  });
});
