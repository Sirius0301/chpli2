import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { TripDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import type { ScheduleEntry, TravelViewMode } from '../utils/schedule';
import {
  scheduleActualTime,
  scheduleLocationId,
  scheduleNotes,
  schedulePlannedTime,
  scheduleRating,
  scheduleTitle,
  scheduleTypeLabel,
} from '../utils/schedule-labels';

interface ItemInspectorProps {
  trip: TripDto;
  entry: ScheduleEntry | null;
  mode: TravelViewMode;
  onEdit: (entry: ScheduleEntry) => void;
  onDelete: (entry: ScheduleEntry) => void;
}

/** Right column of the B editor: selected-entry summary and safe actions. */
export default function ItemInspector({
  trip,
  entry,
  mode,
  onEdit,
  onDelete,
}: ItemInspectorProps) {
  const { t, i18n } = useTranslation();
  if (!entry) {
    return (
      <aside className="travel-card travel-inspector" aria-label={t('travel.schedule.inspectorTitle')}>
        <h2 className="travel-card__title">{t('travel.schedule.inspectorTitle')}</h2>
        <p className="travel-empty travel-empty--compact">{t('travel.schedule.selectItem')}</p>
      </aside>
    );
  }
  const planned = schedulePlannedTime(entry, t, i18n.language);
  const actual = scheduleActualTime(entry, t, i18n.language);
  const placeId = scheduleLocationId(entry);
  const place = placeId ? trip.places.find((item) => item.id === placeId) : null;
  const notes = scheduleNotes(entry);
  const rating = scheduleRating(entry);
  return (
    <aside className="travel-card travel-inspector" aria-label={t('travel.schedule.inspectorTitle')}>
      <p className="travel-eyebrow">{t('travel.schedule.inspectorTitle')}</p>
      <div className="travel-inspector__heading">
        <span className={`travel-kind travel-kind--${entry.kind}`} aria-hidden>
          {t(`travel.item.symbol.${entry.kind}`)}
        </span>
        <div>
          <small>{scheduleTypeLabel(entry, t)}</small>
          <h2>{scheduleTitle(entry)}</h2>
        </div>
      </div>
      <dl className="travel-inspector__facts">
        <div>
          <dt>{t('transport.plannedLabel')}</dt>
          <dd>{planned ?? t('travel.transport.notRecorded')}</dd>
        </div>
        <div>
          <dt>{t('transport.actualLabel')}</dt>
          <dd>
            {actual ??
              (mode === 'recall' && entry.fallback && planned
                ? `${planned} · ${t('travel.schedule.fallback')}`
                : t('travel.transport.notRecorded'))}
          </dd>
        </div>
        {entry.plannedDate && (
          <div>
            <dt>{t('travel.inspector.plannedDate')}</dt>
            <dd>{formatDateKey(entry.plannedDate, i18n.language)}</dd>
          </div>
        )}
        {entry.actualDate && (
          <div>
            <dt>{t('travel.inspector.actualDate')}</dt>
            <dd>{formatDateKey(entry.actualDate, i18n.language)}</dd>
          </div>
        )}
        {place && (
          <div>
            <dt>{t('travel.entry.location')}</dt>
            <dd>{place.name}</dd>
          </div>
        )}
        {rating !== null && (
          <div>
            <dt>{t('travel.entry.rating')}</dt>
            <dd>{rating} / 5</dd>
          </div>
        )}
      </dl>
      {notes && <p className="travel-inspector__notes">{notes}</p>}
      <div className="travel-inspector__actions">
        <Button size="sm" onClick={() => onEdit(entry)}>
          {t('travel.edit')}
        </Button>
        <Button size="sm" variant="danger" onClick={() => onDelete(entry)}>
          {t('travel.delete')}
        </Button>
      </div>
    </aside>
  );
}
