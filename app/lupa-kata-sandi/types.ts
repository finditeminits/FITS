// UC-03 Memulihkan Kata Sandi Pengguna: kontrak data antara halaman (Boundary) dan repository.

export type IsianSandiBaru = { kataSandi: string; ulangan: string };

// Pesan galat per isian pada Halaman Reset Kata Sandi.
export type GalatSandiBaru = Partial<Record<keyof IsianSandiBaru, string>>;

// Keadaan Halaman Reset Kata Sandi saat tautan pemulihan dibuka.
export type KeadaanTautan = 'memeriksa' | 'berlaku' | 'tidak-berlaku';
