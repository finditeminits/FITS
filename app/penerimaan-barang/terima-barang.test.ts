import { describe, expect, it, vi } from 'vitest';
import { terimaBarang } from './repository';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn(async () => ({ data: 'LT-1', error: null })) }));
vi.mock('../supabase', () => ({ supabase: { rpc } }));

describe('UC-11 catatan isi Barang opsional', () => {
  it('menerima Barang tanpa catatan isi', async () => {
    expect(await terimaBarang('l1', '  ')).toEqual({ nomor: 'LT-1' });
    expect(rpc).toHaveBeenLastCalledWith('terima_barang_uc11', { p_id: 'l1', p_catatan_isi: null });
  });

  it('mengirim catatan isi yang sudah dipangkas bila diisi', async () => {
    await terimaBarang('l1', ' Dompet berisi KTM ');
    expect(rpc).toHaveBeenLastCalledWith('terima_barang_uc11', { p_id: 'l1', p_catatan_isi: 'Dompet berisi KTM' });
  });
});
