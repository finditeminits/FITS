'use client';

import { useRef, useState, type FormEvent } from 'react';
import { isAuthRetryableFetchError, isAuthSessionMissingError } from '@supabase/supabase-js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../supabase';
import { unggahFotoLaporan } from '../komponen/foto-laporan';
import BarangSerupa, { type KeputusanBarangSerupa } from '../barang-serupa/BarangSerupa';
import { NavBawah } from '../komponen/umum';
import { LOKASI_LAIN, PilihanLokasi } from '../komponen/pilihan-lokasi';
import { FotoPelaporan, JENIS_FOTO, KategoriPelaporan, KepalaPelaporan, LangkahPelaporan, PesanGalat } from '../komponen/form-pelaporan';
import { validasiDataHilang, validasiLokasiHilang, type Galat } from '../komponen/validasi-pelaporan';
import { TombolGerak } from '../komponen/gerak';

const icons = '/icons/';
const langkah = ['Data barang', 'Lokasi yang dilewati', 'Periksa barang serupa'];

type RingkasanLaporan = {
  nomor_laporan: string; id_temuan: string | null; barang_nama: string; barang_kategori: string;
  lokasi_dilewati: string[]; tanggal_kehilangan: string | null;
};

export default function Home() {
  const router = useRouter();
  const uploadedPhoto = useRef<{ file: File; path: string } | null>(null);
  const idLaporan = useRef<string | null>(null);
  const sedangMenyimpan = useRef(false);
  const [category, setCategory] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [notice, setNotice] = useState('');
  const [galat, setGalat] = useState<Galat>({});
  const [step, setStep] = useState(1);
  const [location, setLocation] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [locations, setLocations] = useState<string[]>([]);
  const [report, setReport] = useState({ barang: '', deskripsi: '', tanggal: '', merek: '', tipe: '' });
  const [saving, setSaving] = useState(false);
  const [ringkasan, setRingkasan] = useState<RingkasanLaporan | null>(null);
  const lokasiBaru = (location === LOKASI_LAIN ? customLocation : location).trim();

  function pilihFoto(file: File | null) {
    if (file && (!JENIS_FOTO.includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setNotice('Foto harus JPG, PNG, atau WebP dan maksimal 5 MB.');
      return;
    }
    setNotice(''); setPhoto(file);
  }

  function hapusGalat(kunci: string) {
    setGalat(sebelumnya => { if (!(kunci in sebelumnya)) return sebelumnya; const { [kunci]: _, ...sisa } = sebelumnya; return sisa; });
  }

  // UC-05 alt 4: simpan gagal, kembali ke Halaman Lapor Hilang dengan data tetap terisi agar bisa dikirim ulang.
  function gagalSimpan(pesan: string) {
    setStep(1); setNotice(pesan);
  }

  function lanjut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      const data = new FormData(event.currentTarget);
      const barang = String(data.get('barang') || '').trim();
      const deskripsi = String(data.get('deskripsi') || '').trim();
      const galatData = validasiDataHilang({ barang, kategori: category, deskripsi });
      setGalat(galatData);
      if (Object.keys(galatData).length) { setNotice(''); return; }
      setReport({ barang, deskripsi, tanggal: String(data.get('tanggal') || ''), merek: String(data.get('merek') || '').trim(), tipe: String(data.get('tipe') || '').trim() });
      setStep(2); setNotice(''); setGalat({}); return;
    }
    if (step === 2) {
      const galatLokasi = validasiLokasiHilang({ jumlahLokasi: locations.length, lokasiBaru, lokasiLain: location === LOKASI_LAIN });
      setGalat(galatLokasi);
      if (Object.keys(galatLokasi).length) { setNotice(''); return; }
      if (lokasiBaru) tambahLokasi();
      setStep(3); setNotice(''); setGalat({}); return;
    }
  }

  async function simpan(keputusan: KeputusanBarangSerupa) {
    if (sedangMenyimpan.current) return;
    if (!supabase) { gagalSimpan('Konfigurasi Supabase belum tersedia.'); return; }
    sedangMenyimpan.current = true;
    setSaving(true); setNotice('');
    const idTemuan = keputusan.jenis === 'barang-sama' ? keputusan.idLaporan : null;
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (isAuthRetryableFetchError(authError)) {
        gagalSimpan('Laporan belum bisa disimpan. Periksa koneksi internetmu, lalu coba lagi.');
        return;
      }
      if (authError && !isAuthSessionMissingError(authError)) {
        gagalSimpan('Akun belum bisa diverifikasi. Coba simpan laporan lagi.');
        return;
      }
      if (!user) { gagalSimpan('Silakan masuk terlebih dahulu sebelum menyimpan laporan.'); return; }
      let photoPath: string | null = null;
      if (photo) {
        if (uploadedPhoto.current?.file === photo) photoPath = uploadedPhoto.current.path;
        else {
          photoPath = await unggahFotoLaporan(supabase.storage, 'foto-kehilangan', photo);
          if (!photoPath) { gagalSimpan('Foto belum berhasil diunggah. Coba kirim ulang laporan.'); return; }
          uploadedPhoto.current = { file: photo, path: photoPath };
        }
      }
      idLaporan.current ??= crypto.randomUUID();
      const { data, error } = await supabase.rpc('simpan_laporan_kehilangan_uc05', {
        p_id_laporan: idLaporan.current, p_id_temuan: idTemuan,
        p_barang_nama: report.barang, p_barang_kategori: category,
        p_deskripsi: report.deskripsi, p_barang_merek: report.merek, p_barang_tipe: report.tipe,
        p_lokasi: locations, p_tanggal: report.tanggal || null, p_foto_path: photoPath,
      }).single<RingkasanLaporan>();
      if (error || !data) {
        gagalSimpan(idTemuan ? 'Kecocokan belum tersimpan. Periksa data, lalu kirim ulang laporan.' : 'Laporan belum tersimpan. Periksa data, lalu kirim ulang laporan.');
        return;
      }
      if (data.id_temuan) { router.push(`/barang-temuan/${data.id_temuan}?cocok=1&laporan=tersimpan`); return; }
      setRingkasan(data); setStep(4);
    } catch {
      gagalSimpan('Penyimpanan belum bisa dikonfirmasi. Coba kirim ulang laporan.');
    } finally {
      sedangMenyimpan.current = false;
      setSaving(false);
    }
  }

  function tambahLokasi() {
    if (!lokasiBaru) return;
    hapusGalat('lokasi');
    setLocations(sebelumnya => sebelumnya.some(item => item.toLowerCase() === lokasiBaru.toLowerCase())
      ? sebelumnya : [...sebelumnya, lokasiBaru]);
    setLocation('');
    setCustomLocation('');
    setNotice('');
  }

  return <main className="phone report-flow">
    <KepalaPelaporan judul={step === 3 ? 'Barang Serupa' : step === 4 ? 'Laporan Berhasil' : 'Lapor Hilang'}
      langkah={step} sibuk={saving} kembali={step === 1 || step === 4 ? undefined : () => { setStep(step - 1); setNotice(''); setGalat({}); }} />
    <form method="post" onSubmit={lanjut} noValidate>
      <div className="content report-stage" hidden={step !== 1}>
        <LangkahPelaporan aktif={1} langkah={langkah} />
        <label>Nama Barang <i>*</i><input name="barang" placeholder="Contoh: Dompet kulit coklat" aria-invalid={galat.barang ? true : undefined} aria-describedby={galat.barang ? 'galat-barang' : undefined} onInput={() => hapusGalat('barang')} /><PesanGalat id="galat-barang" pesan={galat.barang} /></label>
        <KategoriPelaporan nilai={category} ubah={nilai => { setCategory(nilai); hapusGalat('kategori'); }} galat={galat.kategori} />
        <label>Deskripsi Barang <i>*</i><textarea name="deskripsi" placeholder="Jelaskan ciri barang yang hilang" aria-invalid={galat.deskripsi ? true : undefined} aria-describedby={galat.deskripsi ? 'galat-deskripsi' : undefined} onInput={() => hapusGalat('deskripsi')} /><PesanGalat id="galat-deskripsi" pesan={galat.deskripsi} /></label>
        <label>Merek <span className="report-optional">(opsional)</span><input name="merek" /></label>
        <label>Tipe <span className="report-optional">(opsional)</span><input name="tipe" /><small>Merek dan tipe tidak ditampilkan ke publik.</small></label>
        <label>Tanggal kehilangan<input type="date" name="tanggal" /></label>
        <FotoPelaporan id="lost-photo" foto={photo} ubah={pilihFoto} />
      </div>
      {step === 2 && <div className="content report-stage">
        <LangkahPelaporan aktif={2} langkah={langkah} />
        <p className="intro">Tambahkan semua tempat yang kamu lewati. Kamu bisa menambahkan lebih dari satu lokasi.</p>
        <img className="map" src={icons + 'map.png'} alt="Ilustrasi peta lokasi" />
        <PilihanLokasi nilai={location} ubah={nilai => { setLocation(nilai); setNotice(''); hapusGalat('lokasi'); }} bolehLokasiLain galat={galat.lokasi} />
        {location === LOKASI_LAIN && <label>Nama lokasi <i>*</i><input value={customLocation} aria-invalid={galat.lokasi && !lokasiBaru ? true : undefined} onChange={e => { setCustomLocation(e.target.value); hapusGalat('lokasi'); }} placeholder="Contoh: DSI Lantai 2" /></label>}
        <div className="location-row"><button type="button" disabled={!lokasiBaru} onClick={tambahLokasi}>Tambah Lokasi</button></div>
        {locations.length > 0 && <div className="report-route">
          <strong>Rute kehilangan</strong>
          <ol>{locations.map(item => <li key={item}><span>{item}</span><button type="button" onClick={() => setLocations(daftar => daftar.filter(lokasi => lokasi !== item))} aria-label={'Hapus ' + item}>×</button></li>)}</ol>
        </div>}
      </div>}
      {step === 3 && <div className="content report-stage">
        <LangkahPelaporan aktif={3} langkah={langkah} />
        <BarangSerupa nama={report.barang} kategori={category} lokasi={locations} asal="uc05" sibuk={saving} onLanjut={keputusan => { void simpan(keputusan); }} />
      </div>}
      {step === 4 && ringkasan && <div className="content report-stage report-preview">
        <div className="success-ring"><div className="success-icon"><img src={icons + '24f50.svg'} alt="" /></div></div><h2 className="success-title">Laporan Kehilangan Berhasil Dibuat</h2><p className="intro success-title">Laporan kehilanganmu telah tersimpan. Pantau status laporan secara berkala.</p>
        <div className="summary"><strong>Ringkasan Laporan</strong><span className="status">Aktif</span><dl><dt>Nama Barang</dt><dd>{ringkasan.barang_nama}</dd><dt>Kategori</dt><dd>{ringkasan.barang_kategori}</dd><dt>Lokasi</dt><dd>{ringkasan.lokasi_dilewati.join(', ')}</dd><dt className="summary-date">Tanggal kehilangan</dt><dd>{ringkasan.tanggal_kehilangan ? new Date(ringkasan.tanggal_kehilangan + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-'}</dd><dt>Nomor laporan</dt><dd className="report-number">{ringkasan.nomor_laporan}</dd></dl></div>
      </div>}
      {(step !== 3 || notice) && <div className={step === 4 ? 'actions success-actions' : 'actions'}>
        {notice && <p className="notice" role="status">{notice} {notice.startsWith('Silakan masuk') && <Link href="/masuk">Masuk</Link>}</p>}
        {step < 3 && <TombolGerak type="submit" disabled={saving}>{step === 2 ? 'Periksa barang serupa' : 'Lanjut'}</TombolGerak>}
        {step === 4 && <><Link className="success-action-primary" href="/laporan">Lihat Laporan</Link><Link className="success-action-secondary" href="/">Kembali ke Beranda</Link></>}
      </div>}
    </form>
    <NavBawah aktif="Laporan" />
  </main>;
}
