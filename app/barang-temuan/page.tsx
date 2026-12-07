'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cariDaftarPublik, daftarKriteriaAktif, formatTanggal, hapusKriteria, kriteriaKosong, rentangTanggalCepat, tanggalHariIni } from '../../lib/fits/laporan-temuan';
import { ambilRepositori } from '../../lib/fits/repositori';
import { STATUS_LAPORAN, type InfoPublik, type KriteriaFilter, type StatusLaporan } from '../../lib/fits/tipe';
import { IkonNav, LencanaStatus } from '../komponen/umum';
import { Kerangka } from '../komponen/kerangka';

// Pilihan tanggal cepat pada Panel Filter: label dan jumlah hari mundur dari hari ini
const TANGGAL_CEPAT = [['Hari Ini', 0], ['7 Hari', 7], ['30 Hari', 30]] as const;

const nav = [
  ['c9713.svg', 'Beranda', '/'],
  ['5ab5d.svg', 'Laporan', '/laporan'],
  ['985aa.svg', 'Temuan', '/barang-temuan'],
  ['5c528.svg', 'Profil', '/profil'],
] as const;

const formatDate = (date: string) => formatTanggal(date);

// Barang yang sudah tidak dapat diklaim memakai tombol Detail bergaris (sesuai storyboard)
const isTidakTersedia = (status: StatusLaporan) => status === 'Selesai' || status === 'Diklaim';

export default function BarangTemuan() {
  const [items, setItems] = useState<InfoPublik[]>([]);
  const [kategoriMaster, setKategoriMaster] = useState<string[]>([]);
  const [lokasiMaster, setLokasiMaster] = useState<string[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galatMuat, setGalatMuat] = useState('');
  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<KriteriaFilter>(kriteriaKosong);
  const [filters, setFilters] = useState<KriteriaFilter>(kriteriaKosong);
  const [newest, setNewest] = useState(true);

  useEffect(() => {
    let aktif = true;
    async function muat() {
      const repo = ambilRepositori();
      return Promise.allSettled([repo.ambilDaftarPublik(), repo.ambilKategori(), repo.ambilLokasi()] as const);
    }
    void muat()
      .then(([daftar, daftarKategori, daftarLokasi]) => {
        if (!aktif) return;
        if (daftar.status === 'rejected') throw daftar.reason;
        setItems(daftar.value);
        if (daftarKategori.status === 'fulfilled') setKategoriMaster(daftarKategori.value);
        if (daftarLokasi.status === 'fulfilled') setLokasiMaster(daftarLokasi.value);
      })
      .catch(() => { if (aktif) setGalatMuat('Daftar barang temuan belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.'); })
      .finally(() => { if (aktif) setMemuat(false); });
    return () => { aktif = false; };
  }, []);

  const kategori = [...new Set([...kategoriMaster, ...items.map(item => item.kategori)])].sort();
  const lokasi = [...new Set([...lokasiMaster, ...items.map(item => item.lokasi)])].sort();
  const visible = cariDaftarPublik(items, { ...filters, kataKunci: query }, newest ? 'terbaru' : 'terlama');
  const activeChips = daftarKriteriaAktif(filters);
  const rentangTerbalik = !!draft.tanggalDari && !!draft.tanggalSampai && draft.tanggalDari > draft.tanggalSampai;

  function toggleKategori(value: string) {
    setDraft(old => ({
      ...old,
      kategori: old.kategori.includes(value) ? old.kategori.filter(x => x !== value) : [...old.kategori, value],
    }));
  }

  function toggleStatus(value: StatusLaporan) {
    setDraft(old => ({
      ...old,
      status: old.status.includes(value) ? old.status.filter(x => x !== value) : [...old.status, value],
    }));
  }

  function toggleTanggalCepat(hariMundur: number) {
    const { tanggalDari, tanggalSampai } = rentangTanggalCepat(hariMundur, tanggalHariIni());
    const sudahDipilih = draft.tanggalDari === tanggalDari && draft.tanggalSampai === tanggalSampai;
    setDraft({ ...draft, tanggalDari: sudahDipilih ? '' : tanggalDari, tanggalSampai: sudahDipilih ? '' : tanggalSampai });
  }

  return (
    <main className="view-phone temuan-page">
      {/* ========================================================
          1. HEADER
          ======================================================== */}
      <header className="view-header">
        <Link href="/" aria-label="Kembali ke Beranda">
          <img src="/uc12/5ce6a.svg" alt="" />
        </Link>
        <h1>Barang Temuan</h1>
      </header>

      {/* ========================================================
          2. KONTEN HALAMAN: Halaman Barang Temuan (UC-12)
          Detail Barang dan Ajukan Klaim (UC-13) ada di /barang-temuan/[id].
          ======================================================== */}
      <section className="temuan-content">
        <div className="area-filter">
          <div className="search-row">
            <div className="search-box">
              <img src="/uc12/b93aa.svg" alt="" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Cari barang..."
                aria-label="Cari barang"
              />
              {query && (
                <button type="button" className="hapus-cari" onClick={() => setQuery('')} aria-label="Hapus pencarian">
                  ×
                </button>
              )}
            </div>
            <button
              type="button"
              className={'filter-toggle' + (activeChips.length ? ' aktif' : '')}
              aria-label={activeChips.length ? 'Buka filter (ada filter aktif)' : 'Buka filter'}
              onClick={() => {
                setDraft(filters);
                setFilterOpen(true);
              }}
            >
              <img src={activeChips.length ? '/uc12/filter-aktif.svg' : '/uc12/92e2c.svg'} alt="" />
            </button>
          </div>

          {/* Chip Kriteria Aktif (UC-12 Alternate 2) */}
          {activeChips.length > 0 && (
            <div className="chip-aktif" aria-label="Kriteria aktif">
              {activeChips.map(c => (
                <button type="button" key={`${c.jenis}-${c.nilai}`} onClick={() => setFilters(f => hapusKriteria(f, c))} aria-label={`Hapus ${c.label}`}>
                  {c.label} <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="temuan-count">
          <span>{memuat ? '…' :`MENAMPILKAN ${visible.length} HASIL`}</span>
          <button type="button" onClick={() => setNewest(!newest)}>
            {newest ? 'Terbaru' : 'Terlama'}{' '}
            <img src="/uc12/2636d.svg" alt="" className={newest ? '' : 'terbalik'} />
          </button>
        </div>

        {/* Daftar Barang atau Keadaan Kosong (UC-12 Alternate 3) */}
        {memuat ? (
          <div className="temuan-list" aria-busy="true"><Kerangka bentuk="temuan" /></div>
        ) : galatMuat ? (
          <div className="hasil-kosong" role="alert">
            <div className="hasil-kosong-pesan">
              <h2>Data Gagal Dimuat</h2>
              <p>{galatMuat}</p>
            </div>
          </div>
        ) : visible.length === 0 ? (
          <div className="hasil-kosong">
            <div className="hasil-kosong-ikon">
              <img src="/uc12/paket-cari.svg" alt="" />
            </div>
            <div className="hasil-kosong-pesan">
              <h2>Barang Tidak Ditemukan</h2>
              <p>Belum ada barang temuan yang sesuai dengan pencarian atau filter kamu.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilters(kriteriaKosong);
              }}
            >
              Atur Ulang Filter
            </button>
          </div>
        ) : (
          <div className="temuan-list">
            {visible.map(item => (
              <article className="found-card" key={item.id}>
                <img className="found-photo" src={item.fotoBarang} alt={item.namaBarang} />
                <div className="found-body">
                  <div>
                    <h2>{item.namaBarang}</h2>
                    <p className="found-kategori">{item.kategori}</p>
                    <strong>{item.lokasi}</strong>
                    <p>{formatDate(item.tanggalPenemuan)}</p>
                  </div>
                  <div className="found-actions">
                    <LencanaStatus status={item.statusLaporan} />
                    <Link
                      href={`/barang-temuan/${item.id}`}
                      className={'tombol-detail' + (isTidakTersedia(item.statusLaporan) ? ' garis' : '')}
                      aria-label={`Detail ${item.namaBarang}`}
                    >
                      Detail
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ========================================================
          3. NAVIGASI BAWAH
          ======================================================== */}
      <nav className="view-nav" aria-label="Navigasi">
        {nav.map(([icon, label, href]) => (
          <Link
            key={label}
            href={href}
            className={label === 'Temuan' ? 'active' : ''}
            aria-current={label === 'Temuan' ? 'page' : undefined}
          >
            <IkonNav src={'/uc12/' + icon} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      {/* ========================================================
          4. PANEL FILTER (MODAL BOTTOM SHEET UC-12)
          ======================================================== */}
      {filterOpen && (
        <div
          className="filter-overlay"
          onClick={e => {
            if (e.target === e.currentTarget) setFilterOpen(false);
          }}
        >
          <section className="filter-sheet" role="dialog" aria-modal="true" aria-labelledby="filter-title">
            <div className="filter-handle"><span /></div>
            <div className="filter-heading">
              <h2 id="filter-title">Filter</h2>
              <button type="button" onClick={() => setFilterOpen(false)} aria-label="Tutup filter">
                ×
              </button>
            </div>

            <div className="filter-fields">
              <div>
                <h3>Kategori</h3>
                <div className="pills">
                  {kategori.map(x => (
                    <button
                      type="button"
                      key={x}
                      className={draft.kategori.includes(x) ? 'chosen' : ''}
                      aria-pressed={draft.kategori.includes(x)}
                      onClick={() => toggleKategori(x)}
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3>Lokasi</h3>
                <select
                  value={draft.lokasi[0] ?? ''}
                  onChange={e => setDraft({ ...draft, lokasi: e.target.value ? [e.target.value] : [] })}
                  aria-label="Pilih lokasi"
                >
                  <option value="">Semua gedung / area</option>
                  {lokasi.map(x => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <h3>Tanggal</h3>
                <div className="date-row">
                  {([['tanggalDari', 'Dari'], ['tanggalSampai', 'Sampai']] as const).map(([field, label]) => (
                    <label className="input-tanggal" key={field}>
                      <span className={draft[field] ? 'terisi' : ''}>{draft[field] ? formatDate(draft[field]) : label}</span>
                      <img src="/uc12/kalender.svg" alt="" />
                      <input
                        type="date"
                        aria-label={`Tanggal ${label.toLowerCase()}`}
                        aria-invalid={rentangTerbalik}
                        aria-describedby={rentangTerbalik ? 'galat-rentang-tanggal' : undefined}
                        value={draft[field]}
                        onChange={e => setDraft({ ...draft, [field]: e.target.value })}
                        onClick={e => {
                          try {
                            e.currentTarget.showPicker();
                          } catch {
                            // Peramban tanpa showPicker tetap membuka pemilih lewat klik biasa
                          }
                        }}
                      />
                    </label>
                  ))}
                </div>
                {rentangTerbalik && <p id="galat-rentang-tanggal" className="text-xs text-red-700" role="alert">Tanggal Sampai harus sama atau setelah tanggal Dari.</p>}
                <div className="pills">
                  {TANGGAL_CEPAT.map(([label, hariMundur]) => {
                    const { tanggalDari, tanggalSampai } = rentangTanggalCepat(hariMundur, tanggalHariIni());
                    const dipilih = draft.tanggalDari === tanggalDari && draft.tanggalSampai === tanggalSampai;
                    return (
                      <button
                        type="button"
                        key={label}
                        className={dipilih ? 'chosen' : ''}
                        aria-pressed={dipilih}
                        onClick={() => toggleTanggalCepat(hariMundur)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3>Status</h3>
                <div className="pills">
                  {STATUS_LAPORAN.map(x => (
                    <button
                      type="button"
                      key={x}
                      className={draft.status.includes(x) ? 'chosen' : ''}
                      aria-pressed={draft.status.includes(x)}
                      onClick={() => toggleStatus(x)}
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="filter-actions">
              <button
                type="button"
                onClick={() => {
                  setDraft(kriteriaKosong);
                  setFilters(kriteriaKosong);
                  setFilterOpen(false);
                }}
              >
                Reset
              </button>
              <button
                type="button"
                disabled={rentangTerbalik}
                onClick={() => {
                  setFilters(draft);
                  setFilterOpen(false);
                }}
              >
                Terapkan Filter
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
