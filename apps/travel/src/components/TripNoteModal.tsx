import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@chpli2/ui';
import type { TripDto, TripNoteDto } from '@chpli2/shared';
import { api } from '../api';
import { translatedError } from '../utils/errors';
import { joinList, splitList } from '../utils/form';

interface TripNoteModalProps {
  trip: TripDto;
  note?: TripNoteDto;
  defaultDate?: string;
  onClose: () => void;
  onSaved: () => void;
}

/** Local Markdown note inside one trip; the date link is optional. */
export default function TripNoteModal({
  trip,
  note,
  defaultDate,
  onClose,
  onSaved,
}: TripNoteModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const [title, setTitle] = useState(note?.title ?? '');
  const [date, setDate] = useState(note?.date ?? defaultDate ?? '');
  const [tags, setTags] = useState(joinList(note?.tags));
  const [locationPlaceId, setLocationPlaceId] = useState(note?.locationPlaceId ?? '');
  const [body, setBody] = useState(note?.body ?? '');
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
    const payload = {
      title: title.trim(),
      date: date || null,
      tags: splitList(tags),
      locationPlaceId: locationPlaceId || null,
      body,
    };
    try {
      if (note) await api.updateTripNote(note.id, payload);
      else await api.createTripNote(trip.id, payload);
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
      title={t(note ? 'travel.note.editTitle' : 'travel.note.addTitle')}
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
          <Field label={t('travel.note.title')} required>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
            />
          </Field>
          <Field label={t('travel.entry.date')}>
            <Input
              type="date"
              value={date}
              min={trip.startDate}
              max={trip.endDate}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
        </div>
        <div className="travel-form-grid">
          <Field label={t('travel.note.tags')}>
            <Input
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder={t('travel.note.tagsPlaceholder')}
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
        <Field label={t('travel.note.body')}>
          <Textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={12}
            maxLength={100000}
          />
        </Field>
      </form>
    </Modal>
  );
}
