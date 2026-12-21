import { useTranslation } from 'react-i18next';
import type { StayDto, TripDto } from '@chpli2/shared';
import { formatDateKey, nightsBetween } from '../utils/datetime';
import { effectiveStayRange, type TravelViewMode } from '../utils/schedule';

interface StayCardProps {
  trip: TripDto;
  stay: StayDto;
  mode: TravelViewMode;
  compact?: boolean;
}

/** Read-only stay card used by overview and the Stay/Transport display tab. */
export default function StayCard({ trip, stay, mode, compact = false }: StayCardProps) {
  const { t, i18n } = useTranslation();
  const range = effectiveStayRange(stay, mode);
  const nights = nightsBetween(range.start, range.end);
  const location = stay.locationPlaceId
    ? trip.places.find((place) => place.id === stay.locationPlaceId)?.name
    : null;
  return (
    <article className={`travel-stay-card${compact ? ' travel-stay-card--compact' : ''}`}>
      <div className="travel-stay-card__head">
        <h3>{stay.name}</h3>
        {stay.rating !== null && <span className="travel-stay-card__rating">{stay.rating} / 5</span>}
      </div>
      {!compact && (stay.roomType || location || stay.address) && (
        <p className="travel-stay-card__meta">
          {[stay.roomType, location, stay.address].filter(Boolean).join(' · ')}
        </p>
      )}
      <p className="travel-stay-card__dates">
        {formatDateKey(stay.checkInDate, i18n.language)} →{' '}
        {formatDateKey(stay.checkOutDate, i18n.language)} ·{' '}
        {t('travel.display.nights', { count: nightsBetween(stay.checkInDate, stay.checkOutDate) })}
      </p>
      {mode === 'recall' && (stay.actualCheckInDate || stay.actualCheckOutDate) && (
        <p className="travel-stay-card__actual">
          {t('transport.actualLabel')}: {formatDateKey(range.start, i18n.language)} →{' '}
          {formatDateKey(range.end, i18n.language)}
        </p>
      )}
      {mode === 'recall' && range.fallback && (
        <span className="travel-sync-badge travel-sync-badge--off">
          {t('travel.schedule.fallback')}
        </span>
      )}
    </article>
  );
}
