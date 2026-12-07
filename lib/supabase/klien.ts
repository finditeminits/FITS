import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isCallbackPemulihan, isKonfigurasiSupabaseSiap } from './konfigurasi';

// Next.js hanya menyisipkan env NEXT_PUBLIC_* bila ditulis utuh seperti ini.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const kunci = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function isSupabaseSiap() {
  return isKonfigurasiSupabaseSiap(url, kunci);
}

export const supabase = url && kunci && isSupabaseSiap() ? createClient(url, kunci, {
  auth: {
    detectSessionInUrl: (alamat, params) => !isCallbackPemulihan(alamat)
      && !/^\/(?:(?:lupa-kata-sandi|uc03)\/reset|(?:daftar|uc01)\/terverifikasi)\/?$/.test(alamat.pathname)
      && Boolean(params.access_token || params.error || params.error_description || params.error_code),
  },
}) : null;

export function ambilKlienSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Koneksi FITS belum tersedia. Coba lagi nanti.');
  return supabase;
}
