import { beforeEach, describe, expect, it, vi } from 'vitest';

// Argumen yang dikirim ke putuskan_klaim_uc15.
const panggilan = vi.hoisted(() => [] as { nama: string; argumen: Record<string, unknown> }[]);

vi.mock('../supabase', () => ({
  supabase: {
    rpc: async (nama: string, argumen: Record<string, unknown>) => {
      panggilan.push({ nama, argumen });
      return { data: 'Cocok', error: null };
    },
  },
}));

import { periksaNamaKtm, putuskanKlaim } from './repository';

describe('UC-15 nama pada KTM', () => {
  beforeEach(() => { panggilan.length = 0; });

  it('mengirim nama pada KTM bersama keputusan ke database', async () => {
    expect(await putuskanKlaim('k1', 'Cocok', '  Cici Ayu  ', [])).toBeNull();
    expect(panggilan).toEqual([{ nama: 'putuskan_klaim_uc15', argumen: expect.objectContaining({ p_id: 'k1', p_hasil: 'Cocok', p_nama_ktm: 'Cici Ayu' }) }]);
  });

  it('menolak nama kosong sebelum memanggil database', async () => {
    expect(await putuskanKlaim('k1', 'Cocok', '   ', [])).toBe('Isi nama yang tertulis pada KTM pengklaim.');
    expect(panggilan).toHaveLength(0);
  });

  it('menerima nama yang sama dengan kapitalisasi atau spasi berbeda dan menandai nama berbeda', () => {
    expect(periksaNamaKtm('  CICI   AYU ', 'Cici Ayu')).toBeNull();
    expect(periksaNamaKtm('Cici Aji', 'Cici Ayu')).toMatch(/Tunda verifikasi/);
    expect(periksaNamaKtm('', 'Cici Ayu')).toMatch(/Isi nama/);
  });
});
