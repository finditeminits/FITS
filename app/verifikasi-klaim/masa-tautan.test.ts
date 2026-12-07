import { describe, expect, it, vi } from 'vitest';

// Masa berlaku (detik) yang diminta setiap kali aplikasi membuat tautan sementara.
const masa = vi.hoisted(() => [] as number[]);

vi.mock('../supabase', () => ({
  supabase: {
    rpc: async (nama: string) => nama === 'ambil_penerimaan_uc11'
      ? { data: { foto_barang: 'u1/foto.jpg' }, error: null }
      : { data: { bukti: [{ path_storage: 'u2/bukti.jpg' }] }, error: null },
    storage: {
      from: () => ({
        createSignedUrl: async (_path: string, detik: number) => {
          masa.push(detik);
          return { data: { signedUrl: 'https://tautan' } };
        },
        createSignedUrls: async (paths: string[], detik: number) => {
          masa.push(detik);
          return { data: paths.map((path) => ({ path, signedUrl: 'https://tautan' })) };
        },
      }),
    },
  },
}));

import { ambilPenerimaan } from '../penerimaan-barang/repository';
import { ambilVerifikasi } from './repository';

describe('Tautan Foto Barang (UC-11) dan Bukti Pendukung (UC-15) untuk Petugas', () => {
  it('tetap bisa dibuka minimal 30 menit selama pemeriksaan tatap muka', async () => {
    await ambilPenerimaan('l1');
    await ambilVerifikasi('k1');
    expect(masa).toHaveLength(2);
    for (const detik of masa) expect(detik).toBeGreaterThanOrEqual(30 * 60);
  });
});
