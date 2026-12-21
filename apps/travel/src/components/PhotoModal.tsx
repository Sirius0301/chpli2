import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal } from '@chpli2/ui';
import type { PhotoDto, TripDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';
import { usePhotoUrls } from '../utils/usePhotoUrls';
import ConfirmDialog from './ConfirmDialog';
import PhotoEditForm from './PhotoEditForm';
import PhotoUploadQueue from './PhotoUploadQueue';

interface PhotoModalProps {
  trip: TripDto;
  onClose: () => void;
}

/** Photo manager: queued upload, thumbnail selection, metadata editing and guarded delete. */
export default function PhotoModal({ trip, onClose }: PhotoModalProps) {
  const { t } = useTranslation();
  const [photos, setPhotos] = useState<PhotoDto[]>(trip.photos);
  const [selectedId, setSelectedId] = useState<string | null>(trip.photos[0]?.id ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urls = usePhotoUrls(photos.map((photo) => photo.id));
  const selected = photos.find((photo) => photo.id === selectedId) ?? null;
  const selectedIndex = photos.findIndex((photo) => photo.id === selectedId);

  const handleUploaded = (photo: PhotoDto) => {
    setPhotos((current) => [photo, ...current]);
  };

  const handleSaved = (updated: PhotoDto) => {
    setPhotos((current) =>
      current.map((photo) =>
        photo.id === updated.id
          ? updated
          : updated.isCover
            ? { ...photo, isCover: false }
            : photo,
      ),
    );
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await api.deletePhoto(selectedId);
      const next = photos.filter((photo) => photo.id !== selectedId);
      setPhotos(next);
      setSelectedId(next[0]?.id ?? null);
      setConfirmDelete(false);
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('travel.photo.title')}
      closeLabel={t('travel.close')}
      width={920}
      footer={
        <Button onClick={onClose} disabled={busy}>
          {t('travel.close')}
        </Button>
      }
    >
      <div className="travel-photo-modal">
        {error && <Alert tone="danger">{error}</Alert>}
        <PhotoUploadQueue tripId={trip.id} onUploaded={handleUploaded} onSelect={setSelectedId} />
        {photos.length === 0 ? (
          <p className="travel-empty travel-empty--compact">{t('travel.photo.empty')}</p>
        ) : (
          <>
            <div className="travel-photo-count">
              {t('travel.photo.currentSelection', {
                current: selectedIndex + 1,
                total: photos.length,
              })}
            </div>
            <div className="travel-photo-grid">
              {photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  className={`travel-photo-grid__item${
                    photo.id === selectedId ? ' travel-photo-grid__item--active' : ''
                  }`}
                  onClick={() => setSelectedId(photo.id)}
                  aria-pressed={photo.id === selectedId}
                  aria-label={t('travel.photo.selectNamed', { name: photo.fileName })}
                >
                  {urls[photo.id] ? (
                    <img src={urls[photo.id]} alt={photo.caption ?? photo.fileName} />
                  ) : (
                    <span className="travel-photo-placeholder">{photo.fileName}</span>
                  )}
                  {photo.isCover && (
                    <span className="travel-photo-grid__badge">{t('travel.photo.cover')}</span>
                  )}
                </button>
              ))}
            </div>
            {selected && (
              <PhotoEditForm
                key={selected.id}
                photo={selected}
                trip={trip}
                onSaved={handleSaved}
                onDelete={() => setConfirmDelete(true)}
              />
            )}
          </>
        )}
      </div>
      {confirmDelete && selected && (
        <ConfirmDialog
          title={t('travel.photo.deleteTitle')}
          message={t('travel.photo.deleteMessage')}
          confirmLabel={t('travel.delete')}
          cancelLabel={t('travel.cancel')}
          closeLabel={t('travel.close')}
          busy={busy}
          onConfirm={() => void handleDelete()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </Modal>
  );
}
