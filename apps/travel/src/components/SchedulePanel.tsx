import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { TripDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import type { ScheduleEntry, TravelViewMode } from '../utils/schedule';
import { scheduleTitle } from '../utils/schedule-labels';
import ScheduleRow from './ScheduleRow';

interface SchedulePanelProps {
  trip: TripDto;
  entries: ScheduleEntry[];
  selectedDate: string;
  selectedKey: string | null;
  mode: TravelViewMode;
  onSelect: (entry: ScheduleEntry) => void;
  onAdd: () => void;
}

/** Center schedule for one trip day, plus optional undated notes. */
export default function SchedulePanel({
  trip,
  entries,
  selectedDate,
  selectedKey,
  mode,
  onSelect,
  onAdd,
}: SchedulePanelProps) {
  const { t, i18n } = useTranslation();
  const dayEntries = entries.filter((entry) => entry.effectiveDate === selectedDate);
  const undatedNotes = entries.filter((entry) => entry.kind === 'NOTE' && !entry.effectiveDate);
  const dayIndex = trip.days.findIndex((day) => day.date === selectedDate);
  const day = trip.days[dayIndex];
  return (
    <section className="travel-card travel-schedule" aria-label={t('travel.schedule.tab')}>
      <div className="travel-card__head">
        <div>
          <p className="travel-eyebrow">
            {t('travel.schedule.dayOf', {
              current: dayIndex + 1,
              total: trip.days.length,
            })}
          </p>
          <h2 className="travel-card__title">
            {formatDateKey(selectedDate, i18n.language)}
            {day?.title ? ` · ${day.title}` : ''}
          </h2>
        </div>
        <Button size="sm" variant="primary" onClick={onAdd}>
          {t('travel.schedule.addItem')}
        </Button>
      </div>
      {dayEntries.length === 0 ? (
        <p className="travel-empty travel-empty--compact">{t('travel.schedule.empty')}</p>
      ) : (
        <div className="travel-schedule-table-wrap">
          <table className="travel-schedule-table">
            <thead>
              <tr>
                <th scope="col">{t('travel.schedule.item')}</th>
                <th scope="col">{t('transport.plannedLabel')}</th>
                <th scope="col">{t('transport.actualLabel')}</th>
              </tr>
            </thead>
            <tbody>
              {dayEntries.map((entry) => (
                <ScheduleRow
                  key={entry.key}
                  entry={entry}
                  mode={mode}
                  selected={entry.key === selectedKey}
                  onSelect={onSelect}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {undatedNotes.length > 0 && (
        <div className="travel-undated-notes">
          <h3>{t('travel.schedule.undatedNotes')}</h3>
          {undatedNotes.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className="travel-schedule-note-button"
              aria-pressed={entry.key === selectedKey}
              onClick={() => onSelect(entry)}
            >
              {scheduleTitle(entry)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
