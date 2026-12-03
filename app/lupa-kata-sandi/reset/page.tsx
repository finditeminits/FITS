'use client';

// UC-03 Memulihkan Kata Sandi Pengguna: Halaman Reset Kata Sandi (tujuan Tautan Pemulihan di email).
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { mulaiPemulihan, periksaSandiBaru } from '../repository';
import type { GalatSandiBaru, IsianSandiBaru, KeadaanTautan } from '../types';

const KOLOM: { nama: keyof IsianSandiBaru; label: string; petunjuk: string }[] = [
  { nama: 'kataSandi', label: 'Kata Sandi Baru', petunjuk: 'Minimal 8 karakter' },
  { nama: 'ulangan', label: 'Ulangi Kata Sandi Baru', petunjuk: 'Ulangi kata sandi baru' },
];

export default function ResetKataSandi() {
  const router = useRouter();
  const [keadaan, setKeadaan] = useState<KeadaanTautan>('memeriksa');
  const [isian, setIsian] = useState<IsianSandiBaru>({ kataSandi: '', ulangan: '' });
  const [galat, setGalat] = useState<GalatSandiBaru>({});
  const [pesan, setPesan] = useState('');
  const [lihatSandi, setLihatSandi] = useState(false);
  const [proses, setProses] = useState(false);
  const pemulihan = useRef<ReturnType<typeof mulaiPemulihan> | undefined>(undefined);

  // periksaTautanPemulihan(): tautan kedaluwarsa atau sudah terpakai -> Halaman Lupa Kata Sandi (alternate 4).
  useEffect(() => {
    if (pemulihan.current === undefined) pemulihan.current = mulaiPemulihan();
    let aktif = true;
    const siap = pemulihan.current?.siap ?? Promise.resolve(false);
    void siap.then((berlaku) => {
      if (aktif) setKeadaan(berlaku ? 'berlaku' : 'tidak-berlaku');
    });
    return () => { aktif = false; };
  }, []);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses || !pemulihan.current) return;
    setPesan('');
    // Alternate 5: kata sandi terlalu pendek atau ulangan tidak sama.
    const galatIsian = periksaSandiBaru(isian);
    setGalat(galatIsian);
    if (Object.keys(galatIsian).length) return;
    setProses(true);
    const galatSimpan = await pemulihan.current.simpan(isian);
    if (galatSimpan) { setProses(false); setPesan(galatSimpan); return; }
    router.replace('/masuk?sandi=diubah');
  }

  return <main className="view-phone uc03">
    <header className="view-header">
      <Link href="/lupa-kata-sandi" aria-label="Kembali ke Lupa Kata Sandi"><img src="/uc01/arrow-left.svg" alt="" /></Link>
      <h1>{keadaan === 'tidak-berlaku' ? 'Lupa Kata Sandi' : 'Reset Kata Sandi'}</h1>
    </header>
    <section className="view-content">
      {keadaan === 'memeriksa' && <p className="m-0 text-xs text-gray-600" role="status">Memeriksa tautan pemulihan...</p>}
      {keadaan === 'tidak-berlaku' && <>
        <div className="flex flex-col items-center gap-3 pt-8 pb-3 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-xl bg-red-50 text-red-700" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 2 21h20L12 3ZM12 9v4m0 3.5v.5" /></svg>
          </span>
          <h2 className="m-0 text-xl">Tautan Tidak Berlaku</h2>
          <p className="m-0 text-sm leading-5 text-gray-500">Tautan pemulihan sudah kedaluwarsa atau sudah digunakan.</p>
        </div>
        <p className="m-0 rounded-lg bg-red-50 p-3 text-xs leading-5 text-red-700" role="alert">Minta tautan pemulihan baru untuk melanjutkan.</p>
        <Link href="/lupa-kata-sandi" className="grid h-12 place-items-center rounded-lg bg-[#ffcc29] text-sm font-bold text-gray-800 no-underline">MINTA TAUTAN BARU</Link>
      </>}
      {keadaan === 'berlaku' && <>
        <div className="flex flex-col items-center gap-1.5 pb-1 text-center [&_h2]:mt-1.5 [&_h2]:mb-0 [&_h2]:text-xl [&_h2]:text-[#073a75] [&_p]:m-0 [&_p]:text-xs [&_p]:leading-[18px] [&_p]:text-gray-500">
          <h2>Buat Kata Sandi Baru</h2>
          <p>Kata sandi baru minimal 8 karakter dan harus diulang dengan sama.</p>
        </div>
        <form method="post" noValidate onSubmit={simpan} className="flex !flex-none flex-col gap-3 rounded-xl border border-[#dde1e7] bg-white p-5 [&_label]:flex [&_label]:flex-col [&_label]:gap-1.5 [&_label]:text-[13px] [&_label]:font-semibold [&_input]:box-border [&_input]:!h-11 [&_input]:w-full [&_input]:!rounded-lg [&_input]:border [&_input]:!border-[#dde1e7] [&_input]:!px-3 [&_input]:!pr-10 [&_input]:!text-[13px] [&_input]:font-normal [&_small]:text-[11px] [&_small]:font-normal [&_small]:text-red-700">
          {pesan && <p className="m-0 rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">{pesan} {/tautan/i.test(pesan) && <Link className="font-bold text-[#073a75]" href="/lupa-kata-sandi">Minta tautan baru</Link>}</p>}
          {KOLOM.map((k) => <label key={k.nama} className={galat[k.nama] ? '[&_input]:!border-red-600 [&_input]:!bg-red-50' : ''}>
            <span>{k.label} <span className="text-red-600">*</span></span>
            <span className="relative block [&_button]:absolute [&_button]:top-3 [&_button]:right-2.5 [&_button]:cursor-pointer [&_button]:border-0 [&_button]:bg-transparent [&_button]:p-0 [&_img]:block [&_img]:h-5 [&_img]:w-5">
              <input type={lihatSandi ? 'text' : 'password'} name={k.nama} autoComplete="new-password" placeholder={k.petunjuk}
                value={isian[k.nama]} onChange={(e) => setIsian({ ...isian, [k.nama]: e.target.value })} />
              <button type="button" onClick={() => setLihatSandi(!lihatSandi)} aria-label={lihatSandi ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
                <img src="/uc01/eye-off.svg" alt="" />
              </button>
            </span>
            {galat[k.nama] && <small>{galat[k.nama]}</small>}
          </label>)}
          <button type="submit" className="grid h-12 cursor-pointer place-items-center rounded-lg border-0 bg-[#ffcc29] text-sm font-bold text-gray-800 disabled:cursor-wait disabled:bg-[#e1e4e9] disabled:text-gray-500" disabled={proses}>{proses ? 'Menyimpan...' : 'SIMPAN'}</button>
        </form>
      </>}
    </section>
  </main>;
}
