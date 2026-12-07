import { describe, expect, it } from 'vitest';
import { daftarKlaimSebarang, PILIHAN_BUKTI_PENGUAT } from './repository';

const klaim = (id: string) => ({ id, nomor_pengajuan: 'KL-' + id, pengaju_nama: 'Nama ' + id, waktu_pengajuan: '2026-01-01T00:00:00Z' });

describe('UC-15 bukti fisik penguat', () => {
  it('teks ketiga sesuai spesifikasi', () => {
    expect(PILIHAN_BUKTI_PENGUAT[2]).toBe('Nama pengaju tertera pada kartu di dalam dompet.');
    expect(PILIHAN_BUKTI_PENGUAT).toHaveLength(3);
  });
});

describe('UC-15 klaim diajukan atas barang yang sama', () => {
  it('mengembalikan daftar bila klaim Diajukan lebih dari satu', () => {
    const d = [klaim('a'), klaim('b')];
    expect(daftarKlaimSebarang({ klaim_diajukan: d })).toEqual(d);
  });
  it('null bila hanya satu klaim', () => {
    expect(daftarKlaimSebarang({ klaim_diajukan: [klaim('a')] })).toBeNull();
  });
  it('null bila klaim_diajukan tidak ada (SQL belum diterapkan) atau kosong', () => {
    expect(daftarKlaimSebarang({})).toBeNull();
    expect(daftarKlaimSebarang({ klaim_diajukan: [] })).toBeNull();
  });
});
