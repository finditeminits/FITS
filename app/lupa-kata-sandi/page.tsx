'use client';

// UC-03 Memulihkan Kata Sandi Pengguna: Halaman Lupa Kata Sandi.
import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { kirimTautanPemulihan, periksaEmail } from './repository';

const TOMBOL_UTAMA = 'grid h-12 cursor-pointer place-items-center rounded-lg border-0 bg-[#ffcc29] text-sm font-bold text-gray-800 no-underline disabled:cursor-wait disabled:bg-[#e1e4e9] disabled:text-gray-500';
const TOMBOL_KEDUA = 'h-11 cursor-pointer rounded-lg border border-[#073a75] bg-white text-[13px] font-bold text-[#073a75] disabled:opacity-60';
const KARTU_FORM = 'flex !flex-none flex-col gap-3 rounded-xl border border-[#dde1e7] bg-white p-4 [&_label]:flex [&_label]:flex-col [&_label]:gap-2 [&_label]:text-[13px] [&_label]:font-semibold [&_input]:box-border [&_input]:!h-12 [&_input]:w-full [&_input]:!rounded-lg [&_input]:border [&_input]:!border-[#dde1e7] [&_input]:!px-3 [&_input]:!text-[13px] [&_input]:font-normal [&_small]:text-[11px] [&_small]:font-normal [&_small]:text-red-700';
const TAUTAN_LOGIN = 'py-1 text-center text-xs font-bold text-[#073a75] no-underline';

function LupaKataSandi() {
  // Alternate 4: Halaman Reset mengarahkan ke sini kalau tautan kedaluwarsa atau sudah terpakai.
  const tautanTidakBerlaku = useSearchParams().get('tautan') === 'tidak-berlaku';
  const [email, setEmail] = useState('');
  const [galat, setGalat] = useState('');
  const [terkirim, setTerkirim] = useState('');
  const [dikirimUlang, setDikirimUlang] = useState(false);
  const [proses, setProses] = useState(false);

  async function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses) return;
    // Alternate 1: email bukan berdomain its.ac.id ditolak.
    const galatEmail = periksaEmail(email);
    setGalat(galatEmail ?? '');
    if (galatEmail) return;
    setProses(true);
    const galatKirim = await kirimTautanPemulihan(email);
    setProses(false);
    if (galatKirim) { setGalat(galatKirim); return; }
    setTerkirim(email.trim().toLowerCase());
  }

  // Alternate 3: Kirim Ulang menerbitkan tautan baru; tautan sebelumnya tidak berlaku.
  async function kirimUlang() {
    if (proses) return;
    setGalat('');
    setProses(true);
    const galatKirim = await kirimTautanPemulihan(terkirim);
    setProses(false);
    if (galatKirim) { setGalat(galatKirim); return; }
    setDikirimUlang(true);
  }

  return <main className="view-phone uc03">
    <header className="view-header">
      <Link href="/masuk" aria-label="Kembali ke Halaman Login"><img src="/uc01/arrow-left.svg" alt="" /></Link>
      <h1>Lupa Kata Sandi</h1>
    </header>
    <section className="view-content">
      <div className="flex flex-col items-center gap-3 py-5 text-center">
        <span className="grid h-20 w-20 place-items-center rounded-xl bg-[#edf3fa] [&_img]:h-[30px] [&_img]:w-[30px]"><img src="/uc01/email.svg" alt="" /></span>
        <h2 className="m-0 text-xl text-[#1f2937]">Lupa Kata Sandi?</h2>
        <p className="m-0 text-sm leading-5 text-gray-500">Masukkan email ITS yang terdaftar untuk menerima tautan pemulihan kata sandi.</p>
      </div>

      {tautanTidakBerlaku && !terkirim && <p className="m-0 rounded-lg bg-red-50 px-3 py-2.5 text-xs leading-[18px] text-red-700" role="alert">
        Tautan pemulihan sudah kedaluwarsa atau sudah terpakai. Minta tautan baru di bawah ini.</p>}

      {terkirim ? <div className={KARTU_FORM}>
        <label>Email ITS<input type="email" value={terkirim} readOnly /></label>
        <div className="rounded-lg bg-[#edf3fa] p-3 text-xs leading-[18px] text-[#073a75]" role="status">
          <strong>{dikirimUlang ? 'Permintaan Kirim Ulang' : 'Periksa Email Kamu'}</strong>
          <p className="mt-1.5 mb-0">{dikirimUlang
            ? 'Jika email terdaftar, periksa kotak masuk atau spam sesaat lagi. Gunakan tautan terbaru yang kamu terima.'
            : 'Jika email terdaftar di FITS, tautan pemulihan akan dikirimkan. Periksa kotak masuk atau folder spam.'}</p>
          {/* Hasil kirim selalu sama (lihat kirimTautanPemulihan), jadi keterlambatan email dijelaskan untuk semua orang. */}
          <p className="mt-1.5 mb-0">Email bisa datang beberapa menit kemudian. Kalau belum ada, tunggu beberapa menit sebelum menekan Kirim Ulang.</p>
        </div>
        {galat && <p className="m-0 text-xs text-red-700" role="alert">{galat}</p>}
        <button type="button" className={TOMBOL_KEDUA} onClick={kirimUlang} disabled={proses}>{proses ? 'Mengirim...' : 'Kirim Ulang'}</button>
        <Link className={TAUTAN_LOGIN} href="/masuk">Kembali ke Login</Link>
      </div> : <form method="post" noValidate onSubmit={kirim} className={KARTU_FORM}>
        <label className={galat ? '[&_input]:!border-red-600 [&_input]:!bg-red-50' : ''}>
          <span>Email ITS <span className="text-red-600">*</span></span>
          <input type="email" name="email" autoComplete="email" placeholder="Email @student.its.ac.id atau @its.ac.id" value={email} onChange={(e) => { setEmail(e.target.value); setGalat(''); }}
            aria-invalid={!!galat} aria-describedby={galat ? 'galat-email-pemulihan' : undefined} />
          {galat && <small id="galat-email-pemulihan" role="alert">{galat}</small>}
        </label>
        <button type="submit" className={TOMBOL_UTAMA} disabled={proses}>{proses ? 'Mengirim...' : 'KIRIM TAUTAN'}</button>
        <Link className={TAUTAN_LOGIN} href="/masuk">Kembali ke Login</Link>
      </form>}
    </section>
  </main>;
}

export default function LupaKataSandiPage() {
  return <Suspense fallback={null}><LupaKataSandi /></Suspense>;
}
