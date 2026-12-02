import { describe, expect, it } from 'vitest';
import { namaPeran, periksaNama } from './repository';

describe('UC-04 Mengelola Profil', () => {
  it('Nama kosong ditolak (alternate 1)', () => {
    expect(periksaNama('')).toBe('Nama wajib diisi.');
    expect(periksaNama('   ')).toBe('Nama wajib diisi.');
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
