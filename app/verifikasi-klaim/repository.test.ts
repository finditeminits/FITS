import { describe, expect, it } from 'vitest';
import { alamatVerifikasi, daftarKlaimSebarang, PILIHAN_BUKTI_PENGUAT, teksKonfirmasi } from './repository';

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

describe('UC-15 konfirmasi sebelum keputusan disimpan (F-4)', () => {
  it('Cocok menyebut nomor klaim dan klaim lain yang akan ditolak', () => {
    const teks = teksKonfirmasi('Cocok', 'KL-20261207-0001', 2);
    expect(teks).toContain('KL-20261207-0001');
    expect(teks).toContain('Cocok');
    expect(teks).toMatch(/2 klaim lain .* ditolak/);
  });
  it('Cocok tanpa klaim lain tidak menyebut penolakan klaim lain', () => {
    expect(teksKonfirmasi('Cocok', 'KL-1', 0)).not.toMatch(/klaim lain/);
  });
  it('Tidak Cocok memberi tahu bahwa pengklaim akan menerima hasilnya', () => {
    expect(teksKonfirmasi('Tidak Cocok', 'KL-1', 0)).toMatch(/Tidak Cocok/);
  });
});

describe('UC-15 Halaman Verifikasi Klaim dibuka dari Halaman Petugas (F-1)', () => {
  it('alamat detail memakai id klaim', () => {
    expect(alamatVerifikasi('a b')).toBe('/verifikasi-klaim?id=a%20b');
  });
});
