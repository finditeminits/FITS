// Kerangka muat (skeleton): bentuknya mengikuti tata letak isi yang akan tampil di tiap layar.
// Memakai kelas kartu yang sama dengan isi asli supaya tidak melompat saat data tiba.
import type { ReactNode } from 'react';

const ulang = (jumlah: number, isi: (i: number) => ReactNode) => Array.from({ length: jumlah }, (_, i) => isi(i));

// Satu balok abu-abu; ukurannya dari kelas Tailwind.
const B = ({ c }: { c: string }) => <span className={'rangka ' + c} />;

const Baris = () => <div className="flex justify-between gap-3"><B c="h-3 w-24" /><B c="h-3 w-32" /></div>;
const Isian = ({ tinggi = 'h-11' }: { tinggi?: string }) => <div className="flex flex-col gap-1.5"><B c="h-3 w-20" /><B c={tinggi + ' w-full rounded-lg'} /></div>;
const Judul = () => <div className="home-section-heading"><B c="h-4 w-40" /></div>;

const kartuBeranda = (i: number) => <div className="home-find-card" key={i}>
  <B c="h-[94px] w-[88px] rounded-lg" />
  <div className="find-copy"><B c="h-3.5 w-3/4" /><B c="h-3 w-1/2" /><B c="h-3 w-1/3" /></div>
  <B c="h-5 w-16 rounded-full" />
</div>;

const kartuKerja = (i: number) => <div className="work-card" key={i}>
  <div className="flex items-start justify-between gap-3">
    <div className="find-copy"><B c="h-3.5 w-2/3" /><B c="h-3 w-5/6" /><B c="h-3 w-1/2" /></div>
    <B c="h-5 w-20 rounded-full" />
  </div>
  <B c="h-9 w-full rounded-lg" />
</div>;

const sapaan = <div className="flex flex-col gap-2"><B c="h-5 w-44" /><B c="h-3.5 w-60" /></div>;
const aksi = <div className="home-actions">{ulang(2, (i) => <B key={i} c="h-[132px] rounded-xl" />)}</div>;
const statistik = <div className="stats">{ulang(3, (i) => <div key={i}><B c="h-6 w-8" /><B c="h-3 w-full" /></div>)}</div>;

const kartuPertanyaan = (i: number) => <div className="uc11-kartu" key={i}>
  <B c="h-3.5 w-28" /><B c="h-3 w-full" /><B c="h-9 w-full rounded-lg" />
</div>;

const BENTUK = {
  // Beranda: daftar Barang Temuan Terbaru
  'temuan-beranda': <div className="home-recent-list">{ulang(3, kartuBeranda)}</div>,
  // Beranda utuh (isi di bawah header) selama sesi diperiksa
  beranda: <div className="home-content">{sapaan}{aksi}<Judul /><div className="home-recent-list">{ulang(3, kartuBeranda)}</div></div>,
  // Halaman Petugas utuh selama akses diperiksa
  petugas: <>{sapaan}{aksi}{statistik}<Judul />{kartuKerja(0)}</>,
  statistik,
  'daftar-kerja': <div className="home-recent-list">{ulang(2, kartuKerja)}</div>,
  riwayat: <div className="flex flex-col gap-2">{ulang(3, (i) => <div className="flex flex-col gap-1" key={i}><B c="h-3 w-24" /><B c="h-3 w-48" /></div>)}</div>,
  laporan: <>
    <div className="results-count"><B c="h-3 w-20" /><B c="h-3 w-14" /></div>
    {ulang(3, (i) => <div className="report-card" key={i}>
      <div className="report-top"><B c="h-[94px] w-[88px] rounded-lg" /><div className="flex flex-1 flex-col gap-2"><B c="h-4 w-2/3" /><B c="h-3 w-1/2" /><B c="h-3 w-3/4" /><B c="h-3 w-1/3" /></div></div>
      <div className="report-bottom"><B c="h-5 w-20 rounded-full" /><B c="h-3 w-12" /></div>
    </div>)}
  </>,
  'detail-laporan': <>
    <div className="detail-card"><div className="report-top"><B c="h-[94px] w-[88px] rounded-lg" /><div className="flex flex-1 flex-col gap-2"><B c="h-4 w-2/3" /><B c="h-3 w-1/2" /><B c="h-5 w-20 rounded-full" /></div></div></div>
    <div className="detail-card info-card">{ulang(4, (i) => <div key={i}><B c="h-2.5 w-24" /><B c="h-3.5 w-44" /></div>)}</div>
    <div className="detail-card flex flex-col gap-2.5"><B c="h-4 w-28" /><B c="h-3 w-56" /><B c="h-3 w-40" /></div>
  </>,
  notifikasi: ulang(4, (i) => <div className="flex items-start gap-2.5 rounded-xl border border-[#dde1e7] bg-white p-3" key={i}>
    <B c="h-8 w-8 rounded-lg" /><div className="flex flex-1 flex-col gap-2"><B c="h-3.5 w-2/3" /><B c="h-3 w-full" /><B c="h-3 w-1/3" /></div>
  </div>),
  profil: <>
    <div className="flex flex-col items-center gap-2 rounded-xl border border-[#dde1e7] bg-white p-5"><B c="h-16 w-16 rounded-full" /><B c="h-4 w-36" /><B c="h-3 w-48" /><B c="h-5 w-40 rounded-full" /></div>
    <div className="flex flex-col rounded-xl border border-[#dde1e7] bg-white">{ulang(2, (i) => <div className="flex items-center gap-3 px-4 py-3.5" key={i}><B c="h-9 w-9 rounded-lg" /><B c="h-3.5 w-32" /></div>)}</div>
  </>,
  akun: <div className="flex flex-col gap-3 rounded-xl border border-[#dde1e7] bg-white p-5"><Isian /><Isian /><Isian /><B c="h-12 w-full rounded-lg" /></div>,
  // Dipasang di dalam .temuan-list
  temuan: ulang(3, (i) => <div className="found-card" key={i}>
    <B c="h-full w-26 rounded-none" />
    <div className="found-body"><div><B c="h-4 w-2/3" /><B c="h-3 w-1/3" /><B c="h-3 w-1/2" /></div><div className="found-actions"><B c="h-5 w-20 rounded-full" /><B c="h-7.5 w-15 rounded-lg" /></div></div>
  </div>),
  'detail-barang': <>
    <B c="h-50 w-full rounded-xl" />
    <div className="flex flex-col gap-2"><B c="h-5 w-1/2" /><B c="h-5 w-20 rounded-full" /></div>
    <div className="found-info">{ulang(3, (i) => <div key={i}><B c="h-3 w-24" /><B c="h-4 w-44" /></div>)}</div>
    <B c="h-3 w-full" /><B c="h-3 w-2/3" />
  </>,
  penerimaan: <>
    <div className="uc11-kartu"><B c="aspect-[4/3] w-full rounded-lg" /><B c="h-4 w-1/2" />{ulang(5, (i) => <Baris key={i} />)}</div>
    <div className="uc11-kartu"><B c="h-3.5 w-28" /><B c="h-3 w-full" /><B c="h-11 w-full rounded-lg" /></div>
  </>,
  pertanyaan: <><div className="uc11-kartu"><B c="h-4 w-1/2" /><Baris /><Baris /></div>{ulang(2, kartuPertanyaan)}</>,
  perpanjang: <>
    <div className="flex flex-col gap-2 rounded-xl border border-[#dde1e7] bg-white p-3"><B c="h-3 w-32" /><B c="h-4 w-1/2" /><Baris /></div>
    <B c="h-3.5 w-48" />{ulang(3, (i) => <B key={i} c="h-14 w-full rounded-[10px]" />)}
    <Isian tinggi="h-20" /><B c="h-12 w-full rounded-lg" />
  </>,
  verifikasi: <>
    <div className="ringkasan-barang"><B c="h-16 w-16 rounded-lg" /><div><B c="h-4 w-2/3" /><B c="h-3 w-1/3" /></div></div>
    <B c="h-14 w-full rounded-lg" />
    {ulang(2, (i) => <div className="verifikasi-kartu" key={i}><B c="h-3.5 w-24" /><B c="h-3.5 w-full" /><B c="h-11 w-full rounded-lg" /></div>)}
  </>,
  'detail-klaim': ulang(3, (i) => <div className="work-card" key={i}><B c="h-4 w-1/2" /><B c="h-3 w-5/6" /><Baris /><Baris /></div>),
} satisfies Record<string, ReactNode>;

// display: contents supaya jarak antarkartu tetap diatur oleh wadah halaman.
export function Kerangka({ bentuk }: { bentuk: keyof typeof BENTUK }) {
  return <div className="contents" role="status">
    <span className="sr-only">Memuat</span>
    {BENTUK[bentuk]}
  </div>;
}

// Beranda sebelum sesi diketahui: header dan navigasi ikut berupa kerangka.
export function KerangkaBeranda() {
  return <>
    <div className="home-header" aria-hidden="true"><span className="h-12 w-12 rounded-xl bg-white/15" /><span className="h-8 w-20 rounded-full bg-white/15" /></div>
    <Kerangka bentuk="beranda" />
    <div className="home-nav items-center justify-around" aria-hidden="true">{ulang(4, (i) => <span className="flex flex-col items-center gap-1.5" key={i}><B c="h-5 w-5" /><B c="h-2.5 w-10" /></span>)}</div>
  </>;
}
