import { useId, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@chpli2/ui';
import {
  isValidTimezone,
  isActualTimeOrderValid,
  isPlannedTimeOrderValid,
  ROUTE_LEVELS,
  TRANSPORT_MODES,
  validateRoute,
  type RouteLevel,
  type TransportDto,
  type TransportMode,
  type TripDto,
} from '@chpli2/shared';
import { api } from '../api';
import {
  browserTimeZone,
  isoToWallInput,
  wallInputToIso,
} from '../utils/datetime';
import { translatedError } from '../utils/errors';

interface TransportModalProps {
  trip: TripDto;
  transport?: TransportDto;
  onClose: () => void;
  onSaved: () => void;
}

/** Add/edit a same-level transport segment with endpoint timezones. */
export default function TransportModal({ trip, transport, onClose, onSaved }: TransportModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const initialOriginTz =
    transport?.originTimezone ?? transport?.origin.timezone ?? browserTimeZone();
  const initialDestinationTz =
    transport?.destinationTimezone ?? transport?.destination.timezone ?? browserTimeZone();
  const [mode, setMode] = useState<TransportMode>(transport?.mode ?? 'TRAIN');
  const [code, setCode] = useState(transport?.code ?? '');
  const [level, setLevel] = useState<RouteLevel>(transport?.origin.level ?? 'CITY');
  const [originId, setOriginId] = useState(transport?.origin.id ?? '');
  const [destinationId, setDestinationId] = useState(transport?.destination.id ?? '');
  const [originTimezone, setOriginTimezone] = useState(initialOriginTz);
  const [destinationTimezone, setDestinationTimezone] = useState(initialDestinationTz);
  const [plannedDeparture, setPlannedDeparture] = useState(
    isoToWallInput(transport?.plannedDepartureAt, initialOriginTz),
  );
  const [plannedArrival, setPlannedArrival] = useState(
    isoToWallInput(transport?.plannedArrivalAt, initialDestinationTz),
  );
  const [actualDeparture, setActualDeparture] = useState(
    isoToWallInput(transport?.actualDepartureAt, initialOriginTz),
  );
  const [actualArrival, setActualArrival] = useState(
    isoToWallInput(transport?.actualArrivalAt, initialDestinationTz),
  );
  const [bookingPlatform, setBookingPlatform] = useState(transport?.bookingPlatform ?? '');
  const [confirmationCode, setConfirmationCode] = useState(transport?.confirmationCode ?? '');
  const [notes, setNotes] = useState(transport?.notes ?? '');
  const [syncToCalendar, setSyncToCalendar] = useState(
    transport?.syncToCalendar ?? trip.status !== 'ENDED',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const places = useMemo(
    () => trip.places.filter((place) => place.level === level),
    [level, trip.places],
  );
  const originPlace = trip.places.find((place) => place.id === originId);
  const destinationPlace = trip.places.find((place) => place.id === destinationId);
  const originTz = originTimezone.trim() || browserTimeZone();
  const destinationTz = destinationTimezone.trim() || browserTimeZone();

  const routeResult =
    originPlace && destinationPlace
      ? validateRoute(
          { level: originPlace.level, id: originPlace.id },
          { level: destinationPlace.level, id: destinationPlace.id },
          {
            originCityId: originPlace.level === 'LOCATION' ? originPlace.parentId ?? undefined : undefined,
            destinationCityId:
              destinationPlace.level === 'LOCATION' ? destinationPlace.parentId ?? undefined : undefined,
          },
        )
      : null;

  const plannedDepartureIso = wallInputToIso(plannedDeparture, originTz);
  const plannedArrivalIso = wallInputToIso(plannedArrival, destinationTz);
  const actualDepartureIso = wallInputToIso(actualDeparture, originTz);
  const actualArrivalIso = wallInputToIso(actualArrival, destinationTz);
  const timezonesValid = isValidTimezone(originTz) && isValidTimezone(destinationTz);
  const timesConvertible =
    (!plannedDeparture || plannedDepartureIso !== null) &&
    (!plannedArrival || plannedArrivalIso !== null) &&
    (!actualDeparture || actualDepartureIso !== null) &&
    (!actualArrival || actualArrivalIso !== null);
  const timeOrderValid =
    isPlannedTimeOrderValid(plannedDepartureIso, plannedArrivalIso) &&
    isActualTimeOrderValid(actualDepartureIso, actualArrivalIso);
  const endpointsComplete = Boolean(originPlace && destinationPlace);
  const canSubmit =
    !submitting &&
    endpointsComplete &&
    routeResult?.ok === true &&
    timezonesValid &&
    timesConvertible &&
    timeOrderValid;

  const handleLevelChange = (nextLevel: RouteLevel) => {
    setLevel(nextLevel);
    setOriginId('');
    setDestinationId('');
  };

  const handleOriginChange = (id: string) => {
    setOriginId(id);
    const place = trip.places.find((item) => item.id === id);
    if (place?.timezone) setOriginTimezone(place.timezone);
  };

  const handleDestinationChange = (id: string) => {
    setDestinationId(id);
    const place = trip.places.find((item) => item.id === id);
    if (place?.timezone) setDestinationTimezone(place.timezone);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !originPlace || !destinationPlace) return;
    setSubmitting(true);
    setError(null);
    const body = {
      mode,
      code: code.trim() || null,
      origin: { level: originPlace.level, id: originPlace.id },
      destination: { level: destinationPlace.level, id: destinationPlace.id },
      plannedDepartureAt: plannedDepartureIso,
      plannedArrivalAt: plannedArrivalIso,
      actualDepartureAt: actualDepartureIso,
      actualArrivalAt: actualArrivalIso,
      originTimezone: originTz,
      destinationTimezone: destinationTz,
      bookingPlatform: bookingPlatform.trim() || null,
      confirmationCode: confirmationCode.trim() || null,
      notes: notes.trim() || null,
      syncToCalendar,
    };
    try {
      if (transport) await api.updateTransport(transport.id, body);
      else await api.createTransport(trip.id, body);
      onSaved();
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t(transport ? 'transport.editTitle' : 'transport.addTitle')}
      closeLabel={t('travel.close')}
      width={640}
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            {t('travel.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={!canSubmit}>
            {t(
              submitting
                ? 'transport.submitting'
                : transport
                  ? 'transport.submitEdit'
                  : 'transport.submitAdd',
            )}
          </Button>
        </>
      }
    >
      <form id={formId} className="travel-form" onSubmit={handleSubmit}>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="travel-form-grid">
          <Field label={t('transport.modeLabel')}>
            <Select
              value={mode}
              onChange={(event) => setMode(event.target.value as TransportMode)}
            >
              {TRANSPORT_MODES.map((item) => (
                <option key={item} value={item}>
                  {t(`transport.mode.${item}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('travel.transport.code')}>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder={t('travel.transport.codePlaceholder')}
            />
          </Field>
        </div>
        <Field label={t('transport.levelLabel')}>
          <Select
            value={level}
            onChange={(event) => handleLevelChange(event.target.value as RouteLevel)}
          >
            {ROUTE_LEVELS.map((item) => (
              <option key={item} value={item}>
                {t(`transport.level.${item}`)}
              </option>
            ))}
          </Select>
        </Field>
        {places.length === 0 && (
          <Alert tone="warning">{t('travel.transport.noPlaces')}</Alert>
        )}
        <div className="travel-form-grid">
          <Field label={t('transport.origin')} required>
            <Select
              value={originId}
              onChange={(event) => handleOriginChange(event.target.value)}
              required
            >
              <option value="">{t('travel.transport.originPlaceholder')}</option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('transport.destination')} required>
            <Select
              value={destinationId}
              onChange={(event) => handleDestinationChange(event.target.value)}
              required
            >
              <option value="">{t('travel.transport.destinationPlaceholder')}</option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.transport.originTimezone')}>
            <Input
              value={originTimezone}
              onChange={(event) => setOriginTimezone(event.target.value)}
              placeholder={t('travel.transport.timezonePlaceholder')}
            />
          </Field>
          <Field label={t('travel.transport.destinationTimezone')}>
            <Input
              value={destinationTimezone}
              onChange={(event) => setDestinationTimezone(event.target.value)}
              placeholder={t('travel.transport.timezonePlaceholder')}
            />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('transport.plannedDeparture')}>
            <Input
              type="datetime-local"
              value={plannedDeparture}
              onChange={(event) => setPlannedDeparture(event.target.value)}
            />
          </Field>
          <Field label={t('transport.plannedArrival')}>
            <Input
              type="datetime-local"
              value={plannedArrival}
              onChange={(event) => setPlannedArrival(event.target.value)}
            />
          </Field>
          <Field label={t('transport.actualDeparture')}>
            <Input
              type="datetime-local"
              value={actualDeparture}
              onChange={(event) => setActualDeparture(event.target.value)}
            />
          </Field>
          <Field label={t('transport.actualArrival')}>
            <Input
              type="datetime-local"
              value={actualArrival}
              onChange={(event) => setActualArrival(event.target.value)}
            />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.transport.bookingPlatform')}>
            <Input
              value={bookingPlatform}
              onChange={(event) => setBookingPlatform(event.target.value)}
            />
          </Field>
          <Field label={t('travel.transport.confirmationCode')}>
            <Input
              value={confirmationCode}
              onChange={(event) => setConfirmationCode(event.target.value)}
            />
          </Field>
        </div>
        <Field label={t('travel.transport.notes')}>
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
        </Field>
        <label className="travel-check">
          <input
            type="checkbox"
            checked={syncToCalendar}
            onChange={(event) => setSyncToCalendar(event.target.checked)}
          />
          <span>{t('transport.syncToCalendar')}</span>
        </label>
        {!endpointsComplete && <p className="travel-form-hint">{t('travel.transport.endpointRequired')}</p>}
        {routeResult && !routeResult.ok && (
          <p className="travel-form-hint" role="alert">
            {t(`error.${routeResult.code}`)}
          </p>
        )}
        {!timezonesValid && (
          <p className="travel-form-hint" role="alert">
            {t('travel.transport.invalidTimezone')}
          </p>
        )}
        {!timesConvertible && (
          <p className="travel-form-hint" role="alert">
            {t('travel.transport.invalidTime')}
          </p>
        )}
        {!timeOrderValid && (
          <p className="travel-form-hint" role="alert">
            {t('error.TIME_ORDER_INVALID')}
          </p>
        )}
      </form>
    </Modal>
  );
}
