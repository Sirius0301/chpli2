import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@chpli2/ui';
import {
  TRIP_TIME_SLOTS,
  type ActivityDto,
  type TripDto,
  type TripTimeSlot,
} from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';
import { joinList, optionalInt, optionalNumber, splitList } from '../utils/form';

interface ActivityModalProps {
  trip: TripDto;
  activity?: ActivityDto;
  defaultDate?: string;
  onClose: () => void;
  onSaved: () => void;
}

/** Add/edit an activity. Actual fields stay empty until the visitor records them. */
export default function ActivityModal({
  trip,
  activity,
  defaultDate,
  onClose,
  onSaved,
}: ActivityModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const [title, setTitle] = useState(activity?.title ?? '');
  const [category, setCategory] = useState(activity?.category ?? '');
  const [date, setDate] = useState(activity?.date ?? defaultDate ?? trip.startDate);
  const [timeSlot, setTimeSlot] = useState(activity?.timeSlot ?? '');
  const [durationMinutes, setDurationMinutes] = useState(
    activity?.durationMinutes?.toString() ?? '',
  );
  const [locationPlaceId, setLocationPlaceId] = useState(activity?.locationPlaceId ?? '');
  const [bookingUrl, setBookingUrl] = useState(activity?.bookingUrl ?? '');
  const [participants, setParticipants] = useState(joinList(activity?.participants));
  const [notes, setNotes] = useState(activity?.notes ?? '');
  const [actualDate, setActualDate] = useState(activity?.actualDate ?? '');
  const [actualTimeSlot, setActualTimeSlot] = useState(activity?.actualTimeSlot ?? '');
  const [rating, setRating] = useState(activity?.rating?.toString() ?? '');
  const [actualNotes, setActualNotes] = useState(activity?.actualNotes ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError(t('travel.entry.titleRequired'));
      return;
    }
    setSubmitting(true);
    setError(null);
    const body = {
      title: title.trim(),
      category: category.trim() || null,
      date,
      timeSlot: (timeSlot || null) as TripTimeSlot | null,
      durationMinutes: optionalInt(durationMinutes),
      locationPlaceId: locationPlaceId || null,
      bookingUrl: bookingUrl.trim() || null,
      participants: splitList(participants),
      notes: notes.trim() || null,
      actualDate: actualDate || null,
      actualTimeSlot: (actualTimeSlot || null) as TripTimeSlot | null,
      rating: optionalNumber(rating),
      actualNotes: actualNotes.trim() || null,
    };
    try {
      if (activity) await api.updateActivity(activity.id, body);
      else await api.createActivity(trip.id, body);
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
      title={t(activity ? 'travel.activity.editTitle' : 'travel.activity.addTitle')}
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
          <Field label={t('travel.entry.title')} required>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
            />
          </Field>
          <Field label={t('travel.activity.category')}>
            <Input value={category} onChange={(event) => setCategory(event.target.value)} />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.entry.date')} required>
            <Input
              type="date"
              value={date}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </Field>
          <Field label={t('travel.activity.timeSlot')}>
            <Select value={timeSlot} onChange={(event) => setTimeSlot(event.target.value)}>
              <option value="">—</option>
              {TRIP_TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {t(`travel.timeSlot.${slot}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('travel.activity.duration')}>
            <Input
              type="number"
              min={1}
              step={5}
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
            />
          </Field>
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
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.entry.bookingUrl')}>
            <Input value={bookingUrl} onChange={(event) => setBookingUrl(event.target.value)} />
          </Field>
          <Field label={t('travel.activity.participants')}>
            <Input
              value={participants}
              onChange={(event) => setParticipants(event.target.value)}
              placeholder={t('travel.activity.participantsPlaceholder')}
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
          <Field label={t('travel.entry.actualDate')}>
            <Input
              type="date"
              value={actualDate}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setActualDate(event.target.value)}
            />
          </Field>
          <Field label={t('travel.entry.actualTimeSlot')}>
            <Select
              value={actualTimeSlot}
              onChange={(event) => setActualTimeSlot(event.target.value)}
            >
              <option value="">—</option>
              {TRIP_TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {t(`travel.timeSlot.${slot}`)}
                </option>
              ))}
            </Select>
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
