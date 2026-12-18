import { useEffect, useState } from 'react';
import { downloadPack, packReady } from '../lib/artPack';

export function OfflinePack({ category, files }: { category: string; files: string[] }) {
  const [urls] = useState(() => [...new Set(files)]);
  const [message, setMessage] = useState('Checking offline pages...');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    packReady(urls)
      .then((ready) => {
        setMessage(ready ? 'Ready offline' : '');
        setBusy(ready);
      })
      .catch(() => setMessage('Offline storage unavailable.'));
  }, [urls]);
  if (!urls.length || !urls.every((url) => url.startsWith('/art/'))) return null;
  async function save() {
    setBusy(true);
    setMessage('Starting download...');
    try {
      await downloadPack(urls, (n) => setMessage(n + ' of ' + urls.length + ' files'));
      setMessage('Ready offline');
    } catch (error) {
      setMessage(
        error instanceof DOMException && error.name === 'QuotaExceededError'
          ? 'Storage full. Free space before retrying.'
          : navigator.serviceWorker?.controller
            ? 'Download paused. Retry when online.'
            : 'Reload online to enable downloads.',
      );
      setBusy(false);
    }
  }
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 text-sm">
      <button
        disabled={busy}
        onClick={save}
        className="rounded-full border px-4 py-2 disabled:opacity-60"
      >
        Save {category} offline
      </button>
      <span role="status">{message}</span>
    </div>
  );
}
