// Nilai di .env.example memuat penanda ini. Selama penanda masih ada, Supabase dianggap belum tersambung.
const PENANDA_PLACEHOLDER = 'ganti-dengan';

export const RUTE_RESET_KATA_SANDI = '/lupa-kata-sandi/reset';

export function isCallbackPemulihan(alamat: URL): boolean {
  return new URLSearchParams(alamat.hash.slice(1)).get('type') === 'recovery'
    || alamat.searchParams.get('type') === 'recovery';
}

export function tujuanPemulihanDariBeranda(alamat: URL): string | null {
  if (alamat.pathname !== '/' || !isCallbackPemulihan(alamat)) return null;
  const adaGalat = ['error', 'error_code', 'error_description'].some(kunci => alamat.searchParams.has(kunci));
  return adaGalat ? `${RUTE_RESET_KATA_SANDI}?error=1` : `${RUTE_RESET_KATA_SANDI}${alamat.hash}`;
}

export function isKonfigurasiSupabaseSiap(url: string | undefined, kunci: string | undefined) {
  if (!url || !kunci) return false;
  if (url.includes(PENANDA_PLACEHOLDER) || kunci.includes(PENANDA_PLACEHOLDER)) return false;
  return url.startsWith('https://');
}
