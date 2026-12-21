import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PhotoDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import { usePhotoUrls } from '../utils/usePhotoUrls';

interface PhotoCarouselProps {
  photos: PhotoDto[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  getLabel?: (photo: PhotoDto) => string;
}

/** Authenticated image carousel with thumbnails, shared by home and display. */
export default function PhotoCarousel({
  photos,
  selectedId,
  onSelect,
  getLabel,
}: PhotoCarouselProps) {
  const { t, i18n } = useTranslation();
  const urls = usePhotoUrls(photos.map((photo) => photo.id));
  const [fallbackIndex, setFallbackIndex] = useState(0);
  if (photos.length === 0) return null;
  const selectedIndex = Math.max(
    0,
    photos.findIndex((photo) => photo.id === selectedId) >= 0
      ? photos.findIndex((photo) => photo.id === selectedId)
      : fallbackIndex,
  );
  const current = photos[selectedIndex]!;
  const label = getLabel?.(current) ?? current.caption ?? current.fileName;
  const move = (offset: number) => {
    const next = (selectedIndex + offset + photos.length) % photos.length;
    setFallbackIndex(next);
    onSelect(photos[next]!.id);
  };

  return (
    <div className="travel-photo-carousel">
      <div className="travel-photo-carousel__main">
        {urls[current.id] ? (
          <img src={urls[current.id]} alt={current.caption ?? current.fileName} />
        ) : (
          <span className="travel-photo-placeholder">{current.fileName}</span>
        )}
        <div className="travel-photo-carousel__caption">
          <strong>{label}</strong>
          {current.date && (
            <span>{formatDateKey(current.date, i18n.language)}</span>
          )}
        </div>
        {photos.length > 1 && (
          <>
            <button
              type="button"
              className="travel-photo-carousel__arrow travel-photo-carousel__arrow--prev"
              aria-label={t('travel.photo.previous')}
              onClick={() => move(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="travel-photo-carousel__arrow travel-photo-carousel__arrow--next"
              aria-label={t('travel.photo.next')}
              onClick={() => move(1)}
            >
              ›
            </button>
          </>
        )}
      </div>
      <div className="travel-photo-carousel__thumbs">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            className={`travel-photo-carousel__thumb${
              index === selectedIndex ? ' travel-photo-carousel__thumb--active' : ''
            }`}
            aria-label={t('travel.photo.select', {
              index: index + 1,
              total: photos.length,
            })}
            aria-pressed={index === selectedIndex}
            onClick={() => {
              setFallbackIndex(index);
              onSelect(photo.id);
            }}
          >
            {urls[photo.id] ? (
              <img src={urls[photo.id]} alt={photo.caption ?? photo.fileName} />
            ) : (
              <span>{photo.fileName}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
