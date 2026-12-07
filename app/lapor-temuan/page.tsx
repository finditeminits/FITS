'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import BarangSerupa, { type KeputusanBarangSerupa } from '../barang-serupa/BarangSerupa';
import { NavBawah } from '../komponen/umum';
import { LOKASI_LAIN, PilihanLokasi } from '../komponen/pilihan-lokasi';
import { FotoPelaporan, JENIS_FOTO, KategoriPelaporan, KepalaPelaporan, LangkahPelaporan, PesanGalat } from '../komponen/form-pelaporan';
import { validasiDataTemuan, validasiLokasiTemuan, validasiPertanyaanTemuan, type Galat } from '../komponen/validasi-pelaporan';
import { TombolGerak } from '../komponen/gerak';
import { supabase } from '../supabase';
import { unggahFotoLaporan } from '../komponen/foto-laporan';

const langkah = ['Data barang', 'Lokasi penemuan', 'Pertanyaan verifikasi'];

type LaporanBerjalan = { id: string; barang_nama: string; nomor_laporan: string; batas_penyerahan: string | null };
type RingkasanTemuan = { barang_nama: string; nomor_laporan: string; pos_nama: string; batas_penyerahan: string };

async function ambilLaporanBerjalan(klien: NonNullable<typeof supabase>, idPengguna: string): Promise<LaporanBerjalan | null> {
  const { data } = await klien.from('laporan_temuan').select('id, barang_nama, nomor_laporan, batas_penyerahan')
    .eq('id_pembuat', idPengguna).eq('status_laporan', 'Menunggu Penyerahan').limit(1).maybeSingle();
  return data;
}

export default function LaporTemuan() {
  const [step, setStep] = useState(1);
  const idLaporan = useRef<string | null>(null);
  const sedangMenyimpan = useRef(false);
  const fotoTerunggah = useRef<{ file: File; path: string } | null>(null);
  const [category, setCategory] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [brand, setBrand] = useState('');
  const [tipe, setTipe] = useState('');
  const [date, setDate] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [location, setLocation] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [questions, setQuestions] = useState(['', '']);
  const [answers, setAnswers] = useState(['', '']);
  const [notice, setNotice] = useState('');
  const [galat, setGalat] = useState<Galat>({});
  const [saving, setSaving] = useState(false);
  const [laporanBerjalan, setLaporanBerjalan] = useState<LaporanBerjalan | null>(null);
  const [saved, setSaved] = useState<RingkasanTemuan | null>(null);
  const pilihLokasiLain = location === LOKASI_LAIN;
  const lokasiPenemuan = (pilihLokasiLain ? customLocation : location).trim();

  useEffect(() => {
    const klien = supabase;
    if (!klien) return;
    let aktif = true;
    async function periksaLaporanBerjalan() {
      if (!klien) return;
      const { data: { user } } = await klien.auth.getUser();
      if (!user || !aktif) return;
      const data = await ambilLaporanBerjalan(klien, user.id);
      if (aktif && data) setLaporanBerjalan(data);
    }
    void periksaLaporanBerjalan().catch(() => undefined);
    return () => { aktif = false; };
  }, []);

  function pilihFoto(file: File | null) {
    if (file && (!JENIS_FOTO.includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setNotice('Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.');
      return;
    }
    setPhoto(file);
    setNotice(''); if (file) hapusGalat('foto');
  }

  function hapusGalat(...kunci: string[]) {
    setGalat(sebelumnya => kunci.some(k => k in sebelumnya)
      ? Object.fromEntries(Object.entries(sebelumnya).filter(([k]) => !kunci.includes(k))) : sebelumnya);
  }

  // UC-07: simpan gagal, kembali ke Halaman Lapor Temuan. Semua isian dan foto (File) tetap di state untuk kirim ulang.
  function gagalSimpan(pesan: string) {
    setStep(1); setNotice(pesan);
  }

  async function simpan(keputusan: KeputusanBarangSerupa) {
    if (sedangMenyimpan.current || laporanBerjalan || !supabase || !photo) return;
    sedangMenyimpan.current = true;
    setSaving(true); setNotice('');
    const idKehilangan = keputusan.jenis === 'barang-sama' ? keputusan.idLaporan : null;
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) { gagalSimpan('Masuk dahulu untuk menyimpan laporan.'); return; }
      let path = fotoTerunggah.current?.file === photo ? fotoTerunggah.current.path : null;
      if (!path) {
        path = await unggahFotoLaporan(supabase.storage, 'foto-temuan', photo);
        if (!path) { gagalSimpan('Foto belum berhasil diunggah. Coba kirim ulang laporan.'); return; }
        fotoTerunggah.current = { file: photo, path };
      }
      idLaporan.current ??= crypto.randomUUID();
      const { data, error } = await supabase.rpc('buat_laporan_temuan_uc07', {
        p_id_laporan: idLaporan.current, p_id_kehilangan: idKehilangan,
        p_barang_nama: name, p_barang_kategori: category, p_deskripsi: description,
        p_barang_merek: brand, p_barang_tipe: tipe, p_lokasi: lokasiPenemuan, p_tanggal_penemuan: date || null,
        p_foto_path: path, p_pertanyaan: questions, p_jawaban: answers,
      }).single<RingkasanTemuan>();
      if (error || !data) {
        // Jangan hapus foto saat respons tidak pasti. Simpan ulang memakai ID dan foto yang sama.
        if (error?.code === '23505' && error.message.includes('laporan_temuan_satu_menunggu_per_pengguna')) {
          const aktif = await ambilLaporanBerjalan(supabase, user.id);
          if (aktif) { setLaporanBerjalan(aktif); return; }
          gagalSimpan('Kamu masih punya laporan temuan yang menunggu penyerahan.');
        } else {
          gagalSimpan(idKehilangan ? 'Kecocokan belum tersimpan. Periksa data, lalu kirim ulang laporan.' : 'Laporan temuan belum tersimpan. Periksa data, lalu kirim ulang laporan.');
        }
        return;
      }
      setSaved(data); setStep(5);
    } catch {
      gagalSimpan('Penyimpanan belum bisa dikonfirmasi. Coba kirim ulang laporan.');
    } finally {
      sedangMenyimpan.current = false;
      setSaving(false);
    }
  }

  function lanjut(event: FormEvent) {
    event.preventDefault();
    if (laporanBerjalan || step >= 4) return;
    // UC-07 alt 2 dan 4: tandai tiap isian wajib yang kosong, pengguna tetap di langkah ini.
    const galatLangkah = step === 1 ? validasiDataTemuan({ nama: name, kategori: category, foto: !!photo, tanggal: date })
      : step === 2 ? validasiLokasiTemuan(lokasiPenemuan, pilihLokasiLain)
      : validasiPertanyaanTemuan(questions, answers);
    setGalat(galatLangkah);
    if (Object.keys(galatLangkah).length) { setNotice(''); return; }
    setNotice(''); setStep(step + 1);
  }
  function ubah(values: string[], set: (next: string[]) => void, index: number, value: string) {
    const next = [...values]; next[index] = value; set(next);
  }
  if (laporanBerjalan) return <main className="phone report-flow">
    <KepalaPelaporan judul="Lapor Temuan" langkah={1} />
    <section className="content report-stage">
      <div className="similar-state">
        <strong>Masih ada barang yang menunggu penyerahan</strong>
        <p>Serahkan barang dari laporan yang sedang berjalan sebelum membuat laporan temuan baru.</p>
        <p><b>{laporanBerjalan.barang_nama}</b><br />{laporanBerjalan.nomor_laporan}</p>
        {laporanBerjalan.batas_penyerahan && <p>Batas penyerahan {new Date(laporanBerjalan.batas_penyerahan).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB</p>}
        <Link className="similar-link" href={`/laporan/${laporanBerjalan.id}?jenis=Temuan`}>Lihat laporan yang berjalan</Link>
      </div>
    </section>
    <NavBawah aktif="Laporan" />
  </main>;

  return <main className="phone report-flow">
    <KepalaPelaporan judul={step === 4 ? 'Barang Serupa' : step === 5 ? 'Laporan Berhasil' : 'Lapor Temuan'}
      langkah={step} sibuk={saving} kembali={step === 1 || step === 5 ? undefined : () => { setStep(step - 1); setNotice(''); setGalat({}); }} />
    <form method="post" onSubmit={lanjut} noValidate>
      {step < 4 && <div className="content report-stage" key={step}>
        <LangkahPelaporan aktif={step} langkah={langkah} />
        {step === 1 && <>
          <label>Nama barang <i>*</i><input value={name} onChange={e => { setName(e.target.value); hapusGalat('nama'); }} placeholder="Contoh: Dompet kulit coklat" aria-invalid={galat.nama ? true : undefined} aria-describedby={galat.nama ? 'galat-nama' : undefined} /><PesanGalat id="galat-nama" pesan={galat.nama} /></label>
          <KategoriPelaporan nilai={category} ubah={nilai => { setCategory(nilai); hapusGalat('kategori'); }} galat={galat.kategori} />
          <label>Deskripsi barang<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Contoh: Warna coklat, ditemukan dekat pintu masuk" /><small>Nama dan deskripsi tampil ke publik. Isi merek dan tipe di kolom khusus.</small></label>
          <label>Merek <span className="report-optional">(opsional)</span><input value={brand} onChange={e => setBrand(e.target.value)} /></label>
          <label>Tipe <span className="report-optional">(opsional)</span><input value={tipe} onChange={e => setTipe(e.target.value)} /><small>Merek dan tipe tidak ditampilkan ke publik.</small></label>
          <FotoPelaporan id="found-photo" foto={photo} ubah={pilihFoto} wajib galat={galat.foto} />
          <label>Tanggal penemuan <i>*</i><input type="date" value={date} onChange={e => { setDate(e.target.value); hapusGalat('tanggal'); }} aria-invalid={galat.tanggal ? true : undefined} aria-describedby={galat.tanggal ? 'galat-tanggal' : undefined} /><PesanGalat id="galat-tanggal" pesan={galat.tanggal} /></label>
        </>}
        {step === 2 && <>
          <p className="intro">Pilih gedung atau area tempat kamu menemukan barang.</p>
          <img className="map" src="/uc07/ef45d.png" alt="Ilustrasi peta lokasi" />
          <PilihanLokasi nilai={location} ubah={nilai => { setLocation(nilai); setNotice(''); hapusGalat('lokasi'); }}
            bolehLokasiLain galat={pilihLokasiLain ? undefined : galat.lokasi} />
          {pilihLokasiLain && <label>Nama lokasi <i>*</i>
            <input value={customLocation} onChange={e => { setCustomLocation(e.target.value); hapusGalat('lokasi'); }}
              placeholder="Contoh: Lobi Gedung Rektorat" aria-invalid={!!galat.lokasi}
              aria-describedby={galat.lokasi ? 'galat-nama-lokasi' : undefined} />
            <PesanGalat id="galat-nama-lokasi" pesan={galat.lokasi} />
          </label>}
        </>}
        {step === 3 && <>
          <p className="intro">Buat dua pertanyaan tentang ciri barang yang hanya diketahui pemiliknya. Jawaban tidak ditampilkan ke publik.</p>
          {[0,1].map(i => <fieldset key={i} className="summary report-question">
            <legend>Pertanyaan {i + 1}</legend>
            <label>Pertanyaan <i>*</i><input value={questions[i]} onChange={e => { ubah(questions, setQuestions, i, e.target.value); hapusGalat(`pertanyaan${i + 1}`); }}
              placeholder={i === 0 ? 'Contoh: Apa warna bagian dalam dompet?' : undefined}
              aria-invalid={galat[`pertanyaan${i + 1}`] ? true : undefined} aria-describedby={galat[`pertanyaan${i + 1}`] ? `galat-pertanyaan${i + 1}` : undefined} />
              <PesanGalat id={`galat-pertanyaan${i + 1}`} pesan={galat[`pertanyaan${i + 1}`]} /></label>
            <label>Jawaban <i>*</i><input value={answers[i]} onChange={e => { ubah(answers, setAnswers, i, e.target.value); hapusGalat(`jawaban${i + 1}`); }}
              aria-invalid={galat[`jawaban${i + 1}`] ? true : undefined} aria-describedby={galat[`jawaban${i + 1}`] ? `galat-jawaban${i + 1}` : undefined} />
              <PesanGalat id={`galat-jawaban${i + 1}`} pesan={galat[`jawaban${i + 1}`]} /></label>
          </fieldset>)}
        </>}
      </div>}
      {step === 4 && <div className="content report-stage">
        <BarangSerupa nama={name} kategori={category} lokasi={[lokasiPenemuan]} asal="uc07" sibuk={saving} onLanjut={keputusan => { void simpan(keputusan); }} />
      </div>}
      {step === 5 && saved && <>
        <div className="content report-stage report-preview">
          <div className="success-ring"><div className="success-icon"><img src="/icons/24f50.svg" alt="" /></div></div>
          <h2 className="success-title">Laporan Temuan Berhasil Dibuat</h2>
          <p className="intro success-title">Serahkan barang ke pos yang ditentukan sebelum batas penyerahan.</p>
          <div className="summary">
            <strong>Ringkasan Laporan</strong><span className="status report-pending">Menunggu Penyerahan</span>
            <dl><dt>Nama barang</dt><dd>{saved.barang_nama}</dd><dt>Nomor laporan</dt><dd className="report-number">{saved.nomor_laporan}</dd></dl>
            <dl className="report-handover"><dt>Pos penyerahan</dt><dd>{saved.pos_nama}</dd><dt>Batas penyerahan</dt><dd>{new Date(saved.batas_penyerahan).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB</dd></dl>
          </div>
        </div>
        <div className="actions success-actions"><Link className="success-action-primary" href="/laporan">Lihat Laporan</Link><Link className="success-action-secondary" href="/">Kembali ke Beranda</Link></div>
      </>}
      {(notice || step < 4) && <div className="actions">{notice && <p className="notice" role="status">{notice}</p>}{step < 4 && <TombolGerak type="submit">{step === 3 ? 'Periksa barang serupa' : 'Lanjut'}</TombolGerak>}</div>}
    </form>
    <NavBawah aktif="Laporan" />
  </main>;
}
