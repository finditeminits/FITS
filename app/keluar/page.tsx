'use client';

// UC-17 Logout: Popup Keluar dari Akun.
// Dibuka dari menu Keluar di Halaman Profil (/keluar?kembali=/profil) atau Halaman Petugas (/keluar?kembali=/petugas).
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { halamanAsal, keluar } from './repository';

function PopupKeluar() {
  const router = useRouter();
  const asal = halamanAsal(useSearchParams().get('kembali'));
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState('');

  async function tekanKeluar() {
    if (proses) return;
    setProses(true); setGalat('');
    const galatKeluar = await keluar();
    if (galatKeluar) { setProses(false); setGalat(galatKeluar); return; }
    router.replace('/masuk?keluar=1');
  }

  // Alternate 1: Batal menutup popup dan menampilkan kembali halaman asal.
  const batal = () => { if (!proses) router.replace(asal); };

  return <main className="view-phone uc17 relative">
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/45 p-6" onClick={batal}>
      <section role="dialog" aria-modal="true" aria-labelledby="judul-keluar" onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[300px] flex-col items-center gap-3 rounded-2xl bg-white p-5 text-center shadow-xl">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
        </span>
        <h1 id="judul-keluar" className="m-0 text-base font-bold text-[#073a75]">Keluar dari Akun?</h1>
        <p className="m-0 text-[13px] leading-5 text-gray-600">Kamu perlu masuk lagi untuk melaporkan atau mengklaim barang.</p>
        {galat && <p className="m-0 w-full rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">{galat}</p>}
        <div className="mt-1 grid w-full grid-cols-2 gap-2.5">
          <button type="button" onClick={batal} disabled={proses}
            className="h-11 cursor-pointer rounded-lg border border-[#dde1e7] bg-white text-sm font-bold text-gray-700 disabled:opacity-60">Batal</button>
          <button type="button" onClick={tekanKeluar} disabled={proses}
            className="h-11 cursor-pointer rounded-lg border-0 bg-red-600 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60">{proses ? 'Keluar...' : 'Keluar'}</button>
        </div>
      </section>
    </div>
  </main>;
}

export default function KeluarPage() {
  return <Suspense fallback={null}><PopupKeluar /></Suspense>;
}
