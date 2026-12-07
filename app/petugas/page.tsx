'use client';

// UC-16 Memperbarui Status Laporan: Halaman Petugas dan Halaman Pembaruan Status (insert page).
// Halaman Petugas juga memuat daftar Menunggu Penyerahan (UC-11) dan menu Keluar (UC-17).
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import PopupKeluar from '../komponen/popup-keluar';
import { usePesanSekali } from '../komponen/pesan-sekali';
import { cekPetugas } from '../verifikasi-klaim/repository';
import PencarianKlaim from '../verifikasi-klaim/pencarian-klaim';
import { ambilMenungguPenyerahan } from '../penerimaan-barang/repository';
import type { PenyerahanMenunggu } from '../penerimaan-barang/types';
import type { AksesPetugas } from '../verifikasi-klaim/types';
import { ambilDataPetugas, ambilRiwayatTemuan, JENIS_DOKUMENTASI, jenisPratinjau, NAV_PETUGAS, periksaDokumentasi, ringkasJumlah, selesaikan, statusBerikutnya } from './repository';
import type { DataPetugas, JenisDokumentasi, Pekerjaan, RiwayatTemuan } from './types';
import './petugas.css';

function tanggal(nilai: string) {
  return new Date(nilai).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
}

function HalamanPetugas() {
  // Hasil Terima Barang atau Tolak Penerimaan dari UC-11, tampil sekali.
  const pesan = usePesanSekali(['diterima', 'penerimaan', 'nomor'] as const);
  const [akses, setAkses] = useState<AksesPetugas | null>(null);
  const [penyerahan, setPenyerahan] = useState<PenyerahanMenunggu[] | string | null>(null);
  const [data, setData] = useState<DataPetugas | string | null>(null);
  const [dipilih, setDipilih] = useState<Pekerjaan | null>(null);
  const [status, setStatus] = useState('');
  const [jenis, setJenis] = useState<JenisDokumentasi | ''>('');
  const [berkas, setBerkas] = useState<File | null>(null);
  const [urlPratinjau, setUrlPratinjau] = useState('');
  const [galat, setGalat] = useState<string[]>([]);
  const [hasil, setHasil] = useState<Pekerjaan | null>(null);
  const [riwayatHasil, setRiwayatHasil] = useState<RiwayatTemuan[] | string | null>(null);
  const [proses, setProses] = useState(false);
  const [popupKeluar, setPopupKeluar] = useState(false);

  const muat = () => Promise.all([
    ambilDataPetugas().then(setData),
    // UC-11: Laporan Temuan yang menunggu diserahkan penemu di Pos Drop-off.
    ambilMenungguPenyerahan().then(setPenyerahan).catch(() => setPenyerahan('Daftar Menunggu Penyerahan belum bisa dimuat.')),
  ]);
  useEffect(() => {
    cekPetugas().then(async (a) => { setAkses(a); if (a === 'petugas') await muat(); })
      .catch(() => setAkses('gagal'));
  }, []);

  // UC-16: pratinjau Dokumentasi Serah Terima; object URL dilepas saat berkas diganti atau halaman ditutup.
  useEffect(() => {
    if (!berkas || !jenisPratinjau(berkas.type)) { setUrlPratinjau(''); return; }
    const url = URL.createObjectURL(berkas);
    setUrlPratinjau(url);
    return () => URL.revokeObjectURL(url);
  }, [berkas]);
  const jenisBerkas = berkas ? jenisPratinjau(berkas.type) : null;

  function bukaDetail(p: Pekerjaan) {
    setDipilih(p); setStatus(''); setJenis(''); setBerkas(null); setGalat([]);
  }

  async function simpan() {
    if (!dipilih || proses) return;
    const galatIsian = periksaDokumentasi(status, jenis, berkas);
    setGalat(galatIsian);
    if (galatIsian.length || !berkas || !jenis) return;
    setProses(true);
    try {
      const pesan = await selesaikan(dipilih.id_klaim, jenis, berkas);
      if (pesan) { setGalat([pesan]); return; }
      setHasil(dipilih); setDipilih(null); setRiwayatHasil(null);
      // Halaman Petugas-Pembaruan Berhasil: Riwayat Status laporan yang baru diserahkan.
      ambilRiwayatTemuan(dipilih.id_laporan).then(setRiwayatHasil).catch(() => setRiwayatHasil('Riwayat Status belum bisa dimuat.'));
      await muat();
    } catch {
      setGalat(['Terjadi gangguan koneksi. Muat ulang halaman untuk memeriksa status laporan.']);
    } finally {
      setProses(false);
    }
  }

  const isi = typeof data === 'object' && data ? data : null;

  function waktuRiwayat(nilai: string) {
    return new Date(nilai).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
  }

  return <main className="view-phone uc16">
    <header className="view-header officer-header">
      {dipilih && <button className="back" aria-label="Kembali" disabled={proses} onClick={() => setDipilih(null)}><img src="/uc16/6dca7.svg" alt="" /></button>}
      <h1>{dipilih ? 'Pembaruan Status' : 'Halaman Petugas'}</h1>
      {!dipilih && <Link href="/profil" className="profile-icon !h-8 !w-8" aria-label="Profil"><img className="!h-[18px] !w-[18px]" src="/uc16/76c33.svg" alt="" /></Link>}
    </header>

    {akses !== 'petugas' ? <section className="view-content officer-content">
      {akses === null && <p className="officer-note">Memeriksa akses...</p>}
      {akses === 'tanpa-konfigurasi' && <p className="officer-note">Konfigurasi Supabase belum tersedia.</p>}
      {akses === 'belum-masuk' && <p className="officer-note">Masuk dengan akun Petugas terlebih dahulu. <Link href="/masuk?next=/petugas">Masuk</Link></p>}
      {akses === 'gagal' && <p className="uc16-galat" role="alert">Akses Petugas belum bisa diperiksa. Muat ulang halaman untuk mencoba lagi.</p>}
      {akses === 'bukan-petugas' && <p className="uc16-galat" role="alert">Halaman ini khusus untuk Petugas.</p>}
    </section> : !dipilih ? <section className="view-content officer-content">
      <div className="greeting"><h2>Halo, {isi?.nama_petugas ?? 'Petugas'}!</h2><p>Pekerjaan serah terima barang</p></div>
      {pesan.diterima && <p className="uc16-berhasil" role="status">Barang {pesan.diterima} berhasil diterima. Status laporan kini Tersedia.</p>}
      {pesan.penerimaan === 'ditolak' && <p className="uc16-galat" role="status">Penerimaan {pesan.nomor || 'barang'} ditolak. Status laporan tetap Menunggu Penyerahan.</p>}
      {typeof data === 'string' && <p className="uc16-galat" role="alert">{data}</p>}
      {data === null && <p className="officer-note" role="status">Memuat pekerjaan...</p>}
      {hasil && <>
        <p className="uc16-berhasil" role="status">Status laporan berhasil diperbarui menjadi Selesai.</p>
        <article className="work-card claim-card">
          <strong>Hasil Pembaruan</strong>
          <div className="work-status"><span>{hasil.barang_nama} • {hasil.nomor_laporan}</span><span className="badge green">Selesai</span></div>
          <p>{hasil.pos_drop_off ?? 'Pos Drop-off'} • Klaim {hasil.nomor_pengajuan}</p>
          <strong>Riwayat Status</strong>
          {riwayatHasil === null && <p className="officer-note" role="status">Memuat riwayat...</p>}
          {typeof riwayatHasil === 'string' && <p className="uc16-galat" role="alert">{riwayatHasil}</p>}
          {Array.isArray(riwayatHasil) && <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-xs">{riwayatHasil.map((r, i) =>
            <li key={i} className="flex flex-col"><b>{r.status}</b><span className="text-gray-600">{r.keterangan} • {waktuRiwayat(r.waktu)}</span></li>)}</ol>}
          <Link href={`/penerimaan-barang/${hasil.id_laporan}`} className="uc16-tautan">Lihat Detail Laporan</Link>
        </article>
      </>}
      {isi && <>
        <div className="count-card"><strong>{isi.pekerjaan.length}</strong><b>Laporan Temuan Diklaim</b><img src="/uc16/3a01a.svg" alt="" /></div>
        <div className="stats">
          <div><strong>{isi.jumlah_tersedia}</strong><span>Barang Tersedia</span></div>
          <div><strong>{isi.jumlah_terverifikasi}</strong><span>Klaim Terverifikasi</span></div>
        </div>
        {/* UC-15: Verifikasi Klaim dimulai dari Halaman Petugas. */}
        <div className="work-heading"><h2>Verifikasi Klaim</h2></div>
        <PencarianKlaim />
        <div className="work-heading"><h2>Menunggu Penyerahan</h2><span>{typeof penyerahan === 'string' ? '' : ringkasJumlah(penyerahan, 'laporan')}</span></div>
        {typeof penyerahan === 'string' && <p className="uc16-galat" role="alert">{penyerahan}</p>}
        {Array.isArray(penyerahan) && penyerahan.map((l) => <article className="work-card" key={l.id}>
          <div className="work-top"><div><h3>{l.barang_nama}</h3><p>{l.barang_kategori} • {l.lokasi}</p><p>Dilaporkan {tanggal(l.created_at)}</p><p>{l.nomor_laporan}</p></div></div>
          <div className="work-status"><span className="badge yellow">Menunggu Penyerahan</span><span>{l.pos_drop_off ?? 'Pos Drop-off'}</span></div>
          {l.menunggu_ganti_pertanyaan && <p className="uc16-galat">Menunggu penemu mengganti Pertanyaan Verifikasi.</p>}
          <Link className="work-button grid place-items-center text-[13px] no-underline" href={`/penerimaan-barang/${l.id}`}>Terima Barang</Link>
        </article>)}
        {Array.isArray(penyerahan) && !penyerahan.length && <p className="officer-note">Tidak ada barang yang menunggu penyerahan.</p>}
        <div className="work-heading"><h2>Pekerjaan Menunggu</h2><span>{isi.pekerjaan.length} pekerjaan</span></div>
        {isi.pekerjaan.map((p) => <article className="work-card" key={p.id_klaim}>
          <div className="work-top"><div><h3>{p.barang_nama}</h3><p>{p.barang_kategori} • {p.lokasi}</p><p>{tanggal(p.tanggal_penemuan)}</p><p>{p.nomor_laporan}</p></div></div>
          <div className="work-status"><span className="badge blue">{p.status_laporan}</span><span>Klaim Terverifikasi</span></div>
          <strong className="claim-number">{p.nomor_pengajuan} • {p.pengaju_nama}</strong>
          <button className="work-button" onClick={() => bukaDetail(p)}>Detail Serah Terima</button>
        </article>)}
        {!isi.pekerjaan.length && <p className="officer-note">Tidak ada laporan yang menunggu serah terima.</p>}
      </>}
      {/* UC-17: Petugas keluar melalui menu Keluar di Halaman Petugas. */}
      <button type="button" onClick={() => setPopupKeluar(true)} aria-haspopup="dialog" className="uc16-tautan cursor-pointer self-start border-0 bg-transparent p-0 !text-red-600">Keluar dari Akun</button>
    </section> : <>
      <section className="view-content officer-content status-detail">
        <article className="work-card"><div className="work-top"><div>
          <h3>{dipilih.barang_nama}</h3><p>{dipilih.barang_kategori} • {dipilih.nomor_laporan}</p><span className="badge blue">{dipilih.status_laporan}</span>
        </div></div><p>{dipilih.lokasi} • {tanggal(dipilih.tanggal_penemuan)}</p></article>
        <article className="work-card claim-card"><strong>{dipilih.nomor_pengajuan}</strong>
          <div className="work-status"><span>Status Klaim</span><span className="badge green">Terverifikasi</span></div>
          <p>Pengklaim: {dipilih.pengaju_nama}</p><p>Diajukan {tanggal(dipilih.diajukan)}</p><strong>{dipilih.pos_drop_off ?? 'Pos Drop-off'}</strong></article>
        <article className="work-card claim-card">
          <div className="work-status"><span>Status Laporan Saat Ini</span><span className="badge blue">{dipilih.status_laporan}</span></div>
          <strong>Status Berikutnya</strong>
          {statusBerikutnya(dipilih.status_laporan) && <label className="status-choice">
            <input type="checkbox" checked={status === 'Selesai'} onChange={(e) => setStatus(e.target.checked ? 'Selesai' : '')} /> Selesai
          </label>}
        </article>
        <div className="documentation"><strong>Dokumentasi Serah Terima</strong>
          <select className="uc16-pilih" aria-label="Jenis dokumentasi" value={jenis} onChange={(e) => setJenis(e.target.value as JenisDokumentasi | '')}>
            <option value="">Pilih jenis dokumentasi</option>
            {JENIS_DOKUMENTASI.map((j) => <option key={j} value={j}>{j}</option>)}
          </select>
          <div className="documentation-box"><img src="/uc16/df8a6.svg" alt="" /><span>{berkas?.name || 'Belum ada dokumentasi'}</span>
            <label htmlFor="berkas-serah-terima">Unggah Dokumentasi</label>
            <input id="berkas-serah-terima" className="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setBerkas(e.target.files?.[0] ?? null)} /></div>
          {urlPratinjau && jenisBerkas === 'gambar' && <figure className="uc16-pratinjau"><img src={urlPratinjau} alt={'Pratinjau ' + berkas?.name} /><figcaption>Pratinjau dokumentasi</figcaption></figure>}
          {urlPratinjau && jenisBerkas === 'pdf' && <figure className="uc16-pratinjau"><object data={urlPratinjau} type="application/pdf" aria-label={'Pratinjau ' + berkas?.name}>
            <span className="uc16-pdf">PDF • {berkas?.name}</span></object><figcaption>Pratinjau dokumentasi</figcaption></figure>}
        </div>
        {galat.length > 0 && <ul className="uc16-galat" role="alert">{galat.map((g) => <li key={g}>{g}</li>)}</ul>}
      </section>
      <div className="status-actions">
        <button onClick={simpan} disabled={proses}>{proses ? 'Menyimpan...' : 'Simpan Perubahan'}</button>
        <button onClick={() => setDipilih(null)} disabled={proses}>Kembali</button>
      </div>
    </>}

    <nav className="view-nav officer-nav" aria-label="Navigasi petugas">{NAV_PETUGAS.map(({ ikon, label, href }) =>
      <Link key={label} href={href} className={label === 'Pekerjaan' ? 'active' : ''} aria-current={label === 'Pekerjaan' ? 'page' : undefined}><img src={'/uc16/' + ikon} alt="" /><span>{label}</span></Link>)}
    </nav>
    {popupKeluar && <PopupKeluar asal="/petugas" onBatal={() => setPopupKeluar(false)} />}
  </main>;
}

export default function HalamanPetugasPage() {
  return <Suspense fallback={null}><HalamanPetugas /></Suspense>;
}
