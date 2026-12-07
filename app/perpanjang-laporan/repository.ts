// UC-10 Memperpanjang Laporan: akses Supabase.
// Semua aturan (pemilik, Aktif, sisa 0-3 hari, durasi 7/14/30) diperiksa ulang oleh fungsi
// perpanjang_laporan_uc10 di database, dan update + riwayat terjadi dalam satu transaksi.
import { supabase } from '../supabase';
import type { HasilPerpanjang, LaporanPerpanjangan, PilihanDurasi } from './types';

export const DURASI_PERPANJANGAN = [7, 14, 30];

export async function ambilLaporan(id: string): Promise<LaporanPerpanjangan | null | 'belum-masuk'> {
  if (!supabase) throw new Error('Laporan belum bisa dimuat.');
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'belum-masuk';
  const { data, error } = await supabase.rpc('ambil_perpanjangan_uc10', { p_id: id });
  if (error) throw new Error('Laporan belum bisa dimuat.');
  return (data ?? null) as LaporanPerpanjangan | null;
}

// Tombol Perpanjang hanya tersedia untuk laporan Aktif yang tinggal 0-3 hari.
export function bolehDiperpanjang(laporan: LaporanPerpanjangan): boolean {
  return laporan.status_laporan === 'Aktif' && laporan.sisa_hari != null
    && laporan.sisa_hari >= 0 && laporan.sisa_hari <= 3;
}

// Tanggal kadaluarsa baru untuk tiap pilihan durasi, ditampilkan sebelum konfirmasi.
export function pilihanDurasi(laporan: LaporanPerpanjangan): PilihanDurasi[] {
  return DURASI_PERPANJANGAN.map((hari) => {
    const baru = new Date(`${laporan.tanggal_kadaluarsa}T00:00:00Z`);
    baru.setUTCDate(baru.getUTCDate() + hari);
    return { hari, tanggalBaru: formatTanggal(baru.toISOString().slice(0, 10)) };
  });
}

// tekanTombolKonfirmasi(durasiHari, catatan) -> perpanjang(durasiHari, catatan)
export async function perpanjang(id: string, durasi: number, catatan: string): Promise<HasilPerpanjang> {
  if (!supabase) return { status: 'galat', pesan: 'Konfigurasi Supabase belum tersedia.' };
  if (!DURASI_PERPANJANGAN.includes(durasi)) return { status: 'galat', pesan: 'Pilih durasi perpanjangan.' };
  const pesanGagal = 'Perpanjangan belum bisa disimpan. Coba lagi.';
  try {
    const { data, error } = await supabase.rpc('perpanjang_laporan_uc10', { p_id: id, p_durasi: durasi, p_catatan: catatan.trim() || null });
    if (error) return { status: 'galat', pesan: error.code === 'P0001' ? error.message : pesanGagal };
    if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { status: 'galat', pesan: pesanGagal };
    return { status: 'berhasil', tanggalBaru: formatTanggal(data) };
  } catch {
    return { status: 'galat', pesan: pesanGagal };
  }
}

export function formatTanggal(nilai: string): string {
  return new Date(`${nilai.slice(0, 10)}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

// RPC menolak laporan yang sudah lewat tanggal: 'Laporan sudah kadaluarsa, buat laporan baru'.
export function isGalatKadaluarsa(pesan: string): boolean {
  return /^Laporan sudah kadaluarsa\b/i.test(pesan);
}

export function urlDetailLaporan(id: string): string {
  return `/laporan/${id}?jenis=Kehilangan`;
}

export function urlSetelahPerpanjang(id: string, tanggalBaru: string): string {
  return `${urlDetailLaporan(id)}&diperpanjang=${encodeURIComponent(tanggalBaru)}`;
}

export function urlSetelahKadaluarsa(id: string): string {
  return `${urlDetailLaporan(id)}&perpanjang=kadaluarsa`;
}
