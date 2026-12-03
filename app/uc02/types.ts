// UC-02 Login ke Akun FITS: kontrak data antara halaman (Boundary) dan repository (akses Supabase).

export type IsianMasuk = { identitas: string; kataSandi: string };

// Pesan galat per isian; isian yang valid tidak punya kunci.
export type GalatMasuk = Partial<Record<keyof IsianMasuk, string>>;

export type HasilMasuk =
  | { status: 'berhasil'; tujuan: string; idAkun: string }
  | { status: 'galat'; pesan: string }
  | { status: 'belum-verifikasi'; email: string }
  | { status: 'ditahan'; sampai: string };
