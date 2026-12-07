'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from './supabase';
import { SapaanBeranda } from './komponen/sapaan-beranda';
import { Bertahap, KartuTautan, Muncul } from './komponen/gerak';
import { LoncengNotifikasi } from './notifikasi/LoncengNotifikasi';
import { TemuanTerbaru } from './komponen/temuan-terbaru';
import { IkonNav } from './komponen/umum';
import { KerangkaBeranda } from './komponen/kerangka';
import { cekPetugas } from './verifikasi-klaim/repository';
import { tujuanPemulihanDariBeranda } from '../lib/supabase/konfigurasi';
import './home.css';
import logo from './logo.png';

const navigation = [
  { label: 'Beranda', href: '/', icon: '/icons/c9713.svg', active: true },
  { label: 'Laporan', href: '/laporan', icon: '/icons/d872e.svg' },
  { label: 'Temuan', href: '/barang-temuan', icon: '/icons/bf7bc.svg' },
  { label: 'Profil', href: '/profil', icon: '/icons/5c528.svg' },
];

export default function Home() {
  const router = useRouter();
  // UC-02: Halaman Login jadi halaman awal; pengguna tanpa sesi diarahkan ke /masuk.
  // UC-02 alternate 6: bagi Petugas, Halaman Petugas menggantikan Beranda.
  // 'memeriksa' dan 'peran' menahan isi Beranda supaya tidak berkedip sebelum pengalihan.
  const [sesi, setSesi] = useState<'memeriksa' | 'peran' | 'masuk' | 'kosong'>(supabase ? 'memeriksa' : 'masuk');

  useEffect(() => {
    const tujuanPemulihan = tujuanPemulihanDariBeranda(new URL(window.location.href));
    if (tujuanPemulihan) { window.location.replace(tujuanPemulihan); return; }
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, sesiAuth) => {
      setSesi((lama) => sesiAuth?.user ? (lama === 'masuk' ? 'masuk' : 'peran') : 'kosong');
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (sesi === 'kosong') router.replace('/masuk');
    if (sesi !== 'peran') return;
    let aktif = true;
    cekPetugas()
      .then((akses) => { if (!aktif) return; if (akses === 'petugas') router.replace('/petugas'); else setSesi('masuk'); })
      .catch(() => { if (aktif) setSesi('masuk'); });
    return () => { aktif = false; };
  }, [sesi, router]);

  if (sesi !== 'masuk') return <main className="home-phone"><KerangkaBeranda /></main>;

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
      <TemuanTerbaru />
    </section>

    <nav className="home-nav" aria-label="Navigasi utama">
      {navigation.map(item => <Link href={item.href} key={item.label} className={item.active ? 'active' : ''} aria-current={item.active ? 'page' : undefined}>
        <IkonNav src={item.icon} /><span>{item.label}</span>
      </Link>)}
    </nav>
  </main>;
}
