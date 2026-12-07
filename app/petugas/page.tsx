'use client';

// UC-16 Memperbarui Status Laporan: Halaman Petugas dan Halaman Pembaruan Status (insert page).
// Halaman Petugas juga memuat daftar Menunggu Penyerahan (UC-11) dan menu Keluar (UC-17).
import { Suspense, useEffect, useState } from 'react';
import Link, { type LinkProps } from 'next/link';
import { useSearchParams } from 'next/navigation';
import PopupKeluar from '../komponen/popup-keluar';
import { usePesanSekali } from '../komponen/pesan-sekali';
import { supabase } from '../supabase';
import { KepalaHalaman, LencanaStatus, NavPetugas } from '../komponen/umum';
import { Bertahap, ItemBertahap, KartuTautan } from '../komponen/gerak';
import type { StatusLaporan } from '../../lib/fits/tipe';
import logo from '../logo.png';
import { Kerangka } from '../komponen/kerangka';
import { cekPetugas } from '../verifikasi-klaim/repository';
import PencarianKlaim from '../verifikasi-klaim/pencarian-klaim';
import { ambilMenungguPenyerahan } from '../penerimaan-barang/repository';
import type { PenyerahanMenunggu } from '../penerimaan-barang/types';
import type { AksesPetugas } from '../verifikasi-klaim/types';
import { ambilDataPetugas, ambilRiwayatTemuan, JENIS_DOKUMENTASI, jenisPratinjau, periksaDokumentasi, ringkasJumlah, selesaikan, statusBerikutnya } from './repository';
import type { DataPetugas, JenisDokumentasi, Pekerjaan, RiwayatTemuan } from './types';
import '../home.css';
import './petugas.css';

function tanggal(nilai: string) {
  return new Date(nilai).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
}

function HalamanPetugas() {
  const halamanSerahTerima = useSearchParams().get('tab') === 'serah-terima';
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
  const [galatSimpan, setGalatSimpan] = useState('');
  const [sudahCobaSimpan, setSudahCobaSimpan] = useState(false);
  const [hasil, setHasil] = useState<Pekerjaan | null>(null);
  const [riwayatHasil, setRiwayatHasil] = useState<RiwayatTemuan[] | string | null>(null);
  const [proses, setProses] = useState(false);
  const [popupKeluar, setPopupKeluar] = useState(false);

  const muat = () => Promise.all([
    ambilDataPetugas().then(setData).catch(() => setData('Daftar klaim terverifikasi belum bisa dimuat.')),
    // UC-11: Laporan Temuan yang menunggu diserahkan penemu di Pos Drop-off.
    ambilMenungguPenyerahan().then(setPenyerahan).catch(() => setPenyerahan('Daftar Menunggu Penyerahan belum bisa dimuat.')),
  ]);
  useEffect(() => {
    let aktif = true;
    const langganan = supabase?.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return;
      aktif = false;
      setAkses('belum-masuk');
      setDipilih(null);
    });
    void cekPetugas().then(async (a) => {
      if (!aktif) return;
      setAkses(a);
      if (a === 'petugas') await muat();
    }).catch(() => { if (aktif) setAkses('gagal'); });
    return () => { aktif = false; langganan?.data.subscription.unsubscribe(); };
  }, []);

  const penilaianDokumentasi = periksaDokumentasi(status, jenis, berkas);
  const berkasValid = !!berkas && !penilaianDokumentasi.berkas;
  // UC-16: pratinjau ditampilkan jika berkas bisa disimpan dengan jenis dokumentasi yang dipilih.
  useEffect(() => {
    if (!berkas || !berkasValid) { setUrlPratinjau(''); return; }
    const url = URL.createObjectURL(berkas);
    setUrlPratinjau(url);
    return () => URL.revokeObjectURL(url);
  }, [berkas, berkasValid]);
  const jenisBerkas = berkas ? jenisPratinjau(berkas.type) : null;
  const galatIsian = sudahCobaSimpan ? penilaianDokumentasi : { berkas: berkas ? penilaianDokumentasi.berkas : undefined };
  const statusTujuan = dipilih && statusBerikutnya(dipilih.status_laporan);

  function bukaDetail(p: Pekerjaan) {
    setDipilih(p); setStatus(''); setJenis(''); setBerkas(null);
    setSudahCobaSimpan(false); setGalatSimpan('');
  }

  async function simpan() {
    if (!dipilih || proses) return;
    setSudahCobaSimpan(true); setGalatSimpan('');
    if (Object.keys(penilaianDokumentasi).length || !berkas || !jenis) return;
    setProses(true);
    try {
      const pesan = await selesaikan(dipilih.id_klaim, jenis, berkas);
      if (pesan) { setGalatSimpan(pesan); return; }
      setHasil(dipilih); setDipilih(null); setRiwayatHasil(null);
      // Halaman Petugas-Pembaruan Berhasil: Riwayat Status laporan yang baru diserahkan.
      ambilRiwayatTemuan(dipilih.id_laporan).then(setRiwayatHasil).catch(() => setRiwayatHasil('Riwayat Status belum bisa dimuat.'));
      await muat();
    } catch {
      setGalatSimpan('Terjadi gangguan koneksi. Muat ulang halaman untuk memeriksa status laporan.');
    } finally {
      setProses(false);
    }
  }

  const isi = typeof data === 'object' && data ? data : null;
  const tabAktif = halamanSerahTerima || dipilih ? 'Serah Terima' : 'Ringkasan';
  const pindahTab: LinkProps['onNavigate'] = (event) => {
    if (proses) { event.preventDefault(); return; }
    setDipilih(null);
  };

  function waktuRiwayat(nilai: string) {
    return new Date(nilai).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
  }


  // Daftar memakai kerangka Beranda pengguna; Pembaruan Status memakai kerangka halaman isian.
  return <main className={(dipilih ? 'view-phone' : 'home-phone') + ' uc16'}>
    {dipilih ? <KepalaHalaman judul="Pembaruan Status" labelKembali="Kembali" onKembali={() => { if (!proses) setDipilih(null); }} />
      : <header className="home-header">
        <Link className="home-brand" href="/petugas" aria-label="FITS Halaman Petugas"><img src={logo.src} alt="" width={48} height={48} /></Link>
        <div className="home-tools">
          <Link href="/profil" aria-label="Profil" className="home-profile"><img src="/icons/5c528.svg" alt="" /></Link>
        </div>
      </header>}

    {akses !== 'petugas' ? <section className="home-content">
      {akses === null && <Kerangka bentuk="petugas" />}
      {akses === 'tanpa-konfigurasi' && <p className="officer-note">Konfigurasi Supabase belum tersedia.</p>}
      {akses === 'belum-masuk' && <p className="officer-note">Masuk dengan akun Petugas terlebih dahulu. <Link href="/masuk?next=/petugas">Masuk</Link></p>}
      {akses === 'gagal' && <p className="uc16-galat" role="alert">Akses Petugas belum bisa diperiksa. Muat ulang halaman untuk mencoba lagi.</p>}
      {akses === 'bukan-petugas' && <p className="uc16-galat" role="alert">Halaman ini khusus untuk Petugas.</p>}
    </section> : !dipilih ? <section className="home-content">
      {halamanSerahTerima ? <h1>Serah Terima</h1> : <div className="home-greeting"><h1>Halo, {isi?.nama_petugas ?? 'Petugas'}!</h1><p>Verifikasi klaim dan penyerahan barang</p></div>}
      {pesan.diterima && <p className="uc16-berhasil" role="status">Barang {pesan.diterima} berhasil diterima. Status laporan kini Tersedia.</p>}
      {pesan.penerimaan === 'ditolak' && <p className="uc16-galat" role="status">Penerimaan {pesan.nomor || 'barang'} ditolak. Status laporan tetap Menunggu Penyerahan.</p>}
      {typeof data === 'string' && <p className="uc16-galat" role="alert">{data}</p>}
      {hasil && <>
        <p className="uc16-berhasil" role="status">Status laporan berhasil diperbarui menjadi Selesai.</p>
        <article className="work-card claim-card">
          <strong>Hasil Pembaruan</strong>
          <div className="work-status"><span>{hasil.barang_nama} • {hasil.nomor_laporan}</span><span className="badge green">Selesai</span></div>
          <p>{hasil.pos_drop_off ?? 'Pos Drop-off'} • Klaim {hasil.nomor_pengajuan}</p>
          <strong>Riwayat Status</strong>
          {riwayatHasil === null && <Kerangka bentuk="riwayat" />}
          {typeof riwayatHasil === 'string' && <p className="uc16-galat" role="alert">{riwayatHasil}</p>}
          {Array.isArray(riwayatHasil) && <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-xs">{riwayatHasil.map((r, i) =>
            <li key={i} className="flex flex-col"><b>{r.status}</b><span className="text-gray-600">{r.keterangan} • {waktuRiwayat(r.waktu)}</span></li>)}</ol>}
          <Link href={`/penerimaan-barang/${hasil.id_laporan}`} className="uc16-tautan">Lihat Detail Laporan</Link>
        </article>
      </>}
      {!halamanSerahTerima && <>
        <Bertahap className="home-actions">
          <KartuTautan href="/verifikasi-klaim" className="home-action-card report-lost">
            <span className="action-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Zm-3 9 2 2 4-4" /></svg></span>
            <strong>Verifikasi Klaim</strong><span>Periksa pengajuan klaim barang.</span>
          </KartuTautan>
          <KartuTautan href="/petugas?tab=serah-terima" className="home-action-card report-found">
            <span className="action-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 8 9-5 9 5-9 5-9-5Zm0 0v9l9 5 9-5V8M12 13v9" /></svg></span>
            <strong>Serah Terima</strong><span>Lihat antrean penerimaan dan serah terima.</span>
          </KartuTautan>
        </Bertahap>
        {data === null && <Kerangka bentuk="statistik" />}
        {isi && <div className="stats">
          <div><strong>{isi.pekerjaan.length}</strong><span>Laporan Diklaim</span></div>
          <div><strong>{isi.jumlah_tersedia}</strong><span>Barang Tersedia</span></div>
          <div><strong>{isi.jumlah_terverifikasi}</strong><span>Klaim Terverifikasi</span></div>
        </div>}
        <div className="home-section-heading"><h2>Verifikasi Klaim</h2></div>
        <PencarianKlaim />
      </>}
      {halamanSerahTerima && <>
        <div id="menunggu-penyerahan" className="home-section-heading scroll-mt-24"><h2>Menunggu Penyerahan</h2><span className="text-[11px] text-gray-500">{typeof penyerahan === 'string' ? '' : ringkasJumlah(penyerahan, 'laporan')}</span></div>
        {typeof penyerahan === 'string' && <p className="uc16-galat" role="alert">{penyerahan}</p>}
        {penyerahan === null && <Kerangka bentuk="daftar-kerja" />}
        {Array.isArray(penyerahan) && penyerahan.length > 0 && <Bertahap className="home-recent-list">
          {penyerahan.map((l) => <ItemBertahap key={l.id}><article className="work-card">
            <div className="flex items-start justify-between gap-3">
              <span className="find-copy"><strong>{l.barang_nama}</strong><span>{l.barang_kategori} • {l.lokasi}</span><span>{l.pos_drop_off ?? 'Pos Drop-off'}</span><small>Dilaporkan {tanggal(l.created_at)} • {l.nomor_laporan}</small></span>
              <LencanaStatus status="Menunggu Penyerahan" />
            </div>
            {l.menunggu_ganti_pertanyaan && <p className="uc16-galat">Menunggu penemu mengganti Pertanyaan Verifikasi.</p>}
            <Link className="work-button grid place-items-center text-[13px] no-underline" href={`/penerimaan-barang/${l.id}`}>Detail Penerimaan</Link>
          </article></ItemBertahap>)}
        </Bertahap>}
        {Array.isArray(penyerahan) && !penyerahan.length && <p className="home-recent-empty">Tidak ada barang yang menunggu penyerahan.</p>}
      </>}
      {halamanSerahTerima && data === null && <Kerangka bentuk="daftar-kerja" />}
      {halamanSerahTerima && isi && <>
        <div className="home-section-heading"><h2>Menunggu Serah Terima</h2><span className="text-[11px] text-gray-500">{isi.pekerjaan.length} laporan</span></div>
        {isi.pekerjaan.length > 0 && <Bertahap className="home-recent-list">
          {isi.pekerjaan.map((p) => <ItemBertahap key={p.id_klaim}><article className="work-card">
            <div className="flex items-start justify-between gap-3">
              <span className="find-copy"><strong>{p.barang_nama}</strong><span>{p.barang_kategori} • {p.lokasi}</span><span>Klaim {p.nomor_pengajuan} • {p.pengaju_nama}</span><small>{tanggal(p.tanggal_penemuan)} • {p.nomor_laporan}</small></span>
              <LencanaStatus status={p.status_laporan as StatusLaporan} />
            </div>
            <button className="work-button cursor-pointer text-[13px]" onClick={() => bukaDetail(p)}>Detail Serah Terima</button>
          </article></ItemBertahap>)}
        </Bertahap>}
        {!isi.pekerjaan.length && <p className="home-recent-empty">Tidak ada laporan yang menunggu serah terima.</p>}
      </>}
      {/* UC-17: Petugas keluar melalui menu Keluar di Halaman Petugas. */}
      <button type="button" onClick={() => setPopupKeluar(true)} aria-haspopup="dialog" className="cursor-pointer rounded-xl border border-solid border-[#dde1e7] bg-white py-3.5 text-sm font-semibold text-red-600">Keluar dari Akun</button>
    </section> : <>
      <section className="view-content status-detail">
        <article className="work-card"><div className="work-top"><div>
          <h3>{dipilih.barang_nama}</h3><p>{dipilih.barang_kategori} • {dipilih.nomor_laporan}</p><LencanaStatus status={dipilih.status_laporan as StatusLaporan} />
        </div></div><p>{dipilih.lokasi} • {tanggal(dipilih.tanggal_penemuan)}</p></article>
        <article className="work-card claim-card"><strong>{dipilih.nomor_pengajuan}</strong>
          <div className="work-status"><span>Status Klaim</span><span className="badge green">Terverifikasi</span></div>
          <p>Pengklaim: {dipilih.pengaju_nama}</p><p>Diajukan {tanggal(dipilih.diajukan)}</p><strong>{dipilih.pos_drop_off ?? 'Pos Drop-off'}</strong></article>
        <article className="work-card claim-card">
          <div className="work-status"><span>Status Laporan Saat Ini</span><LencanaStatus status={dipilih.status_laporan as StatusLaporan} /></div>
          <label htmlFor="status-serah-terima"><strong>Status Berikutnya</strong></label>
          <select id="status-serah-terima" className="uc16-pilih" value={status} disabled={proses || !statusTujuan}
            aria-invalid={!!galatIsian.status} aria-describedby={galatIsian.status ? 'galat-status-serah-terima' : undefined}
            onChange={(e) => setStatus(e.target.value)}>
            <option value="">Pilih status</option>
            {statusTujuan && <option value={statusTujuan}>{statusTujuan}</option>}
          </select>
          {galatIsian.status && <p id="galat-status-serah-terima" className="uc16-galat" role="alert">{galatIsian.status}</p>}
        </article>
        <div className="documentation"><strong>Dokumentasi Serah Terima</strong>
          <select className="uc16-pilih" aria-label="Jenis dokumentasi" value={jenis} disabled={proses}
            aria-invalid={!!galatIsian.jenis} aria-describedby={galatIsian.jenis ? 'galat-jenis-dokumentasi' : undefined}
            onChange={(e) => setJenis(e.target.value as JenisDokumentasi | '')}>
            <option value="">Pilih jenis dokumentasi</option>
            {JENIS_DOKUMENTASI.map((j) => <option key={j} value={j}>{j}</option>)}
          </select>
          {galatIsian.jenis && <p id="galat-jenis-dokumentasi" className="uc16-galat" role="alert">{galatIsian.jenis}</p>}
          <div className="documentation-box" data-invalid={!!galatIsian.berkas}><img src="/uc16/df8a6.svg" alt="" /><span>{berkas?.name || 'Belum ada dokumentasi'}</span>
            <label htmlFor="berkas-serah-terima">Unggah Dokumentasi</label>
            <input id="berkas-serah-terima" className="file" type="file" accept={jenis === 'Foto Penyerahan' ? 'image/jpeg,image/png,image/webp' : 'image/jpeg,image/png,image/webp,application/pdf'} disabled={proses}
              aria-invalid={!!galatIsian.berkas} aria-describedby={galatIsian.berkas ? 'galat-berkas-serah-terima' : undefined}
              onChange={(e) => setBerkas(e.target.files?.[0] ?? null)} /></div>
          {galatIsian.berkas && <p id="galat-berkas-serah-terima" className="uc16-galat" role="alert">{galatIsian.berkas}</p>}
          {urlPratinjau && jenisBerkas === 'gambar' && <figure className="uc16-pratinjau"><img src={urlPratinjau} alt={'Pratinjau ' + berkas?.name} /><figcaption>Pratinjau dokumentasi</figcaption></figure>}
          {urlPratinjau && jenisBerkas === 'pdf' && <figure className="uc16-pratinjau"><object data={urlPratinjau} type="application/pdf" aria-label={'Pratinjau ' + berkas?.name}>
            <span className="uc16-pdf">PDF • {berkas?.name}</span></object><figcaption>Pratinjau dokumentasi</figcaption></figure>}
        </div>
        {galatSimpan && <p className="uc16-galat" role="alert">{galatSimpan}</p>}
      </section>
      <div className="status-actions">
        <button onClick={simpan} disabled={proses}>{proses ? 'Menyimpan...' : 'Simpan Perubahan'}</button>
        <button onClick={() => setDipilih(null)} disabled={proses}>Kembali</button>
      </div>
    </>}

    <NavPetugas aktif={tabAktif} onNavigate={pindahTab} />
    {popupKeluar && <PopupKeluar asal="/petugas" onBatal={() => setPopupKeluar(false)} />}
  </main>;
}

export default function HalamanPetugasPage() {
  return <Suspense fallback={null}><HalamanPetugas /></Suspense>;
}
