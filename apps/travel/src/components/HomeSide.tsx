import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { RecentPhotoDto, TripSummaryDto } from '@chpli2/shared';
import { formatDateKey, localDateKey } from '../utils/datetime';
import HomeRecentPhotos from './HomeRecentPhotos';

interface HomeSideProps {
  trips: TripSummaryDto[];
  recentPhotos: RecentPhotoDto[];
  onOpen: (tripId: string) => void;
}

/** Next-trip card plus derived overview numbers; no fake photos before I3. */
export default function HomeSide({ trips, recentPhotos, onOpen }: HomeSideProps) {
  const { t, i18n } = useTranslation();
  const today = localDateKey();
  const nextTrip = useMemo(() => {
    return (
      trips
        .filter(
          (trip) =>
            (trip.status === 'ONGOING' || trip.status === 'PLANNED') && trip.endDate >= today,
        )
        .sort((left, right) => {
          if (left.status !== right.status) return left.status === 'ONGOING' ? -1 : 1;
          return left.startDate.localeCompare(right.startDate);
        })[0] ?? null
    );
  }, [today, trips]);

  const overview = useMemo(
    () => ({
      trips: trips.length,
      days: trips.reduce((total, trip) => total + trip.dayCount, 0),
      places: trips.reduce((total, trip) => total + trip.placeCount, 0),
      transports: trips.reduce((total, trip) => total + trip.transportCount, 0),
      photos: trips.reduce((total, trip) => total + trip.photoCount, 0),
    }),
    [trips],
  );

  return (
    <aside className="travel-home-side">
      <section className="travel-next-card" aria-label={t('travel.nextTrip')}>
        <p className="travel-next-card__eyebrow">{t('travel.nextTrip')}</p>
        {nextTrip ? (
          <>
            <h2>{nextTrip.title}</h2>
            <p>
              {formatDateKey(nextTrip.startDate, i18n.language)} –{' '}
              {formatDateKey(nextTrip.endDate, i18n.language)} ·{' '}
              {t('travel.trip.days', { count: nextTrip.dayCount })}
            </p>
            <Button size="sm" onClick={() => onOpen(nextTrip.id)}>
              {t('travel.nextTripOpen')}
            </Button>
          </>
        ) : (
          <p>{t('travel.nextTripEmpty')}</p>
        )}
      </section>
      <section className="travel-card travel-overview" aria-label={t('travel.overview')}>
        <h2 className="travel-card__title">{t('travel.overview')}</h2>
        <dl className="travel-overview__list">
          <div>
            <dt>{t('travel.overview.trips')}</dt>
            <dd>{overview.trips}</dd>
          </div>
          <div>
            <dt>{t('travel.overview.days')}</dt>
            <dd>{overview.days}</dd>
          </div>
          <div>
            <dt>{t('travel.overview.places')}</dt>
            <dd>{overview.places}</dd>
          </div>
          <div>
            <dt>{t('travel.overview.transports')}</dt>
            <dd>{overview.transports}</dd>
          </div>
          <div>
            <dt>{t('travel.overview.photos')}</dt>
            <dd>{overview.photos}</dd>
          </div>
        </dl>
      </section>
      <HomeRecentPhotos photos={recentPhotos} onOpen={onOpen} />
    </aside>
  );
}
