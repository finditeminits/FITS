'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import BarangSerupa from '../barang-serupa/BarangSerupa';
import { NavBawah } from '../komponen/umum';
import { PilihanLokasi } from '../komponen/pilihan-lokasi';
import { FotoPelaporan, JENIS_FOTO, KategoriPelaporan, KepalaPelaporan, LangkahPelaporan } from '../komponen/form-pelaporan';
import { TombolGerak } from '../komponen/gerak';
import { supabase } from '../supabase';

const langkah = ['Data barang', 'Lokasi penemuan', 'Pertanyaan verifikasi'];

export default function LaporTemuan() {
  const [step, setStep] = useState(1);
  const [category, setCategory] = useState('Dompet/KTP');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [brand, setBrand] = useState('');
  const [date, setDate] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [location, setLocation] = useState('');
  const [questions, setQuestions] = useState(['', '']);
  const [answers, setAnswers] = useState(['', '']);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [laporanBerjalan, setLaporanBerjalan] = useState<string | null>(null);
  const [saved, setSaved] = useState<{nomor_laporan: string; pos_nama: string; batas_penyerahan: string} | null>(null);

  useEffect(() => {
    const klien = supabase;
    if (!klien) return;
    let aktif = true;
    async function periksaLaporanBerjalan() {
      if (!klien) return;
      const { data: { user } } = await klien.auth.getUser();
      if (!user || !aktif) return;
      const { data } = await klien.from('laporan_temuan').select('id').eq('id_pembuat', user.id)
        .eq('status_laporan', 'Menunggu Penyerahan').limit(1).maybeSingle();
      if (aktif && data?.id) setLaporanBerjalan(data.id);
    }
    void periksaLaporanBerjalan();
    return () => { aktif = false; };
  }, []);

  function pilihFoto(file: File | null) {
    if (file && (!JENIS_FOTO.includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setNotice('Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.');
      return;
    }
    setPhoto(file);
    setNotice('');
  }

  async function simpan(idKehilangan?: string) {
    if (saving || laporanBerjalan || !supabase || !photo) return;
    setSaving(true); setNotice('');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) { setSaving(false); setNotice('Masuk dahulu untuk menyimpan laporan.'); return; }
    const ext = photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const upload = await supabase.storage.from('foto-temuan').upload(path, photo, { contentType: photo.type });
    if (upload.error) { setSaving(false); setNotice('Foto belum berhasil diunggah. Coba simpan lagi.'); return; }
    const argumen = {
      p_barang_nama: name, p_barang_kategori: category, p_deskripsi: description,
      p_barang_merek: brand, p_lokasi: location, p_tanggal_penemuan: date || null,
      p_foto_path: path, p_pertanyaan: questions, p_jawaban: answers,
    };
    const { data, error } = await (idKehilangan
      ? supabase.rpc('simpan_temuan_cocok_uc07', { ...argumen, p_id_kehilangan: idKehilangan })
      : supabase.rpc('buat_laporan_temuan_uc07', argumen)).single();
    if (error || !data) {
      const { error: cleanupError } = await supabase.storage.from('foto-temuan').remove([path]);
      setSaving(false);
      if (cleanupError) console.warn('Pembersihan foto temuan gagal.', cleanupError.name);
      if (error?.code === '23505' && error.message.includes('laporan_temuan_satu_menunggu_per_pengguna')) {
        setNotice('Kamu masih punya laporan temuan yang menunggu penyerahan.');
      } else if (idKehilangan) {
        setNotice('Kecocokan belum tersimpan. Coba lagi atau batalkan pilihan untuk melapor tanpa kecocokan.');
      } else {
        setNotice('Laporan temuan belum tersimpan. Coba simpan lagi.');
      }
      return;
    }
    setSaved(data as {nomor_laporan: string; pos_nama: string; batas_penyerahan: string});
    setSaving(false); setStep(5);
  }

  function lanjut(event: FormEvent) {
    event.preventDefault();
    if (laporanBerjalan || step >= 4) return;
    if (step === 1 && (!name.trim() || !category || !photo || !date)) { setNotice('Lengkapi nama barang, kategori, foto, dan tanggal penemuan.'); return; }
    if (step === 2 && !location.trim()) { setNotice('Pilih lokasi penemuan.'); return; }
    if (step === 3 && [...questions, ...answers].some(value => !value.trim())) { setNotice('Lengkapi dua pertanyaan dan jawabannya.'); return; }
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
        <Link className="similar-link" href={`/laporan/${laporanBerjalan}?jenis=Temuan`}>Lihat laporan yang berjalan</Link>
      </div>
    </section>
    <NavBawah aktif="Laporan" />
  </main>;

  return <main className="phone report-flow">
    <KepalaPelaporan judul={step === 4 ? 'Barang Serupa' : step === 5 ? 'Laporan Berhasil' : 'Lapor Temuan'}
      langkah={step} sibuk={saving} kembali={step === 1 || step === 5 ? undefined : () => { setStep(step - 1); setNotice(''); }} />
    <form method="post" onSubmit={lanjut}>
      {step < 4 && <div className="content report-stage" key={step}>
        <LangkahPelaporan aktif={step} langkah={langkah} />
        {step === 1 && <>
          <label>Nama barang <i>*</i><input value={name} onChange={e => setName(e.target.value)} placeholder="Contoh: Dompet kulit coklat" /></label>
          <KategoriPelaporan nilai={category} ubah={setCategory} />
          <label>Deskripsi barang<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Jelaskan ciri barang yang kamu temukan" /></label>
          <label>Merek dan tipe <span className="report-optional">(opsional)</span><input value={brand} onChange={e => setBrand(e.target.value)} /><small>Informasi ini tidak ditampilkan ke publik.</small></label>
          <FotoPelaporan id="found-photo" foto={photo} ubah={pilihFoto} wajib />
          <label>Tanggal penemuan <i>*</i><input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        </>}
        {step === 2 && <><p className="intro">Pilih gedung atau area tempat kamu menemukan barang.</p><img className="map" src="/uc07/ef45d.png" alt="Ilustrasi peta lokasi" /><PilihanLokasi nilai={location} ubah={nilai => { setLocation(nilai); setNotice(''); }} /></>}
        {step === 3 && <>
          <p className="intro">Buat dua pertanyaan tentang ciri barang yang hanya diketahui pemiliknya. Jawaban tidak ditampilkan ke publik.</p>
          {[0,1].map(i => <fieldset key={i} className="summary report-question">
            <legend>Pertanyaan {i + 1}</legend>
            <label>Pertanyaan <i>*</i><input value={questions[i]} onChange={e => ubah(questions, setQuestions, i, e.target.value)}
              placeholder={i === 0 ? 'Contoh: Apa warna bagian dalam dompet?' : undefined} /></label>
            <label>Jawaban <i>*</i><input value={answers[i]} onChange={e => ubah(answers, setAnswers, i, e.target.value)} /></label>
          </fieldset>)}
        </>}
      </div>}
      {step === 4 && <div className="content report-stage">
        <BarangSerupa nama={name} kategori={category} lokasi={[location]} asal="uc07" sibuk={saving} onLanjut={id => { void simpan(id); }} />
      </div>}
      {step === 5 && saved && <>
        <div className="content report-stage report-preview">
          <div className="success-ring"><div className="success-icon"><img src="/icons/24f50.svg" alt="" /></div></div>
          <h2 className="success-title">Laporan Temuan Berhasil Dibuat</h2>
          <p className="intro success-title">Serahkan barang ke pos yang ditentukan sebelum batas penyerahan.</p>
          <div className="summary">
            <strong>Ringkasan Laporan</strong><span className="status report-pending">Menunggu Penyerahan</span>
            <dl><dt>Nama barang</dt><dd>{name}</dd><dt>Nomor laporan</dt><dd className="report-number">{saved.nomor_laporan}</dd></dl>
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
