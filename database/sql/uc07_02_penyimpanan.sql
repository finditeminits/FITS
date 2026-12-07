-- UC-07 alur dasar. Jalankan uc07_01_status_draf.sql terlebih dahulu.
-- Membatasi akses jawaban verifikasi dan mengubah izin tabel bersama.
-- Belum mencakup kecocokan dan notifikasi.
begin;

-- Jawaban rahasia tidak boleh dibaca langsung oleh akun biasa.
revoke select on public.pertanyaan_verifikasi from anon, authenticated;
grant select (id, id_laporan, urutan, teks_pertanyaan, status, created_at)
  on public.pertanyaan_verifikasi to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-temuan', 'foto-temuan', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Policy unggah, lihat, dan hapus foto temuan ada di penyesuaian_spesifikasi_uc.sql bagian J.

-- Pastikan satu pengguna tidak memiliki dua laporan menunggu penyerahan.
create unique index if not exists laporan_temuan_satu_menunggu_per_pengguna
  on public.laporan_temuan (id_pembuat)
  where status_laporan = 'Menunggu Penyerahan';

-- penyesuaian_spesifikasi_uc.sql bagian B memasang RPC buat_laporan_temuan_uc07.
-- Penggantian fungsi lama dilakukan di transaksi pemasangan tersebut supaya RPC tetap tersedia
-- selama tabel, bucket, dan indeks dipersiapkan.
commit;
