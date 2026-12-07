'use client';

import { useEffect, useState } from 'react';
import { ambilDaftarLokasi } from '../../lib/fits/repositori-supabase';
import { supabase } from '../supabase';
import { PesanGalat } from './form-pelaporan';

export const LOKASI_LAIN = '__lokasi_lain__';

export function PilihanLokasi({ nilai, ubah, bolehLokasiLain = false, galat }: {
  nilai: string;
  ubah: (nilai: string) => void;
  bolehLokasiLain?: boolean;
  galat?: string;
}) {
  const [daftar, setDaftar] = useState<string[] | null>(null);
  const [gagalMuat, setGagalMuat] = useState(false);
  const [percobaan, setPercobaan] = useState(0);

  useEffect(() => {
    let aktif = true;
    if (!supabase) { setGagalMuat(true); return; }
    ambilDaftarLokasi(supabase).then(lokasi => {
      if (aktif) setDaftar(lokasi);
    }).catch(() => {
      if (aktif) setGagalMuat(true);
    });
    return () => { aktif = false; };
  }, [percobaan]);

  const kosong = daftar?.length === 0;
  return <div>
    <label>Gedung atau area <i>*</i>
      <select value={nilai} onChange={e => ubah(e.target.value)} disabled={!bolehLokasiLain && !daftar?.length}
        aria-invalid={galat ? true : undefined} aria-describedby={galat ? 'galat-lokasi' : undefined}>
        <option value="">{daftar || gagalMuat ? 'Pilih gedung atau area' : 'Memuat pilihan lokasi…'}</option>
        {daftar?.map(nama => <option key={nama} value={nama}>{nama}</option>)}
        {bolehLokasiLain && <option value={LOKASI_LAIN}>Lokasi lain</option>}
      </select>
    </label>
    <PesanGalat id="galat-lokasi" pesan={galat} />
    {(gagalMuat || kosong) && <p className="hint" role="status">
      {gagalMuat ? 'Daftar lokasi belum bisa dimuat. ' : 'Daftar lokasi masih kosong. '}
      <button type="button" className="font-semibold underline" onClick={() => {
        setDaftar(null);
        setGagalMuat(false);
        setPercobaan(n => n + 1);
      }}>Muat ulang</button>
    </p>}
  </div>;
}
