// UC-03 Memulihkan Kata Sandi Pengguna: aturan isian dan akses Supabase.
// Tautan Pemulihan diterbitkan dan dikirim Supabase Auth. Tautan hanya berlaku sekali dan
// tautan lama tidak berlaku lagi setelah tautan baru dikirim.
import { isEmailITS, isKataSandiValid, PANJANG_MINIMAL_SANDI, PESAN_EMAIL_ITS } from '../uc01/repository';
import { supabase } from '../supabase';
import type { GalatSandiBaru, IsianSandiBaru } from './types';

// Tautan di email mengarah ke Halaman Reset Kata Sandi.
function alamatReset(): string {
  return `${window.location.origin}/uc03/reset`;
}

export function periksaEmail(email: string): string | null {
  if (!email.trim()) return 'Email ITS wajib diisi.';
  if (!isEmailITS(email)) return PESAN_EMAIL_ITS;
  return null;
}

// tekanKirimTautan(email) -> terbitkanTautanPemulihan() -> kirimKeEmail()
// Alternate 2: email yang tidak terdaftar mendapat pesan yang sama; Supabase tidak mengirim apa pun.
// Alternate 3: kirim ulang memakai fungsi yang sama; tautan sebelumnya tidak berlaku lagi.
export async function kirimTautanPemulihan(email: string): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const galat = periksaEmail(email);
  if (galat) return galat;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: alamatReset() });
  if (!error) return null;
  if (error.status === 429 || /rate|seconds/i.test(error.message)) {
    return 'Tunggu sebentar sebelum meminta tautan lagi.';
  }
  return 'Tautan belum bisa dikirim: ' + error.message;
}

// Alternate 5: kata sandi baru minimal 8 karakter dan sama dengan ulangannya (aturan sama dengan UC-01).
export function periksaSandiBaru(isian: IsianSandiBaru): GalatSandiBaru {
  const galat: GalatSandiBaru = {};
  if (!isian.kataSandi) galat.kataSandi = 'Kata sandi baru wajib diisi.';
  if (!isian.ulangan) galat.ulangan = 'Ulangi kata sandi baru.';
  if (Object.keys(galat).length) return galat;
  if (!isKataSandiValid(isian.kataSandi, isian.ulangan)) {
    if (isian.kataSandi.length < PANJANG_MINIMAL_SANDI) {
      galat.kataSandi = `Kata sandi belum memenuhi ketentuan panjang minimal (${PANJANG_MINIMAL_SANDI} karakter).`;
    }
    if (isian.kataSandi !== isian.ulangan) galat.ulangan = 'Ulangan kata sandi harus sama.';
  }
  return galat;
}

// Tautan yang kedaluwarsa atau sudah terpakai dikirim Supabase sebagai error di alamat.
export function galatTautan(): string | null {
  const parameter = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
  return parameter.get('error_description') || parameter.get('error');
}

// Tautan berlaku kalau Supabase membuat sesi pemulihan dari tautan tersebut.
export function tungguSesiPemulihan(selesai: (berlaku: boolean) => void): () => void {
  const klien = supabase;
  if (!klien) { selesai(false); return () => {}; }
  let sudah = false;
  const tetapkan = (berlaku: boolean) => { if (!sudah) { sudah = true; selesai(berlaku); } };
  const { data: langganan } = klien.auth.onAuthStateChange((peristiwa, sesi) => {
    if (peristiwa === 'PASSWORD_RECOVERY' || sesi?.user) tetapkan(true);
  });
  const jeda = setTimeout(async () => {
    const { data } = await klien.auth.getSession();
    tetapkan(!!data.session?.user);
  }, 3000);
  return () => { clearTimeout(jeda); langganan.subscription.unsubscribe(); };
}

// tekanSimpan(kataSandiBaru) -> simpanKataSandi() -> tandaiTautanTerpakai()
// Setelah disimpan, sesi pemulihan diakhiri supaya Pengguna masuk lagi dari Halaman Login.
export async function simpanSandiBaru(isian: IsianSandiBaru): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const { error } = await supabase.auth.updateUser({ password: isian.kataSandi });
  if (error) {
    if (/different from the old|same/i.test(error.message)) return 'Kata sandi baru harus berbeda dari kata sandi lama.';
    if (/session|expired|invalid/i.test(error.message)) return 'Tautan pemulihan tidak berlaku lagi. Minta tautan baru.';
    return 'Kata sandi belum tersimpan: ' + error.message;
  }
  await supabase.auth.signOut();
  return null;
}
