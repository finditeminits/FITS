'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../supabase';
import BarangSerupa from '../barang-serupa/BarangSerupa';
import { NavBawah } from '../komponen/umum';
import { LOKASI_LAIN, PilihanLokasi } from '../komponen/pilihan-lokasi';
import { FotoPelaporan, JENIS_FOTO, KategoriPelaporan, KepalaPelaporan, LangkahPelaporan } from '../komponen/form-pelaporan';
import { TombolGerak } from '../komponen/gerak';

const icons = '/icons/';
const langkah = ['Data barang', 'Lokasi yang dilewati', 'Periksa barang serupa'];

export default function Home() {
  const router = useRouter();
  const uploadedPhoto = useRef<{ file: File; path: string } | null>(null);
  const [category, setCategory] = useState('Dompet/KTP');
  const [photo, setPhoto] = useState<File | null>(null);
  const [notice, setNotice] = useState('');
  const [step, setStep] = useState(1);
  const [location, setLocation] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [locations, setLocations] = useState<string[]>([]);
  const [report, setReport] = useState({ barang: '', deskripsi: '', tanggal: '', merek: '' });
  const [saving, setSaving] = useState(false);
  const [nomorLaporan, setNomorLaporan] = useState('');
  const lokasiBaru = (location === LOKASI_LAIN ? customLocation : location).trim();

  function pilihFoto(file: File | null) {
    if (file && (!JENIS_FOTO.includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setNotice('Foto harus JPG, PNG, atau WebP dan maksimal 5 MB.');
      return;
    }
    setNotice(''); setPhoto(file);
  }

  function lanjut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      const data = new FormData(event.currentTarget);
      const barang = String(data.get('barang') || '').trim();
      const deskripsi = String(data.get('deskripsi') || '').trim();
      if (!barang) { setNotice('Isi nama barang terlebih dahulu.'); return; }
      if (!deskripsi) { setNotice('Isi deskripsi barang terlebih dahulu.'); return; }
      setReport({ barang, deskripsi, tanggal: String(data.get('tanggal') || ''), merek: String(data.get('merek') || '').trim() });
      setStep(2); setNotice(''); return;
    }
    if (step === 2) {
      if (location === LOKASI_LAIN && !lokasiBaru) { setNotice('Isi nama gedung atau area yang kamu lewati.'); return; }
      if (!locations.length && !lokasiBaru) { setNotice('Tambahkan minimal satu lokasi yang kamu lewati.'); return; }
      if (lokasiBaru) tambahLokasi();
      setStep(3); setNotice(''); return;
    }
  }

  async function simpan(idTemuan?: string) {
    if (saving) return;
    if (!supabase) { setNotice('Konfigurasi Supabase belum tersedia.'); return; }
    setSaving(true);
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setNotice('Silakan masuk terlebih dahulu sebelum menyimpan laporan.'); setSaving(false); return; }
    let photoPath: string | null = null;
    if (photo) {
      if (uploadedPhoto.current?.file === photo) {
        photoPath = uploadedPhoto.current.path;
      } else {
        const extension = photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('foto-kehilangan').upload(path, photo, { contentType: photo.type });
        if (uploadError) { setNotice('Foto belum berhasil diunggah. Coba simpan lagi.'); setSaving(false); return; }
        uploadedPhoto.current = { file: photo, path };
        photoPath = path;
      }
    }
    setNotice('');
    if (idTemuan) {
      const { data: nomor, error } = await supabase.rpc('simpan_kehilangan_cocok_uc05', {
        p_id_temuan: idTemuan, p_barang_nama: report.barang, p_barang_kategori: category,
        p_deskripsi: report.deskripsi, p_barang_merek: report.merek,
        p_lokasi: locations, p_tanggal: report.tanggal || null, p_foto_path: photoPath,
      });
      setSaving(false);
      if (error || !nomor) {
        setNotice('Kecocokan belum tersimpan. Coba lagi atau batalkan pilihan untuk melapor tanpa kecocokan.');
        return;
      }
      router.push(`/barang-temuan/${idTemuan}?cocok=1`);
      return;
    }
    const { data, error } = await supabase.from('laporan_kehilangan').insert({
      id_pembuat: user.id, barang_nama: report.barang, barang_merek: report.merek,
      barang_kategori: category, deskripsi: report.deskripsi,
      lokasi_dilewati: locations, tanggal_kehilangan: report.tanggal || null, foto_barang: photoPath,
    }).select('nomor_laporan').single();
    setSaving(false);
    if (error) { setNotice('Laporan belum tersimpan. Periksa data dan coba lagi.'); return; }
    setNomorLaporan(data.nomor_laporan); setStep(4); setNotice('');
  }

  function tambahLokasi() {
    if (!lokasiBaru) return;
    setLocations(sebelumnya => sebelumnya.some(item => item.toLowerCase() === lokasiBaru.toLowerCase())
      ? sebelumnya : [...sebelumnya, lokasiBaru]);
    setLocation('');
    setCustomLocation('');
    setNotice('');
  }

  return <main className="phone report-flow">
    <KepalaPelaporan judul={step === 3 ? 'Barang Serupa' : step === 4 ? 'Laporan Berhasil' : 'Lapor Hilang'}
      langkah={step} sibuk={saving} kembali={step === 1 || step === 4 ? undefined : () => { setStep(step - 1); setNotice(''); }} />
    <form method="post" onSubmit={lanjut}>
      <div className="content report-stage" hidden={step !== 1}>
        <LangkahPelaporan aktif={1} langkah={langkah} />
        <label>Nama Barang <i>*</i><input required name="barang" placeholder="Contoh: Dompet kulit coklat" /></label>
        <KategoriPelaporan nilai={category} ubah={setCategory} />
        <label>Deskripsi Barang <i>*</i><textarea name="deskripsi" placeholder="Jelaskan ciri barang yang hilang" /></label>
        <label>Merek dan tipe <span className="report-optional">(opsional)</span><input name="merek" /><small>Informasi ini tidak ditampilkan ke publik.</small></label>
        <label>Tanggal kehilangan<input type="date" name="tanggal" /></label>
        <FotoPelaporan id="lost-photo" foto={photo} ubah={pilihFoto} />
      </div>
      {step === 2 && <div className="content report-stage">
        <LangkahPelaporan aktif={2} langkah={langkah} />
        <p className="intro">Tambahkan semua tempat yang kamu lewati. Kamu bisa menambahkan lebih dari satu lokasi.</p>
        <img className="map" src={icons + 'map.png'} alt="Ilustrasi peta lokasi" />
        <PilihanLokasi nilai={location} ubah={nilai => { setLocation(nilai); setNotice(''); }} bolehLokasiLain />
        {location === LOKASI_LAIN && <label>Nama lokasi <i>*</i><input value={customLocation} onChange={e => setCustomLocation(e.target.value)} placeholder="Contoh: DSI Lantai 2" /></label>}
        <div className="location-row"><button type="button" disabled={!lokasiBaru} onClick={tambahLokasi}>Tambah Lokasi</button></div>
        {locations.length > 0 && <div className="report-route">
          <strong>Rute kehilangan</strong>
          <ol>{locations.map(item => <li key={item}><span>{item}</span><button type="button" onClick={() => setLocations(daftar => daftar.filter(lokasi => lokasi !== item))} aria-label={'Hapus ' + item}>×</button></li>)}</ol>
        </div>}
      </div>}
      {step === 3 && <div className="content report-stage">
        <LangkahPelaporan aktif={3} langkah={langkah} />
        <BarangSerupa nama={report.barang} kategori={category} lokasi={locations} asal="uc05" sibuk={saving} onLanjut={id => { void simpan(id); }} />
      </div>}
      {step === 4 && <div className="content report-stage report-preview">
        <div className="success-ring"><div className="success-icon"><img src={icons + '24f50.svg'} alt="" /></div></div><h2 className="success-title">Laporan Kehilangan Berhasil Dibuat</h2><p className="intro success-title">Laporan kehilanganmu telah tersimpan. Pantau status laporan secara berkala.</p>
        <div className="summary"><strong>Ringkasan Laporan</strong><span className="status">Aktif</span><dl><dt>Nama Barang</dt><dd>{report.barang}</dd><dt>Kategori</dt><dd>{category}</dd><dt>Lokasi</dt><dd>{locations.join(', ')}</dd><dt className="summary-date">Tanggal kehilangan</dt><dd>{report.tanggal ? new Date(report.tanggal + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'}</dd><dt>Nomor laporan</dt><dd className="report-number">{nomorLaporan}</dd></dl></div>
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
