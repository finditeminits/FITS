// UC-06: tentukan sumber foto terpotong pada kartu barang serupa.
export type SumberFoto =
  | { jenis: 'langsung'; url: string }
  | { jenis: 'storage'; bucket: string; path: string };

export function sumberFotoSerupa(asal: 'uc05' | 'uc07', foto?: string | null): SumberFoto | null {
  const nilai = foto?.trim();
  if (!nilai) return null;
  if (nilai.startsWith('/') || /^https?:\/\//i.test(nilai)) return { jenis: 'langsung', url: nilai };
  return { jenis: 'storage', bucket: asal === 'uc05' ? 'foto-temuan' : 'foto-kehilangan', path: nilai };
}
