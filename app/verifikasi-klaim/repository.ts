// UC-15 Memverifikasi Klaim Barang: akses Supabase.
// Jawaban rahasia penemu tidak bisa dibaca langsung; hanya fungsi database khusus Petugas yang mengembalikannya.
import { supabase } from '../supabase';
import type { AksesPetugas, DataVerifikasi, KlaimDiajukan, KlaimSebarang } from './types';

// Pemeriksaan tatap muka bisa lebih dari 5 menit; tautan Bukti Pendukung harus tetap bisa dibuka sampai selesai.
const MASA_TAUTAN_DETIK = 60 * 60;

export const PILIHAN_BUKTI_PENGUAT = [
  'Peragaan buka kunci perangkat elektronik.',
  'Anak kunci sesuai dengan Barang.',
  'Nama pengaju tertera pada kartu di dalam dompet.',
];

export function periksaNamaKtm(namaKtm: string, namaPengaju: string): string | null {
  const rapikan = (nama: string) => nama.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!rapikan(namaKtm)) return 'Isi nama yang tertulis pada KTM pengklaim.';
  if (rapikan(namaKtm) !== rapikan(namaPengaju)) return 'Nama pada KTM tidak sesuai. Tunda verifikasi sampai pengklaim membawa identitas yang sesuai.';
  return null;
}

// Alt UC-15: beberapa Pengguna mengklaim Barang yang sama. Tampil hanya bila klaim Diajukan lebih dari satu;
// null bila kunci klaim_diajukan belum ada di respons (SQL belum diterapkan) sehingga halaman memakai klaim_lain.
export function daftarKlaimSebarang(data: { klaim_diajukan?: KlaimSebarang[] }): KlaimSebarang[] | null {
  const daftar = data.klaim_diajukan;
  return daftar && daftar.length > 1 ? daftar : null;
}

// F-4: keputusan tidak bisa dibatalkan, jadi Petugas diminta memastikan dulu.
export function teksKonfirmasi(hasil: 'Cocok' | 'Tidak Cocok', nomorKlaim: string, jumlahKlaimLain: number): string {
  if (hasil === 'Tidak Cocok') return `Nyatakan klaim ${nomorKlaim} Tidak Cocok? Pengklaim akan diberi tahu bahwa klaimnya ditolak.`;
  const lain = jumlahKlaimLain > 0 ? ` ${jumlahKlaimLain} klaim lain untuk barang ini akan otomatis ditolak.` : '';
  return `Nyatakan klaim ${nomorKlaim} Cocok? Barang menjadi Diklaim dan pengklaim diberi tahu.${lain} Keputusan tidak bisa dibatalkan.`;
}

// F-1: Halaman Verifikasi Klaim dibuka untuk satu klaim dari Halaman Petugas.
export function alamatVerifikasi(idKlaim: string): string {
  return `/verifikasi-klaim?id=${encodeURIComponent(idKlaim)}`;
}

export async function cekPetugas(): Promise<AksesPetugas> {
  if (!supabase) return 'tanpa-konfigurasi';
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'belum-masuk';
  const { data, error } = await supabase.rpc('is_petugas');
  if (error) return 'gagal';
  return data ? 'petugas' : 'bukan-petugas';
}

export async function ambilKlaimDiajukan(): Promise<KlaimDiajukan[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('ambil_klaim_diajukan_uc15');
  if (error) throw error;
  return (data ?? []) as KlaimDiajukan[];
}

// isiNomorPengajuanKlaim(nomor) -> cariByNomor(nomor)
export async function cariKlaim(nomor: string): Promise<string | null> {
  if (!supabase || !nomor.trim()) return null;
  const { data, error } = await supabase.rpc('cari_klaim_uc15', { p_nomor: nomor.trim() });
  if (error) throw error;
  return (data as string | null) ?? null;
}

export async function ambilVerifikasi(id: string): Promise<DataVerifikasi | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('ambil_verifikasi_klaim_uc15', { p_id: id });
  if (error) throw error;
  const klaim = data as DataVerifikasi | null;
  if (!klaim) return null;

  const paths = klaim.bukti.map(bukti => bukti.path_storage).filter(Boolean);
  if (paths.length === 0) return klaim;
  const { data: tautan } = await supabase.storage.from('bukti-klaim').createSignedUrls(paths, MASA_TAUTAN_DETIK);
  const urlPerBerkas = new Map(tautan?.map(item => [item.path, item.signedUrl]));
  return { ...klaim, bukti: klaim.bukti.map(bukti => ({ ...bukti, url: urlPerBerkas.get(bukti.path_storage) ?? undefined })) };
}

// nyatakanCocok(petugas, buktiPenguat) / nyatakanTidakCocok(petugas); semua perubahan dalam satu transaksi di database.
export async function putuskanKlaim(id: string, hasil: 'Cocok' | 'Tidak Cocok', namaKtm: string, buktiPenguat: string[]): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const nama = namaKtm.trim();
  if (!nama) return 'Isi nama yang tertulis pada KTM pengklaim.';
  const { error } = await supabase.rpc('putuskan_klaim_uc15', {
    p_id: id, p_hasil: hasil, p_nama_ktm: nama,
    p_bukti_penguat: buktiPenguat.filter((b) => PILIHAN_BUKTI_PENGUAT.includes(b)),
  });
  return error ? error.message : null;
}
