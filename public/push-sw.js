/* Love-Space Background Web Push Service Worker */

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: 'Love-Space', body: event.data.text() };
  }

  const title = data.title || 'Love-Space';
  const options = {
    body: data.body || 'New private message',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: data.tag || 'love-space-msg',
    renotify: true,
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/chats',
      totalUnseen: data.totalUnseen || 0,
    },
  };

  event.waitUntil(
    (async () => {
      if (self.navigator && typeof self.navigator.setAppBadge === 'function' && data.totalUnseen >= 0) {
        self.navigator.setAppBadge(data.totalUnseen).catch(() => {});
      }
      await self.registration.showNotification(title, options);
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/chats';

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client) {
            await client.navigate(targetUrl).catch(() => {});
          }
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
