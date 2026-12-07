// Alamat yang pernah dibagikan tetap bisa dibuka. Parameter dinamis tidak
// menangkap aset dari public/ucXX karena nama file mengandung titik.
const ruteLama = [
  ['/uc01', '/daftar'],
  ['/uc01/terverifikasi', '/daftar/terverifikasi'],
  ['/uc02', '/masuk'],
  ['/uc03', '/lupa-kata-sandi'],
  ['/uc03/reset', '/lupa-kata-sandi/reset'],
  ['/uc04', '/profil'],
  ['/uc04/akun', '/profil/akun'],
  ['/uc05', '/lapor-hilang'],
  ['/uc05/laporan', '/laporan'],
  ['/lapor-hilang/laporan', '/laporan'],
  ['/uc06', '/barang-serupa'],
  ['/uc07', '/lapor-temuan'],
  ['/uc08', '/laporan'],
  ['/uc08/:id([^/.]+)', '/laporan/:id'],
  ['/uc09', '/notifikasi'],
  ['/uc10/:id([^/.]+)', '/perpanjang-laporan/:id'],
  ['/uc11/:id([^/.]+)', '/penerimaan-barang/:id'],
  ['/uc11/:id([^/.]+)/validasi', '/penerimaan-barang/:id/validasi'],
  ['/uc11/pertanyaan/:id([^/.]+)', '/penerimaan-barang/pertanyaan/:id'],
  ['/uc12', '/barang-temuan'],
  ['/uc12/:id([^/.]+)', '/barang-temuan/:id'],
  ['/uc13/:nomor([^/.]+)', '/status-klaim/:nomor'],
  ['/uc14/:id([^/.]+)', '/verifikasi-kepemilikan/:id'],
  ['/uc15', '/verifikasi-klaim'],
  ['/uc16', '/petugas'],
  ['/uc17', '/keluar'],
];

export default {
  async redirects() {
    return ruteLama.map(([source, destination]) => ({ source, destination, permanent: true }));
  },
};
