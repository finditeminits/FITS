import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bacaHasilSimpan, bacaTokenPemulihan, kirimTautanPemulihan, mulaiPemulihan, periksaEmail, periksaSandiBaru } from './repository';

const { resetPasswordForEmail, setSession, updateUser, signOut } = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(), setSession: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(),
}));
vi.mock('../supabase', () => ({
  supabase: { auth: { resetPasswordForEmail } },
  buatKlienPemulihan: () => ({ auth: { setSession, updateUser, signOut } }),
}));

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

describe('UC-03 permintaan tautan dan penyimpanan kata sandi', () => {
  const asal = 'https://fits.example';
  const sandiBaru = { kataSandi: 'sandi-baru-uji', ulangan: 'sandi-baru-uji' };
  const bersihkanURL = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('window', {
      location: { origin: asal, href: `${asal}/lupa-kata-sandi/reset#access_token=akses&refresh_token=refresh&type=recovery` },
      history: { state: null, replaceState: bersihkanURL },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('menolak email luar ITS sebelum memanggil Supabase', async () => {
    expect(await kirimTautanPemulihan('nama@example.com')).toMatch(/hanya menerima email ITS/);
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it('menyamakan hasil permintaan berhasil, pembatasan pengiriman, dan galat SMTP', async () => {
    resetPasswordForEmail.mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { status: 429, message: 'Rate limited' } })
      .mockResolvedValueOnce({ error: { status: 500, message: 'SMTP unavailable' } });
    for (let i = 0; i < 3; i++) await expect(kirimTautanPemulihan(' Nama@ITS.AC.ID ')).resolves.toBeNull();
    expect(resetPasswordForEmail).toHaveBeenCalledTimes(3);
    expect(resetPasswordForEmail).toHaveBeenLastCalledWith('nama@its.ac.id', { redirectTo: `${asal}/lupa-kata-sandi/reset` });
  });

  it('menolak sesi pemulihan yang sudah tidak berlaku tanpa mengubah kata sandi', async () => {
    setSession.mockResolvedValueOnce({ data: { session: null }, error: { code: 'otp_expired' } });
    const pemulihan = mulaiPemulihan();
    await expect(pemulihan?.siap).resolves.toBe(false);
    await expect(pemulihan?.simpan(sandiBaru)).resolves.toEqual({ jenis: 'tautan-tidak-berlaku' });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('membersihkan token dan menyimpan kata sandi sekali meski proses keluar gagal', async () => {
    setSession.mockResolvedValueOnce({ data: { session: {} }, error: null });
    updateUser.mockResolvedValueOnce({ error: null });
    signOut.mockRejectedValueOnce(new Error('gangguan jaringan'));
    const pemulihan = mulaiPemulihan();
    expect(bersihkanURL).toHaveBeenCalledWith(null, '', '/lupa-kata-sandi/reset');
    await expect(pemulihan?.simpan(sandiBaru)).resolves.toEqual({ jenis: 'tersimpan' });
    await expect(pemulihan?.simpan(sandiBaru)).resolves.toEqual({ jenis: 'tautan-tidak-berlaku' });
    expect(updateUser).toHaveBeenCalledExactlyOnceWith({ password: sandiBaru.kataSandi });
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
