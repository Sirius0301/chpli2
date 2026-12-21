import { useTranslation } from 'react-i18next';
import type { TransportDto } from '@chpli2/shared';
import { formatDateTimeInZone } from '../utils/datetime';
import type { TravelViewMode } from '../utils/schedule';

interface DisplayTransportCardProps {
  transport: TransportDto;
  mode: TravelViewMode;
}

function timeRange(
  transport: TransportDto,
  planned: boolean,
  language: string,
): string | null {
  const departure = planned ? transport.plannedDepartureAt : transport.actualDepartureAt;
  const arrival = planned ? transport.plannedArrivalAt : transport.actualArrivalAt;
  if (!departure && !arrival) return null;
  const start = departure
    ? formatDateTimeInZone(
        departure,
        language,
        transport.originTimezone ?? transport.origin.timezone,
      )
    : '—';
  const end = arrival
    ? formatDateTimeInZone(
        arrival,
        language,
        transport.destinationTimezone ?? transport.destination.timezone,
      )
    : '—';
  return `${start} → ${end}`;
}

/** Read-only transport summary used in the display's Stay/Transport tab. */
export default function DisplayTransportCard({ transport, mode }: DisplayTransportCardProps) {
  const { t, i18n } = useTranslation();
  const planned = timeRange(transport, true, i18n.language);
  const actual = timeRange(transport, false, i18n.language);
  const fallback = mode === 'recall' && !actual;
  return (
    <article className="travel-transport-card">
      <div className="travel-stay-card__head">
        <h3>
          {transport.origin.name} → {transport.destination.name}
        </h3>
        <span className="travel-mode">{t(`transport.mode.${transport.mode}`)}</span>
      </div>
      <p className="travel-stay-card__meta">
        {[transport.code, transport.bookingPlatform, transport.confirmationCode]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <dl className="travel-transport-card__times">
        <div>
          <dt>{t('transport.plannedLabel')}</dt>
          <dd>{planned ?? t('travel.transport.notRecorded')}</dd>
        </div>
        <div>
          <dt>{t('transport.actualLabel')}</dt>
          <dd>
            {actual ??
              (fallback && planned
                ? `${planned} · ${t('travel.schedule.fallback')}`
                : t('travel.transport.notRecorded'))}
          </dd>
        </div>
      </dl>
      {transport.calendarSync && (
        <span className="travel-sync-badge">{t(`transport.sync.${transport.calendarSync.status}`)}</span>
      )}
    </article>
  );
}
