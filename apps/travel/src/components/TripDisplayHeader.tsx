import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { TripDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import type { TravelViewMode } from '../utils/schedule';
import StatusBadge from './StatusBadge';
import ViewModeTabs from './ViewModeTabs';

interface TripDisplayHeaderProps {
  trip: TripDto;
  mode: TravelViewMode;
  onModeChange: (mode: TravelViewMode) => void;
  onBack: () => void;
  onEdit: () => void;
}

/** Read-only display header, mirroring the B mock's title/meta and Plan/Recall actions. */
export default function TripDisplayHeader({
  trip,
  mode,
  onModeChange,
  onBack,
  onEdit,
}: TripDisplayHeaderProps) {
  const { t, i18n } = useTranslation();
  const dates = `${formatDateKey(trip.startDate, i18n.language)} – ${formatDateKey(
    trip.endDate,
    i18n.language,
  )}`;
  return (
    <header className="travel-trip-header">
      <div className="travel-trip-header__main">
        <Button variant="text" size="sm" aria-label={t('trip.back')} onClick={onBack} className="travel-back">
          ←
        </Button>
        <div>
          <p className="travel-eyebrow">{t('travel.display.eyebrow')}</p>
          <div className="travel-trip-header__title">
            <h1>{trip.title}</h1>
            <StatusBadge status={trip.status} />
          </div>
          <p className="travel-trip-header__meta">
            {dates} · {t('travel.trip.days', { count: trip.dayCount })}
            {trip.travelers.length > 0 ? ` · ${trip.travelers.join(' · ')}` : ''}
          </p>
        </div>
      </div>
      <div className="travel-trip-header__actions">
        <ViewModeTabs mode={mode} onChange={onModeChange} />
        <Button size="sm" variant="primary" onClick={onEdit}>
          {t('travel.edit')}
        </Button>
      </div>
    </header>
  );
}
