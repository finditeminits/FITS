import { describe, expect, it } from 'vitest';
import { adaMenungguGanti, bisaDiterima, lewatBatas, periksaCatatanIsi } from './repository';
import type { DataPenerimaan, StatusPertanyaan } from './types';

function laporan(status: string, pertanyaan: StatusPertanyaan[]): DataPenerimaan {
  return {
    id: 'l1', nomor_laporan: 'LT-1', barang_nama: 'Dompet', barang_kategori: 'Dompet/KTP', deskripsi: '', lokasi: 'DSI',
    tanggal_penemuan: '2026-12-01', foto_barang: null, status_laporan: status, created_at: '2026-12-01T00:00:00Z',
    batas_penyerahan: null, id_pos_drop_off: 'p1', pos_drop_off: 'Pos SKK', penemu_nama: 'Nina', daftar_pos: [],
    pertanyaan: pertanyaan.map((s, i) => ({ id: 'q' + i, urutan: i + 1, teks: 'T', jawaban_rahasia: 'J', status: s })),
  };
}

describe('UC-11 Menerima Penyerahan Barang Temuan', () => {
  it('Terima Barang hanya untuk dua pertanyaan Draf pada laporan Menunggu Penyerahan', () => {
    expect(bisaDiterima(laporan('Menunggu Penyerahan', ['Draf', 'Draf']))).toBe(true);
    expect(bisaDiterima(laporan('Menunggu Penyerahan', ['Draf', 'Diganti']))).toBe(false);
    expect(bisaDiterima(laporan('Menunggu Penyerahan', ['Draf']))).toBe(false);
    expect(bisaDiterima(laporan('Tersedia', ['Tervalidasi', 'Tervalidasi']))).toBe(false);
  });

  it('adaMenungguGanti true selama ada pertanyaan Diganti', () => {
    expect(adaMenungguGanti(laporan('Menunggu Penyerahan', ['Draf', 'Diganti']).pertanyaan)).toBe(true);
    expect(adaMenungguGanti(laporan('Menunggu Penyerahan', ['Draf', 'Draf']).pertanyaan)).toBe(false);
    expect(adaMenungguGanti([])).toBe(false);
  });

  it('menolak penerimaan tanpa Pos Drop-off atau setelah batas waktu', () => {
    const data = laporan('Menunggu Penyerahan', ['Draf', 'Draf']);
    const sekarang = new Date('2026-12-08T10:00:00Z');
    expect(bisaDiterima({ ...data, id_pos_drop_off: null }, sekarang)).toBe(false);
    expect(bisaDiterima({ ...data, batas_penyerahan: '2026-12-08T10:00:00Z' }, sekarang)).toBe(false);
    expect(bisaDiterima({ ...data, batas_penyerahan: '2026-12-08T10:00:01Z' }, sekarang)).toBe(true);
  });

  it('catatan isi Barang wajib', () => {
    expect(periksaCatatanIsi('  ')).toMatch(/catatan isi/);
    expect(periksaCatatanIsi('Dompet berisi KTM')).toBeNull();
  });
});

describe('UC-11 batas penyerahan 24 jam (F-6)', () => {
  const sekarang = new Date('2026-12-07T10:00:00Z');
  it('lewat batas bila waktu sekarang sudah melewati batas', () => {
    expect(lewatBatas('2026-12-07T09:59:00Z', sekarang)).toBe(true);
    expect(lewatBatas('2026-12-07T10:00:00Z', sekarang)).toBe(true);
  });
  it('belum lewat bila batas masih di depan atau tidak ada', () => {
    expect(lewatBatas('2026-12-08T09:00:00Z', sekarang)).toBe(false);
    expect(lewatBatas(null, sekarang)).toBe(false);
  });
});
