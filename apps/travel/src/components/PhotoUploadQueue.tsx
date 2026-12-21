import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button } from '@chpli2/ui';
import { MEMO_IMAGE_MAX_BYTES, MEMO_IMAGE_MIME_TYPES, type PhotoDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';

interface PhotoUploadQueueProps {
  tripId: string;
  onUploaded: (photo: PhotoDto) => void;
  onSelect: (photoId: string) => void;
}

interface PendingPhoto {
  key: string;
  file: File;
  previewUrl: string;
  status: 'queued' | 'uploading';
}

/** Multi-file queue: each selection uploads independently, cancels safely. */
export default function PhotoUploadQueue({
  tripId,
  onUploaded,
  onSelect,
}: PhotoUploadQueueProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef<PendingPhoto[]>([]);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      for (const controller of controllersRef.current.values()) controller.abort();
      for (const item of pendingRef.current) URL.revokeObjectURL(item.previewUrl);
    },
    [],
  );

  const replacePending = (next: PendingPhoto[]) => {
    pendingRef.current = next;
    setPending(next);
  };

  const removePending = (key: string, abort = true) => {
    const item = pendingRef.current.find((entry) => entry.key === key);
    if (abort) controllersRef.current.get(key)?.abort();
    if (item) URL.revokeObjectURL(item.previewUrl);
    replacePending(pendingRef.current.filter((entry) => entry.key !== key));
  };

  const cancelPending = () => {
    for (const controller of controllersRef.current.values()) controller.abort();
    for (const item of pendingRef.current) URL.revokeObjectURL(item.previewUrl);
    replacePending([]);
  };

  const handleFiles = async (files: FileList | null) => {
    const selected = Array.from(files ?? []);
    if (selected.length === 0 || processing) return;
    const accepted = selected.filter((file) => {
      if (file.size <= MEMO_IMAGE_MAX_BYTES) return true;
      setError(t('travel.photo.tooLarge'));
      return false;
    });
    if (accepted.length === 0) {
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    const batchId = crypto.randomUUID();
    const items: PendingPhoto[] = accepted.map((file) => ({
      key: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      status: 'queued',
    }));
    replacePending(items);
    setError(null);
    setProcessing(true);
    try {
      for (const item of items) {
        if (!pendingRef.current.some((entry) => entry.key === item.key)) continue;
        const controller = new AbortController();
        controllersRef.current.set(item.key, controller);
        setPending((current) =>
          current.map((entry) =>
            entry.key === item.key ? { ...entry, status: 'uploading' } : entry,
          ),
        );
        try {
          const photo = await api.uploadPhoto(tripId, item.file, {
            id: item.key,
            uploadBatchId: batchId,
            signal: controller.signal,
          });
          removePending(item.key, false);
          onUploaded(photo);
          onSelect(photo.id);
        } catch (caught) {
          removePending(item.key, false);
          if ((caught as Error).name !== 'AbortError') setError(translatedError(caught, t));
        } finally {
          controllersRef.current.delete(item.key);
        }
      }
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="travel-photo-upload">
      <div className="travel-photo-upload__head">
        <strong>{t('travel.photo.selectImages')}</strong>
        <div className="travel-photo-upload__actions">
          {pending.length > 0 && (
            <Button size="sm" variant="text" onClick={cancelPending}>
              {t('travel.photo.cancelSelection')}
            </Button>
          )}
          <Button
            size="sm"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
          >
            {t(processing ? 'travel.photo.uploading' : 'travel.photo.addImages')}
          </Button>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={MEMO_IMAGE_MIME_TYPES.join(',')}
        className="travel-photo-upload__input"
        onChange={(event) => void handleFiles(event.target.files)}
        aria-label={t('travel.photo.addImages')}
      />
      {pending.length > 0 && (
        <div className="travel-photo-upload__pending">
          {pending.map((item) => (
            <div key={item.key} className="travel-photo-upload__item">
              <img src={item.previewUrl} alt={item.file.name} />
              <span>{t(`travel.photo.${item.status}`)}</span>
              <button
                type="button"
                aria-label={t('travel.photo.removeSelection')}
                onClick={() => removePending(item.key)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
    </div>
  );
}
