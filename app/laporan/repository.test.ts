import { describe, expect, it } from 'vitest';
import { isKadaluarsa, isMendekatiKadaluarsa, keadaanDaftarLaporan } from './repository';

describe('UC-08 peringatan masa aktif', () => {
  it.each(['Selesai', 'Batal'])('tidak menampilkan peringatan untuk laporan %s ketika tanggal lamanya telah lewat', (status_laporan) => {
    const laporan = { jenis: 'Kehilangan' as const, status_laporan, sisa_hari: -1 };
    expect(isKadaluarsa(laporan)).toBe(false);
    expect(isMendekatiKadaluarsa(laporan)).toBe(false);
  });

  it('membedakan hari terakhir dari hari setelah batas masa aktif', () => {
    const laporan = { jenis: 'Kehilangan' as const, status_laporan: 'Aktif', sisa_hari: 0 };
    expect(isMendekatiKadaluarsa(laporan)).toBe(true);
    expect(isKadaluarsa(laporan)).toBe(false);
    expect(isKadaluarsa({ ...laporan, sisa_hari: -1 })).toBe(true);
  });
});

describe('UC-08 keadaan daftar Laporan Saya', () => {
  it('menampilkan daftar bila ada laporan yang tampil', () => {
    expect(keadaanDaftarLaporan({ jumlahTampil: 2, jumlahTotal: 5, jenis: 'Semua', status: 'Semua' })).toBe('ada');
  });

  it('keadaan kosong dengan pintasan bila pengguna belum punya laporan sama sekali', () => {
    expect(keadaanDaftarLaporan({ jumlahTampil: 0, jumlahTotal: 0, jenis: 'Semua', status: 'Semua' })).toBe('belum-punya');
  });

  it('pesan saringan bila punya laporan tetapi saringan tidak menghasilkan apa pun', () => {
    expect(keadaanDaftarLaporan({ jumlahTampil: 0, jumlahTotal: 3, jenis: 'Temuan', status: 'Semua' })).toBe('saringan-kosong');
    expect(keadaanDaftarLaporan({ jumlahTampil: 0, jumlahTotal: 3, jenis: 'Semua', status: 'Batal' })).toBe('saringan-kosong');
  });

  it('saringan aktif tanpa hasil dan total belum diketahui dianggap saringan kosong', () => {
    expect(keadaanDaftarLaporan({ jumlahTampil: 0, jumlahTotal: null, jenis: 'Kehilangan', status: 'Semua' })).toBe('saringan-kosong');
  });

  it('tanpa saringan dan tanpa hasil dianggap belum punya laporan', () => {
    expect(keadaanDaftarLaporan({ jumlahTampil: 0, jumlahTotal: null, jenis: 'Semua', status: 'Semua' })).toBe('belum-punya');
  });
});
