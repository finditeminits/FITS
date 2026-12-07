import { beforeEach, describe, expect, it, vi } from 'vitest';

// Jawaban perangkat_milik_saya_uc09 untuk setiap endpoint.
const server = vi.hoisted(() => ({ jawaban: new Map<string, { data: unknown; error: unknown }>() }));

vi.mock('../supabase', () => ({
  supabase: {
    rpc: async (nama: string, argumen: { p_endpoint: string }) => {
      if (nama === 'atur_perangkat_push_uc09') throw new Error('Jaringan putus');
      return server.jawaban.get(argumen.p_endpoint) ?? { data: false, error: null };
    },
  },
}));

import { lepasJikaBukanMilikSaya, nonaktifkanPush, perangkatMilikSaya } from './push';

function langganan(endpoint: string) {
  return { endpoint, unsubscribe: vi.fn(async () => true) };
}

describe('UC-09 notifikasi perangkat di komputer bersama (B-2)', () => {
  beforeEach(() => {
    server.jawaban.clear();
    server.jawaban.set('https://push/milik-saya', { data: true, error: null });
    server.jawaban.set('https://push/akun-lain', { data: false, error: null });
    server.jawaban.set('https://push/galat', { data: null, error: new Error('jaringan') });
  });

  it('status aktif hanya untuk perangkat yang terdaftar atas akun yang masuk', async () => {
    expect(await perangkatMilikSaya('https://push/milik-saya')).toBe(true);
    expect(await perangkatMilikSaya('https://push/akun-lain')).toBe(false);
    expect(await perangkatMilikSaya('https://push/galat')).toBeNull();
  });

  it('setelah masuk, langganan browser milik akun lain dicabut', async () => {
    const lain = langganan('https://push/akun-lain');
    await lepasJikaBukanMilikSaya(lain);
    expect(lain.unsubscribe).toHaveBeenCalledOnce();
  });

  it('langganan milik sendiri, atau yang statusnya belum diketahui, tidak dicabut', async () => {
    const sendiri = langganan('https://push/milik-saya');
    const galat = langganan('https://push/galat');
    await lepasJikaBukanMilikSaya(sendiri);
    await lepasJikaBukanMilikSaya(galat);
    await lepasJikaBukanMilikSaya(null);
    expect(sendiri.unsubscribe).not.toHaveBeenCalled();
    expect(galat.unsubscribe).not.toHaveBeenCalled();
  });

  it('tetap melepaskan langganan browser jika permintaan ke server gagal saat keluar', async () => {
    const perangkat = langganan('https://push/milik-saya');
    vi.stubGlobal('window', { isSecureContext: true, PushManager: {}, Notification: {} });
    vi.stubGlobal('navigator', {
      serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => perangkat } }) },
    });
    try {
      await expect(nonaktifkanPush()).resolves.toBeUndefined();
      expect(perangkat.unsubscribe).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
