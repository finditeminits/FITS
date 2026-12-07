import './tailwind.css';
import './style.css';
import './views.css';
import './laporan/detail.css';
import './masuk/login.css';
import './barang-temuan/temuan.css';
import './barang-temuan/klaim.css';
import './petugas/result.css';
import './barang-serupa/similar.css';
import './komponen/form-pelaporan.css';
import type { ReactNode } from 'react';
import { PenyediaGerak } from './komponen/gerak';
import logo from './logo.png';

export const metadata = { title: 'FITS', icons: { icon: logo.src, apple: '/icons/fits-192.png' } };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="id"><body><PenyediaGerak>{children}</PenyediaGerak></body></html>;
}
