const cacheName = 'hearth-art-v1';

export async function packReady(urls: string[]) {
  if (!urls.length || !navigator.serviceWorker?.controller) return false;
  const cache = await caches.open(cacheName);
  for (const url of urls) if (!(await cache.match(url))) return false;
  return true;
}

export async function downloadPack(urls: string[], progress: (done: number) => void) {
  if (!navigator.serviceWorker?.controller) throw Error('Reload online to enable offline pages.');
  const cache = await caches.open(cacheName);
  let done = 0;
  for (const url of urls) {
    const match = /^\/art\/([a-f0-9]{64})\.(jpg|jpeg|png|webp|json)$/i.exec(url);
    if (!match) throw Error('Unknown artwork revision.');
    if (!(await cache.match(url))) {
      const response = await fetch(url, { cache: 'no-store', redirect: 'error' });
      const type = match[2].toLowerCase();
      const mime = type === 'json' ? 'application/json' : 'image/' + (type === 'jpg' ? 'jpeg' : type);
      if (response.status !== 200 || response.headers.get('content-type')?.split(';')[0] !== mime)
        throw Error('Missing artwork file.');
      const blob = await response.blob();
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
      if (Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('') !== match[1])
        throw Error('Artwork revision mismatch.');
      if (type === 'json') {
        const meta = JSON.parse(await blob.text());
        if (!meta || typeof meta !== 'object' || Array.isArray(meta)) throw Error('Invalid puzzle.');
      } else {
        const img = new Image();
        img.src = URL.createObjectURL(blob);
        try {
          await img.decode();
        } finally {
          URL.revokeObjectURL(img.src);
        }
      }
      await cache.put(url, new Response(blob, { headers: { 'Content-Type': mime } }));
    }
    progress(++done);
  }
  if (!(await packReady(urls))) throw Error('Download incomplete.');
}
