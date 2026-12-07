import { createClient, type User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { RepositoriSupabase } from './repositori-supabase';

// Klien Supabase asli, tetapi fetch-nya diganti peladen tiruan PostgREST, jadi test tidak menyentuh database.
type Permintaan = { metode: string; jalur: string; kueri: URLSearchParams; badan: unknown };
type Jawaban = { status?: number; isi: unknown };

const ID_LAPORAN = 'c0000000-0000-0000-0000-000000000044';

const BARIS_LAPORAN = {
  id: ID_LAPORAN, nomor_laporan: 'LT-20260921-0044', barang_nama: 'Dompet kulit coklat', barang_kategori: 'Dompet/KTP',
  foto_barang: '/uc12/4e0f2.png', lokasi: 'DSI Lantai 2', tanggal_penemuan: '2026-09-21',
  deskripsi: 'Dompet ditemukan di area DSI Lantai 2.', status_laporan: 'Tersedia',
  id_pos_drop_off: 'b0000000-0000-0000-0000-000000000001', nama_pos_drop_off: 'Pos SKK - Gedung DSI',
  created_at: '2026-11-11T12:00:00+00:00',
};

const KLAIM_SERVER = {
  nomorPengajuanKlaim: 'KL-20260922-0018', idLaporan: ID_LAPORAN,
  waktuPengajuan: '2026-09-22T02:00:00+00:00', status: 'Diajukan',
  jawaban: [{ idPertanyaan: 'd0000000-0000-0000-0000-000000004401', isiJawaban: 'Putih' }], bukti: [],
};

let rute: Record<string, (p: Permintaan) => Jawaban>;
let riwayat: Permintaan[];

function buatRepo(masuk = false) {
  const fetchTiruan = async (masukan: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(masukan instanceof Request ? masukan.url : String(masukan));
    const metode = init?.method ?? 'GET';
    const permintaan = { metode, jalur: url.pathname, kueri: url.searchParams, badan: init?.body && (!url.pathname.startsWith('/storage/') || url.pathname.startsWith('/storage/v1/object/sign/')) ? JSON.parse(String(init.body)) : null };
    riwayat.push(permintaan);
    const penangan = rute[`${metode} ${url.pathname}`] ?? (url.pathname.startsWith('/storage/v1/object/bukti-klaim/') ? rute[`${metode} /storage/bukti-klaim`] : undefined);
    const jawaban = penangan ? penangan(permintaan) : { status: 404, isi: { message: `rute tiruan tidak ada: ${metode} ${url.pathname}` } };
    return new Response(JSON.stringify(jawaban.isi), { status: jawaban.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  };
  const klien = createClient('https://fits.test', 'kunci-uji', { global: { fetch: fetchTiruan }, auth: { persistSession: false } });
  if (masuk) vi.spyOn(klien.auth, 'getUser').mockResolvedValue({ data: { user: { id: 'user-uji' } as User }, error: null });
  return new RepositoriSupabase(klien);
}

beforeEach(() => {
  riwayat = [];
  rute = {
    'GET /rest/v1/v_laporan_publik': p => ({ isi: p.kueri.get('id') === `eq.${ID_LAPORAN}` || !p.kueri.has('id') ? [BARIS_LAPORAN] : [] }),
    'POST /rest/v1/rpc/ambil_klaim_uc14': p => ({ isi: (p.badan as { p_nomor: string }).p_nomor === KLAIM_SERVER.nomorPengajuanKlaim ? KLAIM_SERVER : null }),
  };
});

describe('daftar publik', () => {
  test('memetakan baris v_laporan_publik ke Info Publik', async () => {
    expect(await buatRepo().ambilDaftarPublik()).toEqual([{
      id: ID_LAPORAN, namaBarang: 'Dompet kulit coklat', kategori: 'Dompet/KTP', lokasi: 'DSI Lantai 2',
      tanggalPenemuan: '2026-09-21', statusLaporan: 'Tersedia', fotoBarang: '/uc12/4e0f2.png', deskripsi: 'Dompet ditemukan di area DSI Lantai 2.',
    }]);
  });

  test('Beranda membatasi hasil terbaru berstatus Tersedia sebelum mengambil foto', async () => {
    const hasil = await buatRepo().ambilTemuanTerbaru(3);
    expect(hasil.map(item => item.id)).toEqual([ID_LAPORAN]);
    const { kueri } = riwayat[0];
    expect(kueri.get('status_laporan')).toBe('eq.Tersedia');
    expect(kueri.get('order')).toBe('created_at.desc,id.asc');
    expect(kueri.get('limit')).toBe('3');
    expect(kueri.get('select')).not.toMatch(/barang_merek|barang_tipe/);
  });

  test('kegagalan database diteruskan sebagai galat', async () => {
    rute['GET /rest/v1/v_laporan_publik'] = () => ({ status: 500, isi: { message: 'database mati' } });
    await expect(buatRepo().ambilDaftarPublik()).rejects.toThrow('database mati');
  });

  test('kategori dan lokasi diambil dari tabel master', async () => {
    rute['GET /rest/v1/kategori'] = () => ({ isi: [{ nama: 'Elektronik' }, { nama: 'Kunci' }] });
    rute['GET /rest/v1/lokasi'] = () => ({ isi: [{ nama: 'Perpustakaan' }] });
    const repo = buatRepo();
    expect(await repo.ambilKategori()).toEqual(['Elektronik', 'Kunci']);
    expect(await repo.ambilLokasi()).toEqual(['Perpustakaan']);
  });
});

// UC-12: foto Storage privat ditandatangani lewat satu permintaan sign untuk seluruh daftar.
describe('foto dari Storage', () => {
  const PATH_A = 'user-a/foto-1.jpg';
  const PATH_B = 'user-b/foto-2.jpg';
  const barisFoto = (id: string, foto: string) => ({ ...BARIS_LAPORAN, id, foto_barang: foto });

  test('path Storage menjadi signed URL, URL biasa dipakai apa adanya', async () => {
    rute['GET /rest/v1/v_laporan_publik'] = () => ({ isi: [
      barisFoto('l1', PATH_A), barisFoto('l2', '/uc12/4e0f2.png'), barisFoto('l3', 'https://cdn.test/x.png'), barisFoto('l4', PATH_B),
    ] });
    let badan: { expiresIn: number; paths: string[] } | undefined;
    rute['POST /storage/v1/object/sign/foto-temuan'] = p => {
      badan = p.badan as typeof badan;
      return { isi: badan!.paths.map(path => ({ path, error: null, signedURL: `/object/sign/foto-temuan/${path}?token=t-${path.slice(0, 6)}` })) };
    };
    const daftar = await buatRepo().ambilDaftarPublik();
    expect(badan).toEqual({ expiresIn: 3600, paths: [PATH_A, PATH_B] });
    expect(daftar.map(x => x.fotoBarang)).toEqual([
      `https://fits.test/storage/v1/object/sign/foto-temuan/${PATH_A}?token=t-user-a`,
      '/uc12/4e0f2.png', 'https://cdn.test/x.png',
      `https://fits.test/storage/v1/object/sign/foto-temuan/${PATH_B}?token=t-user-b`,
    ]);
  });

  test('tanpa path Storage tidak ada permintaan sign', async () => {
    await buatRepo().ambilDaftarPublik();
    expect(riwayat.some(p => p.jalur.includes('/object/sign/'))).toBe(false);
  });

  test('path yang gagal ditandatangani jatuh ke foto pengganti', async () => {
    rute['GET /rest/v1/v_laporan_publik'] = () => ({ isi: [barisFoto('l1', PATH_A), barisFoto('l2', PATH_B)] });
    rute['POST /storage/v1/object/sign/foto-temuan'] = () => ({ isi: [
      { path: PATH_A, error: 'Object not found', signedURL: null },
      { path: PATH_B, error: null, signedURL: `/object/sign/foto-temuan/${PATH_B}?token=ok` },
    ] });
    const daftar = await buatRepo().ambilDaftarPublik();
    expect(daftar[0].fotoBarang).toBe('/uc08/no-photo.svg');
    expect(daftar[1].fotoBarang).toContain('token=ok');
  });

  test('galat permintaan sign tidak menggagalkan daftar', async () => {
    rute['GET /rest/v1/v_laporan_publik'] = () => ({ isi: [barisFoto(ID_LAPORAN, PATH_A)] });
    rute['POST /storage/v1/object/sign/foto-temuan'] = () => ({ status: 400, isi: { message: 'policy belum ada' } });
    expect((await buatRepo().ambilDaftarPublik())[0].fotoBarang).toBe('/uc08/no-photo.svg');
  });

  test('detail laporan ikut menandatangani fotonya', async () => {
    rute['GET /rest/v1/v_laporan_publik'] = () => ({ isi: [barisFoto(ID_LAPORAN, PATH_A)] });
    rute['POST /storage/v1/object/sign/foto-temuan'] = () => ({ isi: [{ path: PATH_A, error: null, signedURL: `/object/sign/foto-temuan/${PATH_A}?token=d` }] });
    const hasil = await buatRepo().ambilLaporanPublik(ID_LAPORAN);
    expect(hasil?.info.fotoBarang).toContain('token=d');
  });
});

describe('detail laporan', () => {
  test('id yang bukan uuid langsung null tanpa bertanya ke database', async () => {
    expect(await buatRepo().ambilLaporanPublik('tidak-ada')).toBeNull();
    expect(riwayat).toEqual([]);
  });

  test('laporan yang tidak ada mengembalikan null', async () => {
    expect(await buatRepo().ambilLaporanPublik('c0000000-0000-0000-0000-000000000099')).toBeNull();
  });

  test('tanpa identitas pengguna, laporan tidak pernah milikSendiri', async () => {
    expect(await buatRepo().ambilLaporanPublik(ID_LAPORAN)).toMatchObject({ info: { namaBarang: 'Dompet kulit coklat' }, milikSendiri: false });
    expect(riwayat.map(p => p.jalur)).toEqual(['/rest/v1/v_laporan_publik']);
  });

  test('laporan milik pengguna dikenali lewat tabel yang dilindungi RLS', async () => {
    rute['GET /rest/v1/laporan_temuan'] = () => ({ isi: [{ id: ID_LAPORAN }] });
    expect(await buatRepo(true).ambilLaporanPublik(ID_LAPORAN)).toMatchObject({ milikSendiri: true });
  });

  test('pertanyaan verifikasi datang berurutan tanpa jawaban rahasia', async () => {
    rute['GET /rest/v1/v_pertanyaan_publik'] = () => ({ isi: [
      { id: 'p2', id_laporan: ID_LAPORAN, urutan: 2, teks: 'Apa ciri bagian dalam dompet?' },
      { id: 'p1', id_laporan: ID_LAPORAN, urutan: 1, teks: 'Apa warna jahitan pada dompet?' },
    ] });
    expect(await buatRepo().ambilPertanyaan(ID_LAPORAN)).toEqual([
      { id: 'p1', urutan: 1, teks: 'Apa warna jahitan pada dompet?' },
      { id: 'p2', urutan: 2, teks: 'Apa ciri bagian dalam dompet?' },
    ]);
  });
});

describe('klaim', () => {
  test('tanpa identitas pengguna tidak ada klaim lama yang bisa dikenali', async () => {
    expect(await buatRepo().cariKlaimDiajukan(ID_LAPORAN)).toBeNull();
    expect(riwayat).toEqual([]);
  });

  test('detail klaim dicari dari Nomor Pengajuan Klaim', async () => {
    expect(await buatRepo().ambilDetailKlaim('KL-20260922-0018')).toEqual({
      klaim: { ...KLAIM_SERVER, waktuPengajuan: '2026-09-22T02:00:00.000Z' },
      info: expect.objectContaining({ namaBarang: 'Dompet kulit coklat' }),
      posDropOff: { id: 'b0000000-0000-0000-0000-000000000001', nama: 'Pos SKK - Gedung DSI' },
    });
  });

  test('nomor klaim yang tidak ada mengembalikan null', async () => {
    expect(await buatRepo().ambilDetailKlaim('KL-20260101-9999')).toBeNull();
  });
});

describe('ajukanKlaim', () => {
  test('akun yang belum masuk tidak dapat mengajukan klaim', async () => {
    await expect(buatRepo().ajukanKlaim(ID_LAPORAN, {}, [])).rejects.toThrow('Silakan masuk');
  });
  test('mengirim jawaban ke fungsi ajukan_klaim_uc14', async () => {
    let badan: unknown;
    rute['POST /rest/v1/rpc/ajukan_klaim_uc14'] = p => { badan = p.badan; return { isi: KLAIM_SERVER }; };
    const klaim = await buatRepo(true).ajukanKlaim(ID_LAPORAN, { p1: 'Putih' }, []);
    expect(badan).toEqual({
      p_id_laporan: ID_LAPORAN, p_jawaban: { p1: 'Putih' },
      p_bukti: [],
    });
    expect(klaim.waktuPengajuan).toBe('2026-09-22T02:00:00.000Z');
  });

  test('mengunggah bukti dan mengirim lokasi berkas ke database', async () => {
    rute['POST /storage/bukti-klaim'] = () => ({ isi: { Key: 'bukti-klaim/tersimpan' } });
    let badan: unknown;
    rute['POST /rest/v1/rpc/ajukan_klaim_uc14'] = p => { badan = p.badan; return { isi: KLAIM_SERVER }; };
    const berkas = new Blob(['isi'], { type: 'image/jpeg' });
    await buatRepo(true).ajukanKlaim(ID_LAPORAN, { p1: 'Putih' }, [{ jenis: 'Foto Lama Barang', namaBerkas: 'lama.jpg', tipeBerkas: 'image/jpeg', berkas }]);
    expect(badan).toMatchObject({ p_bukti: [{ namaBerkas: 'lama.jpg', pathStorage: expect.stringMatching(/^user-uji\//) }] });
  });

  test('mengunggah banyak bukti dan mengirim semuanya sebagai array', async () => {
    rute['POST /storage/bukti-klaim'] = () => ({ isi: { Key: 'bukti-klaim/tersimpan' } });
    let badan: { p_bukti: { jenis: string; pathStorage: string }[] } | undefined;
    rute['POST /rest/v1/rpc/ajukan_klaim_uc14'] = p => { badan = p.badan as typeof badan; return { isi: KLAIM_SERVER }; };
    await buatRepo(true).ajukanKlaim(ID_LAPORAN, { p1: 'Putih' }, [
      { jenis: 'Nota Pembelian', namaBerkas: 'nota.pdf', tipeBerkas: 'application/pdf', berkas: new Blob(['a'], { type: 'application/pdf' }) },
      { jenis: 'Foto Kemasan', namaBerkas: 'kemasan.png', tipeBerkas: 'image/png', berkas: new Blob(['b'], { type: 'image/png' }) },
    ]);
    expect(badan?.p_bukti.map(x => x.jenis)).toEqual(['Nota Pembelian', 'Foto Kemasan']);
    expect(new Set(badan?.p_bukti.map(x => x.pathStorage)).size).toBe(2);
  });

  test('unggahan yang gagal menghapus berkas yang sudah terunggah', async () => {
    let urutan = 0;
    rute['POST /storage/bukti-klaim'] = () => (++urutan === 1 ? { isi: { Key: 'bukti-klaim/a' } } : { status: 400, isi: { message: 'unggah gagal' } });
    rute['DELETE /storage/v1/object/bukti-klaim'] = () => ({ isi: [] });
    const blob = (t: string) => new Blob(['x'], { type: t });
    await expect(buatRepo(true).ajukanKlaim(ID_LAPORAN, {}, [
      { jenis: 'Nota Pembelian', namaBerkas: 'a.png', tipeBerkas: 'image/png', berkas: blob('image/png') },
      { jenis: 'Kartu Garansi', namaBerkas: 'b.png', tipeBerkas: 'image/png', berkas: blob('image/png') },
    ])).rejects.toThrow('unggah gagal');
    expect(riwayat.some(p => p.metode === 'DELETE' && p.jalur === '/storage/v1/object/bukti-klaim')).toBe(true);
    expect(riwayat.some(p => p.jalur.endsWith('rpc/ajukan_klaim_uc14'))).toBe(false);
  });

  test('penolakan dari database diteruskan apa adanya', async () => {
    rute['POST /rest/v1/rpc/ajukan_klaim_uc14'] = () => ({ status: 400, isi: { code: 'P0001', message: 'tidak-dapat-diklaim' } });
    await expect(buatRepo(true).ajukanKlaim(ID_LAPORAN, {}, [])).rejects.toThrow('tidak-dapat-diklaim');
  });
});
