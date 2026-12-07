// UC-05 dan UC-07: Foto Barang disimpan dengan nama acak tanpa id akun, bersama potongannya.
// Halaman Barang Serupa (UC-06) hanya boleh membaca potongan itu. Bentuk path harus sama dengan
// public.path_potongan_foto di database/sql/penyesuaian_spesifikasi_uc.sql bagian J.

export function pathFotoBaru(tipe: string) {
  const id = crypto.randomUUID();
  const ext = tipe === 'image/png' ? 'png' : tipe === 'image/webp' ? 'webp' : 'jpg';
  const utama = `${id}.${ext}`;
  return { utama, potongan: pathPotongan(utama) };
}

export function pathPotongan(utama: string) {
  return utama.split('.')[0] + '-potongan.jpg';
}

// Bagian tengah foto, sama dengan potongan tampilan lama (object-cover lalu scale 1.8).
export function kotakPotongan(lebar: number, tinggi: number) {
  const sisi = Math.round(Math.min(lebar, tinggi) / 1.8);
  return { x: Math.round((lebar - sisi) / 2), y: Math.round((tinggi - sisi) / 2), sisi };
}

const SISI_POTONGAN = 320;

export async function buatPotongan(foto: Blob): Promise<Blob> {
  const gambar = await createImageBitmap(foto);
  const { x, y, sisi } = kotakPotongan(gambar.width, gambar.height);
  const kanvas = document.createElement('canvas');
  kanvas.width = kanvas.height = Math.min(SISI_POTONGAN, sisi);
  const konteks = kanvas.getContext('2d');
  if (!konteks) throw new Error('Kanvas tidak tersedia');
  konteks.drawImage(gambar, x, y, sisi, sisi, 0, 0, kanvas.width, kanvas.height);
  gambar.close();
  return new Promise((selesai, gagal) => kanvas.toBlob(
    (hasil) => (hasil ? selesai(hasil) : gagal(new Error('Potongan foto gagal dibuat'))), 'image/jpeg', 0.8));
}

// Bagian supabase.storage yang dipakai di sini.
export type PenyimpananFoto = {
  from(bucket: string): {
    upload(path: string, berkas: Blob, opsi: { contentType: string }): Promise<{ error: unknown }>;
    remove(paths: string[]): Promise<{ error: unknown }>;
  };
};

// Mengembalikan path foto utuh, atau null kalau foto atau potongannya gagal diunggah.
export async function unggahFotoLaporan(penyimpanan: PenyimpananFoto, bucket: 'foto-temuan' | 'foto-kehilangan',
  foto: File, potong: (foto: Blob) => Promise<Blob> = buatPotongan): Promise<string | null> {
  const path = pathFotoBaru(foto.type);
  let potongan: Blob;
  try {
    potongan = await potong(foto);
  } catch {
    return null;
  }
  const simpan = penyimpanan.from(bucket);
  if ((await simpan.upload(path.utama, foto, { contentType: foto.type })).error) return null;
  if ((await simpan.upload(path.potongan, potongan, { contentType: 'image/jpeg' })).error) {
    await simpan.remove([path.utama]);
    return null;
  }
  return path.utama;
}
