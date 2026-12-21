import { useTranslation } from 'react-i18next';
import type { TripDto } from '@chpli2/shared';

interface DisplayStatsProps {
  trip: TripDto;
}

/** Four summary cards at the top of the trip display overview. */
export default function DisplayStats({ trip }: DisplayStatsProps) {
  const { t } = useTranslation();
  const stats = [
    { key: 'days', label: t('travel.overview.days'), value: trip.dayCount },
    { key: 'places', label: t('travel.overview.places'), value: trip.placeCount },
    { key: 'stays', label: t('travel.overview.stays'), value: trip.stays.length },
    { key: 'transports', label: t('travel.overview.transports'), value: trip.transportCount },
  ];
  return (
    <div className="travel-stats travel-display-stats">
      {stats.map((stat) => (
        <article className="travel-stat" key={stat.key}>
          <span>{stat.label}</span>
          <strong>{stat.value}</strong>
        </article>
      ))}
    </div>
  );
}
