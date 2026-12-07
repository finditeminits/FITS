'use client';

// UC-11 alternate 3: penemu mengganti Pertanyaan Verifikasi yang dinilai tidak layak oleh Petugas.
// Dibuka dari banner di Detail Laporan Saya (UC-08) atau notifikasi Perubahan Status (UC-09).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ambilPertanyaanPenemu, gantiPertanyaan } from '../../repository';
import type { PertanyaanPenemu } from '../../types';
import { Kerangka } from '../../../komponen/kerangka';
import '../../penerimaan-barang.css';

type Isian = Record<string, { teks: string; jawaban: string }>;

export default function GantiPertanyaan() {
  const { id } = useParams<{ id: string }>();
  const [laporan, setLaporan] = useState<PertanyaanPenemu | null | 'belum-masuk' | undefined>(undefined);
  const [isian, setIsian] = useState<Isian>({});
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [berhasil, setBerhasil] = useState('');
  const [proses, setProses] = useState(false);

  async function muat() {
    try { setLaporan(await ambilPertanyaanPenemu(id)); }
    catch { setLaporan(null); }
  }
  useEffect(() => { void muat(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function simpan(idPertanyaan: string) {
    const nilai = isian[idPertanyaan] ?? { teks: '', jawaban: '' };
    setProses(true); setBerhasil('');
    const pesan = await gantiPertanyaan(idPertanyaan, nilai.teks, nilai.jawaban);
    setProses(false);
    setGalat({ ...galat, [idPertanyaan]: pesan ?? '' });
    if (pesan) return;
    setBerhasil('Pertanyaan berhasil diganti. Petugas akan memvalidasinya bersama kamu di Pos Drop-off.');
    await muat();
  }

  const detail = `/laporan/${id}?jenis=Temuan`;
  const data = laporan && laporan !== 'belum-masuk' ? laporan : null;
  const diganti = data?.pertanyaan.filter((p) => p.status === 'Diganti') ?? [];

  return <main className="view-phone uc11">
    <header className="view-header"><Link href={detail} aria-label="Kembali ke Detail Laporan"><img src="/uc16/6dca7.svg" alt="" /></Link><h1>Ganti Pertanyaan</h1></header>
    <section className="view-content">
      {laporan === undefined && <Kerangka bentuk="pertanyaan" />}
      {laporan === 'belum-masuk' && <p className="uc11-info">Masuk terlebih dahulu. <Link href={`/masuk?next=/penerimaan-barang/pertanyaan/${id}`}>Masuk</Link></p>}
      {laporan === null && <p className="uc11-info">Laporan tidak ditemukan di Laporan Saya.</p>}
      {data && <>
        <article className="uc11-kartu">
          <h2>{data.barang_nama}</h2>
          <div className="uc11-baris"><span>Nomor laporan</span><strong>{data.nomor_laporan}</strong></div>
          <div className="uc11-baris"><span>Status laporan</span><strong>{data.status_laporan}</strong></div>
        </article>
        {berhasil && <p className="uc11-berhasil" role="status">{berhasil}</p>}
        {!diganti.length && !berhasil && <p className="uc11-info">Tidak ada pertanyaan yang perlu diganti.</p>}
        {diganti.length > 0 && <p className="uc11-peringatan">Petugas menilai pertanyaan di bawah ini tidak layak. Jangan memuat PIN, pola kunci, kata sandi, atau menuntut ukuran dan berat. Jawaban bersifat rahasia.</p>}
        {data.pertanyaan.map((p) => p.status === 'Diganti'
          ? <form key={p.id} className="uc11-kartu" noValidate onSubmit={(e) => { e.preventDefault(); void simpan(p.id); }}>
              <h3>Pertanyaan {p.urutan} (perlu diganti)</h3>
              <p className="uc11-info">Sebelumnya: {p.teks}</p>
              <label className="uc11-label">Pertanyaan baru
                <input value={isian[p.id]?.teks ?? ''} onChange={(e) => setIsian({ ...isian, [p.id]: { teks: e.target.value, jawaban: isian[p.id]?.jawaban ?? '' } })} placeholder="Contoh: Apa warna gantungan kuncinya?" />
              </label>
              <label className="uc11-label">Jawaban
                <input value={isian[p.id]?.jawaban ?? ''} onChange={(e) => setIsian({ ...isian, [p.id]: { teks: isian[p.id]?.teks ?? '', jawaban: e.target.value } })} placeholder="Jawaban rahasia" />
              </label>
              {galat[p.id] && <p className="uc11-galat" role="alert">{galat[p.id]}</p>}
              <button type="submit" className="uc11-tombol" disabled={proses}>{proses ? 'Menyimpan...' : 'Simpan Pertanyaan'}</button>
            </form>
          : <article key={p.id} className="uc11-kartu"><h3>Pertanyaan {p.urutan}</h3><p className="uc11-info">{p.teks}</p></article>)}
        <Link className="uc11-tombol-garis" href={detail}>Kembali ke Detail Laporan</Link>
      </>}
    </section>
  </main>;
}
