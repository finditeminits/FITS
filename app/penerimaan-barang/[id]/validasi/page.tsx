'use client';

// UC-11 Menerima Penyerahan Barang Temuan: Halaman Validasi Pertanyaan (insert page).
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { KepalaHalaman } from '../../../komponen/umum';
import { cekPetugas } from '../../../verifikasi-klaim/repository';
import type { AksesPetugas } from '../../../verifikasi-klaim/types';
import { adaMenungguGanti, ambilPenerimaan, bisaDiterima, lewatBatas, mintaGantiPertanyaan, periksaCatatanIsi, terimaBarang } from '../../repository';
import type { DataPenerimaan, StatusPertanyaan } from '../../types';
import '../../penerimaan-barang.css';

const LENCANA: Record<StatusPertanyaan, { kelas: string; label: string }> = {
  Draf: { kelas: 'draf', label: 'Perlu divalidasi' },
  Diganti: { kelas: 'diganti', label: 'Menunggu diganti penemu' },
  Tervalidasi: { kelas: 'tervalidasi', label: 'Tervalidasi' },
  Aktif: { kelas: 'tervalidasi', label: 'Aktif' },
};

export default function ValidasiPertanyaan() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [akses, setAkses] = useState<AksesPetugas | null>(null);
  const [laporan, setLaporan] = useState<DataPenerimaan | null | undefined>(undefined);
  const [catatan, setCatatan] = useState('');
  const [catatanKosong, setCatatanKosong] = useState(false);
  const [galat, setGalat] = useState('');
  const [konfirmasiGanti, setKonfirmasiGanti] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  async function muat() {
    try { setLaporan(await ambilPenerimaan(id)); }
    catch { setLaporan(null); setGalat('Laporan belum bisa dimuat. Muat ulang halaman.'); }
  }

  useEffect(() => {
    cekPetugas().then(async (a) => { setAkses(a); if (a === 'petugas') await muat(); }).catch(() => setAkses('gagal'));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Alternate 3: pertanyaan tidak layak dibuka untuk diganti penemu.
  async function mintaGanti(idPertanyaan: string) {
    setProses(true); setGalat('');
    const pesan = await mintaGantiPertanyaan(idPertanyaan);
    setProses(false); setKonfirmasiGanti(null);
    if (pesan) { setGalat(pesan); return; }
    await muat();
  }

  async function terima(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!laporan || proses) return;
    const galatCatatan = periksaCatatanIsi(catatan);
    setCatatanKosong(!!galatCatatan);
    setGalat(galatCatatan ?? '');
    if (galatCatatan) return;
    if (!bisaDiterima(laporan)) {
      setGalat('Penerimaan belum dapat disimpan. Periksa kembali batas waktu, Pos Drop-off, dan pertanyaan verifikasi.');
      return;
    }
    setProses(true);
    const hasil = await terimaBarang(laporan.id, catatan);
    if ('galat' in hasil) { setProses(false); setGalat(hasil.galat); await muat(); return; }
    router.replace(`/petugas?tab=serah-terima&diterima=${encodeURIComponent(hasil.nomor)}`);
  }

  const menungguGanti = !!laporan && adaMenungguGanti(laporan.pertanyaan);
  const lewatBatasPenyerahan = laporan != null && lewatBatas(laporan.batas_penyerahan);

  // Alternate 3: muat ulang berkala selama menunggu penemu mengganti; berhenti bila tab tersembunyi atau halaman dilepas.
  useEffect(() => {
    if (!menungguGanti) return;
    let aktif = true;
    // Galat jaringan sesaat saat memuat ulang diabaikan supaya data yang tampil tidak hilang.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        ambilPenerimaan(id).then(data => { if (aktif) setLaporan(data); }).catch(() => {});
      }
    }, 5000);
    return () => { aktif = false; clearInterval(timer); };
  }, [menungguGanti, id]); // eslint-disable-line react-hooks/exhaustive-deps

  return <main className="view-phone uc11">
    <KepalaHalaman judul="Validasi Pertanyaan" labelKembali="Kembali ke Penerimaan Barang" kembali={`/penerimaan-barang/${id}`} />
    <section className="view-content">
      {akses === null && <p className="uc11-info">Memeriksa akses...</p>}
      {akses === 'tanpa-konfigurasi' && <p className="uc11-info">Konfigurasi Supabase belum tersedia.</p>}
      {akses === 'belum-masuk' && <p className="uc11-info">Masuk dengan akun Petugas terlebih dahulu. <Link href={`/masuk?next=/penerimaan-barang/${id}/validasi`}>Masuk</Link></p>}
      {akses === 'gagal' && <p className="uc11-galat" role="alert">Akses Petugas belum bisa diperiksa. Muat ulang halaman.</p>}
      {akses === 'bukan-petugas' && <p className="uc11-galat" role="alert">Halaman ini khusus untuk Petugas.</p>}
      {akses === 'petugas' && laporan === undefined && <p className="uc11-info">Memuat pertanyaan...</p>}
      {akses === 'petugas' && laporan === null && !galat && <p className="uc11-info">Laporan Temuan tidak ditemukan.</p>}
      {laporan === null && galat && <p className="uc11-galat" role="alert">{galat}</p>}
      {akses === 'petugas' && laporan && <>
        <article className="uc11-kartu">
          <h2>{laporan.barang_nama}</h2>
          <div className="uc11-baris"><span>Nomor laporan</span><strong>{laporan.nomor_laporan}</strong></div>
          <div className="uc11-baris"><span>Pos Drop-off</span><strong>{laporan.pos_drop_off ?? '-'}</strong></div>
        </article>

        <article className="uc11-kartu">
          <h3>Pertanyaan Verifikasi</h3>
          <p className="uc11-info">Periksa setiap pertanyaan bersama penemu dan cocokkan jawabannya dengan Barang fisik. Pertanyaan tidak boleh memuat PIN, pola kunci, kata sandi, atau menuntut ukuran dan berat.</p>
          {laporan.pertanyaan.map((p) => <div className="uc11-pertanyaan" key={p.id}>
            <span className={'uc11-lencana ' + LENCANA[p.status].kelas}>{LENCANA[p.status].label}</span>
            <strong>{p.urutan}. {p.teks}</strong>
            <span className="rahasia">Jawaban rahasia: {p.jawaban_rahasia}</span>
            {p.status === 'Diganti' && <span className="uc11-info" role="status">Menunggu penemu mengganti pertanyaan...</span>}
            {p.status === 'Draf' && laporan.status_laporan === 'Menunggu Penyerahan' && !lewatBatasPenyerahan && (konfirmasiGanti === p.id
              ? <span className="flex flex-wrap items-center gap-2">Minta penemu mengganti pertanyaan ini?
                  <button type="button" className="uc11-tombol-kecil" onClick={() => mintaGanti(p.id)} disabled={proses}>Ya, Minta Ganti</button>
                  <button type="button" className="uc11-tombol-kecil !border-[#dde1e7] !text-gray-600" onClick={() => setKonfirmasiGanti(null)} disabled={proses}>Batal</button>
                </span>
              : <button type="button" className="uc11-tombol-kecil" onClick={() => setKonfirmasiGanti(p.id)} disabled={proses}>Minta Ganti Pertanyaan</button>)}
          </div>)}
        </article>

        {menungguGanti && <div className="uc11-kartu">
          <p className="uc11-peringatan">Penemu sedang mengganti pertanyaan dari halaman Detail Laporan di FITS. Halaman ini memuat ulang otomatis tiap 5 detik, lalu validasi pertanyaan barunya.</p>
          <button type="button" className="uc11-tombol-garis" onClick={() => { setGalat(''); void muat(); }} disabled={proses}>Muat Ulang Pertanyaan</button>
        </div>}

        {laporan.status_laporan === 'Menunggu Penyerahan' && <form className="uc11-kartu" onSubmit={terima} noValidate>
          <label className="uc11-label">Catatan isi Barang <span className="font-normal text-[#6b7280]">(wajib)</span>
            <textarea rows={3} value={catatan} disabled={proses} aria-invalid={catatanKosong} onChange={(e) => {
              setCatatan(e.target.value);
              if (catatanKosong) { setCatatanKosong(false); setGalat(''); }
            }} placeholder="Contoh: dompet berisi KTM, 2 kartu ATM, uang Rp50.000" />
          </label>
          {galat && <p className="uc11-galat" role="alert">{galat}</p>}
          <button type="submit" className="uc11-tombol" disabled={proses || !bisaDiterima(laporan)}>{proses ? 'Menyimpan...' : 'Terima Barang'}</button>
          {lewatBatasPenyerahan ? <p className="uc11-peringatan">Batas penyerahan barang sudah lewat.</p>
            : !laporan.id_pos_drop_off ? <p className="uc11-peringatan">Tetapkan Pos Drop-off dari Halaman Penerimaan Barang.</p>
            : !bisaDiterima(laporan) && !menungguGanti && <p className="uc11-info">Laporan harus memiliki dua Pertanyaan Verifikasi untuk divalidasi.</p>}
        </form>}
        {laporan.status_laporan !== 'Menunggu Penyerahan' && <p className="uc11-peringatan">Laporan ini berstatus {laporan.status_laporan}.</p>}
      </>}
    </section>
  </main>;
}
