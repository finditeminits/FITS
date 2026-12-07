'use client';

import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ambilRepositori, type LampiranBukti } from '../../../lib/fits/repositori';
import { type InfoPublik, type PertanyaanPublik } from '../../../lib/fits/tipe';
import { isDapatDiklaim } from '../../../lib/fits/laporan-temuan';
import { tafsirkanPenolakanKlaim } from '../../../lib/fits/klaim';
import { ambilKlienSupabase } from '../../../lib/supabase/klien';
import { KepalaHalaman, NavBawah, Pemberitahuan } from '../../komponen/umum';
import { FormVerifikasi } from '../../komponen/verifikasi';
import { Kerangka } from '../../komponen/kerangka';

// UC-14: Halaman Verifikasi Kepemilikan (Mengisi Jawaban Verifikasi Rahasia)
export default function HalamanJawabanVerifikasi() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [muatan, setMuatan] = useState<{ laporan: InfoPublik; pertanyaan: PertanyaanPublik[] } | null>(null);
  const [galat, setGalat] = useState('');
  const detail = `/barang-temuan/${id}`;

  useEffect(() => {
    let aktif = true;
    setMuatan(null);
    setGalat('');

    async function muat() {
      const { data: { user } } = await ambilKlienSupabase().auth.getUser();
      if (!aktif) return;
      if (!user) {
        router.replace(`/masuk?next=${encodeURIComponent(detail)}`);
        return;
      }

      const repo = ambilRepositori();
      const laporan = await repo.ambilLaporanPublik(id);
      if (!aktif) return;
      if (!laporan || !isDapatDiklaim(laporan.info.statusLaporan)) {
        setGalat('Barang ini belum dapat diklaim.');
        return;
      }
      if (laporan.milikSendiri) {
        setGalat('Kamu tidak dapat mengklaim barang dari laporanmu sendiri.');
        return;
      }
      const klaimLama = await repo.cariKlaimDiajukan(id);
      if (!aktif) return;
      if (klaimLama) {
        router.replace(`/status-klaim/${encodeURIComponent(klaimLama.nomorPengajuanKlaim)}?sudah=1`);
        return;
      }
      const pertanyaan = await repo.ambilPertanyaan(id);
      if (!aktif) return;
      if (pertanyaan.length !== 2) {
        setGalat('Pertanyaan verifikasi untuk barang ini belum tersedia.');
        return;
      }
      setMuatan({ laporan: laporan.info, pertanyaan });
    }

    void muat().catch(() => { if (aktif) setGalat('Form verifikasi belum bisa dimuat. Coba lagi dari detail barang.'); });
    return () => { aktif = false; };
  }, [id, detail, router]);

  async function kirimJawaban(jawaban: Record<string, string>, bukti: LampiranBukti[]) {
    const repo = ambilRepositori();
    try {
      const klaim = await repo.ajukanKlaim(id, jawaban, bukti);
      router.push(`/status-klaim/${encodeURIComponent(klaim.nomorPengajuanKlaim)}?diajukan=1`);
    } catch (e) {
      // UC-13 Alternate Flow: database menolak walau pemeriksaan di Halaman Detail Barang sudah lolos.
      const penolakan = tafsirkanPenolakanKlaim(e instanceof Error ? e.message : '');
      if (penolakan === 'sudah-diajukan') {
        const klaimLama = await repo.cariKlaimDiajukan(id);
        if (klaimLama) { router.replace(`/status-klaim/${encodeURIComponent(klaimLama.nomorPengajuanKlaim)}?sudah=1`); return; }
      }
      if (penolakan === 'milik-sendiri') throw new Error('Kamu tidak dapat mengklaim barang dari laporan temuan yang kamu buat sendiri.');
      if (penolakan === 'tidak-dapat-diklaim') throw new Error('Barang ini sudah tidak dapat diklaim.');
      throw e;
    }
  }

  return (
    <main className="view-phone">
      {/* Header dengan tombol kembali (UC-14 Alternate 1) */}
      <KepalaHalaman
        judul="Verifikasi Kepemilikan"
        kembali={detail}
        labelKembali="Kembali ke Detail Barang"
      />

      {muatan ? (
        <FormVerifikasi
          barang={{ nama: muatan.laporan.namaBarang, kategori: muatan.laporan.kategori, foto: muatan.laporan.fotoBarang }}
          pertanyaan={muatan.pertanyaan}
          onKirim={kirimJawaban}
        />
      ) : galat ? <section className="view-content">
        <Pemberitahuan nada="bahaya">{galat}</Pemberitahuan>
        <Link className="tombol-utama" href={detail}>Kembali ke Detail Barang</Link>
      </section> : <section className="view-content" aria-busy="true"><Kerangka bentuk="verifikasi" /></section>}

      <NavBawah aktif="Temuan" />
    </main>
  );
}
