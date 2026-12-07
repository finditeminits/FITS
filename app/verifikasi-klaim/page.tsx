'use client';

// UC-15 Memverifikasi Klaim Barang: Halaman Verifikasi Klaim (view page + form keputusan).
// Tanpa ?id= halaman ini menampilkan pencarian dan daftar klaim yang sama dengan Halaman Petugas.
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import PencarianKlaim from './pencarian-klaim';
import { alamatVerifikasi, ambilVerifikasi, cekPetugas, daftarKlaimSebarang, periksaNamaKtm, PILIHAN_BUKTI_PENGUAT, putuskanKlaim, teksKonfirmasi } from './repository';
import type { AksesPetugas, DataVerifikasi } from './types';
import { KepalaHalaman, NavPetugas } from '../komponen/umum';
import { Kerangka } from '../komponen/kerangka';
import './verifikasi-klaim.css';

function waktu(nilai: string) {
  return new Date(nilai).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
}

function VerifikasiKlaim() {
  const router = useRouter();
  const idKlaim = useSearchParams().get('id');
  const [akses, setAkses] = useState<AksesPetugas | null>(null);
  const [detail, setDetail] = useState<DataVerifikasi | null>(null);
  const [galatMuat, setGalatMuat] = useState('');
  const [konfirmasi, setKonfirmasi] = useState<'Cocok' | 'Tidak Cocok' | null>(null);
  const [namaKtm, setNamaKtm] = useState('');
  const [bukti, setBukti] = useState<string[]>([]);
  const [galat, setGalat] = useState('');
  const [galatKtm, setGalatKtm] = useState('');
  const [ditunda, setDitunda] = useState(false);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    cekPetugas().then(setAkses).catch(() => setAkses('gagal'));
  }, []);

  const data = detail?.id === idKlaim ? detail : null;

  // Detail klaim mengikuti ?id= di alamat (dibuka dari Halaman Petugas atau daftar klaim).
  useEffect(() => {
    if (akses !== 'petugas') return;
    let aktif = true;
    setDetail(null); setGalatMuat(''); setGalat(''); setGalatKtm('');
    setDitunda(false); setNamaKtm(''); setBukti([]); setKonfirmasi(null);
    if (!idKlaim) return;
    void ambilVerifikasi(idKlaim).then(klaim => {
      if (!aktif) return;
      if (!klaim) { setGalatMuat('Klaim tidak ditemukan.'); return; }
      setDetail(klaim);
    }).catch(() => {
      if (aktif) setGalatMuat('Detail klaim belum bisa dimuat. Coba lagi.');
    });
    return () => { aktif = false; };
  }, [akses, idKlaim]);

  function siapkanKeputusan(hasil: 'Cocok' | 'Tidak Cocok') {
    if (!data) return;
    setGalat(''); setDitunda(false);
    const pesan = periksaNamaKtm(namaKtm, data.pengaju_nama);
    setGalatKtm(pesan ?? '');
    if (!pesan) setKonfirmasi(hasil);
  }

  async function putuskan(hasil: 'Cocok' | 'Tidak Cocok') {
    if (!data || proses) return;
    setProses(true); setGalat(''); setDitunda(false); setKonfirmasi(null);
    try {
      const pesan = await putuskanKlaim(data.id, hasil, namaKtm, bukti);
      if (pesan) { setGalat(pesan); return; }
      const terbaru = await ambilVerifikasi(data.id);
      if (!terbaru) throw new Error('Klaim tidak tersedia.');
      setDetail(terbaru);
    } catch {
      setGalat('Keputusan belum bisa ditampilkan. Buka ulang klaim untuk memeriksa hasilnya.');
    } finally {
      setProses(false);
    }
  }


  return <main className="view-phone uc15">
    {idKlaim ? <KepalaHalaman judul="Verifikasi Klaim" labelKembali="Kembali ke daftar klaim" onKembali={() => { if (!proses) router.push('/verifikasi-klaim'); }} />
      : <KepalaHalaman judul="Verifikasi Klaim" labelKembali="Kembali ke Halaman Petugas" kembali="/petugas" />}
    <section className="view-content">
      {akses === null && <Kerangka bentuk={idKlaim ? 'detail-klaim' : 'daftar-kerja'} />}
      {akses === 'tanpa-konfigurasi' && <p className="uc15-info">Konfigurasi Supabase belum tersedia.</p>}
      {akses === 'belum-masuk' && <p className="uc15-info">Masuk dengan akun Petugas terlebih dahulu. <Link href="/masuk?next=/verifikasi-klaim">Masuk</Link></p>}
      {akses === 'gagal' && <p className="uc15-galat" role="alert">Akses Petugas belum bisa diperiksa. Muat ulang halaman untuk mencoba lagi.</p>}
      {akses === 'bukan-petugas' && <p className="uc15-galat" role="alert">Halaman ini khusus untuk Petugas.</p>}

      {akses === 'petugas' && !idKlaim && <PencarianKlaim />}
      {akses === 'petugas' && idKlaim && !data && !galatMuat && <Kerangka bentuk="detail-klaim" />}
      {galatMuat && <p className="uc15-galat" role="alert">{galatMuat}</p>}

      {akses === 'petugas' && data && <>
        <article className="work-card">
          <strong>{data.barang_nama}</strong>
          <span className="uc15-kecil">{data.barang_kategori} • {data.lokasi} • {data.nomor_laporan}</span>
          <div className="uc15-baris"><span>Status Klaim</span><b>{data.status}</b></div>
          <div className="uc15-baris"><span>Status Laporan</span><b>{data.status_laporan}</b></div>
          <div className="uc15-baris"><span>Pengklaim</span><b>{data.pengaju_nama}{data.pengaju_nrp ? ` (${data.pengaju_nrp})` : ''}</b></div>
          <span className="uc15-kecil">{data.nomor_pengajuan} • diajukan {waktu(data.created_at)}</span>
        </article>

        <article className="work-card">
          <h2 className="uc15-judul">Pertanyaan Verifikasi</h2>
          {data.status === 'Diajukan' && <p className="uc15-info">Bandingkan jawaban sambil memeriksa barang fisik. Istilah berbeda bisa dianggap cocok jika maknanya sama.</p>}
          {data.jawaban.map((j) => <div className="uc15-jawaban" key={j.urutan}>
            <b>{j.urutan}. {j.pertanyaan}</b>
            <span className="temuan">Temuan: {j.jawaban_rahasia}</span>
            <span className="klaim">Klaim: {j.jawaban_klaim ?? '(belum dijawab)'}</span>
          </div>)}
          {!data.jawaban.length && <span className="uc15-kecil">Laporan temuan ini belum memiliki pertanyaan verifikasi.</span>}
        </article>

        <article className="work-card">
          <h2 className="uc15-judul">Bukti Pendukung</h2>
          {data.bukti.map((b) => <span className="uc15-kecil" key={b.id}>
            <b>{b.jenis}</b> • {b.url ? <a href={b.url} target="_blank" rel="noreferrer">Buka {b.nama_berkas}</a> : `${b.nama_berkas} (berkas tidak tersedia)`}
          </span>)}
          {!data.bukti.length && <span className="uc15-kecil">Tidak ada bukti pendukung.</span>}
        </article>

        <article className="work-card">
          <h2 className="uc15-judul">Laporan Kehilangan Terkait</h2>
          {data.laporan_kehilangan.map((l) => <div className="uc15-jawaban" key={l.nomor_laporan}>
            <b>{l.barang_nama} • {l.nomor_laporan}</b><span>{l.deskripsi}</span><span className="uc15-kecil">Rute: {l.lokasi}</span>
          </div>)}
          {!data.laporan_kehilangan.length && <span className="uc15-kecil">Pengklaim tidak memiliki laporan kehilangan yang tertaut Kecocokan dan dibuat sebelum laporan temuan ini.</span>}
          {!daftarKlaimSebarang(data) && data.klaim_lain.length > 0 && <span className="uc15-peringatan">Klaim lain untuk barang ini: {data.klaim_lain.join(', ')}</span>}
        </article>

        {daftarKlaimSebarang(data) && <article className="work-card">
          <h2 className="uc15-judul">Klaim Diajukan atas Barang Ini</h2>
          {daftarKlaimSebarang(data)!.map((k) => <div className="uc15-sebarang" key={k.id}>
            <div><b>{k.nomor_pengajuan}</b><span className="uc15-kecil">{k.pengaju_nama} • {waktu(k.waktu_pengajuan)}</span></div>
            {k.id === data.id ? <span className="uc15-sedang">Sedang diperiksa</span>
              : <button type="button" className="uc15-periksa" disabled={proses} onClick={() => router.push(alamatVerifikasi(k.id))}>Periksa</button>}
          </div>)}
        </article>}

        {data.hasil_verifikasi ? <article className={'uc15-hasil ' + (data.hasil_verifikasi.hasil === 'Cocok' ? 'cocok' : 'tidak')} role="status">
          <img src={data.hasil_verifikasi.hasil === 'Cocok' ? '/uc15/check-navy.svg' : '/uc15/segitiga-peringatan.svg'} alt="" />
          <strong>{data.hasil_verifikasi.hasil === 'Cocok' ? 'Klaim Berhasil Diverifikasi' : 'Klaim Tidak Cocok'}</strong>
          <span>Diperiksa {data.hasil_verifikasi.petugas} • {waktu(data.hasil_verifikasi.waktu)}</span>
          {data.hasil_verifikasi.bukti_penguat.length > 0 && <span>Bukti fisik penguat: {data.hasil_verifikasi.bukti_penguat.join(' ')}</span>}
          {data.hasil_verifikasi.hasil === 'Cocok' && data.pos_drop_off && <span>Barang diambil di {data.pos_drop_off}.</span>}
          {data.hasil_verifikasi.hasil === 'Cocok' && data.status_laporan === 'Diklaim'
            ? <Link href="/petugas?tab=serah-terima" className="uc15-tombol">Lanjut ke Serah Terima</Link>
            : <Link href="/petugas" className="uc15-tombol">Ke Halaman Petugas</Link>}
        </article> : data.status === 'Diajukan' && ['Menunggu Verifikasi', 'Tersedia'].includes(data.status_laporan) ? <form className="uc15-form" onSubmit={(e) => e.preventDefault()}>
          <h2 className="uc15-judul">Pemeriksaan Identitas</h2>
          <label>Nama pada KTM<input value={namaKtm} onChange={(e) => {
            setNamaKtm(e.target.value); setGalatKtm(''); setKonfirmasi(null); setDitunda(false);
          }} aria-invalid={!!galatKtm} aria-describedby={galatKtm ? 'galat-nama-ktm' : undefined} disabled={proses}
            autoComplete="off" placeholder="Tulis nama yang tertera pada KTM" /></label>
          {galatKtm && <p id="galat-nama-ktm" className="uc15-galat" role="alert">{galatKtm}</p>}
          <fieldset><legend>Bukti Fisik Penguat Klaim</legend>
            {PILIHAN_BUKTI_PENGUAT.map((b) => <label key={b} className="uc15-centang">
              <input type="checkbox" checked={bukti.includes(b)} disabled={proses} onChange={(e) => setBukti(e.target.checked ? [...bukti, b] : bukti.filter((x) => x !== b))} />{b}
            </label>)}
          </fieldset>
          {galat && <p className="uc15-galat" role="alert">{galat}</p>}
          {ditunda && <p className="uc15-peringatan" role="status"><b>Verifikasi Ditunda.</b> Minta pengklaim kembali membawa identitas yang sesuai.</p>}
          {konfirmasi ? <div className="uc15-peringatan flex flex-col gap-2" role="alertdialog" aria-label="Konfirmasi keputusan">
            <span>{teksKonfirmasi(konfirmasi, data.nomor_pengajuan, (daftarKlaimSebarang(data)?.length ?? data.klaim_lain.length + 1) - 1)}</span>
            <button type="button" className={konfirmasi === 'Cocok' ? 'uc15-tombol' : 'uc15-tombol-garis'} disabled={proses} onClick={() => putuskan(konfirmasi)}>{proses ? 'Menyimpan...' : `Ya, Nyatakan ${konfirmasi}`}</button>
            <button type="button" className="uc15-tombol-teks" disabled={proses} onClick={() => setKonfirmasi(null)}>Batal</button>
          </div> : <>
            <button type="button" className="uc15-tombol" disabled={proses} onClick={() => siapkanKeputusan('Cocok')}>Nyatakan Cocok</button>
            <button type="button" className="uc15-tombol-garis" disabled={proses} onClick={() => siapkanKeputusan('Tidak Cocok')}>Nyatakan Tidak Cocok</button>
            <button type="button" className="uc15-tombol-teks" disabled={proses} onClick={() => { setGalat(''); setGalatKtm(''); setDitunda(true); }}>Tunda Verifikasi</button>
          </>}
        </form> : <p className="uc15-info">Klaim ini sudah tidak menunggu verifikasi.</p>}
      </>}
    </section>
    <NavPetugas aktif="Verifikasi Klaim" onNavigate={(event) => { if (proses) event.preventDefault(); }} />
  </main>;
}

export default function VerifikasiKlaimPage() {
  return <Suspense fallback={null}><VerifikasiKlaim /></Suspense>;
}
