import { describe, expect, test } from 'vitest';
import { kotakPotongan, pathFotoBaru, unggahFotoLaporan, type PenyimpananFoto } from './foto-laporan';

// Pola yang diterima public.path_potongan_foto di penyesuaian_spesifikasi_uc.sql bagian J.
const POLA_SQL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

describe('pathFotoBaru', () => {
  test('nama acak tanpa folder id akun, sesuai pola SQL', () => {
    for (const tipe of ['image/jpeg', 'image/png', 'image/webp']) {
      const { utama, potongan } = pathFotoBaru(tipe);
      expect(utama).toMatch(POLA_SQL);
      expect(utama).not.toContain('/');
      expect(potongan).toBe(utama.split('.')[0] + '-potongan.jpg');
    }
  });

  test('ekstensi mengikuti jenis foto', () => {
    expect(pathFotoBaru('image/png').utama.endsWith('.png')).toBe(true);
    expect(pathFotoBaru('image/webp').utama.endsWith('.webp')).toBe(true);
    expect(pathFotoBaru('image/jpeg').utama.endsWith('.jpg')).toBe(true);
  });
});

describe('kotakPotongan', () => {
  test('bagian tengah, sisi 1/1.8 dari sisi terpendek (sama dengan potongan tampilan lama)', () => {
    expect(kotakPotongan(1800, 900)).toEqual({ x: 650, y: 200, sisi: 500 });
    expect(kotakPotongan(900, 1800)).toEqual({ x: 200, y: 650, sisi: 500 });
  });
});

function penyimpananPalsu(gagal: string[] = []) {
  const catatan: string[] = [];
  const penyimpanan: PenyimpananFoto = {
    from: (bucket) => ({
      upload: async (path) => {
        catatan.push(`unggah ${bucket}/${path}`);
        return { error: gagal.some((g) => path.includes(g)) ? new Error('gagal') : null };
      },
      remove: async (paths) => { catatan.push(`hapus ${bucket}/${paths.join(',')}`); return { error: null }; },
    }),
  };
  return { penyimpanan, catatan };
}

describe('unggahFotoLaporan', () => {
  const foto = new Blob(['x'], { type: 'image/png' }) as File;
  const potong = async () => new Blob(['kecil'], { type: 'image/jpeg' });

  test('mengunggah foto utuh dan potongannya, lalu mengembalikan path foto utuh', async () => {
    const { penyimpanan, catatan } = penyimpananPalsu();
    const path = await unggahFotoLaporan(penyimpanan, 'foto-temuan', foto, potong);
    expect(path).toMatch(POLA_SQL);
    expect(catatan).toEqual([`unggah foto-temuan/${path}`, `unggah foto-temuan/${path!.split('.')[0]}-potongan.jpg`]);
  });

  test('potongan gagal diunggah: foto utuh dihapus lagi dan hasilnya null', async () => {
    const { penyimpanan, catatan } = penyimpananPalsu(['-potongan']);
    expect(await unggahFotoLaporan(penyimpanan, 'foto-kehilangan', foto, potong)).toBeNull();
    expect(catatan.at(-1)).toMatch(/^hapus foto-kehilangan\/[0-9a-f-]{36}\.png$/);
  });

  test('foto tidak bisa dipotong: tidak ada yang diunggah', async () => {
    const { penyimpanan, catatan } = penyimpananPalsu();
    expect(await unggahFotoLaporan(penyimpanan, 'foto-temuan', foto, async () => { throw new Error('rusak'); })).toBeNull();
    expect(catatan).toEqual([]);
  });
});
