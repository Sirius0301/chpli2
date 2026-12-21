import { useTranslation } from 'react-i18next';
import { Icon } from '@chpli2/ui';
import type { TripSummaryDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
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
  return (
    <button
      type="button"
      className="travel-trip-row"
      onClick={() => onOpen(trip.id)}
      aria-label={`${t('trip.open')} ${trip.title}`}
    >
      <span className="travel-trip-row__cover" aria-hidden>
        <Icon name="travel" size={22} />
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
