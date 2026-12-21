import { useTranslation } from 'react-i18next';
import type { TravelViewMode, ScheduleEntry } from '../utils/schedule';
import {
  scheduleActualTime,
  schedulePlannedTime,
  scheduleSubtitle,
  scheduleTitle,
  scheduleTypeLabel,
} from '../utils/schedule-labels';

interface ScheduleRowProps {
  entry: ScheduleEntry;
  mode: TravelViewMode;
  selected: boolean;
  onSelect: (entry: ScheduleEntry) => void;
}

/** One row in the B schedule table. Selection opens the inspector. */
export default function ScheduleRow({ entry, mode, selected, onSelect }: ScheduleRowProps) {
  const { t, i18n } = useTranslation();
  const planned = schedulePlannedTime(entry, t, i18n.language);
  const actual = scheduleActualTime(entry, t, i18n.language);
  const fallback = mode === 'recall' && entry.fallback;
  return (
    <tr className={`travel-schedule-row${selected ? ' travel-schedule-row--selected' : ''}`}>
      <td>
        <button
          type="button"
          className="travel-schedule-item"
          aria-pressed={selected}
          onClick={() => onSelect(entry)}
        >
          <span className={`travel-kind travel-kind--${entry.kind}`} aria-hidden>
            {t(`travel.item.symbol.${entry.kind}`)}
          </span>
          <span className="travel-schedule-item__text">
            <strong>{scheduleTitle(entry)}</strong>
            <small>
              {scheduleTypeLabel(entry, t)}
              {scheduleSubtitle(entry, t) ? ` · ${scheduleSubtitle(entry, t)}` : ''}
            </small>
          </span>
        </button>
      </td>
      <td>
        <span className={planned ? 'travel-schedule-time' : 'travel-schedule-time travel-schedule-time--empty'}>
          {planned ?? t('travel.transport.notRecorded')}
        </span>
      </td>
      <td>
        {actual ? (
          <span className="travel-schedule-time">{actual}</span>
        ) : fallback && planned ? (
          <span className="travel-schedule-time travel-schedule-time--fallback">
            {planned} · {t('travel.schedule.fallback')}
          </span>
        ) : (
          <span className="travel-schedule-time travel-schedule-time--empty">
            {t('travel.transport.notRecorded')}
          </span>
        )}
      </td>
    </tr>
  );
}
