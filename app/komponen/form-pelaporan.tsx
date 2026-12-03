'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';

const KATEGORI = ['Elektronik', 'Dompet/KTP', 'Kunci', 'Lainnya'];
export const JENIS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];

export function KepalaPelaporan({ judul, langkah, kembali, sibuk }: {
  judul: string;
  langkah: number;
  kembali?: () => void;
  sibuk?: boolean;
}) {
  const judulRef = useRef<HTMLHeadingElement>(null);
  const langkahSebelumnya = useRef(langkah);

  useEffect(() => {
    if (langkahSebelumnya.current === langkah) return;
    langkahSebelumnya.current = langkah;
    window.scrollTo(0, 0);
    judulRef.current?.focus({ preventScroll: true });
  }, [langkah]);

  const ikonKembali = <img src="/icons/5ce6a.svg" alt="" />;
  return <header className="report-header">
    {kembali
      ? <button className="back" type="button" aria-label="Kembali ke langkah sebelumnya" onClick={kembali} disabled={sibuk}>{ikonKembali}</button>
      : <Link className="back" href="/" aria-label="Kembali ke beranda">{ikonKembali}</Link>}
    <h1 ref={judulRef} tabIndex={-1}>{judul}</h1>
  </header>;
}

export function LangkahPelaporan({ aktif, langkah }: { aktif: number; langkah: readonly string[] }) {
  return <div className="progress report-progress">
    <ol className="steps" aria-label="Langkah pelaporan">
      {langkah.map((nama, index) => (
        <li key={nama} aria-current={index + 1 === aktif ? 'step' : undefined} aria-label={nama}>
          <span className={index + 1 === aktif ? 'active' : index + 1 < aktif ? 'step-done' : ''} aria-hidden="true">
            {index + 1 < aktif ? '✓' : index + 1}
          </span>
        </li>
      ))}
    </ol>
    <strong>{langkah[aktif - 1]}</strong>
    <small>Langkah {aktif} dari {langkah.length}</small>
  </div>;
}

export function KategoriPelaporan({ nilai, ubah }: { nilai: string; ubah: (nilai: string) => void }) {
  return <fieldset>
    <legend>Kategori <i>*</i></legend>
    <div className="categories">
      {KATEGORI.map(kategori => (
        <button key={kategori} type="button" aria-pressed={kategori === nilai}
          className={kategori === nilai ? 'selected' : ''} onClick={() => ubah(kategori)}>
          {kategori}
        </button>
      ))}
    </div>
  </fieldset>;
}

export function FotoPelaporan({ id, foto, ubah, wajib = false }: {
  id: string;
  foto: File | null;
  ubah: (foto: File | null) => void;
  wajib?: boolean;
}) {
  const galeri = useRef<HTMLInputElement>(null);
  const kamera = useRef<HTMLInputElement>(null);
  const [pratinjau, setPratinjau] = useState('');

  useEffect(() => {
    if (!foto) { setPratinjau(''); return; }
    const url = URL.createObjectURL(foto);
    setPratinjau(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  function pilih(event: ChangeEvent<HTMLInputElement>) {
    const berkas = event.currentTarget.files?.[0];
    if (berkas) ubah(berkas);
    event.currentTarget.value = '';
  }

  return <fieldset className="report-photo-picker">
    <legend>Foto barang {wajib ? <i>*</i> : <span className="report-optional">(opsional)</span>}</legend>
    <input className="file" ref={galeri} id={id + '-gallery'} type="file" hidden accept={JENIS_FOTO.join(',')} onChange={pilih} />
    <input className="file" ref={kamera} id={id + '-camera'} type="file" hidden accept={JENIS_FOTO.join(',')} capture="environment" onChange={pilih} />
    {foto ? <div className="report-photo-preview">
      {pratinjau && <img src={pratinjau} alt="Pratinjau foto barang" />}
      <span title={foto.name}>{foto.name}<small>{Math.max(1, Math.round(foto.size / 1024))} KB</small></span>
      <button type="button" className="report-remove-photo" onClick={() => ubah(null)}>Hapus</button>
    </div> : <button className="upload" type="button" onClick={() => galeri.current?.click()}>
      <img src="/icons/5590e.svg" alt="" />
      <span>Tambah foto barang<small>JPG, PNG, atau WebP · Maks. 5 MB</small></span>
    </button>}
    <div className="photo-actions">
      <button type="button" onClick={() => galeri.current?.click()}><img src="/icons/f8b6d.svg" alt="" />Dari Galeri</button>
      <button type="button" onClick={() => kamera.current?.click()}><img src="/icons/031e4.svg" alt="" />Ambil Foto</button>
    </div>
  </fieldset>;
}
