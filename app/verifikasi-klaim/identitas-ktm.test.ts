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

import { putuskanKlaim } from './repository';

describe('UC-15 identitas pada KTM dicocokkan dengan NRP (P-4)', () => {
  beforeEach(() => { panggilan.length = 0; });

  it('mengirim NRP pada KTM tanpa spasi', async () => {
    expect(await putuskanKlaim('k1', 'Cocok', ' 5025 2110 32 ', [])).toBeNull();
    expect(panggilan).toEqual([{ nama: 'putuskan_klaim_uc15', argumen: expect.objectContaining({ p_id: 'k1', p_hasil: 'Cocok', p_nrp_ktm: '5025211032' }) }]);
    expect(panggilan[0].argumen).not.toHaveProperty('p_nama_ktm');
  });

  it('NRP kosong tidak dikirim ke database', async () => {
    expect(await putuskanKlaim('k1', 'Cocok', '   ', [])).toBe('Isi NRP yang tertulis pada KTM pengklaim.');
    expect(panggilan).toHaveLength(0);
  });

  it('NRP bukan 10 digit angka tidak dikirim ke database', async () => {
    expect(await putuskanKlaim('k1', 'Tidak Cocok', 'Cici', [])).toBe('NRP pada KTM terdiri dari 10 digit angka.');
    expect(await putuskanKlaim('k1', 'Tidak Cocok', '502521103', [])).toBe('NRP pada KTM terdiri dari 10 digit angka.');
    expect(panggilan).toHaveLength(0);
  });
});
