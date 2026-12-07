import { describe, expect, test } from 'vitest';
import { isCallbackPemulihan, isKonfigurasiSupabaseSiap, tujuanPemulihanDariBeranda } from './konfigurasi';

describe('isKonfigurasiSupabaseSiap', () => {
  test('nilai placeholder dari .env.example belum siap', () => {
    expect(isKonfigurasiSupabaseSiap('https://ganti-dengan-project-ref.supabase.co', 'ganti-dengan-publishable-key')).toBe(false);
  });

  test('env kosong belum siap', () => {
    expect(isKonfigurasiSupabaseSiap(undefined, undefined)).toBe(false);
  });

  test('URL tanpa kunci belum siap', () => {
    expect(isKonfigurasiSupabaseSiap('https://abcdefghijklmnop.supabase.co', '')).toBe(false);
  });

  test('URL yang bukan https belum siap', () => {
    expect(isKonfigurasiSupabaseSiap('abcdefghijklmnop', 'sb_publishable_abc123')).toBe(false);
  });

  test('URL project dan kunci asli dianggap siap', () => {
    expect(isKonfigurasiSupabaseSiap('https://abcdefghijklmnop.supabase.co', 'sb_publishable_abc123')).toBe(true);
  });
});

describe('Callback pemulihan dari Beranda', () => {
  test('meneruskan fragmen recovery ke halaman reset', () => {
    const fragmen = '#type=recovery&access_token=akses&refresh_token=refresh';
    const alamat = new URL(`https://fits.example/?next=https://situs-lain.example${fragmen}`);
    expect(isCallbackPemulihan(alamat)).toBe(true);
    expect(tujuanPemulihanDariBeranda(alamat)).toBe(`/lupa-kata-sandi/reset${fragmen}`);
  });

  test('galat recovery diteruskan tanpa token', () => {
    const alamat = new URL('https://fits.example/?type=recovery&error_code=otp_expired#access_token=lama');
    expect(tujuanPemulihanDariBeranda(alamat)).toBe('/lupa-kata-sandi/reset?error=1');
  });

  test('membiarkan URL pendaftaran dan URL reset kanonis', () => {
    expect(tujuanPemulihanDariBeranda(new URL('https://fits.example/#type=signup'))).toBeNull();
    expect(tujuanPemulihanDariBeranda(new URL('https://fits.example/lupa-kata-sandi/reset#type=recovery'))).toBeNull();
  });
});
