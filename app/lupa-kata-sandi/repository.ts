// UC-03 Memulihkan Kata Sandi Pengguna: aturan isian dan akses Supabase.
// Tautan Pemulihan diterbitkan dan dikirim Supabase Auth. Tautan hanya berlaku sekali dan
// tautan lama tidak berlaku lagi setelah tautan baru dikirim.
import { isEmailITS, isKataSandiValid, PANJANG_MINIMAL_SANDI, PESAN_EMAIL_ITS } from '../daftar/repository';
import { buatKlienPemulihan, supabase } from '../supabase';
import { RUTE_RESET_KATA_SANDI } from '../../lib/supabase/konfigurasi';
import type { GalatSandiBaru, IsianSandiBaru } from './types';

// Tautan Pemulihan di email mengarah ke Halaman Reset Kata Sandi. Alamat ini harus terdaftar di
// Supabase Auth > URL Configuration > Redirect URLs. Alamat lama /uc03/reset tetap dialihkan oleh next.config.mjs.
function alamatReset(): string {
  return `${window.location.origin}${RUTE_RESET_KATA_SANDI}`;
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
  const galat = periksaEmail(email);
  if (galat) return galat;
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  // Batas kirim dan galat pengiriman dapat bergantung pada alamat penerima. Tampilkan pesan netral yang sama.
  await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: alamatReset() }).catch(() => undefined);
  return null;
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

// Hasil menekan Simpan di Halaman Reset Kata Sandi. Tautan yang kedaluwarsa atau sudah terpakai saat
// Simpan ditangani sama dengan alternate 4: kembali ke Halaman Lupa Kata Sandi.
export type HasilSimpanSandi = { jenis: 'tersimpan' } | { jenis: 'tautan-tidak-berlaku' } | { jenis: 'galat'; pesan: string };

const GALAT_SESI_PEMULIHAN = new Set([
  'bad_jwt', 'otp_expired', 'session_expired', 'session_not_found',
  'refresh_token_not_found', 'refresh_token_already_used',
]);

export function bacaHasilSimpan(sesiSiap: boolean, error: { code?: string; message: string } | null): HasilSimpanSandi {
  if (!sesiSiap) return { jenis: 'tautan-tidak-berlaku' };
  if (!error) return { jenis: 'tersimpan' };
  if (error.code === 'same_password') return { jenis: 'galat', pesan: 'Kata sandi baru harus berbeda dari kata sandi lama.' };
  const sesiTidakBerlaku = (error.code && GALAT_SESI_PEMULIHAN.has(error.code))
    || /auth session missing|(?:invalid|expired) (?:jwt|refresh token)|(?:jwt|refresh token) (?:expired|not found)/i.test(error.message);
  if (sesiTidakBerlaku) return { jenis: 'tautan-tidak-berlaku' };
  return { jenis: 'galat', pesan: 'Kata sandi belum tersimpan: ' + error.message };
}

export function bacaTokenPemulihan(alamat: URL) {
  const parameter = new URLSearchParams(alamat.hash.slice(1));
  const access_token = parameter.get('access_token');
  const refresh_token = parameter.get('refresh_token');
  const adaGalat = ['error', 'error_code', 'error_description'].some((kunci) =>
    parameter.has(kunci) || alamat.searchParams.has(kunci),
  );
  if (adaGalat || parameter.get('type') !== 'recovery' || !access_token || !refresh_token) return null;
  return { access_token, refresh_token };
}

export function mulaiPemulihan() {
  const alamat = new URL(window.location.href);
  const token = bacaTokenPemulihan(alamat);
  if (alamat.hash || alamat.search) window.history.replaceState(window.history.state, '', alamat.pathname);
  const klien = token && buatKlienPemulihan();
  if (!token || !klien) return null;

  const siap = klien.auth.setSession(token).then(({ data, error }) => !error && !!data.session, () => false);
  let sudahDisimpan = false;
  let sedangMenyimpan = false;
  return {
    siap,
    async simpan(isian: IsianSandiBaru): Promise<HasilSimpanSandi> {
      if (!(await siap) || sudahDisimpan) return bacaHasilSimpan(false, null);
      if (sedangMenyimpan) return { jenis: 'galat', pesan: 'Kata sandi sedang disimpan.' };
      sedangMenyimpan = true;
      try {
        const { error } = await klien.auth.updateUser({ password: isian.kataSandi });
        const hasil = bacaHasilSimpan(true, error);
        if (hasil.jenis === 'tersimpan') {
          sudahDisimpan = true;
          await klien.auth.signOut().catch(() => undefined);
        }
        return hasil;
      } catch {
        return { jenis: 'galat', pesan: 'Kata sandi belum bisa diperbarui. Periksa koneksi lalu coba lagi.' };
      } finally {
        sedangMenyimpan = false;
      }
    },
  };
}
