// UC-02 Login ke Akun FITS: aturan isian dan akses Supabase.
// Kata sandi diperiksa Supabase Auth. Pencarian email dari NRP dan penahanan setelah
// tiga kali gagal memakai fungsi di database/sql/uc02_login.sql.
import { isEmailITS, PESAN_EMAIL_ITS } from '../daftar/repository';
import { supabase } from '../supabase';
import { lepasLanggananAkunLain } from '../notifikasi/push';
import type { GalatMasuk, HasilMasuk, IsianMasuk } from './types';

const POLA_NRP = /^[0-9]{10}$/;
const PESAN_SALAH = 'Email/NRP atau kata sandi salah.';
// Akun uji lokal yang sudah dipakai kelompok sejak sebelumnya, hanya saat development.
const AKUN_UJI = 'cekingdot1@gmail.com';

export function isNRP(identitas: string): boolean {
  return POLA_NRP.test(identitas.trim());
}

// Alternate 1: isian yang kosong ditandai.
export function periksaIsianMasuk(isian: IsianMasuk): GalatMasuk {
  const galat: GalatMasuk = {};
  if (!isian.identitas.trim()) galat.identitas = 'Email ITS atau NRP wajib diisi.';
  if (!isian.kataSandi) galat.kataSandi = 'Kata sandi wajib diisi.';
  return galat;
}

// Tujuan setelah masuk hanya boleh alamat di dalam FITS (diawali satu garis miring).
export function tujuanAman(next: string | null): string | null {
  return next && /^\/(?![/\\])/.test(next) && !/[\\\s]/.test(next) ? next : null;
}

export function jamWIB(waktu: string): string {
  return new Date(waktu).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) + ' WIB';
}

// cariAkun(email/NRP) -> isDitahan() -> cocokkanKataSandi() -> tampilkanBerandaAtauHalamanPetugas()
export async function masuk(isian: IsianMasuk, next: string | null): Promise<HasilMasuk> {
  if (!supabase) return { status: 'galat', pesan: 'Konfigurasi Supabase belum tersedia.' };
  const identitas = isian.identitas.trim().toLowerCase();

  let email = identitas;
  if (isNRP(identitas)) {
    const { data, error } = await supabase.rpc('email_dari_nrp_uc02', { p_nrp: identitas });
    if (error) return { status: 'galat', pesan: 'Masuk dengan NRP belum tersedia. Gunakan email ITS.' };
    if (typeof data !== 'string' || !data) return { status: 'galat', pesan: PESAN_SALAH };
    email = data;
  } else if (!isEmailITS(identitas) && !(process.env.NODE_ENV === 'development' && identitas === AKUN_UJI)) {
    return { status: 'galat', pesan: PESAN_EMAIL_ITS };
  }

  // Alternate 5: akun yang sedang ditahan tidak dicoba masuk.
  const { data: ditahan } = await supabase.rpc('cek_tahan_masuk_uc02', { p_identitas: email });
  if (ditahan) return { status: 'ditahan', sampai: String(ditahan) };

  const { data, error } = await supabase.auth.signInWithPassword({ email, password: isian.kataSandi });
  if (error || !data.user) {
    // Alternate 4: akun belum diverifikasi.
    if (error?.code === 'email_not_confirmed' || /not confirmed/i.test(error?.message ?? '')) {
      return { status: 'belum-verifikasi', email };
    }
    if (error?.status === 429) return { status: 'galat', pesan: 'Terlalu banyak permintaan masuk. Tunggu sebentar dan coba lagi.' };
    if (error?.code !== 'invalid_credentials' && !/invalid login credentials/i.test(error?.message ?? '')) {
      return { status: 'galat', pesan: 'Belum bisa masuk. Coba lagi beberapa saat lagi.' };
    }
    // Alternate 5: SQL hanya mencatat kegagalan untuk akun yang terdaftar.
    const { data: sampai } = await supabase.rpc('catat_gagal_masuk_uc02', { p_identitas: email });
    return sampai ? { status: 'ditahan', sampai: String(sampai) } : { status: 'galat', pesan: PESAN_SALAH };
  }

  const { data: petugas, error: galatPeran } = await supabase.rpc('is_petugas');
  if (galatPeran) {
    await supabase.auth.signOut({ scope: 'local' });
    return { status: 'galat', pesan: 'Peran akun belum bisa diperiksa. Coba masuk lagi beberapa saat lagi.' };
  }

  await supabase.rpc('hapus_gagal_masuk_uc02');
  // UC-09: di komputer bersama, langganan push akun sebelumnya dicabut. Galatnya tidak menggagalkan masuk.
  await lepasLanggananAkunLain().catch(() => undefined);
  // Alternate 6: akun Petugas menuju Halaman Petugas.
  const tujuan = petugas ? '/petugas' : tujuanAman(next) ?? '/';
  return { status: 'berhasil', tujuan, idAkun: data.user.id };
}
