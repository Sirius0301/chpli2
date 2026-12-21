import { useTranslation } from 'react-i18next';
import type { TripDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import {
  isStayActiveOn,
  type ScheduleEntry,
  type TravelViewMode,
} from '../utils/schedule';
import { scheduleNotes, scheduleTitle } from '../utils/schedule-labels';
import DayRail from './DayRail';
import DisplayScheduleLine from './DisplayScheduleLine';
import StayCard from './StayCard';

interface DisplayScheduleProps {
  trip: TripDto;
  entries: ScheduleEntry[];
  selectedDate: string;
  mode: TravelViewMode;
  onSelectDay: (date: string) => void;
}

/** Read-only day timeline with the selected day's stay and notes aside. */
export default function DisplaySchedule({
  trip,
  entries,
  selectedDate,
  mode,
  onSelectDay,
}: DisplayScheduleProps) {
  const { t, i18n } = useTranslation();
  const dayEntries = entries.filter((entry) => entry.effectiveDate === selectedDate);
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.effectiveDate) counts[entry.effectiveDate] = (counts[entry.effectiveDate] ?? 0) + 1;
  }
  const dayIndex = trip.days.findIndex((day) => day.date === selectedDate);
  const day = trip.days[dayIndex];
  const activeStays = trip.stays.filter((stay) => isStayActiveOn(stay, selectedDate, mode));
  const dayNotes = entries.filter(
    (entry) => entry.kind === 'NOTE' && entry.effectiveDate === selectedDate,
  );

  return (
    <div className="travel-display-schedule-grid">
      <DayRail days={trip.days} selectedDate={selectedDate} counts={counts} onSelect={onSelectDay} />
      <section className="travel-card" aria-label={t('travel.schedule.tab')}>
        <div className="travel-card__head">
          <div>
            <p className="travel-eyebrow">
              {t('travel.schedule.dayOf', { current: dayIndex + 1, total: trip.days.length })}
            </p>
            <h2 className="travel-card__title">
              {formatDateKey(selectedDate, i18n.language)}
              {day?.title ? ` · ${day.title}` : ''}
            </h2>
          </div>
        </div>
        {dayEntries.length === 0 ? (
          <p className="travel-empty travel-empty--compact">{t('travel.schedule.empty')}</p>
        ) : (
          <div className="travel-timeline">
            {dayEntries.map((entry) => (
              <DisplayScheduleLine key={entry.key} entry={entry} mode={mode} />
            ))}
          </div>
        )}
      </section>
      <aside className="travel-display-schedule-aside">
        <section className="travel-card" aria-label={t('travel.display.todayStay')}>
          <h2 className="travel-card__title">{t('travel.display.todayStay')}</h2>
          {activeStays.length === 0 ? (
            <p className="travel-empty travel-empty--compact">{t('travel.display.noStayToday')}</p>
          ) : (
            <div className="travel-stay-list">
              {activeStays.map((stay) => (
                <StayCard key={stay.id} trip={trip} stay={stay} mode={mode} compact />
              ))}
            </div>
          )}
        </section>
        <section className="travel-card" aria-label={t('travel.display.dayNotes')}>
          <h2 className="travel-card__title">{t('travel.display.dayNotes')}</h2>
          {dayNotes.length === 0 ? (
            <p className="travel-empty travel-empty--compact">{t('travel.display.noDayNotes')}</p>
          ) : (
            <div className="travel-display-note-list">
              {dayNotes.map((entry) => (
                <article key={entry.key}>
                  <h3>{scheduleTitle(entry)}</h3>
                  <p>{scheduleNotes(entry)?.slice(0, 240)}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
