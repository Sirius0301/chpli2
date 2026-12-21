import { useTranslation } from 'react-i18next';
import { Button, Tabs } from '@chpli2/ui';
import type { TripDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import type { TravelViewMode } from '../utils/schedule';
import StatusBadge from './StatusBadge';

interface TripHeaderProps {
  trip: TripDto;
  onBack: () => void;
  viewMode: TravelViewMode;
  onViewModeChange: (mode: TravelViewMode) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** Header for the I0 route editor. */
export default function TripHeader({
  trip,
  onBack,
  viewMode,
  onViewModeChange,
  onEdit,
  onDelete,
}: TripHeaderProps) {
  const { t, i18n } = useTranslation();
  const dates = `${formatDateKey(trip.startDate, i18n.language)} – ${formatDateKey(
    trip.endDate,
    i18n.language,
  )}`;
  const travelers = trip.travelers.length > 0 ? ` · ${trip.travelers.join(' · ')}` : '';
  return (
    <header className="travel-trip-header">
      <div className="travel-trip-header__main">
        <Button
          variant="text"
          size="sm"
          aria-label={t('trip.back')}
          onClick={onBack}
          className="travel-back"
        >
          ←
        </Button>
        <div>
          <p className="travel-eyebrow">{t('travel.trip.editorEyebrow')}</p>
          <div className="travel-trip-header__title">
            <h1>{trip.title}</h1>
            <StatusBadge status={trip.status} />
          </div>
          <p className="travel-trip-header__meta">
            {dates} · {t('travel.trip.days', { count: trip.dayCount })}
            {travelers}
          </p>
        </div>
      </div>
      <div className="travel-trip-header__actions">
        <Tabs<TravelViewMode>
          variant="pill"
          size="sm"
          items={[
            { value: 'plan', label: t('travel.view.plan') },
            { value: 'recall', label: t('travel.view.recall') },
          ]}
          value={viewMode}
          onChange={onViewModeChange}
          ariaLabel={t('travel.view.label')}
        />
        <Button size="sm" onClick={onEdit}>
          {t('travel.editTrip')}
        </Button>
        <Button size="sm" variant="danger" onClick={onDelete}>
          {t('travel.deleteTrip')}
        </Button>
      </div>
    </header>
  );
}
