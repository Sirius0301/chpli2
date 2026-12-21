import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TripSummaryDto } from '@chpli2/shared';

interface HomeStatsProps {
  trips: TripSummaryDto[];
}

/** Four top summary cards on the Travel home, derived from the server list. */
export default function HomeStats({ trips }: HomeStatsProps) {
  const { t } = useTranslation();
  const stats = useMemo(() => {
    const sumDays = (items: TripSummaryDto[]) =>
      items.reduce((total, trip) => total + trip.dayCount, 0);
    const planned = trips.filter((trip) => trip.status === 'PLANNED');
    const ongoing = trips.filter((trip) => trip.status === 'ONGOING');
    const ended = trips.filter((trip) => trip.status === 'ENDED');
    return {
      total: trips.length,
      planned: planned.length,
      ongoing: ongoing.length,
      ended: ended.length,
      plannedDays: sumDays(planned),
      endedDays: sumDays(ended),
    };
  }, [trips]);

  return (
    <div className="travel-stats">
      <article className="travel-stat">
        <span>{t('travel.stats.all')}</span>
        <strong>{stats.total}</strong>
        <small>{t('travel.stats.allHint', { planned: stats.planned, ended: stats.ended })}</small>
      </article>
      <article className="travel-stat">
        <span>{t('travel.stats.planned')}</span>
        <strong>{stats.planned}</strong>
        <small>{t('travel.stats.plannedHint', { days: stats.plannedDays })}</small>
      </article>
      <article className="travel-stat">
        <span>{t('travel.stats.ongoing')}</span>
        <strong>{stats.ongoing}</strong>
        <small>{t('travel.stats.ongoingHint')}</small>
      </article>
      <article className="travel-stat">
        <span>{t('travel.stats.ended')}</span>
        <strong>{stats.ended}</strong>
        <small>{t('travel.stats.endedHint', { days: stats.endedDays })}</small>
      </article>
    </div>
  );
}
