self.addEventListener('push', (event) => {
  const id = event.data?.json()?.id;
  event.waitUntil(self.registration.showNotification('FITS', {
    body: 'Ada pemberitahuan baru. Buka FITS untuk melihat detailnya.',
    tag: typeof id === 'string' ? id : 'fits',
    data: { id },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const id = event.notification.data?.id;
  event.waitUntil(self.clients.openWindow(typeof id === 'string' ? `/notifikasi?buka=${encodeURIComponent(id)}` : '/notifikasi'));
});
