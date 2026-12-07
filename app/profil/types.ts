// UC-04 Mengelola Profil: kontrak data antara halaman (Boundary) dan repository (akses Supabase).

export type Profil = {
  email: string;
  nama: string;
  nrp: string | null;
  peran: 'pengguna' | 'petugas';
};

export type HasilProfil =
  | { status: 'ok'; profil: Profil }
  | { status: 'belum-masuk' }
  | { status: 'galat'; pesan: string };

export type HasilSimpanNama = { status: 'ok'; nama: string } | { status: 'galat'; pesan: string };
