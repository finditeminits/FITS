'use client';

// UC-08 Memantau Status Laporan: Halaman Detail Laporan Saya, beserta riwayat status.
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { NavBawah } from '../../komponen/umum';
import { Kerangka } from '../../komponen/kerangka';
import { usePesanSekali } from '../../komponen/pesan-sekali';
import { alamatFoto, ambilDetailLaporan, ambilLaporanTerkait, isKadaluarsa, isMendekatiKadaluarsa, tanggal, waktu, warnaStatus } from '../repository';
import type { DetailLaporan, Hasil, JenisLaporan, LaporanTerkait } from '../types';

function Detail() {
  const { id } = useParams<{ id: string }>();
  const parameter = useSearchParams();
  const jenis: JenisLaporan = parameter.get('jenis') === 'Temuan' ? 'Temuan' : 'Kehilangan';
  // UC-10: hasil perpanjangan dari Halaman Perpanjang Laporan, tampil sekali.
  const pesan = usePesanSekali(['diperpanjang', 'perpanjang'] as const);
  const kadaluarsaSaatPerpanjang = pesan.perpanjang === 'kadaluarsa';
  const [hasil, setHasil] = useState<Hasil<DetailLaporan | null> | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [riwayatLengkap, setRiwayatLengkap] = useState(false);
  const [terkait, setTerkait] = useState<Hasil<LaporanTerkait[]> | null>(null);

  useEffect(() => {
    let aktif = true;
    setHasil(null);
    setTerkait(null);
    setFoto(null);
    setRiwayatLengkap(false);
    void ambilDetailLaporan(jenis, id).then(async (h) => {
      if (!aktif) return;
      setHasil(h);
      if (h.status !== 'ok' || !h.data) return;
      await Promise.all([
        alamatFoto(h.data.jenis, h.data.foto_barang).then(url => { if (aktif) setFoto(url); }),
        ambilLaporanTerkait(jenis, id).then(daftar => { if (aktif) setTerkait(daftar); }),
      ]);
    });
    return () => { aktif = false; };
  }, [jenis, id]);

  const laporan = hasil?.status === 'ok' ? hasil.data : null;
  const sudahKadaluarsa = laporan != null && isKadaluarsa(laporan);
  const riwayat = laporan?.riwayat ?? [];
  // Riwayat ringkas hanya menampilkan entri terakhir; riwayat lengkap menampilkan semuanya.
  const riwayatTampil = riwayatLengkap ? riwayat : riwayat.slice(-1);

  return <main className="view-phone uc08">
    <header className="view-header"><Link href="/laporan" aria-label="Kembali ke Laporan Saya"><img src="/uc08/5ce6a.svg" alt="" /></Link><h1>Detail Laporan</h1></header>
    <section className="view-content report-detail">
      {!hasil && <Kerangka bentuk="detail-laporan" />}
      {hasil?.status === 'belum-masuk' && <div className="flex flex-col items-center gap-2.5 py-6 text-center text-[13px] text-gray-500 [&_img]:w-24"><p>Masuk terlebih dahulu.</p><Link href={`/masuk?next=${encodeURIComponent(`/laporan/${id}?jenis=${jenis}`)}`} className="inline-grid min-h-9 place-items-center rounded-lg bg-[#ffcc29] px-3.5 text-[13px] font-bold text-gray-800 no-underline">Masuk</Link></div>}
      {hasil?.status === 'galat' && <p className="no-results !text-red-700" role="alert">{hasil.pesan}</p>}
      {hasil?.status === 'ok' && !laporan && <p className="no-results">Laporan tidak ditemukan di Laporan Saya.</p>}
      {/* Tanggal diambil dari data laporan, bukan dari alamat halaman. */}
      {pesan.diperpanjang && laporan?.tanggal_kadaluarsa && <p className="m-0 rounded-lg border border-green-200 bg-green-100 px-3 py-2.5 text-[13px] font-semibold text-green-800" role="status">Laporan berhasil diperpanjang sampai {tanggal(laporan.tanggal_kadaluarsa)}</p>}
      {hasil && kadaluarsaSaatPerpanjang && !sudahKadaluarsa && <p className="m-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] text-red-700" role="alert">Laporan sudah melewati Tanggal Kadaluarsa. <Link href="/lapor-hilang" className="font-bold text-[#073a75]">Buat laporan kehilangan baru.</Link></p>}
      {laporan && <>
        <article className="detail-card"><div className="report-top">
          <img className="report-photo" src={foto ?? '/uc08/no-photo.svg'} alt={laporan.barang_nama} />
          <div><h2>{laporan.barang_nama}</h2><p>{laporan.jenis} • {laporan.barang_kategori}</p>
            <span className={'badge ' + warnaStatus(laporan.status_laporan)}>{laporan.status_laporan}</span></div>
        </div></article>

        {isMendekatiKadaluarsa(laporan) && <article className="flex items-start gap-2.5 rounded-xl border border-[#f5d28b] bg-[#fff3d6] p-3 [&_img]:h-5 [&_img]:w-5 [&_div]:flex [&_div]:flex-col [&_div]:items-start [&_div]:gap-1.5 [&_strong]:text-[13px] [&_span]:text-[11px] [&_span]:text-gray-600">
          <img src="/uc08/jam-peringatan.svg" alt="" />
          <div><strong>Masa Aktif Laporan Hampir Berakhir</strong><span>Tinggal {laporan.sisa_hari} hari. Perpanjang agar laporan tetap aktif.</span>
            <Link href={`/perpanjang-laporan/${laporan.id}`} className="inline-grid min-h-9 place-items-center rounded-lg bg-[#ffcc29] px-3.5 text-[13px] font-bold text-gray-800 no-underline">Perpanjang Laporan</Link></div>
        </article>}
        {sudahKadaluarsa && <article role={kadaluarsaSaatPerpanjang ? 'alert' : undefined} className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 [&_img]:h-5 [&_img]:w-5 [&_div]:flex [&_div]:flex-col [&_div]:items-start [&_div]:gap-1.5 [&_strong]:text-[13px] [&_span]:text-[11px] [&_span]:text-gray-600">
          <img src="/uc08/jam-peringatan.svg" alt="" />
          <div><strong>Laporan Sudah Kadaluarsa</strong><span>Laporan yang kadaluarsa tidak bisa diperpanjang.</span>
            <Link href="/lapor-hilang" className="inline-grid min-h-9 place-items-center rounded-lg bg-[#ffcc29] px-3.5 text-[13px] font-bold text-gray-800 no-underline">Buat Laporan Baru</Link></div>
        </article>}

        <article className="detail-card info-card">
          <div><span>Nomor laporan</span><strong>{laporan.nomor_laporan}</strong></div>
          <div className="info-row">
            <div><span>Kategori</span><strong>{laporan.barang_kategori}</strong></div>
            <div><span>{laporan.jenis === 'Kehilangan' ? 'Tanggal kehilangan' : 'Tanggal ditemukan'}</span><strong>{tanggal(laporan.tanggal)}</strong></div>
          </div>
          <div><span>{laporan.jenis === 'Kehilangan' ? 'Rute kehilangan' : 'Lokasi ditemukan'}</span><strong>{laporan.lokasi || '-'}</strong></div>
          {laporan.deskripsi && <div><span>Deskripsi</span><strong>{laporan.deskripsi}</strong></div>}
          <div><span>Tanggal dilaporkan</span><strong>{waktu(laporan.created_at)}</strong></div>
          {laporan.jenis === 'Kehilangan' && <div className="detail-number"><span>Aktif sampai</span><strong>{tanggal(laporan.tanggal_kadaluarsa)}</strong></div>}
        </article>

        {laporan.jenis === 'Temuan' && laporan.perlu_ganti_pertanyaan && <article className="flex items-start gap-2.5 rounded-xl border border-[#f5d28b] bg-[#fff3d6] p-3 [&_img]:h-5 [&_img]:w-5 [&_div]:flex [&_div]:flex-col [&_div]:items-start [&_div]:gap-1.5 [&_strong]:text-[13px] [&_span]:text-[11px] [&_span]:text-gray-600">
          <img src="/uc08/jam-peringatan.svg" alt="" />
          <div><strong>Pertanyaan Verifikasi Perlu Diganti</strong><span>Petugas Pos Drop-off menilai ada pertanyaan yang tidak layak. Ganti pertanyaan tersebut agar barang bisa diterima.</span>
            <Link href={`/penerimaan-barang/pertanyaan/${laporan.id}`} className="inline-grid min-h-9 place-items-center rounded-lg bg-[#ffcc29] px-3.5 text-[13px] font-bold text-gray-800 no-underline">Ganti Pertanyaan</Link></div>
        </article>}
        {laporan.jenis === 'Temuan' && laporan.status_laporan === 'Menunggu Penyerahan' && <article className="handover-notice">
          <img src="/uc08/1d73d.svg" alt="" />
          <div><strong>Antar barang ke pos sebelum batas waktu</strong><span>{laporan.pos_drop_off ?? 'Pos Drop-off'}</span>
            <b>{laporan.batas_penyerahan ? waktu(laporan.batas_penyerahan) : '-'}</b></div>
        </article>}

        {terkait?.status === 'galat' && <p role="status" className="no-results">{terkait.pesan}</p>}
        {terkait?.status === 'ok' && terkait.data.length > 0 && <article className="detail-card">
          <h2>Laporan Terkait</h2>
          <ul className="m-0 list-none divide-y divide-fits-line p-0">
            {terkait.data.map(pasangan => <li key={pasangan.nomor_laporan} className="grid gap-1 py-2 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[13px]">Laporan {jenis === 'Kehilangan' ? 'Temuan' : 'Kehilangan'}</strong>
                <span className={'badge ' + warnaStatus(pasangan.status_laporan)}>{pasangan.status_laporan}</span>
              </div>
              <p className="m-0 text-xs break-all text-fits-muted">{pasangan.nomor_laporan}</p>
              <p className="m-0 text-xs text-fits-muted">{pasangan.barang_kategori} · {tanggal(pasangan.tanggal)}</p>
              {pasangan.id_barang_temuan && <Link href={`/barang-temuan/${pasangan.id_barang_temuan}?cocok=1`}
                className="mt-1 inline-flex min-h-9 items-center justify-self-start rounded-lg border border-fits-line px-3 text-xs font-bold text-fits-navy no-underline">
                Buka detail barang temuan
              </Link>}
            </li>)}
          </ul>
        </article>}

        <article className="detail-card history-card">
          <h2>Riwayat Status</h2>
          <div id="riwayat-status-laporan">{riwayatTampil.map((r, i) => <div className={'history-item' + (r.status === 'Kadaluarsa' ? ' !text-red-700 [&_strong]:!text-red-700' : '')} key={i}>
            <img src="/uc08/92b85.svg" alt="" />
            <div><strong>{r.keterangan}</strong><p>{waktu(r.waktu)} - {r.aktor}</p>{r.catatan && <p>Catatan: {r.catatan}</p>}</div>
          </div>)}</div>
          {riwayat.length > 1 && <button type="button" className="history-button" aria-expanded={riwayatLengkap} aria-controls="riwayat-status-laporan" onClick={() => setRiwayatLengkap(lengkap => !lengkap)}>
            {riwayatLengkap ? 'Sembunyikan Riwayat' : 'Lihat Riwayat Lengkap'}<img src="/uc08/9221c.svg" alt="" />
          </button>}
        </article>
      </>}
    </section>
    <NavBawah aktif="Laporan" />
  </main>;
}

export default function DetailLaporanPage() {
  return <Suspense fallback={null}><Detail /></Suspense>;
}
