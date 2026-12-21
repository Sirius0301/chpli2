import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TripDayDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';

interface DayRailProps {
  days: TripDayDto[];
  selectedDate: string;
  counts: Record<string, number>;
  onSelect: (date: string) => void;
}

function weekdayLabel(dateKey: string, language: string): string {
  try {
    return new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' }).format(
      new Date(`${dateKey}T00:00:00.000Z`),
    );
  } catch {
    return '';
  }
}

/** Left rail of trip days, mirroring the B editor's D1/D2 list. */
export default function DayRail({ days, selectedDate, counts, onSelect }: DayRailProps) {
  const { t, i18n } = useTranslation();
  const dates = useMemo(() => days.map((day) => day.date), [days]);
  return (
    <nav className="travel-day-rail" aria-label={t('travel.schedule.dayRailLabel')}>
      <p className="travel-day-rail__title">{t('travel.schedule.dayRailTitle')}</p>
      <div className="travel-day-rail__list">
        {dates.map((date, index) => {
          const count = counts[date] ?? 0;
          return (
            <button
              key={date}
              type="button"
              className={`travel-day-button${selectedDate === date ? ' travel-day-button--active' : ''}`}
              aria-pressed={selectedDate === date}
              onClick={() => onSelect(date)}
            >
              <span className="travel-day-button__number">
                {t('travel.schedule.dayNumber', { number: index + 1 })}
              </span>
              <span className="travel-day-button__date">
                <strong>{weekdayLabel(date, i18n.language)}</strong>
                <small>{formatDateKey(date, i18n.language)}</small>
                {count > 0 && (
                  <small className="travel-day-button__count">
                    {t('travel.schedule.itemsCount', { count })}
                  </small>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
