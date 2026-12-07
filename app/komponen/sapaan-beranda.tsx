'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ambilProfil } from '../profil/repository';
import { kunciLoginBeranda, supabase } from '../supabase';

export function SapaanBeranda() {
  const [akun, setAkun] = useState<{ id: string; nama: string } | null | undefined>(undefined);
  const [akunBaruMasuk, setAkunBaruMasuk] = useState<string | null>(null);
  const idAkun = akun?.id;

  useEffect(() => {
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, sesi) => {
      const pengguna = sesi?.user;
      if (!pengguna) setAkun(null);
      else setAkun((lama) => lama?.id === pengguna.id ? lama : { id: pengguna.id, nama: '' });

      const loginTerakhir = sessionStorage.getItem(kunciLoginBeranda);
      if (loginTerakhir && pengguna?.id === loginTerakhir) {
        setAkunBaruMasuk(loginTerakhir);
        sessionStorage.removeItem(kunciLoginBeranda);
      }
      if (!pengguna) setAkunBaruMasuk(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!idAkun) return;
    let aktif = true;
    void ambilProfil().then((hasil) => {
      if (aktif && hasil.status === 'ok') {
        setAkun((lama) => lama?.id === idAkun ? { id: idAkun, nama: hasil.profil.nama } : lama);
      }
    });
    return () => { aktif = false; };
  }, [idAkun]);

  return <>
    <div className="home-greeting">
      <h1>{akun?.nama ? `Halo, ${akun.nama}!` : 'Selamat datang di FITS'}</h1>
      {akun ? <p>Selamat datang kembali di FITS.</p> : (akun === null || !supabase) && <p><Link href="/masuk">Masuk ke akun FITS</Link></p>}
    </div>
    {akun && akun.id === akunBaruMasuk && <p className="home-success" role="status"><span aria-hidden="true">✓</span>Kamu berhasil masuk ke akun FITS.</p>}
  </>;
}
