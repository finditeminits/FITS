// UC-16 Memperbarui Status Laporan: akses Supabase.
// Dokumentasi diunggah ke bucket privat dokumentasi-serah-terima, lalu fungsi
// selesaikan_serah_terima_uc16 memeriksa semuanya dan mengubah status menjadi Selesai dalam satu transaksi.
import { supabase } from '../supabase';
import type { DataPetugas, JenisDokumentasi, RiwayatTemuan } from './types';

// Selama daftar belum dimuat, jumlah ditulis Memuat... supaya tidak terbaca 0.
export function ringkasJumlah(daftar: readonly unknown[] | null, satuan: string): string {
  return daftar ? `${daftar.length} ${satuan}` : 'Memuat...';
}

export const JENIS_DOKUMENTASI: JenisDokumentasi[] = ['Foto Penyerahan', 'Tanda Tangan Digital'];
const EKSTENSI_BERKAS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf',
};
// Pratinjau Dokumentasi Serah Terima berdasarkan tipe MIME; null bila tipe tidak didukung.
export function jenisPratinjau(tipe: string): 'gambar' | 'pdf' | null {
  if (tipe === 'application/pdf') return 'pdf';
  return tipe.startsWith('image/') && Object.hasOwn(EKSTENSI_BERKAS, tipe) ? 'gambar' : null;
}

const UKURAN_MAKSIMAL = 5 * 1024 * 1024;
const BUCKET = 'dokumentasi-serah-terima';

export async function ambilDataPetugas(): Promise<DataPetugas | string> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const { data, error } = await supabase.rpc('ambil_pekerjaan_uc16');
  if (error) return 'Data belum bisa dimuat: ' + error.message;
  return data as DataPetugas;
}

// F-7: Riwayat Status laporan yang baru diserahkan, untuk Halaman Petugas-Pembaruan Berhasil.
export async function ambilRiwayatTemuan(idLaporan: string): Promise<RiwayatTemuan[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('ambil_riwayat_temuan_uc16', { p_id_laporan: idLaporan });
  if (error) throw error;
  return (data ?? []) as RiwayatTemuan[];
}

// Status berikutnya yang boleh dipilih untuk laporan berstatus Diklaim
export function statusBerikutnya(statusLaporan: string): string | null {
  return statusLaporan === 'Diklaim' ? 'Selesai' : null;
}

// isDokumentasiLengkap()
export function periksaDokumentasi(status: string, jenis: string, berkas: File | null): Partial<Record<'status' | 'jenis' | 'berkas', string>> {
  const galat: Partial<Record<'status' | 'jenis' | 'berkas', string>> = {};
  if (status !== 'Selesai') galat.status = 'Pilih status berikutnya.';
  if (!JENIS_DOKUMENTASI.includes(jenis as JenisDokumentasi)) galat.jenis = 'Pilih jenis dokumentasi.';
  if (!berkas) galat.berkas = 'Dokumentasi Serah Terima wajib diunggah.';
  else if (!Object.hasOwn(EKSTENSI_BERKAS, berkas.type) || !berkas.size || berkas.size > UKURAN_MAKSIMAL) {
    galat.berkas = 'Dokumentasi harus JPG, PNG, WebP, atau PDF, maksimal 5 MB.';
  }
  else if (jenis === 'Foto Penyerahan' && jenisPratinjau(berkas.type) !== 'gambar') {
    galat.berkas = 'Foto penyerahan harus berupa gambar JPG, PNG, atau WebP.';
  }
  return galat;
}

// tekanTombolSimpanPerubahan(Selesai) -> selesaikan(serahTerima, petugas)
export async function selesaikan(idKlaim: string, jenis: JenisDokumentasi, berkas: File): Promise<string | null> {
  if (!supabase) return 'Konfigurasi Supabase belum tersedia.';
  const galatDokumentasi = periksaDokumentasi('Selesai', jenis, berkas);
  if (galatDokumentasi.jenis || galatDokumentasi.berkas) return galatDokumentasi.jenis ?? galatDokumentasi.berkas ?? null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 'Silakan masuk terlebih dahulu.';
  const ekstensi = EKSTENSI_BERKAS[berkas.type];
  const path = `${user.id}/${crypto.randomUUID()}.${ekstensi}`;
  const unggah = await supabase.storage.from(BUCKET).upload(path, berkas, { contentType: berkas.type });
  if (unggah.error) return 'Dokumentasi gagal diunggah: ' + unggah.error.message;
  const { error } = await supabase.rpc('selesaikan_serah_terima_uc16', { p_id_klaim: idKlaim, p_jenis: jenis, p_berkas: path });
  if (error) {
    // Jika respons terputus setelah commit, berkas sudah dipakai dan kebijakan Storage melindunginya.
    const { data: tersimpan } = await supabase.rpc('dokumentasi_sudah_dipakai_uc16', { p_path: path });
    if (tersimpan) return null;
    // Berkas yang sudah terunggah dihapus lagi supaya tidak menumpuk.
    await supabase.storage.from(BUCKET).remove([path]);
    return error.message;
  }
  return null;
}
