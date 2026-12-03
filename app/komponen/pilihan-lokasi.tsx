'use client';

import { useEffect, useState } from 'react';
import { ambilDaftarLokasi } from '../../lib/fits/repositori-supabase';
import { supabase } from '../supabase';

export const LOKASI_LAIN = '__lokasi_lain__';

export function PilihanLokasi({ nilai, ubah, bolehLokasiLain = false }: {
  nilai: string;
  ubah: (nilai: string) => void;
  bolehLokasiLain?: boolean;
}) {
  const [daftar, setDaftar] = useState<string[] | null>(null);
  const [galat, setGalat] = useState(false);
  const [percobaan, setPercobaan] = useState(0);

  useEffect(() => {
    let aktif = true;
    if (!supabase) { setGalat(true); return; }
    ambilDaftarLokasi(supabase).then(lokasi => {
      if (aktif) setDaftar(lokasi);
    }).catch(() => {
      if (aktif) setGalat(true);
    });
    return () => { aktif = false; };
  }, [percobaan]);

  const kosong = daftar?.length === 0;
  return <div>
    <label>Gedung atau area <i>*</i>
      <select value={nilai} onChange={e => ubah(e.target.value)} disabled={!bolehLokasiLain && !daftar?.length}>
        <option value="">{daftar || galat ? 'Pilih gedung atau area' : 'Memuat pilihan lokasi…'}</option>
        {daftar?.map(nama => <option key={nama} value={nama}>{nama}</option>)}
        {bolehLokasiLain && <option value={LOKASI_LAIN}>Lokasi lain</option>}
      </select>
    </label>
    {(galat || kosong) && <p className="hint" role="status">
      {galat ? 'Daftar lokasi belum bisa dimuat. ' : 'Daftar lokasi masih kosong. '}
      <button type="button" className="font-semibold underline" onClick={() => {
        setDaftar(null);
        setGalat(false);
        setPercobaan(n => n + 1);
      }}>Muat ulang</button>
    </p>}
  </div>;
}
