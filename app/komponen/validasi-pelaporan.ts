// Validasi isian wajib pelaporan. Hasil: objek field -> pesan; objek kosong berarti lolos.
export type Galat = Record<string, string>;

const kosong = (nilai: string) => !nilai.trim();

// UC-05 alt: nama barang, kategori, dan deskripsi wajib.
export function validasiDataHilang(data: { barang: string; kategori: string; deskripsi: string }): Galat {
  const galat: Galat = {};
  if (kosong(data.barang)) galat.barang = 'Isi nama barang terlebih dahulu.';
  if (kosong(data.kategori)) galat.kategori = 'Pilih kategori barang.';
  if (kosong(data.deskripsi)) galat.deskripsi = 'Isi deskripsi barang terlebih dahulu.';
  return galat;
}

// UC-05 alt: minimal satu lokasi; pilihan "Lokasi lain" harus diisi namanya.
export function validasiLokasiHilang(data: { jumlahLokasi: number; lokasiBaru: string; lokasiLain: boolean }): Galat {
  if (data.lokasiLain && kosong(data.lokasiBaru)) return { lokasi: 'Isi nama gedung atau area yang kamu lewati.' };
  if (!data.jumlahLokasi && kosong(data.lokasiBaru)) return { lokasi: 'Tambahkan minimal satu lokasi yang kamu lewati.' };
  return {};
}

// UC-07 alt 2: nama, kategori, foto, dan tanggal penemuan wajib.
export function validasiDataTemuan(data: { nama: string; kategori: string; foto: boolean; tanggal: string }): Galat {
  const galat: Galat = {};
  if (kosong(data.nama)) galat.nama = 'Isi nama barang terlebih dahulu.';
  if (kosong(data.kategori)) galat.kategori = 'Pilih kategori barang.';
  if (!data.foto) galat.foto = 'Tambahkan foto barang.';
  if (kosong(data.tanggal)) galat.tanggal = 'Isi tanggal penemuan.';
  return galat;
}

export function validasiLokasiTemuan(lokasi: string, lokasiLain = false): Galat {
  if (!kosong(lokasi)) return {};
  return { lokasi: lokasiLain ? 'Isi nama gedung atau area tempat barang ditemukan.' : 'Pilih lokasi penemuan.' };
}

// UC-07 alt 4: dua pertanyaan dan dua jawaban wajib. Kunci: pertanyaan1, jawaban1, dst.
export function validasiPertanyaanTemuan(pertanyaan: string[], jawaban: string[]): Galat {
  const galat: Galat = {};
  [0, 1].forEach(i => {
    if (kosong(pertanyaan[i] ?? '')) galat[`pertanyaan${i + 1}`] = `Isi pertanyaan ${i + 1}.`;
    if (kosong(jawaban[i] ?? '')) galat[`jawaban${i + 1}`] = `Isi jawaban untuk pertanyaan ${i + 1}.`;
  });
  return galat;
}
