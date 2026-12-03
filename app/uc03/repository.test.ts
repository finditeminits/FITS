import { describe, expect, it } from 'vitest';
import { periksaEmail, periksaSandiBaru } from './repository';

describe('UC-03 Memulihkan Kata Sandi', () => {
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
