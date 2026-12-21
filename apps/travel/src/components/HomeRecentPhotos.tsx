import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { RecentPhotoDto } from '@chpli2/shared';
import PhotoCarousel from './PhotoCarousel';

interface HomeRecentPhotosProps {
  photos: RecentPhotoDto[];
  onOpen: (tripId: string) => void;
}

/** Recent photo carousel on the Travel home. */
export default function HomeRecentPhotos({ photos, onOpen }: HomeRecentPhotosProps) {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState<string | null>(photos[0]?.id ?? null);
  const selected = photos.find((photo) => photo.id === selectedId) ?? photos[0];
  if (!selected) return null;
  return (
    <section className="travel-card travel-recent-photos" aria-label={t('travel.photo.recent')}>
      <div className="travel-card__head">
        <h2 className="travel-card__title">{t('travel.photo.recent')}</h2>
        <span className="travel-photo-count">{t('travel.photo.recentSort')}</span>
      </div>
      <PhotoCarousel
        photos={photos}
        selectedId={selected.id}
        onSelect={setSelectedId}
        getLabel={(photo) => (photo as RecentPhotoDto).tripTitle}
      />
      <Button size="sm" variant="text" onClick={() => onOpen(selected.tripId)}>
        {t('travel.photo.openTrip')}
      </Button>
    </section>
  );
}
