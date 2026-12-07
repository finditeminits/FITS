'use client';

// UC-11 Menerima Penyerahan Barang Temuan: Halaman Penerimaan Barang.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { KepalaHalaman } from '../../komponen/umum';
import { Kerangka } from '../../komponen/kerangka';
import { cekPetugas } from '../../verifikasi-klaim/repository';
import type { AksesPetugas } from '../../verifikasi-klaim/types';
import { ambilPenerimaan, gantiPos, lewatBatas, tolakPenerimaan as tolakPenerimaanRepo, waktuWIB } from '../repository';
import type { DataPenerimaan } from '../types';
import '../penerimaan-barang.css';

export default function PenerimaanBarang() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [akses, setAkses] = useState<AksesPetugas | null>(null);
  const [laporan, setLaporan] = useState<DataPenerimaan | null | undefined>(undefined);
  const [galatMuat, setGalatMuat] = useState('');
  const [pos, setPos] = useState('');
  const [pesan, setPesan] = useState<{ nada: 'galat' | 'berhasil'; teks: string } | null>(null);
  const [konfirmasiTolak, setKonfirmasiTolak] = useState(false);
  const [alasanTolak, setAlasanTolak] = useState('');
  const [proses, setProses] = useState(false);

  async function muat() {
    try {
      const data = await ambilPenerimaan(id);
      setLaporan(data); setGalatMuat('');
      if (data) setPos(data.id_pos_drop_off ?? '');
    } catch {
      setLaporan(null); setGalatMuat('Laporan belum bisa dimuat. Muat ulang halaman.');
    }
  }

  useEffect(() => {
    cekPetugas().then(async (a) => { setAkses(a); if (a === 'petugas') await muat(); }).catch(() => setAkses('gagal'));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Alternate 1: Barang diserahkan ke Pos Drop-off yang berbeda dari rekomendasi Sistem.
  async function simpanPos() {
    if (!laporan || !pos || pos === laporan.id_pos_drop_off || proses) return;
    setProses(true); setPesan(null);
    const galat = await gantiPos(laporan.id, pos);
    setProses(false);
    if (galat) { setPesan({ nada: 'galat', teks: galat }); return; }
    setPesan({ nada: 'berhasil', teks: 'Pos Drop-off laporan berhasil diubah.' });
    await muat();
  }

  // Alternate 2: Barang fisik tidak cocok. Status Laporan tetap Menunggu Penyerahan.
  async function tolakPenerimaan() {
    if (!laporan || proses) return;
    setProses(true); setPesan(null);
    const galat = await tolakPenerimaanRepo(laporan.id, alasanTolak);
    if (galat) { setProses(false); setPesan({ nada: 'galat', teks: galat }); return; }
    router.push(`/petugas?tab=serah-terima&penerimaan=ditolak&nomor=${encodeURIComponent(laporan.nomor_laporan)}`);
  }

  const posBerbeda = !!laporan && !!pos && pos !== laporan.id_pos_drop_off;
  const lewatBatasPenyerahan = laporan != null && lewatBatas(laporan.batas_penyerahan);

  return <main className="view-phone uc11">
    <KepalaHalaman judul="Penerimaan Barang" labelKembali="Kembali ke Halaman Petugas" kembali="/petugas" />
    <section className="view-content">
      {akses === null && <Kerangka bentuk="penerimaan" />}
      {akses === 'tanpa-konfigurasi' && <p className="uc11-info">Konfigurasi Supabase belum tersedia.</p>}
      {akses === 'belum-masuk' && <p className="uc11-info">Masuk dengan akun Petugas terlebih dahulu. <Link href={`/masuk?next=/penerimaan-barang/${id}`}>Masuk</Link></p>}
      {akses === 'gagal' && <p className="uc11-galat" role="alert">Akses Petugas belum bisa diperiksa. Muat ulang halaman.</p>}
      {akses === 'bukan-petugas' && <p className="uc11-galat" role="alert">Halaman ini khusus untuk Petugas.</p>}
      {akses === 'petugas' && laporan === undefined && <Kerangka bentuk="penerimaan" />}
      {galatMuat && <p className="uc11-galat" role="alert">{galatMuat}</p>}
      {akses === 'petugas' && laporan === null && !galatMuat && <p className="uc11-info">Laporan Temuan tidak ditemukan.</p>}
      {akses === 'petugas' && laporan && <>
        {laporan.status_laporan !== 'Menunggu Penyerahan' && <p className="uc11-peringatan">Laporan ini berstatus {laporan.status_laporan} dan tidak menunggu penyerahan.</p>}
        {/* UC-07/UC-11: penemu menyerahkan Barang paling lambat 24 jam setelah melapor. */}
        {laporan.status_laporan === 'Menunggu Penyerahan' && laporan.batas_penyerahan && (lewatBatasPenyerahan
          ? <p className="uc11-galat" role="alert">Batas penyerahan sudah lewat sejak {waktuWIB(laporan.batas_penyerahan)}. Laporan akan dibatalkan Sistem bila belum diterima.</p>
          : <p className="uc11-peringatan">Batas penyerahan barang: 24 jam, sampai {waktuWIB(laporan.batas_penyerahan)}.</p>)}
        <article className="uc11-kartu">
          {laporan.url_foto ? <img className="uc11-foto" src={laporan.url_foto} alt={`Foto ${laporan.barang_nama}`} /> : <div className="uc11-foto grid place-items-center text-xs text-gray-500">Foto belum tersedia</div>}
          <h2>{laporan.barang_nama}</h2>
          <div className="uc11-baris"><span>Nomor laporan</span><strong>{laporan.nomor_laporan}</strong></div>
          <div className="uc11-baris"><span>Kategori</span><strong>{laporan.barang_kategori}</strong></div>
          <div className="uc11-baris"><span>Lokasi penemuan</span><strong>{laporan.lokasi}</strong></div>
          <div className="uc11-baris"><span>Waktu pelaporan</span><strong>{waktuWIB(laporan.created_at)}</strong></div>
          <div className="uc11-baris"><span>Penemu</span><strong>{laporan.penemu_nama}</strong></div>
          {laporan.deskripsi && <div className="uc11-baris"><span>Deskripsi</span><strong>{laporan.deskripsi}</strong></div>}
        </article>

        <article className="uc11-kartu">
          <h3>Pos Drop-off</h3>
          <p className="uc11-info">Rekomendasi Sistem: <b>{laporan.pos_drop_off ?? 'belum ditentukan'}</b>. Ubah bila barang diserahkan ke pos lain.</p>
          <label className="uc11-label">Pos penerima
            <select className="uc11-pilih" value={pos} onChange={(e) => { setPos(e.target.value); setPesan(null); }} disabled={proses || lewatBatasPenyerahan || laporan.status_laporan !== 'Menunggu Penyerahan'}>
              <option value="" disabled>Pilih Pos Drop-off</option>
              {laporan.daftar_pos.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
            </select>
          </label>
          {posBerbeda && <button type="button" className="uc11-tombol-garis" onClick={simpanPos} disabled={proses}>{proses ? 'Menyimpan...' : 'Simpan Pos Drop-off'}</button>}
        </article>

        {pesan && <p className={pesan.nada === 'galat' ? 'uc11-galat' : 'uc11-berhasil'} role={pesan.nada === 'galat' ? 'alert' : 'status'}>{pesan.teks}</p>}

        {laporan.status_laporan === 'Menunggu Penyerahan' && <div className="uc11-aksi">
          <p className="uc11-info">Cocokkan Barang fisik dengan Foto Barang dan deskripsi di atas, lalu periksa Pertanyaan Verifikasi bersama penemu.</p>
          {lewatBatasPenyerahan
            ? <button type="button" className="uc11-tombol" disabled>Validasi Pertanyaan</button>
            : <Link className="uc11-tombol" href={`/penerimaan-barang/${laporan.id}/validasi`} onClick={(e) => {
                if (pos && !posBerbeda && !proses) return;
                e.preventDefault();
                if (!proses) setPesan({ nada: 'galat', teks: 'Pilih dan simpan Pos Drop-off terlebih dahulu.' });
              }}>Validasi Pertanyaan</Link>}
          {!konfirmasiTolak
            ? <button type="button" className="uc11-tombol-bahaya" onClick={() => setKonfirmasiTolak(true)}>Tolak Penerimaan</button>
            : <div className="uc11-kartu">
                <p className="uc11-peringatan">Tolak penerimaan karena Barang fisik tidak cocok dengan Laporan Temuan? Status laporan tetap Menunggu Penyerahan.</p>
                <label className="uc11-label">Alasan penolakan <span className="font-normal text-[#6b7280]">(opsional)</span>
                  <textarea rows={2} maxLength={300} value={alasanTolak} onChange={(e) => setAlasanTolak(e.target.value)} placeholder="Contoh: Barang fisik berbeda dengan foto" disabled={proses} />
                </label>
                <button type="button" className="uc11-tombol-bahaya" onClick={tolakPenerimaan} disabled={proses}>{proses ? 'Menyimpan...' : 'Tolak Penerimaan'}</button>
                <button type="button" className="uc11-tombol-garis" onClick={() => { setKonfirmasiTolak(false); setAlasanTolak(''); }} disabled={proses}>Batal</button>
              </div>}
        </div>}
      </>}
    </section>
  </main>;
}
