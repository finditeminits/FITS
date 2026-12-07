'use client';

// UC-04 Mengelola Profil: Halaman Akun & Keamanan (insert page).
// Hanya Nama yang dapat diubah; Email dan NRP hanya dapat dibaca.
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { KepalaHalaman } from '../../komponen/umum';
import { Kerangka } from '../../komponen/kerangka';
import { ambilProfil, periksaNama, simpanNama } from '../repository';
import type { HasilProfil } from '../types';

export default function AkunKeamanan() {
  const [hasil, setHasil] = useState<HasilProfil | null>(null);
  const [nama, setNama] = useState('');
  const [galatNama, setGalatNama] = useState('');
  const [galatSimpan, setGalatSimpan] = useState('');
  const [berhasil, setBerhasil] = useState(false);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    let aktif = true;
    void ambilProfil().then((h) => {
      if (!aktif) return;
      setHasil(h);
      if (h.status === 'ok') setNama(h.profil.nama);
    });
    return () => { aktif = false; };
  }, []);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses) return;
    setBerhasil(false);
    setGalatSimpan('');
    // Alternate 1: Nama kosong ditolak, isian ditandai, Pengguna tetap di halaman ini.
    const galatIsian = periksaNama(nama);
    setGalatNama(galatIsian ?? '');
    if (galatIsian) return;
    setProses(true);
    const hasilSimpan = await simpanNama(nama);
    setProses(false);
    if (hasilSimpan.status === 'galat') { setGalatSimpan(hasilSimpan.pesan); return; }
    setNama(hasilSimpan.nama);
    setBerhasil(true);
  }

  const profil = hasil?.status === 'ok' ? hasil.profil : null;

  return <main className="view-phone uc04">
    <KepalaHalaman judul="Akun & Keamanan" kembali="/profil" labelKembali="Kembali ke Profil" />
    <section className="view-content">
      {!hasil && <Kerangka bentuk="akun" />}
      {hasil?.status === 'belum-masuk' && <div className="flex flex-col items-stretch gap-2.5 py-6 text-center text-[13px] text-gray-600">
        <p className="m-0">Masuk terlebih dahulu untuk mengubah data akun.</p>
        <Link href="/masuk?next=/profil/akun" className="grid h-11 place-items-center rounded-lg bg-[#ffcc29] font-bold text-gray-800 no-underline">Masuk</Link>
      </div>}
      {hasil?.status === 'galat' && <p className="m-0 text-xs text-red-700" role="alert">{hasil.pesan}</p>}
      {profil && <form method="post" noValidate onSubmit={simpan} className="flex !flex-none flex-col gap-3 rounded-xl border border-[#dde1e7] bg-white p-5 [&_label]:flex [&_label]:flex-col [&_label]:gap-1.5 [&_label]:text-[13px] [&_label]:font-semibold [&_input]:box-border [&_input]:!h-11 [&_input]:w-full [&_input]:!rounded-lg [&_input]:border [&_input]:!border-[#dde1e7] [&_input]:!px-3 [&_input]:!text-[13px] [&_input]:font-normal [&_input:read-only]:!bg-[#f1f2f4] [&_input:read-only]:text-gray-500 [&_small]:text-[11px] [&_small]:font-normal">
        {berhasil && <p className="m-0 rounded-lg bg-green-100 px-3 py-2.5 text-xs font-semibold text-green-800" role="status">Nama berhasil disimpan.</p>}
        {galatSimpan && <p className="m-0 rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">{galatSimpan}</p>}
        <label className={galatNama ? '[&_input]:!border-red-600 [&_input]:!bg-red-50' : ''}>
          <span>Nama <span className="text-red-600">*</span></span>
          <input name="nama" autoComplete="name" placeholder="Masukkan nama lengkap" value={nama} disabled={proses}
            aria-invalid={!!galatNama} aria-describedby={galatNama ? 'galat-nama-profil' : undefined}
            onChange={(e) => { setNama(e.target.value); setGalatNama(''); setGalatSimpan(''); setBerhasil(false); }} />
          {galatNama && <small id="galat-nama-profil" className="text-red-700" role="alert">{galatNama}</small>}
        </label>
        <label>
          <span>Email ITS</span>
          <input value={profil.email} readOnly />
          <small className="text-gray-500">Email tidak dapat diubah.</small>
        </label>
        <label>
          <span>NRP</span>
          <input value={profil.nrp ?? '-'} readOnly />
          <small className="text-gray-500">NRP tidak dapat diubah.</small>
        </label>
        <button type="submit" className="grid h-12 cursor-pointer place-items-center rounded-lg border-0 bg-[#ffcc29] text-sm font-bold text-gray-800 disabled:cursor-wait disabled:bg-[#e1e4e9] disabled:text-gray-500" disabled={proses}>{proses ? 'Menyimpan...' : 'SIMPAN'}</button>
      </form>}
    </section>
  </main>;
}
