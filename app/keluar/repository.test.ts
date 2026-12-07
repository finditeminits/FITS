import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { signOut, getSession, lepaskanPush } = vi.hoisted(() => ({
  signOut: vi.fn(), getSession: vi.fn(), lepaskanPush: vi.fn(),
}));
vi.mock('../supabase', () => ({
  supabase: { auth: { signOut, getSession } },
  kunciLoginBeranda: 'fits:login-beranda',
}));
vi.mock('../notifikasi/push', () => ({ nonaktifkanPush: lepaskanPush }));

import { halamanAsal, keluar, teksKeluar } from './repository';

describe('UC-17 Logout', () => {
  it('Batal kembali ke Halaman Profil atau Halaman Petugas', () => {
    expect(halamanAsal('/profil')).toBe('/profil');
    expect(halamanAsal('/petugas')).toBe('/petugas');
    expect(halamanAsal('/petugas?tab=serah-terima')).toBe('/petugas?tab=serah-terima');
  });

  it('alamat di luar FITS diganti Beranda', () => {
    expect(halamanAsal('//situs-lain.com')).toBe('/');
    expect(halamanAsal('https://situs-lain.com')).toBe('/');
    expect(halamanAsal(null)).toBe('/');
    expect(halamanAsal('/keluar')).toBe('/');
  });
});

describe('UC-17 akhiri sesi browser', () => {
  const removeItem = vi.fn();
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('sessionStorage', { removeItem });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('menutup sesi lokal walaupun pelepasan langganan push gagal', async () => {
    lepaskanPush.mockRejectedValue(new Error('Jaringan putus'));
    signOut.mockResolvedValue({ error: null });
    await expect(keluar()).resolves.toBeNull();
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(removeItem).toHaveBeenCalledWith('fits:login-beranda');
    expect(getSession).not.toHaveBeenCalled();
  });

  it('tetap membuka Login bila pencabutan server gagal sesudah sesi lokal hilang', async () => {
    lepaskanPush.mockResolvedValue(undefined);
    signOut.mockResolvedValue({ error: new Error('RPC gagal') });
    getSession.mockResolvedValue({ data: { session: null }, error: null });
    await expect(keluar()).resolves.toBeNull();
    expect(removeItem).toHaveBeenCalledOnce();
  });

  it('mengembalikan pesan yang dapat dicoba ulang bila sesi masih tersimpan', async () => {
    lepaskanPush.mockResolvedValue(undefined);
    signOut.mockRejectedValue(new Error('Penyimpanan tidak tersedia'));
    getSession.mockResolvedValue({ data: { session: { user: { id: 'akun-uji' } } }, error: null });
    await expect(keluar()).resolves.toMatch(/Belum berhasil keluar/);
    expect(removeItem).not.toHaveBeenCalled();
  });
});

describe('UC-17 teks Popup Keluar dari Akun', () => {
  it('Petugas mendapat teks tentang pekerjaan Petugas', () => {
    expect(teksKeluar('/petugas')).toMatch(/penerimaan dan serah terima/);
  });
  it('Pengguna tetap mendapat teks melapor dan mengklaim', () => {
    expect(teksKeluar('/profil')).toMatch(/melaporkan atau mengklaim/);
    expect(teksKeluar('/')).toMatch(/melaporkan atau mengklaim/);
  });
});
