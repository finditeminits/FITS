'use client';

import { useEffect, useState } from 'react';
import { aktifkanPush, nonaktifkanPush, perangkatMilikSaya, siapkanPush } from './push';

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
  const [keadaan, setKeadaan] = useState<'memuat' | 'siap' | 'gagal' | 'tidak-didukung'>('memuat');
  const [percobaan, setPercobaan] = useState(0);

  useEffect(() => {
    let terpasang = true;
    void siapkanPush().then(async (hasil) => {
      if (!terpasang) return;
      if (!hasil) { setKeadaan('tidak-didukung'); return; }
      const langganan = await hasil.pendaftaran.pushManager.getSubscription();
      const milikSaya = langganan ? await perangkatMilikSaya(langganan.endpoint) : false;
      if (!terpasang) return;
      setPengaturan(hasil);
      setAktif(Notification.permission === 'granted' && milikSaya === true);
      setKeadaan('siap');
    }).catch(() => { if (terpasang) setKeadaan('gagal'); });
    return () => { terpasang = false; };
  }, [percobaan]);

  async function ubahIzin() {
    if (!pengaturan || sibuk) return;
    setSibuk(true);
    setPesan('');
    try {
      if (aktif) {
        await nonaktifkanPush();
        setAktif(false);
      } else {
        if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') {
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

  if (keadaan === 'tidak-didukung') return <p className="text-xs leading-5 text-gray-600">
    Notifikasi perangkat tidak tersedia di sini. Di iPhone atau iPad, tambahkan FITS ke layar utama lalu buka dari ikonnya.
  </p>;
  if (keadaan === 'memuat') return <p role="status" className="text-xs text-gray-600">Memeriksa dukungan notifikasi perangkat…</p>;
  if (keadaan === 'gagal') return <div className="text-xs text-[#073a75]" role="status">
    <p>Pengaturan notifikasi perangkat belum bisa dimuat.</p>
    <button type="button" className="border-0 bg-transparent p-0 font-bold text-inherit underline" onClick={() => {
      setKeadaan('memuat');
      setPercobaan(n => n + 1);
    }}>Coba lagi</button>
  </div>;
  return <div className="py-2 text-xs text-[#073a75]">
    <button type="button" onClick={ubahIzin} disabled={sibuk} className="cursor-pointer border-0 bg-transparent p-0 text-left font-bold text-inherit underline disabled:cursor-wait">
      {sibuk ? 'Menyimpan…' : aktif ? 'Nonaktifkan notifikasi perangkat' : 'Aktifkan notifikasi perangkat'}
    </button>
    {pesan && <p role="status" className="mt-1.5 mb-0">{pesan}</p>}
  </div>;
}
