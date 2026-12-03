import { createClient } from '@supabase/supabase-js';
import { isSupabaseSiap } from '../lib/supabase/klien';

export { supabase } from '../lib/supabase/klien';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function buatKlienPemulihan() {
  if (!url || !key || !isSupabaseSiap()) return null;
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
