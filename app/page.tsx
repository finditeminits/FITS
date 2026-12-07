'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from './supabase';
import { formatTanggal } from '../lib/fits/laporan-temuan';
import { ambilRepositori } from '../lib/fits/repositori';
import type { InfoPublik } from '../lib/fits/tipe';
import { LencanaStatus } from './komponen/umum';
import { SapaanBeranda } from './komponen/sapaan-beranda';
import { Bertahap, KartuTautan, Muncul } from './komponen/gerak';
import { LoncengNotifikasi } from './notifikasi/LoncengNotifikasi';
import './home.css';
import logo from './logo.png';

const JUMLAH_TERBARU = 3;

const navigation = [
  { label: 'Beranda', href: '/', icon: '/icons/c9713.svg', active: true },
  { label: 'Laporan', href: '/laporan', icon: '/icons/d872e.svg' },
  { label: 'Temuan', href: '/barang-temuan', icon: '/icons/bf7bc.svg' },
  { label: 'Profil', href: '/profil', icon: '/icons/5c528.svg' },
];

export default function Home() {
  const router = useRouter();
  // UC-02: Halaman Login jadi halaman awal; pengguna tanpa sesi diarahkan ke /masuk.
  // 'memeriksa' menahan isi Beranda supaya tidak berkedip sebelum pengalihan.
  const [sesi, setSesi] = useState<'memeriksa' | 'masuk' | 'kosong'>(supabase ? 'memeriksa' : 'masuk');

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, sesiAuth) => {
      setSesi(sesiAuth?.user ? 'masuk' : 'kosong');
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (sesi === 'kosong') router.replace('/masuk');
  }, [sesi, router]);

  // undefined = masih memuat, null = gagal dimuat
  const [temuan, setTemuan] = useState<InfoPublik[] | null | undefined>(undefined);

  useEffect(() => {
    if (sesi !== 'masuk') return;
    let aktif = true;
    void (async () => ambilRepositori().ambilTemuanTerbaru(JUMLAH_TERBARU))()
      .then(daftar => { if (aktif) setTemuan(daftar); })
      .catch(() => { if (aktif) setTemuan(null); });
    return () => { aktif = false; };
  }, [sesi]);

  if (sesi !== 'masuk') return <main className="home-phone"><p className="home-content" role="status">Memuat...</p></main>;

  return <main className="home-phone">
    <header className="home-header">
      <Link className="home-brand" href="/" aria-label="FITS Beranda"><img src={logo.src} alt="" width={48} height={48} /></Link>
      <div className="home-tools">
        <LoncengNotifikasi />
        <Link href="/profil" aria-label="Profil" className="home-profile"><img src="/icons/5c528.svg" alt="" /></Link>
      </div>
    </header>

    <section className="home-content">
      <SapaanBeranda />

      <Bertahap className="home-actions">
        <KartuTautan href="/lapor-hilang" className="home-action-card report-lost">
          <span className="action-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16 16 5 5M8.5 8.5l4.6 4.6m0-4.6-4.6 4.6"/></svg></span>
          <strong>Lapor Hilang</strong><span>Kehilangan barang?<br />Laporkan di sini.</span>
        </KartuTautan>
        <KartuTautan href="/lapor-temuan" className="home-action-card report-found">
          <span className="action-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 8 9-5 9 5-9 5-9-5Zm0 0v9l9 5 9-5V8M12 13v9m5-11v5l-2-1.2-2 1.2v-5"/></svg></span>
          <strong>Lapor Temuan</strong><span>Bantu kembalikan barang<br />yang kamu temukan.</span>
        </KartuTautan>
      </Bertahap>

      <Muncul jeda={0.25} className="home-section-heading"><h2>Barang Temuan Terbaru</h2><Link href="/barang-temuan">Lihat Semua</Link></Muncul>
      {temuan?.length ? <Bertahap className="home-recent-list">
        {temuan.map(item => <KartuTautan className="home-find-card" href={`/barang-temuan/${item.id}`} key={item.id} angkat={2}>
          <img src={item.fotoBarang} alt={item.namaBarang} />
          <span className="find-copy"><strong>{item.namaBarang}</strong><span>{item.lokasi}</span><small>{formatTanggal(item.tanggalPenemuan)}</small></span>
          <span className="find-status"><LencanaStatus status={item.statusLaporan} /></span>
        </KartuTautan>)}
      </Bertahap> : <p className="home-recent-empty" role={temuan === null ? 'alert' : 'status'}>
        {temuan === undefined ? 'Memuat barang temuan...' : temuan === null ? 'Barang temuan belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.' : 'Belum ada barang temuan yang dilaporkan.'}
      </p>}
    </section>

    <nav className="home-nav" aria-label="Navigasi utama">
      {navigation.map(item => <Link href={item.href} key={item.label} className={item.active ? 'active' : ''} aria-current={item.active ? 'page' : undefined}>
        <img src={item.icon} alt="" /><span>{item.label}</span>
      </Link>)}
    </nav>
  </main>;
}
