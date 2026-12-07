-- Penyesuaian hasil audit use case specification (Kelompok 3 PPPL ETS) terhadap DB live.
--
-- Urutan penerapan di SQL Editor Supabase (masing-masing dijalankan terpisah):
--   1. uc11_01_status_tervalidasi.sql   (UC-11 belum terpasang di DB live; enum harus commit dulu)
--   2. uc11_02_penerimaan_barang.sql
--   3. file ini
--
-- Isi:
--   A. Keamanan: v_pertanyaan_publik hanya boleh dibaca (sebelumnya anon bisa UPDATE/DELETE lewat view).
--   B. UC-07: Pos Drop-off terdekat dihitung dari koordinat lokasi penemuan; merek dan tipe Barang
--      disimpan terpisah sesuai class diagram Barang(nama, merek, tipe).
--   C. UC-05/06: Barang serupa ikut menampilkan temuan Menunggu Penyerahan dan mengembalikan foto.
--   D. UC-06: pengguna masuk boleh melihat foto laporan pasangan yang masih berjalan (ditampilkan terpotong).
--   E. UC-09/10: notifikasi saat laporan kehilangan berubah menjadi Kadaluarsa.
--   F. UC-15: pembanding Laporan Kehilangan hanya yang tertaut Kecocokan dan dibuat sebelum Laporan Temuan;
--      daftar seluruh klaim Diajukan atas barang yang sama; teks bukti penguat kartu di dalam dompet;
--      identitas pada KTM dicocokkan dengan NRP pengklaim.
--   G. UC-02: login memakai NRP pada akun belum terverifikasi menampilkan tombol Kirim Ulang.
--   H. UC-11: Tolak Penerimaan tercatat di Riwayat Status dan menotifikasi penemu.
--   I. UC-12: Foto Barang laporan temuan yang tampil di daftar publik bisa dibaca lewat signed URL.
--   J. UC-05/07: Foto Barang disimpan dengan nama acak tanpa id akun, bersama potongannya untuk Barang Serupa.
-- Aman dijalankan ulang.

begin;

-- A. Keamanan ---------------------------------------------------------------------------------------
-- View sederhana ini auto-updatable dan berjalan dengan hak pemiliknya, jadi hak tulis untuk
-- anon/authenticated melewati RLS pertanyaan_verifikasi. Klien hanya perlu membaca.
revoke insert, update, delete, truncate, references, trigger on public.v_pertanyaan_publik from anon, authenticated;
grant select on public.v_pertanyaan_publik to anon, authenticated;

-- B. UC-07 Pos Drop-off terdekat ------------------------------------------------------------------
-- Koordinat dari tim: Pos Drop-off -7.275667, 112.790164; Departemen Sistem Informasi -7.2796, 112.7974.
-- Lokasi tanpa koordinat (mis. Perpustakaan) jatuh ke pos tertua.
update public.pos_drop_off set latitude = -7.275667, longitude = 112.790164
  where id = 'b0000000-0000-0000-0000-000000000001';
update public.lokasi set latitude = -7.2796, longitude = 112.7974
  where nama in ('DSI Lantai 2', 'Parkiran DSI');

-- Foto Barang baru disimpan sebagai <uuid>.<jpg|png|webp> tanpa folder id akun (bagian J).
-- Potongannya untuk Halaman Barang Serupa disimpan di bucket yang sama sebagai <uuid>-potongan.jpg.
-- Path lama (<id akun>/<file>) tidak punya potongan.
create or replace function public.path_potongan_foto(p_path text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
              then split_part(p_path, '.', 1) || '-potongan.jpg' end;
$$;

-- Foto dan potongannya harus sudah diunggah oleh akun yang menyimpan laporan.
create or replace function public.foto_acak_milik_saya(p_bucket text, p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.path_potongan_foto(p_path) is not null
     and (select count(*) from storage.objects o
          where o.bucket_id = p_bucket and o.owner_id = (select auth.uid())::text
            and o.name in (p_path, public.path_potongan_foto(p_path))) = 2;
$$;
revoke all on function public.foto_acak_milik_saya(text, text) from public, anon;
grant execute on function public.foto_acak_milik_saya(text, text) to authenticated;

-- p_barang_tipe di akhir dengan default '' supaya aplikasi lama yang belum mengirimnya tetap bisa
-- menyimpan selama deploy. Versi tanpa tipe di-drop agar panggilan tidak ambigu.
drop function if exists public.buat_laporan_temuan_uc07(text, text, text, text, text, date, text, text[], text[]);
create or replace function public.buat_laporan_temuan_uc07(
  p_barang_nama text, p_barang_kategori text, p_deskripsi text, p_barang_merek text, p_lokasi text,
  p_tanggal_penemuan date, p_foto_path text, p_pertanyaan text[], p_jawaban text[],
  p_barang_tipe text default ''
)
returns table (id uuid, nomor_laporan text, pos_nama text, batas_penyerahan timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid := gen_random_uuid();
  v_nomor text := 'LT-' || upper(replace(v_id::text, '-', ''));
  v_pos_id uuid;
  v_pos_nama text;
  v_batas timestamptz := now() + interval '24 hours';
begin
  if v_user is null then raise exception 'Silakan masuk terlebih dahulu'; end if;
  if nullif(trim(p_barang_nama), '') is null or nullif(trim(p_barang_kategori), '') is null
     or nullif(trim(p_lokasi), '') is null or p_tanggal_penemuan is null
     or nullif(trim(p_foto_path), '') is null
     or cardinality(p_pertanyaan) is distinct from 2 or cardinality(p_jawaban) is distinct from 2
     or nullif(trim(p_pertanyaan[1]), '') is null or nullif(trim(p_pertanyaan[2]), '') is null
     or nullif(trim(p_jawaban[1]), '') is null or nullif(trim(p_jawaban[2]), '') is null
  then raise exception 'Data laporan atau pertanyaan belum lengkap'; end if;
  if not public.foto_acak_milik_saya('foto-temuan', p_foto_path) then
    raise exception 'Foto barang tidak ditemukan';
  end if;
  if not exists (select 1 from public.lokasi l where l.nama = p_lokasi) then
    raise exception 'Lokasi penemuan tidak ditemukan';
  end if;

  -- Pos terdekat dari koordinat lokasi penemuan (rumus haversine, km). Pos atau lokasi tanpa
  -- koordinat diurutkan paling akhir, lalu pos tertua.
  select p.id, p.nama into v_pos_id, v_pos_nama
    from public.pos_drop_off p
    left join public.lokasi l on l.nama = p_lokasi
    order by
      case when p.latitude is null or p.longitude is null or l.latitude is null or l.longitude is null then null
           else 2 * 6371 * asin(least(1.0, sqrt(
             power(sin(radians((p.latitude - l.latitude)::float8) / 2), 2)
             + cos(radians(l.latitude::float8)) * cos(radians(p.latitude::float8))
               * power(sin(radians((p.longitude - l.longitude)::float8) / 2), 2))))
      end asc nulls last,
      p.created_at asc, p.id asc
    limit 1;
  if v_pos_id is null then raise exception 'Pos Drop-off belum tersedia'; end if;

  insert into public.laporan_temuan (
    id, nomor_laporan, id_pembuat, barang_nama, barang_merek, barang_tipe, barang_kategori,
    deskripsi, lokasi, tanggal_penemuan, foto_barang, status_laporan,
    id_pos_drop_off, batas_penyerahan
  ) values (
    v_id, v_nomor, v_user, trim(p_barang_nama), trim(coalesce(p_barang_merek, '')), trim(coalesce(p_barang_tipe, '')),
    p_barang_kategori, coalesce(p_deskripsi, ''), p_lokasi, p_tanggal_penemuan,
    p_foto_path, 'Menunggu Penyerahan', v_pos_id, v_batas
  );
  insert into public.pertanyaan_verifikasi (id_laporan, urutan, teks_pertanyaan, jawaban_rahasia, status)
  values (v_id, 1, trim(p_pertanyaan[1]), trim(p_jawaban[1]), 'Draf'),
         (v_id, 2, trim(p_pertanyaan[2]), trim(p_jawaban[2]), 'Draf');

  return query select v_id, v_nomor, v_pos_nama, v_batas;
end;
$$;
revoke all on function public.buat_laporan_temuan_uc07(text, text, text, text, text, date, text, text[], text[], text) from public, anon;
grant execute on function public.buat_laporan_temuan_uc07(text, text, text, text, text, date, text, text[], text[], text) to authenticated;

-- C. UC-05/06 Barang serupa ----------------------------------------------------------------------
-- Tipe kembalian bertambah kolom foto_potongan, jadi fungsi harus di-drop dulu. Pemanggilnya
-- (simpan_kehilangan_cocok_uc05, simpan_temuan_cocok_uc07) memanggil lewat PL/pgSQL, tidak terikat.
drop function if exists public.cari_laporan_serupa(text, text, text, text[]);
create function public.cari_laporan_serupa(p_asal text, p_nama text, p_kategori text, p_lokasi text[])
returns table (id uuid, barang_kategori text, lokasi text, tanggal date, foto_potongan text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;
  if p_asal is null or p_asal not in ('uc05', 'uc07') or nullif(trim(p_nama), '') is null
     or nullif(trim(p_kategori), '') is null or coalesce(cardinality(p_lokasi), 0) = 0 then
    raise exception 'Data pencarian tidak lengkap';
  end if;

  if p_asal = 'uc05' then
    -- Temuan yang belum diserahkan ke pos juga ditampilkan; klaimnya tetap nonaktif sampai Tersedia (UC-13).
    return query
      select t.id, t.barang_kategori, t.lokasi, t.tanggal_penemuan, public.path_potongan_foto(t.foto_barang)
      from public.laporan_temuan t
      where t.status_laporan in ('Menunggu Penyerahan', 'Tersedia')
        and t.barang_kategori = p_kategori
        and strpos(lower(t.barang_nama), lower(trim(p_nama))) > 0
        and exists (select 1 from unnest(p_lokasi) l where lower(trim(l)) = lower(trim(t.lokasi)));
  else
    return query
      select k.id, k.barang_kategori, lokasi_cocok.nama, k.tanggal_kehilangan, public.path_potongan_foto(k.foto_barang)
      from public.laporan_kehilangan k
      cross join lateral (
        select l as nama from unnest(k.lokasi_dilewati) l
        where exists (select 1 from unnest(p_lokasi) p where lower(trim(p)) = lower(trim(l)))
        limit 1
      ) lokasi_cocok
      where k.status_laporan = 'Aktif'
        and k.id_pembuat <> (select auth.uid())
        and k.barang_kategori = p_kategori
        and strpos(lower(k.barang_nama), lower(trim(p_nama))) > 0;
  end if;
end;
$$;
revoke all on function public.cari_laporan_serupa(text, text, text, text[]) from public, anon;
grant execute on function public.cari_laporan_serupa(text, text, text, text[]) to authenticated;

-- D. UC-06 Foto laporan pasangan ------------------------------------------------------------------
-- Halaman Barang Serupa menampilkan potongan Foto Barang milik pelapor lain. Hanya potongan foto
-- laporan yang masih berjalan yang boleh dibaca; foto utuh tetap privat.
create or replace function public.boleh_baca_foto_serupa_uc06(p_bucket text, p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_bucket
    when 'foto-temuan' then exists (
      select 1 from public.laporan_temuan t
      where public.path_potongan_foto(t.foto_barang) = p_path
        and t.status_laporan in ('Menunggu Penyerahan', 'Tersedia', 'Menunggu Verifikasi'))
    when 'foto-kehilangan' then exists (
      select 1 from public.laporan_kehilangan k
      where public.path_potongan_foto(k.foto_barang) = p_path and k.status_laporan = 'Aktif')
    else false
  end;
$$;
revoke all on function public.boleh_baca_foto_serupa_uc06(text, text) from public, anon;
grant execute on function public.boleh_baca_foto_serupa_uc06(text, text) to authenticated;

drop policy if exists "Foto temuan: lihat laporan serupa" on storage.objects;
create policy "Foto temuan: lihat laporan serupa" on storage.objects
  for select to authenticated
  using (bucket_id = 'foto-temuan' and public.boleh_baca_foto_serupa_uc06(bucket_id, name));
drop policy if exists "Foto kehilangan: lihat laporan serupa" on storage.objects;
create policy "Foto kehilangan: lihat laporan serupa" on storage.objects
  for select to authenticated
  using (bucket_id = 'foto-kehilangan' and public.boleh_baca_foto_serupa_uc06(bucket_id, name));

-- E. UC-09/10 Notifikasi Kadaluarsa ---------------------------------------------------------------
create or replace function public.tandai_kadaluarsa_uc10()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jumlah integer := 0;
  v_laporan record;
begin
  for v_laporan in
    update public.laporan_kehilangan
      set status_laporan = 'Kadaluarsa'
      where status_laporan = 'Aktif' and tanggal_kadaluarsa < (now() at time zone 'Asia/Jakarta')::date
        and ((select auth.uid()) is null or id_pembuat = (select auth.uid()))
      returning id, id_pembuat, barang_nama
  loop
    insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan)
      values ('Kehilangan', v_laporan.id, 'Kadaluarsa', 'Masa aktif laporan berakhir');
    perform public.buat_notifikasi(v_laporan.id_pembuat, 'Perubahan Status',
      'Laporan kehilangan "' || v_laporan.barang_nama || '" sudah melewati Tanggal Kadaluarsa. '
        || 'Buat laporan baru bila barang belum ditemukan.',
      v_laporan.id, null, null);
    v_jumlah := v_jumlah + 1;
  end loop;
  return v_jumlah;
end;
$$;
revoke all on function public.tandai_kadaluarsa_uc10() from public, anon;
grant execute on function public.tandai_kadaluarsa_uc10() to authenticated;

-- F. UC-15 Verifikasi Klaim -----------------------------------------------------------------------
-- Petugas mencocokkan NRP pada KTM, bukan nama, karena nama profil bisa diubah pengguna (UC-04) dan
-- NRP tidak. Kolom nama_ktm berganti nama menjadi identitas_ktm: baris lama berisi nama, baris baru NRP.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'verifikasi_klaim' and column_name = 'nama_ktm') then
    alter table public.verifikasi_klaim rename column nama_ktm to identitas_ktm;
  end if;
end $$;

create or replace function public.ambil_verifikasi_klaim_uc15(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_klaim record;
  v_hasil jsonb;
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;

  select k.id, k.nomor_pengajuan_klaim as nomor_pengajuan, k.status, k.waktu_pengajuan as created_at, k.id_pengaju,
         t.id as id_laporan, t.nomor_laporan, t.barang_nama, t.barang_kategori, t.lokasi,
         t.status_laporan::text as status_laporan, t.created_at as temuan_dibuat, pos.nama as pos_drop_off,
         coalesce(p.nama, u.email::text) as pengaju_nama, p.nrp as pengaju_nrp
    into v_klaim
    from public.klaim k
    join public.laporan_temuan t on t.id = k.id_laporan
    join auth.users u on u.id = k.id_pengaju
    left join public.profil p on p.id = k.id_pengaju
    left join public.pos_drop_off pos on pos.id = t.id_pos_drop_off
    where k.id = p_id;
  if not found then
    return null;
  end if;

  select jsonb_build_object('hasil', v.hasil, 'identitas_ktm', v.identitas_ktm, 'bukti_penguat', to_jsonb(v.bukti_penguat),
                            'waktu', v.created_at, 'petugas', coalesce(pp.nama, 'Petugas'))
    into v_hasil
    from public.verifikasi_klaim v
    left join public.profil pp on pp.id = v.id_petugas
    where v.id_klaim = p_id;

  return jsonb_build_object(
    'id', v_klaim.id, 'nomor_pengajuan', v_klaim.nomor_pengajuan, 'status', v_klaim.status,
    'created_at', v_klaim.created_at, 'id_laporan', v_klaim.id_laporan, 'nomor_laporan', v_klaim.nomor_laporan,
    'barang_nama', v_klaim.barang_nama, 'barang_kategori', v_klaim.barang_kategori, 'lokasi', v_klaim.lokasi,
    'status_laporan', v_klaim.status_laporan, 'pos_drop_off', v_klaim.pos_drop_off,
    'pengaju_nama', v_klaim.pengaju_nama, 'pengaju_nrp', v_klaim.pengaju_nrp,
    'jawaban', coalesce((
      select jsonb_agg(jsonb_build_object('urutan', pv.urutan, 'pertanyaan', pv.teks_pertanyaan,
                                          'jawaban_rahasia', pv.jawaban_rahasia, 'jawaban_klaim', jv.isi_jawaban)
                       order by pv.urutan)
      from public.pertanyaan_verifikasi pv
      left join public.jawaban_verifikasi jv on jv.id_pertanyaan = pv.id and jv.id_klaim = p_id
      where pv.id_laporan = v_klaim.id_laporan and pv.status::text in ('Aktif', 'Tervalidasi')), '[]'::jsonb),
    'bukti', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'jenis', b.jenis, 'nama_berkas', b.nama_berkas, 'path_storage', b.path_storage) order by b.created_at)
      from public.bukti_pendukung b where b.id_klaim = p_id), '[]'::jsonb),
    -- alt [Laporan Kehilangan pembanding]: milik pengaju, tertaut Kecocokan dengan Laporan Temuan ini,
    -- dan terdaftar sebelum Laporan Temuan dibuat.
    'laporan_kehilangan', coalesce((
      select jsonb_agg(jsonb_build_object('nomor_laporan', lk.nomor_laporan, 'barang_nama', lk.barang_nama,
                                          'deskripsi', lk.deskripsi, 'lokasi', array_to_string(lk.lokasi_dilewati, ' / '),
                                          'created_at', lk.created_at) order by lk.created_at desc)
      from public.laporan_kehilangan lk
      where lk.id_pembuat = v_klaim.id_pengaju
        and lk.created_at < v_klaim.temuan_dibuat
        and exists (select 1 from public.kecocokan_laporan kc
                    where kc.id_laporan_kehilangan = lk.id and kc.id_laporan_temuan = v_klaim.id_laporan)), '[]'::jsonb),
    'klaim_lain', coalesce((
      select jsonb_agg(k2.nomor_pengajuan_klaim order by k2.waktu_pengajuan)
      from public.klaim k2
      where k2.id_laporan = v_klaim.id_laporan and k2.status = 'Diajukan' and k2.id <> p_id), '[]'::jsonb),
    -- alt [beberapa Pengguna mengklaim Barang yang sama]: seluruh Klaim Diajukan, termasuk klaim ini.
    'klaim_diajukan', coalesce((
      select jsonb_agg(jsonb_build_object('id', k3.id, 'nomor_pengajuan', k3.nomor_pengajuan_klaim,
                                          'pengaju_nama', coalesce(p3.nama, 'Pengguna'),
                                          'waktu_pengajuan', k3.waktu_pengajuan) order by k3.waktu_pengajuan)
      from public.klaim k3
      left join public.profil p3 on p3.id = k3.id_pengaju
      where k3.id_laporan = v_klaim.id_laporan and k3.status = 'Diajukan'), '[]'::jsonb),
    'hasil_verifikasi', v_hasil);
end;
$$;

-- Nama parameter berubah (p_nama_ktm menjadi p_nrp_ktm), jadi fungsi lama harus di-drop dulu.
drop function if exists public.putuskan_klaim_uc15(uuid, text, text, text[]);
create function public.putuskan_klaim_uc15(
  p_id uuid, p_hasil text, p_nrp_ktm text, p_bukti_penguat text[] default '{}'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_petugas uuid := (select auth.uid());
  v_klaim record;
  v_bukti text[];
  v_sisa integer;
  v_lain record;
  v_nrp_ktm text := regexp_replace(coalesce(p_nrp_ktm, ''), '\s', '', 'g');
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  -- UC-14 juga mengunci laporan sebelum menulis klaim. Serialkan keputusan
  -- atas klaim berbeda untuk barang yang sama dengan urutan kunci yang sama.
  perform 1 from public.laporan_temuan t
    join public.klaim k on k.id_laporan = t.id
    where k.id = p_id
    for update of t;

  select k.id, k.nomor_pengajuan_klaim as nomor_pengajuan, k.status, k.id_pengaju, t.id as id_laporan, t.id_pembuat,
         t.barang_nama, t.status_laporan::text as status_laporan, pos.nama as pos_drop_off,
         p.nrp as pengaju_nrp
    into v_klaim
    from public.klaim k
    join public.laporan_temuan t on t.id = k.id_laporan
    left join public.profil p on p.id = k.id_pengaju
    left join public.pos_drop_off pos on pos.id = t.id_pos_drop_off
    where k.id = p_id
    for update of k;
  if not found then
    raise exception 'Klaim tidak ditemukan';
  end if;
  -- Klaim yang diajukan sebelum akun menjadi Petugas tetap harus diputuskan Petugas lain.
  if v_klaim.id_pengaju = v_petugas then
    raise exception 'Petugas tidak dapat memverifikasi klaimnya sendiri';
  end if;
  if v_klaim.id_pengaju is null then
    raise exception 'Profil pengklaim belum lengkap untuk diperiksa';
  end if;
  if v_klaim.status <> 'Diajukan' then
    raise exception 'Klaim sudah diputuskan';
  end if;
  if p_hasil is null or p_hasil not in ('Cocok', 'Tidak Cocok') then
    raise exception 'Pilih hasil verifikasi';
  end if;
  -- Akun tanpa NRP adalah akun @its.ac.id buatan pengelola (UC-01), jadi tidak punya KTM untuk dicocokkan.
  if v_klaim.pengaju_nrp is null then
    raise exception 'Pengklaim belum memiliki NRP, jadi identitasnya tidak dapat dicocokkan dengan KTM';
  end if;
  if v_nrp_ktm = '' then
    raise exception 'Isi NRP yang tertulis pada KTM pengklaim';
  end if;
  -- alt [identitas pada KTM berbeda]: hanya bisa ditunda
  if v_nrp_ktm <> v_klaim.pengaju_nrp then
    raise exception 'NRP pada KTM tidak sesuai dengan identitas pemilik Klaim';
  end if;
  if v_klaim.status_laporan not in ('Menunggu Verifikasi', 'Tersedia') then
    raise exception 'Status laporan "%" tidak dapat diverifikasi lagi', v_klaim.status_laporan;
  end if;

  -- Hanya bukti penguat dari pilihan yang disediakan yang disimpan. Teks kartu lama tetap diterima
  -- agar klien yang belum diperbarui tidak kehilangan bukti.
  select coalesce(array_agg(b), '{}') into v_bukti
    from unnest(coalesce(p_bukti_penguat, '{}')) b
    where b in ('Peragaan buka kunci perangkat elektronik.', 'Anak kunci sesuai dengan Barang.',
                'Nama pengaju tertera pada kartu di dalam dompet.',
                'Kartu identitas sesuai ditemukan di dalam Barang.');

  insert into public.verifikasi_klaim (id_klaim, id_petugas, hasil, identitas_ktm, bukti_penguat)
    values (p_id, v_petugas, p_hasil, v_nrp_ktm, v_bukti);

  if p_hasil = 'Cocok' then
    update public.klaim set status = 'Terverifikasi' where id = p_id;
    update public.laporan_temuan set status_laporan = 'Diklaim' where id = v_klaim.id_laporan;
    insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan, id_pengubah)
      values ('Temuan', v_klaim.id_laporan, 'Diklaim', 'Klaim terverifikasi', v_petugas);
    perform public.buat_notifikasi(v_klaim.id_pengaju, 'Hasil Verifikasi Klaim',
      'Klaim ' || v_klaim.nomor_pengajuan || ' terverifikasi. Barang "' || v_klaim.barang_nama
        || '" dapat diambil di ' || coalesce(v_klaim.pos_drop_off, 'Pos Drop-off') || '.',
      null, null, p_id);
    if v_klaim.id_pembuat is not null then
      perform public.buat_notifikasi(v_klaim.id_pembuat, 'Perubahan Status',
        'Barang temuanmu "' || v_klaim.barang_nama || '" telah diklaim oleh pemiliknya.',
        null, v_klaim.id_laporan, null);
    end if;
    -- Barang sudah menjadi milik pengklaim ini: klaim lain yang masih Diajukan untuk barang yang sama
    -- ditolak dan pengajunya diberi tahu, supaya tidak menunggu tanpa kepastian.
    for v_lain in
      update public.klaim set status = 'Ditolak'
        where id_laporan = v_klaim.id_laporan and status = 'Diajukan' and id <> p_id
        returning id, nomor_pengajuan_klaim, id_pengaju
    loop
      if v_lain.id_pengaju is not null then
        perform public.buat_notifikasi(v_lain.id_pengaju, 'Hasil Verifikasi Klaim',
          'Klaim ' || v_lain.nomor_pengajuan_klaim || ' ditolak karena barang "' || v_klaim.barang_nama
            || '" telah diverifikasi milik pengklaim lain.',
          null, null, v_lain.id);
      end if;
    end loop;
  else
    update public.klaim set status = 'Ditolak' where id = p_id;
    perform public.buat_notifikasi(v_klaim.id_pengaju, 'Hasil Verifikasi Klaim',
      'Klaim ' || v_klaim.nomor_pengajuan || ' ditolak karena bukti dan jawaban tidak cocok.',
      null, null, p_id);
    -- Barang kembali Tersedia kalau tidak ada klaim lain yang masih menunggu.
    select count(*) into v_sisa from public.klaim
      where id_laporan = v_klaim.id_laporan and status = 'Diajukan';
    if v_sisa = 0 then
      update public.laporan_temuan set status_laporan = 'Tersedia' where id = v_klaim.id_laporan;
      insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan, id_pengubah)
        values ('Temuan', v_klaim.id_laporan, 'Tersedia', 'Klaim ditolak', v_petugas);
      if v_klaim.id_pembuat is not null then
        perform public.buat_notifikasi(v_klaim.id_pembuat, 'Perubahan Status',
          'Barang temuanmu "' || v_klaim.barang_nama || '" kembali berstatus Tersedia.',
          null, v_klaim.id_laporan, null);
      end if;
    end if;
  end if;
  return p_hasil;
end;
$$;
revoke all on function public.putuskan_klaim_uc15(uuid, text, text, text[]) from public, anon;
grant execute on function public.putuskan_klaim_uc15(uuid, text, text, text[]) to authenticated;

-- G. UC-02 Login NRP pada akun belum terverifikasi ------------------------------------------------
-- Email akun selalu NRP@student.its.ac.id (UC-01), jadi mengembalikannya tidak membuka data baru.
-- Dengan email ini Supabase Auth membalas email_not_confirmed sehingga tombol Kirim Ulang muncul.
create or replace function public.email_dari_nrp_uc02(p_nrp text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email::text)
  from public.profil p
  join auth.users u on u.id = p.id
  where p.nrp = trim(p_nrp)
  order by (u.email_confirmed_at is not null) desc, u.created_at desc
  limit 1;
$$;

-- H. UC-11 Tolak Penerimaan -----------------------------------------------------------------------
-- Status Laporan tetap Menunggu Penyerahan; penolakan tercatat di Riwayat Status dan penemu diberi tahu.
-- Butuh uc11_02 (is_petugas dan alur penerimaan) sudah terpasang.
create or replace function public.tolak_penerimaan_uc11(p_id uuid, p_alasan text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_petugas uuid := (select auth.uid());
  v_alasan text := nullif(left(trim(coalesce(p_alasan, '')), 300), '');
  v_laporan record;
begin
  if not public.is_petugas() then
    raise exception 'Halaman ini khusus untuk Petugas';
  end if;
  select t.id, t.id_pembuat, t.barang_nama, t.status_laporan::text as status_laporan
    into v_laporan
    from public.laporan_temuan t
    where t.id = p_id
    for update;
  if not found then
    raise exception 'Laporan Temuan tidak ditemukan';
  end if;
  if v_laporan.status_laporan <> 'Menunggu Penyerahan' then
    raise exception 'Laporan ini tidak sedang menunggu penyerahan';
  end if;
  insert into public.riwayat_status_laporan (jenis_laporan, id_laporan, status, keterangan, id_pengubah)
    values ('Temuan', p_id, 'Menunggu Penyerahan',
      'Penerimaan ditolak petugas' || coalesce(': ' || v_alasan, ''), v_petugas);
  if v_laporan.id_pembuat is not null then
    perform public.buat_notifikasi(v_laporan.id_pembuat, 'Perubahan Status',
      'Petugas menolak penerimaan "' || v_laporan.barang_nama || '"'
        || coalesce(' (' || v_alasan || ')', '') || '. Barang masih menunggu penyerahan ke Pos Drop-off.',
      null, p_id, null);
  end if;
  return true;
end;
$$;
revoke all on function public.tolak_penerimaan_uc11(uuid, text) from public, anon;
grant execute on function public.tolak_penerimaan_uc11(uuid, text) to authenticated;

-- I. UC-12 Foto Barang di Halaman Barang Temuan ------------------------------------------------------
-- Daftar Barang Temuan dibuka tanpa login (v_laporan_publik), jadi foto laporan temuan yang tampil di
-- daftar boleh dibaca anon dan authenticated. Objek lain di bucket (path yang bukan foto laporan)
-- tetap privat. Akibatnya: siapa pun yang tahu path foto dapat membuat signed URL foto itu, jadi hanya
-- path acak tanpa id akun (bagian J) yang dibuka. View publik mengosongkan path lama.
create or replace function public.boleh_baca_foto_publik_uc12(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.laporan_temuan t
    where t.foto_barang = p_path and strpos(p_path, '/') = 0
      and t.status_laporan in ('Menunggu Penyerahan', 'Tersedia', 'Menunggu Verifikasi', 'Diklaim', 'Selesai'));
$$;
revoke all on function public.boleh_baca_foto_publik_uc12(text) from public;
grant execute on function public.boleh_baca_foto_publik_uc12(text) to anon, authenticated;

drop policy if exists "Foto temuan: lihat daftar publik" on storage.objects;
create policy "Foto temuan: lihat daftar publik" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'foto-temuan' and public.boleh_baca_foto_publik_uc12(name));

-- J. UC-05/07 Foto tanpa id akun ------------------------------------------------------------------
-- Foto baru diunggah ke akar bucket dengan nama acak (lihat path_potongan_foto), jadi path yang tampil
-- di daftar publik dan Barang Serupa tidak memuat id akun. Kepemilikan dibaca dari owner_id yang diisi
-- Storage dari akun pengunggah. Foto lama di folder id akun tetap bisa dibaca dan dihapus pemiliknya.
drop policy if exists "Foto temuan: unggah milik sendiri" on storage.objects;
create policy "Foto temuan: unggah milik sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto-temuan' and strpos(name, '/') = 0);
drop policy if exists "Foto temuan: lihat milik sendiri" on storage.objects;
create policy "Foto temuan: lihat milik sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'foto-temuan' and (owner_id = (select auth.uid())::text
         or (storage.foldername(name))[1] = (select auth.uid())::text));
drop policy if exists "Foto temuan: hapus milik sendiri" on storage.objects;
create policy "Foto temuan: hapus milik sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'foto-temuan' and (owner_id = (select auth.uid())::text
         or (storage.foldername(name))[1] = (select auth.uid())::text));
drop policy if exists "Foto kehilangan: unggah milik sendiri" on storage.objects;
create policy "Foto kehilangan: unggah milik sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto-kehilangan' and strpos(name, '/') = 0);
drop policy if exists "Foto kehilangan: lihat milik sendiri" on storage.objects;
create policy "Foto kehilangan: lihat milik sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'foto-kehilangan' and (owner_id = (select auth.uid())::text
         or (storage.foldername(name))[1] = (select auth.uid())::text));

commit;
