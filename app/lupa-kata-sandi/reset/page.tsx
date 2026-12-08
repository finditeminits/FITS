'use client';

// UC-03 Memulihkan Kata Sandi Pengguna: Halaman Reset Kata Sandi (tujuan Tautan Pemulihan di email).
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { mulaiPemulihan, periksaSandiBaru } from '../repository';
import type { GalatSandiBaru, IsianSandiBaru, KeadaanTautan } from '../types';
import { TombolLihatSandi } from '../../komponen/tombol-lihat-sandi';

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
  // Tiap isian kata sandi punya tombol mata sendiri.
  const [lihatSandi, setLihatSandi] = useState<Partial<Record<keyof IsianSandiBaru, boolean>>>({});
  const [proses, setProses] = useState(false);
  const pemulihan = useRef<ReturnType<typeof mulaiPemulihan> | undefined>(undefined);

  // periksaTautanPemulihan(): tautan kedaluwarsa atau sudah terpakai -> Halaman Lupa Kata Sandi (alternate 4).
  useEffect(() => {
    if (pemulihan.current === undefined) pemulihan.current = mulaiPemulihan();
    let aktif = true;
    const siap = pemulihan.current?.siap ?? Promise.resolve(false);
    void siap.then((berlaku) => {
      if (!aktif) return;
      if (!berlaku) { router.replace('/lupa-kata-sandi?tautan=tidak-berlaku'); return; }
      setKeadaan('berlaku');
    });
    return () => { aktif = false; };
  }, [router]);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses || !pemulihan.current) return;
    setPesan('');
    // Alternate 5: kata sandi terlalu pendek atau ulangan tidak sama.
    const galatIsian = periksaSandiBaru(isian);
    setGalat(galatIsian);
    if (Object.keys(galatIsian).length) return;
    setProses(true);
    const hasil = await pemulihan.current.simpan(isian);
    if (hasil.jenis === 'tautan-tidak-berlaku') { router.replace('/lupa-kata-sandi?tautan=tidak-berlaku'); return; }
    if (hasil.jenis === 'galat') { setProses(false); setPesan(hasil.pesan); return; }
    router.replace('/masuk?sandi=diubah');
  }

  return <main className="view-phone uc03">
    <header className="view-header">
      <Link href="/lupa-kata-sandi" aria-label="Kembali ke Lupa Kata Sandi"><img src="/uc01/arrow-left.svg" alt="" /></Link>
      <h1>Reset Kata Sandi</h1>
    </header>
    <section className="view-content">
      {keadaan === 'memeriksa' && <p className="m-0 text-xs text-gray-600" role="status">Memeriksa tautan pemulihan...</p>}
      {keadaan === 'berlaku' && <>
        <div className="flex flex-col items-center gap-1.5 pb-1 text-center [&_h2]:mt-1.5 [&_h2]:mb-0 [&_h2]:text-xl [&_h2]:text-[#073a75] [&_p]:m-0 [&_p]:text-xs [&_p]:leading-[18px] [&_p]:text-gray-500">
          <h2>Buat Kata Sandi Baru</h2>
          <p>Kata sandi baru minimal 8 karakter dan harus diulang dengan sama.</p>
        </div>
        <form method="post" noValidate onSubmit={simpan} className="flex !flex-none flex-col gap-3 rounded-xl border border-[#dde1e7] bg-white p-5 [&_label]:flex [&_label]:flex-col [&_label]:gap-1.5 [&_label]:text-[13px] [&_label]:font-semibold [&_input]:box-border [&_input]:!h-11 [&_input]:w-full [&_input]:!rounded-lg [&_input]:border [&_input]:!border-[#dde1e7] [&_input]:!px-3 [&_input]:!pr-10 [&_input]:!text-[13px] [&_input]:font-normal [&_small]:text-[11px] [&_small]:font-normal [&_small]:text-red-700">
          {pesan && <p className="m-0 rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">{pesan}</p>}
          {KOLOM.map((k) => <label key={k.nama} className={galat[k.nama] ? '[&_input]:!border-red-600 [&_input]:!bg-red-50' : ''}>
            <span>{k.label} <span className="text-red-600">*</span></span>
            <span className="relative block [&_button]:absolute [&_button]:top-3 [&_button]:right-2.5 [&_button]:cursor-pointer [&_button]:border-0 [&_button]:bg-transparent [&_button]:p-0 [&_img]:block [&_img]:h-5 [&_img]:w-5">
              <input type={lihatSandi[k.nama] ? 'text' : 'password'} name={k.nama} autoComplete="new-password" placeholder={k.petunjuk}
                value={isian[k.nama]} onChange={(e) => setIsian({ ...isian, [k.nama]: e.target.value })} />
              <TombolLihatSandi tampil={!!lihatSandi[k.nama]} ubah={() => setLihatSandi({ ...lihatSandi, [k.nama]: !lihatSandi[k.nama] })} />
            </span>
            {galat[k.nama] && <small>{galat[k.nama]}</small>}
          </label>)}
          <button type="submit" className="grid h-12 cursor-pointer place-items-center rounded-lg border-0 bg-[#ffcc29] text-sm font-bold text-gray-800 disabled:cursor-wait disabled:bg-[#e1e4e9] disabled:text-gray-500" disabled={proses}>{proses ? 'Menyimpan...' : 'SIMPAN'}</button>
        </form>
      </>}
    </section>
  </main>;
}
