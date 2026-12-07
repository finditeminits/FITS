'use client';

// UC-17 Logout: Popup Keluar dari Akun (modal di atas Halaman Profil atau Halaman Petugas).
import { useEffect, useRef, useState } from 'react';
import { keluar, teksKeluar } from '../keluar/repository';

export default function PopupKeluar({ onBatal, asal = '/profil' }: { onBatal: () => void; asal?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tombolBatal = useRef<HTMLButtonElement>(null);
  const fokusSebelumBuka = useRef<HTMLElement>(null);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState('');

  // Alternate 1: Batal menutup popup, pengguna tetap di halaman asal.
  const batal = () => { if (!proses) onBatal(); };
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!fokusSebelumBuka.current && document.activeElement instanceof HTMLElement) {
      fokusSebelumBuka.current = document.activeElement;
    }
    dialog.showModal();
    tombolBatal.current?.focus();
    const bodyAwal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = bodyAwal;
      if (fokusSebelumBuka.current?.isConnected) fokusSebelumBuka.current.focus();
    };
  }, []);

  async function tekanKeluar() {
    if (proses) return;
    setProses(true); setGalat('');
    const galatKeluar = await keluar();
    if (galatKeluar) { setProses(false); setGalat(galatKeluar); return; }
    window.location.replace('/masuk?keluar=1');
  }

  return <dialog ref={dialogRef} aria-labelledby="judul-keluar" aria-describedby="deskripsi-keluar"
    onCancel={(event) => { event.preventDefault(); batal(); }}
    onClick={(event) => { if (event.target === event.currentTarget) batal(); }}
    className="fixed inset-0 m-auto w-[calc(100%_-_3rem)] max-w-[300px] rounded-2xl border-0 bg-white p-0 shadow-xl backdrop:bg-black/45">
    <section className="flex flex-col items-center gap-3 p-5 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
      </span>
      <h2 id="judul-keluar" className="m-0 text-base font-bold text-[#073a75]">Keluar dari Akun?</h2>
      <p id="deskripsi-keluar" className="m-0 text-[13px] leading-5 text-gray-600">{teksKeluar(asal)}</p>
      {galat && <p className="m-0 w-full rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">{galat}</p>}
      <div className="mt-1 grid w-full grid-cols-2 gap-2.5">
        <button type="button" ref={tombolBatal} onClick={batal} disabled={proses}
          className="h-11 cursor-pointer rounded-lg border border-[#dde1e7] bg-white text-sm font-bold text-gray-700 disabled:opacity-60">Batal</button>
        <button type="button" onClick={tekanKeluar} disabled={proses}
          className="h-11 cursor-pointer rounded-lg border-0 bg-red-600 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60">{proses ? 'Keluar...' : 'Keluar'}</button>
      </div>
    </section>
  </dialog>;
}
