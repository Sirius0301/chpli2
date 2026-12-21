import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input, Select, Textarea } from '@chpli2/ui';
import type { PhotoDto, TripDto } from '@chpli2/shared';
import { api } from '../api';
import { browserTimeZone, isoToWallInput, wallInputToIso } from '../utils/datetime';
import { translatedError } from '../utils/errors';

interface PhotoEditFormProps {
  photo: PhotoDto;
  trip: TripDto;
  onSaved: (photo: PhotoDto) => void;
  onDelete: () => void;
}

/** Metadata editor for one already uploaded photo. */
export default function PhotoEditForm({
  photo,
  trip,
  onSaved,
  onDelete,
}: PhotoEditFormProps) {
  const { t } = useTranslation();
  const [caption, setCaption] = useState(photo.caption ?? '');
  const [takenAt, setTakenAt] = useState(isoToWallInput(photo.takenAt, browserTimeZone()));
  const [date, setDate] = useState(photo.date ?? '');
  const [locationPlaceId, setLocationPlaceId] = useState(photo.locationPlaceId ?? '');
  const [isCover, setIsCover] = useState(photo.isCover);
  const [hidden, setHidden] = useState(photo.hidden);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updatePhoto(photo.id, {
        caption: caption.trim() || null,
        takenAt: wallInputToIso(takenAt, browserTimeZone()),
        date: date || null,
        locationPlaceId: locationPlaceId || null,
        isCover,
        hidden,
      });
      onSaved(updated);
    } catch (caught) {
      setError(translatedError(caught, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="travel-photo-edit" onSubmit={handleSubmit}>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="travel-form-grid">
        <Field label={t('travel.photo.caption')}>
          <Input value={caption} onChange={(event) => setCaption(event.target.value)} />
        </Field>
        <Field label={t('travel.photo.takenAt')}>
          <Input
            type="datetime-local"
            value={takenAt}
            onChange={(event) => setTakenAt(event.target.value)}
          />
        </Field>
        <Field label={t('travel.photo.date')}>
          <Input
            type="date"
            value={date}
            min={trip.startDate}
            max={trip.endDate}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label={t('travel.photo.location')}>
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
      <label className="travel-checkbox">
        <input
          type="checkbox"
          checked={isCover}
          onChange={(event) => setIsCover(event.target.checked)}
        />
        {t('travel.photo.setCover')}
      </label>
      <label className="travel-checkbox">
        <input
          type="checkbox"
          checked={hidden}
          onChange={(event) => setHidden(event.target.checked)}
        />
        {t('travel.photo.hidden')}
      </label>
      <div className="travel-photo-edit__actions">
        <Button type="button" variant="danger" size="sm" onClick={onDelete} disabled={saving}>
          {t('travel.delete')}
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={saving}>
          {t(saving ? 'travel.saving' : 'travel.save')}
        </Button>
      </div>
    </form>
  );
}
