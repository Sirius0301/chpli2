import { useTranslation } from 'react-i18next';
import type { TripDto } from '@chpli2/shared';
import type { TravelViewMode } from '../utils/schedule';
import DisplayTransportCard from './DisplayTransportCard';
import StayCard from './StayCard';

interface DisplayStayTransportProps {
  trip: TripDto;
  mode: TravelViewMode;
}

/** Read-only Stay / Transport tab for I2. */
export default function DisplayStayTransport({ trip, mode }: DisplayStayTransportProps) {
  const { t } = useTranslation();
  return (
    <div className="travel-display-stay-transport">
      <section className="travel-card" aria-label={t('travel.overview.stays')}>
        <div className="travel-card__head">
          <h2 className="travel-card__title">{t('travel.overview.stays')}</h2>
        </div>
        {trip.stays.length === 0 ? (
          <p className="travel-empty travel-empty--compact">{t('travel.display.noStays')}</p>
        ) : (
          <div className="travel-display-card-grid">
            {trip.stays.map((stay) => (
              <StayCard key={stay.id} trip={trip} stay={stay} mode={mode} />
            ))}
          </div>
        )}
      </section>
      <section className="travel-card" aria-label={t('travel.display.transports')}>
        <div className="travel-card__head">
          <h2 className="travel-card__title">{t('travel.display.transports')}</h2>
        </div>
        {trip.transports.length === 0 ? (
          <p className="travel-empty travel-empty--compact">{t('travel.display.noTransports')}</p>
        ) : (
          <div className="travel-display-card-grid">
            {trip.transports.map((transport) => (
              <DisplayTransportCard key={transport.id} transport={transport} mode={mode} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
