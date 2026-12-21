import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { TransportDto, TripDto } from '@chpli2/shared';
import { formatDateKey } from '../utils/datetime';
import type { ScheduleEntry } from '../utils/schedule';
import { scheduleTitle } from '../utils/schedule-labels';
import DisplayStats from './DisplayStats';
import StayCard from './StayCard';

interface DisplayOverviewProps {
  trip: TripDto;
  entries: ScheduleEntry[];
  mode: 'plan' | 'recall';
  onOpenDay: (date: string) => void;
  onOpenStayTransport: () => void;
}

function transportLine(transport: TransportDto, t: (key: string) => string): string {
  return `${t(`transport.mode.${transport.mode}`)} · ${transport.origin.name} → ${transport.destination.name}`;
}

/** Read-only overview: day summaries plus stay and transport side cards. */
export default function DisplayOverview({
  trip,
  entries,
  mode,
  onOpenDay,
  onOpenStayTransport,
}: DisplayOverviewProps) {
  const { t, i18n } = useTranslation();
  return (
    <div className="travel-display-overview">
      <DisplayStats trip={trip} />
      <div className="travel-display-overview__grid">
        <section className="travel-card" aria-label={t('travel.display.dayOverview')}>
          <div className="travel-card__head">
            <h2 className="travel-card__title">{t('travel.display.dayOverview')}</h2>
          </div>
          <div className="travel-day-summary-list">
            {trip.days.map((day, index) => {
              const items = entries.filter((entry) => entry.effectiveDate === day.date);
              return (
                <button
                  key={day.date}
                  type="button"
                  className="travel-day-summary"
                  onClick={() => onOpenDay(day.date)}
                >
                  <span className="travel-day-summary__index">
                    {t('travel.schedule.dayNumber', { number: index + 1 })}
                  </span>
                  <span className="travel-day-summary__date">
                    {formatDateKey(day.date, i18n.language)}
                  </span>
                  <span className="travel-day-summary__items">
                    {items.length > 0
                      ? items.map((entry) => scheduleTitle(entry)).join(' · ')
                      : '—'}
                  </span>
                  <span className="travel-day-summary__count">
                    {t('travel.schedule.itemsCount', { count: items.length })}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <aside className="travel-display-overview__aside">
          <section className="travel-card" aria-label={t('travel.overview.stays')}>
            <div className="travel-card__head">
              <h2 className="travel-card__title">{t('travel.overview.stays')}</h2>
            </div>
            {trip.stays.length === 0 ? (
              <p className="travel-empty travel-empty--compact">{t('travel.display.noStays')}</p>
            ) : (
              <div className="travel-stay-list">
                {trip.stays.map((stay) => (
                  <StayCard key={stay.id} trip={trip} stay={stay} mode={mode} compact />
                ))}
              </div>
            )}
          </section>
          <section className="travel-card" aria-label={t('travel.display.transports')}>
            <div className="travel-card__head">
              <h2 className="travel-card__title">{t('travel.display.transports')}</h2>
              <Button size="sm" variant="text" onClick={onOpenStayTransport}>
                {t('travel.display.openStayTransport')}
              </Button>
            </div>
            {trip.transports.length === 0 ? (
              <p className="travel-empty travel-empty--compact">{t('travel.display.noTransports')}</p>
            ) : (
              <ul className="travel-display-transport-list">
                {trip.transports.map((transport) => (
                  <li key={transport.id}>{transportLine(transport, t)}</li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
