// UC-04 Mengelola Profil: aturan isian dan akses Supabase.
// Data dibaca dan Nama disimpan lewat fungsi di database/sql/uc04_kelola_profil.sql.
import { supabase } from '../supabase';
import type { HasilProfil, HasilSimpanNama, Profil } from './types';

export const PANJANG_MAKSIMAL_NAMA = 100;

// tekanMenuProfil() -> profil = ambilProfil()
export async function ambilProfil(): Promise<HasilProfil> {
  if (!supabase) return { status: 'galat', pesan: 'Konfigurasi Supabase belum tersedia.' };
  const pesan = 'Profil belum bisa dimuat. Coba lagi beberapa saat lagi.';
  try {
    const { data: { user }, error: galatAkun } = await supabase.auth.getUser();
    if (galatAkun?.name === 'AuthRetryableFetchError') return { status: 'galat', pesan };
    if (!user) return { status: 'belum-masuk' };
    const { data, error } = await supabase.rpc('ambil_profil_uc04');
    return error || !data ? { status: 'galat', pesan } : { status: 'ok', profil: data as Profil };
  } catch {
    return { status: 'galat', pesan };
  }
}

// validasiNama(): alternate 1, Nama tidak boleh kosong.
export function periksaNama(nama: string): string | null {
  const dirapikan = nama.trim();
  if (!dirapikan) return 'Nama wajib diisi.';
  if ([...dirapikan].length > PANJANG_MAKSIMAL_NAMA) return `Nama maksimal ${PANJANG_MAKSIMAL_NAMA} karakter.`;
  return null;
}

// tekanTombolSimpan(nama) -> simpanNama(nama)
export async function simpanNama(nama: string): Promise<HasilSimpanNama> {
  const galat = periksaNama(nama);
  if (galat) return { status: 'galat', pesan: galat };
  if (!supabase) return { status: 'galat', pesan: 'Konfigurasi Supabase belum tersedia.' };
  const pesan = 'Nama belum bisa disimpan. Coba lagi beberapa saat lagi.';
  try {
    const { data, error } = await supabase.rpc('ubah_nama_uc04', { p_nama: nama.trim() });
    return error || typeof data !== 'string' || !data ? { status: 'galat', pesan } : { status: 'ok', nama: data };
  } catch {
    return { status: 'galat', pesan };
  }
}

export function namaPeran(peran: Profil['peran']): string {
  return peran === 'petugas' ? 'Petugas Pos Drop-off' : 'Pengguna';
}
