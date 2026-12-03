// UC-04 Mengelola Profil: aturan isian dan akses Supabase.
// Data dibaca dan Nama disimpan lewat fungsi di database/sql/uc04_kelola_profil.sql.
import { supabase } from '../supabase';
import type { HasilProfil, Profil } from './types';

export const PANJANG_MAKSIMAL_NAMA = 100;

// tekanMenuProfil() -> profil = ambilProfil()
export async function ambilProfil(): Promise<HasilProfil> {
  if (!supabase) return { status: 'galat', pesan: 'Konfigurasi Supabase belum tersedia.' };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { status: 'belum-masuk' };
  const { data, error } = await supabase.rpc('ambil_profil_uc04');
  if (error || !data) return { status: 'galat', pesan: 'Profil belum bisa dimuat' + (error ? ': ' + error.message : '.') };
  return { status: 'ok', profil: data as Profil };
}

// validasiNama(): alternate 1, Nama tidak boleh kosong.
export function periksaNama(nama: string): string | null {
  if (!nama.trim()) return 'Nama wajib diisi.';
  if (nama.trim().length > PANJANG_MAKSIMAL_NAMA) return `Nama maksimal ${PANJANG_MAKSIMAL_NAMA} karakter.`;
  return null;
}

// tekanTombolSimpan(nama) -> simpanNama(nama)
// Nama juga disimpan di data akun Supabase Auth supaya sapaan di Beranda ikut berubah.
export async function simpanNama(nama: string): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const galat = periksaNama(nama);
  if (galat) return galat;
  const { data, error } = await supabase.rpc('ubah_nama_uc04', { p_nama: nama.trim() });
  if (error) return 'Nama belum tersimpan: ' + error.message;
  await supabase.auth.updateUser({ data: { nama: String(data) } });
  return null;
}

export function namaPeran(peran: Profil['peran']): string {
  return peran === 'petugas' ? 'Petugas Pos Drop-off' : 'Pengguna';
}
