// UC-06: tentukan sumber foto terpotong pada kartu barang serupa.
export type SumberFoto = { bucket: 'foto-temuan' | 'foto-kehilangan'; path: string };

export function sumberFotoSerupa(asal: 'uc05' | 'uc07', foto?: string | null): SumberFoto | null {
  const nilai = foto?.trim();
  if (!nilai || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-potongan\.jpg$/.test(nilai)) return null;
  return { bucket: asal === 'uc05' ? 'foto-temuan' : 'foto-kehilangan', path: nilai };
}
