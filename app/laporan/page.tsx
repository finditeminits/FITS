'use client';

// UC-08 Memantau Status Laporan: Halaman Laporan Saya (view page).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { alamatFoto, ambilLaporanSaya, keadaanDaftarLaporan, tanggal, warnaStatus } from './repository';
import type { Hasil, JenisLaporan, LaporanSaya } from './types';

const JENIS: (JenisLaporan | 'Semua')[] = ['Semua', 'Kehilangan', 'Temuan'];
const NAV = [['c9713.svg', 'Beranda', '/'], ['d872e.svg', 'Laporan', '/laporan'], ['bf7bc.svg', 'Temuan', '/barang-temuan'], ['5c528.svg', 'Profil', '/profil']];

export default function LaporanSayaPage() {
  const [jenis, setJenis] = useState<JenisLaporan | 'Semua'>('Semua');
  const [status, setStatus] = useState('Semua');
  const [daftarStatus, setDaftarStatus] = useState<string[]>([]);
  const [jumlahTotal, setJumlahTotal] = useState<number | null>(null);
  const [hasil, setHasil] = useState<Hasil<LaporanSaya[]> | null>(null);
  const [foto, setFoto] = useState<Record<string, string>>({});

  // Pilihan status diambil dari status yang memang dimiliki laporan akun ini.
  useEffect(() => {
    ambilLaporanSaya(null, null).then((h) => {
      if (h.status === 'ok') setJumlahTotal(h.data.length);
      if (h.status === 'ok') setDaftarStatus([...new Set(h.data.map((l) => l.status_laporan))].sort());
    });
  }, []);

  useEffect(() => {
    // Saringan bisa diganti sebelum hasil sebelumnya tiba; hasil yang terlambat diabaikan.
    let aktif = true;
    setHasil(null);
    ambilLaporanSaya(status === 'Semua' ? null : status, jenis === 'Semua' ? null : jenis).then(async (h) => {
      if (!aktif) return;
      setHasil(h);
      if (h.status !== 'ok') return;
      const pasangan = await Promise.all(h.data.map(async (l) => [l.id, await alamatFoto(l.jenis, l.foto_barang)] as const));
      if (aktif) setFoto(Object.fromEntries(pasangan.filter(([, url]) => url)) as Record<string, string>);
    });
    return () => { aktif = false; };
  }, [jenis, status]);

  const daftar = hasil?.status === 'ok' ? hasil.data : [];
  const keadaan = keadaanDaftarLaporan({ jumlahTampil: daftar.length, jumlahTotal, jenis, status });

  return <main className="view-phone uc08">
    <header className="view-header"><Link href="/" aria-label="Kembali"><img src="/uc08/5ce6a.svg" alt="" /></Link><h1>Laporan Saya</h1></header>
    <section className="view-content">
      {hasil?.status === 'belum-masuk' ? <div className="flex flex-col items-center gap-2.5 py-6 text-center text-[13px] text-gray-500 [&_img]:w-24">
        <p>Masuk terlebih dahulu untuk melihat laporanmu.</p>
        <Link href="/masuk?next=/laporan" className="inline-grid min-h-9 place-items-center rounded-lg bg-[#ffcc29] px-3.5 text-[13px] font-bold text-gray-800 no-underline">Masuk</Link>
      </div> : <>
        <div className="filter-group"><span>Jenis laporan</span><div className="pills">
          {JENIS.map((x) => <button key={x} className={jenis === x ? 'chosen' : ''} onClick={() => setJenis(x)}>{x}</button>)}
        </div></div>
        <div className="filter-group"><span>Status</span><div className="pills">
          {['Semua', ...daftarStatus].map((x) => <button key={x} className={status === x ? 'chosen' : ''} onClick={() => setStatus(x)}>{x}</button>)}
        </div></div>
        {!hasil && <p className="no-results">Memuat laporan...</p>}
        {hasil?.status === 'galat' && <p className="no-results !text-red-700" role="alert">{hasil.pesan}</p>}
        {hasil?.status === 'ok' && <>
          <div className="results-count"><span>{daftar.length} LAPORAN</span><b>Terbaru</b></div>
          {daftar.map((l) => <article className="report-card" key={l.jenis + l.id}>
            <div className="report-top">
              <img className="report-photo" src={foto[l.id] ?? '/uc08/no-photo.svg'} alt={l.barang_nama} />
              <div><h2>{l.barang_nama}</h2><p>Jenis Laporan: {l.jenis}</p><strong>{l.nomor_laporan}</strong><p>{tanggal(l.tanggal ?? l.created_at)}</p></div>
            </div>
            <div className="report-bottom">
              <span className={'badge ' + warnaStatus(l.status_laporan)}>{l.status_laporan}</span>
              <Link className="flex items-center gap-1 text-xs font-semibold text-[#073a75] no-underline [&_img]:h-4 [&_img]:w-4" href={`/laporan/${l.id}?jenis=${l.jenis}`}>Detail <img src="/uc08/8c878.svg" alt="" /></Link>
            </div>
          </article>)}
          {keadaan === 'belum-punya' && <div className="flex flex-col items-center gap-2.5 py-6 text-center text-[13px] text-gray-500 [&_img]:w-24">
            <img src="/uc08/empty-reports.svg" alt="" /><p>Belum Ada Laporan</p>
            <div className="flex w-full gap-2.5">
              <Link href="/lapor-hilang" className="grid min-h-11 flex-1 place-items-center rounded-lg bg-[#ffcc29] px-3 text-[13px] font-bold text-gray-800 no-underline">Lapor Kehilangan</Link>
              <Link href="/lapor-temuan" className="grid min-h-11 flex-1 place-items-center rounded-lg border border-[#073a75] bg-white px-3 text-[13px] font-bold text-[#073a75] no-underline">Lapor Temuan</Link>
            </div>
          </div>}
          {keadaan === 'saringan-kosong' && <p className="no-results" role="status">Tidak ada laporan yang sesuai filter</p>}
        </>}
      </>}
    </section>
    <nav className="view-nav" aria-label="Navigasi">{NAV.map(([ikon, label, href]) =>
      <Link key={label} href={href} className={'flex flex-1 flex-col items-center justify-center gap-[5px] text-[11px] no-underline ' + (label === 'Laporan' ? 'border-t-2 border-[#073a75] font-semibold text-[#073a75]' : 'text-gray-500')}><img src={'/uc08/' + ikon} alt="" /><span>{label}</span></Link>)}
    </nav>
  </main>;
}
