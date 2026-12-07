// UC-01 Daftar ke Akun FITS: aturan isian dan akses Supabase.
// Akun dibuat lewat Supabase Auth. Nama dan NRP ikut dikirim sebagai data pendaftaran,
// lalu trigger buat_profil_uc01 (database/sql/uc01_daftar_akun.sql) membuat baris profil.
import { supabase } from '../supabase';
import type { GalatIsian, HasilDaftar, IsianDaftar } from './types';

export const PANJANG_MINIMAL_SANDI = 8;
// Email ITS: berdomain its.ac.id, termasuk subdomainnya seperti student.its.ac.id (FR-01, UC-01/02/03).
// Login dan pemulihan juga dipakai akun petugas yang dibuat pengelola.
const POLA_EMAIL_ITS = /^[^@\s]+@([a-z0-9-]+\.)*its\.ac\.id$/i;
export const PESAN_EMAIL_ITS = 'FITS hanya menerima email ITS (berdomain its.ac.id, misalnya @student.its.ac.id).';
const POLA_NRP = /^[0-9]{10}$/;

export function isEmailITS(email: string): boolean {
  return POLA_EMAIL_ITS.test(email.trim());
}

export function isKataSandiValid(kataSandi: string, ulangan: string): boolean {
  return kataSandi.length >= PANJANG_MINIMAL_SANDI && kataSandi === ulangan;
}

// periksaKelengkapan() lalu pemeriksaan format, urut seperti sequence diagram UC-01.
export function periksaIsian(isian: IsianDaftar): GalatIsian {
  const galat: GalatIsian = {};
  if (!isian.nama.trim()) galat.nama = 'Nama wajib diisi.';
  if (!isian.nrp.trim()) galat.nrp = 'NRP wajib diisi.';
  if (!isian.email.trim()) galat.email = 'Email ITS wajib diisi.';
  if (!isian.kataSandi) galat.kataSandi = 'Kata sandi wajib diisi.';
  if (!isian.ulangan) galat.ulangan = 'Ulangi kata sandi wajib diisi.';
  if (Object.keys(galat).length) return galat;

  if (!POLA_NRP.test(isian.nrp.trim())) galat.nrp = 'NRP harus 10 digit angka.';
  if (!isEmailITS(isian.email)) galat.email = PESAN_EMAIL_ITS;
  else if (!galat.nrp && isian.email.trim().toLowerCase() !== `${isian.nrp.trim()}@student.its.ac.id`) {
    galat.email = 'Gunakan email NRP@student.its.ac.id yang sesuai dengan NRP kamu.';
  }
  if (!isKataSandiValid(isian.kataSandi, isian.ulangan)) {
    if (isian.kataSandi.length < PANJANG_MINIMAL_SANDI) {
      galat.kataSandi = `Kata sandi belum memenuhi ketentuan panjang minimal (${PANJANG_MINIMAL_SANDI} karakter).`;
    }
    if (isian.kataSandi !== isian.ulangan) galat.ulangan = 'Ulangan kata sandi harus sama.';
  }
  return galat;
}

// Tautan verifikasi di email mengarah ke halaman ini.
function alamatVerifikasi(): string {
  // Callback ini terdaftar di Supabase. Next.js meneruskan ke halaman verifikasi.
  return `${window.location.origin}/uc01/terverifikasi`;
}

export function bacaTautanVerifikasi(alamat: URL) {
  const fragmen = new URLSearchParams(alamat.hash.slice(1));
  const adaGalat = ['error', 'error_code', 'error_description'].some(kunci =>
    fragmen.has(kunci) || alamat.searchParams.has(kunci),
  );
  const access_token = fragmen.get('access_token');
  const refresh_token = fragmen.get('refresh_token');
  return !adaGalat && fragmen.get('type') === 'signup' && access_token && refresh_token
    ? { access_token, refresh_token } : null;
}

// isTerpakai(nrp) -> daftar() -> terbitkanTautanVerifikasi() -> kirimKeEmail() (dikerjakan Supabase Auth)
export async function daftarAkun(isian: IsianDaftar): Promise<HasilDaftar> {
  if (!supabase) return { status: 'galat', pesan: 'Konfigurasi Supabase belum tersedia.' };
  const email = isian.email.trim().toLowerCase();
  const nrp = isian.nrp.trim();

  const { data: terpakai, error: galatCek } = await supabase.rpc('nrp_terpakai_uc01', { p_nrp: nrp });
  if (galatCek) return { status: 'galat', pesan: 'Pendaftaran gagal diproses. Coba lagi beberapa saat lagi.' };
  if (terpakai) {
    return { status: 'galat', pesan: 'NRP atau email ITS sudah digunakan oleh akun lain.', galat: { nrp: 'NRP sudah digunakan.' } };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password: isian.kataSandi,
    options: { data: { nama: isian.nama.trim(), nrp }, emailRedirectTo: alamatVerifikasi() },
  });
  // Supabase tidak memberi galat untuk email yang sudah terdaftar; identities kosong menandakannya.
  const emailTerpakai = error?.code === 'user_already_exists' || error?.code === 'email_exists'
    || /already registered/i.test(error?.message ?? '') || (data.user && data.user.identities?.length === 0);
  if (emailTerpakai) {
    return { status: 'galat', pesan: 'NRP atau email ITS sudah digunakan oleh akun lain.', galat: { email: 'Email sudah digunakan.' } };
  }
  if (error) {
    if (error.status === 429) return { status: 'galat', pesan: 'Terlalu banyak permintaan. Tunggu sebentar sebelum mencoba lagi.' };
    // Pengecekan ulang menangani dua pendaftaran yang memakai NRP sama secara bersamaan.
    const { data: nrpTerpakai } = await supabase.rpc('nrp_terpakai_uc01', { p_nrp: nrp });
    if (nrpTerpakai) return { status: 'galat', pesan: 'NRP sudah digunakan oleh akun lain.', galat: { nrp: 'NRP sudah digunakan.' } };
    return { status: 'galat', pesan: 'Akun belum berhasil dibuat. Periksa NRP dan email ITS, lalu coba lagi.' };
  }
  if (!data.user) return { status: 'galat', pesan: 'Pendaftaran belum bisa dikonfirmasi. Coba lagi beberapa saat lagi.' };
  return { status: 'berhasil', email };
}

// Alternate 5: kirim ulang tautan verifikasi. Supabase hanya memberlakukan tautan terbaru.
export async function kirimUlangTautan(email: string): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: alamatVerifikasi() } });
  if (!error) return null;
  if (error.status === 429) return 'Tunggu sebentar sebelum meminta tautan verifikasi lagi.';
  return 'Tautan verifikasi belum bisa dikirim ulang. Coba lagi beberapa saat lagi.';
}
