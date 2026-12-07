import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ambilProfil, namaPeran, periksaNama, simpanNama } from './repository';

const { rpc, getUser } = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn() }));
vi.mock('../supabase', () => ({ supabase: { rpc, auth: { getUser } } }));

describe('UC-04 Mengelola Profil', () => {
  it('Nama kosong ditolak (alternate 1)', () => {
    expect(periksaNama('')).toBe('Nama wajib diisi.');
    expect(periksaNama('   ')).toBe('Nama wajib diisi.');
    expect(periksaNama('\t \n')).toBe('Nama wajib diisi.');
  });

  it('Nama terlalu panjang ditolak, nama wajar diterima', () => {
    expect(periksaNama('a'.repeat(101))).toMatch(/maksimal/);
    expect(periksaNama('Budi Santoso')).toBeNull();
  });

  it('menampilkan peran akun', () => {
    expect(namaPeran('pengguna')).toBe('Pengguna');
    expect(namaPeran('petugas')).toBe('Petugas Pos Drop-off');
  });
});

describe('UC-04 akses profil dan penyimpanan Nama', () => {
  beforeEach(() => vi.resetAllMocks());

  it('membaca Nama, Email, dan NRP milik pengguna yang masuk', async () => {
    const profil = { nama: 'Budi', email: '5025211000@student.its.ac.id', nrp: '5025211000', peran: 'pengguna' };
    getUser.mockResolvedValueOnce({ data: { user: { id: 'akun-uji' } }, error: null });
    rpc.mockResolvedValueOnce({ data: profil, error: null });
    await expect(ambilProfil()).resolves.toEqual({ status: 'ok', profil });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('ambil_profil_uc04');
  });

  it('menolak Nama kosong sebelum mengirim perubahan ke Supabase', async () => {
    await expect(simpanNama(' \t ')).resolves.toEqual({ status: 'galat', pesan: 'Nama wajib diisi.' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('menyimpan hanya Nama dan mengembalikan nilai yang dikonfirmasi database', async () => {
    rpc.mockResolvedValueOnce({ data: 'Budi Santoso', error: null });
    await expect(simpanNama(' Budi Santoso ')).resolves.toEqual({ status: 'ok', nama: 'Budi Santoso' });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('ubah_nama_uc04', { p_nama: 'Budi Santoso' });
  });

  it('menampilkan galat ketika penyimpanan gagal dan memungkinkan percobaan ulang', async () => {
    rpc.mockRejectedValueOnce(new Error('gangguan koneksi')).mockResolvedValueOnce({ data: 'Budi Baru', error: null });
    await expect(simpanNama('Budi Baru')).resolves.toMatchObject({ status: 'galat' });
    await expect(simpanNama('Budi Baru')).resolves.toEqual({ status: 'ok', nama: 'Budi Baru' });
  });
});
