// Pesan hasil tindakan yang dikirim lewat alamat halaman (misalnya ?diterima=LT-1) hanya tampil sekali.
// Nilainya disimpan saat halaman dibuka, lalu parameternya dihapus dari alamat supaya pesan tidak muncul lagi
// ketika halaman dimuat ulang atau dibuka dari riwayat browser.
import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function tanpaParameter(pathname: string, query: string, kunci: readonly string[]): string {
  const sisa = new URLSearchParams(query);
  for (const k of kunci) sisa.delete(k);
  const teks = sisa.toString();
  return teks ? `${pathname}?${teks}` : pathname;
}

export function usePesanSekali<K extends string>(kunci: readonly K[]): Record<K, string | null> {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [pesan] = useState(() => Object.fromEntries(kunci.map((k) => [k, params.get(k)])) as Record<K, string | null>);
  useEffect(() => {
    if (kunci.some((k) => params.has(k))) router.replace(tanpaParameter(pathname, params.toString(), kunci), { scroll: false });
    // Cukup sekali saat halaman dibuka.
  }, []);
  return pesan;
}
