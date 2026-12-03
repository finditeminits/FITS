'use client';

import { useState, type FormEvent } from 'react';
import BarangSerupa from './BarangSerupa';
import { KepalaPelaporan } from '../komponen/form-pelaporan';
import { TombolGerak } from '../komponen/gerak';

export default function CariBarangSerupa() {
  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState('Dompet/KTP');
  const [lokasi, setLokasi] = useState('');
  const [asal, setAsal] = useState<'uc05' | 'uc07'>('uc05');
  const [dicari, setDicari] = useState(false);
  function cari(e: FormEvent) { e.preventDefault(); setDicari(true); }
  return <main className="phone report-flow">
    <KepalaPelaporan judul="Barang Serupa" langkah={dicari ? 2 : 1} kembali={dicari ? () => setDicari(false) : undefined} />
    {!dicari ? <form onSubmit={cari}><div className="content"><p className="intro">Pilih jenis laporan yang kamu buat, lalu isi data barang yang ingin diperiksa.</p>
      <label>Jenis laporan<select value={asal} onChange={e => setAsal(e.target.value as 'uc05' | 'uc07')}><option value="uc05">Kehilangan</option><option value="uc07">Temuan</option></select></label>
      <label>Nama barang<input required value={nama} onChange={e => setNama(e.target.value)} /></label>
      <label>Kategori<select value={kategori} onChange={e => setKategori(e.target.value)}>{['Elektronik','Dompet/KTP','Kunci','Lainnya'].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Lokasi<input required value={lokasi} onChange={e => setLokasi(e.target.value)} /></label>
    </div><div className="actions"><TombolGerak type="submit">Cari barang serupa</TombolGerak></div></form> : <div className="content report-stage"><BarangSerupa nama={nama} kategori={kategori} lokasi={[lokasi]} asal={asal} /><TombolGerak className="similar-continue" type="button" onClick={() => setDicari(false)}>Ubah pencarian</TombolGerak></div>}
  </main>;
}
