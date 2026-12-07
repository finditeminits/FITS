'use client';

// UC-17 Logout: Popup Keluar dari Akun.
// Dibuka dari menu Keluar di Halaman Profil (/keluar?kembali=/profil) atau Halaman Petugas (/keluar?kembali=/petugas).
import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import PopupKeluar from '../komponen/popup-keluar';
import { halamanAsal } from './repository';

// Akses langsung lewat URL: memakai komponen PopupKeluar yang sama dengan Halaman Profil dan Halaman Petugas.
function HalamanKeluar() {
  const router = useRouter();
  const asal = halamanAsal(useSearchParams().get('kembali'));
  return <main className="view-phone uc17"><PopupKeluar asal={asal} onBatal={() => router.replace(asal)} /></main>;
}

export default function KeluarPage() {
  return <Suspense fallback={null}><HalamanKeluar /></Suspense>;
}
