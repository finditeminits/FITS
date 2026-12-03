'use client';

import { useEffect, useState } from 'react';
import { aktifkanPush, nonaktifkanPush, siapkanPush } from './push';

export function PeringatanIzinPush() {
  const [ditolak, setDitolak] = useState(false);
  useEffect(() => {
    function periksaIzin() { setDitolak('Notification' in window && Notification.permission === 'denied'); }
    periksaIzin();
    window.addEventListener('focus', periksaIzin);
    window.addEventListener('fits:izin-push', periksaIzin);
    return () => {
      window.removeEventListener('focus', periksaIzin);
      window.removeEventListener('fits:izin-push', periksaIzin);
    };
  }, []);

  if (!ditolak) return null;
  return <aside className="flex gap-2 rounded-lg bg-[#edf3fa] p-3 text-xs leading-4 text-[#073a75]">
    <img className="h-[18px] w-[18px] shrink-0" src="/uc09/info-navy.svg" alt="" />
    <div><strong>Notifikasi Perangkat Dinonaktifkan</strong>
      <p className="mt-1 mb-0">Kamu tidak menerima notifikasi di perangkat, tetapi semua pemberitahuan FITS tetap tersedia di halaman ini.</p>
    </div>
  </aside>;
}

export default function IzinPush() {
  const [pengaturan, setPengaturan] = useState<Awaited<ReturnType<typeof siapkanPush>>>(null);
  const [aktif, setAktif] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    let terpasang = true;
    void siapkanPush().then(async (hasil) => {
      if (!hasil) return;
      const langganan = await hasil.pendaftaran.pushManager.getSubscription();
      if (!terpasang) return;
      setPengaturan(hasil);
      setAktif(Notification.permission === 'granted' && !!langganan);
    }).catch(() => {});
    return () => { terpasang = false; };
  }, []);

  async function ubahIzin() {
    if (!pengaturan || sibuk) return;
    setSibuk(true);
    setPesan('');
    try {
      if (aktif) {
        await nonaktifkanPush();
        setAktif(false);
      } else {
        if (await Notification.requestPermission() !== 'granted') {
          setPesan('Izinkan notifikasi FITS dari pengaturan browser untuk mengaktifkannya.');
          return;
        }
        await aktifkanPush(pengaturan.pendaftaran, pengaturan.kunci);
        setAktif(true);
      }
    } catch {
      setPesan('Pengaturan belum berhasil disimpan. Coba lagi.');
    } finally {
      window.dispatchEvent(new Event('fits:izin-push'));
      setSibuk(false);
    }
  }

  if (!pengaturan) return null;
  return <div className="py-2 text-xs text-[#073a75]">
    <button type="button" onClick={ubahIzin} disabled={sibuk} className="cursor-pointer border-0 bg-transparent p-0 text-left font-bold text-inherit underline disabled:cursor-wait">
      {sibuk ? 'Menyimpan…' : aktif ? 'Nonaktifkan notifikasi perangkat' : 'Aktifkan notifikasi perangkat'}
    </button>
    {pesan && <p role="status" className="mt-1.5 mb-0">{pesan}</p>}
  </div>;
}
