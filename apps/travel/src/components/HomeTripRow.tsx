import { useTranslation } from 'react-i18next';
import { Icon } from '@chpli2/ui';
import type { TripSummaryDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import { usePhotoUrls } from '../utils/usePhotoUrls';
import StatusBadge from './StatusBadge';

interface HomeTripRowProps {
  trip: TripSummaryDto;
  onOpen: (tripId: string) => void;
}

/** A clickable trip row in the B-style home list. */
export default function HomeTripRow({ trip, onOpen }: HomeTripRowProps) {
  const { t, i18n } = useTranslation();
  const dates = `${formatDateKey(trip.startDate, i18n.language)} – ${formatDateKey(
    trip.endDate,
    i18n.language,
  )}`;
  const urls = usePhotoUrls(trip.coverPhotoId ? [trip.coverPhotoId] : []);
  const coverUrl = trip.coverPhotoId ? urls[trip.coverPhotoId] : undefined;
  return (
    <button
      type="button"
      className="travel-trip-row"
      onClick={() => onOpen(trip.id)}
      aria-label={`${t('trip.open')} ${trip.title}`}
    >
      <span className="travel-trip-row__cover" aria-hidden>
        {coverUrl ? (
          <img
            className="travel-trip-row__cover-image"
            src={coverUrl}
            alt=""
            data-testid="travel-trip-cover"
          />
        ) : (
          <Icon name="travel" size={22} />
        )}
      </span>
      <span className="travel-trip-row__title">
        <strong>{trip.title}</strong>
        <span>
          {t('travel.tripCounts', {
            days: trip.dayCount,
            places: trip.placeCount,
            transports: trip.transportCount,
          })}
        </span>
      </span>
      <span className="travel-trip-row__date">{dates}</span>
      <StatusBadge status={trip.status} />
      <Icon name="arrow-right" size={16} className="travel-trip-row__arrow" />
    </button>
  );
}
