// Tombol mata di isian kata sandi (UC-01 Daftar, UC-02 Login, UC-03 Reset).
// Ikon mengikuti keadaan isian: mata dicoret saat kata sandi tersembunyi, mata terbuka saat tampil.
export function TombolLihatSandi({ tampil, ubah }: { tampil: boolean; ubah: () => void }) {
  return <button type="button" onClick={ubah} aria-pressed={tampil} aria-label={tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
    <img src={tampil ? '/uc01/eye.svg' : '/uc01/eye-off.svg'} alt="" />
  </button>;
}
