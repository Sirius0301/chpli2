import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@chpli2/ui';
import type { StayDto, TripDto } from '@chpli2/shared';
import { api } from '../api';
import { addDaysToDateKey } from '../utils/datetime';
import { translatedError } from '../utils/errors';
import { optionalNumber } from '../utils/form';

interface StayModalProps {
  trip: TripDto;
  stay?: StayDto;
  defaultDate?: string;
  onClose: () => void;
  onSaved: () => void;
}

function defaultStayDates(trip: TripDto, selected: string | undefined): [string, string] {
  const preferred = selected ?? trip.startDate;
  const checkIn =
    preferred >= trip.startDate && preferred < trip.endDate ? preferred : trip.startDate;
  const checkOut =
    addDaysToDateKey(checkIn, 1) <= trip.endDate ? addDaysToDateKey(checkIn, 1) : trip.endDate;
  return [checkIn, checkOut];
}

/** Add/edit a stay. Actual check-in/out stay separate from planned dates. */
export default function StayModal({ trip, stay, defaultDate, onClose, onSaved }: StayModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const [initialIn, initialOut] = defaultStayDates(trip, defaultDate);
  const [name, setName] = useState(stay?.name ?? '');
  const [locationPlaceId, setLocationPlaceId] = useState(stay?.locationPlaceId ?? '');
  const [address, setAddress] = useState(stay?.address ?? '');
  const [checkInDate, setCheckInDate] = useState(stay?.checkInDate ?? initialIn);
  const [checkOutDate, setCheckOutDate] = useState(stay?.checkOutDate ?? initialOut);
  const [roomType, setRoomType] = useState(stay?.roomType ?? '');
  const [bookingPlatform, setBookingPlatform] = useState(stay?.bookingPlatform ?? '');
  const [confirmationCode, setConfirmationCode] = useState(stay?.confirmationCode ?? '');
  const [bookingUrl, setBookingUrl] = useState(stay?.bookingUrl ?? '');
  const [cancellationPolicy, setCancellationPolicy] = useState(stay?.cancellationPolicy ?? '');
  const [actualCheckInDate, setActualCheckInDate] = useState(stay?.actualCheckInDate ?? '');
  const [actualCheckOutDate, setActualCheckOutDate] = useState(stay?.actualCheckOutDate ?? '');
  const [rating, setRating] = useState(stay?.rating?.toString() ?? '');
  const [notes, setNotes] = useState(stay?.notes ?? '');
  const [actualNotes, setActualNotes] = useState(stay?.actualNotes ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(t('travel.entry.titleRequired'));
      return;
    }
    if (checkOutDate <= checkInDate) {
      setError(t('travel.stay.dateOrderRequired'));
      return;
    }
    setSubmitting(true);
    setError(null);
    const payload = {
      name: name.trim(),
      locationPlaceId: locationPlaceId || null,
      address: address.trim() || null,
      checkInDate,
      checkOutDate,
      roomType: roomType.trim() || null,
      bookingPlatform: bookingPlatform.trim() || null,
      confirmationCode: confirmationCode.trim() || null,
      bookingUrl: bookingUrl.trim() || null,
      cancellationPolicy: cancellationPolicy.trim() || null,
      actualCheckInDate: actualCheckInDate || null,
      actualCheckOutDate: actualCheckOutDate || null,
      rating: optionalNumber(rating),
      notes: notes.trim() || null,
      actualNotes: actualNotes.trim() || null,
    };
    try {
      if (stay) await api.updateStay(stay.id, payload);
      else await api.createStay(trip.id, payload);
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
      title={t(stay ? 'travel.stay.editTitle' : 'travel.stay.addTitle')}
      closeLabel={t('travel.close')}
      width={760}
      footer={
        <>
          <Button onClick={onClose} disabled={submitting}>
            {t('travel.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={submitting}>
            {t(submitting ? 'travel.saving' : 'travel.save')}
          </Button>
        </>
      }
    >
      <form id={formId} className="travel-form" onSubmit={handleSubmit}>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="travel-form-grid">
          <Field label={t('travel.stay.name')} required>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={200}
              required
            />
          </Field>
          <Field label={t('travel.stay.roomType')}>
            <Input value={roomType} onChange={(event) => setRoomType(event.target.value)} />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.entry.location')}>
            <Select
              value={locationPlaceId}
              onChange={(event) => setLocationPlaceId(event.target.value)}
            >
              <option value="">{t('travel.entry.noLocation')}</option>
              {trip.places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('travel.stay.address')}>
            <Input value={address} onChange={(event) => setAddress(event.target.value)} />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.stay.checkInDate')} required>
            <Input
              type="date"
              value={checkInDate}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setCheckInDate(event.target.value)}
              required
            />
          </Field>
          <Field label={t('travel.stay.checkOutDate')} required>
            <Input
              type="date"
              value={checkOutDate}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setCheckOutDate(event.target.value)}
              required
            />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.stay.bookingPlatform')}>
            <Input
              value={bookingPlatform}
              onChange={(event) => setBookingPlatform(event.target.value)}
            />
          </Field>
          <Field label={t('travel.stay.confirmationCode')}>
            <Input
              value={confirmationCode}
              onChange={(event) => setConfirmationCode(event.target.value)}
            />
          </Field>
          <Field label={t('travel.entry.bookingUrl')}>
            <Input value={bookingUrl} onChange={(event) => setBookingUrl(event.target.value)} />
          </Field>
          <Field label={t('travel.stay.cancellationPolicy')}>
            <Input
              value={cancellationPolicy}
              onChange={(event) => setCancellationPolicy(event.target.value)}
            />
          </Field>
        </div>
        <Field label={t('travel.entry.notes')}>
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
        </Field>

        <div className="travel-form-section">
          <h3>{t('travel.entry.actualSection')}</h3>
          <p>{t('travel.entry.actualHint')}</p>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.stay.actualCheckInDate')}>
            <Input
              type="date"
              value={actualCheckInDate}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setActualCheckInDate(event.target.value)}
            />
          </Field>
          <Field label={t('travel.stay.actualCheckOutDate')}>
            <Input
              type="date"
              value={actualCheckOutDate}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setActualCheckOutDate(event.target.value)}
            />
          </Field>
          <Field label={t('travel.entry.rating')}>
            <Input
              type="number"
              min={0}
              max={5}
              step={0.5}
              value={rating}
              onChange={(event) => setRating(event.target.value)}
            />
          </Field>
        </div>
        <Field label={t('travel.entry.actualNotes')}>
          <Textarea
            value={actualNotes}
            onChange={(event) => setActualNotes(event.target.value)}
            rows={2}
          />
        </Field>
      </form>
    </Modal>
  );
}
