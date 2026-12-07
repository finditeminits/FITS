'use client';

// Beranda: Barang Temuan Terbaru dari Supabase (v_laporan_publik), bukan data contoh.
import { useEffect, useState } from 'react';
import { formatTanggal } from '../../lib/fits/laporan-temuan';
import { ambilRepositori } from '../../lib/fits/repositori';
import type { InfoPublik } from '../../lib/fits/tipe';
import { Bertahap, KartuTautan } from './gerak';
import { LencanaStatus } from './umum';

const JUMLAH_TERBARU = 3;

export function TemuanTerbaru() {
  // undefined = masih memuat, null = gagal dimuat
  const [daftar, setDaftar] = useState<InfoPublik[] | null | undefined>(undefined);

  useEffect(() => {
    let aktif = true;
    async function muat() {
      try {
        const temuan = await ambilRepositori().ambilTemuanTerbaru(JUMLAH_TERBARU);
        if (aktif) setDaftar(temuan);
      } catch {
        // Termasuk saat .env.local belum berisi konfigurasi Supabase.
        if (aktif) setDaftar(null);
      }
    }
    void muat();
    return () => { aktif = false; };
  }, []);

  if (daftar === undefined) return <p className="m-0 text-xs text-gray-500" role="status">Memuat barang temuan...</p>;
  if (daftar === null) return <p className="m-0 text-xs text-gray-500" role="status">Barang temuan belum bisa dimuat.</p>;
  if (!daftar.length) return <p className="m-0 text-xs text-gray-500">Belum ada barang temuan.</p>;

  return <Bertahap className="home-recent-list">
    {daftar.map((item) => <KartuTautan className="home-find-card" href={`/barang-temuan/${item.id}`} key={item.id} angkat={2}>
      <img src={item.fotoBarang} alt={item.namaBarang} />
      <span className="find-copy"><strong>{item.namaBarang}</strong><span>{item.lokasi}</span><small>{formatTanggal(item.tanggalPenemuan)}</small></span>
      <span className="find-status"><LencanaStatus status={item.statusLaporan} /></span>
    </KartuTautan>)}
  </Bertahap>;
}
