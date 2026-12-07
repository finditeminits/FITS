'use client';

// UC-04 Mengelola Profil: Halaman Profil (data akun beserta menu pengaturan).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { KepalaHalaman, NavBawah, NavPetugas } from '../komponen/umum';
import PopupKeluar from '../komponen/popup-keluar';
import { Kerangka } from '../komponen/kerangka';
import { supabase } from '../supabase';
import { ambilProfil, namaPeran } from './repository';
import type { HasilProfil } from './types';

const MENU = 'flex w-full items-center gap-3 border-0 bg-white px-4 py-3.5 text-left text-sm font-semibold no-underline';

function inisial(nama: string, email: string): string {
  const sumber = nama.trim() || email;
  return sumber.split(/\s+/).slice(0, 2).map((k) => k[0]?.toUpperCase() ?? '').join('');
}

export default function HalamanProfil() {
  const [hasil, setHasil] = useState<HasilProfil | null>(null);
  const [popupKeluar, setPopupKeluar] = useState(false);

  useEffect(() => {
    let aktif = true;
    const langganan = supabase?.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return;
      aktif = false;
      setHasil({ status: 'belum-masuk' });
    });
    void ambilProfil().then((h) => { if (aktif) setHasil(h); });
    return () => { aktif = false; langganan?.data.subscription.unsubscribe(); };
  }, []);

  const profil = hasil?.status === 'ok' ? hasil.profil : null;
  const petugas = profil?.peran === 'petugas';

  return <main className="view-phone uc04">
    <KepalaHalaman judul="Profil" kembali={petugas ? '/petugas' : '/'} labelKembali={petugas ? 'Kembali ke Halaman Petugas' : 'Kembali ke Beranda'} />
    <section className="view-content">
      {!hasil && <Kerangka bentuk="profil" />}
      {hasil?.status === 'belum-masuk' && <div className="flex flex-col items-stretch gap-2.5 py-6 text-center text-[13px] text-gray-600">
        <p className="m-0">Masuk terlebih dahulu untuk melihat profil.</p>
        <Link href="/masuk?next=/profil" className="grid h-11 place-items-center rounded-lg bg-[#ffcc29] font-bold text-gray-800 no-underline">Masuk</Link>
      </div>}
      {hasil?.status === 'galat' && <p className="m-0 text-xs text-red-700" role="alert">{hasil.pesan}</p>}
      {profil && <>
        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-[#dde1e7] bg-white p-5 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-[#073a75] text-xl font-bold text-white" aria-hidden="true">{inisial(profil.nama, profil.email)}</span>
          <strong className="mt-1 text-base text-[#073a75]">{profil.nama || 'Nama belum diisi'}</strong>
          <span className="text-xs text-gray-500">{profil.email}</span>
          <span className="flex gap-2 text-[11px]">
            {profil.nrp && <span className="rounded-full bg-[#edf3fa] px-2.5 py-1 font-semibold text-[#073a75]">NRP {profil.nrp}</span>}
            <span className="rounded-full bg-[#fff3d6] px-2.5 py-1 font-semibold text-amber-800">{namaPeran(profil.peran)}</span>
          </span>
        </div>

        <div role="navigation" className="flex flex-col overflow-hidden rounded-xl border border-[#dde1e7] bg-white [&>*+*]:border-t [&>*+*]:border-[#dde1e7]" aria-label="Pengaturan akun">
          <Link href="/profil/akun" className={MENU + ' text-gray-800'}>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#edf3fa] text-[#073a75]" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>
            </span>
            <span className="flex-1">Akun &amp; Keamanan<small className="block text-[11px] font-normal text-gray-500">Nama, email, dan NRP</small></span>
            <span aria-hidden="true" className="text-gray-400">›</span>
          </Link>
          {/* Alternate 2: menu Keluar menjalankan UC-17 (Logout). */}
          <button type="button" onClick={() => setPopupKeluar(true)} aria-haspopup="dialog" className={MENU + ' cursor-pointer text-red-600'}>
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-red-50" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            </span>
            <span className="flex-1">Keluar</span>
          </button>
        </div>
      </>}
    </section>
    {popupKeluar && <PopupKeluar asal={petugas ? '/petugas' : '/profil'} onBatal={() => setPopupKeluar(false)} />}
    {petugas ? <NavPetugas aktif="Profil" /> : <NavBawah aktif="Profil" />}
  </main>;
}
