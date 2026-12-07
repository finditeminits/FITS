// UC-09 Menerima Notifikasi: akses Supabase.
// Tabel notifikasi hanya bisa dibaca pemiliknya (RLS); menandai dibaca lewat fungsi tandai_dibaca_uc09.
import { supabase } from '../supabase';
import type { HasilNotifikasi, Notifikasi } from './types';

const KOLOM = 'id,jenis,pesan,id_laporan_kehilangan,id_laporan_temuan,id_klaim,sudah_dibaca,status_pengiriman,created_at';

// tekanIkonNotifikasi() -> daftar = ambilNotifikasi()
export async function ambilNotifikasi(): Promise<HasilNotifikasi> {
  if (!supabase) return { status: 'galat', pesan: 'Konfigurasi Supabase belum tersedia.' };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { status: 'belum-masuk' };

  // Pemeriksaan berkala juga dijadwalkan pg_cron; dipanggil di sini supaya peringatan N4 tidak menunggu jadwal.
  await supabase.rpc('kirim_peringatan_kadaluarsa_uc09');

  const { data, error } = await supabase.from('notifikasi').select(KOLOM).order('created_at', { ascending: false });
  if (error) return { status: 'galat', pesan: 'Notifikasi belum bisa dimuat: ' + error.message };
  return { status: 'ok', daftar: (data ?? []) as Notifikasi[] };
}

export async function ambilNotifikasiUntukDibuka(id: string): Promise<Notifikasi | null> {
  if (!supabase || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) return null;
  const { data, error } = await supabase.from('notifikasi').select(KOLOM).eq('id', id).maybeSingle();
  return error ? null : data as Notifikasi | null;
}

export function hitungBelumDibaca(daftar: Notifikasi[]): number {
  return daftar.filter((n) => !n.sudah_dibaca).length;
}

// Lonceng di Beranda: jumlah notifikasi yang belum dibaca. RLS membatasi ke milik akun yang masuk.
export async function hitungBelumDibacaAkun(): Promise<number> {
  if (!supabase) return 0;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 0;
  const { count, error } = await supabase.from('notifikasi').select('id', { count: 'exact', head: true }).eq('sudah_dibaca', false);
  return error ? 0 : count ?? 0;
}

// pilihNotifikasi() -> tandaiDibaca() -> tujuan = ambilHalamanTujuan()
export async function bukaNotifikasi(notifikasi: Notifikasi): Promise<string> {
  if (supabase && !notifikasi.sudah_dibaca) {
    await supabase.rpc('tandai_dibaca_uc09', { p_id: notifikasi.id });
  }
  // Notifikasi klaim -> Halaman Status Klaim (UC-13) milik pengaju.
  if (supabase && notifikasi.id_klaim && !notifikasi.id_laporan_kehilangan && !notifikasi.id_laporan_temuan) {
    const { data: nomor, error } = await supabase.rpc('ambil_nomor_klaim_uc09', { p_id_klaim: notifikasi.id_klaim });
    if (!error && typeof nomor === 'string' && nomor) return ambilHalamanTujuan(notifikasi, nomor);
  }
  return ambilHalamanTujuan(notifikasi);
}

// Notifikasi laporan -> Detail Laporan Saya (UC-08); notifikasi klaim -> Status Klaim (UC-13),
// atau Barang Temuan (UC-12) kalau nomor klaim tidak tersedia.
export function ambilHalamanTujuan(notifikasi: Notifikasi, nomorKlaim?: string): string {
  if (notifikasi.jenis === 'Kecocokan Baru' && notifikasi.id_laporan_temuan) {
    return `/barang-temuan/${notifikasi.id_laporan_temuan}?cocok=1`;
  }
  if (notifikasi.id_laporan_kehilangan) return `/laporan/${notifikasi.id_laporan_kehilangan}?jenis=Kehilangan`;
  if (notifikasi.id_laporan_temuan) return `/laporan/${notifikasi.id_laporan_temuan}?jenis=Temuan`;
  if (notifikasi.id_klaim) return nomorKlaim ? `/status-klaim/${encodeURIComponent(nomorKlaim)}` : '/barang-temuan';
  return '/notifikasi';
}
