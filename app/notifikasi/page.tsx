'use client';

// UC-09 Menerima Notifikasi: Halaman Notifikasi (view page).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import IzinPush, { PeringatanIzinPush } from './IzinPush';
import { ambilNotifikasi, ambilNotifikasiUntukDibuka, bukaNotifikasi } from './repository';
import { NavBawah } from '../komponen/umum';
import { Kerangka } from '../komponen/kerangka';
import type { HasilNotifikasi, JenisNotifikasi, Notifikasi } from './types';

// Pembeda visual tiap jenis notifikasi
const TAMPILAN: Record<JenisNotifikasi, { judul: string; ikon: string; kelas: string }> = {
  'Tanggal Kadaluarsa': { judul: 'Masa Aktif Laporan Hampir Berakhir', ikon: 'notif-kadaluarsa', kelas: 'bg-[#fff7d6]' },
  'Hasil Verifikasi Klaim': { judul: 'Hasil Verifikasi Klaim', ikon: 'notif-klaim', kelas: 'bg-green-100' },
  'Kecocokan Baru': { judul: 'Barang Serupa Ditemukan!', ikon: 'notif-kecocokan', kelas: 'bg-[#edf3fa]' },
  'Perubahan Status': { judul: 'Status Barang Diperbarui', ikon: 'notif-status', kelas: 'bg-[#f1f2f4]' },
};

function waktuPendek(waktu: string) {
  return new Date(waktu).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' WIB';
}

export default function HalamanNotifikasi() {
  const router = useRouter();
  const [hasil, setHasil] = useState<HasilNotifikasi | null>(null);
  const [tujuanLogin, setTujuanLogin] = useState('/masuk');

  useEffect(() => {
    let terpasang = true;
    const id = new URLSearchParams(window.location.search).get('buka');
    if (id) setTujuanLogin(`/masuk?next=${encodeURIComponent(`/notifikasi?buka=${id}`)}`);
    void (async () => {
      const notifikasi = id ? await ambilNotifikasiUntukDibuka(id) : null;
      if (!terpasang) return;
      if (notifikasi) {
        const tujuan = await bukaNotifikasi(notifikasi);
        if (!terpasang) return;
        if (tujuan !== '/notifikasi') {
          router.replace(tujuan);
          return;
        }
      }
      const data = await ambilNotifikasi();
      if (terpasang) setHasil(data);
    })().catch(() => {
      if (terpasang) setHasil({ status: 'galat', pesan: 'Notifikasi belum bisa dimuat. Coba muat ulang halaman.' });
    });
    return () => { terpasang = false; };
  }, [router]);

  async function pilih(notifikasi: Notifikasi) {
    const tujuan = await bukaNotifikasi(notifikasi);
    if (tujuan === '/notifikasi') setHasil(await ambilNotifikasi());
    else router.push(tujuan);
  }

  const daftar = hasil?.status === 'ok' ? hasil.daftar : [];
  return <main className="view-phone uc09">
    <header className="view-header">
      <Link href="/" aria-label="Kembali ke Beranda"><img src="/uc09/arrow-left.svg" alt="" /></Link>
      <h1 className="flex-1">Notifikasi</h1>
    </header>
    <section className="view-content">
      {!hasil && <Kerangka bentuk="notifikasi" />}
      {hasil?.status === 'belum-masuk' && <div className="flex flex-col items-stretch gap-2.5 text-center text-[13px] text-gray-600">
        <p>Masuk terlebih dahulu untuk melihat notifikasi.</p>
        <Link href={tujuanLogin} className="grid h-11 place-items-center rounded-lg bg-[#ffcc29] font-bold text-gray-800 no-underline">Masuk</Link>
      </div>}
      {hasil?.status === 'galat' && <p className="m-0 text-xs text-red-700" role="alert">{hasil.pesan}</p>}
      {hasil?.status === 'ok' && <>
        <PeringatanIzinPush />
        {!daftar.length && <p className="m-0 text-xs text-gray-500">Belum ada notifikasi.</p>}
        {daftar.map((n) => {
          const t = TAMPILAN[n.jenis];
          return <button type="button" key={n.id} className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl border border-[#dde1e7] bg-white p-3 text-left text-inherit" onClick={() => pilih(n)}>
            <span className={'grid h-8 w-8 shrink-0 place-items-center rounded-lg [&_img]:h-[18px] [&_img]:w-[18px] ' + t.kelas}><img src={`/uc09/${t.ikon}.svg`} alt="" /></span>
            <span className="flex flex-1 flex-col gap-1 [&_strong]:text-[13px] [&_span]:text-xs [&_span]:leading-[17px] [&_span]:text-gray-600 [&_small]:text-[11px] [&_small]:text-gray-400">
              <strong>{t.judul}</strong>
              <span>{n.pesan}</span>
              <small>{waktuPendek(n.created_at)}</small>
            </span>
            <span className="relative flex w-3.5 shrink-0 items-center self-stretch">
              {!n.sudah_dibaca && <img className="absolute top-0 left-px h-3 w-3" src="/uc09/notif-belum-dibaca.svg" alt="Belum dibaca" />}
              <img className="h-3.5 w-3.5" src="/uc09/notif-chevron.svg" alt="" />
            </span>
          </button>;
        })}
        <IzinPush />
      </>}
    </section>
    <NavBawah />
  </main>;
}
