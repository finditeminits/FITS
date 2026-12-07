'use client';

// UC-15 basic flow: Petugas mengisi Nomor Pengajuan Klaim lalu menekan Cari Klaim, atau memilih dari daftar
// klaim yang menunggu verifikasi. Dipakai di Halaman Petugas dan di /verifikasi-klaim tanpa id.
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { alamatVerifikasi, ambilKlaimDiajukan, cariKlaim } from './repository';
import type { KlaimDiajukan } from './types';
import { Kerangka } from '../komponen/kerangka';
import './verifikasi-klaim.css';

function waktu(nilai: string) {
  return new Date(nilai).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
}

export default function PencarianKlaim() {
  const router = useRouter();
  const [daftar, setDaftar] = useState<KlaimDiajukan[] | null>(null);
  const [galatDaftar, setGalatDaftar] = useState('');
  const [nomor, setNomor] = useState('');
  const [galatCari, setGalatCari] = useState('');
  const [proses, setProses] = useState(false);

  async function muatDaftar() {
    setDaftar(null); setGalatDaftar('');
    try {
      setDaftar(await ambilKlaimDiajukan());
    } catch {
      setDaftar([]); setGalatDaftar('Daftar klaim belum bisa dimuat. Coba lagi.');
    }
  }
  useEffect(() => { void muatDaftar(); }, []);

  async function cari(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses) return;
    if (!nomor.trim()) { setGalatCari('Isi Nomor Pengajuan Klaim terlebih dahulu.'); return; }
    setGalatCari(''); setProses(true);
    try {
      const id = await cariKlaim(nomor);
      if (!id) { setGalatCari('Nomor Pengajuan Klaim tidak ditemukan.'); return; }
      router.push(alamatVerifikasi(id));
    } catch {
      setGalatCari('Klaim belum bisa dimuat. Coba lagi.');
    } finally {
      setProses(false);
    }
  }

  return <>
    <form className="uc15-cari" onSubmit={cari}>
      <label>Nomor Pengajuan Klaim<input value={nomor} onChange={(e) => setNomor(e.target.value)} placeholder="KL-YYYYMMDD-XXXX" /></label>
      <button type="submit" disabled={proses}>{proses ? 'Mencari...' : 'Cari Klaim'}</button>
      {galatCari && <p className="uc15-galat" role="alert">{galatCari}</p>}
    </form>
    <div className="work-heading"><h2>Klaim Diajukan</h2><span>{daftar ? `${daftar.length} klaim` : '…'}</span></div>
    {!daftar && <Kerangka bentuk="daftar-kerja" />}
    {daftar?.map((k) => <article className="work-card" key={k.id}>
      <strong>{k.barang_nama}</strong>
      <span className="uc15-kecil">{k.nomor_pengajuan} • {k.pengaju_nama}</span>
      <span className="uc15-kecil">Diajukan {waktu(k.created_at)}</span>
      <button className="work-button" onClick={() => router.push(alamatVerifikasi(k.id))}>Detail Klaim</button>
    </article>)}
    {galatDaftar && <div className="uc15-galat" role="alert">{galatDaftar} <button type="button" onClick={muatDaftar}>Muat ulang</button></div>}
    {daftar && !galatDaftar && !daftar.length && <p className="uc15-info">Tidak ada klaim yang menunggu verifikasi.</p>}
  </>;
}
