'use client';

// UC-09 Menerima Notifikasi: ikon lonceng di Beranda beserta jumlah notifikasi yang belum dibaca.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../supabase';
import { hitungBelumDibacaAkun } from './repository';

export function LoncengNotifikasi() {
  const [belumDibaca, setBelumDibaca] = useState(0);

  useEffect(() => {
    let aktif = true;
    const muat = () => { void hitungBelumDibacaAkun().then((n) => { if (aktif) setBelumDibaca(n); }); };
    muat();
    // Jumlah ikut berubah saat akun masuk atau keluar.
    const langganan = supabase?.auth.onAuthStateChange(() => { window.setTimeout(() => { if (aktif) muat(); }, 0); });
    window.addEventListener('focus', muat);
    return () => {
      aktif = false;
      window.removeEventListener('focus', muat);
      langganan?.data.subscription.unsubscribe();
    };
  }, []);

  const label = belumDibaca > 0 ? `Notifikasi, ${belumDibaca} belum dibaca` : 'Notifikasi';
  return <Link href="/notifikasi" aria-label={label} className="home-icon-button">
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
    {belumDibaca > 0 && <i aria-hidden="true">{belumDibaca > 9 ? '9+' : belumDibaca}</i>}
  </Link>;
}
