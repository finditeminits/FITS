import { describe, expect, it } from 'vitest';
import { bacaTokenPemulihan, periksaEmail, periksaSandiBaru } from './repository';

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
    expect(periksaEmail('5026241198@student.its.ac.id')).toBeNull();
    expect(periksaEmail('budi@if.its.ac.id')).toMatch(/email ITS/);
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
