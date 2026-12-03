'use client';

// UC-03 Memulihkan Kata Sandi Pengguna: Halaman Lupa Kata Sandi.
import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { kirimTautanPemulihan, periksaEmail } from './repository';

const TOMBOL_UTAMA = 'grid h-12 cursor-pointer place-items-center rounded-lg border-0 bg-[#ffcc29] text-sm font-bold text-gray-800 no-underline disabled:cursor-wait disabled:bg-[#e1e4e9] disabled:text-gray-500';
const TOMBOL_KEDUA = 'h-11 cursor-pointer rounded-lg border border-[#073a75] bg-white text-[13px] font-bold text-[#073a75] disabled:opacity-60';

function LupaKataSandi() {
  // Alternate 4: Halaman Reset mengarahkan ke sini kalau tautan kedaluwarsa atau sudah terpakai.
  const tautanTidakBerlaku = useSearchParams().get('tautan') === 'tidak-berlaku';
  const [email, setEmail] = useState('');
  const [galat, setGalat] = useState('');
  const [terkirim, setTerkirim] = useState('');
  const [pesanUlang, setPesanUlang] = useState('');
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
    setProses(true);
    const galatKirim = await kirimTautanPemulihan(terkirim);
    setProses(false);
    setPesanUlang(galatKirim ?? `Tautan pemulihan baru telah dikirim ke ${terkirim}. Gunakan tautan terbaru.`);
  }

  return <main className="view-phone uc03">
    <header className="view-header">
      <Link href="/uc02" aria-label="Kembali ke Halaman Login"><img src="/uc01/arrow-left.svg" alt="" /></Link>
      <h1>Lupa Kata Sandi</h1>
    </header>
    <section className="view-content">
      <div className="flex flex-col items-center gap-1.5 pb-1 text-center [&_h2]:mt-1.5 [&_h2]:mb-0 [&_h2]:text-xl [&_h2]:text-[#073a75] [&_p]:m-0 [&_p]:text-xs [&_p]:leading-[18px] [&_p]:text-gray-500">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-[#edf3fa] [&_img]:h-[30px] [&_img]:w-[30px]"><img src="/uc01/email.svg" alt="" /></span>
        <h2>Pulihkan Kata Sandi</h2>
        <p>Masukkan email ITS akunmu. FITS akan mengirim tautan untuk membuat kata sandi baru.</p>
      </div>

      {tautanTidakBerlaku && !terkirim && <p className="m-0 rounded-lg bg-red-50 px-3 py-2.5 text-xs leading-[18px] text-red-700" role="alert">
        Tautan pemulihan sudah kedaluwarsa atau sudah terpakai. Minta tautan baru di bawah ini.</p>}

      {terkirim ? <>
        <div className="rounded-xl border border-[#c9d8ec] bg-[#edf3fa] p-3 text-xs leading-[18px] [&_p]:mt-1.5 [&_p]:mb-0" role="status">
          <strong className="text-[#073a75]">Tautan Pemulihan Dikirim</strong>
          <p>Jika <b>{terkirim}</b> terdaftar di FITS, tautan pemulihan sudah dikirim ke email tersebut. Tautan hanya bisa dipakai satu kali.</p>
        </div>
        {pesanUlang && <p className="m-0 text-xs text-gray-600" role="status">{pesanUlang}</p>}
        <button type="button" className={TOMBOL_KEDUA} onClick={kirimUlang} disabled={proses}>{proses ? 'Mengirim...' : 'Kirim Ulang'}</button>
        <Link className={TOMBOL_UTAMA} href="/uc02">Ke Halaman Login</Link>
      </> : <form noValidate onSubmit={kirim} className="flex !flex-none flex-col gap-3 rounded-xl border border-[#dde1e7] bg-white p-5 [&_label]:flex [&_label]:flex-col [&_label]:gap-1.5 [&_label]:text-[13px] [&_label]:font-semibold [&_input]:box-border [&_input]:!h-11 [&_input]:w-full [&_input]:!rounded-lg [&_input]:border [&_input]:!border-[#dde1e7] [&_input]:!px-3 [&_input]:!text-[13px] [&_input]:font-normal [&_small]:text-[11px] [&_small]:font-normal [&_small]:text-red-700">
        <label className={galat ? '[&_input]:!border-red-600 [&_input]:!bg-red-50' : ''}>
          <span>Email ITS <span className="text-red-600">*</span></span>
          <input type="email" name="email" autoComplete="email" placeholder="nama@student.its.ac.id" value={email} onChange={(e) => setEmail(e.target.value)} />
          {galat && <small role="alert">{galat}</small>}
        </label>
        <button type="submit" className={TOMBOL_UTAMA} disabled={proses}>{proses ? 'Mengirim...' : 'KIRIM TAUTAN'}</button>
        <p className="m-0 text-center text-xs text-gray-500 [&_a]:font-bold [&_a]:text-[#073a75]">Ingat kata sandimu? <Link href="/uc02">Masuk</Link></p>
      </form>}
    </section>
  </main>;
}

export default function LupaKataSandiPage() {
  return <Suspense fallback={null}><LupaKataSandi /></Suspense>;
}
