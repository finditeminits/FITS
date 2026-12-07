import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

function muatWorker() {
  const handler: Record<string, (event: object) => void> = {};
  const tampilkan = vi.fn().mockResolvedValue(undefined);
  const bukaHalaman = vi.fn().mockResolvedValue(undefined);
  const cariTab = vi.fn().mockResolvedValue([]);
  runInNewContext(readFileSync(new URL('../../public/fitspush.js', import.meta.url), 'utf8'), {
    URL,
    encodeURIComponent,
    self: {
      addEventListener: (jenis: string, tangani: (event: object) => void) => { handler[jenis] = tangani; },
      registration: { showNotification: tampilkan },
      clients: { openWindow: bukaHalaman, matchAll: cariTab },
      location: { origin: 'https://fits.example.test' },
    },
  });
  async function kirim(jenis: string, event: object) {
    let selesai: Promise<unknown> | undefined;
    handler[jenis]({ ...event, waitUntil: (janji: Promise<unknown>) => { selesai = janji; } });
    await selesai;
  }
  return { tampilkan, bukaHalaman, cariTab, kirim };
}

describe('Service worker notifikasi UC-09', () => {
  it('tetap menampilkan notifikasi umum jika payload bukan JSON', async () => {
    const worker = muatWorker();
    await worker.kirim('push', { data: { json() { throw new SyntaxError('JSON tidak valid'); } } });
    expect(worker.tampilkan).toHaveBeenCalledWith('FITS', expect.objectContaining({ tag: 'fits' }));
  });

  it('memberi tag laporan dan menggunakan tab yang sudah terbuka', async () => {
    const worker = muatWorker();
    const fokus = vi.fn();
    const tutup = vi.fn();
    worker.cariTab.mockResolvedValue([{ url: 'https://fits.example.test/notifikasi?buka=qa%201', focus: fokus }]);
    await worker.kirim('push', { data: { json: () => ({ id: 'qa 1' }) } });
    await worker.kirim('notificationclick', { notification: { data: { id: 'qa 1' }, close: tutup } });
    expect(worker.tampilkan).toHaveBeenCalledWith('FITS', expect.objectContaining({ tag: 'qa 1' }));
    expect(tutup).toHaveBeenCalledOnce();
    expect(fokus).toHaveBeenCalledOnce();
    expect(worker.bukaHalaman).not.toHaveBeenCalled();
  });

  it('membuka tautan untuk notifikasi yang dipilih dari luar aplikasi', async () => {
    const worker = muatWorker();
    const id = '00000000-0000-0000-0000-000000000001';
    await worker.kirim('notificationclick', { notification: { data: { id }, close: vi.fn() } });
    expect(worker.bukaHalaman).toHaveBeenCalledWith(`https://fits.example.test/notifikasi?buka=${id}`);
  });
});
