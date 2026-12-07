'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TombolGerak } from '../komponen/gerak';
import { supabase } from '../supabase';
import { sumberFotoSerupa } from './foto';

type Hasil = { id: string; barang_kategori: string; lokasi: string; tanggal: string | null; foto_potongan?: string | null };

// UC-06: hanya potongan Foto Barang yang dibaca (dibuat saat laporan disimpan), jadi foto utuh tidak bisa dibuka.
function FotoTerpotong({ asal, foto }: { asal: 'uc05' | 'uc07'; foto?: string | null }) {
  const sumber = sumberFotoSerupa(asal, foto);
  const [url, setUrl] = useState<string | null>(sumber?.jenis === 'langsung' ? sumber.url : null);
  const kunci = sumber ? JSON.stringify(sumber) : '';

  useEffect(() => {
    let aktif = true;
    const s = kunci ? JSON.parse(kunci) as NonNullable<typeof sumber> : null;
    if (!s) { setUrl(null); return; }
    if (s.jenis === 'langsung') { setUrl(s.url); return; }
    setUrl(null);
    if (!supabase) return;
    supabase.storage.from(s.bucket).createSignedUrl(s.path, 600)
      .then(({ data, error }) => { if (aktif) setUrl(!error && data?.signedUrl ? data.signedUrl : null); })
      .catch(() => { if (aktif) setUrl(null); });
    return () => { aktif = false; };
  }, [kunci]);

  return url
    ? <div className="similar-photo similar-photo-crop"><img src={url} alt="Foto sebagian barang" onError={() => setUrl(null)} /></div>
    : <div className="similar-photo"><img src="/uc08/no-photo.svg" alt="Foto belum tersedia" /></div>;
}

export default function BarangSerupa({ nama, kategori, lokasi, asal, onLanjut, sibuk = false }: {
  nama: string; kategori: string; lokasi: string[]; asal: 'uc05' | 'uc07';
  onLanjut?: (idCocok?: string) => void;
  sibuk?: boolean;
}) {
  const pathname = usePathname();
  const [hasil, setHasil] = useState<Hasil[]>([]);
  const [status, setStatus] = useState<'mencari' | 'masuk' | 'gagal' | 'selesai'>('mencari');
  const [percobaan, setPercobaan] = useState(0);
  const [dipilih, setDipilih] = useState<string>();
  const lokasiKey = JSON.stringify(lokasi);
  const jenisLaporan = asal === 'uc07' ? 'kehilangan' : 'temuan';

  useEffect(() => {
    let aktif = true;
    setStatus('mencari');
    setHasil([]);
    setDipilih(undefined);
    async function cari() {
      if (!supabase) { setStatus('gagal'); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (!aktif) return;
      if (!user) { setStatus('masuk'); return; }
      const { data, error } = await supabase.rpc('cari_laporan_serupa', {
        p_asal: asal, p_nama: nama, p_kategori: kategori, p_lokasi: JSON.parse(lokasiKey),
      });
      if (!aktif) return;
      if (error) { setStatus('gagal'); return; }
      setHasil(data ?? []);
      setStatus('selesai');
    }
    void cari();
    return () => { aktif = false; };
  }, [nama, kategori, lokasiKey, asal, percobaan]);

  return <div className="similar-results">
    {onLanjut && <div className="similar-criteria">
      <div><h2>Laporan {jenisLaporan} serupa</h2><p className="intro">Berdasarkan barang, kategori, dan lokasi yang kamu isi.</p></div>
      <dl><dt>Nama barang</dt><dd>{nama}</dd><dt>Kategori</dt><dd>{kategori}</dd><dt>Lokasi</dt><dd>{lokasi.join(', ')}</dd></dl>
    </div>}
    {status === 'mencari' && <div className="similar-state" role="status">
      <div className="similar-skeleton" aria-hidden="true"><span /><span /><span /></div>
      <p>Mencari laporan {jenisLaporan} yang serupa…</p>
    </div>}
    {status === 'masuk' && <div className="similar-state" role="status">
      <strong>Masuk untuk melihat hasil pencarian</strong>
      <Link className="similar-link" href={`/masuk?next=${encodeURIComponent(pathname)}`}>Masuk ke FITS</Link>
    </div>}
    {status === 'gagal' && <div className="similar-state similar-error" role="status">
      <strong>Pencarian belum berhasil</strong>
      {onLanjut && supabase && <p>Kamu tetap bisa menyimpan laporanmu.</p>}
      <button className="similar-link" type="button" disabled={sibuk} onClick={() => setPercobaan(n => n + 1)}>Coba lagi</button>
    </div>}
    {status === 'selesai' && (hasil.length
      ? <p className="similar-count" role="status">{hasil.length} laporan {jenisLaporan} cocok dengan data pencarian.</p>
      : <div className="similar-state" role="status">
        <img src="/uc12/paket-cari.svg" alt="" />
        <strong>Belum ada laporan {jenisLaporan} yang serupa.</strong>
        {onLanjut && <p>Kamu bisa lanjut menyimpan laporanmu.</p>}
      </div>)}
    {hasil.map(item => <article className={`similar-card ${dipilih === item.id ? 'similar-selected' : ''}`} key={item.id}>
      <FotoTerpotong asal={asal} foto={item.foto_potongan} />
      <div className="similar-info"><strong>{item.barang_kategori}</strong>
        <p>{asal === 'uc07' ? 'Lokasi kehilangan' : 'Lokasi penemuan'}: {item.lokasi}</p>
        <p>{asal === 'uc07' ? 'Tanggal kehilangan' : 'Tanggal penemuan'}: {item.tanggal
          ? new Date(item.tanggal + 'T00:00:00Z').toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'UTC' })
          : 'Belum diketahui'}</p>
        {onLanjut && <button type="button" className="similar-link mt-2" aria-pressed={dipilih === item.id} disabled={sibuk}
          onClick={() => setDipilih(dipilih === item.id ? undefined : item.id)}>
          {dipilih === item.id ? 'Dipilih · Batalkan pilihan' : 'Ini barang yang sama'}
        </button>}
      </div>
    </article>)}
    {onLanjut && <TombolGerak className="similar-continue" type="button" disabled={!supabase || status === 'mencari' || status === 'masuk' || sibuk} onClick={() => onLanjut(dipilih)}>
      {sibuk ? 'Menyimpan…' : dipilih ? (asal === 'uc05' ? 'Simpan dan buka pengajuan klaim' : 'Simpan dan beri tahu pemilik') : 'Lanjutkan Pelaporan'}
    </TombolGerak>}
  </div>;
}
