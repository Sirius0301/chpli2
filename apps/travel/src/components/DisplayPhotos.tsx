import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TripDto } from '@chpli2/shared';
import PhotoCarousel from './PhotoCarousel';

interface DisplayPhotosProps {
  trip: TripDto;
}

/** Read-only photo album tab with the authenticated carousel. */
export default function DisplayPhotos({ trip }: DisplayPhotosProps) {
  const { t } = useTranslation();
  const photos = trip.photos.filter((photo) => !photo.hidden);
  const [selectedId, setSelectedId] = useState<string | null>(photos[0]?.id ?? null);
  return (
    <section className="travel-card" aria-label={t('travel.photo.album')}>
      <div className="travel-card__head">
        <h2 className="travel-card__title">{t('travel.photo.album')}</h2>
        <span className="travel-photo-count">
          {t('travel.photo.count', { count: photos.length })}
        </span>
      </div>
      {photos.length === 0 ? (
        <p className="travel-empty travel-empty--compact">{t('travel.photo.empty')}</p>
      ) : (
        <PhotoCarousel photos={photos} selectedId={selectedId} onSelect={setSelectedId} />
      )}
    </section>
  );
}
