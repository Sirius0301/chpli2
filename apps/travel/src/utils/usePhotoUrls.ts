import { useEffect, useState } from 'react';
import { api } from '../api';

/** Fetches authenticated photo files as object URLs and revokes them on change. */
export function usePhotoUrls(photoIds: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = photoIds.join('|');

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    setUrls({});
    void (async () => {
      for (const id of photoIds) {
        try {
          const url = await api.photoUrl(id);
          if (cancelled) {
            URL.revokeObjectURL(url);
            return;
          }
          created.push(url);
          setUrls((previous) => ({ ...previous, [id]: url }));
        } catch {
          /* a missing image stays as a placeholder */
        }
      }
    })();
    return () => {
      cancelled = true;
      for (const url of created) URL.revokeObjectURL(url);
    };
    // The joined ids key is the stable dependency for the list contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return urls;
}
