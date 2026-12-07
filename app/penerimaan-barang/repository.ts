// UC-11 Menerima Penyerahan Barang Temuan: akses Supabase.
// Jawaban rahasia hanya dikembalikan fungsi database khusus Petugas. Semua perubahan diperiksa ulang
// dan dijalankan dalam satu transaksi oleh fungsi di database/sql/uc11_02_penerimaan_barang.sql.
import { supabase } from '../supabase';
import type { DataPenerimaan, PenyerahanMenunggu, PertanyaanPenemu, PertanyaanValidasi } from './types';

// Pemeriksaan tatap muka bisa lebih dari 5 menit; tautan Foto Barang harus tetap bisa dibuka sampai selesai.
const MASA_TAUTAN_DETIK = 60 * 60;

// Halaman Petugas: daftar Laporan Temuan berstatus Menunggu Penyerahan.
export async function ambilMenungguPenyerahan(): Promise<PenyerahanMenunggu[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('ambil_menunggu_penyerahan_uc11');
  if (error) throw error;
  return (data ?? []) as PenyerahanMenunggu[];
}

// pilihLaporanTemuan(laporan) -> tampilkan Halaman Penerimaan Barang (Foto Barang, Lokasi, waktu pelaporan)
export async function ambilPenerimaan(id: string): Promise<DataPenerimaan | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('ambil_penerimaan_uc11', { p_id: id });
  if (error) throw error;
  const laporan = data as DataPenerimaan | null;
  if (!laporan) return null;
  // Foto Barang ada di bucket privat; Petugas membukanya lewat tautan sementara.
  if (!laporan.foto_barang) return { ...laporan, url_foto: null };
  if (/^(\/|https?:\/\/)/i.test(laporan.foto_barang)) return { ...laporan, url_foto: laporan.foto_barang };
  const { data: tautan } = await supabase.storage.from('foto-temuan').createSignedUrl(laporan.foto_barang, MASA_TAUTAN_DETIK);
  return { ...laporan, url_foto: tautan?.signedUrl ?? null };
}

// Alternate 1: ubahPosDropOff(pos)
export async function gantiPos(id: string, idPos: string): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const { error } = await supabase.rpc('ganti_pos_uc11', { p_id: id, p_id_pos: idPos });
  return error ? error.message : null;
}

// Alternate 3: tekanTombolMintaGantiPertanyaan(pertanyaan)
export async function mintaGantiPertanyaan(idPertanyaan: string): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const { error } = await supabase.rpc('minta_ganti_pertanyaan_uc11', { p_id_pertanyaan: idPertanyaan });
  return error ? error.message : null;
}

export function periksaCatatanIsi(catatan: string): string | null {
  return catatan.trim() ? null : 'Isi catatan isi Barang terlebih dahulu.';
}

// Alternate 2: tekanTombolTolakPenerimaan(alasan) -> status tetap Menunggu Penyerahan, tercatat di Riwayat Status
export async function tolakPenerimaan(id: string, alasan: string): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const { error } = await supabase.rpc('tolak_penerimaan_uc11', { p_id: id, p_alasan: alasan.trim() || null });
  return error ? error.message : null;
}

// Alternate 3: masih ada pertanyaan yang menunggu diganti penemu (status Diganti)
export function adaMenungguGanti(pertanyaan: PertanyaanValidasi[]): boolean {
  return pertanyaan.some((p) => p.status === 'Diganti');
}

export function bisaDiterima(laporan: DataPenerimaan, sekarang = new Date()): boolean {
  return laporan.status_laporan === 'Menunggu Penyerahan'
    && !!laporan.id_pos_drop_off
    && !lewatBatas(laporan.batas_penyerahan, sekarang)
    && laporan.pertanyaan.length === 2
    && laporan.pertanyaan.every((p) => p.status === 'Draf');
}

// tekanTombolTerimaBarang(catatanIsi) -> simpanPenerimaan() -> validasiPertanyaan() -> ubahStatus(Tersedia)
export async function terimaBarang(id: string, catatanIsi: string): Promise<{ nomor: string } | { galat: string }> {
  if (!supabase) return { galat: 'Konfigurasi Supabase belum tersedia.' };
  const galat = periksaCatatanIsi(catatanIsi);
  if (galat) return { galat };
  const { data, error } = await supabase.rpc('terima_barang_uc11', { p_id: id, p_catatan_isi: catatanIsi.trim() });
  if (error) return { galat: error.message };
  if (typeof data !== 'string' || !data) return { galat: 'Hasil penerimaan belum bisa dipastikan. Periksa status laporan.' };
  return { nomor: data };
}

// Penemu: pertanyaan laporannya sendiri yang diminta Petugas untuk diganti.
export async function ambilPertanyaanPenemu(idLaporan: string): Promise<PertanyaanPenemu | null | 'belum-masuk'> {
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'belum-masuk';
  const { data, error } = await supabase.rpc('ambil_pertanyaan_penemu_uc11', { p_id_laporan: idLaporan });
  if (error) throw error;
  return (data ?? null) as PertanyaanPenemu | null;
}

export async function gantiPertanyaan(idPertanyaan: string, teks: string, jawaban: string): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  if (!teks.trim() || !jawaban.trim()) return 'Isi pertanyaan dan jawabannya.';
  const { error } = await supabase.rpc('ganti_pertanyaan_uc11', { p_id_pertanyaan: idPertanyaan, p_teks: teks.trim(), p_jawaban: jawaban.trim() });
  return error ? error.message : null;
}

// F-6: batas penyerahan 24 jam sejak laporan dibuat (UC-07). Lewat batas, laporan akan dibatalkan otomatis.
export function lewatBatas(batas: string | null, sekarang: Date = new Date()): boolean {
  return !!batas && new Date(batas).getTime() <= sekarang.getTime();
}

export function waktuWIB(nilai: string): string {
  return new Date(nilai).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
}
