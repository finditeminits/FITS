import { describe, expect, test } from 'vitest';
import { validasiDataHilang, validasiDataTemuan, validasiLokasiHilang, validasiLokasiTemuan, validasiPertanyaanTemuan } from './validasi-pelaporan';

describe('validasi UC-05', () => {
  test('tiap isian wajib yang kosong diberi pesan', () => {
    expect(Object.keys(validasiDataHilang({ barang: ' ', kategori: '', deskripsi: '' })).sort()).toEqual(['barang', 'deskripsi', 'kategori']);
    expect(validasiDataHilang({ barang: 'Dompet', kategori: 'Dompet/KTP', deskripsi: 'Coklat' })).toEqual({});
  });
  test('lokasi: butuh minimal satu lokasi atau isian lokasi baru', () => {
    expect(validasiLokasiHilang({ jumlahLokasi: 0, lokasiBaru: '', lokasiLain: false })).toHaveProperty('lokasi');
    expect(validasiLokasiHilang({ jumlahLokasi: 0, lokasiBaru: 'DSI', lokasiLain: true })).toEqual({});
    expect(validasiLokasiHilang({ jumlahLokasi: 1, lokasiBaru: '', lokasiLain: false })).toEqual({});
    expect(validasiLokasiHilang({ jumlahLokasi: 1, lokasiBaru: '', lokasiLain: true })).toHaveProperty('lokasi');
  });
});

describe('validasi UC-07', () => {
  const lengkap = { nama: 'Dompet', kategori: 'Dompet/KTP', foto: true, tanggal: '2026-01-01' };
  test('semua isian langkah 1 kosong ditandai', () => {
    expect(Object.keys(validasiDataTemuan({ nama: '', kategori: '', foto: false, tanggal: '' })).sort())
      .toEqual(['foto', 'kategori', 'nama', 'tanggal']);
    expect(validasiDataTemuan(lengkap)).toEqual({});
  });
  test('lokasi wajib', () => {
    expect(validasiLokasiTemuan(' ')).toHaveProperty('lokasi');
    expect(validasiLokasiTemuan('DSI')).toEqual({});
  });
  test('pilihan Lokasi lain membutuhkan nama lokasi', () => {
    expect(validasiLokasiTemuan('   ', true)).toEqual({ lokasi: 'Isi nama gedung atau area tempat barang ditemukan.' });
    expect(validasiLokasiTemuan('Lobi Gedung Rektorat', true)).toEqual({});
  });
  test('tiap pertanyaan dan jawaban kosong ditandai per indeks', () => {
    expect(Object.keys(validasiPertanyaanTemuan(['a', ''], ['', 'b'])).sort()).toEqual(['jawaban1', 'pertanyaan2']);
    expect(validasiPertanyaanTemuan(['a', 'b'], ['c', 'd'])).toEqual({});
  });
});
