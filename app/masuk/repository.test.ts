import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isNRP, jamWIB, masuk, periksaIsianMasuk, tujuanAman } from './repository';

const { rpc, signInWithPassword, signOut } = vi.hoisted(() => ({ rpc: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn() }));
vi.mock('../supabase', () => ({ supabase: { rpc, auth: { signInWithPassword, signOut } } }));
vi.mock('../notifikasi/push', () => ({ lepasLanggananAkunLain: async () => undefined }));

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

describe('UC-02 autentikasi dan pengalihan halaman', () => {
  const akun = { identitas: '5025211000@student.its.ac.id', kataSandi: 'sandi-uji' };

  beforeEach(() => vi.resetAllMocks());

  it('menolak NRP yang tidak terdaftar tanpa mencatat kegagalan untuk akun itu', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await masuk({ ...akun, identitas: '5025211000' }, null)).toEqual({
      status: 'galat', pesan: 'Email/NRP atau kata sandi salah.',
    });
    expect(rpc.mock.calls).toEqual([['email_dari_nrp_uc02', { p_nrp: '5025211000' }]]);
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it('menampilkan opsi verifikasi tanpa menghitungnya sebagai kata sandi salah', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    signInWithPassword.mockResolvedValueOnce({ data: { user: null }, error: { code: 'email_not_confirmed' } });
    await expect(masuk(akun, null)).resolves.toEqual({ status: 'belum-verifikasi', email: akun.identitas });
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('menampilkan waktu penahanan saat kegagalan terakhir mencapai batas akun', async () => {
    const sampai = '2026-12-02T03:05:00Z';
    rpc.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: sampai, error: null });
    signInWithPassword.mockResolvedValueOnce({ data: { user: null }, error: { code: 'invalid_credentials' } });
    await expect(masuk(akun, null)).resolves.toEqual({ status: 'ditahan', sampai });
    expect(rpc).toHaveBeenLastCalledWith('catat_gagal_masuk_uc02', { p_identitas: akun.identitas });
  });

  it.each([
    { petugas: true, next: '/lapor-hilang', tujuan: '/petugas' },
    { petugas: false, next: '/lapor-hilang', tujuan: '/lapor-hilang' },
    { petugas: false, next: null, tujuan: '/' },
  ])('mengarahkan akun ke $tujuan setelah memeriksa perannya', async ({ petugas, next, tujuan }) => {
    rpc.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: petugas, error: null });
    signInWithPassword.mockResolvedValueOnce({ data: { user: { id: 'akun-uji' } }, error: null });
    await expect(masuk(akun, next)).resolves.toEqual({ status: 'berhasil', tujuan, idAkun: 'akun-uji' });
  });

  it('tidak melanjutkan ke halaman tujuan ketika peran akun gagal diperiksa', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: null, error: {} });
    signInWithPassword.mockResolvedValueOnce({ data: { user: { id: 'akun-uji' } }, error: null });
    await expect(masuk(akun, '/lapor-hilang')).resolves.toMatchObject({ status: 'galat' });
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
