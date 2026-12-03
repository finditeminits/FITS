// UC-11 Menerima Penyerahan Barang Temuan: kontrak data halaman dan repository.

// Satu baris dari fungsi ambil_menunggu_penyerahan_uc11 (database/sql/uc11_02_penerimaan_barang.sql)
export type PenyerahanMenunggu = {
  id: string;
  nomor_laporan: string;
  barang_nama: string;
  barang_kategori: string;
  lokasi: string;
  created_at: string;
  batas_penyerahan: string | null;
  pos_drop_off: string | null;
  menunggu_ganti_pertanyaan: boolean;
};

export type StatusPertanyaan = 'Draf' | 'Diganti' | 'Tervalidasi' | 'Aktif';

export type PertanyaanValidasi = {
  id: string;
  urutan: number;
  teks: string;
  jawaban_rahasia: string; // hanya terlihat Petugas
  status: StatusPertanyaan;
};

export type PosDropOff = { id: string; nama: string };

// Hasil fungsi ambil_penerimaan_uc11
export type DataPenerimaan = {
  id: string;
  nomor_laporan: string;
  barang_nama: string;
  barang_kategori: string;
  deskripsi: string;
  lokasi: string;
  tanggal_penemuan: string;
  foto_barang: string | null;
  status_laporan: string;
  created_at: string;
  batas_penyerahan: string | null;
  id_pos_drop_off: string | null;
  pos_drop_off: string | null;
  penemu_nama: string;
  pertanyaan: PertanyaanValidasi[];
  daftar_pos: PosDropOff[];
  url_foto?: string | null;
};

// Hasil fungsi ambil_pertanyaan_penemu_uc11 (halaman penemu)
export type PertanyaanPenemu = {
  id: string;
  nomor_laporan: string;
  barang_nama: string;
  status_laporan: string;
  pertanyaan: { id: string; urutan: number; teks: string; status: StatusPertanyaan }[];
};
