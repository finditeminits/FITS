import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bacaTautanVerifikasi, daftarAkun, isEmailITS, isKataSandiValid, kirimUlangTautan, periksaIsian, PESAN_EMAIL_ITS } from './repository';

const { rpc, signUp, resend } = vi.hoisted(() => ({ rpc: vi.fn(), signUp: vi.fn(), resend: vi.fn() }));
vi.mock('../supabase', () => ({ supabase: { rpc, auth: { signUp, resend } } }));

describe('UC-01 aturan email ITS (berdomain its.ac.id)', () => {
  it('menerima its.ac.id dan subdomainnya, termasuk student.its.ac.id', () => {
    expect(isEmailITS('budi@student.its.ac.id')).toBe(true);
    expect(isEmailITS('  Budi.Santoso@STUDENT.ITS.AC.ID ')).toBe(true);
    expect(isEmailITS('sari@its.ac.id')).toBe(true);
    expect(isEmailITS('dosen@if.its.ac.id')).toBe(true);
  });

  it('menolak domain luar dan domain tiruan', () => {
    expect(isEmailITS('budi@gmail.com')).toBe(false);
    expect(isEmailITS('budi@palsu-its.ac.id')).toBe(false);
    expect(isEmailITS('budi@its.ac.id.com')).toBe(false);
    expect(isEmailITS('budi@studentits.ac.id')).toBe(false);
    expect(isEmailITS('@student.its.ac.id')).toBe(false);
  });
});

describe('UC-01 periksaIsian', () => {
  const lengkap = { nama: 'Budi', nrp: '5025211000', email: '5025211000@student.its.ac.id', kataSandi: 'rahasia123', ulangan: 'rahasia123' };

  it('isian lengkap dan benar tidak punya galat', () => {
    expect(periksaIsian(lengkap)).toEqual({});
  });

  it('kelengkapan diperiksa lebih dulu (alternate 4)', () => {
    expect(Object.keys(periksaIsian({ ...lengkap, nama: ' ', email: '' }))).toEqual(['nama', 'email']);
  });

  it('email bukan ITS ditolak (alternate 1)', () => {
    expect(periksaIsian({ ...lengkap, email: 'budi@gmail.com' }).email).toBe(PESAN_EMAIL_ITS);
  });

  it('menolak email mahasiswa yang NRP-nya berbeda dan email staf untuk daftar mandiri', () => {
    expect(periksaIsian({ ...lengkap, email: '5025211999@student.its.ac.id' }).email).toMatch(/sesuai/);
    expect(periksaIsian({ ...lengkap, email: 'petugas@its.ac.id' }).email).toMatch(/student[.]its[.]ac[.]id/);
    expect(periksaIsian({ ...lengkap, email: ' 5025211000@STUDENT.ITS.AC.ID ' })).toEqual({});
  });

  it('kata sandi pendek atau tidak sama ditolak (alternate 3)', () => {
    expect(isKataSandiValid('pendek', 'pendek')).toBe(false);
    expect(periksaIsian({ ...lengkap, ulangan: 'berbeda123' }).ulangan).toBeDefined();
  });
});

describe('UC-01 tautan verifikasi', () => {
  it('memerlukan token pendaftaran yang lengkap dan menolak tautan dengan galat', () => {
    const asal = 'https://fits.example/daftar/terverifikasi';
    const token = 'access_token=akses&refresh_token=refresh';
    expect(bacaTautanVerifikasi(new URL(asal))).toBeNull();
    expect(bacaTautanVerifikasi(new URL(`${asal}#${token}&type=recovery`))).toBeNull();
    expect(bacaTautanVerifikasi(new URL(`${asal}?error_code=otp_expired#${token}&type=signup`))).toBeNull();
    expect(bacaTautanVerifikasi(new URL(`${asal}#${token}&type=signup`)))
      .toEqual({ access_token: 'akses', refresh_token: 'refresh' });
  });
});

describe('UC-01 pendaftaran dan kirim ulang melalui Supabase', () => {
  const isian = { nama: 'Budi', nrp: '5025211000', email: '5025211000@student.its.ac.id', kataSandi: 'sandi-uji', ulangan: 'sandi-uji' };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('window', { location: { origin: 'https://fits.example' } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('menolak NRP yang masih terpakai sebelum meminta Supabase membuat akun', async () => {
    rpc.mockResolvedValueOnce({ data: true, error: null });
    expect(await daftarAkun(isian)).toMatchObject({ status: 'galat', galat: { nrp: 'NRP sudah digunakan.' } });
    expect(signUp).not.toHaveBeenCalled();
  });

  it('menandai email ketika Supabase melaporkan email sudah digunakan', async () => {
    rpc.mockResolvedValueOnce({ data: false, error: null });
    signUp.mockResolvedValueOnce({ data: { user: null }, error: { code: 'email_exists' } });
    expect(await daftarAkun(isian)).toMatchObject({ status: 'galat', galat: { email: 'Email sudah digunakan.' } });
  });

  it('menandai NRP yang diambil oleh pendaftaran lain setelah pemeriksaan awal', async () => {
    rpc.mockResolvedValueOnce({ data: false, error: null }).mockResolvedValueOnce({ data: true, error: null });
    signUp.mockResolvedValueOnce({ data: { user: null }, error: { code: 'unexpected_failure' } });
    expect(await daftarAkun(isian)).toMatchObject({ status: 'galat', galat: { nrp: 'NRP sudah digunakan.' } });
  });

  it('memakai pengiriman ulang signup dan menampilkan pesan jika terkena batas permintaan', async () => {
    resend.mockResolvedValueOnce({ error: { status: 429 } });
    expect(await kirimUlangTautan(isian.email)).toMatch(/Tunggu sebentar/);
    expect(resend).toHaveBeenCalledWith({
      type: 'signup', email: isian.email, options: { emailRedirectTo: 'https://fits.example/uc01/terverifikasi' },
    });
  });
});
