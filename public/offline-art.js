// Imported before Workbox. Only explicit collection downloads populate this cache.
// Content-addressed URLs keep older pages usable across a partial update.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin !== self.location.origin ||
    event.request.method !== 'GET' ||
    !url.pathname.startsWith('/art/')
  )
    return;
  event.respondWith(
    caches
      .match(event.request, { cacheName: 'hearth-art-v1' })
      .then((hit) => hit || fetch(event.request)),
  );
});
