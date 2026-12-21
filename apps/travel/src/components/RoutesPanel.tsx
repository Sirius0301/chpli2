import { useTranslation } from 'react-i18next';
import { Button } from '@chpli2/ui';
import type { TransportDto } from '@chpli2/shared';
import { formatDateTimeInZone } from '../utils/datetime';

interface RoutesPanelProps {
  transports: TransportDto[];
  onAdd: () => void;
  onEdit: (transport: TransportDto) => void;
  onDelete: (transport: TransportDto) => void;
}

interface TimeCellProps {
  departureAt: string | null;
  arrivalAt: string | null;
  departureZone: string | null | undefined;
  arrivalZone: string | null | undefined;
  language: string;
  emptyLabel: string;
}

function TimeCell({
  departureAt,
  arrivalAt,
  departureZone,
  arrivalZone,
  language,
  emptyLabel,
}: TimeCellProps) {
  if (!departureAt && !arrivalAt) {
    return <span className="travel-route-time travel-route-time--empty">{emptyLabel}</span>;
  }
  const departure = departureAt
    ? formatDateTimeInZone(departureAt, language, departureZone)
    : '—';
  const arrival = arrivalAt
    ? formatDateTimeInZone(arrivalAt, language, arrivalZone)
    : '—';
  return (
    <div className="travel-route-time">
      <span>{departure}</span>
      <span className="travel-route-time__arrow">→</span>
      <span>{arrival}</span>
    </div>
  );
}

interface RouteRowProps {
  transport: TransportDto;
  onEdit: (transport: TransportDto) => void;
  onDelete: (transport: TransportDto) => void;
}

function RouteRow({ transport, onEdit, onDelete }: RouteRowProps) {
  const { t, i18n } = useTranslation();
  const syncLabel = transport.calendarSync
    ? t(`transport.sync.${transport.calendarSync.status}`)
    : null;
  return (
    <tr className="travel-route-row">
      <td>
        <div className="travel-route-main">
          <div className="travel-route-main__tags">
            <span className="travel-mode">{t(`transport.mode.${transport.mode}`)}</span>
            {transport.code && <span className="travel-route-code">{transport.code}</span>}
          </div>
          <strong className="travel-route-main__name">
            {transport.origin.name} → {transport.destination.name}
          </strong>
          <div className="travel-route-main__badges">
            {syncLabel && <span className="travel-sync-badge">{syncLabel}</span>}
            {!transport.syncToCalendar && (
              <span className="travel-sync-badge travel-sync-badge--off">
                {t('travel.transport.syncOff')}
              </span>
            )}
          </div>
        </div>
      </td>
      <td>
        <TimeCell
          departureAt={transport.plannedDepartureAt}
          arrivalAt={transport.plannedArrivalAt}
          departureZone={transport.originTimezone ?? transport.origin.timezone}
          arrivalZone={transport.destinationTimezone ?? transport.destination.timezone}
          language={i18n.language}
          emptyLabel={t('travel.transport.notRecorded')}
        />
      </td>
      <td>
        <TimeCell
          departureAt={transport.actualDepartureAt}
          arrivalAt={transport.actualArrivalAt}
          departureZone={transport.originTimezone ?? transport.origin.timezone}
          arrivalZone={transport.destinationTimezone ?? transport.destination.timezone}
          language={i18n.language}
          emptyLabel={t('travel.transport.notRecorded')}
        />
      </td>
      <td>
        <div className="travel-route-actions">
          <Button
            size="sm"
            variant="text"
            aria-label={`${t('travel.edit')} ${transport.origin.name} → ${transport.destination.name}`}
            onClick={() => onEdit(transport)}
          >
            {t('travel.edit')}
          </Button>
          <Button
            size="sm"
            variant="text"
            className="travel-text-danger"
            aria-label={`${t('travel.delete')} ${transport.origin.name} → ${transport.destination.name}`}
            onClick={() => onDelete(transport)}
          >
            {t('travel.delete')}
          </Button>
        </div>
      </td>
    </tr>
  );
}

/** Route list for the I0 editor: planned and actual times side by side. */
export default function RoutesPanel({
  transports,
  onAdd,
  onEdit,
  onDelete,
}: RoutesPanelProps) {
  const { t } = useTranslation();
  return (
    <section className="travel-card travel-routes" aria-label={t('travel.trip.routes')}>
      <div className="travel-card__head">
        <div>
          <h2 className="travel-card__title">{t('travel.trip.routes')}</h2>
          <p className="travel-card__sub">{t('travel.trip.routeHint')}</p>
        </div>
        <Button size="sm" variant="primary" onClick={onAdd}>
          {t('travel.trip.addRoute')}
        </Button>
      </div>
      {transports.length === 0 ? (
        <p className="travel-empty travel-empty--compact">{t('travel.trip.noRoutes')}</p>
      ) : (
        <div className="travel-route-table-wrap">
          <table className="travel-route-table">
            <thead>
              <tr>
                <th scope="col">{t('travel.route.item')}</th>
                <th scope="col">{t('transport.plannedLabel')}</th>
                <th scope="col">{t('transport.actualLabel')}</th>
                <th scope="col">
                  <span className="travel-sr-only">{t('travel.route.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {transports.map((transport) => (
                <RouteRow
                  key={transport.id}
                  transport={transport}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
