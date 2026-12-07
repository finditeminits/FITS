import { describe, expect, it } from 'vitest';
import { bacaHasilSimpan, bacaTokenPemulihan, periksaEmail, periksaSandiBaru } from './repository';

describe('UC-03 Memulihkan Kata Sandi', () => {
  it('hanya membaca token pemulihan yang lengkap dan menolak tautan kedaluwarsa', () => {
    const dasar = 'https://fits.example/lupa-kata-sandi/reset';
    const token = 'access_token=akses&refresh_token=refresh';
    expect(bacaTokenPemulihan(new URL(`${dasar}#${token}&type=recovery`))).toEqual({
      access_token: 'akses', refresh_token: 'refresh',
    });
    expect(bacaTokenPemulihan(new URL(dasar))).toBeNull();
    expect(bacaTokenPemulihan(new URL(`${dasar}#${token}&type=signup`))).toBeNull();
    expect(bacaTokenPemulihan(new URL(`${dasar}?error_code=otp_expired#${token}&type=recovery`))).toBeNull();
    expect(bacaTokenPemulihan(new URL(`${dasar}#type=recovery&access_token=akses`))).toBeNull();
  });
  it('email wajib dan berdomain its.ac.id (alternate 1)', () => {
    expect(periksaEmail('')).toBe('Email ITS wajib diisi.');
    expect(periksaEmail('budi@gmail.com')).toMatch(/email ITS/);
    expect(periksaEmail('budi@student.its.ac.id')).toBeNull();
  });

  it('kata sandi baru minimal 8 karakter dan sama dengan ulangannya (alternate 5)', () => {
    expect(periksaSandiBaru({ kataSandi: '', ulangan: '' })).toEqual({
      kataSandi: 'Kata sandi baru wajib diisi.', ulangan: 'Ulangi kata sandi baru.',
    });
    expect(periksaSandiBaru({ kataSandi: 'pendek', ulangan: 'pendek' }).kataSandi).toMatch(/minimal/);
    expect(periksaSandiBaru({ kataSandi: 'rahasia123', ulangan: 'rahasia124' }).ulangan).toBe('Ulangan kata sandi harus sama.');
    expect(periksaSandiBaru({ kataSandi: 'rahasia123', ulangan: 'rahasia123' })).toEqual({});
  });
});

describe('UC-03 hasil menyimpan kata sandi baru', () => {
  it('tautan yang kedaluwarsa saat Simpan diperlakukan sama dengan alternate 4', () => {
    expect(bacaHasilSimpan(false, null)).toEqual({ jenis: 'tautan-tidak-berlaku' });
    expect(bacaHasilSimpan(true, { message: 'JWT expired' })).toEqual({ jenis: 'tautan-tidak-berlaku' });
    expect(bacaHasilSimpan(true, { message: 'Auth session missing!' })).toEqual({ jenis: 'tautan-tidak-berlaku' });
    expect(bacaHasilSimpan(true, { code: 'refresh_token_already_used', message: 'Token has been revoked' }))
      .toEqual({ jenis: 'tautan-tidak-berlaku' });
  });

  it('galat lain tetap ditampilkan di Halaman Reset Kata Sandi', () => {
    expect(bacaHasilSimpan(true, { code: 'same_password', message: 'New password should be different' }))
      .toEqual({ jenis: 'galat', pesan: 'Kata sandi baru harus berbeda dari kata sandi lama.' });
    expect(bacaHasilSimpan(true, { message: 'Password is too weak' }))
      .toEqual({ jenis: 'galat', pesan: 'Kata sandi belum tersimpan: Password is too weak' });
    expect(bacaHasilSimpan(true, { code: 'validation_failed', message: 'Invalid password format' }))
      .toEqual({ jenis: 'galat', pesan: 'Kata sandi belum tersimpan: Invalid password format' });
    expect(bacaHasilSimpan(true, null)).toEqual({ jenis: 'tersimpan' });
  });
});
