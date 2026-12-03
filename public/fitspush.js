self.addEventListener('push', (event) => {
  let id;
  try { id = event.data?.json()?.id; } catch { /* Tetap tampilkan pemberitahuan umum. */ }
  event.waitUntil(self.registration.showNotification('FITS', {
    body: 'Ada pemberitahuan baru. Buka FITS untuk melihat detailnya.',
    icon: '/icons/fits-192.png',
    tag: typeof id === 'string' ? id : 'fits',
    data: { id },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const id = event.notification.data?.id;
  const tujuan = new URL(typeof id === 'string' ? `/notifikasi?buka=${encodeURIComponent(id)}` : '/notifikasi', self.location.origin);
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const terbuka = tabs.find(({ url }) => url === tujuan.href);
    if (terbuka) return terbuka.focus();
    return self.clients.openWindow(tujuan.href);
  })());
});
