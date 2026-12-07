'use client';

// UC-01: halaman tujuan tautan verifikasi di email.
// Supabase memproses tautan dan mengaktifkan akun; halaman ini menampilkan hasilnya.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../supabase';
import { bacaTautanVerifikasi } from '../repository';

type Keadaan = { status: 'memuat' } | { status: 'berhasil'; nama: string } | { status: 'gagal'; pesan: string };

const TAUTAN_TIDAK_BERLAKU: Keadaan = {
  status: 'gagal', pesan: 'Tautan verifikasi tidak berlaku atau sudah dipakai.',
};

async function periksaVerifikasi(): Promise<Keadaan> {
  const alamat = new URL(window.location.href);
  const token = bacaTautanVerifikasi(alamat);
  if (alamat.hash || alamat.search) window.history.replaceState(window.history.state, '', alamat.pathname);
  if (!token) return TAUTAN_TIDAK_BERLAKU;
  if (!supabase) return { status: 'gagal', pesan: 'Konfigurasi Supabase belum tersedia.' };
  const { data, error } = await supabase.auth.setSession(token);
  if (error || !data.user?.email_confirmed_at) return TAUTAN_TIDAK_BERLAKU;
  const nama = data.user.user_metadata?.nama;
  return { status: 'berhasil', nama: typeof nama === 'string' ? nama : '' };
}

export default function Terverifikasi() {
  const [keadaan, setKeadaan] = useState<Keadaan>({ status: 'memuat' });
  const pemeriksaan = useRef<Promise<Keadaan> | null>(null);

  useEffect(() => {
    let aktif = true;
    pemeriksaan.current ??= periksaVerifikasi().catch(() => ({
      status: 'gagal', pesan: 'Verifikasi belum bisa diperiksa. Coba buka tautan lagi atau minta tautan baru.',
    }));
    void pemeriksaan.current.then(hasil => { if (aktif) setKeadaan(hasil); });
    return () => { aktif = false; };
  }, []);

  return <main className="view-phone uc01">
    <header className="view-header"><h1>Verifikasi Akun</h1></header>
    <section className="view-content items-center justify-center text-center [&_h2]:mt-2 [&_h2]:mb-0 [&_h2]:text-[#073a75] [&_p]:m-0 [&_p]:text-[13px] [&_p]:text-gray-600">
      {keadaan.status === 'memuat' && <p className="m-0 text-xs text-gray-600 ">Memeriksa tautan verifikasi...</p>}
      {keadaan.status === 'berhasil' && <>
        <span className="grid h-16 w-16 place-items-center rounded-full bg-green-600 [&_img]:h-[30px] [&_img]:w-[30px]"><img src="/uc01/check-putih.svg" alt="" /></span>
        <h2>Akun Berhasil Diverifikasi</h2>
        <p>{keadaan.nama ? `Halo, ${keadaan.nama}! ` : ''}Akun FITS kamu sudah aktif dan siap digunakan.</p>
        <Link className="grid h-12 cursor-pointer place-items-center rounded-lg border-0 bg-[#ffcc29] text-sm font-bold text-gray-800 no-underline disabled:cursor-wait disabled:bg-[#e1e4e9] disabled:text-gray-500 mt-3 w-full" href="/">MASUK KE FITS</Link>
      </>}
      {keadaan.status === 'gagal' && <>
        <span className="grid h-16 w-16 place-items-center rounded-full bg-[#edf3fa] [&_img]:h-[30px] [&_img]:w-[30px]"><img src="/uc01/info-navy.svg" alt="" /></span>
        <h2>Tautan Tidak Berlaku</h2>
        <p>{keadaan.pesan}</p>
        <p>Masuk dari Halaman Login. Kalau akun belum aktif, tekan Kirim Ulang Tautan Verifikasi di sana.</p>
        <Link className="grid h-12 cursor-pointer place-items-center rounded-lg border-0 bg-[#ffcc29] text-sm font-bold text-gray-800 no-underline mt-3 w-full" href="/masuk">Ke Halaman Login</Link>
      </>}
    </section>
  </main>;
}
