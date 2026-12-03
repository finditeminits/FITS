import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'FITS',
    short_name: 'FITS',
    lang: 'id',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#073a75',
    background_color: '#f6f7f9',
    icons: [
      { src: '/icons/fits-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/fits-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
