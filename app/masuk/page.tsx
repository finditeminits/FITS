'use client';

// UC-02 Login ke Akun FITS: Halaman Login.
// Juga tujuan UC-01 (setelah daftar), UC-03 (kata sandi diubah), dan UC-17 (setelah keluar).
import { Suspense, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { kunciLoginBeranda } from '../supabase';
import { kirimUlangTautan } from '../daftar/repository';
import { jamWIB, masuk, periksaIsianMasuk } from './repository';
import type { GalatMasuk, IsianMasuk } from './types';
import logo from '../logo.png';
import { TombolLihatSandi } from '../komponen/tombol-lihat-sandi';

type Pesan = { nada: 'info' | 'galat'; teks: string };

function pesanAwal(params: URLSearchParams): Pesan | null {
  if (params.get('daftar') === '1') {
    return { nada: 'info', teks: `Pendaftaran berhasil. Periksa email ${params.get('email') ?? ''} dan tekan tautan verifikasi untuk mengaktifkan akun.` };
  }
  if (params.get('keluar') === '1') return { nada: 'info', teks: 'Kamu sudah keluar dari akun FITS.' };
  if (params.get('sandi') === 'diubah') return { nada: 'info', teks: 'Kata sandi berhasil diubah. Masuk dengan kata sandi baru.' };
  return null;
}

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const [isian, setIsian] = useState<IsianMasuk>({ identitas: params.get('email') ?? '', kataSandi: '' });
  const [galat, setGalat] = useState<GalatMasuk>({});
  const [pesan, setPesan] = useState<Pesan | null>(() => pesanAwal(params));
  // Email yang bisa dikirimi ulang tautan verifikasi (setelah daftar, atau akun belum diverifikasi).
  const [emailVerifikasi, setEmailVerifikasi] = useState(params.get('daftar') === '1' ? params.get('email') ?? '' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [proses, setProses] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses) return;
    const galatIsian = periksaIsianMasuk(isian);
    setGalat(galatIsian);
    if (Object.keys(galatIsian).length) { setPesan(null); return; }

    setProses(true); setPesan(null);
    const hasil = await masuk(isian, params.get('next'));
    setProses(false);
    if (hasil.status === 'berhasil') {
      if (hasil.tujuan === '/') sessionStorage.setItem(kunciLoginBeranda, hasil.idAkun);
      router.replace(hasil.tujuan);
      return;
    }
    if (hasil.status === 'belum-verifikasi') {
      setEmailVerifikasi(hasil.email);
      setPesan({ nada: 'galat', teks: 'Akun belum diverifikasi. Tekan tautan verifikasi di email, atau kirim ulang tautannya.' });
      return;
    }
    if (hasil.status === 'ditahan') {
      setPesan({ nada: 'galat', teks: `Terlalu banyak percobaan masuk. Upaya masuk ditahan sementara sampai pukul ${jamWIB(hasil.sampai)}.` });
      return;
    }
    setPesan({ nada: 'galat', teks: hasil.pesan });
  }

  async function kirimUlang() {
    setProses(true);
    const galatKirim = await kirimUlangTautan(emailVerifikasi);
    setProses(false);
    setPesan(galatKirim
      ? { nada: 'galat', teks: galatKirim }
      : { nada: 'info', teks: `Tautan verifikasi baru telah dikirim ke ${emailVerifikasi}. Tautan sebelumnya tidak berlaku.` });
  }

  return <main className="view-phone login-page">
    <header className="view-header"><h1>Masuk ke Akun FITS</h1></header>
    <section className="login-content"><div className="login-intro"><img className="fits-logo" src={logo.src} alt="Logo FITS" width={96} height={96} /><h2>Selamat Datang di FITS</h2><p>Masuk untuk menemukan atau melaporkan barang di lingkungan ITS.</p></div>
      <form method="post" className="login-card" onSubmit={submit} noValidate>
        {pesan && <p className={'login-message ' + (pesan.nada === 'galat' ? 'rounded-lg bg-red-50 px-3 py-2.5 !text-red-700' : 'rounded-lg bg-[#edf3fa] px-3 py-2.5')} role={pesan.nada === 'galat' ? 'alert' : 'status'}>{pesan.teks}</p>}
        {emailVerifikasi && <button type="button" className="h-11 cursor-pointer rounded-lg border border-[#073a75] bg-white text-[13px] font-bold text-[#073a75] disabled:opacity-60" onClick={kirimUlang} disabled={proses}>Kirim Ulang Tautan Verifikasi</button>}
        <label className={galat.identitas ? '[&_input]:!border-red-600 [&_input]:!bg-red-50' : ''}>Email ITS atau NRP
          <input name="identitas" autoComplete="username" placeholder="NRP atau email ITS" aria-describedby="petunjuk-identitas" value={isian.identitas} onChange={(e) => setIsian({ ...isian, identitas: e.target.value })} />
          {galat.identitas
            ? <small className="mt-1 block font-normal text-red-700">{galat.identitas}</small>
            : <small id="petunjuk-identitas" className="!text-[11px] leading-snug">Gunakan NRP atau email resmi ITS <span className="whitespace-nowrap">(@student.its.ac.id / @its.ac.id).</span></small>}
        </label>
        <div><label className={galat.kataSandi ? '[&_input]:!border-red-600 [&_input]:!bg-red-50' : ''}>Kata Sandi<span className="password-field"><input name="password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} placeholder="Masukkan kata sandi" value={isian.kataSandi} onChange={(e) => setIsian({ ...isian, kataSandi: e.target.value })} /><TombolLihatSandi tampil={showPassword} ubah={() => setShowPassword(!showPassword)} /></span>
          {galat.kataSandi && <small className="mt-1 block font-normal text-red-700">{galat.kataSandi}</small>}</label>
          <Link className="forgot w-fit no-underline" href="/lupa-kata-sandi">Lupa Kata Sandi?</Link></div>
        <button className="login-submit disabled:cursor-wait disabled:bg-[#e1e4e9]" type="submit" disabled={proses}>{proses ? 'Memproses...' : 'MASUK'}</button>
        <p className="signup">Belum memiliki akun? <Link className="font-semibold text-[#073a75]" href="/daftar">Daftar Akun</Link></p>
      </form>
    </section>
  </main>;
}

export default function LoginPage() {
  return <Suspense fallback={null}><Login /></Suspense>;
}
