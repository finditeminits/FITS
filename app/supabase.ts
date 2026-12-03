import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key, {
  auth: {
    detectSessionInUrl: (alamat, params) => alamat.pathname.replace(/\/$/, '') !== '/lupa-kata-sandi/reset' &&
      Boolean(params.access_token || params.error || params.error_description || params.error_code),
  },
}) : null;

export function buatKlienPemulihan() {
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      storageKey: 'fits-auth-recovery',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
export const kunciLoginBeranda = 'fits:login-beranda';
